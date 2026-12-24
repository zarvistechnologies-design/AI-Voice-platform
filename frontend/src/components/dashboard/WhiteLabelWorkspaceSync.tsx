"use client";

import { useEffect, useSyncExternalStore } from "react";

import { API_URL } from "@/lib/apiBase";
import { invalidateApiCache } from "@/lib/apiCache";
import { getAuthHeaders, getServerSession, getSession, subscribeToSession, validateStoredSession } from "@/lib/auth";
import { invalidateVoiceCache } from "@/lib/voiceCache";

const REFRESH_INTERVAL_MS = 60_000;
const EVENT_COOLDOWN_MS = 15_000;

export function WhiteLabelWorkspaceSync() {
  const session = useSyncExternalStore(subscribeToSession, getSession, getServerSession);
  const organizationId = session?.organization?.whiteLabelAccountId ? session.organization.id : "";
  const token = session?.token;

  useEffect(() => {
    if (!organizationId) return;
    let active = true;
    let inFlight = false;
    let lastCheckedAt = 0;
    let revision: string | null = null;
    let brandRevision: string | null = null;
    let walletRevision: string | null = null;

    async function refresh(ignoreCooldown = false) {
      if (!active || inFlight || document.visibilityState !== "visible") return;
      const now = Date.now();
      if (!ignoreCooldown && now - lastCheckedAt < EVENT_COOLDOWN_MS) return;
      inFlight = true;
      lastCheckedAt = now;
      try {
        const response = await fetch(`${API_URL}/api/organizations/current/white-label-revision`, {
          cache: "no-store",
          credentials: "include",
          headers: getAuthHeaders(),
        });
        if (!active) return;
        if (response.status === 401 || response.status === 403) {
          await validateStoredSession({ force: true });
          return;
        }
        if (!response.ok) return;
        const data = await response.json() as {
          revision?: string;
          brandRevision?: string;
          walletRevision?: string;
        };
        if (!active || !data.revision) return;

        const nextBrandRevision = data.brandRevision ?? data.revision;
        const nextWalletRevision = data.walletRevision ?? "";

        if (brandRevision && nextBrandRevision !== brandRevision) {
          try {
            window.sessionStorage.removeItem(`vozon:wl-brand:${organizationId}`);
          } catch {
            // ignore storage errors
          }
          await validateStoredSession({ force: true });
          window.location.reload();
          return;
        }

        if (revision && revision !== data.revision) {
          await validateStoredSession({ force: true });
          invalidateApiCache("billing");
          invalidateVoiceCache("/");
          revision = data.revision;
          brandRevision = nextBrandRevision;
          walletRevision = nextWalletRevision;
          return;
        }

        if (walletRevision && nextWalletRevision && nextWalletRevision !== walletRevision) {
          invalidateApiCache("billing");
        }

        revision = data.revision;
        brandRevision = nextBrandRevision;
        walletRevision = nextWalletRevision;
      } catch {
        // A temporary network failure keeps the current workspace visible.
      } finally {
        inFlight = false;
      }
    }

    const handleVisibilityOrFocus = () => {
      void refresh(false);
    };

    void refresh(true);
    const timer = window.setInterval(() => void refresh(true), REFRESH_INTERVAL_MS);
    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
    };
  }, [organizationId, token]);

  return null;
}
