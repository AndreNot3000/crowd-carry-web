"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, ShieldAlert } from "lucide-react";
import type { Role } from "@crowdcarry/shared-types";
import { apiFetchAuth, ensureAccessToken } from "@/lib/api-client";
import { useSessionStore } from "@/stores/session.store";

interface VerifyPortalResponse {
  allowed: boolean;
  requiredRole: Role;
  userRoles: Role[];
}

export const ROLE_HOME_MAP: Record<Role, string> = {
  SHIPPER: "/shipper",
  RECEIVER: "/shipper",
  CARRIER: "/carrier",
  HUB_OPERATOR: "/hub",
  OPS: "/operations",
  FINANCE_COMPLIANCE: "/finance",
  SUPER_ADMIN: "/admin",
};

export function RoleGuard({
  requiredRole,
  children,
}: {
  requiredRole: Role;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { roles, setRoles, clearSession } = useSessionStore();
  const [status, setStatus] = useState<"checking" | "allowed" | "forbidden">(
    "checking"
  );

  useEffect(() => {
    let active = true;
    async function verify() {
      const token = await ensureAccessToken();
      if (!active) return;
      if (!token) {
        clearSession();
        router.replace("/login");
        return;
      }
      try {
        const res = await apiFetchAuth<VerifyPortalResponse>(
          `/roles/verify-portal?role=${requiredRole}`
        );
        if (!active) return;
        setRoles(res.userRoles);
        setStatus(res.allowed ? "allowed" : "forbidden");
      } catch {
        if (!active) return;
        clearSession();
        router.replace("/login");
      }
    }
    verify();
    return () => {
      active = false;
    };
  }, [requiredRole, router, setRoles, clearSession]);

  if (status === "checking") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f6f8f7]">
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-slate-200 bg-white px-6 py-4 text-xs font-semibold text-slate-700 shadow-sm"
        >
          Verifying backend role permissions ({requiredRole})...
        </div>
      </div>
    );
  }

  if (status === "forbidden") {
    const primaryRole = roles[0];
    const fallbackHref = primaryRole ? ROLE_HOME_MAP[primaryRole] : "/";
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f6f8f7] p-4">
        <div
          role="alert"
          className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-7 text-center shadow-sm space-y-4"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-extrabold text-slate-900">
            403 — Insufficient Role Permissions
          </h1>
          <p className="text-xs leading-relaxed text-slate-600">
            This workspace requires the{" "}
            <strong className="font-mono text-slate-900">{requiredRole}</strong>{" "}
            role. Your active account currently holds:{" "}
            <span className="font-mono font-semibold text-[#0b6e4f]">
              {roles.length > 0 ? roles.join(", ") : "None"}
            </span>
            .
          </p>
          <div className="flex flex-col gap-2 pt-1">
            <Link
              href={fallbackHref}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0b6e4f] px-4 py-2.5 text-xs font-semibold text-white"
            >
              <Lock className="h-3.5 w-3.5" /> Return to Authorized Workspace
            </Link>
            <Link
              href="/login"
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700"
            >
              Manage Session / Switch Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
