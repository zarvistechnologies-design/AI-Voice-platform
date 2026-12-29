import { API_URL as API_BASE } from "@/lib/apiBase";
import { fetchDashboard } from "@/lib/fetchDashboard";
import { getAuthHeaders, getSession } from "@/lib/auth";

export type WhatsAppTemplateButton = {
  type: "QUICK_REPLY" | "URL" | "PHONE_NUMBER";
  text: string;
  value?: string;
};

export type WhatsAppTemplateCarouselCard = {
  headerFormat: "IMAGE" | "VIDEO";
  headerMediaHandle?: string;
  headerMediaUrl?: string;
  bodyText: string;
  buttons: WhatsAppTemplateButton[];
};

export type WhatsAppTemplate = {
  _id: string;
  wabaId?: string;
  phoneNumberId?: string;
  displayPhoneNumber?: string;
  metaTemplateId?: string;
  name: string;
  category: "MARKETING" | "UTILITY" | "AUTHENTICATION";
  language: string;
  status: "APPROVED" | "PENDING" | "REJECTED";
  headerType: "NONE" | "TEXT" | "IMAGE" | "VIDEO" | "DOCUMENT" | "CAROUSEL";
  headerText?: string;
  headerMediaUrl?: string;
  bodyText: string;
  footerText?: string;
  buttons: WhatsAppTemplateButton[];
  carouselCards?: WhatsAppTemplateCarouselCard[];
  createdAt: string;
};

export type WhatsAppTemplateHeaderType = "NONE" | "TEXT" | "IMAGE" | "VIDEO" | "DOCUMENT" | "CAROUSEL";

export type WhatsAppContactGroup = {
  _id: string;
  name: string;
  description: string;
  color: string;
  contactCount: number;
  createdAt: string;
};

export type WhatsAppContact = {
  _id: string;
  name: string;
  phoneNumber: string;
  email?: string;
  groupIds: Array<{ _id: string; name: string; color: string } | string>;
  tags: string[];
  status: "subscribed" | "opted_out" | "pending_consent";
  lastContactedAt?: string;
  createdAt: string;
};

export type WhatsAppCampaign = {
  _id: string;
  name: string;
  templateId?: string;
  templateName: string;
  groupId?: string;
  groupName: string;
  senderPhoneNumberId?: string;
  senderDisplayPhone?: string;
  status: "draft" | "scheduled" | "running" | "completed" | "failed";
  failureReason?: string;
  scheduledAt?: string;
  sentAt?: string;
  stats: {
    recipients: number;
    sent: number;
    delivered: number;
    read: number;
    replied: number;
    failed: number;
  };
  createdAt: string;
};

export type WhatsAppAgentConfig = {
  _id?: string;
  name: string;
  voiceAgentId?: string;
  enabled: boolean;
  autoReply: boolean;
  defaultConversationMode?: "ai" | "human";
  pauseAiOnMobileReply?: boolean;
  mobileReplyPauseMinutes?: number;
  welcomeMessage: string;
  fallbackMessage: string;
  transferKeywords: string[];
  businessHoursOnly: boolean;
  adminDispatchPhones?: string[];
  adminDispatchAutomationId?: string;
  adminDispatchMaxBatch?: number;
};

export type WhatsAppAgentHandoffRule = {
  _id?: string;
  targetAgentId: string;
  targetAgentName?: string;
  keywords: string[];
  condition?: string;
  announceMessage?: string;
};

export type WhatsAppCustomAgent = {
  _id: string;
  name: string;
  role: string;
  status: "live" | "draft" | "paused";
  isDefault: boolean;
  phoneNumberId?: string;
  displayPhoneNumber?: string;
  language: string;
  tone: "friendly" | "professional" | "concise" | "consultative";
  welcomeMessage: string;
  systemPrompt: string;
  knowledgeText?: string;
  voiceAgentId?: string;
  autoReply: boolean;
  allowCallback: boolean;
  triggerKeywords: string[];
  handoffRules?: WhatsAppAgentHandoffRule[];
  transferKeywords: string[];
  fallbackMessage: string;
  createdAt?: string;
  updatedAt?: string;
};

