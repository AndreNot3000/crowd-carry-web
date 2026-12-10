import React from "react";
import { KycReviewQueue } from "@/features/operations/KycReviewQueue";

export default function OperationsDashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Operations &amp; Safety Console
        </h1>
        <p className="text-xs text-slate-600">
          Protected by backend RBAC (`OPS` or `SUPER_ADMIN`). Review carrier KYC
          submissions, assign capacity tiers, and monitor active operations.
        </p>
      </div>

      <KycReviewQueue />
    </div>
  );
}
