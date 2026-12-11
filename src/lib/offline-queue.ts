"use client";

import { useSessionStore } from "@/stores/session.store";
import { apiFetchAuth } from "./api-client";
import { uploadFileViaPresign } from "./upload-client";

const DB_NAME = "crowdcarry_hub_offline_v1";
const DB_VERSION = 2;
const STORE_NAME = "scan_queue";
const STALE_SYNCING_MS = 60_000;

export const OFFLINE_QUEUE_EVENT = "crowdcarry:offline-queue-updated";

export type OfflineSyncStatus =
  | "SAVED_LOCALLY"
  | "WAITING_TO_SYNC"
  | "SYNCHRONIZING"
  | "CONFIRMED"
  | "REJECTED";

export const OFFLINE_STATUS_LABELS: Record<OfflineSyncStatus, string> = {
  SAVED_LOCALLY: "Saved locally",
  WAITING_TO_SYNC: "Waiting to synchronize",
  SYNCHRONIZING: "Synchronizing",
  CONFIRMED: "Confirmed by server",
  REJECTED: "Rejected by server",
};

export type OfflineScanKind = "INBOUND" | "HANDOVER";

export interface PendingEvidenceBlob {
  blob: Blob;
  fileName: string;
  mimeType: string;
  purpose: "SEAL_EVIDENCE" | "HANDOVER_EVIDENCE";
  sha256Hash: string;
}

export interface OfflineScanRecord {
  idempotencyKey: string;
  operatorUserId: string;
  scanType: OfflineScanKind;
  summaryLabel: string;
  status: OfflineSyncStatus;
  queuedAt: string;
  updatedAt: string;
  payload: Record<string, any>;
  pendingPhoto?: PendingEvidenceBlob | null;
  attempts: number;
  idempotentReplay?: boolean;
  httpStatus?: number;
  errorCode?: string;
  errorMessage?: string;
  serverResult?: any;
}

interface SyncBatchResponse {
  hub: { id: string; code: string; name: string };
  syncedAt: string;
  total: number;
  confirmedCount: number;
  replayedCount: number;
  rejectedCount: number;
  results: Array<{
    idempotencyKey: string;
    scanType: OfflineScanKind;
    status: "CONFIRMED" | "REJECTED";
    idempotentReplay: boolean;
    httpStatus: number;
    errorCode?: string;
    errorMessage?: string;
    result?: any;
  }>;
}

export interface SyncRunSummary {
  attempted: number;
  confirmed: number;
  replayed: number;
  rejected: number;
  deferredOffline: boolean;
  authRequired: boolean;
}

let activeSyncPromise: Promise<SyncRunSummary> | null = null;

function getCurrentOperatorUserId(): string | null {
  try {
    return useSessionStore.getState().userId || null;
  } catch {
    return null;
  }
}

export function isOfflineStorageSupported(): boolean {
  return typeof window !== "undefined" && typeof indexedDB !== "undefined";
}

export function isBrowserOnline(): boolean {
  if (typeof navigator === "undefined") return true;
  return navigator.onLine !== false;
}

export function isLikelyNetworkError(err: unknown): boolean {
  if (!isBrowserOnline()) return true;
  if (err instanceof TypeError) return true;
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    return (
      msg.includes("failed to fetch") ||
      msg.includes("networkerror") ||
      msg.includes("network request failed") ||
      msg.includes("load failed") ||
      msg.includes("offline")
    );
  }
  return false;
}

export function isLikelyAuthError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const status = (err as { status?: number; statusCode?: number }).status ??
    (err as { statusCode?: number }).statusCode;
  if (status === 401) return true;
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    return (
      msg.includes("session expired") ||
      msg.includes("unauthorized") ||
      msg.includes("authentication required") ||
      msg.includes("please log in") ||
      msg.includes("http 401")
    );
  }
  return false;
}

