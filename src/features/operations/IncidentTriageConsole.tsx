"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  REALTIME_SERVER_EVENTS,
  type OpsIncidentCreatedEvent,
} from "@crowdcarry/shared-types";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  MapPin,
  PhoneCall,
  Radio,
  RefreshCw,
  Scale,
  ShieldAlert,
  UserCheck,
} from "lucide-react";
import { apiFetchAuth } from "@/lib/api-client";
import {
  connectAuthenticatedRealtimeSocket,
  joinOpsRoom,
  leaveOpsRoom,
  type RealtimeSocket,
} from "@/lib/socket";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

interface OpsAgent {
  id: string;
  fullName: string | null;
  phone: string;
  roles: string[];
}

interface OpsIncidentRow {
  id: string;
  reporterId: string;
  assignedAgentId: string | null;
  parcelId: string | null;
  tripId: string | null;
  category: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  description: string;
  lat: number;
  lng: number;
  status: "OPEN" | "TRIAGED" | "ESCALATED" | "RESOLVED";
  slaDeadline: string | null;
  slaRemainingSeconds: number | null;
  slaBreached: boolean;
  slaNearBreach: boolean;
  legalSupportActivated: boolean;
  resolutionNotes: string | null;
  createdAt: string;
  resolvedAt: string | null;
  reporter?: { id: string; fullName: string | null; phone: string } | null;
  assignedAgent?: { id: string; fullName: string | null; phone: string } | null;
  parcel?: {
    id: string;
    trackingCode: string;
    status: string;
    pickupHub?: { code: string; name: string } | null;
    destinationHub?: { code: string; name: string } | null;
  } | null;
}

interface IncidentsQueueResponse {
  total: number;
  summary: {
    openCount: number;
    triagedCount: number;
    escalatedCount: number;
    resolvedCount: number;
    slaBreachedCount: number;
    slaNearBreachCount: number;
  };
  incidents: OpsIncidentRow[];
}

const FILTER_TABS = [
  { key: "ALL", label: "All Incidents" },
  { key: "OPEN", label: "Open (Un-Triaged)" },
  { key: "TRIAGED", label: "Triaged" },
  { key: "ESCALATED", label: "Legal Escalated" },
  { key: "RESOLVED", label: "Resolved" },
] as const;

const SLA_RED_THRESHOLD_SECONDS = 120; // Turns red when <= 2 minutes remain (near 10m SLA) or breached

function computeLiveSla(inc: OpsIncidentRow, nowMs: number) {
  if (!inc.slaDeadline) {
    return {
      label: "No SLA",
      remainingSec: null as number | null,
      tone: "neutral" as "red" | "amber" | "green" | "neutral",
      breached: false,
    };
  }
  if (inc.status === "RESOLVED") {
    return {
      label: "RESOLVED",
      remainingSec: 0,
      tone: "neutral" as const,
      breached: false,
    };
  }
  const diffSec = Math.floor(
    (new Date(inc.slaDeadline).getTime() - nowMs) / 1000
  );
  if (inc.status !== "OPEN") {
    return {
      label: inc.status === "ESCALATED" ? "LEGAL ESCALATED" : "TRIAGED",
      remainingSec: diffSec,
      tone: inc.status === "ESCALATED" ? ("amber" as const) : ("green" as const),
      breached: false,
    };
  }
  if (diffSec <= 0) {
    const overdueSec = Math.abs(diffSec);
    const m = Math.floor(overdueSec / 60);
    const s = overdueSec % 60;
    return {
      label: `SLA BREACHED (+${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")})`,
      remainingSec: diffSec,
      tone: "red" as const,
      breached: true,
    };
  }
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  const formatted = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")} left`;
  if (diffSec <= SLA_RED_THRESHOLD_SECONDS) {
    return {
      label: `SLA CRITICAL · ${formatted}`,
      remainingSec: diffSec,
      tone: "red" as const,
      breached: false,
    };
  }
  if (diffSec <= 240) {
    return {
      label: `SLA · ${formatted}`,
      remainingSec: diffSec,
      tone: "amber" as const,
      breached: false,
    };
  }
  return {
    label: `SLA · ${formatted}`,
    remainingSec: diffSec,
    tone: "green" as const,
    breached: false,
  };
}

