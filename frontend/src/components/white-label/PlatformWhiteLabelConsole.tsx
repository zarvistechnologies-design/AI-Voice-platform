"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type ComponentProps, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";

import { BrandLogo } from "@/components/ui/BrandLogo";
import { CustomerPlansAdminPanel } from "@/components/admin/PlatformBillingConsole";
import { ModelAccessPicker as SharedModelAccessPicker, sanitizeModelAccessToCatalog } from "@/components/white-label/ModelAccessPicker";
import { getServerSession, getSession, logoutSession, subscribeToSession, validateStoredSession } from "@/lib/auth";
import { documentId, platformWhiteLabelApi, type PartnerOverview, type WhiteLabelAccount, type WhiteLabelModelAccess } from "@/lib/whiteLabel";

type WorkspaceTab = "overview" | "commercial" | "activity";
type IconName = "partners" | "customers" | "active" | "attention" | "search" | "plus" | "building" | "money" | "shield" | "activity" | "arrow" | "close";

const field = "min-h-11 w-full rounded-lg border border-[#dbe4e1] bg-white px-3 text-sm text-[#14231f] shadow-[0_1px_1px_rgba(15,35,30,0.02)] outline-none transition placeholder:text-[#9aa9a5] focus:border-[#118778] focus:ring-3 focus:ring-[#118778]/10 disabled:cursor-not-allowed disabled:bg-[#f2f5f4]";
const label = "grid gap-2 text-xs font-semibold text-[#52645f]";
const primary = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#123d35] px-4 text-sm font-bold text-white shadow-[0_5px_14px_rgba(18,61,53,0.18)] transition hover:bg-[#0c3029] disabled:cursor-not-allowed disabled:opacity-45";
const secondary = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[#d7e0dd] bg-white px-4 text-sm font-semibold text-[#344b45] transition hover:border-[#b8c8c3] hover:bg-[#f8faf9] disabled:cursor-not-allowed disabled:opacity-45";

function ModelAccessPicker(props: ComponentProps<typeof SharedModelAccessPicker>) {
  return <SharedModelAccessPicker {...props} tone="light" />;
}

function Icon({ name, className = "size-4" }: { name: IconName; className?: string }) {
  const common = { className: `${className} shrink-0 fill-none stroke-current`, viewBox: "0 0 24 24", strokeWidth: 1.8, "aria-hidden": true } as const;
  if (name === "partners") return <svg {...common}><path d="M16 20v-1.5a4.5 4.5 0 0 0-4.5-4.5h-5A4.5 4.5 0 0 0 2 18.5V20"/><circle cx="9" cy="7" r="4"/><path d="M16 4.3a4 4 0 0 1 0 7.4M22 20v-1.5a4.5 4.5 0 0 0-3.4-4.35"/></svg>;
  if (name === "customers") return <svg {...common}><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h4M7 12h10M7 16h7"/></svg>;
  if (name === "active") return <svg {...common}><path d="m5 12 4 4L19 6"/></svg>;
  if (name === "attention") return <svg {...common}><path d="M12 9v4M12 17h.01"/><path d="M10.3 3.7 2.4 17.4A2 2 0 0 0 4.1 20h15.8a2 2 0 0 0 1.7-2.6L13.7 3.7a2 2 0 0 0-3.4 0Z"/></svg>;
  if (name === "search") return <svg {...common}><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>;
  if (name === "plus") return <svg {...common}><path d="M12 5v14M5 12h14"/></svg>;
  if (name === "building") return <svg {...common}><path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M8 7h4M8 11h4M8 15h4M2 21h20"/></svg>;
  if (name === "money") return <svg {...common}><circle cx="12" cy="12" r="9"/><path d="M15.2 8.5c-.7-.7-1.7-1-3-1-1.7 0-3 .8-3 2.1 0 3.3 6.2 1.4 6.2 4.7 0 1.3-1.3 2.2-3.2 2.2-1.4 0-2.6-.4-3.4-1.2M12 5.5v13"/></svg>;
  if (name === "shield") return <svg {...common}><path d="M12 3 4.5 6v5.2c0 4.8 3 8.1 7.5 9.8 4.5-1.7 7.5-5 7.5-9.8V6L12 3Z"/><path d="m9 12 2 2 4-4"/></svg>;
  if (name === "activity") return <svg {...common}><path d="M3 12h4l2.2-5 4.2 10 2.2-5H21"/></svg>;
  if (name === "arrow") return <svg {...common}><path d="m9 18 6-6-6-6"/></svg>;
  if (name === "close") return <svg {...common}><path d="M6 6l12 12M18 6 6 18"/></svg>;
  return null;
}

function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-xl border border-[#dfe7e4] bg-white shadow-[0_8px_24px_rgba(19,47,40,0.05)] ${className}`}>{children}</section>;
}

function Input({ title, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { title: string }) {
  return <label className={label}><span>{title}</span><input {...props} className={field} /></label>;
}

function Select({ title, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement> & { title: string; children: ReactNode }) {
  return <label className={label}><span>{title}</span><select {...props} className={field}>{children}</select></label>;
}

function Badge({ value }: { value: string }) {
  const good = value === "active" || value === "trialing" || value === "published";
  const bad = ["suspended", "terminated", "cancelled", "past_due"].includes(value);
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] ${good ? "bg-[#e7f6f0] text-[#147457]" : bad ? "bg-[#fff0ee] text-[#b34238]" : "bg-[#fff6df] text-[#946816]"}`}><span className="size-1.5 rounded-full bg-current" />{value.replaceAll("_", " ")}</span>;
}

function SectionHeading({ eyebrow, title, description }: { eyebrow?: string; title: string; description: string }) {
  return <div className="border-b border-[#e6ecea] px-5 py-4 sm:px-6"><div className="flex items-start gap-3"><span className="mt-1 h-8 w-1 rounded-full bg-[#25b39f]" /><div>{eyebrow ? <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#118778]">{eyebrow}</p> : null}<h3 className="text-base font-bold text-[#182a25]">{title}</h3><p className="mt-1 text-xs leading-5 text-[#71817d]">{description}</p></div></div></div>;
}

function Metric({ icon, label: metricLabel, value, note }: { icon: IconName; label: string; value: ReactNode; note: string }) {
  return <Card className="p-4"><div className="flex items-start justify-between gap-4"><div><p className="text-xs font-semibold text-[#74847f]">{metricLabel}</p><strong className="mt-2 block text-2xl font-bold tracking-tight text-[#14231f]">{value}</strong><p className="mt-1 text-[11px] text-[#91a09c]">{note}</p></div><span className="grid size-9 place-items-center rounded-lg bg-[#edf7f4] text-[#118778]"><Icon name={icon} /></span></div></Card>;
}

function formatMinor(value: number, currency: string) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(value / 100);
}

function titleCase(value: string) {
  return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

type PlanPresetKey = "basic" | "growth" | "scale" | "custom";

const PARTNER_PLAN_PRESETS: Record<"basic" | "growth" | "scale", {
  title: string;
  price: string;
  gstLabel: string;
  setupFee: string;
  platformFee: string;
  includedCredits: string;
  agents: string;
  devices: string;
  markup: string;
  currency: string;
  summary: string;
}> = {
  basic: {
    title: "Basic",
    price: "₹10,000",
    gstLabel: "+18% GST (₹11,800)",
    setupFee: "2000",
    platformFee: "0",
    includedCredits: "8000",
    agents: "10",
    devices: "3",
    markup: "10",
    currency: "INR",
    summary: "10 Agents · 3 Devices · ₹8,000 Wallet (₹2,000 One-time Setup)",
  },
  growth: {
    title: "Growth",
    price: "₹20,000",
    gstLabel: "+18% GST (₹23,600)",
    setupFee: "1500",
    platformFee: "0",
    includedCredits: "18500",
    agents: "30",
    devices: "5",
    markup: "7",
    currency: "INR",
    summary: "30 Agents · 5 Devices · ₹18,500 Wallet (₹1,500 One-time Setup)",
  },
  scale: {
    title: "Scale",
    price: "₹50,000",
    gstLabel: "+18% GST (₹59,000)",
    setupFee: "0",
    platformFee: "0",
    includedCredits: "50000",
    agents: "1000",
    devices: "10",
    markup: "5",
    currency: "INR",
    summary: "Unlimited Agents · 10 Devices · ₹50,000 Wallet",
  },
};

export function PlatformWhiteLabelConsole() {
  const router = useRouter();
  const session = useSyncExternalStore(subscribeToSession, getSession, getServerSession);
  const [accounts, setAccounts] = useState<WhiteLabelAccount[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [detail, setDetail] = useState<(PartnerOverview & { customerCount: number; subscriptions: Array<{ _id: string; count: number }> }) | null>(null);
  const [organizations, setOrganizations] = useState<Array<{ _id: string; id?: string; name: string; slug: string; ownerUserId?: { name: string; email: string; emailVerified: boolean; twoFactorEnabled: boolean } }>>([]);
  const [audits, setAudits] = useState<Array<{ _id: string; action: string; actorEmail: string; reason?: string; createdAt: string; resource: string }>>([]);
  const [notice, setNotice] = useState<{ error?: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>("overview");
  const [platformSection, setPlatformSection] = useState<"partners" | "customers">("partners");
  const [partnerQuery, setPartnerQuery] = useState("");
  const [selectedPreset, setSelectedPreset] = useState<PlanPresetKey>("basic");
  const [create, setCreate] = useState({ ownerOrgId: "", name: "", slug: "", currency: "INR", usageBillingMode: "wallet" as "wallet" | "invoice", setupFee: "2000", platformFee: "0", minimumCommitment: "0", wholesaleMarkup: "10", includedCredits: "8000", brands: "1", customerOrganizations: "100", agentsPerCustomer: "10", membersPerCustomer: "25", phoneNumbersPerCustomer: "10", concurrentCallsPerCustomer: "3", monthlyMinutesPerCustomer: "0", productName: "", companyName: "", primaryColor: "#171717", secondaryColor: "#52525b", accentColor: "#2563eb", surfaceColor: "#ffffff", themeStyle: "recent", supportEmail: "" });

  function selectPreset(key: PlanPresetKey) {
    setSelectedPreset(key);
    if (key === "custom") return;
    const p = PARTNER_PLAN_PRESETS[key];
    setCreate((prev) => ({
      ...prev,
      currency: p.currency,
      setupFee: p.setupFee,
      platformFee: p.platformFee,
      includedCredits: p.includedCredits,
      agentsPerCustomer: p.agents,
      concurrentCallsPerCustomer: p.devices,
      wholesaleMarkup: p.markup,
    }));
  }

  const [lifecycle, setLifecycle] = useState({ status: "", billingStatus: "", reason: "" });
  const [commercial, setCommercial] = useState({ usageBillingMode: "wallet" as "wallet" | "invoice", setupFee: "", platformFee: "", minimumCommitment: "", wholesaleMarkup: "", brands: "", customerOrganizations: "", agentsPerCustomer: "", membersPerCustomer: "", phoneNumbersPerCustomer: "", concurrentCallsPerCustomer: "", monthlyMinutesPerCustomer: "", retailBillingEnabled: false, linkedAccountId: "", transferMode: "disabled", taxRate: "0", taxLabel: "Tax", taxRegistrationId: "", graceDays: "3", reason: "" });
  const [commercialEntitlements, setCommercialEntitlements] = useState<Record<string, boolean>>({});
  const [commercialModelAccess, setCommercialModelAccess] = useState<WhiteLabelModelAccess>({ stt: [], llm: [], tts: [] });

  const loadAccounts = useCallback(async () => {
    const result = await platformWhiteLabelApi.accounts();
    setAccounts(result.accounts);
    setSelectedId((current) => current || (result.accounts[0] ? documentId(result.accounts[0]) : ""));
  }, []);

  const loadDetail = useCallback(async (accountId: string) => {
    if (!accountId) { setDetail(null); setAudits([]); return; }
    setDetailLoading(true);
    try {
      const [result, auditResult] = await Promise.all([platformWhiteLabelApi.account(accountId), platformWhiteLabelApi.audit(accountId)]);
      setDetail(result);
      setAudits(auditResult.auditLogs);
      setLifecycle({ status: result.account.status, billingStatus: result.account.billingStatus, reason: "" });
      setCommercial({ usageBillingMode: result.account.contract.usageBillingMode === "invoice" ? "invoice" : "wallet", setupFee: String((result.account.contract.setupFeeMinor ?? 0) / 100), platformFee: String(result.account.contract.platformFeeMinor / 100), minimumCommitment: String(result.account.contract.minimumCommitmentMinor / 100), wholesaleMarkup: String(result.account.contract.wholesaleMarkupBps / 100), brands: String(result.account.limits.brands), customerOrganizations: String(result.account.limits.customerOrganizations), agentsPerCustomer: String(result.account.limits.agentsPerCustomer), membersPerCustomer: String(result.account.limits.membersPerCustomer), phoneNumbersPerCustomer: String(result.account.limits.phoneNumbersPerCustomer), concurrentCallsPerCustomer: String(result.account.limits.concurrentCallsPerCustomer), monthlyMinutesPerCustomer: String(result.account.limits.monthlyMinutesPerCustomer), retailBillingEnabled: result.account.retailBilling?.enabled ?? false, linkedAccountId: result.account.retailBilling?.razorpayLinkedAccountId ?? "", transferMode: result.account.retailBilling?.transferMode ?? "disabled", taxRate: String((result.account.retailBilling?.taxRateBps ?? 0) / 100), taxLabel: result.account.retailBilling?.taxLabel ?? "Tax", taxRegistrationId: result.account.retailBilling?.taxRegistrationId ?? "", graceDays: String(result.account.retailBilling?.gracePeriodDays ?? 3), reason: "" });
      const loadedEntitlements = result.account.entitlements ?? {};
      setCommercialEntitlements({
        customDomains: loadedEntitlements.customDomains ?? true,
        customApiDomains: loadedEntitlements.customApiDomains ?? false,
        customEmailBranding: loadedEntitlements.customEmailBranding ?? true,
        removePoweredBy: loadedEntitlements.removePoweredBy ?? false,
        customCustomerPricing: loadedEntitlements.customCustomerPricing ?? true,
        multipleBrands: loadedEntitlements.multipleBrands ?? false,
        bringYourOwnProviders: loadedEntitlements.bringYourOwnProviders ?? false,
        advancedAnalytics: loadedEntitlements.advancedAnalytics ?? true,
        developerApi: loadedEntitlements.developerApi ?? true,
      });
      const initialModelAccess = result.account.modelAccess
        ? sanitizeModelAccessToCatalog(result.account.modelAccess, result.modelAccessCatalog)
        : { stt: result.modelAccessCatalog.stt.map((item) => item.key), llm: result.modelAccessCatalog.llm.map((item) => item.key), tts: result.modelAccessCatalog.tts.map((item) => item.key) };
      setCommercialModelAccess(initialModelAccess);
    } finally { setDetailLoading(false); }
  }, []);

  useEffect(() => {
    if (!session) { router.replace("/login?next=/platform-admin/white-label"); return; }
    void (async () => {
      const checked = await validateStoredSession({ force: true });
      if (!checked || checked.platformRole !== "super_admin") { setLoading(false); return; }
      try {
        const [orgResult] = await Promise.all([platformWhiteLabelApi.eligibleOrganizations(), loadAccounts()]);
        setOrganizations(orgResult.organizations);
      } catch (error) { setNotice({ error: true, text: error instanceof Error ? error.message : "Could not load platform controls." }); }
      finally { setLoading(false); }
    })();
  }, [loadAccounts, router, session]);

  useEffect(() => {
    if (!selectedId || session?.platformRole !== "super_admin") return;
    const timer = window.setTimeout(() => void loadDetail(selectedId).catch((error) => setNotice({ error: true, text: error instanceof Error ? error.message : "Could not load account." })), 0);
    return () => window.clearTimeout(timer);
  }, [loadDetail, selectedId, session?.platformRole]);

  async function run(action: () => Promise<unknown>, message: string, refreshOrganizations = false) {
    setBusy(true); setNotice(null);
    try {
      await action();
      await loadAccounts();
      if (selectedId) await loadDetail(selectedId);
      if (refreshOrganizations) setOrganizations((await platformWhiteLabelApi.eligibleOrganizations()).organizations);
      setNotice({ text: message });
    } catch (error) { setNotice({ error: true, text: error instanceof Error ? error.message : "Operation failed." }); }
    finally { setBusy(false); }
  }

  async function createAccount(event: FormEvent) {
    event.preventDefault();
    let newId = "";
    await run(async () => {
      const result = await platformWhiteLabelApi.createAccount({
        ownerOrgId: create.ownerOrgId, name: create.name, slug: create.slug, reason: "Initial production white-label account approval",
        contract: { currency: create.currency, billingInterval: "month", usageBillingMode: create.usageBillingMode, setupFeeMinor: Math.round(Number(create.setupFee || 0) * 100), platformFeeMinor: Math.round(Number(create.platformFee) * 100), minimumCommitmentMinor: Math.round(Number(create.minimumCommitment) * 100), includedCredits: Number(create.includedCredits), wholesaleMarkupBps: Math.round(Number(create.wholesaleMarkup) * 100), platformFeePerMinuteCredits: 0, paymentTermsDays: 15, creditLimitCredits: 0, autoSuspendOnPastDue: true },
        limits: { brands: Number(create.brands), customerOrganizations: Number(create.customerOrganizations), agentsPerCustomer: Number(create.agentsPerCustomer), membersPerCustomer: Number(create.membersPerCustomer), phoneNumbersPerCustomer: Number(create.phoneNumbersPerCustomer), concurrentCallsPerCustomer: Number(create.concurrentCallsPerCustomer), monthlyMinutesPerCustomer: Number(create.monthlyMinutesPerCustomer) },
        entitlements: { customDomains: true, customApiDomains: false, customEmailBranding: true, removePoweredBy: true, customCustomerPricing: true, multipleBrands: false, bringYourOwnProviders: false, advancedAnalytics: true, developerApi: true },
        defaultBrand: { productName: create.productName || create.name, companyName: create.companyName || create.name, primaryColor: create.primaryColor, secondaryColor: create.secondaryColor, accentColor: create.accentColor, surfaceColor: create.surfaceColor, themeStyle: create.themeStyle || "recent", supportEmail: create.supportEmail, legalBusinessName: create.companyName || create.name },
      });
      newId = documentId(result.account);
      setSelectedId(newId); setWorkspaceTab("overview"); setCreateOpen(false);
    }, "White-label account approved in onboarding state. The partner can now complete and publish its brand.", true);
    if (newId) await loadDetail(newId);
  }

  async function updateLifecycle(event: FormEvent) {
    event.preventDefault();
    if (!detail) return;
    await run(() => platformWhiteLabelApi.updateStatus(documentId(detail.account), lifecycle), "Lifecycle and billing controls updated with an immutable audit reason.");
  }

  async function updateCommercial(event: FormEvent) {
    event.preventDefault();
    if (!detail) return;
    const account = detail.account;
    await run(() => platformWhiteLabelApi.updateCommercials(documentId(account), {
      reason: commercial.reason,
      contract: { ...account.contract, usageBillingMode: commercial.usageBillingMode, setupFeeMinor: Math.round(Number(commercial.setupFee || 0) * 100), platformFeeMinor: Math.round(Number(commercial.platformFee) * 100), minimumCommitmentMinor: Math.round(Number(commercial.minimumCommitment) * 100), wholesaleMarkupBps: Math.round(Number(commercial.wholesaleMarkup) * 100) },
      limits: { brands: Number(commercial.brands), customerOrganizations: Number(commercial.customerOrganizations), agentsPerCustomer: Number(commercial.agentsPerCustomer), membersPerCustomer: Number(commercial.membersPerCustomer), phoneNumbersPerCustomer: Number(commercial.phoneNumbersPerCustomer), concurrentCallsPerCustomer: Number(commercial.concurrentCallsPerCustomer), monthlyMinutesPerCustomer: Number(commercial.monthlyMinutesPerCustomer) },
      entitlements: commercialEntitlements,
      retailBilling: { enabled: commercial.retailBillingEnabled, provider: "razorpay", razorpayLinkedAccountId: commercial.linkedAccountId, transferMode: commercial.transferMode, taxRateBps: Math.round(Number(commercial.taxRate) * 100), taxLabel: commercial.taxLabel, taxRegistrationId: commercial.taxRegistrationId, gracePeriodDays: Number(commercial.graceDays) },
      modelAccess: sanitizeModelAccessToCatalog(commercialModelAccess, detail.modelAccessCatalog),
    }), "Commercial terms and account access were updated.");
  }

  const filteredAccounts = useMemo(() => {
    const query = partnerQuery.trim().toLowerCase();
    return query ? accounts.filter((item) => `${item.name} ${item.slug} ${item.status}`.toLowerCase().includes(query)) : accounts;
  }, [accounts, partnerQuery]);
  const activePartners = accounts.filter((item) => item.status === "active").length;
  const customerTotal = accounts.reduce((sum, item) => sum + (item.usage?.customerOrganizations ?? 0), 0);
  const needsAttention = accounts.filter((item) => ["past_due", "suspended"].includes(item.billingStatus) || ["suspended", "terminated"].includes(item.status)).length;

  if (!session || loading) return <main className="grid min-h-screen place-items-center bg-[#f3f6f5] text-sm font-semibold text-[#71817d]"><span className="flex items-center gap-3"><span className="size-4 animate-spin rounded-full border-2 border-[#c6d4d0] border-t-[#118778]" />Loading platform administration…</span></main>;
  if (session.platformRole !== "super_admin") return <main className="grid min-h-screen place-items-center bg-[#f3f6f5] p-6 text-[#14231f]"><Card className="max-w-md p-8 text-center"><span className="mx-auto grid size-12 place-items-center rounded-xl bg-[#edf7f4] text-[#118778]"><Icon name="shield" className="size-6" /></span><h1 className="mt-5 text-xl font-bold">Platform access required</h1><p className="mt-2 text-sm leading-6 text-[#71817d]">Sign in with a verified Vozon super-admin account. Production access also requires two-factor authentication.</p><button className={`${primary} mt-6`} onClick={() => router.replace("/dashboard/agents")}>Return to dashboard</button></Card></main>;

  return <main className="min-h-screen bg-[#f3f6f5] text-[#14231f]">
    <header className="sticky top-0 z-30 border-b border-[#dbe4e1] bg-white/95 backdrop-blur-xl"><div className="mx-auto flex h-16 max-w-[1720px] items-center justify-between gap-4 px-4 sm:px-6"><div className="flex items-center gap-4"><BrandLogo showWebsiteLogo /><span className="hidden h-6 w-px bg-[#dfe7e4] sm:block" /><span className="hidden text-xs font-semibold text-[#60716c] sm:block">Platform administration</span><nav className="ml-2 flex items-center gap-1 rounded-lg border border-[#dbe4e1] bg-[#f4f7f6] p-1" aria-label="Platform admin sections"><button className={`rounded-md px-3 py-1.5 text-xs font-bold transition ${platformSection === "partners" ? "bg-[#123d35] text-white shadow-xs" : "text-[#52645f] hover:text-[#14231f]"}`} onClick={() => setPlatformSection("partners")} type="button">White-label partners</button><button className={`rounded-md px-3 py-1.5 text-xs font-bold transition ${platformSection === "customers" ? "bg-[#123d35] text-white shadow-xs" : "text-[#52645f] hover:text-[#14231f]"}`} onClick={() => setPlatformSection("customers")} type="button">Customer plans &amp; Vobiz</button></nav></div><div className="flex items-center gap-3"><span className="hidden text-right sm:block"><strong className="block text-xs text-[#20342e]">{session.name}</strong><span className="block text-[10px] text-[#84938f]">Super administrator</span></span><span className="grid size-9 place-items-center rounded-full bg-[#123d35] text-xs font-bold text-white">{session.name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase()}</span><button className={secondary} onClick={() => void logoutSession().then(() => router.replace("/login"))}>Sign out</button></div></div></header>

    {platformSection === "customers" ? <CustomerPlansAdminPanel embedded /> : (
    <div className="mx-auto max-w-[1720px] px-4 py-6 sm:px-6 lg:py-8">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#118778]">White-label operations</p><h1 className="mt-2 text-3xl font-bold tracking-[-0.035em] text-[#11241f] sm:text-4xl">Partner control centre</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[#687974]">Approve partners, manage their commercial terms, and keep every account operational from one place.</p></div><button className={`${primary} w-fit`} onClick={() => setCreateOpen(true)}><Icon name="plus" />Add white-label partner</button></div>
      {notice ? <div className={`mt-5 flex items-start justify-between gap-4 rounded-lg border px-4 py-3 text-sm font-semibold ${notice.error ? "border-[#f1c9c4] bg-[#fff5f3] text-[#9d352d]" : "border-[#bfe3d5] bg-[#effaf6] text-[#17684f]"}`}><span>{notice.text}</span><button aria-label="Dismiss message" className="opacity-60 hover:opacity-100" onClick={() => setNotice(null)}><Icon name="close" /></button></div> : null}
      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Metric icon="partners" label="Partner accounts" value={accounts.length} note="All approved records" /><Metric icon="active" label="Active partners" value={activePartners} note={`${accounts.length - activePartners} in setup or inactive`} /><Metric icon="customers" label="Customer workspaces" value={customerTotal} note="Across every partner" /><Metric icon="attention" label="Needs attention" value={needsAttention} note="Billing or lifecycle review" /></div>

      <div className="mt-6 grid min-w-0 gap-5 xl:grid-cols-[310px_minmax(0,1fr)]">
        <Card className="h-fit overflow-hidden xl:sticky xl:top-20"><div className="border-b border-[#e4ebe8] p-4"><div className="flex items-center justify-between"><div><h2 className="text-sm font-bold">Partners</h2><p className="mt-0.5 text-[11px] text-[#84938f]">{accounts.length} accounts</p></div><button aria-label="Add partner" className="grid size-9 place-items-center rounded-lg border border-[#dce5e2] text-[#426058] transition hover:border-[#118778] hover:text-[#118778]" onClick={() => setCreateOpen(true)}><Icon name="plus" /></button></div><label className="relative mt-4 block"><span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-[#91a09c]"><Icon name="search" /></span><input aria-label="Search partners" className={`${field} pl-9`} placeholder="Search partners" value={partnerQuery} onChange={(event) => setPartnerQuery(event.target.value)} /></label></div><div className="max-h-[calc(100vh-300px)] min-h-48 overflow-y-auto p-2">{filteredAccounts.map((item) => { const selected = selectedId === documentId(item); return <button className={`group mb-1 w-full rounded-lg border p-3 text-left transition ${selected ? "border-[#b7dcd3] bg-[#eef8f5]" : "border-transparent hover:bg-[#f5f8f7]"}`} key={documentId(item)} onClick={() => { setSelectedId(documentId(item)); setWorkspaceTab("overview"); }}><div className="flex items-start gap-3"><span className={`grid size-9 shrink-0 place-items-center rounded-lg text-xs font-bold ${selected ? "bg-[#167e6e] text-white" : "bg-[#e9efed] text-[#506660]"}`}>{item.name.slice(0, 2).toUpperCase()}</span><span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2"><strong className="truncate text-sm text-[#20342e]">{item.name}</strong><Icon name="arrow" className={`size-3.5 ${selected ? "text-[#118778]" : "text-[#b0bcb8] group-hover:text-[#71817d]"}`} /></span><span className="mt-1 block truncate text-[11px] text-[#7f8f8a]">{item.slug}</span><span className="mt-2 flex items-center justify-between gap-2"><Badge value={item.status} /><span className="text-[10px] font-semibold text-[#91a09c]">{item.usage?.customerOrganizations ?? 0}/{item.limits.customerOrganizations} customers</span></span></span></div></button>; })}{!filteredAccounts.length ? <div className="grid min-h-40 place-items-center px-5 text-center"><div><span className="mx-auto grid size-10 place-items-center rounded-lg bg-[#f0f4f3] text-[#82928d]"><Icon name="search" /></span><p className="mt-3 text-xs font-semibold text-[#71817d]">{accounts.length ? "No matching partners" : "No partners yet"}</p></div></div> : null}</div></Card>

        <div className="min-w-0">{detail && !detailLoading ? <div className="grid gap-5">
          <Card className="overflow-hidden"><div className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6"><div className="flex min-w-0 items-center gap-4"><span className="grid size-12 shrink-0 place-items-center rounded-xl bg-[#123d35] text-sm font-bold text-white">{detail.account.name.slice(0, 2).toUpperCase()}</span><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="truncate text-xl font-bold tracking-tight text-[#14231f]">{detail.account.name}</h2><Badge value={detail.account.status} /><Badge value={detail.account.billingStatus} /></div><p className="mt-1 truncate text-xs text-[#7d8d88]">{detail.account.slug} · {typeof detail.account.ownerOrgId === "object" ? detail.account.ownerOrgId.name : detail.account.ownerOrgId}</p></div></div><div className="text-left sm:text-right"><p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#91a09c]">Contract</p><p className="mt-1 text-sm font-bold text-[#29423b]">{formatMinor(detail.account.contract.platformFeeMinor, detail.account.contract.currency)} / month</p></div></div><div className="grid border-t border-[#e6ecea] sm:grid-cols-2 lg:grid-cols-4">{[["Customers", detail.customerCount], ["Brands", detail.brands.length], ["Domains", detail.domains.length], ["Plan versions", detail.plans.length]].map(([key, value], index) => <div className={`px-5 py-4 ${index ? "border-t border-[#e6ecea] sm:border-l sm:border-t-0" : ""} ${index === 2 ? "sm:border-t lg:border-t-0" : ""}`} key={String(key)}><p className="text-[11px] font-semibold text-[#7d8d88]">{key}</p><strong className="mt-1 block text-xl font-bold text-[#1c312b]">{value}</strong></div>)}</div><nav className="flex gap-6 overflow-x-auto border-t border-[#e6ecea] px-5 sm:px-6" aria-label="Partner account sections">{([['overview', 'Overview'], ['commercial', 'Commercial & access'], ['activity', 'Audit activity']] as const).map(([key, text]) => <button className={`border-b-2 py-3 text-xs font-bold whitespace-nowrap transition ${workspaceTab === key ? "border-[#118778] text-[#116f62]" : "border-transparent text-[#7c8c87] hover:text-[#344b45]"}`} key={key} onClick={() => setWorkspaceTab(key)}>{text}</button>)}</nav></Card>

          {workspaceTab === "overview" ? <><div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(320px,.9fr)]"><Card><SectionHeading eyebrow="Account control" title="Lifecycle and billing" description="Change account availability only when there is a documented operational reason." /><form className="grid gap-4 p-5 sm:p-6" onSubmit={updateLifecycle}><div className="grid gap-4 sm:grid-cols-2"><Select title="Lifecycle status" value={lifecycle.status} onChange={(event) => setLifecycle((value) => ({ ...value, status: event.target.value }))}>{["draft", "onboarding", "active", "suspended", "terminated"].map((item) => <option key={item} value={item}>{titleCase(item)}</option>)}</Select><Select title="Billing status" value={lifecycle.billingStatus} onChange={(event) => setLifecycle((value) => ({ ...value, billingStatus: event.target.value }))}>{["not_configured", "trialing", "active", "past_due", "suspended", "cancelled"].map((item) => <option key={item} value={item}>{titleCase(item)}</option>)}</Select></div><Input title="Reason for this change" minLength={8} placeholder="Required for the audit trail" required value={lifecycle.reason} onChange={(event) => setLifecycle((value) => ({ ...value, reason: event.target.value }))} /><div className="flex justify-end"><button className={primary} disabled={busy}><Icon name="shield" />Save status change</button></div></form></Card><Card><SectionHeading eyebrow="Wholesale agreement" title="Contract snapshot" description="The commercial baseline currently applied to this partner." /><div className="grid gap-3 p-5 sm:p-6">{[["One-time setup fee", formatMinor(detail.account.contract.setupFeeMinor ?? 0, detail.account.contract.currency)], ["Monthly platform fee", formatMinor(detail.account.contract.platformFeeMinor, detail.account.contract.currency)], ["Minimum commitment", formatMinor(detail.account.contract.minimumCommitmentMinor, detail.account.contract.currency)], ["Wholesale markup", `${detail.account.contract.wholesaleMarkupBps / 100}%`], ["Usage settlement", detail.account.contract.usageBillingMode === "invoice" ? "Monthly invoice" : "Prepaid wallet"], ["Customer allowance", `${detail.account.usage?.customerOrganizations ?? 0} of ${detail.account.limits.customerOrganizations}`]].map(([key, value]) => <div className="flex items-center justify-between gap-4 border-b border-[#edf1f0] pb-3 last:border-0 last:pb-0" key={String(key)}><span className="text-xs text-[#71817d]">{key}</span><strong className="text-sm text-[#20342e]">{value}</strong></div>)}</div></Card></div><Card className="overflow-hidden"><SectionHeading eyebrow="Retail catalogue" title="Published partner plans" description="The customer offers currently created by this partner." /><div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-xs"><thead className="bg-[#f7f9f8] text-[10px] font-bold uppercase tracking-[0.1em] text-[#7f8f8a]"><tr><th className="px-6 py-3">Plan</th><th className="px-6 py-3">Version</th><th className="px-6 py-3">Status</th><th className="px-6 py-3">Retail price</th><th className="px-6 py-3">Usage model</th></tr></thead><tbody className="divide-y divide-[#e9eeec]">{detail.plans.map((item) => <tr className="transition hover:bg-[#fafcfb]" key={documentId(item)}><td className="px-6 py-4 font-bold text-[#20342e]">{item.name}</td><td className="px-6 py-4 text-[#71817d]">v{item.version}</td><td className="px-6 py-4"><Badge value={item.status} /></td><td className="px-6 py-4 font-semibold text-[#344b45]">{formatMinor(item.price.recurringAmountMinor, item.price.currency)}/{item.price.interval}</td><td className="px-6 py-4 capitalize text-[#71817d]">{item.usagePricing.mode.replaceAll("_", " ")}</td></tr>)}{!detail.plans.length ? <tr><td className="px-6 py-10 text-center text-[#84938f]" colSpan={5}>This partner has not created a plan yet.</td></tr> : null}</tbody></table></div></Card></> : null}

          {workspaceTab === "commercial" ? <Card><SectionHeading eyebrow="Commercial controls" title="Pricing, capacity and account access" description="Changes here affect the partner contract and are recorded in the platform audit trail." /><form className="grid gap-7 p-5 sm:p-6" onSubmit={updateCommercial}><section><h4 className="text-sm font-bold text-[#29423b]">Wholesale pricing</h4><p className="mt-1 text-xs text-[#7d8d88]">What Vozon charges the partner and how customer call usage is settled.</p><div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5"><Input title="One-time setup fee" min="0" step="0.01" type="number" value={commercial.setupFee} onChange={(event) => setCommercial((value) => ({ ...value, setupFee: event.target.value }))} /><Input title="Platform fee" min="0" step="0.01" type="number" value={commercial.platformFee} onChange={(event) => setCommercial((value) => ({ ...value, platformFee: event.target.value }))} /><Input title="Minimum commitment" min="0" step="0.01" type="number" value={commercial.minimumCommitment} onChange={(event) => setCommercial((value) => ({ ...value, minimumCommitment: event.target.value }))} /><Input title="Wholesale markup %" min="0" step="0.01" type="number" value={commercial.wholesaleMarkup} onChange={(event) => setCommercial((value) => ({ ...value, wholesaleMarkup: event.target.value }))} /><Select title="Customer usage settlement" value={commercial.usageBillingMode} onChange={(event) => setCommercial((value) => ({ ...value, usageBillingMode: event.target.value === "invoice" ? "invoice" : "wallet" }))}><option value="wallet">Prepaid partner wallet</option><option value="invoice">Monthly platform invoice</option></Select></div></section><section className="border-t border-[#e6ecea] pt-6"><h4 className="text-sm font-bold text-[#29423b]">Capacity ceilings</h4><p className="mt-1 text-xs text-[#7d8d88]">Maximum resources available under this contract.</p><div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><Input title="Brand workspaces" min="1" type="number" value={commercial.brands} onChange={(event) => setCommercial((value) => ({ ...value, brands: event.target.value }))} /><Input title="Customer workspaces" min="1" type="number" value={commercial.customerOrganizations} onChange={(event) => setCommercial((value) => ({ ...value, customerOrganizations: event.target.value }))} /><Input title="Agents per customer" min="1" type="number" value={commercial.agentsPerCustomer} onChange={(event) => setCommercial((value) => ({ ...value, agentsPerCustomer: event.target.value }))} /><Input title="Members per customer" min="1" type="number" value={commercial.membersPerCustomer} onChange={(event) => setCommercial((value) => ({ ...value, membersPerCustomer: event.target.value }))} /><Input title="Numbers per customer" min="0" type="number" value={commercial.phoneNumbersPerCustomer} onChange={(event) => setCommercial((value) => ({ ...value, phoneNumbersPerCustomer: event.target.value }))} /><Input title="Concurrent calls" min="1" type="number" value={commercial.concurrentCallsPerCustomer} onChange={(event) => setCommercial((value) => ({ ...value, concurrentCallsPerCustomer: event.target.value }))} /><Input title="Monthly minutes (0 = unlimited)" min="0" type="number" value={commercial.monthlyMinutesPerCustomer} onChange={(event) => setCommercial((value) => ({ ...value, monthlyMinutesPerCustomer: event.target.value }))} /></div></section><section className="rounded-xl border border-[#dce7e3] bg-[#f8fbfa] p-4 sm:p-5"><div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div><h4 className="text-sm font-bold text-[#29423b]">Customer checkout</h4><p className="mt-1 max-w-2xl text-xs leading-5 text-[#71817d]">Use verified Razorpay payments to control retail subscription activation and renewal.</p></div><label className="flex cursor-pointer items-center gap-3 text-xs font-bold text-[#344b45]"><input checked={commercial.retailBillingEnabled} className="peer sr-only" onChange={(event) => setCommercial((value) => ({ ...value, retailBillingEnabled: event.target.checked }))} type="checkbox" /><span className="relative h-6 w-11 rounded-full bg-[#cbd6d3] transition peer-checked:bg-[#168a78] after:absolute after:left-1 after:top-1 after:size-4 after:rounded-full after:bg-white after:shadow-sm after:transition peer-checked:after:translate-x-5" /><span>{commercial.retailBillingEnabled ? "Enabled" : "Disabled"}</span></label></div><div className="mt-5 grid gap-4 md:grid-cols-3"><Input title="Razorpay linked account" placeholder="acc_... (optional)" value={commercial.linkedAccountId} onChange={(event) => setCommercial((value) => ({ ...value, linkedAccountId: event.target.value }))} /><Select title="Settlement mode" value={commercial.transferMode} onChange={(event) => setCommercial((value) => ({ ...value, transferMode: event.target.value }))}><option value="disabled">Platform settlement</option><option value="full_amount">Full amount via Route (INR)</option></Select><Input title="Payment grace days" min="0" max="90" type="number" value={commercial.graceDays} onChange={(event) => setCommercial((value) => ({ ...value, graceDays: event.target.value }))} /><Input title="Tax rate %" min="0" step="0.01" type="number" value={commercial.taxRate} onChange={(event) => setCommercial((value) => ({ ...value, taxRate: event.target.value }))} /><Input title="Tax label" value={commercial.taxLabel} onChange={(event) => setCommercial((value) => ({ ...value, taxLabel: event.target.value }))} /><Input title="Tax registration ID" value={commercial.taxRegistrationId} onChange={(event) => setCommercial((value) => ({ ...value, taxRegistrationId: event.target.value }))} /></div></section><section className="border-t border-[#e6ecea] pt-6"><h4 className="text-sm font-bold text-[#29423b]">Partner capabilities</h4><p className="mt-1 text-xs text-[#7d8d88]">Choose which white-label tools this account can use.</p><div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{Object.entries(commercialEntitlements).map(([key, enabled]) => <label className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-xs font-semibold transition ${enabled ? "border-[#b9ddd4] bg-[#eff8f5] text-[#215e51]" : "border-[#e0e7e5] bg-white text-[#71817d]"}`} key={key}><input checked={enabled} className="size-4 accent-[#168a78]" onChange={(event) => setCommercialEntitlements((value) => ({ ...value, [key]: event.target.checked }))} type="checkbox" /><span>{titleCase(key.replace(/([A-Z])/g, " $1"))}</span></label>)}</div></section><section className="rounded-xl bg-[#102a25] p-4 text-white sm:p-5"><div className="mb-4"><h4 className="text-sm font-bold">Model availability</h4><p className="mt-1 text-xs text-white/55">Set the maximum speech and language model catalogue for this partner.</p></div><ModelAccessPicker catalog={detail.modelAccessCatalog} disabled={busy} onChange={setCommercialModelAccess} value={commercialModelAccess} /></section><div className="grid gap-4 border-t border-[#e6ecea] pt-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end"><Input title="Reason for this change" minLength={8} placeholder="Required for the audit trail" required value={commercial.reason} onChange={(event) => setCommercial((value) => ({ ...value, reason: event.target.value }))} /><button className={primary} disabled={busy}><Icon name="shield" />Save commercial settings</button></div></form></Card> : null}

          {workspaceTab === "activity" ? <Card className="overflow-hidden"><SectionHeading eyebrow="Security record" title="Platform audit activity" description={`Latest ${audits.length} privileged actions recorded for this partner.`} /><div className="divide-y divide-[#e9eeec]">{audits.map((item) => <div className="grid gap-3 px-5 py-4 sm:grid-cols-[38px_minmax(0,1fr)_180px] sm:items-start sm:px-6" key={item._id}><span className="grid size-9 place-items-center rounded-lg bg-[#eef5f3] text-[#547069]"><Icon name="activity" /></span><div><strong className="block text-sm font-semibold text-[#29423b]">{titleCase(item.action)}</strong><span className="mt-1 block text-xs text-[#7d8d88]">{item.actorEmail} · {titleCase(item.resource)}</span>{item.reason ? <p className="mt-2 rounded-md border-l-2 border-[#9fcfc3] bg-[#f6faf9] px-3 py-2 text-xs leading-5 text-[#5c706a]">{item.reason}</p> : null}</div><time className="text-xs text-[#91a09c] sm:text-right">{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(item.createdAt))}</time></div>)}{!audits.length ? <div className="grid min-h-56 place-items-center text-center"><div><span className="mx-auto grid size-11 place-items-center rounded-xl bg-[#eff5f3] text-[#6d817b]"><Icon name="activity" className="size-5" /></span><p className="mt-3 text-sm font-semibold text-[#60716c]">No audit activity yet</p></div></div> : null}</div></Card> : null}
        </div> : detailLoading ? <Card className="grid min-h-[480px] place-items-center"><span className="flex items-center gap-3 text-sm font-semibold text-[#71817d]"><span className="size-4 animate-spin rounded-full border-2 border-[#c6d4d0] border-t-[#118778]" />Loading partner account…</span></Card> : <Card className="grid min-h-[480px] place-items-center p-8 text-center"><div><span className="mx-auto grid size-12 place-items-center rounded-xl bg-[#eef5f3] text-[#607972]"><Icon name="building" className="size-5" /></span><h2 className="mt-4 text-base font-bold">Select a partner</h2><p className="mt-2 text-sm text-[#7d8d88]">Choose an account from the list to inspect its settings.</p></div></Card>}</div>
      </div>
    </div>
    )}

    {createOpen ? <div className="fixed inset-0 z-50 flex justify-end bg-[#0b211c]/35 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-labelledby="create-partner-title"><button aria-label="Close partner onboarding" className="absolute inset-0 cursor-default" onClick={() => !busy && setCreateOpen(false)} /><form className="relative flex h-full w-full max-w-3xl flex-col bg-[#f7f9f8] shadow-[-24px_0_60px_rgba(13,39,32,0.2)]" onSubmit={createAccount}><div className="flex items-start justify-between gap-4 border-b border-[#dce5e2] bg-white px-5 py-5 sm:px-7"><div><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#118778]">Partner onboarding</p><h2 className="mt-1 text-xl font-bold text-[#14231f]" id="create-partner-title">Approve a white-label account</h2><p className="mt-1 text-xs text-[#71817d]">Create the contract, capacity and first brand in one review.</p></div><button aria-label="Close" className="grid size-9 place-items-center rounded-lg border border-[#dce5e2] text-[#60716c] hover:bg-[#f5f8f7]" disabled={busy} onClick={() => setCreateOpen(false)} type="button"><Icon name="close" /></button></div><div className="flex-1 overflow-y-auto px-5 py-6 sm:px-7"><div className="grid gap-7">
      <section className="rounded-xl border border-[#bce0d7] bg-[#edf8f5] p-4 sm:p-5">
        <div className="mb-3">
          <h3 className="text-sm font-bold text-[#116f62]">Select Plan Package</h3>
          <p className="text-[11px] text-[#427b70]">Choose a standard partner package to auto-fill limits, initial wallet credit &amp; wholesale markup, or customize freely.</p>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {(["basic", "growth", "scale", "custom"] as const).map((key) => {
            const isSelected = selectedPreset === key;
            if (key === "custom") {
              return (
                <button
                  type="button"
                  key={key}
                  onClick={() => selectPreset("custom")}
                  className={`flex flex-col justify-between rounded-lg border p-3 text-left transition ${
                    isSelected
                      ? "border-[#118778] bg-white text-[#116f62] shadow-sm ring-2 ring-[#118778]"
                      : "border-[#cce3dc] bg-white/70 text-[#547069] hover:bg-white"
                  }`}
                >
                  <span className="text-xs font-bold uppercase tracking-wider">Custom</span>
                  <span className="mt-1 text-sm font-semibold text-[#14231f]">Manual Terms</span>
                  <span className="mt-0.5 text-[10px] text-[#718a84]">Custom contract</span>
                </button>
              );
            }
            const p = PARTNER_PLAN_PRESETS[key];
            return (
              <button
                type="button"
                key={key}
                onClick={() => selectPreset(key)}
                className={`flex flex-col justify-between rounded-lg border p-3 text-left transition ${
                  isSelected
                    ? "border-[#118778] bg-white text-[#116f62] shadow-sm ring-2 ring-[#118778]"
                    : "border-[#cce3dc] bg-white/70 text-[#547069] hover:bg-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider">{p.title}</span>
                  <span className="text-[10px] font-semibold text-[#118778]">{p.markup}% markup</span>
                </div>
                <span className="mt-1 text-sm font-bold text-[#14231f]">{p.price}</span>
                <span className="mt-0.5 text-[10px] text-[#547069]">{p.summary}</span>
              </button>
            );
          })}
        </div>
      </section>
      <section><div className="mb-4 flex items-center gap-3"><span className="grid size-8 place-items-center rounded-lg bg-[#e8f5f1] text-[#118778]"><Icon name="building" /></span><div><h3 className="text-sm font-bold">Partner identity</h3><p className="text-[11px] text-[#84938f]">Connect an eligible Vozon organization.</p></div></div><div className="grid gap-4 sm:grid-cols-2"><div className="sm:col-span-2"><Select title="Eligible owner organization" required value={create.ownerOrgId} onChange={(event) => { const org = organizations.find((item) => documentId(item) === event.target.value); setCreate((value) => ({ ...value, ownerOrgId: event.target.value, name: value.name || org?.name || "", companyName: value.companyName || org?.name || "" })); }}><option value="">Select organization</option>{organizations.map((item) => <option key={documentId(item)} value={documentId(item)}>{item.name} · {item.ownerUserId?.email}</option>)}</Select></div><Input title="Partner account name" required value={create.name} onChange={(event) => setCreate((value) => ({ ...value, name: event.target.value }))} /><Input title="Account slug" placeholder="Generated when blank" value={create.slug} onChange={(event) => setCreate((value) => ({ ...value, slug: event.target.value }))} /></div></section>
      <section className="border-t border-[#dfe7e4] pt-6"><div className="mb-4 flex items-center gap-3"><span className="grid size-8 place-items-center rounded-lg bg-[#e8f5f1] text-[#118778]"><Icon name="money" /></span><div><h3 className="text-sm font-bold">Commercial terms</h3><p className="text-[11px] text-[#84938f]">The wholesale agreement between Vozon and this partner.</p></div></div><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><Select title="Currency" value={create.currency} onChange={(event) => setCreate((value) => ({ ...value, currency: event.target.value }))}><option>INR</option><option>USD</option></Select><Select title="Usage settlement" value={create.usageBillingMode} onChange={(event) => setCreate((value) => ({ ...value, usageBillingMode: event.target.value === "invoice" ? "invoice" : "wallet" }))}><option value="wallet">Prepaid wallet</option><option value="invoice">Monthly invoice</option></Select><Input title="One-time setup fee" min="0" step="0.01" type="number" value={create.setupFee} onChange={(event) => setCreate((value) => ({ ...value, setupFee: event.target.value }))} /><Input title="Monthly platform fee" min="0" step="0.01" type="number" value={create.platformFee} onChange={(event) => setCreate((value) => ({ ...value, platformFee: event.target.value }))} /><Input title="Initial wallet balance" min="0" step="1" type="number" value={create.includedCredits} onChange={(event) => setCreate((value) => ({ ...value, includedCredits: event.target.value }))} /><Input title="Minimum commitment" min="0" step="0.01" type="number" value={create.minimumCommitment} onChange={(event) => setCreate((value) => ({ ...value, minimumCommitment: event.target.value }))} /><Input title="Wholesale markup %" min="0" step="0.01" type="number" value={create.wholesaleMarkup} onChange={(event) => setCreate((value) => ({ ...value, wholesaleMarkup: event.target.value }))} /></div></section>
      <section className="border-t border-[#dfe7e4] pt-6"><div className="mb-4 flex items-center gap-3"><span className="grid size-8 place-items-center rounded-lg bg-[#e8f5f1] text-[#118778]"><Icon name="customers" /></span><div><h3 className="text-sm font-bold">Capacity</h3><p className="text-[11px] text-[#84938f]">Hard limits for the initial contract.</p></div></div><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><Input title="Brand workspaces" min="1" type="number" value={create.brands} onChange={(event) => setCreate((value) => ({ ...value, brands: event.target.value }))} /><Input title="Customer workspaces" min="1" type="number" value={create.customerOrganizations} onChange={(event) => setCreate((value) => ({ ...value, customerOrganizations: event.target.value }))} /><Input title="Agents per customer" min="1" type="number" value={create.agentsPerCustomer} onChange={(event) => setCreate((value) => ({ ...value, agentsPerCustomer: event.target.value }))} /><Input title="Members per customer" min="1" type="number" value={create.membersPerCustomer} onChange={(event) => setCreate((value) => ({ ...value, membersPerCustomer: event.target.value }))} /><Input title="Numbers per customer" min="0" type="number" value={create.phoneNumbersPerCustomer} onChange={(event) => setCreate((value) => ({ ...value, phoneNumbersPerCustomer: event.target.value }))} /><Input title="Concurrent calls" min="1" type="number" value={create.concurrentCallsPerCustomer} onChange={(event) => setCreate((value) => ({ ...value, concurrentCallsPerCustomer: event.target.value }))} /><Input title="Monthly minutes (0 = unlimited)" min="0" type="number" value={create.monthlyMinutesPerCustomer} onChange={(event) => setCreate((value) => ({ ...value, monthlyMinutesPerCustomer: event.target.value }))} /></div></section>
      <section className="border-t border-[#dfe7e4] pt-6"><div className="mb-4 flex items-center gap-3"><span className="grid size-8 place-items-center rounded-lg bg-[#e8f5f1] text-[#118778]"><Icon name="shield" /></span><div><h3 className="text-sm font-bold">Initial brand</h3><p className="text-[11px] text-[#84938f]">The partner can complete these settings after approval.</p></div></div><div className="grid gap-4 sm:grid-cols-2"><Input title="Product name" required value={create.productName} onChange={(event) => setCreate((value) => ({ ...value, productName: event.target.value }))} /><Input title="Legal company name" required value={create.companyName} onChange={(event) => setCreate((value) => ({ ...value, companyName: event.target.value }))} /><div className="sm:col-span-2"><Input title="Support email" type="email" value={create.supportEmail} onChange={(event) => setCreate((value) => ({ ...value, supportEmail: event.target.value }))} /></div><div className="sm:col-span-2"><p className="mb-2 text-xs font-semibold text-[#52645f]">Initial palette</p><div className="flex flex-wrap gap-3">{([['primaryColor', 'Primary'], ['secondaryColor', 'Secondary'], ['accentColor', 'Accent'], ['surfaceColor', 'Surface']] as const).map(([key, text]) => <label className="flex items-center gap-2 rounded-lg border border-[#dbe4e1] bg-white p-2 pr-3 text-xs font-semibold text-[#60716c]" key={key}><input aria-label={`${text} color`} className="size-7 cursor-pointer rounded border-0 bg-transparent p-0" type="color" value={create[key]} onChange={(event) => setCreate((value) => ({ ...value, [key]: event.target.value }))} />{text}</label>)}</div></div></div></section>
    </div></div><div className="flex flex-col-reverse gap-3 border-t border-[#dce5e2] bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-7"><p className="text-[11px] leading-5 text-[#84938f]">The partner starts in onboarding status and completes domain and brand verification.</p><div className="flex gap-3"><button className={secondary} disabled={busy} onClick={() => setCreateOpen(false)} type="button">Cancel</button><button className={primary} disabled={busy || !create.ownerOrgId}>{busy ? "Creating…" : "Approve partner"}</button></div></div></form></div> : null}
  </main>;
}
