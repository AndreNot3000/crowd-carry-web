"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  CreditCard,
  RefreshCw,
  Search,
  ShieldCheck,
} from "lucide-react";
import { apiFetchAuth } from "@/lib/api-client";
import { Card, CardContent } from "@/components/ui/card";
import {
  formatNaira,
  paymentBadgeClass,
  type ShipperPaymentRecord,
} from "../types";

export function PaymentHistoryView() {
  const [payments, setPayments] = useState<ShipperPaymentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [query, setQuery] = useState("");
  const [verifyingRef, setVerifyingRef] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setErrMsg(null);
    try {
      const list = await apiFetchAuth<ShipperPaymentRecord[]>("/payments/mine");
      setPayments(list);
    } catch (err) {
      setErrMsg((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  async function handleVerifyRow(reference: string) {
    setVerifyingRef(reference);
    setFeedback(null);
    setErrMsg(null);
    try {
      const res = await apiFetchAuth<{
        verified: boolean;
        status: string;
        gatewayResponse?: string;
      }>(`/payments/verify/${encodeURIComponent(reference)}`);
      setFeedback(
        res.verified
          ? `Payment ${reference} verified cleanly.`
          : `Payment ${reference} status: ${res.status} (${res.gatewayResponse || "pending"}).`
      );
      await loadPayments();
    } catch (err) {
      setErrMsg((err as Error).message);
    } finally {
      setVerifyingRef(null);
    }
  }

  const verifiedTotalKobo = useMemo(
    () =>
      payments
        .filter((p) => p.status === "VERIFIED")
        .reduce((acc, p) => acc + (p.amountKobo || 0), 0),
    [payments]
  );

  const verifiedCount = payments.filter((p) => p.status === "VERIFIED").length;
  const initializedCount = payments.filter(
    (p) => p.status === "INITIALIZED"
  ).length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return payments.filter((p) => {
      if (statusFilter !== "ALL" && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.reference.toLowerCase().includes(q) ||
        p.parcel.trackingCode.toLowerCase().includes(q) ||
        p.parcel.pickupHub.code.toLowerCase().includes(q) ||
        p.parcel.destinationHub.code.toLowerCase().includes(q)
      );
    });
  }, [payments, statusFilter, query]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Payment History
        </h1>
        <p className="text-xs text-slate-600">
          Paystack &amp; sandbox payment references settled for your parcel
          orders.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-500">Total Verified Paid</div>
            <div className="mt-1 text-2xl font-black text-[#0b6e4f]">
              {loading ? "—" : formatNaira(verifiedTotalKobo)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-500">Verified Receipts</div>
            <div className="mt-1 text-2xl font-black text-slate-900">
              {loading ? "—" : verifiedCount}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-500">Awaiting Verification</div>
            <div className="mt-1 text-2xl font-black text-amber-700">
              {loading ? "—" : initializedCount}
            </div>
          </CardContent>
        </Card>
      </div>

      {errMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-900"
        >
          {errMsg}
        </div>
      )}

      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-950">
          {feedback}
        </div>
      )}

      {/* Search & Status Filter */}
      <Card>
        <CardContent className="p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search reference (CC-PAY-...) or tracking code..."
              aria-label="Search payment history"
              className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-xs focus:border-[#0b6e4f] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {["ALL", "VERIFIED", "INITIALIZED", "FAILED", "REFUNDED"].map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                    statusFilter === st
                      ? "border-[#0b6e4f] bg-[#0b6e4f] text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {st}
                </button>
              )
            )}
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-xs text-slate-500">
          Loading payment history...
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center space-y-2">
            <CreditCard className="mx-auto h-10 w-10 text-slate-300" />
            <h2 className="text-sm font-bold text-slate-900">
              No payment records match
            </h2>
            <p className="text-xs text-slate-500">
              Initialize a Paystack transaction from any parcel detail page.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3">Payment Reference</th>
                  <th className="px-4 py-3">Parcel</th>
                  <th className="px-4 py-3">Corridor</th>
                  <th className="px-4 py-3">Provider</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filtered.map((pay) => (
                  <tr key={pay.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-bold text-slate-900">
                      {pay.reference}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/shipper/parcels/${pay.parcel.id}`}
                        className="font-mono font-bold text-[#0b6e4f] hover:underline"
                      >
                        {pay.parcel.trackingCode}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {pay.parcel.pickupHub.code} → {pay.parcel.destinationHub.code}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-700">
                      {pay.provider}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-slate-900">
                      {formatNaira(pay.amountKobo)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${paymentBadgeClass(pay.status)}`}
                      >
                        {pay.status === "VERIFIED" && (
                          <CheckCircle2 className="h-3 w-3" />
                        )}
                        {pay.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[11px] text-slate-500">
                      {new Date(pay.verifiedAt || pay.createdAt).toLocaleString(
                        "en-NG"
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {pay.status === "INITIALIZED" ? (
                        <button
                          type="button"
                          onClick={() => handleVerifyRow(pay.reference)}
                          disabled={verifyingRef === pay.reference}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-100"
                        >
                          {verifyingRef === pay.reference ? (
                            <RefreshCw className="h-3 w-3 animate-spin" />
                          ) : (
                            <ShieldCheck className="h-3 w-3 text-[#0b6e4f]" />
                          )}
                          Verify
                        </button>
                      ) : (
                        <Link
                          href={`/shipper/parcels/${pay.parcel.id}`}
                          className="text-[11px] font-semibold text-[#0b6e4f] hover:underline"
                        >
                          View Parcel
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
