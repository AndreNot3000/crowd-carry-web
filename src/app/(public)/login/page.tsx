import type { Metadata } from "next";
import React from "react";
import Link from "next/link";
import { PhoneOtpAuthForm } from "@/features/auth/PhoneOtpAuthForm";

export const metadata: Metadata = {
  title: "Phone OTP Login | CrowdCarry",
  description: "Sign in securely to your CrowdCarry dashboard using Termii SMS OTP.",
};

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 space-y-4">
      <PhoneOtpAuthForm mode="login" />
      <p className="text-center text-xs text-slate-500">
        New to CrowdCarry?{" "}
        <Link href="/register" className="font-semibold text-[#0b6e4f] hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}
