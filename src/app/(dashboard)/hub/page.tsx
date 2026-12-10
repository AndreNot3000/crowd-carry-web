import React from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export default function HubDashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Hub Operator Console
        </h1>
        <p className="text-xs text-slate-600">
          Protected by backend RBAC (`HUB_OPERATOR` role verified). Camera QR
          scanning, physical seal binding, and IndexedDB offline sync roll out
          in Phase 3.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="text-xs font-semibold text-slate-500">
              Inbound Seal Binding &amp; Dual-QR Handover
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-sm font-bold text-slate-900">Scheduled: P3-C4 / C5</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div className="text-xs font-semibold text-slate-500">
              IndexedDB Offline Scan Queue
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-sm font-bold text-slate-900">Scheduled: P3-C6</div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
