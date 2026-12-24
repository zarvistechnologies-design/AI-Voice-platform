"use client";

import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import {
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";

import {
  DashboardSidebar,
  getDashboardSidebarInitialState,
} from "@/components/dashboard/DashboardSidebar";
import { DashboardPageHeader } from "@/components/dashboard/DashboardPageHeader";
import { CallPlanDashboardCard } from "@/components/dashboard/CallPlanDashboardCard";
import {
  getServerSession,
  getSession,
  logoutSession,
  subscribeToSession,
  validateStoredSession,
} from "@/lib/auth";
import {
  publicVoiceMessage,
  voiceApi,
  type AgentSummary,
  type AnalyticsOverview,
} from "@/lib/voice";

const AdvancedAnalyticsCharts = dynamic(
  () => import("@/components/dashboard/AdvancedAnalyticsCharts").then((module) => module.AdvancedAnalyticsCharts),
  { loading: () => <div className="rounded-lg border border-[#eaeaea] bg-white p-6 text-sm text-[#71717a]" role="status">Loading analytics…</div> },
);

const EMPTY: AnalyticsOverview = {
  range: { from: "", to: "" },
  summary: {
    totalCalls: 0,
    completedCalls: 0,
    failedCalls: 0,
    activeCalls: 0,
    completionRate: 0,
    totalDurationSeconds: 0,
    averageDurationSeconds: 0,
    averageLatencyMs: 0,
    llmTokens: 0,
    sttSeconds: 0,
    ttsCharacters: 0,
    totalCost: 0,
    costBreakdown: { llm: 0, stt: 0, tts: 0, telephony: 0, platform: 0 },
  },
  timeSeries: [],
  statusBreakdown: [],
  directionBreakdown: [],
  sentimentBreakdown: [],
  hourlyActivity: [],
  durationBreakdown: [],
  activeAgentIds: [],
  agentPerformance: [],
  providerUsage: [],
};

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function normalizeOverview(overview: AnalyticsOverview): AnalyticsOverview {
  return {
    ...overview,
    summary: {
      ...overview.summary,
      costBreakdown:
        overview.summary.costBreakdown ?? EMPTY.summary.costBreakdown,
    },
    timeSeries: overview.timeSeries.map((row) => ({
      ...row,
      cost: row.cost ?? 0,
    })),
    sentimentBreakdown: overview.sentimentBreakdown ?? [],
    hourlyActivity: overview.hourlyActivity ?? [],
    durationBreakdown: overview.durationBreakdown ?? [],
    activeAgentIds: overview.activeAgentIds ?? [],
  };
}

export function AnalyticsShell() {
  const router = useRouter();
  const session = useSyncExternalStore(
    subscribeToSession,
    getSession,
    getServerSession,
  );
  const [days, setDays] = useState(30);
  const [data, setData] = useState<AnalyticsOverview>(() => {
    const cached = voiceApi.peekAnalytics({ days: 30 });
    return cached ? normalizeOverview(cached) : EMPTY;
  });
  const [agents, setAgents] = useState<AgentSummary[]>(
    () => voiceApi.peekAgentSummaries()?.agents ?? [],
  );
  const activeAgentIds = data.activeAgentIds ?? [];
  const [loading, setLoading] = useState(() => !voiceApi.peekAnalytics({ days: 30 }));
  const [notice, setNotice] = useState("");
  const [showUserSidebar, setShowUserSidebar] = useState(
    getDashboardSidebarInitialState,
  );
  const sessionUserId = session?.id ?? "";
  const sessionOrgId = session?.organization?.id ?? "";

  const load = useCallback(async () => {
    const sessionIdentity = sessionOrgId || sessionUserId || "signed-in";
    const detailCacheKey = `vozon:analytics:${sessionIdentity}:${days}`;
    const memoryCached = voiceApi.peekAnalytics({ days });
    if (memoryCached) {
      setData(normalizeOverview(memoryCached));
      setLoading(false);
      setNotice("");
    } else {
      try {
        const cached = sessionStorage.getItem(detailCacheKey);
        if (cached) {
          const entry = JSON.parse(cached) as {
            expiresAt: number;
            data: AnalyticsOverview;
          };
          if (entry.expiresAt > Date.now()) {
            setData(entry.data);
            setLoading(false);
            setNotice("");
          } else {
            sessionStorage.removeItem(detailCacheKey);
            setLoading(true);
          }
        } else {
          setLoading(true);
        }
      } catch {
        setLoading(true);
      }
    }

    try {
      const overview = await voiceApi.analytics({ days });
      const detailedData = normalizeOverview(overview);
      setData(detailedData);
      try {
        sessionStorage.setItem(
          detailCacheKey,
          JSON.stringify({
            expiresAt: Date.now() + 60_000,
            data: detailedData,
          }),
        );
      } catch {
        /* ignore storage quota and privacy-mode errors */
      }
      setNotice("");
    } catch (error) {
      setNotice(publicVoiceMessage(error, "Could not load analytics."));
    } finally {
      setLoading(false);
    }
  }, [days, sessionOrgId, sessionUserId]);
  useEffect(() => {
    if (!sessionUserId) {
      router.replace("/login?next=/dashboard/analytics");
      return undefined;
    }
    void validateStoredSession();
    void voiceApi.agentSummaries()
      .then((result) => setAgents(result.agents))
      .catch(() => setAgents([]));
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load, router, sessionUserId]);

  if (!session)
    return (
      <main className="grid min-h-screen place-items-center bg-[#f7f9f8] text-sm text-[#71817d]">
        Loading analytics…
      </main>
    );
  return (
    <main
      className={`dashboard-home-theme grid min-h-screen w-full min-w-0 overflow-x-clip bg-[#f7f9f8] text-[#171717] ${showUserSidebar ? "lg:grid-cols-[248px_minmax(0,1fr)]" : "lg:grid-cols-[64px_minmax(0,1fr)]"}`}
    >
      <DashboardSidebar
        activeLabel="Dashboard"
        userInitials={initials(session.name)}
        userName={session.name}
        userEmail={session.email}
        onLogout={() =>
          void logoutSession().then(() => router.replace("/login"))
        }
        showUserSidebar={showUserSidebar}
        setShowUserSidebar={setShowUserSidebar}
      />
      <section className="min-w-0 overflow-hidden bg-[#fafafa]">
        <DashboardPageHeader
          eyebrow="Performance intelligence"
          title="Dashboard"
          description="Understand demand, completed conversations, costs, and which agents drive the strongest results."
          actions={
            <div className="flex items-center gap-1 rounded-md border border-[#eaeaea] bg-[#fafafa] p-0.5">
              {[1, 7, 30, 90].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setDays(value)}
                  className={`h-7 rounded px-2.5 text-xs font-medium transition ${days === value ? "bg-[#2563eb] text-white shadow-xs" : "text-[#71717a] hover:bg-white hover:text-[#171717]"}`}
                >
                  {value === 1 ? "Today" : `${value} days`}
                </button>
              ))}
            </div>
          }
        />
        <div className="dashboard-page-content w-full min-w-0 px-4 py-5 sm:px-6 sm:py-6">
          <CallPlanDashboardCard />
          {notice ? (
            <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
              {notice}
            </div>
          ) : null}
          <AdvancedAnalyticsCharts
            data={data}
            agents={agents}
            activeAgentIds={activeAgentIds}
            days={days}
            loading={loading}
          />
        </div>
      </section>
    </main>
  );
}
