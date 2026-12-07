"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { DashboardPageHeader } from "@/components/dashboard/DashboardPageHeader";
import {
  DashboardSidebar,
  getDashboardSidebarInitialState,
} from "@/components/dashboard/DashboardSidebar";
import {
  getServerSession,
  getSession,
  logoutSession,
  subscribeToSession,
  validateStoredSession,
} from "@/lib/auth";
import {
  voiceApi,
  type BackendCampaign,
  type CampaignAttemptBreakdown,
  type CampaignCallbackStatus,
  type CampaignLeadResult,
  type CampaignLeadStatusCounts,
  type CampaignOutcome,
  type CampaignResultFunnel,
  type CampaignResultSummary,
  type CampaignResultTimelinePoint,
  type CampaignScorecard,
  type CallRecord,
} from "@/lib/voice";

const CallDetailDrawer = dynamic(
  () => import("@/components/dashboard/CallDetailDrawer").then((m) => m.CallDetailDrawer),
  { ssr: false },
);

const CampaignResultsCharts = dynamic(
  () => import("@/components/dashboard/CampaignResultsCharts").then((m) => m.CampaignResultsCharts),
  { ssr: false },
);

type StatusTab = "" | "failed" | "retry_wait" | "completed" | "queued";

const outcomeOptions: { value: CampaignOutcome | ""; label: string }[] = [
  { value: "", label: "All outcomes" },
  { value: "qualified", label: "Qualified" },
  { value: "resolved", label: "Resolved" },
  { value: "follow_up", label: "Follow up" },
  { value: "not_interested", label: "Not interested" },
  { value: "missed", label: "Missed" },
  { value: "unknown", label: "Unclassified" },
];

const callbackOptions: { value: CampaignCallbackStatus; label: string }[] = [
  { value: "", label: "All callbacks" },
  { value: "scheduled", label: "Callback scheduled" },
  { value: "calling", label: "Callback calling" },
  { value: "retry_wait", label: "Callback retrying" },
  { value: "completed", label: "Callback completed" },
  { value: "needs_attention", label: "Callback needs attention" },
  { value: "cancelled", label: "Callback cancelled" },
];

function errorMessage(caught: unknown) {
  return caught instanceof Error ? caught.message : "Unable to load campaign results.";
}

function numberFormat(value: number) {
  return new Intl.NumberFormat("en-IN").format(value);
}

function readableValue(value: string) {
  return value ? value.replace(/_/g, " ") : "—";
}

function formatFieldLabel(key: string) {
  return key.replace(/[_-]+/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function formatDateTime(value: string | null | undefined, timezone = "Asia/Kolkata") {
  if (!value) return "—";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: timezone,
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(value));
  } catch {
    return new Date(value).toLocaleString();
  }
}

