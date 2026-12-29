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

export const REALTIME_NAMESPACE = "/realtime" as const;

export const REALTIME_CLIENT_EVENTS = {
  PARCEL_JOIN: "parcel:join",
  PARCEL_LEAVE: "parcel:leave",
  OPS_JOIN: "ops:join",
  OPS_LEAVE: "ops:leave",
  HUB_JOIN: "hub:join",
  HUB_LEAVE: "hub:leave",
} as const;

export const REALTIME_SERVER_EVENTS = {
  PARCEL_TRACKING_UPDATED: "parcel:tracking_updated",
  PARCEL_STATUS_CHANGED: "parcel:status_changed",
  OPS_ANOMALY_DETECTED: "ops:anomaly_detected",
  OPS_INCIDENT_CREATED: "ops:incident_created",
  OPS_TAMPER_FLAGGED: "ops:tamper_flagged",
  HUB_RESERVATION_UPDATED: "hub:reservation_updated",
  REALTIME_ERROR: "realtime:error",
} as const;

export interface RealtimeAck {
  ok: boolean;
  room?: string;
  parcelId?: string;
  hubId?: string;
  code?: "OK" | "UNAUTHORIZED" | "FORBIDDEN" | "NOT_FOUND" | "INVALID_INPUT";
  message?: string;
}

export interface ParcelJoinPayload {
  parcelId: string;
  deliveryPortalToken?: string;
}

export interface ParcelLeavePayload {
  parcelId: string;
}

export interface HubJoinPayload {
  hubId: string;
}

export interface ParcelTrackingUpdatedEvent {
  parcelId: string;
  trackingCode: string;
  tripId: string | null;
  pingId: string;
  lat: number;
  lng: number;
  speedKmh: number | null;
  accuracyM: number | null;
  source: string;
  remainingKm: number;
  estimatedEtaMinutes: number;
  recordedAt: string;
}

export interface ParcelStatusChangedEvent {
  parcelId: string;
  trackingCode: string;
  fromStatus: ParcelStatus | string | null;
  toStatus: ParcelStatus | string;
  hubId?: string | null;
  hubCode?: string | null;
  sealCode?: string | null;
  occurredAt: string;
}

export interface OpsAnomalyDetectedEvent {
  parcelId: string;
  trackingCode: string;
  tripId: string | null;
  pingId?: string | null;
  anomalyType: string;
  severity: "MEDIUM" | "HIGH" | "CRITICAL";
  message: string;
  lat?: number | null;
  lng?: number | null;
  detectedAt: string;
}

export interface OpsIncidentCreatedEvent {
  incidentId: string;
  parcelId: string | null;
  tripId?: string | null;
  trackingCode?: string | null;
  hubId?: string | null;
  hubCode?: string | null;
  reporterId?: string | null;
  reporterName?: string | null;
  reporterPhone?: string | null;
  lat?: number | null;
  lng?: number | null;
  category: IncidentCategory | string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  description: string;
  slaDeadline?: string | null;
  legalSupportActivated?: boolean;
  createdAt: string;
}

export interface HubReservationUpdatedEvent {
  hubId: string;
  parcelId: string;
  trackingCode?: string;
  reservationId?: string;
  status: string;
  updatedAt: string;
}
