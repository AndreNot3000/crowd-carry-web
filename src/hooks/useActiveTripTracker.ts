"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetchAuth } from "@/lib/api-client";
import { useSessionStore } from "@/stores/session.store";

export type TrackerStatus =
  | "idle"
  | "requesting_permission"
  | "tracking"
  | "paused"
  | "stopped"
  | "permission_denied"
  | "unavailable";

export interface BufferedGpsPing {
  parcelId: string;
  tripId?: string;
  lat: number;
  lng: number;
  speedKmh?: number;
  accuracyM?: number;
  source: "WEB_GEOLOCATION" | "MANUAL_CHECKIN";
  recordedAt: string;
  note?: string;
}

export interface LastPingSnapshot {
  lat: number;
  lng: number;
  accuracyM?: number | null;
  speedKmh?: number | null;
  source: string;
  recordedAt: string;
  mockDetected?: boolean;
  anomalyAlert?: string | null;
}

interface RecordPingApiResponse {
  ping: LastPingSnapshot & { id: string };
  remainingKm: number;
  estimatedEtaMinutes: number;
  trackingIntervalSeconds: number;
}

interface UseActiveTripTrackerOptions {
  parcelId: string | null;
  tripId?: string | null;
  parcelStatus: string | null;
  intervalSeconds?: number;
  disclosureAccepted: boolean;
  onPingRecorded?: (res: RecordPingApiResponse) => void;
}

const MAX_BUFFERED_PINGS = 100;

function bufferStorageKey(userId: string, parcelId: string): string {
  return `cc_gps_buffer:${userId}:${parcelId}`;
}

