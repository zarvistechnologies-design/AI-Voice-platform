import { getAuthHeaders, getSession } from "@/lib/auth";
import { cachedApiRequest, invalidateApiCache, peekCachedApiRequest } from "@/lib/apiCache";
import { API_URL } from "@/lib/apiBase";
import { fetchDashboard } from "@/lib/fetchDashboard";
import { invalidateVoiceCache } from "@/lib/voiceCache";

export type IntegrationProvider = {
  id: "vobiz" | "hubspot" | "calendly" | "slack" | "razorpay_api" | "razorpay_oauth" | "shopify" | "asana" | "clickup" | "linear" | "freshsales" | "highlevel" | "zoho" | "salesforce" | "google" | "digitalbot" | "whatsapp";
  connected: boolean;
  accountId: string;
  status: "connected" | "error" | "disconnected";
  toolsActive: boolean;
  lastVerifiedAt: string | null;
  metadata: Record<string, unknown>;
  delivery: {
    status: "staged" | "pending" | "processing" | "delivered" | "retrying" | "failed";
    attempts: number;
    errorMessage: string;
    deliveredAt: string | null;
    updatedAt: string;
  } | null;
};

export type DigitalBotConnection = {
  id: "digitalbot";
  connectionId: string;
  connected: boolean;
  displayName: string;
  targetAgentId: string;
  targetAgentName: string;
  accountId: string;
  status: "connected" | "error" | "disconnected";
  toolsActive: boolean;
  lastVerifiedAt: string | null;
  metadata: {
    connectionId: string;
    workspaceId: string;
    workspaceName: string;
    branchId: string;
    branchName: string;
    permissions: string[];
    tokenPrefix: string;
  };
};

export type AgentSummary = {
  _id: string;
  name: string;
  team: string;
  status: "Live" | "Draft" | "Paused";
  phone: string;
  version: number;
};

async function request<T>(path: string, init: RequestInit = {}) {
  if (!getSession()) throw new Error("Sign in before managing integrations.");
  const response = await fetchDashboard(`${API_URL}/api/integrations${path}`, {
    ...init,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...getAuthHeaders(), ...init.headers },
  });
  const data = (await response.json().catch(() => null)) as (T & { message?: string }) | null;
  if (!response.ok) throw new Error(data?.message ?? "Integration request failed.");
  return (data ?? {}) as T;
}

