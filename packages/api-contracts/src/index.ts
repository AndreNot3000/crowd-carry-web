import { z } from "zod";
import { CarrierTier, IncidentCategory, Role } from "@crowdcarry/shared-types";

export function normalizeNigerianPhoneClient(raw: string): string {
  const compact = raw.replace(/[\s\-().]/g, "");
  if (compact.startsWith("+2340") && compact.length === 15) {
    return `+234${compact.slice(5)}`;
  }
  if (compact.startsWith("+234")) return compact;
  if (compact.startsWith("234") && compact.length === 13) return `+${compact}`;
  if (compact.startsWith("0") && compact.length === 11) return `+234${compact.slice(1)}`;
  return compact;
}

export const NigerianPhoneSchema = z
  .string()
  .trim()
  .transform(normalizeNigerianPhoneClient)
  .refine((val) => /^\+234[789][01]\d{8}$/.test(val), {
    message: "Must be a valid Nigerian phone number (+234 or 080/070/090/081 format)",
  });

export const RequestOtpSchema = z.object({
  phone: NigerianPhoneSchema,
});

export const VerifyOtpSchema = z.object({
  phone: NigerianPhoneSchema,
  code: z.string().length(6),
  deviceName: z.string().min(2).max(80).default("Web Browser"),
});

export const ParcelQuoteSchema = z.object({
  pickupHubId: z.string().uuid(),
  destinationHubId: z.string().uuid(),
  weightKg: z.number().positive().max(30),
  volumeLiters: z.number().positive().max(300),
  declaredValueKobo: z.number().int().nonnegative(),
  insured: z.boolean().default(false),
});

export const CreateIncidentSchema = z.object({
  parcelId: z.string().uuid().optional(),
  category: z.nativeEnum(IncidentCategory),
  description: z.string().min(5).max(1000),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const AssignRoleSchema = z.object({
  role: z.nativeEnum(Role),
  reason: z.string().trim().min(5, "Audit reason must be at least 5 characters").max(300),
});

export const CarrierTierSchema = z.nativeEnum(CarrierTier);

export const CarrierOnboardingSchema = z.object({
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date of birth")
    .refine((val) => {
      const dob = new Date(`${val}T00:00:00Z`);
      if (Number.isNaN(dob.getTime())) return false;
      const ageMs = Date.now() - dob.getTime();
      const ageYears = ageMs / (365.25 * 24 * 60 * 60 * 1000);
      return ageYears >= 18 && ageYears <= 85;
    }, "Carrier must be at least 18 years old"),
  idType: z.enum(["NIN", "DRIVERS_LICENSE", "PASSPORT"]),
  idNumber: z.string().trim().min(6, "ID number is required").max(32),
  selfieKey: z.string().min(10, "Selfie photo upload is required"),
  idFrontKey: z.string().min(10, "Government ID photo upload is required"),
  profilePhotoKey: z.string().min(10).optional(),
  vehicleType: z.enum(["Sedan", "Hatchback", "SUV", "Tricycle", "Minibus"]),
  plateNumber: z
    .string()
    .trim()
    .toUpperCase()
    .min(5, "Plate number is required")
    .max(16),
  ownershipType: z.enum(["OWNED", "AUTHORIZED_THIRD_PARTY"]),
  makeModel: z.string().trim().min(2).max(80).optional(),
  maxWeightKg: z.number().positive().max(30, "Maximum v1 capacity is 30 kg"),
  maxVolumeLiters: z.number().positive().max(300, "Maximum v1 volume is 300 L"),
  vehiclePhotoKey: z.string().min(10, "Vehicle photo upload is required"),
  ownershipDocKey: z.string().min(10, "Vehicle ownership/authorization doc is required"),
  ownershipDocSha256: z.string().regex(/^[a-fA-F0-9]{64}$/, "Valid SHA-256 hash required"),
  homeHubIds: z.array(z.string().uuid()).min(1, "Select at least one home hub"),
  noUnionAgreementAccepted: z.literal(true, {
    errorMap: () => ({
      message:
        "You must acknowledge the Independent Contractor (No Union Requirement) Agreement.",
    }),
  }),
  antiHarassmentAccepted: z.literal(true, {
    errorMap: () => ({
      message: "You must accept the Anti-Harassment Policy.",
    }),
  }),
});

export const CarrierAvailabilitySchema = z.object({
  days: z
    .array(z.enum(["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"]))
    .min(1, "Select at least one active day"),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM format"),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM format"),
  homeHubIds: z.array(z.string().uuid()).min(1, "Select at least one home hub"),
});

export const PRIVATE_PREMISES_TYPES = [
  "Private Commercial Premises",
  "Contracted Co-working Premises",
  "Private Retail Partner Shop",
  "Private Business Premises",
  "Private Forecourt Premises",
  "Contracted Commercial Plaza",
  "Smart Locker Commercial Kiosk",
] as const;

export const CreateHubSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{4,16}$/, "Use uppercase hub code e.g. IKJ-07"),
  name: z.string().trim().min(3, "Hub name required").max(120),
  city: z.string().trim().min(2, "City required").max(80),
  address: z.string().trim().min(5, "Street address required").max(200),
  premisesType: z.enum(PRIVATE_PREMISES_TYPES),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  geofenceRadiusM: z.number().int().min(50).max(1000),
  operatingHours: z.object({
    open: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM open time"),
    close: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM close time"),
  }),
  capacity: z.number().int().min(10).max(5000),
  propertyAgreementSigned: z.literal(true, {
    errorMap: () => ({
      message: "Signed private commercial premises agreement is required.",
    }),
  }),
});

