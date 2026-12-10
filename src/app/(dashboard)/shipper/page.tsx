"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Package, PackagePlus, QrCode } from "lucide-react";
import { apiFetchAuth } from "@/lib/api-client";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { QrCodeDisplay } from "@/components/ui/QrCodeDisplay";

interface ShipperParcelItem {
  id: string;
  trackingCode: string;
  status: string;
  tierRequired: string;
  totalWeightKg: number;
  totalVolumeLiters: number;
  distanceKm: number;
  priceTotalKobo: number;
  recipientName: string;
  recipientPhone: string;
  deliveryWindow: string;
  parcelQrPayload: string;
  createdAt: string;
  pickupHub: { code: string; name: string; city: string; address: string };
  destinationHub: { code: string; name: string; city: string };
}

function formatNaira(kobo: number): string {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
  }).format(kobo / 100);
}

export default function ShipperDashboardPage() {
  const [parcels, setParcels] = useState<ShipperParcelItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [openQrId, setOpenQrId] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    apiFetchAuth<ShipperParcelItem[]>("/parcels/mine")
      .then((list) => setParcels(list))
      .catch((err) => setErrMsg((err as Error).message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Shipper Workspace &amp; My Parcels
          </h1>
          <p className="text-xs text-slate-600">
            Create hub-to-hub parcel orders, inspect signed Drop-off QR codes,
            and track status through sealed delivery.
          </p>
        </div>

        <Link
          href="/shipper/create"
          className="inline-flex items-center gap-2 rounded-xl bg-[#0b6e4f] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#095940]"
        >
          <PackagePlus className="h-4 w-4" /> Create New Parcel
        </Link>
      </div>

      {errMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-900"
        >
          {errMsg}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-xs text-slate-500">
          Loading your parcels...
        </div>
      ) : parcels.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center space-y-3">
            <Package className="mx-auto h-10 w-10 text-slate-300" />
            <h2 className="text-sm font-bold text-slate-900">
              No parcels created yet
            </h2>
            <p className="text-xs text-slate-500">
              Get an instant NGN distance quote between any two private CrowdCarry
              hubs and generate your drop-off QR code.
            </p>
            <Link
              href="/shipper/create"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b6e4f] px-4 py-2 text-xs font-semibold text-white"
            >
              <PackagePlus className="h-3.5 w-3.5" /> Send First Package
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {parcels.map((p) => (
            <Card key={p.id}>
              <CardHeader className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-extrabold text-[#0b6e4f]">
                      {p.trackingCode}
                    </span>
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                      {p.status}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                      {p.tierRequired}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    {p.pickupHub.code} ({p.pickupHub.city}) →{" "}
                    {p.destinationHub.code} ({p.destinationHub.city}) ·{" "}
                    {p.distanceKm} km · Recipient: {p.recipientName} (
                    {p.recipientPhone})
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="text-sm font-black text-slate-900">
                      {formatNaira(p.priceTotalKobo)}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {p.totalWeightKg} kg / {p.totalVolumeLiters} L
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenQrId(openQrId === p.id ? null : p.id)
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    {openQrId === p.id ? "Hide QR" : "Show QR"}
                  </button>
                </div>
              </CardHeader>

              {openQrId === p.id && (
                <CardContent className="border-t border-slate-100 pt-4 flex flex-col items-center gap-2">
                  <QrCodeDisplay
                    value={p.parcelQrPayload}
                    label={p.trackingCode}
                    size={180}
                  />
                  <p className="text-[11px] text-slate-500">
                    Present this QR at {p.pickupHub.code}: {p.pickupHub.address}
                  </p>
                </CardContent>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
