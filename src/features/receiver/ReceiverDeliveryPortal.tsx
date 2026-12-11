"use client";

import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  Copy,
  KeyRound,
  Lock,
  Package,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import React, { useCallback, useEffect, useState } from "react";
import {
  CustodyTimeline,
  type CustodyTimelinePayload,
} from "@/components/CustodyTimeline";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { ParcelTrackingSnapshot } from "@/hooks/useParcelLiveTracking";
import { apiFetch } from "@/lib/api-client";
import { ReceiverLiveTrackingCard } from "./ReceiverLiveTrackingCard";

interface ReceiverPortalResponse {
  parcel: {
    id: string;
    trackingCode: string;
    status: string;
    deliveryWindow: string;
    tierRequired: string;
    totalWeightKg: number;
    totalVolumeLiters: number;
    distanceKm: number;
    recipientName: string;
    recipientPhoneMasked: string;
    pickupHub: {
      id: string;
      code: string;
      name: string;
      city: string;
      address?: string;
      lat: number;
      lng: number;
      geofenceRadiusM?: number;
      operatingHours?: { open?: string; close?: string };
    };
    destinationHub: {
      id: string;
      code: string;
      name: string;
      city: string;
      address?: string;
      lat: number;
      lng: number;
      geofenceRadiusM?: number;
      operatingHours?: { open?: string; close?: string };
    };
    items: Array<{
      id: string;
      description: string;
      category: string;
      quantity: number;
      weightKg: number;
      volumeLiter: number;
    }>;
    createdAt: string;
    deliveredAt: string | null;
  };
  seal: {
    sealCode: string;
    status: string;
    boundAt: string | null;
  } | null;
  deliveryOtp: {
    eligible: boolean;
    code: string | null;
    expiresAt: string | null;
    attemptsUsed: number;
    maxAttempts: number;
    locked: boolean;
    canRegenerate: boolean;
    note: string;
  };
  deliveryProof: {
    id: string;
    sealVerifiedIntact: boolean;
    otpVerifiedAt: string;
    createdAt: string;
  } | null;
  tracking: ParcelTrackingSnapshot;
  custody: CustodyTimelinePayload;
}

const ISSUE_OPTIONS = [
  { value: "SEAL_TAMPERED", label: "Tamper-Evident Seal Broken or Mismatched" },
  { value: "DAMAGED_PACKAGE", label: "Package Physically Damaged" },
  { value: "MISSING_ITEM", label: "Missing Item from Package" },
  { value: "WRONG_ITEM", label: "Wrong Package / Item Received" },
  { value: "DELAYED", label: "Significant Delivery Delay" },
  { value: "OTHER", label: "Other Delivery Issue" },
] as const;

