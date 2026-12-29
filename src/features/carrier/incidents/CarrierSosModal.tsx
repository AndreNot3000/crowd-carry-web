"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  Building2,
  Car,
  CheckCircle2,
  Clock,
  LocateFixed,
  PackageX,
  PhoneCall,
  Scale,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { apiFetchAuth } from "@/lib/api-client";
import { Button } from "@/components/ui/button";

export type SosIncidentCategory =
  | "ROADSIDE_HARASSMENT"
  | "EXTORTION_DEMAND"
  | "HUB_DISPUTE"
  | "ACCIDENT"
  | "PACKAGE_ISSUE";

export interface SosSupportCard {
  headline: string;
  subheadline: string;
  slaMinutes: number;
  slaDeadline: string;
  emergencyHotline: string;
  legalAidHotline: string;
  legalSupportActivated: boolean;
  nonUnionProtectionNotice: string;
  immediateGuidance: string[];
}

export interface CreatedSosResponse {
  incident: {
    id: string;
    category: string;
    severity: string;
    status: string;
    description: string;
    lat: number;
    lng: number;
    slaDeadline: string;
    legalSupportActivated: boolean;
    parcel?: {
      id: string;
      trackingCode: string;
    } | null;
  };
  locationSource: string;
  opsBroadcastDispatched: boolean;
  supportCard: SosSupportCard;
}

const CATEGORY_OPTIONS: Array<{
  value: SosIncidentCategory;
  label: string;
  hint: string;
  urgent?: boolean;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    value: "ROADSIDE_HARASSMENT",
    label: "Roadside Harassment",
    hint: "Intimidation, touts, or unlawful stopping in transit",
    urgent: true,
    icon: ShieldAlert,
  },
  {
    value: "EXTORTION_DEMAND",
    label: "Extortion / Union Levy Demand",
    hint: "Demands to join a union or pay illegal levies",
    urgent: true,
    icon: AlertOctagon,
  },
  {
    value: "ACCIDENT",
    label: "Road Accident / Vehicle Emergency",
    hint: "Collision, injury, or unsafe breakdown",
    urgent: true,
    icon: Car,
  },
  {
    value: "HUB_DISPUTE",
    label: "Hub Dispute",
    hint: "Conflict or handover issue at a contracted hub",
    icon: Building2,
  },
  {
    value: "PACKAGE_ISSUE",
    label: "Package / Seal Issue",
    hint: "Damaged parcel, seal concern, or prohibited item alert",
    icon: PackageX,
  },
];

