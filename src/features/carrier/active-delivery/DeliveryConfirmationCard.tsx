"use client";

import {
  Camera,
  CheckCircle2,
  KeyRound,
  ShieldAlert,
} from "lucide-react";
import React, { useState } from "react";
import { apiFetchAuth } from "@/lib/api-client";
import { uploadFileViaPresign } from "@/lib/upload-client";

export function DeliveryConfirmationCard({
  parcelId,
  trackingCode,
  sealCode,
  destLat,
  destLng,
  onCompleted,
}: {
  parcelId: string;
  trackingCode: string;
  sealCode: string | null;
  destLat: number;
  destLng: number;
  onCompleted: () => void;
}) {
  const [otp, setOtp] = useState("");
  const [sealIntact, setSealIntact] = useState(true);
  const [photo, setPhoto] = useState<{
    objectKey: string;
    sha256Hash: string;
    fileName: string;
  } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const handleUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setFeedback(null);
    try {
      const up = await uploadFileViaPresign(file, "DELIVERY_PROOF");
      setPhoto({
        objectKey: up.objectKey,
        sha256Hash: up.sha256Hash,
        fileName: file.name,
      });
    } catch (err) {
      setFeedback({ tone: "error", text: (err as Error).message });
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!photo) {
      setFeedback({
        tone: "error",
        text: "Please upload a delivery proof photograph first.",
      });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await apiFetchAuth<{
        delivered: boolean;
        tamperDetected: boolean;
        fraudHoldHours?: number;
        fraudHoldReleaseAt?: string | null;
      }>("/delivery/confirm", {
        method: "POST",
        body: JSON.stringify({
          parcelId,
          otp: otp.trim(),
          sealVerifiedIntact: sealIntact,
          sealCode: sealCode || undefined,
          evidenceKey: photo.objectKey,
          evidenceHash: photo.sha256Hash,
          lat: destLat,
          lng: destLng,
        }),
      });
      if (res.tamperDetected) {
        setFeedback({
          tone: "error",
          text: "Seal tamper recorded — funds frozen and escalated to Operations.",
        });
      } else {
        setFeedback({
          tone: "success",
          text: `${trackingCode} delivered! Earnings moved to pendingKobo (${res.fraudHoldHours ?? 2}h fraud hold).`,
        });
        setOtp("");
        setPhoto(null);
        onCompleted();
      }
    } catch (err) {
      setFeedback({ tone: "error", text: (err as Error).message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 space-y-3 text-xs"
    >
      <div className="flex items-center gap-1.5 font-bold text-slate-900">
        <KeyRound className="h-4 w-4 text-[#0b6e4f]" />
        Complete Final Delivery (Receiver 6-Digit OTP)
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-[11px] font-semibold text-slate-700">
            6-Digit Receiver OTP
          </label>
          <input
            type="text"
            required
            maxLength={6}
            pattern="\d{6}"
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="000000"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm font-bold tracking-[0.22em]"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-semibold text-slate-700">
            Delivery Proof Photo
          </label>
          <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-50">
            <Camera className="h-3.5 w-3.5 text-[#0b6e4f]" />
            {uploading
              ? "Uploading..."
              : photo
                ? photo.fileName
                : "Upload Proof Photo"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => void handleUpload(e.target.files?.[0])}
            />
          </label>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={sealIntact}
            onChange={(e) => setSealIntact(e.target.checked)}
            className="rounded border-slate-300 text-[#0b6e4f]"
          />
          Seal {sealCode || ""} verified intact at handover
        </label>
      </div>

      {feedback && (
        <div
          role={feedback.tone === "error" ? "alert" : "status"}
          className={`flex items-start gap-1.5 rounded-lg border px-3 py-2 text-[11px] ${
            feedback.tone === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-950"
              : "border-rose-200 bg-rose-50 text-rose-950"
          }`}
        >
          {feedback.tone === "error" ? (
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={submitting || uploading}
        className="w-full rounded-xl bg-[#0b6e4f] px-4 py-2 text-xs font-bold text-white hover:bg-[#095a40] disabled:opacity-60"
      >
        {submitting ? "Confirming Delivery..." : "Verify OTP & Complete Delivery"}
      </button>
    </form>
  );
}
