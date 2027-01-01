"use client";

import React, { useEffect, useRef, useState } from "react";
import { Bell, BellRing, CheckCheck, RefreshCw } from "lucide-react";
import { useNotifications } from "@/hooks/useNotifications";

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(
    0,
    Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  );
  if (diffSec < 60) return "Just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(iso).toLocaleDateString("en-NG", {
    month: "short",
    day: "numeric",
  });
}

export function NotificationBell() {
  const {
    notifications,
    unreadCount,
    registeredPushTokens,
    loading,
    pushMessage,
    enablingPush,
    refresh,
    markAsRead,
    markAllAsRead,
    enableWebPush,
  } = useNotifications({ pollIntervalMs: 30_000 });

  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          if (!open) void refresh();
        }}
        aria-label={`Notifications (${unreadCount} unread)`}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 font-mono text-[10px] font-extrabold text-white shadow-sm">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="In-app notifications"
          className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl sm:w-96"
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-900">
                Notifications
              </h3>
              <p className="text-[11px] text-slate-500">
                {unreadCount} unread ·{" "}
                {registeredPushTokens > 0
                  ? "Web Push registered"
                  : "In-app active"}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void refresh()}
                title="Refresh notifications"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => void markAllAsRead()}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <CheckCheck className="h-3 w-3" />
                  Mark all read
                </button>
              )}
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {loading ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Loading notifications…
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No notifications yet. Parcel updates, payouts, and SOS
                acknowledgements will appear here.
              </div>
            ) : (
              notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    if (!n.read) void markAsRead(n.id);
                  }}
                  className={`block w-full px-4 py-3 text-left transition hover:bg-slate-50 ${
                    n.read ? "bg-white" : "bg-emerald-50/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                      {!n.read && (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-[#0b6e4f]" />
                      )}
                      {n.title}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-slate-400">
                      {formatRelativeTime(n.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {n.body}
                  </p>
                </button>
              ))
            )}
          </div>

          <div className="border-t border-slate-100 bg-slate-50/80 px-4 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-600">
                Browser Push Alerts (FCM)
              </span>
              <button
                type="button"
                disabled={enablingPush}
                onClick={() => void enableWebPush()}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0b6e4f] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#095a40] disabled:opacity-60"
              >
                <BellRing className="h-3 w-3" />
                {enablingPush ? "Enabling…" : "Enable Push"}
              </button>
            </div>
            {pushMessage && (
              <p className="mt-1.5 text-[11px] text-slate-600">{pushMessage}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
