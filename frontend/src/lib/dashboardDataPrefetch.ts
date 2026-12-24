import { warmWhatsAppWorkspaceData } from "@/components/dashboard/WhatsAppShell";
import { automationsApi } from "@/lib/automations";
import { billingApi } from "@/lib/billing";
import { developerApi } from "@/lib/developer";
import { integrationsApi } from "@/lib/integrations";
import { voiceApi } from "@/lib/voice";

const recentPrefetches = new Map<string, number>();
const PREFETCH_COOLDOWN_MS = 5_000;
let lastWorkspaceWarmAt = 0;
const WORKSPACE_WARM_COOLDOWN_MS = 20_000;

/** Warms core dashboard reads once during idle time so tab switches open from memory cache (<50ms). */
export async function warmCoreDashboardWorkspaceData(options: {
  whiteLabelFeatures?: Record<string, boolean> | null;
} = {}) {
  const now = Date.now();
  if (now - lastWorkspaceWarmAt < WORKSPACE_WARM_COOLDOWN_MS) return;
  lastWorkspaceWarmAt = now;

  const features = options.whiteLabelFeatures;
  const tasks: Array<Promise<unknown>> = [
    voiceApi.agentSummaries(),
    voiceApi.calls({ page: 1, limit: 20 }),
    voiceApi.leadAnalyzer({ limit: 25 }),
  ];
  if (!features || features.advancedAnalytics !== false) {
    tasks.push(voiceApi.analytics({ days: 30 }));
  }
  if (!features || features.campaigns !== false) {
    tasks.push(voiceApi.campaigns());
  }
  await Promise.allSettled(tasks);
}

/** Warms only idempotent dashboard reads after explicit navigation intent, with dedupe cooldown. */
export async function prefetchDashboardData(href: string) {
  const path = href.split(/[?#]/, 1)[0];
  const now = Date.now();
  const lastRun = recentPrefetches.get(path) ?? 0;
  if (now - lastRun < PREFETCH_COOLDOWN_MS) return;
  recentPrefetches.set(path, now);

  if (path === "/dashboard/analytics") {
    void import("@/components/dashboard/AdvancedAnalyticsCharts").catch(() => undefined);
    await Promise.allSettled([voiceApi.analytics({ days: 30 }), voiceApi.agentSummaries()]);
    return;
  }
  if (path === "/dashboard/agents") {
    void import("@/components/dashboard/DashboardShell").catch(() => undefined);
    await voiceApi.agentSummaries();
    return;
  }
  if (path === "/dashboard/phone-number") {
    await Promise.allSettled([voiceApi.phoneNumbers(), voiceApi.agentSummaries()]);
    return;
  }
  if (path === "/dashboard/campaign") {
    await Promise.allSettled([voiceApi.campaigns(), voiceApi.phoneNumbers(), voiceApi.agentSummaries()]);
    return;
  }
  if (path === "/dashboard/calls") {
    void import("@/components/dashboard/CallDetailDrawer").catch(() => undefined);
    await Promise.allSettled([voiceApi.calls({ page: 1, limit: 20 }), voiceApi.agentSummaries()]);
    return;
  }
  if (path === "/dashboard/lead-analyzer") {
    await voiceApi.leadAnalyzer({ limit: 25 });
    return;
  }
  if (path === "/dashboard/billing") {
    await billingApi.summary();
    return;
  }
  if (path === "/dashboard/knowledge") {
    await voiceApi.workspaceKnowledge();
    return;
  }
  if (path === "/dashboard/integrations") {
    await integrationsApi.list();
    return;
  }
  if (path.startsWith("/dashboard/whatsapp")) {
    await warmWhatsAppWorkspaceData(path);
    return;
  }
  if (path === "/dashboard/automations") {
    await automationsApi.list();
    return;
  }
  if (path === "/dashboard/developers") {
    await Promise.allSettled([developerApi.apiKeys(), developerApi.webhooks()]);
  }
}
