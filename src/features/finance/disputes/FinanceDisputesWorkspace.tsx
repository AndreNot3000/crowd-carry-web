"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Lock,
  RefreshCw,
  RotateCcw,
  Scale,
  Unlock,
} from "lucide-react";
import { apiFetchAuth } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

interface AdminDispute {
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
  raisedBy?: {
    id: string;
    fullName: string | null;
    phone: string;
  };
  parcel?: {
    id: string;
    trackingCode: string;
    status: string;
    priceTotalKobo: number;
    carrierPayoutKobo: number;
    pickupHub?: { code: string; name: string } | null;
    destinationHub?: { code: string; name: string } | null;
    seal?: { sealCode: string; status: string } | null;
    paymentStatus: string | null;
    paymentReference: string | null;
  };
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

const FILTER_TABS = [
  { key: "ALL", label: "All Cases" },
  { key: "OPEN", label: "Open" },
  { key: "INVESTIGATING", label: "Investigating" },
  { key: "RESOLVED_REFUND", label: "Refunded" },
  { key: "RESOLVED_RELEASE", label: "Released" },
] as const;

export function FinanceDisputesWorkspace() {
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [disputes, setDisputes] = useState<AdminDispute[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [pendingConfirm, setPendingConfirm] = useState<{
    disputeId: string;
    action: "RESOLVED_REFUND" | "RESOLVED_RELEASE";
  } | null>(null);
  const [actingId, setActingId] = useState<string | null>(null);

  const loadDisputes = useCallback(async (filter: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetchAuth<{ disputes: AdminDispute[] }>(
        `/disputes?status=${encodeURIComponent(filter)}`
      );
      setDisputes(res.disputes || []);
    } catch (err) {
      setError((err as Error).message || "Failed to load dispute queue.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDisputes(statusFilter);
  }, [loadDisputes, statusFilter]);

  async function handleAction(
    disputeId: string,
    nextStatus: "INVESTIGATING" | "RESOLVED_REFUND" | "RESOLVED_RELEASE"
  ) {
    setError(null);
    setSuccessMsg(null);
    const notes = (notesById[disputeId] || "").trim();
    if (notes.length < 5) {
      setError(
        "Please enter compliance resolution notes (at least 5 characters) before executing a decision."
      );
      return;
    }

    setActingId(disputeId);
    try {
      const res = await apiFetchAuth<{
        dispute: AdminDispute;
        ledgerTransactionId: string | null;
        refundAmountKobo: number;
        releasedAmountKobo: number;
      }>(`/disputes/${encodeURIComponent(disputeId)}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus, resolutionNotes: notes }),
      });

      const detail =
        nextStatus === "RESOLVED_REFUND"
          ? `Refunded ${formatNaira(res.refundAmountKobo)} to shipper (Ledger TX: ${res.ledgerTransactionId || "N/A"}).`
          : nextStatus === "RESOLVED_RELEASE"
            ? `Released ${formatNaira(res.releasedAmountKobo)} to carrier Available Balance (Ledger TX: ${res.ledgerTransactionId || "N/A"}).`
            : "Dispute marked as INVESTIGATING and logged to AuditLog.";

      setSuccessMsg(`${res.dispute.parcel?.trackingCode || disputeId}: ${detail}`);
      setPendingConfirm(null);
      await loadDisputes(statusFilter);
    } catch (err) {
      setError((err as Error).message || "Failed to update dispute.");
    } finally {
      setActingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Disputes &amp; Financial Resolutions
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Investigate frozen parcels and execute balanced double-entry
            refunds (Paystack + reversal) or carrier releases with immutable
            AuditLog records.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void loadDisputes(statusFilter)}
        >
          <RefreshCw className="mr-1.5 h-4 w-4" />
          Refresh Queue
        </Button>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatusFilter(tab.key)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              statusFilter === tab.key
                ? "border-emerald-700 bg-emerald-700 text-white"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-slate-100" />
      ) : disputes.length === 0 ? (
        <Card className="border-slate-200">
          <CardContent className="p-8 text-center">
            <Scale className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-slate-700">
              No disputes matching this filter
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {disputes.map((d) => {
            const isActionable =
              d.status === "OPEN" || d.status === "INVESTIGATING";
            const busy = actingId === d.id;

            return (
              <Card key={d.id} className="border-slate-200">
                <CardHeader className="border-b border-slate-100 pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-slate-900">
                        {d.parcel?.trackingCode || d.parcelId}
                      </span>
                      <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-800">
                        {d.status}
                      </span>
                      {d.parcel?.seal && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                            d.parcel.seal.status === "TAMPER_FLAGGED"
                              ? "border-rose-200 bg-rose-50 text-rose-800"
                              : "border-slate-200 bg-white text-slate-700"
                          }`}
                        >
                          <Lock className="h-3 w-3" />
                          Seal: {d.parcel.seal.sealCode} ({d.parcel.seal.status})
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-900">
                        Order: {formatNaira(d.parcel?.priceTotalKobo ?? 0)}
                      </span>
                      <span className="font-mono font-semibold text-amber-800">
                        Carrier Payout:{" "}
                        {formatNaira(d.parcel?.carrierPayoutKobo ?? 0)}
                      </span>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 p-5">
                  <div className="grid gap-3 text-xs text-slate-600 sm:grid-cols-3">
                    <div>
                      <span className="font-semibold text-slate-900">
                        Corridor:
                      </span>{" "}
                      {d.parcel?.pickupHub?.code ?? "HUB-A"} →{" "}
                      {d.parcel?.destinationHub?.code ?? "HUB-B"}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-900">
                        Raised By:
                      </span>{" "}
                      {d.raisedBy?.fullName || "User"} ({d.raisedBy?.phone || "—"})
                    </div>
                    <div className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      Opened {formatDate(d.createdAt)}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-800">
                    <span className="font-semibold text-slate-900">Claim: </span>
                    {d.reason}
                  </div>

                  {isActionable ? (
                    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
                      <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                        Compliance Investigation &amp; Resolution Notes (Required for AuditLog)
                      </label>
                      <textarea
                        rows={2}
                        value={notesById[d.id] ?? d.resolutionNotes ?? ""}
                        onChange={(e) =>
                          setNotesById((prev) => ({
                            ...prev,
                            [d.id]: e.target.value,
                          }))
                        }
                        placeholder="Document custody verification, seal evidence review, and justification for refund or release..."
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                      />
                      <div className="flex flex-wrap gap-2">
                        {d.status === "OPEN" && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() =>
                              void handleAction(d.id, "INVESTIGATING")
                            }
                          >
                            Mark Investigating
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() =>
                            setPendingConfirm({
                              disputeId: d.id,
                              action: "RESOLVED_REFUND",
                            })
                          }
                          className="border-rose-300 text-rose-800 hover:bg-rose-50"
                        >
                          <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                          Resolve → Refund Shipper (Paystack)
                        </Button>
                        <Button
                          size="sm"
                          disabled={busy}
                          onClick={() =>
                            setPendingConfirm({
                              disputeId: d.id,
                              action: "RESOLVED_RELEASE",
                            })
                          }
                        >
                          <Unlock className="mr-1.5 h-3.5 w-3.5" />
                          Resolve → Release to Carrier Available
                        </Button>
                      </div>
                      {pendingConfirm?.disputeId === d.id && (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs text-amber-950">
                          <span className="font-medium">
                            {pendingConfirm.action === "RESOLVED_REFUND"
                              ? `Confirm irreversible Paystack refund of ${formatNaira(d.parcel?.priceTotalKobo ?? 0)} to shipper?`
                              : `Confirm irreversible release of ${formatNaira(d.parcel?.carrierPayoutKobo ?? 0)} to carrier Available Balance?`}
                          </span>
                          <div className="flex items-center gap-2">
                            <Button
                              size="sm"
                              disabled={busy}
                              onClick={() =>
                                void handleAction(d.id, pendingConfirm.action)
                              }
                            >
                              {busy ? "Executing…" : "Confirm Decision"}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => setPendingConfirm(null)}
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 text-xs text-emerald-950">
                      <span className="font-semibold">
                        Resolved ({d.status} • {formatDate(d.resolvedAt)}):
                      </span>{" "}
                      {d.resolutionNotes || "—"}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