export const BindHubOperatorSchema = z.object({
  userId: z.string().uuid("Select a valid operator user UUID"),
  reason: z.string().trim().min(3).max(300).optional(),
});

export const DELIVERY_WINDOWS = [
  "SAME_DAY",
  "NEXT_DAY",
  "FLEXIBLE_48H",
] as const;

export const PARCEL_ITEM_CATEGORIES = [
  "Electronics & Gadgets",
  "Fashion & Apparel",
  "Documents & Contracts",
  "Health & Cosmetics",
  "Home & Office Supplies",
  "Auto Parts & Accessories",
  "Other General Goods",
] as const;

export const ParcelItemSchema = z.object({
  description: z.string().trim().min(2, "Item description required").max(160),
  category: z.enum(PARCEL_ITEM_CATEGORIES),
  quantity: z.number().int().min(1).max(50),
  weightKg: z.number().positive("Weight > 0").max(30, "Max 30 kg"),
  volumeLiter: z.number().positive("Volume > 0").max(300, "Max 300 L"),
});

export const CreateParcelSchema = z
  .object({
    pickupHubId: z.string().uuid("Select Pickup Hub A"),
    destinationHubId: z.string().uuid("Select Destination Hub B"),
    recipientName: z.string().trim().min(2, "Receiver name required").max(120),
    recipientPhone: NigerianPhoneSchema,
    deliveryWindow: z.enum(DELIVERY_WINDOWS),
    declaredValueKobo: z.number().int().min(0).max(500_000_000),
    insured: z.boolean(),
    prohibitedAttested: z.literal(true, {
      errorMap: () => ({
        message: "You must declare that the parcel contains no prohibited items.",
      }),
    }),
    items: z
      .array(ParcelItemSchema)
      .min(1, "Add at least one item")
      .max(20, "Maximum 20 item lines per parcel"),
  })
  .refine((data) => data.pickupHubId !== data.destinationHubId, {
    message: "Pickup Hub A and Destination Hub B must be different.",
    path: ["destinationHubId"],
  })
  .refine(
    (data) =>
      data.items.reduce((acc, item) => acc + item.weightKg, 0) <= 30,
    {
      message: "Total parcel weight cannot exceed 30 kg.",
      path: ["items"],
    }
  )
  .refine(
    (data) =>
      data.items.reduce((acc, item) => acc + item.volumeLiter, 0) <= 300,
    {
      message: "Total parcel volume cannot exceed 300 L.",
      path: ["items"],
    }
  );

export type RequestOtpDto = z.infer<typeof RequestOtpSchema>;
export type VerifyOtpDto = z.infer<typeof VerifyOtpSchema>;
export type ParcelQuoteDto = z.infer<typeof ParcelQuoteSchema>;
export type CreateIncidentDto = z.infer<typeof CreateIncidentSchema>;
export type CarrierOnboardingInput = z.infer<typeof CarrierOnboardingSchema>;
export type CarrierAvailabilityInput = z.infer<typeof CarrierAvailabilitySchema>;
export type CreateHubInput = z.infer<typeof CreateHubSchema>;
export type BindHubOperatorInput = z.infer<typeof BindHubOperatorSchema>;
export type CreateParcelInput = z.infer<typeof CreateParcelSchema>;
