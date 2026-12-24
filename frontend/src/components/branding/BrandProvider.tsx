"use client";

import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";

import { defaultBrand, type BrandConfig } from "@/lib/brand";
import { getSession, getServerSession, subscribeToSession } from "@/lib/auth";
import { API_URL } from "@/lib/apiBase";

const BrandContext = createContext<BrandConfig>(defaultBrand);

export function BrandProvider({ brand, children }: { brand: BrandConfig; children: ReactNode }) {
  const session = useSyncExternalStore(subscribeToSession, getSession, getServerSession);
  const [remoteBrandState, setRemoteBrandState] = useState<{ organizationId: string; brand: BrandConfig } | null>(null);
  const organizationId = session?.organization?.id ?? "";
  const remoteBrand = remoteBrandState?.organizationId === organizationId ? remoteBrandState.brand : null;

  const isWhiteLabelPartner = Boolean(session?.organization?.whiteLabelOwnerAccountId);
  const isWhiteLabelCustomer = Boolean(session?.organization?.whiteLabelAccountId);
  const isWhiteLabelAccount = isWhiteLabelPartner || isWhiteLabelCustomer;
  const isWhiteLabelHost = brand.source === "white_label";
  const isPartnerOrCustomer = isWhiteLabelAccount || isWhiteLabelHost;

  // Listen for live brand updates (e.g. after editing in White Label console)
  useEffect(() => {
    function handleBrandUpdate(event: Event) {
      const customEvent = event as CustomEvent<BrandConfig>;
      if (customEvent.detail && organizationId) {
        try {
          window.sessionStorage.setItem(
            `vozon:wl-brand:${organizationId}`,
            JSON.stringify({ expiresAt: Date.now() + 2 * 60_000, brand: customEvent.detail }),
          );
        } catch {
          // ignore storage errors
        }
        setRemoteBrandState({ organizationId, brand: customEvent.detail });
      }
    }
    window.addEventListener("brand-updated", handleBrandUpdate);
    return () => window.removeEventListener("brand-updated", handleBrandUpdate);
  }, [organizationId]);

  // Fetch current organization brand if authenticated as partner or customer
  useEffect(() => {
    // On Vozon's platform host, keep Vozon's brand even when a partner account
    // signs in. Resolve the account's brand only on its white-label host.
    if (!isWhiteLabelAccount || !isWhiteLabelHost || remoteBrand || !organizationId) return;

    const cacheKey = `vozon:wl-brand:${organizationId}`;
    try {
      const cachedRaw = window.sessionStorage.getItem(cacheKey);
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw) as { expiresAt?: number; brand?: BrandConfig };
        if (parsed?.brand && typeof parsed.expiresAt === "number" && parsed.expiresAt > Date.now()) {
          const cachedBrand = parsed.brand;
          const timer = window.setTimeout(() => {
            setRemoteBrandState({ organizationId, brand: cachedBrand });
          }, 0);
          return () => window.clearTimeout(timer);
        }
      }
    } catch {
      // ignore storage errors
    }

    let cancelled = false;
    async function loadBrand() {
      try {
        const token = session?.token;
        const res = await fetch(`${API_URL}/api/organizations/current/brand`, {
          credentials: "include",
          headers: {
            Accept: "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        });
        if (!res.ok) return;
        const data = (await res.json()) as { brand?: BrandConfig };
        if (!cancelled && data?.brand) {
          try {
            window.sessionStorage.setItem(
              cacheKey,
              JSON.stringify({ expiresAt: Date.now() + 2 * 60_000, brand: data.brand }),
            );
          } catch {
            // ignore storage errors
          }
          setRemoteBrandState({ organizationId, brand: data.brand });
        }
      } catch {
        // Keep fallback
      }
    }
    void loadBrand();
    return () => {
      cancelled = true;
    };
  }, [isWhiteLabelAccount, isWhiteLabelHost, organizationId, session?.token, remoteBrand]);

  const effectiveBrand = useMemo<BrandConfig>(() => {
    if (isWhiteLabelAccount && !isWhiteLabelHost) return brand;
    if (remoteBrand) return remoteBrand;
    if (session?.organization?.brand) {
      const organizationBrand = session.organization.brand;
      if (organizationBrand.source === "platform") {
        return {
          ...organizationBrand,
          logoUrl: brand.logoUrl,
          logoDarkUrl: brand.logoDarkUrl,
          iconUrl: brand.iconUrl,
        };
      }
      return organizationBrand;
    }
    if (brand.source === "white_label") return brand;

    if (isPartnerOrCustomer) {
      const name = session?.organization?.name || "Voice Platform";
      return {
        ...brand,
        source: "white_label",
        productName: name,
        companyName: name,
        logoUrl: "", // NEVER fallback to Vozon logo for white-label partners or clients!
        logoDarkUrl: "",
        iconUrl: "",
        poweredBy: { visible: false, text: "" },
      };
    }

    return brand;
  }, [brand, remoteBrand, session?.organization?.brand, session?.organization?.name, isPartnerOrCustomer, isWhiteLabelAccount, isWhiteLabelHost]);

  const isWhiteLabel = effectiveBrand.source === "white_label";
  // If explicitly set or resolved by backend brand, use that:
  // Existing white-label users -> Classic Green theme
  // New white-label onboarding -> Recent modern monochrome theme
  const themeStyle = effectiveBrand.themeStyle || "recent";

  useEffect(() => {
    document.documentElement.dataset.brandSource = isWhiteLabel ? "white_label" : "platform";
    document.documentElement.dataset.brandTheme = themeStyle;
    document.documentElement.style.setProperty("--brand-primary", effectiveBrand.colors.primary);
    document.documentElement.style.setProperty("--brand-secondary", effectiveBrand.colors.secondary);
    document.documentElement.style.setProperty("--brand-accent", effectiveBrand.colors.accent);
    document.documentElement.style.setProperty("--brand-surface", effectiveBrand.colors.surface);

    if (effectiveBrand.source === "white_label") {
      // Scrub any accidental "Vozon" from browser tab title immediately and on dynamic page changes
      const productName = (effectiveBrand.productName || "").trim();
      const canReplaceBrand = Boolean(productName && !productName.includes("Vozon"));
      let observer: MutationObserver | null = null;
      let cleaningTitle = false;

      const cleanTitle = () => {
        if (cleaningTitle || !document.title.includes("Vozon")) return;
        let nextTitle = document.title.replace(/\s*\|\s*Vozon/g, "");
        if (canReplaceBrand) {
          nextTitle = nextTitle.replace(/Vozon/g, productName);
        }
        if (nextTitle !== document.title) {
          cleaningTitle = true;
          try {
            document.title = nextTitle;
          } finally {
            observer?.takeRecords();
            cleaningTitle = false;
          }
        }
      };
      cleanTitle();

      const titleEl = document.querySelector("title");
      if (titleEl) {
        observer = new MutationObserver(cleanTitle);
        observer.observe(titleEl, { childList: true, characterData: true, subtree: true });
      }

      // Replace all browser tab favicon links dynamically so browsers drop any cached /favicon.ico
      const rawIconTarget = effectiveBrand.iconUrl || effectiveBrand.logoDarkUrl || effectiveBrand.logoUrl || "";
      const isVozonIcon = rawIconTarget.includes("logo_2.svg") || rawIconTarget.includes("vozon-logo.svg") || rawIconTarget.includes("vozon-mark");
      const fallbackLetter = (effectiveBrand.productName.trim().slice(0, 1) || "V").toUpperCase().replace(/[^A-Z0-9]/g, "") || "V";
      const fallbackBg = /^#[0-9a-fA-F]{3,8}$/.test((effectiveBrand.colors.primary || "").trim())
        ? effectiveBrand.colors.primary.trim()
        : "#111113";
      const fallbackSvg = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${fallbackBg}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="Arial,sans-serif" font-size="34" font-weight="700">${fallbackLetter}</text></svg>`)}`;
      const iconTarget = (!rawIconTarget || isVozonIcon) ? fallbackSvg : rawIconTarget;

      document
        .querySelectorAll<HTMLLinkElement>("link[rel~='icon'], link[rel='shortcut icon'], link[rel='apple-touch-icon']")
        .forEach((el) => el.remove());

      for (const rel of ["icon", "shortcut icon", "apple-touch-icon"]) {
        const newLink = document.createElement("link");
        newLink.rel = rel;
        newLink.href = iconTarget;
        document.head.appendChild(newLink);
      }

      return () => {
        if (observer) observer.disconnect();
      };
    }
  }, [effectiveBrand, isPartnerOrCustomer]);

  return <BrandContext.Provider value={effectiveBrand}>{children}</BrandContext.Provider>;
}

export function useBrand() {
  return useContext(BrandContext);
}

export default BrandProvider;

