"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Compass,
  MapPin,
  Navigation,
  Pause,
  Play,
  Radio,
  RefreshCw,
  ShieldCheck,
  Square,
  Wifi,
  WifiOff,
} from "lucide-react";
import { apiFetchAuth } from "@/lib/api-client";
import { useActiveTripTracker } from "@/hooks/useActiveTripTracker";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { DeliveryConfirmationCard } from "./DeliveryConfirmationCard";

interface HubPoint {
  id: string;
  code: string;
  name: string;
  city: string;
  address: string;
  lat: number;
  lng: number;
  geofenceRadiusM: number;
}

interface ActiveDeliveryRecord {
  reservationId: string;
  trip: {
    id: string;
    status: string;
    startedAt: string | null;
    vehicleId: string;
  } | null;
  parcel: {
    id: string;
    trackingCode: string;
    status: string;
    tierRequired: string;
    totalWeightKg: number;
    totalVolumeLiters: number;
    distanceKm: number;
    deliveryWindow: string;
    pickupHub: HubPoint;
    destinationHub: HubPoint;
    sealCode: string | null;
    sealStatus: string | null;
  };
  lastKnownLocation: {
    lat: number;
    lng: number;
    speedKmh: number | null;
    accuracyM: number | null;
    source: string;
    mockDetected: boolean;
    anomalyAlert: string | null;
    recordedAt: string;
  } | null;
  remainingKm: number;
  estimatedEtaMinutes: number;
}

interface ActiveDeliveriesResponse {
  trackingIntervalSeconds: number;
  webTrackingDisclosure: {
    ndprPurpose: string;
    foregroundLimitation: string;
  };
  deliveries: ActiveDeliveryRecord[];
}

const CHECKIN_PRESETS = [
  "In transit — smooth highway corridor",
  "Traffic delay along delivery corridor",
  "Approaching Destination Hub B",
  "Arrived at Destination Hub B premises",
];

