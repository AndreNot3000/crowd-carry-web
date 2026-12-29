"use client";

import { importLibrary, setOptions } from "@googlemaps/js-api-loader";
import {
  Clock,
  Compass,
  LocateFixed,
  Navigation,
  Radio,
  ShieldCheck,
} from "lucide-react";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  RealtimeConnectionState,
  TrackingHubMarker,
  TrackingPingPoint,
} from "@/hooks/useParcelLiveTracking";

export interface MapSosPin {
  id: string;
  lat: number;
  lng: number;
  category: string;
  severity: string;
  status: string;
  label?: string;
}

export interface LiveTrackingMapProps {
  pickupHub: TrackingHubMarker;
  destinationHub: TrackingHubMarker;
  pings: TrackingPingPoint[];
  lastKnownLocation: TrackingPingPoint | null;
  remainingKm: number;
  estimatedEtaMinutes: number;
  parcelStatus: string;
  connectionState?: RealtimeConnectionState;
  heightClassName?: string;
  sosPins?: MapSosPin[];
}

let googleMapsOptionsInitialized = false;

function hasUsableGoogleMapsKey(): string | null {
  const raw = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() || "";
  if (
    !raw ||
    raw.length < 15 ||
    raw.toLowerCase().includes("your_") ||
    raw.toLowerCase().includes("replace_")
  ) {
    return null;
  }
  return raw;
}

function formatEtaLabel(status: string, minutes: number): string {
  if (status === "DELIVERED") return "Delivered";
  if (status === "AT_HUB_B") return "At Destination Hub";
  if (status === "CREATED" || status === "AT_HUB_A" || status === "RESERVED") {
    return `Est. ~${minutes} min once in transit`;
  }
  if (minutes < 60) return `~${minutes} min`;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `~${hrs}h ${mins}m` : `~${hrs}h`;
}

function connectionBadge(state?: RealtimeConnectionState) {
  switch (state) {
    case "LIVE":
      return {
        label: "LIVE SOCKET",
        classes: "border-emerald-200 bg-emerald-50 text-emerald-800",
        dot: "bg-emerald-500 animate-pulse",
      };
    case "CONNECTING":
    case "RECONNECTING":
      return {
        label: state === "CONNECTING" ? "CONNECTING" : "RECONNECTING",
        classes: "border-amber-200 bg-amber-50 text-amber-800",
        dot: "bg-amber-500 animate-pulse",
      };
    case "DENIED":
      return {
        label: "ACCESS DENIED",
        classes: "border-rose-200 bg-rose-50 text-rose-800",
        dot: "bg-rose-500",
      };
    default:
      return {
        label: "SNAPSHOT",
        classes: "border-slate-200 bg-slate-50 text-slate-700",
        dot: "bg-slate-400",
      };
  }
}

