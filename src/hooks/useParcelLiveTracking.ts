"use client";

import {
  REALTIME_SERVER_EVENTS,
  type ParcelStatusChangedEvent,
  type ParcelTrackingUpdatedEvent,
} from "@crowdcarry/shared-types";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetchAuth } from "@/lib/api-client";
import {
  connectAuthenticatedRealtimeSocket,
  connectReceiverPortalSocket,
  joinParcelRoom,
  leaveParcelRoom,
  type RealtimeSocket,
} from "@/lib/socket";

export interface TrackingHubMarker {
  id: string;
  code: string;
  name: string;
  city?: string;
  lat: number;
  lng: number;
  geofenceRadiusM?: number | null;
}

export interface TrackingPingPoint {
  id: string;
  lat: number;
  lng: number;
  speedKmh: number | null;
  accuracyM: number | null;
  source: string;
  anomalyAlert?: string | null;
  recordedAt: string;
}

export interface ParcelTrackingSnapshot {
  parcel: {
    id: string;
    trackingCode: string;
    status: string;
    distanceKm?: number;
    pickupHub: TrackingHubMarker;
    destinationHub: TrackingHubMarker;
  };
  trackingIntervalSeconds: number;
  remainingKm: number;
  estimatedEtaMinutes: number;
  lastKnownLocation: TrackingPingPoint | null;
  pings: TrackingPingPoint[];
}

export type RealtimeConnectionState =
  | "IDLE"
  | "CONNECTING"
  | "LIVE"
  | "RECONNECTING"
  | "OFFLINE"
  | "DENIED";

interface UseParcelLiveTrackingOptions {
  parcelId: string | null;
  /** When provided, connects in read-only Receiver Portal mode without JWT login. */
  deliveryPortalToken?: string;
  /** Optional initial snapshot (used by Receiver Portal or SSR hydration). */
  initialSnapshot?: ParcelTrackingSnapshot | null;
  /** Disable auto-fetching REST endpoint (e.g., when receiver portal passes snapshot). */
  skipInitialFetch?: boolean;
}

