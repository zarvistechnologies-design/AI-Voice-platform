"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { DashboardSidebar, getDashboardSidebarInitialState } from "@/components/dashboard/DashboardSidebar";
import { DashboardPageHeader } from "@/components/dashboard/DashboardPageHeader";
import "@/app/dashboard/whatsapp/whatsapp-flow-studio.css";
import { getServerSession, getSession, logoutSession, subscribeToSession } from "@/lib/auth";
import { billingApi, type BillingSummary } from "@/lib/billing";
import { openRazorpayCheckout } from "@/lib/razorpayCheckout";
import type {
  WhatsAppCampaign,
  WhatsAppConnectionStatus,
  WhatsAppContact,
  WhatsAppContactGroup,
  WhatsAppTemplate,
  WhatsAppAgentConfig,
  WhatsAppConversation,
  WhatsAppForm,
  WhatsAppFlow,
} from "@/lib/whatsapp";
import { whatsappApi } from "@/lib/whatsapp";

const WhatsAppTabFallback = () => (
  <div className="grid h-48 place-items-center text-[12.5px] text-[#71717a]" role="status">
    Loading section…
  </div>
);

const WhatsAppTemplatesView = dynamic(
  () => import("@/components/dashboard/whatsapp/WhatsAppTemplatesView").then((m) => m.WhatsAppTemplatesView),
  { ssr: false, loading: WhatsAppTabFallback },
);
const WhatsAppContactGroupsView = dynamic(
  () => import("@/components/dashboard/whatsapp/WhatsAppContactGroupsView").then((m) => m.WhatsAppContactGroupsView),
  { ssr: false, loading: WhatsAppTabFallback },
);
const WhatsAppCampaignsView = dynamic(
  () => import("@/components/dashboard/whatsapp/WhatsAppCampaignsView").then((m) => m.WhatsAppCampaignsView),
  { ssr: false, loading: WhatsAppTabFallback },
);
const WhatsAppAgentsView = dynamic(
  () => import("@/components/dashboard/whatsapp/WhatsAppAgentsView").then((m) => m.WhatsAppAgentsView),
  { ssr: false, loading: WhatsAppTabFallback },
);
const WhatsAppLiveChatView = dynamic(
  () => import("@/components/dashboard/whatsapp/WhatsAppLiveChatView").then((m) => m.WhatsAppLiveChatView),
  { ssr: false, loading: WhatsAppTabFallback },
);
const WhatsAppMetaFormsView = dynamic(
  () => import("@/components/dashboard/whatsapp/WhatsAppMetaFormsView").then((m) => m.WhatsAppMetaFormsView),
  { ssr: false, loading: WhatsAppTabFallback },
);
const WhatsAppFlowMakerView = dynamic(
  () => import("@/components/dashboard/whatsapp/WhatsAppFlowMakerView").then((m) => m.WhatsAppFlowMakerView),
  { ssr: false, loading: WhatsAppTabFallback },
);
const WhatsAppEmbeddedSignupModal = dynamic(
  () => import("@/components/dashboard/whatsapp/WhatsAppEmbeddedSignupModal").then((m) => m.WhatsAppEmbeddedSignupModal),
  { ssr: false },
);

export type WhatsAppTab =
  | "templates"
  | "contact-groups"
  | "campaigns"
  | "agents"
  | "live-chat"
  | "meta-forms"
  | "flow-maker";

interface WhatsAppShellProps {
  initialTab?: WhatsAppTab;
}

interface WhatsAppDataCache {
  scope: string;
  connectionStatus: WhatsAppConnectionStatus | null;
  templates: WhatsAppTemplate[];
  groups: WhatsAppContactGroup[];
  contacts: WhatsAppContact[];
  campaigns: WhatsAppCampaign[];
  agentConfig: WhatsAppAgentConfig;
  conversations: WhatsAppConversation[];
  forms: WhatsAppForm[];
  flows: WhatsAppFlow[];
  publicWebhookBaseUrl: string;
  fetchedAt: number;
}

let globalWhatsAppDataCache: WhatsAppDataCache | null = null;
let globalInFlightFetch: Promise<void> | null = null;

function currentWhatsAppScope() {
  const s = getSession();
  return s ? `${s.id}:${s.organization?.id ?? ""}` : "";
}

function getScopedWhatsAppCache() {
  const scope = currentWhatsAppScope();
  if (!scope || globalWhatsAppDataCache?.scope !== scope) return null;
  return globalWhatsAppDataCache;
}

