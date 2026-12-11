"use client";

import React from "react";
import { Role } from "@crowdcarry/shared-types";
import { RoleGuard } from "@/features/auth/RoleGuard";
import { RoleShell } from "@/components/dashboard/RoleShell";
import { OfflineSyncPanel } from "@/features/hub/offline/OfflineSyncPanel";

const HUB_NAV = [
  { href: "/hub", label: "Hub Dashboard" },
  { href: "/hub/incoming", label: "Incoming & Seal Binding" },
  { href: "/hub/scanner", label: "QR Scanner & Handover" },
  { href: "/hub/delivery", label: "Hub B Arrivals & Delivery" },
  { href: "/hub/offline-queue", label: "Offline Queue & Sync" },
];

export default function HubLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGuard requiredRole={Role.HUB_OPERATOR}>
      <RoleShell
        roleTitle="Hub Operator Console"
        roleBadge={Role.HUB_OPERATOR}
        navItems={HUB_NAV}
      >
        <div className="space-y-5">
          <OfflineSyncPanel compact />
          {children}
        </div>
      </RoleShell>
    </RoleGuard>
  );
}
