import type { Metadata } from "next";
import React from "react";
import { Mail, MapPin, Phone, ShieldAlert } from "lucide-react";
import { ContactForm } from "@/components/public/ContactForm";

export const metadata: Metadata = {
  title: "Contact & Partner Hubs | CrowdCarry",
  description:
    "Contact CrowdCarry Lagos operations support, inquire about merchant shipping volumes, or apply to host a private contracted hub.",
  openGraph: {
    title: "Contact CrowdCarry Nigeria",
    description:
      "Reach Lagos operations support or partner as a private contracted hub.",
  },
};

export default function ContactPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#0b6e4f]">
              Contact CrowdCarry
            </span>
            <h1 className="mt-2 text-3xl font-extrabold text-slate-900">
              Partner hubs, merchant onboarding &amp; carrier support
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Reach our Lagos pilot operations desk or apply to host a private
              contracted pickup/drop-off hub.
            </p>
          </div>

          <div className="space-y-3 text-sm text-slate-700">
            <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4">
              <MapPin className="mt-0.5 h-5 w-5 text-[#0b6e4f]" />
              <div>
                <div className="font-bold text-slate-900">Lagos Pilot Operations</div>
                <p className="text-xs text-slate-600">
                  14 Simbiat Abiola Way, Ikeja, Lagos, Nigeria
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4">
              <Mail className="mt-0.5 h-5 w-5 text-[#0b6e4f]" />
              <div>
                <div className="font-bold text-slate-900">Email Channels</div>
                <p className="text-xs text-slate-600">
                  General &amp; Merchants: support@crowdcarry.ng · Hub Partners:
                  hubs@crowdcarry.ng
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4">
              <ShieldAlert className="mt-0.5 h-5 w-5 text-rose-600" />
              <div>
                <div className="font-bold text-rose-950">
                  Active-Trip Incident Hotline
                </div>
                <p className="text-xs text-rose-800">
                  <Phone className="mr-1 inline h-3.5 w-3.5" />
                  0800-CROWD-SOS (24/7 escalation for verified active-trip carriers)
                </p>
              </div>
            </div>
          </div>
        </div>

        <ContactForm />
      </div>
    </div>
  );
}
