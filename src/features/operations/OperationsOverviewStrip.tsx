"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, MapPin, ShieldAlert, Truck, Users } from "lucide-react";
import { apiFetchAuth } from "@/lib/api-client";
import { Card, CardContent } from "@/components/ui/card";

interface OpsOverviewKpis {
  activeTripsCount: number;
  inTransitParcelsCount: number;
  tamperSuspectedCount: number;
  pendingKycCount: number;
  activeIncidentsCount: number;
  untriagedOpenCount: number;
  slaNearBreachCount: number;
  slaBreachedCount: number;
}

export function OperationsOverviewStrip() {
  const [kpis, setKpis] = useState<OpsOverviewKpis | null>(null);

  useEffect(() => {
    void apiFetchAuth<{ kpis: OpsOverviewKpis }>("/ops/live-overview")
      .then((res) => setKpis(res.kpis))
      .catch(() => null);
  }, []);

  if (!kpis) return null;

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Link href="/operations/incidents">
        <Card
          className={`transition hover:shadow-md ${
            kpis.slaNearBreachCount > 0 || kpis.untriagedOpenCount > 0
              ? "border-rose-300 bg-rose-50/70"
              : "border-slate-200"
          }`}
        >
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wide text-rose-800">
              <span>Active SOS Queue</span>
              <ShieldAlert className="h-4 w-4 text-rose-600" />
            </div>
            <p className="mt-1.5 font-mono text-2xl font-extrabold text-slate-900">
              {kpis.activeIncidentsCount}
            </p>
            <p className="mt-0.5 text-xs text-rose-800">
              {kpis.untriagedOpenCount} un-triaged · {kpis.slaNearBreachCount}{" "}
              SLA critical
            </p>
          </CardContent>
        </Card>
      </Link>

      <Link href="/operations/tracking">
        <Card className="border-slate-200 transition hover:shadow-md">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wide text-slate-600">
              <span>Active Transit</span>
              <Truck className="h-4 w-4 text-[#0b6e4f]" />
            </div>
            <p className="mt-1.5 font-mono text-2xl font-extrabold text-slate-900">
              {kpis.inTransitParcelsCount}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {kpis.activeTripsCount} active trip(s) on live map
            </p>
          </CardContent>
        </Card>
      </Link>

      <Link href="/operations/tracking">
        <Card className="border-amber-200 bg-amber-50/40 transition hover:shadow-md">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wide text-amber-800">
              <span>Tamper Alerts</span>
              <AlertTriangle className="h-4 w-4 text-amber-700" />
            </div>
            <p className="mt-1.5 font-mono text-2xl font-extrabold text-amber-950">
              {kpis.tamperSuspectedCount}
            </p>
            <p className="mt-0.5 text-xs text-amber-900/80">
              Parcels with frozen funds
            </p>
          </CardContent>
        </Card>
      </Link>

      <Card className="border-slate-200">
        <CardContent className="p-4">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wide text-slate-600">
            <span>Pending KYC Reviews</span>
            <Users className="h-4 w-4 text-slate-500" />
          </div>
          <p className="mt-1.5 font-mono text-2xl font-extrabold text-slate-900">
            {kpis.pendingKycCount}
          </p>
          <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500">
            <MapPin className="h-3 w-3" />
            Below in review queue
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
