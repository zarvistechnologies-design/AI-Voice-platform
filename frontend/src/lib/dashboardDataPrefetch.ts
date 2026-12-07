import { developerApi } from "@/lib/developer";
import { integrationsApi } from "@/lib/integrations";
import { voiceApi } from "@/lib/voice";

const recentPrefetches = new Map<string, number>();
const PREFETCH_COOLDOWN_MS = 5_000;

/** Warms only idempotent dashboard reads after explicit navigation intent, with dedupe cooldown. */
export async function prefetchDashboardData(href: string) {
  const path = href.split(/[?#]/, 1)[0];
  const now = Date.now();
  const lastRun = recentPrefetches.get(path) ?? 0;
  if (now - lastRun < PREFETCH_COOLDOWN_MS) return;
  recentPrefetches.set(path, now);

  if (path === "/dashboard/analytics") {
    await Promise.allSettled([voiceApi.analytics({ days: 90 }), voiceApi.agentSummaries()]);
    return;
  }
  if (path === "/dashboard/agents") {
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
    await Promise.allSettled([voiceApi.calls(), voiceApi.agentSummaries()]);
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
  if (path === "/dashboard/developers") {
    await Promise.allSettled([developerApi.apiKeys(), developerApi.webhooks()]);
  }
}
