"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  ShieldAlert,
  UserCheck,
  XCircle,
} from "lucide-react";
import { CarrierTier } from "@crowdcarry/shared-types";
import { apiFetchAuth } from "@/lib/api-client";
import { Button } from "@/components/ui/button";

interface KycQueueItem {
  id: string;
  idType: string;
  idNumberMasked: string;
  selfieKey: string | null;
  idFrontKey: string | null;
  vendorReference: string | null;
  livenessScore: number | null;
  status: string;
  rejectionReason: string | null;
  createdAt: string;
  carrierProfile: {
    id: string;
    userId: string;
    tier: CarrierTier;
    kycStatus: string;
    digitalBadgeCode: string;
    user: {
      id: string;
      phone: string;
      fullName: string | null;
      email: string | null;
    };
    vehicles: Array<{
      id: string;
      vehicleType: string;
      plateNumber: string;
      ownershipType?: string;
      makeModel: string | null;
      maxWeightKg: number;
      maxVolumeLiters: number;
      vehiclePhotoKey: string | null;
      verified: boolean;
      documents?: Array<{
        id: string;
        docType: string;
        objectKey: string;
      }>;
    }>;
  };
}

export function KycReviewQueue() {
  const [filter, setFilter] = useState<string>("PENDING_REVIEW");
  const [items, setItems] = useState<KycQueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [selectedTier, setSelectedTier] = useState<Record<string, CarrierTier>>({});
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await apiFetchAuth<KycQueueItem[]>(
        `/admin/kyc/queue?status=${filter}`
      );
      setItems(list);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  async function handlePreviewDoc(key: string | null) {
    if (!key) return;
    try {
      const res = await apiFetchAuth<{ url: string }>(
        `/uploads/signed-url?key=${encodeURIComponent(key)}`
      );
      window.open(res.url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  }

  async function handleReview(
    item: KycQueueItem,
    decision: "VERIFIED" | "REJECTED" | "SUSPENDED"
  ) {
    setFeedback(null);
    setErrorMsg(null);
    setSubmittingId(item.id);
    const tier = selectedTier[item.id] ?? item.carrierProfile.tier;
    const rejectionReason = reasons[item.id]?.trim() || undefined;

    try {
      await apiFetchAuth(`/admin/kyc/${item.id}/review`, {
        method: "PATCH",
        body: JSON.stringify({
          decision,
          tier,
          rejectionReason,
        }),
      });
      setFeedback(
        `Updated ${item.carrierProfile.user.fullName || item.carrierProfile.user.phone} → ${decision} (${tier}).`
      );
      await loadQueue();
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setSubmittingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-[#0b6e4f]" />
            Carrier KYC Review Queue
          </h2>
          <p className="text-xs text-slate-500">
            Inspect vendor liveness scores, masked IDs, signed private documents,
            and assign validated CarrierTier.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {["PENDING_REVIEW", "VERIFIED", "REJECTED", "SUSPENDED", "ALL"].map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilter(st)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                  filter === st
                    ? "bg-[#0d2018] text-white"
                    : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
                }`}
              >
                {st}
              </button>
            )
          )}
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900"
        >
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-900"
        >
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-xs text-slate-500">
          Loading KYC submissions...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
          No KYC verifications found for filter <strong>{filter}</strong>.
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => {
            const vehicle = item.carrierProfile.vehicles[0];
            const ownershipDoc = vehicle?.documents?.[0];
            const tierVal = selectedTier[item.id] ?? item.carrierProfile.tier;
            const isBusy = submittingId === item.id;
            const supportsTier2 =
              !vehicle || (vehicle.maxWeightKg >= 10 && vehicle.maxVolumeLiters >= 100);
            const supportsTier3 =
              !vehicle || (vehicle.maxWeightKg >= 20 && vehicle.maxVolumeLiters >= 200);

            return (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-slate-900">
                        {item.carrierProfile.user.fullName || "Unnamed Carrier"}
                      </span>
                      <span className="font-mono text-xs text-slate-600">
                        {item.carrierProfile.user.phone}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-800">
                        {item.status}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600">
                      {item.idType}:{" "}
                      <span className="font-mono font-semibold">
                        {item.idNumberMasked}
                      </span>{" "}
                      · Liveness:{" "}
                      <strong>
                        {item.livenessScore != null
                          ? `${Math.round(item.livenessScore * 100)}%`
                          : "—"}
                      </strong>{" "}
                      · Ref:{" "}
                      <span className="font-mono">{item.vendorReference || "—"}</span>
                    </div>
                    {vehicle && (
                      <div className="text-xs text-slate-500">
                        Vehicle: {vehicle.vehicleType} ({vehicle.plateNumber} ·{" "}
                        {vehicle.ownershipType || "OWNED"}) ·{" "}
                        {vehicle.maxWeightKg} kg / {vehicle.maxVolumeLiters} L
                      </div>
                    )}
                    {item.rejectionReason && (
                      <div className="text-xs font-medium text-rose-700">
                        Previous note: {item.rejectionReason}
                      </div>
                    )}
                  </div>

                  {/* Signed Document Preview Links */}
                  <div className="flex flex-wrap gap-2">
                    {item.selfieKey && (
                      <button
                        type="button"
                        onClick={() => handlePreviewDoc(item.selfieKey)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Selfie <ExternalLink className="h-3 w-3" />
                      </button>
                    )}
                    {item.idFrontKey && (
                      <button
                        type="button"
                        onClick={() => handlePreviewDoc(item.idFrontKey)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Gov ID <ExternalLink className="h-3 w-3" />
                      </button>
                    )}
                    {vehicle?.vehiclePhotoKey && (
                      <button
                        type="button"
                        onClick={() => handlePreviewDoc(vehicle.vehiclePhotoKey)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Vehicle <ExternalLink className="h-3 w-3" />
                      </button>
                    )}
                    {ownershipDoc?.objectKey && (
                      <button
                        type="button"
                        onClick={() => handlePreviewDoc(ownershipDoc.objectKey)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Ownership Doc <ExternalLink className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Review Controls */}
                <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3">
                  <select
                    aria-label="Assigned carrier tier"
                    value={tierVal}
                    onChange={(e) =>
                      setSelectedTier({
                        ...selectedTier,
                        [item.id]: e.target.value as CarrierTier,
                      })
                    }
                    className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
                  >
                    <option value={CarrierTier.TIER_1}>TIER_1 (≤5kg)</option>
                    <option value={CarrierTier.TIER_2} disabled={!supportsTier2}>
                      TIER_2 (≤15kg){!supportsTier2 ? " [Exceeds Vehicle]" : ""}
                    </option>
                    <option value={CarrierTier.TIER_3} disabled={!supportsTier3}>
                      TIER_3 (≤30kg){!supportsTier3 ? " [Exceeds Vehicle]" : ""}
                    </option>
                  </select>

                  <input
                    type="text"
                    aria-label="Review decision reason"
                    placeholder="Audit / rejection / suspension reason"
                    value={reasons[item.id] || ""}
                    onChange={(e) =>
                      setReasons({ ...reasons, [item.id]: e.target.value })
                    }
                    className="flex-1 min-w-[220px] rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
                  />

                  <Button
                    size="sm"
                    disabled={isBusy || item.status !== "PENDING_REVIEW"}
                    onClick={() => handleReview(item, "VERIFIED")}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isBusy || item.status !== "PENDING_REVIEW"}
                    onClick={() => handleReview(item, "REJECTED")}
                    className="border-rose-300 text-rose-700 hover:bg-rose-50"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={isBusy || item.status === "SUSPENDED"}
                    onClick={() => handleReview(item, "SUSPENDED")}
                  >
                    <ShieldAlert className="h-3.5 w-3.5" /> Suspend
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
