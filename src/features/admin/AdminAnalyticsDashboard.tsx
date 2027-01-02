"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  FileSearch,
  Package,
  RefreshCw,
  Settings,
  ShieldAlert,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { apiFetchAuth } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

interface AdminAnalyticsResponse {
  computedAt: string;
  currency: string;
  kpis: {
    totalUsers: number;
    activeHubsCount: number;
    registeredCarriers: number;
    verifiedCarriers: number;
    activeParcels: number;
    completedDeliveries: number;
    failedDeliveries: number;
    tamperedParcels: number;
    deliverySuccessRatePct: number;
    tamperLossRatePct: number;
    totalGmvKobo: number;
    platformRevenueKobo: number;
    totalPaidOutKobo: number;
    openIncidentsCount: number;
    openDisputesCount: number;
    openFraudFlagsCount: number;
  };
  payoutSla: {
    targetMinutes: number;
    completedCount: number;
    withinSlaCount: number;
    slaMetPct: number;
    avgCompletionMinutes: number;
    pendingCount: number;
    failedCount: number;
  };
  carrierFunnel: Array<{ stage: string; count: number }>;
  dailySeries: Array<{
    date: string;
    deliveries: number;
    gmvKobo: number;
    gmvNaira: number;
    failedOrTampered: number;
  }>;
}

