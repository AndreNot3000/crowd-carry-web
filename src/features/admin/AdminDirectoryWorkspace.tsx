"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Ban,
  CheckCircle2,
  Package,
  Search,
  ShieldCheck,
  Trash2,
  Truck,
  Users,
} from "lucide-react";
import { Role } from "@crowdcarry/shared-types";
import { apiFetchAuth } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

interface AdminUserRow {
  id: string;
  phone: string;
  fullName: string | null;
  email: string | null;
  status: string;
  profileComplete: boolean;
  roles: Role[];
}

interface AdminCarrierRow {
  id: string;
  userId: string;
  tier: string;
  kycStatus: string;
  digitalBadgeCode: string;
  averageRating: number;
  completedTrips: number;
  openFraudFlagsCount: number;
  user: {
    id: string;
    fullName: string | null;
    phone: string;
    status: string;
  } | null;
}

interface AdminParcelRow {
  id: string;
  trackingCode: string;
  status: string;
  tierRequired: string;
  distanceKm: number;
  priceTotalKobo: number;
  shipper: { fullName: string | null; phone: string } | null;
  pickupHub: { code: string; city: string } | null;
  destinationHub: { code: string; city: string } | null;
}

function formatNaira(kobo: number): string {
  return `₦${(kobo / 100).toLocaleString("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function AdminDirectoryWorkspace() {
  const [tab, setTab] = useState<"USERS" | "CARRIERS" | "PARCELS">("USERS");
  const [targetUserId, setTargetUserId] = useState("");
  const [role, setRole] = useState<Role>(Role.OPS);
  const [reason, setReason] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [carriers, setCarriers] = useState<AdminCarrierRow[]>([]);
  const [parcels, setParcels] = useState<AdminParcelRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(
    async (activeTab: "USERS" | "CARRIERS" | "PARCELS", q = "") => {
      setLoading(true);
      try {
        if (activeTab === "USERS") {
          const list = await apiFetchAuth<AdminUserRow[]>(
            `/admin/users${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`
          );
          setUsers(list);
        } else if (activeTab === "CARRIERS") {
          const res = await apiFetchAuth<{ carriers: AdminCarrierRow[] }>(
            `/admin/carriers${q.trim() ? `?search=${encodeURIComponent(q.trim())}` : ""}`
          );
          setCarriers(res.carriers || []);
        } else {
          const res = await apiFetchAuth<{ parcels: AdminParcelRow[] }>(
            `/admin/parcels${q.trim() ? `?search=${encodeURIComponent(q.trim())}` : ""}`
          );
          setParcels(res.parcels || []);
        }
      } catch (err) {
        setErrMsg((err as Error).message);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    void loadData(tab, searchQuery);
  }, [loadData, tab]);

  async function handleAssignRole(e: React.FormEvent) {
    e.preventDefault();
    setResultMsg(null);
    setErrMsg(null);
    if (reason.trim().length < 5) {
      setErrMsg("Provide a clear audit reason (minimum 5 characters).");
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetchAuth<{
        userId: string;
        assignedRole: Role;
        roles: Role[];
      }>(`/admin/users/${targetUserId.trim()}/roles`, {
        method: "POST",
        body: JSON.stringify({ role, reason: reason.trim() }),
      });
      setResultMsg(
        `Assigned ${res.assignedRole}. Current roles: ${res.roles.join(", ")}`
      );
      setReason("");
      await loadData("USERS", searchQuery);
    } catch (err) {
      setErrMsg((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRevokeRole(userId: string, targetRole: Role) {
    setResultMsg(null);
    setErrMsg(null);
    const auditNote =
      reason.trim().length >= 5
        ? reason.trim()
        : "Super Admin governance role revocation";
    try {
      const res = await apiFetchAuth<{
        revokedRole: Role;
        roles: Role[];
      }>(
        `/admin/users/${userId}/roles/${targetRole}?reason=${encodeURIComponent(auditNote)}`,
        { method: "DELETE" }
      );
      setResultMsg(
        `Revoked ${res.revokedRole}. Active sessions invalidated. Remaining: ${res.roles.join(", ") || "None"}`
      );
      await loadData("USERS", searchQuery);
    } catch (err) {
      setErrMsg((err as Error).message);
    }
  }

  async function handleToggleUserStatus(user: AdminUserRow) {
    setResultMsg(null);
    setErrMsg(null);
    const nextStatus = user.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    const auditNote =
      reason.trim().length >= 5
        ? reason.trim()
        : nextStatus === "SUSPENDED"
          ? "Super Admin compliance suspension"
          : "Super Admin account reinstatement";
    try {
      const res = await apiFetchAuth<{
        revokedSessionsCount: number;
        auditAction: string;
      }>(`/admin/users/${user.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus, reason: auditNote }),
      });
      setResultMsg(
        `${res.auditAction} for ${user.phone} (revoked ${res.revokedSessionsCount} active session(s); AuditLog recorded).`
      );
      await loadData("USERS", searchQuery);
    } catch (err) {
      setErrMsg((err as Error).message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Users, Carriers &amp; Parcels Governance
          </h1>
          <p className="text-xs text-slate-600">
            Assign or revoke roles, suspend accounts with instant session
            revocation, and inspect carriers &amp; parcels (`SUPER_ADMIN` only).
          </p>
        </div>

        <div className="flex gap-1.5">
          {[
            { key: "USERS" as const, label: "Users & Roles", icon: Users },
            { key: "CARRIERS" as const, label: "Carriers", icon: Truck },
            { key: "PARCELS" as const, label: "Parcels", icon: Package },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  tab === item.key
                    ? "border-[#0b6e4f] bg-[#0b6e4f] text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {resultMsg && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900"
        >
          {resultMsg}
        </div>
      )}
      {errMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-900"
        >
          {errMsg}
        </div>
      )}

      {tab === "USERS" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <CardHeader>
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-[#0b6e4f]" />
                Assign Role / Audit Reason
              </h2>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAssignRole} className="space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Target User UUID
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Select from directory or paste UUID"
                    value={targetUserId}
                    onChange={(e) => setTargetUserId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Role to Assign
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as Role)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
                  >
                    {Object.values(Role).map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Audit Reason (Required for role / suspension actions)
                  </label>
                  <input
                    type="text"
                    required
                    minLength={5}
                    placeholder="e.g., Lagos Operations shift onboarding or compliance suspension"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
                <Button type="submit" disabled={submitting} className="w-full">
                  {submitting ? "Assigning…" : "Assign Role"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">
                User Directory ({users.length})
              </h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void loadData("USERS", searchQuery);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="search"
                  placeholder="Search phone, name, email..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
                />
                <Button type="submit" size="sm" variant="outline">
                  <Search className="h-3.5 w-3.5" />
                </Button>
              </form>
            </CardHeader>
            <CardContent>
              {loading ? (
                <p className="text-xs text-slate-500">Loading users…</p>
              ) : (
                <div className="max-h-[460px] space-y-2.5 overflow-y-auto pr-1">
                  {users.map((u) => (
                    <div
                      key={u.id}
                      className="space-y-2 rounded-xl border border-slate-200 p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-slate-900">
                            {u.fullName || "Unprofiled User"}
                          </span>{" "}
                          <span className="font-mono text-slate-600">
                            {u.phone}
                          </span>
                          <span
                            className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              u.status === "ACTIVE"
                                ? "bg-emerald-50 text-emerald-800"
                                : "bg-rose-100 text-rose-800"
                            }`}
                          >
                            {u.status}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setTargetUserId(u.id)}
                            className="rounded-lg bg-slate-100 px-2 py-1 font-mono text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
                          >
                            Select UUID
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleUserStatus(u)}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                              u.status === "ACTIVE"
                                ? "border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100"
                                : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                            }`}
                          >
                            {u.status === "ACTIVE" ? (
                              <>
                                <Ban className="h-3 w-3" /> Suspend
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="h-3 w-3" /> Reinstate
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {u.roles.map((r) => (
                          <span
                            key={r}
                            className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#0b6e4f]"
                          >
                            {r}
                            <button
                              type="button"
                              onClick={() => void handleRevokeRole(u.id, r)}
                              className="ml-0.5 text-rose-600 hover:text-rose-800"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "CARRIERS" && (
        <Card className="border-slate-200">
          <CardHeader className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">
              Carriers Directory ({carriers.length})
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void loadData("CARRIERS", searchQuery);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="search"
                placeholder="Search badge, name, phone..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
              />
              <Button type="submit" size="sm" variant="outline">
                <Search className="h-3.5 w-3.5" />
              </Button>
            </form>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50 uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Carrier &amp; Badge</th>
                    <th className="px-4 py-3 font-semibold">KYC &amp; Tier</th>
                    <th className="px-4 py-3 font-semibold">Rating / Trips</th>
                    <th className="px-4 py-3 font-semibold">Open Fraud Flags</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {carriers.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/50">
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">
                          {c.user?.fullName || "Carrier"} ({c.user?.phone || "—"})
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {c.digitalBadgeCode} · {c.user?.status}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono">
                        {c.kycStatus} · {c.tier}
                      </td>
                      <td className="px-4 py-3 font-mono">
                        ★ {c.averageRating.toFixed(2)} ({c.completedTrips} trips)
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono font-bold ${
                            c.openFraudFlagsCount > 0
                              ? "bg-rose-100 text-rose-800"
                              : "bg-emerald-50 text-emerald-800"
                          }`}
                        >
                          {c.openFraudFlagsCount}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {tab === "PARCELS" && (
        <Card className="border-slate-200">
          <CardHeader className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">
              Parcels Directory ({parcels.length})
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void loadData("PARCELS", searchQuery);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="search"
                placeholder="Search tracking code, recipient..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
              />
              <Button type="submit" size="sm" variant="outline">
                <Search className="h-3.5 w-3.5" />
              </Button>
            </form>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50 uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Tracking Code</th>
                    <th className="px-4 py-3 font-semibold">Corridor</th>
                    <th className="px-4 py-3 font-semibold">Status &amp; Tier</th>
                    <th className="px-4 py-3 text-right font-semibold">Total Price</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {parcels.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/50">
                      <td className="px-4 py-3 font-mono font-bold text-slate-900">
                        {p.trackingCode}
                      </td>
                      <td className="px-4 py-3">
                        {p.pickupHub?.code || "—"} →{" "}
                        {p.destinationHub?.code || "—"} ({p.distanceKm.toFixed(1)}{" "}
                        km)
                      </td>
                      <td className="px-4 py-3 font-mono">
                        {p.status} · {p.tierRequired}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900">
                        {formatNaira(p.priceTotalKobo)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
