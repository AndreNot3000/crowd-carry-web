"use client";

import {
  Building2,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  Hash,
  Lock,
  MapPin,
  Printer,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  User,
} from "lucide-react";
import Link from "next/link";
import React, { useCallback, useEffect, useState } from "react";
import { apiFetchAuth } from "@/lib/api-client";

export interface CustodyTimelineEvent {
  id: string;
  parcelId?: string;
  seq: number;
  eventType: string;
  fromStatus: string | null;
  toStatus: string;
  actorId?: string;
  actorName?: string;
  actorRole: string;
  hubId?: string | null;
  hub?: {
    id: string;
    code: string;
    name: string;
    city?: string;
  } | null;
  deviceId?: string | null;
  lat: number;
  lng: number;
  sealCode?: string | null;
  evidenceHash?: string | null;
  hasEvidencePhoto?: boolean;
  prevHash: string;
  eventHash: string;
  notes: string;
  occurredAt: string;
}

export interface CustodyVerificationSummary {
  valid: boolean;
  brokenAtSeq: number | null;
  eventCount: number;
  genesisHash: string;
  headHash: string | null;
  verifiedAt: string;
  eventChecks?: Array<{
    seq: number;
    eventType: string;
    prevHashMatches: boolean;
    eventHashMatches: boolean;
    valid: boolean;
    storedPrevHash: string;
    storedEventHash: string;
    recomputedEventHash: string;
  }>;
}

export interface CustodyTimelinePayload {
  parcel: {
    id: string;
    trackingCode: string;
    status: string;
    pickupHub?: { id: string; code: string; name: string; city?: string };
    destinationHub?: { id: string; code: string; name: string; city?: string };
    createdAt?: string;
    deliveredAt?: string | null;
  };
  verification: CustodyVerificationSummary;
  events: CustodyTimelineEvent[];
  legalDisclaimer?: string;
}

function shortHash(h: string | null | undefined): string {
  if (!h) return "—";
  if (h.length <= 18) return h;
  return `${h.slice(0, 10)}…${h.slice(-8)}`;
}

export interface CustodyTimelineProps {
  /** Parcel UUID for authenticated API mode (`GET /custody/:parcelId`). */
  parcelId?: string;
  /** Optional preloaded timeline data (used in Receiver Portal mode). */
  initialData?: CustodyTimelinePayload | null;
  /** Compact embedded mode inside ParcelDetailsView vs full printable evidence mode. */
  compact?: boolean;
  /** Optional href to open the full printable evidence page. */
  legalViewHref?: string;
}

