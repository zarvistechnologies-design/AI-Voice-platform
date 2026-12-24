"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { planApi, type PoolListResponse } from "@/lib/planApi";
import { openRazorpayCheckout } from "@/lib/razorpayCheckout";

function formatInr(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

type KycTab = "express" | "pan" | "gst" | "digilocker";

export function VobizSubAccountPoolPanel({
  agents,
  onProvisioned,
}: {
  agents: Array<{ id: string; name: string }>;
  onProvisioned?: () => void;
}) {
  const [poolData, setPoolData] = useState<PoolListResponse | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [kycModalOpen, setKycModalOpen] = useState(false);
  const [kycTab, setKycTab] = useState<KycTab>("express");

  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [kycError, setKycError] = useState("");

  const [businessType, setBusinessType] = useState("individual");
  const [legalName, setLegalName] = useState("");
  const [panInput, setPanInput] = useState("");
  const [gstInput, setGstInput] = useState("");
  const [digiAccessId, setDigiAccessId] = useState("");
  const [digiUrl, setDigiUrl] = useState("");
  const [digiOtp, setDigiOtp] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedAgentId, setSelectedAgentId] = useState("");
  const [customLabel, setCustomLabel] = useState("");

  const refreshPool = useCallback(async (search = "") => {
    try {
      const data = await planApi.listNumberPool({ search });
      setPoolData(data);
    } catch {
      // Ignore if unavailable (e.g., white-label tenant)
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const data = await planApi.listNumberPool({ search: searchQuery });
          if (!cancelled) {
            setPoolData(data);
            if (data.freeNumbersRemaining > 0) setExpanded(true);
          }
        } catch {
          // ignore
        }
      })();
    }, searchQuery.trim() ? 300 : 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery]);

  async function runAction(key: string, fn: () => Promise<void>, insideKycModal = false) {
    setBusy(key);
    setNotice("");
    setError("");
    setKycError("");
    try {
      await fn();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Operation failed.";
      if (insideKycModal) setKycError(msg);
      else setError(msg);
    } finally {
      setBusy("");
    }
  }

  /**
   * Automatically provisions the underlying telecom line profile silently
   * before running any KYC method so end-users never see manual sub-account jargon.
   */
  async function ensureLineProfileQuietly() {
    if (poolData?.vobizSubAccount.hasSubAccount) return;
    await planApi.createVobizSubAccount({ businessType });
  }

  const filteredNumbers = useMemo(() => {
    const items = poolData?.numbers ?? [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (n) => n.e164.toLowerCase().includes(q) || (n.region || "").toLowerCase().includes(q),
    );
  }, [poolData?.numbers, searchQuery]);

  if (!poolData) return null;

  const { vobizSubAccount, numbers, freeNumbersRemaining, customDiscountPercent } = poolData;
  const isPartnerMode = vobizSubAccount.accountMode === "partner_api";
  const isKycVerified = vobizSubAccount.kycStatus === "verified" && !vobizSubAccount.kycCallsBlocked;
  const isKycPending = !isKycVerified && (vobizSubAccount.kycStatus === "pending" || vobizSubAccount.kycStatus === "partial");
  const walletBalanceInr = poolData.walletBalanceInr ?? 0;
  const isPerMinuteMode = poolData.voiceBillingMode === "per_minute";

  return (
    <>
      <section className="overflow-hidden rounded-xl border border-[#eaeaea] bg-white">
        {/* Sleek Unified Header Strip */}
        <div className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span
              className={`grid size-9 shrink-0 place-items-center rounded-lg border ${
                freeNumbersRemaining > 0
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-blue-200 bg-blue-50 text-blue-600"
              }`}
              aria-hidden="true"
            >
              <svg className="size-4.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92Z"
                />
              </svg>
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[13.5px] font-semibold text-[#171717]">
                  {freeNumbersRemaining > 0
                    ? "Claim Your Free Business Number"
                    : "Provision Dedicated Business Numbers"}
                </h2>
                {freeNumbersRemaining > 0 ? (
                  <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700">
                    {freeNumbersRemaining} Free Plan Allowance
                  </span>
                ) : isPerMinuteMode ? (
                  <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10.5px] font-semibold text-slate-700">
                    Wallet: {formatInr(walletBalanceInr)}
                  </span>
                ) : null}
                {isKycVerified ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700">
                    <span className="size-1.5 rounded-full bg-emerald-600" />
                    Telecom KYC Verified
                  </span>
                ) : isKycPending ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10.5px] font-semibold text-blue-700">
                    <span className="size-1.5 rounded-full bg-blue-600" />
                    KYC Pending Admin Approval
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10.5px] font-semibold text-amber-800">
                    <span className="size-1.5 rounded-full bg-amber-500" />
                    Business KYC Required
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[12px] text-[#71717a]">
                {isKycVerified
                  ? `Select from ${numbers.length} instant-activation Indian business numbers to link with your agents.`
                  : isKycPending
                    ? "Your KYC details were submitted. Admin approval unlocks instant Indian number activation."
                    : "Complete a quick one-time telecom KYC verification (PAN or GSTIN) to unlock instant Indian number activation."}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {!isKycVerified ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setKycError("");
                    setKycTab(isPartnerMode ? "express" : "pan");
                    setKycModalOpen(true);
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-3 text-[12px] font-semibold text-amber-900 transition hover:bg-amber-100"
                >
                  {isKycPending ? "Update / View KYC" : "Verify Business KYC"}
                </button>
                {isKycPending ? (
                  <button
                    type="button"
                    disabled={Boolean(busy)}
                    onClick={() =>
                      void runAction("syncKyc", async () => {
                        const res = await planApi.getVobizKycStatus();
                        setNotice(
                          !res.kycCallsBlocked && res.kycStatus === "verified"
                            ? "Telecom compliance verified! You can activate numbers now."
                            : `Current KYC status: ${res.kycStatus}.`,
                        );
                        await refreshPool();
                      })
                    }
                    className="inline-flex h-8 items-center rounded-md border border-[#eaeaea] bg-white px-2.5 text-[11.5px] font-medium text-[#52525b] hover:bg-[#fafafa]"
                  >
                    Refresh Status
                  </button>
                ) : null}
              </>
            ) : (
              <button
                type="button"
                disabled={Boolean(busy)}
                onClick={() =>
                  void runAction("syncKyc", async () => {
                    const res = await planApi.getVobizKycStatus();
                    setNotice(`Telecom compliance verified (${res.kycStatus}).`);
                    await refreshPool();
                  })
                }
                title="Refresh telecom KYC status"
                className="inline-flex h-8 items-center rounded-md border border-[#eaeaea] bg-white px-2.5 text-[11.5px] font-medium text-[#52525b] hover:bg-[#fafafa]"
              >
                KYC Status
              </button>
            )}
            <button
              type="button"
              onClick={() => setExpanded((cur) => !cur)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-[12px] font-semibold transition ${
                expanded
                  ? "border border-[#eaeaea] bg-[#fafafa] text-[#171717] hover:bg-[#f4f4f5]"
                  : "bg-[#2563eb] text-white hover:bg-[#1d4ed8]"
              }`}
            >
              {expanded
                ? "Hide Catalog"
                : freeNumbersRemaining > 0
                  ? `Choose Free Number (${numbers.length})`
                  : `Browse Numbers (${numbers.length})`}
            </button>
          </div>
        </div>

        {notice ? (
          <div className="mx-4 mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
            {notice}
          </div>
        ) : null}
        {error ? (
          <div className="mx-4 mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
            {error}
          </div>
        ) : null}

        {/* Expandable Clean Number Marketplace */}
        {expanded ? (
          <div className="border-t border-[#eaeaea] bg-[#fafafa] p-4">
            <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-md border border-[#eaeaea] bg-white px-2.5 sm:max-w-xs">
                <svg className="size-3.5 shrink-0 text-[#71717a]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by digits or city..."
                  className="h-full min-w-0 flex-1 bg-transparent text-[12px] text-[#171717] placeholder-[#a1a1aa] outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={customLabel}
                  onChange={(e) => setCustomLabel(e.target.value)}
                  placeholder="Number label (optional)"
                  className="h-8 w-40 rounded-md border border-[#eaeaea] bg-white px-2.5 text-[12px] text-[#171717] outline-none focus:border-[#2563eb]"
                />
                <select
                  value={selectedAgentId}
                  onChange={(e) => setSelectedAgentId(e.target.value)}
                  className="h-8 rounded-md border border-[#eaeaea] bg-white px-2.5 text-[12px] font-medium text-[#171717] outline-none focus:border-[#2563eb]"
                >
                  <option value="">Assign to agent (optional)</option>
                  {agents.map((ag) => (
                    <option key={ag.id} value={ag.id}>
                      {ag.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filteredNumbers.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#d4d4d8] bg-white px-4 py-8 text-center text-xs text-[#71717a]">
                No available numbers match right now. Please check back shortly or contact support to add inventory.
              </div>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredNumbers.map((item) => (
                  <div
                    key={item.e164}
                    className="flex items-center justify-between gap-3 rounded-lg border border-[#eaeaea] bg-white px-3.5 py-3 transition hover:border-blue-300"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-mono text-[13px] font-bold text-[#171717]">
                          {item.e164}
                        </span>
                        <span className="shrink-0 rounded bg-[#f4f4f5] px-1.5 py-0.5 text-[10px] font-medium text-[#52525b]">
                          {item.region || item.country}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[#71717a]">
                        {freeNumbersRemaining > 0 ? (
                          <span className="font-semibold text-emerald-700">
                            Free with Calling Plan
                          </span>
                        ) : (
                          <span>
                            <strong className="font-semibold text-[#171717]">
                              {formatInr(item.discountedPriceInr)}
                            </strong>
                            /mo + GST ({formatInr(item.totalPayableInr)})
                          </span>
                        )}
                        {customDiscountPercent > 0 && freeNumbersRemaining <= 0 ? (
                          <span className="rounded bg-emerald-50 px-1.5 py-0.2 text-[10px] font-semibold text-emerald-700">
                            {customDiscountPercent}% off
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="shrink-0">
                      {!isKycVerified ? (
                        <button
                          type="button"
                          onClick={() => {
                            setKycError("");
                            setKycModalOpen(true);
                          }}
                          className="h-8 rounded-md border border-amber-300 bg-amber-50 px-2.5 text-[11.5px] font-semibold text-amber-900 hover:bg-amber-100"
                        >
                          Verify KYC
                        </button>
                      ) : freeNumbersRemaining > 0 ? (
                        <button
                          type="button"
                          disabled={Boolean(busy)}
                          onClick={() =>
                            void runAction(`claim:${item.e164}`, async () => {
                              await planApi.claimFreePoolNumber({
                                e164: item.e164,
                                label: customLabel.trim() || undefined,
                                agentId: selectedAgentId || undefined,
                              });
                              setNotice(`${item.e164} activated free under your plan and linked cleanly.`);
                              await refreshPool(searchQuery);
                              onProvisioned?.();
                            })
                          }
                          className="h-8 rounded-md bg-emerald-600 px-3 text-[11.5px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          {busy === `claim:${item.e164}` ? "Activating..." : "Claim Free"}
                        </button>
                      ) : (
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {walletBalanceInr >= item.discountedPriceInr ? (
                            <button
                              type="button"
                              disabled={Boolean(busy)}
                              onClick={() =>
                                void runAction(`wallet:${item.e164}`, async () => {
                                  await planApi.buyPoolNumberFromWallet({
                                    e164: item.e164,
                                    label: customLabel.trim() || undefined,
                                    agentId: selectedAgentId || undefined,
                                    country: item.country,
                                    region: item.region,
                                    basePriceInr: item.basePriceInr,
                                  });
                                  setNotice(`${item.e164} activated using ${formatInr(item.discountedPriceInr)} from your wallet!`);
                                  await refreshPool(searchQuery);
                                  onProvisioned?.();
                                })
                              }
                              title="Deduct directly from your available wallet balance"
                              className="h-8 rounded-md border border-emerald-300 bg-emerald-50 px-2.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
                            >
                              {busy === `wallet:${item.e164}` ? "Deducting..." : `Wallet · ${formatInr(item.discountedPriceInr)}`}
                            </button>
                          ) : null}
                          <button
                            type="button"
                            disabled={Boolean(busy)}
                            onClick={() =>
                              void runAction(`buy:${item.e164}`, async () => {
                                const orderRes = await planApi.createPoolNumberOrder({
                                  e164: item.e164,
                                  label: customLabel.trim() || undefined,
                                  agentId: selectedAgentId || undefined,
                                  country: item.country,
                                  region: item.region,
                                  basePriceInr: item.basePriceInr,
                                });
                                const payment = await openRazorpayCheckout(orderRes);
                                const verified = await planApi.verifyPoolNumberPayment({
                                  razorpay_order_id: String(payment.razorpay_order_id ?? orderRes.orderId ?? ""),
                                  razorpay_payment_id: payment.razorpay_payment_id,
                                  razorpay_signature: payment.razorpay_signature,
                                });
                                if (verified.prepaidCreditGranted) {
                                  setNotice(verified.message || "Added 1 Prepaid Number Credit — pick any alternate number below at ₹0!");
                                } else {
                                  setNotice(`${item.e164} purchased live and activated in your workspace!`);
                                }
                                await refreshPool(searchQuery);
                                onProvisioned?.();
                              })
                            }
                            className="h-8 rounded-md bg-[#2563eb] px-3 text-[11.5px] font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-50"
                          >
                            {busy === `buy:${item.e164}`
                              ? "Processing..."
                              : walletBalanceInr >= item.discountedPriceInr
                                ? `Pay · ${formatInr(item.totalPayableInr)}`
                                : `Activate · ${formatInr(item.totalPayableInr)}`}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </section>

      {/* Sleek Business Compliance / Telecom KYC Modal */}
      {kycModalOpen ? (
        <div
          className="fixed inset-0 z-[125] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="business-kyc-modal-title"
        >
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#eaeaea] bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-[#f4f4f5] bg-gradient-to-r from-blue-50/60 via-white to-slate-50 px-6 py-4">
              <div>
                <span className="inline-flex items-center rounded-full bg-blue-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-700">
                  Telecom Compliance · One-Time Verification
                </span>
                <h3 id="business-kyc-modal-title" className="mt-1.5 text-base font-bold text-[#171717]">
                  Verify Business KYC to Activate Numbers
                </h3>
                <p className="mt-0.5 text-xs text-[#71717a]">
                  TRAI &amp; DoT regulations require business verification once per workspace before issuing Indian phone numbers.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setKycModalOpen(false)}
                className="grid size-7 shrink-0 place-items-center rounded-md border border-[#eaeaea] bg-white text-xs text-[#71717a] hover:bg-[#f4f4f5] hover:text-[#171717]"
                aria-label="Close KYC modal"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 p-6">
              {kycError ? (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {kycError}
                </div>
              ) : null}

              <div className="space-y-1.5 rounded-lg border border-[#eaeaea] bg-[#fafafa] px-3 py-2.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-[#52525b]">Business Entity Type</span>
                  <select
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value)}
                    className="h-8 rounded-md border border-[#eaeaea] bg-white px-2.5 text-xs font-semibold text-[#171717] outline-none focus:border-[#2563eb]"
                  >
                    <option value="individual">Individual (No GST required)</option>
                    <option value="proprietorship">Sole Proprietorship (PAN + Aadhaar)</option>
                    <option value="private_limited">Private Limited (Requires GST/CIN)</option>
                    <option value="partnership">Partnership</option>
                    <option value="llp">LLP</option>
                  </select>
                </div>
                <p className="text-[11px] text-[#71717a]">
                  Don&apos;t have GST? Choose <strong>Individual</strong> or <strong>Sole Proprietorship</strong> and submit{" "}
                  <strong>PAN Card</strong>{isPartnerMode ? " + DigiLocker (or Express Link)" : " for verification"}.
                </p>
              </div>

              {isKycPending ? (
                <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-900">
                  <strong>Pending Admin Approval:</strong>{" "}
                  {vobizSubAccount.panMasked ? `PAN ${vobizSubAccount.panMasked}` : ""}
                  {vobizSubAccount.panMasked && vobizSubAccount.gstMasked ? " · " : ""}
                  {vobizSubAccount.gstMasked ? `GST ${vobizSubAccount.gstMasked}` : ""}
                  {!vobizSubAccount.panMasked && !vobizSubAccount.gstMasked ? "Request submitted." : ""}
                </div>
              ) : null}

              {/* Clean Method Tabs */}
              <div className={`grid gap-1 rounded-lg border border-[#eaeaea] bg-[#fafafa] p-1 text-[11.5px] font-semibold ${isPartnerMode ? "grid-cols-4" : "grid-cols-3"}`}>
                {[
                  { id: "express" as KycTab, label: isPartnerMode ? "Express Link" : "Quick Review" },
                  { id: "pan" as KycTab, label: "PAN Card" },
                  { id: "gst" as KycTab, label: "GSTIN" },
                  ...(isPartnerMode ? [{ id: "digilocker" as KycTab, label: "DigiLocker" }] : []),
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setKycError("");
                      setKycTab(tab.id);
                    }}
                    className={`rounded-md py-1.5 transition ${
                      kycTab === tab.id
                        ? "bg-white text-[#2563eb] shadow-2xs"
                        : "text-[#71717a] hover:text-[#171717]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {kycTab === "express" ? (
                <div className="rounded-xl border border-[#eaeaea] bg-[#fafafa] p-4 space-y-3">
                  <p className="text-xs leading-relaxed text-[#52525b]">
                    {isPartnerMode ? (
                      <>Launch our secure carrier KYC portal to verify your business documents in under 2 minutes, then click <strong>Check Status</strong>.</>
                    ) : (
                      <>Send a quick KYC verification request to the platform Admin, or submit your PAN / GSTIN in the next tabs first for fastest approval.</>
                    )}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={Boolean(busy)}
                      onClick={() =>
                        void runAction("hostedKyc", async () => {
                          await ensureLineProfileQuietly();
                          const res = await planApi.createHostedKycSession({ flowType: "widget", businessType });
                          const widgetLink = res.widgetUrl || res.widget_url;
                          if (widgetLink) {
                            window.open(widgetLink, "_blank", "noopener,noreferrer");
                            setNotice("KYC portal opened in a new tab. Finish verification and click Check Status.");
                          } else {
                            setNotice(res.message || "KYC verification request submitted for Admin approval.");
                          }
                          await refreshPool();
                        }, true)
                      }
                      className="h-9 flex-1 rounded-lg bg-[#2563eb] px-4 text-xs font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-50"
                    >
                      {busy === "hostedKyc"
                        ? "Submitting..."
                        : isPartnerMode
                          ? "Start Express Verification →"
                          : "Request Admin KYC Review"}
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(busy)}
                      onClick={() =>
                        void runAction("syncKycModal", async () => {
                          const res = await planApi.getVobizKycStatus();
                          await refreshPool();
                          if (!res.kycCallsBlocked && res.kycStatus === "verified") {
                            setNotice("Business KYC verified! Select a number below to activate.");
                            setKycModalOpen(false);
                          } else {
                            setKycError(
                              isPartnerMode
                                ? `Current status: ${res.kycStatus}. Finish verification in the portal tab first.`
                                : `Current status: ${res.kycStatus}. Waiting for Admin verification.`,
                            );
                          }
                        }, true)
                      }
                      className="h-9 rounded-lg border border-[#eaeaea] bg-white px-3.5 text-xs font-semibold text-[#171717] hover:bg-[#f4f4f5] disabled:opacity-50"
                    >
                      Check Status
                    </button>
                  </div>
                </div>
              ) : null}

              {kycTab === "pan" ? (
                <div className="rounded-xl border border-[#eaeaea] bg-[#fafafa] p-4 space-y-2.5">
                  <label className="block text-xs font-semibold text-[#171717]">
                    Authorized / Legal Name (Optional)
                  </label>
                  <input
                    value={legalName}
                    onChange={(e) => setLegalName(e.target.value)}
                    placeholder="Your name or registered business name"
                    className="h-9 w-full rounded-lg border border-[#eaeaea] bg-white px-3 text-xs outline-none focus:border-[#2563eb]"
                  />
                  <label className="block pt-1 text-xs font-semibold text-[#171717]">
                    Company / Authorized PAN Number
                  </label>
                  <div className="flex gap-2">
                    <input
                      value={panInput}
                      onChange={(e) => setPanInput(e.target.value.toUpperCase())}
                      placeholder="ABCDE1234F"
                      maxLength={10}
                      className="h-9 min-w-0 flex-1 rounded-lg border border-[#eaeaea] bg-white px-3 text-xs font-semibold uppercase tracking-wider outline-none focus:border-[#2563eb]"
                    />
                    <button
                      type="button"
                      disabled={Boolean(busy) || panInput.length < 10}
                      onClick={() =>
                        void runAction("pan", async () => {
                          await ensureLineProfileQuietly();
                          const out = await planApi.verifyPan(panInput, {
                            businessType,
                            ...(legalName.trim() ? { legalName: legalName.trim() } : {}),
                          });
                          await refreshPool();
                          if (!out.status.kycCallsBlocked && out.status.kycStatus === "verified") {
                            setNotice("PAN verified — you can now claim or activate numbers!");
                            setKycModalOpen(false);
                          } else {
                            setNotice("PAN submitted for verification! Number access unlocks once approved.");
                            setKycModalOpen(false);
                          }
                        }, true)
                      }
                      className="h-9 rounded-lg bg-[#2563eb] px-4 text-xs font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-50"
                    >
                      {busy === "pan" ? "Submitting..." : isPartnerMode ? "Verify PAN" : "Submit PAN"}
                    </button>
                  </div>
                </div>
              ) : null}

              {kycTab === "gst" ? (
                <div className="rounded-xl border border-[#eaeaea] bg-[#fafafa] p-4 space-y-2.5">
                  <label className="block text-xs font-semibold text-[#171717]">
                    Legal Business Name (Optional)
                  </label>
                  <input
                    value={legalName}
                    onChange={(e) => setLegalName(e.target.value)}
                    placeholder="Registered GST business name"
                    className="h-9 w-full rounded-lg border border-[#eaeaea] bg-white px-3 text-xs outline-none focus:border-[#2563eb]"
                  />
                  <label className="block pt-1 text-xs font-semibold text-[#171717]">
                    15-Digit Business GSTIN
                  </label>
                  <div className="flex gap-2">
                    <input
                      value={gstInput}
                      onChange={(e) => setGstInput(e.target.value.toUpperCase())}
                      placeholder="22AAAAA0000A1Z5"
                      maxLength={15}
                      className="h-9 min-w-0 flex-1 rounded-lg border border-[#eaeaea] bg-white px-3 text-xs font-semibold uppercase tracking-wider outline-none focus:border-[#2563eb]"
                    />
                    <button
                      type="button"
                      disabled={Boolean(busy) || gstInput.length < 15}
                      onClick={() =>
                        void runAction("gst", async () => {
                          await ensureLineProfileQuietly();
                          const out = await planApi.verifyGst(gstInput, {
                            businessType,
                            ...(legalName.trim() ? { legalName: legalName.trim() } : {}),
                          });
                          await refreshPool();
                          if (!out.status.kycCallsBlocked && out.status.kycStatus === "verified") {
                            setNotice("GSTIN verified — ready to activate numbers!");
                            setKycModalOpen(false);
                          } else {
                            setNotice("GSTIN submitted for verification! Number access unlocks once approved.");
                            setKycModalOpen(false);
                          }
                        }, true)
                      }
                      className="h-9 rounded-lg bg-[#2563eb] px-4 text-xs font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-50"
                    >
                      {busy === "gst" ? "Submitting..." : isPartnerMode ? "Verify GSTIN" : "Submit GSTIN"}
                    </button>
                  </div>
                </div>
              ) : null}

              {isPartnerMode && kycTab === "digilocker" ? (
                <div className="rounded-xl border border-[#eaeaea] bg-[#fafafa] p-4 space-y-3">
                  <p className="text-xs text-[#52525b]">
                    Authorize Aadhaar / Corporate identity quickly via official Government DigiLocker.
                  </p>
                  {!digiAccessId ? (
                    <button
                      type="button"
                      disabled={Boolean(busy)}
                      onClick={() =>
                        void runAction("digiInit", async () => {
                          await ensureLineProfileQuietly();
                          const res = await planApi.initiateDigiLocker(window.location.href);
                          setDigiAccessId(res.access_request_id || "pending");
                          if (res.digilocker_url) {
                            setDigiUrl(res.digilocker_url);
                            window.open(res.digilocker_url, "_blank", "noopener,noreferrer");
                          }
                        }, true)
                      }
                      className="h-9 w-full rounded-lg bg-[#2563eb] px-4 text-xs font-semibold text-white hover:bg-[#1d4ed8] disabled:opacity-50"
                    >
                      {busy === "digiInit" ? "Starting..." : "Connect DigiLocker →"}
                    </button>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex gap-2">
                        <input
                          value={digiOtp}
                          onChange={(e) => setDigiOtp(e.target.value.trim())}
                          placeholder="OTP (optional)"
                          className="h-9 min-w-0 flex-1 rounded-lg border border-[#eaeaea] bg-white px-3 text-xs outline-none focus:border-[#2563eb]"
                        />
                        <button
                          type="button"
                          disabled={Boolean(busy)}
                          onClick={() =>
                            void runAction("digiVerify", async () => {
                              const out = await planApi.verifyDigiLocker({
                                accessRequestId: digiAccessId,
                                ...(digiOtp ? { otp: digiOtp } : {}),
                              });
                              setDigiAccessId("");
                              setDigiUrl("");
                              await refreshPool();
                              if (!out.status.kycCallsBlocked) {
                                setNotice("DigiLocker KYC verified!");
                                setKycModalOpen(false);
                              }
                            }, true)
                          }
                          className="h-9 rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          {busy === "digiVerify" ? "Completing..." : "Complete"}
                        </button>
                      </div>
                      {digiUrl ? (
                        <a
                          href={digiUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-block text-[11px] font-semibold text-[#2563eb] hover:underline"
                        >
                          Re-open DigiLocker tab →
                        </a>
                      ) : null}
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
