"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { useBrand } from "@/components/branding/BrandProvider";
import { billingApi } from "@/lib/billing";
import { getServerSession, getSession, logoutSession, subscribeToSession } from "@/lib/auth";
import { planApi, type WorkspaceProductStatus } from "@/lib/planApi";

export type DashboardPageHeaderProps = {
  eyebrow?: ReactNode;
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  meta?: ReactNode;
  bordered?: boolean;
  compact?: boolean;
  workspaceBarOnly?: boolean;
};

function creditLabel(balance: number | null, currency = "INR") {
  if (balance === null) return "Credits";
  try {
    return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: balance % 1 === 0 ? 0 : 2,
    }).format(balance);
  } catch {
    return `${balance.toFixed(2)} credits`;
  }
}

export function DashboardWorkspaceBar() {
  const brand = useBrand();
  const router = useRouter();
  const session = useSyncExternalStore(
    subscribeToSession,
    getSession,
    getServerSession,
  );
  const [credit, setCredit] = useState<{
    balance: number;
    currency: string;
    includedMinutesRemaining: number | null;
  } | null>(() => {
    const summary = billingApi.peekSummary();
    if (!summary) return null;
    return {
      balance: summary.whiteLabel
        ? summary.wallet.balanceCredits
        : summary.wallet.currency.toUpperCase() === "INR"
        ? summary.wallet.balanceCredits
        : summary.wallet.balanceCredits * (summary.inrPerUsd ?? 96.5),
      currency: summary.whiteLabel ? summary.wallet.currency.toUpperCase() : "INR",
      includedMinutesRemaining: summary.whiteLabel && (summary.currentPlan?.includedMinutes ?? 0) > 0
        ? summary.periodUsage?.minutesRemaining ?? null
        : null,
    };
  });
  const [planStatus, setPlanStatus] = useState<WorkspaceProductStatus | null>(null);
  const sessionUserId = session?.id ?? "";
  const sessionOrgId = session?.organization?.id ?? "";
  const isWhiteLabelAccount = Boolean(session?.organization?.whiteLabelAccountId) || brand.source === "white_label";

  useEffect(() => {
    document.documentElement.setAttribute("data-dashboard-theme", "light");
    document.documentElement.classList.remove("dark");
    try {
      localStorage.removeItem("vozon_dashboard_theme");
    } catch {
      /* localStorage may be unavailable */
    }
  }, []);

  useEffect(() => {
    if (!sessionUserId) return;
    let cancelled = false;
    let lastRefreshAt = 0;
    const refreshCredit = (force = false) => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (!force && now - lastRefreshAt < 10_000) return;
      lastRefreshAt = now;
      void billingApi
      .summary(force)
      .then((summary) => {
        if (!cancelled)
          setCredit({
            balance: summary.whiteLabel
              ? summary.wallet.balanceCredits
              : summary.wallet.currency.toUpperCase() === "INR"
              ? summary.wallet.balanceCredits
              : summary.wallet.balanceCredits * (summary.inrPerUsd ?? 96.5),
            currency: summary.whiteLabel ? summary.wallet.currency.toUpperCase() : "INR",
            includedMinutesRemaining: summary.whiteLabel && (summary.currentPlan?.includedMinutes ?? 0) > 0
              ? summary.periodUsage?.minutesRemaining ?? null
              : null,
          });
      })
      .catch(() => undefined);
      if (!isWhiteLabelAccount) {
        void planApi
          .getStatus()
          .then((res) => {
            if (!cancelled) setPlanStatus(res);
          })
          .catch(() => undefined);
      }
    };
    refreshCredit(false);
    const timer = window.setInterval(() => refreshCredit(true), 60_000);
    window.addEventListener("focus", refreshCreditOnFocus);
    document.addEventListener("visibilitychange", refreshCreditOnFocus);
    function refreshCreditOnFocus() { refreshCredit(false); }
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshCreditOnFocus);
      document.removeEventListener("visibilitychange", refreshCreditOnFocus);
    };
  }, [isWhiteLabelAccount, sessionOrgId, sessionUserId]);

  if (!session) return null;
  const workspaceName =
    session.organization?.name || `${session.name}'s workspace`;
  const userInitials = session.name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "U";

  return (
    <div className="dashboard-workspace-bar border-b border-[#eaeaea] bg-white px-5 sm:px-6 lg:px-7 dark:border-zinc-800 dark:bg-[#09090b]">
      <div className="flex h-12 w-full items-center justify-between gap-4">
        <div className="flex min-w-0 items-center">
          <Link
            className="group flex min-w-0 items-center gap-1.5 py-1 text-[13px] font-semibold text-[#171717] transition hover:opacity-70 dark:text-zinc-100"
            href="/dashboard/settings"
            title="Workspace settings"
          >
            <span className="truncate max-w-[180px] sm:max-w-[320px]">
              {workspaceName}
            </span>
            <svg
              className="size-3.5 shrink-0 fill-none stroke-current stroke-2 text-[#71717a] transition group-hover:text-[#171717] dark:text-zinc-400 dark:group-hover:text-zinc-200"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d="m7 10 5 5 5-5" />
            </svg>
          </Link>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          {!isWhiteLabelAccount && planStatus?.displayMode === "calls_remaining" && planStatus.monthlyCalls.limit ? (
            <Link
              className="group inline-flex shrink-0 items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-[12px] font-semibold tabular-nums text-blue-800 transition hover:bg-blue-100"
              href="/dashboard/billing"
              title="Monthly connected calls remaining — click to manage plan"
            >
              <svg className="size-3.5 text-blue-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92Z" />
              </svg>
              <span>
                {(planStatus.monthlyCalls.remaining ?? 0).toLocaleString("en-IN")} / {planStatus.monthlyCalls.limit.toLocaleString("en-IN")} calls left
              </span>
            </Link>
          ) : !isWhiteLabelAccount && planStatus?.displayMode === "plan_renewal" ? (
            <Link
              className="group inline-flex shrink-0 items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-[12px] font-semibold tabular-nums text-amber-800 transition hover:bg-amber-100"
              href="/dashboard/billing"
              title="Monthly call plan cycle ended — renew plan"
            >
              <span>
                Renewal Due{planStatus.isWalletNegative ? ` · -₹${Math.abs(planStatus.walletBalanceInr).toLocaleString("en-IN")}` : ""}
              </span>
            </Link>
          ) : (
            <Link
              className={`group inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1 text-[12px] font-medium tabular-nums transition ${
                !isWhiteLabelAccount && planStatus?.isWalletNegative
                  ? "border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100"
                  : "border-[#eaeaea] bg-[#fafafa] text-[#171717] hover:border-[#d4d4d8] hover:bg-[#f4f4f5] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:border-zinc-700 dark:hover:bg-zinc-800"
              }`}
              href="/dashboard/billing"
              title={credit?.includedMinutesRemaining !== null && credit?.includedMinutesRemaining !== undefined && credit.includedMinutesRemaining > 0
                ? `${credit.includedMinutesRemaining.toFixed(2)} included minutes remaining; wallet ${creditLabel(credit.balance, credit.currency)}. Open billing.`
                : "Open billing"}
            >
              <span
                className="grid size-3.5 place-items-center text-zinc-600 dark:text-zinc-300"
                aria-hidden="true"
              >
                <svg
                  className="size-3.5 fill-none stroke-current stroke-[1.8]"
                  viewBox="0 0 24 24"
                >
                  <path d="M4 7.5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" />
                  <path d="M4 9V6.5a2 2 0 0 1 2-2h10" />
                  <path d="M16 13.5h.01" />
                </svg>
              </span>
              <span>
                {creditLabel(credit?.balance ?? null, credit?.currency)}
              </span>
            </Link>
          )}

          <span className="hidden h-4 w-px bg-[#eaeaea] sm:block" aria-hidden="true" />

          <Link
            href="/dashboard/profile"
            title={`${session.name} (${session.email})`}
            className="group inline-flex items-center gap-2 rounded-md px-1.5 py-1 transition hover:bg-[#f4f4f5] dark:hover:bg-zinc-900"
          >
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#171717] text-[10px] font-semibold text-white transition border border-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100">
              {userInitials}
            </span>
            <span className="hidden max-w-[140px] truncate text-[12.5px] font-medium text-[#171717] sm:inline dark:text-zinc-200">
              {session.name}
            </span>
          </Link>

          <button
            type="button"
            title="Log out"
            aria-label="Log out"
            onClick={() => void logoutSession().then(() => router.replace("/login"))}
            className="grid size-7 shrink-0 place-items-center rounded-md border border-[#eaeaea] bg-white text-[#71717a] transition hover:border-[#d4d4d8] hover:bg-[#f4f4f5] hover:text-[#171717] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:border-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-white"
          >
            <svg
              className="size-3.5 fill-none stroke-current stroke-[1.9]"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d="M10 17l5-5-5-5M15 12H3" />
              <path d="M13 3h5a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3h-5" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}