export function generateOfflineIdempotencyKey(
  prefix: "inbound" | "handover"
): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 12)}`;
}

function notifyQueueUpdated() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(OFFLINE_QUEUE_EVENT));
  }
}

function openQueueDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isOfflineStorageSupported()) {
      reject(new Error("IndexedDB is unavailable in this browser environment."));
      return;
    }

    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      let store: IDBObjectStore;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        store = db.createObjectStore(STORE_NAME, {
          keyPath: "idempotencyKey",
        });
        store.createIndex("by_status", "status", { unique: false });
        store.createIndex("by_queuedAt", "queuedAt", { unique: false });
      } else {
        store = req.transaction!.objectStore(STORE_NAME);
      }
      if (!store.indexNames.contains("by_operatorUserId")) {
        store.createIndex("by_operatorUserId", "operatorUserId", {
          unique: false,
        });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () =>
      reject(req.error || new Error("Failed to open IndexedDB offline queue."));
  });
}

async function runTx<T>(
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await openQueueDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, mode);
    const store = tx.objectStore(STORE_NAME);
    const req = executor(store);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () =>
      reject(req.error || new Error("IndexedDB request failed."));
    tx.oncomplete = () => db.close();
    tx.onerror = () => db.close();
    tx.onabort = () => db.close();
  });
}

/**
 * Lists offline scans scoped strictly to the currently authenticated hub operator
 * (P3-F07) so shared hub tablets never mix queues across operators.
 */
export async function listOfflineScans(): Promise<OfflineScanRecord[]> {
  if (!isOfflineStorageSupported()) return [];
  const operatorUserId = getCurrentOperatorUserId();
  if (!operatorUserId) return [];

  const all = await runTx<OfflineScanRecord[]>("readonly", (store) =>
    store.getAll()
  );
  return all
    .filter((item) => item.operatorUserId === operatorUserId)
    .sort(
      (a, b) => new Date(b.queuedAt).getTime() - new Date(a.queuedAt).getTime()
    );
}

export async function enqueueOfflineScan(input: {
  idempotencyKey?: string;
  scanType: OfflineScanKind;
  summaryLabel: string;
  payload: Record<string, any>;
  pendingPhoto?: PendingEvidenceBlob | null;
}): Promise<OfflineScanRecord> {
  const operatorUserId = getCurrentOperatorUserId();
  if (!operatorUserId) {
    throw new Error("Sign in as a Hub Operator before queueing offline scans.");
  }

  const now = new Date().toISOString();
  const idempotencyKey =
    input.idempotencyKey?.trim() ||
    generateOfflineIdempotencyKey(
      input.scanType === "INBOUND" ? "inbound" : "handover"
    );

  const initialStatus: OfflineSyncStatus = isBrowserOnline()
    ? "WAITING_TO_SYNC"
    : "SAVED_LOCALLY";

  const record: OfflineScanRecord = {
    idempotencyKey,
    operatorUserId,
    scanType: input.scanType,
    summaryLabel: input.summaryLabel,
    status: initialStatus,
    queuedAt: now,
    updatedAt: now,
    payload: { ...input.payload, idempotencyKey },
    pendingPhoto: input.pendingPhoto ?? null,
    attempts: 0,
  };

  await runTx("readwrite", (store) => store.put(record));
  notifyQueueUpdated();
  return record;
}

export async function putOfflineScan(record: OfflineScanRecord): Promise<void> {
  const updated: OfflineScanRecord = {
    ...record,
    updatedAt: new Date().toISOString(),
  };
  await runTx("readwrite", (store) => store.put(updated));
  notifyQueueUpdated();
}

export async function removeOfflineScan(idempotencyKey: string): Promise<void> {
  if (!isOfflineStorageSupported()) return;
  const operatorUserId = getCurrentOperatorUserId();
  const existing = await runTx<OfflineScanRecord | undefined>("readonly", (s) =>
    s.get(idempotencyKey)
  );
  if (!existing || (operatorUserId && existing.operatorUserId !== operatorUserId)) {
    return;
  }
  await runTx("readwrite", (store) => store.delete(idempotencyKey));
  notifyQueueUpdated();
}

export async function clearConfirmedOfflineScans(): Promise<number> {
  if (!isOfflineStorageSupported()) return 0;
  const all = await listOfflineScans();
  const confirmed = all.filter((item) => item.status === "CONFIRMED");
  for (const item of confirmed) {
    await runTx("readwrite", (store) => store.delete(item.idempotencyKey));
  }
  if (confirmed.length > 0) notifyQueueUpdated();
  return confirmed.length;
}

export async function promoteSavedScansToWaiting(): Promise<number> {
  if (!isOfflineStorageSupported()) return 0;
  const all = await listOfflineScans();
  const saved = all.filter((item) => item.status === "SAVED_LOCALLY");
  for (const item of saved) {
    await putOfflineScan({
      ...item,
      status: "WAITING_TO_SYNC",
    });
  }
  return saved.length;
}

/**
 * Recovers any records left stuck in `SYNCHRONIZING` after a browser crash or
 * page reload > 60 seconds ago (P3-F07).
 */
export async function recoverStuckSynchronizingScans(): Promise<number> {
  if (!isOfflineStorageSupported()) return 0;
  const all = await listOfflineScans();
  const cutoff = Date.now() - STALE_SYNCING_MS;
  const stuck = all.filter(
    (item) =>
      item.status === "SYNCHRONIZING" &&
      new Date(item.updatedAt).getTime() <= cutoff
  );
  for (const item of stuck) {
    await putOfflineScan({
      ...item,
      status: isBrowserOnline() ? "WAITING_TO_SYNC" : "SAVED_LOCALLY",
    });
  }
  return stuck.length;
}

export async function retryRejectedOfflineScan(
  idempotencyKey: string
): Promise<SyncRunSummary | null> {
  if (!isOfflineStorageSupported()) return null;
  const operatorUserId = getCurrentOperatorUserId();
  const record = await runTx<OfflineScanRecord | undefined>("readonly", (s) =>
    s.get(idempotencyKey)
  );
  if (!record || !operatorUserId || record.operatorUserId !== operatorUserId) {
    return null;
  }

  await putOfflineScan({
    ...record,
    status: isBrowserOnline() ? "WAITING_TO_SYNC" : "SAVED_LOCALLY",
    errorCode: undefined,
    errorMessage: undefined,
    httpStatus: undefined,
  });

  if (isBrowserOnline()) {
    return syncOfflineScanQueue();
  }
  return null;
}

async function runSyncInternal(): Promise<SyncRunSummary> {
  if (!isOfflineStorageSupported() || !getCurrentOperatorUserId()) {
    return {
      attempted: 0,
      confirmed: 0,
      replayed: 0,
      rejected: 0,
      deferredOffline: false,
      authRequired: false,
    };
  }

  await recoverStuckSynchronizingScans();

  const all = await listOfflineScans();
  const pending = all
    .filter(
      (item) =>
        item.status === "SAVED_LOCALLY" || item.status === "WAITING_TO_SYNC"
    )
    .sort(
      (a, b) => new Date(a.queuedAt).getTime() - new Date(b.queuedAt).getTime()
    );

  if (pending.length === 0) {
    return {
      attempted: 0,
      confirmed: 0,
      replayed: 0,
      rejected: 0,
      deferredOffline: false,
      authRequired: false,
    };
  }

  if (!isBrowserOnline()) {
    return {
      attempted: 0,
      confirmed: 0,
      replayed: 0,
      rejected: 0,
      deferredOffline: true,
      authRequired: false,
    };
  }

  for (const item of pending) {
    if (item.status === "SAVED_LOCALLY") {
      await putOfflineScan({ ...item, status: "WAITING_TO_SYNC" });
    }
  }

  const readyToSync: OfflineScanRecord[] = [];
  let confirmed = 0;
  let replayed = 0;
  let rejected = 0;
  let deferredOffline = false;
  let authRequired = false;

  // Step 1: Upload any locally stored evidence photo Blobs before batch API sync
  for (const item of pending) {
    const working: OfflineScanRecord = {
      ...item,
      status: "SYNCHRONIZING",
      attempts: item.attempts + 1,
    };
    await putOfflineScan(working);

    if (working.pendingPhoto && !working.payload.evidenceKey) {
      try {
        const photoFile = new File(
          [working.pendingPhoto.blob],
          working.pendingPhoto.fileName,
          { type: working.pendingPhoto.mimeType }
        );
        const uploaded = await uploadFileViaPresign(
          photoFile,
          working.pendingPhoto.purpose
        );
        working.payload = {
          ...working.payload,
          evidenceKey: uploaded.objectKey,
          evidenceHash: uploaded.sha256Hash,
        };
        working.pendingPhoto = null;
        await putOfflineScan(working);
      } catch (err) {
        if (isLikelyAuthError(err)) {
          authRequired = true;
          await putOfflineScan({
            ...working,
            status: "WAITING_TO_SYNC",
          });
          break;
        }
        if (isLikelyNetworkError(err)) {
          deferredOffline = true;
          await putOfflineScan({
            ...working,
            status: isBrowserOnline() ? "WAITING_TO_SYNC" : "SAVED_LOCALLY",
          });
          continue;
        }
        rejected += 1;
        await putOfflineScan({
          ...working,
          status: "REJECTED",
          errorCode: "EVIDENCE_UPLOAD_FAILED",
          errorMessage:
            err instanceof Error
              ? err.message
              : "Evidence photograph upload failed during synchronization.",
        });
        continue;
      }
    }

    readyToSync.push(working);
  }

  if (authRequired || readyToSync.length === 0) {
    return {
      attempted: pending.length,
      confirmed,
      replayed,
      rejected,
      deferredOffline,
      authRequired,
    };
  }

  // Step 2: Synchronize in ordered chunks of up to 50 items via POST /hubs/scans/sync
  for (let offset = 0; offset < readyToSync.length; offset += 50) {
    const chunk = readyToSync.slice(offset, offset + 50);
    const body = {
      scans: chunk.map((item) => ({
        idempotencyKey: item.idempotencyKey,
        scanType: item.scanType,
        queuedAt: item.queuedAt,
        ...(item.scanType === "INBOUND"
          ? { inboundPayload: item.payload }
          : { handoverPayload: item.payload }),
      })),
    };

    try {
      const response = await apiFetchAuth<SyncBatchResponse>(
        "/hubs/scans/sync",
        {
          method: "POST",
          body: JSON.stringify(body),
        }
      );

      const resultByKey = new Map(
        response.results.map((r) => [r.idempotencyKey, r])
      );

      for (const item of chunk) {
        const res = resultByKey.get(item.idempotencyKey);
        if (!res) {
          await putOfflineScan({
            ...item,
            status: "WAITING_TO_SYNC",
          });
          continue;
        }

        if (res.status === "CONFIRMED") {
          confirmed += 1;
          if (res.idempotentReplay) replayed += 1;
          await putOfflineScan({
            ...item,
            status: "CONFIRMED",
            pendingPhoto: null,
            idempotentReplay: res.idempotentReplay,
            httpStatus: res.httpStatus,
            errorCode: undefined,
            errorMessage: undefined,
            serverResult: res.result,
          });
        } else {
          rejected += 1;
          await putOfflineScan({
            ...item,
            status: "REJECTED",
            httpStatus: res.httpStatus,
            errorCode: res.errorCode,
            errorMessage:
              res.errorMessage || "Rejected by server due to conflict.",
          });
        }
      }
    } catch (err) {
      if (isLikelyAuthError(err)) {
        authRequired = true;
        for (const item of chunk) {
          await putOfflineScan({
            ...item,
            status: "WAITING_TO_SYNC",
          });
        }
        break;
      }
      if (isLikelyNetworkError(err)) {
        deferredOffline = true;
        for (const item of chunk) {
          await putOfflineScan({
            ...item,
            status: isBrowserOnline() ? "WAITING_TO_SYNC" : "SAVED_LOCALLY",
          });
        }
      } else {
        for (const item of chunk) {
          rejected += 1;
          await putOfflineScan({
            ...item,
            status: "REJECTED",
            errorCode: "SYNC_REQUEST_FAILED",
            errorMessage:
              err instanceof Error
                ? err.message
                : "Server rejected synchronization batch.",
          });
        }
      }
    }
  }

  return {
    attempted: pending.length,
    confirmed,
    replayed,
    rejected,
    deferredOffline,
    authRequired,
  };
}

/**
 * Single-flight offline queue synchronizer. Safe to call concurrently from
 * browser `online` listeners and manual "Sync Now" clicks.
 */
export function syncOfflineScanQueue(): Promise<SyncRunSummary> {
  if (activeSyncPromise) {
    return activeSyncPromise;
  }
  activeSyncPromise = runSyncInternal().finally(() => {
    activeSyncPromise = null;
  });
  return activeSyncPromise;
}
