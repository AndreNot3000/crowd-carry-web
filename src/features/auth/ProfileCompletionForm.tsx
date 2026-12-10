"use client";

import React, { useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ShieldCheck, UserCheck } from "lucide-react";
import { apiFetchAuth } from "@/lib/api-client";
import { useSessionStore } from "@/stores/session.store";
import { Button } from "@/components/ui/button";

const ProfileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(120),
  email: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .or(z.literal(""))
    .optional(),
  ndprConsent: z.boolean().refine((val) => val === true, {
    message: "You must accept the NDPR Privacy Policy to continue",
  }),
});

type ProfileFormValues = z.infer<typeof ProfileSchema>;

interface UpdateProfileResponse {
  id: string;
  fullName: string | null;
  email: string | null;
  profileComplete: boolean;
  ndprConsentAt: string | null;
  marketplaceEligible: boolean;
}

export function ProfileCompletionForm({
  onCompleted,
}: {
  onCompleted?: () => void;
}) {
  const session = useSessionStore();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(ProfileSchema),
    defaultValues: {
      fullName: session.fullName || "",
      email: session.email || "",
      ndprConsent: Boolean(session.ndprConsentAt),
    },
  });

  async function onSubmit(values: ProfileFormValues) {
    setErrorMsg(null);
    try {
      const res = await apiFetchAuth<UpdateProfileResponse>(
        "/users/me/profile",
        {
          method: "PATCH",
          body: JSON.stringify({
            fullName: values.fullName,
            email: values.email || undefined,
            ndprConsent: values.ndprConsent,
          }),
        }
      );

      session.updateProfile({
        fullName: res.fullName,
        email: res.email,
        profileComplete: res.profileComplete,
        ndprConsentAt: res.ndprConsentAt,
      });

      onCompleted?.();
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-[#0b6e4f]">
          <UserCheck className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            Complete Your Profile &amp; NDPR Consent
          </h2>
          <p className="text-[11px] text-slate-500">
            Required before creating parcels or onboarding as a CrowdCarry carrier.
          </p>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900">
          {errorMsg}
        </div>
      )}

      <div>
        <label
          htmlFor="fullName"
          className="mb-1 block text-xs font-semibold text-slate-700"
        >
          Full Legal Name
        </label>
        <input
          id="fullName"
          type="text"
          placeholder="e.g., Laju Adeyemi"
          {...form.register("fullName")}
          className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0b6e4f] focus:outline-none"
        />
        {form.formState.errors.fullName && (
          <p className="mt-1 text-xs text-rose-600">
            {form.formState.errors.fullName.message}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="email"
          className="mb-1 block text-xs font-semibold text-slate-700"
        >
          Email Address <span className="font-normal text-slate-400">(optional)</span>
        </label>
        <input
          id="email"
          type="email"
          placeholder="laju@lagoscommerce.ng"
          {...form.register("email")}
          className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0b6e4f] focus:outline-none"
        />
        {form.formState.errors.email && (
          <p className="mt-1 text-xs text-rose-600">
            {form.formState.errors.email.message}
          </p>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
        <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            {...form.register("ndprConsent")}
            className="mt-0.5 h-4 w-4 rounded accent-[#0b6e4f]"
          />
          <span>
            I accept the{" "}
            <Link
              href="/privacy"
              className="font-semibold text-[#0b6e4f] hover:underline"
            >
              NDPR Privacy Policy
            </Link>{" "}
            and give explicit Data Processing Consent for identity, KYC, and
            active-trip GPS handling under CrowdCarry&apos;s{" "}
            <Link
              href="/terms"
              className="font-semibold text-[#0b6e4f] hover:underline"
            >
              Terms
            </Link>
            .
          </span>
        </label>
        {form.formState.errors.ndprConsent && (
          <p className="mt-1.5 text-xs text-rose-600">
            {form.formState.errors.ndprConsent.message}
          </p>
        )}
      </div>

      <Button
        type="submit"
        className="w-full"
        disabled={form.formState.isSubmitting}
      >
        <ShieldCheck className="h-4 w-4" />
        {form.formState.isSubmitting
          ? "Saving Profile..."
          : "Save Profile & Unlock Marketplace"}
      </Button>
    </form>
  );
}
