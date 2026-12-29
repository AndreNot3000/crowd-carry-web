import React from "react";
import { KycReviewQueue } from "@/features/operations/KycReviewQueue";
import { OperationsOverviewStrip } from "@/features/operations/OperationsOverviewStrip";

export default function OperationsDashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Operations &amp; Safety Console
        </h1>
        <p className="text-xs text-slate-600">
          Protected by backend RBAC (`OPS` or `SUPER_ADMIN`). Monitor live SOS
          emergencies, active transit corridors, and carrier KYC reviews.
        </p>
      </div>

      <OperationsOverviewStrip />
      <KycReviewQueue />
    </div>
  );
}
