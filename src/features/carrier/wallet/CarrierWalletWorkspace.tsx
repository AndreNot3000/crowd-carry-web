"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Lock,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { apiFetchAuth } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

interface WalletSummaryResponse {
  currency: string;
  carrierTier: string;
  kycStatus: string;
  fraudHoldHours: number;
  balances: {
    pendingKobo: number;
    availableKobo: number;
    heldKobo: number;
    totalBalanceKobo: number;
  };
  ledgerParity: {
    inSync: boolean;
    ledger: {
      pendingKobo: number;
      availableKobo: number;
      heldKobo: number;
    };
  };
  payoutSummary: {
    bankAccountCount: number;
    totalPaidOutKobo: number;
    inFlightPayoutKobo: number;
    completedPayoutsCount: number;
  };
  lifetimeStats: {
    completedDeliveries: number;
    lifetimeEarningsKobo: number;
    thisMonthEarningsKobo: number;
    averagePerDeliveryKobo: number;
  };
  activeHolds: Array<{
    parcelId: string;
    trackingCode: string;
    pickupHubCode: string;
    destinationHubCode: string;
    carrierPayoutKobo: number;
    deliveredAt: string | null;
    releaseAt: string | null;
    holdState: "PENDING_RELEASE" | "DISPUTE_HELD";
    hasOpenDispute: boolean;
    disputeReason: string | null;
  }>;
  updatedAt: string | null;
}

interface StatementEntry {
  entryId: string;
  transactionId: string;
  idempotencyKey: string | null;
  referenceType: string;
  referenceId: string | null;
  description: string;
  accountCode: string;
  bucket: "PENDING" | "AVAILABLE" | "HELD";
  direction: "DEBIT" | "CREDIT";
  amountKobo: number;
  signedDeltaKobo: number;
  createdAt: string;
}

interface StatementResponse {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  bucket: "ALL" | "PENDING" | "AVAILABLE" | "HELD";
  entries: StatementEntry[];
}

