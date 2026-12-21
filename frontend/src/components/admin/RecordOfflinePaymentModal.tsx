"use client";

import { useEffect, useState, type FormEvent } from "react";
import { adminApi, formatMoneyMajor, type AdminInvoiceRecord, type AdminUserRow } from "@/lib/adminApi";

export function RecordOfflinePaymentModal({
  open,
  initialOrg,
  onClose,
  onSuccess,
}: {
  open: boolean;
  initialOrg?: { _id: string; name: string; gstin?: string } | null;
  onClose: () => void;
  onSuccess: (result: {
    orgId: string;
    orgName: string;
    invoice: AdminInvoiceRecord;
    balanceAfterCredits: number;
    walletCurrency: string;
  }) => void;
}) {
  const [userSearch, setUserSearch] = useState("");
  const [userChoices, setUserChoices] = useState<AdminUserRow[]>([]);
  const [selectedOrg, setSelectedOrg] = useState<{ _id: string; name: string; gstin?: string } | null>(
    initialOrg ?? null,
  );

  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<"INR" | "USD">("INR");
  const [taxMode, setTaxMode] = useState<"inclusive" | "exclusive">("inclusive");
  const [gstPercent, setGstPercent] = useState("18");
  const [method, setMethod] = useState("NEFT");
  const [reference, setReference] = useState("");
  const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState("");
  const [notifyUser, setNotifyUser] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || initialOrg) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void adminApi
        .users({ page: 1, limit: 25, q: userSearch })
        .then((res) => {
          if (active) {
            setUserChoices(res.users.filter((u) => u.accountType !== "wl_customer"));
          }
        })
        .catch(() => {
          // ignore search error
        });
    }, 150);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [initialOrg, open, userSearch]);

  if (!open) return null;

  const targetOrg = initialOrg ?? selectedOrg;
  const amt = Number(amount) || 0;
  const gst = Math.max(0, Math.min(28, Number(gstPercent) || 0));
  const bps = Math.round(gst * 100);
  const enteredMinor = Math.round(amt * 100);
  const subtotalMinor =
    taxMode === "exclusive"
      ? enteredMinor
      : Math.round((enteredMinor * 10_000) / (10_000 + bps));
  const taxMinor =
    taxMode === "exclusive"
      ? Math.round((subtotalMinor * bps) / 10_000)
      : enteredMinor - subtotalMinor;
  const totalMinor = subtotalMinor + taxMinor;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!targetOrg) {
      setError("Please select a customer workspace first.");
      return;
    }
    const parsedAmount = Number(amount);
    const parsedGst = Number(gstPercent);
    if (!Number.isFinite(parsedAmount) || parsedAmount < 1) {
      setError("Enter a valid payment amount (at least 1).");
      return;
    }
    if (!Number.isFinite(parsedGst) || parsedGst < 0 || parsedGst > 28) {
      setError("GST rate must be between 0% and 28%.");
      return;
    }
    if (reference.trim().length < 3) {
      setError("Enter the UTR / UPI / Bank reference number (at least 3 characters).");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const res = await adminApi.recordOfflinePayment(targetOrg._id, {
        amount: parsedAmount,
        currency,
        taxMode,
        gstRatePercent: parsedGst,
        paymentMethod: method,
        referenceNumber: reference.trim(),
        paymentDate: paymentDate || undefined,
        note: note.trim(),
        notifyUser,
      });
      onSuccess({
        orgId: targetOrg._id,
        orgName: targetOrg.name,
        invoice: res.invoice,
        balanceAfterCredits: res.balanceAfterCredits,
        walletCurrency: res.walletCurrency,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record offline payment.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#eaeaea] bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[#eaeaea] pb-3.5">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#2563eb]">
              B2B Offline Payment &amp; Tax Invoice
            </span>
            <h3 className="mt-0.5 text-lg font-extrabold text-[#171717]">
              Record Bank / UPI Payment
            </h3>
            <p className="text-xs text-[#71717a]">
              {targetOrg
                ? <>Adds wallet credits to <strong>{targetOrg.name}</strong> and auto-generates a GST Tax Invoice.</>
                : "Select a customer account, enter NEFT / UPI details, and issue a GST Tax Invoice."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[#71717a] hover:bg-[#f4f4f5]"
          >
            ✕
          </button>
        </div>

        {error ? (
          <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-4 grid gap-3.5">
          {!initialOrg ? (
            <div className="grid gap-2 rounded-xl border border-[#eaeaea] bg-[#fafafa] p-3">
              <label className="grid gap-1 text-xs font-bold text-[#52525b]">
                Select Customer Workspace
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search user name, email, or workspace…"
                  className="h-9 rounded-lg border border-[#eaeaea] bg-white px-3 text-xs outline-none focus:border-[#2563eb]"
                />
              </label>
              <select
                aria-label="Customer workspace"
                required
                value={selectedOrg?._id ?? ""}
                onChange={(e) => {
                  const found = userChoices.find((u) => u._id === e.target.value);
                  setSelectedOrg(
                    found
                      ? { _id: found._id, name: found.name, gstin: found.billingProfile?.gstin }
                      : null,
                  );
                }}
                className="h-9 rounded-lg border border-[#eaeaea] bg-white px-2.5 text-xs font-semibold text-[#171717]"
              >
                <option value="">-- Choose a workspace --</option>
                {userChoices.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.name} ({u.owner?.email || u.slug})
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-xs font-bold text-[#52525b]">
              Payment Method
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="h-9 rounded-lg border border-[#eaeaea] bg-white px-2.5 text-xs font-semibold"
              >
                <option value="NEFT">NEFT</option>
                <option value="UPI">UPI</option>
                <option value="IMPS">IMPS</option>
                <option value="RTGS">RTGS</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Cheque">Cheque</option>
              </select>
            </label>

            <label className="grid gap-1 text-xs font-bold text-[#52525b]">
              UTR / Transaction Ref #
              <input
                required
                minLength={3}
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="e.g. UTR1234567890"
                className="h-9 rounded-lg border border-[#eaeaea] px-3 text-xs outline-none focus:border-[#2563eb]"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="grid gap-1 text-xs font-bold text-[#52525b]">
              Amount
              <input
                required
                min="1"
                step="0.01"
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="11800"
                className="h-9 rounded-lg border border-[#eaeaea] px-3 text-xs outline-none focus:border-[#2563eb]"
              />
            </label>
            <label className="grid gap-1 text-xs font-bold text-[#52525b]">
              Currency
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as "INR" | "USD")}
                className="h-9 rounded-lg border border-[#eaeaea] bg-white px-2.5 text-xs font-semibold"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
              </select>
            </label>
            <label className="grid gap-1 text-xs font-bold text-[#52525b]">
              GST Rate (%)
              <input
                required
                min="0"
                max="28"
                step="0.01"
                type="number"
                value={gstPercent}
                onChange={(e) => setGstPercent(e.target.value)}
                className="h-9 rounded-lg border border-[#eaeaea] px-3 text-xs outline-none focus:border-[#2563eb]"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-xs font-bold text-[#52525b]">
              Tax Calculation Mode
              <select
                value={taxMode}
                onChange={(e) => setTaxMode(e.target.value as "inclusive" | "exclusive")}
                className="h-9 rounded-lg border border-[#eaeaea] bg-white px-2.5 text-xs font-semibold"
              >
                <option value="inclusive">GST Inclusive (Amount = Total Paid)</option>
                <option value="exclusive">GST Exclusive (Amount = Credits + GST)</option>
              </select>
            </label>
            <label className="grid gap-1 text-xs font-bold text-[#52525b]">
              Payment Date
              <input
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="h-9 rounded-lg border border-[#eaeaea] px-2.5 text-xs"
              />
            </label>
          </div>

          <div className="rounded-xl border border-[#bfdbfe] bg-[#eff6ff] p-3.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#52525b]">Credits added to wallet (Taxable Value):</span>
              <strong className="text-sm font-extrabold text-[#2563eb]">
                {formatMoneyMajor(subtotalMinor / 100, currency)}
              </strong>
            </div>
            <div className="mt-1 flex items-center justify-between">
              <span className="text-[#52525b]">GST ({gst}%):</span>
              <strong className="text-[#171717]">{formatMoneyMajor(taxMinor / 100, currency)}</strong>
            </div>
            <div className="mt-1.5 flex items-center justify-between border-t border-[#dbeafe] pt-1.5">
              <span className="font-bold text-[#171717]">Total Paid on GST Invoice:</span>
              <strong className="text-sm font-extrabold text-[#171717]">
                {formatMoneyMajor(totalMinor / 100, currency)}
              </strong>
            </div>
            {targetOrg ? (
              <p className="mt-1.5 text-[11px] text-[#71717a]">
                Customer GSTIN on invoice:{" "}
                <strong>{targetOrg.gstin || "None (B2C invoice)"}</strong>
              </p>
            ) : null}
          </div>

          <label className="grid gap-1 text-xs font-bold text-[#52525b]">
            Note (optional)
            <input
              type="text"
              maxLength={240}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. HDFC Bank NEFT received"
              className="h-9 rounded-lg border border-[#eaeaea] px-3 text-xs outline-none focus:border-[#2563eb]"
            />
          </label>

          <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#52525b]">
            <input
              type="checkbox"
              checked={notifyUser}
              onChange={(e) => setNotifyUser(e.target.checked)}
              className="size-4 accent-[#2563eb]"
            />
            <span>Send payment confirmation &amp; GST invoice notice email to owner</span>
          </label>

          <div className="mt-1 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg border border-[#eaeaea] px-4 text-xs font-semibold text-[#52525b]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-9 rounded-lg bg-[#2563eb] px-4 text-xs font-bold text-white hover:bg-[#1d4ed8] disabled:opacity-50"
            >
              {submitting ? "Recording…" : "Record Payment & Issue Invoice"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
