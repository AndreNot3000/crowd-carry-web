"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetchAuth } from "@/lib/api-client";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface HubContextResponse {
  hub: {
    id: string;
    code: string;
    name: string;
    city: string;
    address: string;
    premisesType: string;
    geofenceRadiusM: number;
    capacity: number;
    operatingHours?: { open?: string; close?: string };
  };
  metrics: {
    awaitingDropOffCount: number;
    atHubACount: number;
    reservedCount: number;
    inTransitToHubCount: number;
  };
}

export function HubDashboardOverview() {
  const [context, setContext] = useState<HubContextResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiFetchAuth<HubContextResponse>("/hubs/me/context");
        if (active) setContext(res);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Could not load your assigned hub workspace."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Hub Operator Console
          </h1>
          <p className="text-xs text-slate-600">
            Manage verified parcel drop-offs, tamper-evident seal binding, and
            custody handovers at your assigned private contracted CrowdCarry hub.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/hub/incoming">
            <Button variant="outline">Incoming &amp; Seal Binding</Button>
          </Link>
          <Link href="/hub/scanner">
            <Button>QR Scanner &amp; Handover</Button>
          </Link>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-xl bg-slate-100"
            />
          ))}
        </div>
      ) : context ? (
        <>
          <div className="rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-950 via-emerald-900 to-slate-900 p-5 text-white">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                  Assigned Private Contracted Hub
                </div>
                <div className="mt-1 text-xl font-extrabold">
                  {context.hub.code} — {context.hub.name}
                </div>
                <div className="mt-1 text-xs text-emerald-100/90">
                  {context.hub.address}, {context.hub.city}
                </div>
              </div>
              <div className="rounded-xl bg-white/10 px-3.5 py-2 text-right text-xs">
                <div className="font-semibold text-emerald-200">
                  {context.hub.premisesType}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-200">
                  Geofence: {context.hub.geofenceRadiusM}m · Hours:{" "}
                  {context.hub.operatingHours?.open || "07:00"}–
                  {context.hub.operatingHours?.close || "21:00"}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader>
                <div className="text-xs font-semibold text-slate-500">
                  Awaiting Drop-Off (Paid)
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-extrabold text-amber-700">
                  {context.metrics.awaitingDropOffCount}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="text-xs font-semibold text-slate-500">
                  Sealed at Hub A (Ready)
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-extrabold text-emerald-700">
                  {context.metrics.atHubACount}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="text-xs font-semibold text-slate-500">
                  Reserved by Carriers
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-extrabold text-blue-700">
                  {context.metrics.reservedCount}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="text-xs font-semibold text-slate-500">
                  Inbound In-Transit
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-extrabold text-slate-900">
                  {context.metrics.inTransitToHubCount}
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}
