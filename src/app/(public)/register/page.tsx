import type { Metadata } from "next";
import React from "react";
import Link from "next/link";
import { PhoneOtpAuthForm } from "@/features/auth/PhoneOtpAuthForm";

export const metadata: Metadata = {
  title: "Create Free Account | CrowdCarry",
  description:
    "Register with your Nigerian phone number to ship packages or apply as a KYC-verified citizen carrier.",
};

export default function RegisterPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 space-y-4">
      <PhoneOtpAuthForm mode="register" />
      <p className="text-center text-xs text-slate-500">
        Already registered?{" "}
        <Link href="/login" className="font-semibold text-[#0b6e4f] hover:underline">
          Log in with Phone OTP
        </Link>
      </p>
    </div>
  );
}
