export enum Role {
  SHIPPER = "SHIPPER",
  RECEIVER = "RECEIVER",
  CARRIER = "CARRIER",
  HUB_OPERATOR = "HUB_OPERATOR",
  OPS = "OPS",
  FINANCE_COMPLIANCE = "FINANCE_COMPLIANCE",
  SUPER_ADMIN = "SUPER_ADMIN",
}

export enum CarrierTier {
  TIER_1 = "TIER_1", // <= 5 kg / 50 L
  TIER_2 = "TIER_2", // <= 15 kg / 150 L
  TIER_3 = "TIER_3", // <= 30 kg / 300 L
}

export enum KycStatus {
  NOT_STARTED = "NOT_STARTED",
  PENDING_REVIEW = "PENDING_REVIEW",
  VERIFIED = "VERIFIED",
  REJECTED = "REJECTED",
  SUSPENDED = "SUSPENDED",
}

export enum ParcelStatus {
  CREATED = "CREATED",
  AT_HUB_A = "AT_HUB_A",
  RESERVED = "RESERVED",
  IN_TRANSIT = "IN_TRANSIT",
  AT_HUB_B = "AT_HUB_B",
  DELIVERED = "DELIVERED",
  TAMPER_SUSPECTED = "TAMPER_SUSPECTED",
  FAILED_DELIVERY = "FAILED_DELIVERY",
  RETURNED = "RETURNED",
  LOST = "LOST",
  CANCELLED = "CANCELLED",
}

export enum IncidentCategory {
  ROADSIDE_HARASSMENT = "ROADSIDE_HARASSMENT",
  EXTORTION_DEMAND = "EXTORTION_DEMAND",
  HUB_DISPUTE = "HUB_DISPUTE",
  ACCIDENT = "ACCIDENT",
  PACKAGE_ISSUE = "PACKAGE_ISSUE",
  OTHER = "OTHER",
}

export enum OfflineSyncStatus {
  SAVED_LOCALLY = "SAVED_LOCALLY",
  WAITING_TO_SYNCHRONIZE = "WAITING_TO_SYNCHRONIZE",
  SYNCHRONIZING = "SYNCHRONIZING",
  CONFIRMED_BY_SERVER = "CONFIRMED_BY_SERVER",
  REJECTED_BY_SERVER = "REJECTED_BY_SERVER",
}

export const TIER_LIMITS: Record<
  CarrierTier,
  { maxWeightKg: number; maxVolumeLiters: number }
> = {
  [CarrierTier.TIER_1]: { maxWeightKg: 5, maxVolumeLiters: 50 },
  [CarrierTier.TIER_2]: { maxWeightKg: 15, maxVolumeLiters: 150 },
  [CarrierTier.TIER_3]: { maxWeightKg: 30, maxVolumeLiters: 300 },
};

export interface HealthStatusResponse {
  status: "ok" | "degraded";
  service: string;
  version: string;
  timestamp: string;
  checks: {
    database: "up" | "down";
    postgis: "up" | "down";
    redis: "up" | "down";
  };
}
