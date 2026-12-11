"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  clearConfirmedOfflineScans,
  isBrowserOnline,
  listOfflineScans,
  OFFLINE_QUEUE_EVENT,
  OFFLINE_STATUS_LABELS,
  promoteSavedScansToWaiting,
  removeOfflineScan,
  retryRejectedOfflineScan,
  syncOfflineScanQueue,
  type OfflineScanRecord,
  type OfflineSyncStatus,
  type SyncRunSummary,
} from "@/lib/offline-queue";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

const STATUS_BADGE_STYLES: Record<OfflineSyncStatus, string> = {
  SAVED_LOCALLY: "bg-slate-200 text-slate-800",
  WAITING_TO_SYNC: "bg-amber-100 text-amber-900",
  SYNCHRONIZING: "bg-blue-100 text-blue-800 animate-pulse",
  CONFIRMED: "bg-emerald-100 text-emerald-800",
  REJECTED: "bg-red-100 text-red-800",
};

interface OfflineSyncPanelProps {
  compact?: boolean;
  onSyncComplete?: (summary: SyncRunSummary) => void;
}

export function OfflineSyncPanel({
  compact = false,
  onSyncComplete,
}: OfflineSyncPanelProps) {
  const [online, setOnline] = useState<boolean>(true);
  const [records, setRecords] = useState<OfflineScanRecord[]>([]);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [lastSummary, setLastSummary] = useState<SyncRunSummary | null>(null);
  const [expanded, setExpanded] = useState<boolean>(!compact);

  const refreshRecords = useCallback(async () => {
    try {
      const list = await listOfflineScans();
      setRecords(list);
    } catch {
      // ignore IndexedDB errors in restricted contexts
    }
  }, []);

  const handleSyncNow = useCallback(async () => {
    setSyncing(true);
    try {
      const summary = await syncOfflineScanQueue();
      setLastSummary(summary);
      await refreshRecords();
      if (onSyncComplete) {
        onSyncComplete(summary);
      }
    } finally {
      setSyncing(false);
    }
  }, [onSyncComplete, refreshRecords]);

  useEffect(() => {
    setOnline(isBrowserOnline());
    void refreshRecords();

    const onOnline = () => {
      setOnline(true);
      void (async () => {
        await promoteSavedScansToWaiting();
        await handleSyncNow();
      })();
    };
    const onOffline = () => {
      setOnline(false);
      void refreshRecords();
    };
    const onQueueEvent = () => {
      void refreshRecords();
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener(OFFLINE_QUEUE_EVENT, onQueueEvent);

    // If browser starts online with waiting items already persisted, auto-sync once
    if (isBrowserOnline()) {
      void (async () => {
        const existing = await listOfflineScans().catch(() => []);
        if (
          existing.some(
            (r) =>
              r.status === "SAVED_LOCALLY" || r.status === "WAITING_TO_SYNC"
          )
        ) {
          await promoteSavedScansToWaiting();
          await handleSyncNow();
        }
      })();
    }

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener(OFFLINE_QUEUE_EVENT, onQueueEvent);
    };
  }, [handleSyncNow, refreshRecords]);

  const pendingCount = records.filter(
    (r) =>
      r.status === "SAVED_LOCALLY" ||
      r.status === "WAITING_TO_SYNC" ||
      r.status === "SYNCHRONIZING"
  ).length;
  const rejectedCount = records.filter((r) => r.status === "REJECTED").length;
  const confirmedCount = records.filter((r) => r.status === "CONFIRMED").length;

  const handleClearConfirmed = async () => {
    await clearConfirmedOfflineScans();
    await refreshRecords();
  };

  const handleRetry = async (idempotencyKey: string) => {
    setSyncing(true);
    try {
      const summary = await retryRejectedOfflineScan(idempotencyKey);
      if (summary) setLastSummary(summary);
      await refreshRecords();
    } finally {
      setSyncing(false);
    }
  };

  const handleRemove = async (idempotencyKey: string) => {
    await removeOfflineScan(idempotencyKey);
    await refreshRecords();
  };

  return (
    <div className="space-y-3">
      {lastSummary?.authRequired && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-950"
        >
          <span>
            <strong>Session expired:</strong> Your locally saved scans are
            safely preserved in IndexedDB. Sign in again to resume
            synchronization.
          </span>
          <Link
            href="/login"
            className="font-bold text-emerald-800 underline hover:text-emerald-950"
          >
            Sign In →
          </Link>
        </div>
      )}

      {/* Persistent status strip */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs ${
          !online
            ? "border-amber-300 bg-amber-50 text-amber-950"
            : rejectedCount > 0
              ? "border-red-300 bg-red-50 text-red-950"
              : pendingCount > 0
                ? "border-blue-200 bg-blue-50 text-blue-950"
                : "border-slate-200 bg-white text-slate-800"
        }`}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              online
                ? "bg-emerald-100 text-emerald-800"
                : "bg-amber-200 text-amber-950"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                online ? "bg-emerald-500" : "bg-amber-600"
              }`}
            />
            {online ? "Online" : "Offline — Queueing Locally"}
          </span>

          <span className="font-semibold">
            Offline Scan Queue: {pendingCount} pending · {confirmedCount}{" "}
            confirmed · {rejectedCount} rejected
          </span>

          {lastSummary && lastSummary.attempted > 0 && (
            <span className="text-[11px] text-slate-600">
              (Last sync: {lastSummary.confirmed} confirmed
              {lastSummary.replayed > 0
                ? `, ${lastSummary.replayed} replayed`
                : ""}
              {lastSummary.rejected > 0
                ? `, ${lastSummary.rejected} rejected`
                : ""}
              )
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!online || syncing || pendingCount === 0}
            onClick={() => void handleSyncNow()}
          >
            {syncing ? "Synchronizing…" : "Sync Now"}
          </Button>

          {confirmedCount > 0 && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void handleClearConfirmed()}
            >
              Clear Confirmed
            </Button>
          )}

          {compact ? (
            <>
              {records.length > 0 && (
                <button
                  type="button"
                  onClick={() => setExpanded((prev) => !prev)}
                  className="text-xs font-semibold text-slate-700 underline hover:text-slate-950"
                >
                  {expanded ? "Hide Queue" : `Inspect (${records.length})`}
                </button>
              )}
              <Link
                href="/hub/offline-queue"
                className="text-xs font-semibold text-emerald-700 hover:underline"
              >
                Full Queue →
              </Link>
            </>
          ) : null}
        </div>
      </div>

      {/* Queue list */}
      {expanded && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-slate-900">
                  IndexedDB Offline Hub Operations Queue
                </div>
                <p className="text-xs text-slate-500">
                  Queued inbound check-ins and handovers persist safely in
                  browser IndexedDB with UUID idempotency keys and synchronize
                  automatically when connectivity returns.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => void handleSyncNow()}
                disabled={!online || syncing || pendingCount === 0}
              >
                {syncing ? "Synchronizing…" : "Sync Now"}
              </Button>
            </div>
          </CardHeader>

          <CardContent>
            {records.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                No locally queued hub scans. When offline or during network
                drops, inbound check-ins and handovers are automatically stored
                here.
              </div>
            ) : (
              <div className="space-y-3">
                {records.map((item) => (
                  <div
                    key={item.idempotencyKey}
                    className={`rounded-xl border p-3.5 text-xs ${
                      item.status === "REJECTED"
                        ? "border-red-200 bg-red-50/50"
                        : item.status === "CONFIRMED"
                          ? "border-emerald-200 bg-emerald-50/40"
                          : "border-slate-200 bg-white"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                            {item.scanType}
                          </span>
                          <span className="font-bold text-slate-900">
                            {item.summaryLabel}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${STATUS_BADGE_STYLES[item.status]}`}
                          >
                            {OFFLINE_STATUS_LABELS[item.status]}
                          </span>
                          {item.idempotentReplay && (
                            <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-800">
                              Idempotent Replay
                            </span>
                          )}
                        </div>

                        <div className="font-mono text-[10px] text-slate-500">
                          Key: {item.idempotencyKey} · Queued:{" "}
                          {new Date(item.queuedAt).toLocaleString()} · Attempts:{" "}
                          {item.attempts}
                          {item.pendingPhoto
                            ? ` · Photo staged locally (${item.pendingPhoto.fileName})`
                            : ""}
                        </div>

                        {item.status === "REJECTED" && item.errorMessage && (
                          <div
                            role="alert"
                            className="mt-1.5 rounded-lg border border-red-200 bg-red-100/70 px-2.5 py-1.5 text-[11px] text-red-900"
                          >
                            <strong>
                              Rejected ({item.httpStatus || item.errorCode || "Conflict"}):
                            </strong>{" "}
                            {item.errorMessage}
                          </div>
                        )}

                        {item.status === "CONFIRMED" &&
                          item.serverResult?.custodyEvent && (
                            <div className="mt-1 font-mono text-[11px] text-emerald-800">
                              Confirmed: Custody #
                              {item.serverResult.custodyEvent.seq} (
                              {item.serverResult.custodyEvent.eventType}) · Hash{" "}
                              {String(
                                item.serverResult.custodyEvent.eventHash || ""
                              ).slice(0, 14)}
                              …
                            </div>
                          )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        {item.status === "REJECTED" && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={!online || syncing}
                            onClick={() => void handleRetry(item.idempotencyKey)}
                          >
                            Retry
                          </Button>
                        )}
                        {item.status !== "SYNCHRONIZING" && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => void handleRemove(item.idempotencyKey)}
                          >
                            Dismiss
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