function formatNaira(kobo: number): string {
  const naira = kobo / 100;
  return `₦${naira.toLocaleString("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatShortDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-NG", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const BUCKET_FILTERS: Array<{
  key: "ALL" | "PENDING" | "AVAILABLE" | "HELD";
  label: string;
}> = [
  { key: "ALL", label: "All Entries" },
  { key: "AVAILABLE", label: "Available" },
  { key: "PENDING", label: "Pending (2h Hold)" },
  { key: "HELD", label: "Held / Disputed" },
];

function referenceBadgeStyle(refType: string): string {
  switch (refType) {
    case "FRAUD_HOLD_RELEASE":
      return "border-emerald-200 bg-emerald-50 text-emerald-800";
    case "DELIVERY_SETTLEMENT":
      return "border-amber-200 bg-amber-50 text-amber-800";
    case "DISPUTE_HOLD":
      return "border-rose-200 bg-rose-50 text-rose-800";
    case "PAYOUT":
      return "border-sky-200 bg-sky-50 text-sky-800";
    default:
      return "border-slate-200 bg-slate-50 text-slate-700";
  }
}

export function CarrierWalletWorkspace() {
  const [summary, setSummary] = useState<WalletSummaryResponse | null>(null);
  const [statement, setStatement] = useState<StatementResponse | null>(null);
  const [bucket, setBucket] = useState<"ALL" | "PENDING" | "AVAILABLE" | "HELD">(
    "ALL"
  );
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [statementLoading, setStatementLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadWallet = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sumRes, stmtRes] = await Promise.all([
        apiFetchAuth<WalletSummaryResponse>("/wallet/me"),
        apiFetchAuth<StatementResponse>(
          `/wallet/me/statement?page=1&limit=20&bucket=${bucket}`
        ),
      ]);
      setSummary(sumRes);
      setStatement(stmtRes);
      setPage(1);
    } catch (err) {
      setError((err as Error).message || "Failed to load carrier wallet.");
    } finally {
      setLoading(false);
    }
  }, [bucket]);

  const loadStatementPage = useCallback(
    async (nextPage: number, nextBucket: typeof bucket) => {
      setStatementLoading(true);
      try {
        const stmtRes = await apiFetchAuth<StatementResponse>(
          `/wallet/me/statement?page=${nextPage}&limit=20&bucket=${nextBucket}`
        );
        setStatement(stmtRes);
        setPage(nextPage);
      } catch (err) {
        setError((err as Error).message || "Failed to load ledger statement.");
      } finally {
        setStatementLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    void loadWallet();
  }, [loadWallet]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-slate-100"
            />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-slate-100" />
      </div>
    );
  }

  if (error && !summary) {
    return (
      <Card className="border-rose-200 bg-rose-50/70">
        <CardContent className="flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-rose-900">
              Unable to load your carrier wallet
            </h2>
            <p className="mt-1 text-sm text-rose-700">{error}</p>
          </div>
          <Button onClick={() => void loadWallet()} variant="outline">
            <RefreshCw className="mr-2 h-4 w-4" />
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  const balances = summary?.balances ?? {
    pendingKobo: 0,
    availableKobo: 0,
    heldKobo: 0,
    totalBalanceKobo: 0,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Carrier Wallet &amp; Ledger
            </h1>
            {summary?.ledgerParity.inSync ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                <ShieldCheck className="h-3.5 w-3.5" />
                Double-Entry Verified
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                <AlertTriangle className="h-3.5 w-3.5" />
                Reconciliation Pending
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-600">
            All balances are derived strictly from immutable integer-kobo
            double-entry ledger entries.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/carrier/payouts">
            <Button size="sm">
              <Wallet className="mr-1.5 h-4 w-4" />
              Withdraw Funds
            </Button>
          </Link>
          <Link href="/carrier/earnings">
            <Button variant="outline" size="sm">
              <TrendingUp className="mr-1.5 h-4 w-4" />
              View Earnings Analytics
            </Button>
          </Link>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadWallet()}
          >
            <RefreshCw className="mr-1.5 h-4 w-4" />
            Refresh
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {/* Three Authoritative Wallet Balance Buckets */}
      <div className="grid gap-4 md:grid-cols-3">
        {/* Available */}
        <Card className="border-emerald-200 bg-gradient-to-br from-emerald-50/80 to-white">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
                Available Balance
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                <Wallet className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 font-mono text-2xl font-bold text-slate-900 sm:text-3xl">
              {formatNaira(balances.availableKobo)}
            </p>
            <p className="mt-2 text-xs text-emerald-800/90">
              Cleared post-{summary?.fraudHoldHours ?? 2}h hold &amp; ready for
              bank withdrawal.
            </p>
          </CardContent>
        </Card>

        {/* Pending (2h Fraud Hold) */}
        <Card className="border-amber-200 bg-gradient-to-br from-amber-50/80 to-white">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-amber-800">
                Pending ({summary?.fraudHoldHours ?? 2}h Hold)
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                <Clock className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 font-mono text-2xl font-bold text-slate-900 sm:text-3xl">
              {formatNaira(balances.pendingKobo)}
            </p>
            <p className="mt-2 text-xs text-amber-900/80">
              Auto-releases to Available after {summary?.fraudHoldHours ?? 2}{" "}
              hours if no dispute is filed. Not yet withdrawable.
            </p>
          </CardContent>
        </Card>

        {/* Held / Disputed */}
        <Card className="border-rose-200 bg-gradient-to-br from-rose-50/70 to-white">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-rose-800">
                Held / Disputed
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-100 text-rose-700">
                <Lock className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 font-mono text-2xl font-bold text-slate-900 sm:text-3xl">
              {formatNaira(balances.heldKobo)}
            </p>
            <p className="mt-2 text-xs text-rose-900/80">
              Frozen pending Dispute or Compliance review. Never auto-released
              while a dispute remains open.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Active Fraud Holds & Disputed Deliveries */}
      {summary && summary.activeHolds.length > 0 && (
        <Card className="border-slate-200">
          <CardHeader className="border-b border-slate-100 pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Active Fraud Holds &amp; Frozen Deliveries
                </h2>
                <p className="text-xs text-slate-500">
                  Parcels awaiting {summary.fraudHoldHours}-hour release or
                  frozen due to an active dispute.
                </p>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                {summary.activeHolds.length} parcel(s)
              </span>
            </div>
          </CardHeader>
          <CardContent className="divide-y divide-slate-100 p-0">
            {summary.activeHolds.map((item) => (
              <div
                key={item.parcelId}
                className="flex flex-col justify-between gap-3 px-5 py-3.5 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-semibold text-slate-900">
                      {item.trackingCode}
                    </span>
                    <span className="text-xs text-slate-500">
                      {item.pickupHubCode} → {item.destinationHubCode}
                    </span>
                    {item.holdState === "DISPUTE_HELD" ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-800">
                        <Lock className="h-3 w-3" />
                        Held — Open Dispute
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                        <Clock className="h-3 w-3" />
                        2h Fraud Hold
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    Delivered {formatShortDate(item.deliveredAt)}
                    {item.releaseAt
                      ? ` • Scheduled release: ${formatShortDate(item.releaseAt)}`
                      : ""}
                    {item.disputeReason ? ` • ${item.disputeReason}` : ""}
                  </p>
                </div>
                <div className="font-mono text-sm font-bold text-slate-900">
                  {formatNaira(item.carrierPayoutKobo)}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Immutable Double-Entry Ledger Statement */}
      <Card className="border-slate-200">
        <CardHeader className="border-b border-slate-100 pb-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Immutable Ledger Statement
              </h2>
              <p className="text-xs text-slate-500">
                Append-only double-entry audit log for your carrier liability
                accounts.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {BUCKET_FILTERS.map((f) => {
                const active = bucket === f.key;
                return (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => {
                      setBucket(f.key);
                      void loadStatementPage(1, f.key);
                    }}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                      active
                        ? "border-emerald-700 bg-emerald-700 text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {statementLoading ? (
            <div className="p-6 text-center text-sm text-slate-500">
              Loading ledger entries…
            </div>
          ) : !statement || statement.entries.length === 0 ? (
            <div className="p-8 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-slate-700">
                No ledger entries yet
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Complete a verified delivery to see earnings credit your Pending
                and Available ledger buckets here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Date</th>
                    <th className="px-4 py-3 font-semibold">Event / Description</th>
                    <th className="px-4 py-3 font-semibold">Bucket</th>
                    <th className="px-4 py-3 font-semibold">Type</th>
                    <th className="px-4 py-3 text-right font-semibold">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {statement.entries.map((entry) => {
                    const isCredit = entry.signedDeltaKobo >= 0;
                    return (
                      <tr key={entry.entryId} className="hover:bg-slate-50/60">
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                          {formatShortDate(entry.createdAt)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">
                            {entry.description}
                          </div>
                          {entry.idempotencyKey && (
                            <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                              ref: {entry.idempotencyKey}
                            </div>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                            {entry.bucket}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${referenceBadgeStyle(
                              entry.referenceType
                            )}`}
                          >
                            {entry.referenceType}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-semibold">
                          <span
                            className={`inline-flex items-center gap-1 ${
                              isCredit ? "text-emerald-700" : "text-slate-700"
                            }`}
                          >
                            {isCredit ? (
                              <ArrowDownLeft className="h-3.5 w-3.5" />
                            ) : (
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            )}
                            {isCredit ? "+" : "-"}
                            {formatNaira(Math.abs(entry.signedDeltaKobo))}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {statement && statement.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
              <span>
                Page {statement.page} of {statement.totalPages} ({statement.total}{" "}
                entries)
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page <= 1 || statementLoading}
                  onClick={() => void loadStatementPage(page - 1, bucket)}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= statement.totalPages || statementLoading}
                  onClick={() => void loadStatementPage(page + 1, bucket)}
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
