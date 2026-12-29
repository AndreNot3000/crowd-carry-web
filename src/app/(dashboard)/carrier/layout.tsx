"use client";

import React from "react";
import { Role } from "@crowdcarry/shared-types";
import { RoleGuard } from "@/features/auth/RoleGuard";
import { MarketplaceProfileGate } from "@/features/auth/MarketplaceProfileGate";
import { RoleShell } from "@/components/dashboard/RoleShell";
import { CarrierSosQuickTrigger } from "@/features/carrier/incidents/CarrierSosModal";

const CARRIER_NAV = [
  { href: "/carrier", label: "Dashboard" },
  { href: "/carrier/work", label: "Find Work" },
  { href: "/carrier/reservations", label: "My Reservations" },
  { href: "/carrier/active-delivery", label: "Active Delivery & GPS" },
  { href: "/carrier/incidents", label: "Safety & SOS" },
  { href: "/carrier/earnings", label: "Earnings" },
  { href: "/carrier/wallet", label: "Wallet & Ledger" },
  { href: "/carrier/payouts", label: "Payouts & Banks" },
  { href: "/carrier/digital-id", label: "Digital Carrier ID" },
  { href: "/become-a-carrier", label: "Eligibility Rules" },
];

export default function CarrierLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <RoleGuard requiredRole={Role.CARRIER}>
      <RoleShell
        roleTitle="Carrier Dashboard"
        roleBadge={Role.CARRIER}
        navItems={CARRIER_NAV}
      >
        <MarketplaceProfileGate>{children}</MarketplaceProfileGate>
        <CarrierSosQuickTrigger />
      </RoleShell>
    </RoleGuard>
  );
}
