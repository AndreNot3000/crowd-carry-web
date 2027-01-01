"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Menu, ShieldCheck, X } from "lucide-react";
import type { Role } from "@crowdcarry/shared-types";
import { apiFetchAuth } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { useSessionStore } from "@/stores/session.store";
import { ROLE_HOME_MAP } from "@/features/auth/RoleGuard";
import { NotificationBell } from "@/components/dashboard/NotificationBell";

export interface RoleNavItem {
  href: string;
  label: string;
}

export function RoleShell({
  roleTitle,
  roleBadge,
  navItems,
  children,
}: {
  roleTitle: string;
  roleBadge: Role;
  navItems: RoleNavItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { phone, roles, clearSession } = useSessionStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  async function handleLogout() {
    try {
      await apiFetchAuth("/auth/logout", { method: "POST" });
    } catch {
      // ignore if already revoked
    } finally {
      clearSession();
      router.replace("/login");
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <Link href="/" className="flex items-center gap-2.5 px-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0b6e4f] text-xs font-black text-white">
            CC
          </div>
          <div className="leading-tight">
            <div className="text-sm font-extrabold text-slate-900">CrowdCarry</div>
            <div className="text-[11px] font-semibold text-[#0b6e4f]">
              {roleTitle}
            </div>
          </div>
        </Link>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const active =
              pathname === item.href ||
              (item.href.split("/").length > 2 &&
                pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  "block rounded-xl px-3 py-2 text-xs font-semibold transition-colors",
                  active
                    ? "bg-[#0b6e4f] text-white"
                    : "text-slate-700 hover:bg-slate-100"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {roles.length > 1 && (
          <div className="border-t border-slate-200 pt-4 space-y-1.5">
            <div className="px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Switch Role Workspace
            </div>
            {roles.map((r) => (
              <Link
                key={r}
                href={ROLE_HOME_MAP[r]}
                className="block rounded-lg px-2.5 py-1.5 text-[11px] font-mono font-semibold text-slate-600 hover:bg-slate-100"
              >
                → {r}
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="border-t border-slate-200 pt-4 space-y-2">
        <div className="rounded-xl bg-slate-50 px-3 py-2 text-[11px]">
          <div className="font-mono font-bold text-slate-800">{phone}</div>
          <div className="text-slate-500">Active Role: {roleBadge}</div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <LogOut className="h-3.5 w-3.5" /> Log out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#f6f8f7]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-white shadow-xl">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="absolute right-3 top-3 rounded-lg p-1.5 text-slate-500"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex flex-1 flex-col min-w-0">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open workspace menu"
              className="rounded-lg border border-slate-200 p-1.5 text-slate-700 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#0b6e4f]" />
              <span className="text-sm font-bold text-slate-900">
                {roleTitle}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <NotificationBell />
            <span className="rounded-full bg-emerald-100 px-3 py-0.5 font-mono text-[11px] font-bold text-emerald-900">
              {roleBadge}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
