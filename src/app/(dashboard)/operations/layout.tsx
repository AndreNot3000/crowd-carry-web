"use client";

import React from "react";
import { Role } from "@crowdcarry/shared-types";
import { RoleGuard } from "@/features/auth/RoleGuard";
import { RoleShell } from "@/components/dashboard/RoleShell";

const OPS_NAV = [
  { href: "/operations", label: "Live Operations & KYC" },
  { href: "/operations/incidents", label: "Incident Triage (SOS)" },
  { href: "/operations/tracking", label: "Live Tracking Map" },
  { href: "/operations/hubs", label: "Private Hubs & Operators" },
];

export default function OperationsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <RoleGuard requiredRole={Role.OPS}>
      <RoleShell
        roleTitle="Operations & Safety Desk"
        roleBadge={Role.OPS}
        navItems={OPS_NAV}
      >
        {children}
      </RoleShell>
    </RoleGuard>
  );
}
