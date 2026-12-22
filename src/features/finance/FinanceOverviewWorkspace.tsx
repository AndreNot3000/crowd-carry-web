"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  RefreshCw,
  Scale,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { apiFetchAuth } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

interface TrialBalanceAccount {
  accountId: string;
  code: string;
  name: string;
  type: "ASSET" | "LIABILITY" | "REVENUE" | "EXPENSE";
  currency: string;
  debitTotalKobo: number;
  creditTotalKobo: number;
  netBalanceKobo: number;
}

interface ReconciliationResponse {
  currency: string;
  reconciledAt: string;
  differenceKobo?: number;
  equationDifferenceKobo?: number;
  systemAccounts?: {
    paystackClearingKobo: number;
    shipperFundsHeldKobo: number;
    disputeHoldKobo: number;
    payoutInFlightKobo: number;
    platformRevenueKobo: number;
    insuranceReserveKobo: number;
    carrierRecoveryReceivableKobo: number;
  };
  externalReconciliationNote?: string;
  trialBalance: {
    balanced: boolean;
    accountingEquationBalanced: boolean;
    totalDebitsKobo: number;
    totalCreditsKobo: number;
    assetsKobo: number;
    liabilitiesKobo: number;
    revenueKobo: number;
    expensesKobo: number;
    accountCount: number;
    accounts: TrialBalanceAccount[];
  };
  walletParity: {
    allWalletsInSync: boolean;
    wallets: { pendingKobo: number; availableKobo: number; heldKobo: number };
    ledger: { pendingKobo: number; availableKobo: number; heldKobo: number };
  };
  kpis: {
    verifiedPaymentsCount: number;
    verifiedPaymentsTotalKobo: number;
    refundedPaymentsCount: number;
    refundedPaymentsTotalKobo: number;
    pendingPayoutsCount: number;
    pendingPayoutsKobo: number;
    completedPayoutsCount: number;
    completedPayoutsKobo: number;
    failedPayoutsCount: number;
    failedPayoutsKobo: number;
    openDisputesCount: number;
  };
  dailySeries: Array<{
    date: string;
    verifiedPaymentsKobo: number;
    completedPayoutsKobo: number;
    refundedKobo: number;
  }>;
}

