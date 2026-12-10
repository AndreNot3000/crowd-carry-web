import type { Metadata } from "next";
import React from "react";
import Link from "next/link";
import {
  Camera,
  CheckCircle2,
  KeyRound,
  Lock,
  Navigation,
  PackageCheck,
  QrCode,
  Wallet,
} from "lucide-react";

export const metadata: Metadata = {
  title: "How CrowdCarry Works | Private Hub Handover & Custody Lifecycle",
  description:
    "Step-by-step lifecycle from shipper Paystack checkout and Hub A sealing to dual-QR carrier handover and receiver OTP confirmation.",
};

const STAGES = [
  {
    num: "01",
    title: "Order & Paystack-Processed Payment",
    desc: "Shipper selects Pickup Hub A and Destination Hub B, enters weight/dimensions and declared value, accepts the prohibited-items declaration, and pays via Paystack.",
    icon: Wallet,
  },
  {
    num: "02",
    title: "Hub A Check-In & Physical Seal Binding",
    desc: "At Hub A, the Hub Operator inspects for prohibited goods, applies a serialized tamper-evident seal, photographs the sealed parcel, and commits a SHA-256 hash-chained custody event.",
    icon: Lock,
  },
  {
    num: "03",
    title: "Atomic 15-Minute Carrier Reservation",
    desc: "A KYC-verified carrier whose tier matches the parcel reserves the load for 15 minutes and heads to the private Hub A premises.",
    icon: PackageCheck,
  },
  {
    num: "04",
    title: "Dual-QR Geofenced Handover",
    desc: "Hub Operator scans the carrier's rotating 30-second QR, the parcel QR, and the seal serial inside the Hub A PostGIS geofence before handing over the package.",
    icon: QrCode,
  },
  {
    num: "05",
    title: "Live Corridor GPS Tracking & SOS",
    desc: "During active transit, browser GPS updates track progress while Operations monitors route deviations, prolonged stops, and one-tap SOS alerts.",
    icon: Navigation,
  },
  {
    num: "06",
    title: "Receiver OTP, Proof Photo & Settlement",
    desc: "Receiver opens their secure delivery link, provides the 6-digit OTP upon verifying an intact seal, proof photo uploads, and carrier funds release after the 2-hour fraud hold.",
    icon: KeyRound,
  },
];

export default function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-12 px-4 py-14 sm:px-6 lg:px-8">
      <div className="max-w-3xl space-y-3">
        <span className="text-xs font-bold uppercase tracking-wider text-[#0b6e4f]">
          End-to-End Custody Lifecycle
        </span>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          How CrowdCarry protects every parcel from drop-off to OTP handover
        </h1>
        <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
          Every transition is gated by identity verification, physical tamper
          seals, server-side geofencing, and immutable custody hashing.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {STAGES.map((s) => {
          const Icon = s.icon;
          return (
            <div
              key={s.num}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <div className="rounded-xl bg-emerald-50 p-2.5 text-[#0b6e4f]">
                  <Icon className="h-5 w-5" />
                </div>
                <span className="font-mono text-xs font-bold text-slate-400">
                  {s.num}
                </span>
              </div>
              <h2 className="mt-4 text-base font-bold text-slate-900">
                {s.title}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                {s.desc}
              </p>
            </div>
          );
        })}
      </div>

      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-bold text-emerald-950">
            <Camera className="h-4 w-4 text-[#0b6e4f]" />
            Tamper-Evidence Guarantee Notice
          </div>
          <p className="text-xs text-emerald-900/80 max-w-2xl">
            No purely software system can make a physical box unbreakable;
            CrowdCarry pairs physical serialized seals with digital photo hashes
            and financial holds so tampering is immediately detectable and
            attributable.
          </p>
        </div>
        <div className="flex gap-2.5">
          <Link
            href="/register"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b6e4f] px-4 py-2.5 text-xs font-semibold text-white"
          >
            <CheckCircle2 className="h-3.5 w-3.5" /> Start Now
          </Link>
          <Link
            href="/login"
            className="rounded-xl border border-emerald-300 bg-white px-4 py-2.5 text-xs font-semibold text-emerald-900"
          >
            Log in
          </Link>
        </div>
      </div>
    </div>
  );
}
