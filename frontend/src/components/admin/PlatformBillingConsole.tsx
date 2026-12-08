"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { API_URL } from "@/lib/apiBase";
import { getAuthHeaders, getSession, validateStoredSession } from "@/lib/auth";

type Invoice = {
  _id: string;
  invoiceNumber: string;
  status: string;
  description: string;
  amountDue: number;
  amountPaid: number;
  currency: string;
  createdAt: string;
  razorpayPaymentId?: string;
};

type PlanItem = {
  id: string;
  kind: "calling" | "whatsapp";
  name: string;
  tagline: string;
  priceInr: number;
  totalPayableInr: number;
  dailyCallLimit?: number | null;
  includedCalls?: number | null;
};

type AccountSubscription = {
  plan?: string;
  billingMode?: "default" | "per_minute" | "per_call";
  status?: string;
  dailyCallLimit?: number | null;
  customPerMinuteInr?: number | null;
  whatsappPlan?: string;
  whatsappPlanStatus?: string;
  currentPeriodEnd?: string;
  adminNotes?: string;
};

type AccountWallet = {
  balanceCredits: number;
  currency: string;
  lastPaymentStatus: string;
  remainingCalls?: number;
  totalPurchasedCalls?: number;
  connectedCallsUsed?: number;
};

type CallAllowance = {
  billingMode: string;
  plan: string;
  usesDailyCeiling: boolean;
  dailyCallLimit: number | null;
  dailyConnectedCalls: number;
  dailyRemaining: number | null;
  monthlyConnectedCalls: number;
  totalConnectedCalls: number;
  remainingCalls: number;
  totalPurchasedCalls: number;
  connectedCallsUsed: number;
  exhausted: boolean;
};

type Account = {
  _id: string;
  name: string;
  slug: string;
  referralCode?: string;
  billingProfile?: {
    address?: string;
    phone?: string;
    country?: string;
    state?: string;
    postalCode?: string;
    gstin?: string;
  };
  owner?: { name: string; email: string } | null;
  wallet?: AccountWallet | null;
  subscription?: AccountSubscription | null;
  invoiceCount: number;
  lastInvoice?: Invoice | null;
};

type Detail = {
  organization: Account;
  owner: Account["owner"];
  wallet: AccountWallet | null;
  subscription: AccountSubscription | null;
  callAllowance: CallAllowance;
  callingPlans: PlanItem[];
  whatsappPlans: PlanItem[];
  invoices: Invoice[];
  transactions: Array<{
    _id: string;
    description: string;
    amountCredits: number;
    currency: string;
    razorpayPaymentId?: string;
    createdAt: string;
  }>;
};

type MasterVobizConfig = {
  configured: boolean;
  authId: string;
  defaultNumberPriceInr: number;
  hasSipCredentials: boolean;
  source: "database" | "env" | "unconfigured";
};

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}/api/platform/billing${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...getAuthHeaders(),
      ...(init?.headers ?? {}),
    },
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(data?.message || "Could not load billing data.");
  }
  return response.json() as Promise<T>;
}

function money(minor: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency: currency || "INR" }).format(minor / 100);
  } catch {
    return `${currency} ${(minor / 100).toFixed(2)}`;
  }
}

function modeBadge(mode?: string) {
  if (mode === "per_call") return { label: "Per-Call", classes: "bg-indigo-50 text-indigo-700 border-indigo-200" };
  if (mode === "per_minute") return { label: "Per-Minute", classes: "bg-teal-50 text-teal-700 border-teal-200" };
  return { label: "Default", classes: "bg-slate-100 text-slate-700 border-slate-200" };
}

