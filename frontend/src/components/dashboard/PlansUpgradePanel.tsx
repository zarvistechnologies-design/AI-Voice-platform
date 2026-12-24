"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import {
  planApi,
  type PlanQuote,
  type SelectedModule,
  type VoiceBillingMode,
  type WorkspaceProductStatus,
} from "@/lib/planApi";
import { openRazorpayCheckout } from "@/lib/razorpayCheckout";

function formatInr(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
}

function CheckIcon({ className = "size-3" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  );
}

export function PlansUpgradePanel({
  onPlanActivated,
}: {
  onPlanActivated?: () => void;
}) {
  const [status, setStatus] = useState<WorkspaceProductStatus | null>(null);
  const [selectedModule, setSelectedModule] = useState<SelectedModule>("both");
  const [voiceBillingMode, setVoiceBillingMode] = useState<VoiceBillingMode>("per_minute");
  const [voicePlanKey, setVoicePlanKey] = useState("starter");
  const [whatsappPlanKey, setWhatsappPlanKey] = useState("starter");
  const [quote, setQuote] = useState<PlanQuote | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadStatus = useCallback(async () => {
    try {
      const data = await planApi.getStatus();
      setStatus(data);
      setSelectedModule(data.selectedModule || "both");
      setVoiceBillingMode(data.voiceBillingMode || "per_minute");
      setVoicePlanKey(data.voicePlanKey || data.catalog.voicePlans[0]?.key || "starter");
      setWhatsappPlanKey(data.whatsappPlanKey || data.catalog.whatsappPlans[0]?.key || "starter");
    } catch {
      // Ignore if endpoint is disabled or unavailable
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const data = await planApi.getStatus();
        if (!cancelled) {
          setStatus(data);
          setSelectedModule(data.selectedModule || "both");
          setVoiceBillingMode(data.voiceBillingMode || "per_minute");
          setVoicePlanKey(data.voicePlanKey || data.catalog.voicePlans[0]?.key || "starter");
          setWhatsappPlanKey(data.whatsappPlanKey || data.catalog.whatsappPlans[0]?.key || "starter");
        }
      } catch {
        // ignore
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!status) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const res = await planApi.quote({
            selectedModule,
            voiceBillingMode: selectedModule === "whatsapp" ? "per_minute" : voiceBillingMode,
            voicePlanKey: selectedModule !== "whatsapp" && voiceBillingMode === "call_plan" ? voicePlanKey : "",
            whatsappPlanKey: selectedModule !== "voice" ? whatsappPlanKey : "",
          });
          if (!cancelled) setQuote(res);
        } catch {
          // ignore
        }
      })();
    }, 60);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [status, selectedModule, voiceBillingMode, voicePlanKey, whatsappPlanKey]);

  async function handleApplyOrPay() {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const effectiveMode: VoiceBillingMode = selectedModule === "whatsapp" ? "per_minute" : voiceBillingMode;
      const effectiveVoiceKey = effectiveMode === "call_plan" && selectedModule !== "whatsapp" ? voicePlanKey : "";
      const effectiveWaKey = selectedModule !== "voice" ? whatsappPlanKey : "";

      const res = await planApi.createPlanOrder({
        selectedModule,
        voiceBillingMode: effectiveMode,
        voicePlanKey: effectiveVoiceKey,
        whatsappPlanKey: effectiveWaKey,
      });

      if (res.freeActivation || !res.orderId) {
        setMessage("Workspace product mode & billing preference updated.");
        await loadStatus();
        onPlanActivated?.();
        return;
      }

      const payment = await openRazorpayCheckout(res);
      await planApi.verifyPlanPayment({
        razorpay_order_id: String(payment.razorpay_order_id ?? res.orderId ?? ""),
        razorpay_payment_id: payment.razorpay_payment_id,
        razorpay_signature: payment.razorpay_signature,
      });
      setMessage("Plan payment verified & activated! GST Tax Invoice has been generated below.");
      await loadStatus();
      onPlanActivated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update workspace plan.");
    } finally {
      setBusy(false);
    }
  }

  if (!status) return null;

  const voicePlans = status.catalog.voicePlans.filter((p) => p.enabled);
  const whatsappPlans = status.catalog.whatsappPlans.filter((p) => p.enabled);
  const monthlyLimit = status.monthlyCalls?.limit ?? 0;
  const callsUsedInCycle = status.monthlyCalls?.usedInCycle ?? 0;
  const callUsagePct = monthlyLimit > 0 ? Math.min(100, Math.round((callsUsedInCycle / monthlyLimit) * 100)) : 0;
  const paymentRequired = Boolean(quote && quote.totalMinor > 0);
  const totalDiscountInr = (quote?.bundleDiscountInr ?? 0) + (quote?.customDiscountInr ?? 0);

  return (
    <section className="overflow-hidden rounded-xl border border-blue-200/80 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-blue-50/70 via-white to-slate-50 px-5 py-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-blue-700">
            Product Modules &amp; Monthly Plans
          </span>
          <h2 className="mt-1 text-base font-bold text-slate-900">
            Active Setup:{" "}
            <span className="text-blue-700">
              {status.selectedModule === "both"
                ? "Voice AI + WhatsApp"
                : status.selectedModule === "voice"
                  ? "Voice AI Only"
                  : "WhatsApp Only"}
            </span>
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Switch between AI Per-Minute Wallet or Monthly Call Plans, unlock modules, and get an automatic{" "}
            {status.catalog.bundleDiscountPercent}% bundle discount on Voice + WhatsApp monthly plans.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {status.selectedModule === "voice" ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 font-medium text-amber-800">
              WhatsApp Locked
            </span>
          ) : status.selectedModule === "whatsapp" ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 font-medium text-amber-800">
              Voice Locked
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700">
              Voice + WhatsApp Unlocked
            </span>
          )}

          {status.freeNumbersRemaining > 0 ? (
            <Link
              href="/dashboard/phone-number"
              className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 font-semibold text-blue-700 hover:bg-blue-100"
            >
              {status.freeNumbersRemaining} Free Plan Number Ready →
            </Link>
          ) : null}
        </div>
      </div>

      <div className="space-y-5 p-5">
        {message ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
            {message}
          </div>
        ) : null}
        {error ? (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        ) : null}

        {status.displayMode === "plan_renewal" ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs">
            <div>
              <strong className="text-slate-900">Your Monthly Call Plan cycle ended.</strong>
              <p className="mt-0.5 text-slate-600">
                Renew your Call Plan below (automatically bundles any overdue number dues) OR switch to AI Per-Minute Wallet Credits.
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void (async () => {
                  setBusy(true);
                  try {
                    await planApi.saveOnboarding({
                      selectedModule: status.selectedModule,
                      voiceBillingMode: "per_minute",
                      markCompleted: true,
                    });
                    await loadStatus();
                    onPlanActivated?.();
                  } finally {
                    setBusy(false);
                  }
                })()
              }
              className="shrink-0 rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-semibold text-slate-800 hover:bg-slate-50"
            >
              Switch to AI Per-Minute (Credits)
            </button>
          </div>
        ) : null}

        {status.displayMode === "calls_remaining" && monthlyLimit > 0 ? (
          <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-bold text-slate-900">
                  Connected Calls Remaining:{" "}
                  <span className="text-blue-700">
                    {Math.max(0, monthlyLimit - callsUsedInCycle).toLocaleString("en-IN")}
                  </span>{" "}
                  of {monthlyLimit.toLocaleString("en-IN")}
                </span>
                {status.activeVoicePlan ? (
                  <span className="ml-2 rounded bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                    {status.activeVoicePlan.name} Plan
                  </span>
                ) : null}
              </div>
              <span className="text-[11px] text-slate-500">
                {callsUsedInCycle.toLocaleString("en-IN")} connected · Free numbers: {status.freeNumbersClaimed} / {status.freeNumbersQuota}
                {status.planExpiresAt
                  ? ` · Expires ${new Date(status.planExpiresAt).toLocaleDateString("en-IN")}`
                  : ""}
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className={`h-full rounded-full transition-all ${
                  callUsagePct >= 90 ? "bg-rose-600" : "bg-blue-600"
                }`}
                style={{ width: `${callUsagePct}%` }}
              />
            </div>
          </div>
        ) : null}

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              1. Active Product Modules
            </p>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: "voice" as SelectedModule, label: "Voice Only" },
                { id: "whatsapp" as SelectedModule, label: "WhatsApp Only" },
                { id: "both" as SelectedModule, label: "Voice + WA (5% Off)" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSelectedModule(opt.id)}
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                    selectedModule === opt.id
                      ? "border-blue-600 bg-blue-600 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:border-blue-300"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {selectedModule !== "whatsapp" ? (
            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                2. Voice AI Billing Model
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setVoiceBillingMode("per_minute")}
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                    voiceBillingMode === "per_minute"
                      ? "border-blue-600 bg-blue-600 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:border-blue-300"
                  }`}
                >
                  AI Per-Minute (Wallet)
                </button>
                <button
                  type="button"
                  onClick={() => setVoiceBillingMode("call_plan")}
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                    voiceBillingMode === "call_plan"
                      ? "border-blue-600 bg-blue-600 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:border-blue-300"
                  }`}
                >
                  Per-Call Monthly (+1 Free No.)
                </button>
              </div>
            </div>
          ) : null}
        </div>

        {selectedModule !== "whatsapp" && voiceBillingMode === "call_plan" ? (
          <div>
            <p className="mb-2 text-xs font-semibold text-slate-800">
              Select Voice Per-Call Plan (Monthly Call Pool + 1 Free Vobiz Number + Unlimited AI Messaging)
            </p>
            <div className="grid gap-3 md:grid-cols-3">
              {voicePlans.map((plan) => {
                const active = voicePlanKey === plan.key;
                return (
                  <button
                    key={plan.key}
                    type="button"
                    onClick={() => setVoicePlanKey(plan.key)}
                    className={`rounded-xl border p-3.5 text-left transition ${
                      active
                        ? "border-blue-600 bg-blue-50/40 ring-2 ring-blue-600/20"
                        : "border-slate-200 bg-white hover:border-blue-300"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-900">{plan.name}</span>
                      {plan.badge ? (
                        <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                          {plan.badge}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-lg font-extrabold text-slate-900">
                      {formatInr(plan.monthlyPriceInr)}
                      <span className="text-[11px] font-normal text-slate-500"> / mo + GST</span>
                    </p>
                    <p className="mt-1 text-[11px] font-semibold text-blue-700">
                      {plan.monthlyCallsLimit.toLocaleString("en-IN")} total calls / month (combined in+out)
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-600">
                      {plan.freeNumbersIncluded} Free Vobiz Number included
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {selectedModule !== "voice" ? (
          <div>
            <p className="mb-2 text-xs font-semibold text-slate-800">Select WhatsApp Automation Plan</p>
            <div className="grid gap-3 md:grid-cols-3">
              {whatsappPlans.map((plan) => {
                const active = whatsappPlanKey === plan.key;
                return (
                  <button
                    key={plan.key}
                    type="button"
                    onClick={() => setWhatsappPlanKey(plan.key)}
                    className={`rounded-xl border p-3.5 text-left transition ${
                      active
                        ? "border-blue-600 bg-blue-50/40 ring-2 ring-blue-600/20"
                        : "border-slate-200 bg-white hover:border-blue-300"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-900">{plan.name}</span>
                      {plan.badge ? (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          {plan.badge}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-lg font-extrabold text-slate-900">
                      {formatInr(plan.monthlyPriceInr)}
                      <span className="text-[11px] font-normal text-slate-500"> / mo + GST</span>
                    </p>
                    <ul className="mt-2 space-y-1 text-[11px] text-slate-600">
                      {plan.features.slice(0, 4).map((feat) => (
                        <li key={feat} className="flex items-start gap-1">
                          <CheckIcon className="mt-0.5 size-3 shrink-0 text-emerald-600" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {quote ? (
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1 text-xs text-slate-700">
              {paymentRequired ? (
                <>
                  <div>
                    Subtotal: <strong className="text-slate-900">{formatInr(quote.grossSubtotalInr)}</strong>
                    {totalDiscountInr > 0 ? (
                      <span className="ml-2 font-semibold text-emerald-700">
                        ({quote.bundleDiscountPercent + quote.customDiscountPercent}%
                        {quote.bundleApplied ? " Bundle" : ""} Discount: −{formatInr(totalDiscountInr)})
                      </span>
                    ) : null}
                    {quote.overdueDuesInr && quote.overdueDuesInr > 0 ? (
                      <span className="ml-2 font-semibold text-rose-700">
                        + {formatInr(quote.overdueDuesInr)} Overdue Number Dues
                      </span>
                    ) : null}
                  </div>
                  <div>
                    GST ({quote.gstRatePercent}%): <strong>{formatInr(quote.taxInr)}</strong> ·{" "}
                    <strong className="text-sm text-slate-900">Total Payable: {formatInr(quote.totalInr)}</strong>
                  </div>
                </>
              ) : (
                <div className="font-semibold text-slate-900">
                  No subscription charge required for AI Per-Minute mode — uses your wallet credits.
                </div>
              )}
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleApplyOrPay()}
              className="shrink-0 rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {busy
                ? "Processing..."
                : paymentRequired
                  ? `Pay ${formatInr(quote.totalInr)} & Activate`
                  : "Save Product Settings"}
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