export function CustodyTimeline({
  parcelId,
  initialData = null,
  compact = false,
  legalViewHref,
}: CustodyTimelineProps) {
  const [data, setData] = useState<CustodyTimelinePayload | null>(initialData);
  const [loading, setLoading] = useState<boolean>(Boolean(parcelId && !initialData));
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showFullHashes, setShowFullHashes] = useState(!compact);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (initialData) {
      setData(initialData);
    }
  }, [initialData]);

  const loadTimeline = useCallback(async () => {
    if (!parcelId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetchAuth<CustodyTimelinePayload>(
        `/custody/${encodeURIComponent(parcelId)}`
      );
      setData(res);
    } catch (err) {
      setError((err as Error).message || "Failed to load custody timeline.");
    } finally {
      setLoading(false);
    }
  }, [parcelId]);

  useEffect(() => {
    if (parcelId && !initialData) {
      void loadTimeline();
    }
  }, [parcelId, initialData, loadTimeline]);

  const handleVerifyChain = async () => {
    if (!parcelId) return;
    setVerifying(true);
    setError(null);
    try {
      const res = await apiFetchAuth<
        CustodyVerificationSummary & {
          trackingCode: string;
          status: string;
        }
      >(`/custody/${encodeURIComponent(parcelId)}/verify`);
      setData((prev) =>
        prev
          ? {
              ...prev,
              verification: {
                valid: res.valid,
                brokenAtSeq: res.brokenAtSeq,
                eventCount: res.eventCount,
                genesisHash: res.genesisHash,
                headHash: res.headHash,
                verifiedAt: res.verifiedAt,
                eventChecks: res.eventChecks,
              },
            }
          : prev
      );
    } catch (err) {
      setError((err as Error).message || "Cryptographic verification failed.");
    } finally {
      setVerifying(false);
    }
  };

  const handleDownloadJson = () => {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `crowdcarry-custody-${data.parcel.trackingCode}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    setShowFullHashes(true);
    setTimeout(() => {
      window.print();
    }, 80);
  };

  const copyText = (id: string, value: string) => {
    navigator.clipboard?.writeText(value);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  if (loading && !data) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs text-slate-500">
        Loading append-only SHA-256 chain of custody...
      </div>
    );
  }

  if (error && !data) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900"
      >
        {error}
      </div>
    );
  }

  if (!data) return null;

  const { parcel, verification, events, legalDisclaimer } = data;
  const checkBySeq = new Map(
    (verification.eventChecks || []).map((c) => [c.seq, c])
  );

  return (
    <div className="space-y-4">
      {/* Formal Printable Legal Evidence Header */}
      {!compact && (
        <div className="rounded-2xl border border-slate-300 bg-white p-5 shadow-sm print:border-slate-900 print:shadow-none">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-[#0b6e4f]">
                CrowdCarry — Cryptographic Chain of Custody Evidence Record
              </div>
              <h1 className="mt-1 font-mono text-2xl font-black text-slate-900">
                {parcel.trackingCode}
              </h1>
              <p className="mt-1 text-xs text-slate-600">
                Parcel ID: <span className="font-mono">{parcel.id}</span> · Current
                Status: <strong>{parcel.status}</strong>
              </p>
              {parcel.pickupHub && parcel.destinationHub && (
                <p className="mt-0.5 text-xs text-slate-600">
                  Corridor: <strong>{parcel.pickupHub.code}</strong> (
                  {parcel.pickupHub.name}) →{" "}
                  <strong>{parcel.destinationHub.code}</strong> (
                  {parcel.destinationHub.name})
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 print:hidden">
              {parcelId && (
                <button
                  type="button"
                  disabled={verifying}
                  onClick={() => void handleVerifyChain()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b6e4f] px-3 py-2 text-xs font-bold text-white hover:bg-[#095a40] disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${verifying ? "animate-spin" : ""}`}
                  />
                  {verifying ? "Verifying SHA-256..." : "Verify Full Chain"}
                </button>
              )}
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
              >
                <Printer className="h-3.5 w-3.5" />
                Print / Save PDF
              </button>
              <button
                type="button"
                onClick={handleDownloadJson}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Export JSON
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 text-[11px] sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-slate-500">Genesis Anchor</div>
              <div className="mt-0.5 break-all font-mono font-semibold text-slate-800">
                {verification.genesisHash}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-slate-500">Latest Head Hash</div>
              <div className="mt-0.5 break-all font-mono font-semibold text-slate-800">
                {verification.headHash || "—"}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-slate-500">Verified At (UTC)</div>
              <div className="mt-0.5 font-mono font-semibold text-slate-800">
                {new Date(verification.verifiedAt).toISOString()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Verification Status Banner */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs ${
          verification.valid
            ? "border-emerald-200 bg-emerald-50 text-emerald-950"
            : "border-rose-300 bg-rose-50 text-rose-950"
        }`}
      >
        <div className="flex items-start gap-2.5">
          {verification.valid ? (
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#0b6e4f]" />
          ) : (
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          )}
          <div>
            <div className="font-bold">
              {verification.valid
                ? `SHA-256 Custody Chain Verified (${verification.eventCount} immutable event${verification.eventCount === 1 ? "" : "s"})`
                : `INTEGRITY FAILURE — Chain broken at sequence #${verification.brokenAtSeq}`}
            </div>
            <div className="mt-0.5 text-[11px] opacity-85">
              Recomputed sequentially from{" "}
              <span className="font-mono">{shortHash(verification.genesisHash)}</span>{" "}
              to{" "}
              <span className="font-mono">{shortHash(verification.headHash)}</span>{" "}
              · Checked {new Date(verification.verifiedAt).toLocaleString("en-NG")}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => setShowFullHashes((v) => !v)}
            className="rounded-lg border border-current/20 bg-white/80 px-2.5 py-1 text-[11px] font-semibold hover:bg-white"
          >
            {showFullHashes ? "Compact Hashes" : "Show Full SHA-256"}
          </button>
          {compact && parcelId && (
            <button
              type="button"
              disabled={verifying}
              onClick={() => void handleVerifyChain()}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-bold text-[#0b6e4f] hover:bg-emerald-100 disabled:opacity-60"
            >
              <RefreshCw className={`h-3 w-3 ${verifying ? "animate-spin" : ""}`} />
              Re-Verify
            </button>
          )}
          {compact && legalViewHref && (
            <Link
              href={legalViewHref}
              className="inline-flex items-center gap-1 rounded-lg bg-[#0b6e4f] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#095a40]"
            >
              <Printer className="h-3 w-3" />
              Legal / PDF View
              <ExternalLink className="h-3 w-3" />
            </Link>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900"
        >
          {error}
        </div>
      )}

      {/* Event Timeline */}
      {events.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs text-slate-500">
          No custody events recorded yet.
        </div>
      ) : (
        <ol className="relative space-y-4 border-l-2 border-emerald-200 pl-5">
          {events.map((ev) => {
            const check = checkBySeq.get(ev.seq);
            const eventValid = check ? check.valid : verification.valid;

            return (
              <li
                key={ev.id}
                className="relative rounded-2xl border border-slate-200 bg-white p-4 text-xs shadow-sm break-inside-avoid print:border-slate-400 print:shadow-none"
              >
                <span
                  className={`absolute -left-[27px] top-4 flex h-3.5 w-3.5 items-center justify-center rounded-full ring-4 ring-white ${
                    eventValid ? "bg-[#0b6e4f]" : "bg-rose-600"
                  }`}
                />

                {/* Event Header */}
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                      #{ev.seq}
                    </span>
                    <span className="font-bold text-slate-900">{ev.eventType}</span>
                    <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                      {ev.fromStatus ? `${ev.fromStatus} → ${ev.toStatus}` : ev.toStatus}
                    </span>
                    {check && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          check.valid
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {check.valid ? "HASH OK" : "HASH MISMATCH"}
                      </span>
                    )}
                  </div>
                  <div className="text-right text-[11px] text-slate-500">
                    <div>{new Date(ev.occurredAt).toLocaleString("en-NG")}</div>
                    <div className="font-mono text-[10px] text-slate-400">
                      {ev.occurredAt}
                    </div>
                  </div>
                </div>

                {/* Notes */}
                {ev.notes && (
                  <p className="mt-2 text-xs text-slate-700">{ev.notes}</p>
                )}

                {/* Actor, Hub, GPS, Seal & Evidence Metadata Grid */}
                <div className="mt-3 grid grid-cols-1 gap-2 rounded-xl border border-slate-100 bg-slate-50/80 p-3 text-[11px] sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <div className="flex items-center gap-1 text-slate-500">
                      <User className="h-3 w-3" /> Actor &amp; Role
                    </div>
                    <div className="mt-0.5 font-semibold text-slate-900">
                      {ev.actorName || ev.actorRole}
                    </div>
                    <div className="font-mono text-[10px] text-slate-500">
                      {ev.actorRole}
                      {ev.deviceId ? ` · ${ev.deviceId}` : ""}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center gap-1 text-slate-500">
                      <Building2 className="h-3 w-3" /> Hub Location
                    </div>
                    <div className="mt-0.5 font-semibold text-slate-900">
                      {ev.hub ? `${ev.hub.code} · ${ev.hub.name}` : "In-Transit / Field"}
                    </div>
                    {ev.hub?.city && (
                      <div className="text-[10px] text-slate-500">{ev.hub.city}</div>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center gap-1 text-slate-500">
                      <MapPin className="h-3 w-3" /> GPS Coordinates
                    </div>
                    <div className="mt-0.5 font-mono font-semibold text-slate-900">
                      {Number(ev.lat).toFixed(5)}, {Number(ev.lng).toFixed(5)}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center gap-1 text-slate-500">
                      <Lock className="h-3 w-3" /> Seal &amp; Evidence
                    </div>
                    <div className="mt-0.5 font-mono font-semibold text-slate-900">
                      {ev.sealCode ? `Seal: ${ev.sealCode}` : "No seal at step"}
                    </div>
                    {ev.evidenceHash && (
                      <div className="mt-0.5 flex items-center gap-1 font-mono text-[10px] text-emerald-800">
                        <FileCheck2 className="h-3 w-3 shrink-0" />
                        <span className="break-all">
                          Photo SHA-256:{" "}
                          {showFullHashes
                            ? ev.evidenceHash
                            : shortHash(ev.evidenceHash)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Cryptographic Hash Chain Link: prevHash -> eventHash */}
                <div className="mt-3 rounded-xl border border-slate-200 bg-slate-950 p-2.5 font-mono text-[10px] text-slate-200 print:border-slate-300 print:bg-slate-50 print:text-slate-900">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-slate-400 print:text-slate-600">
                      <Hash className="h-3 w-3 text-emerald-400 print:text-emerald-700" />
                      <span>prevHash → eventHash</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(ev.id, ev.eventHash)}
                      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-slate-300 hover:bg-slate-800 print:hidden"
                    >
                      <Copy className="h-3 w-3" />
                      {copiedId === ev.id ? "Copied" : "Copy Hash"}
                    </button>
                  </div>
                  <div className="mt-1.5 flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
                    <span className="break-all text-slate-400 print:text-slate-700">
                      {showFullHashes ? ev.prevHash : shortHash(ev.prevHash)}
                    </span>
                    <span className="font-bold text-emerald-400 print:text-emerald-700">
                      →
                    </span>
                    <span className="break-all font-semibold text-emerald-300 print:text-slate-900">
                      {showFullHashes ? ev.eventHash : shortHash(ev.eventHash)}
                    </span>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {/* Honest PRD Tamper-Evidence Disclaimer */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] text-slate-600">
        <strong>Application-Generated Evidence Record (Not Independently Notarized):</strong>{" "}
        {legalDisclaimer ||
          "Cryptographic SHA-256 hash-chaining and append-only database triggers make tampering and post-hoc record modification detectable; digital records do not physically prevent package tampering."}
      </div>
    </div>
  );
}
