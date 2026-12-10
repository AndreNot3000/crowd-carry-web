"use client";

import React, { useState } from "react";
import { CheckCircle2, CreditCard, ExternalLink, RefreshCw, ShieldCheck } from "lucide-react";
import { apiFetchAuth } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { formatNaira, type ParcelPaymentSummary } from "../types";

interface InitializePaymentResponse {
  alreadyInitialized: boolean;
  alreadyVerified: boolean;
  authorizationUrl: string | null;
  accessCode: string | null;
  payment: ParcelPaymentSummary;
}

interface VerifyPaymentResponse {
  verified: boolean;
  alreadyVerified: boolean;
  status: string;
  gatewayResponse?: string;
  payment: ParcelPaymentSummary;
}

function generateAttemptKey(parcelId: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `web-${parcelId}-${crypto.randomUUID()}`;
  }
  return `web-${parcelId}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function PayParcelPanel({
  parcelId,
  trackingCode,
  amountKobo,
  payments,
  onPaymentUpdated,
}: {
  parcelId: string;
  trackingCode: string;
  amountKobo: number;
  payments?: ParcelPaymentSummary[];
  onPaymentUpdated?: () => void | Promise<void>;
}) {
  const verifiedPayment = payments?.find((p) => p.status === "VERIFIED");
  const latestPending = payments?.find((p) => p.status === "INITIALIZED");

  const [attemptKey, setAttemptKey] = useState<string>(() =>
    generateAttemptKey(parcelId)
  );
  const [activeRef, setActiveRef] = useState<string | null>(
    latestPending?.reference || null
  );
  const [authUrl, setAuthUrl] = useState<string | null>(null);
  const [providerMode, setProviderMode] = useState<string | null>(
    latestPending?.provider || null
  );
  const [busyInit, setBusyInit] = useState(false);
  const [busyVerify, setBusyVerify] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (verifiedPayment) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-bold text-emerald-950">
            <CheckCircle2 className="h-4 w-4 text-[#0b6e4f]" />
            Payment Verified ({verifiedPayment.provider})
          </span>
          <span className="font-mono font-bold text-emerald-900">
            {formatNaira(verifiedPayment.amountKobo)}
          </span>
        </div>
        <div className="text-emerald-900">
          Reference:{" "}
          <span className="font-mono font-semibold">{verifiedPayment.reference}</span>
        </div>
        {verifiedPayment.verifiedAt && (
          <div className="text-[11px] text-emerald-800">
            Confirmed at{" "}
            {new Date(verifiedPayment.verifiedAt).toLocaleString("en-NG")}
          </div>
        )}
      </div>
    );
  }

  async function handleInitialize() {
    setBusyInit(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const callbackUrl =
        typeof window !== "undefined"
          ? `${window.location.origin}/shipper/parcels/${parcelId}`
          : undefined;

      const res = await apiFetchAuth<InitializePaymentResponse>(
        "/payments/initialize",
        {
          method: "POST",
          headers: { "Idempotency-Key": attemptKey },
          body: JSON.stringify({
            parcelId,
            ...(callbackUrl ? { callbackUrl } : {}),
          }),
        }
      );

      setActiveRef(res.payment.reference);
      setProviderMode(res.payment.provider);
      setAuthUrl(res.authorizationUrl);

      if (res.alreadyVerified) {
        setFeedback("Payment is already verified.");
        await onPaymentUpdated?.();
      } else if (res.payment.provider === "SANDBOX") {
        setFeedback(
          `Sandbox reference ${res.payment.reference} initialized. Click "Verify Payment" to settle funds.`
        );
      } else {
        setFeedback(
          `Checkout initialized (${res.payment.reference}). Complete payment at Paystack, then verify.`
        );
      }
    } catch (err) {
      // Rotate key so user can retry cleanly if previous key failed/conflicted
      setAttemptKey(generateAttemptKey(parcelId));
      setErrorMsg((err as Error).message);
    } finally {
      setBusyInit(false);
    }
  }

  async function handleVerify(referenceToCheck?: string) {
    const ref = referenceToCheck || activeRef;
    if (!ref) return;
    setBusyVerify(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const res = await apiFetchAuth<VerifyPaymentResponse>(
        `/payments/verify/${encodeURIComponent(ref)}`
      );
      if (res.verified) {
        setFeedback(`Payment ${ref} verified! Funds recorded in ledger.`);
        await onPaymentUpdated?.();
      } else {
        if (res.status === "failed" || res.status === "abandoned") {
          setAttemptKey(generateAttemptKey(parcelId));
          setActiveRef(null);
          setAuthUrl(null);
          setErrorMsg(
            `Attempt ${ref} ended with status "${res.status}". Click "Initialize Paystack Checkout" to start a fresh payment.`
          );
          await onPaymentUpdated?.();
        } else {
          setFeedback(
            `Gateway status: ${res.status}. ${res.gatewayResponse || "Please complete checkout and retry."}`
          );
        }
      }
    } catch (err) {
      setAttemptKey(generateAttemptKey(parcelId));
      setErrorMsg((err as Error).message);
    } finally {
      setBusyVerify(false);
    }
  }

  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-bold text-amber-950 flex items-center gap-1.5">
            <CreditCard className="h-4 w-4 text-amber-800" />
            Payment Required Before Hub A Check-In
          </div>
          <p className="text-[11px] text-amber-900 mt-0.5">
            Pay {formatNaira(amountKobo)} for{" "}
            <span className="font-mono font-semibold">{trackingCode}</span> via
            Paystack. Server verification confirms settlement.
          </p>
        </div>
        <span className="font-mono text-sm font-black text-slate-900">
          {formatNaira(amountKobo)}
        </span>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-900"
        >
          {errorMsg}
        </div>
      )}

      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-white px-3 py-2 text-[11px] text-slate-800">
          {feedback}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          onClick={handleInitialize}
          disabled={busyInit || busyVerify}
        >
          <CreditCard className="h-3.5 w-3.5" />
          {busyInit
            ? "Initializing..."
            : activeRef
              ? "Resume Checkout"
              : "Initialize Paystack Checkout"}
        </Button>

        {authUrl && providerMode !== "SANDBOX" && (
          <a
            href={authUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50"
          >
            Open Paystack <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}

        {activeRef && (
          <Button
            type="button"
            variant="outline"
            onClick={() => handleVerify(activeRef)}
            disabled={busyVerify || busyInit}
          >
            {busyVerify ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ShieldCheck className="h-3.5 w-3.5 text-[#0b6e4f]" />
            )}
            {busyVerify ? "Verifying..." : "Verify Payment"}
          </Button>
        )}
      </div>

      {activeRef && (
        <div className="text-[11px] text-slate-600 font-mono">
          Active Reference: {activeRef}
        </div>
      )}
    </div>
  );
}
