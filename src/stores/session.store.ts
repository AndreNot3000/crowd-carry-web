"use client";

import { create } from "zustand";
import type { Role } from "@crowdcarry/shared-types";

export interface SessionUser {
  id: string;
  phone: string;
  fullName: string | null;
  email: string | null;
  profileComplete: boolean;
  roles: Role[];
}

function setAuthCookie(present: boolean) {
  if (typeof document === "undefined") return;
  const secure =
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? "; Secure"
      : "";
  if (present) {
    document.cookie = `cc_auth=1; path=/; max-age=604800; SameSite=Lax${secure}`;
  } else {
    document.cookie = `cc_auth=; path=/; max-age=0; SameSite=Lax${secure}`;
  }
}

export function hasUiAuthCookie(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie
    .split(";")
    .some((part) => part.trim() === "cc_auth=1");
}

interface SessionState {
  userId: string | null;
  sessionId: string | null;
  phone: string | null;
  fullName: string | null;
  email: string | null;
  profileComplete: boolean;
  ndprConsentAt: string | null;
  roles: Role[];
  activeRole: Role | null;
  // Kept strictly in memory (never written to localStorage); refresh token stays in HttpOnly cookie.
  accessToken: string | null;
  setSession: (payload: {
    userId: string;
    sessionId: string;
    phone: string;
    fullName: string | null;
    email: string | null;
    profileComplete: boolean;
    ndprConsentAt?: string | null;
    roles: Role[];
    accessToken: string;
  }) => void;
  updateProfile: (payload: {
    fullName: string | null;
    email: string | null;
    profileComplete: boolean;
    ndprConsentAt: string | null;
  }) => void;
  updateAccessToken: (payload: {
    sessionId: string;
    accessToken: string;
    roles?: Role[];
    fullName?: string | null;
    email?: string | null;
    profileComplete?: boolean;
  }) => void;
  setRoles: (roles: Role[]) => void;
  setActiveRole: (role: Role) => void;
  clearSession: () => void;
}

export const useSessionStore = create<SessionState>()((set) => ({
  userId: null,
  sessionId: null,
  phone: null,
  fullName: null,
  email: null,
  profileComplete: false,
  ndprConsentAt: null,
  roles: [],
  activeRole: null,
  accessToken: null,
  setSession: (payload) => {
    setAuthCookie(true);
    set({
      userId: payload.userId,
      sessionId: payload.sessionId,
      phone: payload.phone,
      fullName: payload.fullName,
      email: payload.email,
      profileComplete: payload.profileComplete,
      ndprConsentAt: payload.ndprConsentAt ?? null,
      roles: payload.roles,
      activeRole: payload.roles[0] ?? null,
      accessToken: payload.accessToken,
    });
  },
  updateProfile: (payload) =>
    set({
      fullName: payload.fullName,
      email: payload.email,
      profileComplete: payload.profileComplete,
      ndprConsentAt: payload.ndprConsentAt,
    }),
  updateAccessToken: (payload) =>
    set((state) => ({
      sessionId: payload.sessionId,
      accessToken: payload.accessToken,
      roles: payload.roles ?? state.roles,
      fullName:
        payload.fullName !== undefined ? payload.fullName : state.fullName,
      email: payload.email !== undefined ? payload.email : state.email,
      profileComplete:
        payload.profileComplete !== undefined
          ? payload.profileComplete
          : state.profileComplete,
    })),
  setRoles: (roles) => set({ roles }),
  setActiveRole: (role) => set({ activeRole: role }),
  clearSession: () => {
    setAuthCookie(false);
    set({
      userId: null,
      sessionId: null,
      phone: null,
      fullName: null,
      email: null,
      profileComplete: false,
      ndprConsentAt: null,
      roles: [],
      activeRole: null,
      accessToken: null,
    });
  },
}));