function formatNaira(kobo: number): string {
  return `₦${(kobo / 100).toLocaleString("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function FinanceOverviewWorkspace() {
  const [data, setData] = useState<ReconciliationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetchAuth<ReconciliationResponse>(
        "/finance/reconciliation"
      );
      setData(res);
    } catch (err) {
      setError(
        (err as Error).message || "Failed to load daily reconciliation data."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-slate-100" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-slate-100"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <Card className="border-rose-200 bg-rose-50/70">
        <CardContent className="flex items-center justify-between gap-4 p-6">
          <div>
            <h2 className="text-base font-semibold text-rose-900">
              Unable to load Finance Reconciliation
            </h2>
            <p className="mt-1 text-sm text-rose-700">{error}</p>
          </div>
          <Button variant="outline" onClick={() => void load()}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  const tb = data.trialBalance;
  const lhsKobo = tb.assetsKobo + tb.expensesKobo;
  const rhsKobo = tb.liabilitiesKobo + tb.revenueKobo;
  const isHealthy =
    tb.balanced &&
    tb.accountingEquationBalanced &&
    data.walletParity.allWalletsInSync;

  const chartData = data.dailySeries.map((d) => ({
    date: d.date.slice(5),
    Payments: Number((d.verifiedPaymentsKobo / 100).toFixed(2)),
    Payouts: Number((d.completedPayoutsKobo / 100).toFixed(2)),
    Refunds: Number((d.refundedKobo / 100).toFixed(2)),
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Finance &amp; Daily Reconciliation
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Real-time double-entry trial balance, wallet parity, and cashflow
            oversight. Restricted strictly to Finance/Compliance &amp; Super
            Admin.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void load()}>
          <RefreshCw className="mr-1.5 h-4 w-4" />
          Reconcile Now
        </Button>
      </div>

      {/* Accounting Equation Banner */}
      <Card
        className={
          isHealthy
            ? "border-emerald-200 bg-gradient-to-r from-emerald-50/90 via-white to-emerald-50/50"
            : "border-rose-300 bg-rose-50"
        }
      >
        <CardContent className="flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              {isHealthy ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-100 px-3 py-0.5 text-xs font-bold text-emerald-900">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  BOOKS BALANCED &amp; WALLETS IN SYNC
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-300 bg-rose-100 px-3 py-0.5 text-xs font-bold text-rose-900">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  RECONCILIATION DISCREPANCY DETECTED
                </span>
              )}
              <span className="text-xs text-slate-500">
                As of {new Date(data.reconciledAt).toLocaleString("en-NG")}
              </span>
            </div>
            <p className="font-mono text-sm font-semibold text-slate-900">
              Assets ({formatNaira(tb.assetsKobo)}) + Expenses (
              {formatNaira(tb.expensesKobo)}) ={" "}
              <span className="text-emerald-800">{formatNaira(lhsKobo)}</span>{" "}
              ═══ Liabilities ({formatNaira(tb.liabilitiesKobo)}) + Revenue (
              {formatNaira(tb.revenueKobo)}) ={" "}
              <span className="text-emerald-800">{formatNaira(rhsKobo)}</span>
            </p>
            <p className="text-xs text-slate-600">
              Total Debits: {formatNaira(tb.totalDebitsKobo)} • Total Credits:{" "}
              {formatNaira(tb.totalCreditsKobo)} • Difference:{" "}
              <span className="font-mono font-semibold text-emerald-800">
                {formatNaira(data.differenceKobo ?? tb.totalDebitsKobo - tb.totalCreditsKobo)}
              </span>{" "}
              • {tb.accountCount} active financial accounts
            </p>
            {data.systemAccounts && (
              <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-slate-700">
                <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono">
                  Paystack Clearing: {formatNaira(data.systemAccounts.paystackClearingKobo)}
                </span>
                <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono">
                  Shipper Held: {formatNaira(data.systemAccounts.shipperFundsHeldKobo)}
                </span>
                <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono">
                  Payout In-Flight: {formatNaira(data.systemAccounts.payoutInFlightKobo)}
                </span>
                {data.systemAccounts.carrierRecoveryReceivableKobo > 0 && (
                  <span className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 font-mono font-semibold text-rose-800">
                    Carrier Recovery Receivable:{" "}
                    {formatNaira(data.systemAccounts.carrierRecoveryReceivableKobo)}
                  </span>
                )}
              </div>
            )}
            {data.externalReconciliationNote && (
              <p className="mt-1 text-[11px] text-slate-500">
                {data.externalReconciliationNote}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/finance/ledger">
              <Button size="sm" variant="outline">
                <BookOpen className="mr-1.5 h-3.5 w-3.5" />
                Ledger Explorer
              </Button>
            </Link>
            <Link href="/finance/refunds">
              <Button size="sm">
                Refund Console
                <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>

      {/* Executive KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-slate-200">
          <CardContent className="p-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Verified Payments
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-slate-900">
              {formatNaira(data.kpis.verifiedPaymentsTotalKobo)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {data.kpis.verifiedPaymentsCount} verified •{" "}
              {data.kpis.refundedPaymentsCount} refunded (
              {formatNaira(data.kpis.refundedPaymentsTotalKobo)})
            </p>
          </CardContent>
        </Card>

        <Card className="border-emerald-200 bg-emerald-50/40">
          <CardContent className="p-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
              Platform Revenue
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-emerald-950">
              {formatNaira(tb.revenueKobo)}
            </p>
            <p className="mt-1 text-xs text-emerald-800/80">
              SYS_PLATFORM_REVENUE net credit balance
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
              <span>Carrier Wallets</span>
              <Wallet className="h-3.5 w-3.5 text-slate-400" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-slate-900">
              {formatNaira(
                data.walletParity.wallets.pendingKobo +
                  data.walletParity.wallets.availableKobo +
                  data.walletParity.wallets.heldKobo
              )}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Avail {formatNaira(data.walletParity.wallets.availableKobo)} •
              Hold {formatNaira(data.walletParity.wallets.heldKobo)}
            </p>
          </CardContent>
        </Card>

        <Card className="border-amber-200 bg-amber-50/40">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-amber-800">
              <span>Action Queue</span>
              <Scale className="h-3.5 w-3.5 text-amber-700" />
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-amber-950">
              {data.kpis.openDisputesCount} Disputes
            </p>
            <p className="mt-1 text-xs text-amber-900/80">
              {data.kpis.pendingPayoutsCount} payouts in flight •{" "}
              {data.kpis.failedPayoutsCount} failed
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 14-Day Cashflow Reconciliation Chart */}
      <Card className="border-slate-200">
        <CardHeader className="border-b border-slate-100 pb-3">
          <h2 className="text-base font-semibold text-slate-900">
            14-Day Cashflow Reconciliation (₦)
          </h2>
          <p className="text-xs text-slate-500">
            Daily verified shipper inflows vs completed carrier payouts and
            refunds.
          </p>
        </CardHeader>
        <CardContent className="p-5">
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => `₦${Number(v).toLocaleString()}`}
                />
                <Tooltip
                  formatter={(value) =>
                    `₦${Number(value ?? 0).toLocaleString("en-NG", {
                      minimumFractionDigits: 2,
                    })}`
                  }
                />
                <Legend />
                <Bar dataKey="Payments" fill="#0b6e4f" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Payouts" fill="#0284c7" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Refunds" fill="#e11d48" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Trial Balance Account Breakdown */}
      <Card className="border-slate-200">
        <CardHeader className="border-b border-slate-100 pb-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                System Trial Balance by Financial Account
              </h2>
              <p className="text-xs text-slate-500">
                Authoritative debit/credit totals computed directly from
                append-only `ledger_entries`.
              </p>
            </div>
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {tb.accounts.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No ledger accounts have posted entries yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Account Code</th>
                    <th className="px-4 py-3 font-semibold">Type</th>
                    <th className="px-4 py-3 text-right font-semibold">Debits</th>
                    <th className="px-4 py-3 text-right font-semibold">Credits</th>
                    <th className="px-4 py-3 text-right font-semibold">
                      Net Balance
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tb.accounts.map((acc) => (
                    <tr key={acc.accountId} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs font-semibold text-slate-900">
                          {acc.code}
                        </div>
                        <div className="text-xs text-slate-500">{acc.name}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                          {acc.type}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs text-slate-700">
                        {formatNaira(acc.debitTotalKobo)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs text-slate-700">
                        {formatNaira(acc.creditTotalKobo)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs font-bold text-slate-900">
                        {formatNaira(acc.netBalanceKobo)}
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
