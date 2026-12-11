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

interface HubSummary {
  id: string;
  code: string;
  name: string;
  city: string;
  lat: number;
  lng: number;
  geofenceRadiusM: number;
}

interface IncomingParcelItem {
  id: string;
  trackingCode: string;
  status: "CREATED" | "AT_HUB_A" | string;
  tierRequired: string;
  totalWeightKg: number;
  totalVolumeLiters: number;
  deliveryWindow: string;
  paymentVerified: boolean;
  destinationHub: {
    id: string;
    code: string;
    name: string;
    city: string;
  };
  itemCount: number;
  items: Array<{
    id: string;
    description: string;
    category: string;
    quantity: number;
    weightKg: number;
    volumeLiter: number;
  }>;
  boundSeal: {
    id: string;
    sealCode: string;
    status: string;
    boundAt: string | null;
    boundPhotoHash: string | null;
  } | null;
  createdAt: string;
}

interface IncomingResponse {
  hub: HubSummary;
  items: IncomingParcelItem[];
}

interface InboundScanResult {
  idempotentReplay: boolean;
  parcel: {
    id: string;
    trackingCode: string;
    status: string;
  };
  hub: {
    id: string;
    code: string;
    name: string;
    geofenceRadiusM?: number;
  };
  geofence?: {
    withinZone: boolean;
    distanceM: number;
  };
  seal: {
    id: string;
    sealCode: string;
    status: string;
    boundAt: string | null;
    boundPhotoHash: string | null;
  } | null;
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
    return `inbound-${crypto.randomUUID()}`;
  }
  return `inbound-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

export function HubIncomingWorkspace() {
  const [statusFilter, setStatusFilter] = useState<"ALL" | "CREATED" | "AT_HUB_A">("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [data, setData] = useState<IncomingResponse | null>(null);

  // Inbound Check-In & Seal Binding form state
  const [selectedParcel, setSelectedParcel] = useState<IncomingParcelItem | null>(null);
  const [parcelQrPayload, setParcelQrPayload] = useState("");
  const [trackingCodeInput, setTrackingCodeInput] = useState("");
  const [sealCode, setSealCode] = useState("");
  const [evidenceKey, setEvidenceKey] = useState("");
  const [evidenceHash, setEvidenceHash] = useState("");
  const [evidenceFileName, setEvidenceFileName] = useState("");
  const [pendingPhoto, setPendingPhoto] = useState<PendingEvidenceBlob | null>(null);
  const [uploadingEvidence, setUploadingEvidence] = useState(false);
  const [latInput, setLatInput] = useState("");
  const [lngInput, setLngInput] = useState("");
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() =>
    createIdempotencyKey()
  );

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<InboundScanResult | null>(null);
  const [offlineSavedBanner, setOfflineSavedBanner] = useState<string | null>(null);

  const loadIncoming = useCallback(async () => {
    setLoading(true);
    setListError(null);
    try {
      const qs = new URLSearchParams();
      if (statusFilter !== "ALL") qs.set("status", statusFilter);
      if (search.trim()) qs.set("search", search.trim());
      const suffix = qs.toString() ? `?${qs.toString()}` : "";
      const res = await apiFetchAuth<IncomingResponse>(
        `/hubs/me/incoming${suffix}`
      );
      setData(res);
    } catch (err) {
      setListError(
        err instanceof Error
          ? err.message
          : "Unable to load incoming parcels for your assigned hub."
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    void loadIncoming();
  }, [loadIncoming]);

  const captureGps = useCallback(() => {
    setLocationError(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocationError(
        "Browser Geolocation API is unavailable. Enter verified hub coordinates manually if permitted."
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
          `GPS capture failed (${err.message}). Enable location permission to verify hub geofence.`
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

  const handleSelectParcel = (parcel: IncomingParcelItem) => {
    setSelectedParcel(parcel);
    setTrackingCodeInput(parcel.trackingCode);
    setParcelQrPayload("");
    setSubmitError(null);
    setReceipt(null);
    setIdempotencyKey(createIdempotencyKey());
  };

  const handleEvidenceFileChange = async (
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
          purpose: "SEAL_EVIDENCE",
          sha256Hash,
        });
        setEvidenceKey("");
        setEvidenceHash(sha256Hash);
        setEvidenceFileName(`${file.name} (saved locally for offline sync)`);
        return;
      }

      const uploaded = await uploadFileViaPresign(file, "SEAL_EVIDENCE");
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
          purpose: "SEAL_EVIDENCE",
          sha256Hash,
        });
        setEvidenceKey("");
        setEvidenceHash(sha256Hash);
        setEvidenceFileName(`${file.name} (saved locally for offline sync)`);
      } else {
        setSubmitError(
          err instanceof Error
            ? err.message
            : "Failed to upload seal evidence photo."
        );
      }
    } finally {
      setUploadingEvidence(false);
    }
  };

  const handleSubmitInbound = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setReceipt(null);
    setOfflineSavedBanner(null);

    const trimmedQr = parcelQrPayload.trim();
    const trimmedTracking = trackingCodeInput.trim().toUpperCase();
    const normalizedSeal = sealCode.trim().toUpperCase();
    const lat = Number(latInput);
    const lng = Number(lngInput);

    if (!trimmedQr && !selectedParcel?.id && !trimmedTracking) {
      setSubmitError(
        "Select a parcel from the incoming queue, enter a tracking code, or scan/paste a signed parcel QR payload."
      );
      return;
    }
    if (!normalizedSeal) {
      setSubmitError("Enter the physical tamper-evident seal code.");
      return;
    }
    if ((!evidenceKey && !pendingPhoto) || !evidenceHash) {
      setSubmitError(
        "Upload a verified photograph of the sealed parcel before confirming drop-off."
      );
      return;
    }
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
      setSubmitError(
        "Capture your live GPS coordinates to pass PostGIS hub geofence validation."
      );
      return;
    }

    const requestPayload = {
      ...(trimmedQr ? { parcelQrPayload: trimmedQr } : {}),
      ...(!trimmedQr && selectedParcel?.id
        ? { parcelId: selectedParcel.id }
        : {}),
      ...(!trimmedQr && !selectedParcel?.id && trimmedTracking
        ? { trackingCode: trimmedTracking }
        : {}),
      sealCode: normalizedSeal,
      ...(evidenceKey ? { evidenceKey } : {}),
      evidenceHash,
      lat,
      lng,
      deviceId:
        typeof navigator !== "undefined"
          ? `web-${navigator.platform || "browser"}`
          : "web-console",
      idempotencyKey,
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    };

    const queueLocally = async () => {
      const saved = await enqueueOfflineScan({
        idempotencyKey,
        scanType: "INBOUND",
        summaryLabel: `${trimmedTracking || selectedParcel?.trackingCode || "QR Parcel"} · Seal ${normalizedSeal}`,
        payload: requestPayload,
        pendingPhoto,
      });
      setOfflineSavedBanner(
        `Saved locally in IndexedDB (${saved.idempotencyKey.slice(0, 18)}…). Status: ${
          saved.status === "SAVED_LOCALLY"
            ? "Saved locally"
            : "Waiting to synchronize"
        }. Will synchronize automatically when connectivity returns.`
      );
      setSelectedParcel(null);
      setParcelQrPayload("");
      setTrackingCodeInput("");
      setSealCode("");
      setEvidenceKey("");
      setEvidenceHash("");
      setEvidenceFileName("");
      setPendingPhoto(null);
      setNotes("");
      setIdempotencyKey(createIdempotencyKey());
    };

    setSubmitting(true);
    try {
      if (!isBrowserOnline() || (!evidenceKey && pendingPhoto)) {
        await queueLocally();
        return;
      }

      const res = await apiFetchAuth<InboundScanResult>("/hubs/scans/inbound", {
        method: "POST",
        body: JSON.stringify(requestPayload),
      });

      setReceipt(res);
      setSelectedParcel(null);
      setParcelQrPayload("");
      setTrackingCodeInput("");
      setSealCode("");
      setEvidenceKey("");
      setEvidenceHash("");
      setEvidenceFileName("");
      setPendingPhoto(null);
      setNotes("");
      setIdempotencyKey(createIdempotencyKey());
      await loadIncoming();
    } catch (err) {
      if (isLikelyNetworkError(err)) {
        await queueLocally();
      } else {
        setSubmitError(
          err instanceof Error
            ? err.message
            : "Inbound check-in failed. Verify geofence, payment status, and seal uniqueness."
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
            Incoming Parcels &amp; Seal Binding
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            Verify shipper drop-offs at your private contracted hub, bind a
            unique tamper-evident physical seal with SHA-256 photo evidence, and
            append the hash-chained Hub A custody record.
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

      {receipt && (
        <div
          role="status"
          className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-xs text-emerald-950"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-bold text-emerald-900">
              Inbound Drop-Off Confirmed — Parcel {receipt.parcel.trackingCode} is
              now {receipt.parcel.status}
              {receipt.idempotentReplay ? " (idempotent replay)" : ""}
            </div>
            {receipt.geofence && (
              <span className="rounded-full bg-emerald-200/70 px-2.5 py-0.5 font-semibold text-emerald-900">
                Geofence OK ({Math.round(receipt.geofence.distanceM)}m)
              </span>
            )}
          </div>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div>
              <span className="text-emerald-700">Bound Seal:</span>{" "}
              <span className="font-mono font-bold">
                {receipt.seal?.sealCode || "—"}
              </span>
            </div>
            <div>
              <span className="text-emerald-700">Custody Seq:</span>{" "}
              <span className="font-mono font-bold">
                #{receipt.custodyEvent.seq} ({receipt.custodyEvent.eventType})
              </span>
            </div>
            <div>
              <span className="text-emerald-700">Event Hash:</span>{" "}
              <span className="font-mono">
                {receipt.custodyEvent.eventHash.slice(0, 16)}…
              </span>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left column: Incoming parcel queue */}
        <div className="space-y-4 lg:col-span-7">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { key: "ALL", label: "All Incoming" },
                      { key: "CREATED", label: "Awaiting Drop-Off" },
                      { key: "AT_HUB_A", label: "Sealed at Hub A" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setStatusFilter(tab.key)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        statusFilter === tab.key
                          ? "bg-slate-900 text-white"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search tracking code..."
                    aria-label="Search tracking code"
                    className="w-44 rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-emerald-600 focus:outline-none"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void loadIncoming()}
                  >
                    Refresh
                  </Button>
                </div>
              </div>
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
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-20 animate-pulse rounded-xl bg-slate-100"
                    />
                  ))}
                </div>
              ) : !data || data.items.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
                  No incoming parcels match your filter for this hub.
                </div>
              ) : (
                <div className="space-y-3">
                  {data.items.map((parcel) => {
                    const isSelected = selectedParcel?.id === parcel.id;
                    const canCheckIn =
                      parcel.status === "CREATED" && parcel.paymentVerified;

                    return (
                      <div
                        key={parcel.id}
                        className={`rounded-xl border p-4 transition ${
                          isSelected
                            ? "border-emerald-600 bg-emerald-50/40 ring-1 ring-emerald-500"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-sm font-bold text-slate-900">
                                {parcel.trackingCode}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  parcel.status === "AT_HUB_A"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : "bg-amber-100 text-amber-800"
                                }`}
                              >
                                {parcel.status}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  parcel.paymentVerified
                                    ? "bg-blue-100 text-blue-800"
                                    : "bg-red-100 text-red-700"
                                }`}
                              >
                                {parcel.paymentVerified
                                  ? "PAYMENT VERIFIED"
                                  : "PAYMENT UNVERIFIED"}
                              </span>
                            </div>

                            <div className="mt-1.5 text-xs text-slate-600">
                              Destination:{" "}
                              <span className="font-semibold text-slate-800">
                                {parcel.destinationHub.code} (
                                {parcel.destinationHub.name},{" "}
                                {parcel.destinationHub.city})
                              </span>
                            </div>
                            <div className="mt-1 text-[11px] text-slate-500">
                              {parcel.tierRequired} · {parcel.totalWeightKg} kg ·{" "}
                              {parcel.totalVolumeLiters} L · {parcel.itemCount}{" "}
                              item(s) · {parcel.deliveryWindow}
                            </div>

                            {parcel.boundSeal && (
                              <div className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2.5 py-1 font-mono text-[11px] text-slate-800">
                                <span>Seal: {parcel.boundSeal.sealCode}</span>
                                <span className="text-emerald-700 font-semibold">
                                  ({parcel.boundSeal.status})
                                </span>
                              </div>
                            )}
                          </div>

                          <div className="flex flex-col items-end gap-2">
                            {parcel.status === "CREATED" && (
                              <Button
                                type="button"
                                size="sm"
                                disabled={!canCheckIn}
                                onClick={() => handleSelectParcel(parcel)}
                              >
                                {isSelected
                                  ? "Selected"
                                  : canCheckIn
                                    ? "Check In & Seal"
                                    : "Awaiting Payment"}
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right column: Inbound Check-In & Seal Binding form */}
        <div className="lg:col-span-5">
          <Card>
            <CardHeader>
              <div className="text-sm font-bold text-slate-900">
                Hub A Inbound Check-In &amp; Seal Binding
              </div>
              <p className="text-xs text-slate-500">
                All checks (QR HMAC signature, PostGIS geofence, payment status,
                seal uniqueness, and SHA-256 photo hash) are enforced by the
                backend.
              </p>
            </CardHeader>

            <CardContent>
              <form onSubmit={handleSubmitInbound} className="space-y-4">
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
                    htmlFor="inbound-qr"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Signed Parcel QR Payload (Optional if selected from queue)
                  </label>
                  <input
                    id="inbound-qr"
                    type="text"
                    value={parcelQrPayload}
                    onChange={(e) => setParcelQrPayload(e.target.value)}
                    placeholder="CC1:P:CC-20261211-XXXXXX:uuid:IKJ-01:sig..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-emerald-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="inbound-tracking"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Parcel Tracking Code
                  </label>
                  <input
                    id="inbound-tracking"
                    type="text"
                    value={trackingCodeInput}
                    onChange={(e) => {
                      setTrackingCodeInput(e.target.value.toUpperCase());
                      setSelectedParcel(null);
                    }}
                    placeholder="CC-20261211-AB12CD"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs uppercase focus:border-emerald-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="inbound-seal"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Tamper-Evident Physical Seal Code *
                  </label>
                  <input
                    id="inbound-seal"
                    type="text"
                    required
                    value={sealCode}
                    onChange={(e) => setSealCode(e.target.value.toUpperCase())}
                    placeholder="CC-SEAL-2026-00491"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs uppercase focus:border-emerald-600 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Each physical seal is single-use and cannot be reused across
                    parcels.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <label
                    htmlFor="seal-evidence-photo"
                    className="block text-xs font-semibold text-slate-800"
                  >
                    Sealed Parcel Evidence Photo (JPEG/PNG/WEBP, max 5MB) *
                  </label>
                  <input
                    id="seal-evidence-photo"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    capture="environment"
                    onChange={handleEvidenceFileChange}
                    disabled={uploadingEvidence}
                    className="mt-2 block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-slate-800"
                  />
                  {uploadingEvidence && (
                    <div className="mt-2 text-xs text-slate-600">
                      Computing SHA-256 &amp; uploading to private S3/MinIO…
                    </div>
                  )}
                  {(evidenceKey || pendingPhoto) && evidenceHash && (
                    <div className="mt-2 rounded-lg bg-emerald-50 p-2 text-[11px] text-emerald-900">
                      <div className="font-semibold">
                        {pendingPhoto
                          ? `Staged Locally: ${evidenceFileName}`
                          : `Verified Upload: ${evidenceFileName || evidenceKey}`}
                      </div>
                      <div className="mt-0.5 break-all font-mono text-[10px] text-emerald-800">
                        SHA-256: {evidenceHash}
                      </div>
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-800">
                      Hub Geofence Location *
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
                    <div>
                      <label
                        htmlFor="inbound-lat"
                        className="block text-[11px] text-slate-600"
                      >
                        Latitude
                      </label>
                      <input
                        id="inbound-lat"
                        type="number"
                        step="any"
                        required
                        value={latInput}
                        onChange={(e) => setLatInput(e.target.value)}
                        placeholder="6.601800"
                        className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="inbound-lng"
                        className="block text-[11px] text-slate-600"
                      >
                        Longitude
                      </label>
                      <input
                        id="inbound-lng"
                        type="number"
                        step="any"
                        required
                        value={lngInput}
                        onChange={(e) => setLngInput(e.target.value)}
                        placeholder="3.351500"
                        className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                      />
                    </div>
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

                <div>
                  <label
                    htmlFor="inbound-notes"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Inspection Notes (Optional)
                  </label>
                  <textarea
                    id="inbound-notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Packaging condition, tamper-seal alignment verified..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-emerald-600 focus:outline-none"
                  />
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  disabled={submitting || uploadingEvidence}
                >
                  {submitting
                    ? "Verifying & Binding Seal…"
                    : "Confirm Hub A Check-In & Bind Seal"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
