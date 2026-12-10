import type { Metadata } from "next";
import React from "react";
import Link from "next/link";
import {
  AlertOctagon,
  BadgeCheck,
  Car,
  CheckCircle2,
  ShieldCheck,
  Wallet,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Become a Citizen Carrier | CrowdCarry Nigeria",
  description:
    "Earn from your available vehicle boot space across Nigerian corridors with private hub pickups, zero union dues, and direct bank payouts.",
};

export default function BecomeACarrierPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-12 px-4 py-14 sm:px-6 lg:px-8">
      <div className="rounded-3xl bg-[#0d2018] p-8 text-white sm:p-10">
        <div className="max-w-2xl space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-emerald-200">
            <Car className="h-3.5 w-3.5" /> Citizen Carrier Program
          </span>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            Turn empty boot space into predictable income on routes you already drive.
          </h1>
          <p className="text-sm leading-relaxed text-emerald-100/85">
            Private car owners, ride-share drivers, and verified tricycle
            operators pick up pre-sealed parcels at private commercial hubs and
            get paid directly to their Nigerian bank account — with no union
            dues and zero cash handling.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/register"
              className="rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-[#0d2018]"
            >
              Apply as a Carrier
            </Link>
            <Link
              href="/login"
              className="rounded-xl border border-white/30 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white"
            >
              Existing Carrier Login
            </Link>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <BadgeCheck className="h-6 w-6 text-[#0b6e4f]" />
          <h2 className="mt-3 text-base font-bold text-slate-900">
            Eligibility &amp; KYC
          </h2>
          <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
            <li>• Valid NIN, FRSC Driver&apos;s License, or Int&apos;l Passport</li>
            <li>• Selfie liveness check &amp; clean fraud record</li>
            <li>• Vehicle registration &amp; authorization proof</li>
            <li>• Acceptance of Independent Contractor &amp; Anti-Harassment policy</li>
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <Wallet className="h-6 w-6 text-[#0b6e4f]" />
          <h2 className="mt-3 text-base font-bold text-slate-900">
            Transparent Earnings
          </h2>
          <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
            <li>• Upfront net payout shown before reserving</li>
            <li>• Automatic 2-hour post-delivery fraud hold release</li>
            <li>• Paystack bank payouts with full ledger statements</li>
            <li>• Zero cash collection on the road</li>
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <AlertOctagon className="h-6 w-6 text-rose-600" />
          <h2 className="mt-3 text-base font-bold text-slate-900">
            Harassment-Free Protection
          </h2>
          <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
            <li>• Private contracted hub handovers only</li>
            <li>• Verifiable Digital Contractor ID &amp; rotating QR</li>
            <li>• One-tap SOS alerts Ops in &lt;10 seconds</li>
            <li>• Legal &amp; security escalation if extortion occurs</li>
          </ul>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-6 w-6 text-[#0b6e4f]" />
          <div>
            <div className="text-sm font-bold text-slate-900">
              Ready to onboard your vehicle?
            </div>
            <p className="text-xs text-slate-600">
              Sign in with Phone OTP and submit your KYC documents in under 5 minutes.
            </p>
          </div>
        </div>
        <Link
          href="/register"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b6e4f] px-4 py-2.5 text-xs font-semibold text-white"
        >
          <CheckCircle2 className="h-4 w-4" /> Register with Phone OTP
        </Link>
      </div>
    </div>
  );
}
