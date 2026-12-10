import type { Metadata } from "next";
import React from "react";
import Link from "next/link";

export const metadata: Metadata = {
  title:
    "CrowdCarry — Send packages reliably. Earn from your available vehicle space.",
  description:
    "Nigerian citizen logistics marketplace connecting KYC-verified vehicle carriers with shippers through private contracted hubs, serialized tamper seals, and OTP delivery confirmation.",
  openGraph: {
    title: "CrowdCarry Nigeria — Private-Hub Citizen Logistics",
    description:
      "Send parcels up to 30 kg through private contracted hubs with serialized tamper seals and verified carriers.",
  },
};
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  Car,
  CheckCircle2,
  KeyRound,
  Lock,
  MapPin,
  Package,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { FaqAccordion, type FaqItem } from "@/components/public/FaqAccordion";

const FAQ_ITEMS: FaqItem[] = [
  {
    question: "Do carriers need to belong to NURTW or any motor park union?",
    answer:
      "No. CrowdCarry operates strictly out of private, contracted commercial pickup and drop-off hubs — never motor parks. Carriers act as verified independent contractors and carry zero cash for parcels, eliminating roadside levy pretexts.",
  },
  {
    question: "How does CrowdCarry detect package tampering?",
    answer:
      "At Hub A, a Hub Operator inspects prohibited-items compliance, seals the parcel with a serialized tamper-evident bag/sticker, hashes the seal photograph, and binds it to an append-only SHA-256 custody ledger. Any seal mismatch at pickup or delivery triggers TAMPER_SUSPECTED and freezes settlement.",
  },
  {
    question: "Does a receiver need to create an account to collect a parcel?",
    answer:
      "No. Receivers access a secure delivery link to view live status, estimated arrival, and their one-time 6-digit Delivery OTP without registering a full account.",
  },
  {
    question: "How and when do carriers get paid?",
    answer:
      "Upon OTP + proof-photo delivery confirmation, earnings move into a 2-hour fraud-hold window and then become available in the carrier wallet for payout to any Nigerian bank account via Paystack.",
  },
  {
    question: "What vehicle sizes and parcel weights are supported?",
    answer:
      "Verified carriers are assigned capacity tiers: Tier 1 (up to 5 kg / 50 L), Tier 2 (up to 15 kg / 150 L), and Tier 3 (up to 30 kg / 300 L). Heavy freight above 30 kg and cold-chain goods are outside v1 scope.",
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: "01",
    title: "Create & Drop at Hub A",
    desc: "Shipper creates an order, gets an instant distance-based quote, pays via Paystack, and drops the item at a private partner hub.",
    icon: Package,
  },
  {
    step: "02",
    title: "Seal & Hash-Chain Binding",
    desc: "The Hub Operator binds a serialized tamper-evident seal, captures a photo hash, and writes the first signed custody event.",
    icon: Lock,
  },
  {
    step: "03",
    title: "Verified Carrier Handover",
    desc: "A KYC-verified carrier reserves the parcel (15-min lock) and scans their rotating 30-second QR at Hub A within the geofence.",
    icon: QrCode,
  },
  {
    step: "04",
    title: "Live Track & OTP Delivery",
    desc: "Live GPS updates track the route to Point B. Receiver provides their 6-digit OTP and proof photo releases carrier payout.",
    icon: KeyRound,
  },
];

