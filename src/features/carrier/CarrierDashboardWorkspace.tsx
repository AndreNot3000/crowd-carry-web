"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { ArrowRight, BadgeCheck, CalendarClock, Car, Compass, ShieldAlert } from "lucide-react";
import {
  CarrierAvailabilitySchema,
  type CarrierAvailabilityInput,
} from "@crowdcarry/api-contracts";
import { apiFetchAuth } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  CarrierOnboardingWizard,
  type HubOption,
} from "./onboarding/CarrierOnboardingWizard";

interface CarrierMeResponse {
  onboarded: boolean;
  profile: null | {
    id: string;
    tier: string;
    kycStatus: string;
    digitalBadgeCode: string;
    homeHubIds: string[];
    availabilityJson: {
      days?: string[];
      startTime?: string;
      endTime?: string;
    } | null;
    vehicles: Array<{
      id: string;
      vehicleType: string;
      plateNumber: string;
      ownershipType?: string;
      makeModel: string | null;
      maxWeightKg: number;
      maxVolumeLiters: number;
    }>;
    kycVerifications: Array<{
      id: string;
      idType: string;
      idNumberMasked: string;
      status: string;
      rejectionReason: string | null;
    }>;
  };
}

const DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"] as const;

export function CarrierDashboardWorkspace() {
  const [data, setData] = useState<CarrierMeResponse | null>(null);
  const [hubs, setHubs] = useState<HubOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [availMsg, setAvailMsg] = useState<string | null>(null);
  const [availErr, setAvailErr] = useState<string | null>(null);

  const availForm = useForm<CarrierAvailabilityInput>({
    resolver: zodResolver(CarrierAvailabilitySchema),
    defaultValues: {
      days: ["MON", "WED", "FRI"],
      startTime: "07:30",
      endTime: "19:00",
      homeHubIds: [],
    },
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, hubList] = await Promise.all([
        apiFetchAuth<CarrierMeResponse>("/carriers/me"),
        apiFetchAuth<HubOption[]>("/carriers/hub-options"),
      ]);
      setData(meRes);
      setHubs(hubList);

      if (meRes.profile) {
        availForm.reset({
          days: (meRes.profile.availabilityJson?.days as CarrierAvailabilityInput["days"]) || [
            "MON",
            "WED",
            "FRI",
          ],
          startTime: meRes.profile.availabilityJson?.startTime || "07:30",
          endTime: meRes.profile.availabilityJson?.endTime || "19:00",
          homeHubIds: meRes.profile.homeHubIds,
        });
      }
    } catch (err) {
      setAvailErr((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [availForm]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function onSaveAvailability(values: CarrierAvailabilityInput) {
    setAvailMsg(null);
    setAvailErr(null);
    try {
      await apiFetchAuth("/carriers/me/availability", {
        method: "PATCH",
        body: JSON.stringify(values),
      });
      setAvailMsg("Availability windows and home hubs saved.");
      await loadData();
    } catch (err) {
      setAvailErr((err as Error).message);
    }
  }

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="rounded-2xl border border-slate-200 bg-white p-6 text-xs text-slate-600"
      >
        Loading carrier verification and vehicle profile...
      </div>
    );
  }

  if (!data?.onboarded || !data.profile) {
    return <CarrierOnboardingWizard onSubmitted={loadData} />;
  }

  const profile = data.profile;
  const latestKyc = profile.kycVerifications[0];
  const vehicle = profile.vehicles[0];
  const selectedDays = availForm.watch("days");
  const selectedHubIds = availForm.watch("homeHubIds");
  const isSuspended = profile.kycStatus === "SUSPENDED";
  const isRejected = profile.kycStatus === "REJECTED";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Carrier Verification &amp; Availability
          </h1>
          <p className="text-xs text-slate-600">
            Digital Badge:{" "}
            <span className="font-mono font-bold text-[#0b6e4f]">
              {profile.digitalBadgeCode}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {profile.kycStatus === "VERIFIED" && (
            <>
              <Link
                href="/carrier/work"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b6e4f] px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#095940]"
              >
                <Compass className="h-3.5 w-3.5" /> Find Work{" "}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/carrier/digital-id"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#0b6e4f]/30 bg-emerald-50 px-3 py-2 text-xs font-bold text-[#0b6e4f] hover:bg-emerald-100"
              >
                <BadgeCheck className="h-3.5 w-3.5" /> Digital ID
              </Link>
            </>
          )}
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-800">
            {profile.tier}
          </span>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              profile.kycStatus === "VERIFIED"
                ? "bg-emerald-100 text-emerald-800"
                : isRejected || isSuspended
                  ? "bg-rose-100 text-rose-800"
                  : "bg-amber-100 text-amber-800"
            }`}
          >
            {profile.kycStatus}
          </span>
        </div>
      </div>

      {isSuspended && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-300 bg-rose-50 p-4 text-xs text-rose-950 flex items-start gap-2.5"
        >
          <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
          <div>
            <strong>Account Suspended:</strong> Your carrier operational privileges
            are currently suspended.{" "}
            {latestKyc?.rejectionReason ? `Reason: ${latestKyc.rejectionReason}` : ""}
            {" "}Contact Operations &amp; Compliance if you believe this was in error.
          </div>
        </div>
      )}

      {isRejected && (
        <div className="space-y-4">
          <div
            role="alert"
            className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 flex items-start gap-2"
          >
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
            <div>
              <strong>KYC Resubmission Required:</strong>{" "}
              {latestKyc?.rejectionReason || "Please review and resubmit updated KYC documents."}
            </div>
          </div>
          <CarrierOnboardingWizard onSubmitted={loadData} />
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center gap-2">
            <BadgeCheck className="h-4 w-4 text-[#0b6e4f]" />
            <span className="text-xs font-bold uppercase text-slate-500">
              Identity Verification
            </span>
          </CardHeader>
          <CardContent className="space-y-1 text-xs">
            <div className="font-bold text-slate-900">
              {latestKyc?.idType}: {latestKyc?.idNumberMasked}
            </div>
            <div className="text-slate-500">
              Agreements: No-Union-Requirement Contractor ✓ · Anti-Harassment ✓
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center gap-2">
            <Car className="h-4 w-4 text-[#0b6e4f]" />
            <span className="text-xs font-bold uppercase text-slate-500">
              Registered Vehicle
            </span>
          </CardHeader>
          <CardContent className="space-y-1 text-xs">
            <div className="font-bold text-slate-900">
              {vehicle?.vehicleType} · {vehicle?.plateNumber} (
              {vehicle?.ownershipType || "OWNED"})
            </div>
            <div className="text-slate-500">
              Capacity: {vehicle?.maxWeightKg} kg / {vehicle?.maxVolumeLiters} L
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Availability Settings */}
      <Card>
        <CardHeader className="flex flex-row items-center gap-2">
          <CalendarClock className="h-4 w-4 text-[#0b6e4f]" />
          <h2 className="text-sm font-bold text-slate-900">
            Availability Windows &amp; Home Hubs
          </h2>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={availForm.handleSubmit(onSaveAvailability)}
            className="space-y-4 text-xs"
          >
            <div className="flex flex-wrap gap-2">
              {DAYS.map((day) => {
                const active = selectedDays.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    disabled={isSuspended || isRejected}
                    onClick={() => {
                      const next = active
                        ? selectedDays.filter((d) => d !== day)
                        : [...selectedDays, day];
                      availForm.setValue("days", next, { shouldValidate: true });
                    }}
                    className={`rounded-lg px-3 py-1.5 font-bold disabled:opacity-50 ${
                      active
                        ? "bg-[#0b6e4f] text-white"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-3 max-w-sm">
              <div>
                <label
                  htmlFor="avail-start"
                  className="mb-1 block font-semibold text-slate-700"
                >
                  Start Time
                </label>
                <input
                  id="avail-start"
                  type="time"
                  disabled={isSuspended || isRejected}
                  {...availForm.register("startTime")}
                  className="w-full rounded-xl border border-slate-300 px-3 py-1.5"
                />
              </div>
              <div>
                <label
                  htmlFor="avail-end"
                  className="mb-1 block font-semibold text-slate-700"
                >
                  End Time
                </label>
                <input
                  id="avail-end"
                  type="time"
                  disabled={isSuspended || isRejected}
                  {...availForm.register("endTime")}
                  className="w-full rounded-xl border border-slate-300 px-3 py-1.5"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {hubs.map((hub) => {
                const checked = selectedHubIds.includes(hub.id);
                return (
                  <label
                    key={hub.id}
                    className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      disabled={isSuspended || isRejected}
                      checked={checked}
                      onChange={() => {
                        const next = checked
                          ? selectedHubIds.filter((id) => id !== hub.id)
                          : [...selectedHubIds, hub.id];
                        availForm.setValue("homeHubIds", next, {
                          shouldValidate: true,
                        });
                      }}
                      className="accent-[#0b6e4f]"
                    />
                    <span className="font-semibold text-slate-800">
                      {hub.code} · {hub.name}
                    </span>
                  </label>
                );
              })}
            </div>

            {availErr && (
              <p
                role="alert"
                className="rounded-xl bg-rose-50 px-3 py-2 font-medium text-rose-900"
              >
                {availErr}
              </p>
            )}
            {availMsg && (
              <p
                role="status"
                className="rounded-xl bg-emerald-50 px-3 py-2 font-medium text-emerald-900"
              >
                {availMsg}
              </p>
            )}

            <Button
              type="submit"
              disabled={
                isSuspended || isRejected || availForm.formState.isSubmitting
              }
            >
              {availForm.formState.isSubmitting
                ? "Saving..."
                : "Save Availability Settings"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
