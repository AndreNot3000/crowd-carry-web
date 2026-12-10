"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Package, PackagePlus, QrCode, Search } from "lucide-react";
import { apiFetchAuth } from "@/lib/api-client";
import { Card, CardContent } from "@/components/ui/card";
import {
  formatNaira,
  getLatestPayment,
  parcelBadgeClass,
  paymentBadgeClass,
  type ShipperParcelSummary,
} from "../types";

const PARCEL_STATUS_FILTERS = [
  "ALL",
  "CREATED",
  "AT_HUB_A",
  "RESERVED",
  "IN_TRANSIT",
  "AT_HUB_B",
  "DELIVERED",
  "TAMPER_SUSPECTED",
] as const;

export function MyParcelsView() {
  const [parcels, setParcels] = useState<ShipperParcelSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [paymentFilter, setPaymentFilter] = useState<"ALL" | "VERIFIED" | "UNPAID">("ALL");

  useEffect(() => {
    apiFetchAuth<ShipperParcelSummary[]>("/parcels/mine")
      .then((list) => setParcels(list))
      .catch((err) => setErrMsg((err as Error).message))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return parcels.filter((p) => {
      if (statusFilter !== "ALL" && p.status !== statusFilter) return false;

      const verified = p.payments?.some((pay) => pay.status === "VERIFIED");
      if (paymentFilter === "VERIFIED" && !verified) return false;
      if (paymentFilter === "UNPAID" && verified) return false;

      if (!q) return true;
      return (
        p.trackingCode.toLowerCase().includes(q) ||
        p.recipientName.toLowerCase().includes(q) ||
        p.recipientPhone.toLowerCase().includes(q) ||
        p.pickupHub.code.toLowerCase().includes(q) ||
        p.destinationHub.code.toLowerCase().includes(q) ||
        p.pickupHub.city.toLowerCase().includes(q) ||
        p.destinationHub.city.toLowerCase().includes(q)
      );
    });
  }, [parcels, query, statusFilter, paymentFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">My Parcels</h1>
          <p className="text-xs text-slate-600">
            Search and filter shipments, verify Paystack payment, and inspect
            Drop-off QR instructions.
          </p>
        </div>

        <Link
          href="/shipper/create"
          className="inline-flex items-center gap-2 rounded-xl bg-[#0b6e4f] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#095940]"
        >
          <PackagePlus className="h-4 w-4" /> Create Parcel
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

      {/* Search and Filter Controls */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search tracking code, receiver, or hub (e.g. IKJ-01)..."
                aria-label="Search parcels"
                className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-xs focus:border-[#0b6e4f] focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2 text-xs">
              <label htmlFor="payment-filter" className="font-semibold text-slate-600">
                Payment:
              </label>
              <select
                id="payment-filter"
                value={paymentFilter}
                onChange={(e) =>
                  setPaymentFilter(e.target.value as "ALL" | "VERIFIED" | "UNPAID")
                }
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
              >
                <option value="ALL">All Payments</option>
                <option value="VERIFIED">Verified Only</option>
                <option value="UNPAID">Payment Required</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {PARCEL_STATUS_FILTERS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  statusFilter === st
                    ? "border-[#0b6e4f] bg-[#0b6e4f] text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-xs text-slate-500">
          Loading parcels...
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center space-y-2">
            <Package className="mx-auto h-10 w-10 text-slate-300" />
            <h2 className="text-sm font-bold text-slate-900">
              No matching parcels found
            </h2>
            <p className="text-xs text-slate-500">
              Adjust your search filters or create a new CrowdCarry parcel order.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3">Tracking Code</th>
                  <th className="px-4 py-3">Corridor</th>
                  <th className="px-4 py-3">Recipient</th>
                  <th className="px-4 py-3">Spec &amp; Tier</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Parcel Status</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filtered.map((p) => {
                  const latestPay = getLatestPayment(p.payments);
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-bold text-[#0b6e4f]">
                        <Link href={`/shipper/parcels/${p.id}`} className="hover:underline">
                          {p.trackingCode}
                        </Link>
                        <div className="font-sans text-[10px] font-normal text-slate-500">
                          {new Date(p.createdAt).toLocaleDateString("en-NG")}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">
                          {p.pickupHub.code} → {p.destinationHub.code}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {p.pickupHub.city} → {p.destinationHub.city} ({p.distanceKm} km)
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{p.recipientName}</div>
                        <div className="text-[11px] text-slate-500">{p.recipientPhone}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                          {p.tierRequired}
                        </span>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          {p.totalWeightKg} kg · {p.totalVolumeLiters} L
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-slate-900">
                        {formatNaira(p.priceTotalKobo)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${parcelBadgeClass(p.status)}`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${paymentBadgeClass(latestPay?.status)}`}
                        >
                          {latestPay?.status === "VERIFIED"
                            ? "VERIFIED"
                            : latestPay?.status || "UNPAID"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/shipper/parcels/${p.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-100"
                        >
                          <QrCode className="h-3.5 w-3.5 text-[#0b6e4f]" />
                          Details &amp; QR
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
