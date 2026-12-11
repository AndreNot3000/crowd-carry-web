import React from "react";
import { ReceiverDeliveryPortal } from "@/features/receiver/ReceiverDeliveryPortal";

export const metadata = {
  title: "Track Your Delivery — CrowdCarry Receiver Portal",
  description:
    "View live parcel location, ETA, tamper-evident seal ID, verified chain of custody, and your 6-digit Delivery OTP without creating an account.",
};

export default async function TrackReceiverPortalPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <ReceiverDeliveryPortal token={token} />;
}
