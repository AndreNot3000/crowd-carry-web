"use client";

import React, { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { apiFetchAuth } from "@/lib/api-client";
import { useSessionStore } from "@/stores/session.store";
import { ProfileCompletionForm } from "./ProfileCompletionForm";

interface AuthMeResponse {
  id: string;
  fullName: string | null;
  email: string | null;
  status: string;
  profileComplete: boolean;
  ndprConsentAt: string | null;
  marketplaceEligible: boolean;
}

export function MarketplaceProfileGate({
  children,
}: {
  children: React.ReactNode;
}) {
  const { updateProfile } = useSessionStore();
  const [state, setState] = useState<"loading" | "blocked" | "eligible">(
    "loading"
  );

  useEffect(() => {
    let active = true;
    async function checkEligibility() {
      try {
        const me = await apiFetchAuth<AuthMeResponse>("/auth/me");
        if (!active) return;
        updateProfile({
          fullName: me.fullName,
          email: me.email,
          profileComplete: me.profileComplete,
          ndprConsentAt: me.ndprConsentAt,
        });
        setState(me.marketplaceEligible ? "eligible" : "blocked");
      } catch {
        if (active) setState("blocked");
      }
    }
    checkEligibility();
    return () => {
      active = false;
    };
  }, [updateProfile]);

  if (state === "loading") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="rounded-2xl border border-slate-200 bg-white p-6 text-xs font-medium text-slate-600 shadow-sm"
      >
        Checking profile completion and NDPR consent status...
      </div>
    );
  }

  if (state === "blocked") {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-amber-200 bg-white p-6 shadow-sm space-y-4">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
          <Lock className="h-3.5 w-3.5" /> Marketplace Gate Active
        </div>
        <ProfileCompletionForm onCompleted={() => setState("eligible")} />
      </div>
    );
  }

  return <>{children}</>;
}
