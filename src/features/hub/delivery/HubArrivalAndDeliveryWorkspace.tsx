"use client";

import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  KeyRound,
  Lock,
  PackageCheck,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { apiFetchAuth } from "@/lib/api-client";
import { uploadFileViaPresign } from "@/lib/upload-client";

interface ArrivalParcelItem {
  id: string;
  trackingCode: string;
  status: string;
  tierRequired: string;
  totalWeightKg: number;
  totalVolumeLiters: number;
  recipientName: string;
  deliveryWindow: string;
  pickupHub: { id: string; code: string; name: string; city: string };
  seal: { id: string; sealCode: string; status: string } | null;
  updatedAt: string;
}

interface HubArrivalsResponse {
  hub: {
    id: string;
    code: string;
    name: string;
    city: string;
    lat: number;
    lng: number;
    geofenceRadiusM: number;
  };
  parcels: ArrivalParcelItem[];
}

export function HubArrivalAndDeliveryWorkspace() {
  const [tab, setTab] = useState<"ARRIVAL" | "DELIVERY">("ARRIVAL");
  const [data, setData] = useState<HubArrivalsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Hub B Arrival Scan Form
  const [parcelQr, setParcelQr] = useState("");
  const [arrivalSealCode, setArrivalSealCode] = useState("");
  const [arrivalSealIntact, setArrivalSealIntact] = useState(true);
  const [arrivalPhoto, setArrivalPhoto] = useState<{
    objectKey: string;
    sha256Hash: string;
    fileName: string;
  } | null>(null);
  const [uploadingArrivalPhoto, setUploadingArrivalPhoto] = useState(false);
  const [submittingArrival, setSubmittingArrival] = useState(false);
  const [arrivalResult, setArrivalResult] = useState<{
    tone: "success" | "danger";
    text: string;
  } | null>(null);

  // Final Delivery Confirmation Form
  const [selectedParcelId, setSelectedParcelId] = useState("");
  const [deliveryOtp, setDeliveryOtp] = useState("");
  const [deliverySealCode, setDeliverySealCode] = useState("");
  const [sealVerifiedIntact, setSealVerifiedIntact] = useState(true);
  const [deliveryNotes, setDeliveryNotes] = useState("");
  const [deliveryPhoto, setDeliveryPhoto] = useState<{
    objectKey: string;
    sha256Hash: string;
    fileName: string;
  } | null>(null);
  const [uploadingDeliveryPhoto, setUploadingDeliveryPhoto] = useState(false);
  const [submittingDelivery, setSubmittingDelivery] = useState(false);
  const [deliveryResult, setDeliveryResult] = useState<{
    tone: "success" | "danger";
    text: string;
  } | null>(null);

  const loadArrivals = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetchAuth<HubArrivalsResponse>("/hubs/me/arrivals");
      setData(res);
      const readyForDelivery = res.parcels.find(
        (p) => p.status === "AT_HUB_B" || p.status === "IN_TRANSIT"
      );
      if (readyForDelivery && !selectedParcelId) {
        setSelectedParcelId(readyForDelivery.id);
        setDeliverySealCode(readyForDelivery.seal?.sealCode || "");
      }
    } catch (err) {
      setError((err as Error).message || "Unable to load Hub B arrivals.");
    } finally {
      setLoading(false);
    }
  }, [selectedParcelId]);

  useEffect(() => {
    void loadArrivals();
  }, [loadArrivals]);

  const handlePhotoUpload = async (
    file: File | undefined,
    target: "ARRIVAL" | "DELIVERY"
  ) => {
    if (!file) return;
    if (target === "ARRIVAL") {
      setUploadingArrivalPhoto(true);
      setArrivalResult(null);
    } else {
      setUploadingDeliveryPhoto(true);
      setDeliveryResult(null);
    }
    try {
      const uploaded = await uploadFileViaPresign(file, "DELIVERY_PROOF");
      const meta = {
        objectKey: uploaded.objectKey,
        sha256Hash: uploaded.sha256Hash,
        fileName: file.name,
      };
      if (target === "ARRIVAL") setArrivalPhoto(meta);
      else setDeliveryPhoto(meta);
    } catch (err) {
      const msg = (err as Error).message || "Photo upload failed.";
      if (target === "ARRIVAL") setArrivalResult({ tone: "danger", text: msg });
      else setDeliveryResult({ tone: "danger", text: msg });
    } finally {
      if (target === "ARRIVAL") setUploadingArrivalPhoto(false);
      else setUploadingDeliveryPhoto(false);
    }
  };

  const handleArrivalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data?.hub) return;
    if (!arrivalPhoto) {
      setArrivalResult({
        tone: "danger",
        text: "Upload a Hub B arrival evidence photograph first.",
      });
      return;
    }
    setSubmittingArrival(true);
    setArrivalResult(null);
    try {
      const res = await apiFetchAuth<{
        arrivalCompleted: boolean;
        tamperDetected: boolean;
        tamperReason?: string;
        parcel: { trackingCode: string; status: string };
      }>("/hubs/scans/arrival", {
        method: "POST",
        body: JSON.stringify({
          parcelQr: parcelQr.trim(),
          sealCode: arrivalSealCode.trim().toUpperCase(),
          sealIntact: arrivalSealIntact,
          evidenceKey: arrivalPhoto.objectKey,
          evidenceHash: arrivalPhoto.sha256Hash,
          lat: data.hub.lat,
          lng: data.hub.lng,
          idempotencyKey: `hubb-arr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        }),
      });
      if (res.tamperDetected) {
        setArrivalResult({
          tone: "danger",
          text: `TAMPER_SUSPECTED on ${res.parcel.trackingCode}: ${res.tamperReason || "Seal mismatch"}. Funds frozen and Operations alerted.`,
        });
      } else {
        setArrivalResult({
          tone: "success",
          text: `${res.parcel.trackingCode} checked into ${data.hub.code} (status: ${res.parcel.status}). Ready for receiver 6-digit OTP collection.`,
        });
        setParcelQr("");
        setArrivalSealCode("");
        setArrivalPhoto(null);
      }
      await loadArrivals();
    } catch (err) {
      setArrivalResult({ tone: "danger", text: (err as Error).message });
    } finally {
      setSubmittingArrival(false);
    }
  };

  const handleConfirmDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedParcelId) {
      setDeliveryResult({ tone: "danger", text: "Select a parcel to deliver." });
      return;
    }
    if (!deliveryPhoto) {
      setDeliveryResult({
        tone: "danger",
        text: "Upload a delivery proof photograph before confirming.",
      });
      return;
    }
    setSubmittingDelivery(true);
    setDeliveryResult(null);
    try {
      const res = await apiFetchAuth<{
        delivered: boolean;
        tamperDetected: boolean;
        tamperReason?: string;
        fraudHoldHours?: number;
        fraudHoldReleaseAt?: string | null;
        fraudHoldScheduled?: boolean;
        parcel: { trackingCode: string; status: string };
      }>("/delivery/confirm", {
        method: "POST",
        body: JSON.stringify({
          parcelId: selectedParcelId,
          otp: deliveryOtp.trim(),
          sealVerifiedIntact,
          sealCode: deliverySealCode.trim() || undefined,
          evidenceKey: deliveryPhoto.objectKey,
          evidenceHash: deliveryPhoto.sha256Hash,
          lat: data?.hub.lat,
          lng: data?.hub.lng,
          notes: deliveryNotes.trim() || undefined,
        }),
      });

      if (res.tamperDetected) {
        setDeliveryResult({
          tone: "danger",
          text: `TAMPER_SUSPECTED on ${res.parcel.trackingCode}: ${res.tamperReason || "Seal broken"}. Funds frozen and dispute opened.`,
        });
      } else {
        setDeliveryResult({
          tone: "success",
          text: `${res.parcel.trackingCode} marked DELIVERED! Carrier earnings credited to pendingKobo with a ${res.fraudHoldHours ?? 2}h fraud hold (release: ${res.fraudHoldReleaseAt ? new Date(res.fraudHoldReleaseAt).toLocaleString("en-NG") : "scheduled"}).`,
        });
        setDeliveryOtp("");
        setDeliveryNotes("");
        setDeliveryPhoto(null);
      }
      await loadArrivals();
    } catch (err) {
      setDeliveryResult({ tone: "danger", text: (err as Error).message });
    } finally {
      setSubmittingDelivery(false);
    }
  };

  const inTransitParcels = (data?.parcels || []).filter(
    (p) => p.status === "IN_TRANSIT"
  );
  const deliveryReadyParcels = (data?.parcels || []).filter(
    (p) => p.status === "AT_HUB_B" || p.status === "IN_TRANSIT"
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Hub B Arrivals &amp; Final Delivery Confirmation
          </h1>
          <p className="text-xs text-slate-600">
            Check in arriving IN_TRANSIT parcels at{" "}
            <strong>{data?.hub.code || "Destination Hub B"}</strong> and confirm
            final receiver handover via 6-digit OTP + proof photo.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadArrivals()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Hub B Queue
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900"
        >
          {error}
        </div>
      )}

      {/* Mode Switcher */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab("ARRIVAL")}
          className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
            tab === "ARRIVAL"
              ? "bg-[#0b6e4f] text-white"
              : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          1. Hub B Arrival Scan ({inTransitParcels.length} En Route)
        </button>
        <button
          type="button"
          onClick={() => setTab("DELIVERY")}
          className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
            tab === "DELIVERY"
              ? "bg-[#0b6e4f] text-white"
              : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          2. Receiver OTP Delivery Confirmation ({deliveryReadyParcels.length} Ready)
        </button>
      </div>

      {loading && !data ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-xs text-slate-500">
          Loading Hub B destination parcels...
        </div>
      ) : tab === "ARRIVAL" ? (
        <Card>
          <CardHeader className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <PackageCheck className="h-4 w-4 text-[#0b6e4f]" />
              Hub B Arrival Scan (`IN_TRANSIT` → `AT_HUB_B`)
            </h2>
          </CardHeader>
          <CardContent className="pt-4">
            <form onSubmit={handleArrivalSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Signed Parcel QR Payload
                  </label>
                  <input
                    type="text"
                    required
                    value={parcelQr}
                    onChange={(e) => setParcelQr(e.target.value)}
                    placeholder="CC1:P:CC-YYYYMMDD-XXXXXX:..."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Physical Tamper-Evident Seal ID
                  </label>
                  <input
                    type="text"
                    required
                    value={arrivalSealCode}
                    onChange={(e) => setArrivalSealCode(e.target.value)}
                    placeholder="CC-SEAL-2026-0091"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs uppercase"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Seal Integrity Inspection
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setArrivalSealIntact(true)}
                      className={`rounded-xl border px-3 py-2 font-bold ${
                        arrivalSealIntact
                          ? "border-[#0b6e4f] bg-emerald-50 text-[#0b6e4f]"
                          : "border-slate-200 bg-white text-slate-600"
                      }`}
                    >
                      Seal Intact
                    </button>
                    <button
                      type="button"
                      onClick={() => setArrivalSealIntact(false)}
                      className={`rounded-xl border px-3 py-2 font-bold ${
                        !arrivalSealIntact
                          ? "border-rose-500 bg-rose-50 text-rose-800"
                          : "border-slate-200 bg-white text-slate-600"
                      }`}
                    >
                      Tamper Suspected
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Arrival Evidence Photograph (S3 SHA-256 Verified)
                  </label>
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2 font-semibold text-slate-700 hover:bg-slate-100">
                    <Camera className="h-4 w-4 text-[#0b6e4f]" />
                    {uploadingArrivalPhoto
                      ? "Uploading & Hashing..."
                      : arrivalPhoto
                        ? `Uploaded: ${arrivalPhoto.fileName}`
                        : "Capture / Upload Arrival Photo"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) =>
                        void handlePhotoUpload(e.target.files?.[0], "ARRIVAL")
                      }
                    />
                  </label>
                </div>
              </div>

              {arrivalResult && (
                <div
                  role={arrivalResult.tone === "danger" ? "alert" : "status"}
                  className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                    arrivalResult.tone === "success"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                      : "border-rose-200 bg-rose-50 text-rose-950"
                  }`}
                >
                  {arrivalResult.text}
                </div>
              )}

              <button
                type="submit"
                disabled={submittingArrival || uploadingArrivalPhoto}
                className="rounded-xl bg-[#0b6e4f] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#095a40] disabled:opacity-60"
              >
                {submittingArrival
                  ? "Verifying Geofence & Seal..."
                  : "Confirm Hub B Arrival"}
              </button>
            </form>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <KeyRound className="h-4 w-4 text-[#0b6e4f]" />
              Final Delivery OTP Validation &amp; 2h Fraud-Hold Settlement
            </h2>
          </CardHeader>
          <CardContent className="pt-4">
            <form onSubmit={handleConfirmDelivery} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Select Destination Parcel
                  </label>
                  <select
                    required
                    value={selectedParcelId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSelectedParcelId(nextId);
                      const found = deliveryReadyParcels.find((p) => p.id === nextId);
                      setDeliverySealCode(found?.seal?.sealCode || "");
                    }}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    <option value="">-- Select parcel --</option>
                    {deliveryReadyParcels.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.trackingCode} ({p.status}) — {p.recipientName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Receiver 6-Digit Delivery OTP (Max 5 Attempts)
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    pattern="\d{6}"
                    value={deliveryOtp}
                    onChange={(e) =>
                      setDeliveryOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    placeholder="123456"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-base font-bold tracking-[0.25em]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Verify Tamper-Evident Seal
                  </label>
                  <div className="mb-2 flex items-center gap-2">
                    <Lock className="h-3.5 w-3.5 text-slate-500" />
                    <input
                      type="text"
                      value={deliverySealCode}
                      onChange={(e) => setDeliverySealCode(e.target.value)}
                      placeholder="Seal ID (optional)"
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs uppercase"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setSealVerifiedIntact(true)}
                      className={`rounded-xl border px-3 py-2 font-bold ${
                        sealVerifiedIntact
                          ? "border-[#0b6e4f] bg-emerald-50 text-[#0b6e4f]"
                          : "border-slate-200 bg-white text-slate-600"
                      }`}
                    >
                      <CheckCircle2 className="mr-1 inline h-3.5 w-3.5" />
                      Seal Intact
                    </button>
                    <button
                      type="button"
                      onClick={() => setSealVerifiedIntact(false)}
                      className={`rounded-xl border px-3 py-2 font-bold ${
                        !sealVerifiedIntact
                          ? "border-rose-500 bg-rose-50 text-rose-800"
                          : "border-slate-200 bg-white text-slate-600"
                      }`}
                    >
                      <AlertTriangle className="mr-1 inline h-3.5 w-3.5" />
                      Tamper Freeze
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Delivery Proof Photograph (Required)
                  </label>
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-3 font-semibold text-slate-700 hover:bg-slate-100">
                    <Camera className="h-4 w-4 text-[#0b6e4f]" />
                    {uploadingDeliveryPhoto
                      ? "Uploading & Hashing..."
                      : deliveryPhoto
                        ? `Uploaded: ${deliveryPhoto.fileName}`
                        : "Capture / Upload Delivery Proof Photo"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) =>
                        void handlePhotoUpload(e.target.files?.[0], "DELIVERY")
                      }
                    />
                  </label>
                  <p className="mt-1.5 flex items-center gap-1 text-[11px] text-slate-500">
                    <Clock className="h-3 w-3" />
                    Valid delivery credits carrier pendingKobo and queues a 2h
                    fraud-hold release.
                  </p>
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  Handover Notes (Optional)
                </label>
                <input
                  type="text"
                  value={deliveryNotes}
                  onChange={(e) => setDeliveryNotes(e.target.value)}
                  placeholder="e.g. Receiver presented valid OTP and inspected intact seal."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>

              {deliveryResult && (
                <div
                  role={deliveryResult.tone === "danger" ? "alert" : "status"}
                  className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                    deliveryResult.tone === "success"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                      : "border-rose-200 bg-rose-50 text-rose-950"
                  }`}
                >
                  {deliveryResult.tone === "danger" ? (
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <span>{deliveryResult.text}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submittingDelivery || uploadingDeliveryPhoto}
                className="rounded-xl bg-[#0b6e4f] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#095a40] disabled:opacity-60"
              >
                {submittingDelivery
                  ? "Validating OTP & Proof..."
                  : "Confirm Final Delivery"}
              </button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
