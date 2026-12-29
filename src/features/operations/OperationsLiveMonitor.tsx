"use client";

import {
  REALTIME_SERVER_EVENTS,
  type OpsAnomalyDetectedEvent,
  type OpsIncidentCreatedEvent,
} from "@crowdcarry/shared-types";
import Link from "next/link";
import {
  AlertTriangle,
  Clock,
  MapPin,
  Radar,
  Radio,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";
import {
  LiveTrackingMap,
  type MapSosPin,
} from "@/components/tracking/LiveTrackingMap";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  useParcelLiveTracking,
  type TrackingHubMarker,
  type TrackingPingPoint,
} from "@/hooks/useParcelLiveTracking";
import { apiFetchAuth } from "@/lib/api-client";
import {
  connectAuthenticatedRealtimeSocket,
  joinOpsRoom,
  leaveOpsRoom,
  type RealtimeSocket,
} from "@/lib/socket";

interface OpsActiveShipment {
  id: string;
  trackingCode: string;
  status: string;
  tierRequired: string;
  distanceKm: number;
  pickupHub: TrackingHubMarker;
  destinationHub: TrackingHubMarker;
  carrier: {
    id: string;
    digitalBadgeCode: string;
    tier: string;
  } | null;
  lastKnownLocation: TrackingPingPoint | null;
  remainingKm: number;
  estimatedEtaMinutes: number;
  updatedAt: string;
}

interface OpsAlertFeedItem {
  id: string;
  kind: "ANOMALY" | "INCIDENT" | "TAMPER";
  severity: string;
  parcelId: string | null;
  trackingCode?: string | null;
  title: string;
  message: string;
  timestamp: string;
}

interface OpsOpenSosPin {
  id: string;
  category: string;
  severity: string;
  status: string;
  description: string;
  lat: number;
  lng: number;
  slaDeadline: string | null;
  slaRemainingSeconds: number | null;
  slaBreached: boolean;
  slaNearBreach: boolean;
  reporter?: { fullName: string | null; phone: string } | null;
  parcel?: { id: string; trackingCode: string } | null;
}

interface OpsRecentAnomaly {
  id: string;
  parcelId: string;
  trackingCode: string | null;
  anomalyAlert: string;
  lat: number;
  lng: number;
  recordedAt: string;
}

