"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type FormEvent } from "react";

import { DashboardSidebar, getDashboardSidebarInitialState } from "@/components/dashboard/DashboardSidebar";
import { DashboardPageHeader } from "@/components/dashboard/DashboardPageHeader";
import { getServerSession, getSession, logoutSession, subscribeToSession, validateStoredSession } from "@/lib/auth";
import { billingApi, type BillingSummary } from "@/lib/billing";
import { openRazorpayCheckout } from "@/lib/razorpayCheckout";
import { PaymentSuccessModal, type PaymentSuccessData } from "./PaymentSuccessModal";

const topUpOptions = [2_000, 3_000, 5_000, 10_000, 20_000, 50_000];

function initials(name: string) {
  return name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
}

function money(value: number, currency = "INR") {
  return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: value !== 0 && Math.abs(value) < 1 ? 4 : 2,
    maximumFractionDigits: value !== 0 && Math.abs(value) < 1 ? 4 : 2,
  }).format(value);
}

function creditUnits(value: number) {
  return `${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 4 }).format(value)} credits`;
}

function dateTime(value?: string) {
  if (!value) return "Never";
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export function BillingShell() {
  const router = useRouter();
  const session = useSyncExternalStore(subscribeToSession, getSession, getServerSession);
  const [data, setData] = useState<BillingSummary | null>(() => billingApi.peekSummary() ?? null);
  const [billingCheckedAt, setBillingCheckedAt] = useState<number | null>(() =>
    billingApi.peekSummary() ? Date.now() : null,
  );
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState<"" | "topup" | "wlRecharge" | "cancel" | "enterprise" | "whiteLabelCheckout" | "profile" | "concurrency" | `plan:${string}` | `invoice:${string}` | `wlRechargeInvoice:${string}`>("");
  const [selectedTopUp, setSelectedTopUp] = useState(2_000);
  const [additionalConcurrencySlots, setAdditionalConcurrencySlots] = useState(1);
  const [selectedRechargeId, setSelectedRechargeId] = useState("");
  const [gstin, setGstin] = useState(() => billingApi.peekSummary()?.billingProfile?.gstin ?? "");
  const [billingAddress, setBillingAddress] = useState(() => billingApi.peekSummary()?.billingProfile?.address ?? "");
  const [billingExtra, setBillingExtra] = useState(() => {
    const profile = billingApi.peekSummary()?.billingProfile;
    return {
      companyName: profile?.companyName ?? "",
      phone: profile?.phone ?? "",
      country: profile?.country ?? "",
      state: profile?.state ?? "",
      postalCode: profile?.postalCode ?? "",
    };
  });
  const sessionUserId = session?.id ?? "";
  const sessionOrgId = session?.organization?.id ?? "";
  const [showBillingDetails, setShowBillingDetails] = useState(false);
  const [showUserSidebar, setShowUserSidebar] = useState(getDashboardSidebarInitialState);
  const [successData, setSuccessData] = useState<PaymentSuccessData | null>(null);
  const isWhiteLabel = Boolean(data?.whiteLabel);

  const load = useCallback(async (force = false) => {
    try {
      const summary = await billingApi.summary(force);
      setData(summary);
      setBillingCheckedAt(Date.now());
      setGstin(summary.billingProfile?.gstin ?? "");
      setBillingAddress(summary.billingProfile?.address ?? "");
      setBillingExtra({ companyName: summary.billingProfile?.companyName ?? "", phone: summary.billingProfile?.phone ?? "", country: summary.billingProfile?.country ?? "", state: summary.billingProfile?.state ?? "", postalCode: summary.billingProfile?.postalCode ?? "" });
      setNotice("");
      return summary;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not load billing.");
      return null;
    }
  }, []);

  useEffect(() => {
    if (!sessionUserId) {
      router.replace("/login?next=/dashboard/billing");
      return;
    }
    void validateStoredSession();
    const credits = new URLSearchParams(window.location.search).get("credits");
    const timer = window.setTimeout(async () => {
      await load(credits === "success");
      if (credits === "success") {
        setNotice("Payment return received. Check the wallet balance and invoice to confirm your credits were added.");
      }
      if (credits === "cancelled") setNotice("Credit purchase was cancelled.");
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load, router, sessionOrgId, sessionUserId]);

  useEffect(() => {
    if (!sessionUserId) return;
    let lastFocusRefreshAt = 0;
    const refreshOnFocus = () => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastFocusRefreshAt < 10_000) return;
      lastFocusRefreshAt = now;
      void load(false);
    };
    window.addEventListener("focus", refreshOnFocus);
    document.addEventListener("visibilitychange", refreshOnFocus);
    return () => {
      window.removeEventListener("focus", refreshOnFocus);
      document.removeEventListener("visibilitychange", refreshOnFocus);
    };
  }, [load, sessionUserId]);

  useEffect(() => {
    if (!session || !isWhiteLabel) return;
    let active = true;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void billingApi.summary(true).then((summary) => {
        if (!active) return;
        setData(summary);
        setBillingCheckedAt(Date.now());
      }).catch(() => {
        // Keep the last known billing data; the normal refresh shows errors.
      });
    }, 30_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [session, isWhiteLabel]);

  const wallet = data?.wallet;
  const inrPerUsd = data?.inrPerUsd && data.inrPerUsd > 0 ? data.inrPerUsd : 96.5;
  const walletCurrency = wallet?.currency?.toUpperCase() || "USD";
  const activeCurrency = data?.whiteLabel ? walletCurrency : "INR";
  const toInr = useCallback((value: number, sourceCurrency = walletCurrency) => (
    sourceCurrency.toUpperCase() === "INR" ? value : value * inrPerUsd
  ), [inrPerUsd, walletCurrency]);
  const creditMoney = (value: number, sourceCurrency = walletCurrency) => data?.whiteLabel
    ? money(value, sourceCurrency)
    : money(toInr(value, sourceCurrency), "INR");
  const balance = wallet?.balanceCredits ?? 0;
  const whiteLabelIncludedMinutes = data?.currentPlan?.includedMinutes ?? 0;
  const whiteLabelIncludedCredits = data?.currentPlan?.includedCredits ?? 0;
  const whiteLabelPlanPrice = data?.currentPlan?.priceAmount ?? data?.currentPlan?.monthlyPrice ?? 0;
  const whiteLabelSetupFee = (data?.currentPlan?.setupFeeMinor ?? data?.subscription?.priceSnapshot?.setupFeeMinor ?? 0) / 100;
  const whiteLabelPlanVersion = data?.currentPlan?.version ?? data?.subscription?.planVersion;
  const whiteLabelFeatures = data?.subscription?.featuresSnapshot ?? data?.currentPlan?.features ?? null;
  const whiteLabelBillingMode = data?.whiteLabel?.billingMode ?? (data?.whiteLabel?.managedByPartner ? "manual" : "retail");
  const whiteLabelBillingModeLabel = whiteLabelBillingMode === "retail"
    ? "Retail checkout"
    : whiteLabelBillingMode === "recharge"
      ? "Razorpay self-serve recharge"
      : "Manual / offline credits";
  const whiteLabelPlanPeriod = data?.currentPlan?.billingType === "permanent"
    ? "one-time"
    : data?.currentPlan?.interval ?? "month";
  const whiteLabelPaymentDue = Boolean(
    data?.whiteLabel && !data.whiteLabel.managedByPartner
    && data.currentInvoice
    && ["open", "past_due"].includes(data.currentInvoice.status)
    && billingCheckedAt !== null
    && new Date(data.currentInvoice.dueAt).getTime() <= billingCheckedAt,
  );
  const lifetime = Math.max(wallet?.lifetimePurchasedCredits ?? 0, balance, 0);
  const latestPayment = data?.transactions.find((item) => item.type === "topup" || item.type === "auto_reload");
  const rechargePackages = useMemo(() => data?.recharge?.packages ?? [], [data?.recharge?.packages]);
  const selectedRechargePackage = useMemo(
    () => rechargePackages.find((pkg) => pkg.id === selectedRechargeId) ?? rechargePackages[0] ?? null,
    [rechargePackages, selectedRechargeId],
  );
  const totals = useMemo(() => {
    const transactions = data?.transactions ?? [];
    return {
      topUps: transactions.filter((item) => item.type === "topup" || item.type === "auto_reload").length,
      net: transactions.filter((item) => item.type === "topup" || item.type === "auto_reload").reduce((sum, item) => sum + toInr(item.amountCredits, item.currency), 0),
    };
  }, [data, toInr]);

  async function purchasePlan(planId: string, planName: string) {
    if (!data?.configured) {
      setNotice("INR checkout is unavailable until Razorpay API keys are configured.");
      return;
    }
    setBusy(`plan:${planId}`);
    try {
      const checkout = await billingApi.createPlanOrder(planId);
      const payment = await openRazorpayCheckout({ ...checkout, displayMode: "all" });
      const verified = await billingApi.verifyPlanPayment(payment);
      await load(true);
      setNotice(`${planName} activated successfully.`);
      setSuccessData({
        isOpen: true,
        type: "subscription",
        amountInr: checkout.amount / 100,
        creditsAdded: 0,
        paymentId: payment.razorpay_payment_id,
        invoiceId: verified?.invoiceId,
      });
    } catch (error) {
      setNotice(error instanceof Error ? error.message : `Could not complete ${planName} checkout.`);
    } finally {
      setBusy("");
    }
  }

  async function purchaseConcurrencyFromWallet() {
    if (additionalConcurrencySlots < 1) return;
    setBusy("concurrency");
    try {
      const result = await billingApi.purchaseConcurrencyFromWallet(additionalConcurrencySlots);
      await load(true);
      setAdditionalConcurrencySlots(1);
      setNotice(
        `Added +${result.slotsAdded} parallel call slot${result.slotsAdded === 1 ? "" : "s"} (${result.previousLimit} -> ${result.concurrentCallLimit} total). ${money(result.costInr)} deducted from your prepaid wallet.`,
      );
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not upgrade concurrency from wallet.");
    } finally {
      setBusy("");
    }
  }

  async function purchaseCredits() {
    if (!data?.configured) {
      setNotice("INR checkout is unavailable until Razorpay API keys are configured.");
      return;
    }
    setBusy("topup");
    try {
      const checkout = await billingApi.topUp(selectedTopUp);
      const payment = await openRazorpayCheckout({ ...checkout, displayMode: "all" });
      const verification = await billingApi.verifyTopUp(payment);
      const updated = await load();
      setNotice(`${money(checkout.amount / 100)} payment received and credits added successfully.`);
      setSuccessData({
        isOpen: true,
        type: "topup",
        amountInr: checkout.amount / 100,
        creditsAdded: verification?.credits !== undefined
          ? toInr(verification.credits)
          : updated?.wallet ? Math.max(0, toInr(updated.wallet.balanceCredits, updated.wallet.currency) - toInr(balance)) : 0,
        paymentId: payment.razorpay_payment_id,
        invoiceId: verification?.invoiceId,
        newBalanceCredits: updated?.wallet ? toInr(updated.wallet.balanceCredits, updated.wallet.currency) : undefined,
      });
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not complete credit purchase.");
    } finally {
      setBusy("");
    }
  }

  async function purchaseWhiteLabelRecharge() {
    if (!selectedRechargePackage) {
      setNotice("Select a recharge package first.");
      return;
    }
    if (!data?.recharge?.ready) {
      setNotice(data?.recharge?.reason || "Online wallet recharge is not available yet. Contact your provider.");
      return;
    }
    setBusy("wlRecharge");
    try {
      const checkout = await billingApi.whiteLabelRecharge(selectedRechargePackage.id);
      const payment = await openRazorpayCheckout({ ...checkout, displayMode: "all" });
      const verification = await billingApi.verifyWhiteLabelRecharge(payment);
      const updated = await load(true);
      setNotice(`${money(checkout.amount / 100, checkout.currency)} payment verified and ${creditUnits(verification.credits)} added to your wallet.`);
      setSuccessData({
        isOpen: true,
        type: "topup",
        amountInr: checkout.amount / 100,
        currency: checkout.currency,
        creditsAdded: verification.credits,
        paymentId: payment.razorpay_payment_id,
        invoiceId: verification.rechargeId ? `wl-recharge:${verification.rechargeId}` : undefined,
        newBalanceCredits: updated?.wallet?.balanceCredits,
      });
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not complete wallet recharge.");
    } finally {
      setBusy("");
    }
  }

  async function downloadWhiteLabelRechargeInvoice(rechargeId: string, invoiceNumber: string) {
    setBusy(`wlRechargeInvoice:${rechargeId}`);
    try {
      const blob = await billingApi.downloadWhiteLabelRechargeInvoice(rechargeId);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${invoiceNumber || `WLR-${rechargeId.slice(-12).toUpperCase()}`}.html`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
      setNotice("Recharge invoice downloaded. Open it and select Print / Save PDF for a PDF copy.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not download recharge invoice.");
    } finally {
      setBusy("");
    }
  }

  async function payWhiteLabelInvoice() {
    setBusy("whiteLabelCheckout");
    try {
      const checkout = await billingApi.whiteLabelCheckout();
      let message: string;
      if (checkout.settled) {
        message = "This invoice is already paid. Your balance has been refreshed.";
      } else {
        const payment = await openRazorpayCheckout({ ...checkout, displayMode: "all" });
        await billingApi.verifyWhiteLabelCheckout(payment);
        message = "Payment verified. Your plan credits have been added to the wallet.";
      }
      await load(true);
      setNotice(message);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not complete the subscription payment.");
    } finally {
      setBusy("");
    }
  }

  async function cancelAutopay() {
    if (!window.confirm("Cancel monthly Autopay at the end of the current billing cycle?")) return;
    setBusy("cancel");
    try {
      await billingApi.cancelSubscription(false);
      await load();
      setNotice("Monthly Autopay will cancel at the end of the current billing cycle.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not cancel Autopay.");
    } finally {
      setBusy("");
    }
  }

  async function upgradeEnterprise() {
    if (!data?.configured) {
      setNotice("INR Autopay is unavailable until Razorpay API keys are configured.");
      return;
    }
    setBusy("enterprise");
    try {
      const checkout = await billingApi.checkout("enterprise");
      const payment = await openRazorpayCheckout({ ...checkout, displayMode: "all" });
      await billingApi.verifySubscription(payment);
      const updated = await load();
      setNotice(`Your ${money(checkout.amount / 100)} monthly Razorpay subscription is active.`);
      setSuccessData({
        isOpen: true,
        type: "subscription",
        amountInr: checkout.amount / 100,
        creditsAdded: updated?.wallet ? Math.max(0, toInr(updated.wallet.balanceCredits, updated.wallet.currency) - toInr(balance)) : 0,
        paymentId: payment.razorpay_payment_id,
        newBalanceCredits: updated?.wallet ? toInr(updated.wallet.balanceCredits, updated.wallet.currency) : undefined,
      });
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not complete enterprise checkout.");
    } finally {
      setBusy("");
    }
  }

  async function downloadInvoice(invoiceId: string, invoiceNumber: string) {
    setBusy(`invoice:${invoiceId}`);
    try {
      const blob = data?.whiteLabel && !data.whiteLabel.managedByPartner
        ? await billingApi.downloadWhiteLabelInvoice(invoiceId)
        : await billingApi.downloadInvoice(invoiceId);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      const baseInvoiceName = data?.whiteLabel?.productName ? `${data.whiteLabel.productName}-invoice-${invoiceId}` : `Vozon-invoice-${invoiceId}`;
      anchor.download = `${invoiceNumber || baseInvoiceName}.html`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
      setNotice("Invoice downloaded. Open it and select Print / Save PDF for a PDF copy.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not download invoice.");
    } finally {
      setBusy("");
    }
  }

  async function saveBillingDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("profile");
    try {
      const result = await billingApi.updateBillingProfile({ gstin, address: billingAddress, ...billingExtra });
      setGstin(result.billingProfile.gstin);
      setBillingAddress(result.billingProfile.address);
      setBillingExtra({ companyName: result.billingProfile.companyName, phone: result.billingProfile.phone, country: result.billingProfile.country, state: result.billingProfile.state, postalCode: result.billingProfile.postalCode });
      setData((current) => current ? { ...current, billingProfile: result.billingProfile } : current);
      setShowBillingDetails(false);
      setNotice("Billing details saved for future invoices.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not save the billing details.");
    } finally {
      setBusy("");
    }
  }

  function closeBillingDetails() {
    setGstin(data?.billingProfile?.gstin ?? "");
    setBillingAddress(data?.billingProfile?.address ?? "");
    setBillingExtra({ companyName: data?.billingProfile?.companyName ?? "", phone: data?.billingProfile?.phone ?? "", country: data?.billingProfile?.country ?? "", state: data?.billingProfile?.state ?? "", postalCode: data?.billingProfile?.postalCode ?? "" });
    setShowBillingDetails(false);
  }

  if (!session) return <main className="grid min-h-screen place-items-center bg-[#f7f9f8] text-sm font-semibold text-[#71817d]">Loading billing</main>;

  const sidebarOffsetClass = showUserSidebar ? "lg:left-[248px]" : "lg:left-[64px]";

  return (
    <main
      className={`dashboard-home-theme grid min-h-screen bg-[#f8fafc] text-slate-900 ${showUserSidebar ? "lg:grid-cols-[248px_minmax(0,1fr)]" : "lg:grid-cols-[64px_minmax(0,1fr)]"}`}
      style={{ backgroundColor: "#f8fafc" }}
    >
      <DashboardSidebar activeLabel="Billing" userInitials={initials(session.name)} userName={session.name} userEmail={session.email} onLogout={() => void logoutSession().then(() => router.replace("/login"))} showUserSidebar={showUserSidebar} setShowUserSidebar={setShowUserSidebar} />

      <section
        className={`min-w-0 overflow-y-auto transition-[filter] duration-150 ${(showBillingDetails || successData?.isOpen) ? "pointer-events-none select-none blur-[1.5px]" : ""}`}
        style={{ backgroundColor: "#f8fafc" }}
      >
        <DashboardPageHeader
          eyebrow={data?.whiteLabel ? "Account & Usage" : "Billing & Credits"}
          title="Billing"
          description={data?.whiteLabel
            ? `Billing for ${session.organization?.name ?? "this workspace"} · ${data.whiteLabel.productName}.`
            : `Prepaid wallet, usage summary, and Razorpay tax invoices for ${session.organization?.name ?? "this workspace"}.`}
          actions={
            <button className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-[12px] font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50" type="button" onClick={() => void load(true)} disabled={Boolean(busy)}>Refresh</button>
          }
        />

        <div className="mx-auto grid w-full max-w-[1280px] gap-5 px-4 py-5 sm:px-6 lg:px-8">
          {notice ? <div aria-live="polite" className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-slate-800 shadow-2xs" role="status">{notice}</div> : null}

          {!data ? <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 shadow-2xs">{notice ? "Billing data is unavailable. Use Refresh to try again." : "Loading your billing details..."}</div> : null}
          {data ? <>
            {data?.whiteLabel ? (
              <>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <section className="flex flex-col justify-between rounded-xl border border-[#e5e7eb] bg-white p-5 shadow-xs">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#71717a]">Assigned plan</span>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-emerald-700">
                          <span className="size-1.5 rounded-full bg-emerald-600" />
                          {data.subscription?.status?.replaceAll("_", " ") ?? "Active"}
                        </span>
                      </div>
                      <h2 className="mt-2 text-xl font-bold tracking-tight text-[#171717]">
                        {data.currentPlan?.name ?? "Active Plan"}
                        {whiteLabelPlanVersion ? <span className="ml-1.5 text-xs font-semibold text-[#71717a]">v{whiteLabelPlanVersion}</span> : null}
                      </h2>
                      <p className="mt-1 text-sm font-semibold text-[#27272a]">
                        {data.subscription?.priceSnapshot
                          ? `${creditMoney(whiteLabelPlanPrice, data.currentPlan?.currency ?? walletCurrency)} / ${whiteLabelPlanPeriod}`
                          : "Managed by provider"}
                      </p>
                      {whiteLabelSetupFee > 0 ? (
                        <p className="mt-0.5 text-xs text-[#71717a]">
                          Setup fee: {creditMoney(whiteLabelSetupFee, data.currentPlan?.currency ?? walletCurrency)}
                        </p>
                      ) : null}
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#f4f4f5] pt-3 text-[11px] text-[#71717a]">
                      <span className="rounded-md bg-[#f4f4f5] px-2 py-0.5 font-semibold text-[#3f3f46]">{whiteLabelBillingModeLabel}</span>
                      <span>{data.whiteLabel.productName}</span>
                    </div>
                  </section>

                  <section className="flex flex-col justify-between rounded-xl border border-[#e5e7eb] bg-white p-5 shadow-xs">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#71717a]">Available wallet</span>
                      <div className="mt-2 text-2xl font-bold tracking-tight text-[#171717]">
                        {creditMoney(balance, walletCurrency)}
                      </div>
                      <p className="mt-1 text-xs text-[#71717a]">
                        Plan allowance: <strong className="font-semibold text-[#27272a]">{creditUnits(whiteLabelIncludedCredits)}</strong>
                      </p>
                      <p className="mt-0.5 text-xs text-[#71717a]">
                        Lifetime credited: {creditUnits(lifetime)}
                      </p>
                    </div>
                    <div className="mt-4 border-t border-[#f4f4f5] pt-3 text-[11px] text-[#71717a]">
                      1 credit equals {money(1, activeCurrency)} on this workspace.
                    </div>
                  </section>

                  <section className="flex flex-col justify-between rounded-xl border border-[#e5e7eb] bg-white p-5 shadow-xs">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#71717a]">Minutes &amp; call pricing</span>
                      <div className="mt-2 text-2xl font-bold tracking-tight text-[#171717]">
                        {whiteLabelIncludedMinutes > 0
                          ? `${(data.periodUsage?.minutesRemaining ?? whiteLabelIncludedMinutes).toLocaleString()} min left`
                          : "Pay from wallet"}
                      </div>
                      <p className="mt-1 text-xs text-[#52525b]">
                        {data.currentPlan?.usagePricing?.mode === "fixed_per_minute"
                          ? `${creditMoney((data.currentPlan.usagePricing.perMinuteAmountMinor ?? 0) / 100, data.currentPlan.currency ?? walletCurrency)} per billable minute${whiteLabelIncludedMinutes > 0 ? " after included min" : ""}`
                          : data.currentPlan?.usagePricing?.mode === "included_only"
                            ? whiteLabelIncludedMinutes > 0 ? "Included minutes only (no overage)" : "No per-minute usage fee"
                            : `Provider cost + ${((data.currentPlan?.usagePricing?.markupBps ?? 0) / 100).toFixed(2)}% markup`}
                      </p>
                      {data.currentPlan?.usagePricing?.minimumCallAmountMinor ? (
                        <p className="mt-0.5 text-xs text-[#71717a]">
                          Min per call: {creditMoney(data.currentPlan.usagePricing.minimumCallAmountMinor / 100, data.currentPlan.currency ?? walletCurrency)}
                        </p>
                      ) : null}
                    </div>
                    <div className="mt-4 border-t border-[#f4f4f5] pt-3 text-[11px] text-[#71717a]">
                      {whiteLabelIncludedMinutes > 0
                        ? `${whiteLabelIncludedMinutes.toLocaleString()} included minutes per cycle`
                        : "Calls deduct automatically after completion."}
                    </div>
                  </section>

                  <section className="flex flex-col justify-between rounded-xl border border-[#e5e7eb] bg-white p-5 shadow-xs">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#71717a]">Deducted this month</span>
                      <div className="mt-2 text-2xl font-bold tracking-tight text-[#171717]">
                        {creditMoney(data.usage?.chargedCredits ?? 0, walletCurrency)}
                      </div>
                      <p className="mt-1 text-xs text-[#71717a]">
                        {data.usage?.calls ?? 0} calls · {Number(data.usage?.minutes ?? 0).toFixed(2)} min total
                      </p>
                    </div>
                    <div className="mt-4 border-t border-[#f4f4f5] pt-3 text-[11px] text-[#71717a]">
                      {data.subscription?.currentPeriodEnd
                        ? `Current cycle ends ${dateTime(data.subscription.currentPeriodEnd)}`
                        : "Billing cycle managed by provider"}
                    </div>
                  </section>
                </div>

                {whiteLabelPaymentDue ? (
                  <section className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-amber-800">Subscription invoice due</span>
                      <h2 className="mt-1 text-base font-bold text-[#171717]">Complete payment to activate plan credits</h2>
                      <p className="mt-0.5 text-xs text-[#52525b]">Your wallet credits unlock automatically as soon as payment verifies.</p>
                      {!data.configured ? <p className="mt-1 text-xs font-medium text-rose-700">Checkout is not configured yet. Contact your provider.</p> : null}
                    </div>
                    <button
                      className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-lg bg-[#171717] px-5 text-xs font-semibold text-white hover:bg-black disabled:opacity-50"
                      disabled={Boolean(busy) || !data.configured}
                      onClick={() => void payWhiteLabelInvoice()}
                      type="button"
                    >
                      {busy === "whiteLabelCheckout" ? "Opening payment…" : "Pay subscription invoice"}
                    </button>
                  </section>
                ) : null}
              </>
            ) : null}

            {data?.whiteLabel && data.recharge?.enabled ? (
              <section className="overflow-hidden rounded-xl border border-[#e5e7eb] bg-white shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5e7eb] px-5 py-4">
                  <div>
                    <span className="app-label text-[#71717a]">Wallet recharge</span>
                    <h2 className="mt-1 text-base font-semibold text-[#171717]">Add credits to your wallet</h2>
                    <p className="mt-0.5 text-xs text-[#71717a]">
                      Choose a recharge pack below and pay directly through {data.whiteLabel.productName}&apos;s Razorpay checkout.
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="block text-[11px] text-[#71817a]">Current balance</span>
                    <strong className="text-lg font-bold text-[#171717]">{creditMoney(balance, walletCurrency)}</strong>
                  </div>
                </div>
                <div className="p-5">
                  {rechargePackages.length > 0 ? (
                    <div className="grid gap-4">
                      <div aria-label="Available recharge packages" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" role="radiogroup">
                        {rechargePackages.map((pkg) => {
                          const isSelected = selectedRechargePackage?.id === pkg.id;
                          return (
                            <button
                              aria-checked={isSelected}
                              className={`flex flex-col justify-between rounded-lg border p-4 text-left transition ${isSelected ? "border-[#171717] bg-[#fafafa] ring-2 ring-[#171717]/15" : "border-[#eaeaea] bg-white hover:border-[#a1a1aa]"}`}
                              key={pkg.id}
                              onClick={() => setSelectedRechargeId(pkg.id)}
                              role="radio"
                              type="button"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span className="text-xs font-semibold text-[#52525b]">{pkg.name}</span>
                                <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${isSelected ? "bg-[#171717] text-white" : "bg-[#f4f4f5] text-[#71717a]"}`}>
                                  {isSelected ? "Selected" : pkg.currency}
                                </span>
                              </div>
                              <div className="mt-3">
                                <strong className="block text-xl font-bold text-[#171717]">{money(pkg.priceMinor / 100, pkg.currency)}</strong>
                                <span className="mt-1 block text-xs font-medium text-emerald-700">+{creditUnits(pkg.credits)}</span>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex flex-col gap-3 rounded-lg border border-[#eaeaea] bg-[#fafafa] p-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="text-xs text-[#52525b]">
                          {selectedRechargePackage ? (
                            <>
                              <strong className="block text-sm text-[#171717]">
                                {selectedRechargePackage.name} · +{creditUnits(selectedRechargePackage.credits)}
                              </strong>
                              <span className="mt-0.5 block">
                                {(data.recharge?.taxRateBps ?? 0) > 0
                                  ? `Total payable ${money(selectedRechargePackage.priceMinor / 100, selectedRechargePackage.currency)} (${data.recharge?.taxLabel || "GST"} ${((data.recharge?.taxRateBps ?? 0) / 100).toFixed(2)}% included).`
                                  : `Total payable ${money(selectedRechargePackage.priceMinor / 100, selectedRechargePackage.currency)}. Credits are added immediately after verification.`}
                              </span>
                            </>
                          ) : null}
                          {!data.recharge?.ready ? (
                            <span className="mt-1 block font-medium text-amber-700">
                              {data.recharge?.reason || "Online recharge is not ready yet. Contact your provider."}
                            </span>
                          ) : null}
                        </div>
                        <button
                          className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-md bg-[#171717] px-5 text-xs font-semibold text-white hover:bg-black disabled:cursor-not-allowed disabled:opacity-50"
                          disabled={Boolean(busy) || !data.recharge?.ready || !selectedRechargePackage}
                          onClick={() => void purchaseWhiteLabelRecharge()}
                          type="button"
                        >
                          {busy === "wlRecharge"
                            ? "Opening checkout..."
                            : selectedRechargePackage
                              ? `Pay ${money(selectedRechargePackage.priceMinor / 100, selectedRechargePackage.currency)}`
                              : "Select a pack"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-lg border border-dashed border-[#d4d4d8] bg-[#fafafa] p-4 text-xs text-[#52525b]">
                      <strong className="block text-[#171717]">No {walletCurrency} recharge packs published yet</strong>
                      <p className="mt-1">
                        {!data.recharge?.ready && data.recharge?.reason
                          ? `${data.recharge.reason} `
                          : ""}
                        Your provider can configure {walletCurrency} recharge packs from their white-label Billing console, or assign credits directly to your workspace.
                        {data.whiteLabel.supportEmail ? (
                          <> Contact <a className="font-semibold text-[#171717] underline" href={`mailto:${data.whiteLabel.supportEmail}`}>{data.whiteLabel.supportEmail}</a> for assistance.</>
                        ) : null}
                      </p>
                    </div>
                  )}
                </div>
              </section>
            ) : null}

            {data?.whiteLabel ? (
              <div className="grid gap-4 lg:grid-cols-[1.45fr_0.55fr]">
                <section className="rounded-xl border border-[#e5e7eb] bg-white p-5 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="m-0 text-sm font-semibold text-[#171717]">Workspace quotas &amp; usage</h2>
                      <p className="mt-0.5 text-xs text-[#71717a]">Live limits active on your workspace.</p>
                    </div>
                    <span className="rounded-full bg-[#f4f4f5] px-2.5 py-0.5 text-[11px] font-medium text-[#52525b]">
                      Synced with provider plan
                    </span>
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    {[
                      ["Voice agents", `${data.usage?.agents ?? 0} / ${data.currentPlan?.limits?.agents ?? "∞"}`],
                      ["Team members", `${data.usage?.members ?? 0} / ${data.currentPlan?.limits?.members ?? "∞"}`],
                      ["Phone numbers", `${data.usage?.phoneNumbers ?? 0} / ${data.currentPlan?.limits?.phoneNumbers ?? "∞"}`],
                      ["Concurrent calls", String(data.currentPlan?.limits?.concurrentCalls ?? "—")],
                      ["Monthly min cap", data.currentPlan?.limits?.monthlyMinutes != null ? `${data.currentPlan.limits.monthlyMinutes.toLocaleString()} min` : "Unlimited"],
                      ["Knowledge sources", String(data.currentPlan?.limits?.knowledgeSources ?? "—")],
                      ["API keys", String(data.currentPlan?.limits?.apiKeys ?? "—")],
                      ["Cycle period", data.subscription?.currentPeriodEnd ? dateTime(data.subscription.currentPeriodEnd) : "Ongoing"],
                    ].map(([label, value]) => (
                      <div className="rounded-lg border border-[#eaeaea] bg-[#fafafa] px-3.5 py-3" key={label}>
                        <p className="text-[11px] font-medium text-[#71717a]">{label}</p>
                        <p className="mt-1 text-sm font-bold text-[#171717]">{value}</p>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="flex flex-col justify-between rounded-xl border border-[#e5e7eb] bg-white p-5 shadow-xs">
                  <div>
                    <h2 className="m-0 text-sm font-semibold text-[#171717]">Plan features</h2>
                    <p className="mt-0.5 text-xs text-[#71717a]">Capabilities enabled by {data.whiteLabel.productName}.</p>
                    {whiteLabelFeatures ? (
                      <div className="mt-3.5 flex flex-wrap gap-2">
                        {Object.entries(whiteLabelFeatures).map(([feature, enabled]) => (
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium capitalize ${enabled ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-[#e5e7eb] bg-[#fafafa] text-[#a1a1aa] line-through"}`}
                            key={feature}
                          >
                            {feature.replace(/([A-Z])/g, " $1").trim()}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-3 text-xs text-[#71717a]">All standard workspace capabilities enabled.</p>
                    )}
                  </div>

                  <div className="mt-5 rounded-lg border border-[#eaeaea] bg-[#fafafa] p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#71717a]">Provider support</p>
                    <p className="mt-1 text-xs font-semibold text-[#171717]">{data.whiteLabel.productName}</p>
                    {data.whiteLabel.supportEmail ? (
                      <a
                        className="mt-1 inline-block text-xs font-medium text-[#2563eb] hover:underline"
                        href={`mailto:${data.whiteLabel.supportEmail}`}
                      >
                        {data.whiteLabel.supportEmail}
                      </a>
                    ) : (
                      <p className="mt-1 text-xs text-[#71717a]">Contact your account manager for plan changes.</p>
                    )}
                  </div>
                </section>
              </div>
            ) : null}

          {!data?.whiteLabel ? (
            <>
              {data.billingMode === "per_call" ? (
                <>
                  {data.callAllowance?.exhausted ? (
                    <section className="rounded-xl border border-rose-200 bg-rose-50 px-5 py-4 text-rose-900" role="alert">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h2 className="m-0 text-sm font-bold text-rose-900">Calls exhausted — recharge required</h2>
                          <p className="mt-1 mb-0 text-xs text-rose-800">{data.callAllowance.blockReason || "Your connected call allowance has reached 0. Choose a plan below and recharge to continue calling."}</p>
                        </div>
                        <a className="inline-flex h-8 items-center rounded-md bg-rose-700 px-3.5 text-xs font-semibold text-white hover:bg-rose-800" href="#calling-plans-grid">
                          Recharge now
                        </a>
                      </div>
                    </section>
                  ) : null}

                  <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-2xl border p-5 shadow-2xs" style={{ backgroundColor: "#ffffff", borderColor: "#e2e8f0" }}>
                      <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500">Active Calling Plan</span>
                      <p className="mt-2 mb-0 text-lg font-extrabold text-slate-900">{data.activeCallingPlan?.name ?? "Select a plan"}</p>
                      <p className="mt-1 mb-0 text-[11.5px] text-slate-500">
                        {data.callAllowance?.usesDailyCeiling
                          ? `Up to ${data.callAllowance.dailyCallLimit} connected calls / day`
                          : "Connected calls pool (only connected calls charged)"}
                      </p>
                    </div>
                    <div className="rounded-2xl border p-5 shadow-2xs" style={{ backgroundColor: "#ffffff", borderColor: "#e2e8f0" }}>
                      <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500">Connected Calls Today</span>
                      <p className="mt-2 mb-0 text-2xl font-extrabold tabular-nums text-slate-900">
                        {(data.callAllowance?.dailyConnectedCalls ?? 0).toLocaleString("en-IN")}
                        {data.callAllowance?.dailyCallLimit ? (
                          <span className="text-sm font-semibold text-slate-500"> / {data.callAllowance.dailyCallLimit}</span>
                        ) : null}
                      </p>
                      <p className="mt-1 mb-0 text-[11.5px] text-slate-500">Inbound + outbound combined</p>
                    </div>
                    <div className="rounded-2xl border p-5 shadow-2xs" style={{ backgroundColor: "#ffffff", borderColor: "#e2e8f0" }}>
                      <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500">Remaining Call Credits</span>
                      <p className={`mt-2 mb-0 text-2xl font-extrabold tabular-nums ${(data.callAllowance?.remainingCalls ?? 0) === 0 && !data.callAllowance?.usesDailyCeiling ? "text-rose-600" : "text-emerald-700"}`}>
                        {(data.callAllowance?.remainingCalls ?? 0).toLocaleString("en-IN")}
                      </p>
                      <p className="mt-1 mb-0 text-[11.5px] text-slate-500">
                        Total purchased: {(data.callAllowance?.totalPurchasedCalls ?? 0).toLocaleString("en-IN")}
                      </p>
                    </div>
                    <div className="rounded-2xl border p-5 shadow-2xs" style={{ backgroundColor: "#ffffff", borderColor: "#e2e8f0" }}>
                      <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500">Total Connected Calls</span>
                      <p className="mt-2 mb-0 text-2xl font-extrabold tabular-nums text-slate-900">
                        {(data.callAllowance?.totalConnectedCalls ?? 0).toLocaleString("en-IN")}
                      </p>
                      <p className="mt-1 mb-0 text-[11.5px] text-slate-500">
                        WhatsApp plan: {data.activeWhatsAppPlan?.name ?? "None"}
                      </p>
                    </div>
                  </section>

                  <section className="overflow-hidden rounded-2xl border p-6 shadow-2xs" id="calling-plans-grid" style={{ backgroundColor: "#ffffff", borderColor: "#e2e8f0" }}>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                      <div>
                        <h2 className="m-0 text-lg font-extrabold tracking-tight text-slate-900">AI Calling Plans</h2>
                        <p className="mt-0.5 mb-0 text-xs text-slate-500">
                          Choose a monthly plan or connected-call pack and recharge via Razorpay. Only connected calls are charged.
                        </p>
                      </div>
                      <span className="rounded-full border px-3 py-1 text-[11px] font-semibold text-slate-700" style={{ backgroundColor: "#f8fafc", borderColor: "#e2e8f0" }}>
                        Prices in INR + 18% GST
                      </span>
                    </div>

                    <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-5">
                      {(data.callingPlans ?? []).map((plan, index) => {
                        const isActive = data.subscription?.plan === plan.id && data.subscription?.status === "active";
                        const isCustom = plan.billingCycle === "custom";
                        const isBusy = busy === `plan:${plan.id}`;
                        return (
                          <div
                            className={`vozon-card-stagger flex flex-col justify-between rounded-2xl border p-5 transition-all duration-200 hover:-translate-y-1 hover:shadow-lg ${
                              isActive ? "ring-2 ring-blue-600/15" : ""
                            }`}
                            key={plan.id}
                            style={{
                              animationDelay: `${index * 55}ms`,
                              ...(isActive
                                ? { background: "linear-gradient(180deg, #eff6ff 0%, #ffffff 38%, #ffffff 100%)", borderColor: "#2563eb" }
                                : { backgroundColor: "#ffffff", borderColor: "#e2e8f0" }),
                            }}
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-900">{plan.name}</span>
                                {plan.badge ? (
                                  <span
                                    className="rounded-full border px-2.5 py-0.5 text-[10px] font-bold"
                                    style={{ backgroundColor: "#ecfdf5", borderColor: "#a7f3d0", color: "#047857" }}
                                  >
                                    {plan.badge}
                                  </span>
                                ) : null}
                              </div>
                              <p className="mt-1.5 text-[11.5px] leading-relaxed text-slate-500">{plan.tagline}</p>
                              {!isCustom ? (
                                <div
                                  className="mt-4 rounded-xl border p-3"
                                  style={{ backgroundColor: isActive ? "#ffffff" : "#f8fafc", borderColor: isActive ? "#dbeafe" : "#e2e8f0" }}
                                >
                                  <div className="text-2xl font-extrabold tabular-nums text-slate-900">{money(plan.priceInr)}</div>
                                  <p className="mt-0.5 mb-0 text-[11px] text-slate-500">
                                    + 18% GST ({money(plan.gstInr)}) = <strong className="text-slate-900">{money(plan.totalPayableInr)}</strong>
                                  </p>
                                </div>
                              ) : (
                                <div
                                  className="mt-4 rounded-xl border p-3 text-lg font-extrabold text-slate-900"
                                  style={{ backgroundColor: "#f8fafc", borderColor: "#e2e8f0" }}
                                >
                                  Custom Quote
                                </div>
                              )}
                              <ul className="mt-4 grid gap-1.5 p-0 text-[11.5px] text-slate-600 list-none">
                                {plan.features.map((feat) => (
                                  <li className="flex items-start gap-2" key={feat}>
                                    <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-emerald-100 text-[10px] font-bold text-emerald-700">✓</span>
                                    <span>{feat}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>

                            <div className="mt-5 pt-3 border-t border-slate-100">
                              {isCustom ? (
                                <a
                                  className="inline-flex h-9 w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 no-underline transition hover:bg-slate-50"
                                  href="mailto:sales@vozon.ai?subject=Custom%20AI%20Calling%20Plan"
                                >
                                  Contact Sales
                                </a>
                              ) : (
                                <button
                                  className="inline-flex h-9 w-full items-center justify-center rounded-xl bg-[#2563eb] px-3 text-xs font-semibold text-white transition hover:bg-[#1d4ed8] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                                  disabled={Boolean(busy) || !data.configured}
                                  onClick={() => void purchasePlan(plan.id, plan.name)}
                                  type="button"
                                >
                                  {isBusy ? "Opening checkout..." : isActive ? `Recharge (${money(plan.totalPayableInr)})` : `Choose & Pay ${money(plan.totalPayableInr)}`}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                </>
              ) : null}

              {data.billingMode === "per_minute" ? (
                <section className="rounded-2xl border border-teal-200 bg-teal-50/70 px-5 py-4 text-xs text-teal-900 shadow-2xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <strong className="text-sm font-bold text-teal-950">Per-Minute Billing Active</strong>
                      <p className="mt-0.5 mb-0 text-teal-800">
                        {data.subscription?.customPerMinuteInr
                          ? `Negotiated rate: ${money(data.subscription.customPerMinuteInr)} / minute deducted from your prepaid wallet.`
                          : "Calls are billed per minute from your prepaid wallet."}
                      </p>
                    </div>
                    <span className="rounded-full border border-teal-300 bg-white px-3 py-1 text-[11px] font-semibold text-teal-800">
                      Connected calls this month: {(data.usage.connectedCallsThisMonth ?? 0).toLocaleString("en-IN")}
                    </span>
                  </div>
                </section>
              ) : null}

              <section className="overflow-hidden rounded-2xl border shadow-2xs" style={{ backgroundColor: "#ffffff", borderColor: "#e2e8f0" }}>
                <div className="grid gap-6 p-6 md:grid-cols-[minmax(0,1fr)_370px]">
                  <div className="flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">Prepaid wallet balance</span>
                        <span
                          className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                          style={{ backgroundColor: "#eff6ff", borderColor: "#bfdbfe", color: "#1d4ed8" }}
                        >
                          <span className="size-1.5 rounded-full bg-blue-600" />
                          {data.billingMode === "per_call" ? "Per-Call Plan" : data.billingMode === "per_minute" ? "Negotiated Per-Min" : "Pay-As-You-Go"}
                        </span>
                      </div>
                      <h2 className="mt-3 mb-0 text-4xl font-extrabold tracking-tight tabular-nums text-slate-900">{creditMoney(balance)}</h2>
                      <p className="mt-2 mb-0 text-xs font-medium text-slate-500">{creditMoney(lifetime)} lifetime credits purchased</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs text-slate-600" style={{ backgroundColor: "#f8fafc", borderColor: "#e2e8f0" }}>
                      <span className="size-2 shrink-0 rounded-full bg-emerald-500" />
                      <span>Used automatically for phone number purchases, extra concurrency slots, and voice calls.</span>
                    </div>
                  </div>

                  <div className="grid gap-3 rounded-2xl border p-5" style={{ backgroundColor: "#f8fafc", borderColor: "#e2e8f0" }}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">Quick wallet recharge</span>
                      <span className="rounded-full border px-2 py-0.5 text-[10.5px] font-semibold text-slate-600" style={{ backgroundColor: "#ffffff", borderColor: "#e2e8f0" }}>+ 18% GST</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {topUpOptions.map((amount) => (
                        <button
                          className="h-9 rounded-xl border text-xs font-semibold transition"
                          key={amount}
                          type="button"
                          aria-pressed={selectedTopUp === amount}
                          onClick={() => setSelectedTopUp(amount)}
                          style={selectedTopUp === amount
                            ? { backgroundColor: "#0f172a", borderColor: "#0f172a", color: "#ffffff" }
                            : { backgroundColor: "#ffffff", borderColor: "#e2e8f0", color: "#334155" }}
                        >
                          {money(amount)}
                        </button>
                      ))}
                    </div>
                    <button
                      className="h-10 rounded-xl px-4 text-xs font-semibold text-white shadow-xs transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                      style={{ backgroundColor: "#2563eb", color: "#ffffff" }}
                      type="button"
                      onClick={() => void purchaseCredits()}
                      disabled={busy === "topup" || !data?.configured}
                    >
                      {busy === "topup" ? "Opening Razorpay checkout..." : `Recharge ${money(selectedTopUp)} via Razorpay`}
                    </button>
                    <p className="m-0 text-center text-[11px] text-slate-500">
                      Instant credit · Official GST tax invoice generated automatically.
                    </p>
                  </div>
                </div>
              </section>

              {(() => {
                const defaultFree = data.defaultFreeConcurrency ?? 3;
                const currentLimit =
                  typeof data.concurrencyCapacity?.limit === "number"
                    ? data.concurrencyCapacity.limit
                    : defaultFree;
                const activeCalls =
                  (data.concurrencyCapacity?.reserved ?? 0)
                  + (data.concurrencyCapacity?.legacyOpen ?? 0);
                const slotPriceInr = data.concurrencySlotPriceInr ?? 500;
                const targetLimit = currentLimit + additionalConcurrencySlots;
                const totalCostInr = additionalConcurrencySlots * slotPriceInr;
                const walletBalanceInr = toInr(balance);
                const insufficientWallet = walletBalanceInr < totalCostInr;
                const remainingAfterInr = Math.max(0, walletBalanceInr - totalCostInr);

                return (
                  <section className="overflow-hidden rounded-2xl border p-6 shadow-2xs" style={{ backgroundColor: "#ffffff", borderColor: "#e2e8f0" }}>
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-blue-700">
                            Parallel Call Concurrency
                          </span>
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                            {defaultFree} slots free by default
                          </span>
                        </div>
                        <h2 className="mt-1.5 mb-0 text-lg font-extrabold tracking-tight text-slate-900">
                          Current Capacity: {activeCalls} active / {currentLimit} total slots
                        </h2>
                        <p className="mt-0.5 mb-0 text-xs text-slate-500">
                          Increase simultaneous calling channels (+1 at a time) directly from your prepaid wallet balance.
                        </p>
                      </div>
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-700">
                        {money(slotPriceInr)} / extra slot / month
                      </span>
                    </div>

                    <div className="mt-5 grid gap-5 md:grid-cols-[minmax(0,1fr)_340px] md:items-center">
                      <div className="grid gap-3">
                        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-200 bg-blue-50/40 p-4">
                          <div>
                            <span className="text-xs font-bold text-slate-900">Select target concurrency</span>
                            <p className="mt-0.5 mb-0 text-[11.5px] text-slate-600">
                              Adding <strong className="text-blue-700">+{additionalConcurrencySlots}</strong> slot{additionalConcurrencySlots === 1 ? "" : "s"} ({currentLimit} → {targetLimit})
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              aria-label="Decrease concurrency slots"
                              className="grid size-9 place-items-center rounded-xl border border-slate-200 bg-white text-base font-bold text-slate-800 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                              disabled={busy === "concurrency" || additionalConcurrencySlots <= 1}
                              onClick={() => setAdditionalConcurrencySlots((n) => Math.max(1, n - 1))}
                              type="button"
                            >
                              −
                            </button>
                            <div className="min-w-[74px] rounded-xl border border-blue-300 bg-white px-3 py-1.5 text-center shadow-2xs">
                              <span className="block text-lg font-extrabold tabular-nums text-slate-900">{targetLimit}</span>
                              <span className="block text-[10px] font-semibold uppercase text-slate-500">Slots</span>
                            </div>
                            <button
                              aria-label="Increase concurrency slots"
                              className="grid size-9 place-items-center rounded-xl border border-blue-600 bg-blue-600 text-base font-bold text-white transition hover:bg-blue-700 disabled:opacity-40"
                              disabled={busy === "concurrency"}
                              onClick={() => setAdditionalConcurrencySlots((n) => Math.min(500, n + 1))}
                              type="button"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-medium text-slate-500">Quick add:</span>
                          {[1, 2, 3, 5, 10].map((qty) => (
                            <button
                              className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                                additionalConcurrencySlots === qty
                                  ? "border-blue-600 bg-blue-600 text-white"
                                  : "border-slate-200 bg-white text-slate-700 hover:border-blue-300"
                              }`}
                              disabled={busy === "concurrency"}
                              key={qty}
                              onClick={() => setAdditionalConcurrencySlots(qty)}
                              type="button"
                            >
                              +{qty} ({currentLimit + qty} total)
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs">
                        <div className="flex justify-between text-slate-600">
                          <span>Extra slots (+{additionalConcurrencySlots} × {money(slotPriceInr)})</span>
                          <strong className="text-slate-900">{money(totalCostInr)}</strong>
                        </div>
                        <div className="flex justify-between text-slate-600">
                          <span>Wallet balance</span>
                          <strong className="text-slate-900">{money(walletBalanceInr)}</strong>
                        </div>
                        <div className="flex justify-between text-[11px] text-slate-500">
                          <span>Balance after purchase</span>
                          <span className={insufficientWallet ? "font-semibold text-rose-600" : "font-semibold text-emerald-700"}>
                            {insufficientWallet
                              ? `Short by ${money(totalCostInr - walletBalanceInr)}`
                              : money(remainingAfterInr)}
                          </span>
                        </div>
                        <button
                          className="mt-1 h-10 rounded-xl bg-[#2563eb] px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1d4ed8] disabled:cursor-not-allowed disabled:opacity-50"
                          disabled={busy === "concurrency" || insufficientWallet}
                          onClick={() => void purchaseConcurrencyFromWallet()}
                          type="button"
                        >
                          {busy === "concurrency"
                            ? "Activating slots..."
                            : insufficientWallet
                              ? "Recharge wallet above first"
                              : `Add +${additionalConcurrencySlots} Slot${additionalConcurrencySlots === 1 ? "" : "s"} · Pay ${money(totalCostInr)} from Wallet`}
                        </button>
                      </div>
                    </div>
                  </section>
                );
              })()}

              <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  ["Spend this month", money(toInr(data.usage.chargedCredits)), "Total usage deducted"],
                  ["Connected calls", (data.usage.connectedCallsThisMonth ?? data.usage.calls).toLocaleString("en-IN"), "Calls this month"],
                  ["Minimum to call", money(toInr(data.creditSettings.minimumCallStartCredits, data.creditSettings.currency ?? walletCurrency)), "Wallet start threshold"],
                  ["Recent top-ups", `${totals.topUps} (${money(totals.net)})`, "Verified recharges"],
                ].map(([label, value, sub]) => (
                  <div
                    className="rounded-2xl border p-5 shadow-2xs transition hover:border-slate-300 hover:shadow-sm"
                    key={label}
                    style={{ backgroundColor: "#ffffff", borderColor: "#e2e8f0" }}
                  >
                    <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500">{label}</span>
                    <div className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900">{value}</div>
                    <p className="mt-1 mb-0 text-[11px] text-slate-500">{sub}</p>
                  </div>
                ))}
              </section>

              <section className="overflow-hidden rounded-2xl border shadow-2xs" style={{ backgroundColor: "#ffffff", borderColor: "#e2e8f0" }}>
                  <div className="border-b px-6 py-4" style={{ backgroundColor: "#f8fafc", borderColor: "#e2e8f0" }}>
                    <h2 className="m-0 text-sm font-bold text-slate-900">Billing details &amp; Autopay</h2>
                  </div>
                  <div className="grid md:grid-cols-2">
                    {data?.canManageBillingProfile ? <div className="flex flex-col gap-4 border-b border-slate-100 p-6 md:col-span-2 md:flex-row md:items-center md:justify-between">
                      <div className="min-w-0"><h3 className="m-0 text-sm font-bold text-slate-900">Invoice information</h3><p className="mt-0.5 mb-0 text-xs text-slate-500">Billing address and GSTIN used in the billed-to section of your invoices.</p>
                        {data.billingProfile?.address || data.billingProfile?.gstin ? <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2"><div><dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Billing address</dt><dd className="m-0 mt-1 whitespace-pre-line font-medium text-slate-800">{data.billingProfile?.address || "Not added"}</dd></div><div><dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">GSTIN</dt><dd className="m-0 mt-1 font-bold tracking-[0.06em] text-slate-900">{data.billingProfile?.gstin || "Not added"}</dd></div></dl> : <p className="mt-2 mb-0 text-xs text-slate-500">No billing details added yet.</p>}
                      </div>
                      <button className="shrink-0 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 shadow-2xs transition hover:bg-slate-50" type="button" onClick={() => setShowBillingDetails(true)}>{data.billingProfile?.address || data.billingProfile?.gstin ? "Edit billing details" : "Add billing details"}</button>
                    </div> : null}
                    <div className="p-6">
                      <div className="flex items-center justify-between gap-3"><h3 className="m-0 text-sm font-bold text-slate-900">Monthly Autopay</h3><span className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize text-slate-700" style={{ backgroundColor: "#f8fafc", borderColor: "#e2e8f0" }}>{data?.subscription.status?.replace("_", " ") ?? "inactive"}</span></div>
                      <dl className="mt-4 grid gap-2.5 text-xs">
                        <div className="flex justify-between gap-4"><dt className="text-slate-500">Plan</dt><dd className="m-0 font-semibold capitalize text-slate-900">{data?.subscription.plan ?? "free"}</dd></div>
                        <div className="flex justify-between gap-4"><dt className="text-slate-500">Monthly charge</dt><dd className="m-0 font-semibold text-slate-900">{data?.enterpriseMonthlyInr !== undefined ? money(data.enterpriseMonthlyInr) : "Unavailable"}</dd></div>
                        <div className="flex justify-between gap-4"><dt className="text-slate-500">Next renewal</dt><dd className="m-0 text-right font-semibold text-slate-900">{dateTime(data?.subscription.currentPeriodEnd)}</dd></div>
                      </dl>
                      <div className="mt-5 flex flex-wrap gap-2">
                        {data?.subscription.provider !== "razorpay" || data.subscription.status === "cancelled" ? <button className="h-9 rounded-xl px-4 text-xs font-semibold text-white transition disabled:opacity-50" style={{ backgroundColor: "#2563eb", color: "#ffffff" }} type="button" onClick={() => void upgradeEnterprise()} disabled={busy === "enterprise" || !data?.configured}>Start Autopay</button> : null}
                        {data?.subscription.provider === "razorpay" && !data.subscription.cancelAtPeriodEnd && data.subscription.status !== "cancelled" ? <button className="h-9 rounded-xl border border-rose-200 px-4 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50" type="button" onClick={() => void cancelAutopay()} disabled={busy === "cancel"}>{busy === "cancel" ? "Cancelling..." : "Cancel Autopay"}</button> : null}
                      </div>
                      {data?.subscription.cancelAtPeriodEnd ? <p className="mt-2.5 mb-0 text-xs font-medium text-amber-700">Cancellation is scheduled for the end of this billing cycle.</p> : null}
                    </div>
                    <div className="border-t border-slate-100 p-6 md:border-t-0 md:border-l">
                      <div className="flex items-center justify-between gap-3"><div><h3 className="m-0 text-sm font-bold text-slate-900">Payment method</h3><p className="mt-0.5 mb-0 text-xs text-slate-500">{session.email}</p></div><span className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize" style={wallet?.lastPaymentStatus === "success" ? { backgroundColor: "#ecfdf5", borderColor: "#a7f3d0", color: "#047857" } : { backgroundColor: "#f8fafc", borderColor: "#e2e8f0", color: "#475569" }}>{wallet?.lastPaymentStatus ?? "none"}</span></div>
                      <dl className="mt-4 grid gap-2.5 text-xs">
                        <div className="flex justify-between gap-4"><dt className="text-slate-500">Provider</dt><dd className="m-0 font-semibold text-slate-900">{wallet?.paymentProvider === "razorpay" ? "Razorpay" : "Not linked"}</dd></div>
                        <div className="flex justify-between gap-4"><dt className="text-slate-500">Last payment</dt><dd className="m-0 font-semibold text-slate-900">{latestPayment ? money(toInr(latestPayment.amountCredits, latestPayment.currency)) : wallet?.lastPaymentAt ? money(toInr(wallet.lastPaymentAmountCredits)) : "No payments yet"}</dd></div>
                        <div className="flex justify-between gap-4"><dt className="text-slate-500">Last checked</dt><dd className="m-0 text-right font-semibold text-slate-900">{dateTime(wallet?.lastCheckedAt)}</dd></div>
                      </dl>
                    </div>
                  </div>
                </section>
              </>
            ) : null}

            <div className={`grid gap-5 ${(!data?.whiteLabel || !data.whiteLabel.managedByPartner || (data.invoices.length + (data.recharge?.orders.length ?? 0)) > 0) ? "lg:grid-cols-2" : ""}`}>
              <section className="overflow-hidden rounded-2xl border shadow-2xs" style={{ backgroundColor: "#ffffff", borderColor: "#e2e8f0" }}>
                <div className="flex items-center justify-between gap-4 border-b px-6 py-4" style={{ backgroundColor: "#f8fafc", borderColor: "#e2e8f0" }}>
                  <div>
                    <h2 className="m-0 text-sm font-bold text-slate-900">Credit &amp; usage history</h2>
                    <p className="mt-0.5 mb-0 text-xs text-slate-500">Grants, payments, call deductions, and refunds in {data?.whiteLabel ? walletCurrency : "INR"}</p>
                  </div>
                  <span className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold text-slate-600" style={{ backgroundColor: "#ffffff", borderColor: "#e2e8f0" }}>{data?.transactions.length ?? 0} entries</span>
                </div>
                {data?.transactions.length ? <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto">{data.transactions.map((tx) => {
                  const isCredit = tx.amountCredits >= 0;
                  return <div className="flex items-center justify-between gap-4 px-6 py-3.5 text-xs transition hover:bg-slate-50/70" key={tx._id}><div className="min-w-0"><strong className="block truncate font-semibold text-slate-900">{tx.description || tx.type}</strong><span className="mt-0.5 block text-[11px] text-slate-500">{dateTime(tx.createdAt)}{tx.callId ? ` · Call ${tx.callId.slice(-8)}` : ""}</span></div><div className="shrink-0 text-right"><strong className={`block font-bold tabular-nums ${isCredit ? "text-emerald-700" : "text-slate-900"}`}>{isCredit ? "+" : ""}{creditMoney(tx.amountCredits, tx.currency || walletCurrency)}</strong><span className="mt-0.5 block text-[11px] text-slate-500">Balance: {creditMoney(tx.balanceAfterCredits, tx.currency || walletCurrency)}</span></div></div>;
                })}</div> : <div className="px-6 py-10 text-center text-xs text-slate-500">No credit transactions yet.</div>}
              </section>

              {(!data?.whiteLabel || !data.whiteLabel.managedByPartner || (data.invoices.length + (data.recharge?.orders.length ?? 0)) > 0) ? (
                <section className="overflow-hidden rounded-2xl border shadow-2xs" style={{ backgroundColor: "#ffffff", borderColor: "#e2e8f0" }}>
                  <div className="flex items-center justify-between gap-4 border-b px-6 py-4" style={{ backgroundColor: "#f8fafc", borderColor: "#e2e8f0" }}>
                    <div>
                      <h2 className="m-0 text-sm font-bold text-slate-900">Invoices &amp; receipts</h2>
                      <p className="mt-0.5 mb-0 text-xs text-slate-500">Official GST tax invoices for wallet top-ups and plans</p>
                    </div>
                    <span className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold text-slate-600" style={{ backgroundColor: "#ffffff", borderColor: "#e2e8f0" }}>{(data?.invoices.length ?? 0) + (data?.recharge?.orders.length ?? 0)} records</span>
                  </div>
                  {((data?.invoices.length ?? 0) > 0 || (data?.recharge?.orders.length ?? 0) > 0) ? <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
                    {(data?.recharge?.orders ?? []).map((order) => {
                      const invoiceNumber = `WLR-${order._id.slice(-12).toUpperCase()}`;
                      const isDownloading = busy === `wlRechargeInvoice:${order._id}`;
                      return (
                        <div className="grid gap-3 px-6 py-3.5 transition hover:bg-slate-50/70 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center" key={`recharge:${order._id}`}>
                          <div className="min-w-0">
                            <strong className="block truncate text-xs font-semibold text-slate-900">{invoiceNumber}</strong>
                            <span className="mt-0.5 block text-[11px] text-slate-500">{order.packageName} · {creditUnits(order.credits)}</span>
                          </div>
                          <div className="sm:text-right">
                            <strong className="block text-xs font-bold tabular-nums text-slate-900">{money(order.amountMinor / 100, order.currency)}</strong>
                            <span className="mt-0.5 block capitalize text-[11px] text-slate-500">{order.status} · {dateTime(order.paidAt || order.createdAt)}</span>
                          </div>
                          <button className="h-8 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50" type="button" onClick={() => void downloadWhiteLabelRechargeInvoice(order._id, invoiceNumber)} disabled={Boolean(busy)}>{isDownloading ? "Downloading..." : "Download"}</button>
                        </div>
                      );
                    })}
                    {(data?.invoices ?? []).map((invoice) => {
                      const amount = ((invoice.amountPaid && invoice.amountPaid > 0 ? invoice.amountPaid : undefined) ?? invoice.amountDue ?? invoice.totalMinor ?? 0) / 100;
                      const isDownloading = busy === `invoice:${invoice._id}`;
                      const invoiceCurrency = invoice.currency.toUpperCase();
                      const invoiceFallbackTitle = data?.whiteLabel ? `${data.whiteLabel.productName} payment invoice` : "Vozon payment invoice";
                      return <div className="grid gap-3 px-6 py-3.5 transition hover:bg-slate-50/70 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center" key={invoice._id}><div className="min-w-0"><strong className="block truncate text-xs font-semibold text-slate-900">{invoice.invoiceNumber || invoiceFallbackTitle}</strong><span className="mt-0.5 block text-[11px] text-slate-500">{invoiceCurrency === "INR" && invoice.description ? invoice.description : dateTime(invoice.createdAt)}</span></div><div className="sm:text-right"><strong className="block text-xs font-bold tabular-nums text-slate-900">{creditMoney(amount, invoiceCurrency)}</strong><span className="mt-0.5 block capitalize text-[11px] text-slate-500">{invoice.status || "Status unavailable"} · {dateTime(invoice.createdAt)}{!data?.whiteLabel && invoiceCurrency !== "INR" ? " · converted for display" : ""}</span></div><button className="h-8 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50" type="button" onClick={() => void downloadInvoice(invoice._id, invoice.invoiceNumber)} disabled={Boolean(busy)}>{isDownloading ? "Downloading..." : "Download"}</button></div>;
                    })}
                  </div> : <div className="px-6 py-10 text-center text-xs text-slate-500">No invoices yet.</div>}
                </section>
              ) : null}
            </div>
          </> : null}
        </div>
      </section>

      {showBillingDetails ? (
        <div
          className={`vozon-backdrop fixed top-0 right-0 bottom-0 left-0 z-50 ${sidebarOffsetClass} grid place-items-center p-4`}
          role="presentation"
          style={{ backgroundColor: "rgba(255, 255, 255, 0.48)", backdropFilter: "blur(5px)" }}
          onMouseDown={(event) => { if (event.currentTarget === event.target && busy !== "profile") closeBillingDetails(); }}
        >
        <section className="vozon-modal-pop relative w-full max-w-xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_24px_70px_-18px_rgba(15,23,42,0.14)]" role="dialog" aria-modal="true" aria-labelledby="billing-details-title">
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-1.5"
            style={{ background: "linear-gradient(90deg, #2563eb 0%, #6366f1 55%, #10b981 100%)" }}
          />
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5"><div><h2 className="m-0 text-lg font-extrabold tracking-tight text-slate-900" id="billing-details-title">Billing details</h2><p className="mt-0.5 mb-0 text-xs text-slate-500">These details are optional and will appear on your GST tax invoices.</p></div><button className="grid size-8 shrink-0 place-items-center rounded-xl border border-slate-200 text-base text-slate-500 transition hover:bg-slate-50 hover:text-slate-900" type="button" aria-label="Close billing details" onClick={closeBillingDetails} disabled={busy === "profile"}>×</button></div>
          <form className="grid gap-4 p-6" onSubmit={saveBillingDetails}>
            <div className="grid gap-3.5 sm:grid-cols-2">
              {([["companyName", "Company name"], ["phone", "Business phone"], ["country", "Country"], ["state", "State / Province"], ["postalCode", "Postal code"]] as const).map(([key, label]) => (
                <label className={`grid gap-1.5 text-xs font-semibold text-slate-700 ${key === "companyName" ? "sm:col-span-2" : ""}`} key={key}>
                  {label}
                  <input
                    className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-500/10"
                    maxLength={key === "companyName" ? 100 : key === "phone" ? 30 : 100}
                    onChange={(event) => setBillingExtra((current) => ({ ...current, [key]: event.target.value }))}
                    value={billingExtra[key]}
                  />
                </label>
              ))}
            </div>
            <label className="grid gap-1.5 text-xs font-semibold text-slate-700" htmlFor="billing-address">
              Billing address (optional)
              <textarea
                className="min-h-20 resize-y rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-slate-900 outline-none transition placeholder:font-normal focus:border-blue-600 focus:ring-2 focus:ring-blue-500/10"
                id="billing-address"
                name="billingAddress"
                value={billingAddress}
                maxLength={500}
                rows={3}
                placeholder="Street address and city"
                autoComplete="billing street-address"
                onChange={(event) => setBillingAddress(event.target.value)}
              />
            </label>
            <label className="grid gap-1.5 text-xs font-semibold text-slate-700" htmlFor="billing-gstin">
              GST number (optional)
              <input
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold uppercase tracking-[0.08em] text-slate-900 outline-none transition placeholder:font-normal placeholder:tracking-normal focus:border-blue-600 focus:ring-2 focus:ring-blue-500/10"
                id="billing-gstin"
                name="gstin"
                value={gstin}
                maxLength={15}
                pattern="[0-9]{2}[A-Za-z]{5}[0-9]{4}[A-Za-z][1-9A-Za-z]Z[0-9A-Za-z]"
                placeholder="29ABCDE1234F1Z5"
                autoComplete="off"
                onChange={(event) => setGstin(event.target.value.toUpperCase().replace(/\s/g, ""))}
              />
            </label>
            <div className="mt-1 flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button className="h-9 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50" type="button" onClick={closeBillingDetails} disabled={busy === "profile"}>Cancel</button>
              <button className="h-9 rounded-xl px-5 text-xs font-semibold text-white shadow-xs transition disabled:opacity-50" style={{ backgroundColor: "#2563eb", color: "#ffffff" }} type="submit" disabled={Boolean(busy)}>{busy === "profile" ? "Saving..." : "Save details"}</button>
            </div>
          </form>
        </section>
      </div>
      ) : null}

      <PaymentSuccessModal
        data={successData}
        money={money}
        sidebarOffsetClass={sidebarOffsetClass}
        onClose={() => setSuccessData(null)}
        onDownloadInvoice={(invoiceId) => {
          if (invoiceId.startsWith("wl-recharge:")) {
            const rechargeId = invoiceId.slice("wl-recharge:".length);
            void downloadWhiteLabelRechargeInvoice(rechargeId, `WLR-${rechargeId.slice(-12).toUpperCase()}`);
          } else {
            void downloadInvoice(invoiceId, "");
          }
        }}
      />
    </main>
  );
}
