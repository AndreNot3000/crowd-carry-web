import React from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export default function FinanceDashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Finance &amp; Compliance Console
        </h1>
        <p className="text-xs text-slate-600">
          Protected by backend RBAC (`FINANCE_COMPLIANCE` or `SUPER_ADMIN`).
          Double-entry kobo ledger, Paystack payouts, and dispute holds roll out
          in Phase 5.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="text-xs font-semibold text-slate-500">
              Double-Entry Ledger &amp; Reconciliation
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-sm font-bold text-slate-900">Scheduled: P5-C1 / C5</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div className="text-xs font-semibold text-slate-500">
              Dispute Holds &amp; Refunds
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-sm font-bold text-slate-900">Scheduled: P5-C4</div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
