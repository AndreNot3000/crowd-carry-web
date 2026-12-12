"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Lock,
  PackageCheck,
  RefreshCw,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { apiFetchAuth } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

type EarningsPeriod = "7d" | "30d" | "90d" | "all";

interface EarningsResponse {
  currency: string;
  period: EarningsPeriod;
  fraudHoldHours: number;
  summary: {
    deliveryCount: number;
    periodTotalKobo: number;
    releasedKobo: number;
    pendingHoldKobo: number;
    heldDisputeKobo: number;
    averagePerDeliveryKobo: number;
  };
  dailySeries: Array<{
    date: string;
    earningsKobo: number;
    deliveries: number;
  }>;
  deliveries: Array<{
    parcelId: string;
    trackingCode: string;
    tierRequired: string;
    distanceKm: number;
    pickupHub: { code: string; name: string; city: string } | null;
    destinationHub: { code: string; name: string; city: string } | null;
    carrierPayoutKobo: number;
    deliveredAt: string | null;
    releaseAt: string | null;
    settlementStatus: "AVAILABLE" | "HELD_DISPUTE" | "PENDING_HOLD";
    disputeReason: string | null;
  }>;
}

function formatNaira(kobo: number): string {
  const naira = kobo / 100;
  return `₦${naira.toLocaleString("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-NG", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const PERIODS: Array<{ key: EarningsPeriod; label: string }> = [
  { key: "7d", label: "7 Days" },
  { key: "30d", label: "30 Days" },
  { key: "90d", label: "90 Days" },
  { key: "all", label: "All Time" },
];

export function CarrierEarningsWorkspace() {
  const [period, setPeriod] = useState<EarningsPeriod>("30d");
  const [data, setData] = useState<EarningsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadEarnings = useCallback(async (selectedPeriod: EarningsPeriod) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetchAuth<EarningsResponse>(
        `/wallet/me/earnings?period=${selectedPeriod}`
      );
      setData(res);
    } catch (err) {
      setError((err as Error).message || "Failed to load carrier earnings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEarnings(period);
  }, [loadEarnings, period]);

  const chartData = (data?.dailySeries ?? []).map((row) => ({
    date: row.date.slice(5),
    earningsNaira: Number((row.earningsKobo / 100).toFixed(2)),
    deliveries: row.deliveries,
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Carrier Earnings
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track completed delivery payouts, 2-hour fraud holds, and daily
            corridor income in NGN.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            {PERIODS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setPeriod(p.key)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  period === p.key
                    ? "bg-emerald-700 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <Link href="/carrier/wallet">
            <Button variant="outline" size="sm">
              <Wallet className="mr-1.5 h-4 w-4" />
              Wallet &amp; Ledger
            </Button>
          </Link>
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <span>{error}</span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void loadEarnings(period)}
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-slate-200">
          <CardContent className="p-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total Period Earnings
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-slate-900">
              {loading ? "—" : formatNaira(data?.summary.periodTotalKobo ?? 0)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Across {data?.summary.deliveryCount ?? 0} completed delivery(s)
            </p>
          </CardContent>
        </Card>

        <Card className="border-emerald-200 bg-emerald-50/40">
          <CardContent className="p-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
              Cleared to Available
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-emerald-900">
              {loading ? "—" : formatNaira(data?.summary.releasedKobo ?? 0)}
            </p>
            <p className="mt-1 text-xs text-emerald-800/80">
              Post-{data?.fraudHoldHours ?? 2}h hold released
            </p>
          </CardContent>
        </Card>

        <Card className="border-amber-200 bg-amber-50/40">
          <CardContent className="p-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-amber-800">
              Pending / Held
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-amber-900">
              {loading
                ? "—"
                : formatNaira(
                    (data?.summary.pendingHoldKobo ?? 0) +
                      (data?.summary.heldDisputeKobo ?? 0)
                  )}
            </p>
            <p className="mt-1 text-xs text-amber-800/80">
              {formatNaira(data?.summary.heldDisputeKobo ?? 0)} dispute-frozen
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Avg per Delivery
            </div>
            <p className="mt-2 font-mono text-2xl font-bold text-slate-900">
              {loading
                ? "—"
                : formatNaira(data?.summary.averagePerDeliveryKobo ?? 0)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Net carrier payout after fees
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Daily Earnings Chart */}
      <Card className="border-slate-200">
        <CardHeader className="border-b border-slate-100 pb-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Daily Earnings Trend (₦)
              </h2>
              <p className="text-xs text-slate-500">
                Completed delivery earnings grouped by delivery date.
              </p>
            </div>
            <TrendingUp className="h-4 w-4 text-emerald-700" />
          </div>
        </CardHeader>
        <CardContent className="p-5">
          {loading ? (
            <div className="h-56 animate-pulse rounded-xl bg-slate-100" />
          ) : chartData.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 text-center">
              <PackageCheck className="h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-medium text-slate-700">
                No completed deliveries in this period
              </p>
              <Link
                href="/carrier/work"
                className="mt-2 text-xs font-semibold text-emerald-700 hover:underline"
              >
                Browse eligible parcels in Find Work →
              </Link>
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                  <YAxis
                    tick={{ fontSize: 12 }}
                    tickFormatter={(v) => `₦${Number(v).toLocaleString()}`}
                  />
                  <Tooltip
                    formatter={(value) => [
                      `₦${Number(value ?? 0).toLocaleString("en-NG", {
                        minimumFractionDigits: 2,
                      })}`,
                      "Carrier Earnings",
                    ]}
                  />
                  <Bar
                    dataKey="earningsNaira"
                    fill="#0b6e4f"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Per-Delivery Earnings Breakdown */}
      <Card className="border-slate-200">
        <CardHeader className="border-b border-slate-100 pb-3">
          <h2 className="text-base font-semibold text-slate-900">
            Delivery Payout History
          </h2>
          <p className="text-xs text-slate-500">
            Per-parcel settlement status from delivery confirmation through
            2-hour fraud-hold release.
          </p>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-6 text-center text-sm text-slate-500">
              Loading deliveries…
            </div>
          ) : !data || data.deliveries.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No completed deliveries yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Tracking</th>
                    <th className="px-4 py-3 font-semibold">Corridor</th>
                    <th className="px-4 py-3 font-semibold">Delivered</th>
                    <th className="px-4 py-3 font-semibold">Settlement</th>
                    <th className="px-4 py-3 text-right font-semibold">
                      Net Payout
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.deliveries.map((d) => (
                    <tr key={d.parcelId} className="hover:bg-slate-50/60">
                      <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold text-slate-900">
                        {d.trackingCode}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        {d.pickupHub?.code ?? "HUB-A"} →{" "}
                        {d.destinationHub?.code ?? "HUB-B"}
                        <span className="ml-1.5 text-slate-400">
                          ({d.distanceKm.toFixed(1)} km)
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                        {formatDate(d.deliveredAt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {d.settlementStatus === "AVAILABLE" ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                            <CheckCircle2 className="h-3 w-3" />
                            Available
                          </span>
                        ) : d.settlementStatus === "HELD_DISPUTE" ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800">
                            <Lock className="h-3 w-3" />
                            Held — Dispute
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                            <Clock className="h-3 w-3" />
                            2h Hold Pending
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-semibold text-slate-900">
                        {formatNaira(d.carrierPayoutKobo)}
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
