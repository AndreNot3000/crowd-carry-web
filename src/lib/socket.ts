import {
  REALTIME_CLIENT_EVENTS,
  REALTIME_NAMESPACE,
  REALTIME_SERVER_EVENTS,
  type HubJoinPayload,
  type HubReservationUpdatedEvent,
  type OpsAnomalyDetectedEvent,
  type OpsIncidentCreatedEvent,
  type ParcelJoinPayload,
  type ParcelLeavePayload,
  type ParcelStatusChangedEvent,
  type ParcelTrackingUpdatedEvent,
  type RealtimeAck,
} from "@crowdcarry/shared-types";
import { io, type Socket } from "socket.io-client";
import {
  API_BASE_URL,
  ensureAccessToken,
  refreshSessionViaCookie,
} from "./api-client";

export interface RealtimeServerToClientEvents {
  [REALTIME_SERVER_EVENTS.PARCEL_TRACKING_UPDATED]: (
    payload: ParcelTrackingUpdatedEvent
  ) => void;
  [REALTIME_SERVER_EVENTS.PARCEL_STATUS_CHANGED]: (
    payload: ParcelStatusChangedEvent
  ) => void;
  [REALTIME_SERVER_EVENTS.OPS_ANOMALY_DETECTED]: (
    payload: OpsAnomalyDetectedEvent
  ) => void;
  [REALTIME_SERVER_EVENTS.OPS_INCIDENT_CREATED]: (
    payload: OpsIncidentCreatedEvent
  ) => void;
  [REALTIME_SERVER_EVENTS.OPS_TAMPER_FLAGGED]: (
    payload: OpsIncidentCreatedEvent
  ) => void;
  [REALTIME_SERVER_EVENTS.HUB_RESERVATION_UPDATED]: (
    payload: HubReservationUpdatedEvent
  ) => void;
  [REALTIME_SERVER_EVENTS.REALTIME_ERROR]: (payload: {
    code?: string;
    message?: string;
  }) => void;
}

export interface RealtimeClientToServerEvents {
  [REALTIME_CLIENT_EVENTS.PARCEL_JOIN]: (
    payload: ParcelJoinPayload,
    ack?: (response: RealtimeAck) => void
  ) => void;
  [REALTIME_CLIENT_EVENTS.PARCEL_LEAVE]: (
    payload: ParcelLeavePayload,
    ack?: (response: RealtimeAck) => void
  ) => void;
  [REALTIME_CLIENT_EVENTS.OPS_JOIN]: (
    ack?: (response: RealtimeAck) => void
  ) => void;
  [REALTIME_CLIENT_EVENTS.OPS_LEAVE]: (
    ack?: (response: RealtimeAck) => void
  ) => void;
  [REALTIME_CLIENT_EVENTS.HUB_JOIN]: (
    payload: HubJoinPayload,
    ack?: (response: RealtimeAck) => void
  ) => void;
  [REALTIME_CLIENT_EVENTS.HUB_LEAVE]: (
    payload: HubJoinPayload,
    ack?: (response: RealtimeAck) => void
  ) => void;
}

export type RealtimeSocket = Socket<
  RealtimeServerToClientEvents,
  RealtimeClientToServerEvents
>;

export interface RealtimeSocketOptions {
  accessToken?: string;
  deliveryPortalToken?: string;
  autoConnect?: boolean;
}

const DEFAULT_ACK_TIMEOUT_MS = 8_000;

/**
 * Resolves the Socket.IO server origin from `NEXT_PUBLIC_SOCKET_URL` or
 * `NEXT_PUBLIC_API_URL` (stripping `/api/v1`).
 */
export function getRealtimeOrigin(): string {
  const explicit = process.env.NEXT_PUBLIC_SOCKET_URL?.trim();
  if (explicit) {
    return explicit.replace(/\/+$/, "");
  }
  try {
    const parsed = new URL(API_BASE_URL);
    return parsed.origin;
  } catch {
    return "http://localhost:4010";
  }
}

/**
 * Creates a typed Socket.IO client targeting the authenticated `/realtime` namespace.
 * Never puts secrets in query strings — uses the Socket.IO handshake `auth` object.
 */
export function createRealtimeSocket(
  options: RealtimeSocketOptions
): RealtimeSocket {
  const origin = getRealtimeOrigin();
  const auth: Record<string, string> = {};

  if (options.accessToken?.trim()) {
    auth.token = options.accessToken.trim();
  }
  if (options.deliveryPortalToken?.trim()) {
    auth.deliveryPortalToken = options.deliveryPortalToken.trim();
  }

  return io(`${origin}${REALTIME_NAMESPACE}`, {
    autoConnect: options.autoConnect ?? false,
    withCredentials: true,
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionAttempts: 8,
    reconnectionDelay: 1_000,
    reconnectionDelayMax: 10_000,
    auth,
  });
}

