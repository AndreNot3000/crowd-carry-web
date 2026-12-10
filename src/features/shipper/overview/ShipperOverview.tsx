"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  CreditCard,
  Package,
  PackagePlus,
  QrCode,
  Truck,
} from "lucide-react";
import { apiFetchAuth } from "@/lib/api-client";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  formatNaira,
  getLatestPayment,
  parcelBadgeClass,
  paymentBadgeClass,
  type ShipperParcelSummary,
  type ShipperPaymentRecord,
} from "../types";

export function ShipperOverview() {
  const [parcels, setParcels] = useState<ShipperParcelSummary[]>([]);
  const [payments, setPayments] = useState<ShipperPaymentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrMsg(null);
    try {
      const [parcelList, paymentList] = await Promise.all([
        apiFetchAuth<ShipperParcelSummary[]>("/parcels/mine"),
        apiFetchAuth<ShipperPaymentRecord[]>("/payments/mine"),
      ]);
      setParcels(parcelList);
      setPayments(paymentList);
    } catch (err) {
      setErrMsg((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const totalParcels = parcels.length;
  const awaitingDropoff = parcels.filter((p) => p.status === "CREATED").length;
  const inNetwork = parcels.filter((p) =>
    ["AT_HUB_A", "RESERVED", "IN_TRANSIT", "AT_HUB_B"].includes(p.status)
  ).length;
  const deliveredCount = parcels.filter((p) => p.status === "DELIVERED").length;

  const verifiedPayments = payments.filter((p) => p.status === "VERIFIED");
  const totalVerifiedSpendKobo = verifiedPayments.reduce(
    (sum, p) => sum + (p.amountKobo || 0),
    0
  );
  const unpaidCreatedCount = parcels.filter((p) => {
    if (p.status !== "CREATED") return false;
    const verified = p.payments?.some((pay) => pay.status === "VERIFIED");
    return !verified;
  }).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Shipper Overview
          </h1>
          <p className="text-xs text-slate-600">
            Track parcel shipments, Paystack settlement status, and Hub A drop-off
            QR readiness.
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

      {/* KPI Summary Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-500">
                Total Parcels
              </div>
              <div className="mt-1 text-2xl font-black text-slate-900">
                {loading ? "—" : totalParcels}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {deliveredCount} delivered
              </div>
            </div>
            <div className="rounded-xl bg-slate-100 p-2.5 text-slate-700">
              <Package className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-500">
                Awaiting Drop-Off
              </div>
              <div className="mt-1 text-2xl font-black text-amber-700">
                {loading ? "—" : awaitingDropoff}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {unpaidCreatedCount} pending payment
              </div>
            </div>
            <div className="rounded-xl bg-amber-100 p-2.5 text-amber-800">
              <Clock className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-500">
                In Network
              </div>
              <div className="mt-1 text-2xl font-black text-sky-800">
                {loading ? "—" : inNetwork}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                At hubs or in transit
              </div>
            </div>
            <div className="rounded-xl bg-sky-100 p-2.5 text-sky-800">
              <Truck className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-500">
                Verified Spend
              </div>
              <div className="mt-1 text-2xl font-black text-[#0b6e4f]">
                {loading ? "—" : formatNaira(totalVerifiedSpendKobo)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {verifiedPayments.length} verified receipts
              </div>
            </div>
            <div className="rounded-xl bg-emerald-100 p-2.5 text-[#0b6e4f]">
              <CreditCard className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {!loading && unpaidCreatedCount > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="text-amber-950">
            <strong>Action needed:</strong> You have {unpaidCreatedCount} parcel
            {unpaidCreatedCount === 1 ? "" : "s"} awaiting Paystack payment
            before drop-off at Hub A.
          </div>
          <Link
            href="/shipper/parcels"
            className="inline-flex items-center gap-1 font-bold text-[#0b6e4f] hover:underline"
          >
            Complete Payment <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* Recent Parcels + Recent Payments */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Recent Parcels</h2>
              <p className="text-[11px] text-slate-500">
                Click any parcel for Drop-off QR, Hub A instructions &amp; timeline
              </p>
            </div>
            <Link
              href="/shipper/parcels"
              className="text-xs font-semibold text-[#0b6e4f] hover:underline"
            >
              View All
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="p-6 text-xs text-slate-500">
                Loading recent parcels...
              </div>
            ) : parcels.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <Package className="mx-auto h-8 w-8 text-slate-300" />
                <div className="text-xs font-semibold text-slate-700">
                  No parcels created yet
                </div>
                <Link
                  href="/shipper/create"
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#0b6e4f] hover:underline"
                >
                  Send your first package <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {parcels.slice(0, 5).map((p) => {
                  const latestPay = getLatestPayment(p.payments);
                  return (
                    <Link
                      key={p.id}
                      href={`/shipper/parcels/${p.id}`}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50 transition-colors"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-extrabold text-[#0b6e4f]">
                            {p.trackingCode}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${parcelBadgeClass(p.status)}`}
                          >
                            {p.status}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${paymentBadgeClass(latestPay?.status)}`}
                          >
                            {latestPay?.status === "VERIFIED"
                              ? "PAID"
                              : latestPay?.status || "UNPAID"}
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-slate-600">
                          {p.pickupHub.code} → {p.destinationHub.code} ·{" "}
                          {p.recipientName}
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <div className="text-xs font-black text-slate-900">
                            {formatNaira(p.priceTotalKobo)}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {p.totalWeightKg} kg
                          </div>
                        </div>
                        <QrCode className="h-4 w-4 text-slate-400" />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Recent Payments
              </h2>
              <p className="text-[11px] text-slate-500">
                Server-verified Paystack receipts
              </p>
            </div>
            <Link
              href="/shipper/payments"
              className="text-xs font-semibold text-[#0b6e4f] hover:underline"
            >
              History
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="p-6 text-xs text-slate-500">
                Loading payment history...
              </div>
            ) : payments.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <CreditCard className="mx-auto h-8 w-8 text-slate-300" />
                <div className="text-xs text-slate-500">
                  No payment transactions initialized yet.
                </div>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {payments.slice(0, 5).map((pay) => (
                  <div
                    key={pay.id}
                    className="flex items-center justify-between gap-2 px-4 py-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-[11px] font-bold text-slate-900 truncate">
                        {pay.reference}
                      </div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                        <Link
                          href={`/shipper/parcels/${pay.parcel.id}`}
                          className="font-mono text-[#0b6e4f] hover:underline"
                        >
                          {pay.parcel.trackingCode}
                        </Link>
                        <span>· {pay.provider}</span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-bold text-slate-900">
                        {formatNaira(pay.amountKobo)}
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${paymentBadgeClass(pay.status)}`}
                      >
                        {pay.status === "VERIFIED" && (
                          <CheckCircle2 className="h-2.5 w-2.5" />
                        )}
                        {pay.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