export function ActiveDeliveryWorkspace() {
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [data, setData] = useState<ActiveDeliveriesResponse | null>(null);
  const [selectedParcelId, setSelectedParcelId] = useState<string | null>(null);
  const [disclosureAccepted, setDisclosureAccepted] = useState<boolean>(false);
  const [checkInNote, setCheckInNote] = useState<string>(CHECKIN_PRESETS[0]);
  const [checkInFeedback, setCheckInFeedback] = useState<string | null>(null);

  const loadActiveDeliveries = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetchAuth<ActiveDeliveriesResponse>(
        "/tracking/active"
      );
      setData(res);
      if (res.deliveries.length > 0) {
        setSelectedParcelId((prev) =>
          prev && res.deliveries.some((d) => d.parcel.id === prev)
            ? prev
            : res.deliveries[0].parcel.id
        );
      } else {
        setSelectedParcelId(null);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Unable to load active IN_TRANSIT deliveries."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadActiveDeliveries();
  }, [loadActiveDeliveries]);

  const activeDelivery =
    data?.deliveries.find((d) => d.parcel.id === selectedParcelId) ?? null;

  const tracker = useActiveTripTracker({
    parcelId: activeDelivery?.parcel.id ?? null,
    tripId: activeDelivery?.trip?.id ?? null,
    parcelStatus: activeDelivery?.parcel.status ?? null,
    intervalSeconds: data?.trackingIntervalSeconds ?? 45,
    disclosureAccepted,
    onPingRecorded: (res) => {
      setData((prev) => {
        if (!prev || !activeDelivery) return prev;
        return {
          ...prev,
          deliveries: prev.deliveries.map((d) =>
            d.parcel.id === activeDelivery.parcel.id
              ? {
                  ...d,
                  remainingKm: res.remainingKm,
                  estimatedEtaMinutes: res.estimatedEtaMinutes,
                  lastKnownLocation: {
                    lat: res.ping.lat,
                    lng: res.ping.lng,
                    speedKmh: res.ping.speedKmh ?? null,
                    accuracyM: res.ping.accuracyM ?? null,
                    source: res.ping.source,
                    mockDetected: Boolean(res.ping.mockDetected),
                    anomalyAlert: res.ping.anomalyAlert ?? null,
                    recordedAt: res.ping.recordedAt,
                  },
                }
              : d
          ),
        };
      });
    },
  });

  const handleManualCheckIn = async (useHubBCoords = false) => {
    if (!activeDelivery) return;
    setCheckInFeedback(null);
    await tracker.sendManualCheckIn(
      checkInNote,
      useHubBCoords
        ? {
            lat: activeDelivery.parcel.destinationHub.lat,
            lng: activeDelivery.parcel.destinationHub.lng,
          }
        : null
    );
    setCheckInFeedback(
      useHubBCoords
        ? `Manual Hub B check-in submitted for ${activeDelivery.parcel.destinationHub.code}.`
        : "Manual GPS waypoint check-in recorded."
    );
  };

  const displayPing = tracker.lastPing ?? activeDelivery?.lastKnownLocation ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            Active Delivery &amp; Live GPS Tracking
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            Share periodic foreground GPS updates (every{" "}
            {tracker.intervalSeconds}s) strictly while carrying{" "}
            <code>IN_TRANSIT</code> parcels between private CrowdCarry hubs.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${
              tracker.online
                ? "bg-emerald-100 text-emerald-900"
                : "bg-amber-100 text-amber-900"
            }`}
          >
            {tracker.online ? (
              <Wifi className="h-3.5 w-3.5" />
            ) : (
              <WifiOff className="h-3.5 w-3.5" />
            )}
            {tracker.online ? "Online" : "Offline — Buffering GPS"}
          </span>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void loadActiveDeliveries()}
            disabled={loading}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
        </div>
      </div>

      {/* Mandatory NDPR & Web Browser Limitation Disclosure */}
      <Card className="border-amber-200 bg-amber-50/70">
        <CardContent className="p-4 space-y-3 text-xs text-slate-800">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="h-4 w-4 text-[#0b6e4f] shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-slate-900">
                NDPR Location Privacy &amp; Tracking Scope
              </div>
              <p className="mt-0.5 text-slate-700">
                {data?.webTrackingDisclosure.ndprPurpose ||
                  "GPS coordinates are collected strictly while carrying an IN_TRANSIT parcel to provide shipper/receiver visibility, hub geofence verification, and safety monitoring. Tracking stops automatically once the delivery leaves IN_TRANSIT or when you tap Stop."}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-white/80 p-3">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-amber-950">
                Important Web Browser Limitation (Foreground Tracking Only)
              </div>
              <p className="mt-0.5 text-amber-900">
                {data?.webTrackingDisclosure.foregroundLimitation ||
                  "Web browsers cannot guarantee continuous background GPS tracking when the browser is closed, the tab is suspended, or your device screen is locked. Keep this tab open during active transit and tap Manual Waypoint Check-In if you resume after screen lock or signal loss."}
              </p>
            </div>
          </div>

          <label className="flex items-start gap-2.5 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={disclosureAccepted}
              onChange={(e) => setDisclosureAccepted(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-400 accent-[#0b6e4f]"
            />
            <span className="font-semibold text-slate-900">
              I acknowledge the NDPR tracking notice and understand that browser
              GPS requires this tab to remain active in the foreground during{" "}
              <code>IN_TRANSIT</code> deliveries.
            </span>
          </label>
        </CardContent>
      </Card>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900"
        >
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-xs text-slate-500">
          Loading your active IN_TRANSIT deliveries…
        </div>
      ) : !data || data.deliveries.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center space-y-3">
            <Navigation className="mx-auto h-10 w-10 text-slate-300" />
            <h2 className="text-sm font-bold text-slate-900">
              No active IN_TRANSIT deliveries right now
            </h2>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Browser GPS tracking activates only after a Hub Operator completes
              Dual-QR Handover at Pickup Hub A and transitions your parcel to{" "}
              <code>IN_TRANSIT</code>.
            </p>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              <Link href="/carrier/reservations">
                <Button size="sm" variant="outline">
                  View My Reservations
                </Button>
              </Link>
              <Link href="/carrier/work">
                <Button size="sm">
                  <Compass className="h-3.5 w-3.5" /> Find Work
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Active IN_TRANSIT selector */}
          <div className="space-y-3 lg:col-span-5">
            <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
              IN_TRANSIT Parcels ({data.deliveries.length})
            </div>
            {data.deliveries.map((item) => {
              const selected = item.parcel.id === activeDelivery?.parcel.id;
              return (
                <button
                  key={item.parcel.id}
                  type="button"
                  onClick={() => setSelectedParcelId(item.parcel.id)}
                  className={`w-full text-left rounded-2xl border p-4 text-xs transition ${
                    selected
                      ? "border-[#0b6e4f] bg-emerald-50/60 ring-1 ring-[#0b6e4f]"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-black text-slate-900">
                      {item.parcel.trackingCode}
                    </span>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-900">
                      {item.parcel.status}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-1.5 text-slate-700 font-semibold">
                    <span>{item.parcel.pickupHub.code}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#0b6e4f]" />
                    <span>
                      {item.parcel.destinationHub.code} (
                      {item.parcel.destinationHub.city})
                    </span>
                  </div>
                  <div className="mt-1.5 text-[11px] text-slate-500">
                    Est. {item.remainingKm} km remaining · ~
                    {item.estimatedEtaMinutes} min ETA
                    {item.parcel.sealCode
                      ? ` · Seal ${item.parcel.sealCode}`
                      : ""}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Tracker Controls */}
          {activeDelivery && (
            <div className="space-y-4 lg:col-span-7">
              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-extrabold text-slate-900">
                        GPS Session — {activeDelivery.parcel.trackingCode}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Destination:{" "}
                        <strong>
                          {activeDelivery.parcel.destinationHub.code} ·{" "}
                          {activeDelivery.parcel.destinationHub.name}
                        </strong>{" "}
                        ({activeDelivery.parcel.destinationHub.address})
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${
                        tracker.status === "tracking"
                          ? "bg-emerald-100 text-emerald-900"
                          : tracker.status === "paused"
                            ? "bg-amber-100 text-amber-900"
                            : tracker.status === "permission_denied"
                              ? "bg-rose-100 text-rose-900"
                              : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      <Radio
                        className={`h-3.5 w-3.5 ${
                          tracker.status === "tracking" ? "animate-pulse" : ""
                        }`}
                      />
                      {tracker.status === "tracking"
                        ? `Tracking (${tracker.intervalSeconds}s)`
                        : tracker.status === "requesting_permission"
                          ? "Requesting GPS..."
                          : tracker.status === "paused"
                            ? "Paused"
                            : tracker.status === "stopped"
                              ? "Stopped"
                              : tracker.status === "permission_denied"
                                ? "Permission Denied"
                                : "Ready"}
                    </span>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 text-xs">
                  {tracker.wasBackgrounded && tracker.status === "tracking" && (
                    <div
                      role="status"
                      className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-950"
                    >
                      <strong>Tab resumed from background:</strong> Browsers
                      pause GPS timers while locked or hidden. A fresh ping has
                      been requested — keep this tab visible during transit.
                    </div>
                  )}

                  {tracker.lastError && (
                    <div
                      role="alert"
                      className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-900"
                    >
                      {tracker.lastError}
                    </div>
                  )}

                  {checkInFeedback && (
                    <div
                      role="status"
                      className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-900 font-semibold"
                    >
                      {checkInFeedback}
                    </div>
                  )}

                  {/* Session Control Buttons */}
                  <div className="flex flex-wrap gap-2">
                    {(tracker.status === "idle" ||
                      tracker.status === "stopped" ||
                      tracker.status === "permission_denied") && (
                      <Button
                        type="button"
                        disabled={!disclosureAccepted}
                        onClick={tracker.startTracking}
                      >
                        <Play className="h-3.5 w-3.5" /> Start Live GPS Tracking
                      </Button>
                    )}

                    {tracker.status === "tracking" && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={tracker.pauseTracking}
                      >
                        <Pause className="h-3.5 w-3.5" /> Pause Tracking
                      </Button>
                    )}

                    {tracker.status === "paused" && (
                      <Button type="button" onClick={tracker.resumeTracking}>
                        <Play className="h-3.5 w-3.5" /> Resume Tracking
                      </Button>
                    )}

                    {(tracker.status === "tracking" ||
                      tracker.status === "paused") && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={tracker.stopTracking}
                        className="border-rose-200 text-rose-700 hover:bg-rose-50"
                      >
                        <Square className="h-3.5 w-3.5" /> Stop Tracking
                      </Button>
                    )}

                    {tracker.bufferedCount > 0 && (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={!tracker.online || tracker.flushing}
                        onClick={() => void tracker.flushBufferedPings()}
                      >
                        {tracker.flushing
                          ? "Flushing..."
                          : `Flush ${tracker.bufferedCount} Buffered Ping${
                              tracker.bufferedCount === 1 ? "" : "s"
                            }`}
                      </Button>
                    )}
                  </div>

                  {/* Last-Known Location & Buffer Telemetry */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 rounded-xl bg-slate-50 p-3.5">
                    <div>
                      <div className="text-[10px] font-bold uppercase text-slate-500">
                        Last-Known Location
                      </div>
                      {displayPing ? (
                        <>
                          <div className="mt-0.5 font-mono font-bold text-slate-900">
                            {displayPing.lat.toFixed(5)},{" "}
                            {displayPing.lng.toFixed(5)}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {new Date(displayPing.recordedAt).toLocaleTimeString()}{" "}
                            · {displayPing.source}
                          </div>
                        </>
                      ) : (
                        <div className="mt-0.5 text-slate-500">
                          No GPS ping recorded yet
                        </div>
                      )}
                    </div>

                    <div>
                      <div className="text-[10px] font-bold uppercase text-slate-500">
                        Estimated Remaining
                      </div>
                      <div className="mt-0.5 font-bold text-slate-900">
                        {activeDelivery.remainingKm} km · ~
                        {activeDelivery.estimatedEtaMinutes} min
                      </div>
                      <div className="text-[10px] text-slate-500">
                        To {activeDelivery.parcel.destinationHub.code}
                      </div>
                    </div>

                    <div>
                      <div className="text-[10px] font-bold uppercase text-slate-500">
                        Offline Ping Buffer
                      </div>
                      <div className="mt-0.5 font-bold text-slate-900">
                        {tracker.bufferedCount} queued locally
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Auto-flushes when signal returns
                      </div>
                    </div>
                  </div>

                  {/* Manual Hub / Waypoint Check-In */}
                  <div className="rounded-xl border border-slate-200 p-3.5 space-y-2.5">
                    <div className="flex items-center gap-1.5 font-bold text-slate-900">
                      <MapPin className="h-4 w-4 text-[#0b6e4f]" />
                      Manual Hub / Waypoint Check-In
                    </div>
                    <p className="text-[11px] text-slate-600">
                      Use this if browser GPS paused during screen lock or when
                      arriving at Destination Hub B.
                    </p>
                    <select
                      aria-label="Manual check-in waypoint note"
                      value={checkInNote}
                      onChange={(e) => setCheckInNote(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    >
                      {CHECKIN_PRESETS.map((preset) => (
                        <option key={preset} value={preset}>
                          {preset}
                        </option>
                      ))}
                    </select>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={tracker.checkingIn}
                        onClick={() => void handleManualCheckIn(false)}
                      >
                        {tracker.checkingIn
                          ? "Sending Check-In..."
                          : "Send Live GPS Check-In"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={tracker.checkingIn}
                        onClick={() => void handleManualCheckIn(true)}
                      >
                        Check In at {activeDelivery.parcel.destinationHub.code}{" "}
                        Hub Coordinates
                      </Button>
                    </div>
                  </div>

                  {/* Final Delivery OTP Confirmation & 2h Fraud Hold */}
                  <DeliveryConfirmationCard
                    parcelId={activeDelivery.parcel.id}
                    trackingCode={activeDelivery.parcel.trackingCode}
                    sealCode={activeDelivery.parcel.sealCode}
                    destLat={activeDelivery.parcel.destinationHub.lat}
                    destLng={activeDelivery.parcel.destinationHub.lng}
                    onCompleted={() => {
                      tracker.stopTracking();
                      void loadActiveDeliveries();
                    }}
                  />
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
