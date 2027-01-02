"use client";

import React from "react";
import { Role } from "@crowdcarry/shared-types";
import { RoleGuard } from "@/features/auth/RoleGuard";
import { RoleShell } from "@/components/dashboard/RoleShell";

const ADMIN_NAV = [
  { href: "/admin", label: "Analytics & Overview" },
  { href: "/admin/users", label: "Users, Carriers & Parcels" },
  { href: "/admin/hubs", label: "Private Hubs & Operators" },
  { href: "/admin/config", label: "System Configuration" },
  { href: "/admin/audit-logs", label: "Audit Log Viewer" },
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