export function LiveTrackingMap({
  pickupHub,
  destinationHub,
  pings,
  lastKnownLocation,
  remainingKm,
  estimatedEtaMinutes,
  parcelStatus,
  connectionState,
  heightClassName = "h-[360px] md:h-[420px]",
  sosPins = [],
}: LiveTrackingMapProps) {
  const apiKey = hasUsableGoogleMapsKey();
  const [mapMode, setMapMode] = useState<"GOOGLE" | "VECTOR">(
    apiKey ? "GOOGLE" : "VECTOR"
  );
  const [mapLoadError, setMapLoadError] = useState<string | null>(null);
  const [selectedPingId, setSelectedPingId] = useState<string | null>(null);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const googleMapRef = useRef<google.maps.Map | null>(null);
  const hubAMarkerRef = useRef<google.maps.Marker | null>(null);
  const hubBMarkerRef = useRef<google.maps.Marker | null>(null);
  const hubACircleRef = useRef<google.maps.Circle | null>(null);
  const hubBCircleRef = useRef<google.maps.Circle | null>(null);
  const corridorLineRef = useRef<google.maps.Polyline | null>(null);
  const trailLineRef = useRef<google.maps.Polyline | null>(null);
  const carrierMarkerRef = useRef<google.maps.Marker | null>(null);
  const sosMarkersRef = useRef<google.maps.Marker[]>([]);
  const hasFittedBoundsRef = useRef(false);

  const fitGoogleBounds = useCallback(() => {
    const map = googleMapRef.current;
    if (!map || typeof google === "undefined") return;
    const bounds = new google.maps.LatLngBounds();
    bounds.extend({ lat: pickupHub.lat, lng: pickupHub.lng });
    bounds.extend({ lat: destinationHub.lat, lng: destinationHub.lng });
    if (lastKnownLocation) {
      bounds.extend({ lat: lastKnownLocation.lat, lng: lastKnownLocation.lng });
    }
    for (const p of pings) {
      bounds.extend({ lat: p.lat, lng: p.lng });
    }
    map.fitBounds(bounds, 56);
  }, [pickupHub, destinationHub, lastKnownLocation, pings]);

  // Initialize Google Maps instance once when API key is configured
  useEffect(() => {
    if (!apiKey || mapMode !== "GOOGLE") return;
    let cancelled = false;

    const init = async () => {
      try {
        if (!googleMapsOptionsInitialized) {
          setOptions({
            key: apiKey,
            v: "weekly",
            region: "NG",
          });
          googleMapsOptionsInitialized = true;
        }

        const mapsLib = await importLibrary("maps");
        if (cancelled || !mapContainerRef.current) return;

        const map = new mapsLib.Map(mapContainerRef.current, {
          center: {
            lat: (pickupHub.lat + destinationHub.lat) / 2,
            lng: (pickupHub.lng + destinationHub.lng) / 2,
          },
          zoom: 12,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
        });

        googleMapRef.current = map;

        hubAMarkerRef.current = new google.maps.Marker({
          map,
          position: { lat: pickupHub.lat, lng: pickupHub.lng },
          title: `Pickup Hub A: ${pickupHub.code} · ${pickupHub.name}`,
          label: { text: "A", color: "#ffffff", fontWeight: "700" },
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 12,
            fillColor: "#0b6e4f",
            fillOpacity: 1,
            strokeColor: "#ffffff",
            strokeWeight: 2,
          },
        });

        hubACircleRef.current = new google.maps.Circle({
          map,
          center: { lat: pickupHub.lat, lng: pickupHub.lng },
          radius: pickupHub.geofenceRadiusM || 180,
          strokeColor: "#0b6e4f",
          strokeOpacity: 0.7,
          strokeWeight: 1.5,
          fillColor: "#10b981",
          fillOpacity: 0.14,
        });

        hubBMarkerRef.current = new google.maps.Marker({
          map,
          position: { lat: destinationHub.lat, lng: destinationHub.lng },
          title: `Destination Hub B: ${destinationHub.code} · ${destinationHub.name}`,
          label: { text: "B", color: "#ffffff", fontWeight: "700" },
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 12,
            fillColor: "#0284c7",
            fillOpacity: 1,
            strokeColor: "#ffffff",
            strokeWeight: 2,
          },
        });

        hubBCircleRef.current = new google.maps.Circle({
          map,
          center: { lat: destinationHub.lat, lng: destinationHub.lng },
          radius: destinationHub.geofenceRadiusM || 160,
          strokeColor: "#0284c7",
          strokeOpacity: 0.7,
          strokeWeight: 1.5,
          fillColor: "#0ea5e9",
          fillOpacity: 0.14,
        });

        corridorLineRef.current = new google.maps.Polyline({
          map,
          path: [
            { lat: pickupHub.lat, lng: pickupHub.lng },
            { lat: destinationHub.lat, lng: destinationHub.lng },
          ],
          strokeOpacity: 0,
          icons: [
            {
              icon: {
                path: "M 0,-1 0,1",
                strokeOpacity: 0.55,
                strokeColor: "#64748b",
                scale: 3,
              },
              offset: "0",
              repeat: "14px",
            },
          ],
        });

        trailLineRef.current = new google.maps.Polyline({
          map,
          path: [],
          strokeColor: "#0b6e4f",
          strokeOpacity: 0.92,
          strokeWeight: 4,
        });

        carrierMarkerRef.current = new google.maps.Marker({
          map,
          visible: false,
          title: "Carrier Live Position",
          zIndex: 50,
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 10,
            fillColor: "#f59e0b",
            fillOpacity: 1,
            strokeColor: "#0f172a",
            strokeWeight: 2.5,
          },
        });

        hasFittedBoundsRef.current = false;
      } catch (err) {
        if (!cancelled) {
          setMapLoadError(
            err instanceof Error
              ? err.message
              : "Google Maps JS API could not be loaded."
          );
          setMapMode("VECTOR");
        }
      }
    };

    void init();

    return () => {
      cancelled = true;
      hubAMarkerRef.current?.setMap(null);
      hubBMarkerRef.current?.setMap(null);
      hubACircleRef.current?.setMap(null);
      hubBCircleRef.current?.setMap(null);
      corridorLineRef.current?.setMap(null);
      trailLineRef.current?.setMap(null);
      carrierMarkerRef.current?.setMap(null);
      for (const m of sosMarkersRef.current) m.setMap(null);
      sosMarkersRef.current = [];
      googleMapRef.current = null;
    };
  }, [apiKey, mapMode, pickupHub.id, destinationHub.id]);

  // Smoothly update Google Maps markers, geofences, and polyline on every live ping
  useEffect(() => {
    const map = googleMapRef.current;
    if (!map || mapMode !== "GOOGLE") return;

    hubAMarkerRef.current?.setPosition({ lat: pickupHub.lat, lng: pickupHub.lng });
    hubACircleRef.current?.setCenter({ lat: pickupHub.lat, lng: pickupHub.lng });
    hubACircleRef.current?.setRadius(pickupHub.geofenceRadiusM || 180);

    hubBMarkerRef.current?.setPosition({
      lat: destinationHub.lat,
      lng: destinationHub.lng,
    });
    hubBCircleRef.current?.setCenter({
      lat: destinationHub.lat,
      lng: destinationHub.lng,
    });
    hubBCircleRef.current?.setRadius(destinationHub.geofenceRadiusM || 160);

    corridorLineRef.current?.setPath([
      { lat: pickupHub.lat, lng: pickupHub.lng },
      { lat: destinationHub.lat, lng: destinationHub.lng },
    ]);

    const trailPath = pings.map((p) => ({ lat: p.lat, lng: p.lng }));
    trailLineRef.current?.setPath(trailPath);

    if (lastKnownLocation && carrierMarkerRef.current) {
      carrierMarkerRef.current.setPosition({
        lat: lastKnownLocation.lat,
        lng: lastKnownLocation.lng,
      });
      carrierMarkerRef.current.setVisible(true);
    } else {
      carrierMarkerRef.current?.setVisible(false);
    }

    // Sync open SOS emergency pins on Google Maps
    for (const m of sosMarkersRef.current) m.setMap(null);
    sosMarkersRef.current = [];
    if (typeof google !== "undefined" && sosPins.length > 0) {
      for (const pin of sosPins) {
        const marker = new google.maps.Marker({
          map,
          position: { lat: pin.lat, lng: pin.lng },
          title: `SOS: ${pin.category} (${pin.severity})${pin.label ? ` — ${pin.label}` : ""}`,
          label: { text: "!", color: "#ffffff", fontWeight: "800" },
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 12,
            fillColor: "#e11d48",
            fillOpacity: 1,
            strokeColor: "#ffffff",
            strokeWeight: 2.5,
          },
          zIndex: 999,
        });
        sosMarkersRef.current.push(marker);
      }
    }

    if (!hasFittedBoundsRef.current) {
      fitGoogleBounds();
      hasFittedBoundsRef.current = true;
    }
  }, [
    mapMode,
    pickupHub,
    destinationHub,
    pings,
    lastKnownLocation,
    fitGoogleBounds,
  ]);

  // Vector Corridor Fallback Projection (distortion-free tangent projection)
  const vectorProjection = useMemo(() => {
    const W = 800;
    const H = 400;
    const PAD = 68;

    const allPoints: Array<{ lat: number; lng: number }> = [
      { lat: pickupHub.lat, lng: pickupHub.lng },
      { lat: destinationHub.lat, lng: destinationHub.lng },
      ...pings.map((p) => ({ lat: p.lat, lng: p.lng })),
      ...sosPins.map((s) => ({ lat: s.lat, lng: s.lng })),
    ];
    if (lastKnownLocation) {
      allPoints.push({ lat: lastKnownLocation.lat, lng: lastKnownLocation.lng });
    }

    const midLat =
      allPoints.reduce((acc, p) => acc + p.lat, 0) / Math.max(1, allPoints.length);
    const cosLat = Math.max(0.2, Math.cos((midLat * Math.PI) / 180));

    const projectedRaw = allPoints.map((p) => ({
      x: p.lng * cosLat,
      y: p.lat,
    }));

    let minX = Math.min(...projectedRaw.map((p) => p.x));
    let maxX = Math.max(...projectedRaw.map((p) => p.x));
    let minY = Math.min(...projectedRaw.map((p) => p.y));
    let maxY = Math.max(...projectedRaw.map((p) => p.y));

    const spanX = Math.max(maxX - minX, 0.02);
    const spanY = Math.max(maxY - minY, 0.02);
    const padX = spanX * 0.16;
    const padY = spanY * 0.16;
    minX -= padX;
    maxX += padX;
    minY -= padY;
    maxY += padY;

    const availW = W - PAD * 2;
    const availH = H - PAD * 2;
    const scale = Math.min(availW / (maxX - minX), availH / (maxY - minY));

    const contentW = (maxX - minX) * scale;
    const contentH = (maxY - minY) * scale;
    const offsetX = PAD + (availW - contentW) / 2;
    const offsetY = PAD + (availH - contentH) / 2;

    const toSvg = (lat: number, lng: number) => ({
      x: Number((offsetX + (lng * cosLat - minX) * scale).toFixed(1)),
      y: Number((offsetY + (maxY - lat) * scale).toFixed(1)),
    });

    // Convert metres to SVG pixels (clamped so hub geofence circles remain visible)
    const metersToSvgRadius = (meters: number) => {
      const deg = meters / 111_320;
      return Math.max(16, Math.min(44, deg * scale));
    };

    const hubAPos = toSvg(pickupHub.lat, pickupHub.lng);
    const hubBPos = toSvg(destinationHub.lat, destinationHub.lng);
    const carrierPos = lastKnownLocation
      ? toSvg(lastKnownLocation.lat, lastKnownLocation.lng)
      : null;

    const trailPoints = pings.map((p) => ({
      ...p,
      ...toSvg(p.lat, p.lng),
    }));

    const projectedSosPins = sosPins.map((s) => ({
      ...s,
      ...toSvg(s.lat, s.lng),
    }));

    const polylineAttr = trailPoints.map((p) => `${p.x},${p.y}`).join(" ");

    // Scale bar: 100 px corresponds to kmSpan
    const kmPerPixel = (1 / scale) * 111.32;
    const scaleBarKm = Number((kmPerPixel * 96).toFixed(1));

    return {
      W,
      H,
      hubAPos,
      hubBPos,
      hubARadiusPx: metersToSvgRadius(pickupHub.geofenceRadiusM || 180),
      hubBRadiusPx: metersToSvgRadius(destinationHub.geofenceRadiusM || 160),
      carrierPos,
      trailPoints,
      projectedSosPins,
      polylineAttr,
      scaleBarKm,
    };
  }, [pickupHub, destinationHub, pings, lastKnownLocation, sosPins]);

  const badge = connectionBadge(connectionState);
  const selectedPing = selectedPingId
    ? pings.find((p) => p.id === selectedPingId) ?? null
    : null;

  // Hardening (P4-F08): explicitly distinguish stale last-known coordinates (>10m old) from live GPS
  const locationAgeMinutes = lastKnownLocation
    ? Math.max(
        0,
        Math.floor(
          (Date.now() - new Date(lastKnownLocation.recordedAt).getTime()) /
            60_000
        )
      )
    : null;
  const isStaleLocation =
    parcelStatus === "IN_TRANSIT" &&
    locationAgeMinutes !== null &&
    locationAgeMinutes >= 10;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Top Telemetry HUD Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge.classes}`}
          >
            <span className={`h-2 w-2 rounded-full ${badge.dot}`} />
            {badge.label}
          </span>
          {isStaleLocation && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
              STALE LOCATION ({locationAgeMinutes}m ago)
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 font-semibold text-slate-800">
            <Clock className="h-3.5 w-3.5 text-[#0b6e4f]" />
            {formatEtaLabel(parcelStatus, estimatedEtaMinutes)}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 font-mono text-[11px] text-slate-700">
            <Navigation className="h-3 w-3 text-sky-600" />
            {remainingKm.toFixed(1)} km left
          </span>
          {lastKnownLocation?.speedKmh != null && (
            <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 font-mono text-[11px] text-slate-600">
              {Math.round(lastKnownLocation.speedKmh)} km/h
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {mapMode === "GOOGLE" && (
            <button
              type="button"
              onClick={fitGoogleBounds}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
            >
              <LocateFixed className="h-3.5 w-3.5 text-[#0b6e4f]" />
              Recenter
            </button>
          )}
          <span className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
            {mapMode === "GOOGLE" ? "Google Maps Live" : "Vector Corridor Map"}
          </span>
        </div>
      </div>

      {/* Main Map Viewport */}
      <div className={`relative w-full ${heightClassName} bg-slate-950`}>
        {mapMode === "GOOGLE" ? (
          <div ref={mapContainerRef} className="h-full w-full" />
        ) : (
          <div className="relative h-full w-full overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950/90">
            <svg
              viewBox={`0 0 ${vectorProjection.W} ${vectorProjection.H}`}
              className="h-full w-full"
              role="img"
              aria-label={`Live tracking corridor map from ${pickupHub.code} to ${destinationHub.code}`}
            >
              <defs>
                <pattern
                  id="cc-map-grid"
                  width="40"
                  height="40"
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d="M 40 0 L 0 0 0 40"
                    fill="none"
                    stroke="rgba(148, 163, 184, 0.10)"
                    strokeWidth="1"
                  />
                </pattern>
                <linearGradient
                  id="cc-trail-grad"
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <stop offset="0%" stopColor="#10b981" />
                  <stop offset="100%" stopColor="#f59e0b" />
                </linearGradient>
              </defs>

              {/* Coordinate Grid Background */}
              <rect
                width={vectorProjection.W}
                height={vectorProjection.H}
                fill="url(#cc-map-grid)"
              />

              {/* Planned Hub A -> Hub B Corridor Line */}
              <line
                x1={vectorProjection.hubAPos.x}
                y1={vectorProjection.hubAPos.y}
                x2={vectorProjection.hubBPos.x}
                y2={vectorProjection.hubBPos.y}
                stroke="rgba(148, 163, 184, 0.45)"
                strokeWidth="2.5"
                strokeDasharray="8 7"
              />

              {/* Hub A Geofence Circle */}
              <circle
                cx={vectorProjection.hubAPos.x}
                cy={vectorProjection.hubAPos.y}
                r={vectorProjection.hubARadiusPx}
                fill="rgba(16, 185, 129, 0.16)"
                stroke="#10b981"
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />

              {/* Hub B Geofence Circle */}
              <circle
                cx={vectorProjection.hubBPos.x}
                cy={vectorProjection.hubBPos.y}
                r={vectorProjection.hubBRadiusPx}
                fill="rgba(14, 165, 233, 0.16)"
                stroke="#38bdf8"
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />

              {/* Live GPS Ping History Polyline */}
              {vectorProjection.trailPoints.length >= 2 && (
                <polyline
                  points={vectorProjection.polylineAttr}
                  fill="none"
                  stroke="url(#cc-trail-grad)"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Historical GPS Ping Nodes */}
              {vectorProjection.trailPoints.map((pt, idx) => {
                const isLast = idx === vectorProjection.trailPoints.length - 1;
                if (isLast) return null;
                return (
                  <g
                    key={pt.id}
                    className="cursor-pointer"
                    onClick={() => setSelectedPingId(pt.id)}
                  >
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={selectedPingId === pt.id ? 6 : 4}
                      fill={pt.anomalyAlert ? "#f43f5e" : "#34d399"}
                      stroke="#0f172a"
                      strokeWidth="1.5"
                    />
                  </g>
                );
              })}

              {/* Hub A Marker */}
              <g>
                <circle
                  cx={vectorProjection.hubAPos.x}
                  cy={vectorProjection.hubAPos.y}
                  r="13"
                  fill="#0b6e4f"
                  stroke="#ffffff"
                  strokeWidth="2.5"
                />
                <text
                  x={vectorProjection.hubAPos.x}
                  y={vectorProjection.hubAPos.y + 4}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="11"
                  fontWeight="800"
                >
                  A
                </text>
                <text
                  x={vectorProjection.hubAPos.x}
                  y={vectorProjection.hubAPos.y + vectorProjection.hubARadiusPx + 15}
                  textAnchor="middle"
                  fill="#a7f3d0"
                  fontSize="11"
                  fontWeight="700"
                >
                  {pickupHub.code} ({pickupHub.geofenceRadiusM || 180}m)
                </text>
              </g>

              {/* Hub B Marker */}
              <g>
                <circle
                  cx={vectorProjection.hubBPos.x}
                  cy={vectorProjection.hubBPos.y}
                  r="13"
                  fill="#0284c7"
                  stroke="#ffffff"
                  strokeWidth="2.5"
                />
                <text
                  x={vectorProjection.hubBPos.x}
                  y={vectorProjection.hubBPos.y + 4}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="11"
                  fontWeight="800"
                >
                  B
                </text>
                <text
                  x={vectorProjection.hubBPos.x}
                  y={vectorProjection.hubBPos.y + vectorProjection.hubBRadiusPx + 15}
                  textAnchor="middle"
                  fill="#bae6fd"
                  fontSize="11"
                  fontWeight="700"
                >
                  {destinationHub.code} ({destinationHub.geofenceRadiusM || 160}m)
                </text>
              </g>

              {/* Live Carrier Marker */}
              {vectorProjection.carrierPos && (
                <g
                  className="cursor-pointer"
                  onClick={() =>
                    lastKnownLocation && setSelectedPingId(lastKnownLocation.id)
                  }
                >
                  <circle
                    cx={vectorProjection.carrierPos.x}
                    cy={vectorProjection.carrierPos.y}
                    r="20"
                    fill="rgba(245, 158, 11, 0.25)"
                  >
                    <animate
                      attributeName="r"
                      values="12;24;12"
                      dur="2s"
                      repeatCount="indefinite"
                    />
                    <animate
                      attributeName="opacity"
                      values="0.7;0.1;0.7"
                      dur="2s"
                      repeatCount="indefinite"
                    />
                  </circle>
                  <circle
                    cx={vectorProjection.carrierPos.x}
                    cy={vectorProjection.carrierPos.y}
                    r="9.5"
                    fill="#f59e0b"
                    stroke="#ffffff"
                    strokeWidth="2.5"
                  />
                  <text
                    x={vectorProjection.carrierPos.x}
                    y={vectorProjection.carrierPos.y - 16}
                    textAnchor="middle"
                    fill="#fef3c7"
                    fontSize="11"
                    fontWeight="700"
                  >
                    Carrier Live
                  </text>
                </g>
              )}

              {/* Open SOS Incident Pins */}
              {vectorProjection.projectedSosPins.map((pin) => (
                <g key={pin.id}>
                  <circle
                    cx={pin.x}
                    cy={pin.y}
                    r="22"
                    fill="rgba(225, 29, 72, 0.3)"
                  >
                    <animate
                      attributeName="r"
                      values="12;26;12"
                      dur="1.4s"
                      repeatCount="indefinite"
                    />
                    <animate
                      attributeName="opacity"
                      values="0.85;0.15;0.85"
                      dur="1.4s"
                      repeatCount="indefinite"
                    />
                  </circle>
                  <circle
                    cx={pin.x}
                    cy={pin.y}
                    r="11"
                    fill="#e11d48"
                    stroke="#ffffff"
                    strokeWidth="2.5"
                  />
                  <text
                    x={pin.x}
                    y={pin.y + 4}
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize="11"
                    fontWeight="900"
                  >
                    !
                  </text>
                  <text
                    x={pin.x}
                    y={pin.y - 16}
                    textAnchor="middle"
                    fill="#fecdd3"
                    fontSize="10"
                    fontWeight="800"
                  >
                    SOS · {pin.category.replace(/_/g, " ")}
                  </text>
                </g>
              ))}
            </svg>

            {/* Compass & Scale Bar Overlay */}
            <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2 rounded-lg border border-white/10 bg-slate-900/80 px-2.5 py-1.5 text-[10px] text-slate-200 backdrop-blur">
              <Compass className="h-3.5 w-3.5 text-emerald-400" />
              <span className="font-mono">N ↑</span>
              <span className="text-slate-500">|</span>
              <span className="font-mono">
                Scale ~{vectorProjection.scaleBarKm} km
              </span>
            </div>

            {/* Selected Ping Inspector Tooltip */}
            {selectedPing && (
              <div className="absolute right-3 top-3 max-w-xs rounded-xl border border-white/15 bg-slate-900/90 p-2.5 text-[11px] text-slate-100 shadow-lg backdrop-blur">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-bold text-amber-300">GPS Waypoint</span>
                  <button
                    type="button"
                    onClick={() => setSelectedPingId(null)}
                    className="text-[10px] text-slate-400 hover:text-white"
                  >
                    Close
                  </button>
                </div>
                <div className="mt-1 font-mono text-[10px] text-slate-300">
                  {selectedPing.lat.toFixed(5)}, {selectedPing.lng.toFixed(5)}
                </div>
                <div className="mt-0.5 text-[10px] text-slate-400">
                  {new Date(selectedPing.recordedAt).toLocaleString("en-NG")}
                  {selectedPing.speedKmh != null
                    ? ` · ${Math.round(selectedPing.speedKmh)} km/h`
                    : ""}
                </div>
              </div>
            )}

            {/* Subtle Local-Dev Mode Hint */}
            <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg border border-white/10 bg-slate-900/75 px-2.5 py-1 text-[10px] text-slate-300 backdrop-blur">
              {mapLoadError
                ? `Google Maps unavailable (${mapLoadError}) — showing live vector corridor`
                : "Vector corridor mode active (configure NEXT_PUBLIC_GOOGLE_MAPS_API_KEY for Google Maps street tiles)"}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Legend & Coordinate Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-white px-4 py-2.5 text-[11px] text-slate-600">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#0b6e4f]" />
            Hub A: <strong className="text-slate-900">{pickupHub.code}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-600" />
            Hub B: <strong className="text-slate-900">{destinationHub.code}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
            Carrier ({pings.length} ping{pings.length === 1 ? "" : "s"})
          </span>
          <span className="inline-flex items-center gap-1 text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-[#0b6e4f]" />
            PostGIS Geofences Active
          </span>
        </div>

        <div className="flex items-center gap-1.5 font-mono text-[10px] text-slate-500">
          <Radio className="h-3 w-3 text-emerald-600" />
          {lastKnownLocation
            ? `Last fix: ${lastKnownLocation.lat.toFixed(4)}, ${lastKnownLocation.lng.toFixed(4)} (${new Date(lastKnownLocation.recordedAt).toLocaleTimeString("en-NG")})`
            : "Awaiting first IN_TRANSIT GPS ping"}
        </div>
      </div>
    </div>
  );
}
