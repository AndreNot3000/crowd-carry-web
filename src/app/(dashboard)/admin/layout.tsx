"use client";

import React from "react";
import { Role } from "@crowdcarry/shared-types";
import { RoleGuard } from "@/features/auth/RoleGuard";
import { RoleShell } from "@/components/dashboard/RoleShell";

const ADMIN_NAV = [
  { href: "/admin", label: "Governance & Roles" },
  { href: "/admin/hubs", label: "Private Hubs & Operators" },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <RoleGuard requiredRole={Role.SUPER_ADMIN}>
      <RoleShell
        roleTitle="Super Administrator"
        roleBadge={Role.SUPER_ADMIN}
        navItems={ADMIN_NAV}
      >
        {children}
      </RoleShell>
    </RoleGuard>
  );
}
