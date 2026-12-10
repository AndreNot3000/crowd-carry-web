import React from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export default function ShipperDashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Shipper Workspace
        </h1>
        <p className="text-xs text-slate-600">
          Protected by backend RBAC (`SHIPPER` role verified). Parcel creation,
          Paystack payments, and live tracking roll out in Phase 2 &amp; Phase 4.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <div className="text-xs font-semibold text-slate-500">
              Parcel Creation &amp; Paystack Checkout
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-sm font-bold text-slate-900">Scheduled: Phase 2</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div className="text-xs font-semibold text-slate-500">
              Live Map &amp; Custody Chain
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-sm font-bold text-slate-900">Scheduled: Phase 4</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div className="text-xs font-semibold text-slate-500">
              Disputes &amp; Refunds
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-sm font-bold text-slate-900">Scheduled: Phase 5</div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
