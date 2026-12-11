"use client";

import {
  ArrowLeft,
  Clock,
  MapPin,
  Radio,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import Link from "next/link";
import React from "react";
import { LiveTrackingMap } from "@/components/tracking/LiveTrackingMap";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { useParcelLiveTracking } from "@/hooks/useParcelLiveTracking";
import { parcelBadgeClass } from "../types";

export function ShipperLiveTrackingPanel({
  parcelId,
  compact = false,
}: {
  parcelId: string;
  compact?: boolean;
}) {
  const {
    snapshot,
    loading,
    error,
    connectionState,
    lastLiveEventAt,
    liveUpdateCount,
    refresh,
  } = useParcelLiveTracking({ parcelId });

  if (loading && !snapshot) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-xs text-slate-500">
        Loading live corridor telemetry &amp; Socket.IO tracking feed...
      </div>
    );
  }

  if (error && !snapshot) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900"
      >
        {error}
      </div>
    );
  }

  if (!snapshot) return null;

  const { parcel, pings, lastKnownLocation, remainingKm, estimatedEtaMinutes } =
    snapshot;

  return (
    <div className="space-y-4">
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              href={`/shipper/parcels/${parcel.id}`}
              className="mb-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[#0b6e4f] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Parcel Details
            </Link>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-mono text-2xl font-black text-slate-900">
                {parcel.trackingCode}
              </h1>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${parcelBadgeClass(parcel.status)}`}
              >
                {parcel.status}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              {parcel.pickupHub.code} ({parcel.pickupHub.name}) →{" "}
              {parcel.destinationHub.code} ({parcel.destinationHub.name})
            </p>
          </div>

          <button
            type="button"
            onClick={() => void refresh()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Telemetry
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <LiveTrackingMap
        pickupHub={parcel.pickupHub}
        destinationHub={parcel.destinationHub}
        pings={pings}
        lastKnownLocation={lastKnownLocation}
        remainingKm={remainingKm}
        estimatedEtaMinutes={estimatedEtaMinutes}
        parcelStatus={parcel.status}
        connectionState={connectionState}
        heightClassName={compact ? "h-[320px]" : "h-[400px] md:h-[460px]"}
      />

      {!compact && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card>
            <CardContent className="pt-4 text-xs">
              <div className="flex items-center gap-1.5 text-slate-500">
                <Clock className="h-3.5 w-3.5 text-[#0b6e4f]" />
                Estimated Arrival
              </div>
              <div className="mt-1 text-xl font-black text-slate-900">
                {parcel.status === "DELIVERED"
                  ? "Delivered"
                  : parcel.status === "AT_HUB_B"
                    ? "At Destination Hub"
                    : `~${estimatedEtaMinutes} min`}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                {remainingKm.toFixed(1)} km remaining (road-adjusted)
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-4 text-xs">
              <div className="flex items-center gap-1.5 text-slate-500">
                <MapPin className="h-3.5 w-3.5 text-sky-600" />
                Last Known Coordinates
              </div>
              <div className="mt-1 font-mono text-sm font-bold text-slate-900">
                {lastKnownLocation
                  ? `${lastKnownLocation.lat.toFixed(5)}, ${lastKnownLocation.lng.toFixed(5)}`
                  : "Waiting for carrier pickup"}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                {lastKnownLocation
                  ? `Recorded ${new Date(lastKnownLocation.recordedAt).toLocaleString("en-NG")}`
                  : "GPS pings start once parcel enters IN_TRANSIT"}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-4 text-xs">
              <div className="flex items-center gap-1.5 text-slate-500">
                <Radio className="h-3.5 w-3.5 text-emerald-600" />
                Real-Time Stream
              </div>
              <div className="mt-1 text-sm font-bold text-slate-900">
                {connectionState} · {liveUpdateCount} live push
                {liveUpdateCount === 1 ? "" : "es"}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                {lastLiveEventAt
                  ? `Last live event: ${new Date(lastLiveEventAt).toLocaleTimeString("en-NG")}`
                  : `Expected carrier interval: every ${snapshot.trackingIntervalSeconds}s`}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {!compact && (
        <Card>
          <CardHeader className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">
              Recent GPS Telemetry History ({pings.length})
            </h2>
          </CardHeader>
          <CardContent className="pt-3">
            {pings.length === 0 ? (
              <p className="text-xs text-slate-500">
                No GPS pings logged yet. Live updates will appear automatically as
                soon as the carrier collects the parcel at {parcel.pickupHub.code}.
              </p>
            ) : (
              <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 text-xs">
                {[...pings]
                  .reverse()
                  .slice(0, 20)
                  .map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2"
                    >
                      <div className="font-mono text-[11px] text-slate-800">
                        {p.lat.toFixed(5)}, {p.lng.toFixed(5)}
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-slate-500">
                        <span>{p.source}</span>
                        {p.speedKmh != null && (
                          <span className="font-mono">
                            {Math.round(p.speedKmh)} km/h
                          </span>
                        )}
                        <span>
                          {new Date(p.recordedAt).toLocaleTimeString("en-NG")}
                        </span>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
