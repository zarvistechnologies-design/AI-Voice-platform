"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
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
  includedConcurrency?: number;
};

type AccountSubscription = {
  plan?: string;
  billingMode?: "default" | "per_minute" | "per_call";
  status?: string;
  dailyCallLimit?: number | null;
  concurrentCallLimit?: number | null;
  activeCallSlots?: number;
  customPerMinuteInr?: number | null;
  whatsappPlan?: string;
  whatsappPlanStatus?: string;
  currentPeriodEnd?: string;
  adminNotes?: string;
  assignedByAdmin?: boolean;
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
  blocked?: boolean;
  blockReason?: string;
};

type CallStats = {
  callsTotal: number;
  connectedCallsTotal: number;
  unansweredTotal: number;
  callsToday: number;
  connectedCallsToday: number;
  callsThisMonth: number;
  connectedCallsThisMonth: number;
  totalDurationSeconds?: number;
  lastCallAt?: string | null;
};

type PlatformOverview = {
  totalAccounts: number;
  perCallAccounts: number;
  perMinuteAccounts: number;
  defaultAccounts: number;
  activeWhatsappSubs: number;
  totalPhoneNumbers: number;
  totalConcurrencySlots: number;
  callsTotal: number;
  connectedCallsTotal: number;
  callsToday: number;
  connectedCallsToday: number;
  callsThisMonth: number;
  connectedCallsThisMonth: number;
  paidInvoicesCount: number;
  totalRevenueInrMinor: number;
  masterVobizConfigured: boolean;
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
  callStats?: CallStats;
  phoneNumberCount?: number;
  invoiceCount: number;
  lastInvoice?: Invoice | null;
};

type PhoneNumberItem = {
  _id: string;
  number: string;
  label: string;
  direction: string;
  region: string;
  provider: string;
  vobizSource?: "" | "byo" | "master";
  status: string;
  billingStatus?: "active" | "grace_period";
  graceEndsAt?: string | null;
  setupFee?: number;
  monthlyFee?: number;
  currency?: string;
  createdAt: string;
};

type CallRecordItem = {
  _id: string;
  callSid: string;
  direction: "web" | "inbound" | "outbound";
  status: string;
  connected?: boolean;
  callCreditDeducted?: boolean;
  durationSeconds?: number;
  callerNumber?: string;
  calledNumber?: string;
  endReason?: string;
  startedAt?: string | null;
  endedAt?: string | null;
  createdAt: string;
  provider?: string;
  model?: string;
};

type ConcurrencyCapacity = {
  limit: number | null;
  reserved: number;
  legacyOpen: number;
  available: number | null;
  subscriptionStatus: string;
};

