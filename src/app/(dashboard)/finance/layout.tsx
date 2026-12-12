"use client";

import React from "react";
import { Role } from "@crowdcarry/shared-types";
import { RoleGuard } from "@/features/auth/RoleGuard";
import { RoleShell } from "@/components/dashboard/RoleShell";

const FINANCE_NAV = [
  { href: "/finance", label: "Finance Overview" },
  { href: "/finance/disputes", label: "Disputes & Refunds" },
];

export default function FinanceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <RoleGuard requiredRole={Role.FINANCE_COMPLIANCE}>
      <RoleShell
        roleTitle="Finance & Compliance"
        roleBadge={Role.FINANCE_COMPLIANCE}
        navItems={FINANCE_NAV}
      >
        {children}
      </RoleShell>
    </RoleGuard>
  );
}