export function OperationsLiveMonitor() {
  const [shipments, setShipments] = useState<OpsActiveShipment[]>([]);
  const [openSosPins, setOpenSosPins] = useState<OpsOpenSosPin[]>([]);
  const [recentAnomalies, setRecentAnomalies] = useState<OpsRecentAnomaly[]>([]);
  const [selectedParcelId, setSelectedParcelId] = useState<string | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [opsSocketState, setOpsSocketState] = useState<
    "CONNECTING" | "LIVE" | "OFFLINE"
  >("CONNECTING");
  const [alerts, setAlerts] = useState<OpsAlertFeedItem[]>([]);
  const [scanning, setScanning] = useState(false);
  const [scanSummary, setScanSummary] = useState<string | null>(null);

  const loadShipments = useCallback(async () => {
    setLoadingList(true);
    setListError(null);
    try {
      const [activeRes, overviewRes] = await Promise.all([
        apiFetchAuth<{
          trackingIntervalSeconds: number;
          shipments: OpsActiveShipment[];
        }>("/tracking/ops/active"),
        apiFetchAuth<{
          openSosPins: OpsOpenSosPin[];
          recentAnomalies: OpsRecentAnomaly[];
        }>("/ops/live-overview").catch(() => ({
          openSosPins: [] as OpsOpenSosPin[],
          recentAnomalies: [] as OpsRecentAnomaly[],
        })),
      ]);
      setShipments(activeRes.shipments);
      setOpenSosPins(overviewRes.openSosPins || []);
      setRecentAnomalies(overviewRes.recentAnomalies || []);
      setSelectedParcelId((prev) => {
        if (prev && activeRes.shipments.some((s) => s.id === prev)) return prev;
        return activeRes.shipments[0]?.id ?? null;
      });
    } catch (err) {
      setListError((err as Error).message);
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    void loadShipments();
  }, [loadShipments]);

  // Connect to `ops:alerts` room for real-time anomaly & tamper incident alerts
  useEffect(() => {
    let cancelled = false;
    let activeSocket: RealtimeSocket | null = null;

    const connectOps = async () => {
      try {
        const socket = await connectAuthenticatedRealtimeSocket();
        if (cancelled) {
          socket.disconnect();
          return;
        }
        activeSocket = socket;

        const subscribeOps = async () => {
          const ack = await joinOpsRoom(socket);
          if (!cancelled) {
            setOpsSocketState(ack.ok ? "LIVE" : "OFFLINE");
          }
        };

        socket.on("connect", () => void subscribeOps());
        socket.on("disconnect", () => {
          if (!cancelled) setOpsSocketState("OFFLINE");
        });

        socket.on(
          REALTIME_SERVER_EVENTS.OPS_ANOMALY_DETECTED,
          (ev: OpsAnomalyDetectedEvent) => {
            setAlerts((prev) =>
              [
                {
                  id: `${ev.parcelId}-${ev.anomalyType}-${ev.detectedAt}`,
                  kind: "ANOMALY" as const,
                  severity: ev.severity,
                  parcelId: ev.parcelId,
                  trackingCode: ev.trackingCode,
                  title: `${ev.anomalyType} · ${ev.trackingCode}`,
                  message: ev.message,
                  timestamp: ev.detectedAt,
                },
                ...prev,
              ].slice(0, 30)
            );
          }
        );

        const pushIncident =
          (kind: "INCIDENT" | "TAMPER") => (ev: OpsIncidentCreatedEvent) => {
            setAlerts((prev) =>
              [
                {
                  id: `${kind}-${ev.incidentId}-${ev.createdAt}`,
                  kind,
                  severity: ev.severity,
                  parcelId: ev.parcelId,
                  trackingCode: ev.trackingCode,
                  title: `${kind} (${ev.category}) · ${ev.trackingCode || "Unlinked"}`,
                  message: ev.description,
                  timestamp: ev.createdAt,
                },
                ...prev,
              ].slice(0, 30)
            );
          };

        socket.on(
          REALTIME_SERVER_EVENTS.OPS_INCIDENT_CREATED,
          (ev: OpsIncidentCreatedEvent) => {
            pushIncident("INCIDENT")(ev);
            void loadShipments();
          }
        );
        socket.on(
          REALTIME_SERVER_EVENTS.OPS_TAMPER_FLAGGED,
          pushIncident("TAMPER")
        );

        if (socket.connected) {
          void subscribeOps();
        }
      } catch {
        if (!cancelled) setOpsSocketState("OFFLINE");
      }
    };

    void connectOps();

    return () => {
      cancelled = true;
      if (activeSocket) {
        void leaveOpsRoom(activeSocket);
        activeSocket.disconnect();
      }
    };
  }, []);

  const {
    snapshot: selectedTracking,
    loading: loadingSelected,
    connectionState: parcelSocketState,
    refresh: refreshSelected,
  } = useParcelLiveTracking({ parcelId: selectedParcelId });

  const handleManualScan = async () => {
    setScanning(true);
    setScanSummary(null);
    try {
      const res = await apiFetchAuth<{
        scannedParcels: number;
        newlyFlaggedCount: number;
      }>("/tracking/anomalies/scan", { method: "POST" });
      setScanSummary(
        `Scanned ${res.scannedParcels} active parcel(s) · ${res.newlyFlaggedCount} new anomaly alert(s) flagged.`
      );
      await loadShipments();
    } catch (err) {
      setScanSummary(`Scan failed: ${(err as Error).message}`);
    } finally {
      setScanning(false);
    }
  };

  const mapSosPins: MapSosPin[] = openSosPins.map((p) => ({
    id: p.id,
    lat: p.lat,
    lng: p.lng,
    category: p.category,
    severity: p.severity,
    status: p.status,
    label: p.reporter?.fullName || p.parcel?.trackingCode || undefined,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Live Operations Tracking &amp; Anomaly Desk
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            Monitor active IN_TRANSIT corridors, PostGIS hub geofences, and
            real-time Socket.IO anomaly alerts (`ops:alerts`).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold ${
              opsSocketState === "LIVE"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-amber-200 bg-amber-50 text-amber-800"
            }`}
          >
            <Radio className="h-3.5 w-3.5" />
            Ops Alerts: {opsSocketState}
          </span>
          <button
            type="button"
            disabled={scanning}
            onClick={() => void handleManualScan()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b6e4f] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#095a40] disabled:opacity-60"
          >
            <Radar className="h-3.5 w-3.5" />
            {scanning ? "Scanning..." : "Run Anomaly Scan"}
          </button>
          <button
            type="button"
            onClick={() => {
              void loadShipments();
              void refreshSelected();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {scanSummary && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
          {scanSummary}
        </div>
      )}

      {listError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900"
        >
          {listError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Active Shipments List */}
        <Card className="lg:col-span-4">
          <CardHeader className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-[#0b6e4f]" />
              Active Transit Shipments ({shipments.length})
            </h2>
          </CardHeader>
          <CardContent className="pt-3">
            {loadingList ? (
              <p className="text-xs text-slate-500">Loading active trips...</p>
            ) : shipments.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500">
                No parcels are currently `IN_TRANSIT`, `AT_HUB_B`, or
                `TAMPER_SUSPECTED`.
              </div>
            ) : (
              <div className="space-y-2 max-h-[440px] overflow-y-auto pr-1">
                {shipments.map((s) => {
                  const active = s.id === selectedParcelId;
                  const hasAlert = Boolean(
                    s.lastKnownLocation?.anomalyAlert ||
                      s.status === "TAMPER_SUSPECTED"
                  );
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedParcelId(s.id)}
                      className={`w-full rounded-xl border p-3 text-left text-xs transition ${
                        active
                          ? "border-[#0b6e4f] bg-emerald-50/70 ring-1 ring-[#0b6e4f]/30"
                          : "border-slate-200 bg-white hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-slate-900">
                          {s.trackingCode}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            hasAlert
                              ? "bg-rose-100 text-rose-800"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {s.status}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-slate-600">
                        {s.pickupHub.code} → {s.destinationHub.code} ·{" "}
                        {s.remainingKm.toFixed(1)} km · ~{s.estimatedEtaMinutes}m
                      </div>
                      {s.carrier && (
                        <div className="mt-1 font-mono text-[10px] text-slate-500">
                          Carrier: {s.carrier.digitalBadgeCode} ({s.carrier.tier})
                        </div>
                      )}
                      {s.lastKnownLocation?.anomalyAlert && (
                        <div className="mt-1.5 flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-1 text-[10px] font-semibold text-rose-800">
                          <AlertTriangle className="h-3 w-3 shrink-0" />
                          <span className="truncate">
                            {s.lastKnownLocation.anomalyAlert}
                          </span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Live Map Viewport for Selected Shipment */}
        <div className="lg:col-span-8 space-y-4">
          {selectedTracking ? (
            <LiveTrackingMap
              pickupHub={selectedTracking.parcel.pickupHub}
              destinationHub={selectedTracking.parcel.destinationHub}
              pings={selectedTracking.pings}
              lastKnownLocation={selectedTracking.lastKnownLocation}
              remainingKm={selectedTracking.remainingKm}
              estimatedEtaMinutes={selectedTracking.estimatedEtaMinutes}
              parcelStatus={selectedTracking.parcel.status}
              connectionState={parcelSocketState}
              sosPins={mapSosPins}
              heightClassName="h-[380px] md:h-[440px]"
            />
          ) : (
            <Card>
              <CardContent className="flex h-[380px] items-center justify-center text-xs text-slate-500">
                {loadingSelected
                  ? "Loading live tracking map..."
                  : "Select an active shipment on the left to inspect its live corridor map and PostGIS geofences."}
              </CardContent>
            </Card>
          )}

          {/* Open SOS Pins Panel */}
          <Card className={openSosPins.length > 0 ? "border-rose-300" : undefined}>
            <CardHeader className="border-b border-slate-100 pb-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                  <ShieldAlert className="h-4 w-4 text-rose-600" />
                  Active SOS Emergency Pins ({openSosPins.length})
                </h2>
                <Link
                  href="/operations/incidents"
                  className="text-xs font-bold text-rose-700 hover:underline"
                >
                  Open Incident Triage Queue →
                </Link>
              </div>
            </CardHeader>
            <CardContent className="pt-3">
              {openSosPins.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No open carrier SOS pins on the map right now.
                </p>
              ) : (
                <div className="space-y-2 max-h-52 overflow-y-auto">
                  {openSosPins.map((pin) => (
                    <div
                      key={pin.id}
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                        pin.slaNearBreach || pin.slaBreached
                          ? "border-rose-500 bg-rose-50"
                          : "border-rose-200 bg-white"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-rose-900">
                          [{pin.severity}] {pin.category.replace(/_/g, " ")} ·{" "}
                          {pin.status}
                        </div>
                        <div className="font-mono text-[10px] text-slate-600">
                          GPS: {pin.lat.toFixed(4)}, {pin.lng.toFixed(4)} ·{" "}
                          {pin.reporter?.fullName || pin.reporter?.phone || "Carrier"}
                          {pin.parcel?.trackingCode
                            ? ` · ${pin.parcel.trackingCode}`
                            : ""}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {pin.status === "OPEN" && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                              pin.slaBreached || pin.slaNearBreach
                                ? "animate-pulse bg-rose-600 text-white"
                                : "bg-amber-100 text-amber-900"
                            }`}
                          >
                            <Clock className="h-3 w-3" />
                            {pin.slaBreached
                              ? "SLA BREACHED"
                              : `${Math.max(0, Math.ceil((pin.slaRemainingSeconds ?? 0) / 60))}m left`}
                          </span>
                        )}
                        {pin.parcel?.id && (
                          <button
                            type="button"
                            onClick={() => setSelectedParcelId(pin.parcel!.id)}
                            className="rounded-lg border border-rose-300 bg-white px-2 py-0.5 text-[10px] font-bold text-rose-800 hover:bg-rose-100"
                          >
                            Focus
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Real-Time Operations Anomaly & Tamper Alert Feed */}
          <Card>
            <CardHeader className="border-b border-slate-100 pb-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <ShieldAlert className="h-4 w-4 text-rose-600" />
                Live Anomaly &amp; Tamper Alert Feed (
                {alerts.length + recentAnomalies.length})
              </h2>
            </CardHeader>
            <CardContent className="pt-3">
              {alerts.length === 0 && recentAnomalies.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Listening on <span className="font-mono">ops:alerts</span>.
                  Route deviations, prolonged stops, missing GPS signals, and
                  seal tamper alerts will stream here automatically.
                </p>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {alerts.map((a) => (
                    <div
                      key={a.id}
                      className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2 text-xs"
                    >
                      <div>
                        <div className="font-bold text-rose-900">
                          [{a.severity}] {a.title}
                        </div>
                        <div className="text-[11px] text-rose-800">
                          {a.message}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {a.parcelId && (
                          <button
                            type="button"
                            onClick={() => setSelectedParcelId(a.parcelId)}
                            className="rounded-lg border border-rose-300 bg-white px-2 py-0.5 text-[10px] font-bold text-rose-800 hover:bg-rose-100"
                          >
                            Focus Map
                          </button>
                        )}
                        <span className="font-mono text-[10px] text-rose-700">
                          {new Date(a.timestamp).toLocaleTimeString("en-NG")}
                        </span>
                      </div>
                    </div>
                  ))}
                  {recentAnomalies.map((anom) => (
                    <div
                      key={anom.id}
                      className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/60 px-3 py-2 text-xs"
                    >
                      <div>
                        <div className="font-bold text-amber-950">
                          [GPS ANOMALY] {anom.trackingCode || anom.parcelId.slice(0, 8)}
                        </div>
                        <div className="text-[11px] text-amber-900">
                          {anom.anomalyAlert}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedParcelId(anom.parcelId)}
                          className="rounded-lg border border-amber-300 bg-white px-2 py-0.5 text-[10px] font-bold text-amber-900 hover:bg-amber-100"
                        >
                          Focus Map
                        </button>
                        <span className="font-mono text-[10px] text-amber-800">
                          {new Date(anom.recordedAt).toLocaleTimeString("en-NG")}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
