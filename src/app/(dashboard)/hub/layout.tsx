"use client";

import React from "react";
import { Role } from "@crowdcarry/shared-types";
import { RoleGuard } from "@/features/auth/RoleGuard";
import { RoleShell } from "@/components/dashboard/RoleShell";

const HUB_NAV = [
  { href: "/hub", label: "Hub Dashboard" },
  { href: "/hub/incoming", label: "Incoming & Seal Binding" },
  { href: "/hub/scanner", label: "QR Scanner & Handover" },
];

export default function HubLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGuard requiredRole={Role.HUB_OPERATOR}>
      <RoleShell
        roleTitle="Hub Operator Console"
        roleBadge={Role.HUB_OPERATOR}
        navItems={HUB_NAV}
      >
        {children}
      </RoleShell>
    </RoleGuard>
  );
}
