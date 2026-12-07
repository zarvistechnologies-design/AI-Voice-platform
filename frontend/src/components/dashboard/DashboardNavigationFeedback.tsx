"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const navigationEvent = "dashboard-navigation-start";

export function announceDashboardNavigation(href: string, from: string) {
  window.dispatchEvent(new CustomEvent(navigationEvent, { detail: { href, from } }));
}

export function DashboardNavigationFeedback() {
  const pathname = usePathname();
  const [pending, setPending] = useState({ href: "", from: "" });
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    function handleNavigation(event: Event) {
      const detail = (event as CustomEvent<{ href?: string; from?: string }>).detail;
      setPending({
        href: detail?.href ?? "dashboard page",
        from: detail?.from ?? pathname,
      });
      setSlow(false);
    }

    window.addEventListener(navigationEvent, handleNavigation);
    return () => window.removeEventListener(navigationEvent, handleNavigation);
  }, [pathname]);

  useEffect(() => {
    if (!pending.href) return undefined;
    const targetPathname = pending.href.split(/[?#]/, 1)[0];
    if (targetPathname === pathname) {
      const clearTimer = window.setTimeout(() => setPending({ href: "", from: "" }), 0);
      return () => window.clearTimeout(clearTimer);
    }
    const slowTimer = window.setTimeout(() => setSlow(true), 4_000);
    const fallbackTimer = window.setTimeout(() => {
      // A failed client transition must not leave the old page on screen forever.
      window.location.assign(pending.href);
    }, 12_000);
    return () => {
      window.clearTimeout(slowTimer);
      window.clearTimeout(fallbackTimer);
    };
  }, [pathname, pending]);

  if (!pending.href || pending.href.split(/[?#]/, 1)[0] === pathname) return null;

  return (
    <div className="fixed inset-x-0 top-0 z-[100]" role="status" aria-live="polite">
      <div className="h-0.5 overflow-hidden bg-[#f4f4f5]">
        <div className="h-full w-2/3 animate-pulse rounded-r-full bg-[#171717]" />
      </div>
      {slow ? (
        <div className="mx-auto mt-2 flex w-fit items-center gap-3 rounded-lg border border-[#eaeaea] bg-white px-3 py-2 text-xs text-[#52525b] shadow-sm">
          <span>Page is taking longer than expected.</span>
          <a className="font-semibold text-blue-600 underline" href={pending.href}>Open page directly</a>
        </div>
      ) : (
        <span className="sr-only">Loading {pending.href}</span>
      )}
    </div>
  );
}