export async function warmWhatsAppWorkspaceData(href = "") {
  const scope = currentWhatsAppScope();
  if (!scope) return;
  const existing = getScopedWhatsAppCache();
  if (existing && Date.now() - existing.fetchedAt < 120_000) return;

  const isTemplates = href.endsWith("/templates");
  const isGroups = href.endsWith("/contact-groups");
  const isChat = href.endsWith("/live-chat");
  const isAgents = href.endsWith("/agents");
  const isForms = href.endsWith("/meta-forms");
  const isFlows = href.endsWith("/flow-maker");

  const [statusRes, templatesRes, groupsRes, contactsRes, campaignsRes, agentsRes, conversationsRes, formsRes, flowsRes] =
    await Promise.allSettled([
      whatsappApi.getStatus(),
      isTemplates || href.endsWith("/campaigns") || isChat || !href ? whatsappApi.listTemplates() : Promise.resolve({ ok: false as const, templates: [] as WhatsAppTemplate[] }),
      isGroups || href.endsWith("/campaigns") || !href ? whatsappApi.listContactGroups() : Promise.resolve({ ok: false as const, groups: [] as WhatsAppContactGroup[] }),
      isGroups ? whatsappApi.listContacts() : Promise.resolve({ ok: false as const, contacts: [] as WhatsAppContact[] }),
      href.endsWith("/campaigns") || !href ? whatsappApi.listCampaigns() : Promise.resolve({ ok: false as const, campaigns: [] as WhatsAppCampaign[] }),
      isAgents ? whatsappApi.getAgentConfig() : Promise.resolve({ ok: false as const, config: defaultAgentConfig }),
      isChat ? whatsappApi.listConversations() : Promise.resolve({ ok: false as const, conversations: [] as WhatsAppConversation[] }),
      isForms ? whatsappApi.listForms() : Promise.resolve({ ok: false as const, forms: [] as WhatsAppForm[] }),
      isFlows ? whatsappApi.listFlows() : Promise.resolve({ ok: false as const, flows: [] as WhatsAppFlow[], publicWebhookBaseUrl: "" }),
    ]);

  const base = getScopedWhatsAppCache();
  globalWhatsAppDataCache = {
    scope,
    connectionStatus: statusRes.status === "fulfilled" ? statusRes.value : base?.connectionStatus || null,
    templates: templatesRes.status === "fulfilled" && templatesRes.value.ok ? templatesRes.value.templates || [] : base?.templates || [],
    groups: groupsRes.status === "fulfilled" && groupsRes.value.ok ? groupsRes.value.groups || [] : base?.groups || [],
    contacts: contactsRes.status === "fulfilled" && contactsRes.value.ok ? contactsRes.value.contacts || [] : base?.contacts || [],
    campaigns: campaignsRes.status === "fulfilled" && campaignsRes.value.ok ? campaignsRes.value.campaigns || [] : base?.campaigns || [],
    agentConfig: agentsRes.status === "fulfilled" && agentsRes.value.ok ? agentsRes.value.config : base?.agentConfig || defaultAgentConfig,
    conversations: conversationsRes.status === "fulfilled" && conversationsRes.value.ok ? conversationsRes.value.conversations || [] : base?.conversations || [],
    forms: formsRes.status === "fulfilled" && formsRes.value.ok ? formsRes.value.forms || [] : base?.forms || [],
    flows: flowsRes.status === "fulfilled" && flowsRes.value.ok ? flowsRes.value.flows || [] : base?.flows || [],
    publicWebhookBaseUrl: flowsRes.status === "fulfilled" && flowsRes.value.ok ? flowsRes.value.publicWebhookBaseUrl || base?.publicWebhookBaseUrl || "" : base?.publicWebhookBaseUrl || "",
    fetchedAt: Date.now(),
  };
}

const defaultAgentConfig: WhatsAppAgentConfig = {
  name: "Vozon WhatsApp Assistant",
  enabled: true,
  autoReply: true,
  welcomeMessage: "👋 Welcome to Vozon AI! How can our intelligent assistant help you today?",
  fallbackMessage: "I'm passing your conversation to a live specialist. They'll be with you shortly.",
  transferKeywords: ["agent", "human", "representative", "help"],
  businessHoursOnly: false,
};

function getInitials(name: string) {
  return name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
}