export function DashboardPageHeader({
  eyebrow,
  title,
  description,
  actions,
  meta,
  bordered = true,
  compact = false,
  workspaceBarOnly = false,
}: DashboardPageHeaderProps) {
  if (workspaceBarOnly) {
    return (
      <header
        className="dashboard-page-header bg-white dark:bg-[#09090b]"
      >
        <DashboardWorkspaceBar />
      </header>
    );
  }

  return (
    <header
      className="dashboard-page-header bg-[#fafafa] dark:bg-[#09090b]"
    >
      <DashboardWorkspaceBar />
      <div className={`dashboard-page-header-inner w-full px-5 sm:px-6 lg:px-7 ${compact ? "pt-3 pb-1" : "pt-4 pb-1"}`}>
        <div className={`flex flex-col justify-center gap-3 sm:flex-row sm:items-center sm:justify-between ${compact ? "min-h-10" : "min-h-12"}`}>
          <div className="min-w-0">
            {eyebrow ? (
              <div className="dashboard-page-eyebrow text-[10px] font-semibold uppercase leading-4 tracking-[0.14em] text-[#71717a] dark:text-zinc-400">
                {eyebrow}
              </div>
            ) : null}
            <h1 className="m-0 mt-0.5 min-w-0 text-[18px] font-semibold leading-6 tracking-[-0.025em] text-[#171717] dark:text-white">
              {title}
            </h1>
            {description ? (
              <p className="m-0 mt-0.5 max-w-3xl text-[12.5px] leading-4.5 text-[#666666] dark:text-zinc-400">
                {description}
              </p>
            ) : null}
          </div>
          {actions ? (
            <div className="flex shrink-0 flex-wrap items-center gap-2 [&>a]:h-8 [&>a]:min-h-8 [&>a]:rounded-md [&>a]:px-3 [&>a]:text-[12.5px] [&>button]:h-8 [&>button]:min-h-8 [&>button]:rounded-md [&>button]:px-3 [&>button]:text-[12.5px]">
              {actions}
            </div>
          ) : null}
        </div>
        {meta ? (
          <div className="mt-2.5 flex min-w-0 flex-wrap items-center gap-2">
            {meta}
          </div>
        ) : null}
      </div>
    </header>
  );
}