export type WhatsAppConversation = {
  _id: string;
  contactPhone: string;
  contactName: string;
  recipientPhoneNumberId?: string;
  recipientDisplayPhone?: string;
  lastMessageText: string;
  lastMessageTimestamp: string;
  unreadCount: number;
  status: "open" | "resolved";
  mode: "ai" | "human";
  tags: string[];
};

export type WhatsAppMessage = {
  _id: string;
  conversationId: string;
  direction: "inbound" | "outbound";
  senderPhone: string;
  recipientPhone: string;
  type: "text" | "template" | "image" | "document" | "interactive";
  content: string;
  status: "sent" | "delivered" | "read" | "failed";
  mediaId?: string;
  mediaMimeType?: string;
  templateName?: string;
  headerMediaUrl?: string;
  carouselCards?: WhatsAppTemplateCarouselCard[];
  editedAt?: string | null;
  deletedAt?: string | null;
  createdAt: string;
};

export type WhatsAppFormField = {
  id: string;
  label: string;
  type: "text" | "number" | "email" | "phone" | "dropdown" | "date";
  required: boolean;
  options?: string[];
};

export type WhatsAppForm = {
  _id: string;
  title: string;
  description?: string;
  triggerKeyword: string;
  submissionCount: number;
  status: "active" | "draft" | "paused";
  fields: WhatsAppFormField[];
  createdAt: string;
};

export type WhatsAppFormSubmission = {
  _id: string;
  formId: string;
  contactPhone: string;
  contactName?: string;
  data: Record<string, unknown>;
  submittedAt: string;
};

export type WhatsAppFlowListSection = {
  title: string;
  rows: Array<{ id: string; title: string; description?: string }>;
};

export type WhatsAppFlowApiMapping = {
  jsonPath: string;
  variableName: string;
};

export type WhatsAppFlowNode = {
  id: string;
  type: "trigger" | "message" | "form" | "condition" | "action" | "delay" | "api_request";
  title: string;
  description: string;
  x?: number;
  y?: number;
  mediaType?: "image" | "document";
  mediaUrl?: string;
  buttons?: string[];
  messageMode?: "text" | "buttons" | "list" | "cta_url" | "template" | "catalog";
  headerText?: string;
  footerText?: string;
  listButtonText?: string;
  listSections?: WhatsAppFlowListSection[];
  dynamicOptionsVar?: string;
  dynamicOptionIdField?: string;
  dynamicOptionTitleField?: string;
  dynamicOptionDescField?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  templateName?: string;
  templateLanguage?: string;
  templateVariables?: string;
  carouselMediaUrls?: string;
  catalogId?: string;
  productRetailerIds?: string;
  triggerAdId?: string;
  captureField?: string;
  validationType?: "none" | "email" | "number" | "phone" | "date" | "regex" | "location";
  validationPattern?: string;
  validationErrorPrompt?: string;
  delayValue?: number;
  delayUnit?: "minutes" | "hours" | "days";
  cancelOnReply?: boolean;
  apiMethod?: "GET" | "POST" | "PUT";
  apiHeadersJson?: string;
  apiBodyTemplate?: string;
  responseMappings?: WhatsAppFlowApiMapping[];
  compareVariable?: string;
  conditionMode?: "reply" | "case_status" | "case_priority" | "order_status" | "tag" | "api_status" | "variable";
  caseAction?: "create" | "lookup" | "update_status" | "escalate";
  caseSlaMinutes?: number;
  caseSubject?: string;
  caseCategory?: string;
  casePriority?: "low" | "medium" | "high" | "urgent";
  caseStatus?: "open" | "in_progress" | "resolved";
  actionKind?:
  | "message_only"
  | "ecommerce_catalog"
  | "ecommerce_order_lookup"
  | "ecommerce_cart_recovery"
  | "ecommerce_cod_confirm"
  | "razorpay"
  | "calendar"
  | "crm"
  | "slack"
  | "voice_call"
  | "notify_whatsapp"
  | "support_case"
  | "tag_contact"
  | "webhook"
  | "api_request"
  | "set_variable"
  | "handover";
  variableAssignments?: Array<{ variableName: string; valueTemplate: string; mode?: "text" | "math" }>;
  notifyPhone?: string;
  notifyMessage?: string;
  notifyIncludeLocation?: boolean;
  ecommerceProvider?: "auto" | "shopify" | "woocommerce" | "custom_ecommerce";
  ecommerceQuery?: string;
  ecommerceLimit?: number;
  ecommerceDiscountCode?: string;
  paymentAmount?: number;
  paymentCurrency?: string;
  paymentDescription?: string;
  tagValue?: string;
  webhookUrl?: string;
  crmStage?: string;
};

