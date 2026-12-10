"use client";

import React, { useCallback, useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import {
  Building2,
  CheckCircle2,
  Clock,
  MapPin,
  PlusCircle,
  ShieldCheck,
  Trash2,
  UserPlus,
} from "lucide-react";
import {
  CreateHubSchema,
  PRIVATE_PREMISES_TYPES,
  type CreateHubInput,
} from "@crowdcarry/api-contracts";
import { apiFetchAuth } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

interface AdminHubOperator {
  id: string;
  userId: string;
  active: boolean;
  user: {
    id: string;
    phone: string;
    fullName: string | null;
    email: string | null;
    status: string;
  };
}

interface AdminHubRecord {
  id: string;
  code: string;
  name: string;
  city: string;
  address: string;
  premisesType: string;
  lat: number;
  lng: number;
  geofenceRadiusM: number;
  operatingHours: { open?: string; close?: string } | null;
  capacity: number;
  propertyAgreementSigned: boolean;
  active: boolean;
  operators: AdminHubOperator[];
  _count?: {
    pickupParcels: number;
    destinationParcels: number;
  };
}

interface DirectoryUser {
  id: string;
  phone: string;
  fullName: string | null;
  status: string;
  roles: string[];
}

export function HubManagementConsole() {
  const [hubs, setHubs] = useState<AdminHubRecord[]>([]);
  const [users, setUsers] = useState<DirectoryUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);

  const [operatorSelection, setOperatorSelection] = useState<
    Record<string, string>
  >({});
  const [operatorReason, setOperatorReason] = useState<Record<string, string>>(
    {}
  );
  const [busyId, setBusyId] = useState<string | null>(null);

  const [editingHubId, setEditingHubId] = useState<string | null>(null);
  const [editGeofence, setEditGeofence] = useState<number>(180);
  const [editCapacity, setEditCapacity] = useState<number>(150);

  const form = useForm<CreateHubInput>({
    resolver: zodResolver(CreateHubSchema),
    defaultValues: {
      code: "",
      name: "",
      city: "Lagos",
      address: "",
      premisesType: "Private Commercial Premises",
      lat: 6.5244,
      lng: 3.3792,
      geofenceRadiusM: 180,
      operatingHours: { open: "07:00", close: "21:00" },
      capacity: 150,
      propertyAgreementSigned: true,
    },
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [hubList, userList] = await Promise.all([
        apiFetchAuth<AdminHubRecord[]>("/admin/hubs"),
        apiFetchAuth<DirectoryUser[]>("/admin/users"),
      ]);
      setHubs(hubList);
      setUsers(userList);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function onCreateHub(values: CreateHubInput) {
    setFeedback(null);
    setErrorMsg(null);
    try {
      const created = await apiFetchAuth<AdminHubRecord>("/admin/hubs", {
        method: "POST",
        body: JSON.stringify(values),
      });
      setFeedback(
        `Registered private hub ${created.code} (${created.name}) with PostGIS geofence ${created.geofenceRadiusM}m.`
      );
      form.reset();
      setShowCreateForm(false);
      await loadData();
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  }

  async function handleToggleActive(hub: AdminHubRecord) {
    setFeedback(null);
    setErrorMsg(null);
    setBusyId(hub.id);
    try {
      await apiFetchAuth(`/admin/hubs/${hub.id}`, {
        method: "PATCH",
        body: JSON.stringify({ active: !hub.active }),
      });
      setFeedback(
        `${hub.code} marked ${!hub.active ? "ACTIVE" : "INACTIVE"}.`
      );
      await loadData();
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveInlineEdit(hubId: string) {
    setFeedback(null);
    setErrorMsg(null);
    setBusyId(hubId);
    try {
      await apiFetchAuth(`/admin/hubs/${hubId}`, {
        method: "PATCH",
        body: JSON.stringify({
          geofenceRadiusM: editGeofence,
          capacity: editCapacity,
        }),
      });
      setFeedback("Updated hub geofence and capacity.");
      setEditingHubId(null);
      await loadData();
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleBindOperator(hubId: string) {
    const userId = operatorSelection[hubId]?.trim();
    if (!userId) {
      setErrorMsg("Select a user before binding a hub operator.");
      return;
    }
    setFeedback(null);
    setErrorMsg(null);
    setBusyId(`op-${hubId}`);
    try {
      await apiFetchAuth(`/admin/hubs/${hubId}/operators`, {
        method: "POST",
        body: JSON.stringify({
          userId,
          reason:
            operatorReason[hubId]?.trim() || "Assigned via Hub Registry Console",
        }),
      });
      setFeedback("Bound user as HUB_OPERATOR to hub.");
      setOperatorSelection({ ...operatorSelection, [hubId]: "" });
      setOperatorReason({ ...operatorReason, [hubId]: "" });
      await loadData();
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleUnbindOperator(hubId: string, userId: string) {
    setFeedback(null);
    setErrorMsg(null);
    setBusyId(`rm-${userId}`);
    try {
      await apiFetchAuth(`/admin/hubs/${hubId}/operators/${userId}`, {
        method: "DELETE",
      });
      setFeedback("Removed operator assignment from hub.");
      await loadData();
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Private Contracted Hubs &amp; Operators
          </h1>
          <p className="text-xs text-slate-600">
            Register vetted commercial pickup/drop-off hubs (zero motor parks),
            manage PostGIS geofences, and bind `HUB_OPERATOR` staff.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => setShowCreateForm((prev) => !prev)}
        >
          <PlusCircle className="h-4 w-4" />
          {showCreateForm ? "Close Registration Form" : "Register Private Hub"}
        </Button>
      </div>

      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900"
        >
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-900"
        >
          {errorMsg}
        </div>
      )}

      {showCreateForm && (
        <Card>
          <CardHeader>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Building2 className="h-4 w-4 text-[#0b6e4f]" />
              Register New Private Commercial Hub
            </h2>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={form.handleSubmit(onCreateHub)}
              className="space-y-4 text-xs"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Hub Code
                  </label>
                  <input
                    type="text"
                    placeholder="VI-07"
                    {...form.register("code")}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono uppercase"
                  />
                  {form.formState.errors.code && (
                    <p role="alert" className="mt-1 text-rose-600">
                      {form.formState.errors.code.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Hub Name
                  </label>
                  <input
                    type="text"
                    placeholder="Victoria Island Express Hub"
                    {...form.register("name")}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                  {form.formState.errors.name && (
                    <p role="alert" className="mt-1 text-rose-600">
                      {form.formState.errors.name.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    City
                  </label>
                  <input
                    type="text"
                    placeholder="Lagos"
                    {...form.register("city")}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Private Street Address
                  </label>
                  <input
                    type="text"
                    placeholder="12 Akin Adesola St, Victoria Island"
                    {...form.register("address")}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                  {form.formState.errors.address && (
                    <p role="alert" className="mt-1 text-rose-600">
                      {form.formState.errors.address.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Private Commercial Premises Category
                  </label>
                  <select
                    {...form.register("premisesType")}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
                  >
                    {PRIVATE_PREMISES_TYPES.map((pt) => (
                      <option key={pt} value={pt}>
                        {pt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Latitude
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    {...form.register("lat", { valueAsNumber: true })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Longitude
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    {...form.register("lng", { valueAsNumber: true })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Geofence (m)
                  </label>
                  <input
                    type="number"
                    {...form.register("geofenceRadiusM", {
                      valueAsNumber: true,
                    })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Capacity
                  </label>
                  <input
                    type="number"
                    {...form.register("capacity", { valueAsNumber: true })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Opens
                  </label>
                  <input
                    type="time"
                    {...form.register("operatingHours.open")}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                  {form.formState.errors.operatingHours?.open && (
                    <p role="alert" className="mt-1 text-rose-600">
                      {form.formState.errors.operatingHours.open.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Closes
                  </label>
                  <input
                    type="time"
                    {...form.register("operatingHours.close")}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  />
                  {form.formState.errors.operatingHours?.close && (
                    <p role="alert" className="mt-1 text-rose-600">
                      {form.formState.errors.operatingHours.close.message}
                    </p>
                  )}
                </div>
              </div>

              <label className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3 cursor-pointer">
                <input
                  type="checkbox"
                  {...form.register("propertyAgreementSigned")}
                  className="mt-0.5 h-4 w-4 accent-[#0b6e4f]"
                />
                <span>
                  <strong>Commercial Property Agreement Signed:</strong> This
                  location is an authorized private commercial premises (never a
                  public motor park) with a signed CrowdCarry hub agreement.
                </span>
              </label>
              {form.formState.errors.propertyAgreementSigned && (
                <p role="alert" className="text-rose-600">
                  {form.formState.errors.propertyAgreementSigned.message}
                </p>
              )}

              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting
                  ? "Creating Hub..."
                  : "Create Private Contracted Hub"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-xs text-slate-500">
          Loading private contracted hubs...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {hubs.map((hub) => {
            const isEditing = editingHubId === hub.id;
            return (
              <Card key={hub.id}>
                <CardHeader className="flex flex-wrap items-start justify-between gap-2 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-lg bg-[#0d2018] px-2 py-0.5 font-mono text-xs font-bold text-white">
                        {hub.code}
                      </span>
                      <h3 className="text-sm font-extrabold text-slate-900">
                        {hub.name}
                      </h3>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      {hub.address} · {hub.city}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        hub.active
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {hub.active ? "ACTIVE" : "INACTIVE"}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyId === hub.id}
                      onClick={() => handleToggleActive(hub)}
                    >
                      {hub.active ? "Deactivate" : "Activate"}
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 text-xs">
                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-[11px] text-slate-700">
                    <div className="flex items-center gap-1.5">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#0b6e4f]" />
                      {hub.premisesType}
                    </div>
                    <div className="flex items-center gap-1.5 font-mono">
                      <MapPin className="h-3.5 w-3.5 text-[#0b6e4f]" />
                      {hub.lat.toFixed(4)}, {hub.lng.toFixed(4)} (
                      {hub.geofenceRadiusM}m)
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-[#0b6e4f]" />
                      {hub.operatingHours?.open || "07:00"} –{" "}
                      {hub.operatingHours?.close || "21:00"}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#0b6e4f]" />
                      Cap: {hub.capacity} · Agreement{" "}
                      {hub.propertyAgreementSigned ? "Signed" : "Missing"}
                    </div>
                  </div>

                  {isEditing ? (
                    <div className="flex flex-wrap items-end gap-2 rounded-xl border border-slate-200 p-3">
                      <div>
                        <label className="block text-[11px] font-semibold">
                          Geofence (m)
                        </label>
                        <input
                          type="number"
                          min={50}
                          max={1000}
                          value={editGeofence}
                          onChange={(e) =>
                            setEditGeofence(Number(e.target.value))
                          }
                          className="w-24 rounded-lg border border-slate-300 px-2 py-1"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold">
                          Capacity
                        </label>
                        <input
                          type="number"
                          min={10}
                          max={5000}
                          value={editCapacity}
                          onChange={(e) =>
                            setEditCapacity(Number(e.target.value))
                          }
                          className="w-24 rounded-lg border border-slate-300 px-2 py-1"
                        />
                      </div>
                      <Button
                        size="sm"
                        disabled={busyId === hub.id}
                        onClick={() => handleSaveInlineEdit(hub.id)}
                      >
                        Save
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setEditingHubId(null)}
                      >
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingHubId(hub.id);
                        setEditGeofence(hub.geofenceRadiusM);
                        setEditCapacity(hub.capacity);
                      }}
                      className="text-[11px] font-semibold text-[#0b6e4f] hover:underline"
                    >
                      Edit geofence radius / capacity
                    </button>
                  )}

                  {/* Bound Hub Operators */}
                  <div className="border-t border-slate-100 pt-3 space-y-2.5">
                    <div className="font-bold text-slate-800">
                      Bound Hub Operators ({hub.operators.length})
                    </div>
                    {hub.operators.length === 0 ? (
                      <p className="text-[11px] text-slate-500">
                        No HUB_OPERATOR assigned yet.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {hub.operators.map((op) => (
                          <span
                            key={op.id}
                            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-[#0b6e4f]"
                          >
                            {op.user.fullName || op.user.phone}
                            <button
                              type="button"
                              aria-label={`Remove operator ${op.user.phone}`}
                              disabled={busyId === `rm-${op.userId}`}
                              onClick={() =>
                                handleUnbindOperator(hub.id, op.userId)
                              }
                              className="text-rose-600 hover:text-rose-800"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <select
                        aria-label={`Select user to bind to ${hub.code}`}
                        value={operatorSelection[hub.id] || ""}
                        onChange={(e) =>
                          setOperatorSelection({
                            ...operatorSelection,
                            [hub.id]: e.target.value,
                          })
                        }
                        className="flex-1 min-w-[180px] rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      >
                        <option value="">Select user to bind as HUB_OPERATOR...</option>
                        {users.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.fullName || u.phone} ({u.phone})
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        placeholder="Shift / note (optional)"
                        value={operatorReason[hub.id] || ""}
                        onChange={(e) =>
                          setOperatorReason({
                            ...operatorReason,
                            [hub.id]: e.target.value,
                          })
                        }
                        className="w-40 rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!hub.active || busyId === `op-${hub.id}`}
                        onClick={() => handleBindOperator(hub.id)}
                      >
                        <UserPlus className="h-3.5 w-3.5" /> Bind
                      </Button>
                    </div>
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
