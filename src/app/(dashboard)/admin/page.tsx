"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Search, ShieldCheck, Trash2 } from "lucide-react";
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

export default function AdminDashboardPage() {
  const [targetUserId, setTargetUserId] = useState("");
  const [role, setRole] = useState<Role>(Role.OPS);
  const [reason, setReason] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadUsers = useCallback(async (q = "") => {
    setLoadingUsers(true);
    try {
      const list = await apiFetchAuth<AdminUserRow[]>(
        `/admin/users${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`
      );
      setUsers(list);
    } catch (err) {
      setErrMsg((err as Error).message);
    } finally {
      setLoadingUsers(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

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
        `Assigned ${res.assignedRole}. Current roles for user: ${res.roles.join(", ")}`
      );
      setReason("");
      await loadUsers(searchQuery);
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
        userId: string;
        revokedRole: Role;
        roles: Role[];
      }>(
        `/admin/users/${userId}/roles/${targetRole}?reason=${encodeURIComponent(
          auditNote
        )}`,
        { method: "DELETE" }
      );
      setResultMsg(
        `Revoked ${res.revokedRole}. Active sessions invalidated for privileged role changes. Remaining: ${res.roles.join(", ") || "None"}`
      );
      await loadUsers(searchQuery);
    } catch (err) {
      setErrMsg((err as Error).message);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Super Administrator Governance
        </h1>
        <p className="text-xs text-slate-600">
          Protected by backend RBAC (`SUPER_ADMIN` only). Self-escalation is
          prohibited, privileged role revocations terminate active sessions, and
          every mutation writes to the append-only audit ledger.
        </p>
      </div>

      {resultMsg && (
        <div
          role="status"
          aria-live="polite"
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#0b6e4f]" />
              Assign User Role
            </h2>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAssignRole} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-target-uuid"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Target User UUID
                </label>
                <input
                  id="admin-target-uuid"
                  type="text"
                  required
                  placeholder="Select from user table or paste UUID"
                  value={targetUserId}
                  onChange={(e) => setTargetUserId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-role-select"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Role to Assign
                </label>
                <select
                  id="admin-role-select"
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
                <label
                  htmlFor="admin-audit-reason"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Audit Reason (Required)
                </label>
                <input
                  id="admin-audit-reason"
                  type="text"
                  required
                  minLength={5}
                  placeholder="e.g., Lagos Operations Lead shift onboarding"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>

              <Button type="submit" disabled={submitting} className="w-full">
                {submitting ? "Assigning..." : "Assign Role"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">
              User &amp; Role Directory
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void loadUsers(searchQuery);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="search"
                aria-label="Search users"
                placeholder="Search phone, name, email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
              />
              <Button type="submit" size="sm" variant="outline" disabled={loadingUsers}>
                <Search className="h-3.5 w-3.5" /> Search
              </Button>
            </form>
          </CardHeader>
          <CardContent>
            {loadingUsers ? (
              <p className="text-xs text-slate-500">Loading users...</p>
            ) : users.length === 0 ? (
              <p className="text-xs text-slate-500">No users matched search.</p>
            ) : (
              <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                {users.map((u) => (
                  <div
                    key={u.id}
                    className="rounded-xl border border-slate-200 p-3 text-xs space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-slate-900">
                          {u.fullName || "Unprofiled User"}
                        </span>{" "}
                        <span className="font-mono text-slate-600">{u.phone}</span>
                        {u.email && (
                          <span className="ml-2 text-slate-500">{u.email}</span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setTargetUserId(u.id)}
                        className="rounded-lg bg-slate-100 px-2 py-1 font-mono text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
                      >
                        Select UUID
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {u.roles.map((r) => (
                        <span
                          key={r}
                          className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-mono font-semibold text-[#0b6e4f]"
                        >
                          {r}
                          <button
                            type="button"
                            aria-label={`Revoke ${r} from ${u.phone}`}
                            onClick={() => handleRevokeRole(u.id, r)}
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
    </div>
  );
}
