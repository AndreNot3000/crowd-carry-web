"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Clock,
  Compass,
  Filter,
  MapPin,
  Package,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Weight,
} from "lucide-react";
import { apiFetchAuth } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface HubOption {
  id: string;
  code: string;
  name: string;
  city: string;
  address: string;
  operatingHours?: { open?: string; close?: string } | null;
}

interface WorkOpportunity {
  id: string;
  trackingCode: string;
  tierRequired: string;
  totalWeightKg: number;
  totalVolumeLiters: number;
  distanceKm: number;
  expectedEarningsKobo: number;
  currency: "NGN";
  deliveryWindow: "SAME_DAY" | "NEXT_DAY" | "FLEXIBLE_48H" | string;
  primaryCategory: string;
  categories: string[];
  itemCount: number;
  matchesHomeHub: boolean;
  pickupHub: HubOption;
  destinationHub: HubOption;
  createdAt: string;
}

interface FindWorkResponse {
  carrierEligibility: {
    tier: string;
    kycStatus: string;
    effectiveMaxWeightKg: number;
    effectiveMaxVolumeLiters: number;
    homeHubIds: string[];
    availability: {
      days?: string[];
      startTime?: string;
      endTime?: string;
    } | null;
  };
  totalEligible: number;
  items: WorkOpportunity[];
}

function formatNaira(kobo: number): string {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format((kobo || 0) / 100);
}

function windowBadge(deliveryWindow: string): { label: string; cls: string } {
  switch (deliveryWindow) {
    case "SAME_DAY":
      return {
        label: "Same Day",
        cls: "bg-amber-100 text-amber-900 border-amber-200",
      };
    case "NEXT_DAY":
      return {
        label: "Next Day",
        cls: "bg-sky-100 text-sky-900 border-sky-200",
      };
    default:
      return {
        label: "Flexible 48h",
        cls: "bg-slate-100 text-slate-700 border-slate-200",
      };
  }
}