function formatCountdown(deadlineIso: string, nowMs: number): string {
  const diffSec = Math.max(
    0,
    Math.floor((new Date(deadlineIso).getTime() - nowMs) / 1000)
  );
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

interface CarrierSosModalProps {
  open: boolean;
  onClose: () => void;
  parcelId?: string;
  tripId?: string;
  onCreated?: (res: CreatedSosResponse) => void;
}

export function CarrierSosModal({
  open,
  onClose,
  parcelId,
  tripId,
  onCreated,
}: CarrierSosModalProps) {
  const [category, setCategory] = useState<SosIncidentCategory>(
    "ROADSIDE_HARASSMENT"
  );
  const [description, setDescription] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    null
  );
  const [gpsStatus, setGpsStatus] = useState<
    "idle" | "locating" | "locked" | "fallback"
  >("idle");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CreatedSosResponse | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const captureGps = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsStatus("fallback");
      return;
    }
    setGpsStatus("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        setGpsStatus("locked");
      },
      () => {
        setCoords(null);
        setGpsStatus("fallback");
      },
      { enableHighAccuracy: true, timeout: 7000, maximumAge: 30_000 }
    );
  }, []);

  useEffect(() => {
    if (!open) return;
    setError(null);
    captureGps();
  }, [open, captureGps]);

  useEffect(() => {
    if (!result) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [result]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = {
        category,
        ...(description.trim() ? { description: description.trim() } : {}),
        ...(coords
          ? { lat: coords.lat, lng: coords.lng, gpsFallback: false }
          : { gpsFallback: true }),
        ...(parcelId ? { parcelId } : {}),
        ...(tripId ? { tripId } : {}),
      };

      const res = await apiFetchAuth<CreatedSosResponse>("/incidents", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setResult(res);
      setNowMs(Date.now());
      onCreated?.(res);
    } catch (err) {
      setError(
        (err as Error).message ||
          "Could not dispatch SOS alert. Please retry or call the emergency hotline immediately."
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleResetAndClose() {
    setResult(null);
    setDescription("");
    setError(null);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sos-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-rose-200 bg-white shadow-2xl">
        {/* Top Emergency Header */}
        <div className="flex items-center justify-between border-b border-rose-100 bg-rose-600 px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="h-6 w-6 shrink-0" />
            <div>
              <h2 id="sos-modal-title" className="text-base font-bold">
                {result
                  ? result.supportCard.headline
                  : "Report Incident / Emergency SOS"}
              </h2>
              <p className="text-xs text-rose-100">
                {result
                  ? "Live GPS & trip context sent to Operations Desk (<10 min SLA)"
                  : "Instant alert to CrowdCarry Safety & Non-Union Legal Desk"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            aria-label="Close SOS modal"
            className="rounded-lg p-1.5 text-rose-100 transition hover:bg-rose-700 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5">
          {result ? (
            /* "We Have Your Back" Support & Non-Union Legal Protection Card */
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-700" />
                  <div>
                    <div className="text-sm font-bold text-emerald-950">
                      Operations Notified Immediately
                    </div>
                    <div className="font-mono text-xs text-emerald-800">
                      Case #{result.incident.id.slice(0, 8).toUpperCase()} •{" "}
                      {result.incident.severity}
                      {result.incident.parcel?.trackingCode
                        ? ` • ${result.incident.parcel.trackingCode}`
                        : ""}
                    </div>
                  </div>
                </div>
                <div className="rounded-xl border border-rose-200 bg-white px-3 py-2 text-right">
                  <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-rose-700">
                    <Clock className="h-3 w-3" />
                    10-Min Response SLA
                  </div>
                  <div className="font-mono text-lg font-extrabold text-rose-700">
                    {formatCountdown(result.supportCard.slaDeadline, nowMs)}
                  </div>
                </div>
              </div>

              <p className="text-sm text-slate-700">
                {result.supportCard.subheadline}
              </p>

              {/* Emergency & Legal Aid Call Buttons */}
              <div className="grid gap-3 sm:grid-cols-2">
                <a
                  href={`tel:${result.supportCard.emergencyHotline.replace(/[^+\d]/g, "")}`}
                  className="flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-rose-700"
                >
                  <PhoneCall className="h-4 w-4" />
                  Call Safety Hotline
                </a>
                <a
                  href={`tel:${result.supportCard.legalAidHotline.replace(/[^+\d]/g, "")}`}
                  className="flex items-center justify-center gap-2 rounded-xl border border-emerald-700 bg-emerald-700 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-800"
                >
                  <Scale className="h-4 w-4" />
                  Non-Union Legal Desk
                </a>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700">
                <div className="flex items-center justify-between font-mono">
                  <span>Safety Line:</span>
                  <span className="font-bold text-slate-900">
                    {result.supportCard.emergencyHotline}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between font-mono">
                  <span>Legal Aid Line:</span>
                  <span className="font-bold text-slate-900">
                    {result.supportCard.legalAidHotline}
                  </span>
                </div>
              </div>

              {/* Non-Union Legal Support Notice */}
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-emerald-900">
                  <ShieldCheck className="h-4 w-4 text-emerald-700" />
                  Non-Union Legal Protection Active
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-emerald-950">
                  {result.supportCard.nonUnionProtectionNotice}
                </p>
              </div>

              {/* Immediate Safety Guidance */}
              <div className="space-y-1.5">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Immediate Safety Guidance
                </div>
                <ul className="space-y-1.5 text-xs text-slate-700">
                  {result.supportCard.immediateGuidance.map((tip, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2"
                    >
                      <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[10px] font-bold text-slate-700">
                        {idx + 1}
                      </span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                <span>
                  GPS Logged: {result.incident.lat.toFixed(4)},{" "}
                  {result.incident.lng.toFixed(4)} ({result.locationSource})
                </span>
                <Button size="sm" onClick={handleResetAndClose}>
                  Done
                </Button>
              </div>
            </div>
          ) : (
            /* One-Tap SOS Submission Form */
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Live GPS status strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                <div className="flex items-center gap-2 text-slate-700">
                  <LocateFixed
                    className={`h-4 w-4 ${
                      gpsStatus === "locked"
                        ? "text-emerald-600"
                        : gpsStatus === "locating"
                          ? "animate-pulse text-amber-600"
                          : "text-slate-500"
                    }`}
                  />
                  {gpsStatus === "locked" && coords ? (
                    <span className="font-mono font-semibold text-emerald-800">
                      GPS Locked: {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
                    </span>
                  ) : gpsStatus === "locating" ? (
                    <span>Acquiring live browser GPS coordinates…</span>
                  ) : (
                    <span>
                      GPS unavailable — server will attach your last-known ping
                      or hub location automatically.
                    </span>
                  )}
                </div>
                {gpsStatus !== "locating" && (
                  <button
                    type="button"
                    onClick={captureGps}
                    className="font-semibold text-emerald-700 hover:underline"
                  >
                    Retry GPS
                  </button>
                )}
              </div>

              {/* Incident Category Cards */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  1. Select Incident Type
                </label>
                <div className="grid gap-2">
                  {CATEGORY_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const selected = category === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setCategory(opt.value)}
                        className={`flex items-start gap-3 rounded-xl border p-3 text-left transition ${
                          selected
                            ? "border-rose-600 bg-rose-50 ring-2 ring-rose-200"
                            : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        <Icon
                          className={`mt-0.5 h-5 w-5 shrink-0 ${
                            selected
                              ? "text-rose-700"
                              : opt.urgent
                                ? "text-rose-500"
                                : "text-slate-500"
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-slate-900">
                              {opt.label}
                            </span>
                            {opt.urgent && (
                              <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                                CRITICAL SOS
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-slate-600">
                            {opt.hint}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optional details */}
              <div>
                <label
                  htmlFor="sos-details"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
                >
                  2. Quick Details (Optional — leave blank for instant SOS)
                </label>
                <textarea
                  id="sos-details"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional landmark, plate number, or description..."
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-rose-600 focus:outline-none"
                />
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-950">
                <strong>Non-Union Guarantee:</strong> CrowdCarry activates
                immediate Operations triage (&lt;10 min SLA) and non-union legal
                support automatically. Your active trip and parcel are linked
                automatically.
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleResetAndClose}
                  disabled={submitting}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="bg-rose-600 text-white hover:bg-rose-700"
                >
                  <ShieldAlert className="mr-1.5 h-4 w-4" />
                  {submitting
                    ? "Alerting Operations Desk…"
                    : "Send Emergency SOS Now"}
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Persistent floating one-tap SOS trigger mounted in CarrierLayout so carriers
 * can summon Operations & non-union legal support from ANY dashboard screen.
 */
export function CarrierSosQuickTrigger() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full border-2 border-white bg-rose-600 px-4 py-3 text-xs font-extrabold uppercase tracking-wide text-white shadow-xl transition hover:bg-rose-700 focus:outline-none focus:ring-4 focus:ring-rose-300"
        aria-label="Report Incident or Emergency SOS"
      >
        <ShieldAlert className="h-4 w-4" />
        Report Incident / SOS
      </button>

      <CarrierSosModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