export default function HomePage() {
  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0d2018] via-[#0b3b2b] to-[#0b6e4f] text-white">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:items-center lg:px-8 lg:py-24">
          <div className="space-y-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-emerald-100">
              <ShieldCheck className="h-4 w-4 text-emerald-300" />
              Nigeria&apos;s Private-Hub Citizen Logistics Network
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl lg:leading-[1.12]">
              Send packages reliably. Earn from your available vehicle space.
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-emerald-100/85 sm:text-lg">
              CrowdCarry connects Nigerian online merchants and everyday shippers
              with KYC-verified commuters traveling city and inter-city corridors.
              Every parcel moves through private partner hubs with serialized
              tamper seals, live tracking, and OTP handover — zero motor parks,
              zero touts, zero roadside cash.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-[#0d2018] shadow-sm transition-colors hover:bg-emerald-50"
              >
                Create Free Account
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/20"
              >
                Log in with Phone OTP
              </Link>
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-2 pt-2 text-xs text-emerald-100/80">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                NIN / Driver&apos;s License Verified Carriers
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                SHA-256 Custody Audit Trail
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                &lt;10 min Ops SOS Response
              </span>
            </div>
          </div>

          {/* Right Corridor Trust Card */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-white/15 bg-white/10 p-6 backdrop-blur-sm space-y-4">
              <div className="flex items-center justify-between border-b border-white/15 pb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-200">
                  Live Corridor Architecture
                </span>
                <span className="rounded-full bg-emerald-400/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                  Lagos – Ibadan Pilot Ready
                </span>
              </div>

              <div className="space-y-3 text-sm">
                <div className="flex items-start gap-3 rounded-2xl bg-[#0d2018]/60 p-3.5">
                  <Building2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
                  <div>
                    <div className="font-semibold text-white">
                      Private Contracted Hubs Only
                    </div>
                    <p className="text-xs text-emerald-100/75">
                      Handovers happen at vetted shops, offices, and smart lockers — never motor parks.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-2xl bg-[#0d2018]/60 p-3.5">
                  <Lock className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
                  <div>
                    <div className="font-semibold text-white">
                      Tamper-Evident Seals + Photo Hashes
                    </div>
                    <p className="text-xs text-emerald-100/75">
                      Physical security seals bound digitally at check-in and re-verified at pickup &amp; delivery.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-2xl bg-[#0d2018]/60 p-3.5">
                  <Wallet className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
                  <div>
                    <div className="font-semibold text-white">
                      In-App Paystack Settlement
                    </div>
                    <p className="text-xs text-emerald-100/75">
                      All payments stay cashless in-app with double-entry ledger protection.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <span className="text-xs font-bold uppercase tracking-wider text-[#0b6e4f]">
            How CrowdCarry Works
          </span>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Four verifiable steps from Point A to Point B
          </h2>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {HOW_IT_WORKS_STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-[#0b6e4f]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-xs font-bold text-slate-400">
                    STEP {item.step}
                  </span>
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Shipper vs Carrier Benefits */}
      <section className="border-y border-slate-200 bg-white py-16">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          {/* Shipper Benefits */}
          <div className="rounded-3xl border border-slate-200 bg-[#f7f9f8] p-7">
            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-[#0b6e4f]">
              <Package className="h-3.5 w-3.5" /> For Shippers &amp; Merchants
            </div>
            <h3 className="mt-4 text-2xl font-extrabold text-slate-900">
              &ldquo;Track your package every second. Know if it&apos;s been opened.&rdquo;
            </h3>
            <ul className="mt-5 space-y-3 text-sm text-slate-700">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0b6e4f]" />
                Distance-based pricing with transparent fee breakdown and optional value protection.
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0b6e4f]" />
                Physical tamper-evident seals paired with SHA-256 photo hashes at every hub scan.
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0b6e4f]" />
                Shareable receiver portal with 6-digit Delivery OTP and 24-hour dispute recourse.
              </li>
            </ul>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/send-a-package"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b6e4f] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#095940]"
              >
                Explore Shipping <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                Sign Up as Shipper
              </Link>
            </div>
          </div>

          {/* Carrier Benefits */}
          <div className="rounded-3xl border border-slate-200 bg-[#0d2018] p-7 text-white">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-emerald-200">
              <Car className="h-3.5 w-3.5" /> For Citizen Carriers
            </div>
            <h3 className="mt-4 text-2xl font-extrabold">
              &ldquo;Show up, pick up, deliver, get paid. No unions, no hassle.&rdquo;
            </h3>
            <ul className="mt-5 space-y-3 text-sm text-emerald-100/85">
              <li className="flex items-start gap-2.5">
                <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                Monetize empty boot space on commutes you already make (Lagos intra-city or Lagos–Ibadan).
              </li>
              <li className="flex items-start gap-2.5">
                <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                Atomic 15-minute parcel reservations matched to your Tier 1, 2, or 3 capacity.
              </li>
              <li className="flex items-start gap-2.5">
                <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                One-tap SOS harassment reporting (&lt;10 min Ops SLA) and fast Paystack bank payouts.
              </li>
            </ul>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/become-a-carrier"
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-[#0d2018] hover:bg-emerald-50"
              >
                Carrier Eligibility <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/20"
              >
                Apply as Carrier
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Trust & Safety + Delivery Process Tiers */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 space-y-12">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-6 space-y-4">
            <span className="text-xs font-bold uppercase tracking-wider text-[#0b6e4f]">
              Trust &amp; Harassment-Free Operations
            </span>
            <h2 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Built around safety, privacy, and verifiable custody
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              Informal park channels fail both merchants and drivers through
              extortion, opaque handoffs, and broken seals. CrowdCarry enforces
              hardware-backed seals, geofenced hub scans, and an operational
              anti-harassment protocol.
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <MapPin className="h-5 w-5 text-[#0b6e4f]" />
                <div className="mt-2 text-sm font-bold text-slate-900">
                  PostGIS Hub Geofences
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  Pickup and drop-off scans are validated server-side against private hub coordinates.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <ShieldAlert className="h-5 w-5 text-amber-600" />
                <div className="mt-2 text-sm font-bold text-slate-900">
                  24/7 Ops Incident Desk
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  One-tap SOS captures live coordinates and triggers &lt;10 min triage &amp; legal support.
                </p>
              </div>
            </div>
          </div>

          {/* Delivery Capacity Tiers */}
          <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-base font-bold text-slate-900">
              Standardized Parcel &amp; Carrier Capacity Tiers
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Every carrier vehicle is verified and matched automatically so parcels never exceed boot space.
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2.5 pr-4">Tier</th>
                    <th className="py-2.5 pr-4">Max Weight</th>
                    <th className="py-2.5 pr-4">Max Volume</th>
                    <th className="py-2.5">Typical Vehicle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  <tr>
                    <td className="py-3 pr-4 font-bold text-[#0b6e4f]">Tier 1</td>
                    <td className="py-3 pr-4">≤ 5 kg</td>
                    <td className="py-3 pr-4">≤ 50 L</td>
                    <td className="py-3">Compact hatchback / tricycle</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-bold text-[#0b6e4f]">Tier 2</td>
                    <td className="py-3 pr-4">≤ 15 kg</td>
                    <td className="py-3 pr-4">≤ 150 L</td>
                    <td className="py-3">Private sedan / ride-share boot</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-bold text-[#0b6e4f]">Tier 3</td>
                    <td className="py-3 pr-4">≤ 30 kg</td>
                    <td className="py-3 pr-4">≤ 300 L</td>
                    <td className="py-3">SUV / crossover / minibus</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* FAQ */}
        <div className="space-y-4">
          <div className="max-w-2xl">
            <span className="text-xs font-bold uppercase tracking-wider text-[#0b6e4f]">
              Frequently Asked Questions
            </span>
            <h2 className="mt-1 text-2xl font-extrabold text-slate-900">
              Everything shippers, carriers, and receivers ask first
            </h2>
          </div>
          <FaqAccordion items={FAQ_ITEMS} />
        </div>
      </section>
    </div>
  );
}
