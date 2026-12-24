"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";

import { useBrand } from "@/components/branding/BrandProvider";
import { getServerSession, getSession, subscribeToSession } from "@/lib/auth";
import { billingApi } from "@/lib/billing";
import { planApi, type PlanQuote, type WorkspaceProductStatus } from "@/lib/planApi";
import { openRazorpayCheckout } from "@/lib/razorpayCheckout";

function formatInr(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
}

export function NegativeBalancePopup() {
  const brand = useBrand();
  const pathname = usePathname();
  const session = useSyncExternalStore(subscribeToSession, getSession, getServerSession);
  const [status, setStatus] = useState<WorkspaceProductStatus | null>(null);
  const [renewalQuote, setRenewalQuote] = useState<PlanQuote | null>(null);
  const [minimizedPath, setMinimizedPath] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [selectedTopUp, setSelectedTopUp] = useState(2000);

  const isDirectUser = Boolean(
    session
    && brand.source !== "white_label"
    && !session.organization?.whiteLabelAccountId
    && !session.organization?.businessDetailsRequired,
  );

  useEffect(() => {
    if (!isDirectUser) return;
    let cancelled = false;
    void (async () => {
      try {
        const data = await planApi.getStatus();
        if (cancelled) return;
        setStatus(data);
        const deficit = Math.abs(Math.min(0, data.walletBalanceInr));
        if (deficit > 0) {
          setSelectedTopUp(Math.max(1000, Math.ceil(deficit / 500) * 500));
        }
        if (data.displayMode === "plan_renewal") {
          const q = await planApi.quote({
            selectedModule: data.selectedModule,
            voiceBillingMode: "call_plan",
            voicePlanKey: data.voicePlanKey || data.catalog.voicePlans[0]?.key || "starter",
            whatsappPlanKey: data.selectedModule !== "voice" ? data.whatsappPlanKey || "" : "",
          }).catch(() => null);
          if (!cancelled && q) setRenewalQuote(q);
        }
      } catch {
        // ignore if unavailable
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isDirectUser, pathname]);

  if (!isDirectUser || !status || (!status.isWalletNegative && status.displayMode !== "plan_renewal")) {
    return null;
  }

  const isRenewalPopup = status.displayMode === "plan_renewal";
  const deficitInr = Math.abs(Math.min(0, status.walletBalanceInr));
  const options = Array.from(
    new Set([Math.max(500, Math.ceil(deficitInr / 500) * 500), 2000, 3000, 5000]),
  ).sort((a, b) => a - b);

  async function handleRenewPlanBundle() {
    if (!status) return;
    setBusy("renew");
    setError("");
    try {
      const orderRes = await planApi.createPlanOrder({
        selectedModule: status.selectedModule,
        voiceBillingMode: "call_plan",
        voicePlanKey: status.voicePlanKey || status.catalog.voicePlans[0]?.key || "starter",
        whatsappPlanKey: status.selectedModule !== "voice" ? status.whatsappPlanKey || "" : "",
      });
      if (!orderRes.freeActivation && orderRes.orderId) {
        const payment = await openRazorpayCheckout(orderRes);
        await planApi.verifyPlanPayment({
          razorpay_order_id: String(payment.razorpay_order_id ?? orderRes.orderId ?? ""),
          razorpay_payment_id: payment.razorpay_payment_id,
          razorpay_signature: payment.razorpay_signature,
        });
      }
      const updated = await planApi.getStatus();
      setStatus(updated);
      setMinimizedPath("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete plan renewal.");
    } finally {
      setBusy("");
    }
  }

  async function handleQuickRecharge(switchToPerMinuteFirst = false) {
    if (!status) return;
    setBusy("topup");
    setError("");
    try {
      if (switchToPerMinuteFirst) {
        await planApi.saveOnboarding({
          selectedModule: status.selectedModule,
          voiceBillingMode: "per_minute",
          markCompleted: true,
        });
      }
      const checkout = await billingApi.topUp(selectedTopUp);
      const payment = await openRazorpayCheckout({ ...checkout, displayMode: "all" });
      await billingApi.verifyTopUp(payment);
      const updated = await planApi.getStatus();
      setStatus(updated);
      setMinimizedPath("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete wallet recharge.");
    } finally {
      setBusy("");
    }
  }

  const showModal = minimizedPath !== pathname;

  return (
    <>
      <div className="border-b border-rose-200 bg-rose-600 px-4 py-2 text-xs text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          <div className="font-medium">
            {isRenewalPopup ? (
              <>
                <strong>Monthly Call Plan Cycle Ended{status.isWalletNegative ? ` · Dues: -₹${deficitInr}` : ""}:</strong>{" "}
                Renew your Call Plan (and clear any extra number dues) in one click, or switch to Pay-As-You-Go.
              </>
            ) : (
              <>
                <strong>Negative Wallet Balance ({formatInr(status.walletBalanceInr)}):</strong>{" "}
                Your monthly Vobiz number renewal pushed your wallet into minus. Recharge to keep all active numbers &amp; calling running smoothly.
              </>
            )}
          </div>
          <button
            type="button"
            onClick={() => setMinimizedPath("")}
            className="rounded bg-white px-3 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-50"
          >
            {isRenewalPopup ? "Renew Now" : "Recharge Now"}
          </button>
        </div>
      </div>

      {showModal ? (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="negative-wallet-title"
        >
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-rose-200 bg-white shadow-2xl">
            <div className="border-b border-rose-100 bg-gradient-to-r from-rose-50 via-white to-amber-50/40 px-6 py-4">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-rose-700">
                {isRenewalPopup ? "Monthly Plan Renewal Due" : "Action Required · Wallet in Minus"}
              </span>
              <h3 id="negative-wallet-title" className="mt-1.5 text-lg font-extrabold text-slate-900">
                {isRenewalPopup ? (
                  renewalQuote ? (
                    <>Total Due: <span className="text-blue-700">{formatInr(renewalQuote.totalInr)}</span></>
                  ) : (
                    "Renew Monthly Plan"
                  )
                ) : (
                  <>Wallet Balance: <span className="text-rose-600">{formatInr(status.walletBalanceInr)}</span></>
                )}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {isRenewalPopup ? (
                  <>
                    Your monthly <strong>{status.activeVoicePlan?.name ?? "Call Plan"}</strong> cycle ended
                    {status.isWalletNegative ? ` with ${formatInr(deficitInr)} overdue from ${status.assignedNumbersCount} active number(s)` : ""}.{" "}
                    Renew below in one payment to restore your monthly connected calls &amp; clear number dues cleanly.
                  </>
                ) : (
                  <>
                    You currently have <strong>{status.assignedNumbersCount} active Vobiz phone number(s)</strong>. Monthly renewal brought your credits into minus. Recharge below to continue.
                  </>
                )}
              </p>
            </div>

            <div className="space-y-4 p-6">
              {error ? (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {error}
                </div>
              ) : null}

              {isRenewalPopup && renewalQuote ? (
                <div className="space-y-3">
                  <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3.5 text-xs space-y-1 text-slate-700">
                    <div className="flex justify-between">
                      <span>{status.activeVoicePlan?.name ?? "Call Plan"} ({(renewalQuote.monthlyCallLimit ?? 1500).toLocaleString("en-IN")} connected calls)</span>
                      <strong className="text-slate-900">{formatInr(renewalQuote.planSubtotalInr ?? renewalQuote.subtotalInr)}</strong>
                    </div>
                    {renewalQuote.overdueDuesInr && renewalQuote.overdueDuesInr > 0 ? (
                      <div className="flex justify-between text-rose-700 font-medium">
                        <span>Overdue Extra Number Dues</span>
                        <strong>+ {formatInr(renewalQuote.overdueDuesInr)}</strong>
                      </div>
                    ) : null}
                    <div className="flex justify-between text-slate-500">
                      <span>GST ({renewalQuote.gstRatePercent}%)</span>
                      <span>{formatInr(renewalQuote.taxInr)}</span>
                    </div>
                    <div className="flex justify-between border-t border-blue-200 pt-1.5 text-sm font-extrabold text-slate-900">
                      <span>Total Payable</span>
                      <span>{formatInr(renewalQuote.totalInr)}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={Boolean(busy)}
                    onClick={() => void handleRenewPlanBundle()}
                    className="h-9 w-full rounded-lg bg-blue-600 px-4 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {busy === "renew" ? "Opening Checkout..." : `Renew Plan & Clear Dues (${formatInr(renewalQuote.totalInr)})`}
                  </button>
                </div>
              ) : null}

              <div className={isRenewalPopup ? "border-t border-slate-100 pt-3" : ""}>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {isRenewalPopup
                    ? "Or Switch to AI Per-Minute & Recharge Wallet (+18% GST)"
                    : "Select Quick Recharge Amount (+18% GST at checkout)"}
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {options.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setSelectedTopUp(amt)}
                      className={`h-8 rounded-lg border text-xs font-bold transition ${
                        selectedTopUp === amt
                          ? "border-blue-600 bg-blue-600 text-white"
                          : "border-slate-200 bg-white text-slate-700 hover:border-blue-400"
                      }`}
                    >
                      {formatInr(amt)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setMinimizedPath(pathname)}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  Later
                </button>
                <div className="flex items-center gap-2">
                  <Link
                    href="/dashboard/billing"
                    onClick={() => setMinimizedPath(pathname)}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Billing
                  </Link>
                  <button
                    type="button"
                    disabled={Boolean(busy)}
                    onClick={() => void handleQuickRecharge(isRenewalPopup)}
                    className={`rounded-lg px-4 py-2 text-xs font-bold text-white shadow-sm disabled:opacity-50 ${
                      isRenewalPopup ? "bg-slate-800 hover:bg-slate-900" : "bg-blue-600 hover:bg-blue-700"
                    }`}
                  >
                    {busy === "topup"
                      ? "Opening..."
                      : isRenewalPopup
                        ? `Switch & Add ${formatInr(selectedTopUp)}`
                        : `Recharge ${formatInr(selectedTopUp)}`}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
