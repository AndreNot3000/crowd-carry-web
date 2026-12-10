"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  CheckCircle2,
  KeyRound,
  Laptop,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Trash2,
} from "lucide-react";
import { NigerianPhoneSchema } from "@crowdcarry/api-contracts";
import type { Role } from "@crowdcarry/shared-types";
import {
  apiFetch,
  apiFetchAuth,
  refreshSessionViaCookie,
} from "@/lib/api-client";
import { useSessionStore } from "@/stores/session.store";
import { ROLE_HOME_MAP } from "@/features/auth/RoleGuard";
import { ProfileCompletionForm } from "@/features/auth/ProfileCompletionForm";
import { Button } from "@/components/ui/button";

const PhoneStepSchema = z.object({
  phone: NigerianPhoneSchema,
});

const OtpStepSchema = z.object({
  code: z.string().regex(/^\d{6}$/, "Enter the 6-digit numeric OTP"),
  deviceName: z.string().min(2, "Device name required").max(80),
});

type PhoneStepValues = z.infer<typeof PhoneStepSchema>;
type OtpStepValues = z.infer<typeof OtpStepSchema>;

interface RequestOtpResponse {
  sent: boolean;
  phone: string;
  channel: string;
  expiresInSeconds: number;
  resendCooldownSeconds?: number;
  devOtp?: string;
}

interface VerifyOtpResponse {
  verified: boolean;
  sessionId: string;
  accessToken: string;
  requiresProfileCompletion: boolean;
  user: {
    id: string;
    phone: string;
    fullName: string | null;
    email: string | null;
    profileComplete: boolean;
    roles: Role[];
  };
}

