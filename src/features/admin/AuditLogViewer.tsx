"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FileSearch, RefreshCw, Search } from "lucide-react";
import { apiFetchAuth } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

interface AuditLogRow {
  id: string;
  actorId: string | null;
  actor: { id: string; fullName: string | null; phone: string } | null;
  action: string;
  targetType: string;
  targetId: string;
  previousState: unknown;
  newState: unknown;
  reason: string | null;
  ipAddress: string | null;
  createdAt: string;
}

interface AuditLogsResponse {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  logs: AuditLogRow[];
}

const TARGET_FILTERS = [
  "ALL",
  "SystemConfiguration",
  "User",
  "UserRole",
  "Incident",
  "Dispute",
  "Payment",
  "Payout",
  "FraudFlag",
  "Hub",
];

export function AuditLogViewer() {
  const [targetType, setTargetType] = useState("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<AuditLogsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const load = useCallback(
    async (p: number, tt: string, q: string) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          page: String(p),
          limit: "25",
          targetType: tt,
          ...(q.trim() ? { search: q.trim() } : {}),
        });
        const res = await apiFetchAuth<AuditLogsResponse>(
          `/admin/audit-logs?${params.toString()}`
        );
        setData(res);
      } catch (err) {
        setError((err as Error).message || "Failed to load audit logs.");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    void load(page, targetType, search);
  }, [load, page, targetType, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Immutable Audit Log Explorer
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            Append-only governance ledger enforced by PostgreSQL `BEFORE UPDATE
            OR DELETE / TRUNCATE` triggers.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void load(page, targetType, search)}
        >
          <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Refresh
        </Button>
      </div>

      {/* Search & Target Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {TARGET_FILTERS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setTargetType(t);
                setPage(1);
              }}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                targetType === t
                  ? "border-[#0b6e4f] bg-[#0b6e4f] text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            void load(1, targetType, search);
          }}
          className="flex items-center gap-2"
        >
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search action, targetId, reason..."
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
          />
          <Button type="submit" size="sm" variant="outline">
            <Search className="h-3.5 w-3.5" />
          </Button>
        </form>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {error}
        </div>
      )}

      <Card className="border-slate-200">
        <CardHeader className="border-b border-slate-100 pb-3">
          <div className="flex items-center justify-between text-xs font-bold text-slate-900">
            <span className="flex items-center gap-1.5">
              <FileSearch className="h-4 w-4 text-[#0b6e4f]" />
              Audit Entries ({data?.total ?? 0})
            </span>
            <span className="font-normal text-slate-500">
              Page {data?.page ?? 1} of {data?.totalPages ?? 1}
            </span>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-6 text-center text-xs text-slate-500">
              Loading immutable audit trail…
            </div>
          ) : !data || data.logs.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No audit log entries matched your query.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.logs.map((log) => {
                const expanded = expandedId === log.id;
                return (
                  <div key={log.id} className="p-4 text-xs hover:bg-slate-50/50">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-900">
                          {log.action}
                        </span>
                        <span className="font-mono text-slate-700">
                          {log.targetType} / {log.targetId.slice(0, 18)}
                        </span>
                        <span className="text-slate-500">
                          by{" "}
                          <strong>
                            {log.actor?.fullName ||
                              log.actor?.phone ||
                              "SYSTEM"}
                          </strong>
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {log.ipAddress && (
                          <span className="font-mono text-[10px] text-slate-400">
                            IP: {log.ipAddress}
                          </span>
                        )}
                        <span className="font-mono text-[11px] text-slate-500">
                          {new Date(log.createdAt).toLocaleString("en-NG")}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedId(expanded ? null : log.id)
                          }
                          className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          {expanded ? "Hide Diff" : "Inspect Diff"}
                        </button>
                      </div>
                    </div>

                    {log.reason && (
                      <p className="mt-1.5 text-slate-700">
                        <span className="font-semibold">Reason:</span>{" "}
                        {log.reason}
                      </p>
                    )}

                    {expanded && (
                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                          <div className="text-[10px] font-bold uppercase text-slate-500">
                            Previous State
                          </div>
                          <pre className="mt-1 overflow-x-auto font-mono text-[11px] text-slate-700">
                            {JSON.stringify(log.previousState, null, 2)}
                          </pre>
                        </div>
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3">
                          <div className="text-[10px] font-bold uppercase text-emerald-800">
                            New State
                          </div>
                          <pre className="mt-1 overflow-x-auto font-mono text-[11px] text-slate-900">
                            {JSON.stringify(log.newState, null, 2)}
                          </pre>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {data && data.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <span className="text-slate-500">
                Page {page} / {data.totalPages}
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= data.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
