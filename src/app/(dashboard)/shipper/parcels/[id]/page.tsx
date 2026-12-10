"use client";

import React, { Suspense } from "react";
import { useParams } from "next/navigation";
import { ParcelDetailsView } from "@/features/shipper/parcels/ParcelDetailsView";

export default function ShipperParcelDetailPage() {
  const params = useParams<{ id: string }>();

  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-xs text-slate-500">
          Loading parcel details...
        </div>
      }
    >
      <ParcelDetailsView parcelId={params.id} />
    </Suspense>
  );
}
