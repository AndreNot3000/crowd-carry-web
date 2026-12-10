"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useFieldArray, useForm } from "react-hook-form";
import { z } from "zod";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Copy,
  MapPin,
  PackagePlus,
  Plus,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import {
  DELIVERY_WINDOWS,
  NigerianPhoneSchema,
  PARCEL_ITEM_CATEGORIES,
  ParcelItemSchema,
} from "@crowdcarry/api-contracts";
import { apiFetch, apiFetchAuth } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { QrCodeDisplay } from "@/components/ui/QrCodeDisplay";
import { PayParcelPanel } from "../components/PayParcelPanel";

interface PublicHub {
  id: string;
  code: string;
  name: string;
  city: string;
  address: string;
  premisesType: string;
  operatingHours?: { open?: string; close?: string } | null;
}

interface QuoteResponse {
  pickupHub: { id: string; code: string; name: string; city: string };
  destinationHub: { id: string; code: string; name: string; city: string };
  straightLineKm: number;
  roadFactor: number;
  distanceKm: number;
  tierRequired: string;
  baseFareKobo: number;
  distanceFeeKobo: number;
  sizeSurchargeKobo: number;
  surgeMultiplier: number;
  insuranceFeeKobo: number;
  totalKobo: number;
  currency: string;
}

interface CreatedParcelResponse {
  id: string;
  trackingCode: string;
  status: string;
  tierRequired: string;
  distanceKm: number;
  priceTotalKobo: number;
  parcelQrPayload: string;
  deliveryPortalToken: string;
  deliveryPortalPath: string;
  dropoffInstructions: {
    hubCode: string;
    hubName: string;
    address: string;
    operatingHours?: { open?: string; close?: string } | null;
    message: string;
  };
}

const FormSchema = z
  .object({
    pickupHubId: z.string().uuid("Select Pickup Hub A"),
    destinationHubId: z.string().uuid("Select Destination Hub B"),
    recipientName: z.string().trim().min(2, "Receiver legal name required").max(120),
    recipientPhone: NigerianPhoneSchema,
    deliveryWindow: z.enum(DELIVERY_WINDOWS),
    declaredValueNgn: z.number().min(0).max(5_000_000),
    insured: z.boolean(),
    prohibitedAttested: z.boolean().refine((v) => v === true, {
      message: "You must accept the prohibited-items declaration.",
    }),
    items: z.array(ParcelItemSchema).min(1).max(20),
  })
  .refine((d) => d.pickupHubId !== d.destinationHubId, {
    message: "Pickup Hub A and Destination Hub B must be different.",
    path: ["destinationHubId"],
  })
  .refine(
    (d) => d.items.reduce((acc, i) => acc + i.weightKg, 0) <= 30,
    { message: "Total parcel weight cannot exceed 30 kg.", path: ["items"] }
  )
  .refine(
    (d) => d.items.reduce((acc, i) => acc + i.volumeLiter, 0) <= 300,
    { message: "Total parcel volume cannot exceed 300 L.", path: ["items"] }
  );

type FormValues = z.infer<typeof FormSchema>;

function formatNaira(kobo: number): string {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 2,
  }).format(kobo / 100);
}

function makeDraftKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `parcel-draft-${crypto.randomUUID()}`;
  }
  return `parcel-draft-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function CreateParcelWizard() {
  const [hubs, setHubs] = useState<PublicHub[]>([]);
  const [hubsLoaded, setHubsLoaded] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [quote, setQuote] = useState<QuoteResponse | null>(null);
  const [createdParcel, setCreatedParcel] =
    useState<CreatedParcelResponse | null>(null);
  const [draftKey, setDraftKey] = useState<string>(() => makeDraftKey());
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loadingQuote, setLoadingQuote] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(FormSchema),
    defaultValues: {
      pickupHubId: "",
      destinationHubId: "",
      recipientName: "",
      recipientPhone: "",
      deliveryWindow: "NEXT_DAY",
      declaredValueNgn: 15000,
      insured: false,
      prohibitedAttested: false,
      items: [
        {
          description: "",
          category: "Electronics & Gadgets",
          quantity: 1,
          weightKg: 3,
          volumeLiter: 25,
        },
      ],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "items",
  });

  useEffect(() => {
    apiFetch<PublicHub[]>("/hubs")
      .then((list) => {
        setHubs(list);
        if (list.length >= 2) {
          if (!form.getValues("pickupHubId")) {
            form.setValue("pickupHubId", list[0].id);
          }
          if (!form.getValues("destinationHubId")) {
            form.setValue("destinationHubId", list[1].id);
          }
        }
      })
      .catch((err) => setErrorMsg((err as Error).message))
      .finally(() => setHubsLoaded(true));
  }, [form]);

  const itemsWatch = form.watch("items");
  const totalWeight = itemsWatch.reduce(
    (s, i) => s + (Number(i.weightKg) || 0),
    0
  );
  const totalVolume = itemsWatch.reduce(
    (s, i) => s + (Number(i.volumeLiter) || 0),
    0
  );
  const prospectiveTier =
    totalWeight > 30 || totalVolume > 300
      ? "EXCEEDS v1 LIMIT (>30kg / >300L)"
      : totalWeight <= 5 && totalVolume <= 50
        ? "TIER_1"
        : totalWeight <= 15 && totalVolume <= 150
          ? "TIER_2"
          : "TIER_3";

  async function goToStep2() {
    setErrorMsg(null);
    const valid = await form.trigger([
      "pickupHubId",
      "destinationHubId",
      "recipientName",
      "recipientPhone",
      "deliveryWindow",
    ]);
    if (valid) setStep(2);
  }

  async function requestQuoteAndProceed() {
    setErrorMsg(null);
    const valid = await form.trigger([
      "items",
      "declaredValueNgn",
      "insured",
      "prohibitedAttested",
    ]);
    if (!valid) return;

    const values = form.getValues();
    setLoadingQuote(true);
    try {
      const q = await apiFetchAuth<QuoteResponse>("/parcels/quote", {
        method: "POST",
        body: JSON.stringify({
          pickupHubId: values.pickupHubId,
          destinationHubId: values.destinationHubId,
          weightKg: Number(totalWeight.toFixed(2)),
          volumeLiters: Number(totalVolume.toFixed(2)),
          declaredValueKobo: Math.round((values.declaredValueNgn || 0) * 100),
          insured: values.insured,
        }),
      });
      setQuote(q);
      setStep(3);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setLoadingQuote(false);
    }
  }

  async function onCreateParcel(values: FormValues) {
    setErrorMsg(null);
    try {
      const created = await apiFetchAuth<CreatedParcelResponse>("/parcels", {
        method: "POST",
        headers: { "Idempotency-Key": draftKey },
        body: JSON.stringify({
          pickupHubId: values.pickupHubId,
          destinationHubId: values.destinationHubId,
          recipientName: values.recipientName,
          recipientPhone: values.recipientPhone,
          deliveryWindow: values.deliveryWindow,
          declaredValueKobo: Math.round((values.declaredValueNgn || 0) * 100),
          insured: values.insured,
          prohibitedAttested: values.prohibitedAttested,
          items: values.items,
        }),
      });
      setCreatedParcel(created);
      setStep(4);
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  }

  if (step === 4 && createdParcel) {
    return (
      <Card>
        <CardHeader className="border-b border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-0.5 text-xs font-bold text-emerald-900">
                <CheckCircle2 className="h-3.5 w-3.5" /> Parcel Created ({createdParcel.status})
              </span>
              <h2 className="mt-2 text-xl font-extrabold text-slate-900">
                Tracking Code:{" "}
                <span className="font-mono text-[#0b6e4f]">
                  {createdParcel.trackingCode}
                </span>
              </h2>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-500">Authoritative Total</div>
              <div className="text-xl font-black text-slate-900">
                {formatNaira(createdParcel.priceTotalKobo)}
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-6 space-y-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-12 items-start">
            <div className="md:col-span-5 flex justify-center">
              <QrCodeDisplay
                value={createdParcel.parcelQrPayload}
                label={createdParcel.trackingCode}
              />
            </div>

            <div className="md:col-span-7 space-y-4 text-xs">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 space-y-1.5">
                <div className="font-bold text-emerald-950 flex items-center gap-1.5">
                  <Building2 className="h-4 w-4 text-[#0b6e4f]" />
                  Drop-Off Instructions — {createdParcel.dropoffInstructions.hubCode} (
                  {createdParcel.dropoffInstructions.hubName})
                </div>
                <p className="text-emerald-900">
                  {createdParcel.dropoffInstructions.address}
                </p>
                <p className="text-emerald-800">
                  {createdParcel.dropoffInstructions.message}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
                <div className="font-bold text-slate-900">
                  Receiver Delivery Portal Token (Share securely with recipient)
                </div>
                <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-[11px] text-slate-800">
                  <span className="truncate">{createdParcel.deliveryPortalPath}</span>
                  <button
                    type="button"
                    onClick={() =>
                      navigator.clipboard?.writeText(createdParcel.deliveryPortalPath)
                    }
                    className="inline-flex shrink-0 items-center gap-1 text-[#0b6e4f] font-semibold"
                  >
                    <Copy className="h-3 w-3" /> Copy
                  </button>
                </div>
              </div>

              <PayParcelPanel
                parcelId={createdParcel.id}
                trackingCode={createdParcel.trackingCode}
                amountKobo={createdParcel.priceTotalKobo}
              />

              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/shipper/parcels/${createdParcel.id}`}
                  className="rounded-xl bg-[#0b6e4f] px-4 py-2 text-xs font-semibold text-white"
                >
                  Open Parcel Details
                </Link>
                <Link
                  href="/shipper/parcels"
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  View My Parcels
                </Link>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    form.reset();
                    setDraftKey(makeDraftKey());
                    setQuote(null);
                    setCreatedParcel(null);
                    setStep(1);
                  }}
                >
                  Create Another Parcel
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <form
      onSubmit={form.handleSubmit(onCreateParcel)}
      className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-0.5 text-xs font-bold text-[#0b6e4f]">
            <PackagePlus className="h-3.5 w-3.5" /> Step {step} of 3
          </span>
          <h2 className="mt-1.5 text-xl font-extrabold text-slate-900">
            Create Hub-to-Hub Parcel Order
          </h2>
        </div>
        <div className="flex gap-1.5 text-[11px] font-bold">
          {[1, 2, 3].map((n) => (
            <span
              key={n}
              className={`rounded-lg px-2.5 py-1 ${
                step === n
                  ? "bg-[#0d2018] text-white"
                  : step > n
                    ? "bg-emerald-100 text-emerald-900"
                    : "bg-slate-100 text-slate-500"
              }`}
            >
              {n === 1 ? "Route & Receiver" : n === 2 ? "Items & Policy" : "Server Quote"}
            </span>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-900"
        >
          {errorMsg}
        </div>
      )}

      {step === 1 && (
        <div className="space-y-4 text-xs">
          {hubsLoaded && hubs.length < 2 && (
            <div
              role="alert"
              className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950"
            >
              At least two active contracted hubs are required to place a
              hub-to-hub parcel order. Please check back shortly.
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                Pickup Hub A (Private Commercial Drop-off)
              </label>
              <select
                {...form.register("pickupHubId")}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">Select Pickup Hub...</option>
                {hubs.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.code} · {h.name} ({h.city})
                  </option>
                ))}
              </select>
              {form.formState.errors.pickupHubId && (
                <p role="alert" className="mt-1 text-rose-600">
                  {form.formState.errors.pickupHubId.message}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                Destination Hub B
              </label>
              <select
                {...form.register("destinationHubId")}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">Select Destination Hub...</option>
                {hubs.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.code} · {h.name} ({h.city})
                  </option>
                ))}
              </select>
              {form.formState.errors.destinationHubId && (
                <p role="alert" className="mt-1 text-rose-600">
                  {form.formState.errors.destinationHubId.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                Receiver Full Name
              </label>
              <input
                type="text"
                placeholder="e.g., Chinedu Obi"
                {...form.register("recipientName")}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              {form.formState.errors.recipientName && (
                <p role="alert" className="mt-1 text-rose-600">
                  {form.formState.errors.recipientName.message}
                </p>
              )}
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                Receiver Nigerian Phone
              </label>
              <input
                type="tel"
                placeholder="+2348039998877 or 0803..."
                {...form.register("recipientPhone")}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
              />
              {form.formState.errors.recipientPhone && (
                <p role="alert" className="mt-1 text-rose-600">
                  {form.formState.errors.recipientPhone.message}
                </p>
              )}
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                Delivery Window
              </label>
              <select
                {...form.register("deliveryWindow")}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="SAME_DAY">Same-Day Express</option>
                <option value="NEXT_DAY">Next-Day Standard</option>
                <option value="FLEXIBLE_48H">Flexible (24–48 Hours)</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button type="button" onClick={goToStep2}>
              Continue to Items <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-4 py-2.5">
            <div>
              Totals:{" "}
              <strong>{totalWeight.toFixed(2)} kg / 30 kg</strong> ·{" "}
              <strong>{totalVolume.toFixed(1)} L / 300 L</strong>
            </div>
            <span className="rounded-full bg-emerald-100 px-3 py-0.5 font-bold text-[#0b6e4f]">
              {prospectiveTier}
            </span>
          </div>

          <div className="space-y-3">
            {fields.map((field, index) => (
              <div
                key={field.id}
                className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-12 items-end"
              >
                <div className="sm:col-span-4">
                  <label className="mb-1 block font-semibold">Item Description</label>
                  <input
                    type="text"
                    placeholder="e.g., Sealed carton of phone chargers"
                    {...form.register(`items.${index}.description`)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block font-semibold">Category</label>
                  <select
                    {...form.register(`items.${index}.category`)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                  >
                    {PARCEL_ITEM_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-1">
                  <label className="mb-1 block font-semibold">Qty</label>
                  <input
                    type="number"
                    {...form.register(`items.${index}.quantity`, {
                      valueAsNumber: true,
                    })}
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold">Line Weight (kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    {...form.register(`items.${index}.weightKg`, {
                      valueAsNumber: true,
                    })}
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5"
                  />
                </div>
                <div className="sm:col-span-2 flex items-end gap-1.5">
                  <div className="flex-1">
                    <label className="mb-1 block font-semibold">Line Vol (L)</label>
                    <input
                      type="number"
                      step="0.5"
                      {...form.register(`items.${index}.volumeLiter`, {
                        valueAsNumber: true,
                      })}
                      className="w-full rounded-lg border border-slate-300 px-2 py-1.5"
                    />
                  </div>
                  {fields.length > 1 && (
                    <button
                      type="button"
                      onClick={() => remove(index)}
                      aria-label="Remove item"
                      className="rounded-lg border border-rose-200 p-2 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}

            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                append({
                  description: "",
                  category: "Other General Goods",
                  quantity: 1,
                  weightKg: 1,
                  volumeLiter: 10,
                })
              }
            >
              <Plus className="h-3.5 w-3.5" /> Add Another Item
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 border-t border-slate-100 pt-4">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                Declared Parcel Value (₦ NGN)
              </label>
              <input
                type="number"
                {...form.register("declaredValueNgn", { valueAsNumber: true })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 p-3 cursor-pointer">
              <input
                type="checkbox"
                {...form.register("insured")}
                className="mt-0.5 h-4 w-4 accent-[#0b6e4f]"
              />
              <span>
                <strong>Optional Parcel Protection (1.5%):</strong> Cover declared
                value against verified loss or seal-tamper damage.
              </span>
            </label>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-2">
            <label className="flex items-start gap-2.5 cursor-pointer text-amber-950">
              <input
                type="checkbox"
                {...form.register("prohibitedAttested")}
                className="mt-0.5 h-4 w-4 accent-[#0b6e4f]"
              />
              <span>
                <strong>Mandatory Prohibited-Items Declaration:</strong> I declare
                this parcel contains no firearms, explosives, narcotics, hazardous
                flammables, counterfeit currency, perishable cold-chain cargo, or
                contraband, and consent to visual inspection prior to Hub A sealing.
              </span>
            </label>
            {form.formState.errors.prohibitedAttested && (
              <p role="alert" className="text-rose-700 font-semibold">
                {form.formState.errors.prohibitedAttested.message}
              </p>
            )}
          </div>

          <div className="flex justify-between pt-2">
            <Button type="button" variant="outline" onClick={() => setStep(1)}>
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
            <Button
              type="button"
              onClick={requestQuoteAndProceed}
              disabled={loadingQuote}
            >
              {loadingQuote ? "Calculating Quote..." : "Get Server Quotation"}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {step === 3 && quote && (
        <div className="space-y-5 text-xs">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[#0b6e4f]" />
                {quote.pickupHub.code} → {quote.destinationHub.code} (
                {quote.distanceKm} km route · {quote.tierRequired})
              </div>
              <span className="text-[11px] text-slate-500">
                Road factor {quote.roadFactor}x on {quote.straightLineKm} km PostGIS line
              </span>
            </div>

            <div className="space-y-1.5 text-slate-700">
              <div className="flex justify-between">
                <span>Base Hub-to-Hub Fare</span>
                <span className="font-mono">{formatNaira(quote.baseFareKobo)}</span>
              </div>
              <div className="flex justify-between">
                <span>Distance Charge ({quote.distanceKm} km)</span>
                <span className="font-mono">{formatNaira(quote.distanceFeeKobo)}</span>
              </div>
              <div className="flex justify-between">
                <span>Tier Size Surcharge ({quote.tierRequired})</span>
                <span className="font-mono">{formatNaira(quote.sizeSurchargeKobo)}</span>
              </div>
              <div className="flex justify-between">
                <span>Optional Protection Insurance</span>
                <span className="font-mono">{formatNaira(quote.insuranceFeeKobo)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-black text-slate-900">
                <span>Authoritative Server Total</span>
                <span>{formatNaira(quote.totalKobo)}</span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-3 text-[11px] text-slate-600 flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-[#0b6e4f] shrink-0" />
            Parcel starts in <strong>CREATED</strong> status pending Paystack payment
            verification (`P2-C4`/`P2-C5`). Prices are locked server-side.
          </div>

          <div className="flex justify-between">
            <Button type="button" variant="outline" onClick={() => setStep(2)}>
              <ArrowLeft className="h-4 w-4" /> Edit Items
            </Button>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting
                ? "Creating Parcel & Generating QR..."
                : "Confirm Order & Generate QR"}
            </Button>
          </div>
        </div>
      )}
    </form>
  );
}
