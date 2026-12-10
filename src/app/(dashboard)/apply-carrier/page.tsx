"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { Role } from "@crowdcarry/shared-types";
import { MarketplaceProfileGate } from "@/features/auth/MarketplaceProfileGate";
import { RoleGuard } from "@/features/auth/RoleGuard";
import { RoleShell } from "@/components/dashboard/RoleShell";
import { CarrierOnboardingWizard } from "@/features/carrier/onboarding/CarrierOnboardingWizard";

export default function ApplyCarrierPage() {
  const router = useRouter();

  return (
    <RoleGuard requiredRole={Role.SHIPPER}>
      <RoleShell
        roleTitle="Carrier Application"
        roleBadge={Role.SHIPPER}
        navItems={[
          { href: "/shipper", label: "Back to Shipper" },
          { href: "/apply-carrier", label: "Become a Carrier" },
        ]}
      >
        <MarketplaceProfileGate>
          <div className="mx-auto max-w-3xl">
            <CarrierOnboardingWizard
              onSubmitted={() => router.push("/carrier")}
            />
          </div>
        </MarketplaceProfileGate>
      </RoleShell>
    </RoleGuard>
  );
}
