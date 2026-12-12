"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { apiFetchAuth } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

interface FinancePayoutRow {
  id: string;
  transferRef: string | null;
  provider: string;
  amountKobo: number;
  status: "REQUESTED" | "PROCESSING" | "COMPLETED" | "FAILED";
  failureReason: string | null;
  createdAt: string;
  completedAt: string | null;
  carrier: {
    userId: string;
    fullName: string | null;
    phone: string;
    tier: string;
  } | null;
  bankAccount: {
    bankName: string;
    accountMasked: string;
    accountName: string;
  } | null;
}

interface PayoutQueueResponse {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  payouts: FinancePayoutRow[];
}

function formatNaira(kobo: number): string {
  return `₦${(kobo / 100).toLocaleString("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

const STATUSES = ["ALL", "REQUESTED", "PROCESSING", "COMPLETED", "FAILED"];

export function FinancePayoutsWorkspace() {
  const [status, setStatus] = useState("ALL");
  const [data, setData] = useState<PayoutQueueResponse | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (p: number, st: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetchAuth<PayoutQueueResponse>(
        `/finance/payouts?page=${p}&limit=25&status=${encodeURIComponent(st)}`
      );
      setData(res);
      setPage(p);
    } catch (err) {
      setError((err as Error).message || "Failed to load payout queue.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(1, status);
  }, [load, status]);

  const failedRows = (data?.payouts ?? []).filter((p) => p.status === "FAILED");

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Payout Queue &amp; Failure Monitor
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Monitor carrier Paystack transfers across all statuses. Failed or
            reversed transfers automatically restore carrier Available Balance
            via reversing ledger entries.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void load(page, status)}
        >
          <RefreshCw className="mr-1.5 h-4 w-4" />
          Refresh
        </Button>
      </div>

      {failedRows.length > 0 && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
          <span>
            <strong>{failedRows.length} failed/reversed payout(s)</strong> shown
            in this view. Verify Paystack funding balance and destination bank
            status; carrier balances were auto-restored.
          </span>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {STATUSES.map((st) => (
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

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      <Card className="border-slate-200">
        <CardHeader className="border-b border-slate-100 pb-3">
          <div className="text-sm font-semibold text-slate-900">
            Carrier Payouts ({data?.total ?? 0})
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-6 text-center text-sm text-slate-500">
              Loading payouts…
            </div>
          ) : !data || data.payouts.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No payouts found for this filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Date</th>
                    <th className="px-4 py-3 font-semibold">Carrier</th>
                    <th className="px-4 py-3 font-semibold">Destination Bank</th>
                    <th className="px-4 py-3 font-semibold">Reference</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.payouts.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/60">
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                        {new Date(p.createdAt).toLocaleString("en-NG")}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-semibold text-slate-900">
                          {p.carrier?.fullName || "Verified Carrier"}
                        </div>
                        <div className="text-slate-500">
                          {p.carrier?.phone || "—"} • {p.carrier?.tier || ""}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        {p.bankAccount
                          ? `${p.bankAccount.bankName} (${p.bankAccount.accountMasked})`
                          : "—"}
                        {p.failureReason && (
                          <div className="mt-0.5 text-[11px] text-rose-700">
                            {p.failureReason}
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-700">
                        {p.transferRef || p.id.slice(0, 12)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {p.status === "COMPLETED" ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                            <CheckCircle2 className="h-3 w-3" />
                            COMPLETED
                          </span>
                        ) : p.status === "FAILED" ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800">
                            <XCircle className="h-3 w-3" />
                            FAILED (REVERSED)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                            <Clock className="h-3 w-3" />
                            {p.status}
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-semibold text-slate-900">
                        {formatNaira(p.amountKobo)}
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
