"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import React, { Suspense } from "react";
import { CustodyTimeline } from "@/components/CustodyTimeline";

export default function ShipperParcelCustodyEvidencePage() {
  const params = useParams<{ id: string }>();

  return (
    <div className="space-y-4">
      <div className="print:hidden">
        <Link
          href={`/shipper/parcels/${params.id}`}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0b6e4f] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Parcel Details
        </Link>
      </div>

      <Suspense
        fallback={
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-xs text-slate-500">
            Loading legal chain-of-custody evidence view...
          </div>
        }
      >
        <CustodyTimeline parcelId={params.id} />
      </Suspense>
    </div>
  );
}