export function CustomerPlansAdminPanel({ embedded = false }: { embedded?: boolean }) {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(embedded);
  const [loading, setLoading] = useState(!embedded);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<{
    accounts: Account[];
    total: number;
    limit: number;
    callingPlans?: PlanItem[];
    whatsappPlans?: PlanItem[];
  } | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);

  // Credit grant form
  const [granting, setGranting] = useState(false);
  const [creditAmount, setCreditAmount] = useState("");
  const [creditCurrency, setCreditCurrency] = useState<"INR" | "USD">("INR");
  const [creditMode, setCreditMode] = useState<"set" | "add">("set");
  const [creditReason, setCreditReason] = useState("Admin manual credit assignment");

  // Plan & billing mode form
  const [savingPlan, setSavingPlan] = useState(false);
  const [planBillingMode, setPlanBillingMode] = useState<"default" | "per_minute" | "per_call">("default");
  const [planId, setPlanId] = useState("free");
  const [planDailyLimit, setPlanDailyLimit] = useState("");
  const [planPerMinuteInr, setPlanPerMinuteInr] = useState("");
  const [planWhatsapp, setPlanWhatsapp] = useState("");
  const [planCallsMode, setPlanCallsMode] = useState<"none" | "add" | "set">("none");
  const [planCallsAmount, setPlanCallsAmount] = useState("");
  const [planNotes, setPlanNotes] = useState("");

  // Master Vobiz settings
  const [showMasterVobiz, setShowMasterVobiz] = useState(false);
  const [masterVobiz, setMasterVobiz] = useState<MasterVobizConfig | null>(null);
  const [vobizAuthId, setVobizAuthId] = useState("");
  const [vobizAuthToken, setVobizAuthToken] = useState("");
  const [vobizNumberPriceInr, setVobizNumberPriceInr] = useState("0");
  const [savingVobiz, setSavingVobiz] = useState(false);

  useEffect(() => {
    if (embedded) return;
    if (!getSession()) {
      router.replace("/login?next=/admin");
      return;
    }
    void validateStoredSession({ force: true })
      .then((session) => {
        setAuthorized(session?.platformRole === "super_admin");
        setLoading(false);
      })
      .catch((caught) => {
        setError(caught instanceof Error ? caught.message : "Could not verify access.");
        setLoading(false);
      });
  }, [embedded, router]);

  useEffect(() => {
    if (!authorized) return;
    let active = true;
    void api<{ accounts: Account[]; total: number; limit: number; callingPlans?: PlanItem[]; whatsappPlans?: PlanItem[] }>(
      `/accounts?page=${page}&q=${encodeURIComponent(search)}`,
    )
      .then((data) => {
        if (active) {
          setResult(data);
          setError("");
        }
      })
      .catch((caught) => {
        if (active) setError(caught instanceof Error ? caught.message : "Could not load accounts.");
      });
    void api<MasterVobizConfig>("/vobiz-master")
      .then((cfg) => {
        if (!active) return;
        setMasterVobiz(cfg);
        setVobizAuthId(cfg.authId || "");
        setVobizNumberPriceInr(String(cfg.defaultNumberPriceInr ?? 0));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [authorized, page, search]);

  function hydratePlanForm(loaded: Detail) {
    const sub = loaded.subscription;
    setPlanBillingMode(sub?.billingMode ?? "default");
    setPlanId(sub?.plan ?? "free");
    setPlanDailyLimit(sub?.dailyCallLimit != null ? String(sub.dailyCallLimit) : "");
    setPlanPerMinuteInr(sub?.customPerMinuteInr != null ? String(sub.customPerMinuteInr) : "");
    setPlanWhatsapp(sub?.whatsappPlan ?? "");
    setPlanCallsMode("none");
    setPlanCallsAmount("");
    setPlanNotes(sub?.adminNotes ?? "");
  }

  async function selectAccount(id: string) {
    setError("");
    setNotice("");
    try {
      const loaded = await api<Detail>(`/accounts/${encodeURIComponent(id)}`);
      setDetail(loaded);
      hydratePlanForm(loaded);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load account.");
    }
  }

  async function savePlanSettings() {
    if (!detail) return;
    setSavingPlan(true);
    setError("");
    setNotice("");
    try {
      await api(`/accounts/${encodeURIComponent(detail.organization._id)}/plan`, {
        method: "PUT",
        body: JSON.stringify({
          billingMode: planBillingMode,
          plan: planId,
          dailyCallLimit: planDailyLimit.trim() === "" ? null : Number(planDailyLimit),
          customPerMinuteInr: planPerMinuteInr.trim() === "" ? null : Number(planPerMinuteInr),
          whatsappPlan: planWhatsapp,
          callsMode: planCallsMode,
          callsAmount: planCallsMode === "none" ? undefined : Number(planCallsAmount || 0),
          adminNotes: planNotes,
        }),
      });
      await selectAccount(detail.organization._id);
      const refreshed = await api<{ accounts: Account[]; total: number; limit: number }>(
        `/accounts?page=${page}&q=${encodeURIComponent(search)}`,
      );
      setResult(refreshed);
      setNotice("Customer plan and billing mode updated.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not update customer plan.");
    } finally {
      setSavingPlan(false);
    }
  }

  async function saveMasterVobiz(event: FormEvent) {
    event.preventDefault();
    setSavingVobiz(true);
    setError("");
    setNotice("");
    try {
      const saved = await api<MasterVobizConfig>("/vobiz-master", {
        method: "PUT",
        body: JSON.stringify({
          authId: vobizAuthId.trim(),
          ...(vobizAuthToken.trim() ? { authToken: vobizAuthToken.trim() } : {}),
          defaultNumberPriceInr: Number(vobizNumberPriceInr || 0),
        }),
      });
      setMasterVobiz(saved);
      setVobizAuthToken("");
      setNotice("Master Vobiz credentials saved.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save Master Vobiz settings.");
    } finally {
      setSavingVobiz(false);
    }
  }

  async function grantCredits() {
    if (!detail) return;
    const amountCredits = Number(creditAmount);
    if (!Number.isFinite(amountCredits) || amountCredits <= 0) {
      setError("Enter a credit amount greater than zero.");
      return;
    }
    const reason = creditReason.trim();
    if (reason.length < 4) {
      setError("Please enter a reason (at least 4 characters).");
      return;
    }
    setGranting(true);
    setError("");
    setNotice("");
    try {
      await api(`/accounts/${encodeURIComponent(detail.organization._id)}/credits`, {
        method: "POST",
        body: JSON.stringify({ amountCredits, currency: creditCurrency, mode: creditMode, reason }),
      });
      setCreditAmount("");
      await selectAccount(detail.organization._id);
      const refreshed = await api<{ accounts: Account[]; total: number; limit: number }>(
        `/accounts?page=${page}&q=${encodeURIComponent(search)}`,
      );
      setResult(refreshed);
      setNotice("Wallet credits updated.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not assign credits.");
    } finally {
      setGranting(false);
    }
  }

  async function openInvoice(invoiceId: string) {
    if (!detail) return;
    try {
      const response = await fetch(
        `${API_URL}/api/platform/billing/accounts/${encodeURIComponent(detail.organization._id)}/invoices/${encodeURIComponent(invoiceId)}`,
        { credentials: "include", headers: getAuthHeaders() },
      );
      if (!response.ok) throw new Error("Could not open invoice.");
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = `invoice-${invoiceId}.html`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not open invoice.");
    }
  }

  if (loading) return <main className="grid min-h-screen place-items-center text-slate-600">Checking platform access…</main>;
  if (!authorized) {
    return (
      <main className="grid min-h-screen place-items-center p-6">
        <div className="rounded-2xl border border-slate-200 p-8 text-center">
          <h1 className="text-xl font-bold">Platform access required</h1>
          <p className="mt-2 text-sm text-slate-600">A verified super admin account with two factor authentication is required.</p>
          <Link className="mt-4 block text-teal-700 underline" href="/dashboard/agents">Return to dashboard</Link>
        </div>
      </main>
    );
  }

  const content = (
    <div className={embedded ? "mx-auto max-w-[1720px] px-4 py-6 sm:px-6 lg:py-8" : "mx-auto max-w-7xl"}>
      <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#118778]">Direct customer operations</p>
          <h1 className="mt-2 text-3xl font-bold tracking-[-0.03em] text-[#11241f]">Accounts, Plans &amp; Billing</h1>
          <p className="mt-2 text-sm text-[#687974]">
            Assign customer plans (Per-Call vs. Per-Minute), manage connected-call quotas, wallet credits, and Master Vobiz numbers.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <button
            className="rounded-lg border border-[#d7e0dd] bg-white px-3.5 py-2 text-xs font-semibold text-[#344b45] hover:bg-[#f8faf9]"
            onClick={() => setShowMasterVobiz((prev) => !prev)}
            type="button"
          >
            {masterVobiz?.configured ? "Master Vobiz: Connected" : "Configure Master Vobiz"}
          </button>
          {!embedded ? (
            <>
              <Link className="text-[#118778] underline" href="/platform-admin/white-label">White label accounts</Link>
              <Link className="text-[#118778] underline" href="/dashboard/agents">Dashboard</Link>
            </>
          ) : null}
        </div>
      </header>

        {error && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
        {notice && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}

        {showMasterVobiz ? (
          <form className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" onSubmit={saveMasterVobiz}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold">Master Vobiz Account</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Allows any logged-in user to browse and buy Vobiz numbers directly using their prepaid wallet without their own Vobiz credentials.
                </p>
              </div>
              <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${masterVobiz?.configured ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
                {masterVobiz?.configured ? `Active (${masterVobiz.source})` : "Not configured"}
              </span>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <label className="grid gap-1 text-xs font-semibold text-slate-700">
                Master Auth ID
                <input
                  className="h-9 rounded-lg border border-slate-200 px-3 text-xs"
                  placeholder="MA_..."
                  required
                  value={vobizAuthId}
                  onChange={(e) => setVobizAuthId(e.target.value)}
                />
              </label>
              <label className="grid gap-1 text-xs font-semibold text-slate-700">
                Master Auth Token {masterVobiz?.configured ? "(leave blank to keep existing)" : ""}
                <input
                  className="h-9 rounded-lg border border-slate-200 px-3 text-xs"
                  placeholder="Enter Auth Token"
                  type="password"
                  value={vobizAuthToken}
                  onChange={(e) => setVobizAuthToken(e.target.value)}
                />
              </label>
              <label className="grid gap-1 text-xs font-semibold text-slate-700">
                Minimum / Fallback Number Price (INR)
                <input
                  className="h-9 rounded-lg border border-slate-200 px-3 text-xs"
                  min="0"
                  step="1"
                  type="number"
                  value={vobizNumberPriceInr}
                  onChange={(e) => setVobizNumberPriceInr(e.target.value)}
                />
              </label>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button className="h-9 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-700" onClick={() => setShowMasterVobiz(false)} type="button">Close</button>
              <button className="h-9 rounded-lg bg-teal-700 px-4 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50" disabled={savingVobiz} type="submit">
                {savingVobiz ? "Verifying & saving…" : "Save Master Vobiz"}
              </button>
            </div>
          </form>
        ) : null}

        <form
          className="mb-5 flex gap-2"
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            setPage(1);
            setSearch(query.trim());
            setDetail(null);
          }}
        >
          <input
            aria-label="Search accounts"
            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search company, workspace or owner email"
            value={query}
          />
          <button className="rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white">Search</button>
        </form>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,0.95fr)_minmax(380px,1.05fr)]">
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 p-5">
              <h2 className="font-bold">Customer accounts <span className="text-sm font-normal text-slate-500">({result?.total ?? 0})</span></h2>
            </div>
            <div className="divide-y divide-slate-100">
              {result?.accounts.map((account) => {
                const badge = modeBadge(account.subscription?.billingMode);
                return (
                  <button
                    className={`w-full p-5 text-left hover:bg-teal-50 ${detail?.organization._id === account._id ? "bg-teal-50" : ""}`}
                    key={account._id}
                    onClick={() => void selectAccount(account._id)}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold">{account.name}</h3>
                          <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badge.classes}`}>{badge.label}</span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">{account.owner?.email || account.slug}</p>
                      </div>
                      <span className="text-xs text-slate-500">{account.invoiceCount} invoices</span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-600">
                      <span>Plan: <strong>{account.subscription?.plan || "free"}</strong></span>
                      <span>Calls left: <strong>{account.wallet?.remainingCalls ?? 0}</strong></span>
                      <span>Wallet: {account.wallet?.balanceCredits?.toFixed(2) ?? "—"} {account.wallet?.currency ?? "INR"}</span>
                    </div>
                  </button>
                );
              })}
              {result?.accounts.length === 0 && <p className="p-8 text-center text-sm text-slate-500">No matching accounts.</p>}
            </div>
            <div className="flex items-center justify-between border-t border-slate-200 p-4 text-sm">
              <button className="text-teal-700 disabled:text-slate-300" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
              <span>Page {page}</span>
              <button className="text-teal-700 disabled:text-slate-300" disabled={!result || page * result.limit >= result.total} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            {detail ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold">{detail.organization.name}</h2>
                    <p className="mt-1 text-sm text-slate-500">{detail.owner?.name} · {detail.owner?.email}</p>
                  </div>
                  <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${modeBadge(detail.subscription?.billingMode).classes}`}>
                    Mode: {modeBadge(detail.subscription?.billingMode).label}
                  </span>
                </div>

                {/* Connected Call Usage Snapshot */}
                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                  <div>
                    <span className="text-slate-500">Connected today</span>
                    <p className="mt-0.5 text-base font-bold text-slate-900">
                      {detail.callAllowance.dailyConnectedCalls}
                      {detail.callAllowance.dailyCallLimit ? ` / ${detail.callAllowance.dailyCallLimit}` : ""}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">Total connected</span>
                    <p className="mt-0.5 text-base font-bold text-slate-900">{detail.callAllowance.totalConnectedCalls}</p>
                  </div>
                  <div>
                    <span className="text-slate-500">Remaining call pack</span>
                    <p className="mt-0.5 text-base font-bold text-slate-900">{detail.callAllowance.remainingCalls.toLocaleString("en-IN")}</p>
                  </div>
                </div>

                {/* Plan & Billing Mode Assignment */}
                <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 text-sm">
                  <h3 className="font-bold text-slate-900">Plan &amp; Billing Mode Control</h3>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Set customer dashboard to <strong>Per-Call</strong> (plans &amp; connected calls) or <strong>Per-Minute</strong> (sales-negotiated minute rate).
                  </p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <label className="grid gap-1 text-xs font-semibold text-slate-700">
                      Billing Mode
                      <select
                        className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                        value={planBillingMode}
                        onChange={(e) => setPlanBillingMode(e.target.value as "default" | "per_minute" | "per_call")}
                      >
                        <option value="default">Default (Existing Pay-as-you-go)</option>
                        <option value="per_call">Per-Call (Plan + Connected Calls)</option>
                        <option value="per_minute">Per-Minute (Sales Negotiated)</option>
                      </select>
                    </label>
                    <label className="grid gap-1 text-xs font-semibold text-slate-700">
                      AI Calling Plan
                      <select
                        className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                        value={planId}
                        onChange={(e) => setPlanId(e.target.value)}
                      >
                        <option value="free">Pay as you go</option>
                        <option value="calling_starter">Starter (20–50 calls/day · ₹4,000)</option>
                        <option value="calling_growth">Growth (51–100 calls/day · ₹7,000)</option>
                        <option value="calling_business">Business (101–200 calls/day · ₹13,000)</option>
                        <option value="calling_pack_1500">1,500 Connected Calls Pack (₹6,000)</option>
                        <option value="calling_custom">Custom Enterprise</option>
                      </select>
                    </label>
                    <label className="grid gap-1 text-xs font-semibold text-slate-700">
                      Daily Call Ceiling Override (optional)
                      <input
                        className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs"
                        min="0"
                        placeholder="e.g. 50, 100, 200"
                        type="number"
                        value={planDailyLimit}
                        onChange={(e) => setPlanDailyLimit(e.target.value)}
                      />
                    </label>
                    <label className="grid gap-1 text-xs font-semibold text-slate-700">
                      Negotiated Per-Minute Rate (₹/min, optional)
                      <input
                        className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs"
                        min="0"
                        placeholder="Leave blank for standard rate"
                        step="0.01"
                        type="number"
                        value={planPerMinuteInr}
                        onChange={(e) => setPlanPerMinuteInr(e.target.value)}
                      />
                    </label>
                    <label className="grid gap-1 text-xs font-semibold text-slate-700">
                      WhatsApp Automation Plan
                      <select
                        className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                        value={planWhatsapp}
                        onChange={(e) => setPlanWhatsapp(e.target.value)}
                      >
                        <option value="">None</option>
                        <option value="wa_starter">WhatsApp Starter (₹999/mo)</option>
                        <option value="wa_growth">WhatsApp Growth (₹1,499/mo)</option>
                        <option value="wa_pro">WhatsApp Pro (₹1,999/mo)</option>
                      </select>
                    </label>
                    <div className="grid grid-cols-[100px_1fr] gap-2">
                      <label className="grid gap-1 text-xs font-semibold text-slate-700">
                        Call Credits
                        <select
                          className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs"
                          value={planCallsMode}
                          onChange={(e) => setPlanCallsMode(e.target.value as "none" | "add" | "set")}
                        >
                          <option value="none">Keep</option>
                          <option value="add">Add +</option>
                          <option value="set">Set exact</option>
                        </select>
                      </label>
                      <label className="grid gap-1 text-xs font-semibold text-slate-700">
                        Calls Count
                        <input
                          className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs disabled:bg-slate-100"
                          disabled={planCallsMode === "none"}
                          min="0"
                          placeholder="e.g. 1500"
                          type="number"
                          value={planCallsAmount}
                          onChange={(e) => setPlanCallsAmount(e.target.value)}
                        />
                      </label>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                    <input
                      aria-label="Admin notes"
                      className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-xs"
                      placeholder="Sales / onboarding notes (optional)"
                      value={planNotes}
                      onChange={(e) => setPlanNotes(e.target.value)}
                    />
                    <button
                      className="h-9 rounded-lg bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                      disabled={savingPlan}
                      onClick={() => void savePlanSettings()}
                      type="button"
                    >
                      {savingPlan ? "Saving plan…" : "Save plan & mode"}
                    </button>
                  </div>
                </div>

                {/* Wallet Credits */}
                <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <span className="text-slate-500">Wallet balance: </span>
                      <strong className="text-slate-900">
                        {detail.wallet?.balanceCredits?.toFixed(2) ?? "0.00"} {detail.wallet?.currency ?? "INR"}
                      </strong>
                    </span>
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-[100px_100px_110px_1fr_auto]">
                    <select
                      aria-label="Credit mode"
                      className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium"
                      value={creditMode}
                      onChange={(event) => setCreditMode(event.target.value as "set" | "add")}
                    >
                      <option value="set">Set exact</option>
                      <option value="add">Add</option>
                    </select>
                    <select
                      aria-label="Credit currency"
                      className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium"
                      value={creditCurrency}
                      onChange={(event) => setCreditCurrency(event.target.value as "INR" | "USD")}
                    >
                      <option value="INR">INR (₹)</option>
                      <option value="USD">USD ($)</option>
                    </select>
                    <input
                      aria-label="Credit amount"
                      className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs"
                      min="0.01"
                      placeholder="Amount"
                      step="0.01"
                      type="number"
                      value={creditAmount}
                      onChange={(event) => setCreditAmount(event.target.value)}
                    />
                    <input
                      aria-label="Credit reason"
                      className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs"
                      placeholder="Reason"
                      value={creditReason}
                      onChange={(event) => setCreditReason(event.target.value)}
                    />
                    <button
                      className="h-9 rounded-lg bg-teal-700 px-4 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                      disabled={granting}
                      onClick={() => void grantCredits()}
                      type="button"
                    >
                      {granting ? "Assigning…" : "Assign credits"}
                    </button>
                  </div>
                </div>

                <div className="mt-5 rounded-xl bg-slate-50 p-4 text-sm">
                  <h3 className="font-semibold">Billing details</h3>
                  <p className="mt-2 whitespace-pre-wrap text-slate-600">
                    {[
                      detail.organization.billingProfile?.address,
                      detail.organization.billingProfile?.state,
                      detail.organization.billingProfile?.postalCode,
                      detail.organization.billingProfile?.country,
                    ].filter(Boolean).join(", ") || "No billing address saved"}
                  </p>
                  <p className="mt-2 text-slate-600">Phone: {detail.organization.billingProfile?.phone || "—"}</p>
                  <p className="mt-1 text-slate-600">GSTIN: {detail.organization.billingProfile?.gstin || "—"}</p>
                </div>

                <h3 className="mt-6 font-bold">Invoices</h3>
                <div className="mt-2 max-h-80 divide-y divide-slate-100 overflow-auto">
                  {detail.invoices.map((invoice) => (
                    <div className="flex items-center justify-between gap-3 py-3 text-sm" key={invoice._id}>
                      <div>
                        <p className="font-semibold">{invoice.invoiceNumber || invoice._id}</p>
                        <p className="text-xs text-slate-500">
                          {new Date(invoice.createdAt).toLocaleDateString()} · {invoice.status} · {money(invoice.amountPaid || invoice.amountDue, invoice.currency.toUpperCase())}
                        </p>
                      </div>
                      <button className="text-xs font-semibold text-teal-700 underline" onClick={() => void openInvoice(invoice._id)}>
                        Download invoice
                      </button>
                    </div>
                  ))}
                  {detail.invoices.length === 0 && <p className="py-4 text-sm text-slate-500">No invoices yet. Invoices are created after verified payments.</p>}
                </div>

                <h3 className="mt-6 font-bold">Payment &amp; plan ledger</h3>
                <div className="mt-2 max-h-60 divide-y divide-slate-100 overflow-auto">
                  {detail.transactions.map((transaction) => (
                    <div className="py-3 text-xs" key={transaction._id}>
                      <p className="font-semibold">{transaction.description}</p>
                      <p className="mt-1 text-slate-500">
                        {new Date(transaction.createdAt).toLocaleString()} · {transaction.amountCredits} {transaction.currency} · {transaction.razorpayPaymentId || "Internal"}
                      </p>
                    </div>
                  ))}
                  {detail.transactions.length === 0 && <p className="py-4 text-sm text-slate-500">No payment transactions yet.</p>}
                </div>
              </>
            ) : (
              <div className="grid min-h-80 place-items-center text-center text-sm text-slate-500">
                Select an account to configure its plan, billing mode, connected calls, and payments.
              </div>
            )}
          </section>
        </div>
      </div>
  );

  if (embedded) return content;
  return <main className="min-h-screen bg-[#f4f7f6] p-5 text-[#14231f] md:p-10">{content}</main>;
}

export function PlatformBillingConsole() {
  return <CustomerPlansAdminPanel />;
}
