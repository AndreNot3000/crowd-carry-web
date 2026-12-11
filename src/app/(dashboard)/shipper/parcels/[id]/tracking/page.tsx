"use client";

import React, { Suspense } from "react";
import { useParams } from "next/navigation";
import { ShipperLiveTrackingPanel } from "@/features/shipper/tracking/ShipperLiveTrackingPanel";

export default function ShipperParcelLiveTrackingPage() {
  const params = useParams<{ id: string }>();

  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-xs text-slate-500">
          Loading live map...
        </div>
      }
    >
      <ShipperLiveTrackingPanel parcelId={params.id} />
    </Suspense>
  );
}