function readBufferedPings(userId: string | null, parcelId: string): BufferedGpsPing[] {
  if (typeof window === "undefined" || !userId) return [];
  try {
    const raw = window.localStorage.getItem(bufferStorageKey(userId, parcelId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeBufferedPings(
  userId: string | null,
  parcelId: string,
  list: BufferedGpsPing[]
) {
  if (typeof window === "undefined" || !userId) return;
  try {
    const trimmed = list.slice(-MAX_BUFFERED_PINGS);
    if (trimmed.length === 0) {
      window.localStorage.removeItem(bufferStorageKey(userId, parcelId));
    } else {
      window.localStorage.setItem(
        bufferStorageKey(userId, parcelId),
        JSON.stringify(trimmed)
      );
    }
  } catch {
    // Ignore quota errors gracefully; in-memory state still works
  }
}

function isTerminalTrackerAuthOrStateError(err: unknown): boolean {
  const status = (err as { status?: number } | null)?.status;
  return status === 401 || status === 403 || status === 409;
}

function isNetworkFailure(err: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return true;
  }
  if (err instanceof TypeError) return true;
  if (err instanceof Error) {
    const m = err.message.toLowerCase();
    return (
      m.includes("failed to fetch") ||
      m.includes("network") ||
      m.includes("load failed") ||
      m.includes("offline")
    );
  }
  return false;
}

export function useActiveTripTracker({
  parcelId,
  tripId,
  parcelStatus,
  intervalSeconds = 45,
  disclosureAccepted,
  onPingRecorded,
}: UseActiveTripTrackerOptions) {
  const userId = useSessionStore((s) => s.userId);
  const clampedIntervalSec = Math.min(
    60,
    Math.max(30, Math.round(intervalSeconds || 45))
  );

  const [status, setStatus] = useState<TrackerStatus>("idle");
  const [online, setOnline] = useState<boolean>(true);
  const [bufferedCount, setBufferedCount] = useState<number>(0);
  const [lastPing, setLastPing] = useState<LastPingSnapshot | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [wasBackgrounded, setWasBackgrounded] = useState<boolean>(false);
  const [flushing, setFlushing] = useState<boolean>(false);
  const [checkingIn, setCheckingIn] = useState<boolean>(false);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const statusRef = useRef<TrackerStatus>(status);
  const onPingRecordedRef = useRef(onPingRecorded);
  const tabIdRef = useRef<string>(
    `tab-${Math.random().toString(36).slice(2, 10)}`
  );
  const channelRef = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    onPingRecordedRef.current = onPingRecorded;
  }, [onPingRecorded]);

  // Load initial user-scoped buffer count for selected parcel (P4-F06)
  useEffect(() => {
    if (!parcelId || !userId) {
      setBufferedCount(0);
      return;
    }
    setBufferedCount(readBufferedPings(userId, parcelId).length);
  }, [parcelId, userId]);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const queuePingLocally = useCallback(
    (ping: BufferedGpsPing) => {
      if (!parcelId || !userId) return;
      const existing = readBufferedPings(userId, parcelId);
      const next = [...existing, ping].slice(-MAX_BUFFERED_PINGS);
      writeBufferedPings(userId, parcelId, next);
      setBufferedCount(next.length);
    },
    [parcelId, userId]
  );

  const flushBufferedPings = useCallback(async () => {
    if (!parcelId || !userId) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return;

    const queued = readBufferedPings(userId, parcelId);
    if (queued.length === 0) return;

    setFlushing(true);
    try {
      const chunks: BufferedGpsPing[][] = [];
      for (let i = 0; i < queued.length; i += 50) {
        chunks.push(queued.slice(i, i + 50));
      }

      const remaining: BufferedGpsPing[] = [];
      for (const chunk of chunks) {
        try {
          await apiFetchAuth("/tracking/pings/batch", {
            method: "POST",
            body: JSON.stringify({ pings: chunk }),
          });
        } catch (err) {
          if (isNetworkFailure(err)) {
            remaining.push(...chunk);
          } else {
            // Non-network rejection (e.g., parcel already delivered or auth lost) — drop stale buffered pings
            if (isTerminalTrackerAuthOrStateError(err)) {
              clearTimer();
              setStatus("stopped");
            }
            setLastError(
              err instanceof Error
                ? err.message
                : "Buffered pings rejected by server."
            );
          }
        }
      }

      writeBufferedPings(userId, parcelId, remaining);
      setBufferedCount(remaining.length);
    } finally {
      setFlushing(false);
    }
  }, [clearTimer, parcelId, userId]);

  const sendPing = useCallback(
    async (ping: BufferedGpsPing) => {
      if (!userId) {
        clearTimer();
        setStatus("stopped");
        return;
      }

      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        queuePingLocally(ping);
        setLastPing({
          lat: ping.lat,
          lng: ping.lng,
          accuracyM: ping.accuracyM ?? null,
          speedKmh: ping.speedKmh ?? null,
          source: ping.source,
          recordedAt: ping.recordedAt,
        });
        return;
      }

      try {
        const res = await apiFetchAuth<RecordPingApiResponse>("/tracking/pings", {
          method: "POST",
          body: JSON.stringify(ping),
        });
        setLastPing(res.ping);
        setLastError(null);
        onPingRecordedRef.current?.(res);

        // Opportunistically flush any earlier buffered pings once connected
        if (parcelId && readBufferedPings(userId, parcelId).length > 0) {
          void flushBufferedPings();
        }
      } catch (err) {
        if (isNetworkFailure(err)) {
          queuePingLocally(ping);
          setLastPing({
            lat: ping.lat,
            lng: ping.lng,
            accuracyM: ping.accuracyM ?? null,
            speedKmh: ping.speedKmh ?? null,
            source: ping.source,
            recordedAt: ping.recordedAt,
          });
          setLastError(
            "Network signal lost — GPS ping buffered locally and will auto-send when back online."
          );
        } else {
          // Stop tracking immediately on 401/403/409 (logout, suspension, or parcel no longer IN_TRANSIT)
          if (isTerminalTrackerAuthOrStateError(err)) {
            clearTimer();
            setStatus("stopped");
          }
          setLastError(
            err instanceof Error ? err.message : "Failed to send GPS update."
          );
        }
      }
    },
    [clearTimer, flushBufferedPings, parcelId, queuePingLocally, userId]
  );

  const captureBrowserFix = useCallback(
    (source: "WEB_GEOLOCATION" | "MANUAL_CHECKIN", note?: string) => {
      if (!parcelId || parcelStatus !== "IN_TRANSIT") return;
      if (typeof navigator === "undefined" || !navigator.geolocation) {
        setStatus("unavailable");
        setLastError(
          "Browser Geolocation API is unavailable. Use Manual Hub/Waypoint Check-In."
        );
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const speedKmh =
            pos.coords.speed != null &&
            Number.isFinite(pos.coords.speed) &&
            pos.coords.speed >= 0
              ? Number((pos.coords.speed * 3.6).toFixed(2))
              : undefined;
          const accuracyM = Number.isFinite(pos.coords.accuracy)
            ? Number(pos.coords.accuracy.toFixed(1))
            : undefined;

          if (statusRef.current === "requesting_permission") {
            setStatus("tracking");
          }

          void sendPing({
            parcelId,
            ...(tripId ? { tripId } : {}),
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6)),
            ...(speedKmh != null ? { speedKmh } : {}),
            ...(accuracyM != null ? { accuracyM } : {}),
            source,
            recordedAt: new Date().toISOString(),
            ...(note?.trim() ? { note: note.trim() } : {}),
          });
        },
        (geoErr) => {
          if (geoErr.code === 1) {
            // PERMISSION_DENIED
            clearTimer();
            setStatus("permission_denied");
            setLastError(
              "Location permission was denied. Enable browser location permission or use Manual Check-In."
            );
          } else {
            setLastError(
              `GPS fix temporarily unavailable (${geoErr.message}). Retrying on next ${clampedIntervalSec}s interval.`
            );
          }
        },
        {
          enableHighAccuracy: true,
          timeout: 15_000,
          maximumAge: 10_000,
        }
      );
    },
    [clampedIntervalSec, clearTimer, parcelId, parcelStatus, sendPing, tripId]
  );

  const startTracking = useCallback(() => {
    setLastError(null);
    if (!disclosureAccepted) {
      setLastError(
        "Please acknowledge the NDPR location disclosure and browser tracking limitation before starting GPS."
      );
      return;
    }
    if (!parcelId || parcelStatus !== "IN_TRANSIT") {
      setLastError("GPS tracking can only start while a parcel is IN_TRANSIT.");
      return;
    }
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setStatus("unavailable");
      setLastError("Browser Geolocation API is not supported on this device.");
      return;
    }

    clearTimer();
    setWasBackgrounded(false);
    setStatus("requesting_permission");
    channelRef.current?.postMessage({
      type: "TRACKER_CLAIMED",
      tabId: tabIdRef.current,
      parcelId,
    });
    captureBrowserFix("WEB_GEOLOCATION");

    timerRef.current = setInterval(() => {
      if (statusRef.current === "tracking") {
        captureBrowserFix("WEB_GEOLOCATION");
      }
    }, clampedIntervalSec * 1000);
  }, [
    captureBrowserFix,
    clampedIntervalSec,
    clearTimer,
    disclosureAccepted,
    parcelId,
    parcelStatus,
  ]);

  const pauseTracking = useCallback(() => {
    clearTimer();
    setStatus("paused");
  }, [clearTimer]);

  const resumeTracking = useCallback(() => {
    startTracking();
  }, [startTracking]);

  const stopTracking = useCallback(() => {
    clearTimer();
    setStatus("stopped");
  }, [clearTimer]);

  const sendManualCheckIn = useCallback(
    async (
      note?: string,
      manualCoords?: { lat: number; lng: number } | null
    ) => {
      if (!parcelId || parcelStatus !== "IN_TRANSIT") return;
      setCheckingIn(true);
      setLastError(null);
      try {
        if (
          manualCoords &&
          Number.isFinite(manualCoords.lat) &&
          Number.isFinite(manualCoords.lng) &&
          !(manualCoords.lat === 0 && manualCoords.lng === 0)
        ) {
          await sendPing({
            parcelId,
            ...(tripId ? { tripId } : {}),
            lat: manualCoords.lat,
            lng: manualCoords.lng,
            source: "MANUAL_CHECKIN",
            recordedAt: new Date().toISOString(),
            ...(note?.trim() ? { note: note.trim() } : {}),
          });
        } else {
          captureBrowserFix("MANUAL_CHECKIN", note);
        }
      } finally {
        setCheckingIn(false);
      }
    },
    [captureBrowserFix, parcelId, parcelStatus, sendPing, tripId]
  );

  // Stop tracking automatically if user logs out, parcel is no longer IN_TRANSIT, or another tab takes over (P4-F06)
  useEffect(() => {
    if (!userId || (parcelStatus && parcelStatus !== "IN_TRANSIT")) {
      clearTimer();
      if (
        statusRef.current === "tracking" ||
        statusRef.current === "paused" ||
        statusRef.current === "requesting_permission"
      ) {
        setStatus("stopped");
      }
    }
  }, [clearTimer, parcelStatus, userId]);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof BroadcastChannel === "undefined" ||
      !parcelId
    ) {
      return;
    }
    const channel = new BroadcastChannel(`cc_trip_tracker_${parcelId}`);
    channelRef.current = channel;
    channel.onmessage = (event) => {
      const msg = event.data as { type?: string; tabId?: string } | null;
      if (
        msg?.type === "TRACKER_CLAIMED" &&
        msg.tabId &&
        msg.tabId !== tabIdRef.current &&
        (statusRef.current === "tracking" ||
          statusRef.current === "requesting_permission")
      ) {
        clearTimer();
        setStatus("paused");
        setLastError(
          "Live GPS tracking was taken over by another open tab for this parcel."
        );
      }
    };
    return () => {
      channel.close();
      if (channelRef.current === channel) {
        channelRef.current = null;
      }
    };
  }, [clearTimer, parcelId]);

  useEffect(() => {
    return () => {
      clearTimer();
    };
  }, [clearTimer]);

  // Listen for browser online/offline & tab visibility changes
  useEffect(() => {
    if (typeof window === "undefined") return;
    setOnline(navigator.onLine !== false);

    const handleOnline = () => {
      setOnline(true);
      void flushBufferedPings();
    };
    const handleOffline = () => {
      setOnline(false);
    };
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        if (statusRef.current === "tracking") {
          setWasBackgrounded(true);
        }
      } else if (
        document.visibilityState === "visible" &&
        statusRef.current === "tracking"
      ) {
        // Immediately capture a fresh fix when operator returns to foreground
        captureBrowserFix("WEB_GEOLOCATION");
      }
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [captureBrowserFix, flushBufferedPings]);

  return {
    status,
    online,
    intervalSeconds: clampedIntervalSec,
    bufferedCount,
    flushing,
    checkingIn,
    lastPing,
    lastError,
    wasBackgrounded,
    startTracking,
    pauseTracking,
    resumeTracking,
    stopTracking,
    sendManualCheckIn,
    flushBufferedPings,
  };
}