function formatDuration(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function statusTone(status: string): "rose" | "amber" | "emerald" | "sky" | "neutral" | "indigo" {
  if (status === "failed" || status === "needs_attention") return "rose";
  if (status === "retry_wait" || status === "follow_up" || status === "missed") return "amber";
  if (status === "completed" || status === "qualified" || status === "resolved") return "emerald";
  if (status === "active" || status === "calling" || status === "leased") return "indigo";
  if (status === "queued" || status === "scheduled") return "sky";
  return "neutral";
}

export function CampaignResultsView({ campaignId }: { campaignId: string }) {
  const router = useRouter();
  const session = useSyncExternalStore(subscribeToSession, getSession, getServerSession);
  const [showUserSidebar, setShowUserSidebar] = useState(getDashboardSidebarInitialState);

  const [campaign, setCampaign] = useState<BackendCampaign | null>(null);
  const [summary, setSummary] = useState<CampaignResultSummary | null>(null);
  const [funnel, setFunnel] = useState<CampaignResultFunnel | null>(null);
  const [timeline, setTimeline] = useState<CampaignResultTimelinePoint[]>([]);
  const [attemptBreakdown, setAttemptBreakdown] = useState<CampaignAttemptBreakdown[]>([]);
  const [leadStatusCounts, setLeadStatusCounts] = useState<CampaignLeadStatusCounts>({
    queued: 0,
    active: 0,
    retryWait: 0,
    completed: 0,
    failed: 0,
    suppressed: 0,
    cancelled: 0,
  });
  const [scorecard, setScorecard] = useState<CampaignScorecard>({
    enabled: true,
    connectionWeight: 20,
    outcomeWeight: 20,
    goalWeight: 40,
    followUpWeight: 20,
  });

  const [leads, setLeads] = useState<CampaignLeadResult[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [statusTab, setStatusTab] = useState<StatusTab>("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [outcome, setOutcome] = useState<CampaignOutcome | "">("");
  const [callbackStatus, setCallbackStatus] = useState<CampaignCallbackStatus>("");

  const [loadingPage, setLoadingPage] = useState(true);
  const [loadingResults, setLoadingResults] = useState(true);
  const [pageError, setPageError] = useState("");
  const [notice, setNotice] = useState("");
  const [refreshVersion, setRefreshVersion] = useState(0);

  const [showAdvancedCharts, setShowAdvancedCharts] = useState(false);
  const [reanalyzing, setReanalyzing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [savingScorecard, setSavingScorecard] = useState(false);
  const [updatingLeadId, setUpdatingLeadId] = useState("");
  const [copiedPhoneId, setCopiedPhoneId] = useState<string | null>(null);

  // Selection for Retry / Call Now
  const [selectedFailedIds, setSelectedFailedIds] = useState<string[]>([]);
  const [retryModalLeads, setRetryModalLeads] = useState<CampaignLeadResult[] | null>(null);
  const [retryCampaignName, setRetryCampaignName] = useState("");
  const [retrySendMode, setRetrySendMode] = useState<"now" | "schedule">("now");
  const [retryScheduledAt, setRetryScheduledAt] = useState("");
  const [retryMaxAttempts, setRetryMaxAttempts] = useState(3);
  const [retryGapHours, setRetryGapHours] = useState(2);
  const [launchingRetry, setLaunchingRetry] = useState(false);
  const [createdRetryCampaignId, setCreatedRetryCampaignId] = useState<string | null>(null);

  // Dossier & Call drawer & Conversion modal
  const [dossierLead, setDossierLead] = useState<CampaignLeadResult | null>(null);
  const [selectedCall, setSelectedCall] = useState<CallRecord | null>(null);
  const [openingCallId, setOpeningCallId] = useState("");
  const [conversionLead, setConversionLead] = useState<CampaignLeadResult | null>(null);
  const [conversionType, setConversionType] = useState<
    "appointment" | "booking" | "payment" | "revenue" | "lead" | "other"
  >("appointment");
  const [conversionAmount, setConversionAmount] = useState("0");
  const [conversionReference, setConversionReference] = useState("");
  const [savingConversion, setSavingConversion] = useState(false);

  const dossierDialogRef = useRef<HTMLDialogElement>(null);
  const retryDialogRef = useRef<HTMLDialogElement>(null);
  const pageSize = 50;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  // Auth & initial campaign metadata fetch
  useEffect(() => {
    if (!session) {
      router.replace(`/login?next=/dashboard/campaign/${campaignId}`);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setLoadingPage(true);
      void Promise.all([validateStoredSession(), voiceApi.campaign(campaignId)])
        .then(([valid, campaignRes]) => {
          if (cancelled) return;
          if (!valid) {
            router.replace(`/login?next=/dashboard/campaign/${campaignId}`);
            return;
          }
          setCampaign(campaignRes.campaign);
          setPageError("");
        })
        .catch((caught) => {
          if (!cancelled) setPageError(errorMessage(caught));
        })
        .finally(() => {
          if (!cancelled) setLoadingPage(false);
        });
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [campaignId, router, session]);

  // Periodic visibility-aware refresh while campaign is active
  const campaignStatus = campaign?.status;
  useEffect(() => {
    if (campaignStatus !== "running" && campaignStatus !== "scheduled") return undefined;
    const intervalMs = campaignStatus === "running" ? 6000 : 30_000;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        setRefreshVersion((v) => v + 1);
      }
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [campaignStatus]);

  // Load analytics + filtered leads
  useEffect(() => {
    if (!campaign) return;
    let active = true;
    const timer = window.setTimeout(() => {
      setLoadingResults(true);
      void Promise.all([
        voiceApi.campaignResults(campaign._id),
        voiceApi.campaignLeads(campaign._id, {
          page,
          limit: pageSize,
          status: statusTab || undefined,
          search: search.trim(),
          outcome,
          callbackStatus,
        }),
      ])
        .then(([res, leadsRes]) => {
          if (!active) return;
          setSummary(res.summary);
          setFunnel(res.funnel);
          setTimeline(res.timeline);
          setAttemptBreakdown(res.attemptBreakdown ?? []);
          if (res.leadStatusCounts) setLeadStatusCounts(res.leadStatusCounts);
          setScorecard(res.campaign.scorecard);
          setLeads(leadsRes.leads);
          setTotal(leadsRes.total);
          setDossierLead((prev) =>
            prev ? leadsRes.leads.find((item) => item._id === prev._id) ?? prev : null,
          );
          setPageError("");
        })
        .catch((caught) => {
          if (active) setPageError(errorMessage(caught));
        })
        .finally(() => {
          if (active) setLoadingResults(false);
        });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [callbackStatus, campaign, outcome, page, refreshVersion, search, statusTab]);

  // Native <dialog> sync for Dossier & Retry modal
  useEffect(() => {
    const dialog = dossierDialogRef.current;
    if (!dialog) return;
    if (dossierLead && !dialog.open) dialog.showModal();
    else if (!dossierLead && dialog.open) dialog.close();
  }, [dossierLead]);

  useEffect(() => {
    const dialog = retryDialogRef.current;
    if (!dialog) return;
    if (retryModalLeads && !dialog.open) dialog.showModal();
    else if (!retryModalLeads && dialog.open) dialog.close();
  }, [retryModalLeads]);

  const openCallDrawer = useCallback(async (callId: string) => {
    setOpeningCallId(callId);
    setPageError("");
    try {
      const res = await voiceApi.call(callId);
      setSelectedCall(res.call);
    } catch (caught) {
      setPageError(errorMessage(caught));
    } finally {
      setOpeningCallId("");
    }
  }, []);

  async function rerunAnalysis() {
    if (!campaign) return;
    setReanalyzing(true);
    setPageError("");
    try {
      const res = await voiceApi.reanalyzeCampaign(campaign._id, 50);
      setRefreshVersion((v) => v + 1);
      setNotice(`Reanalyzed ${res.analyzed} call${res.analyzed === 1 ? "" : "s"}.`);
    } catch (caught) {
      setPageError(errorMessage(caught));
    } finally {
      setReanalyzing(false);
    }
  }

  async function exportResults() {
    if (!campaign) return;
    setExporting(true);
    setPageError("");
    try {
      const blob = await voiceApi.campaignResultsCsv(campaign._id, {
        search: search.trim(),
        outcome,
        callbackStatus,
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${campaign.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "campaign"}-results.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (caught) {
      setPageError(errorMessage(caught));
    } finally {
      setExporting(false);
    }
  }

  async function reviewOutcome(leadId: string, nextOutcome: CampaignOutcome) {
    if (!campaign) return;
    setUpdatingLeadId(leadId);
    setPageError("");
    try {
      await voiceApi.reviewCampaignLeadOutcome(campaign._id, leadId, nextOutcome);
      setRefreshVersion((v) => v + 1);
    } catch (caught) {
      setPageError(errorMessage(caught));
    } finally {
      setUpdatingLeadId("");
    }
  }

  async function saveScorecard() {
    if (!campaign) return;
    setSavingScorecard(true);
    setPageError("");
    try {
      const res = await voiceApi.updateCampaignScorecard(campaign._id, scorecard);
      setScorecard(res.scorecard);
      setRefreshVersion((v) => v + 1);
      setNotice("QA scorecard weights updated.");
    } catch (caught) {
      setPageError(errorMessage(caught));
    } finally {
      setSavingScorecard(false);
    }
  }

  async function saveConversion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!campaign || !conversionLead) return;
    setSavingConversion(true);
    setPageError("");
    try {
      await voiceApi.recordCampaignLeadConversion(campaign._id, conversionLead._id, {
        type: conversionType,
        status: "verified",
        amount: Number(conversionAmount || 0),
        currency: "INR",
        externalId: conversionReference,
      });
      setConversionLead(null);
      setRefreshVersion((v) => v + 1);
      setNotice("Verified conversion recorded.");
    } catch (caught) {
      setPageError(errorMessage(caught));
    } finally {
      setSavingConversion(false);
    }
  }

  function openRetryModal(targetLeads: CampaignLeadResult[]) {
    if (!campaign || !targetLeads.length) return;
    setRetryModalLeads(targetLeads);
    setRetryCampaignName(`${campaign.name} — Retry`);
    setRetrySendMode("now");
    setRetryScheduledAt("");
    setRetryMaxAttempts(Math.max(1, campaign.maxAttempts || 3));
    setRetryGapHours(Math.max(1, Math.round((campaign.retryGapSeconds || 3600) / 3600)));
  }

  async function handleLaunchRetryCampaign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!campaign || !retryModalLeads?.length) return;
    if (retrySendMode === "schedule" && !retryScheduledAt) {
      setPageError("Choose a date and time for the scheduled retry campaign.");
      return;
    }
    setLaunchingRetry(true);
    setPageError("");
    try {
      const idempotencyKey =
        globalThis.crypto?.randomUUID?.() ?? `retry-${Date.now()}-${Math.random()}`;
      const created = await voiceApi.createCampaign({
        idempotencyKey,
        name: retryCampaignName.trim() || `${campaign.name} — Retry`,
        agentId: campaign.agentId,
        phoneNumberId: campaign.phoneNumberId,
        timezone: campaign.timezone || "Asia/Kolkata",
        windowStart: campaign.windowStart || "09:00",
        windowEnd: campaign.windowEnd || "21:00",
        dailyLimit: Math.max(campaign.dailyLimit || 250, retryModalLeads.length),
        concurrency: campaign.concurrency || 3,
        maxAttempts: Math.max(1, Math.min(10, Math.floor(retryMaxAttempts))),
        retryGapSeconds: Math.max(60, Math.floor(retryGapHours * 3600)),
        goal: campaign.goal || "",
        successCriteria: campaign.successCriteria || "",
        respectDnc: true,
        requireConsentLine: true,
        detectVoicemail: campaign.detectVoicemail ?? false,
        automaticCallbacks: campaign.automaticCallbacks ?? true,
        followUpEnabled: campaign.followUpEnabled ?? false,
        followUpDelaySeconds: campaign.followUpDelaySeconds ?? 86400,
        followUpAudience: campaign.followUpAudience ?? "all_eligible",
        followUpOutcomes: campaign.followUpOutcomes ?? ["follow_up"],
      });

      const payloadLeads = retryModalLeads.map((item, idx) => ({
        row: idx + 1,
        phone: item.phone,
        name: item.name || "",
        email: item.email || "",
        company: item.company || "",
        customFields: item.customFields ?? {},
        automationConsentConfirmed: true,
      }));
      await voiceApi.addCampaignLeads(created.campaign._id, payloadLeads);

      await voiceApi.launchCampaign(created.campaign._id, {
        mode: retrySendMode,
        ...(retrySendMode === "schedule"
          ? { scheduledAt: new Date(retryScheduledAt).toISOString() }
          : {}),
      });

      setCreatedRetryCampaignId(created.campaign._id);
      setNotice(
        `New retry campaign "${created.campaign.name}" created for ${payloadLeads.length} failed contact${payloadLeads.length === 1 ? "" : "s"} and added to All Campaigns.`,
      );
      setRetryModalLeads(null);
      setSelectedFailedIds([]);
    } catch (caught) {
      setPageError(errorMessage(caught));
    } finally {
      setLaunchingRetry(false);
    }
  }

  function copyPhone(id: string, phone: string) {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    void navigator.clipboard.writeText(phone).then(() => {
      setCopiedPhoneId(id);
      window.setTimeout(() => {
        setCopiedPhoneId((curr) => (curr === id ? null : curr));
      }, 1600);
    });
  }

  const userName = session?.name || "Workspace User";
  const userEmail = session?.email || "";
  const userInitials = useMemo(() => {
    const parts = userName.trim().split(/\s+/);
    return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "U";
  }, [userName]);

  const retriesCount = summary
    ? Math.max(0, summary.attempts - summary.attemptedContacts)
    : 0;

  const recoveredOnRetry = attemptBreakdown
    .filter((a) => a.attemptNumber > 1)
    .reduce((acc, item) => acc + item.connected, 0);

  const failedLeadsInView = useMemo(
    () => leads.filter((lead) => lead.status === "failed"),
    [leads],
  );
  const selectedFailedLeads = useMemo(
    () => failedLeadsInView.filter((lead) => selectedFailedIds.includes(lead._id)),
    [failedLeadsInView, selectedFailedIds],
  );
  const allVisibleFailedSelected =
    failedLeadsInView.length > 0 && selectedFailedLeads.length === failedLeadsInView.length;

  const kpiCards: Array<{
    id: StatusTab | "all";
    label: string;
    value: string;
    detail: string;
    accent: string;
    interactive?: boolean;
    targetTab?: StatusTab;
  }> = [
    {
      id: "all",
      label: "Total contacts",
      value: summary ? numberFormat(summary.contacts) : "—",
      detail: summary
        ? `${numberFormat(summary.attemptedContacts)} dialed · ${numberFormat(summary.attempts)} calls`
        : "Loading",
      accent: "#2563eb",
      interactive: true,
      targetTab: "",
    },
    {
      id: "completed",
      label: "Success rate",
      value: summary ? `${summary.pickupRate}%` : "—",
      detail: summary
        ? `${numberFormat(summary.connected)} connected · ${summary.goalRate}% goal`
        : "Loading",
      accent: "#0891b2",
      interactive: true,
      targetTab: "completed",
    },
    {
      id: "retry_wait",
      label: "Retries attempted",
      value: summary ? numberFormat(retriesCount) : "—",
      detail:
        recoveredOnRetry > 0
          ? `${numberFormat(recoveredOnRetry)} recovered · ${numberFormat(leadStatusCounts.retryWait)} waiting`
          : `${numberFormat(leadStatusCounts.retryWait)} waiting for retry`,
      accent: "#d97706",
      interactive: true,
      targetTab: "retry_wait",
    },
    {
      id: "failed",
      label: "Failed after max retries",
      value: summary ? numberFormat(leadStatusCounts.failed) : "—",
      detail: campaign
        ? `${numberFormat(summary?.failed ?? 0)} failed calls · max ${campaign.maxAttempts} attempts`
        : "Loading",
      accent: "#e11d48",
      interactive: true,
      targetTab: "failed",
    },
  ];

  const statusTabs: Array<{ id: StatusTab; label: string; count: number; dot?: string }> = [
    { id: "", label: "All contacts", count: summary?.contacts ?? total },
    { id: "failed", label: "Failed (Max Retries)", count: leadStatusCounts.failed, dot: "#e11d48" },
    { id: "retry_wait", label: "Retrying", count: leadStatusCounts.retryWait, dot: "#d97706" },
    { id: "completed", label: "Completed", count: leadStatusCounts.completed, dot: "#059669" },
    { id: "queued", label: "Queued", count: leadStatusCounts.queued + leadStatusCounts.active },
  ];

  return (
    <main
      className={`dashboard-home-theme grid min-h-screen w-full min-w-0 overflow-x-clip bg-[#f7f9f8] text-[#171717] ${
        showUserSidebar
          ? "lg:grid-cols-[248px_minmax(0,1fr)]"
          : "lg:grid-cols-[64px_minmax(0,1fr)]"
      }`}
    >
      <DashboardSidebar
        activeLabel="Campaigns"
        userInitials={userInitials}
        userName={userName}
        userEmail={userEmail}
        onLogout={() => {
          void logoutSession().then(() => router.replace("/login"));
        }}
        showUserSidebar={showUserSidebar}
        setShowUserSidebar={setShowUserSidebar}
      />

      <section className="min-w-0 overflow-hidden bg-[#fafafa]">
        <DashboardPageHeader
          eyebrow={
            campaign
              ? `Campaign results · ${readableValue(campaign.status)} · Max ${campaign.maxAttempts} attempts`
              : "Campaign results"
          }
          title={campaign?.name ?? "Campaign Results"}
          description="Understand retry-by-retry performance, inspect every call failure after max attempts, and launch follow-up retry campaigns."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAdvancedCharts((v) => !v)}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#eaeaea] bg-white px-3 text-[12px] font-medium text-[#52525b] transition hover:bg-[#f4f4f5] hover:text-[#171717]"
              >
                {showAdvancedCharts ? "Hide trend & QA" : "Trend & QA"}
              </button>
              <button
                type="button"
                onClick={() => void rerunAnalysis()}
                disabled={!campaign || reanalyzing}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#eaeaea] bg-white px-3 text-[12px] font-medium text-[#171717] transition hover:bg-[#f4f4f5] disabled:opacity-50"
              >
                {reanalyzing ? "Reanalyzing..." : "Rerun analysis"}
              </button>
              <button
                type="button"
                onClick={() => void exportResults()}
                disabled={!campaign || exporting}
                className="inline-flex h-8 items-center rounded-md border border-[#eaeaea] bg-white px-3 text-[12px] font-medium text-[#171717] transition hover:bg-[#f4f4f5] disabled:opacity-50"
              >
                {exporting ? "Exporting..." : "Export CSV"}
              </button>
              <Link
                href="/dashboard/campaign"
                className="cr-btn-dark inline-flex h-8 items-center rounded-md px-3 text-[12px] font-medium transition"
              >
                Back to Campaigns
              </Link>
            </div>
          }
        />

        <div className="dashboard-page-content w-full min-w-0 space-y-4 px-4 py-5 sm:px-6 sm:py-6">
          {pageError ? (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-md border border-[#eaeaea] bg-white px-3.5 py-2.5 text-xs font-medium text-[#171717]"
              style={{ borderLeft: "3px solid #e11d48" }}
            >
              <span>{pageError}</span>
              <button
                type="button"
                onClick={() => setPageError("")}
                className="text-[#71717a] hover:text-[#171717]"
                aria-label="Dismiss error"
              >
                ✕
              </button>
            </div>
          ) : null}

          {notice ? (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#eaeaea] bg-white px-3.5 py-2.5 text-xs font-medium text-[#171717]"
              style={{ borderLeft: "3px solid #059669" }}
            >
              <div className="flex flex-wrap items-center gap-3">
                <span>{notice}</span>
                {createdRetryCampaignId ? (
                  <>
                    <Link
                      href={`/dashboard/campaign/${createdRetryCampaignId}`}
                      className="font-semibold text-[#171717] underline"
                    >
                      Open new campaign results
                    </Link>
                    <Link
                      href="/dashboard/campaign"
                      className="font-semibold text-[#2563eb] underline"
                    >
                      View in All Campaigns
                    </Link>
                  </>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => setNotice("")}
                className="text-[#71717a] hover:text-[#171717]"
                aria-label="Dismiss message"
              >
                ✕
              </button>
            </div>
          ) : null}

          {loadingPage && !campaign ? (
            <div className="cr-panel-card p-10 text-center text-sm text-[#71717a]">
              Loading campaign intelligence...
            </div>
          ) : null}

          {campaign ? (
            <>
              {/* 1. Compact 4-Card KPI Strip */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {kpiCards.map((card) => {
                  const isSelected = Boolean(card.interactive && statusTab === card.targetTab);
                  const Tag = card.interactive ? "button" : "div";
                  return (
                    <Tag
                      key={card.id}
                      type={card.interactive ? "button" : undefined}
                      data-interactive={card.interactive ? "true" : "false"}
                      data-selected={isSelected ? "true" : "false"}
                      onClick={
                        card.interactive
                          ? () => {
                              setStatusTab(card.targetTab ?? "");
                              setPage(1);
                            }
                          : undefined
                      }
                      style={{ "--metric-accent": card.accent } as React.CSSProperties}
                      className="cr-metric-card rounded-xl px-3.5 py-2.5 text-left"
                    >
                      <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.05em] text-[#71717a]">
                        <span
                          className="size-1.5 rounded-full"
                          style={{ background: card.accent }}
                          aria-hidden="true"
                        />
                        {card.label}
                      </span>
                      <div className="mt-1 flex items-baseline justify-between gap-2">
                        <strong className="text-lg font-bold tracking-tight text-[#171717] tabular-nums">
                          {card.value}
                        </strong>
                        <span className="truncate text-[11px] text-[#71717a]">{card.detail}</span>
                      </div>
                    </Tag>
                  );
                })}
              </div>

              {/* 2. Compact 2-Section Analytics (Retry Performance + Funnel Overview) */}
              <div className="grid gap-3 lg:grid-cols-2">
                <section className="cr-panel-card p-3.5">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div>
                      <h2 className="m-0 text-[12.5px] font-semibold text-[#171717]">
                        Retry-after-retry performance
                      </h2>
                      <p className="m-0 text-[11px] text-[#71717a]">
                        Connected vs. unanswered across Attempt 1–{campaign.maxAttempts}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-[10.5px] text-[#52525b]">
                      <span className="inline-flex items-center gap-1">
                        <span className="size-2 rounded-full bg-[#2563eb]" />
                        Connected
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="size-2 rounded-full bg-[#f59e0b]" />
                        Unanswered
                      </span>
                    </div>
                  </div>

                  {attemptBreakdown.length > 0 ? (
                    <>
                      <div className="h-[118px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={attemptBreakdown}
                            margin={{ top: 6, right: 6, left: -26, bottom: 0 }}
                            barCategoryGap="30%"
                          >
                            <CartesianGrid stroke="#eaeaea" vertical={false} strokeDasharray="3 3" />
                            <XAxis
                              dataKey="attemptNumber"
                              tickFormatter={(v) => (v === 1 ? "Att 1" : `Retry ${v - 1}`)}
                              tick={{ fontSize: 10.5, fill: "#71717a" }}
                              tickLine={false}
                              axisLine={false}
                            />
                            <YAxis
                              allowDecimals={false}
                              tick={{ fontSize: 10.5, fill: "#71717a" }}
                              tickLine={false}
                              axisLine={false}
                            />
                            <Tooltip
                              cursor={{ fill: "#f4f4f5" }}
                              contentStyle={{
                                backgroundColor: "#ffffff",
                                border: "1px solid #eaeaea",
                                borderRadius: 8,
                                fontSize: 11.5,
                              }}
                            />
                            <Bar
                              dataKey="connected"
                              name="Connected"
                              stackId="a"
                              fill="#2563eb"
                              maxBarSize={34}
                              radius={[0, 0, 0, 0]}
                            />
                            <Bar
                              dataKey="failed"
                              name="Unanswered / Failed"
                              stackId="a"
                              fill="#f59e0b"
                              maxBarSize={34}
                              radius={[4, 4, 0, 0]}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-[#f4f4f5] pt-2">
                        {attemptBreakdown.map((row) => (
                          <span key={row.attemptNumber} className="cr-pill" data-tone="neutral">
                            {row.attemptNumber === 1 ? "Att 1" : `Retry ${row.attemptNumber - 1}`}:{" "}
                            <strong className="text-[#171717]">{row.connectionRate}%</strong> ({row.connected}/{row.totalCalls})
                          </span>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="grid h-[118px] place-items-center rounded-lg border border-dashed border-[#eaeaea] bg-[#fafafa] text-[11.5px] text-[#71717a]">
                      Attempt metrics appear once dialing starts.
                    </div>
                  )}
                </section>

                <section className="cr-panel-card p-3.5">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div>
                      <h2 className="m-0 text-[12.5px] font-semibold text-[#171717]">
                        Campaign funnel &amp; recovery
                      </h2>
                      <p className="m-0 text-[11px] text-[#71717a]">
                        Reach, pickup, and goal progression
                      </p>
                    </div>
                    <span className="cr-pill" data-tone="indigo">
                      {numberFormat(recoveredOnRetry)} recovered on retry
                    </span>
                  </div>

                  {funnel ? (
                    <>
                      <div className="h-[118px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={[
                              { name: "Contacts", value: funnel.contacts },
                              { name: "Attempted", value: funnel.attempted },
                              { name: "Connected", value: funnel.connected },
                              { name: "Goals", value: funnel.goals },
                            ]}
                            margin={{ top: 6, right: 6, left: -26, bottom: 0 }}
                            barCategoryGap="30%"
                          >
                            <CartesianGrid stroke="#eaeaea" vertical={false} strokeDasharray="3 3" />
                            <XAxis
                              dataKey="name"
                              tick={{ fontSize: 10.5, fill: "#71717a" }}
                              tickLine={false}
                              axisLine={false}
                            />
                            <YAxis
                              allowDecimals={false}
                              tick={{ fontSize: 10.5, fill: "#71717a" }}
                              tickLine={false}
                              axisLine={false}
                            />
                            <Tooltip
                              cursor={{ fill: "#f4f4f5" }}
                              contentStyle={{
                                backgroundColor: "#ffffff",
                                border: "1px solid #eaeaea",
                                borderRadius: 8,
                                fontSize: 11.5,
                              }}
                            />
                            <Bar
                              dataKey="value"
                              name="Contacts"
                              fill="#2563eb"
                              maxBarSize={34}
                              radius={[4, 4, 0, 0]}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-[#f4f4f5] pt-2">
                        <span className="cr-pill" data-tone="indigo">
                          Qualified: {summary?.qualified ?? 0}
                        </span>
                        <span className="cr-pill" data-tone="amber">
                          Follow up: {summary?.followUp ?? 0}
                        </span>
                        <span className="cr-pill" data-tone="neutral">
                          Resolved: {summary?.resolved ?? 0}
                        </span>
                        <span className="cr-pill" data-tone="rose">
                          Exhausted: {leadStatusCounts.failed}
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="grid h-[118px] place-items-center rounded-lg border border-dashed border-[#eaeaea] bg-[#fafafa] text-[11.5px] text-[#71717a]">
                      Loading funnel...
                    </div>
                  )}
                </section>
              </div>

              {/* Optional Trend & QA Scorecard */}
              {showAdvancedCharts ? (
                <div className="space-y-4">
                  {funnel ? <CampaignResultsCharts funnel={funnel} timeline={timeline} /> : null}
                  <section className="cr-panel-card p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="m-0 text-sm font-semibold text-[#171717]">Campaign QA scorecard</h3>
                        <p className="mt-0.5 text-xs text-[#71717a]">
                          Weights must total 100. Scores use observable campaign evidence.
                        </p>
                      </div>
                      <button
                        className="cr-btn-dark inline-flex h-8 items-center rounded-md px-3 text-xs font-medium disabled:opacity-50"
                        type="button"
                        disabled={savingScorecard}
                        onClick={() => void saveScorecard()}
                      >
                        {savingScorecard ? "Saving..." : "Save scorecard"}
                      </button>
                    </div>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                      <label className="flex items-center gap-2 rounded-lg border border-[#eaeaea] bg-[#fafafa] px-3 py-2 text-xs font-semibold text-[#171717]">
                        <input
                          type="checkbox"
                          checked={scorecard.enabled}
                          onChange={(e) => setScorecard((c) => ({ ...c, enabled: e.target.checked }))}
                        />
                        Enabled
                      </label>
                      {(
                        [
                          ["connectionWeight", "Connected"],
                          ["outcomeWeight", "Classified"],
                          ["goalWeight", "Goal reached"],
                          ["followUpWeight", "Follow up handled"],
                        ] as const
                      ).map(([key, label]) => (
                        <label key={key} className="text-xs font-semibold text-[#52525b]">
                          {label}
                          <input
                            className="cr-ctrl-lg mt-1 w-full px-3"
                            type="number"
                            min={0}
                            max={100}
                            value={scorecard[key]}
                            onChange={(e) =>
                              setScorecard((c) => ({ ...c, [key]: Number(e.target.value) }))
                            }
                          />
                        </label>
                      ))}
                    </div>
                  </section>
                </div>
              ) : null}

              {/* 3. Lead-Analyzer-Style Command & Filter Bar */}
              <section aria-label="Filter contacts and launch retry calls" className="cr-command-card space-y-3 p-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div role="tablist" aria-label="Contact status filter" className="cr-tablist-box inline-flex items-center gap-1 self-start">
                    {statusTabs.map((tab) => {
                      const selected = statusTab === tab.id;
                      return (
                        <button
                          key={tab.id || "all"}
                          type="button"
                          role="tab"
                          aria-selected={selected}
                          onClick={() => {
                            setStatusTab(tab.id);
                            setPage(1);
                          }}
                          className={`inline-flex h-[32px] shrink-0 items-center gap-2 rounded-md px-3.5 text-[13px] font-semibold whitespace-nowrap transition ${
                            selected
                              ? "cr-seg-active bg-[#171717] text-white"
                              : "text-[#52525b] hover:bg-white hover:text-[#171717]"
                          }`}
                        >
                          {tab.dot && !selected ? (
                            <span
                              className="size-2 shrink-0 rounded-full"
                              style={{ backgroundColor: tab.dot }}
                              aria-hidden="true"
                            />
                          ) : null}
                          <span>{tab.label}</span>
                          <span className={`tabular-nums text-[12px] ${selected ? "opacity-90" : "text-[#71717a]"}`}>
                            {numberFormat(tab.count)}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {failedLeadsInView.length > 0 ? (
                      <button
                        type="button"
                        onClick={() =>
                          openRetryModal(
                            selectedFailedLeads.length ? selectedFailedLeads : failedLeadsInView,
                          )
                        }
                        className="cr-btn-dark inline-flex h-[38px] items-center gap-2 rounded-lg px-4 text-[13px] font-semibold transition"
                      >
                        Call Now (
                        {selectedFailedLeads.length
                          ? `${selectedFailedLeads.length} selected`
                          : `${failedLeadsInView.length} failed`}
                        )
                      </button>
                    ) : leadStatusCounts.failed > 0 && statusTab !== "failed" ? (
                      <button
                        type="button"
                        onClick={() => {
                          setStatusTab("failed");
                          setPage(1);
                        }}
                        className="cr-btn-dark inline-flex h-[38px] items-center gap-2 rounded-lg px-4 text-[13px] font-semibold transition"
                      >
                        Review Failed After Retries ({leadStatusCounts.failed})
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-col gap-2.5 border-t border-[#f1f5f9] pt-3 sm:flex-row sm:items-center sm:justify-between">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      setSearch(searchInput.trim());
                      setPage(1);
                    }}
                    className="relative flex w-full items-center sm:max-w-md"
                  >
                    <input
                      type="search"
                      value={searchInput}
                      onChange={(e) => {
                        setSearchInput(e.target.value);
                        if (!e.target.value.trim()) {
                          setSearch("");
                          setPage(1);
                        }
                      }}
                      placeholder="Search name, phone, email, or company..."
                      aria-label="Search campaign contacts"
                      className="cr-ctrl-lg w-full px-3.5 outline-none placeholder:text-[#71717a]"
                    />
                  </form>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <select
                      className="cr-ctrl-lg min-w-[165px] font-medium outline-none"
                      value={outcome}
                      onChange={(e) => {
                        setOutcome(e.target.value as CampaignOutcome | "");
                        setPage(1);
                      }}
                      aria-label="Filter by outcome"
                    >
                      {outcomeOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <select
                      className="cr-ctrl-lg min-w-[175px] font-medium outline-none"
                      value={callbackStatus}
                      onChange={(e) => {
                        setCallbackStatus(e.target.value as CampaignCallbackStatus);
                        setPage(1);
                      }}
                      aria-label="Filter by callback status"
                    >
                      {callbackOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </section>

              {/* 4. Contacts, Attempt Journey & Custom Details Table */}
              <div className="cr-panel-card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1160px] text-left">
                    <thead className="border-b border-[#eaeaea] bg-[#fafafa] text-[11px] font-semibold uppercase tracking-[0.06em] text-[#71717a]">
                      <tr>
                        <th className="w-10 px-4 py-3">
                          <input
                            type="checkbox"
                            aria-label="Select all visible failed leads"
                            disabled={!failedLeadsInView.length}
                            checked={allVisibleFailedSelected}
                            onChange={(e) =>
                              setSelectedFailedIds(
                                e.target.checked ? failedLeadsInView.map((item) => item._id) : [],
                              )
                            }
                          />
                        </th>
                        <th className="px-4 py-3">Contact</th>
                        <th className="px-4 py-3">Campaign details filled</th>
                        <th className="px-4 py-3">Retry journey</th>
                        <th className="px-4 py-3">Status &amp; failure reason</th>
                        <th className="px-4 py-3">Outcome &amp; QA</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eaeaea]">
                      {leads.map((lead) => {
                        const isFailed = lead.status === "failed";
                        const isChecked = selectedFailedIds.includes(lead._id);
                        const detailEntries = [
                          ...(lead.email ? [["Email", lead.email] as const] : []),
                          ...(lead.company ? [["Company", lead.company] as const] : []),
                          ...Object.entries(lead.customFields ?? {}).filter(([, val]) => Boolean(val)),
                        ];
                        const history = lead.callHistory ?? [];
                        return (
                          <tr key={lead._id} className="align-top transition hover:bg-[#fafafa]">
                            <td className="px-4 py-3.5">
                              {isFailed ? (
                                <input
                                  type="checkbox"
                                  aria-label={`Select failed lead ${lead.name || lead.phone}`}
                                  checked={isChecked}
                                  onChange={(e) =>
                                    setSelectedFailedIds((curr) =>
                                      e.target.checked
                                        ? [...curr, lead._id]
                                        : curr.filter((id) => id !== lead._id),
                                    )
                                  }
                                />
                              ) : null}
                            </td>
                            <td className="px-4 py-3.5">
                              <strong className="block text-sm font-semibold text-[#171717]">
                                {lead.name || `Contact #${lead.row}`}
                              </strong>
                              <div className="mt-1 flex items-center gap-1.5">
                                <span className="text-xs font-medium text-[#52525b] tabular-nums">
                                  {lead.phone}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => copyPhone(lead._id, lead.phone)}
                                  className="text-[11px] font-medium text-[#71717a] hover:text-[#171717]"
                                >
                                  {copiedPhoneId === lead._id ? "Copied" : "Copy"}
                                </button>
                              </div>
                            </td>
                            <td className="px-4 py-3.5">
                              {detailEntries.length > 0 ? (
                                <div className="flex max-w-[290px] flex-wrap gap-1.5">
                                  {detailEntries.slice(0, 4).map(([key, val]) => (
                                    <span
                                      key={key}
                                      className="inline-flex items-center gap-1 rounded-md border border-[#eaeaea] bg-[#fafafa] px-2 py-0.5 text-[11.5px] text-[#52525b]"
                                    >
                                      <span className="font-semibold text-[#171717]">
                                        {formatFieldLabel(key)}:
                                      </span>
                                      <span className="max-w-[140px] truncate">{val}</span>
                                    </span>
                                  ))}
                                  {detailEntries.length > 4 ? (
                                    <button
                                      type="button"
                                      onClick={() => setDossierLead(lead)}
                                      className="text-[11.5px] font-semibold text-[#2563eb] hover:underline"
                                    >
                                      +{detailEntries.length - 4} more
                                    </button>
                                  ) : null}
                                </div>
                              ) : (
                                <span className="text-xs text-[#a1a1aa]">No extra fields</span>
                              )}
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-bold text-[#171717] tabular-nums">
                                  {numberFormat(lead.attemptCount || lead.attempts)} / {campaign.maxAttempts}
                                </span>
                                <span className="text-xs text-[#71717a]">attempts</span>
                              </div>
                              {history.length > 0 ? (
                                <div className="mt-1.5 flex flex-wrap gap-1">
                                  {history.map((h) => (
                                    <button
                                      key={h._id}
                                      type="button"
                                      onClick={() => void openCallDrawer(h._id)}
                                      title={`Attempt ${h.attemptNumber}: ${readableValue(h.status)} (${formatDuration(h.durationSeconds)})`}
                                      className="cr-pill cursor-pointer"
                                      data-tone={statusTone(h.status)}
                                    >
                                      #{h.attemptNumber}{" "}
                                      {h.status === "completed" ? "✓" : h.status === "failed" ? "✕" : "•"}
                                    </button>
                                  ))}
                                </div>
                              ) : (
                                <span className="mt-1 block text-[11.5px] text-[#a1a1aa]">Not dialed yet</span>
                              )}
                            </td>
                            <td className="px-4 py-3.5">
                              <span className="cr-pill" data-tone={statusTone(lead.status)}>
                                {isFailed
                                  ? `Failed (${lead.attemptCount || lead.attempts}/${campaign.maxAttempts})`
                                  : readableValue(lead.status)}
                              </span>
                              {lead.lastError ? (
                                <span className="mt-1.5 block max-w-[230px] text-xs text-[#be123c]">
                                  {lead.lastError}
                                </span>
                              ) : null}
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-2">
                                <span className="cr-pill" data-tone={statusTone(lead.outcome)}>
                                  {readableValue(lead.outcome)}
                                </span>
                                <span className="text-xs font-semibold text-[#171717] tabular-nums">
                                  {lead.qaScore}/100
                                </span>
                              </div>
                              <select
                                className="mt-2 h-8 rounded-md border border-[#eaeaea] bg-white px-2 text-xs text-[#52525b] disabled:opacity-50"
                                value={lead.outcome}
                                disabled={updatingLeadId === lead._id}
                                onChange={(e) =>
                                  void reviewOutcome(lead._id, e.target.value as CampaignOutcome)
                                }
                                aria-label={`Review outcome for ${lead.name || lead.phone}`}
                              >
                                {outcomeOptions
                                  .filter((opt): opt is { value: CampaignOutcome; label: string } =>
                                    Boolean(opt.value),
                                  )
                                  .map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label}
                                    </option>
                                  ))}
                              </select>
                            </td>
                            <td className="px-4 py-3.5 text-right">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setDossierLead(lead)}
                                  className="inline-flex h-8 items-center rounded-md border border-[#eaeaea] bg-white px-2.5 text-xs font-semibold text-[#171717] hover:bg-[#f4f4f5]"
                                >
                                  Inspect
                                </button>
                                {isFailed ? (
                                  <button
                                    type="button"
                                    onClick={() => openRetryModal([lead])}
                                    className="cr-btn-dark inline-flex h-8 items-center rounded-md px-2.5 text-xs font-semibold"
                                  >
                                    Call Now
                                  </button>
                                ) : null}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {!leads.length && !loadingResults ? (
                  <div className="px-5 py-10 text-center text-sm text-[#71717a]">
                    {statusTab === "failed"
                      ? `No contacts have exhausted all ${campaign.maxAttempts} attempts.`
                      : "No contacts match these filters."}
                  </div>
                ) : null}

                {loadingResults ? (
                  <div className="border-t border-[#f4f4f5] px-5 py-3 text-center text-xs text-[#71717a]">
                    Refreshing results...
                  </div>
                ) : null}

                <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[#eaeaea] bg-white px-4 py-3">
                  <span className="text-xs text-[#71717a]">
                    {numberFormat(total)} matching contact{total === 1 ? "" : "s"}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={page <= 1 || loadingResults}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="rounded-md border border-[#eaeaea] px-3 py-1.5 text-xs font-semibold text-[#171717] hover:bg-[#f4f4f5] disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <span className="text-xs font-medium text-[#71717a] tabular-nums">
                      {page} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={page >= totalPages || loadingResults}
                      onClick={() => setPage((p) => p + 1)}
                      className="rounded-md border border-[#eaeaea] px-3 py-1.5 text-xs font-semibold text-[#171717] hover:bg-[#f4f4f5] disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </footer>
              </div>
            </>
          ) : null}
        </div>
      </section>

      {/* Contact Attempt Dossier Modal */}
      <dialog
        ref={dossierDialogRef}
        className="cr-modal m-auto w-full max-w-2xl p-0"
        onCancel={(e) => {
          e.preventDefault();
          setDossierLead(null);
        }}
        onClick={(e) => {
          if (e.target === dossierDialogRef.current) setDossierLead(null);
        }}
      >
        {dossierLead && campaign ? (
          <div className="flex max-h-[85vh] flex-col">
            <div className="flex items-start justify-between gap-3 border-b border-[#eaeaea] px-5 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="m-0 text-base font-bold text-[#171717]">
                    {dossierLead.name || `Contact #${dossierLead.row}`}
                  </h3>
                  <span className="cr-pill" data-tone={statusTone(dossierLead.status)}>
                    {readableValue(dossierLead.status)}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#71717a]">
                  {dossierLead.phone}
                  {dossierLead.email ? ` · ${dossierLead.email}` : ""}
                  {dossierLead.company ? ` · ${dossierLead.company}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDossierLead(null)}
                className="rounded-md border border-[#eaeaea] px-2.5 py-1 text-xs font-semibold text-[#52525b] hover:text-[#171717]"
              >
                Close
              </button>
            </div>

            <div className="space-y-4 overflow-y-auto p-5">
              {/* All filled campaign fields */}
              <div>
                <h4 className="m-0 text-xs font-semibold uppercase tracking-[0.06em] text-[#71717a]">
                  Campaign details filled
                </h4>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <div className="rounded-lg border border-[#eaeaea] bg-[#fafafa] px-3 py-2 text-xs">
                    <span className="block text-[#71717a]">Phone</span>
                    <strong className="text-[#171717]">{dossierLead.phone}</strong>
                  </div>
                  {dossierLead.email ? (
                    <div className="rounded-lg border border-[#eaeaea] bg-[#fafafa] px-3 py-2 text-xs">
                      <span className="block text-[#71717a]">Email</span>
                      <strong className="text-[#171717]">{dossierLead.email}</strong>
                    </div>
                  ) : null}
                  {dossierLead.company ? (
                    <div className="rounded-lg border border-[#eaeaea] bg-[#fafafa] px-3 py-2 text-xs">
                      <span className="block text-[#71717a]">Company</span>
                      <strong className="text-[#171717]">{dossierLead.company}</strong>
                    </div>
                  ) : null}
                  {Object.entries(dossierLead.customFields ?? {}).map(([key, val]) => (
                    <div key={key} className="rounded-lg border border-[#eaeaea] bg-[#fafafa] px-3 py-2 text-xs">
                      <span className="block text-[#71717a]">{formatFieldLabel(key)}</span>
                      <strong className="text-[#171717]">{val || "—"}</strong>
                    </div>
                  ))}
                </div>
              </div>

              {/* Attempt-by-attempt history */}
              <div>
                <h4 className="m-0 text-xs font-semibold uppercase tracking-[0.06em] text-[#71717a]">
                  Attempt-by-attempt history ({dossierLead.attemptCount || dossierLead.attempts} /{" "}
                  {campaign.maxAttempts})
                </h4>
                <div className="mt-2 space-y-2">
                  {(dossierLead.callHistory ?? []).length > 0 ? (
                    (dossierLead.callHistory ?? []).map((attempt) => (
                      <div
                        key={attempt._id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#eaeaea] bg-white px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <strong className="text-[#171717]">
                              {attempt.attemptNumber === 1
                                ? "Attempt 1 (Initial)"
                                : `Attempt ${attempt.attemptNumber} (Retry ${attempt.attemptNumber - 1})`}
                            </strong>
                            <span className="cr-pill" data-tone={statusTone(attempt.status)}>
                              {readableValue(attempt.status)}
                            </span>
                            <span className="text-[#71717a] tabular-nums">
                              {formatDuration(attempt.durationSeconds)}
                            </span>
                          </div>
                          <span className="mt-0.5 block text-[#71717a]">
                            {formatDateTime(attempt.createdAt, campaign.timezone)}
                            {attempt.errorMessage || attempt.endReason
                              ? ` · ${attempt.errorMessage || readableValue(attempt.endReason)}`
                              : ""}
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={openingCallId === attempt._id}
                          onClick={() => void openCallDrawer(attempt._id)}
                          className="rounded-md border border-[#eaeaea] bg-[#fafafa] px-2.5 py-1 text-xs font-semibold text-[#171717] hover:bg-[#f4f4f5] disabled:opacity-50"
                        >
                          {openingCallId === attempt._id ? "Opening..." : "Transcript & audio"}
                        </button>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-[#71717a]">No call attempts recorded for this contact.</p>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#eaeaea] bg-[#fafafa] px-5 py-3">
              <button
                type="button"
                onClick={() => {
                  setConversionLead(dossierLead);
                  setConversionType("appointment");
                  setConversionAmount("0");
                  setConversionReference("");
                }}
                className="rounded-md border border-[#eaeaea] bg-white px-3 py-1.5 text-xs font-semibold text-[#171717] hover:bg-[#f4f4f5]"
              >
                Record verified result
              </button>
              {dossierLead.status === "failed" ? (
                <button
                  type="button"
                  onClick={() => {
                    const target = dossierLead;
                    setDossierLead(null);
                    openRetryModal([target]);
                  }}
                  className="cr-btn-dark rounded-md px-3.5 py-1.5 text-xs font-semibold"
                >
                  Call Now (Retry Campaign)
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </dialog>

      {/* Retry / Call Now Campaign Modal */}
      <dialog
        ref={retryDialogRef}
        className="cr-modal m-auto w-full max-w-lg p-0"
        onCancel={(e) => {
          e.preventDefault();
          setRetryModalLeads(null);
        }}
        onClick={(e) => {
          if (e.target === retryDialogRef.current) setRetryModalLeads(null);
        }}
      >
        {retryModalLeads && campaign ? (
          <form onSubmit={(e) => void handleLaunchRetryCampaign(e)} className="p-5">
            <div className="flex items-start justify-between gap-3 border-b border-[#eaeaea] pb-3">
              <div>
                <h3 className="m-0 text-base font-bold text-[#171717]">
                  Launch retry campaign ({retryModalLeads.length}{" "}
                  {retryModalLeads.length === 1 ? "contact" : "contacts"})
                </h3>
                <p className="mt-0.5 text-xs text-[#71717a]">
                  Creates a new campaign in All Campaigns with all contact details preserved.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRetryModalLeads(null)}
                className="rounded-md border border-[#eaeaea] px-2.5 py-1 text-xs font-semibold text-[#52525b]"
              >
                Close
              </button>
            </div>

            <div className="mt-4 space-y-3.5">
              <label className="block text-xs font-semibold text-[#52525b]">
                New campaign name
                <input
                  required
                  type="text"
                  value={retryCampaignName}
                  onChange={(e) => setRetryCampaignName(e.target.value)}
                  className="cr-ctrl-lg mt-1 w-full px-3"
                />
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-[#52525b]">
                  Launch timing
                  <select
                    value={retrySendMode}
                    onChange={(e) => setRetrySendMode(e.target.value as "now" | "schedule")}
                    className="cr-ctrl-lg mt-1 w-full"
                  >
                    <option value="now">Call Now (Start immediately)</option>
                    <option value="schedule">Schedule for later</option>
                  </select>
                </label>

                {retrySendMode === "schedule" ? (
                  <label className="block text-xs font-semibold text-[#52525b]">
                    Schedule date &amp; time
                    <input
                      required
                      type="datetime-local"
                      value={retryScheduledAt}
                      onChange={(e) => setRetryScheduledAt(e.target.value)}
                      className="cr-ctrl-lg mt-1 w-full px-3"
                    />
                  </label>
                ) : (
                  <div className="rounded-lg border border-[#eaeaea] bg-[#fafafa] px-3 py-2 text-xs text-[#52525b]">
                    <span className="block font-semibold text-[#171717]">Immediate dial</span>
                    Calls begin right after creation inside your call window ({campaign.windowStart}–{campaign.windowEnd}).
                  </div>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-[#52525b]">
                  Max retry attempts
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={retryMaxAttempts}
                    onChange={(e) => setRetryMaxAttempts(Number(e.target.value))}
                    className="cr-ctrl-lg mt-1 w-full px-3"
                  />
                </label>
                <label className="block text-xs font-semibold text-[#52525b]">
                  Retry gap (hours)
                  <input
                    type="number"
                    min={1}
                    max={168}
                    value={retryGapHours}
                    onChange={(e) => setRetryGapHours(Number(e.target.value))}
                    className="cr-ctrl-lg mt-1 w-full px-3"
                  />
                </label>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2 border-t border-[#eaeaea] pt-4">
              <button
                type="button"
                onClick={() => setRetryModalLeads(null)}
                className="rounded-md border border-[#eaeaea] bg-white px-3.5 py-2 text-xs font-semibold text-[#171717]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={launchingRetry}
                className="cr-btn-dark rounded-md px-4 py-2 text-xs font-semibold disabled:opacity-50"
              >
                {launchingRetry
                  ? "Creating campaign..."
                  : retrySendMode === "schedule"
                    ? "Schedule Retry Campaign"
                    : "Launch Call Now"}
              </button>
            </div>
          </form>
        ) : null}
      </dialog>

      {/* Conversion modal */}
      {conversionLead ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setConversionLead(null);
          }}
        >
          <form
            className="w-full max-w-lg rounded-xl border border-[#eaeaea] bg-white p-5 shadow-2xl"
            onSubmit={(e) => void saveConversion(e)}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <strong className="block text-sm font-bold text-[#171717]">
                  Record verified business result
                </strong>
                <span className="mt-1 block text-xs text-[#71717a]">
                  {conversionLead.name || conversionLead.phone}
                </span>
              </div>
              <button
                className="rounded-md border border-[#eaeaea] px-2.5 py-1 text-xs font-semibold text-[#52525b]"
                type="button"
                onClick={() => setConversionLead(null)}
              >
                Close
              </button>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-[#52525b]">
                Conversion type
                <select
                  className="cr-ctrl-lg mt-1 w-full"
                  value={conversionType}
                  onChange={(e) => setConversionType(e.target.value as typeof conversionType)}
                >
                  <option value="appointment">Appointment</option>
                  <option value="booking">Booking</option>
                  <option value="payment">Payment</option>
                  <option value="revenue">Revenue</option>
                  <option value="lead">Qualified lead</option>
                  <option value="other">Other</option>
                </select>
              </label>
              <label className="text-xs font-semibold text-[#52525b]">
                Revenue amount (INR)
                <input
                  className="cr-ctrl-lg mt-1 w-full px-3"
                  type="number"
                  min={0}
                  step="0.01"
                  value={conversionAmount}
                  onChange={(e) => setConversionAmount(e.target.value)}
                />
              </label>
            </div>
            <label className="mt-3 block text-xs font-semibold text-[#52525b]">
              External reference ID
              <input
                className="cr-ctrl-lg mt-1 w-full px-3"
                value={conversionReference}
                onChange={(e) => setConversionReference(e.target.value)}
                placeholder="Calendar event ID, payment ID, or CRM deal ID"
              />
            </label>
            <div className="mt-5 flex justify-end gap-2">
              <button
                className="rounded-md border border-[#eaeaea] px-3.5 py-2 text-xs font-semibold text-[#171717]"
                type="button"
                onClick={() => setConversionLead(null)}
              >
                Cancel
              </button>
              <button
                className="cr-btn-dark rounded-md px-4 py-2 text-xs font-semibold disabled:opacity-50"
                type="submit"
                disabled={savingConversion}
              >
                {savingConversion ? "Saving..." : "Verify & save"}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {selectedCall ? (
        <CallDetailDrawer call={selectedCall} onClose={() => setSelectedCall(null)} />
      ) : null}
    </main>
  );
}
