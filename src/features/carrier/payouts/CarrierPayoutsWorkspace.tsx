"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Clock,
  Landmark,
  Plus,
  RefreshCw,
  ShieldCheck,
  Star,
  Trash2,
  Wallet,
  XCircle,
} from "lucide-react";
import { apiFetchAuth } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

interface NigerianBank {
  code: string;
  name: string;
  slug: string;
}

interface BankAccount {
  id: string;
  bankCode: string;
  bankName: string;
  accountMasked: string;
  accountName: string;
  recipientCode: string | null;
  isPrimary: boolean;
  createdAt: string;
}

interface PayoutRow {
  id: string;
  transferRef: string | null;
  provider: string;
  amountKobo: number;
  status: "REQUESTED" | "PROCESSING" | "COMPLETED" | "FAILED";
  failureReason: string | null;
  createdAt: string;
  completedAt: string | null;
  bankAccount?: BankAccount;
}

interface WalletSummarySlim {
  balances: {
    pendingKobo: number;
    availableKobo: number;
    heldKobo: number;
  };
  payoutSummary: {
    totalPaidOutKobo: number;
    inFlightPayoutKobo: number;
    completedPayoutsCount: number;
  };
}

function formatNaira(kobo: number): string {
  return `₦${(kobo / 100).toLocaleString("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-NG", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function generateIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `po-${crypto.randomUUID()}`;
  }
  return `po-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function CarrierPayoutsWorkspace() {
  const [wallet, setWallet] = useState<WalletSummarySlim | null>(null);
  const [banks, setBanks] = useState<NigerianBank[]>([]);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [payouts, setPayouts] = useState<PayoutRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Add Bank Account 2-step confirmation form state
  const [showAddBank, setShowAddBank] = useState(false);
  const [selectedBankCode, setSelectedBankCode] = useState("058");
  const [accountNumber, setAccountNumber] = useState("");
  const [setPrimary, setSetPrimary] = useState(true);
  const [resolvingBank, setResolvingBank] = useState(false);
  const [resolvedPreview, setResolvedPreview] = useState<{
    bankCode: string;
    bankName: string;
    accountMasked: string;
    accountName: string;
    provider: string;
  } | null>(null);
  const [addingBank, setAddingBank] = useState(false);

  // Request Payout form state
  const [payoutBankId, setPayoutBankId] = useState("");
  const [amountNaira, setAmountNaira] = useState("");
  const [submittingPayout, setSubmittingPayout] = useState(false);
  const [pendingIdempotencyKey, setPendingIdempotencyKey] = useState(() =>
    generateIdempotencyKey()
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [walletRes, banksRes, accountsRes, payoutsRes] = await Promise.all([
        apiFetchAuth<WalletSummarySlim>("/wallet/me"),
        apiFetchAuth<{ banks: NigerianBank[] }>("/wallet/banks"),
        apiFetchAuth<{ bankAccounts: BankAccount[] }>("/wallet/bank-accounts"),
        apiFetchAuth<{ payouts: PayoutRow[] }>("/payouts/me"),
      ]);
      setWallet(walletRes);
      setBanks(banksRes.banks || []);
      const list = accountsRes.bankAccounts || [];
      setBankAccounts(list);
      setPayouts(payoutsRes.payouts || []);

      if (list.length > 0 && !payoutBankId) {
        const primary = list.find((a) => a.isPrimary) ?? list[0];
        setPayoutBankId(primary.id);
      }
    } catch (err) {
      setError((err as Error).message || "Failed to load payouts workspace.");
    } finally {
      setLoading(false);
    }
  }, [payoutBankId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleResolveBank(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    const cleaned = accountNumber.replace(/\D/g, "");
    if (cleaned.length !== 10) {
      setError("Please enter a valid 10-digit Nigerian NUBAN account number.");
      return;
    }

    setResolvingBank(true);
    try {
      const preview = await apiFetchAuth<{
        bankCode: string;
        bankName: string;
        accountMasked: string;
        accountName: string;
        provider: string;
      }>("/wallet/bank-accounts/resolve", {
        method: "POST",
        body: JSON.stringify({
          bankCode: selectedBankCode,
          accountNumber: cleaned,
        }),
      });
      setResolvedPreview(preview);
    } catch (err) {
      setResolvedPreview(null);
      setError((err as Error).message || "Could not verify bank account name.");
    } finally {
      setResolvingBank(false);
    }
  }

  async function handleConfirmAddBank() {
    setError(null);
    setSuccessMsg(null);
    const cleaned = accountNumber.replace(/\D/g, "");
    if (cleaned.length !== 10 || !resolvedPreview) {
      setError("Please verify your 10-digit NUBAN account name first.");
      return;
    }

    setAddingBank(true);
    try {
      const res = await apiFetchAuth<{ bankAccount: BankAccount }>(
        "/wallet/bank-accounts",
        {
          method: "POST",
          body: JSON.stringify({
            bankCode: selectedBankCode,
            accountNumber: cleaned,
            setPrimary,
          }),
        }
      );
      setSuccessMsg(
        `Verified & linked ${res.bankAccount.bankName} (${res.bankAccount.accountMasked} — ${res.bankAccount.accountName}).`
      );
      setAccountNumber("");
      setResolvedPreview(null);
      setShowAddBank(false);
      setPayoutBankId(res.bankAccount.id);
      await loadAll();
    } catch (err) {
      setError((err as Error).message || "Could not save bank account.");
    } finally {
      setAddingBank(false);
    }
  }

  async function handleSetPrimary(id: string) {
    setError(null);
    try {
      await apiFetchAuth(`/wallet/bank-accounts/${encodeURIComponent(id)}/primary`, {
        method: "PATCH",
      });
      setPayoutBankId(id);
      await loadAll();
    } catch (err) {
      setError((err as Error).message || "Failed to set primary bank account.");
    }
  }

  async function handleRemoveBank(id: string) {
    setError(null);
    try {
      await apiFetchAuth(`/wallet/bank-accounts/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (payoutBankId === id) setPayoutBankId("");
      await loadAll();
    } catch (err) {
      setError((err as Error).message || "Failed to remove bank account.");
    }
  }

  async function handleRequestPayout(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const parsedNaira = Number(amountNaira);
    if (!Number.isFinite(parsedNaira) || parsedNaira < 1000) {
      setError("Minimum payout withdrawal is ₦1,000.00.");
      return;
    }
    const amountKobo = Math.round(parsedNaira * 100);
    if (!payoutBankId) {
      setError("Please link and select a verified Nigerian bank account first.");
      return;
    }

    setSubmittingPayout(true);
    try {
      const res = await apiFetchAuth<{
        payout: PayoutRow;
        balanceRestored?: boolean;
      }>("/payouts/request", {
        method: "POST",
        headers: { "Idempotency-Key": pendingIdempotencyKey },
        body: JSON.stringify({
          bankAccountId: payoutBankId,
          amountKobo,
          idempotencyKey: pendingIdempotencyKey,
        }),
      });

      if (res.balanceRestored) {
        setError(
          `Transfer failed (${res.payout.failureReason || "gateway rejection"}). Your full ${formatNaira(res.payout.amountKobo)} has been automatically restored to Available Balance.`
        );
      } else {
        setSuccessMsg(
          `Payout ${res.payout.transferRef} for ${formatNaira(res.payout.amountKobo)} submitted (${res.payout.status}).`
        );
        setAmountNaira("");
      }

      // Rotate idempotency key for the next distinct withdrawal request
      setPendingIdempotencyKey(generateIdempotencyKey());
      await loadAll();
    } catch (err) {
      setError((err as Error).message || "Payout request failed.");
    } finally {
      setSubmittingPayout(false);
    }
  }

  const availableKobo = wallet?.balances.availableKobo ?? 0;

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-slate-100"
            />
          ))}
        </div>
        <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-slate-100" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Bank Accounts &amp; Payouts
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Withdraw cleared Available Balance directly to your verified
            Nigerian NUBAN bank account via Paystack Transfers.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/carrier/wallet">
            <Button variant="outline" size="sm">
              <Wallet className="mr-1.5 h-4 w-4" />
              Wallet &amp; Ledger
            </Button>
          </Link>
          <Button variant="outline" size="sm" onClick={() => void loadAll()}>
            <RefreshCw className="mr-1.5 h-4 w-4" />
            Refresh
          </Button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Balance Strip */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-emerald-200 bg-gradient-to-br from-emerald-50/80 to-white">
          <CardContent className="p-5">
            <span className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
              Available to Withdraw
            </span>
            <p className="mt-2 font-mono text-2xl font-bold text-slate-900">
              {formatNaira(availableKobo)}
            </p>
            <p className="mt-1 text-xs text-emerald-800/80">
              Minimum withdrawal: ₦1,000.00
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-5">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Transfers In Flight
            </span>
            <p className="mt-2 font-mono text-2xl font-bold text-slate-900">
              {formatNaira(wallet?.payoutSummary.inFlightPayoutKobo ?? 0)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Failed transfers auto-restore to Available Balance
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-5">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total Paid Out
            </span>
            <p className="mt-2 font-mono text-2xl font-bold text-slate-900">
              {formatNaira(wallet?.payoutSummary.totalPaidOutKobo ?? 0)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {wallet?.payoutSummary.completedPayoutsCount ?? 0} completed
              bank transfer(s)
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main 2-Column Workspace: Request Withdrawal + Linked Bank Accounts */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Request Withdrawal */}
        <Card className="border-slate-200">
          <CardHeader className="border-b border-slate-100 pb-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Request Bank Payout
                </h2>
                <p className="text-xs text-slate-500">
                  Protected by idempotency keys &amp; atomic double-entry debit.
                </p>
              </div>
              <ArrowUpRight className="h-4 w-4 text-emerald-700" />
            </div>
          </CardHeader>
          <CardContent className="p-5">
            {bankAccounts.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center">
                <Landmark className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-2 text-sm font-semibold text-slate-700">
                  Add a Nigerian bank account first
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  We verify your 10-digit NUBAN account name with Paystack
                  before enabling withdrawals.
                </p>
                <Button
                  size="sm"
                  className="mt-4"
                  onClick={() => setShowAddBank(true)}
                >
                  <Plus className="mr-1.5 h-4 w-4" />
                  Link Bank Account
                </Button>
              </div>
            ) : (
              <form onSubmit={handleRequestPayout} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Destination Bank Account
                  </label>
                  <select
                    value={payoutBankId}
                    onChange={(e) => setPayoutBankId(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                    required
                  >
                    {bankAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.bankName} — {acc.accountMasked} ({acc.accountName})
                        {acc.isPrimary ? " ★ Primary" : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Amount (₦ Naira)
                    </label>
                    {availableKobo >= 100_000 && (
                      <button
                        type="button"
                        onClick={() =>
                          setAmountNaira((availableKobo / 100).toFixed(2))
                        }
                        className="text-xs font-semibold text-emerald-700 hover:underline"
                      >
                        Use Max ({formatNaira(availableKobo)})
                      </button>
                    )}
                  </div>
                  <input
                    type="number"
                    min="1000"
                    step="0.01"
                    placeholder="e.g. 5000"
                    value={amountNaira}
                    onChange={(e) => setAmountNaira(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                    required
                  />
                </div>

                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" />
                  <span>
                    If Paystack or your bank fails/reverses this transfer, the
                    exact kobo amount is automatically credited back to your
                    Available Balance.
                  </span>
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  disabled={submittingPayout || availableKobo < 100_000}
                >
                  {submittingPayout
                    ? "Submitting Payout…"
                    : availableKobo < 100_000
                      ? "Insufficient Available Balance (Min ₦1,000)"
                      : "Withdraw to Bank Account"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        {/* Linked Nigerian Bank Accounts */}
        <Card className="border-slate-200">
          <CardHeader className="border-b border-slate-100 pb-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Verified Bank Accounts
                </h2>
                <p className="text-xs text-slate-500">
                  Account numbers are AES-256 encrypted; only masked digits are
                  shown.
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowAddBank((v) => !v)}
              >
                <Plus className="mr-1 h-3.5 w-3.5" />
                {showAddBank ? "Close" : "Add Bank"}
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 p-5">
            {showAddBank && (
              <form
                onSubmit={handleResolveBank}
                className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4"
              >
                <h3 className="text-sm font-semibold text-slate-900">
                  Link New Nigerian Bank Account
                </h3>
                <div>
                  <label className="block text-xs font-semibold text-slate-600">
                    Nigerian Bank
                  </label>
                  <select
                    value={selectedBankCode}
                    onChange={(e) => {
                      setSelectedBankCode(e.target.value);
                      setResolvedPreview(null);
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    required
                  >
                    {banks.map((b) => (
                      <option key={b.code} value={b.code}>
                        {b.name} ({b.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600">
                    10-Digit NUBAN Account Number
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="0123456789"
                    value={accountNumber}
                    onChange={(e) => {
                      setAccountNumber(
                        e.target.value.replace(/\D/g, "").slice(0, 10)
                      );
                      setResolvedPreview(null);
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900"
                    required
                  />
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={setPrimary}
                    onChange={(e) => setSetPrimary(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-700"
                  />
                  Set as primary payout account
                </label>

                {resolvedPreview ? (
                  <div className="space-y-2.5 rounded-lg border border-emerald-300 bg-white p-3">
                    <div className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
                      Step 2 — Confirm Verified Account Name
                    </div>
                    <div className="text-sm font-bold text-slate-900">
                      {resolvedPreview.accountName}
                    </div>
                    <div className="font-mono text-xs text-slate-600">
                      {resolvedPreview.bankName} • {resolvedPreview.accountMasked}
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button
                        type="button"
                        size="sm"
                        disabled={addingBank}
                        onClick={() => void handleConfirmAddBank()}
                      >
                        {addingBank
                          ? "Saving Bank Account…"
                          : "Confirm & Link Bank Account"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={addingBank}
                        onClick={() => setResolvedPreview(null)}
                      >
                        Edit Details
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button type="submit" size="sm" disabled={resolvingBank}>
                    {resolvingBank
                      ? "Resolving Account Name…"
                      : "Step 1: Verify Account Name"}
                  </Button>
                )}
              </form>
            )}

            {bankAccounts.length === 0 ? (
              <p className="text-sm text-slate-500">
                No bank accounts linked yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {bankAccounts.map((acc) => (
                  <div
                    key={acc.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Building2 className="h-4 w-4 text-emerald-700" />
                        <span className="text-sm font-semibold text-slate-900">
                          {acc.bankName}
                        </span>
                        {acc.isPrimary && (
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                            PRIMARY
                          </span>
                        )}
                      </div>
                      <div className="mt-1 font-mono text-xs text-slate-600">
                        {acc.accountMasked} • {acc.accountName}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {!acc.isPrimary && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleSetPrimary(acc.id)}
                          title="Set as primary"
                        >
                          <Star className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleRemoveBank(acc.id)}
                        title="Remove bank account"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Payout History Table */}
      <Card className="border-slate-200">
        <CardHeader className="border-b border-slate-100 pb-3">
          <h2 className="text-base font-semibold text-slate-900">
            Payout Transfer History
          </h2>
          <p className="text-xs text-slate-500">
            Real-time status updated from verified Paystack transfer webhooks.
          </p>
        </CardHeader>
        <CardContent className="p-0">
          {payouts.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No withdrawal requests yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Date</th>
                    <th className="px-4 py-3 font-semibold">Reference</th>
                    <th className="px-4 py-3 font-semibold">Destination Bank</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payouts.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/60">
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                        {formatDate(p.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-slate-800">
                        {p.transferRef || p.id.slice(0, 12)}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        {p.bankAccount
                          ? `${p.bankAccount.bankName} (${p.bankAccount.accountMasked})`
                          : "Linked Bank"}
                        {p.failureReason && (
                          <div className="mt-0.5 text-[11px] text-rose-700">
                            {p.failureReason} (Balance restored)
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {p.status === "COMPLETED" ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                            <CheckCircle2 className="h-3 w-3" />
                            COMPLETED
                          </span>
                        ) : p.status === "FAILED" ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800">
                            <XCircle className="h-3 w-3" />
                            FAILED (REFUNDED)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                            <Clock className="h-3 w-3" />
                            {p.status}
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-semibold text-slate-900">
                        {formatNaira(p.amountKobo)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