export function IncidentTriageConsole() {
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [data, setData] = useState<IncidentsQueueResponse | null>(null);
  const [agents, setAgents] = useState<OpsAgent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [socketState, setSocketState] = useState<"CONNECTING" | "LIVE" | "OFFLINE">(
    "CONNECTING"
  );
  const [incomingBanner, setIncomingBanner] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [selectedAgentById, setSelectedAgentById] = useState<Record<string, string>>(
    {}
  );
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadQueue = useCallback(async (filter: string) => {
    setLoading(true);
    setError(null);
    try {
      const [queueRes, agentsRes] = await Promise.all([
        apiFetchAuth<IncidentsQueueResponse>(
          `/incidents?status=${encodeURIComponent(filter)}`
        ),
        apiFetchAuth<{ agents: OpsAgent[] }>("/incidents/agents"),
      ]);
      setData(queueRes);
      setAgents(agentsRes.agents || []);
    } catch (err) {
      setError((err as Error).message || "Failed to load incident triage queue.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadQueue(statusFilter);
  }, [loadQueue, statusFilter]);

  // 1-second live SLA countdown ticker
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Subscribe to real-time `ops:alerts` for incoming SOS incidents (<10s delivery)
  useEffect(() => {
    let cancelled = false;
    let activeSocket: RealtimeSocket | null = null;

    const connect = async () => {
      try {
        const socket = await connectAuthenticatedRealtimeSocket();
        if (cancelled) {
          socket.disconnect();
          return;
        }
        activeSocket = socket;

        const join = async () => {
          const ack = await joinOpsRoom(socket);
          if (!cancelled) setSocketState(ack.ok ? "LIVE" : "OFFLINE");
        };

        socket.on("connect", () => void join());
        socket.on("disconnect", () => {
          if (!cancelled) setSocketState("OFFLINE");
        });
        socket.on(
          REALTIME_SERVER_EVENTS.OPS_INCIDENT_CREATED,
          (ev: OpsIncidentCreatedEvent) => {
            if (cancelled) return;
            setIncomingBanner(
              `LIVE SOS RECEIVED: [${ev.severity}] ${String(ev.category).replace(/_/g, " ")} ${
                ev.reporterName ? `from ${ev.reporterName}` : ""
              } ${ev.trackingCode ? `(${ev.trackingCode})` : ""}`
            );
            void loadQueue(statusFilter);
          }
        );

        if (socket.connected) void join();
      } catch {
        if (!cancelled) setSocketState("OFFLINE");
      }
    };

    void connect();

    return () => {
      cancelled = true;
      if (activeSocket) {
        void leaveOpsRoom(activeSocket);
        activeSocket.disconnect();
      }
    };
  }, [loadQueue, statusFilter]);

  async function submitTriage(
    incidentId: string,
    payload: {
      status?: "OPEN" | "TRIAGED" | "ESCALATED" | "RESOLVED";
      assignToMe?: boolean;
      assignedAgentId?: string;
      legalSupportActivated?: boolean;
      resolutionNotes?: string;
    },
    successLabel: string
  ) {
    setBusyId(incidentId);
    setError(null);
    setSuccessMsg(null);
    try {
      await apiFetchAuth(`/incidents/${encodeURIComponent(incidentId)}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      setSuccessMsg(successLabel);
      await loadQueue(statusFilter);
    } catch (err) {
      setError((err as Error).message || "Failed to update incident triage.");
    } finally {
      setBusyId(null);
    }
  }

  const incidents = data?.incidents ?? [];

  // Count live near-breach / breached un-triaged incidents dynamically on every tick
  const liveUrgentCount = incidents.filter((inc) => {
    const sla = computeLiveSla(inc, nowMs);
    return inc.status === "OPEN" && sla.tone === "red";
  }).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Incident Triage Console (10-Min SOS SLA)
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            Real-time Carrier SOS queue (`ops:alerts`). Un-triaged incidents
            automatically turn pulsing red when approaching or breaching the
            10-minute SLA.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold ${
              socketState === "LIVE"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-amber-200 bg-amber-50 text-amber-800"
            }`}
          >
            <Radio className="h-3.5 w-3.5" />
            SOS Stream: {socketState}
          </span>
          <Link href="/operations/tracking">
            <Button size="sm" variant="outline">
              <MapPin className="mr-1.5 h-3.5 w-3.5" />
              Live Ops Map
            </Button>
          </Link>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void loadQueue(statusFilter)}
          >
            <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Live incoming SOS alert banner */}
      {incomingBanner && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-600 px-4 py-3 text-xs font-bold text-white shadow-md"
        >
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 animate-bounce" />
            <span>{incomingBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setIncomingBanner(null)}
            className="rounded-md bg-rose-700 px-2 py-0.5 text-[11px] hover:bg-rose-800"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card
          className={
            liveUrgentCount > 0
              ? "border-rose-300 bg-rose-50/70"
              : "border-slate-200"
          }
        >
          <CardContent className="p-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-rose-800">
              SLA Critical / Breached
            </div>
            <p className="mt-1.5 font-mono text-2xl font-extrabold text-rose-700">
              {liveUrgentCount}
            </p>
            <p className="mt-0.5 text-xs text-rose-800/80">
              Un-triaged &le; 2m left or breached
            </p>
          </CardContent>
        </Card>

        <Card className="border-amber-200 bg-amber-50/40">
          <CardContent className="p-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-amber-800">
              Open (Un-Triaged)
            </div>
            <p className="mt-1.5 font-mono text-2xl font-extrabold text-amber-950">
              {data?.summary.openCount ?? 0}
            </p>
            <p className="mt-0.5 text-xs text-amber-900/80">
              Awaiting agent assignment
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Triaged &amp; Legal Escalated
            </div>
            <p className="mt-1.5 font-mono text-2xl font-extrabold text-slate-900">
              {(data?.summary.triagedCount ?? 0) +
                (data?.summary.escalatedCount ?? 0)}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {data?.summary.escalatedCount ?? 0} with non-union legal desk
            </p>
          </CardContent>
        </Card>

        <Card className="border-emerald-200 bg-emerald-50/40">
          <CardContent className="p-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
              Resolved Cases
            </div>
            <p className="mt-1.5 font-mono text-2xl font-extrabold text-emerald-950">
              {data?.summary.resolvedCount ?? 0}
            </p>
            <p className="mt-0.5 text-xs text-emerald-800/80">
              Closed with immutable AuditLog
            </p>
          </CardContent>
        </Card>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatusFilter(tab.key)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              statusFilter === tab.key
                ? "border-[#0b6e4f] bg-[#0b6e4f] text-white"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Incident Queue Cards */}
      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-slate-100" />
      ) : incidents.length === 0 ? (
        <Card className="border-slate-200">
          <CardContent className="p-8 text-center">
            <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500" />
            <p className="mt-2 text-sm font-semibold text-slate-700">
              No incidents matching this filter
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Listening live on <span className="font-mono">ops:alerts</span>{" "}
              for incoming Carrier SOS alerts.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {incidents.map((inc) => {
            const sla = computeLiveSla(inc, nowMs);
            const busy = busyId === inc.id;
            const isResolved = inc.status === "RESOLVED";
            const chosenAgent =
              selectedAgentById[inc.id] ?? inc.assignedAgentId ?? "";
            const notes = notesById[inc.id] ?? inc.resolutionNotes ?? "";

            return (
              <Card
                key={inc.id}
                className={
                  sla.tone === "red"
                    ? "border-2 border-rose-500 bg-rose-50/30 shadow-md"
                    : "border-slate-200"
                }
              >
                <CardHeader className="border-b border-slate-100 pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-900">
                        #{inc.id.slice(0, 8).toUpperCase()}
                      </span>
                      <span className="rounded-full border border-rose-200 bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-900">
                        {inc.severity} · {inc.category.replace(/_/g, " ")}
                      </span>
                      <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-800">
                        {inc.status}
                      </span>
                      {inc.legalSupportActivated && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                          <Scale className="h-3 w-3" />
                          Non-Union Legal Support Active
                        </span>
                      )}
                    </div>

                    {/* Live 10-Min SLA Countdown Badge */}
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-extrabold ${
                        sla.tone === "red"
                          ? "animate-pulse border-rose-600 bg-rose-600 text-white"
                          : sla.tone === "amber"
                            ? "border-amber-300 bg-amber-100 text-amber-950"
                            : sla.tone === "green"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                              : "border-slate-200 bg-slate-100 text-slate-700"
                      }`}
                    >
                      {sla.tone === "red" ? (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      ) : (
                        <Clock className="h-3.5 w-3.5" />
                      )}
                      {sla.label}
                    </span>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 p-5">
                  <div className="grid gap-3 text-xs text-slate-600 sm:grid-cols-3">
                    <div>
                      <span className="font-semibold text-slate-900">
                        Reporter:{" "}
                      </span>
                      {inc.reporter?.fullName || "Carrier"} (
                      <a
                        href={`tel:${inc.reporter?.phone || ""}`}
                        className="font-mono font-semibold text-emerald-700 hover:underline"
                      >
                        {inc.reporter?.phone || "—"}
                      </a>
                      )
                    </div>
                    <div>
                      <span className="font-semibold text-slate-900">
                        GPS Coordinates:{" "}
                      </span>
                      <span className="font-mono">
                        {inc.lat.toFixed(5)}, {inc.lng.toFixed(5)}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-900">
                        Linked Parcel:{" "}
                      </span>
                      <span className="font-mono font-semibold text-slate-900">
                        {inc.parcel?.trackingCode || "Unlinked"}
                      </span>
                      {inc.parcel?.pickupHub && inc.parcel?.destinationHub && (
                        <span>
                          {" "}
                          ({inc.parcel.pickupHub.code} →{" "}
                          {inc.parcel.destinationHub.code})
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900">
                    {inc.description}
                  </div>

                  {!isResolved ? (
                    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
                      {/* Agent Assignment & Quick Escalation Row */}
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          disabled={busy}
                          onClick={() =>
                            void submitTriage(
                              inc.id,
                              { assignToMe: true, status: "TRIAGED" },
                              `Incident #${inc.id.slice(0, 8).toUpperCase()} claimed and marked TRIAGED.`
                            )
                          }
                        >
                          <UserCheck className="mr-1.5 h-3.5 w-3.5" />
                          Assign to Me &amp; Triage
                        </Button>

                        {agents.length > 0 && (
                          <div className="flex items-center gap-1.5">
                            <select
                              value={chosenAgent}
                              onChange={(e) =>
                                setSelectedAgentById((prev) => ({
                                  ...prev,
                                  [inc.id]: e.target.value,
                                }))
                              }
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                            >
                              <option value="">Assign specific agent…</option>
                              {agents.map((a) => (
                                <option key={a.id} value={a.id}>
                                  {a.fullName || a.phone}
                                </option>
                              ))}
                            </select>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy || !chosenAgent}
                              onClick={() =>
                                void submitTriage(
                                  inc.id,
                                  {
                                    assignedAgentId: chosenAgent,
                                    status:
                                      inc.status === "OPEN"
                                        ? "TRIAGED"
                                        : inc.status,
                                  },
                                  `Assigned agent to incident #${inc.id.slice(0, 8).toUpperCase()}.`
                                )
                              }
                            >
                              Assign
                            </Button>
                          </div>
                        )}

                        {inc.status !== "ESCALATED" && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            className="border-rose-300 text-rose-800 hover:bg-rose-50"
                            onClick={() =>
                              void submitTriage(
                                inc.id,
                                {
                                  status: "ESCALATED",
                                  legalSupportActivated: true,
                                  resolutionNotes:
                                    notes.trim() ||
                                    "Escalated to CrowdCarry Non-Union Legal Support Desk.",
                                },
                                `Incident #${inc.id.slice(0, 8).toUpperCase()} escalated to Legal Support Desk.`
                              )
                            }
                          >
                            <Scale className="mr-1.5 h-3.5 w-3.5" />
                            Escalate to Legal Desk
                          </Button>
                        )}

                        {inc.reporter?.phone && (
                          <a
                            href={`tel:${inc.reporter.phone}`}
                            className="ml-auto inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                          >
                            <PhoneCall className="h-3.5 w-3.5" />
                            Call Reporter
                          </a>
                        )}
                      </div>

                      {/* Resolution Notes & Close */}
                      <div className="space-y-2 border-t border-slate-100 pt-3">
                        <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                          Triage &amp; Resolution Notes (Required min 5 chars to resolve)
                        </label>
                        <textarea
                          rows={2}
                          value={notes}
                          onChange={(e) =>
                            setNotesById((prev) => ({
                              ...prev,
                              [inc.id]: e.target.value,
                            }))
                          }
                          placeholder="Record carrier callback verification, safety outcome, and legal escalation reference..."
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                        />
                        <div className="flex justify-end">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy || notes.trim().length < 5}
                            className="border-emerald-600 text-emerald-800 hover:bg-emerald-50"
                            onClick={() =>
                              void submitTriage(
                                inc.id,
                                {
                                  status: "RESOLVED",
                                  resolutionNotes: notes.trim(),
                                },
                                `Incident #${inc.id.slice(0, 8).toUpperCase()} marked RESOLVED and logged to AuditLog.`
                              )
                            }
                          >
                            <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                            Mark Resolved
                          </Button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 text-xs text-emerald-950">
                      <span className="font-semibold">
                        Resolved ({inc.resolvedAt ? new Date(inc.resolvedAt).toLocaleString("en-NG") : "—"}
                        {inc.assignedAgent
                          ? ` · Agent: ${inc.assignedAgent.fullName || inc.assignedAgent.phone}`
                          : ""}
                        ):{" "}
                      </span>
                      {inc.resolutionNotes || "—"}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