export type WhatsAppFlowEdge = {
  from: string;
  to: string;
  caseLabel?: string;
  matchKeywords?: string;
};

export type WhatsAppSupportCase = {
  _id: string;
  caseNumber: string;
  conversationId?: string;
  contactPhone: string;
  contactName: string;
  subject: string;
  category: string;
  priority: "low" | "medium" | "high" | "urgent";
  status: "open" | "in_progress" | "resolved";
  notes?: string;
  slaDueAt?: string | null;
  slaEscalatedAt?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type WhatsAppFlowTriggerType =
  | "keyword"
  | "any_message"
  | "new_contact"
  | "campaign_response"
  | "manual"
  | "webhook"
  | "ctwa_ad"
  | "order_created"
  | "cart_abandoned"
  | "order_shipped"
  | "cod_confirmation"
  | "order_delivered";

export type WhatsAppFlowNodeStat = {
  entered?: number;
  completed?: number;
};

export type WhatsAppFlow = {
  _id: string;
  name: string;
  description?: string;
  triggerType: WhatsAppFlowTriggerType;
  triggerKeyword?: string;
  /** Connected WhatsApp phone number for this flow; empty means all lines. */
  phoneNumberId?: string;
  ecommerceStoreProvider?: string;
  webhookSecret?: string;
  settings?: Record<string, unknown>;
  nodeStats?: Record<string, WhatsAppFlowNodeStat>;
  status: "active" | "draft" | "paused";
  nodes: WhatsAppFlowNode[];
  edges: WhatsAppFlowEdge[];
  executionCount: number;
  createdAt: string;
};

export type EcommerceProvider = "shopify" | "woocommerce" | "custom_ecommerce";

export type EcommerceStoreSummary = {
  provider: EcommerceProvider;
  connected: boolean;
  storeName: string;
  storeUrl: string;
  platformLabel: string;
  authMode: string;
  platformConfigured: boolean;
  lastVerifiedAt: string | null;
};

export type NormalizedEcommerceProduct = {
  id: string;
  title: string;
  price: string;
  currency: string;
  status: string;
  url: string;
  imageUrl?: string;
  inStock?: boolean;
};

export type NormalizedEcommerceOrder = {
  id: string;
  orderNumber: string;
  createdAt: string;
  financialStatus: string;
  fulfillmentStatus: string;
  total: string;
  currency: string;
  customerName?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  itemsSummary?: string;
};

export type EcommerceStorePreview = {
  provider: EcommerceProvider;
  storeName: string;
  storeUrl: string;
  products: NormalizedEcommerceProduct[];
  orders: NormalizedEcommerceOrder[];
};

export type WhatsAppFlowTraceStep = {
  nodeId: string;
  nodeType: string;
  title: string;
  detail: string;
  mode: "live_store" | "simulated" | "logic";
};

export type WhatsAppFlowSimulationResult = {
  replySegments: string[];
  replyText: string;
  buttons: Array<{ id: string; title: string }>;
  listButtonText?: string;
  listSections?: WhatsAppFlowListSection[];
  ctaButton?: { label: string; url: string } | null;
  templatePreview?: { name: string; language: string; variables: string[] } | null;
  awaitingDelayLabel?: string;
  media: { type: "image" | "document"; url: string } | null;
  awaitingNodeId: string;
  awaitingNodeTitle: string;
  awaitingNodeType: string;
  flowCtx: Record<string, string>;
  switchToHuman: boolean;
  traceSteps: WhatsAppFlowTraceStep[];
  completed: boolean;
};

export type WhatsAppFlowAiDraft = {
  name: string;
  description: string;
  triggerType: WhatsAppFlowTriggerType;
  triggerKeyword: string;
  ecommerceStoreProvider: string;
  nodes: WhatsAppFlowNode[];
  edges: WhatsAppFlowEdge[];
  source: "openai" | "gemini" | "blueprint";
};

export type WhatsAppAccountItem = {
  accountId: string;
  phoneNumberId: string;
  wabaId: string;
  connectionType?: "meta" | "custom_api";
  providerName?: string;
  apiUrl?: string;
  defaultTemplateName?: string;
  defaultLanguage?: string;
  displayPhoneNumber: string;
  verifiedName: string;
  qualityRating: string;
  codeVerificationStatus: string;
  businessId?: string;
  businessName?: string;
  label?: string;
  isPrimary: boolean;
  coexistence?: boolean;
  lastVerifiedAt?: string;
};

export type WhatsAppConnectionStatus = {
  connected: boolean;
  status: string;
  accountId?: string;
  lastVerifiedAt?: string;
  metadata?: {
    wabaId?: string;
    phoneNumberId?: string;
    connectionType?: "meta" | "custom_api";
    providerName?: string;
    apiUrl?: string;
    defaultTemplateName?: string;
    defaultLanguage?: string;
    displayPhoneNumber?: string;
    verifiedName?: string;
    qualityRating?: string;
    codeVerificationStatus?: string;
    businessId?: string;
    businessName?: string;
    label?: string;
    isPrimary?: boolean;
    coexistence?: boolean;
  };
  accounts?: WhatsAppAccountItem[];
  webhook?: {
    subscribed: boolean;
    coexistenceSubscribed?: boolean;
    missingCoexistenceFields?: string[];
    receiverReady: boolean;
    callbackUrl?: string;
  };
};

async function req<T>(path: string, options: RequestInit = {}): Promise<T> {
  const session = getSession();
  const headers = new Headers(options.headers || {});
  headers.set("Content-Type", "application/json");
  if (session?.token) {
    headers.set("Authorization", `Bearer ${session.token}`);
  }
  const authHeaders = getAuthHeaders();
  for (const [key, val] of Object.entries(authHeaders)) {
    if (val && !headers.has(key)) headers.set(key, val);
  }

  const response = await fetchDashboard(`${API_BASE}${path}`, {
    ...options,
    credentials: "include",
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errorMsg = data?.message || data?.error || `Request failed (${response.status})`;
    throw new Error(errorMsg);
  }
  return data as T;
}

export const whatsappApi = {
  // Connection / Embedded Signup (Multi-Number Supported)
  getStatus: (refresh = false) => req<WhatsAppConnectionStatus>(`/api/integrations/whatsapp/status${refresh ? "?refresh=true" : ""}`),
  completeEmbeddedSignup: (payload: {
    code?: string;
    wabaId?: string;
    phoneNumberId?: string;
    businessId?: string;
    accessToken?: string;
    pin?: string;
    label?: string;
    setAsPrimary?: boolean;
    isCoexistence?: boolean;
    signupEvent?: string;
  }) => req<{
    ok: boolean;
    message: string;
    phoneDetails: Record<string, unknown>;
    coexistenceSync?: { contactsSyncRequested: boolean; historySyncRequested: boolean; errors: string[] };
  }>("/api/integrations/whatsapp/embedded-signup", {
    method: "POST",
    body: JSON.stringify(payload),
  }),
  connectCustomApi: (payload: {
    accountId?: string;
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
  }) => req<{
    ok: boolean;
    message: string;
    phoneDetails: Record<string, unknown>;
  }>("/api/integrations/whatsapp/custom-api", {
    method: "POST",
    body: JSON.stringify(payload),
  }),
  syncAccounts: (payload?: { accessToken?: string; wabaIds?: string[] | string }) => req<{
    ok: boolean;
    syncedCount: number;
    addedCount: number;
    discoveredWabaIds: string[];
    message: string;
  }>("/api/integrations/whatsapp/sync-accounts", {
    method: "POST",
    body: JSON.stringify(payload || {}),
  }),
  syncCoexistence: (phoneNumberId?: string) => req<{
    ok: boolean;
    phoneNumberId: string;
    contactsSyncRequested: boolean;
    historySyncRequested: boolean;
    errors: string[];
  }>("/api/integrations/whatsapp/coexistence/sync", {
    method: "POST",
    body: JSON.stringify(phoneNumberId ? { phoneNumberId } : {}),
  }),
  updateAccount: (phoneNumberId: string, payload: { label?: string; isPrimary?: boolean }) =>
    req<{ ok: boolean; message: string; accountId: string; metadata: Record<string, unknown> }>(
      `/api/integrations/whatsapp/accounts/${encodeURIComponent(phoneNumberId)}`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      },
    ),
  sendTestMessage: (
    to: string,
    message?: string,
    fromPhoneNumberId?: string,
    templateOpts?: {
      templateName?: string;
      language?: string;
      variables?: string[];
      headerMediaUrl?: string;
      carouselMediaUrls?: string[];
    },
  ) => req<{ ok: boolean; messageId?: string; sentTo?: string; sentFromPhoneNumberId?: string; connectionType?: string; error?: string }>("/api/integrations/whatsapp/test-message", {
    method: "POST",
    body: JSON.stringify({
      to,
      message,
      fromPhoneNumberId,
      ...(templateOpts?.templateName ? { templateName: templateOpts.templateName } : {}),
      ...(templateOpts?.language ? { language: templateOpts.language } : {}),
      ...(templateOpts?.variables?.length ? { variables: templateOpts.variables } : {}),
      ...(templateOpts?.headerMediaUrl ? { headerMediaUrl: templateOpts.headerMediaUrl } : {}),
      ...(templateOpts?.carouselMediaUrls?.length ? { carouselMediaUrls: templateOpts.carouselMediaUrls } : {}),
    }),
  }),
  disconnect: (phoneNumberId?: string) => {
    const qs = phoneNumberId ? `?phoneNumberId=${encodeURIComponent(phoneNumberId)}` : "";
    return req<{
      ok: boolean;
      message: string;
      metaDisconnect?: {
        deregisteredPhoneIds: string[];
        unsubscribedWabaIds: string[];
        coexistenceMobileStepRequired: boolean;
        warnings: string[];
      };
    }>(`/api/integrations/whatsapp${qs}`, {
      method: "DELETE",
    });
  },

  // Templates
  listTemplates: (params?: { wabaId?: string; phoneNumberId?: string }) => {
    const query = new URLSearchParams();
    if (params?.wabaId) query.set("wabaId", params.wabaId);
    if (params?.phoneNumberId) query.set("phoneNumberId", params.phoneNumberId);
    const qs = query.toString();
    return req<{ ok: boolean; templates: WhatsAppTemplate[] }>(`/api/whatsapp/templates${qs ? `?${qs}` : ""}`);
  },
  uploadTemplateHeaderSample: async (file: File, phoneNumberId?: string) => {
    const session = getSession();
    const headers = new Headers();
    if (session?.token) headers.set("Authorization", `Bearer ${session.token}`);
    for (const [key, val] of Object.entries(getAuthHeaders())) {
      if (val && !headers.has(key)) headers.set(key, val);
    }
    const form = new FormData();
    form.append("file", file);
    if (phoneNumberId) form.append("phoneNumberId", phoneNumberId);
    const qs = phoneNumberId ? `?phoneNumberId=${encodeURIComponent(phoneNumberId)}` : "";
    const response = await fetch(`${API_BASE}/api/whatsapp/templates/header-sample${qs}`, {
      method: "POST",
      credentials: "include",
      headers,
      body: form,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.message || data?.error || `Upload failed (${response.status})`);
    return data as { ok: boolean; handle: string; mediaUrl?: string };
  },
  createTemplate: (data: Partial<WhatsAppTemplate> & { headerMediaHandle?: string; phoneNumberId?: string; wabaId?: string }) =>
    req<{ ok: boolean; template: WhatsAppTemplate }>("/api/whatsapp/templates", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  syncTemplates: (phoneNumberId?: string) =>
    req<{ ok: boolean; synced: number; templates: WhatsAppTemplate[] }>("/api/whatsapp/templates/sync", {
      method: "POST",
      body: JSON.stringify(phoneNumberId ? { phoneNumberId } : {}),
    }),
  deleteTemplate: (id: string) => req<{ ok: boolean }>("/api/whatsapp/templates/" + id, {
    method: "DELETE",
  }),

  // Contact Groups & Contacts
  listContactGroups: () => req<{ ok: boolean; groups: WhatsAppContactGroup[] }>("/api/whatsapp/contact-groups"),
  createContactGroup: (data: { name: string; description?: string; color?: string }) => req<{ ok: boolean; group: WhatsAppContactGroup }>("/api/whatsapp/contact-groups", {
    method: "POST",
    body: JSON.stringify(data),
  }),
  deleteContactGroup: (id: string) => req<{ ok: boolean }>("/api/whatsapp/contact-groups/" + id, {
    method: "DELETE",
  }),

  listContacts: (params?: { groupId?: string; search?: string; tag?: string }) => {
    const query = new URLSearchParams();
    if (params?.groupId) query.set("groupId", params.groupId);
    if (params?.search) query.set("search", params.search);
    if (params?.tag) query.set("tag", params.tag);
    const qs = query.toString() ? `?${query.toString()}` : "";
    return req<{ ok: boolean; contacts: WhatsAppContact[] }>(`/api/whatsapp/contacts${qs}`);
  },
  createContact: (data: { name: string; phoneNumber: string; email?: string; groupIds?: string[]; tags?: string[]; marketingOptIn?: boolean }) => req<{ ok: boolean; contact: WhatsAppContact }>("/api/whatsapp/contacts", {
    method: "POST",
    body: JSON.stringify(data),
  }),
  importContacts: (contacts: Array<{ name: string; phoneNumber: string; email?: string; tags?: string[] }>, defaultGroupId?: string, optInConfirmed = false) => req<{ ok: boolean; count: number }>("/api/whatsapp/contacts/import", {
    method: "POST",
    body: JSON.stringify({ contacts, defaultGroupId, optInConfirmed }),
  }),
  deleteContact: (id: string) => req<{ ok: boolean }>("/api/whatsapp/contacts/" + id, {
    method: "DELETE",
  }),

  // Campaigns
  listCampaigns: () => req<{ ok: boolean; campaigns: WhatsAppCampaign[] }>("/api/whatsapp/campaigns"),
  createCampaign: (data: {
    name: string;
    templateId: string;
    groupId: string;
    scheduleType: "now" | "later";
    scheduledAt?: string;
    senderPhoneNumberId?: string;
    variableMappings?: Record<string, string>;
  }) => req<{ ok: boolean; campaign: WhatsAppCampaign }>("/api/whatsapp/campaigns", {
    method: "POST",
    body: JSON.stringify(data),
  }),
  deleteCampaign: (id: string) => req<{ ok: boolean }>("/api/whatsapp/campaigns/" + id, {
    method: "DELETE",
  }),

  // Agents
  getAgentConfig: () => req<{ ok: boolean; config: WhatsAppAgentConfig }>("/api/whatsapp/agents"),
  updateAgentConfig: (data: Partial<WhatsAppAgentConfig>) => req<{ ok: boolean; config: WhatsAppAgentConfig }>("/api/whatsapp/agents", {
    method: "PUT",
    body: JSON.stringify(data),
  }),
  listCustomAgents: () => req<{ ok: boolean; agents: WhatsAppCustomAgent[] }>("/api/whatsapp/agents/list"),
  createCustomAgent: (data: Partial<WhatsAppCustomAgent>) =>
    req<{ ok: boolean; agent: WhatsAppCustomAgent }>("/api/whatsapp/agents/list", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  updateCustomAgent: (id: string, data: Partial<WhatsAppCustomAgent>) =>
    req<{ ok: boolean; agent: WhatsAppCustomAgent }>(`/api/whatsapp/agents/list/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),
  deleteCustomAgent: (id: string) =>
    req<{ ok: boolean; message: string }>(`/api/whatsapp/agents/list/${id}`, {
      method: "DELETE",
    }),
  simulateCustomAgent: (
    id: string,
    payload: {
      message: string;
      contactName?: string;
      history?: Array<{ role: "user" | "assistant"; content: string }>;
      draft?: Partial<WhatsAppCustomAgent>;
    },
  ) =>
    req<{
      ok: boolean;
      reply: string;
      tag?: string;
      handedOffToAgentId?: string;
      handedOffToAgentName?: string;
    }>(`/api/whatsapp/agents/list/${id}/simulate`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // Live Chat
  fetchMediaBlobUrl: async (mediaId: string, phoneNumberId?: string): Promise<string> => {
    const session = getSession();
    const headers = new Headers();
    if (session?.token) headers.set("Authorization", `Bearer ${session.token}`);
    for (const [key, val] of Object.entries(getAuthHeaders())) {
      if (val && !headers.has(key)) headers.set(key, val);
    }
    const qs = phoneNumberId ? `?phoneNumberId=${encodeURIComponent(phoneNumberId)}` : "";
    const response = await fetch(`${API_BASE}/api/whatsapp/media/${encodeURIComponent(mediaId)}${qs}`, {
      credentials: "include",
      headers,
    });
    if (!response.ok) {
      throw new Error(`Could not load attachment (${response.status})`);
    }
    const blob = await response.blob();
    return URL.createObjectURL(blob);
  },
  listConversations: () => req<{ ok: boolean; conversations: WhatsAppConversation[]; defaultConversationMode?: "ai" | "human" }>("/api/whatsapp/conversations"),
  getMessages: (conversationId: string) => req<{ ok: boolean; messages: WhatsAppMessage[] }>(`/api/whatsapp/conversations/${conversationId}/messages`),
  sendChatMessage: (
    conversationId: string,
    content: string,
    type?: "text" | "image" | "document",
    fromPhoneNumberId?: string,
    mediaUrl?: string,
    filename?: string,
  ) =>
    req<{ ok: boolean; message: WhatsAppMessage }>(`/api/whatsapp/conversations/${conversationId}/messages`, {
      method: "POST",
      body: JSON.stringify({ content, type, fromPhoneNumberId, mediaUrl, filename }),
    }),
  toggleMode: (conversationId: string, mode: "ai" | "human") => req<{ ok: boolean; conversation: WhatsAppConversation }>(`/api/whatsapp/conversations/${conversationId}/mode`, {
    method: "PUT",
    body: JSON.stringify({ mode }),
  }),
  setAllConversationsMode: (mode: "ai" | "human") =>
    req<{
      ok: boolean;
      defaultConversationMode: "ai" | "human";
      updatedCount: number;
      conversations: WhatsAppConversation[];
    }>("/api/whatsapp/conversations/mode-all", {
      method: "PUT",
      body: JSON.stringify({ mode }),
    }),
  triggerIntegrationAction: (
    conversationId: string,
    payload: {
      action: "razorpay_payment_link" | "calendar_booking" | "crm_sync" | "slack_alert";
      amount?: number;
      currency?: string;
      description?: string;
      title?: string;
      stage?: string;
    },
  ) =>
    req<{ ok: boolean; summary: string; message?: WhatsAppMessage | null }>(
      `/api/whatsapp/conversations/${conversationId}/integration-action`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    ),
  callConversationContact: (conversationId: string, voiceAgentId?: string) =>
    req<{ ok: boolean; callId: string; agentName: string; fromNumber: string; message?: WhatsAppMessage }>(
      `/api/whatsapp/conversations/${conversationId}/call`,
      {
        method: "POST",
        body: JSON.stringify(voiceAgentId ? { voiceAgentId } : {}),
      },
    ),
  listConversationCases: (conversationId: string) =>
    req<{ ok: boolean; cases: WhatsAppSupportCase[] }>(`/api/whatsapp/conversations/${conversationId}/cases`),
  createConversationCase: (
    conversationId: string,
    payload: { subject: string; category?: string; priority?: "low" | "medium" | "high" | "urgent" },
  ) =>
    req<{ ok: boolean; supportCase: WhatsAppSupportCase; message?: WhatsAppMessage | null }>(
      `/api/whatsapp/conversations/${conversationId}/cases`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    ),
  updateSupportCaseStatus: (caseId: string, status: "open" | "in_progress" | "resolved") =>
    req<{ ok: boolean; supportCase: WhatsAppSupportCase; message?: WhatsAppMessage | null }>(
      `/api/whatsapp/cases/${caseId}`,
      {
        method: "PATCH",
        body: JSON.stringify({ status }),
      },
    ),

  // Forms
  listForms: () => req<{ ok: boolean; forms: WhatsAppForm[] }>("/api/whatsapp/forms"),
  createForm: (data: { title: string; description?: string; triggerKeyword?: string; fields: WhatsAppFormField[] }) => req<{ ok: boolean; form: WhatsAppForm }>("/api/whatsapp/forms", {
    method: "POST",
    body: JSON.stringify(data),
  }),
  getFormSubmissions: (formId: string) => req<{ ok: boolean; submissions: WhatsAppFormSubmission[] }>(`/api/whatsapp/forms/${formId}/submissions`),

  // Flow Maker
  listFlows: () => req<{ ok: boolean; flows: WhatsAppFlow[]; publicWebhookBaseUrl?: string }>("/api/whatsapp/flows"),
  saveFlow: (data: Partial<WhatsAppFlow>) => req<{ ok: boolean; flow: WhatsAppFlow }>("/api/whatsapp/flows", {
    method: "POST",
    body: JSON.stringify(data),
  }),
  generateFlowDraft: (data: { prompt: string; preferredStore?: string }) =>
    req<{ ok: boolean; draft: WhatsAppFlowAiDraft }>("/api/whatsapp/flows/ai-draft", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  simulateFlow: (data: {
    flowId?: string;
    flow?: Partial<WhatsAppFlow>;
    messageText: string;
    contactName?: string;
    contactPhone?: string;
    awaitingNodeId?: string;
    fastForwardDelay?: boolean;
    flowCtx?: Record<string, string>;
  }) =>
    req<{ ok: boolean; simulation: WhatsAppFlowSimulationResult }>("/api/whatsapp/flows/simulate", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  sendFlowPhonePreview: (id: string, phone: string, customerName?: string) =>
    req<{ ok: boolean; messageId?: string; recipientPhone: string; awaitingNodeId: string }>(
      `/api/whatsapp/flows/${encodeURIComponent(id)}/test-phone`,
      { method: "POST", body: JSON.stringify({ phone, customerName }) },
    ),
  testFlowApiNode: (data: { node: WhatsAppFlowNode; sampleCtx?: Record<string, string> }) =>
    req<{
      ok: boolean;
      result: { ok: boolean; statusCode: number; extracted: Record<string, string>; responseJson: unknown; errorMessage?: string };
      updatedCtx: Record<string, string>;
    }>("/api/whatsapp/flows/test-api-step", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  registerStoreWebhooksForFlow: (id: string, data?: { provider?: string; publicBaseUrl?: string; topics?: string[] }) =>
    req<{
      ok: boolean;
      webhookUrl: string;
      registration: {
        provider: EcommerceProvider;
        storeName: string;
        registered: Array<{ topic: string; id: string }>;
        failed: Array<{ topic: string; reason: string }>;
      };
    }>(`/api/whatsapp/flows/${encodeURIComponent(id)}/register-store-webhooks`, {
      method: "POST",
      body: JSON.stringify(data || {}),
    }),
  duplicateFlow: (id: string) =>
    req<{ ok: boolean; flow: WhatsAppFlow }>(`/api/whatsapp/flows/${encodeURIComponent(id)}/duplicate`, {
      method: "POST",
    }),
  rotateFlowWebhookSecret: (id: string) =>
    req<{ ok: boolean; flow: WhatsAppFlow }>(`/api/whatsapp/flows/${encodeURIComponent(id)}/rotate-secret`, {
      method: "POST",
    }),
  deleteFlow: (id: string) => req<{ ok: boolean }>("/api/whatsapp/flows/" + id, {
    method: "DELETE",
  }),

  // E-Commerce Hub
  listEcommerceStores: () =>
    req<{ ok: boolean; stores: EcommerceStoreSummary[] }>("/api/whatsapp/ecommerce/stores"),
  connectEcommerceStore: (data: {
    provider: EcommerceProvider;
    storeName?: string;
    storeUrl?: string;
    accessToken?: string;
    consumerKey?: string;
    consumerSecret?: string;
    platformLabel?: string;
    authHeaderName?: string;
    productsEndpoint?: string;
    ordersEndpoint?: string;
    mode?: "api" | "webhook";
  }) =>
    req<{ ok: boolean; store: EcommerceStoreSummary }>("/api/whatsapp/ecommerce/stores/connect", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  previewEcommerceStore: (provider: EcommerceProvider) =>
    req<{ ok: boolean; preview: EcommerceStorePreview }>(`/api/whatsapp/ecommerce/stores/${encodeURIComponent(provider)}/preview`),
  disconnectEcommerceStore: (provider: EcommerceProvider) =>
    req<{ ok: boolean; message: string }>(`/api/whatsapp/ecommerce/stores/${encodeURIComponent(provider)}`, {
      method: "DELETE",
    }),
};