function formatCountdown(expiresAt: string | null, nowMs: number): string {
  if (!expiresAt) return "—";
  const diffSec = Math.max(
    0,
    Math.floor((new Date(expiresAt).getTime() - nowMs) / 1000)
  );
  if (diffSec <= 0) return "Expired";
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function ReceiverDeliveryPortal({ token }: { token: string }) {
  const [data, setData] = useState<ReceiverPortalResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // OTP state
  const [otpCode, setOtpCode] = useState<string | null>(null);
  const [otpExpiresAt, setOtpExpiresAt] = useState<string | null>(null);
  const [rotatingOtp, setRotatingOtp] = useState(false);
  const [copiedOtp, setCopiedOtp] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);

  // Confirm receipt state
  const [sealIntact, setSealIntact] = useState(true);
  const [receiptNotes, setReceiptNotes] = useState("");
  const [confirmingReceipt, setConfirmingReceipt] = useState(false);
  const [receiptFeedback, setReceiptFeedback] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  // Report issue state
  const [issueType, setIssueType] = useState<string>("DAMAGED_PACKAGE");
  const [issueDesc, setIssueDesc] = useState("");
  const [reportingIssue, setReportingIssue] = useState(false);
  const [issueFeedback, setIssueFeedback] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const loadPortal = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<ReceiverPortalResponse>(
        `/receiver/portal/${encodeURIComponent(token)}`
      );
      setData(res);
      if (res.deliveryOtp.code) {
        setOtpCode(res.deliveryOtp.code);
      }
      setOtpExpiresAt(res.deliveryOtp.expiresAt);
    } catch (err) {
      setError(
        (err as Error).message ||
          "This delivery tracking link is invalid or has expired."
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadPortal();
  }, [loadPortal]);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const handleGenerateOtp = async () => {
    setRotatingOtp(true);
    setOtpError(null);
    try {
      const res = await apiFetch<{
        code: string;
        expiresAt: string;
      }>(`/receiver/portal/${encodeURIComponent(token)}/otp`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      setOtpCode(res.code);
      setOtpExpiresAt(res.expiresAt);
    } catch (err) {
      setOtpError((err as Error).message);
    } finally {
      setRotatingOtp(false);
    }
  };

  const handleConfirmReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    setConfirmingReceipt(true);
    setReceiptFeedback(null);
    try {
      const res = await apiFetch<{
        confirmed: boolean;
        sealIntact: boolean;
        incidentId: string | null;
      }>(`/receiver/portal/${encodeURIComponent(token)}/confirm-receipt`, {
        method: "POST",
        body: JSON.stringify({
          sealIntact,
          notes: receiptNotes.trim() || undefined,
        }),
      });
      setReceiptFeedback({
        tone: "success",
        text: res.sealIntact
          ? "Thank you — your intact receipt confirmation has been recorded in the SHA-256 chain of custody."
          : `Seal integrity alert logged (Incident ${res.incidentId || "queued"}). CrowdCarry Operations has been alerted immediately.`,
      });
      setReceiptNotes("");
      await loadPortal();
    } catch (err) {
      setReceiptFeedback({
        tone: "error",
        text: (err as Error).message,
      });
    } finally {
      setConfirmingReceipt(false);
    }
  };

  const handleReportIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (issueDesc.trim().length < 10) {
      setIssueFeedback({
        tone: "error",
        text: "Please enter at least 10 characters describing the issue.",
      });
      return;
    }
    setReportingIssue(true);
    setIssueFeedback(null);
    try {
      const res = await apiFetch<{
        disputeId: string;
        incidentId: string;
        severity: string;
      }>(`/receiver/portal/${encodeURIComponent(token)}/report-issue`, {
        method: "POST",
        body: JSON.stringify({
          issueType,
          description: issueDesc.trim(),
        }),
      });
      setIssueFeedback({
        tone: "success",
        text: `Delivery issue submitted (${res.severity}). Dispute Ref: ${res.disputeId.slice(0, 8)} · Ops Incident: ${res.incidentId.slice(0, 8)}. Our desk responds within 10 minutes.`,
      });
      setIssueDesc("");
    } catch (err) {
      setIssueFeedback({
        tone: "error",
        text: (err as Error).message,
      });
    } finally {
      setReportingIssue(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Public Branded Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0b6e4f] text-sm font-black text-white">
              CC
            </span>
            <div>
              <div className="text-sm font-black tracking-tight text-slate-900">
                CrowdCarry
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#0b6e4f]">
                Secure Receiver Delivery Portal
              </div>
            </div>
          </Link>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-900">
            <ShieldCheck className="h-3.5 w-3.5 text-[#0b6e4f]" />
            Tokenized Access · No Account Required
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6">
        {loading && !data && (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
            Verifying your secure delivery tracking token...
          </div>
        )}

        {error && !data && (
          <div
            role="alert"
            className="mx-auto max-w-lg rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm"
          >
            <ShieldAlert className="mx-auto h-10 w-10 text-rose-600" />
            <h1 className="mt-3 text-lg font-extrabold text-slate-900">
              Delivery Link Unavailable
            </h1>
            <p className="mt-1.5 text-xs text-slate-600">{error}</p>
            <p className="mt-3 text-[11px] text-slate-500">
              Ask the sender for a valid CrowdCarry tracking link or contact
              CrowdCarry Support.
            </p>
            <Link
              href="/"
              className="mt-4 inline-flex items-center rounded-xl bg-[#0b6e4f] px-4 py-2 text-xs font-bold text-white hover:bg-[#095a40]"
            >
              Return to CrowdCarry Home
            </Link>
          </div>
        )}

        {data && (
          <>
            {/* Top Summary & Destination Collection Hub */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <Card className="lg:col-span-7">
                <CardContent className="pt-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="text-[11px] font-semibold text-slate-500">
                        Parcel Reference
                      </div>
                      <h1 className="font-mono text-2xl font-black text-slate-900">
                        {data.parcel.trackingCode}
                      </h1>
                      <p className="mt-1 text-xs text-slate-600">
                        Recipient: <strong>{data.parcel.recipientName}</strong> (
                        {data.parcel.recipientPhoneMasked})
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1.5">
                      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-900">
                        {data.parcel.status}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Window: {data.parcel.deliveryWindow}
                      </span>
                    </div>
                  </div>

                  {/* Collection Hub & Seal Card */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                        <Building2 className="h-3.5 w-3.5 text-[#0b6e4f]" />
                        Collection Destination Hub B
                      </div>
                      <div className="mt-1 font-bold text-slate-900">
                        {data.parcel.destinationHub.code} ·{" "}
                        {data.parcel.destinationHub.name}
                      </div>
                      {data.parcel.destinationHub.address && (
                        <div className="mt-0.5 text-[11px] text-slate-600">
                          {data.parcel.destinationHub.address}
                        </div>
                      )}
                      {data.parcel.destinationHub.operatingHours && (
                        <div className="mt-1 flex items-center gap-1 text-[10px] text-slate-500">
                          <Clock className="h-3 w-3" />
                          Hours: {data.parcel.destinationHub.operatingHours.open || "07:00"}{" "}
                          – {data.parcel.destinationHub.operatingHours.close || "21:00"}
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-900">
                        <Lock className="h-3.5 w-3.5 text-[#0b6e4f]" />
                        Tamper-Evident Seal ID
                      </div>
                      <div className="mt-1 font-mono text-base font-black text-emerald-950">
                        {data.seal ? data.seal.sealCode : "Pending Hub A Check-In"}
                      </div>
                      <div className="mt-0.5 text-[11px] text-emerald-800">
                        {data.seal
                          ? `Status: ${data.seal.status} — Match this code physically before sharing OTP.`
                          : "Seal will be assigned when shipper drops off at Pickup Hub A."}
                      </div>
                    </div>
                  </div>

                  {/* Items List */}
                  {data.parcel.items.length > 0 && (
                    <div className="border-t border-slate-100 pt-3">
                      <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                        <Package className="h-3.5 w-3.5 text-[#0b6e4f]" />
                        Declared Package Contents ({data.parcel.totalWeightKg} kg ·{" "}
                        {data.parcel.totalVolumeLiters} L)
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {data.parcel.items.map((item) => (
                          <span
                            key={item.id}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-700"
                          >
                            {item.quantity}x {item.description} ({item.category})
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* 6-Digit Delivery OTP Card */}
              <Card className="lg:col-span-5 border-emerald-200">
                <CardHeader className="border-b border-slate-100 pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      <KeyRound className="h-4 w-4 text-[#0b6e4f]" />
                      6-Digit Delivery OTP
                    </h2>
                    {otpExpiresAt && data.deliveryOtp.eligible && (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-mono text-[11px] font-bold text-amber-900">
                        TTL: {formatCountdown(otpExpiresAt, nowMs)}
                      </span>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="pt-4 space-y-3 text-xs">
                  {data.deliveryOtp.eligible ? (
                    <>
                      {otpCode ? (
                        <div className="rounded-2xl border-2 border-dashed border-[#0b6e4f]/40 bg-emerald-50/70 p-4 text-center">
                          <div className="text-[10px] font-bold uppercase tracking-widest text-[#0b6e4f]">
                            Present at Collection Counter
                          </div>
                          <div className="mt-1 font-mono text-3xl font-black tracking-[0.28em] text-slate-900">
                            {otpCode.slice(0, 3)} {otpCode.slice(3)}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(otpCode);
                              setCopiedOtp(true);
                              setTimeout(() => setCopiedOtp(false), 1800);
                            }}
                            className="mt-2.5 inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-3 py-1 text-[11px] font-bold text-[#0b6e4f] hover:bg-emerald-50"
                          >
                            <Copy className="h-3 w-3" />
                            {copiedOtp ? "OTP Copied" : "Copy 6-Digit OTP"}
                          </button>
                        </div>
                      ) : (
                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">
                          <p className="text-xs text-slate-700">
                            For security, previously generated OTPs are never
                            stored in plaintext.
                          </p>
                          <p className="mt-1 text-[11px] text-slate-500">
                            Click below when you are at{" "}
                            <strong>{data.parcel.destinationHub.name}</strong> to
                            reveal a fresh 6-digit code.
                          </p>
                        </div>
                      )}

                      {data.deliveryOtp.canRegenerate && (
                        <button
                          type="button"
                          disabled={rotatingOtp}
                          onClick={() => void handleGenerateOtp()}
                          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0b6e4f] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#095a40] disabled:opacity-60"
                        >
                          <RefreshCw
                            className={`h-3.5 w-3.5 ${rotatingOtp ? "animate-spin" : ""}`}
                          />
                          {rotatingOtp
                            ? "Generating Fresh OTP..."
                            : otpCode
                              ? "Rotate / Generate Fresh OTP"
                              : "Reveal Fresh 6-Digit OTP"}
                        </button>
                      )}

                      {otpError && (
                        <div
                          role="alert"
                          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-900"
                        >
                          {otpError}
                        </div>
                      )}

                      <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-950">
                        <strong>Safety Rule:</strong> {data.deliveryOtp.note}
                      </p>
                    </>
                  ) : (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
                      {data.deliveryOtp.note}
                      {data.deliveryProof && (
                        <div className="mt-2 flex items-center gap-1.5 font-semibold text-[#0b6e4f]">
                          <CheckCircle2 className="h-4 w-4" />
                          Verified delivered at{" "}
                          {new Date(data.deliveryProof.otpVerifiedAt).toLocaleString(
                            "en-NG"
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Live Map (Socket.IO via deliveryPortalToken — No Login Needed!) */}
            <Card>
              <CardContent className="pt-5">
                <ReceiverLiveTrackingCard
                  deliveryPortalToken={token}
                  initialSnapshot={data.tracking}
                />
              </CardContent>
            </Card>

            {/* Hash-Chained Custody Timeline */}
            <Card>
              <CardHeader className="border-b border-slate-100 pb-3">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-[#0b6e4f]" />
                  Verified Chain-of-Custody History
                </h2>
              </CardHeader>
              <CardContent className="pt-4">
                <CustodyTimeline initialData={data.custody} compact />
              </CardContent>
            </Card>

            {/* Confirm Receipt & Report Delivery Issue */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader className="border-b border-slate-100 pb-3">
                  <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-[#0b6e4f]" />
                    Confirm Parcel Receipt
                  </h2>
                </CardHeader>
                <CardContent className="pt-4">
                  <form onSubmit={handleConfirmReceipt} className="space-y-3 text-xs">
                    <div className="space-y-1.5">
                      <label className="block font-semibold text-slate-700">
                        Tamper-Evident Seal Inspection
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setSealIntact(true)}
                          className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                            sealIntact
                              ? "border-[#0b6e4f] bg-emerald-50 text-[#0b6e4f]"
                              : "border-slate-200 bg-white text-slate-600"
                          }`}
                        >
                          Seal Intact &amp; Matches
                        </button>
                        <button
                          type="button"
                          onClick={() => setSealIntact(false)}
                          className={`rounded-xl border px-3 py-2 text-xs font-bold ${
                            !sealIntact
                              ? "border-rose-500 bg-rose-50 text-rose-800"
                              : "border-slate-200 bg-white text-slate-600"
                          }`}
                        >
                          Seal Broken / Tampered
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="receipt-notes"
                        className="mb-1 block font-semibold text-slate-700"
                      >
                        Optional Notes
                      </label>
                      <textarea
                        id="receipt-notes"
                        rows={2}
                        value={receiptNotes}
                        onChange={(e) => setReceiptNotes(e.target.value)}
                        placeholder="e.g. Received in good condition at Lekki Hub counter."
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-[#0b6e4f] focus:outline-none"
                      />
                    </div>

                    {receiptFeedback && (
                      <div
                        role={receiptFeedback.tone === "error" ? "alert" : "status"}
                        className={`rounded-xl border px-3 py-2 text-xs ${
                          receiptFeedback.tone === "success"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                            : "border-rose-200 bg-rose-50 text-rose-900"
                        }`}
                      >
                        {receiptFeedback.text}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={confirmingReceipt}
                      className="w-full rounded-xl bg-[#0b6e4f] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#095a40] disabled:opacity-60"
                    >
                      {confirmingReceipt
                        ? "Recording Confirmation..."
                        : "Submit Receipt Confirmation"}
                    </button>
                  </form>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="border-b border-slate-100 pb-3">
                  <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4 text-rose-600" />
                    Report a Delivery Issue
                  </h2>
                </CardHeader>
                <CardContent className="pt-4">
                  <form onSubmit={handleReportIssue} className="space-y-3 text-xs">
                    <div>
                      <label
                        htmlFor="issue-type"
                        className="mb-1 block font-semibold text-slate-700"
                      >
                        Issue Category
                      </label>
                      <select
                        id="issue-type"
                        value={issueType}
                        onChange={(e) => setIssueType(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-[#0b6e4f] focus:outline-none"
                      >
                        {ISSUE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="issue-desc"
                        className="mb-1 block font-semibold text-slate-700"
                      >
                        Describe What Happened
                      </label>
                      <textarea
                        id="issue-desc"
                        rows={3}
                        required
                        minLength={10}
                        value={issueDesc}
                        onChange={(e) => setIssueDesc(e.target.value)}
                        placeholder="Provide clear details (seal number mismatch, package condition, time at hub)..."
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-[#0b6e4f] focus:outline-none"
                      />
                    </div>

                    {issueFeedback && (
                      <div
                        role={issueFeedback.tone === "error" ? "alert" : "status"}
                        className={`rounded-xl border px-3 py-2 text-xs ${
                          issueFeedback.tone === "success"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                            : "border-rose-200 bg-rose-50 text-rose-900"
                        }`}
                      >
                        {issueFeedback.text}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={reportingIssue}
                      className="w-full rounded-xl border border-rose-300 bg-rose-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-60"
                    >
                      {reportingIssue
                        ? "Escalating to Operations..."
                        : "Submit Delivery Issue & Alert Ops"}
                    </button>
                  </form>
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
