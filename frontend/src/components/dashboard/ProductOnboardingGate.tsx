"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

import { useBrand } from "@/components/branding/BrandProvider";
import { getServerSession, getSession, subscribeToSession } from "@/lib/auth";
import {
  planApi,
  type PlanCatalog,
  type PlanQuote,
  type SelectedModule,
  type VoiceBillingMode,
} from "@/lib/planApi";
import { openRazorpayCheckout } from "@/lib/razorpayCheckout";

function formatInr(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

function CheckIcon({ className = "size-3.5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  );
}

function LockIcon({ className = "size-3.5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 1 1 8 0v4" />
    </svg>
  );
}

export function ProductOnboardingGate({ children }: { children: React.ReactNode }) {
  const brand = useBrand();
  const session = useSyncExternalStore(subscribeToSession, getSession, getServerSession);
  const needsOnboarding = Boolean(
    session
    && brand.source !== "white_label"
    && !session.organization?.whiteLabelAccountId
    && !session.organization?.businessDetailsRequired
    && session.organization?.productProfile?.onboardingCompleted === false,
  );

  const [dismissed, setDismissed] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedModule, setSelectedModule] = useState<SelectedModule>("both");
  const [voiceBillingMode, setVoiceBillingMode] = useState<VoiceBillingMode>("call_plan");
  const [voicePlanKey, setVoicePlanKey] = useState("growth");
  const [whatsappPlanKey, setWhatsappPlanKey] = useState("growth");
  const [catalog, setCatalog] = useState<PlanCatalog | null>(null);
  const [quote, setQuote] = useState<PlanQuote | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!needsOnboarding || dismissed) return;
    let cancelled = false;
    void (async () => {
      try {
        const status = await planApi.getStatus();
        if (!cancelled) {
          setCatalog(status.catalog);
          if (status.catalog.voicePlans.length && !status.catalog.voicePlans.some((p) => p.key === voicePlanKey)) {
            setVoicePlanKey(status.catalog.voicePlans[0].key);
          }
          if (status.catalog.whatsappPlans.length && !status.catalog.whatsappPlans.some((p) => p.key === whatsappPlanKey)) {
            setWhatsappPlanKey(status.catalog.whatsappPlans[0].key);
          }
        }
      } catch {
        // Keep defaults if catalog fails momentarily
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [needsOnboarding, dismissed, voicePlanKey, whatsappPlanKey]);

  const refreshQuote = useCallback(async () => {
    if (!needsOnboarding || dismissed) return;
    try {
      const res = await planApi.quote({
        selectedModule,
        voiceBillingMode: selectedModule === "whatsapp" ? "per_minute" : voiceBillingMode,
        voicePlanKey: selectedModule !== "whatsapp" && voiceBillingMode === "call_plan" ? voicePlanKey : "",
        whatsappPlanKey: selectedModule !== "voice" ? whatsappPlanKey : "",
      });
      setQuote(res);
    } catch {
      // ignore transient quote errors
    }
  }, [needsOnboarding, dismissed, selectedModule, voiceBillingMode, voicePlanKey, whatsappPlanKey]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshQuote();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [refreshQuote]);

  async function handleSaveWithoutPayment() {
    setBusy(true);
    setError("");
    try {
      await planApi.saveOnboarding({
        selectedModule,
        voiceBillingMode: "per_minute",
        markCompleted: true,
      });
      setDismissed(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save onboarding choice.");
    } finally {
      setBusy(false);
    }
  }

  async function handleActivateOrPay() {
    setBusy(true);
    setError("");
    try {
      const effectiveBilling: VoiceBillingMode = selectedModule === "whatsapp" ? "per_minute" : voiceBillingMode;
      const effectiveVoicePlan = effectiveBilling === "call_plan" && selectedModule !== "whatsapp" ? voicePlanKey : "";
      const effectiveWaPlan = selectedModule !== "voice" ? whatsappPlanKey : "";

      const orderRes = await planApi.createPlanOrder({
        selectedModule,
        voiceBillingMode: effectiveBilling,
        voicePlanKey: effectiveVoicePlan,
        whatsappPlanKey: effectiveWaPlan,
      });

      if (orderRes.freeActivation || !orderRes.orderId) {
        setDismissed(true);
        return;
      }

      const paymentResult = await openRazorpayCheckout(orderRes);
      await planApi.verifyPlanPayment({
        razorpay_order_id: String(paymentResult.razorpay_order_id ?? orderRes.orderId ?? ""),
        razorpay_payment_id: paymentResult.razorpay_payment_id,
        razorpay_signature: paymentResult.razorpay_signature,
      });
      setDismissed(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Activation failed.");
    } finally {
      setBusy(false);
    }
  }

  if (!needsOnboarding || dismissed) {
    return <>{children}</>;
  }

  const voicePlans = (catalog?.voicePlans ?? []).filter((p) => p.enabled);
  const waPlans = (catalog?.whatsappPlans ?? []).filter((p) => p.enabled);
  const paymentRequired = Boolean(quote && quote.totalMinor > 0);
  const totalDiscountInr = (quote?.bundleDiscountInr ?? 0) + (quote?.customDiscountInr ?? 0);

  return (
    <>
      {children}
      <div
        className="fixed inset-0 z-[120] flex items-center justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-onboarding-title"
      >
        <div className="my-auto w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <div className="border-b border-slate-100 bg-gradient-to-r from-blue-50 via-white to-slate-50 px-6 py-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                  Workspace Setup · Step {step} of 3
                </span>
                <h2 id="product-onboarding-title" className="mt-1.5 text-xl font-bold text-slate-900">
                  Choose what you want to use in your workspace
                </h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  Select your active modules &amp; billing preference. Unselected modules stay safely locked until you unlock them.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => {
                      if (num < step) setStep(num as 1 | 2 | 3);
                    }}
                    className={`h-2.5 rounded-full transition-all ${
                      step === num ? "w-8 bg-blue-600" : step > num ? "w-4 bg-blue-300" : "w-2.5 bg-slate-200"
                    }`}
                    aria-label={`Step ${num}`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="max-h-[75vh] overflow-y-auto px-6 py-5">
            {error ? (
              <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </div>
            ) : null}

            {step === 1 ? (
              <div className="space-y-4">
                <div className="grid gap-4 md:grid-cols-3">
                  {[
                    {
                      id: "voice" as SelectedModule,
                      title: "Voice AI Only",
                      desc: "AI Voice Agents, Inbound/Outbound Calling, Campaigns, Vobiz Phone Numbers & Lead Analytics.",
                      note: "WhatsApp features stay locked",
                      iconBg: "bg-blue-50 text-blue-600",
                    },
                    {
                      id: "whatsapp" as SelectedModule,
                      title: "WhatsApp Only",
                      desc: "WhatsApp Case Chatbots, Flow Builder, Shared Team Inbox, Broadcasts & Shopify / Razorpay.",
                      note: "Voice AI features stay locked",
                      iconBg: "bg-emerald-50 text-emerald-600",
                    },
                    {
                      id: "both" as SelectedModule,
                      title: "Voice + WhatsApp",
                      desc: "Unlock both Voice AI & WhatsApp Automation together. Get 5% automatic bundle discount on monthly plans.",
                      note: "Recommended · 5% Bundle Discount",
                      iconBg: "bg-blue-50 text-blue-600",
                      highlight: true,
                    },
                  ].map((option) => {
                    const active = selectedModule === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setSelectedModule(option.id)}
                        className={`relative flex flex-col justify-between rounded-xl border p-4 text-left transition ${
                          active
                            ? "border-blue-600 bg-blue-50/40 ring-2 ring-blue-600/20"
                            : "border-slate-200 bg-white hover:border-blue-300"
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className={`grid size-9 place-items-center rounded-lg text-xs font-bold ${option.iconBg}`}>
                              {option.id === "voice" ? "AI" : option.id === "whatsapp" ? "WA" : "AI+"}
                            </span>
                            {option.highlight ? (
                              <span className="rounded-full bg-blue-600 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                                5% Bundle Off
                              </span>
                            ) : null}
                          </div>
                          <h3 className="mt-3 text-sm font-bold text-slate-900">{option.title}</h3>
                          <p className="mt-1 text-xs leading-relaxed text-slate-600">{option.desc}</p>
                        </div>
                        <div className="mt-4 flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                          {option.id === "both" ? (
                            <CheckIcon className="size-3.5 text-blue-600" />
                          ) : (
                            <LockIcon className="size-3.5 text-amber-600" />
                          )}
                          <span>{option.note}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                  <span className="text-xs text-slate-500">You can always unlock other modules later in Billing &amp; Plans.</span>
                  <button
                    type="button"
                    onClick={() => setStep(selectedModule === "whatsapp" ? 3 : 2)}
                    className="rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    Continue →
                  </button>
                </div>
              </div>
            ) : null}

            {step === 2 ? (
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-slate-900">How would you like to use AI Voice calling?</h3>
                <div className="grid gap-4 md:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setVoiceBillingMode("per_minute")}
                    className={`rounded-xl border p-5 text-left transition ${
                      voiceBillingMode === "per_minute"
                        ? "border-blue-600 bg-blue-50/40 ring-2 ring-blue-600/20"
                        : "border-slate-200 bg-white hover:border-blue-300"
                    }`}
                  >
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-700">
                      Pay As You Go
                    </span>
                    <h4 className="mt-2.5 text-base font-bold text-slate-900">AI Per-Minute Wallet</h4>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Use our standard per-minute dashboard. Top up wallet credits anytime and pay only for exact call duration &amp; model usage.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setVoiceBillingMode("call_plan")}
                    className={`rounded-xl border p-5 text-left transition ${
                      voiceBillingMode === "call_plan"
                        ? "border-blue-600 bg-blue-50/40 ring-2 ring-blue-600/20"
                        : "border-slate-200 bg-white hover:border-blue-300"
                    }`}
                  >
                    <span className="rounded-full bg-blue-600 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                      Fixed Monthly + 1 Free Number
                    </span>
                    <h4 className="mt-2.5 text-base font-bold text-slate-900">Per-Call Monthly Plans</h4>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Monthly call allowance (1,500 / 3,000 / 6,000 combined calls per month) with unlimited AI messaging, live usage tracker, &amp;{" "}
                      <strong>1 Free Vobiz Phone Number</strong> included!
                    </p>
                  </button>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    ← Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    {voiceBillingMode === "per_minute" && selectedModule === "voice"
                      ? "Review & Activate →"
                      : "Choose Monthly Plan →"}
                  </button>
                </div>
              </div>
            ) : null}

            {step === 3 ? (
              <div className="space-y-5">
                {selectedModule !== "whatsapp" && voiceBillingMode === "call_plan" ? (
                  <div>
                    <div className="mb-2.5 flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900">Voice AI Monthly Call Plans</h3>
                      <span className="text-[11px] font-medium text-blue-700">Includes 1 Free Vobiz Number + Monthly Pool</span>
                    </div>
                    <div className="grid gap-3 md:grid-cols-3">
                      {voicePlans.map((plan) => {
                        const selected = voicePlanKey === plan.key;
                        return (
                          <button
                            key={plan.key}
                            type="button"
                            onClick={() => setVoicePlanKey(plan.key)}
                            className={`rounded-xl border p-4 text-left transition ${
                              selected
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
                            <p className="mt-1.5 text-xl font-extrabold text-slate-900">
                              {formatInr(plan.monthlyPriceInr)}
                              <span className="text-xs font-normal text-slate-500"> / mo</span>
                            </p>
                            <p className="mt-1 text-[11px] font-semibold text-blue-700">
                              {plan.monthlyCallsLimit.toLocaleString("en-IN")} total calls / month
                            </p>
                            <p className="mt-1 text-[11px] text-slate-600">
                              {plan.freeNumbersIncluded} Free Vobiz Number + Unlimited messaging
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                {selectedModule !== "voice" ? (
                  <div>
                    <div className="mb-2.5 flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900">WhatsApp Automation Monthly Plans</h3>
                      {selectedModule === "both" ? (
                        <span className="text-[11px] font-semibold text-emerald-700">
                          5% Bundle Discount applies with Voice Call Plan
                        </span>
                      ) : null}
                    </div>
                    <div className="grid gap-3 md:grid-cols-3">
                      {waPlans.map((plan) => {
                        const selected = whatsappPlanKey === plan.key;
                        return (
                          <button
                            key={plan.key}
                            type="button"
                            onClick={() => setWhatsappPlanKey(plan.key)}
                            className={`rounded-xl border p-4 text-left transition ${
                              selected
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
                            <p className="mt-1.5 text-xl font-extrabold text-slate-900">
                              {formatInr(plan.monthlyPriceInr)}
                              <span className="text-xs font-normal text-slate-500"> / mo</span>
                            </p>
                            <ul className="mt-2 space-y-1 text-[11px] text-slate-600">
                              {plan.features.slice(0, 4).map((feat) => (
                                <li key={feat} className="flex items-start gap-1.5">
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
                  <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4">
                    <div className="grid gap-2 text-xs sm:grid-cols-2">
                      <div className="space-y-1 text-slate-700">
                        <div>
                          Module:{" "}
                          <strong className="uppercase text-slate-900">
                            {selectedModule === "both" ? "Voice + WhatsApp" : selectedModule}
                          </strong>
                        </div>
                        {selectedModule !== "whatsapp" ? (
                          <div>
                            Voice Mode:{" "}
                            <strong className="text-slate-900">
                              {voiceBillingMode === "call_plan"
                                ? `Call Plan (${(quote.monthlyCallLimit ?? 0).toLocaleString("en-IN")} calls/month · ${quote.freeNumbersIncluded} Free Number)`
                                : "AI Per-Minute Wallet"}
                            </strong>
                          </div>
                        ) : null}
                      </div>
                      <div className="space-y-1 sm:text-right">
                        {paymentRequired ? (
                          <>
                            <div className="text-slate-600">
                              Subtotal: <strong className="text-slate-900">{formatInr(quote.grossSubtotalInr)}</strong>
                            </div>
                            {totalDiscountInr > 0 ? (
                              <div className="font-medium text-emerald-700">
                                Discount ({quote.bundleDiscountPercent + quote.customDiscountPercent}%
                                {quote.bundleApplied ? " Bundle" : ""}): −{formatInr(totalDiscountInr)}
                              </div>
                            ) : null}
                            <div className="text-slate-600">
                              GST ({quote.gstRatePercent}%): <strong>{formatInr(quote.taxInr)}</strong>
                            </div>
                            <div className="text-sm font-bold text-slate-900">
                              Total Payable: {formatInr(quote.totalInr)}
                            </div>
                          </>
                        ) : (
                          <div className="text-sm font-bold text-emerald-700">
                            Free Activation · Standard Per-Minute Wallet Dashboard
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setStep(selectedModule === "whatsapp" ? 1 : 2)}
                    disabled={busy}
                    className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    ← Back
                  </button>
                  <div className="flex flex-wrap items-center gap-2">
                    {paymentRequired ? (
                      <button
                        type="button"
                        onClick={() => void handleSaveWithoutPayment()}
                        disabled={busy}
                        className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        Explore dashboard first (pay later)
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => void handleActivateOrPay()}
                      disabled={busy}
                      className="rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
                    >
                      {busy
                        ? "Processing..."
                        : paymentRequired && quote
                          ? `Pay ${formatInr(quote.totalInr)} & Activate`
                          : "Activate Workspace"}
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </>
  );
}
