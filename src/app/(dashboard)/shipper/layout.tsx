"use client";

import React from "react";
import { Role } from "@crowdcarry/shared-types";
import { RoleGuard } from "@/features/auth/RoleGuard";
import { MarketplaceProfileGate } from "@/features/auth/MarketplaceProfileGate";
import { RoleShell } from "@/components/dashboard/RoleShell";

const SHIPPER_NAV = [
  { href: "/shipper", label: "Overview" },
  { href: "/shipper/create", label: "Create Parcel" },
  { href: "/shipper/parcels", label: "My Parcels" },
  { href: "/shipper/payments", label: "Payment History" },
  { href: "/shipper/disputes", label: "Disputes" },
  { href: "/apply-carrier", label: "Become a Carrier" },
  { href: "/send-a-package", label: "Shipping Guide" },
];

export default function ShipperLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <RoleGuard requiredRole={Role.SHIPPER}>
      <RoleShell
        roleTitle="Shipper Dashboard"
        roleBadge={Role.SHIPPER}
        navItems={SHIPPER_NAV}
      >
        <MarketplaceProfileGate>{children}</MarketplaceProfileGate>
      </RoleShell>
    </RoleGuard>
  );
}
