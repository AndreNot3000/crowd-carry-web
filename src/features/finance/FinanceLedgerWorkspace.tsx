"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, RefreshCw, Search } from "lucide-react";
import { apiFetchAuth } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

interface LedgerTxRow {
  id: string;
  idempotencyKey: string;
  referenceType: string;
  referenceId: string;
  description: string;
  balanced: boolean;
  totalAmountKobo: number;
  createdAt: string;
  entries: Array<{
    id: string;
    direction: "DEBIT" | "CREDIT";
    amountKobo: number;
    accountCode: string;
    accountName: string;
    accountType: string;
  }>;
}

interface LedgerListResponse {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  transactions: LedgerTxRow[];
}

function formatNaira(kobo: number): string {
  return `₦${(kobo / 100).toLocaleString("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

const REF_TYPES = [
  "ALL",
  "Payment",
  "DELIVERY_SETTLEMENT",
  "FRAUD_HOLD_RELEASE",
  "DISPUTE_HOLD",
  "DISPUTE_REFUND",
  "DISPUTE_RELEASE",
  "PAYOUT",
  "PAYOUT_SETTLED",
  "PAYOUT_REVERSAL",
  "FINANCE_REFUND",
];

export function FinanceLedgerWorkspace() {
  const [data, setData] = useState<LedgerListResponse | null>(null);
  const [referenceType, setReferenceType] = useState("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (p: number, refType: string, q: string) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          page: String(p),
          limit: "20",
          referenceType: refType,
          ...(q.trim() ? { search: q.trim() } : {}),
        });
        const res = await apiFetchAuth<LedgerListResponse>(
          `/finance/ledger?${params.toString()}`
        );
        setData(res);
        setPage(p);
      } catch (err) {
        setError((err as Error).message || "Failed to load ledger transactions.");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    void load(1, referenceType, search);
  }, [load, referenceType]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Double-Entry Ledger Explorer
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Inspect every immutable payment, settlement, hold, payout, and
            refund ledger transaction with exact DEBIT/CREDIT legs in kobo.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void load(page, referenceType, search)}
        >
          <RefreshCw className="mr-1.5 h-4 w-4" />
          Refresh
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <select
          value={referenceType}
          onChange={(e) => setReferenceType(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        >
          {REF_TYPES.map((rt) => (
            <option key={rt} value={rt}>
              {rt === "ALL" ? "All Transaction Types" : rt}
            </option>
          ))}
        </select>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void load(1, referenceType, search);
          }}
          className="flex flex-1 gap-2"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search description, reference ID, or idempotency key…"
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900"
            />
          </div>
          <Button type="submit" size="sm">
            Search
          </Button>
        </form>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      <Card className="border-slate-200">
        <CardHeader className="border-b border-slate-100 pb-3">
          <div className="text-sm font-semibold text-slate-900">
            Ledger Transactions ({data?.total ?? 0})
          </div>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100 p-0">
          {loading ? (
            <div className="p-6 text-center text-sm text-slate-500">
              Loading ledger…
            </div>
          ) : !data || data.transactions.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No ledger transactions match the current filter.
            </div>
          ) : (
            data.transactions.map((tx) => (
              <div key={tx.id} className="space-y-2.5 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-800">
                      {tx.referenceType}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                      <CheckCircle2 className="h-3 w-3" />
                      {tx.balanced ? "BALANCED" : "UNBALANCED"}
                    </span>
                    <span className="font-mono text-xs text-slate-500">
                      {tx.idempotencyKey}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="font-mono text-sm font-bold text-slate-900">
                      {formatNaira(tx.totalAmountKobo)}
                    </span>
                    <span className="ml-2 text-xs text-slate-500">
                      {new Date(tx.createdAt).toLocaleString("en-NG")}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-slate-700">{tx.description}</p>
                <div className="grid gap-1.5 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 font-mono text-xs">
                  {tx.entries.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            entry.direction === "DEBIT"
                              ? "bg-amber-100 text-amber-900"
                              : "bg-emerald-100 text-emerald-900"
                          }`}
                        >
                          {entry.direction}
                        </span>
                        <span className="font-semibold text-slate-900">
                          {entry.accountCode}
                        </span>
                        <span className="text-slate-500">
                          ({entry.accountType})
                        </span>
                      </div>
                      <span className="font-semibold text-slate-900">
                        {formatNaira(entry.amountKobo)} ({entry.amountKobo}{" "}
                        kobo)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}

          {data && data.totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 text-xs text-slate-600">
              <span>
                Page {data.page} of {data.totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => void load(page - 1, referenceType, search)}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= data.totalPages}
                  onClick={() => void load(page + 1, referenceType, search)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
