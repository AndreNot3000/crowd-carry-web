"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock,
  Copy,
  MapPin,
  Package,
  ShieldCheck,
  User,
} from "lucide-react";
import { apiFetchAuth } from "@/lib/api-client";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { QrCodeDisplay } from "@/components/ui/QrCodeDisplay";
import { PayParcelPanel } from "../components/PayParcelPanel";
import { ShipperLiveTrackingPanel } from "../tracking/ShipperLiveTrackingPanel";
import {
  formatNaira,
  parcelBadgeClass,
  paymentBadgeClass,
  type ShipperParcelDetail,
} from "../types";

export function ParcelDetailsView({ parcelId }: { parcelId: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackRef =
    searchParams.get("reference") || searchParams.get("trxref") || "";

  const [parcel, setParcel] = useState<ShipperParcelDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [callbackStatusMsg, setCallbackStatusMsg] = useState<{
    tone: "info" | "success" | "error";
    text: string;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const handledCallbackRef = useRef<string | null>(null);

  const loadParcel = useCallback(async () => {
    setLoading(true);
    setErrMsg(null);
    try {
      const detail = await apiFetchAuth<ShipperParcelDetail>(
        `/parcels/${encodeURIComponent(parcelId)}`
      );
      setParcel(detail);
    } catch (err) {
      setErrMsg((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [parcelId]);

  useEffect(() => {
    void loadParcel();
  }, [loadParcel]);

  // Verify Paystack redirect callbacks (?reference=... / ?trxref=...) server-side
  // and surface clear feedback instead of failing silently.
  useEffect(() => {
    if (!callbackRef || handledCallbackRef.current === callbackRef) return;
    handledCallbackRef.current = callbackRef;

    setCallbackStatusMsg({
      tone: "info",
      text: `Verifying payment reference ${callbackRef} with Paystack...`,
    });

    apiFetchAuth<{ verified: boolean; status: string; gatewayResponse?: string }>(
      `/payments/verify/${encodeURIComponent(callbackRef)}`
    )
      .then(async (res) => {
        if (res.verified) {
          setCallbackStatusMsg({
            tone: "success",
            text: `Payment ${callbackRef} verified cleanly and credited to parcel funds.`,
          });
        } else {
          setCallbackStatusMsg({
            tone: "error",
            text: `Payment ${callbackRef} is ${res.status}. ${res.gatewayResponse || "Please complete or retry payment."}`,
          });
        }
        await loadParcel();
        router.replace(`/shipper/parcels/${parcelId}`);
      })
      .catch((err) => {
        setCallbackStatusMsg({
          tone: "error",
          text: `Could not verify ${callbackRef}: ${(err as Error).message}`,
        });
      });
  }, [callbackRef, loadParcel, parcelId, router]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-xs text-slate-500">
        Loading parcel details &amp; chain-of-custody timeline...
      </div>
    );
  }

  if (errMsg || !parcel) {
    return (
      <div className="space-y-4">
        <Link
          href="/shipper/parcels"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0b6e4f] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to My Parcels
        </Link>
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900"
        >
          {errMsg || "Parcel not found."}
        </div>
      </div>
    );
  }

  const verifiedPayment = parcel.payments?.find((p) => p.status === "VERIFIED");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/shipper/parcels"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0b6e4f] hover:underline mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to My Parcels
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-mono text-2xl font-black text-slate-900">
              {parcel.trackingCode}
            </h1>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(parcel.trackingCode);
                setCopiedCode(true);
                setTimeout(() => setCopiedCode(false), 1800);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
            >
              <Copy className="h-3 w-3" /> {copiedCode ? "Copied" : "Copy"}
            </button>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${parcelBadgeClass(parcel.status)}`}
            >
              {parcel.status}
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${paymentBadgeClass(verifiedPayment?.status)}`}
            >
              {verifiedPayment ? "PAYMENT VERIFIED" : "PAYMENT REQUIRED"}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            {parcel.pickupHub.code} ({parcel.pickupHub.city}) →{" "}
            {parcel.destinationHub.code} ({parcel.destinationHub.city}) ·{" "}
            {parcel.distanceKm} km · {parcel.tierRequired} ·{" "}
            {parcel.deliveryWindow}
          </p>
        </div>

        <div className="text-right">
          <div className="text-[11px] text-slate-500">Total Charge</div>
          <div className="text-2xl font-black text-slate-900">
            {formatNaira(parcel.priceTotalKobo)}
          </div>
        </div>
      </div>

      {/* Paystack Redirect Verification Banner */}
      {callbackStatusMsg && (
        <div
          role={callbackStatusMsg.tone === "error" ? "alert" : "status"}
          className={`rounded-xl border px-4 py-2.5 text-xs ${
            callbackStatusMsg.tone === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-950"
              : callbackStatusMsg.tone === "error"
                ? "border-rose-200 bg-rose-50 text-rose-900"
                : "border-slate-200 bg-slate-50 text-slate-800"
          }`}
        >
          {callbackStatusMsg.text}
        </div>
      )}

      {/* Interactive Paystack Init / Verify Panel */}
      <PayParcelPanel
        parcelId={parcel.id}
        trackingCode={parcel.trackingCode}
        amountKobo={parcel.priceTotalKobo}
        payments={parcel.payments}
        onPaymentUpdated={loadParcel}
      />

      {/* QR Code & Hub A Drop-Off Instructions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <Card className="lg:col-span-5">
          <CardHeader className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">
              Signed Hub A Drop-Off QR
            </h2>
            <p className="text-[11px] text-slate-500">
              Present this HMAC-signed QR code to the Hub Operator at check-in
            </p>
          </CardHeader>
          <CardContent className="pt-5 flex flex-col items-center gap-3">
            <QrCodeDisplay
              value={parcel.parcelQrPayload}
              label={parcel.trackingCode}
              size={200}
            />
            <p className="text-center text-[11px] text-slate-500">
              Do not share or publicly broadcast this payload; it binds this
              parcel ID and Pickup Hub ({parcel.pickupHub.code}).
            </p>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Building2 className="h-4 w-4 text-[#0b6e4f]" />
              Drop-Off Instructions — {parcel.pickupHub.code} (
              {parcel.pickupHub.name})
            </h2>
          </CardHeader>
          <CardContent className="pt-4 space-y-4 text-xs">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-1.5">
              <div className="font-bold text-emerald-950 flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#0b6e4f]" />
                {parcel.pickupHub.address || `${parcel.pickupHub.name}, ${parcel.pickupHub.city}`}
              </div>
              {parcel.pickupHub.operatingHours && (
                <div className="text-[11px] text-emerald-900 flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" />
                  Operating Hours:{" "}
                  {parcel.pickupHub.operatingHours.open || "07:00"} –{" "}
                  {parcel.pickupHub.operatingHours.close || "21:00"}
                </div>
              )}
            </div>

            <ol className="space-y-2 text-slate-700 list-decimal pl-4">
              <li>
                <strong>Complete Payment:</strong> Ensure Paystack verification is{" "}
                <span className="font-semibold text-[#0b6e4f]">VERIFIED</span>{" "}
                above before visiting the hub.
              </li>
              <li>
                <strong>Bring Parcel Unsealed:</strong> Bring your package
                unsealed so the contracted Hub Operator can complete prohibited-items
                inspection before sealing.
              </li>
              <li>
                <strong>Scan &amp; Seal Check-In:</strong> The Hub Operator scans
                your Parcel QR, applies a tamper-evident Seal QR, and transitions
                your parcel to <span className="font-mono font-semibold">AT_HUB_A</span>.
              </li>
            </ol>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex flex-wrap justify-between gap-2 text-[11px]">
              <div>
                <div className="text-slate-500">Destination Collection Hub B</div>
                <div className="font-bold text-slate-900">
                  {parcel.destinationHub.code} · {parcel.destinationHub.name}
                </div>
                {parcel.destinationHub.address && (
                  <div className="text-slate-600">{parcel.destinationHub.address}</div>
                )}
              </div>
              <div>
                <div className="text-slate-500 flex items-center gap-1">
                  <User className="h-3 w-3" /> Recipient
                </div>
                <div className="font-bold text-slate-900">{parcel.recipientName}</div>
                <div className="text-slate-600">{parcel.recipientPhone}</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Live Tracking Corridor Map (Socket.IO + Google Maps / Vector Fallback) */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-[#0b6e4f]" />
            Live Parcel Tracking &amp; Corridor Map
          </h2>
          <Link
            href={`/shipper/parcels/${parcel.id}/tracking`}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-[#0b6e4f] hover:bg-emerald-100"
          >
            Open Full-Screen Live Map →
          </Link>
        </CardHeader>
        <CardContent className="pt-4">
          <ShipperLiveTrackingPanel parcelId={parcel.id} compact />
        </CardContent>
      </Card>

      {/* Financial Specs, Items & Custody Timeline */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Package className="h-4 w-4 text-[#0b6e4f]" />
              Items &amp; Price Summary
            </h2>
          </CardHeader>
          <CardContent className="pt-4 space-y-4 text-xs">
            <div className="space-y-2">
              {parcel.items?.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2"
                >
                  <div>
                    <div className="font-semibold text-slate-900">
                      {item.quantity}x {item.description}
                    </div>
                    <div className="text-[11px] text-slate-500">{item.category}</div>
                  </div>
                  <div className="text-right font-mono text-[11px] text-slate-700">
                    {item.weightKg} kg · {item.volumeLiter} L
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-slate-100 pt-3 space-y-1 text-slate-700">
              <div className="flex justify-between">
                <span>Aggregate Specs</span>
                <span className="font-mono">
                  {parcel.totalWeightKg} kg / {parcel.totalVolumeLiters} L (
                  {parcel.tierRequired})
                </span>
              </div>
              <div className="flex justify-between">
                <span>Declared Value</span>
                <span className="font-mono">
                  {formatNaira(parcel.declaredValueKobo)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Protection Insurance</span>
                <span className="font-mono">
                  {parcel.insured
                    ? formatNaira(parcel.insuranceFeeKobo)
                    : "Not selected"}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-black text-slate-900">
                <span>Total Paid / Payable</span>
                <span>{formatNaira(parcel.priceTotalKobo)}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-[#0b6e4f]" />
              Chain-of-Custody &amp; Status Timeline
            </h2>
          </CardHeader>
          <CardContent className="pt-4">
            {parcel.custodyEvents.length === 0 ? (
              <p className="text-xs text-slate-500">
                No custody events recorded yet.
              </p>
            ) : (
              <ol className="relative border-l border-emerald-200 pl-4 space-y-4 text-xs">
                {parcel.custodyEvents.map((ev) => (
                  <li key={ev.id} className="relative">
                    <span className="absolute -left-[21px] top-1 flex h-3 w-3 items-center justify-center rounded-full bg-[#0b6e4f] ring-4 ring-white" />
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#0b6e4f]" />
                        #{ev.seq} {ev.eventType} ({ev.toStatus || "LOGGED"})
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {new Date(ev.occurredAt).toLocaleString("en-NG")}
                      </span>
                    </div>
                    {ev.notes && (
                      <p className="mt-0.5 text-[11px] text-slate-600">
                        {ev.notes}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
