import { apiFetchAuth } from "./api-client";

export interface PresignResponse {
  uploadUrl: string;
  objectKey: string;
  bucket: string;
  expiresInSeconds: number;
  requiredHeaders: Record<string, string>;
}

interface CompleteUploadResponse {
  verified: boolean;
  objectKey: string;
  detectedMime: string;
  sizeBytes: number;
}

const MAX_CLIENT_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

export async function computeSha256Hex(file: Blob): Promise<string> {
  const buffer = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function uploadFileViaPresign(
  file: File,
  purpose:
    | "KYC_ID_FRONT"
    | "KYC_SELFIE"
    | "CARRIER_PROFILE_PHOTO"
    | "VEHICLE_PHOTO"
    | "VEHICLE_DOCUMENT"
    | "SEAL_EVIDENCE"
    | "HANDOVER_EVIDENCE"
    | "DELIVERY_PROOF"
    | "INCIDENT_EVIDENCE"
): Promise<{ objectKey: string; sha256Hash: string; detectedMime: string }> {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error("Unsupported file type. Upload JPEG, PNG, WEBP, or PDF.");
  }
  if (file.size <= 0 || file.size > MAX_CLIENT_BYTES) {
    throw new Error("File size must be between 1 byte and 5 MB.");
  }

  const sha256Hash = await computeSha256Hex(file);

  const presign = await apiFetchAuth<PresignResponse>("/uploads/presign", {
    method: "POST",
    body: JSON.stringify({
      purpose,
      mimeType: file.type,
      sizeBytes: file.size,
      sha256Hash,
    }),
  });

  const putRes = await fetch(presign.uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Type": file.type,
    },
    body: file,
  });

  if (!putRes.ok) {
    throw new Error(`Document upload failed (HTTP ${putRes.status}).`);
  }

  const completed = await apiFetchAuth<CompleteUploadResponse>(
    "/uploads/complete",
    {
      method: "POST",
      body: JSON.stringify({
        objectKey: presign.objectKey,
        sha256Hash,
      }),
    }
  );

  return {
    objectKey: completed.objectKey,
    sha256Hash,
    detectedMime: completed.detectedMime,
  };
}
