import { getAuthHeaders, getSession } from "@/lib/auth";
import { cachedApiRequest, invalidateApiCache, peekCachedApiRequest } from "@/lib/apiCache";
import { API_URL } from "@/lib/apiBase";
import { fetchDashboard } from "@/lib/fetchDashboard";

export const VOICE_WEBHOOK_EVENTS = [
  "call.started",
  "call.ended",
  "call.failed",
  "transcript.ready",
] as const;

export const WHATSAPP_WEBHOOK_EVENTS = [
  "whatsapp.message.received",
  "whatsapp.form.submitted",
  "whatsapp.lead.analyzed",
] as const;

export type WebhookChannel = "voice" | "whatsapp" | "all";

export type WebhookEvent =
  | (typeof VOICE_WEBHOOK_EVENTS)[number]
  | (typeof WHATSAPP_WEBHOOK_EVENTS)[number];
export type ApiKeyScope = "read" | "agents:write" | "calls:trigger" | "full-access";

export type WebhookEndpoint = {
  _id: string;
  name: string;
  url: string;
  channel?: WebhookChannel;
  events: WebhookEvent[];
  enabled: boolean;
  customFields?: Record<string, string>;
  createdAt: string;
};

export function resolveWebhookChannel(endpoint: Pick<WebhookEndpoint, "channel" | "events">): WebhookChannel {
  if (endpoint.channel === "whatsapp" || endpoint.channel === "voice" || endpoint.channel === "all") {
    return endpoint.channel;
  }
  const hasVoice = endpoint.events.some((ev) => (VOICE_WEBHOOK_EVENTS as readonly string[]).includes(ev));
  const hasWhatsapp = endpoint.events.some((ev) => (WHATSAPP_WEBHOOK_EVENTS as readonly string[]).includes(ev));
  if (hasWhatsapp && !hasVoice) return "whatsapp";
  if (hasVoice && !hasWhatsapp) return "voice";
  if (hasVoice && hasWhatsapp) return "all";
  return "voice";
}

export type WebhookDelivery = {
  _id: string;
  webhookId: string;
  event: string;
  status: "staged" | "pending" | "processing" | "delivered" | "retrying" | "failed";
  attempts: number;
  responseStatus: number;
  durationMs: number;
  errorMessage: string;
  createdAt: string;
};

export type ApiKeyRecord = {
  _id: string;
  name: string;
  prefix: string;
  scopes: ApiKeyScope[];
  expiresAt?: string;
  lastUsedAt?: string;
  revokedAt?: string;
  createdAt: string;
};

async function request<T>(path: string, init: RequestInit = {}) {
  if (!getSession()) throw new Error("Sign in before managing developer tools.");
  const response = await fetchDashboard(`${API_URL}/api/developer${path}`, {
    ...init,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...getAuthHeaders(), ...init.headers },
  });
  const data = (await response.json().catch(() => null)) as (T & { message?: string }) | null;
  if (!response.ok) throw new Error(data?.message ?? "Developer tools request failed.");
  return (data ?? {}) as T;
}

async function whatsappRequest<T>(path: string, init: RequestInit = {}) {
  if (!getSession()) throw new Error("Sign in before managing WhatsApp CRM webhooks.");
  const response = await fetchDashboard(`${API_URL}/api/whatsapp${path}`, {
    ...init,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...getAuthHeaders(), ...init.headers },
  });
  const data = (await response.json().catch(() => null)) as (T & { message?: string }) | null;
  if (!response.ok) throw new Error(data?.message ?? "WhatsApp CRM webhook request failed.");
  return (data ?? {}) as T;
}

