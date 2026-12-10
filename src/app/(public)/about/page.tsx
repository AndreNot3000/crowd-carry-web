import type { Metadata } from "next";
import React from "react";
import Link from "next/link";
import { Building2, ShieldCheck, Target, Users } from "lucide-react";

export const metadata: Metadata = {
  title: "About CrowdCarry | Private-Hub Citizen Logistics for Nigeria",
  description:
    "Learn how CrowdCarry replaces informal motor-park parcel delivery with private contracted commercial hubs and verified independent carriers.",
};

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-12 px-4 py-14 sm:px-6 lg:px-8">
      <section className="space-y-4">
        <span className="text-xs font-bold uppercase tracking-wider text-[#0b6e4f]">
          About CrowdCarry
        </span>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          Rebuilding last-mile and inter-city trust across Nigeria
        </h1>
        <p className="text-base leading-relaxed text-slate-600">
          Urban and inter-city parcel delivery in Nigeria has long been split
          between expensive traditional couriers and informal motor-park
          channels where shipments are unsealed, untracked, and vulnerable to
          roadside extortion. Meanwhile, thousands of verified car owners and
          daily commuters travel the same corridors with empty boot space.
        </p>
      </section>

      <section className="grid grid-cols-1 gap-6 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <Building2 className="h-6 w-6 text-[#0b6e4f]" />
          <h2 className="mt-3 text-base font-bold text-slate-900">
            Private Contracted Hubs
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            Every pickup and drop-off happens inside vetted commercial partner
            shops, offices, and smart lockers — never motor parks.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <ShieldCheck className="h-6 w-6 text-[#0b6e4f]" />
          <h2 className="mt-3 text-base font-bold text-slate-900">
            Cryptographic Custody
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            Physical tamper-evident seals, photo hashes, and an append-only
            SHA-256 event log protect merchants, carriers, and receivers alike.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <Users className="h-6 w-6 text-[#0b6e4f]" />
          <h2 className="mt-3 text-base font-bold text-slate-900">
            Independent Citizen Carriers
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            Carriers operate as verified independent contractors with digital ID
            badges, zero cash on the road, and 24/7 Ops incident backing.
          </p>
        </div>
      </section>

      <section className="rounded-3xl bg-[#0d2018] p-8 text-white">
        <div className="flex items-start gap-3">
          <Target className="mt-1 h-6 w-6 shrink-0 text-emerald-300" />
          <div className="space-y-2">
            <h2 className="text-xl font-bold">Our Operating Standard</h2>
            <p className="text-sm text-emerald-100/80">
              No unions, no roadside cash, and full accountability on every
              kilometer. Whether you are an online merchant shipping 40 parcels
              a day or a commuter driving Lagos–Ibadan, CrowdCarry keeps every
              handover verifiable.
            </p>
            <div className="flex flex-wrap gap-3 pt-3">
              <Link
                href="/register"
                className="rounded-xl bg-white px-4 py-2 text-xs font-bold text-[#0d2018]"
              >
                Create an Account
              </Link>
              <Link
                href="/how-it-works"
                className="rounded-xl border border-white/30 px-4 py-2 text-xs font-semibold text-white"
              >
                See How It Works
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
