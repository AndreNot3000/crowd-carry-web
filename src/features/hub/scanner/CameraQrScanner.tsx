"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

export type ScanTargetMode = "AUTO" | "PARCEL" | "CARRIER" | "SEAL";

export interface DetectedQrPayload {
  kind: "PARCEL" | "CARRIER" | "SEAL";
  rawValue: string;
}

interface CameraQrScannerProps {
  mode: ScanTargetMode;
  onModeChange: (mode: ScanTargetMode) => void;
  onDetected: (result: DetectedQrPayload) => void;
}

export function classifyQrPayload(
  raw: string,
  mode: ScanTargetMode
): DetectedQrPayload {
  const trimmed = raw.trim();
  if (mode !== "AUTO") {
    return { kind: mode, rawValue: trimmed };
  }
  if (trimmed.startsWith("CC1:P:")) {
    return { kind: "PARCEL", rawValue: trimmed };
  }
  if (trimmed.startsWith("CC1:C:")) {
    return { kind: "CARRIER", rawValue: trimmed };
  }
  return { kind: "SEAL", rawValue: trimmed.toUpperCase() };
}

export function CameraQrScanner({
  mode,
  onModeChange,
  onDetected,
}: CameraQrScannerProps) {
  const reactId = useId().replace(/:/g, "");
  const readerElementId = `cc-qr-reader-${reactId}`;

  const scannerRef = useRef<any>(null);
  const modeRef = useRef<ScanTargetMode>(mode);
  const onDetectedRef = useRef(onDetected);
  const lastScanRef = useRef<{ value: string; at: number }>({
    value: "",
    at: 0,
  });

  const [active, setActive] = useState(false);
  const [starting, setStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [lastFeedback, setLastFeedback] = useState<string | null>(null);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    onDetectedRef.current = onDetected;
  }, [onDetected]);

  const stopCamera = useCallback(async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    setActive(false);
    if (!instance) return;
    try {
      if (instance.isScanning) {
        await instance.stop();
      }
    } catch {
      // ignore stop races during unmount
    }
    try {
      await instance.clear();
    } catch {
      // ignore DOM cleanup races
    }
  }, []);

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, [stopCamera]);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    setStarting(true);
    try {
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        throw new Error(
          "Camera access is unavailable in this browser context. Use the manual fallback fields below."
        );
      }

      await stopCamera();
      const { Html5Qrcode } = await import("html5-qrcode");
      const html5Qr = new Html5Qrcode(readerElementId);
      scannerRef.current = html5Qr;

      await html5Qr.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: { width: 220, height: 220 },
          aspectRatio: 1.333,
        },
        (decodedText: string) => {
          const now = Date.now();
          if (
            decodedText === lastScanRef.current.value &&
            now - lastScanRef.current.at < 2200
          ) {
            return;
          }
          lastScanRef.current = { value: decodedText, at: now };
          const classified = classifyQrPayload(decodedText, modeRef.current);
          setLastFeedback(
            `Captured ${classified.kind} QR (${classified.rawValue.slice(0, 28)}${
              classified.rawValue.length > 28 ? "…" : ""
            })`
          );
          onDetectedRef.current(classified);
        },
        () => {
          // Ignore per-frame decode misses while camera scans continuously
        }
      );

      setActive(true);
    } catch (err) {
      await stopCamera();
      setCameraError(
        err instanceof Error
          ? err.message
          : "Unable to open camera scanner. Check camera permission or use manual input."
      );
    } finally {
      setStarting(false);
    }
  }, [readerElementId, stopCamera]);

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-950 p-4 text-white">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-emerald-400">
            Live Camera QR Scanner (`html5-qrcode`)
          </div>
          <p className="text-[11px] text-slate-300">
            Scan Parcel QR (`CC1:P:`), Carrier 30s Dynamic QR (`CC1:C:`), or
            Tamper Seal barcode/QR.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!active ? (
            <Button
              type="button"
              size="sm"
              onClick={() => void startCamera()}
              disabled={starting}
            >
              {starting ? "Starting Camera…" : "Start Camera"}
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void stopCamera()}
              className="border-slate-600 bg-slate-900 text-white hover:bg-slate-800"
            >
              Stop Camera
            </Button>
          )}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {(
          [
            { id: "AUTO", label: "Auto-Detect" },
            { id: "PARCEL", label: "Parcel QR" },
            { id: "CARRIER", label: "Carrier Dynamic QR" },
            { id: "SEAL", label: "Seal Code" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onModeChange(tab.id)}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
              mode === tab.id
                ? "bg-emerald-500 text-slate-950"
                : "bg-slate-800 text-slate-200 hover:bg-slate-700"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div
        id={readerElementId}
        className={`mt-3 overflow-hidden rounded-lg border border-slate-800 bg-black ${
          active ? "min-h-[240px]" : "min-h-[72px] flex items-center justify-center"
        }`}
      >
        {!active && (
          <span className="px-4 text-center text-xs text-slate-400">
            Camera inactive — tap &ldquo;Start Camera&rdquo; to scan QRs or use
            manual fallback fields below.
          </span>
        )}
      </div>

      {lastFeedback && (
        <div
          role="status"
          className="mt-2 rounded-lg bg-emerald-950/90 px-3 py-2 text-[11px] font-semibold text-emerald-300"
        >
          {lastFeedback}
        </div>
      )}

      {cameraError && (
        <div
          role="alert"
          className="mt-2 rounded-lg bg-amber-950/90 px-3 py-2 text-[11px] text-amber-200"
        >
          {cameraError}
        </div>
      )}
    </div>
  );
}