/**
 * Creates and connects an authenticated `/realtime` socket for logged-in users.
 * Automatically attempts a single silent refresh-token rotation if a short-lived
 * access token expires before reconnect.
 */
export async function connectAuthenticatedRealtimeSocket(options?: {
  autoRefreshOnAuthError?: boolean;
}): Promise<RealtimeSocket> {
  const token = await ensureAccessToken();
  if (!token) {
    throw new Error("Authentication required before connecting to /realtime.");
  }

  const socket = createRealtimeSocket({
    accessToken: token,
    autoConnect: false,
  });

  const shouldRefresh = options?.autoRefreshOnAuthError ?? true;
  let refreshing = false;

  if (shouldRefresh) {
    socket.on("connect_error", async (err) => {
      if (
        refreshing ||
        !err?.message ||
        !err.message.toUpperCase().includes("UNAUTHORIZED")
      ) {
        return;
      }
      refreshing = true;
      try {
        const refreshed = await refreshSessionViaCookie();
        if (refreshed) {
          socket.auth = { token: refreshed };
          socket.connect();
        } else {
          socket.disconnect();
        }
      } finally {
        refreshing = false;
      }
    });
  }

  socket.connect();
  return socket;
}

/**
 * Creates and connects a read-only `/realtime` socket for receivers holding a
 * valid tokenized delivery portal link (no full CrowdCarry account required).
 */
export function connectReceiverPortalSocket(
  deliveryPortalToken: string
): RealtimeSocket {
  const trimmed = deliveryPortalToken.trim();
  if (trimmed.length < 16) {
    throw new Error("A valid delivery portal token is required.");
  }
  const socket = createRealtimeSocket({
    deliveryPortalToken: trimmed,
    autoConnect: true,
  });
  return socket;
}

export async function joinParcelRoom(
  socket: RealtimeSocket,
  parcelId: string,
  deliveryPortalToken?: string
): Promise<RealtimeAck> {
  try {
    const payload: ParcelJoinPayload = deliveryPortalToken
      ? { parcelId, deliveryPortalToken }
      : { parcelId };
    return await socket
      .timeout(DEFAULT_ACK_TIMEOUT_MS)
      .emitWithAck(REALTIME_CLIENT_EVENTS.PARCEL_JOIN, payload);
  } catch (err) {
    return {
      ok: false,
      code: "UNAUTHORIZED",
      message:
        err instanceof Error
          ? err.message
          : "Timed out subscribing to parcel room.",
    };
  }
}

export async function leaveParcelRoom(
  socket: RealtimeSocket,
  parcelId: string
): Promise<RealtimeAck> {
  try {
    return await socket
      .timeout(DEFAULT_ACK_TIMEOUT_MS)
      .emitWithAck(REALTIME_CLIENT_EVENTS.PARCEL_LEAVE, { parcelId });
  } catch {
    return { ok: false, code: "INVALID_INPUT", message: "Failed to leave parcel room." };
  }
}

export async function joinOpsRoom(socket: RealtimeSocket): Promise<RealtimeAck> {
  try {
    return await socket
      .timeout(DEFAULT_ACK_TIMEOUT_MS)
      .emitWithAck(REALTIME_CLIENT_EVENTS.OPS_JOIN);
  } catch (err) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message:
        err instanceof Error
          ? err.message
          : "Timed out subscribing to ops room.",
    };
  }
}

export async function leaveOpsRoom(socket: RealtimeSocket): Promise<RealtimeAck> {
  try {
    return await socket
      .timeout(DEFAULT_ACK_TIMEOUT_MS)
      .emitWithAck(REALTIME_CLIENT_EVENTS.OPS_LEAVE);
  } catch {
    return { ok: false, code: "INVALID_INPUT", message: "Failed to leave ops room." };
  }
}

export async function joinHubRoom(
  socket: RealtimeSocket,
  hubId: string
): Promise<RealtimeAck> {
  try {
    return await socket
      .timeout(DEFAULT_ACK_TIMEOUT_MS)
      .emitWithAck(REALTIME_CLIENT_EVENTS.HUB_JOIN, { hubId });
  } catch (err) {
    return {
      ok: false,
      code: "FORBIDDEN",
      message:
        err instanceof Error
          ? err.message
          : "Timed out subscribing to hub room.",
    };
  }
}

export async function leaveHubRoom(
  socket: RealtimeSocket,
  hubId: string
): Promise<RealtimeAck> {
  try {
    return await socket
      .timeout(DEFAULT_ACK_TIMEOUT_MS)
      .emitWithAck(REALTIME_CLIENT_EVENTS.HUB_LEAVE, { hubId });
  } catch {
    return { ok: false, code: "INVALID_INPUT", message: "Failed to leave hub room." };
  }
}
