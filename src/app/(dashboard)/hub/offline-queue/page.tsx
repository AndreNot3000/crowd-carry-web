import React from "react";
import { OfflineSyncPanel } from "@/features/hub/offline/OfflineSyncPanel";

export default function HubOfflineQueuePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Offline Scan Queue &amp; Synchronization
        </h1>
        <p className="mt-1 text-xs text-slate-600">
          Inspect locally saved hub scans in IndexedDB, monitor synchronization
          progress, and resolve any server conflict rejections.
        </p>
      </div>

      <OfflineSyncPanel compact={false} />
    </div>
  );
}
