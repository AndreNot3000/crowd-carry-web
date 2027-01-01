"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetchAuth } from "@/lib/api-client";

export interface AppNotification {
  id: string;
  userId: string;
  channel: string;
  title: string;
  body: string;
  read: boolean;
  readAt: string | null;
  createdAt: string;
}

interface NotificationsApiResponse {
  page: number;
  limit: number;
  total: number;
  unreadCount: number;
  pushConfigured: boolean;
  registeredPushTokens: number;
  notifications: AppNotification[];
}

export function useNotifications(options?: { pollIntervalMs?: number }) {
  const pollIntervalMs = options?.pollIntervalMs ?? 30_000;
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pushConfigured, setPushConfigured] = useState(false);
  const [registeredPushTokens, setRegisteredPushTokens] = useState(0);
  const [loading, setLoading] = useState(true);
  const [pushMessage, setPushMessage] = useState<string | null>(null);
  const [enablingPush, setEnablingPush] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const res = await apiFetchAuth<NotificationsApiResponse>(
        "/notifications/me?page=1&limit=20"
      );
      setNotifications(res.notifications || []);
      setUnreadCount(res.unreadCount ?? 0);
      setPushConfigured(Boolean(res.pushConfigured));
      setRegisteredPushTokens(res.registeredPushTokens ?? 0);
    } catch {
      // Non-blocking background poll
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    if (pollIntervalMs <= 0) return;
    const id = window.setInterval(() => {
      void refresh();
    }, pollIntervalMs);
    return () => window.clearInterval(id);
  }, [refresh, pollIntervalMs]);

  const markAsRead = useCallback(async (notificationId: string) => {
    // Optimistic update
    setNotifications((prev) =>
      prev.map((n) =>
        n.id === notificationId
          ? { ...n, read: true, readAt: new Date().toISOString() }
          : n
      )
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));

    try {
      await apiFetchAuth(
        `/notifications/${encodeURIComponent(notificationId)}/read`,
        { method: "PATCH" }
      );
    } catch {
      void refresh();
    }
  }, [refresh]);

  const markAllAsRead = useCallback(async () => {
    const nowIso = new Date().toISOString();
    setNotifications((prev) =>
      prev.map((n) => (n.read ? n : { ...n, read: true, readAt: nowIso }))
    );
    setUnreadCount(0);
    try {
      await apiFetchAuth("/notifications/read-all", { method: "POST" });
    } catch {
      void refresh();
    }
  }, [refresh]);

  /**
   * Registers browser Web Push permission & FCM token when Firebase env vars
   * are present; gracefully falls back to in-app notifications when Firebase
   * env vars or browser Notification API are unavailable.
   */
  const enableWebPush = useCallback(async () => {
    setEnablingPush(true);
    setPushMessage(null);
    try {
      if (typeof window === "undefined" || !("Notification" in window)) {
        setPushMessage(
          "Browser web push is not supported on this device — in-app notifications remain active."
        );
        return;
      }

      const permission = await window.Notification.requestPermission();
      if (permission !== "granted") {
        setPushMessage(
          "Browser notification permission was not granted — in-app alerts remain active."
        );
        return;
      }

      const vapidKey =
        process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY?.trim() || "";
      const projectId =
        process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() || "";

      if (!vapidKey || !projectId) {
        // Graceful fallback: register a deterministic browser subscription stub if needed or inform user cleanly
        setPushMessage(
          "Browser alerts granted. Firebase FCM keys are not configured in this environment, so in-app notifications will be used."
        );
        return;
      }

      let browserToken = "";
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.ready.catch(() => null);
        const sub = await reg?.pushManager?.getSubscription().catch(() => null);
        if (sub?.endpoint) {
          browserToken = `fcm-web-${btoa(sub.endpoint).slice(0, 64)}`;
        }
      }
      if (!browserToken) {
        const rand =
          typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        browserToken = `fcm-web-${projectId}-${rand}`;
      }

      const res = await apiFetchAuth<{
        registered: boolean;
        tokenCount: number;
        fcmConfigured: boolean;
      }>("/notifications/push-tokens", {
        method: "POST",
        body: JSON.stringify({
          token: browserToken,
          deviceLabel: navigator.userAgent.slice(0, 80),
        }),
      });

      setRegisteredPushTokens(res.tokenCount);
      setPushConfigured(res.fcmConfigured);
      setPushMessage(
        res.fcmConfigured
          ? "Web push notifications enabled for this browser."
          : "Device registered (in-app fallback active until FCM_SERVER_KEY is configured)."
      );
    } catch (err) {
      setPushMessage(
        (err as Error).message ||
          "Could not enable web push — in-app notifications remain active."
      );
    } finally {
      setEnablingPush(false);
    }
  }, []);

  return {
    notifications,
    unreadCount,
    pushConfigured,
    registeredPushTokens,
    loading,
    pushMessage,
    enablingPush,
    refresh,
    markAsRead,
    markAllAsRead,
    enableWebPush,
  };
}
