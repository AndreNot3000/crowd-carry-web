"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Lock,
  Plus,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { apiFetchAuth } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

interface DisputeItem {
  id: string;
  parcelId: string;
  reason: string;
  status:
    | "OPEN"
    | "INVESTIGATING"
    | "RESOLVED_REFUND"
    | "RESOLVED_RELEASE"
    | "CLOSED";
  resolutionNotes: string | null;
  createdAt: string;
  resolvedAt: string | null;
  parcel?: {
    id: string;
    trackingCode: string;
    status: string;
    priceTotalKobo: number;
    pickupHub?: { code: string; name: string } | null;
    destinationHub?: { code: string; name: string } | null;
    seal?: { sealCode: string; status: string } | null;
  };
}

interface ShipperParcelOption {
  id: string;
  trackingCode: string;
  status: string;
  priceTotalKobo: number;
  deliveredAt?: string | null;
}

function formatNaira(kobo: number): string {
  return `₦${(kobo / 100).toLocaleString("en-NG", {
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

function statusPill(status: DisputeItem["status"]) {
  switch (status) {
    case "OPEN":
      return "border-rose-200 bg-rose-50 text-rose-800";
    case "INVESTIGATING":
      return "border-amber-200 bg-amber-50 text-amber-800";
    case "RESOLVED_REFUND":
      return "border-emerald-200 bg-emerald-50 text-emerald-800";
    case "RESOLVED_RELEASE":
      return "border-sky-200 bg-sky-50 text-sky-800";
    default:
      return "border-slate-200 bg-slate-50 text-slate-700";
  }
}

export function ShipperDisputesWorkspace() {
  const [disputes, setDisputes] = useState<DisputeItem[]>([]);
  const [parcels, setParcels] = useState<ShipperParcelOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [parcelId, setParcelId] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [disputeRes, parcelsRes] = await Promise.all([
        apiFetchAuth<{ disputes: DisputeItem[] }>("/disputes/mine"),
        apiFetchAuth<ShipperParcelOption[] | { items?: ShipperParcelOption[] }>(
          "/parcels/mine"
        ),
      ]);
      setDisputes(disputeRes.disputes || []);
      const rawParcels = Array.isArray(parcelsRes)
        ? parcelsRes
        : parcelsRes.items || [];
      const eligible = rawParcels.filter(
        (p) => p.status !== "CREATED" && p.status !== "CANCELLED"
      );
      setParcels(eligible);
      if (eligible.length > 0 && !parcelId) {
        setParcelId(eligible[0].id);
      }
    } catch (err) {
      setError((err as Error).message || "Failed to load disputes.");
    } finally {
      setLoading(false);
    }
  }, [parcelId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleCreateDispute(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    if (!parcelId) {
      setError("Please select a parcel to dispute.");
      return;
    }
    if (reason.trim().length < 10) {
      setError("Please describe the issue in at least 10 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetchAuth<{
        dispute: DisputeItem;
        financialHold: { source: string; amountHeldKobo: number };
      }>("/disputes", {
        method: "POST",
        body: JSON.stringify({ parcelId, reason: reason.trim() }),
      });

      const heldText =
        res.financialHold.amountHeldKobo > 0
          ? ` ${formatNaira(res.financialHold.amountHeldKobo)} has been frozen in Compliance Hold pending investigation.`
          : "";
      setSuccessMsg(`Dispute opened successfully.${heldText}`);
      setReason("");
      setShowForm(false);
      await loadData();
    } catch (err) {
      setError((err as Error).message || "Failed to open dispute.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Shipper Disputes &amp; Claims
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Report seal tampering, missing items, or delivery issues within 24
            hours of delivery. Opening a dispute automatically freezes pending
            carrier settlement funds.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={() => setShowForm((v) => !v)}>
            <Plus className="mr-1.5 h-4 w-4" />
            {showForm ? "Cancel" : "Open Dispute"}
          </Button>
          <Button variant="outline" size="sm" onClick={() => void loadData()}>
            <RefreshCw className="mr-1.5 h-4 w-4" />
            Refresh
          </Button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
          <span>{successMsg}</span>
        </div>
      )}

      {showForm && (
        <Card className="border-rose-200 bg-rose-50/30">
          <CardHeader className="border-b border-rose-100 pb-3">
            <h2 className="text-base font-semibold text-slate-900">
              Raise a New Parcel Dispute
            </h2>
            <p className="text-xs text-slate-600">
              Eligible within 24 hours of delivery or anytime during transit /
              tamper alerts.
            </p>
          </CardHeader>
          <CardContent className="p-5">
            {parcels.length === 0 ? (
              <p className="text-sm text-slate-600">
                You have no paid or active parcels eligible for a dispute.
              </p>
            ) : (
              <form onSubmit={handleCreateDispute} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Select Parcel
                  </label>
                  <select
                    value={parcelId}
                    onChange={(e) => setParcelId(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900"
                    required
                  >
                    {parcels.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.trackingCode} — {p.status} ({formatNaira(p.priceTotalKobo)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Describe the Issue
                  </label>
                  <textarea
                    rows={3}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Explain what happened (e.g., broken tamper seal, damaged item, missing contents)..."
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900"
                    required
                    minLength={10}
                  />
                </div>

                <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  <Lock className="h-4 w-4 shrink-0" />
                  <span>
                    Submitting this dispute immediately places an accounting
                    hold on unsettled or pending funds until Compliance reviews
                    custody photos and seal evidence.
                  </span>
                </div>

                <Button type="submit" disabled={submitting}>
                  {submitting ? "Opening Dispute…" : "Submit Dispute & Freeze Funds"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      )}

      <Card className="border-slate-200">
        <CardHeader className="border-b border-slate-100 pb-3">
          <h2 className="text-base font-semibold text-slate-900">
            Your Disputes ({disputes.length})
          </h2>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-6 text-center text-sm text-slate-500">
              Loading disputes…
            </div>
          ) : disputes.length === 0 ? (
            <div className="p-8 text-center">
              <ShieldAlert className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-slate-700">
                No disputes on file
              </p>
              <p className="mt-1 text-xs text-slate-500">
                All your deliveries are currently dispute-free.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {disputes.map((d) => (
                <div key={d.id} className="space-y-2 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-slate-900">
                        {d.parcel?.trackingCode ?? d.parcelId.slice(0, 8)}
                      </span>
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusPill(
                          d.status
                        )}`}
                      >
                        {d.status}
                      </span>
                      {d.parcel?.priceTotalKobo ? (
                        <span className="font-mono text-xs text-slate-600">
                          {formatNaira(d.parcel.priceTotalKobo)}
                        </span>
                      ) : null}
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <Clock className="h-3.5 w-3.5" />
                      Opened {formatDate(d.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700">{d.reason}</p>
                  {d.resolutionNotes && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                      <span className="font-semibold text-slate-900">
                        Compliance Resolution ({formatDate(d.resolvedAt)}):
                      </span>{" "}
                      {d.resolutionNotes}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
