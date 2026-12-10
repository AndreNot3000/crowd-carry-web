"use client";

import React, { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import {
  BadgeCheck,
  Car,
  CheckCircle2,
  FileCheck2,
  ShieldCheck,
  Upload,
} from "lucide-react";
import {
  CarrierOnboardingSchema,
  type CarrierOnboardingInput,
} from "@crowdcarry/api-contracts";
import { Role } from "@crowdcarry/shared-types";
import { apiFetchAuth } from "@/lib/api-client";
import { uploadFileViaPresign } from "@/lib/upload-client";
import { useSessionStore } from "@/stores/session.store";
import { Button } from "@/components/ui/button";

export interface HubOption {
  id: string;
  code: string;
  name: string;
  city: string;
  address: string;
  premisesType: string;
}

export function CarrierOnboardingWizard({
  onSubmitted,
}: {
  onSubmitted?: () => void;
}) {
  const { roles, setRoles } = useSessionStore();
  const [hubs, setHubs] = useState<HubOption[]>([]);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const form = useForm<CarrierOnboardingInput>({
    resolver: zodResolver(CarrierOnboardingSchema),
    defaultValues: {
      dateOfBirth: "",
      idType: "NIN",
      idNumber: "",
      selfieKey: "",
      idFrontKey: "",
      vehicleType: "Sedan",
      plateNumber: "",
      ownershipType: "OWNED",
      makeModel: "",
      maxWeightKg: 15,
      maxVolumeLiters: 150,
      vehiclePhotoKey: "",
      ownershipDocKey: "",
      ownershipDocSha256: "",
      homeHubIds: [],
      noUnionAgreementAccepted: undefined as unknown as true,
      antiHarassmentAccepted: undefined as unknown as true,
    },
  });

  useEffect(() => {
    apiFetchAuth<HubOption[]>("/carriers/hub-options")
      .then((list) => {
        setHubs(list);
        if (list.length > 0 && form.getValues("homeHubIds").length === 0) {
          form.setValue("homeHubIds", [list[0].id]);
        }
      })
      .catch(() => {
        // handled when submitting
      });
  }, [form]);

  const weightVal = form.watch("maxWeightKg") || 0;
  const volVal = form.watch("maxVolumeLiters") || 0;
  const prospectiveTier =
    weightVal >= 20 && volVal >= 200
      ? "TIER_3 (≤30 kg / 300 L)"
      : weightVal >= 10 && volVal >= 100
        ? "TIER_2 (≤15 kg / 150 L)"
        : "TIER_1 (≤5 kg / 50 L)";

  async function handleFileSelect(
    field: "selfieKey" | "idFrontKey" | "vehiclePhotoKey" | "ownershipDocKey",
    purpose: "KYC_SELFIE" | "KYC_ID_FRONT" | "VEHICLE_PHOTO" | "VEHICLE_DOCUMENT",
    file: File | undefined
  ) {
    if (!file) return;
    setErrorMsg(null);
    setUploadingField(field);
    try {
      const uploaded = await uploadFileViaPresign(file, purpose);
      form.setValue(field, uploaded.objectKey, { shouldValidate: true });
      if (field === "ownershipDocKey") {
        form.setValue("ownershipDocSha256", uploaded.sha256Hash, {
          shouldValidate: true,
        });
      }
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setUploadingField(null);
    }
  }

  function toggleHub(hubId: string) {
    const current = form.getValues("homeHubIds");
    const next = current.includes(hubId)
      ? current.filter((x) => x !== hubId)
      : [...current, hubId];
    form.setValue("homeHubIds", next, { shouldValidate: true });
  }

  async function onSubmit(values: CarrierOnboardingInput) {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await apiFetchAuth<{
        submitted: boolean;
        digitalBadgeCode: string;
        tier: string;
        kycStatus: string;
      }>("/carriers/onboarding", {
        method: "POST",
        body: JSON.stringify(values),
      });

      if (!roles.includes(Role.CARRIER)) {
        setRoles([...roles, Role.CARRIER]);
      }
      setSuccessMsg(
        `Onboarding submitted! Badge ${res.digitalBadgeCode} · ${res.tier} · Status: ${res.kycStatus}.`
      );
      onSubmitted?.();
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  }

  const selfieKey = form.watch("selfieKey");
  const idFrontKey = form.watch("idFrontKey");
  const vehiclePhotoKey = form.watch("vehiclePhotoKey");
  const ownershipDocKey = form.watch("ownershipDocKey");
  const selectedHubIds = form.watch("homeHubIds");

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <div className="border-b border-slate-100 pb-4">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-0.5 text-xs font-bold text-[#0b6e4f]">
          <BadgeCheck className="h-3.5 w-3.5" /> Carrier Onboarding Wizard
        </span>
        <h2 className="mt-2 text-xl font-extrabold text-slate-900">
          Identity, Vehicle Capacity &amp; Independent Contractor Agreements
        </h2>
        <p className="text-xs text-slate-500">
          Documents upload directly to CrowdCarry&apos;s private encrypted bucket
          and undergo server-side file signature verification (max 5 MB,
          JPEG/PNG/WebP/PDF).
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-900"
        >
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900"
        >
          {successMsg}
        </div>
      )}

      {/* Section 1: Identity & KYC Documents */}
      <div className="space-y-4">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#0b6e4f]" />
          1. Government Identity &amp; Selfie Verification
        </h3>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="carrier-dob"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Date of Birth (18+ required)
            </label>
            <input
              id="carrier-dob"
              type="date"
              {...form.register("dateOfBirth")}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            {form.formState.errors.dateOfBirth && (
              <p role="alert" className="mt-1 text-xs text-rose-600">
                {form.formState.errors.dateOfBirth.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="carrier-id-type"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Government ID Type
            </label>
            <select
              id="carrier-id-type"
              {...form.register("idType")}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="NIN">NIN (NIMC)</option>
              <option value="DRIVERS_LICENSE">FRSC Driver&apos;s License</option>
              <option value="PASSPORT">Nigerian Int&apos;l Passport</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="carrier-id-number"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              ID Number (AES-256 Encrypted)
            </label>
            <input
              id="carrier-id-number"
              type="text"
              placeholder="11-digit NIN or License No."
              {...form.register("idNumber")}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
            />
            {form.formState.errors.idNumber && (
              <p role="alert" className="mt-1 text-xs text-rose-600">
                {form.formState.errors.idNumber.message}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-dashed border-slate-300 p-3.5 text-xs">
            <label
              htmlFor="carrier-selfie-file"
              className="font-semibold text-slate-800 block mb-1.5"
            >
              Selfie Liveness Photo (JPEG/PNG/WebP)
            </label>
            <input
              id="carrier-selfie-file"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) =>
                handleFileSelect("selfieKey", "KYC_SELFIE", e.target.files?.[0])
              }
              className="block w-full text-xs text-slate-600"
            />
            {uploadingField === "selfieKey" && (
              <p className="mt-1 text-amber-700 flex items-center gap-1">
                <Upload className="h-3 w-3" /> Uploading &amp; verifying signature...
              </p>
            )}
            {selfieKey && (
              <p className="mt-1 text-emerald-700 flex items-center gap-1 font-mono truncate">
                <CheckCircle2 className="h-3 w-3 shrink-0" /> Verified &amp; Uploaded
              </p>
            )}
            {form.formState.errors.selfieKey && (
              <p role="alert" className="mt-1 text-rose-600">
                {form.formState.errors.selfieKey.message}
              </p>
            )}
          </div>

          <div className="rounded-xl border border-dashed border-slate-300 p-3.5 text-xs">
            <label
              htmlFor="carrier-id-file"
              className="font-semibold text-slate-800 block mb-1.5"
            >
              Government ID Front (Image or PDF)
            </label>
            <input
              id="carrier-id-file"
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={(e) =>
                handleFileSelect("idFrontKey", "KYC_ID_FRONT", e.target.files?.[0])
              }
              className="block w-full text-xs text-slate-600"
            />
            {uploadingField === "idFrontKey" && (
              <p className="mt-1 text-amber-700 flex items-center gap-1">
                <Upload className="h-3 w-3" /> Uploading &amp; verifying signature...
              </p>
            )}
            {idFrontKey && (
              <p className="mt-1 text-emerald-700 flex items-center gap-1 font-mono truncate">
                <CheckCircle2 className="h-3 w-3 shrink-0" /> Verified &amp; Uploaded
              </p>
            )}
            {form.formState.errors.idFrontKey && (
              <p role="alert" className="mt-1 text-rose-600">
                {form.formState.errors.idFrontKey.message}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Section 2: Vehicle & Capacity */}
      <div className="space-y-4 border-t border-slate-100 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Car className="h-4 w-4 text-[#0b6e4f]" />
            2. Vehicle Registration &amp; Capacity
          </h3>
          <span className="rounded-full bg-emerald-100 px-3 py-0.5 text-[11px] font-bold text-[#0b6e4f]">
            Prospective Tier: {prospectiveTier}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div>
            <label
              htmlFor="carrier-vehicle-type"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Vehicle Type
            </label>
            <select
              id="carrier-vehicle-type"
              {...form.register("vehicleType")}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="Sedan">Sedan</option>
              <option value="Hatchback">Hatchback</option>
              <option value="SUV">SUV</option>
              <option value="Tricycle">Tricycle</option>
              <option value="Minibus">Minibus</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="carrier-ownership-type"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Vehicle Ownership
            </label>
            <select
              id="carrier-ownership-type"
              {...form.register("ownershipType")}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="OWNED">Personal / Owned</option>
              <option value="AUTHORIZED_THIRD_PARTY">
                Third-Party Authorized
              </option>
            </select>
          </div>
          <div>
            <label
              htmlFor="carrier-plate"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Plate Number
            </label>
            <input
              id="carrier-plate"
              type="text"
              placeholder="LAG-482-KX"
              {...form.register("plateNumber")}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono uppercase"
            />
            {form.formState.errors.plateNumber && (
              <p role="alert" className="mt-1 text-xs text-rose-600">
                {form.formState.errors.plateNumber.message}
              </p>
            )}
          </div>
          <div>
            <label
              htmlFor="carrier-make"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Make / Model (optional)
            </label>
            <input
              id="carrier-make"
              type="text"
              placeholder="Honda Accord 2016"
              {...form.register("makeModel")}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="carrier-max-weight"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Max Weight Capacity (kg · v1 max 30 kg)
            </label>
            <input
              id="carrier-max-weight"
              type="number"
              step="0.5"
              {...form.register("maxWeightKg", { valueAsNumber: true })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            {form.formState.errors.maxWeightKg && (
              <p role="alert" className="mt-1 text-xs text-rose-600">
                {form.formState.errors.maxWeightKg.message}
              </p>
            )}
          </div>
          <div>
            <label
              htmlFor="carrier-max-volume"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Max Boot Volume (Liters · v1 max 300 L)
            </label>
            <input
              id="carrier-max-volume"
              type="number"
              {...form.register("maxVolumeLiters", { valueAsNumber: true })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            {form.formState.errors.maxVolumeLiters && (
              <p role="alert" className="mt-1 text-xs text-rose-600">
                {form.formState.errors.maxVolumeLiters.message}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-dashed border-slate-300 p-3.5 text-xs">
            <label
              htmlFor="carrier-vehicle-photo"
              className="font-semibold text-slate-800 block mb-1.5"
            >
              Vehicle Photo (showing plate)
            </label>
            <input
              id="carrier-vehicle-photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) =>
                handleFileSelect(
                  "vehiclePhotoKey",
                  "VEHICLE_PHOTO",
                  e.target.files?.[0]
                )
              }
              className="block w-full text-xs text-slate-600"
            />
            {uploadingField === "vehiclePhotoKey" && (
              <p className="mt-1 text-amber-700">Uploading &amp; verifying...</p>
            )}
            {vehiclePhotoKey && (
              <p className="mt-1 text-emerald-700 flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3" /> Verified &amp; Uploaded
              </p>
            )}
            {form.formState.errors.vehiclePhotoKey && (
              <p role="alert" className="mt-1 text-rose-600">
                {form.formState.errors.vehiclePhotoKey.message}
              </p>
            )}
          </div>

          <div className="rounded-xl border border-dashed border-slate-300 p-3.5 text-xs">
            <label
              htmlFor="carrier-ownership-doc"
              className="font-semibold text-slate-800 block mb-1.5"
            >
              Proof of Ownership or Third-Party Authorization (Image/PDF)
            </label>
            <input
              id="carrier-ownership-doc"
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={(e) =>
                handleFileSelect(
                  "ownershipDocKey",
                  "VEHICLE_DOCUMENT",
                  e.target.files?.[0]
                )
              }
              className="block w-full text-xs text-slate-600"
            />
            {uploadingField === "ownershipDocKey" && (
              <p className="mt-1 text-amber-700">Uploading &amp; verifying...</p>
            )}
            {ownershipDocKey && (
              <p className="mt-1 text-emerald-700 flex items-center gap-1">
                <FileCheck2 className="h-3 w-3" /> Verified &amp; SHA-256 hashed
              </p>
            )}
            {form.formState.errors.ownershipDocKey && (
              <p role="alert" className="mt-1 text-rose-600">
                {form.formState.errors.ownershipDocKey.message}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Section 3: Home Hubs & Mandatory Agreements */}
      <div className="space-y-4 border-t border-slate-100 pt-5">
        <h3 className="text-sm font-bold text-slate-900">
          3. Preferred Private Home Hubs &amp; Agreements
        </h3>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {hubs.map((hub) => {
            const checked = selectedHubIds.includes(hub.id);
            return (
              <label
                key={hub.id}
                className={`flex items-start gap-2 rounded-xl border p-2.5 text-xs cursor-pointer ${
                  checked
                    ? "border-[#0b6e4f] bg-emerald-50/60"
                    : "border-slate-200"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleHub(hub.id)}
                  className="mt-0.5 accent-[#0b6e4f]"
                />
                <div>
                  <div className="font-bold text-slate-900">
                    {hub.code} · {hub.name}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {hub.city} · {hub.premisesType}
                  </div>
                </div>
              </label>
            );
          })}
        </div>
        {form.formState.errors.homeHubIds && (
          <p role="alert" className="text-xs text-rose-600">
            {form.formState.errors.homeHubIds.message}
          </p>
        )}

        <div className="space-y-2.5 rounded-xl bg-slate-50 p-4 text-xs text-slate-700">
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              {...form.register("noUnionAgreementAccepted")}
              className="mt-0.5 h-4 w-4 accent-[#0b6e4f]"
            />
            <span>
              <strong>
                Independent Contractor (No Union Requirement) Agreement (v1.0):
              </strong>{" "}
              I act as an independent contractor picking up parcels strictly at
              private contracted CrowdCarry hubs with zero roadside cash
              handling. CrowdCarry does not require carriers to join or
              affiliate with any transport union, and nothing herein restricts
              my lawful right of association.
            </span>
          </label>
          {form.formState.errors.noUnionAgreementAccepted && (
            <p role="alert" className="text-rose-600">
              {form.formState.errors.noUnionAgreementAccepted.message}
            </p>
          )}

          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              {...form.register("antiHarassmentAccepted")}
              className="mt-0.5 h-4 w-4 accent-[#0b6e4f]"
            />
            <span>
              <strong>Anti-Harassment Policy (v1.0):</strong> I agree to
              CrowdCarry&apos;s zero-tolerance anti-harassment policy and
              incident reporting obligations.
            </span>
          </label>
          {form.formState.errors.antiHarassmentAccepted && (
            <p role="alert" className="text-rose-600">
              {form.formState.errors.antiHarassmentAccepted.message}
            </p>
          )}
        </div>
      </div>

      <Button
        type="submit"
        className="w-full"
        disabled={form.formState.isSubmitting || uploadingField !== null}
      >
        {form.formState.isSubmitting
          ? "Submitting Onboarding..."
          : "Submit Carrier Onboarding & KYC"}
      </Button>
    </form>
  );
}