interface ActiveSessionItem {
  id: string;
  deviceName: string;
  ipAddress: string | null;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export function PhoneOtpAuthForm({
  mode,
}: {
  mode: "login" | "register";
}) {
  const session = useSessionStore();
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [normalizedPhone, setNormalizedPhone] = useState("");
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [cooldownLeft, setCooldownLeft] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [sessions, setSessions] = useState<ActiveSessionItem[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);

  const phoneForm = useForm<PhoneStepValues>({
    resolver: zodResolver(PhoneStepSchema),
    defaultValues: { phone: "" },
  });

  const otpForm = useForm<OtpStepValues>({
    resolver: zodResolver(OtpStepSchema),
    defaultValues: {
      code: "",
      deviceName:
        typeof navigator !== "undefined"
          ? `${navigator.platform || "Web"} Browser`
          : "Web Browser",
    },
  });

  useEffect(() => {
    if (cooldownLeft <= 0) return;
    const timer = setTimeout(() => setCooldownLeft((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldownLeft]);

  async function onRequestOtp(values: PhoneStepValues) {
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const res = await apiFetch<RequestOtpResponse>("/auth/otp/request", {
        method: "POST",
        body: JSON.stringify({ phone: values.phone }),
      });
      setNormalizedPhone(res.phone);
      setDevOtpHint(res.devOtp || null);
      if (res.devOtp) {
        otpForm.setValue("code", res.devOtp);
      }
      setCooldownLeft(res.resendCooldownSeconds ?? 45);
      setInfoMsg(`OTP dispatched via ${res.channel}. Expires in 5 minutes.`);
      setStep("otp");
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  }

  async function onVerifyOtp(values: OtpStepValues) {
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const res = await apiFetch<VerifyOtpResponse>("/auth/otp/verify", {
        method: "POST",
        body: JSON.stringify({
          phone: normalizedPhone,
          code: values.code,
          deviceName: values.deviceName,
        }),
      });
      session.setSession({
        userId: res.user.id,
        sessionId: res.sessionId,
        phone: res.user.phone,
        fullName: res.user.fullName,
        email: res.user.email,
        profileComplete: res.user.profileComplete,
        roles: res.user.roles,
        accessToken: res.accessToken,
      });
      setInfoMsg("Authenticated! Secure HttpOnly cookie session established.");
      await loadSessions();
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  }

  async function loadSessions() {
    setLoadingSessions(true);
    setErrorMsg(null);
    try {
      const list = await apiFetchAuth<ActiveSessionItem[]>("/auth/sessions");
      setSessions(list);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setLoadingSessions(false);
    }
  }

  async function handleRotateToken() {
    setErrorMsg(null);
    setInfoMsg(null);
    const nextToken = await refreshSessionViaCookie();
    if (!nextToken) {
      setErrorMsg("Session refresh failed or expired. Please log in again.");
      return;
    }
    setInfoMsg(
      "HttpOnly refresh cookie rotated cleanly and prior token invalidated."
    );
    await loadSessions();
  }

  async function handleRevokeDevice(id: string) {
    setErrorMsg(null);
    try {
      await apiFetchAuth(`/auth/sessions/${id}`, { method: "DELETE" });
      if (id === session.sessionId) {
        session.clearSession();
        setSessions([]);
      } else {
        await loadSessions();
      }
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  }

  async function handleLogout() {
    setErrorMsg(null);
    try {
      await apiFetchAuth("/auth/logout", { method: "POST" });
    } catch {
      // Clear client state even if already expired
    } finally {
      session.clearSession();
      setSessions([]);
      setStep("phone");
      setInfoMsg("Signed out and session revoked.");
    }
  }

  async function handleLogoutAll() {
    setErrorMsg(null);
    try {
      await apiFetchAuth("/auth/logout-all", { method: "POST" });
    } catch {
      // Clear client state even if already expired
    } finally {
      session.clearSession();
      setSessions([]);
      setStep("phone");
      setInfoMsg("Signed out of all devices and revoked all active sessions.");
    }
  }

  if (session.accessToken) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-[#0b6e4f]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-slate-900">
                Authenticated Session Active
              </h1>
              <p className="text-xs text-slate-600">
                {session.phone} · Roles:{" "}
                <span className="font-mono font-semibold text-[#0b6e4f]">
                  {session.roles.join(", ")}
                </span>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleLogout}>
              <LogOut className="h-3.5 w-3.5" /> Log out
            </Button>
            <Button variant="destructive" size="sm" onClick={handleLogoutAll}>
              Log out all devices
            </Button>
          </div>
        </div>

        {infoMsg && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900"
          >
            {infoMsg}
          </div>
        )}
        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-900"
          >
            {errorMsg}
          </div>
        )}

        <div className="rounded-xl bg-slate-50 p-4 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-800">
              Current Session ID
            </span>
            <span className="font-mono text-slate-600">
              {session.sessionId?.slice(0, 12)}…
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-800">
              Profile Status
            </span>
            <span
              className={`rounded-full px-2 py-0.5 font-semibold ${
                session.profileComplete
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {session.profileComplete
                ? `Complete (${session.fullName})`
                : "Profile Completion Required"}
            </span>
          </div>
        </div>

        {!session.profileComplete && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-4">
            <ProfileCompletionForm
              onCompleted={() =>
                setInfoMsg(
                  "Profile completed and NDPR consent recorded! Marketplace unlocked."
                )
              }
            />
          </div>
        )}

        <div className="flex flex-wrap gap-2.5">
          {session.roles.map((r) => (
            <Link
              key={r}
              href={ROLE_HOME_MAP[r]}
              className="inline-flex items-center justify-center rounded-xl bg-[#0b6e4f] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#095940]"
            >
              Open {r} Dashboard
            </Link>
          ))}
          <Button variant="secondary" size="sm" onClick={handleRotateToken}>
            <RefreshCw className="h-3.5 w-3.5" /> Rotate Session Cookie
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={loadSessions}
            disabled={loadingSessions}
          >
            <Laptop className="h-3.5 w-3.5" />
            {loadingSessions ? "Loading Devices..." : "Refresh Active Devices"}
          </Button>
        </div>

        {/* Active Devices List */}
        <div className="space-y-2.5 border-t border-slate-100 pt-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Active Devices ({sessions.length})
          </h2>
          {sessions.length === 0 ? (
            <p className="text-xs text-slate-500">
              Click &ldquo;Refresh Active Devices&rdquo; to inspect active sessions.
            </p>
          ) : (
            <div className="space-y-2">
              {sessions.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-semibold text-slate-900 flex items-center gap-2">
                      {item.deviceName}
                      {item.isCurrent && (
                        <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                          Current
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      IP: {item.ipAddress || "local"} · Expires{" "}
                      {new Date(item.expiresAt).toLocaleDateString()}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRevokeDevice(item.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3 w-3" /> Revoke
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
      <div className="space-y-1 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-[#0b6e4f]">
          {step === "phone" ? (
            <Smartphone className="h-6 w-6" />
          ) : (
            <KeyRound className="h-6 w-6" />
          )}
        </div>
        <h1 className="text-xl font-extrabold text-slate-900">
          {mode === "register"
            ? "Create your CrowdCarry account"
            : "Log in with Phone OTP"}
        </h1>
        <p className="text-xs text-slate-600">
          {step === "phone"
            ? "Enter your Nigerian mobile number to receive a 6-digit SMS code via Termii."
            : `Enter the 6-digit code sent to ${normalizedPhone}.`}
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-900"
        >
          {errorMsg}
        </div>
      )}
      {infoMsg && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900 flex items-center gap-2"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{infoMsg}</span>
        </div>
      )}

      {step === "phone" ? (
        <form
          onSubmit={phoneForm.handleSubmit(onRequestOtp)}
          className="space-y-4"
        >
          <div>
            <label
              htmlFor="phone"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Nigerian Phone Number
            </label>
            <input
              id="phone"
              type="tel"
              aria-invalid={Boolean(phoneForm.formState.errors.phone)}
              aria-describedby={
                phoneForm.formState.errors.phone ? "phone-error" : undefined
              }
              placeholder="+2348031112201 or 08031112201"
              {...phoneForm.register("phone")}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono focus:border-[#0b6e4f] focus:outline-none focus:ring-2 focus:ring-[#0b6e4f]/20"
            />
            {phoneForm.formState.errors.phone && (
              <p id="phone-error" role="alert" className="mt-1 text-xs text-rose-600">
                {phoneForm.formState.errors.phone.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            className="w-full"
            disabled={phoneForm.formState.isSubmitting || cooldownLeft > 0}
          >
            {phoneForm.formState.isSubmitting
              ? "Sending OTP..."
              : cooldownLeft > 0
                ? `Wait ${cooldownLeft}s before resending`
                : "Send 6-Digit OTP"}
          </Button>
        </form>
      ) : (
        <form
          onSubmit={otpForm.handleSubmit(onVerifyOtp)}
          className="space-y-4"
        >
          {devOtpHint && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              Local Sandbox SMS OTP:{" "}
              <strong className="font-mono">{devOtpHint}</strong>
            </div>
          )}

          <div>
            <label
              htmlFor="code"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              6-Digit Verification Code
            </label>
            <input
              id="code"
              type="text"
              inputMode="numeric"
              maxLength={6}
              aria-invalid={Boolean(otpForm.formState.errors.code)}
              placeholder="123456"
              {...otpForm.register("code")}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-center font-mono text-lg tracking-widest focus:border-[#0b6e4f] focus:outline-none focus:ring-2 focus:ring-[#0b6e4f]/20"
            />
            {otpForm.formState.errors.code && (
              <p role="alert" className="mt-1 text-xs text-rose-600">
                {otpForm.formState.errors.code.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="deviceName"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Device Label
            </label>
            <input
              id="deviceName"
              type="text"
              {...otpForm.register("deviceName")}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs focus:border-[#0b6e4f] focus:outline-none focus:ring-2 focus:ring-[#0b6e4f]/20"
            />
          </div>

          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setStep("phone");
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className="flex-1"
            >
              Change Phone
            </Button>
            <Button
              type="submit"
              className="flex-1"
              disabled={otpForm.formState.isSubmitting}
            >
              {otpForm.formState.isSubmitting ? "Verifying..." : "Verify & Sign In"}
            </Button>
          </div>
          {cooldownLeft > 0 && (
            <p className="text-center text-[11px] text-slate-500">
              Resend cooldown active: {cooldownLeft}s remaining
            </p>
          )}
        </form>
      )}
    </div>
  );
}
