"use client";

import { useState } from "react";
import { adminApi, type AdminUserDetailResponse } from "@/lib/adminApi";

export function AdminUserPlanOverrideCard({
  detail,
  isSuperAdmin,
  onSaved,
}: {
  detail: AdminUserDetailResponse;
  isSuperAdmin: boolean;
  onSaved: () => void;
}) {
  const pp = detail.organization.productProfile;
  const ov = pp?.overrides;

  const [selectedModule, setSelectedModule] = useState<"voice" | "whatsapp" | "both">(pp?.selectedModule ?? "both");
  const [voiceBillingMode, setVoiceBillingMode] = useState<"per_minute" | "call_plan">(
    pp?.voiceBillingMode ?? "per_minute",
  );
  const [voicePlanKey, setVoicePlanKey] = useState(pp?.voicePlanKey ?? "");
  const [whatsappPlanKey, setWhatsappPlanKey] = useState(pp?.whatsappPlanKey ?? "");
  const [planStatus, setPlanStatus] = useState(pp?.planStatus ?? "none");
  const [customDiscount, setCustomDiscount] = useState(
    ov?.customDiscountPercent != null ? String(ov.customDiscountPercent) : "",
  );
  const [customMonthlyLimit, setCustomMonthlyLimit] = useState(
    ov?.customMonthlyCallLimit != null ? String(ov.customMonthlyCallLimit) : "",
  );
  const [customFreeNumbers, setCustomFreeNumbers] = useState(
    ov?.customFreeNumbers != null ? String(ov.customFreeNumbers) : "",
  );
  const [customVoicePrice, setCustomVoicePrice] = useState(
    ov?.customVoicePlanPriceInr != null ? String(ov.customVoicePlanPriceInr) : "",
  );
  const [customWaPrice, setCustomWaPrice] = useState(
    ov?.customWhatsappPlanPriceInr != null ? String(ov.customWhatsappPlanPriceInr) : "",
  );
  const [notes, setNotes] = useState(ov?.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function saveOverrides() {
    setBusy(true);
    setMsg("");
    setErr("");
    const numOrNull = (v: string) => (v.trim() === "" ? null : Number(v));
    try {
      await adminApi.updateUserPlanOverride(detail.organization._id, {
        onboardingCompleted: true,
        selectedModule,
        voiceBillingMode,
        voicePlanKey,
        whatsappPlanKey,
        planStatus,
        customDiscountPercent: numOrNull(customDiscount),
        customMonthlyCallLimit: numOrNull(customMonthlyLimit),
        customFreeNumbers: numOrNull(customFreeNumbers),
        customVoicePlanPriceInr: numOrNull(customVoicePrice),
        customWhatsappPlanPriceInr: numOrNull(customWaPrice),
        notes,
      });
      setMsg("User plan & custom overrides updated.");
      onSaved();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Failed to save overrides.");
    } finally {
      setBusy(false);
    }
  }

  async function handleKycDecision(action: "verify" | "reject" | "pending") {
    setBusy(true);
    setMsg("");
    setErr("");
    try {
      await adminApi.updateUserKycStatus(detail.organization._id, { action });
      setMsg(
        action === "verify"
          ? "Workspace telecom KYC approved — user can claim/buy Master Pool numbers."
          : action === "reject"
            ? "Workspace telecom KYC marked as rejected."
            : "Workspace telecom KYC reset to pending.",
      );
      onSaved();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Failed to update KYC status.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-[#bfdbfe] bg-[#eff6ff]/60 p-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#2563eb]">
            Workspace Product Plan, Discount &amp; Limit Overrides
          </h3>
          <p className="mt-0.5 text-[11px] text-[#52525b]">
            Grant custom discount %, raise daily calls, adjust custom Voice/WA pricing, or unlock modules for this user.
            {pp?.vobizSubAccount?.subAccountAuthId ? (
              <span className="ml-2 font-mono text-[#1d4ed8]">
                Vobiz SA: {pp.vobizSubAccount.subAccountAuthId} ({pp.vobizSubAccount.kycStatus || "not_started"})
              </span>
            ) : null}
          </p>
        </div>
        {isSuperAdmin ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void saveOverrides()}
            className="rounded-lg bg-[#2563eb] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#1d4ed8] disabled:opacity-50"
          >
            {busy ? "Saving..." : "Save User Plan Overrides"}
          </button>
        ) : null}
      </div>

      {msg ? <p className="mt-2 text-xs font-semibold text-emerald-700">{msg}</p> : null}
      {err ? <p className="mt-2 text-xs font-semibold text-rose-700">{err}</p> : null}

      <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        <label className="grid gap-1">
          <span className="text-[11px] font-semibold text-[#52525b]">Module Access</span>
          <select
            value={selectedModule}
            onChange={(e) => setSelectedModule(e.target.value as "voice" | "whatsapp" | "both")}
            className="h-8 rounded border border-[#eaeaea] bg-white px-2 font-semibold"
          >
            <option value="both">Voice + WhatsApp</option>
            <option value="voice">Voice Only</option>
            <option value="whatsapp">WhatsApp Only</option>
          </select>
        </label>
        <label className="grid gap-1">
          <span className="text-[11px] font-semibold text-[#52525b]">Voice Billing Mode</span>
          <select
            value={voiceBillingMode}
            onChange={(e) => setVoiceBillingMode(e.target.value as "per_minute" | "call_plan")}
            className="h-8 rounded border border-[#eaeaea] bg-white px-2 font-semibold"
          >
            <option value="per_minute">AI Per-Minute</option>
            <option value="call_plan">Per-Call Monthly Plan</option>
          </select>
        </label>
        <label className="grid gap-1">
          <span className="text-[11px] font-semibold text-[#52525b]">Voice Plan Key</span>
          <select
            value={voicePlanKey}
            onChange={(e) => setVoicePlanKey(e.target.value)}
            className="h-8 rounded border border-[#eaeaea] bg-white px-2 font-semibold"
          >
            <option value="">None</option>
            <option value="starter">Starter (1,500 calls/mo)</option>
            <option value="growth">Growth (3,000 calls/mo)</option>
            <option value="business">Business (6,000 calls/mo)</option>
          </select>
        </label>
        <label className="grid gap-1">
          <span className="text-[11px] font-semibold text-[#52525b]">WhatsApp Plan Key</span>
          <select
            value={whatsappPlanKey}
            onChange={(e) => setWhatsappPlanKey(e.target.value)}
            className="h-8 rounded border border-[#eaeaea] bg-white px-2 font-semibold"
          >
            <option value="">None</option>
            <option value="starter">Starter (₹999)</option>
            <option value="growth">Growth (₹1,499)</option>
            <option value="pro">Pro (₹1,999)</option>
          </select>
        </label>

        <label className="grid gap-1">
          <span className="text-[11px] font-semibold text-[#52525b]">Plan Status</span>
          <select
            value={planStatus}
            onChange={(e) => setPlanStatus(e.target.value)}
            className="h-8 rounded border border-[#eaeaea] bg-white px-2 font-semibold"
          >
            <option value="none">None</option>
            <option value="active">Active</option>
            <option value="pending_payment">Pending Payment</option>
            <option value="past_due">Past Due</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </label>
        <label className="grid gap-1">
          <span className="text-[11px] font-semibold text-[#52525b]">Custom Discount (%)</span>
          <input
            type="number"
            min={0}
            max={100}
            value={customDiscount}
            onChange={(e) => setCustomDiscount(e.target.value)}
            placeholder="Use global default"
            className="h-8 rounded border border-[#eaeaea] bg-white px-2 font-semibold"
          />
        </label>
        <label className="grid gap-1">
          <span className="text-[11px] font-semibold text-[#52525b]">Custom Monthly Call Limit</span>
          <input
            type="number"
            min={1}
            value={customMonthlyLimit}
            onChange={(e) => setCustomMonthlyLimit(e.target.value)}
            placeholder="Use plan default"
            className="h-8 rounded border border-[#eaeaea] bg-white px-2 font-semibold"
          />
        </label>
        <label className="grid gap-1">
          <span className="text-[11px] font-semibold text-[#52525b]">Custom Free Numbers Quota</span>
          <input
            type="number"
            min={0}
            value={customFreeNumbers}
            onChange={(e) => setCustomFreeNumbers(e.target.value)}
            placeholder={`Claimed: ${pp?.freeNumbersClaimed ?? 0}`}
            className="h-8 rounded border border-[#eaeaea] bg-white px-2 font-semibold"
          />
        </label>

        <label className="grid gap-1">
          <span className="text-[11px] font-semibold text-[#52525b]">Custom Voice Plan Price (₹)</span>
          <input
            type="number"
            min={0}
            value={customVoicePrice}
            onChange={(e) => setCustomVoicePrice(e.target.value)}
            placeholder="Use global default"
            className="h-8 rounded border border-[#eaeaea] bg-white px-2 font-semibold"
          />
        </label>
        <label className="grid gap-1">
          <span className="text-[11px] font-semibold text-[#52525b]">Custom WhatsApp Price (₹)</span>
          <input
            type="number"
            min={0}
            value={customWaPrice}
            onChange={(e) => setCustomWaPrice(e.target.value)}
            placeholder="Use global default"
            className="h-8 rounded border border-[#eaeaea] bg-white px-2 font-semibold"
          />
        </label>
        <label className="grid gap-1 sm:col-span-2">
          <span className="text-[11px] font-semibold text-[#52525b]">Override Note (internal)</span>
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g., VIP custom enterprise rate..."
            className="h-8 rounded border border-[#eaeaea] bg-white px-2"
          />
        </label>
      </div>

      {/* Business Telecom KYC Review (Normal Master & Partner Account) */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#dbeafe] bg-white px-3 py-2.5">
        <div className="space-y-0.5 text-[11px] text-[#52525b]">
          <div className="flex flex-wrap items-center gap-2">
            <strong className="text-[#171717]">Business Telecom KYC:</strong>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                pp?.vobizSubAccount?.kycStatus === "verified" && !pp?.vobizSubAccount?.kycCallsBlocked
                  ? "bg-emerald-50 text-emerald-700"
                  : pp?.vobizSubAccount?.kycStatus === "failed"
                    ? "bg-rose-50 text-rose-700"
                    : "bg-amber-50 text-amber-800"
              }`}
            >
              {pp?.vobizSubAccount?.kycStatus === "verified" && !pp?.vobizSubAccount?.kycCallsBlocked
                ? "verified"
                : pp?.vobizSubAccount?.kycStatus || "not_started"}
            </span>
            {pp?.vobizSubAccount?.businessType ? (
              <span className="capitalize">({pp.vobizSubAccount.businessType.replaceAll("_", " ")})</span>
            ) : null}
          </div>
          <p className="text-[11px] text-[#71717a]">
            PAN: <strong className="font-mono text-[#171717]">{pp?.vobizSubAccount?.panMasked || "—"}</strong>
            {pp?.vobizSubAccount?.panVerifiedName ? ` (${pp.vobizSubAccount.panVerifiedName})` : ""} ·{" "}
            GSTIN: <strong className="font-mono text-[#171717]">{detail.organization.billingProfile?.gstin || pp?.vobizSubAccount?.gstMasked || "—"}</strong>
          </p>
        </div>
        {isSuperAdmin ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {pp?.vobizSubAccount?.kycStatus !== "verified" || pp?.vobizSubAccount?.kycCallsBlocked ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleKycDecision("verify")}
                className="rounded-md bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                Approve KYC
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleKycDecision("pending")}
                className="rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
              >
                Set Pending
              </button>
            )}
            {pp?.vobizSubAccount?.kycStatus !== "failed" ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleKycDecision("reject")}
                className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
              >
                Reject KYC
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