function formatNaira(kobo: number): string {
  return `₦${(kobo / 100).toLocaleString("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function AdminAnalyticsDashboard() {
  const [data, setData] = useState<AdminAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetchAuth<AdminAnalyticsResponse>("/admin/analytics");
      setData(res);
    } catch (err) {
      setError((err as Error).message || "Failed to load Super Admin analytics.");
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
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-slate-100"
            />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-slate-100" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <Card className="border-rose-200 bg-rose-50/70">
        <CardContent className="flex items-center justify-between gap-4 p-6">
          <div>
            <h2 className="text-base font-bold text-rose-900">
              Unable to load Executive Analytics
            </h2>
            <p className="mt-1 text-xs text-rose-700">{error}</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => void load()}>
            <RefreshCw className="mr-1.5 h-4 w-4" /> Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  const { kpis, payoutSla, carrierFunnel, dailySeries } = data;
  const chartSeries = dailySeries.map((d) => ({
    date: d.date.slice(5),
    Deliveries: d.deliveries,
    GMV: d.gmvNaira,
    TamperOrFailed: d.failedOrTampered,
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Super Administrator Executive Console
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            Platform-wide GMV, delivery success, tamper/loss risk, carrier
            activation funnel, and payout SLA monitoring (`SUPER_ADMIN` only).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/admin/config">
            <Button size="sm" variant="outline">
              <Settings className="mr-1.5 h-3.5 w-3.5" /> System Config
            </Button>
          </Link>
          <Link href="/admin/audit-logs">
            <Button size="sm" variant="outline">
              <FileSearch className="mr-1.5 h-3.5 w-3.5" /> Audit Logs
            </Button>
          </Link>
          <Button size="sm" variant="outline" onClick={() => void load()}>
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Refresh
          </Button>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-emerald-200 bg-emerald-50/40">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wide text-emerald-800">
              <span>Gross Merchandise Volume</span>
              <TrendingUp className="h-4 w-4 text-emerald-700" />
            </div>
            <p className="mt-1.5 font-mono text-2xl font-extrabold text-emerald-950">
              {formatNaira(kpis.totalGmvKobo)}
            </p>
            <p className="mt-0.5 text-xs text-emerald-800/80">
              Revenue: {formatNaira(kpis.platformRevenueKobo)}
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wide text-slate-600">
              <span>Deliveries &amp; Success Rate</span>
              <Package className="h-4 w-4 text-[#0b6e4f]" />
            </div>
            <p className="mt-1.5 font-mono text-2xl font-extrabold text-slate-900">
              {kpis.deliverySuccessRatePct}%
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {kpis.completedDeliveries} delivered · {kpis.activeParcels} active
            </p>
          </CardContent>
        </Card>

        <Card
          className={
            kpis.tamperLossRatePct > 2
              ? "border-rose-300 bg-rose-50/60"
              : "border-slate-200"
          }
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wide text-rose-800">
              <span>Tamper / Loss Rate</span>
              <AlertTriangle className="h-4 w-4 text-rose-600" />
            </div>
            <p className="mt-1.5 font-mono text-2xl font-extrabold text-slate-900">
              {kpis.tamperLossRatePct}%
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {kpis.tamperedParcels} tamper · {kpis.failedDeliveries} failed
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wide text-slate-600">
              <span>Payout SLA (&le;{payoutSla.targetMinutes}m)</span>
              <Clock className="h-4 w-4 text-sky-600" />
            </div>
            <p className="mt-1.5 font-mono text-2xl font-extrabold text-slate-900">
              {payoutSla.slaMetPct}%
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Avg {payoutSla.avgCompletionMinutes}m · {payoutSla.pendingCount} in
              flight · {payoutSla.failedCount} failed
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Secondary Governance Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/admin/users">
          <Card className="border-slate-200 transition hover:shadow-md">
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <div className="text-xs font-semibold text-slate-500">
                  Total Platform Users
                </div>
                <div className="mt-1 font-mono text-xl font-bold text-slate-900">
                  {kpis.totalUsers}
                </div>
                <div className="text-[11px] text-slate-500">
                  {kpis.verifiedCarriers}/{kpis.registeredCarriers} verified
                  carriers
                </div>
              </div>
              <Users className="h-5 w-5 text-[#0b6e4f]" />
            </CardContent>
          </Card>
        </Link>

        <Link href="/admin/hubs">
          <Card className="border-slate-200 transition hover:shadow-md">
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <div className="text-xs font-semibold text-slate-500">
                  Active Private Hubs
                </div>
                <div className="mt-1 font-mono text-xl font-bold text-slate-900">
                  {kpis.activeHubsCount}
                </div>
                <div className="text-[11px] text-slate-500">
                  Contracted commercial hubs
                </div>
              </div>
              <Building2 className="h-5 w-5 text-[#0b6e4f]" />
            </CardContent>
          </Card>
        </Link>

        <Card className="border-amber-200 bg-amber-50/40">
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <div className="text-xs font-semibold text-amber-800">
                Open Risk &amp; Safety
              </div>
              <div className="mt-1 font-mono text-xl font-bold text-amber-950">
                {kpis.openIncidentsCount} SOS · {kpis.openDisputesCount} Disp
              </div>
              <div className="text-[11px] text-amber-900/80">
                {kpis.openFraudFlagsCount} active fraud flag(s)
              </div>
            </div>
            <ShieldAlert className="h-5 w-5 text-amber-700" />
          </CardContent>
        </Card>

        <Link href="/admin/users">
          <Card className="border-emerald-200 bg-white transition hover:shadow-md">
            <CardContent className="flex h-full items-center justify-between p-4">
              <div>
                <div className="text-xs font-bold text-[#0b6e4f]">
                  Manage Users, Carriers &amp; Parcels
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  Role governance &amp; suspensions
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[#0b6e4f]" />
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Recharts Visualizations */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* 14-Day GMV (₦) Chart */}
        <Card className="border-slate-200 lg:col-span-7">
          <CardHeader className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">
              14-Day Gross Merchandise Volume (₦)
            </h2>
            <p className="text-xs text-slate-500">
              Daily verified shipper payment volume across all corridors.
            </p>
          </CardHeader>
          <CardContent className="p-5">
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v) => `₦${Number(v).toLocaleString()}`}
                  />
                  <Tooltip
                    formatter={(val) =>
                      `₦${Number(val ?? 0).toLocaleString("en-NG", {
                        minimumFractionDigits: 2,
                      })}`
                    }
                  />
                  <Legend />
                  <Bar dataKey="GMV" name="GMV (₦)" fill="#0b6e4f" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Carrier Activation Funnel */}
        <Card className="border-slate-200 lg:col-span-5">
          <CardHeader className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">
              Carrier Activation Funnel
            </h2>
            <p className="text-xs text-slate-500">
              Onboarding conversion from registration to verified completed trips.
            </p>
          </CardHeader>
          <CardContent className="p-5">
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={carrierFunnel} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="stage"
                    width={110}
                    tick={{ fontSize: 11 }}
                  />
                  <Tooltip />
                  <Bar
                    dataKey="count"
                    name="Carriers"
                    fill="#0284c7"
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Daily Deliveries vs Tamper/Failed Trend */}
        <Card className="border-slate-200 lg:col-span-12">
          <CardHeader className="border-b border-slate-100 pb-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Daily Completed Deliveries vs. Tamper / Failed Exceptions
                </h2>
                <p className="text-xs text-slate-500">
                  14-day reliability trend tracked across contracted hubs.
                </p>
              </div>
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            </div>
          </CardHeader>
          <CardContent className="p-5">
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="Deliveries"
                    stroke="#0b6e4f"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="TamperOrFailed"
                    name="Tamper / Failed"
                    stroke="#e11d48"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
