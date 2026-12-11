"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Clock,
  Compass,
  PackageCheck,
  RefreshCw,
  Timer,
  XCircle,
} from "lucide-react";
import { apiFetchAuth } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface ReservationHub {
  id: string;
  code: string;
  name: string;
  city: string;
  address: string;
  operatingHours?: { open?: string; close?: string } | null;
}

interface CarrierReservationRecord {
  id: string;
  parcelId: string;
  status: "ACTIVE" | "CONSUMED" | "EXPIRED" | "CANCELLED" | string;
  expiresAt: string;
  createdAt: string;
  parcel: null | {
    id: string;
    trackingCode: string;
    status: string;
    tierRequired: string;
    totalWeightKg: number;
    totalVolumeLiters: number;
    distanceKm: number;
    deliveryWindow: string;
    expectedEarningsKobo: number;
    pickupHub: ReservationHub;
    destinationHub: ReservationHub;
  };
}

function formatNaira(kobo: number): string {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format((kobo || 0) / 100);
}

function formatRemaining(expiresAtIso: string, nowMs: number): {
  text: string;
  urgent: boolean;
  expired: boolean;
} {
  const diffMs = new Date(expiresAtIso).getTime() - nowMs;
  if (diffMs <= 0) {
    return { text: "00:00", urgent: true, expired: true };
  }
  const totalSec = Math.ceil(diffMs / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return {
    text: `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`,
    urgent: totalSec <= 180,
    expired: false,
  };
}

function statusPillClass(status: string): string {
  switch (status) {
    case "ACTIVE":
      return "bg-emerald-100 text-emerald-900 border-emerald-200";
    case "CONSUMED":
      return "bg-sky-100 text-sky-900 border-sky-200";
    case "EXPIRED":
      return "bg-amber-100 text-amber-900 border-amber-200";
    default:
      return "bg-slate-200 text-slate-700 border-slate-300";
  }
}

export function CarrierReservationsView() {
  const [items, setItems] = useState<CarrierReservationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadReservations = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await apiFetchAuth<CarrierReservationRecord[]>(
        "/reservations/mine"
      );
      setItems(list);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReservations();
  }, [loadReservations]);

  // 1-second ticker for live 15-minute reservation countdown timers + auto-refresh on expiry (P3-F09)
  useEffect(() => {
    const activeRows = items.filter((r) => r.status === "ACTIVE");
    if (activeRows.length === 0) return;

    let refreshScheduled = false;
    const timer = setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      if (
        !refreshScheduled &&
        activeRows.some((r) => new Date(r.expiresAt).getTime() <= now)
      ) {
        refreshScheduled = true;
        setTimeout(() => {
          void loadReservations();
        }, 2000);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [items, loadReservations]);

  async function handleCancel(reservationId: string) {
    setCancellingId(reservationId);
    setFeedback(null);
    setErrorMsg(null);
    try {
      await apiFetchAuth(`/reservations/${encodeURIComponent(reservationId)}`, {
        method: "DELETE",
      });
      setFeedback(
        "Reservation cancelled cleanly. Parcel returned to Pickup Hub A pool."
      );
      await loadReservations();
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setCancellingId(null);
    }
  }

  const activeItems = items.filter((r) => r.status === "ACTIVE");
  const historyItems = items.filter((r) => r.status !== "ACTIVE");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            My Reservations
          </h1>
          <p className="text-xs text-slate-600">
            Active 15-minute atomic parcel holds awaiting Pickup Hub A check-out.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={loading}
            onClick={() => void loadReservations()}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Link
            href="/carrier/work"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b6e4f] px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#095940]"
          >
            <Compass className="h-3.5 w-3.5" /> Find Work
          </Link>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-950"
        >
          {feedback}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-900"
        >
          {errorMsg}
        </div>
      )}

      {/* Active Reservations */}
      <div className="space-y-3">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
          <Timer className="h-4 w-4 text-[#0b6e4f]" />
          Active Holds ({activeItems.length})
        </h2>

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-xs text-slate-500">
            Loading active reservations...
          </div>
        ) : activeItems.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center space-y-2.5">
              <PackageCheck className="mx-auto h-10 w-10 text-slate-300" />
              <h3 className="text-sm font-bold text-slate-900">
                No active parcel reservations
              </h3>
              <p className="text-xs text-slate-500">
                Browse eligible parcels in Find Work and claim a 15-minute
                atomic reservation before heading to Pickup Hub A.
              </p>
              <Link
                href="/carrier/work"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b6e4f] px-4 py-2 text-xs font-bold text-white"
              >
                <Compass className="h-3.5 w-3.5" /> Browse Available Parcels
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {activeItems.map((res) => {
              const countdown = formatRemaining(res.expiresAt, nowMs);
              return (
                <Card key={res.id} className="border-emerald-200 shadow-sm">
                  <CardContent className="p-4 space-y-3.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-sm font-black text-slate-900">
                          {res.parcel?.trackingCode || res.parcelId}
                        </span>
                        <div className="mt-1 flex items-center gap-1.5">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusPillClass(res.status)}`}
                          >
                            {res.status}
                          </span>
                          {res.parcel && (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                              {res.parcel.tierRequired} ·{" "}
                              {res.parcel.totalWeightKg} kg
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="text-right">
                        <div
                          className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 font-mono text-xs font-black ${
                            countdown.urgent
                              ? "bg-rose-100 text-rose-900"
                              : "bg-emerald-100 text-emerald-950"
                          }`}
                        >
                          <Clock className="h-3.5 w-3.5" />
                          {countdown.expired ? "Expiring..." : countdown.text}
                        </div>
                        {res.parcel && (
                          <div className="mt-1 text-sm font-black text-[#0b6e4f]">
                            {formatNaira(res.parcel.expectedEarningsKobo)}
                          </div>
                        )}
                      </div>
                    </div>

                    {res.parcel && (
                      <div className="rounded-xl bg-slate-50 p-3 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-bold text-slate-900">
                            {res.parcel.pickupHub.code} ({res.parcel.pickupHub.city})
                          </div>
                          <ArrowRight className="h-4 w-4 text-[#0b6e4f] shrink-0" />
                          <div className="font-bold text-slate-900 text-right">
                            {res.parcel.destinationHub.code} (
                            {res.parcel.destinationHub.city})
                          </div>
                        </div>
                        <div className="text-[11px] text-slate-600 flex items-start gap-1.5">
                          <Building2 className="h-3.5 w-3.5 text-[#0b6e4f] shrink-0 mt-0.5" />
                          <span>
                            Pickup at <strong>{res.parcel.pickupHub.name}</strong>:{" "}
                            {res.parcel.pickupHub.address}
                          </span>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                      <span className="text-[11px] text-slate-500">
                        Arrive at Hub A before countdown ends to complete handover.
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={cancellingId === res.id || countdown.expired}
                        onClick={() => void handleCancel(res.id)}
                        className="text-rose-700 border-rose-200 hover:bg-rose-50"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        {countdown.expired
                          ? "Expired"
                          : cancellingId === res.id
                            ? "Cancelling..."
                            : "Cancel Hold"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* History */}
      {historyItems.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-bold text-slate-900">
            Reservation History ({historyItems.length})
          </h2>
          <Card className="overflow-hidden">
            <div className="divide-y divide-slate-100 text-xs">
              {historyItems.map((res) => (
                <div
                  key={res.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-white"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-slate-900">
                        {res.parcel?.trackingCode || res.parcelId}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusPillClass(res.status)}`}
                      >
                        {res.status}
                      </span>
                    </div>
                    {res.parcel && (
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {res.parcel.pickupHub.code} → {res.parcel.destinationHub.code} ·{" "}
                        {new Date(res.createdAt).toLocaleString("en-NG")}
                      </div>
                    )}
                  </div>
                  {res.parcel && (
                    <div className="font-mono font-bold text-slate-700">
                      {formatNaira(res.parcel.expectedEarningsKobo)}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
