"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { apiFetchAuth } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

interface FinancePaymentRow {
  id: string;
  parcelId: string;
  provider: string;
  reference: string;
  amountKobo: number;
  status: "INITIALIZED" | "VERIFIED" | "FAILED" | "REFUNDED";
  refundable: boolean;
  verifiedAt: string | null;
  createdAt: string;
  parcel?: {
    id: string;
    trackingCode: string;
    status: string;
    shipper?: { fullName: string | null; phone: string } | null;
    pickupHub?: { code: string; city: string } | null;
    destinationHub?: { code: string; city: string } | null;
  };
}

interface PaymentsConsoleResponse {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  payments: FinancePaymentRow[];
}

function formatNaira(kobo: number): string {
  return `₦${(kobo / 100).toLocaleString("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function FinanceRefundsWorkspace() {
  const [status, setStatus] = useState("ALL");
  const [data, setData] = useState<PaymentsConsoleResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [selectedPaymentId, setSelectedPaymentId] = useState<string | null>(
    null
  );
  const [reason, setReason] = useState("");
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [refunding, setRefunding] = useState(false);

  const load = useCallback(async (st: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetchAuth<PaymentsConsoleResponse>(
        `/finance/payments?page=1&limit=30&status=${encodeURIComponent(st)}`
      );
      setData(res);
    } catch (err) {
      setError((err as Error).message || "Failed to load payments.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(status);
  }, [load, status]);

  async function handleRefundSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPaymentId) return;
    if (reason.trim().length < 5) {
      setError("Please enter a compliance refund reason (min 5 characters).");
      return;
    }
    if (!confirmChecked) {
      setError("Please confirm you have verified this irreversible Paystack refund.");
      return;
    }

    setRefunding(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await apiFetchAuth<{
        reference: string;
        amountKobo: number;
        ledgerTransactionId: string;
      }>(`/finance/payments/${encodeURIComponent(selectedPaymentId)}/refund`, {
        method: "POST",
        body: JSON.stringify({ reason: reason.trim() }),
      });

      setSuccessMsg(
        `Refunded ${formatNaira(res.amountKobo)} for ${res.reference} (Ledger TX: ${res.ledgerTransactionId}). Immutable AuditLog recorded.`
      );
      setSelectedPaymentId(null);
      setReason("");
      setConfirmChecked(false);
      await load(status);
    } catch (err) {
      setError((err as Error).message || "Failed to process Paystack refund.");
    } finally {
      setRefunding(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Payments &amp; Direct Refund Console
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Issue audited Paystack refunds with automatic double-entry ledger
            reversals. Restricted strictly to Finance/Compliance &amp; Super
            Admin.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void load(status)}>
          <RefreshCw className="mr-1.5 h-4 w-4" />
          Refresh
        </Button>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
          <span>{successMsg}</span>
        </div>
      )}

      {selectedPaymentId && (
        <Card className="border-rose-200 bg-rose-50/40">
          <CardHeader className="border-b border-rose-100 pb-3">
            <h2 className="text-base font-semibold text-rose-950">
              Confirm Paystack Refund &amp; Ledger Reversal
            </h2>
          </CardHeader>
          <CardContent className="p-5">
            <form onSubmit={handleRefundSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700">
                  Compliance Audit Reason (Required)
                </label>
                <textarea
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Document approval justification for AuditLog..."
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  required
                  minLength={5}
                />
              </div>
              <label className="flex items-start gap-2 rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs text-rose-900">
                <input
                  type="checkbox"
                  checked={confirmChecked}
                  onChange={(e) => setConfirmChecked(e.target.checked)}
                  className="mt-0.5 rounded border-rose-300 text-rose-700"
                />
                <span>
                  I confirm this Paystack refund &amp; double-entry reversal is
                  authorized and irreversible.
                </span>
              </label>
              <div className="flex gap-2">
                <Button
                  type="submit"
                  size="sm"
                  disabled={refunding || !confirmChecked}
                >
                  <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                  {refunding ? "Issuing Refund…" : "Execute Refund"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSelectedPaymentId(null);
                    setReason("");
                    setConfirmChecked(false);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap gap-2">
        {["ALL", "VERIFIED", "REFUNDED", "FAILED", "INITIALIZED"].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatus(st)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              status === st
                ? "border-emerald-700 bg-emerald-700 text-white"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      <Card className="border-slate-200">
        <CardHeader className="border-b border-slate-100 pb-3">
          <div className="text-sm font-semibold text-slate-900">
            Shipper Payments ({data?.total ?? 0})
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-6 text-center text-sm text-slate-500">
              Loading payments…
            </div>
          ) : !data || data.payments.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No payment records found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Reference</th>
                    <th className="px-4 py-3 font-semibold">Parcel &amp; Shipper</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Amount</th>
                    <th className="px-4 py-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.payments.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/60">
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                        <div>{p.reference}</div>
                        <div className="text-[11px] font-normal text-slate-500">
                          {new Date(p.createdAt).toLocaleString("en-NG")}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-mono font-semibold text-slate-900">
                          {p.parcel?.trackingCode || p.parcelId.slice(0, 8)} (
                          {p.parcel?.status || "—"})
                        </div>
                        <div className="text-slate-500">
                          {p.parcel?.shipper?.fullName || "Shipper"} •{" "}
                          {p.parcel?.shipper?.phone || "—"}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-800">
                          {p.status}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-semibold text-slate-900">
                        {formatNaira(p.amountKobo)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        {p.refundable ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSelectedPaymentId(p.id)}
                            className="border-rose-300 text-rose-800 hover:bg-rose-50"
                          >
                            <RotateCcw className="mr-1 h-3.5 w-3.5" />
                            Refund
                          </Button>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
