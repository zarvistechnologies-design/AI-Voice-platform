"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";

import { useBrand } from "@/components/branding/BrandProvider";
import { getServerSession, getSession, subscribeToSession } from "@/lib/auth";
import { planApi, type WorkspaceProductStatus } from "@/lib/planApi";

function formatInr(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
}

export function CallPlanDashboardCard() {
  const brand = useBrand();
  const session = useSyncExternalStore(subscribeToSession, getSession, getServerSession);
  const [status, setStatus] = useState<WorkspaceProductStatus | null>(null);

  const isDirectUser = Boolean(
    session
    && brand.source !== "white_label"
    && !session.organization?.whiteLabelAccountId,
  );

  useEffect(() => {
    if (!isDirectUser) return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await planApi.getStatus();
        if (!cancelled) setStatus(res);
      } catch {
        // ignore if unavailable
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isDirectUser]);

  if (!isDirectUser || !status) return null;

  // Case 1: Active Monthly Per-Call Plan -> Show Connected Calls Remaining ONLY (NO Wallet Credits shown!)
  if (status.displayMode === "calls_remaining" && status.monthlyCalls.limit) {
    const limit = status.monthlyCalls.limit;
    const used = status.monthlyCalls.usedInCycle;
    const remaining = status.monthlyCalls.remaining ?? Math.max(0, limit - used);
    const usedPct = Math.min(100, Math.round((used / Math.max(1, limit)) * 100));
    const remainingPct = Math.max(0, 100 - usedPct);
    const moduleLabel =
      status.selectedModule === "both"
        ? "Voice + WhatsApp"
        : status.selectedModule === "voice"
          ? "Voice Only"
          : "WhatsApp Only";

    return (
      <section className="mb-4 overflow-hidden rounded-2xl border border-blue-200/90 bg-gradient-to-br from-white via-blue-50/45 to-indigo-50/35 p-5 shadow-xs">
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-3 py-0.5 text-[11px] font-bold text-white shadow-2xs">
                {status.activeVoicePlan?.name ?? "Monthly"} Call Plan
              </span>
              <span className="rounded-full border border-blue-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                {moduleLabel}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                <span className="size-1.5 rounded-full bg-emerald-600" />
                Active · {status.monthlyCalls.resetLabel}
              </span>
            </div>

            <div className="mt-4 flex flex-wrap items-baseline gap-3">
              <span className="text-4xl font-extrabold tracking-tight text-slate-900">
                {remaining.toLocaleString("en-IN")}
              </span>
              <span className="text-sm font-semibold text-slate-600">
                Connected Calls Remaining
              </span>
              <span className="text-xs text-slate-500">
                of {limit.toLocaleString("en-IN")} total / month
              </span>
            </div>

            <div className="mt-3">
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-slate-600">
                <span>{used.toLocaleString("en-IN")} connected calls completed ({usedPct}%)</span>
                <span className="text-blue-700">{remainingPct}% available</span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200/80 p-0.5">
                <div
                  className={`h-full rounded-full transition-all ${
                    usedPct >= 90
                      ? "bg-gradient-to-r from-rose-500 to-rose-600"
                      : "bg-gradient-to-r from-blue-500 to-indigo-600"
                  }`}
                  style={{ width: `${Math.max(remaining > 0 ? 3 : 0, usedPct)}%` }}
                />
              </div>
              <p className="mt-2 text-[11px] text-slate-500">
                Only connected, answered calls count toward your {limit.toLocaleString("en-IN")} call allowance — unanswered or ringing calls are never deducted.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-4 shadow-2xs">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Plan Free Phone Number
                </span>
                <strong className="mt-1.5 block text-lg font-extrabold text-slate-900">
                  {status.freeNumbersRemaining > 0
                    ? `${status.freeNumbersRemaining} Free Ready`
                    : `${status.freeNumbersClaimed} / ${status.freeNumbersQuota} Claimed`}
                </strong>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {status.vobizSubAccount.kycCallsBlocked
                    ? "Verify quick KYC to claim"
                    : "Active on Vobiz sub-account"}
                </p>
              </div>
              <Link
                href="/dashboard/phone-number"
                className={`mt-3 inline-flex h-8 items-center justify-center rounded-lg px-3 text-xs font-bold transition ${
                  status.freeNumbersRemaining > 0
                    ? "bg-emerald-600 text-white hover:bg-emerald-700"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {status.freeNumbersRemaining > 0 ? "Claim Free Number →" : "Manage Numbers →"}
              </Link>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-4 shadow-2xs">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Messaging &amp; Plan
                </span>
                <strong className="mt-1.5 block text-lg font-extrabold text-slate-900">
                  Unlimited AI Chat
                </strong>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {status.assignedNumbersCount} active pool number(s)
                </p>
              </div>
              <Link
                href="/dashboard/billing"
                className="mt-3 inline-flex h-8 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-bold text-blue-700 hover:bg-blue-100"
              >
                Upgrade / Switch Plan →
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // Case 2: Next month arrived for Per-Call Plan user -> Show clean Plan Renewal Banner (with 1-click Per-Minute switch option)
  if (status.displayMode === "plan_renewal") {
    return (
      <section
        className={`mb-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5 shadow-xs ${
          status.isWalletNegative
            ? "border-rose-200 bg-rose-50/70"
            : "border-amber-200 bg-amber-50/60"
        }`}
      >
        <div>
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
              status.isWalletNegative
                ? "bg-rose-100 text-rose-700"
                : "bg-amber-100 text-amber-800"
            }`}
          >
            Monthly Call Plan Cycle Ended · Renewal Required
          </span>
          <h3 className="mt-1.5 text-lg font-extrabold text-slate-900">
            Renew {status.activeVoicePlan?.name ?? "Monthly"} Call Plan{" "}
            {status.isWalletNegative ? `+ Overdue Dues (${formatInr(Math.abs(status.walletBalanceInr))})` : ""}
          </h3>
          <p className="mt-0.5 text-xs text-slate-600">
            {status.assignedNumbersCount} active Vobiz number(s). Renew to unlock another{" "}
            {(status.activeVoicePlan?.monthlyCallsLimit ?? 1500).toLocaleString("en-IN")} connected calls/month, or switch to Pay-As-You-Go Per-Minute in Billing.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/dashboard/billing"
            className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
          >
            Renew Plan Now →
          </Link>
        </div>
      </section>
    );
  }

  // Case 3: Per-Minute user with negative wallet balance -> Show Credits alert cleanly
  if (status.displayMode === "credits" && status.isWalletNegative) {
    return (
      <section className="mb-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50/70 p-4 shadow-xs">
        <div>
          <span className="inline-flex items-center rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-rose-700">
            Wallet Credits · Action Required
          </span>
          <div className="mt-1.5 flex items-baseline gap-2.5">
            <strong className="text-2xl font-extrabold text-rose-600">
              {formatInr(status.walletBalanceInr)}
            </strong>
            <span className="text-xs font-medium text-slate-600">
              Negative balance ({status.assignedNumbersCount} active number(s) billed) — recharge required
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/dashboard/billing"
            className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
          >
            Recharge Wallet Now →
          </Link>
        </div>
      </section>
    );
  }

  return null;
}