export const integrationsApi = {
  list: () => cachedApiRequest("integrations", "/", 15_000, () => request<{ providers: IntegrationProvider[] }>("/")),
  peekList: () => peekCachedApiRequest<{ providers: IntegrationProvider[] }>("integrations", "/"),
  connect: async (provider: Exclude<IntegrationProvider["id"], "vobiz">, credential: string) => {
    const result = await request<IntegrationProvider>(`/${provider}`, {
      method: "PUT",
      body: JSON.stringify(provider === "digitalbot" ? { connectorToken: credential } : { credential }),
    });
    invalidateApiCache("integrations");
    return result;
  },
  connectDigitalBot: async (payload: { agentId: string; connectorToken: string; name?: string }) => {
    const result = await request<{ connection: DigitalBotConnection; attachedTools: string[] }>("/digitalbot/connections", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    invalidateApiCache("integrations");
    invalidateVoiceCache("/agents");
    return result;
  },
  disconnect: async (provider: Exclude<IntegrationProvider["id"], "vobiz">) => {
    const result = await request<Record<string, never>>(`/${provider}`, { method: "DELETE" });
    invalidateApiCache("integrations");
    return result;
  },
  googleOAuthUrl: (feature: "core" | "drive" | "docs" | "gmail" = "core") => request<{ url: string }>(`/google/oauth/start?feature=${feature}`),
  crmOAuthUrl: (provider: "zoho" | "salesforce", sandbox = false) => request<{ url: string }>(`/${provider}/oauth/start${sandbox ? "?sandbox=true" : ""}`),
  crmPreview: (provider: "zoho" | "salesforce") => request<{ items: Array<{ id: string; name: string; type: string }> }>(`/${provider}/preview`),
  razorpayOAuthUrl: (mode: "live" | "test" = "live") => request<{ url: string }>(`/razorpay_oauth/oauth/start?mode=${mode}`),
  razorpayOAuthPayments: () => request<{ payments: Array<{ id: string; amount: number; currency: string; status: string; createdAt: number }> }>("/razorpay_oauth/payments"),
  shopifyOAuthUrl: (shop: string) => request<{ url: string }>(`/shopify/oauth/start?shop=${encodeURIComponent(shop)}`),
  shopifyPreview: () => request<{ shop: { name: string; myshopifyDomain: string; primaryDomain: { url: string } }; products: Array<{ id: string; title: string; handle: string; status: string; productType: string }>; orders: Array<{ id: string; name: string; createdAt: string; financialStatus: string; fulfillmentStatus: string; total: string; currency: string }> }>("/shopify/preview"),
  agentAccess: () => request<{ agents: Array<{ id: string; name: string; status: string; providers: string[] }> }>("/agent-access"),
  setAgentAccess: (agentId: string, provider: string, enabled: boolean) => request<{ id: string; providers: string[] }>(`/agent-access/${encodeURIComponent(agentId)}`, {
    method: "PUT", body: JSON.stringify({ provider, enabled }),
  }),
  googlePreview: (feature: "drive" | "docs" | "gmail") => request<{ items: Array<{ id: string; name: string; type: string; excerpt?: string }> }>(`/google/${feature}/preview`),
  disconnectGoogle: async () => {
    const result = await request<Record<string, never>>("/google", { method: "DELETE" });
    invalidateApiCache("integrations");
    return result;
  },
  razorpayPayments: () => request<{ count: number; payments: Array<{ id: string; amount: number; currency: string; status: string; createdAt: number }> }>("/razorpay_api/payments"),
  tokenProviderPreview: (provider: "asana" | "clickup" | "linear" | "freshsales" | "highlevel") => request<{ items: Array<{ id: string; name: string; type: string }> }>(`/${provider}/preview`),
  googleCalendars: () => request<{ calendars: Array<{ id: string; name: string; primary: boolean; timezone: string }> }>("/google/calendars"),
  inspectSpreadsheet: (spreadsheetId: string) => request<{ spreadsheet: { id: string; name: string; sheets: string[] } }>("/google/spreadsheet", {
    method: "POST", body: JSON.stringify({ spreadsheetId }),
  }),
  createSpreadsheet: (title?: string, sheetName?: string) => request<{ spreadsheet: { id: string; name: string; sheetName: string; url: string } }>("/google/spreadsheet/create", {
    method: "POST", body: JSON.stringify({ title, sheetName }),
  }),
  testCalendar: (calendarId: string, timezone: string) => request<{ event: Record<string, unknown> }>("/google/calendar/test", {
    method: "POST", body: JSON.stringify({ calendarId, timezone }),
  }),
  testSheet: (spreadsheetId: string, sheetName: string) => request<{ result: Record<string, unknown> }>("/google/sheets/test", {
    method: "POST", body: JSON.stringify({ spreadsheetId, sheetName }),
  }),
  verifyDigitalBot: async (agentId: string) => {
    const result = await request<DigitalBotConnection>(`/digitalbot/connections/${encodeURIComponent(agentId)}/verify`, { method: "POST" });
    invalidateApiCache("integrations");
    return result;
  },
  disconnectDigitalBot: async (agentId: string) => {
    const result = await request<Record<string, never>>(`/digitalbot/connections/${encodeURIComponent(agentId)}`, { method: "DELETE" });
    invalidateApiCache("integrations");
    invalidateVoiceCache("/agents");
    return result;
  },
  attachDigitalBotTools: async (agentId: string) => {
    const result = await request<{ agent: AgentSummary; attachedTools: string[] }>("/digitalbot/attach-tools", {
      method: "POST",
      body: JSON.stringify({ agentId }),
    });
    invalidateApiCache("integrations");
    invalidateVoiceCache("/agents");
    return result;
  },
  setDigitalBotTools: async (agentId: string, enabled: boolean) => {
    const result = await request<{ active: boolean; attachedTools: string[]; addedTools: string[] }>(
      `/digitalbot/connections/${encodeURIComponent(agentId)}/tools`,
      { method: "PUT", body: JSON.stringify({ enabled }) },
    );
    invalidateApiCache("integrations");
    invalidateVoiceCache("/agents");
    return result;
  },
  agentSummaries: async () => {
    if (!getSession()) throw new Error("Sign in before loading agents.");
    const response = await fetch(`${API_URL}/api/voice/agents?view=summary`, {
      credentials: "include",
      headers: { ...getAuthHeaders() },
    });
    const data = (await response.json().catch(() => null)) as { agents?: AgentSummary[]; message?: string } | null;
    if (!response.ok) throw new Error(data?.message ?? "Could not load agents.");
    return { agents: data?.agents ?? [] };
  },
  completeWhatsAppEmbeddedSignup: async (payload: {
    code?: string;
    wabaId?: string;
    phoneNumberId?: string;
    businessId?: string;
    accessToken?: string;
    isCoexistence?: boolean;
    signupEvent?: string;
  }) => {
    const result = await request<{
      ok: boolean;
      message: string;
      phoneDetails: Record<string, unknown>;
      coexistenceSync?: { contactsSyncRequested: boolean; historySyncRequested: boolean; errors: string[] };
    }>(
      "/whatsapp/embedded-signup",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    );
    invalidateApiCache("integrations");
    return result;
  },
  connectWhatsAppCustomApi: async (payload: {
    providerName: string;
    label?: string;
    displayPhoneNumber?: string;
    apiUrl: string;
    httpMethod?: "POST" | "PUT";
    authType: "bearer" | "header" | "body" | "query";
    authHeaderName?: string;
    authQueryParam?: string;
    apiKey: string;
    payloadTemplate: string;
    defaultTemplateName?: string;
    defaultLanguage?: string;
    setAsPrimary?: boolean;
  }) => {
    const result = await request<{
      ok: boolean;
      message: string;
      phoneDetails: Record<string, unknown>;
    }>("/whatsapp/custom-api", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    invalidateApiCache("integrations");
    return result;
  },
  sendWhatsAppTestMessage: async (
    to: string,
    message?: string,
    templateOpts?: { templateName?: string; language?: string; variables?: string[] },
  ) => {
    return request<{ ok: boolean; messageId: string; sentTo: string }>("/whatsapp/test-message", {
      method: "POST",
      body: JSON.stringify({
        to,
        message,
        ...(templateOpts?.templateName ? { templateName: templateOpts.templateName } : {}),
        ...(templateOpts?.language ? { language: templateOpts.language } : {}),
        ...(templateOpts?.variables?.length ? { variables: templateOpts.variables } : {}),
      }),
    });
  },
  disconnectWhatsApp: async () => {
    const result = await request<{
      ok: boolean;
      message: string;
      metaDisconnect?: {
        deregisteredPhoneIds: string[];
        unsubscribedWabaIds: string[];
        coexistenceMobileStepRequired: boolean;
        warnings: string[];
      };
    }>("/whatsapp", {
      method: "DELETE",
    });
    invalidateApiCache("integrations");
    return result;
  },
};
