import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Terms and Conditions | CrowdCarry",
  description:
    "Platform terms governing shippers, private contracted hubs, and independent citizen carriers operating in Nigeria.",
};

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-4xl space-y-6 px-4 py-14 sm:px-6 lg:px-8">
      <div className="border-b border-slate-200 pb-4">
        <span className="text-xs font-bold uppercase tracking-wider text-[#0b6e4f]">
          Legal Framework
        </span>
        <h1 className="mt-1 text-3xl font-extrabold text-slate-900">
          Terms and Conditions
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Version 1.0 · Pilot Operations Terms (Nigeria)
        </p>
      </div>

      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
        <strong>Legal Counsel Review Notice:</strong> Provisions concerning
        independent contractor classification, non-requirement of union
        affiliation, settlement hold mechanics, and carrier liability limits are
        flagged for formal review by Nigerian legal counsel prior to broad
        commercial scale.
      </div>

      <section className="space-y-2 text-sm leading-relaxed text-slate-700">
        <h2 className="text-base font-bold text-slate-900">
          1. Marketplace Role &amp; Independent Contractor Status
        </h2>
        <p>
          CrowdCarry operates a technology marketplace connecting Shippers,
          private contracted Pickup/Drop-off Hubs, and KYC-verified Citizen
          Carriers. Carriers operate strictly as independent contractors using
          their own or authorized vehicles and are not employees of CrowdCarry.
          Carriers are never required to join or affiliate with any transport
          union to access the CrowdCarry platform, and these Terms do not
          restrict any person&apos;s lawful right of association.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-slate-700">
        <h2 className="text-base font-bold text-slate-900">
          2. Private Hub Handovers &amp; Zero-Cash Policy
        </h2>
        <p>
          All v1 parcel drop-offs, pickups, and hub handovers occur solely at
          designated private commercial partner hubs. Carriers must not collect
          or transport cash payments for parcels on the road.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-slate-700">
        <h2 className="text-base font-bold text-slate-900">
          3. Prohibited Items, Platform Limits &amp; Inspection
        </h2>
        <p>
          Shippers must truthfully declare parcel contents and accept the
          prohibited-items attestation prior to payment. Firearms, ammunition,
          narcotics, hazardous flammables, counterfeit currency, perishable cold
          chain cargo, parcels exceeding 30 kg / 300 L, and illegal contraband are
          strictly forbidden. Hub Operators may conduct visual inspections prior
          to sealing; violations result in refusal, account termination, and
          reporting to competent authorities where required by law.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-slate-700">
        <h2 className="text-base font-bold text-slate-900">
          4. Tamper-Evidence, Settlement Holds &amp; Disputes
        </h2>
        <p>
          Serialized seals and append-only SHA-256 custody logs make tampering
          detectable and auditable, though digital records cannot physically
          prevent tampering. Shipper payments are processed by a licensed
          payment service provider (Paystack) under CrowdCarry&apos;s approved
          settlement rules (without representing PSP integration as licensed
          escrow), including a post-delivery fraud-hold window and automatic holds
          if a seal mismatch or dispute is raised.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-slate-700">
        <h2 className="text-base font-bold text-slate-900">
          5. Anti-Harassment Zero-Tolerance Policy
        </h2>
        <p>
          Extortion, intimidation, or harassment by any party at hubs or in
          transit is strictly prohibited. Carriers should report roadside
          harassment promptly using the incident reporting workflow.
        </p>
      </section>
    </article>
  );
}
