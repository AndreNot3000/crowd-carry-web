import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Privacy Policy (NDPR) | CrowdCarry",
  description:
    "How CrowdCarry collects, encrypts, stores, and protects personal data in compliance with the Nigeria Data Protection Regulation (NDPR).",
};

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-4xl space-y-6 px-4 py-14 sm:px-6 lg:px-8">
      <div className="border-b border-slate-200 pb-4">
        <span className="text-xs font-bold uppercase tracking-wider text-[#0b6e4f]">
          NDPR Compliance
        </span>
        <h1 className="mt-1 text-3xl font-extrabold text-slate-900">
          Privacy Policy
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Nigeria Data Protection Act / NDPR Alignment · Version 1.0
        </p>
      </div>

      <section className="space-y-2 text-sm leading-relaxed text-slate-700">
        <h2 className="text-base font-bold text-slate-900">
          1. Data Minimization &amp; What We Collect
        </h2>
        <p>
          We collect only the personal data required to verify identity, operate
          parcel custody, and settle payments: phone number, name, optional email,
          carrier date of birth (18+ verification), government ID
          (NIN/Driver&apos;s License/Passport), selfie liveness verification,
          vehicle registration and authorization records, and parcel recipient
          contact details.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-slate-700">
        <h2 className="text-base font-bold text-slate-900">
          2. Active-Trip Browser GPS Disclosure
        </h2>
        <p>
          Carrier browser geolocation is requested explicitly and collected{" "}
          <strong>only while a parcel trip is active (`IN_TRANSIT`)</strong> or
          during geofenced hub check-ins and SOS incident reports. Because web
          browsers suspend location APIs when minimized or locked, passive
          background tracking is never claimed or collected outside open trip
          tabs.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-slate-700">
        <h2 className="text-base font-bold text-slate-900">
          3. Encryption, Access Control &amp; Consent Withdrawal
        </h2>
        <p>
          Sensitive identity numbers and TOTP secrets are encrypted at rest
          (`AES-256-GCM`) and masked in operational UIs. Evidence photos and KYC
          documents reside in private object storage accessed strictly via
          short-lived role-authorized signed URLs. Separate versioned consent
          records are kept for Privacy Notice acceptance, Data Processing
          consent, Independent Contractor acknowledgment, and Anti-Harassment
          policy. Withdrawing core Data Processing consent disables active
          marketplace eligibility while preserving legally mandated financial and
          custody audit logs.
        </p>
      </section>

      <section className="space-y-2 text-sm leading-relaxed text-slate-700">
        <h2 className="text-base font-bold text-slate-900">
          4. Your Data Subject Rights (DSAR)
        </h2>
        <p>
          You may request access, correction, consent withdrawal, or deletion of
          eligible personal data by contacting CrowdCarry Support at{" "}
          <span className="font-mono font-semibold">privacy@crowdcarry.ng</span>.
        </p>
      </section>
    </article>
  );
}
