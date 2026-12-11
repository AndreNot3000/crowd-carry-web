"use client";

import { Clock, MapPin, ShieldCheck } from "lucide-react";
import React from "react";
import { LiveTrackingMap } from "@/components/tracking/LiveTrackingMap";
import {
  useParcelLiveTracking,
  type ParcelTrackingSnapshot,
} from "@/hooks/useParcelLiveTracking";

export interface ReceiverLiveTrackingCardProps {
  deliveryPortalToken: string;
  initialSnapshot: ParcelTrackingSnapshot;
}

/**
 * Receiver-scoped live tracking card that connects directly to `/realtime`
 * using the hashed delivery portal token — no full CrowdCarry account needed.
 */
export function ReceiverLiveTrackingCard({
  deliveryPortalToken,
  initialSnapshot,
}: ReceiverLiveTrackingCardProps) {
  const { snapshot, connectionState, lastLiveEventAt, error } =
    useParcelLiveTracking({
      parcelId: initialSnapshot.parcel.id,
      deliveryPortalToken,
      initialSnapshot,
      skipInitialFetch: true,
    });

  const active = snapshot ?? initialSnapshot;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-[#0b6e4f]" />
            Live Delivery Map
          </h2>
          <p className="text-[11px] text-slate-600">
            {active.parcel.pickupHub.code} ({active.parcel.pickupHub.name}) →{" "}
            {active.parcel.destinationHub.code} ({active.parcel.destinationHub.name})
          </p>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-slate-600">
          <Clock className="h-3.5 w-3.5 text-[#0b6e4f]" />
          {lastLiveEventAt
            ? `Updated ${new Date(lastLiveEventAt).toLocaleTimeString("en-NG")}`
            : `ETA ~${active.estimatedEtaMinutes} min`}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          {error}
        </div>
      )}

      <LiveTrackingMap
        pickupHub={active.parcel.pickupHub}
        destinationHub={active.parcel.destinationHub}
        pings={active.pings}
        lastKnownLocation={active.lastKnownLocation}
        remainingKm={active.remainingKm}
        estimatedEtaMinutes={active.estimatedEtaMinutes}
        parcelStatus={active.parcel.status}
        connectionState={connectionState}
        heightClassName="h-[320px] md:h-[380px]"
      />

      <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-[11px] text-emerald-900">
        <ShieldCheck className="h-4 w-4 shrink-0 text-[#0b6e4f]" />
        <span>
          Your live tracking link is scoped strictly to parcel{" "}
          <strong className="font-mono">{active.parcel.trackingCode}</strong>.
          Collection happens safely at{" "}
          <strong>{active.parcel.destinationHub.name}</strong> with your 6-digit
          Delivery OTP.
        </span>
      </div>
    </div>
  );
}