export const developerApi = {
  webhooks: () => cachedApiRequest("developer", "/webhooks", 10_000, () =>
    request<{
      webhooks: WebhookEndpoint[];
      deliveries: WebhookDelivery[];
      eventCatalog: WebhookEvent[];
      voiceEventCatalog?: WebhookEvent[];
      whatsappEventCatalog?: WebhookEvent[];
    }>("/webhooks")),
  peekWebhooks: () =>
    peekCachedApiRequest<{
      webhooks: WebhookEndpoint[];
      deliveries: WebhookDelivery[];
      eventCatalog: WebhookEvent[];
      voiceEventCatalog?: WebhookEvent[];
      whatsappEventCatalog?: WebhookEvent[];
    }>("developer", "/webhooks"),
  createWebhook: async (input: {
    name: string;
    url: string;
    events: WebhookEvent[];
    customFields?: Record<string, string>;
  }) => {
    const result = await request<{ webhook: WebhookEndpoint; secret: string }>("/webhooks", { method: "POST", body: JSON.stringify(input) });
    invalidateApiCache("developer", "/webhooks");
    return result;
  },
  updateWebhook: async (id: string, input: Partial<Pick<WebhookEndpoint, "name" | "url" | "events" | "enabled" | "customFields">>) => {
    const result = await request<{ webhook: WebhookEndpoint }>(`/webhooks/${id}`, { method: "PATCH", body: JSON.stringify(input) });
    invalidateApiCache("developer", "/webhooks");
    return result;
  },
  deleteWebhook: async (id: string) => {
    const result = await request<Record<string, never>>(`/webhooks/${id}`, { method: "DELETE" });
    invalidateApiCache("developer", "/webhooks");
    return result;
  },
  testWebhook: async (id: string, event?: WebhookEvent) => {
    const result = await request<{ delivery: WebhookDelivery }>(`/webhooks/${id}/test`, {
      method: "POST",
      ...(event ? { body: JSON.stringify({ event }) } : {}),
    });
    invalidateApiCache("developer", "/webhooks");
    return result;
  },
  apiKeys: () => cachedApiRequest("developer", "/api-keys", 10_000, () =>
    request<{ apiKeys: ApiKeyRecord[]; scopeCatalog: ApiKeyScope[] }>("/api-keys")),
  peekApiKeys: () =>
    peekCachedApiRequest<{ apiKeys: ApiKeyRecord[]; scopeCatalog: ApiKeyScope[] }>("developer", "/api-keys"),
  createApiKey: async (input: { name: string; scopes: ApiKeyScope[]; expiresAt?: string }) => {
    const result = await request<{ apiKey: ApiKeyRecord; key: string }>("/api-keys", { method: "POST", body: JSON.stringify(input) });
    invalidateApiCache("developer", "/api-keys");
    return result;
  },
  revokeApiKey: async (id: string) => {
    const result = await request<Record<string, never>>(`/api-keys/${id}`, { method: "DELETE" });
    invalidateApiCache("developer", "/api-keys");
    return result;
  },
};

export const whatsappCrmWebhookApi = {
  list: () =>
    whatsappRequest<{
      channel: "whatsapp";
      webhooks: WebhookEndpoint[];
      deliveries: WebhookDelivery[];
      eventCatalog: WebhookEvent[];
    }>("/crm-webhooks"),
  create: async (input: {
    name: string;
    url: string;
    events: WebhookEvent[];
    customFields?: Record<string, string>;
  }) => {
    const result = await whatsappRequest<{ channel: "whatsapp"; webhook: WebhookEndpoint; secret: string }>("/crm-webhooks", {
      method: "POST",
      body: JSON.stringify(input),
    });
    invalidateApiCache("developer", "/webhooks");
    return result;
  },
  update: async (id: string, input: Partial<Pick<WebhookEndpoint, "name" | "url" | "events" | "enabled" | "customFields">>) => {
    const result = await whatsappRequest<{ channel: "whatsapp"; webhook: WebhookEndpoint }>(`/crm-webhooks/${id}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
    invalidateApiCache("developer", "/webhooks");
    return result;
  },
  delete: async (id: string) => {
    const result = await whatsappRequest<Record<string, never>>(`/crm-webhooks/${id}`, { method: "DELETE" });
    invalidateApiCache("developer", "/webhooks");
    return result;
  },
  test: async (id: string, event?: WebhookEvent) => {
    const result = await whatsappRequest<{ channel: "whatsapp"; delivery: WebhookDelivery }>(`/crm-webhooks/${id}/test`, {
      method: "POST",
      ...(event ? { body: JSON.stringify({ event }) } : {}),
    });
    invalidateApiCache("developer", "/webhooks");
    return result;
  },
};
