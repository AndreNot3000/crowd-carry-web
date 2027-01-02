"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Save,
  Settings,
} from "lucide-react";
import { apiFetchAuth } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

interface ConfigRow {
  key: string;
  description: string | null;
  valueJson: Record<string, unknown>;
  persisted: boolean;
  updatedBy: string | null;
  updatedAt: string | null;
}

export function SystemConfigEditor() {
  const [configs, setConfigs] = useState<ConfigRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [draftJsonByKey, setDraftJsonByKey] = useState<Record<string, string>>(
    {}
  );
  const [reasonByKey, setReasonByKey] = useState<Record<string, string>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetchAuth<{ configs: ConfigRow[] }>("/admin/config");
      setConfigs(res.configs || []);
      const drafts: Record<string, string> = {};
      for (const c of res.configs || []) {
        drafts[c.key] = JSON.stringify(c.valueJson, null, 2);
      }
      setDraftJsonByKey(drafts);
    } catch (err) {
      setError(
        (err as Error).message || "Failed to load SystemConfiguration entries."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleSave(cfg: ConfigRow) {
    setError(null);
    setSuccessMsg(null);
    const raw = draftJsonByKey[cfg.key] ?? "";
    const reason = (reasonByKey[cfg.key] ?? "").trim();

    if (reason.length < 5) {
      setError(
        `Please enter a governance audit reason (min 5 characters) before saving "${cfg.key}".`
      );
      return;
    }

    let parsed: Record<string, unknown>;
    try {
      const obj = JSON.parse(raw);
      if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
        throw new Error("Configuration value must be a valid JSON object.");
      }
      parsed = obj as Record<string, unknown>;
    } catch (e) {
      setError(
        `Invalid JSON syntax for "${cfg.key}": ${(e as Error).message}`
      );
      return;
    }

    setSavingKey(cfg.key);
    try {
      await apiFetchAuth(`/admin/config/${encodeURIComponent(cfg.key)}`, {
        method: "PUT",
        body: JSON.stringify({
          valueJson: parsed,
          description: cfg.description ?? undefined,
          reason,
        }),
      });
      setSuccessMsg(
        `Updated "${cfg.key}" successfully. Immutable SYSTEM_CONFIG_UPDATED AuditLog recorded.`
      );
      setReasonByKey((prev) => ({ ...prev, [cfg.key]: "" }));
      await load();
    } catch (err) {
      setError((err as Error).message || `Failed to update "${cfg.key}".`);
    } finally {
      setSavingKey(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            System Configuration Editor
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            Manage authoritative pricing, fees, carrier tier limits, hub
            geofences, and feature flags. Every save writes an immutable
            `AuditLog` record (`SUPER_ADMIN` only).
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void load()}>
          <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Refresh
        </Button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
          <span>{successMsg}</span>
        </div>
      )}

      {loading ? (
        <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-slate-100" />
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {configs.map((cfg) => {
            const busy = savingKey === cfg.key;
            return (
              <Card key={cfg.key} className="border-slate-200">
                <CardHeader className="border-b border-slate-100 pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Settings className="h-4 w-4 text-[#0b6e4f]" />
                      <span className="font-mono text-sm font-bold text-slate-900">
                        {cfg.key}
                      </span>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        cfg.persisted
                          ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                          : "bg-slate-100 text-slate-600 border border-slate-200"
                      }`}
                    >
                      {cfg.persisted ? "PERSISTED" : "DEFAULT"}
                    </span>
                  </div>
                  {cfg.description && (
                    <p className="mt-1 text-xs text-slate-500">
                      {cfg.description}
                    </p>
                  )}
                </CardHeader>
                <CardContent className="space-y-3 p-4">
                  <textarea
                    rows={10}
                    value={draftJsonByKey[cfg.key] ?? ""}
                    onChange={(e) =>
                      setDraftJsonByKey((prev) => ({
                        ...prev,
                        [cfg.key]: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-900 focus:border-[#0b6e4f] focus:bg-white focus:outline-none"
                  />

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                      Audit Reason (Required)
                    </label>
                    <input
                      type="text"
                      value={reasonByKey[cfg.key] ?? ""}
                      onChange={(e) =>
                        setReasonByKey((prev) => ({
                          ...prev,
                          [cfg.key]: e.target.value,
                        }))
                      }
                      placeholder="Document why this configuration is changing..."
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-slate-400">
                      {cfg.updatedAt
                        ? `Last updated ${new Date(cfg.updatedAt).toLocaleString("en-NG")}`
                        : "Using built-in baseline defaults"}
                    </span>
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() => void handleSave(cfg)}
                    >
                      <Save className="mr-1.5 h-3.5 w-3.5" />
                      {busy ? "Saving…" : "Save Configuration"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