export function FindWorkFeed() {
  const [hubs, setHubs] = useState<HubOption[]>([]);
  const [work, setWork] = useState<FindWorkResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reserveError, setReserveError] = useState<string | null>(null);
  const [reserveNotice, setReserveNotice] = useState<string | null>(null);
  const [reservingId, setReservingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [pickupHubId, setPickupHubId] = useState("");
  const [destinationHubId, setDestinationHubId] = useState("");
  const [deliveryWindow, setDeliveryWindow] = useState("");
  const [corridorOnly, setCorridorOnly] = useState(false);

  const loadWork = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);

      try {
        const params = new URLSearchParams();
        if (pickupHubId) params.set("pickupHubId", pickupHubId);
        if (destinationHubId) params.set("destinationHubId", destinationHubId);
        if (deliveryWindow) params.set("deliveryWindow", deliveryWindow);
        if (corridorOnly) params.set("corridorOnly", "true");

        const qs = params.toString();
        const [workRes, hubList] = await Promise.all([
          apiFetchAuth<FindWorkResponse>(`/carriers/work${qs ? `?${qs}` : ""}`),
          hubs.length === 0
            ? apiFetchAuth<HubOption[]>("/carriers/hub-options")
            : Promise.resolve(hubs),
        ]);
        setWork(workRes);
        if (hubs.length === 0) setHubs(hubList);
      } catch (err) {
        setWork(null);
        setErrorMsg((err as Error).message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [pickupHubId, destinationHubId, deliveryWindow, corridorOnly, hubs]
  );

  useEffect(() => {
    void loadWork(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickupHubId, destinationHubId, deliveryWindow, corridorOnly]);

  async function handleReserveParcel(item: WorkOpportunity) {
    setReservingId(item.id);
    setReserveNotice(null);
    setReserveError(null);
    try {
      await apiFetchAuth("/reservations", {
        method: "POST",
        body: JSON.stringify({ parcelId: item.id }),
      });
      setReserveNotice(
        `Reserved ${item.trackingCode} for 15 minutes! Head to ${item.pickupHub.code} (${item.pickupHub.name}) to complete handover.`
      );
      await loadWork(true);
    } catch (err) {
      setReserveError((err as Error).message);
      await loadWork(true);
    } finally {
      setReservingId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            Find Work
          </h1>
          <p className="text-xs text-slate-600">
            Sealed parcels ready at Private Hub A matching your verified tier
            &amp; vehicle space.
          </p>
        </div>

        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={loading || refreshing}
          onClick={() => void loadWork(true)}
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
          />
          {refreshing ? "Refreshing..." : "Refresh Feed"}
        </Button>
      </div>

      {/* Eligibility & Capacity Banner */}
      {work?.carrierEligibility && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-emerald-950">
            <span className="rounded-full bg-[#0b6e4f] px-2.5 py-0.5 text-[11px] font-bold text-white">
              {work.carrierEligibility.tier}
            </span>
            <span className="font-semibold">
              Eligible up to{" "}
              <strong>{work.carrierEligibility.effectiveMaxWeightKg} kg</strong>{" "}
              /{" "}
              <strong>
                {work.carrierEligibility.effectiveMaxVolumeLiters} L
              </strong>
            </span>
          </div>
          <span className="text-[11px] text-emerald-800">
            {work.totalEligible} parcel{work.totalEligible === 1 ? "" : "s"}{" "}
            available
          </span>
        </div>
      )}

      {/* Eligibility Block / Error State */}
      {reserveNotice && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-950 flex flex-wrap items-center justify-between gap-2"
        >
          <span>{reserveNotice}</span>
          <Link
            href="/carrier/reservations"
            className="inline-flex items-center gap-1 font-bold text-[#0b6e4f] hover:underline"
          >
            View My Reservations <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {reserveError && (
        <div
          role="alert"
          className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950"
        >
          <strong>Reservation could not be completed:</strong> {reserveError}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-950 space-y-2"
        >
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">Not Currently Eligible for Find Work</div>
              <p className="mt-0.5 text-rose-900">{errorMsg}</p>
            </div>
          </div>
          <Link
            href="/carrier"
            className="inline-flex items-center gap-1 font-bold text-[#0b6e4f] hover:underline"
          >
            Check Carrier Verification &amp; Availability{" "}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* Mobile-First Filter Strip */}
      {!errorMsg && (
        <Card>
          <CardContent className="p-3.5 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold text-slate-800">
                <Filter className="h-3.5 w-3.5 text-[#0b6e4f]" />
                Corridor &amp; Window Filters
              </div>
              <label className="inline-flex items-center gap-2 cursor-pointer text-[11px] font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={corridorOnly}
                  onChange={(e) => setCorridorOnly(e.target.checked)}
                  className="h-4 w-4 accent-[#0b6e4f]"
                />
                My Home Hubs Only
              </label>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <select
                aria-label="Filter by pickup hub"
                value={pickupHubId}
                onChange={(e) => setPickupHubId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="">Any Pickup Hub A</option>
                {hubs.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.code} · {h.name} ({h.city})
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by destination hub"
                value={destinationHubId}
                onChange={(e) => setDestinationHubId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="">Any Destination Hub B</option>
                {hubs.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.code} · {h.name} ({h.city})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { key: "", label: "All Windows" },
                { key: "SAME_DAY", label: "Same Day" },
                { key: "NEXT_DAY", label: "Next Day" },
                { key: "FLEXIBLE_48H", label: "Flexible 48h" },
              ].map((opt) => (
                <button
                  key={opt.key || "all"}
                  type="button"
                  onClick={() => setDeliveryWindow(opt.key)}
                  className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
                    deliveryWindow === opt.key
                      ? "border-[#0b6e4f] bg-[#0b6e4f] text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Results List */}
      {loading ? (
        <div
          role="status"
          className="rounded-2xl border border-slate-200 bg-white p-6 text-xs text-slate-500"
        >
          Matching available parcels to your verified tier &amp; vehicle capacity...
        </div>
      ) : !errorMsg && work && work.items.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center space-y-2.5">
            <Compass className="mx-auto h-10 w-10 text-slate-300" />
            <h2 className="text-sm font-bold text-slate-900">
              No matching parcels at Hub A right now
            </h2>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Parcels appear here once paid and checked in at a private Pickup Hub A
              within your {work.carrierEligibility.tier} capacity (
              {work.carrierEligibility.effectiveMaxWeightKg} kg /{" "}
              {work.carrierEligibility.effectiveMaxVolumeLiters} L).
            </p>
            {(pickupHubId || destinationHubId || deliveryWindow || corridorOnly) && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setPickupHubId("");
                  setDestinationHubId("");
                  setDeliveryWindow("");
                  setCorridorOnly(false);
                }}
              >
                Clear Filters
              </Button>
            )}
          </CardContent>
        </Card>
      ) : !errorMsg && work ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {work.items.map((item) => {
            const win = windowBadge(item.deliveryWindow);
            const isExpanded = expandedId === item.id;
            return (
              <Card
                key={item.id}
                className="overflow-hidden border-slate-200 shadow-sm hover:border-[#0b6e4f]/50 transition-colors"
              >
                <CardContent className="p-4 space-y-3.5 text-xs">
                  {/* Top Row: Net Earnings & Badges */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[11px] font-bold text-slate-700">
                          {item.trackingCode}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${win.cls}`}
                        >
                          {win.label}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                          {item.tierRequired}
                        </span>
                        {item.matchesHomeHub && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-[#0b6e4f]">
                            <Sparkles className="h-2.5 w-2.5" /> Home Hub
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {item.primaryCategory} · {item.itemCount} item
                        {item.itemCount === 1 ? "" : "s"}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-[10px] uppercase tracking-wide font-semibold text-slate-500">
                        Est. Net Earnings
                      </div>
                      <div className="text-lg font-black text-[#0b6e4f] leading-tight">
                        {formatNaira(item.expectedEarningsKobo)}
                      </div>
                    </div>
                  </div>

                  {/* Corridor Box */}
                  <div className="rounded-xl bg-slate-50 p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10px] font-semibold uppercase text-slate-500">
                          Pickup Hub A
                        </div>
                        <div className="font-bold text-slate-900 truncate">
                          {item.pickupHub.code} · {item.pickupHub.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {item.pickupHub.city}
                        </div>
                      </div>
                      <ArrowRight className="h-4 w-4 text-[#0b6e4f] shrink-0" />
                      <div className="min-w-0 text-right">
                        <div className="text-[10px] font-semibold uppercase text-slate-500">
                          Destination Hub B
                        </div>
                        <div className="font-bold text-slate-900 truncate">
                          {item.destinationHub.code} · {item.destinationHub.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {item.destinationHub.city}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Metrics Strip */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                    <span className="inline-flex items-center gap-1 font-medium">
                      <MapPin className="h-3.5 w-3.5 text-[#0b6e4f]" />
                      {item.distanceKm} km route
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium">
                      <Weight className="h-3.5 w-3.5 text-slate-500" />
                      {item.totalWeightKg} kg · {item.totalVolumeLiters} L
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium">
                      <Package className="h-3.5 w-3.5 text-slate-500" />
                      Sealed Hub A
                    </span>
                  </div>

                  {/* Expandable Hub Address & Reserve CTA */}
                  <div className="border-t border-slate-100 pt-2.5 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedId(isExpanded ? null : item.id)
                      }
                      className="text-[11px] font-semibold text-[#0b6e4f] hover:underline inline-flex items-center gap-1"
                    >
                      <Building2 className="h-3.5 w-3.5" />
                      {isExpanded ? "Hide Hub Addresses" : "Hub Addresses"}
                    </button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={reservingId === item.id}
                      onClick={() => void handleReserveParcel(item)}
                    >
                      {reservingId === item.id
                        ? "Reserving..."
                        : "Reserve (15 min)"}
                    </Button>
                  </div>

                  {isExpanded && (
                    <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2 text-[11px] text-slate-700">
                      <div>
                        <div className="font-bold text-slate-900">
                          Pickup: {item.pickupHub.name} ({item.pickupHub.code})
                        </div>
                        <div>{item.pickupHub.address}</div>
                        {item.pickupHub.operatingHours && (
                          <div className="text-slate-500 inline-flex items-center gap-1 mt-0.5">
                            <Clock className="h-3 w-3" />
                            {item.pickupHub.operatingHours.open || "07:00"} –{" "}
                            {item.pickupHub.operatingHours.close || "21:00"}
                          </div>
                        )}
                      </div>
                      <div className="border-t border-slate-100 pt-2">
                        <div className="font-bold text-slate-900">
                          Drop-off: {item.destinationHub.name} (
                          {item.destinationHub.code})
                        </div>
                        <div>{item.destinationHub.address}</div>
                        {item.destinationHub.operatingHours && (
                          <div className="text-slate-500 inline-flex items-center gap-1 mt-0.5">
                            <Clock className="h-3 w-3" />
                            {item.destinationHub.operatingHours.open || "07:00"} –{" "}
                            {item.destinationHub.operatingHours.close || "21:00"}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