export function WhatsAppShell({ initialTab = "campaigns" }: WhatsAppShellProps) {
  const router = useRouter();
  const session = useSyncExternalStore(subscribeToSession, getSession, getServerSession);
  const [showUserSidebar, setShowUserSidebar] = useState(getDashboardSidebarInitialState);

  const activeTab = initialTab;
  // Only show loading spinner on the first cold mount if no cache exists yet
  const [loading, setLoading] = useState(() => !getScopedWhatsAppCache());
  const [connectionStatus, setConnectionStatus] = useState<WhatsAppConnectionStatus | null>(
    () => getScopedWhatsAppCache()?.connectionStatus || null,
  );
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [webhookChecking, setWebhookChecking] = useState(false);

  // Entities state - initialized instantly from module cache so switching tabs has 0ms lag
  const [templates, setTemplates] = useState<WhatsAppTemplate[]>(
    () => getScopedWhatsAppCache()?.templates || [],
  );
  const [groups, setGroups] = useState<WhatsAppContactGroup[]>(
    () => getScopedWhatsAppCache()?.groups || [],
  );
  const [contacts, setContacts] = useState<WhatsAppContact[]>(
    () => getScopedWhatsAppCache()?.contacts || [],
  );
  const [campaigns, setCampaigns] = useState<WhatsAppCampaign[]>(
    () => getScopedWhatsAppCache()?.campaigns || [],
  );
  const [agentConfig, setAgentConfig] = useState<WhatsAppAgentConfig>(
    () => getScopedWhatsAppCache()?.agentConfig || defaultAgentConfig,
  );
  const [conversations, setConversations] = useState<WhatsAppConversation[]>(
    () => getScopedWhatsAppCache()?.conversations || [],
  );
  const [forms, setForms] = useState<WhatsAppForm[]>(
    () => getScopedWhatsAppCache()?.forms || [],
  );
  const [flows, setFlows] = useState<WhatsAppFlow[]>(
    () => getScopedWhatsAppCache()?.flows || [],
  );
  const [publicWebhookBaseUrl, setPublicWebhookBaseUrl] = useState<string>(
    () => getScopedWhatsAppCache()?.publicWebhookBaseUrl || "",
  );
  const [billingSummary, setBillingSummary] = useState<BillingSummary | null>(() => billingApi.peekSummary() ?? null);
  const [payingPlanId, setPayingPlanId] = useState("");
  const [paywallNotice, setPaywallNotice] = useState("");
  const [showManagePlanModal, setShowManagePlanModal] = useState(false);

  const isWhiteLabelAccount = Boolean(billingSummary?.whiteLabel);
  const hasActiveWhatsAppPlan = Boolean(
    isWhiteLabelAccount
    || (billingSummary?.subscription?.whatsappPlanStatus === "active" && billingSummary?.activeWhatsAppPlan),
  );
  const whatsappPaywallLocked = Boolean(billingSummary && !hasActiveWhatsAppPlan);
  const awaitingBillingCheck = Boolean(session && !billingSummary);

  async function purchaseWhatsAppPlan(planId: string, planName: string) {
    if (!billingSummary?.configured) {
      setPaywallNotice("INR Razorpay checkout is unavailable until Razorpay keys are configured.");
      return;
    }
    setPayingPlanId(planId);
    setPaywallNotice("");
    try {
      const checkout = await billingApi.createPlanOrder(planId);
      const payment = await openRazorpayCheckout({ ...checkout, displayMode: "all" });
      await billingApi.verifyPlanPayment(payment);
      const refreshed = await billingApi.summary(true);
      setBillingSummary(refreshed);
      setShowManagePlanModal(false);
      setNotice({ type: "success", text: `${planName} activated! Welcome to WhatsApp Automation.` });
      void loadData(true);
    } catch (error) {
      setPaywallNotice(error instanceof Error ? error.message : `Could not complete ${planName} payment.`);
    } finally {
      setPayingPlanId("");
    }
  }

  // Load critical active-tab WhatsApp data first, then hydrate remaining tabs in background
  const loadData = async (force = false) => {
    const scope = currentWhatsAppScope();
    if (!scope) return;
    const scopedCache = getScopedWhatsAppCache();
    if (scopedCache && !force && Date.now() - scopedCache.fetchedAt < 120_000) {
      return;
    }

    try {
      if (globalInFlightFetch && !force) {
        await globalInFlightFetch;
        const freshCache = getScopedWhatsAppCache();
        if (freshCache) {
          setConnectionStatus(freshCache.connectionStatus);
          setTemplates(freshCache.templates);
          setGroups(freshCache.groups);
          setContacts(freshCache.contacts);
          setCampaigns(freshCache.campaigns);
          setAgentConfig(freshCache.agentConfig);
          setConversations(freshCache.conversations);
          setForms(freshCache.forms);
          setFlows(freshCache.flows);
          setLoading(false);
          return;
        }
      }

      const fetchPromise = (async () => {
        const statusPromise = whatsappApi.getStatus().then((res) => {
          setConnectionStatus(res);
          return res;
        });

        let templatesPromise: Promise<Awaited<ReturnType<typeof whatsappApi.listTemplates>>> | null = null;
        let groupsPromise: Promise<Awaited<ReturnType<typeof whatsappApi.listContactGroups>>> | null = null;
        let contactsPromise: Promise<Awaited<ReturnType<typeof whatsappApi.listContacts>>> | null = null;
        let campaignsPromise: Promise<Awaited<ReturnType<typeof whatsappApi.listCampaigns>>> | null = null;
        let agentsPromise: Promise<Awaited<ReturnType<typeof whatsappApi.getAgentConfig>>> | null = null;
        let conversationsPromise: Promise<Awaited<ReturnType<typeof whatsappApi.listConversations>>> | null = null;
        let formsPromise: Promise<Awaited<ReturnType<typeof whatsappApi.listForms>>> | null = null;
        let flowsPromise: Promise<Awaited<ReturnType<typeof whatsappApi.listFlows>>> | null = null;

        const getTemplates = () => (templatesPromise ??= whatsappApi.listTemplates().then((res) => {
          if (res.ok) setTemplates(res.templates || []);
          return res;
        }));
        const getGroups = () => (groupsPromise ??= whatsappApi.listContactGroups().then((res) => {
          if (res.ok) setGroups(res.groups || []);
          return res;
        }));
        const getContacts = () => (contactsPromise ??= whatsappApi.listContacts().then((res) => {
          if (res.ok) setContacts(res.contacts || []);
          return res;
        }));
        const getCampaigns = () => (campaignsPromise ??= whatsappApi.listCampaigns().then((res) => {
          if (res.ok) setCampaigns(res.campaigns || []);
          return res;
        }));
        const getAgentConfig = () => (agentsPromise ??= whatsappApi.getAgentConfig().then((res) => {
          if (res.ok) setAgentConfig(res.config);
          return res;
        }));
        const getConversations = () => (conversationsPromise ??= whatsappApi.listConversations().then((res) => {
          if (res.ok) setConversations(res.conversations || []);
          return res;
        }));
        const getForms = () => (formsPromise ??= whatsappApi.listForms().then((res) => {
          if (res.ok) setForms(res.forms || []);
          return res;
        }));
        const getFlows = () => (flowsPromise ??= whatsappApi.listFlows().then((res) => {
          if (res.ok) {
            setFlows(res.flows || []);
            setPublicWebhookBaseUrl(res.publicWebhookBaseUrl || "");
          }
          return res;
        }));

        const primaryTasks: Promise<unknown>[] = [statusPromise];
        if (activeTab === "templates") primaryTasks.push(getTemplates());
        else if (activeTab === "contact-groups") primaryTasks.push(getGroups(), getContacts());
        else if (activeTab === "campaigns") primaryTasks.push(getCampaigns(), getTemplates(), getGroups());
        else if (activeTab === "agents") primaryTasks.push(getAgentConfig());
        else if (activeTab === "live-chat") primaryTasks.push(getConversations(), getTemplates());
        else if (activeTab === "meta-forms") primaryTasks.push(getForms());
        else if (activeTab === "flow-maker") primaryTasks.push(getFlows());

        await Promise.allSettled(primaryTasks);
        setLoading(false);

        const [
          statusRes,
          templatesRes,
          groupsRes,
          contactsRes,
          campaignsRes,
          agentsRes,
          conversationsRes,
          formsRes,
          flowsRes,
        ] = await Promise.allSettled([
          statusPromise,
          getTemplates(),
          getGroups(),
          getContacts(),
          getCampaigns(),
          getAgentConfig(),
          getConversations(),
          getForms(),
          getFlows(),
        ]);

        const base = getScopedWhatsAppCache();
        globalWhatsAppDataCache = {
          scope,
          connectionStatus: statusRes.status === "fulfilled" ? statusRes.value : base?.connectionStatus || null,
          templates: templatesRes.status === "fulfilled" && templatesRes.value?.ok ? templatesRes.value.templates || [] : base?.templates || [],
          groups: groupsRes.status === "fulfilled" && groupsRes.value?.ok ? groupsRes.value.groups || [] : base?.groups || [],
          contacts: contactsRes.status === "fulfilled" && contactsRes.value?.ok ? contactsRes.value.contacts || [] : base?.contacts || [],
          campaigns: campaignsRes.status === "fulfilled" && campaignsRes.value?.ok ? campaignsRes.value.campaigns || [] : base?.campaigns || [],
          agentConfig: agentsRes.status === "fulfilled" && agentsRes.value?.ok ? agentsRes.value.config : base?.agentConfig || defaultAgentConfig,
          conversations: conversationsRes.status === "fulfilled" && conversationsRes.value?.ok ? conversationsRes.value.conversations || [] : base?.conversations || [],
          forms: formsRes.status === "fulfilled" && formsRes.value?.ok ? formsRes.value.forms || [] : base?.forms || [],
          flows: flowsRes.status === "fulfilled" && flowsRes.value?.ok ? flowsRes.value.flows || [] : base?.flows || [],
          publicWebhookBaseUrl: flowsRes.status === "fulfilled" && flowsRes.value?.ok ? flowsRes.value.publicWebhookBaseUrl || base?.publicWebhookBaseUrl || "" : base?.publicWebhookBaseUrl || "",
          fetchedAt: Date.now(),
        };
      })();

      globalInFlightFetch = fetchPromise;
      await fetchPromise;
    } catch (err) {
      console.warn("Failed to load WhatsApp data:", err);
    } finally {
      globalInFlightFetch = null;
      setLoading(false);
    }
  };

  async function recheckWhatsAppWebhook() {
    setWebhookChecking(true);
    try {
      const status = await whatsappApi.getStatus(true);
      setConnectionStatus(status);
      if (globalWhatsAppDataCache) {
        globalWhatsAppDataCache = { ...globalWhatsAppDataCache, connectionStatus: status, fetchedAt: Date.now() };
      }
    } catch (error) {
      setNotice({ type: "error", text: error instanceof Error ? error.message : "Could not recheck the WhatsApp webhook." });
    } finally {
      setWebhookChecking(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void loadData(), 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!session) return;
    let active = true;
    void billingApi.summary(true).then((summary) => {
      if (active) setBillingSummary(summary);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [session]);

  // Keep webhook-delivered chats visible without requiring a manual page refresh.
  useEffect(() => {
    if (activeTab !== "live-chat") return;
    const interval = window.setInterval(() => void loadData(true), 10_000);
    return () => window.clearInterval(interval);
  }, [activeTab]);

  const hasRunningCampaigns = campaigns.some((campaign) => campaign.status === "running");
  const hasScheduledCampaigns = campaigns.some((campaign) => campaign.status === "scheduled");
  useEffect(() => {
    if (activeTab !== "campaigns" || (!hasRunningCampaigns && !hasScheduledCampaigns)) return;
    const interval = window.setInterval(() => void loadData(true), hasRunningCampaigns ? 5_000 : 60_000);
    return () => window.clearInterval(interval);
  }, [activeTab, hasRunningCampaigns, hasScheduledCampaigns]);

  // Recheck pending template approvals with Meta while the template screen is open.
  const hasPendingTemplates = templates.some((template) => template.status === "PENDING");
  useEffect(() => {
    if (activeTab !== "templates" || !hasPendingTemplates) return;

    let stopped = false;
    let syncing = false;
    const syncPendingTemplates = async () => {
      if (syncing) return;
      syncing = true;
      try {
        const result = await whatsappApi.syncTemplates();
        if (stopped || !result.ok) return;
        setTemplates(result.templates);
        if (globalWhatsAppDataCache) {
          globalWhatsAppDataCache = {
            ...globalWhatsAppDataCache,
            templates: result.templates,
            fetchedAt: Date.now(),
          };
        }
      } catch {
        // Keep showing the last known Meta status if a temporary sync fails.
      } finally {
        syncing = false;
      }
    };

    void syncPendingTemplates();
    const interval = window.setInterval(() => void syncPendingTemplates(), 15_000);
    return () => {
      stopped = true;
      window.clearInterval(interval);
    };
  }, [activeTab, hasPendingTemplates]);

  const tabTitles: Record<WhatsAppTab, { title: string; desc: string }> = {
    templates: {
      title: "Templates",
      desc: "Create, review, and preview your message templates.",
    },
    "contact-groups": {
      title: "Contact Groups",
      desc: "Organize the people you message.",
    },
    campaigns: {
      title: "Campaigns",
      desc: "Plan messages for your contact groups.",
    },
    agents: {
      title: "Agents",
      desc: "Set up automatic replies and handoff.",
    },
    "live-chat": {
      title: "Live Chat",
      desc: "Read and reply to conversations.",
    },
    "meta-forms": {
      title: "Meta Forms",
      desc: "Collect information through chat forms.",
    },
    "flow-maker": {
      title: "Flow Maker",
      desc: "Build simple conversation paths.",
    },
  };

  const isConnected = connectionStatus?.connected ?? false;
  const connectedAccounts = connectionStatus?.accounts || [];
  const displayNumber = connectionStatus?.metadata?.displayPhoneNumber || connectionStatus?.accountId;
  const extraCount = Math.max(0, connectedAccounts.length - 1);

  if (!session) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#fafafa] text-[13px] font-medium text-[#71717a]">
        Loading WhatsApp...
      </main>
    );
  }

  return (
    <main
      className={`dashboard-home-theme whatsapp-workspace grid min-h-screen w-full min-w-0 overflow-x-clip bg-[#f7f9f8] dark:bg-[#09090b] text-[#171717] dark:text-zinc-100 ${showUserSidebar ? "lg:grid-cols-[248px_minmax(0,1fr)]" : "lg:grid-cols-[64px_minmax(0,1fr)]"
        }`}
    >
      <DashboardSidebar
        activeLabel={tabTitles[activeTab].title}
        userInitials={getInitials(session.name)}
        userName={session.name}
        userEmail={session.email}
        onLogout={() => void logoutSession().then(() => router.replace("/login"))}
        showUserSidebar={showUserSidebar}
        setShowUserSidebar={setShowUserSidebar}
      />

      <section
        className={`relative grid min-w-0 ${activeTab === "flow-maker" ? "grid-rows-[auto_minmax(0,1fr)] min-h-screen" : "content-start"} bg-[#ffffff] dark:bg-[#09090b] ${(whatsappPaywallLocked || awaitingBillingCheck) ? "max-h-screen overflow-hidden" : ""}`}
        style={{ backgroundColor: "#ffffff" }}
      >
        {(whatsappPaywallLocked || awaitingBillingCheck) ? (
          <div
            aria-hidden="true"
            className="grid min-h-screen content-start pointer-events-none select-none blur-[1.5px]"
            style={{ backgroundColor: "#ffffff" }}
          >
            <DashboardPageHeader
              eyebrow="WhatsApp workspace"
              title={tabTitles[activeTab].title}
              description={tabTitles[activeTab].desc}
              compact
            />
            <div className="mx-auto grid w-full max-w-[1280px] gap-4 px-4 py-5 sm:px-6">
              <div
                className="overflow-hidden rounded-xl border"
                style={{ backgroundColor: "#ffffff", borderColor: "#eaeaea" }}
              >
                <div
                  className="flex items-center justify-between gap-3 border-b px-4 py-3"
                  style={{ backgroundColor: "#fafafa", borderColor: "#eaeaea" }}
                >
                  <div className="h-8 w-64 rounded-lg border" style={{ backgroundColor: "#ffffff", borderColor: "#e5e7eb" }} />
                  <div className="h-8 w-28 rounded-lg border" style={{ backgroundColor: "#ffffff", borderColor: "#e5e7eb" }} />
                </div>
                <div className="grid place-items-center py-20 text-center">
                  <p className="m-0 text-xs font-medium text-slate-400">
                    {tabTitles[activeTab].title} · Plan required to access
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : (
        <div
          className={`min-w-0 bg-white ${activeTab === "flow-maker" ? "grid grid-rows-[auto_minmax(0,1fr)] min-h-screen" : "grid content-start"}`}
        >
        {/* Workspace and Header */}
        {activeTab === "flow-maker" ? (
          <DashboardPageHeader workspaceBarOnly />
        ) : (
          <DashboardPageHeader
            eyebrow="WhatsApp workspace"
            title={tabTitles[activeTab].title}
            description={tabTitles[activeTab].desc}
            compact
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowConnectModal(true)}
                  className={`inline-flex h-8 items-center gap-2 rounded-md px-3 text-[12.5px] font-medium transition ${isConnected
                      ? "border border-[#eaeaea] bg-white text-[#171717] hover:bg-[#f4f4f5] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                      : "border border-[#2563eb] bg-[#2563eb] text-white hover:bg-[#1d4ed8]"
                    }`}
                >
                  <span
                    className={`size-1.5 rounded-full ${isConnected ? "bg-emerald-600" : "bg-white/85"
                      }`}
                  />
                  {isConnected ? (
                    <span className="max-w-56 truncate sm:max-w-none">
                      Connected {displayNumber ? `· ${displayNumber}` : ""}{extraCount > 0 ? ` (+${extraCount} more)` : ""}
                    </span>
                  ) : (
                    <span>Connect WhatsApp</span>
                  )}
                </button>
              </div>
            }
          />
        )}

        {activeTab === "flow-maker" ? (
          <div className="wa-studio-host">
            <nav className="flex gap-1 overflow-x-auto border-b border-[#eaeaea] dark:border-zinc-800 bg-white dark:bg-[#09090b] px-4 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:hidden" aria-label="WhatsApp sections">
              {(["templates", "contact-groups", "campaigns", "agents", "live-chat", "meta-forms", "flow-maker"] as WhatsAppTab[]).map((tab) => (
                <Link key={tab} href={`/dashboard/whatsapp/${tab}`} aria-current={activeTab === tab ? "page" : undefined} className={`shrink-0 rounded-md border px-2.5 py-1.5 text-[12px] font-medium transition ${activeTab === tab ? "border-[#2563eb] bg-[#2563eb] text-white" : "border-transparent text-[#52525b] hover:bg-[#f4f4f5] hover:text-[#171717] dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"}`}>
                  {tabTitles[tab].title}
                </Link>
              ))}
            </nav>
            {loading ? (
              <div className="grid h-64 place-items-center text-[12.5px] text-[#71717a] dark:text-zinc-400">
                <div className="flex flex-col items-center gap-2">
                  <span className="size-5 animate-spin rounded-full border-2 border-[#2563eb] border-t-transparent" />
                  <span>Loading WhatsApp Flow Studio...</span>
                </div>
              </div>
            ) : (
              <WhatsAppFlowMakerView
                flows={flows}
                accounts={connectedAccounts}
                whatsappConnected={connectionStatus?.connected}
                webhook={connectionStatus?.webhook}
                webhookChecking={webhookChecking}
                onRecheckWebhook={() => void recheckWhatsAppWebhook()}
                templates={templates}
                publicWebhookBaseUrl={publicWebhookBaseUrl}
                onRefresh={() => void loadData(true)}
                onOpenConnectWhatsApp={() => setShowConnectModal(true)}
              />
            )}
          </div>
        ) : (
          <div className="dashboard-page-content mx-auto w-full max-w-[1280px] space-y-4 px-4 py-4 sm:px-6">
            {billingSummary && !billingSummary.whiteLabel ? (
              billingSummary.subscription?.whatsappPlanStatus === "active" && billingSummary.activeWhatsAppPlan ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs text-emerald-900">
                  <div className="flex items-center gap-2">
                    <span className="size-2 rounded-full bg-emerald-600" />
                    <span>
                      Active package: <strong>{billingSummary.activeWhatsAppPlan.name}</strong>
                      {billingSummary.subscription?.whatsappPeriodEnd
                        ? ` · Renews ${new Date(billingSummary.subscription.whatsappPeriodEnd).toLocaleDateString("en-IN", { dateStyle: "medium" })}`
                        : ""}
                    </span>
                  </div>
                  <button
                    className="inline-flex h-8 items-center rounded-lg border border-emerald-300 bg-white px-3 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-50 hover:text-emerald-950"
                    onClick={() => setShowManagePlanModal(true)}
                    type="button"
                  >
                    Upgrade / Renew package
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
                  <div>
                    <strong className="block text-sm font-bold text-amber-950">Take a package to start WhatsApp Automation</strong>
                    <span className="mt-0.5 block text-amber-900">
                      Choose Starter (₹999/mo), Growth (₹1,499/mo · Razorpay &amp; ₹1.5/broadcast), or Pro (₹1,999/mo) to unlock.
                    </span>
                  </div>
                </div>
              )
            ) : null}
            <nav className="-mx-4 flex gap-1 overflow-x-auto border-b border-[#eaeaea] dark:border-zinc-800 px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:px-0 lg:hidden" aria-label="WhatsApp sections">
              {(["templates", "contact-groups", "campaigns", "agents", "live-chat", "meta-forms", "flow-maker"] as WhatsAppTab[]).map((tab) => (
                <Link key={tab} href={`/dashboard/whatsapp/${tab}`} aria-current={activeTab === tab ? "page" : undefined} className={`shrink-0 rounded-md border px-2.5 py-1.5 text-[12px] font-medium transition ${activeTab === tab ? "border-[#2563eb] bg-[#2563eb] text-white" : "border-transparent text-[#52525b] hover:bg-[#f4f4f5] hover:text-[#171717] dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"}`}>
                  {tabTitles[tab].title}
                </Link>
              ))}
            </nav>
            {/* Global Notice Alert */}
            {notice && (
              <div
                className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-[12.5px] font-medium ${notice.type === "success"
                    ? "border-[#eaeaea] bg-white text-[#171717] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
                    : "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300"
                  }`}
              >
                <span>{notice.text}</span>
                <button onClick={() => setNotice(null)} className="text-current font-bold">
                  ✕
                </button>
              </div>
            )}

            {isConnected && connectionStatus?.webhook &&
              (!connectionStatus.webhook.receiverReady ||
                !connectionStatus.webhook.subscribed ||
                connectionStatus.webhook.coexistenceSubscribed === false) && (
                <div className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-[12px] text-amber-950 shadow-sm dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-amber-200 text-[11px] font-bold text-amber-900 dark:bg-amber-900/60 dark:text-amber-100">!</span>
                    <div className="min-w-0">
                      <strong className="block text-[12px] font-bold">
                        {!connectionStatus.webhook.receiverReady
                          ? "Inbound messages are blocked"
                          : !connectionStatus.webhook.subscribed
                            ? "Inbound webhook status could not be confirmed"
                            : "Coexistence webhook fields are not all subscribed"}
                      </strong>
                      <p className="mb-0 mt-1 leading-relaxed text-amber-900/90 dark:text-amber-100/80">
                        {!connectionStatus.webhook.receiverReady
                          ? "Set META_APP_SECRET on the backend and restart it so inbound webhook signatures can be verified."
                          : !connectionStatus.webhook.subscribed
                            ? <>Your WhatsApp account is still connected. This check only affects receiving incoming chats; outbound messages can continue to work. In Meta for Developers, open your app → WhatsApp → Configuration and confirm the <strong>messages</strong> webhook field is subscribed. Callback URL: <code className="break-all rounded bg-amber-100 px-1 dark:bg-amber-900/50">{connectionStatus.webhook.callbackUrl || "the backend WhatsApp webhook URL"}</code>. Use the same verification token configured on the backend.</>
                            : <>In Meta for Developers → WhatsApp → Configuration, subscribe the missing coexistence webhook fields (<code className="rounded bg-amber-100 px-1 dark:bg-amber-900/50">{(connectionStatus.webhook.missingCoexistenceFields || ["smb_message_echoes", "smb_app_state_sync", "history"]).join(", ")}</code>) so mobile app replies, contacts, and chat history stay in sync.</>}
                      </p>
                    </div>
                  </div>
                  {connectionStatus.webhook.receiverReady && (
                    <div className="flex shrink-0 flex-wrap items-center gap-2 pl-8 sm:pl-0">
                      <a href="https://developers.facebook.com/apps/" target="_blank" rel="noreferrer" className="inline-flex h-8 items-center rounded-lg border border-amber-300 bg-white px-3 text-[11px] font-semibold text-amber-950 transition hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100 dark:hover:bg-amber-900/50">Open Meta app</a>
                      <button type="button" onClick={() => void recheckWhatsAppWebhook()} disabled={webhookChecking} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-amber-900 px-3 text-[11px] font-semibold text-white transition hover:bg-amber-800 disabled:cursor-wait disabled:opacity-60 dark:bg-amber-200 dark:text-amber-950 dark:hover:bg-amber-100">
                        {webhookChecking && <span className="size-3 animate-spin rounded-full border border-current border-t-transparent" />}
                        {webhookChecking ? "Checking..." : "Recheck"}
                      </button>
                    </div>
                  )}
                </div>
              )}

            {/* Sub-feature Views */}
            {loading ? (
              <div className="grid h-64 place-items-center text-[12.5px] text-[#71717a] dark:text-zinc-400">
                <div className="flex flex-col items-center gap-2">
                  <span className="size-5 animate-spin rounded-full border-2 border-[#2563eb] border-t-transparent" />
                  <span>Synchronizing WhatsApp data...</span>
                </div>
              </div>
            ) : (
              <div className="whatsapp-view min-w-0">
                {activeTab === "templates" && (
                  <WhatsAppTemplatesView
                    templates={templates}
                    onRefresh={() => void loadData(true)}
                    onOpenConnectModal={() => setShowConnectModal(true)}
                    isConnected={isConnected}
                  />
                )}

                {activeTab === "contact-groups" && (
                  <WhatsAppContactGroupsView
                    groups={groups}
                    contacts={contacts}
                    onRefresh={() => void loadData(true)}
                    onNavigateToCampaign={(groupId) => {
                      router.push("/dashboard/whatsapp/campaigns");
                    }}
                  />
                )}

                {activeTab === "campaigns" && (
                  <WhatsAppCampaignsView
                    campaigns={campaigns}
                    templates={templates}
                    groups={groups}
                    accounts={connectedAccounts}
                    onRefresh={() => void loadData(true)}
                  />
                )}

                {activeTab === "agents" && (
                  <WhatsAppAgentsView
                    config={agentConfig}
                    accounts={connectedAccounts}
                    onRefresh={() => void loadData(true)}
                  />
                )}

                {activeTab === "live-chat" && (
                  <WhatsAppLiveChatView
                    conversations={conversations}
                    templates={templates}
                    onRefresh={() => void loadData(true)}
                  />
                )}

                {activeTab === "meta-forms" && (
                  <WhatsAppMetaFormsView forms={forms} onRefresh={() => void loadData(true)} />
                )}
              </div>
            )}
          </div>
        )}
        </div>
        )}

        {awaitingBillingCheck ? (
          <div
            className={`vozon-backdrop fixed top-0 right-0 bottom-0 left-0 z-30 flex items-center justify-center p-6 ${showUserSidebar ? "lg:left-[248px]" : "lg:left-[64px]"}`}
            style={{ backgroundColor: "rgba(255, 255, 255, 0.52)", backdropFilter: "blur(5px)" }}
          >
            <div className="vozon-modal-pop rounded-3xl border border-slate-200/90 bg-white px-7 py-6 text-center shadow-[0_20px_60px_-15px_rgba(15,23,42,0.12)]">
              <span className="mx-auto block size-6 animate-spin rounded-full border-2 border-[#2563eb] border-t-transparent" />
              <p className="mt-3 mb-0 text-xs font-semibold text-slate-800">Checking WhatsApp subscription...</p>
            </div>
          </div>
        ) : null}

        {whatsappPaywallLocked || showManagePlanModal ? (
          <div
            aria-modal="true"
            className={`vozon-backdrop fixed top-0 right-0 bottom-0 left-0 z-50 flex items-center justify-center overflow-y-auto px-4 py-6 sm:px-6 ${showUserSidebar ? "lg:left-[248px]" : "lg:left-[64px]"}`}
            role="dialog"
            style={{ backgroundColor: "rgba(255, 255, 255, 0.58)", backdropFilter: "blur(4px)" }}
          >
            <div
              className="vozon-modal-pop relative my-auto w-full max-w-[920px] overflow-hidden border bg-white p-5 sm:p-6"
              style={{
                borderRadius: "20px",
                borderColor: "#e2e8f0",
                backgroundColor: "#ffffff",
                boxShadow: "0 24px 64px -16px rgba(15, 23, 42, 0.16), 0 4px 16px -4px rgba(15, 23, 42, 0.06)",
              }}
            >
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-1.5"
                style={{ background: "linear-gradient(90deg, #2563eb 0%, #6366f1 55%, #06b6d4 100%)" }}
              />
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-[11px] font-bold"
                      style={{ backgroundColor: "#eff6ff", color: "#1d4ed8", borderColor: "#bfdbfe" }}
                    >
                      <span className="size-1.5 rounded-full" style={{ backgroundColor: "#2563eb" }} />
                      {whatsappPaywallLocked ? "WhatsApp Plan Required" : `Active Plan: ${billingSummary?.activeWhatsAppPlan?.name ?? ""}`}
                    </span>
                    <span
                      className="rounded-full border px-3 py-0.5 text-[11px] font-semibold"
                      style={{ backgroundColor: "#f8fafc", borderColor: "#e2e8f0", color: "#334155" }}
                    >
                      Instant Razorpay Activation · +18% GST
                    </span>
                  </div>
                  <h2 className="mt-2 mb-0 text-xl font-extrabold tracking-tight text-slate-900 sm:text-[22px]">
                    {whatsappPaywallLocked
                      ? "Take a package to unlock WhatsApp Automation"
                      : "Upgrade or Renew WhatsApp Plan"}
                  </h2>
                  <p className="mt-1 mb-0 text-xs text-slate-500">
                    Instant access to Templates, Contact Groups, Campaigns, Agents, Live Chat, Meta Forms &amp; Flow Maker via Razorpay.
                  </p>
                </div>
                {!whatsappPaywallLocked ? (
                  <button
                    className="inline-flex h-8.5 items-center rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
                    disabled={Boolean(payingPlanId)}
                    onClick={() => setShowManagePlanModal(false)}
                    type="button"
                  >
                    Close
                  </button>
                ) : null}
              </div>

              {paywallNotice ? (
                <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
                  {paywallNotice}
                </div>
              ) : null}

              <div className="mt-4 grid gap-3.5 md:grid-cols-3">
                {(billingSummary?.whatsappPlans ?? []).map((wa, index) => {
                  const isPaying = payingPlanId === wa.id;
                  const isFeatured = Boolean(wa.badge);
                  const isCurrent = billingSummary?.subscription?.whatsappPlan === wa.id && billingSummary?.subscription?.whatsappPlanStatus === "active";
                  return (
                    <div
                      className="vozon-card-stagger group relative flex flex-col justify-between border p-4 transition-all duration-200 hover:-translate-y-0.5"
                      key={wa.id}
                      style={{
                        animationDelay: `${index * 65}ms`,
                        borderRadius: "16px",
                        ...(isFeatured
                          ? {
                              borderColor: "#2563eb",
                              borderWidth: "1.5px",
                              background: "linear-gradient(180deg, #eff6ff 0%, #ffffff 42%, #ffffff 100%)",
                              boxShadow: "0 14px 32px -12px rgba(37, 99, 235, 0.22)",
                            }
                          : {
                              borderColor: "#e2e8f0",
                              backgroundColor: "#ffffff",
                              boxShadow: "0 2px 10px -4px rgba(15, 23, 42, 0.06)",
                            }),
                      }}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-900">
                            {wa.name}
                          </span>
                          {wa.badge ? (
                            <span
                              className="rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                              style={{ backgroundColor: "#2563eb", color: "#ffffff" }}
                            >
                              {wa.badge}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1 mb-0 min-h-[32px] text-[11.5px] leading-snug text-slate-500">
                          {wa.tagline}
                        </p>

                        <div
                          className="mt-3 rounded-xl border p-3"
                          style={{
                            backgroundColor: isFeatured ? "#ffffff" : "#f8fafc",
                            borderColor: isFeatured ? "#dbeafe" : "#e2e8f0",
                          }}
                        >
                          <div className="flex items-baseline gap-1">
                            <span className="text-[22px] font-extrabold tabular-nums text-slate-900">
                              ₹{wa.priceInr.toLocaleString("en-IN")}
                            </span>
                            <span className="text-xs font-medium text-slate-500">/ month</span>
                          </div>
                          <p className="mt-0.5 mb-0 text-[11px] text-slate-500">
                            + ₹{wa.gstInr.toLocaleString("en-IN")} GST (18%) ={" "}
                            <strong className="text-slate-900">₹{wa.totalPayableInr.toLocaleString("en-IN")}</strong>
                          </p>
                        </div>

                        <ul className="mt-3 grid gap-1.5 p-0 text-[11.5px] text-slate-700 list-none">
                          {wa.features.map((feat) => (
                            <li className="flex items-start gap-2" key={feat}>
                              <span
                                className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full text-[10px] font-bold"
                                style={{ backgroundColor: "#dcfce7", color: "#15803d" }}
                              >
                                ✓
                              </span>
                              <span>{feat}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-100">
                        <button
                          className="inline-flex h-9 w-full items-center justify-center rounded-xl px-4 text-xs font-semibold text-white shadow-sm transition-all duration-150 hover:opacity-95 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                          style={{ backgroundColor: "#2563eb", color: "#ffffff" }}
                          disabled={Boolean(payingPlanId) || !billingSummary?.configured}
                          onClick={() => void purchaseWhatsAppPlan(wa.id, wa.name)}
                          type="button"
                        >
                          {isPaying
                            ? "Opening Razorpay..."
                            : isCurrent
                              ? `Renew Plan · ₹${wa.totalPayableInr.toLocaleString("en-IN")}`
                              : `Choose & Pay ₹${wa.totalPayableInr.toLocaleString("en-IN")}`}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5 text-[11.5px] text-slate-500">
                <span>Instant activation via Razorpay · Unlocks immediately after payment verification.</span>
                {whatsappPaywallLocked ? (
                  <Link
                    className="inline-flex h-8.5 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 no-underline shadow-2xs transition hover:border-slate-300 hover:bg-slate-50"
                    href="/dashboard"
                  >
                    <svg aria-hidden="true" className="size-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path d="M19 12H5M12 19l-7-7 7-7" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <span>Back to Dashboard</span>
                  </Link>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}
      </section>

      {/* Embedded Signup & Connection Modal */}
      {showConnectModal && (
        <WhatsAppEmbeddedSignupModal
          status={connectionStatus}
          onClose={() => setShowConnectModal(false)}
          onSuccess={(msg) => {
            setNotice({ type: "success", text: msg });
            void loadData(true);
          }}
          onError={(err) => setNotice({ type: "error", text: err })}
        />
      )}
    </main>
  );
}

