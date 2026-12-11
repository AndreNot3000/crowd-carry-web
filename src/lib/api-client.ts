import type { Role } from "@crowdcarry/shared-types";
import { hasUiAuthCookie, useSessionStore } from "@/stores/session.store";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4010/api/v1";

interface RefreshResponsePayload {
  sessionId: string;
  accessToken: string;
  user: {
    id: string;
    phone: string;
    fullName: string | null;
    email: string | null;
    profileComplete: boolean;
    roles: Role[];
  };
}

let inFlightRefresh: Promise<string | null> | null = null;

/**
 * Single-flight refresh mutex: prevents concurrent 401 responses from racing
 * into refresh-token reuse detection and revoking the session family.
 */
export async function refreshSessionViaCookie(): Promise<string | null> {
  if (inFlightRefresh) {
    return inFlightRefresh;
  }

  inFlightRefresh = (async () => {
    try {
      const refreshRes = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({}),
      });

      if (!refreshRes.ok) {
        useSessionStore.getState().clearSession();
        return null;
      }

      const rotated = (await refreshRes.json()) as RefreshResponsePayload;
      const store = useSessionStore.getState();

      if (!store.userId && rotated.user) {
        store.setSession({
          userId: rotated.user.id,
          sessionId: rotated.sessionId,
          phone: rotated.user.phone,
          fullName: rotated.user.fullName,
          email: rotated.user.email,
          profileComplete: rotated.user.profileComplete,
          roles: rotated.user.roles,
          accessToken: rotated.accessToken,
        });
      } else {
        store.updateAccessToken({
          sessionId: rotated.sessionId,
          accessToken: rotated.accessToken,
          roles: rotated.user?.roles,
          fullName: rotated.user?.fullName,
          email: rotated.user?.email,
          profileComplete: rotated.user?.profileComplete,
        });
      }

      return rotated.accessToken;
    } catch {
      return null;
    } finally {
      inFlightRefresh = null;
    }
  })();

  return inFlightRefresh;
}

export async function ensureAccessToken(): Promise<string | null> {
  const store = useSessionStore.getState();
  if (store.accessToken) return store.accessToken;
  if (!hasUiAuthCookie()) return null;
  return refreshSessionViaCookie();
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "X-Requested-With": "XMLHttpRequest",
      ...(init?.headers || {}),
    },
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const err = new Error(body.message || `API Error ${res.status}`) as Error & {
      status?: number;
    };
    err.status = res.status;
    throw err;
  }
  return res.json() as Promise<T>;
}

export async function apiFetchAuth<T>(
  path: string,
  init?: RequestInit
): Promise<T> {
  const makeRequest = (token: string | null) =>
    fetch(`${API_BASE_URL}${path}`, {
      ...init,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init?.headers || {}),
      },
    });

  let token = useSessionStore.getState().accessToken;
  if (!token && hasUiAuthCookie()) {
    token = await refreshSessionViaCookie();
  }

  let res = await makeRequest(token);

  if (res.status === 401) {
    const nextToken = await refreshSessionViaCookie();
    if (nextToken) {
      res = await makeRequest(nextToken);
    }
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const err = new Error(body.message || `API Error ${res.status}`) as Error & {
      status?: number;
    };
    err.status = res.status;
    throw err;
  }
  return res.json() as Promise<T>;
}