type Detail = {
  organization: Account;
  owner: Account["owner"];
  wallet: AccountWallet | null;
  inrPerUsd?: number;
  subscription: AccountSubscription | null;
  callAllowance: CallAllowance;
  concurrencyCapacity?: ConcurrencyCapacity;
  callingPlans: PlanItem[];
  whatsappPlans: PlanItem[];
  phoneNumbers?: PhoneNumberItem[];
  recentCalls?: CallRecordItem[];
  callStats?: CallStats;
  invoices: Invoice[];
  transactions: Array<{
    _id: string;
    type?: string;
    category?: string;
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

type ModeFilter = "all" | "per_call" | "per_minute" | "default" | "whatsapp" | "exhausted";
type DetailTab = "controls" | "calls" | "numbers" | "ledger";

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

function money(minor: number, currency = "INR") {
  try {
    return new Intl.NumberFormat("en-IN", { style: "currency", currency: currency || "INR" }).format(minor / 100);
  } catch {
    return `${currency} ${(minor / 100).toFixed(2)}`;
  }
}

function formatDuration(seconds = 0) {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return m > 0 ? `${m}m ${rem}s` : `${rem}s`;
}

function modeBadge(mode?: string) {
  if (mode === "per_call") return { label: "Per-Call", classes: "bg-indigo-50 text-indigo-700 border-indigo-200" };
  if (mode === "per_minute") return { label: "Per-Minute", classes: "bg-teal-50 text-teal-700 border-teal-200" };
  return { label: "Default (Per-Min)", classes: "bg-slate-100 text-slate-700 border-slate-200" };
}

export function CustomerPlansAdminPanel({ embedded = false }: { embedded?: boolean }) {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(embedded);
  const [loading, setLoading] = useState(!embedded);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [modeFilter, setModeFilter] = useState<ModeFilter>("all");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<{
    accounts: Account[];
    total: number;
    limit: number;
    overview?: PlatformOverview;
    callingPlans?: PlanItem[];
    whatsappPlans?: PlanItem[];
  }>({
    accounts: [],
    total: 0,
    limit: 30,
  });
  const [selectedId, setSelectedId] = useState("");
  const [detail, setDetail] = useState<Detail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailTab, setDetailTab] = useState<DetailTab>("controls");

  // Plan & Billing Mode assignment state
  const [billingMode, setBillingMode] = useState<"default" | "per_minute" | "per_call">("default");
  const [plan, setPlan] = useState("free");
  const [subStatus, setSubStatus] = useState<"active" | "trialing" | "past_due" | "cancelled">("active");
  const [dailyCallLimit, setDailyCallLimit] = useState("");
  const [concurrentCallLimit, setConcurrentCallLimit] = useState("");
  const [customPerMinuteInr, setCustomPerMinuteInr] = useState("");
  const [callsMode, setCallsMode] = useState<"none" | "add" | "set">("none");
  const [callsAmount, setCallsAmount] = useState("");
  const [periodDays, setPeriodDays] = useState("30");
  const [adminNotes, setAdminNotes] = useState("");
  const [creditPlanAmountToWallet, setCreditPlanAmountToWallet] = useState(false);
  const [planSaving, setPlanSaving] = useState(false);

  // Wallet credit grant state
  const [creditAmount, setCreditAmount] = useState("1000");
  const [creditCurrency, setCreditCurrency] = useState<"INR" | "USD">("INR");
  const [creditMode, setCreditMode] = useState<"add" | "set">("add");
  const [creditReason, setCreditReason] = useState("Admin wallet adjustment");
  const [creditSaving, setCreditSaving] = useState(false);

  // Master Vobiz configuration state
  const [showVobizModal, setShowVobizModal] = useState(false);
  const [vobizConfig, setVobizConfig] = useState<MasterVobizConfig | null>(null);
  const [vobizAuthId, setVobizAuthId] = useState("");
  const [vobizAuthToken, setVobizAuthToken] = useState("");
  const [vobizPriceInr, setVobizPriceInr] = useState("150");
  const [vobizSaving, setVobizSaving] = useState(false);

  useEffect(() => {
    if (embedded) {
      setAuthorized(true);
      setLoading(false);
      return;
    }
    const session = getSession();
    if (!session) {
      router.replace("/login?next=/admin");
      return;
    }
    void validateStoredSession().then((verified) => {
      if (!verified) {
        router.replace("/login?next=/admin");
        return;
      }
      if (verified.platformRole !== "super_admin") {
        setError("Super-admin access is required.");
        setLoading(false);
        return;
      }
      setAuthorized(true);
      setLoading(false);
    });
  }, [embedded, router]);

  const refreshAccounts = useCallback(async () => {
    const res = await api<typeof result>(
      `/accounts?page=${page}&mode=${encodeURIComponent(modeFilter)}&q=${encodeURIComponent(search)}`,
    );
    setResult(res);
  }, [modeFilter, page, search]);

  useEffect(() => {
    if (!authorized) return;
    let active = true;
    void api<typeof result>(
      `/accounts?page=${page}&mode=${encodeURIComponent(modeFilter)}&q=${encodeURIComponent(search)}`,
    )
      .then((res) => {
        if (!active) return;
        setResult(res);
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : "Could not load accounts.");
      });
    return () => {
      active = false;
    };
  }, [authorized, modeFilter, page, search]);

  useEffect(() => {
    if (!authorized) return;
    void api<MasterVobizConfig>("/vobiz-master")
      .then((cfg) => {
        setVobizConfig(cfg);
        setVobizAuthId(cfg.authId || "");
        setVobizPriceInr(String(cfg.defaultNumberPriceInr || 150));
      })
      .catch(() => undefined);
  }, [authorized]);

  async function selectAccount(orgId: string) {
    setSelectedId(orgId);
    setDetailLoading(true);
    setError("");
    setNotice("");
    try {
      const next = await api<Detail>(`/accounts/${encodeURIComponent(orgId)}`);
      setDetail(next);
      setBillingMode(next.subscription?.billingMode ?? "default");
      setPlan(next.subscription?.plan ?? "free");
      const s = next.subscription?.status;
      setSubStatus(s === "trialing" || s === "past_due" || s === "cancelled" ? s : "active");
      setDailyCallLimit(
        next.subscription?.dailyCallLimit !== null && next.subscription?.dailyCallLimit !== undefined
          ? String(next.subscription.dailyCallLimit)
          : "",
      );
      setConcurrentCallLimit(
        next.subscription?.concurrentCallLimit !== null && next.subscription?.concurrentCallLimit !== undefined
          ? String(next.subscription.concurrentCallLimit)
          : "",
      );
      setCustomPerMinuteInr(
        next.subscription?.customPerMinuteInr !== null && next.subscription?.customPerMinuteInr !== undefined
          ? String(next.subscription.customPerMinuteInr)
          : "",
      );
      setCallsMode("none");
      setCallsAmount("");
      setAdminNotes(next.subscription?.adminNotes ?? "");
      setCreditPlanAmountToWallet(false);
      if (next.wallet?.currency === "USD" || next.wallet?.currency === "INR") {
        setCreditCurrency(next.wallet.currency);
      }
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "Could not load account details.");
    } finally {
      setDetailLoading(false);
    }
  }

  async function saveCustomerPlan(event: FormEvent) {
    event.preventDefault();
    if (!detail) return;
    setPlanSaving(true);
    setError("");
    setNotice("");
    try {
      const parsedCalls = callsAmount.trim() === "" ? undefined : Number(callsAmount);
      const parsedPeriod = periodDays.trim() === "" ? undefined : Number(periodDays);
      await api(`/accounts/${encodeURIComponent(detail.organization._id)}/plan`, {
        method: "PUT",
        body: JSON.stringify({
          billingMode,
          plan,
          status: subStatus,
          dailyCallLimit: dailyCallLimit.trim() === "" ? null : Number(dailyCallLimit),
          concurrentCallLimit: concurrentCallLimit.trim() === "" ? null : Number(concurrentCallLimit),
          customPerMinuteInr: customPerMinuteInr.trim() === "" ? null : Number(customPerMinuteInr),
          callsMode,
          callsAmount: callsMode !== "none" ? parsedCalls : undefined,
          periodDays: parsedPeriod,
          adminNotes,
          creditPlanAmountToWallet,
        }),
      });
      setCreditPlanAmountToWallet(false);
      setNotice("Plan, billing mode, concurrency, and call limits updated.");
      await Promise.all([selectAccount(detail.organization._id), refreshAccounts()]);
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "Could not update customer plan.");
    } finally {
      setPlanSaving(false);
    }
  }

  async function assignCredits(event: FormEvent) {
    event.preventDefault();
    if (!detail) return;
    setCreditSaving(true);
    setError("");
    setNotice("");
    try {
      const res = await api<{ amountCredits: number; balanceAfterCredits: number; currency: string }>(
        `/accounts/${encodeURIComponent(detail.organization._id)}/credits`,
        {
          method: "POST",
          body: JSON.stringify({
            amountCredits: Number(creditAmount),
            currency: creditCurrency,
            mode: creditMode,
            reason: creditReason,
          }),
        },
      );
      setNotice(
        `${creditMode === "set" ? "Wallet balance set to" : "Wallet credited:"} ${res.balanceAfterCredits.toLocaleString("en-IN", { maximumFractionDigits: 2 })} ${res.currency}.`,
      );
      await Promise.all([selectAccount(detail.organization._id), refreshAccounts()]);
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "Could not update wallet credits.");
    } finally {
      setCreditSaving(false);
    }
  }

  async function saveMasterVobiz(event: FormEvent) {
    event.preventDefault();
    setVobizSaving(true);
    setError("");
    setNotice("");
    try {
      const saved = await api<MasterVobizConfig>("/vobiz-master", {
        method: "PUT",
        body: JSON.stringify({
          authId: vobizAuthId.trim(),
          ...(vobizAuthToken.trim() ? { authToken: vobizAuthToken.trim() } : {}),
          defaultNumberPriceInr: Number(vobizPriceInr) || 150,
        }),
      });
      setVobizConfig(saved);
      setVobizAuthToken("");
      setShowVobizModal(false);
      setNotice("Master Vobiz credentials and pricing saved.");
      await refreshAccounts();
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : "Could not save Master Vobiz settings.");
    } finally {
      setVobizSaving(false);
    }
  }

  async function openInvoice(invoiceId: string) {
    if (!detail) return;
    const response = await fetch(
      `${API_URL}/api/platform/billing/accounts/${encodeURIComponent(detail.organization._id)}/invoices/${encodeURIComponent(invoiceId)}`,
      { credentials: "include", headers: getAuthHeaders() },
    );
    if (!response.ok) {
      setError("Could not download invoice.");
      return;
    }
    const html = await response.text();
    const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
    window.open(url, "_blank", "noopener,noreferrer");
  }

  if (loading) {
    return (
      <div className="grid min-h-[60vh] place-items-center bg-[#f4f7f6] p-8 text-sm text-slate-600">
        Verifying super-admin access...
      </div>
    );
  }
  if (!authorized) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f4f7f6] p-8 text-[#14231f]">
        <div className="max-w-md rounded-2xl border border-[#dbe4e1] bg-white p-8 shadow-sm">
          <h1 className="text-xl font-bold">Super-Admin Access Required</h1>
          <p className="mt-2 text-sm text-slate-600">{error || "You do not have permission to view this page."}</p>
          <Link className="mt-6 inline-block rounded-xl bg-[#0f766e] px-5 py-2.5 text-sm font-semibold text-white" href="/dashboard">
            Return to dashboard
          </Link>
        </div>
      </main>
    );
  }

  const ov = result.overview;
  const totalPages = Math.max(1, Math.ceil((result.total || 0) / (result.limit || 30)));
  const callingPlanList = detail?.callingPlans ?? result.callingPlans ?? [];
  const detailStats = detail?.callStats;
  const detailCalls = detail?.recentCalls ?? [];
  const detailNumbers = detail?.phoneNumbers ?? [];

  const content = (
    <div className="mx-auto max-w-[1440px]">
      {!embedded ? (
        <header className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#dbe4e1] bg-white px-6 py-4 shadow-xs">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#0f766e]">Vozon Super-Admin Platform</p>
            <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-[#0f172a]">
              Customer Plans, Connected Calls &amp; Billing Console
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Live org telemetry, connected-only call tracking, concurrency limits, Master Vobiz numbers &amp; Razorpay ledger.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#dbe4e1] bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              onClick={() => setShowVobizModal(true)}
              type="button"
            >
              <span
                className={`size-2 rounded-full ${vobizConfig?.configured ? "bg-emerald-500" : "bg-amber-500"}`}
              />
              Master Vobiz ({vobizConfig?.configured ? `₹${vobizConfig.defaultNumberPriceInr}/mo` : "Setup"})
            </button>
            <Link
              className="rounded-xl border border-[#dbe4e1] bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              href="/platform-admin/white-label"
            >
              White-Label Console
            </Link>
            <Link
              className="rounded-xl bg-[#0f766e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0d5f59]"
              href="/dashboard"
            >
              Back to Workspace
            </Link>
          </div>
        </header>
      ) : null}

      {error ? (
        <div className="mb-4 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          <span>{error}</span>
          <button className="font-bold underline" onClick={() => setError("")} type="button">Dismiss</button>
        </div>
      ) : null}
      {notice ? (
        <div className="mb-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <span>{notice}</span>
          <button className="font-bold underline" onClick={() => setNotice("")} type="button">Dismiss</button>
        </div>
      ) : null}

      {ov ? (
        <section className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
          <div className="rounded-xl border border-[#dbe4e1] bg-white p-3.5 shadow-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Customer Orgs</span>
            <p className="mt-1 text-xl font-extrabold text-slate-900">{ov.totalAccounts.toLocaleString("en-IN")}</p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {ov.perCallAccounts} per-call · {ov.defaultAccounts + ov.perMinuteAccounts} per-min
            </p>
          </div>
          <div className="rounded-xl border border-[#dbe4e1] bg-white p-3.5 shadow-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Connected Today</span>
            <p className="mt-1 text-xl font-extrabold text-emerald-700">{ov.connectedCallsToday.toLocaleString("en-IN")}</p>
            <p className="mt-0.5 text-[11px] text-slate-500">{ov.callsToday.toLocaleString("en-IN")} attempted today</p>
          </div>
          <div className="rounded-xl border border-[#dbe4e1] bg-white p-3.5 shadow-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Connected (Month)</span>
            <p className="mt-1 text-xl font-extrabold text-indigo-700">{ov.connectedCallsThisMonth.toLocaleString("en-IN")}</p>
            <p className="mt-0.5 text-[11px] text-slate-500">{ov.callsThisMonth.toLocaleString("en-IN")} attempted MTD</p>
          </div>
          <div className="rounded-xl border border-[#dbe4e1] bg-white p-3.5 shadow-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Total Connected</span>
            <p className="mt-1 text-xl font-extrabold text-slate-900">{ov.connectedCallsTotal.toLocaleString("en-IN")}</p>
            <p className="mt-0.5 text-[11px] text-slate-500">{ov.callsTotal.toLocaleString("en-IN")} total calls</p>
          </div>
          <div className="rounded-xl border border-[#dbe4e1] bg-white p-3.5 shadow-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">WhatsApp Active</span>
            <p className="mt-1 text-xl font-extrabold text-emerald-700">{ov.activeWhatsappSubs.toLocaleString("en-IN")}</p>
            <p className="mt-0.5 text-[11px] text-slate-500">Paid monthly orgs</p>
          </div>
          <div className="rounded-xl border border-[#dbe4e1] bg-white p-3.5 shadow-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Phone Numbers</span>
            <p className="mt-1 text-xl font-extrabold text-slate-900">{ov.totalPhoneNumbers.toLocaleString("en-IN")}</p>
            <p className="mt-0.5 text-[11px] text-slate-500">Provisioned across orgs</p>
          </div>
          <div className="rounded-xl border border-[#dbe4e1] bg-white p-3.5 shadow-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Concurrency Slots</span>
            <p className="mt-1 text-xl font-extrabold text-blue-700">{ov.totalConcurrencySlots.toLocaleString("en-IN")}</p>
            <p className="mt-0.5 text-[11px] text-slate-500">Dedicated org channels</p>
          </div>
          <div className="rounded-xl border border-[#dbe4e1] bg-white p-3.5 shadow-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Razorpay Revenue</span>
            <p className="mt-1 text-xl font-extrabold text-slate-900">{money(ov.totalRevenueInrMinor, "INR")}</p>
            <p className="mt-0.5 text-[11px] text-slate-500">{ov.paidInvoicesCount} paid invoices</p>
          </div>
        </section>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[430px_1fr]">
        {/* Left column: Search, Filter & Accounts list */}
        <section className="flex flex-col rounded-2xl border border-[#dbe4e1] bg-white p-4 shadow-xs">
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              setPage(1);
              setSearch(query);
            }}
          >
            <input
              className="w-full rounded-xl border border-[#dbe4e1] px-3 py-2 text-xs outline-none focus:border-[#0f766e]"
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search org name, slug, or owner email..."
              value={query}
            />
            <button className="rounded-xl bg-[#0f766e] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0d5f59]" type="submit">
              Search
            </button>
          </form>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {([
              ["all", "All"],
              ["per_call", "Per-Call"],
              ["per_minute", "Per-Minute"],
              ["default", "Default"],
              ["whatsapp", "WhatsApp"],
              ["exhausted", "Zero Balance"],
            ] as [ModeFilter, string][]).map(([key, label]) => (
              <button
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                  modeFilter === key
                    ? "border-[#0f766e] bg-[#0f766e] text-white"
                    : "border-[#dbe4e1] bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
                key={key}
                onClick={() => {
                  setModeFilter(key);
                  setPage(1);
                }}
                type="button"
              >
                {label}
              </button>
            ))}
          </div>

          <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
            <span>{result.total} matching account{result.total === 1 ? "" : "s"}</span>
            <span>Page {page} / {totalPages}</span>
          </div>

          <div className="mt-2 max-h-[720px] divide-y divide-slate-100 overflow-y-auto pr-1">
            {result.accounts.map((account) => {
              const badge = modeBadge(account.subscription?.billingMode);
              const isSelected = selectedId === account._id;
              const remCalls = account.wallet?.remainingCalls ?? 0;
              const isPerCall = account.subscription?.billingMode === "per_call";
              const stats = account.callStats;
              return (
                <button
                  className={`w-full rounded-xl px-3 py-3 text-left transition ${
                    isSelected ? "bg-[#eef7f5] ring-1 ring-[#0f766e]" : "hover:bg-slate-50"
                  }`}
                  key={account._id}
                  onClick={() => void selectAccount(account._id)}
                  type="button"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">{account.name}</p>
                      <p className="truncate text-[11px] text-slate-500">{account.owner?.email || account.slug}</p>
                    </div>
                    <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badge.classes}`}>
                      {badge.label}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-slate-600">
                    <span>
                      Calls:{" "}
                      <strong className="text-emerald-700">{(stats?.connectedCallsTotal ?? 0).toLocaleString("en-IN")}</strong>{" "}
                      conn / {(stats?.callsTotal ?? 0).toLocaleString("en-IN")} total
                      {(stats?.callsToday ?? 0) > 0 ? ` (${stats?.connectedCallsToday ?? 0} today)` : ""}
                    </span>
                    <span className="font-semibold text-slate-800">
                      {(account.wallet?.balanceCredits ?? 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}{" "}
                      {account.wallet?.currency ?? "INR"}
                    </span>
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-700">
                      {account.subscription?.plan || "free"}
                    </span>
                    {isPerCall ? (
                      <span
                        className={`rounded px-1.5 py-0.5 font-semibold ${
                          account.subscription?.dailyCallLimit
                            ? "bg-indigo-50 text-indigo-700"
                            : remCalls <= 0
                              ? "bg-rose-50 text-rose-700"
                              : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {account.subscription?.dailyCallLimit
                          ? `${account.subscription.dailyCallLimit}/day`
                          : `${remCalls.toLocaleString("en-IN")} calls left`}
                      </span>
                    ) : null}
                    {typeof account.subscription?.concurrentCallLimit === "number" ? (
                      <span className="rounded bg-blue-50 px-1.5 py-0.5 font-semibold text-blue-700">
                        {account.subscription.concurrentCallLimit} conc
                      </span>
                    ) : null}
                    {(account.phoneNumberCount ?? 0) > 0 ? (
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-700">
                        {account.phoneNumberCount} num{account.phoneNumberCount === 1 ? "" : "s"}
                      </span>
                    ) : null}
                    {account.subscription?.whatsappPlan && account.subscription?.whatsappPlanStatus === "active" ? (
                      <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-700">
                        WA: {account.subscription.whatsappPlan.replace("wa_", "")}
                      </span>
                    ) : null}
                  </div>
                </button>
              );
            })}
            {result.accounts.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-500">No organizations match the current filter.</p>
            ) : null}
          </div>

          {totalPages > 1 ? (
            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
              <button
                className="rounded-lg border border-slate-200 px-2.5 py-1 font-medium text-slate-700 disabled:opacity-40"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                type="button"
              >
                Previous
              </button>
              <button
                className="rounded-lg border border-slate-200 px-2.5 py-1 font-medium text-slate-700 disabled:opacity-40"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                type="button"
              >
                Next
              </button>
            </div>
          ) : null}
        </section>

        {/* Right column: Full Account Detail */}
        <section className="rounded-2xl border border-[#dbe4e1] bg-white p-6 shadow-xs">
          {detailLoading ? (
            <div className="grid min-h-96 place-items-center text-sm text-slate-500">Loading customer telemetry...</div>
          ) : detail ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-extrabold text-slate-900">{detail.organization.name}</h2>
                    <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${modeBadge(detail.subscription?.billingMode).classes}`}>
                      {modeBadge(detail.subscription?.billingMode).label}
                    </span>
                    <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                      Status: {detail.subscription?.status || "active"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    Owner: <strong>{detail.owner?.name || "—"}</strong> ({detail.owner?.email || "—"}) · Org ID:{" "}
                    <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px]">{detail.organization._id}</code>
                  </p>
                  {detail.organization.billingProfile?.gstin ? (
                    <p className="mt-0.5 text-[11px] text-slate-500">GSTIN: {detail.organization.billingProfile.gstin}</p>
                  ) : null}
                </div>
                <div className="text-right">
                  <p className="text-[11px] uppercase tracking-wider text-slate-500">Prepaid Wallet</p>
                  <p className="text-2xl font-extrabold text-slate-900">
                    ₹{(
                      (detail.wallet?.currency === "INR"
                        ? (detail.wallet?.balanceCredits ?? 0)
                        : (detail.wallet?.balanceCredits ?? 0) * (detail.inrPerUsd && detail.inrPerUsd > 0 ? detail.inrPerUsd : 96.5))
                    ).toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                  </p>
                  {detail.wallet?.currency !== "INR" ? (
                    <p className="text-[11px] text-slate-500">
                      {(detail.wallet?.balanceCredits ?? 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}{" "}
                      {detail.wallet?.currency ?? "USD"}
                    </p>
                  ) : null}
                </div>
              </div>

              {/* Accurate Telemetry Strip */}
              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Connected Today</span>
                  <p className="mt-0.5 text-lg font-extrabold text-emerald-700">
                    {(detailStats?.connectedCallsToday ?? detail.callAllowance.dailyConnectedCalls).toLocaleString("en-IN")}
                    {detail.callAllowance.dailyCallLimit ? ` / ${detail.callAllowance.dailyCallLimit}` : ""}
                  </p>
                  <p className="text-[11px] text-slate-500">{(detailStats?.callsToday ?? 0).toLocaleString("en-IN")} attempted today</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Connected (Month)</span>
                  <p className="mt-0.5 text-lg font-extrabold text-indigo-700">
                    {(detailStats?.connectedCallsThisMonth ?? detail.callAllowance.monthlyConnectedCalls).toLocaleString("en-IN")}
                  </p>
                  <p className="text-[11px] text-slate-500">{(detailStats?.callsThisMonth ?? 0).toLocaleString("en-IN")} attempted MTD</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">All-Time Connected</span>
                  <p className="mt-0.5 text-lg font-extrabold text-slate-900">
                    {(detailStats?.connectedCallsTotal ?? detail.callAllowance.totalConnectedCalls).toLocaleString("en-IN")}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {(detailStats?.unansweredTotal ?? 0).toLocaleString("en-IN")} unanswered / failed
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Call Credits Left</span>
                  <p className={`mt-0.5 text-lg font-extrabold ${(detail.callAllowance.remainingCalls ?? 0) === 0 && detail.subscription?.billingMode === "per_call" && !detail.callAllowance.usesDailyCeiling ? "text-rose-600" : "text-slate-900"}`}>
                    {(detail.callAllowance.remainingCalls ?? 0).toLocaleString("en-IN")}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {(detail.callAllowance.totalPurchasedCalls ?? 0).toLocaleString("en-IN")} purchased
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Concurrency Limit</span>
                  <p className="mt-0.5 text-lg font-extrabold text-blue-700">
                    {typeof detail.concurrencyCapacity?.limit === "number"
                      ? `${detail.concurrencyCapacity.reserved + detail.concurrencyCapacity.legacyOpen} / ${detail.concurrencyCapacity.limit}`
                      : `${detail.concurrencyCapacity?.reserved ?? 0} / 3`}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {typeof detail.concurrencyCapacity?.limit === "number"
                      ? `${detail.concurrencyCapacity.available ?? 0} free slots now`
                      : "3 free default"}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Owned Numbers</span>
                  <p className="mt-0.5 text-lg font-extrabold text-slate-900">{detailNumbers.length}</p>
                  <p className="text-[11px] text-slate-500">
                    Talktime: {formatDuration(detailStats?.totalDurationSeconds ?? 0)}
                  </p>
                </div>
              </div>

              {/* Detail Tabs */}
              <div className="mt-5 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
                {([
                  ["controls", "Plan, Mode & Concurrency"],
                  ["calls", `Call Logs (${detailCalls.length})`],
                  ["numbers", `Phone Numbers (${detailNumbers.length})`],
                  ["ledger", `Invoices (${detail.invoices.length}) & Ledger (${detail.transactions.length})`],
                ] as [DetailTab, string][]).map(([tabKey, tabLabel]) => (
                  <button
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                      detailTab === tabKey
                        ? "bg-[#0f766e] text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                    key={tabKey}
                    onClick={() => setDetailTab(tabKey)}
                    type="button"
                  >
                    {tabLabel}
                  </button>
                ))}
              </div>

              {detailTab === "controls" ? (
                <div className="mt-5 grid gap-5">
                  <form className="rounded-2xl border border-[#dbe4e1] bg-[#fafafa] p-5" onSubmit={saveCustomerPlan}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">Assign Billing Mode, AI Calling Plan &amp; Concurrency</h3>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Switching to Per-Call activates the allotted calling package view. WhatsApp plans remain self-serve via separate Razorpay payment.
                        </p>
                      </div>
                      {detail.callAllowance.blocked ? (
                        <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
                          Calling Blocked: Quota Exhausted
                        </span>
                      ) : null}
                    </div>

                    <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      <label className="grid gap-1 text-xs font-semibold text-slate-700">
                        Billing Mode
                        <select
                          className="rounded-xl border border-[#dbe4e1] bg-white px-3 py-2 text-xs font-medium"
                          onChange={(e) => setBillingMode(e.target.value as typeof billingMode)}
                          value={billingMode}
                        >
                          <option value="default">Default (Pay as you go per-minute)</option>
                          <option value="per_minute">Per-Minute (Negotiated INR / min)</option>
                          <option value="per_call">Per-Call (Connected Calls Only Plans)</option>
                        </select>
                      </label>

                      <label className="grid gap-1 text-xs font-semibold text-slate-700">
                        AI Calling Plan
                        <select
                          className="rounded-xl border border-[#dbe4e1] bg-white px-3 py-2 text-xs font-medium"
                          onChange={(e) => {
                            const nextPlan = e.target.value;
                            setPlan(nextPlan);
                            const matched = callingPlanList.find((item) => item.id === nextPlan);
                            setCreditPlanAmountToWallet(Boolean(matched && matched.priceInr > 0 && nextPlan !== detail.subscription?.plan));
                          }}
                          value={plan}
                        >
                          <option value="free">Pay As You Go (Free tier)</option>
                          {callingPlanList.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} — {p.priceInr ? `₹${p.priceInr.toLocaleString("en-IN")}` : "Custom"}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="grid gap-1 text-xs font-semibold text-slate-700">
                        Subscription Status
                        <select
                          className="rounded-xl border border-[#dbe4e1] bg-white px-3 py-2 text-xs font-medium"
                          onChange={(e) => setSubStatus(e.target.value as typeof subStatus)}
                          value={subStatus}
                        >
                          <option value="active">Active</option>
                          <option value="trialing">Trialing</option>
                          <option value="past_due">Past Due</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </label>

                      <label className="grid gap-1 text-xs font-semibold text-slate-700">
                        Daily Connected Calls Limit
                        <input
                          className="rounded-xl border border-[#dbe4e1] bg-white px-3 py-2 text-xs font-medium"
                          min={0}
                          onChange={(e) => setDailyCallLimit(e.target.value)}
                          placeholder="Blank = unlimited / credit pack"
                          type="number"
                          value={dailyCallLimit}
                        />
                      </label>

                      <label className="grid gap-1 text-xs font-semibold text-slate-700">
                        Parallel Call Concurrency Limit
                        <input
                          className="rounded-xl border border-[#dbe4e1] bg-white px-3 py-2 text-xs font-medium"
                          min={0}
                          onChange={(e) => setConcurrentCallLimit(e.target.value)}
                          placeholder="Blank = 3 (Free default)"
                          type="number"
                          value={concurrentCallLimit}
                        />
                      </label>

                      <label className="grid gap-1 text-xs font-semibold text-slate-700">
                        Negotiated Per-Minute Rate (INR)
                        <input
                          className="rounded-xl border border-[#dbe4e1] bg-white px-3 py-2 text-xs font-medium"
                          min={0}
                          onChange={(e) => setCustomPerMinuteInr(e.target.value)}
                          placeholder="Blank = standard provider + fee"
                          step="0.01"
                          type="number"
                          value={customPerMinuteInr}
                        />
                      </label>

                      <div className="grid gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600 sm:col-span-2">
                        <span className="font-semibold text-slate-700">WhatsApp Plan (Separate Self-Serve Payment)</span>
                        <span className="text-[11px] text-slate-500">
                          {detail.subscription?.whatsappPlan && detail.subscription?.whatsappPlanStatus === "active"
                            ? `Active self-serve plan: ${detail.subscription.whatsappPlan}`
                            : "Not subscribed — customer pays separately for WhatsApp via Razorpay."}
                        </span>
                      </div>

                      <label className="grid gap-1 text-xs font-semibold text-slate-700">
                        Plan Validity (Days)
                        <input
                          className="rounded-xl border border-[#dbe4e1] bg-white px-3 py-2 text-xs font-medium"
                          min={1}
                          onChange={(e) => setPeriodDays(e.target.value)}
                          type="number"
                          value={periodDays}
                        />
                      </label>

                      <label className="grid gap-1 text-xs font-semibold text-slate-700">
                        Connected Call Credits Action
                        <select
                          className="rounded-xl border border-[#dbe4e1] bg-white px-3 py-2 text-xs font-medium"
                          onChange={(e) => setCallsMode(e.target.value as typeof callsMode)}
                          value={callsMode}
                        >
                          <option value="none">Keep unchanged ({detail.wallet?.remainingCalls ?? 0})</option>
                          <option value="add">Add connected calls (+)</option>
                          <option value="set">Set exact remaining calls (=)</option>
                        </select>
                      </label>

                      <label className="grid gap-1 text-xs font-semibold text-slate-700">
                        Call Credits Amount
                        <input
                          className="rounded-xl border border-[#dbe4e1] bg-white px-3 py-2 text-xs font-medium"
                          disabled={callsMode === "none"}
                          min={0}
                          onChange={(e) => setCallsAmount(e.target.value)}
                          placeholder="e.g. 1500"
                          type="number"
                          value={callsAmount}
                        />
                      </label>

                      <label className="grid gap-1 text-xs font-semibold text-slate-700">
                        Internal Admin Notes
                        <input
                          className="rounded-xl border border-[#dbe4e1] bg-white px-3 py-2 text-xs font-medium"
                          onChange={(e) => setAdminNotes(e.target.value)}
                          placeholder="Deal terms, SLA, concurrency agreement..."
                          value={adminNotes}
                        />
                      </label>
                    </div>

                    {(() => {
                      const selectedCallingPlan = callingPlanList.find((item) => item.id === plan);
                      if (!selectedCallingPlan || selectedCallingPlan.priceInr <= 0) return null;
                      return (
                        <label className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-950">
                          <input
                            checked={creditPlanAmountToWallet}
                            className="mt-0.5 size-4 accent-[#0f766e]"
                            onChange={(e) => setCreditPlanAmountToWallet(e.target.checked)}
                            type="checkbox"
                          />
                          <span>
                            <strong className="block font-bold">
                              Credit plan amount (+₹{selectedCallingPlan.priceInr.toLocaleString("en-IN")}) to prepaid wallet
                            </strong>
                            <span className="text-[11px] text-emerald-800">
                              Customer can use these wallet credits to buy phone numbers, extra concurrency slots, and pay-as-you-go calls.
                            </span>
                          </span>
                        </label>
                      );
                    })()}

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
                      <span className="text-[11px] text-slate-500">
                        Every update records a platform audit log entry.
                      </span>
                      <button
                        className="rounded-xl bg-[#0f766e] px-5 py-2 text-xs font-bold text-white hover:bg-[#0d5f59] disabled:opacity-50"
                        disabled={planSaving}
                        type="submit"
                      >
                        {planSaving ? "Saving..." : "Save Plan & Limits"}
                      </button>
                    </div>
                  </form>

                  <form className="rounded-2xl border border-[#dbe4e1] bg-white p-5" onSubmit={assignCredits}>
                    <h3 className="text-sm font-bold text-slate-900">Adjust Prepaid Wallet Balance</h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Grant promotional/manual credits or override exact prepaid wallet balance (used for Vobiz number purchases and per-minute calls).
                    </p>
                    <div className="mt-3 grid gap-3 sm:grid-cols-4">
                      <select
                        className="rounded-xl border border-[#dbe4e1] px-3 py-2 text-xs font-medium"
                        onChange={(e) => setCreditMode(e.target.value as "add" | "set")}
                        value={creditMode}
                      >
                        <option value="add">Add credits (+)</option>
                        <option value="set">Set exact balance (=)</option>
                      </select>
                      <input
                        className="rounded-xl border border-[#dbe4e1] px-3 py-2 text-xs font-medium"
                        min="0.01"
                        onChange={(e) => setCreditAmount(e.target.value)}
                        required
                        step="0.01"
                        type="number"
                        value={creditAmount}
                      />
                      <select
                        className="rounded-xl border border-[#dbe4e1] px-3 py-2 text-xs font-medium"
                        onChange={(e) => setCreditCurrency(e.target.value as "INR" | "USD")}
                        value={creditCurrency}
                      >
                        <option value="INR">INR</option>
                        <option value="USD">USD</option>
                      </select>
                      <input
                        className="rounded-xl border border-[#dbe4e1] px-3 py-2 text-xs font-medium"
                        maxLength={500}
                        onChange={(e) => setCreditReason(e.target.value)}
                        placeholder="Reason"
                        required
                        value={creditReason}
                      />
                    </div>
                    <button
                      className="mt-3 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-black disabled:opacity-50"
                      disabled={creditSaving}
                      type="submit"
                    >
                      {creditSaving ? "Updating..." : creditMode === "set" ? "Set exact balance" : "Add wallet credits"}
                    </button>
                  </form>
                </div>
              ) : null}

              {detailTab === "calls" ? (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                        <th className="py-2 pr-3">Time</th>
                        <th className="py-2 pr-3">Direction</th>
                        <th className="py-2 pr-3">Numbers</th>
                        <th className="py-2 pr-3">Connected?</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2 pr-3">Duration</th>
                        <th className="py-2">Deducted / Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {detailCalls.map((call) => {
                        const wasConnected = Boolean(call.connected || call.startedAt);
                        return (
                          <tr key={call._id}>
                            <td className="py-2.5 pr-3 whitespace-nowrap text-slate-600">
                              {new Date(call.createdAt).toLocaleString()}
                            </td>
                            <td className="py-2.5 pr-3 font-medium capitalize text-slate-800">{call.direction}</td>
                            <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-700">
                              {call.callerNumber || "Web"} → {call.calledNumber || "Agent"}
                            </td>
                            <td className="py-2.5 pr-3">
                              {wasConnected ? (
                                <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                                  Connected
                                </span>
                              ) : (
                                <span className="rounded-full bg-slate-100 border border-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                                  Unanswered (0)
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 pr-3 capitalize text-slate-700">{call.status}</td>
                            <td className="py-2.5 pr-3 text-slate-700">{formatDuration(call.durationSeconds ?? 0)}</td>
                            <td className="py-2.5 text-slate-600">
                              {call.callCreditDeducted ? "1 call credit · " : ""}
                              {call.endReason || "—"}
                            </td>
                          </tr>
                        );
                      })}
                      {detailCalls.length === 0 ? (
                        <tr>
                          <td className="py-8 text-center text-slate-500" colSpan={7}>
                            No calls recorded for this organization yet.
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
              ) : null}

              {detailTab === "numbers" ? (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                        <th className="py-2 pr-3">Phone Number</th>
                        <th className="py-2 pr-3">Label</th>
                        <th className="py-2 pr-3">Provider / Source</th>
                        <th className="py-2 pr-3">Direction</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2">Fees</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {detailNumbers.map((num) => (
                        <tr key={num._id}>
                          <td className="py-2.5 pr-3 font-mono font-semibold text-slate-900">{num.number}</td>
                          <td className="py-2.5 pr-3 text-slate-700">{num.label || "—"}</td>
                          <td className="py-2.5 pr-3">
                            <span className="font-medium text-slate-800">{num.provider}</span>
                            {num.vobizSource === "master" ? (
                              <span className="ml-1.5 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                                Master Vobiz
                              </span>
                            ) : null}
                          </td>
                          <td className="py-2.5 pr-3 text-slate-700">{num.direction}</td>
                          <td className="py-2.5 pr-3">
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${num.status === "Ready" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                              {num.status}
                            </span>
                            {num.billingStatus === "grace_period" ? (
                              <span className="ml-1.5 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                                Unpaid (7d grace)
                              </span>
                            ) : null}
                          </td>
                          <td className="py-2.5 text-slate-600">
                            {num.monthlyFee ? `${num.currency || "INR"} ${num.monthlyFee}/mo` : "BYO"}
                          </td>
                        </tr>
                      ))}
                      {detailNumbers.length === 0 ? (
                        <tr>
                          <td className="py-8 text-center text-slate-500" colSpan={6}>
                            No phone numbers provisioned for this organization yet.
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
              ) : null}

              {detailTab === "ledger" ? (
                <div className="mt-4 grid gap-6 lg:grid-cols-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Razorpay GST Invoices</h3>
                    <div className="mt-2 max-h-96 divide-y divide-slate-100 overflow-auto">
                      {detail.invoices.map((invoice) => (
                        <div className="flex items-center justify-between gap-4 py-3 text-xs" key={invoice._id}>
                          <div>
                            <p className="font-semibold text-slate-900">{invoice.invoiceNumber}</p>
                            <p className="mt-0.5 text-slate-500">
                              {new Date(invoice.createdAt).toLocaleString()} · {money(invoice.amountPaid || invoice.amountDue, invoice.currency)} · {invoice.status}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500">{invoice.description}</p>
                          </div>
                          <button
                            className="shrink-0 font-semibold text-[#0f766e] underline"
                            onClick={() => void openInvoice(invoice._id)}
                            type="button"
                          >
                            Invoice HTML
                          </button>
                        </div>
                      ))}
                      {detail.invoices.length === 0 ? (
                        <p className="py-6 text-xs text-slate-500">No invoices yet.</p>
                      ) : null}
                    </div>
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Full Financial &amp; Event Ledger</h3>
                    <div className="mt-2 max-h-96 divide-y divide-slate-100 overflow-auto">
                      {detail.transactions.map((tx) => (
                        <div className="py-3 text-xs" key={tx._id}>
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-semibold text-slate-900">{tx.description}</p>
                            {tx.category ? (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                                {tx.category}
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-0.5 text-slate-500">
                            {new Date(tx.createdAt).toLocaleString()} · {tx.amountCredits >= 0 ? "+" : ""}
                            {tx.amountCredits.toLocaleString("en-IN", { maximumFractionDigits: 4 })} {tx.currency} ·{" "}
                            {tx.razorpayPaymentId || "Internal"}
                          </p>
                        </div>
                      ))}
                      {detail.transactions.length === 0 ? (
                        <p className="py-6 text-xs text-slate-500">No ledger transactions yet.</p>
                      ) : null}
                    </div>
                  </div>
                </div>
              ) : null}
            </>
          ) : (
            <div className="grid min-h-96 place-items-center text-center text-sm text-slate-500">
              Select a customer organization on the left to inspect call counts, concurrency, phone numbers, invoices, and billing controls.
            </div>
          )}
        </section>
      </div>

      {showVobizModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-[#dbe4e1] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">Master Vobiz Credentials &amp; Pricing</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Customers without their own Vobiz credentials buy numbers directly from this Master account using prepaid wallet credits.
                </p>
              </div>
              <button
                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                disabled={vobizSaving}
                onClick={() => setShowVobizModal(false)}
                type="button"
              >
                Close
              </button>
            </div>
            <form className="mt-4 grid gap-3" onSubmit={saveMasterVobiz}>
              <label className="grid gap-1 text-xs font-semibold text-slate-700">
                Vobiz Master Auth ID
                <input
                  className="rounded-xl border border-[#dbe4e1] px-3 py-2 text-xs font-medium"
                  onChange={(e) => setVobizAuthId(e.target.value)}
                  placeholder="MA_..."
                  required
                  value={vobizAuthId}
                />
              </label>
              <label className="grid gap-1 text-xs font-semibold text-slate-700">
                Vobiz Master Auth Token
                <input
                  className="rounded-xl border border-[#dbe4e1] px-3 py-2 text-xs font-medium"
                  onChange={(e) => setVobizAuthToken(e.target.value)}
                  placeholder={vobizConfig?.configured ? "Leave blank to keep existing token" : "Enter Auth Token"}
                  type="password"
                  value={vobizAuthToken}
                />
              </label>
              <label className="grid gap-1 text-xs font-semibold text-slate-700">
                Default Monthly Number Price (INR)
                <input
                  className="rounded-xl border border-[#dbe4e1] px-3 py-2 text-xs font-medium"
                  min={0}
                  onChange={(e) => setVobizPriceInr(e.target.value)}
                  required
                  step="1"
                  type="number"
                  value={vobizPriceInr}
                />
              </label>
              <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                <span>Source: {vobizConfig?.source ?? "unconfigured"}</span>
                <button
                  className="rounded-xl bg-[#0f766e] px-5 py-2 text-xs font-bold text-white hover:bg-[#0d5f59] disabled:opacity-50"
                  disabled={vobizSaving}
                  type="submit"
                >
                  {vobizSaving ? "Saving..." : "Save Master Vobiz"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );

  if (embedded) return content;
  return <main className="min-h-screen bg-[#f4f7f6] p-5 text-[#14231f] md:p-8">{content}</main>;
}

export function PlatformBillingConsole() {
  return <CustomerPlansAdminPanel />;
}
