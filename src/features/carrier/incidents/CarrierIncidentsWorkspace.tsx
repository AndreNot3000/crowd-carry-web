"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  MapPin,
  PhoneCall,
  RefreshCw,
  Scale,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { apiFetchAuth } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { CarrierSosModal } from "./CarrierSosModal";

interface CarrierIncidentRow {
  id: string;
  category: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  status: "OPEN" | "TRIAGED" | "ESCALATED" | "RESOLVED";
  description: string;
  lat: number;
  lng: number;
  slaDeadline: string | null;
  legalSupportActivated: boolean;
  resolutionNotes: string | null;
  createdAt: string;
  resolvedAt: string | null;
  assignedAgent?: { fullName: string | null; phone: string } | null;
  parcel?: {
    id: string;
    trackingCode: string;
    pickupHub?: { code: string } | null;
    destinationHub?: { code: string } | null;
  } | null;
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-NG", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function CarrierIncidentsWorkspace() {
  const [incidents, setIncidents] = useState<CarrierIncidentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sosOpen, setSosOpen] = useState(false);

  const loadIncidents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetchAuth<{ incidents: CarrierIncidentRow[] }>(
        "/incidents/mine"
      );
      setIncidents(res.incidents || []);
    } catch (err) {
      setError(
        (err as Error).message || "Failed to load your safety & SOS history."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadIncidents();
  }, [loadIncidents]);

  return (
    <div className="space-y-6">
      {/* Prominent SOS & Harassment Protection Hero */}
      <Card className="border-rose-200 bg-gradient-to-br from-rose-50 via-white to-emerald-50/40">
        <CardContent className="flex flex-col justify-between gap-5 p-6 lg:flex-row lg:items-center">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-100 px-3 py-0.5 text-xs font-bold text-rose-900">
              <ShieldAlert className="h-3.5 w-3.5" />
              24/7 CARRIER SAFETY &amp; NON-UNION LEGAL SHIELD
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Safety Center &amp; One-Tap SOS
            </h1>
            <p className="max-w-2xl text-sm text-slate-600">
              Facing roadside harassment, illegal union-levy extortion, a hub
              dispute, or a road emergency? Trigger an instant SOS to transmit
              your live GPS and active trip details to CrowdCarry Operations
              with a guaranteed <strong>10-minute response SLA</strong>.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              size="lg"
              onClick={() => setSosOpen(true)}
              className="bg-rose-600 font-bold text-white shadow-md hover:bg-rose-700"
            >
              <ShieldAlert className="mr-2 h-5 w-5" />
              Report Incident / SOS
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadIncidents()}
            >
              <RefreshCw className="mr-1.5 h-4 w-4" />
              Refresh
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Non-Union Rights & Direct Hotlines */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-emerald-200 bg-emerald-50/40">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-emerald-900">
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
              Zero Union Affiliation Required
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-emerald-950">
              All CrowdCarry handovers occur strictly inside private contracted
              commercial hubs — never public motor parks. You are never required
              to join or pay any transport union.
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-700">
              <PhoneCall className="h-4 w-4 text-rose-600" />
              Operations Safety Hotline
            </div>
            <p className="mt-1.5 font-mono text-base font-bold text-slate-900">
              +234-800-276-9322
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              24/7 rapid response desk (&lt;10 min SOS SLA)
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-700">
              <Scale className="h-4 w-4 text-emerald-700" />
              Non-Union Legal Support Desk
            </div>
            <p className="mt-1.5 font-mono text-base font-bold text-slate-900">
              +234-700-225-3425
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Auto-activated for roadside harassment &amp; extortion reports
            </p>
          </CardContent>
        </Card>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Incident History */}
      <Card className="border-slate-200">
        <CardHeader className="border-b border-slate-100 pb-3">
          <h2 className="text-base font-semibold text-slate-900">
            My Reported Safety &amp; SOS Incidents ({incidents.length})
          </h2>
          <p className="text-xs text-slate-500">
            Every report is logged with GPS coordinates, active trip linkage,
            and immutable audit records.
          </p>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-6 text-center text-sm text-slate-500">
              Loading your incident reports…
            </div>
          ) : incidents.length === 0 ? (
            <div className="p-8 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500" />
              <p className="mt-2 text-sm font-semibold text-slate-700">
                No safety incidents reported
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Safe travels! If anything ever feels unsafe, tap the red SOS
                button on any screen.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {incidents.map((inc) => (
                <div key={inc.id} className="space-y-2 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-900">
                        #{inc.id.slice(0, 8).toUpperCase()}
                      </span>
                      <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-800">
                        {inc.category.replace(/_/g, " ")}
                      </span>
                      <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-800">
                        {inc.status}
                      </span>
                      {inc.legalSupportActivated && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                          <Scale className="h-3 w-3" />
                          Legal Support Active
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-slate-500">
                      {formatDate(inc.createdAt)}
                    </span>
                  </div>

                  <p className="text-sm text-slate-800">{inc.description}</p>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1 font-mono">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      {inc.lat.toFixed(4)}, {inc.lng.toFixed(4)}
                    </span>
                    {inc.parcel && (
                      <span className="font-mono font-semibold text-slate-700">
                        Parcel: {inc.parcel.trackingCode}
                      </span>
                    )}
                    {inc.slaDeadline && inc.status === "OPEN" && (
                      <span className="inline-flex items-center gap-1 font-medium text-amber-800">
                        <Clock className="h-3.5 w-3.5" />
                        SLA Target: {formatDate(inc.slaDeadline)}
                      </span>
                    )}
                    {inc.assignedAgent && (
                      <span className="text-emerald-800">
                        Agent: {inc.assignedAgent.fullName || inc.assignedAgent.phone}
                      </span>
                    )}
                  </div>

                  {inc.resolutionNotes && (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 px-3 py-2 text-xs text-emerald-950">
                      <strong>Resolution:</strong> {inc.resolutionNotes}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <CarrierSosModal
        open={sosOpen}
        onClose={() => setSosOpen(false)}
        onCreated={() => void loadIncidents()}
      />
    </div>
  );
}
