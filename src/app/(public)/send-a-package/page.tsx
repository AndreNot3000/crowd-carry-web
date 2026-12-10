import type { Metadata } from "next";
import React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  KeyRound,
  Lock,
  MapPin,
  Package,
  ShieldCheck,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Send a Package | Sealed Hub-to-Hub Delivery | CrowdCarry",
  description:
    "Send parcels up to 30 kg across Lagos and inter-city corridors with serialized tamper seals, live tracking, and 6-digit OTP release.",
};

export default function SendAPackagePage() {
  return (
    <div className="mx-auto max-w-6xl space-y-12 px-4 py-14 sm:px-6 lg:px-8">
      <div className="max-w-3xl space-y-4">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-[#0b6e4f]">
          <Package className="h-3.5 w-3.5" /> Shipper Experience
        </span>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          Ship across Lagos and inter-city corridors with sealed, live-tracked peace of mind.
        </h1>
        <p className="text-base leading-relaxed text-slate-600">
          Built for Nigerian social commerce sellers, SMEs, and individuals
          shipping up to 30 kg per parcel. Pay only for route distance and size
          tier — not legacy courier overhead.
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <Link
            href="/register"
            className="rounded-xl bg-[#0b6e4f] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Create Shipper Account
          </Link>
          <Link
            href="/login"
            className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800"
          >
            Log in to Send Parcel
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
          <Lock className="h-6 w-6 text-[#0b6e4f]" />
          <h2 className="text-lg font-bold text-slate-900">
            Serialized Tamper Seals &amp; Photo Proof
          </h2>
          <p className="text-xs leading-relaxed text-slate-600">
            Drop your parcel at your nearest private partner hub. Our Hub
            Operator binds a numbered physical seal and captures a SHA-256 photo
            hash before any carrier touches it.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
          <MapPin className="h-6 w-6 text-[#0b6e4f]" />
          <h2 className="text-lg font-bold text-slate-900">
            Real-Time Map &amp; Deviation Alerts
          </h2>
          <p className="text-xs leading-relaxed text-slate-600">
            Watch live GPS updates and hub geofence check-ins from dispatch to
            arrival, with automatic alerts if a carrier deviates off-route or
            loses signal.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
          <KeyRound className="h-6 w-6 text-[#0b6e4f]" />
          <h2 className="text-lg font-bold text-slate-900">
            Receiver OTP Without App Friction
          </h2>
          <p className="text-xs leading-relaxed text-slate-600">
            Your customer receives a secure delivery tracking link with their
            one-time 6-digit OTP. Payout only unlocks once the OTP and intact
            seal proof photo are submitted.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
          <ShieldCheck className="h-6 w-6 text-[#0b6e4f]" />
          <h2 className="text-lg font-bold text-slate-900">
            Prohibited Items &amp; Value Protection
          </h2>
          <p className="text-xs leading-relaxed text-slate-600">
            Optional parcel protection covers declared value against loss or
            tamper. Firearms, narcotics, flammables, and contraband are strictly
            prohibited and subject to random hub inspection.
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <h3 className="text-sm font-bold text-slate-900">
          What you need to ship your first parcel
        </h3>
        <div className="mt-3 grid grid-cols-1 gap-3 text-xs text-slate-700 sm:grid-cols-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#0b6e4f]" />
            Pickup Hub A &amp; Destination Hub B
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#0b6e4f]" />
            Recipient Name &amp; Nigerian Phone
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#0b6e4f]" />
            Paystack Card, Transfer, or USSD
          </div>
        </div>
      </div>
    </div>
  );
}
