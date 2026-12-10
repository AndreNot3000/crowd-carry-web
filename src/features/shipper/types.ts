export interface HubBrief {
  id: string;
  code: string;
  name: string;
  city: string;
  address?: string;
  operatingHours?: { open?: string; close?: string } | null;
}

export interface ParcelPaymentSummary {
  id: string;
  reference: string;
  provider: string;
  amountKobo: number;
  status: "INITIALIZED" | "VERIFIED" | "FAILED" | "REFUNDED" | string;
  verifiedAt?: string | null;
  createdAt: string;
}

export interface ShipperParcelSummary {
  id: string;
  trackingCode: string;
  status: string;
  tierRequired: string;
  totalWeightKg: number;
  totalVolumeLiters: number;
  distanceKm: number;
  declaredValueKobo: number;
  priceTotalKobo: number;
  carrierPayoutKobo: number;
  platformFeeKobo: number;
  insuranceFeeKobo: number;
  insured: boolean;
  recipientName: string;
  recipientPhone: string;
  deliveryWindow: string;
  parcelQrPayload: string;
  createdAt: string;
  pickupHub: HubBrief;
  destinationHub: HubBrief;
  payments?: ParcelPaymentSummary[];
  items?: Array<{
    id: string;
    description: string;
    category: string;
    quantity: number;
    weightKg: number;
    volumeLiter: number;
  }>;
}

export interface CustodyEventRecord {
  id: string;
  seq: number;
  eventType: string;
  fromStatus?: string | null;
  toStatus?: string | null;
  hubId?: string | null;
  notes?: string | null;
  occurredAt: string;
}

export interface ShipperParcelDetail extends ShipperParcelSummary {
  custodyEvents: CustodyEventRecord[];
  payments: ParcelPaymentSummary[];
}

export interface ShipperPaymentRecord {
  id: string;
  parcelId: string;
  provider: string;
  reference: string;
  amountKobo: number;
  status: "INITIALIZED" | "VERIFIED" | "FAILED" | "REFUNDED" | string;
  verifiedAt?: string | null;
  createdAt: string;
  parcel: {
    id: string;
    trackingCode: string;
    status: string;
    pickupHub: { code: string; city: string };
    destinationHub: { code: string; city: string };
  };
}

export function formatNaira(kobo: number): string {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
  }).format((kobo || 0) / 100);
}

export function parcelBadgeClass(status: string): string {
  switch (status) {
    case "DELIVERED":
      return "bg-emerald-100 text-emerald-900 border-emerald-200";
    case "IN_TRANSIT":
    case "RESERVED":
      return "bg-sky-100 text-sky-900 border-sky-200";
    case "AT_HUB_A":
    case "AT_HUB_B":
      return "bg-indigo-100 text-indigo-900 border-indigo-200";
    case "TAMPER_SUSPECTED":
    case "FAILED_DELIVERY":
    case "LOST":
      return "bg-rose-100 text-rose-900 border-rose-200";
    case "CANCELLED":
    case "RETURNED":
      return "bg-slate-200 text-slate-700 border-slate-300";
    default:
      return "bg-amber-100 text-amber-900 border-amber-200";
  }
}

export function paymentBadgeClass(status?: string): string {
  switch (status) {
    case "VERIFIED":
      return "bg-emerald-100 text-emerald-900 border-emerald-200";
    case "FAILED":
      return "bg-rose-100 text-rose-900 border-rose-200";
    case "REFUNDED":
      return "bg-slate-200 text-slate-800 border-slate-300";
    default:
      return "bg-amber-100 text-amber-900 border-amber-200";
  }
}

export function getLatestPayment(
  payments?: ParcelPaymentSummary[]
): ParcelPaymentSummary | undefined {
  if (!payments || payments.length === 0) return undefined;
  return (
    payments.find((p) => p.status === "VERIFIED") ||
    payments[0]
  );
}
