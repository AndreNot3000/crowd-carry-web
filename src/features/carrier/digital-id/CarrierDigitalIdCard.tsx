"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Car,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Star,
} from "lucide-react";
import { apiFetchAuth } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { QrCodeDisplay } from "@/components/ui/QrCodeDisplay";

interface DynamicQrResponse {
  qrPayload: string;
  stepSeconds: number;
  remainingSeconds: number;
  issuedAt: string;
  expiresAt: string;
  digitalBadgeCode: string;
  carrier: {
    fullName: string;
    tier: string;
    kycStatus: string;
    averageRating: number;
    completedTrips: number;
    independentContractor: boolean;
    unionAffiliationRequired: boolean;
    noUnionAcceptedAt?: string | null;
    antiHarassmentAcceptedAt?: string | null;
    vehicle: null | {
      vehicleType: string;
      plateNumber: string;
      makeModel: string | null;
      maxWeightKg: number;
      maxVolumeLiters: number;
    };
  };
}

export function CarrierDigitalIdCard() {
  const [data, setData] = useState<DynamicQrResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [rotating, setRotating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(30);
  const [isExpired, setIsExpired] = useState<boolean>(false);

  const fetchDynamicQr = useCallback(async (isRotation = false) => {
    if (isRotation) setRotating(true);
    else setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetchAuth<DynamicQrResponse>(
        "/carriers/me/dynamic-qr"
      );
      setData(res);
      setIsExpired(false);
      const calcLeft = Math.max(
        1,
        Math.ceil((new Date(res.expiresAt).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(Math.min(res.stepSeconds || 30, calcLeft));
    } catch (err) {
      if (!isRotation) {
        setData(null);
      } else {
        setIsExpired(true);
      }
      setErrorMsg((err as Error).message);
    } finally {
      setLoading(false);
      setRotating(false);
    }
  }, []);

  useEffect(() => {
    void fetchDynamicQr(false);
  }, [fetchDynamicQr]);

  // 500ms live countdown & automatic rotation; immediately locks QR if expired (P3-F06)
  useEffect(() => {
    if (!data?.expiresAt) return;

    let rotationTriggered = false;
    const timer = setInterval(() => {
      const leftMs = new Date(data.expiresAt).getTime() - Date.now();
      if (leftMs <= 0) {
        setSecondsLeft(0);
        setIsExpired(true);
      } else {
        setSecondsLeft(Math.max(1, Math.ceil(leftMs / 1000)));
      }
      if (leftMs <= 400 && !rotationTriggered) {
        rotationTriggered = true;
        void fetchDynamicQr(true);
      }
    }, 500);

    return () => clearInterval(timer);
  }, [data?.expiresAt, fetchDynamicQr]);

  const stepSeconds = data?.stepSeconds || 30;
  const pct = Math.max(0, Math.min(100, (secondsLeft / stepSeconds) * 100));
  const isExpiringSoon = secondsLeft <= 8;

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            Branded Digital Carrier ID
          </h1>
          <p className="text-xs text-slate-600">
            Present this rotating 30-second QR to Hub Operators at private
            CrowdCarry pickup and drop-off hubs.
          </p>
        </div>

        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={loading || rotating}
          onClick={() => void fetchDynamicQr(true)}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${rotating ? "animate-spin" : ""}`} />
          Rotate QR
        </Button>
      </div>

      {loading && (
        <div
          role="status"
          className="rounded-2xl border border-slate-200 bg-white p-6 text-xs text-slate-500"
        >
          Generating rotating HMAC-SHA256 Carrier Digital ID...
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-950 space-y-2"
        >
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">Digital Carrier ID Unavailable</div>
              <p className="mt-0.5 text-rose-900">{errorMsg}</p>
            </div>
          </div>
          <Link
            href="/carrier"
            className="inline-flex items-center gap-1 font-bold text-[#0b6e4f] hover:underline"
          >
            Return to Carrier Verification{" "}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {data && (
        <Card className="overflow-hidden border-2 border-[#0d2018]/15 shadow-lg">
          {/* Branded Header */}
          <div className="bg-gradient-to-r from-[#0d2018] to-[#0b6e4f] p-5 text-white space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 font-black text-sm tracking-tight">
                  CC
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-widest text-emerald-200 font-bold">
                    CrowdCarry Verified Carrier
                  </div>
                  <div className="text-lg font-extrabold leading-tight">
                    {data.carrier.fullName}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 border border-emerald-300/40 px-2.5 py-0.5 text-[11px] font-bold text-emerald-100">
                  <BadgeCheck className="h-3.5 w-3.5" />
                  {data.carrier.kycStatus}
                </span>
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold text-white">
                  {data.carrier.tier}
                </span>
              </div>
            </div>

            {/* Non-Union Independent Contractor Badge */}
            <div className="rounded-xl bg-white/10 border border-white/15 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-50">
                <ShieldCheck className="h-4 w-4 text-emerald-300 shrink-0" />
                Independent Contractor · No Transport Union Affiliation Required
              </span>
              <span className="font-mono font-bold text-emerald-200">
                {data.digitalBadgeCode}
              </span>
            </div>
          </div>

          <CardContent className="p-6 space-y-5 bg-white">
            {/* Rotating Dynamic QR + Live Countdown Bar */}
            <div className="flex flex-col items-center space-y-3">
              <div className="relative">
                <div className={isExpired ? "blur-sm opacity-30 pointer-events-none select-none" : ""}>
                  <QrCodeDisplay
                    value={data.qrPayload}
                    label={data.digitalBadgeCode}
                    size={210}
                  />
                </div>
                {isExpired && (
                  <div
                    role="status"
                    className="absolute inset-0 flex flex-col items-center justify-center rounded-xl bg-white/85 p-4 text-center"
                  >
                    <span className="text-xs font-extrabold text-rose-700">
                      QR Token Expired
                    </span>
                    <span className="mt-1 text-[11px] text-slate-600">
                      {rotating
                        ? "Fetching fresh 30s token..."
                        : "Reconnect and tap Rotate QR for a valid code."}
                    </span>
                  </div>
                )}
              </div>

              <div className="w-full max-w-xs space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold">
                  <span className="text-slate-600">
                    Rotating TOTP Token (30s Window)
                  </span>
                  <span
                    className={`font-mono font-black ${
                      isExpiringSoon ? "text-amber-700" : "text-[#0b6e4f]"
                    }`}
                  >
                    {secondsLeft}s remaining
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label="Dynamic QR time remaining"
                  aria-valuemin={0}
                  aria-valuemax={stepSeconds}
                  aria-valuenow={secondsLeft}
                  className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
                >
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isExpiringSoon ? "bg-amber-500" : "bg-[#0b6e4f]"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="text-center text-[10px] text-slate-500">
                  Screenshots expire automatically — Hub Operators validate this
                  token server-side against your badge secret.
                </p>
              </div>
            </div>

            {/* Carrier Stats & Vehicle Details */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 border-t border-slate-100 pt-4 text-xs">
              <div className="rounded-xl bg-slate-50 p-3 space-y-1">
                <div className="text-[10px] font-bold uppercase text-slate-500 flex items-center gap-1">
                  <Car className="h-3.5 w-3.5 text-[#0b6e4f]" /> Verified Vehicle
                </div>
                {data.carrier.vehicle ? (
                  <>
                    <div className="font-bold text-slate-900">
                      {data.carrier.vehicle.vehicleType}
                      {data.carrier.vehicle.makeModel
                        ? ` · ${data.carrier.vehicle.makeModel}`
                        : ""}
                    </div>
                    <div className="font-mono text-[11px] font-semibold text-[#0b6e4f]">
                      Plate: {data.carrier.vehicle.plateNumber}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Up to {data.carrier.vehicle.maxWeightKg} kg ·{" "}
                      {data.carrier.vehicle.maxVolumeLiters} L
                    </div>
                  </>
                ) : (
                  <div className="text-slate-500">Vehicle verification pending</div>
                )}
              </div>

              <div className="rounded-xl bg-slate-50 p-3 space-y-1">
                <div className="text-[10px] font-bold uppercase text-slate-500 flex items-center gap-1">
                  <Star className="h-3.5 w-3.5 text-amber-500" /> Carrier Standing
                </div>
                <div className="font-bold text-slate-900">
                  {data.carrier.averageRating.toFixed(1)} ★ Rating ·{" "}
                  {data.carrier.completedTrips} Completed Trips
                </div>
                <div className="text-[11px] text-slate-600">
                  Private contracted hub handovers only · Zero harassment policy
                  accepted.
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