export function useParcelLiveTracking({
  parcelId,
  deliveryPortalToken,
  initialSnapshot = null,
  skipInitialFetch = false,
}: UseParcelLiveTrackingOptions) {
  const [snapshot, setSnapshot] = useState<ParcelTrackingSnapshot | null>(
    initialSnapshot
  );
  const [loading, setLoading] = useState<boolean>(
    Boolean(parcelId && !skipInitialFetch && !initialSnapshot)
  );
  const [error, setError] = useState<string | null>(null);
  const [connectionState, setConnectionState] =
    useState<RealtimeConnectionState>("IDLE");
  const [lastLiveEventAt, setLastLiveEventAt] = useState<string | null>(null);
  const [liveUpdateCount, setLiveUpdateCount] = useState(0);

  const socketRef = useRef<RealtimeSocket | null>(null);

  // Sync externally provided initial snapshot when switching parcels or loading portal
  useEffect(() => {
    if (initialSnapshot) {
      setSnapshot(initialSnapshot);
    }
  }, [initialSnapshot]);

  const refresh = useCallback(async () => {
    if (!parcelId || skipInitialFetch || deliveryPortalToken) return;
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetchAuth<ParcelTrackingSnapshot>(
        `/tracking/parcels/${encodeURIComponent(parcelId)}`
      );
      setSnapshot(data);
    } catch (err) {
      setError((err as Error).message || "Failed to load live tracking data.");
    } finally {
      setLoading(false);
    }
  }, [parcelId, skipInitialFetch, deliveryPortalToken]);

  useEffect(() => {
    if (!parcelId) {
      setSnapshot(null);
      setConnectionState("IDLE");
      return;
    }
    if (!skipInitialFetch && !deliveryPortalToken) {
      void refresh();
    }
  }, [parcelId, skipInitialFetch, deliveryPortalToken, refresh]);

  // Live Socket.IO subscription to `parcel:${parcelId}`
  useEffect(() => {
    if (!parcelId) return;

    let cancelled = false;
    let activeSocket: RealtimeSocket | null = null;

    const setup = async () => {
      setConnectionState("CONNECTING");
      try {
        const socket = deliveryPortalToken
          ? connectReceiverPortalSocket(deliveryPortalToken)
          : await connectAuthenticatedRealtimeSocket();

        if (cancelled) {
          socket.disconnect();
          return;
        }

        activeSocket = socket;
        socketRef.current = socket;

        const subscribeRoom = async () => {
          const ack = await joinParcelRoom(socket, parcelId, deliveryPortalToken);
          if (cancelled) return;
          if (ack.ok) {
            setConnectionState("LIVE");
          } else {
            setConnectionState("DENIED");
            setError(ack.message || "Live tracking subscription denied.");
          }
        };

        let hasConnectedOnce = false;

        socket.on("connect", () => {
          const isReconnect = hasConnectedOnce;
          hasConnectedOnce = true;
          void subscribeRoom();
          // Hardening (P4-F08): re-sync REST snapshot after Socket.IO reconnect to recover missed events
          if (isReconnect && !skipInitialFetch && !deliveryPortalToken) {
            void refresh();
          }
        });

        socket.on("disconnect", () => {
          if (!cancelled) {
            setConnectionState("RECONNECTING");
          }
        });

        socket.on("connect_error", () => {
          if (!cancelled) {
            setConnectionState("OFFLINE");
          }
        });

        socket.on(
          REALTIME_SERVER_EVENTS.PARCEL_TRACKING_UPDATED,
          (ev: ParcelTrackingUpdatedEvent) => {
            if (ev.parcelId !== parcelId) return;
            const incomingPoint: TrackingPingPoint = {
              id: ev.pingId,
              lat: ev.lat,
              lng: ev.lng,
              speedKmh: ev.speedKmh,
              accuracyM: ev.accuracyM,
              source: ev.source,
              recordedAt: ev.recordedAt,
            };

            setSnapshot((prev) => {
              if (!prev) return prev;
              const exists = prev.pings.some((p) => p.id === incomingPoint.id);
              const nextPings = exists
                ? prev.pings
                : [...prev.pings, incomingPoint]
                    .sort(
                      (a, b) =>
                        new Date(a.recordedAt).getTime() -
                        new Date(b.recordedAt).getTime()
                    )
                    .slice(-120);

              // Hardening (P4-F08): never allow an older delayed ping to overwrite newer live location
              const currentTs = prev.lastKnownLocation
                ? new Date(prev.lastKnownLocation.recordedAt).getTime()
                : 0;
              const incomingTs = new Date(incomingPoint.recordedAt).getTime();
              const isNewer = incomingTs >= currentTs;

              return {
                ...prev,
                remainingKm: isNewer ? ev.remainingKm : prev.remainingKm,
                estimatedEtaMinutes: isNewer
                  ? ev.estimatedEtaMinutes
                  : prev.estimatedEtaMinutes,
                lastKnownLocation: isNewer
                  ? incomingPoint
                  : prev.lastKnownLocation,
                pings: nextPings,
              };
            });
            setLastLiveEventAt(ev.recordedAt);
            setLiveUpdateCount((c) => c + 1);
          }
        );

        socket.on(
          REALTIME_SERVER_EVENTS.PARCEL_STATUS_CHANGED,
          (ev: ParcelStatusChangedEvent) => {
            if (ev.parcelId !== parcelId) return;
            setSnapshot((prev) =>
              prev
                ? {
                    ...prev,
                    parcel: {
                      ...prev.parcel,
                      status: String(ev.toStatus),
                    },
                  }
                : prev
            );
            setLastLiveEventAt(ev.occurredAt);
          }
        );

        if (socket.connected) {
          void subscribeRoom();
        }
      } catch (err) {
        if (!cancelled) {
          setConnectionState("OFFLINE");
          // Keep REST snapshot visible even if socket cannot connect
          if (!snapshot) {
            setError(
              (err as Error).message || "Unable to open live tracking stream."
            );
          }
        }
      }
    };

    void setup();

    return () => {
      cancelled = true;
      if (activeSocket) {
        void leaveParcelRoom(activeSocket, parcelId);
        activeSocket.disconnect();
      }
      socketRef.current = null;
    };
  }, [parcelId, deliveryPortalToken]);

  return {
    snapshot,
    loading,
    error,
    connectionState,
    lastLiveEventAt,
    liveUpdateCount,
    refresh,
  };
}
