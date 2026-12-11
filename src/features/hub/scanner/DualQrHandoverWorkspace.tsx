"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetchAuth } from "@/lib/api-client";
import { computeSha256Hex, uploadFileViaPresign } from "@/lib/upload-client";
import {
  enqueueOfflineScan,
  isBrowserOnline,
  isLikelyNetworkError,
  type PendingEvidenceBlob,
} from "@/lib/offline-queue";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  CameraQrScanner,
  type DetectedQrPayload,
  type ScanTargetMode,
} from "./CameraQrScanner";

interface OutgoingParcelItem {
  id: string;
  trackingCode: string;
  status: "RESERVED" | "IN_TRANSIT" | "TAMPER_SUSPECTED" | string;
  tierRequired: string;
  totalWeightKg: number;
  totalVolumeLiters: number;
  deliveryWindow: string;
  destinationHub: {
    id: string;
    code: string;
    name: string;
    city: string;
  };
  boundSeal: {
    id: string;
    sealCode: string;
    status: string;
    boundAt: string | null;
  } | null;
  reservation: {
    id: string;
    status: string;
    tripId: string | null;
    expiresAt: string;
    carrier: {
      carrierProfileId: string;
      fullName: string;
      digitalBadgeCode: string;
      tier: string;
      vehicle: {
        id: string;
        vehicleType: string;
        plateNumber: string;
        makeModel: string | null;
      } | null;
    } | null;
  } | null;
}

interface OutgoingResponse {
  hub: {
    id: string;
    code: string;
    name: string;
    city: string;
    lat: number;
    lng: number;
    geofenceRadiusM: number;
  };
  items: OutgoingParcelItem[];
}

interface HandoverResponse {
  handoverCompleted: boolean;
  tamperDetected: boolean;
  tamperReason?: string;
  idempotentReplay: boolean;
  fundsFrozen?: boolean;
  fundsFrozenKobo?: number;
  ledgerTransactionId?: string | null;
  incidentId?: string | null;
  parcel: {
    id: string;
    trackingCode: string;
    status: string;
  };
  trip?: {
    id: string;
    status: string;
    vehicleId: string;
    startedAt: string;
  };
  carrier?: {
    carrierProfileId: string;
    digitalBadgeCode: string;
    fullName: string;
    vehiclePlate: string;
  };
  seal?: {
    id: string;
    sealCode: string;
    status: string;
  } | null;
  geofence?: {
    withinZone: boolean;
    distanceM: number;
  };
  custodyEvent: {
    id: string;
    seq: number;
    eventType: string;
    prevHash: string;
    eventHash: string;
    occurredAt: string;
  };
}

function estimateMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusM = 6_371_008.8;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return earthRadiusM * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function createIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `handover-${crypto.randomUUID()}`;
  }
  return `handover-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

export function DualQrHandoverWorkspace() {
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "RESERVED" | "IN_TRANSIT" | "TAMPER_SUSPECTED"
  >("RESERVED");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [data, setData] = useState<OutgoingResponse | null>(null);

  const [scanMode, setScanMode] = useState<ScanTargetMode>("AUTO");
  const [parcelQrPayload, setParcelQrPayload] = useState("");
  const [carrierDynamicQr, setCarrierDynamicQr] = useState("");
  const [sealCode, setSealCode] = useState("");
  const [sealIntact, setSealIntact] = useState(true);

  const [evidenceKey, setEvidenceKey] = useState("");
  const [evidenceHash, setEvidenceHash] = useState("");
  const [evidenceFileName, setEvidenceFileName] = useState("");
  const [pendingPhoto, setPendingPhoto] = useState<PendingEvidenceBlob | null>(null);
  const [uploadingEvidence, setUploadingEvidence] = useState(false);

  const [latInput, setLatInput] = useState("");
  const [lngInput, setLngInput] = useState("");
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const [carrierConfirmed, setCarrierConfirmed] = useState(false);
  const [operatorConfirmed, setOperatorConfirmed] = useState(false);
  const [notes, setNotes] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() =>
    createIdempotencyKey()
  );

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<HandoverResponse | null>(null);
  const [offlineSavedBanner, setOfflineSavedBanner] = useState<string | null>(null);

  const loadOutgoing = useCallback(async () => {
    setLoading(true);
    setListError(null);
    try {
      const qs = new URLSearchParams();
      if (statusFilter !== "ALL") qs.set("status", statusFilter);
      if (search.trim()) qs.set("search", search.trim());
      const suffix = qs.toString() ? `?${qs.toString()}` : "";
      const res = await apiFetchAuth<OutgoingResponse>(
        `/hubs/me/outgoing${suffix}`
      );
      setData(res);
    } catch (err) {
      setListError(
        err instanceof Error
          ? err.message
          : "Unable to load reserved/outgoing parcels for your hub."
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    void loadOutgoing();
  }, [loadOutgoing]);

  const handleQrDetected = useCallback((detected: DetectedQrPayload) => {
    setSubmitError(null);
    if (detected.kind === "PARCEL") {
      setParcelQrPayload(detected.rawValue);
      setScanMode("CARRIER");
    } else if (detected.kind === "CARRIER") {
      setCarrierDynamicQr(detected.rawValue);
      setScanMode("SEAL");
    } else {
      setSealCode(detected.rawValue.toUpperCase());
      setScanMode("AUTO");
    }
  }, []);

  const captureGps = useCallback(() => {
    setLocationError(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocationError(
        "Browser Geolocation API is unavailable. Enter hub coordinates manually if permitted."
      );
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatInput(pos.coords.latitude.toFixed(6));
        setLngInput(pos.coords.longitude.toFixed(6));
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        setLocationError(
          `GPS capture failed (${err.message}). Location permission is required for hub geofence validation.`
        );
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 15000 }
    );
  }, []);

  const estimatedDistanceM = useMemo(() => {
    if (!data?.hub) return null;
    const lat = Number(latInput);
    const lng = Number(lngInput);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
      return null;
    }
    return Math.round(estimateMeters(data.hub.lat, data.hub.lng, lat, lng));
  }, [data?.hub, latInput, lngInput]);

  const handleEvidenceUpload = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadingEvidence(true);
    setSubmitError(null);
    setOfflineSavedBanner(null);
    try {
      if (!isBrowserOnline()) {
        const sha256Hash = await computeSha256Hex(file);
        setPendingPhoto({
          blob: file,
          fileName: file.name,
          mimeType: file.type || "image/jpeg",
          purpose: "HANDOVER_EVIDENCE",
          sha256Hash,
        });
        setEvidenceKey("");
        setEvidenceHash(sha256Hash);
        setEvidenceFileName(`${file.name} (saved locally for offline sync)`);
        return;
      }

      const uploaded = await uploadFileViaPresign(file, "HANDOVER_EVIDENCE");
      setPendingPhoto(null);
      setEvidenceKey(uploaded.objectKey);
      setEvidenceHash(uploaded.sha256Hash);
      setEvidenceFileName(file.name);
    } catch (err) {
      if (isLikelyNetworkError(err)) {
        const sha256Hash = await computeSha256Hex(file);
        setPendingPhoto({
          blob: file,
          fileName: file.name,
          mimeType: file.type || "image/jpeg",
          purpose: "HANDOVER_EVIDENCE",
          sha256Hash,
        });
        setEvidenceKey("");
        setEvidenceHash(sha256Hash);
        setEvidenceFileName(`${file.name} (saved locally for offline sync)`);
      } else {
        setSubmitError(
          err instanceof Error
            ? err.message
            : "Failed to upload handover evidence photograph."
        );
      }
    } finally {
      setUploadingEvidence(false);
    }
  };

  const handleSubmitHandover = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setOutcome(null);
    setOfflineSavedBanner(null);

    const lat = Number(latInput);
    const lng = Number(lngInput);

    if (!parcelQrPayload.trim() || !carrierDynamicQr.trim()) {
      setSubmitError(
        "Both the signed Parcel QR (CC1:P:...) and the Carrier's 30s Dynamic QR (CC1:C:...) are required."
      );
      return;
    }
    if (!sealCode.trim()) {
      setSubmitError("Scan or enter the physical tamper-evident seal code.");
      return;
    }
    if ((!evidenceKey && !pendingPhoto) || !evidenceHash) {
      setSubmitError(
        "Upload a verified handover photograph before completing handover."
      );
      return;
    }
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
      setSubmitError(
        "Capture live hub GPS coordinates to pass PostGIS geofence validation."
      );
      return;
    }
    if (!operatorConfirmed) {
      setSubmitError("Hub operator confirmation checkbox is required.");
      return;
    }
    if (sealIntact && !carrierConfirmed) {
      setSubmitError(
        "Dual confirmation required: the carrier must confirm collection before releasing into transit."
      );
      return;
    }

    const requestPayload = {
      parcelQrPayload: parcelQrPayload.trim(),
      carrierDynamicQr: carrierDynamicQr.trim(),
      sealCode: sealCode.trim().toUpperCase(),
      sealIntact,
      ...(evidenceKey ? { evidenceKey } : {}),
      evidenceHash,
      carrierConfirmed,
      operatorConfirmed,
      lat,
      lng,
      deviceId:
        typeof navigator !== "undefined"
          ? `web-scanner-${navigator.platform || "browser"}`
          : "web-scanner",
      idempotencyKey,
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    };

    const queueLocally = async () => {
      const saved = await enqueueOfflineScan({
        idempotencyKey,
        scanType: "HANDOVER",
        summaryLabel: `Handover · Seal ${sealCode.trim().toUpperCase()}`,
        payload: requestPayload,
        pendingPhoto,
      });
      setOfflineSavedBanner(
        `Saved locally in IndexedDB (${saved.idempotencyKey.slice(0, 18)}…). Note: if connectivity does not return within the carrier QR's ±30s TOTP window, the server will reject the expired token and require a fresh live scan.`
      );
      setParcelQrPayload("");
      setCarrierDynamicQr("");
      setSealCode("");
      setSealIntact(true);
      setEvidenceKey("");
      setEvidenceHash("");
      setEvidenceFileName("");
      setPendingPhoto(null);
      setCarrierConfirmed(false);
      setOperatorConfirmed(false);
      setNotes("");
      setIdempotencyKey(createIdempotencyKey());
    };

    setSubmitting(true);
    try {
      if (!isBrowserOnline() || (!evidenceKey && pendingPhoto)) {
        await queueLocally();
        return;
      }

      const res = await apiFetchAuth<HandoverResponse>("/hubs/scans/handover", {
        method: "POST",
        body: JSON.stringify(requestPayload),
      });

      setOutcome(res);
      setParcelQrPayload("");
      setCarrierDynamicQr("");
      setSealCode("");
      setSealIntact(true);
      setEvidenceKey("");
      setEvidenceHash("");
      setEvidenceFileName("");
      setPendingPhoto(null);
      setCarrierConfirmed(false);
      setOperatorConfirmed(false);
      setNotes("");
      setIdempotencyKey(createIdempotencyKey());
      await loadOutgoing();
    } catch (err) {
      if (isLikelyNetworkError(err)) {
        await queueLocally();
      } else {
        setSubmitError(
          err instanceof Error
            ? err.message
            : "Dual-QR handover failed. Check QR validity, carrier reservation, and hub geofence."
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Hub QR Scanner &amp; Dual-QR Carrier Handover
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            Scan the Parcel QR, Carrier&apos;s 30-second rotating Dynamic QR,
            and physical tamper seal to release reserved parcels into transit.
            Any seal mismatch or broken seal immediately blocks transit, freezes
            funds, and alerts Operations.
          </p>
        </div>

        {data?.hub && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-950">
            <div className="font-bold">
              {data.hub.code} — {data.hub.name}
            </div>
            <div className="text-[11px] text-emerald-800">
              {data.hub.city} · Geofence radius: {data.hub.geofenceRadiusM}m
            </div>
          </div>
        )}
      </div>

      {offlineSavedBanner && (
        <div
          role="status"
          className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950"
        >
          <div className="font-bold text-amber-900">Queued Offline</div>
          <p className="mt-1">{offlineSavedBanner}</p>
        </div>
      )}

      {outcome && outcome.tamperDetected && (
        <div
          role="alert"
          className="rounded-xl border-2 border-red-400 bg-red-50 p-4 text-xs text-red-950"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-extrabold text-red-800">
              TRANSIT BLOCKED — TAMPER SUSPECTED ({outcome.parcel.trackingCode})
            </div>
            <span className="rounded-full bg-red-600 px-2.5 py-0.5 font-bold text-white">
              FUNDS FROZEN &amp; OPS ALERTED
            </span>
          </div>
          {outcome.tamperReason && (
            <p className="mt-1.5 font-semibold text-red-900">
              {outcome.tamperReason}
            </p>
          )}
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-4">
            <div>
              <span className="text-red-700">Parcel Status:</span>{" "}
              <span className="font-mono font-bold">
                {outcome.parcel.status}
              </span>
            </div>
            <div>
              <span className="text-red-700">Frozen Amount:</span>{" "}
              <span className="font-mono font-bold">
                ₦{((outcome.fundsFrozenKobo || 0) / 100).toLocaleString()}
              </span>
            </div>
            <div>
              <span className="text-red-700">Incident ID:</span>{" "}
              <span className="font-mono">
                {outcome.incidentId ? `${outcome.incidentId.slice(0, 12)}…` : "—"}
              </span>
            </div>
            <div>
              <span className="text-red-700">Custody Hash:</span>{" "}
              <span className="font-mono">
                #{outcome.custodyEvent.seq}{" "}
                {outcome.custodyEvent.eventHash.slice(0, 12)}…
              </span>
            </div>
          </div>
        </div>
      )}

      {outcome && outcome.handoverCompleted && (
        <div
          role="status"
          className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-xs text-emerald-950"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-bold text-emerald-900">
              Handover Completed — Parcel {outcome.parcel.trackingCode} is now{" "}
              {outcome.parcel.status}
              {outcome.idempotentReplay ? " (idempotent replay)" : ""}
            </div>
            {outcome.trip && (
              <span className="rounded-full bg-emerald-200 px-2.5 py-0.5 font-mono font-bold text-emerald-900">
                Trip {outcome.trip.id.slice(0, 8)}
              </span>
            )}
          </div>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div>
              <span className="text-emerald-700">Carrier:</span>{" "}
              <span className="font-semibold">
                {outcome.carrier?.fullName} ({outcome.carrier?.digitalBadgeCode})
              </span>
            </div>
            <div>
              <span className="text-emerald-700">Seal Verified:</span>{" "}
              <span className="font-mono font-bold">
                {outcome.seal?.sealCode || "—"} ({outcome.seal?.status})
              </span>
            </div>
            <div>
              <span className="text-emerald-700">Custody Hash:</span>{" "}
              <span className="font-mono">
                #{outcome.custodyEvent.seq}{" "}
                {outcome.custodyEvent.eventHash.slice(0, 14)}…
              </span>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Live Camera QR Scanner + Dual-QR Handover Form */}
        <div className="space-y-4 lg:col-span-7">
          <CameraQrScanner
            mode={scanMode}
            onModeChange={setScanMode}
            onDetected={handleQrDetected}
          />

          <Card>
            <CardHeader>
              <div className="text-sm font-bold text-slate-900">
                Dual-QR Handover &amp; Seal Verification
              </div>
              <p className="text-xs text-slate-500">
                Scan via camera above or use the manual fallback fields below.
                Every QR signature, ±1 TOTP window, reservation match, and
                PostGIS geofence is verified server-side.
              </p>
            </CardHeader>

            <CardContent>
              <form onSubmit={handleSubmitHandover} className="space-y-4">
                {submitError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"
                  >
                    {submitError}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="handover-parcel-qr"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    1. Signed Parcel QR Payload (`CC1:P:...`) *
                  </label>
                  <input
                    id="handover-parcel-qr"
                    type="text"
                    required
                    value={parcelQrPayload}
                    onChange={(e) => setParcelQrPayload(e.target.value)}
                    placeholder="CC1:P:CC-20261211-XXXXXX:parcel-uuid:IKJ-01:sig..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-emerald-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="handover-carrier-qr"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    2. Carrier 30s Rotating Dynamic QR (`CC1:C:...`) *
                  </label>
                  <input
                    id="handover-carrier-qr"
                    type="text"
                    required
                    value={carrierDynamicQr}
                    onChange={(e) => setCarrierDynamicQr(e.target.value)}
                    placeholder="CC1:C:CC-CR-12AB34CD:58666667:hmac32..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-emerald-600 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Scan directly from the carrier&apos;s live Digital Carrier
                    ID screen; screenshots older than ±30s are rejected (HTTP
                    401).
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-3">
                  <div>
                    <label
                      htmlFor="handover-seal-code"
                      className="block text-xs font-semibold text-slate-800"
                    >
                      3. Scanned Physical Seal Code *
                    </label>
                    <input
                      id="handover-seal-code"
                      type="text"
                      required
                      value={sealCode}
                      onChange={(e) => setSealCode(e.target.value.toUpperCase())}
                      placeholder="CC-SEAL-2026-00491"
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs uppercase focus:border-emerald-600 focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setSealIntact(true)}
                      className={`flex-1 rounded-lg border px-3 py-2 text-xs font-bold transition ${
                        sealIntact
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-slate-300 bg-white text-slate-700"
                      }`}
                    >
                      Seal Intact &amp; Verified
                    </button>
                    <button
                      type="button"
                      onClick={() => setSealIntact(false)}
                      className={`flex-1 rounded-lg border px-3 py-2 text-xs font-bold transition ${
                        !sealIntact
                          ? "border-red-600 bg-red-600 text-white"
                          : "border-slate-300 bg-white text-slate-700"
                      }`}
                    >
                      Seal Broken / Tamper Suspected
                    </button>
                  </div>

                  {!sealIntact && (
                    <div className="rounded-lg border border-red-300 bg-red-50 p-2.5 text-[11px] text-red-800">
                      Submitting with <strong>Seal Broken / Tamper Suspected</strong>{" "}
                      will immediately halt transit, transition parcel to{" "}
                      <code>TAMPER_SUSPECTED</code>, freeze funds in the ledger,
                      and raise a CRITICAL Operations incident.
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <label
                    htmlFor="handover-photo"
                    className="block text-xs font-semibold text-slate-800"
                  >
                    4. Handover Evidence Photo (JPEG/PNG/WEBP, max 5MB) *
                  </label>
                  <input
                    id="handover-photo"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    capture="environment"
                    onChange={handleEvidenceUpload}
                    disabled={uploadingEvidence}
                    className="mt-2 block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-slate-800"
                  />
                  {uploadingEvidence && (
                    <div className="mt-2 text-xs text-slate-600">
                      Computing SHA-256 &amp; uploading handover evidence…
                    </div>
                  )}
                  {(evidenceKey || pendingPhoto) && evidenceHash && (
                    <div className="mt-2 rounded-lg bg-emerald-50 p-2 text-[11px] text-emerald-900">
                      <div className="font-semibold">
                        {pendingPhoto
                          ? `Staged Locally: ${evidenceFileName}`
                          : `Verified Upload: ${evidenceFileName || evidenceKey}`}
                      </div>
                      <div className="mt-0.5 break-all font-mono text-[10px]">
                        SHA-256: {evidenceHash}
                      </div>
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-800">
                      5. Hub Geofence Location *
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={captureGps}
                      disabled={locating}
                    >
                      {locating ? "Capturing GPS…" : "Use My Live GPS"}
                    </Button>
                  </div>
                  {locationError && (
                    <div className="text-[11px] text-amber-800">
                      {locationError}
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      step="any"
                      required
                      aria-label="Hub Latitude"
                      value={latInput}
                      onChange={(e) => setLatInput(e.target.value)}
                      placeholder="Latitude (e.g. 6.601800)"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                    />
                    <input
                      type="number"
                      step="any"
                      required
                      aria-label="Hub Longitude"
                      value={lngInput}
                      onChange={(e) => setLngInput(e.target.value)}
                      placeholder="Longitude (e.g. 3.351500)"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                    />
                  </div>
                  {estimatedDistanceM != null && data?.hub && (
                    <div
                      className={`text-[11px] font-semibold ${
                        estimatedDistanceM <= data.hub.geofenceRadiusM
                          ? "text-emerald-700"
                          : "text-red-700"
                      }`}
                    >
                      Estimated distance from {data.hub.code}:{" "}
                      {estimatedDistanceM}m (allowed ≤ {data.hub.geofenceRadiusM}
                      m)
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5">
                  <div className="text-xs font-semibold text-slate-800">
                    6. Dual Confirmation
                  </div>
                  <label className="flex items-start gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={operatorConfirmed}
                      onChange={(e) => setOperatorConfirmed(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300"
                    />
                    <span>
                      <strong>Hub Operator Confirmation:</strong> I verified the
                      carrier&apos;s live identity badge, parcel QR, and tamper
                      seal state.
                    </span>
                  </label>
                  <label className="flex items-start gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={carrierConfirmed}
                      onChange={(e) => setCarrierConfirmed(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300"
                    />
                    <span>
                      <strong>Carrier Collection Confirmation:</strong> Carrier
                      confirms accepting physical custody of this sealed parcel
                      {!sealIntact ? " (optional when reporting tamper)." : "."}
                    </span>
                  </label>
                </div>

                <div>
                  <label
                    htmlFor="handover-notes"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Handover Notes (Optional)
                  </label>
                  <textarea
                    id="handover-notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Seal condition, carrier vehicle plate verification..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>

                <Button
                  type="submit"
                  className={`w-full ${
                    !sealIntact ? "bg-red-600 hover:bg-red-700" : ""
                  }`}
                  disabled={submitting || uploadingEvidence}
                >
                  {submitting
                    ? "Verifying Dual-QR & Custody Chain…"
                    : sealIntact
                      ? "Verify Dual-QR & Release Parcel to Carrier"
                      : "Report Seal Tamper & Freeze Parcel Funds"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* Right: Outgoing Reserved / In-Transit / Tamper Queue */}
        <div className="space-y-4 lg:col-span-5">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-bold text-slate-900">
                  Outgoing Hub Queue
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void loadOutgoing()}
                >
                  Refresh
                </Button>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(
                  [
                    { key: "RESERVED", label: "Reserved" },
                    { key: "IN_TRANSIT", label: "In Transit" },
                    { key: "TAMPER_SUSPECTED", label: "Tamper Hold" },
                    { key: "ALL", label: "All" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusFilter(tab.key)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                      statusFilter === tab.key
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by tracking code..."
                aria-label="Filter outgoing parcels"
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              />
            </CardHeader>

            <CardContent>
              {listError ? (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"
                >
                  {listError}
                </div>
              ) : loading ? (
                <div className="space-y-2.5">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-24 animate-pulse rounded-xl bg-slate-100"
                    />
                  ))}
                </div>
              ) : !data || data.items.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  No outgoing parcels found for this status.
                </div>
              ) : (
                <div className="space-y-3">
                  {data.items.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono font-bold text-slate-900">
                          {item.trackingCode}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            item.status === "TAMPER_SUSPECTED"
                              ? "bg-red-100 text-red-800"
                              : item.status === "IN_TRANSIT"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-blue-100 text-blue-800"
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>

                      <div className="mt-1 text-[11px] text-slate-600">
                        To: <strong>{item.destinationHub.code}</strong> (
                        {item.destinationHub.city}) · {item.tierRequired} ·{" "}
                        {item.totalWeightKg} kg
                      </div>

                      {item.boundSeal && (
                        <div className="mt-1.5 flex items-center justify-between gap-2 rounded-md bg-slate-100 px-2.5 py-1 font-mono text-[11px]">
                          <span>Seal: {item.boundSeal.sealCode}</span>
                          <span className="text-[10px] font-semibold text-slate-600">
                            {item.boundSeal.status}
                          </span>
                        </div>
                      )}

                      {item.reservation?.carrier && (
                        <div className="mt-2 rounded-lg border border-blue-100 bg-blue-50/70 p-2 text-[11px] text-blue-950">
                          <div className="font-semibold">
                            Carrier: {item.reservation.carrier.fullName}
                          </div>
                          <div className="font-mono text-[10px] text-blue-800">
                            Badge: {item.reservation.carrier.digitalBadgeCode} ·{" "}
                            {item.reservation.carrier.tier}
                            {item.reservation.carrier.vehicle
                              ? ` · Plate: ${item.reservation.carrier.vehicle.plateNumber}`
                              : ""}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
