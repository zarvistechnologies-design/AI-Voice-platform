import { API_URL } from "@/lib/apiBase";
import { fetchDashboard } from "@/lib/fetchDashboard";
import { clearSession, getAuthHeaders, getSession } from "@/lib/auth";
import { getDashboardQueryClient } from "@/lib/dashboardQueryClient";
import {
  currentVoiceSessionScope,
  invalidateVoiceCache,
  voiceCacheGeneration,
  voiceCacheKey,
} from "@/lib/voiceCache";

const privateVoiceInfrastructurePattern =
  /(?:livekit|vapi|retell|millis(?:\.ai|ai)?|(?:wss?|sips?):(?:\/\/)?|(?:room|dispatch|worker|participant|trunk)[ _-]?(?:name|id|sid)\b)/i;
const genericCallFailureMessage = "Call ended before the agent could finish.";

export function publicVoiceMessage(
  value: unknown,
  fallback = "Voice service request failed.",
) {
  const message =
    value instanceof Error
      ? value.message
      : typeof value === "string"
        ? value
        : "";
  if (/\bsip request timed out\b/i.test(message)) {
    return "The phone provider did not respond in time. Check the destination number and outbound route, then review the provider call log before retrying.";
  }
  return message && !privateVoiceInfrastructurePattern.test(message)
    ? message
    : fallback;
}

export type ProviderModel = "openai-realtime" | "gemini-live" | "gemini-realtime" | "sarvam-gemini";
export type PipelineMode = "realtime" | "pipeline";
export type RealtimeProvider = "openai" | "gemini";
export type PipelineProvider = "openai" | "gemini" | "sarvam" | "inception" | "elevenlabs" | "cartesia" | "deepgram" | "azure" | "murf";
export type SttProvider = "openai" | "sarvam" | "elevenlabs" | "deepgram" | "cartesia" | "azure" | "murf";
export type FirstMessageMode =
  "assistant-speaks-first" | "user-speaks-first" | "model-generated";

export type AgentBehavior = {
  interruptions: boolean;
  userStartsFirst: boolean;
  autoFillResponses: boolean;
  agentCanTerminate: boolean;
  voicemailHandling: boolean;
  voicemailAction: "leave-message" | "hangup";
  dtmfDial: boolean;
  dtmfSequence: string;
  endpointingMode: "fast" | "balanced" | "patient";
  responseDelayMs: number;
  maxCallDurationSeconds: number;
  maxIdleSeconds: number;
  transferPhone: string;
  transferMessage: string;
  timezone: string;
  voicemailMessage: string;
};

export type AgentCallSettings = {
  recordingEnabled: boolean;
  doNotCallDetection: boolean;
  sessionContinuation: boolean;
  memoryEnabled: boolean;
};

export type AgentToolParameter = {
  _id?: string;
  name: string;
  type: "string" | "number" | "boolean" | "object";
  description: string;
  required: boolean;
};

export type AgentTool = {
  _id?: string;
  name: string;
  description: string;
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  url: string;
  headers?: Record<string, string>;
  timeoutSeconds: number;
  enabled: boolean;
  parameters?: AgentToolParameter[];
  runAfterCall?: boolean;
  triggerOnCallerIntent?: "" | "whatsapp_details";
  executeAfterMessage?: boolean;
  excludeSessionId?: boolean;
  messages?: string[];
  managedBy?: string;
};

export type AgentToolRunResult = {
  ok: boolean;
  status: number;
  elapsedMs: number;
  responseText: string;
};

export type KnowledgeDocument = {
  _id?: string;
  name: string;
  content: string;
  status: "ready" | "disabled";
};

export type KnowledgeSource = {
  _id: string;
  name: string;
  sourceType: "text" | "file" | "url" | "legacy";
  status: "processing" | "ready" | "failed" | "disabled";
  originalFileName: string;
  mimeType: string;
  url: string;
  characterCount: number;
  chunkCount: number;
  embeddingModel: string;
  error: string;
  preview: string;
  content?: string;
  createdAt: string;
  updatedAt: string;
};

export type KnowledgeSearchResult = {
  sourceId: string;
  sourceName: string;
  content: string;
  score: number;
};

export type AgentWidget = {
  enabled: boolean;
  publicKey: string;
  allowedDomains: string[];
  theme: "light" | "dark" | "auto";
  position: "bottom-right" | "bottom-left" | "inline";
  buttonText: string;
  accentColor: string;
};

export type BusinessHoursDay = {
  day: "sun" | "mon" | "tue" | "wed" | "thu" | "fri" | "sat";
  enabled: boolean;
  start: string;
  end: string;
};

export type AgentBusinessHours = {
  timezone: string;
  schedule: BusinessHoursDay[];
};

export type AgentTemplate = {
  id: string;
  name: string;
  team: string;
  description: string;
  goal: string;
  outcomeFields: {
    key: string;
    label: string;
    description: string;
  }[];
  questions: {
    id: string;
    label: string;
    hint: string;
    required: boolean;
    requestRequired?: boolean;
    control?: "text" | "textarea" | "list" | "handoff" | "business-hours" | "timezone" | "weekdays" | "time" | "duration";
    options?: string[];
  }[];
};

export type GuidedAgentInput = {
  answers: Record<string, string>;
  mode: "requests" | "native" | "collect" | "external" | "digitalbot" | "google_workspace";
  language: string;
  name?: string;
  promptOverride?: string;
  timezone?: string;
  staffPhone?: string;
  staffEmail?: string;
  activate?: boolean;
  googleCalendar?: {
    enabled: boolean;
    calendarId: string;
    calendarName?: string;
    timezone?: string;
    appointmentDurationMinutes?: number;
  };
  googleSheets?: {
    enabled: boolean;
    spreadsheetId?: string;
    spreadsheetName?: string;
    sheetName?: string;
  };
};

export type GuidedAgentPreview = {
  name: string;
  prompt: string;
  generatedPrompt: string;
  firstMessage: string;
  tools: { name: string; description: string }[];
  outcomeFields: { key: string; label: string; description: string }[];
  workflowMode: GuidedAgentInput["mode"];
};

export type AgentAnalysisField = {
  key: string;
  label: string;
  description?: string;
  type: "string" | "number" | "boolean" | "enum";
  options?: string[];
};

export type AgentAnalysisPlan = {
  enabled: boolean;
  fields: AgentAnalysisField[];
};

export type AgentAutoFollowUpConfig = {
  enabled: boolean;
  triggerOn: "confirmed_booking" | "hot_or_booking";
  scheduleMode: "booking_day_time" | "minutes_before" | "days_after";
  reminderTime: string;
  offsetValue: number;
  timezone: string;
  targetAgentId: string;
  goalPrompt: string;
  maxRetries: number;
  retryDelayMinutes: number;
};

export type ScheduledFollowUp = {
  _id: string;
  agentId: string;
  targetAgentId: string;
  sourceType: "native_appointment" | "call_extraction" | "workflow_record" | "webhook" | "manual";
  sourceId: string;
  customerName: string;
  customerPhone: string;
  serviceLabel: string;
  providerName: string;
  bookingReference: string;
  bookingDate: string;
  bookingAt: string;
  bookingTimeText: string;
  timezone: string;
  scheduleMode: "booking_day_time" | "minutes_before" | "days_after";
  followUpAt: string;
  goalPrompt: string;
  status: "scheduled" | "calling" | "completed" | "skipped" | "failed" | "cancelled";
  attemptCount: number;
  maxAttempts: number;
  callId: string;
  error: string;
  createdAt: string;
};

export type NativeAppointment = {
  _id: string;
  agentId: string;
  provider: string;
  patientName: string;
  patientPhone: string;
  appointmentType: string;
  notes: string;
  timezone: string;
  startAt: string;
  endAt: string;
  bookingReference: string;
  status: "booked" | "cancelled";
  createdAt: string;
};

export type NativeWorkflowResult = {
  _id: string;
  agentId: string;
  templateId: string;
  kind: string;
  status: string;
  reference: string;
  contactName: string;
  contactPhone: string;
  summary: string;
  scheduledForText: string;
  data: Record<string, unknown>;
  createdAt: string;
};

export type ModelProvider = {
  provider: string;
  label: string;
  configured: boolean;
  configurationError?: string;
  models: readonly string[];
  voices?: readonly string[];
  voiceProfiles?: readonly VoiceProfile[];
  voicesByModel?: Readonly<Record<string, readonly string[]>>;
  voicesByLanguage?: Readonly<Record<string, readonly string[]>>;
  languages?: readonly VoiceLanguageOption[];
  languagesByModel?: Readonly<Record<string, readonly VoiceLanguageOption[]>>;
  showAllVoicesWithLanguageOrder?: boolean;
};

export type ModelCatalog = {
  realtime: readonly ModelProvider[];
  llm: readonly ModelProvider[];
  stt: readonly ModelProvider[];
  tts: readonly ModelProvider[];
};

export type PricingGuide = {
  currency: string;
  telephonyPerMinute: number;
  inrPerUsd: number;
  platformFeeInrPerMinute: number;
  markupMultiplier: number;
  ttsModels?: Readonly<
    Record<
      string,
      {
        currency: string;
        source: "catalog" | "override";
        key: string;
        provider: string;
        model: string;
        unit: "per 1M characters" | "per minute" | "per 1M tokens";
        perMillionCharacters?: number;
        perThousandCharacters?: number;
        perMinute?: number;
        inputPerMillionTokens?: number;
        outputPerMillionTokens?: number;
      }
    >
  >;
};

export type LatencyGuide = {
  realtime: Partial<Record<RealtimeProvider, number>>;
  llm: Partial<Record<PipelineProvider, number>>;
  stt: Partial<Record<SttProvider, number>>;
  tts: Partial<Record<PipelineProvider, number>>;
  telephony: number;
};

export type VoiceConfigResponse = {
  configured: boolean;
  agentName: string;
  modelCatalogReady: boolean;
  providers: {
    id: string;
    label: string;
    detail: string;
    configured: boolean;
  }[];
  languageCatalog: VoiceLanguageOption[];
  modelCatalog: ModelCatalog;
  pricing: PricingGuide;
  latencyGuide: LatencyGuide;
  sip: {
    inboundConfigured: boolean;
    outboundConfigured: boolean;
    inboundDestinationConfigured: boolean;
    callerId: string;
  };
  vobiz: {
    configured: boolean;
    accountId: string;
    status: string;
    ownedNumberCount: number;
  };
};

export type VoiceLanguageOption = {
  value: string;
  label: string;
  code: string;
  sarvamStt: boolean;
  sarvamTts: boolean;
};

export type VoiceProfile = {
  value: string;
  label: string;
  gender?: "male" | "female";
  model?: string;
  useCase?: string;
  tone?: string;
  qualityTier?: string;
  note?: string;
  accent?: string;
  category?: string;
  languages?: readonly string[];
  languageCodes?: readonly string[];
  languageLabels?: readonly string[];
  verifiedLanguageCodes?: readonly string[];
  verifiedLanguageLabels?: readonly string[];
  source?: string;
  rateMultiplier?: number;
};

export type VoicePreviewRequest = {
  mode: PipelineMode;
  provider: RealtimeProvider | PipelineProvider;
  model: string;
  voice: string;
  language: string;
  text?: string;
  voiceSpeed?: number;
  voicePitch?: number;
};

export type BackendAgent = {
  _id: string;
  name: string;
  team: string;
  status: "Live" | "Draft" | "Paused";
  phone: string;
  language: string;
  multilingualEnabled?: boolean;
  languageSwitchingEnabled?: boolean;
  supportedLanguages?: string[];
  voice: string;
  providerModel: ProviderModel;
  pipelineMode: PipelineMode;
  realtimeProvider: RealtimeProvider;
  realtimeModel: string;
  llmProvider: PipelineProvider;
  llmModel: string;
  sttProvider: SttProvider;
  sttModel: string;
  ttsProvider: PipelineProvider;
  ttsModel: string;
  temperature: number;
  maxConcurrentCalls: number;
  voiceSpeed: number;
  voicePitch: number;
  interruptionSensitivity: "low" | "medium" | "high";
  backgroundNoise: "none" | "office" | "cafe" | "street";
  callbackEmail: string;
  businessHoursEnabled: boolean;
  businessHours: AgentBusinessHours;
  prompt: string;
  firstMessage: string;
  guidedSetup?: {
    templateId: string;
    integrationMode: "requests" | "native" | "collect" | "external" | "digitalbot" | "google_workspace" | "";
    answers: Record<string, string>;
  };
  nativeAppointments?: {
    enabled: boolean;
    timezone: string;
    durationMinutes: number;
    providers: string[];
    weekdays: number[];
    startTime: string;
    endTime: string;
  };
  autoFollowUp?: AgentAutoFollowUpConfig;
  firstMessageMode?: FirstMessageMode;
  behavior: AgentBehavior;
  callSettings: AgentCallSettings;
  tools: AgentTool[];
  knowledgeDocuments: KnowledgeDocument[];
  knowledgeSourceCount?: number;
  dynamicVariables: string[];
  prefetchWebhook: string;
  endOfCallWebhook: string;
  googleCalendar: {
    enabled: boolean;
    calendarId: string;
    calendarName: string;
    timezone: string;
    appointmentDurationMinutes: number;
  };
  googleSheets: {
    enabled: boolean;
    spreadsheetId: string;
    spreadsheetName: string;
    sheetName: string;
  };
  analysisPlan?: AgentAnalysisPlan;
  widget: AgentWidget;
  version: number;
  latencyMetrics?: {
    latestMs?: number;
    averageMs?: number;
    sampleCount?: number;
    lastMeasuredAt?: string;
  };
};

export type BackendPhoneNumber = {
  _id: string;
  number: string;
  label: string;
  direction: "Inbound" | "Outbound" | "Both";
  region: string;
  status: "Ready" | "Pending" | "Needs setup";
  lifecycle?: "active" | "deleting";
  inboundTrunkId: string;
  outboundTrunkId: string;
  dispatchRuleId: string;
  provider: string;
  providerNumberId: string;
  monthlyFee: number;
  currency: string;
  updatedAt: string;
  agentId: BackendAgent | null;
  createdAt: string;
  sipConfig?: {
    terminationUri?: string;
    authUsername?: string;
    inboundSipUri?: string;
    transport?: string;
  };
};

export type TelephonyProvider = "Twilio" | "Exotel" | "Vobiz" | "Plivo" | "SIP";

export type PhoneNumberImportInput =
  | {
      provider: "Twilio";
      phoneNumber: string;
      label: string;
      direction?: BackendPhoneNumber["direction"];
      accountSid: string;
      apiKeySid: string;
      apiKeySecret: string;
      apiRegion: "us1" | "au1" | "ie1";
      trunkSid?: string;
    }
  | {
      provider: "Plivo";
      phoneNumber: string;
      label: string;
      direction?: BackendPhoneNumber["direction"];
      authId: string;
      authToken: string;
      trunkId?: string;
    }
  | {
      provider: "Exotel";
      phoneNumber: string;
      label: string;
      direction?: BackendPhoneNumber["direction"];
      accountSid: string;
      apiKey: string;
      apiToken: string;
      dataCenter: "mumbai" | "singapore";
    }
  | {
      provider: "Vobiz";
      phoneNumber: string;
      label: string;
      direction?: BackendPhoneNumber["direction"];
      authId: string;
      authToken: string;
    }
  | {
      provider: "SIP";
      phoneNumber: string;
      label: string;
      direction?: BackendPhoneNumber["direction"];
      terminationUri?: string;
      authUsername?: string;
      authPassword?: string;
      transport?: "auto" | "udp" | "tcp" | "tls";
    };

export type VobizNumber = {
  id: string;
  e164: string;
  country: string;
  region?: string;
  status: string;
  setup_fee?: number;
  monthly_fee?: number;
  currency?: string;
  capabilities?: {
    voice?: boolean;
    sms?: boolean;
    mms?: boolean;
    fax?: boolean;
  };
  voice_enabled?: boolean;
};

export type VobizNumberList = {
  items: VobizNumber[];
  page: number;
  per_page: number;
  total: number;
};

export type VobizIntegration = {
  connected: boolean;
  accountId: string;
  status: string;
  ownedNumberCount: number;
  lastVerifiedAt: string | null;
};

export type CallTranscriptItem = {
  itemId: string;
  role: "user" | "assistant" | "system";
  text: string;
  timestamp: string;
  interrupted: boolean;
};

export type CostPricingDetail = {
  source?:
    | "catalog"
    | "override"
    | "account"
    | "not_applicable"
    | "unpriced"
    | "mixed";
  key?: string;
  unit?: string;
  provider?: string;
  model?: string;
  inputPerMillionTokens?: number;
  cachedInputPerMillionTokens?: number;
  outputPerMillionTokens?: number;
  inputAudioPerMillionTokens?: number;
  cachedInputAudioPerMillionTokens?: number;
  outputAudioPerMillionTokens?: number;
  inputImagePerMillionTokens?: number;
  cachedInputImagePerMillionTokens?: number;
  perMinute?: number;
  perMillionCharacters?: number;
  perMillionAudioTokens?: number;
  audioTokensPerSecond?: number;
  voiceMultiplier?: number;
  estimated?: boolean;
  note?: string;
  models?: CostPricingDetail[];
};

export type CallRecord = {
  _id: string;
  agentId:
    BackendAgent | { _id: string; name: string; team?: string } | string | null;
  direction: "web" | "inbound" | "outbound";
  status:
    "initiated" | "ringing" | "active" | "completed" | "failed" | "cancelled";
  callerNumber: string;
  callerNumberSource?: "recorded" | "room_name" | "missing";
  calledNumber: string;
  calledNumberSource?: "recorded" | "room_name" | "missing";
  livekitRoomName: string;
  startedAt?: string;
  endedAt?: string;
  durationSeconds: number;
  transcript: CallTranscriptItem[];
  recordingKey: string;
  recordingUrl: string;
  recordingEgressId: string;
  recordingStatus: "" | "starting" | "active" | "completed" | "failed";
  recordingError: string;
  recordingDuration: number;
  avgResponseLatencyMs: number;
  pipelineMode?: "pipeline" | "realtime";
  llmProvider: string;
  llmModel: string;
  llmInputTokens: number;
  llmOutputTokens: number;
  llmTokens: number;
  sttProvider: string;
  sttModel: string;
  sttInputTokens: number;
  sttOutputTokens: number;
  sttSeconds: number;
  ttsProvider: string;
  ttsModel: string;
  ttsVoice: string;
  ttsInputTokens: number;
  ttsOutputTokens: number;
  ttsAudioSeconds: number;
  ttsCharacters: number;
  costBreakdown: {
    calculationVersion?: string;
    pricingStatus?: "exact" | "estimated" | "unpriced";
    missingPricing?: {
      component: "llm" | "stt" | "tts";
      provider: string;
      model: string;
      key: string;
      reason: string;
    }[];
    llm: number;
    stt: number;
    tts: number;
    telephony: number;
    providerCost: number;
    platformFee: number;
    platformFeeInrPerMinute: number;
    customerCost: number;
    total: number;
    currency: string;
    pricing?: {
      llm?: CostPricingDetail;
      stt?: CostPricingDetail;
      tts?: CostPricingDetail;
      telephony?: CostPricingDetail;
      platformFee?: CostPricingDetail;
    };
  };
  billing?: {
    chargedCredits: number;
    estimatedChargeCredits: number;
    providerCost: number;
    platformFee: number;
    customerCost: number;
    currency: string;
    balanceAfterCredits: number | null;
    breakdown: {
      llm: number;
      stt: number;
      tts: number;
      telephony: number;
      platformFee: number;
      providerCost: number;
      customerCost: number;
      total: number;
      chargedLlm: number;
      chargedStt: number;
      chargedTts: number;
      chargedTelephony: number;
      chargedPlatformFee: number;
    };
  };
  sentimentScore?: number;
  sentimentLabel: "positive" | "neutral" | "negative" | "";
  language?: string;
  voicemailDetected?: boolean;
  voicemailMessage?: string;
  voicemailReason?: string;
  structuredOutput?: Record<string, unknown>;
  structuredOutputStatus?: "" | "pending" | "completed" | "skipped" | "failed";
  endReason: string;
  errorMessage: string;
  tags: string[];
  callbackRequested?: boolean;
  callbackDetails?: {
    callerName?: string;
    callbackNumber?: string;
    preferredTime?: string;
    reason?: string;
    requestedAt?: string;
  };
  callbackEmailStatus?: "" | "pending" | "sent" | "failed" | "skipped";
  callbackEmailSentAt?: string;
  createdAt: string;
};

export type CallsResponse = {
  calls: CallRecord[];
  pagination: { page: number; limit: number; total: number; pages: number };
};

export function isVoicemailCallRecord(
  call?: Pick<CallRecord, "voicemailDetected" | "endReason" | "tags"> | null,
) {
  if (!call) return false;
  return Boolean(
    call.voicemailDetected ||
      call.endReason === "voicemail_detected" ||
      (Array.isArray(call.tags) && call.tags.includes("voicemail")),
  );
}

export function detectedVoicemailMessage(
  call?: Pick<CallRecord, "voicemailMessage" | "voicemailReason" | "transcript" | "errorMessage"> | null,
) {
  if (!call) return "";
  if (call.voicemailMessage?.trim()) return call.voicemailMessage.trim();
  const userText = (call.transcript ?? [])
    .filter((item) => item.role === "user" && item.text?.trim())
    .map((item) => item.text.trim())
    .join(" ")
    .trim();
  if (userText) return userText;
  if (call.voicemailReason?.trim()) return call.voicemailReason.trim();
  const legacyMatch = /^Voicemail detected \((.+)\);/i.exec(call.errorMessage?.trim() ?? "");
  return legacyMatch?.[1]?.trim() ?? "";
}

function publicCallEndReason(value: string) {
  if (!value) return "";
  if (value === "call_ended_unexpectedly") return genericCallFailureMessage;
  return publicVoiceMessage(value, genericCallFailureMessage);
}

function sanitizeCallRecord(call: CallRecord): CallRecord {
  const isVoicemail = isVoicemailCallRecord(call);
  return {
    ...call,
    endReason: publicCallEndReason(call.endReason),
    errorMessage:
      !isVoicemail && call.errorMessage
        ? publicVoiceMessage(call.errorMessage, genericCallFailureMessage)
        : "",
  };
}

function sanitizeCallsResponse(response: CallsResponse): CallsResponse {
  return {
    ...response,
    calls: response.calls.map(sanitizeCallRecord),
  };
}

export type AgentDispatchHealth = {
  configured: boolean;
  roomName: string;
  dispatchId: string;
  agentName: string;
  region: string;
  state:
    | "missing"
    | "waiting"
    | "pending"
    | "running"
    | "completed"
    | "failed"
    | "unknown";
  message: string;
  jobs: {
    id: string;
    status: "pending" | "running" | "success" | "failed" | "unknown";
    error: string;
    workerId: string;
    participantIdentity: string;
  }[];
};

export type AgentRuntimeSnapshot = {
  agentId: string;
  agentStatus: "Live" | "Draft" | "Paused";
  observedAt: string;
  dispatch: {
    state: AgentDispatchHealth["state"] | "idle";
    message: string;
    roomName: string;
    dispatchId: string;
    workerId: string;
  };
  region: string;
  activeCalls: number;
  maxConcurrentCalls: number;
  pipeline: {
    mode: PipelineMode;
    label: string;
    stt: string;
  };
  latency: {
    latestMs: number | null;
    averageMs: number | null;
    sampleCount: number;
    measuredAt: string;
  };
  businessHours: {
    enabled: boolean;
    open: boolean;
    timezone: string;
  };
  phoneRoute: {
    number: string;
    provider: string;
    direction: "Inbound" | "Outbound" | "Both" | "";
    status: "Ready" | "Pending" | "Needs setup" | "Unassigned";
    inboundReady: boolean;
    outboundReady: boolean;
    totalCalls: number;
    activeCalls: number;
    completionRate: number | null;
  };
};

export type LeadTemperature = "hot" | "warm" | "cold";

export type LeadAnalyzerChannel = "all" | "voice" | "whatsapp";

export type LeadAnalyzerAgent = {
  _id: string;
  name: string;
  status: string;
  channel?: LeadAnalyzerChannel;
  leadAnalyzer: {
    enabled: boolean;
    systemPrompt: string;
  };
};

export type LeadAnalysisInfo = {
  temperature: LeadTemperature | "";
  score?: number;
  summary: string;
  reason: string;
  extractedDetails: Record<string, unknown>;
  promptSnapshot?: string;
  status: "" | "completed" | "skipped" | "failed";
  error?: string;
  analyzedAt?: string;
};

export type LeadAnalyzerRow = {
  _id: string;
  channel?: "voice" | "whatsapp";
  channelLabel?: string;
  agentName?: string;
  contactName?: string;
  direction: "web" | "inbound" | "outbound";
  status: string;
  callerNumber: string;
  calledNumber: string;
  durationSeconds: number;
  messageCount?: number;
  startedAt: string | null;
  endedAt: string | null;
  createdAt: string;
  leadAnalysis: LeadAnalysisInfo | null;
  transcript: { role: "user" | "assistant"; text: string; timestamp?: string }[];
};

export type LeadAnalyzerResponse = {
  analyzerEnabled?: boolean;
  defaultPrompt: string;
  channel?: LeadAnalyzerChannel;
  channelCounts?: {
    all: number;
    voice: number;
    whatsapp: number;
  };
  agents: LeadAnalyzerAgent[];
  selectedAgent: LeadAnalyzerAgent | null;
  counts: {
    total: number;
    analyzed: number;
    hot: number;
    warm: number;
    cold: number;
    unanalyzed: number;
  };
  dynamicColumns: string[];
  leads: LeadAnalyzerRow[];
  page: number;
  limit: number;
  total: number;
};

export type AnalyticsOverview = {
  range: { from: string; to: string };
  summary: {
    totalCalls: number;
    completedCalls: number;
    failedCalls: number;
    activeCalls: number;
    completionRate: number;
    totalDurationSeconds: number;
    averageDurationSeconds: number;
    averageLatencyMs: number;
    llmTokens: number;
    sttSeconds: number;
    ttsCharacters: number;
    totalCost: number;
    costBreakdown: {
      llm: number;
      stt: number;
      tts: number;
      telephony: number;
      platform: number;
    };
  };
  timeSeries: {
    date: string;
    calls: number;
    completed: number;
    durationSeconds: number;
    cost: number;
  }[];
  statusBreakdown: { label: string; value: number }[];
  directionBreakdown: { label: string; value: number }[];
  sentimentBreakdown: { label: string; value: number }[];
  hourlyActivity: { hour: number; calls: number; completed: number }[];
  durationBreakdown: { label: string; value: number }[];
  activeAgentIds?: string[];
  agentPerformance: {
    agentId: string;
    name: string;
    calls: number;
    completed: number;
    durationSeconds: number;
    averageLatencyMs: number;
  }[];
  providerUsage: {
    providers: { llm: string; stt: string; tts: string };
    calls: number;
    llmTokens: number;
    sttSeconds: number;
    ttsCharacters: number;
  }[];
};

export type CampaignLeadInput = {
  row: number;
  phone: string;
  name?: string;
  email?: string;
  company?: string;
  customFields?: Record<string, string>;
  doNotCall?: boolean;
  automationConsentConfirmed?: boolean;
};

export type CampaignStats = Record<
  | "queued"
  | "leased"
  | "active"
  | "completed"
  | "retry_wait"
  | "failed"
  | "suppressed"
  | "cancelled",
  number
> & {
  total: number;
  processed: number;
  progressPercent: number;
};

export type BackendCampaign = {
  _id: string;
  name: string;
  agentId: string;
  phoneNumberId: string;
  status:
    | "draft"
    | "scheduled"
    | "running"
    | "paused"
    | "completed"
    | "cancelled"
    | "failed";
  scheduledAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  timezone: string;
  windowStart: string;
  windowEnd: string;
  dailyLimit: number;
  concurrency: number;
  maxAttempts: number;
  retryGapSeconds: number;
  goal: string;
  successCriteria: string;
  detectVoicemail?: boolean;
  automaticCallbacks: boolean;
  followUpEnabled: boolean;
  followUpDelaySeconds: number;
  followUpAudience: "all_eligible" | "selected_outcomes";
  followUpOutcomes: ("unknown" | "follow_up" | "qualified" | "resolved" | "missed")[];
  scorecard?: CampaignScorecard;
  totalLeads: number;
  lastWorkerError: string;
  stats: CampaignStats;
  createdAt: string;
  updatedAt: string;
};

export type CreateCampaignInput = {
  idempotencyKey: string;
  name: string;
  agentId: string;
  phoneNumberId: string;
  timezone: string;
  windowStart: string;
  windowEnd: string;
  dailyLimit: number;
  concurrency: number;
  maxAttempts: number;
  retryGapSeconds: number;
  goal: string;
  successCriteria: string;
  respectDnc: boolean;
  requireConsentLine: boolean;
  detectVoicemail: boolean;
  automaticCallbacks: boolean;
  followUpEnabled: boolean;
  followUpDelaySeconds: number;
  followUpAudience: "all_eligible" | "selected_outcomes";
  followUpOutcomes: ("unknown" | "follow_up" | "qualified" | "resolved" | "missed")[];
};

async function request<T>(path: string, init: RequestInit = {}) {
  const session = getSession();
  if (!session) {
    throw new Error("Sign in before using voice services.");
  }

  const headers = new Headers(init.headers);
  for (const [name, value] of Object.entries(getAuthHeaders()))
    headers.set(name, value);
  const isFormData =
    typeof FormData !== "undefined" && init.body instanceof FormData;
  if (init.body && !isFormData && !headers.has("Content-Type"))
    headers.set("Content-Type", "application/json");
  const response = await fetchDashboard(`${API_URL}/api/voice${path}`, {
    ...init,
    credentials: "include",
    headers,
  });
  const data = (await response.json().catch(() => null)) as
    (T & { message?: string }) | null;

  if (!response.ok) {
    if (response.status === 401) clearSession();
    throw new Error(publicVoiceMessage(data?.message));
  }
  if (response.status === 204) return {} as T;
  if (!data) throw new Error("Voice service returned an empty response.");
  return data;
}

export type VoiceCloneResult = {
  success: boolean;
  provider?: "elevenlabs" | "sarvam";
  voiceId: string;
  name: string;
  category: string;
  requiresVerification: boolean;
  profile: VoiceProfile;
};

export type CampaignOutcome =
  | "unknown"
  | "qualified"
  | "follow_up"
  | "resolved"
  | "missed"
  | "not_interested";

export type CampaignCallbackStatus =
  | ""
  | "scheduled"
  | "calling"
  | "completed"
  | "retry_wait"
  | "needs_attention"
  | "cancelled";

export type CampaignScorecard = {
  enabled: boolean;
  connectionWeight: number;
  outcomeWeight: number;
  goalWeight: number;
  followUpWeight: number;
};

export type CampaignConversionType =
  | ""
  | "appointment"
  | "booking"
  | "payment"
  | "revenue"
  | "lead"
  | "other";

export type CampaignLeadResult = {
  _id: string;
  row: number;
  phone: string;
  name: string;
  email: string;
  company: string;
  customFields?: Record<string, string>;
  status: keyof CampaignStats;
  attemptCount: number;
  lastError: string;
  suppressionReason: string;
  outcome: CampaignOutcome;
  outcomeEvidence: "unknown" | "inferred" | "system_confirmed" | "human_reviewed";
  outcomeEvidenceQuote: string;
  outcomeEvidenceItemId: string;
  qaScore: number;
  qaGrade: "" | "A" | "B" | "C" | "D" | "F";
  qaChecks: {
    connected?: boolean;
    outcomeClassified?: boolean;
    goalReached?: boolean;
    followUpHandled?: boolean;
  };
  conversionType: CampaignConversionType;
  conversionStatus: "" | "pending" | "verified" | "rejected" | "refunded";
  attributedRevenue: number;
  revenueCurrency: string;
  conversionExternalId: string;
  conversionVerifiedAt: string | null;
  crmSyncStatus: "" | "not_configured" | "pending" | "synced" | "failed";
  callbackStatus: CampaignCallbackStatus;
  callbackScheduledFor: string | null;
  followUpStatus: "" | "scheduled" | "calling" | "completed" | "cancelled";
  followUpScheduledFor: string | null;
  attempts: number;
  callHistory?: Array<{
    _id: string;
    attemptNumber: number;
    status: CallRecord["status"];
    durationSeconds: number;
    endReason: string;
    errorMessage: string;
    createdAt: string;
    startedAt: string | null;
  }>;
  latestCall: null | {
    _id: string;
    status: CallRecord["status"];
    startedAt?: string;
    endedAt?: string;
    createdAt: string;
    durationSeconds: number;
    endReason: string;
    errorMessage: string;
    voicemailDetected: boolean;
    sentimentLabel: "" | "positive" | "neutral" | "negative";
    structuredOutput: Record<string, unknown>;
    tags: string[];
    costBreakdown?: { customerCost?: number; currency?: string };
  };
  callback: null | {
    _id: string;
    status: Exclude<CampaignCallbackStatus, ""> | "leased";
    scheduledFor: string;
    timezone: string;
    attemptCount: number;
    maxAttempts: number;
    lastAttemptAt: string | null;
    completedAt: string | null;
    lastError: string;
    reason: string;
  };
};

export type CampaignResultSummary = {
  contacts: number;
  attempts: number;
  connected: number;
  voicemail: number;
  failed: number;
  qualified: number;
  followUp: number;
  resolved: number;
  missed: number;
  notInterested: number;
  unknown: number;
  callbacksScheduled: number;
  callbacksCalling: number;
  callbacksCompleted: number;
  callbacksNeedAttention: number;
  plannedFollowUpsScheduled: number;
  plannedFollowUpsCalling: number;
  plannedFollowUpsCompleted: number;
  attemptedContacts: number;
  connectedContacts: number;
  verifiedAppointments: number;
  verifiedPayments: number;
  attributedRevenue: number;
  revenueByCurrency: { currency: string; amount: number }[];
  conversionsVerified: number;
  crmSynced: number;
  crmFailed: number;
  averageQaScore: number;
  pickupRate: number;
  goalRate: number;
  analysisCoverage: number;
  totalCost: number;
  costPerGoal: number | null;
  currency: string;
  updatedAt: string;
};

export type CampaignResultFunnel = {
  contacts: number;
  attempted: number;
  connected: number;
  classified: number;
  goals: number;
  verifiedConversions: number;
};

export type CampaignResultTimelinePoint = {
  date: string;
  attempts: number;
  connected: number;
  goals: number;
  classified: number;
  cost: number;
};

export type CampaignAttemptBreakdown = {
  attemptNumber: number;
  label: string;
  totalCalls: number;
  connected: number;
  failed: number;
  connectionRate: number;
};

export type CampaignFailureReason = {
  reason: string;
  count: number;
};

export type CampaignLeadStatusCounts = {
  queued: number;
  active: number;
  retryWait: number;
  completed: number;
  failed: number;
  suppressed: number;
  cancelled: number;
};

export async function cloneVoice(formData: FormData): Promise<VoiceCloneResult> {
  const result = await request<VoiceCloneResult>("/voices/clone", {
    method: "POST",
    body: formData,
  });
  invalidateVoiceCache("/config");
  return result;
}

export async function registerSarvamVoice(input: {
  voiceId: string;
  name: string;
  language: string;
  confirmRights: boolean;
}): Promise<VoiceCloneResult> {
  const result = await request<VoiceCloneResult>("/voices/sarvam/register", {
    method: "POST",
    body: JSON.stringify(input),
  });
  invalidateVoiceCache("/config");
  return result;
}

export type AgentSummary = Pick<
  BackendAgent,
  "_id" | "name" | "team" | "status" | "phone" | "version"
>;
export type KnowledgeAgentSummary = Pick<
  BackendAgent,
  "_id" | "name" | "knowledgeDocuments" | "knowledgeSourceCount"
>;
export type WorkspaceKnowledgeSource = KnowledgeSource & {
  agentId: string;
  agentName: string;
};

function seedVoiceCache<T>(path: string, value: T) {
  const queryKey = voiceCacheKey(path);
  if (!queryKey) return;
  getDashboardQueryClient().setQueryData(queryKey, value, {
    updatedAt: Date.now(),
  });
}

function peekVoiceCache<T>(
  path: string,
  dependencies: readonly string[] = [path],
): T | undefined {
  const queryKey = voiceCacheKey(path, dependencies);
  if (!queryKey) return undefined;
  return getDashboardQueryClient().getQueryData<T>(queryKey);
}

function cachedRequest<T>(
  path: string,
  ttlMs: number,
  dependencies: readonly string[] = [path],
) {
  const queryKey = voiceCacheKey(path, dependencies);
  if (!queryKey) return request<T>(path);
  const queryClient = getDashboardQueryClient();
  return queryClient.fetchQuery({
    queryKey,
    queryFn: () => request<T>(path),
    staleTime: ttlMs,
  });
}

async function loadVoiceConfig() {
  const config = await cachedRequest<VoiceConfigResponse>(
    "/config",
    5 * 60_000,
  );
  if (config.modelCatalogReady !== true) {
    // A cold provider fallback is useful for immediate rendering but must not
    // become the five-minute client cache entry. The next bounded retry will
    // make a fresh request.
    invalidateVoiceCache("/config");
  }
  return config;
}

async function mutation<T>(
  path: string,
  init: RequestInit,
  invalidates: string[] = [],
) {
  const result = await request<T>(path, init);
  if (invalidates.length) invalidateVoiceCache(...invalidates);
  return result;
}

export const voiceApi = {
  config: loadVoiceConfig,
  bootstrap: () => {
    const dependencies = ["/agents", "/config", "/agent-templates"] as const;
    const generation = voiceCacheGeneration(dependencies);
    const sessionScope = currentVoiceSessionScope();
    return cachedRequest<{
      agents: BackendAgent[];
      config: VoiceConfigResponse;
      templates: AgentTemplate[];
    }>("/bootstrap", 15_000, dependencies).then((result) => {
      if (
        sessionScope &&
        sessionScope === currentVoiceSessionScope() &&
        generation === voiceCacheGeneration(dependencies)
      ) {
        seedVoiceCache("/agents", { agents: result.agents });
        seedVoiceCache("/agents?view=summary", {
          agents: result.agents.map(
            ({ _id, name, team, status, phone, version }) => ({
              _id,
              name,
              team,
              status,
              phone,
              version,
            }),
          ),
        });
        if (result.config.modelCatalogReady === true) {
          seedVoiceCache("/config", result.config);
        } else {
          invalidateVoiceCache("/config");
        }
        seedVoiceCache("/agent-templates", { templates: result.templates });
      }
      return result;
    });
  },
  agents: () => cachedRequest<{ agents: BackendAgent[] }>("/agents", 15_000),
  agentSummaries: () =>
    cachedRequest<{ agents: AgentSummary[] }>("/agents?view=summary", 20_000),
  peekAgentSummaries: () =>
    peekVoiceCache<{ agents: AgentSummary[] }>("/agents?view=summary", ["/agents?view=summary"]),
  peekWorkspaceKnowledge: () =>
    peekVoiceCache<{
      agents: KnowledgeAgentSummary[];
      sources: WorkspaceKnowledgeSource[];
      maximumSources: number;
    }>("/knowledge", ["/knowledge", "/agents"]),
  peekAgent: (agentId: string) =>
    peekVoiceCache<{ agent: BackendAgent }>(`/agents/${encodeURIComponent(agentId)}`),
  peekAgentDashboard: (agentId: string) =>
    peekVoiceCache<{ agent: BackendAgent; config: VoiceConfigResponse }>(
      `/agents/${encodeURIComponent(agentId)}/dashboard`,
      [`/agents/${encodeURIComponent(agentId)}/dashboard`, "/config"],
    ),
  peekPhoneNumbers: () =>
    peekVoiceCache<{ numbers: BackendPhoneNumber[] }>("/phone-numbers", ["/phone-numbers"]),
  peekCampaigns: () =>
    peekVoiceCache<{ campaigns: BackendCampaign[] }>("/campaigns", ["/campaigns"]),
  peekCalls: (input: {
    agentId?: string;
    status?: CallRecord["status"] | "voicemail" | "";
    direction?: CallRecord["direction"] | "";
    sentiment?: CallRecord["sentimentLabel"];
    search?: string;
    phoneNumber?: string;
    from?: string;
    to?: string;
    minDuration?: number;
    maxDuration?: number;
    page?: number;
    limit?: number;
    recent?: boolean;
  } = {}) => {
    const query = new URLSearchParams();
    if (input.agentId) query.set("agentId", input.agentId);
    if (input.status) query.set("status", input.status);
    if (input.direction) query.set("direction", input.direction);
    if (input.sentiment) query.set("sentiment", input.sentiment);
    if (input.search) query.set("search", input.search);
    if (input.phoneNumber) query.set("phoneNumber", input.phoneNumber);
    if (input.from) query.set("from", input.from);
    if (input.to) query.set("to", input.to);
    if (input.minDuration) query.set("minDuration", String(input.minDuration));
    if (input.maxDuration) query.set("maxDuration", String(input.maxDuration));
    query.set("page", String(input.page ?? 1));
    query.set("limit", String(input.limit ?? 20));
    if (input.recent) query.set("view", "recent");
    const path = `/calls?${query.toString()}`;
    return peekVoiceCache<CallsResponse>(path);
  },
  peekAnalytics: (input: { days?: number; agentId?: string } = {}) => {
    const query = new URLSearchParams();
    query.set("days", String(input.days ?? 30));
    if (input.agentId) query.set("agentId", input.agentId);
    return peekVoiceCache<AnalyticsOverview>(`/analytics/overview?${query.toString()}`);
  },
  peekLeadAnalyzer: (input: {
    agentId?: string;
    channel?: LeadAnalyzerChannel;
    temperature?: string;
    search?: string;
    page?: number;
    limit?: number;
  } = {}) => {
    const query = new URLSearchParams();
    if (input.agentId) query.set("agentId", input.agentId);
    if (input.channel) query.set("channel", input.channel);
    if (input.temperature) query.set("temperature", input.temperature);
    if (input.search) query.set("search", input.search);
    if (input.page) query.set("page", String(input.page));
    if (input.limit) query.set("limit", String(input.limit));
    return peekVoiceCache<LeadAnalyzerResponse>(`/lead-analyzer?${query.toString()}`, ["/lead-analyzer", "/agents"]);
  },
  knowledgeAgents: () =>
    cachedRequest<{ agents: KnowledgeAgentSummary[] }>(
      "/agents?view=knowledge",
      30_000,
      ["/agents"],
    ),
  workspaceKnowledge: () =>
    cachedRequest<{
      agents: KnowledgeAgentSummary[];
      sources: WorkspaceKnowledgeSource[];
      maximumSources: number;
    }>("/knowledge", 15_000, ["/knowledge", "/agents"]),
  agent: (agentId: string) =>
    cachedRequest<{ agent: BackendAgent }>(
      `/agents/${encodeURIComponent(agentId)}`,
      15_000,
    ),
  agentDashboard: (agentId: string) => {
    const path = `/agents/${encodeURIComponent(agentId)}/dashboard`;
    const dependencies = [path, "/config"] as const;
    const generation = voiceCacheGeneration(dependencies);
    const sessionScope = currentVoiceSessionScope();
    return cachedRequest<{ agent: BackendAgent; config: VoiceConfigResponse }>(
      path,
      15_000,
      dependencies,
    ).then((result) => {
      if (
        sessionScope &&
        sessionScope === currentVoiceSessionScope() &&
        generation === voiceCacheGeneration(dependencies)
      ) {
        seedVoiceCache(`/agents/${encodeURIComponent(agentId)}`, {
          agent: result.agent,
        });
        if (result.config.modelCatalogReady === true) {
          seedVoiceCache("/config", result.config);
        } else {
          invalidateVoiceCache("/config");
        }
      }
      return result;
    });
  },
  agentTemplates: () =>
    cachedRequest<{ templates: AgentTemplate[] }>(
      "/agent-templates",
      60 * 60_000,
    ),
  createAgent: (
    input: Partial<Pick<BackendAgent, "name" | "team" | "language">> = {},
  ) =>
    mutation<{ agent: BackendAgent }>(
      "/agents",
      {
        method: "POST",
        body: JSON.stringify(input),
      },
      ["/agents"],
    ),
  previewAgentTemplate: (templateId: string, input: GuidedAgentInput) =>
    request<GuidedAgentPreview>(`/agent-templates/${encodeURIComponent(templateId)}/preview`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  createAgentFromTemplate: (templateId: string, input: GuidedAgentInput) =>
    mutation<{ agent: BackendAgent }>(
      `/agent-templates/${encodeURIComponent(templateId)}`,
      { method: "POST", body: JSON.stringify(input) },
      ["/agents"],
    ),
  nativeAppointments: (agentId: string) =>
    request<{ appointments: NativeAppointment[] }>(
      `/agents/${encodeURIComponent(agentId)}/appointments`,
    ),
  nativeWorkflowResults: (agentId: string) =>
    request<{ results: NativeWorkflowResult[] }>(
      `/agents/${encodeURIComponent(agentId)}/native-results`,
    ),
  agentFollowUps: (agentId: string) =>
    request<{ followUps: ScheduledFollowUp[] }>(
      `/agents/${encodeURIComponent(agentId)}/follow-ups`,
    ),
  createAgentFollowUp: (
    agentId: string,
    payload: {
      customerName: string;
      customerPhone: string;
      bookingDate?: string;
      bookingTime?: string;
      bookingAt?: string;
      serviceLabel?: string;
      providerName?: string;
      timezone?: string;
    },
  ) =>
    mutation<{ followUp: ScheduledFollowUp }>(
      `/agents/${encodeURIComponent(agentId)}/follow-ups`,
      { method: "POST", body: JSON.stringify(payload) },
    ),
  cancelAgentFollowUp: (agentId: string, followUpId: string) =>
    mutation<{ followUp: ScheduledFollowUp }>(
      `/agents/${encodeURIComponent(agentId)}/follow-ups/${encodeURIComponent(followUpId)}/cancel`,
      { method: "POST" },
    ),
  retryAgentFollowUp: (agentId: string, followUpId: string) =>
    mutation<{ followUp: ScheduledFollowUp }>(
      `/agents/${encodeURIComponent(agentId)}/follow-ups/${encodeURIComponent(followUpId)}/retry`,
      { method: "POST" },
    ),
  saveAgent: (agentId: string, changes: Partial<BackendAgent>) =>
    mutation<{ agent: BackendAgent; routingWarning: string }>(
      `/agents/${agentId}`,
      {
        method: "PUT",
        body: JSON.stringify(changes),
      },
      ["/agents"],
    ),
  knowledgeSources: (agentId: string) => {
    const path = `/agents/${agentId}/knowledge`;
    return cachedRequest<{
      sources: KnowledgeSource[];
      maximumSources: number;
    }>(path, 10_000);
  },
  knowledgeSource: (agentId: string, sourceId: string) =>
    request<{ source: KnowledgeSource }>(
      `/agents/${agentId}/knowledge/${sourceId}`,
    ),
  addKnowledgeText: (
    agentId: string,
    input: { name: string; content: string },
  ) =>
    mutation<{ source: KnowledgeSource }>(
      `/agents/${agentId}/knowledge/text`,
      {
        method: "POST",
        body: JSON.stringify(input),
      },
      ["/agents", "/knowledge", `/agents/${agentId}/knowledge`],
    ),
  addKnowledgeUrl: (agentId: string, input: { name?: string; url: string }) =>
    mutation<{ source: KnowledgeSource }>(
      `/agents/${agentId}/knowledge/url`,
      {
        method: "POST",
        body: JSON.stringify(input),
      },
      ["/agents", "/knowledge", `/agents/${agentId}/knowledge`],
    ),
  addKnowledgeFile: (agentId: string, file: File, name = "") => {
    const body = new FormData();
    body.set("file", file);
    if (name.trim()) body.set("name", name.trim());
    return mutation<{ source: KnowledgeSource }>(
      `/agents/${agentId}/knowledge/file`,
      {
        method: "POST",
        body,
      },
      ["/agents", "/knowledge", `/agents/${agentId}/knowledge`],
    );
  },
  updateKnowledgeSource: (
    agentId: string,
    sourceId: string,
    input: { name?: string; content?: string; status?: "ready" | "disabled" },
  ) =>
    mutation<{ source: KnowledgeSource }>(
      `/agents/${agentId}/knowledge/${sourceId}`,
      {
        method: "PUT",
        body: JSON.stringify(input),
      },
      ["/agents", "/knowledge", `/agents/${agentId}/knowledge`],
    ),
  reindexKnowledgeSource: (agentId: string, sourceId: string) =>
    mutation<{ source: KnowledgeSource }>(
      `/agents/${agentId}/knowledge/${sourceId}/reindex`,
      {
        method: "POST",
      },
      ["/agents", "/knowledge", `/agents/${agentId}/knowledge`],
    ),
  deleteKnowledgeSource: (agentId: string, sourceId: string) =>
    mutation<Record<string, never>>(
      `/agents/${agentId}/knowledge/${sourceId}`,
      {
        method: "DELETE",
      },
      ["/agents", "/knowledge", `/agents/${agentId}/knowledge`],
    ),
  testKnowledgeSearch: (agentId: string, query: string) =>
    request<{
      query: string;
      results: KnowledgeSearchResult[];
      context: string;
    }>(`/agents/${agentId}/knowledge/search`, {
      method: "POST",
      body: JSON.stringify({ query }),
    }),
  cloneAgent: (agentId: string) =>
    mutation<{ agent: BackendAgent }>(
      `/agents/${agentId}/clone`,
      { method: "POST" },
      ["/agents"],
    ),
  deleteAgent: (agentId: string) =>
    mutation<Record<string, never>>(
      `/agents/${agentId}`,
      { method: "DELETE" },
      ["/agents", "/phone-numbers"],
    ),
  testAgentTool: (
    agentId: string,
    input: {
      toolId?: string;
      tool?: AgentTool;
      args?: Record<string, unknown>;
    },
  ) =>
    request<{
      tool: { name: string; method: AgentTool["method"]; url: string };
      result: AgentToolRunResult;
    }>(`/agents/${agentId}/tools/test`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  voicePreview: async (input: VoicePreviewRequest) => {
    if (!getSession()) throw new Error("Sign in before previewing voices.");
    const response = await fetch(`${API_URL}/api/voice/voice-preview`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...getAuthHeaders(),
      },
      body: JSON.stringify(input),
    });
    if (!response.ok) {
      const data = (await response.json().catch(() => null)) as {
        message?: string;
      } | null;
      throw new Error(
        publicVoiceMessage(data?.message, "Could not play this voice preview."),
      );
    }
    return response.blob();
  },
  cloneVoice,
  registerSarvamVoice,
  webCallToken: (agentId: string) =>
    request<{
      callId: string;
      roomName: string;
      dispatchId: string;
      dispatch: AgentDispatchHealth;
      serverUrl: string;
      participantToken: string;
    }>("/web-call-token", {
      method: "POST",
      body: JSON.stringify({ agentId }),
    }),
  agentDispatchStatus: (input: { roomName: string; dispatchId?: string }) => {
    const query = new URLSearchParams({ roomName: input.roomName });
    if (input.dispatchId) query.set("dispatchId", input.dispatchId);
    return request<AgentDispatchHealth>(
      `/agent-dispatch-status?${query.toString()}`,
    );
  },
  agentRuntimeStream: (agentId: string) =>
    new EventSource(
      `${API_URL}/api/voice/agents/${encodeURIComponent(agentId)}/runtime/stream`,
      { withCredentials: true },
    ),
  outboundCall: (
    agentId: string,
    phoneNumber: string,
    options: {
      phoneNumberId?: string;
      metadata?: Record<string, string | number | boolean>;
    } = {},
  ) =>
    request<{
      callId: string;
      roomName: string;
      dispatchId: string;
      dispatch: AgentDispatchHealth;
      participantId: string;
    }>("/outbound-calls", {
      method: "POST",
      body: JSON.stringify({
        agentId,
        phoneNumber,
        ...(options.phoneNumberId
          ? { phoneNumberId: options.phoneNumberId }
          : {}),
        ...(options.metadata ? { metadata: options.metadata } : {}),
      }),
    }),
  campaigns: () =>
    cachedRequest<{ campaigns: BackendCampaign[] }>("/campaigns", 12_000),
  campaign: (campaignId: string) =>
    request<{ campaign: BackendCampaign }>(`/campaigns/${campaignId}`),
  campaignResults: (campaignId: string) =>
    request<{
      campaign: Pick<BackendCampaign, "_id" | "name" | "status" | "timezone" | "maxAttempts" | "retryGapSeconds"> & { scorecard: CampaignScorecard };
      summary: CampaignResultSummary;
      funnel: CampaignResultFunnel;
      timeline: CampaignResultTimelinePoint[];
      attemptBreakdown?: CampaignAttemptBreakdown[];
      failureReasons?: CampaignFailureReason[];
      leadStatusCounts?: CampaignLeadStatusCounts;
    }>(`/campaigns/${campaignId}/results`),
  campaignLeads: (
    campaignId: string,
    filters: {
      page?: number;
      limit?: number;
      search?: string;
      status?: string;
      outcome?: CampaignOutcome | "";
      callbackStatus?: CampaignCallbackStatus;
    } = {},
  ) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== "") query.set(key, String(value));
    }
    return request<{
      leads: CampaignLeadResult[];
      page: number;
      limit: number;
      total: number;
    }>(`/campaigns/${campaignId}/leads?${query.toString()}`);
  },
  campaignResultsCsv: async (
    campaignId: string,
    filters: { search?: string; outcome?: CampaignOutcome | ""; callbackStatus?: CampaignCallbackStatus } = {},
  ) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value) query.set(key, String(value));
    }
    const response = await fetch(
      `${API_URL}/api/voice/campaigns/${campaignId}/results.csv?${query.toString()}`,
      { credentials: "include", headers: getAuthHeaders() },
    );
    if (!response.ok) {
      const data = await response.json().catch(() => null) as { message?: string } | null;
      throw new Error(publicVoiceMessage(data?.message));
    }
    return response.blob();
  },
  reviewCampaignLeadOutcome: (
    campaignId: string,
    leadId: string,
    outcome: CampaignOutcome,
  ) =>
    request<{
      lead: Pick<CampaignLeadResult, "_id" | "outcome" | "outcomeEvidence">;
    }>(
      `/campaigns/${campaignId}/leads/${leadId}/outcome`,
      {
        method: "PATCH",
        body: JSON.stringify({ outcome }),
      },
    ),
  updateCampaignLeadFollowUp: (
    campaignId: string,
    leadId: string,
    input: { action: "cancel" | "reschedule"; scheduledFor?: string },
  ) => request<{ lead: CampaignLeadResult }>(`/campaigns/${campaignId}/leads/${leadId}/follow-up`, {
    method: "PATCH",
    body: JSON.stringify(input),
  }),
  updateCampaignScorecard: (campaignId: string, scorecard: CampaignScorecard) =>
    request<{ scorecard: CampaignScorecard }>(`/campaigns/${campaignId}/scorecard`, {
      method: "PUT",
      body: JSON.stringify(scorecard),
    }),
  reanalyzeCampaign: (campaignId: string, limit = 50) =>
    request<{ analyzed: number; failed: number; limited: boolean }>(`/campaigns/${campaignId}/reanalyze`, {
      method: "POST",
      body: JSON.stringify({ limit }),
    }),
  recordCampaignLeadConversion: (
    campaignId: string,
    leadId: string,
    input: {
      type: Exclude<CampaignConversionType, "">;
      status: "pending" | "verified" | "rejected" | "refunded";
      amount: number;
      currency: string;
      externalId: string;
      note?: string;
    },
  ) => request<{ event: { _id: string } }>(`/campaigns/${campaignId}/leads/${leadId}/conversions`, {
    method: "POST",
    body: JSON.stringify(input),
  }),
  createCampaign: (input: CreateCampaignInput) =>
    mutation<{ campaign: BackendCampaign }>(
      "/campaigns",
      {
        method: "POST",
        headers: { "Idempotency-Key": input.idempotencyKey },
        body: JSON.stringify(input),
      },
      ["/campaigns"],
    ),
  addCampaignLeads: (campaignId: string, leads: CampaignLeadInput[]) =>
    request<{
      inserted: number;
      duplicates: number;
      total: number;
      suppressed: number;
    }>(`/campaigns/${campaignId}/leads`, {
      method: "POST",
      body: JSON.stringify({ leads }),
    }),
  launchCampaign: (
    campaignId: string,
    input: { mode: "now" | "schedule"; scheduledAt?: string },
  ) =>
    mutation<{ campaign: BackendCampaign }>(
      `/campaigns/${campaignId}/launch`,
      {
        method: "POST",
        body: JSON.stringify(input),
      },
      ["/campaigns"],
    ),
  pauseCampaign: (campaignId: string) =>
    mutation<{ campaign: BackendCampaign }>(
      `/campaigns/${campaignId}/pause`,
      { method: "POST" },
      ["/campaigns"],
    ),
  resumeCampaign: (campaignId: string) =>
    mutation<{ campaign: BackendCampaign }>(
      `/campaigns/${campaignId}/resume`,
      { method: "POST" },
      ["/campaigns"],
    ),
  cancelCampaign: (campaignId: string) =>
    mutation<{
      campaign: BackendCampaign;
      cleanupPending?: boolean;
      message?: string;
    }>(`/campaigns/${campaignId}/cancel`, { method: "POST" }, ["/campaigns"]),
  phoneNumbers: () =>
    cachedRequest<{ numbers: BackendPhoneNumber[] }>("/phone-numbers", 15_000),
  createPhoneNumber: (input: PhoneNumberImportInput) =>
    mutation<{ number: BackendPhoneNumber }>(
      "/phone-numbers",
      {
        method: "POST",
        body: JSON.stringify(input),
      },
      ["/phone-numbers", "/agents"],
    ),
  assignPhoneNumberAgent: (phoneNumberId: string, agentId: string | null) =>
    mutation<{ number: BackendPhoneNumber; routingWarning: string }>(
      `/phone-numbers/${phoneNumberId}/agent`,
      {
        method: "PUT",
        body: JSON.stringify({ agentId }),
      },
      ["/phone-numbers", "/agents"],
    ),
  deletePhoneNumber: (phoneNumberId: string) =>
    mutation<{ deleted: boolean; routingWarning: string }>(
      `/phone-numbers/${phoneNumberId}`,
      { method: "DELETE" },
      ["/phone-numbers", "/agents"],
    ),
  vobizNumbers: () => request<VobizNumberList>("/vobiz/numbers"),
  vobizIntegration: () => request<VobizIntegration>("/integrations/vobiz"),
  connectVobiz: (authId: string, authToken: string) =>
    mutation<VobizIntegration>(
      "/integrations/vobiz",
      {
        method: "PUT",
        body: JSON.stringify({ authId, authToken }),
      },
      ["/config"],
    ),
  disconnectVobiz: () =>
    mutation<Record<string, never>>(
      "/integrations/vobiz",
      { method: "DELETE" },
      ["/config"],
    ),
  vobizInventory: (input: { country?: string; search?: string } = {}) => {
    const query = new URLSearchParams();
    if (input.country) query.set("country", input.country);
    if (input.search) query.set("search", input.search);
    return request<VobizNumberList>(`/vobiz/inventory?${query.toString()}`);
  },
  importPhoneNumber: (input: {
    agentId: string;
    phoneNumber: string;
    label: string;
    direction: BackendPhoneNumber["direction"];
    region: string;
  }) =>
    mutation<{ number: BackendPhoneNumber }>(
      "/phone-numbers/import",
      {
        method: "POST",
        body: JSON.stringify(input),
      },
      ["/phone-numbers", "/agents"],
    ),
  purchasePhoneNumber: (input: {
    agentId?: string;
    phoneNumber: string;
    label: string;
    direction: BackendPhoneNumber["direction"];
    currency?: string;
  }) =>
    mutation<{ number: BackendPhoneNumber }>(
      "/phone-numbers/purchase",
      {
        method: "POST",
        body: JSON.stringify(input),
      },
      ["/phone-numbers", "/agents"],
    ),
  syncPhoneNumbers: () =>
    mutation<{
      vobiz: VobizNumberList;
      routes: {
        total: number;
        repaired: number;
        needsSetup: number;
        errors: { number: string; message: string }[];
      };
    }>("/phone-numbers/sync", { method: "POST" }, [
      "/phone-numbers",
      "/agents",
      "/config",
    ]),
  calls: (
    input: {
      agentId?: string;
      status?: CallRecord["status"] | "voicemail" | "";
      direction?: CallRecord["direction"] | "";
      sentiment?: CallRecord["sentimentLabel"];
      search?: string;
      phoneNumber?: string;
      from?: string;
      to?: string;
      minDuration?: number;
      maxDuration?: number;
      page?: number;
      limit?: number;
      recent?: boolean;
    } = {},
  ) => {
    const query = new URLSearchParams();
    if (input.agentId) query.set("agentId", input.agentId);
    if (input.status) query.set("status", input.status);
    if (input.direction) query.set("direction", input.direction);
    if (input.sentiment) query.set("sentiment", input.sentiment);
    if (input.search) query.set("search", input.search);
    if (input.phoneNumber) query.set("phoneNumber", input.phoneNumber);
    if (input.from) query.set("from", input.from);
    if (input.to) query.set("to", input.to);
    if (input.minDuration) query.set("minDuration", String(input.minDuration));
    if (input.maxDuration) query.set("maxDuration", String(input.maxDuration));
    query.set("page", String(input.page ?? 1));
    query.set("limit", String(input.limit ?? 20));
    if (input.recent) query.set("view", "recent");
    const path = `/calls?${query.toString()}`;
    return cachedRequest<CallsResponse>(path, 15_000).then(
      sanitizeCallsResponse,
    );
  },
  call: (callId: string) =>
    request<{ call: CallRecord }>(`/calls/${callId}`).then((data) => ({
      ...data,
      call: sanitizeCallRecord(data.call),
    })),
  callRecordingBlob: async (callId: string) => {
    if (!getSession())
      throw new Error("Sign in before playing call recordings.");
    const response = await fetch(
      `${API_URL}/api/voice/calls/${encodeURIComponent(callId)}/recording-file`,
      {
        credentials: "include",
        headers: getAuthHeaders(),
      },
    );
    if (!response.ok) {
      const data = (await response.json().catch(() => null)) as {
        message?: string;
      } | null;
      throw new Error(
        publicVoiceMessage(data?.message, "Could not load the call recording."),
      );
    }
    return response.blob();
  },
  uploadWebCallRecording: async (
    callId: string,
    recording: Blob,
    durationMs: number,
  ) => {
    if (!getSession())
      throw new Error("Sign in before uploading call recordings.");
    const response = await fetch(
      `${API_URL}/api/voice/calls/${encodeURIComponent(callId)}/recording`,
      {
        method: "POST",
        credentials: "include",
        headers: {
          ...getAuthHeaders(),
          "Content-Type": recording.type || "application/octet-stream",
          "X-Recording-Duration-Ms": String(
            Math.max(0, Math.round(durationMs)),
          ),
        },
        body: recording,
      },
    );
    const data = (await response.json().catch(() => null)) as {
      call: CallRecord;
      message?: string;
    } | null;
    if (!response.ok)
      throw new Error(
        publicVoiceMessage(
          data?.message,
          "Could not upload the web call recording.",
        ),
      );
    if (!data?.call)
      throw new Error("Voice service returned an empty recording response.");
    return { ...data, call: sanitizeCallRecord(data.call) };
  },
  exportCallsCsv: async () => {
    if (!getSession()) throw new Error("Sign in before exporting calls.");
    const response = await fetch(`${API_URL}/api/voice/calls/export.csv`, {
      credentials: "include",
      headers: getAuthHeaders(),
    });
    if (!response.ok) throw new Error("Could not export call records.");
    return response.blob();
  },
  analytics: (input: { days?: number; agentId?: string } = {}) => {
    const query = new URLSearchParams();
    query.set("days", String(input.days ?? 30));
    if (input.agentId) query.set("agentId", input.agentId);
    return cachedRequest<AnalyticsOverview>(
      `/analytics/overview?${query.toString()}`,
      30_000,
    );
  },
  leadAnalyzer: (input: {
    agentId?: string;
    channel?: LeadAnalyzerChannel;
    temperature?: string;
    search?: string;
    page?: number;
    limit?: number;
  } = {}) => {
    const query = new URLSearchParams();
    if (input.agentId) query.set("agentId", input.agentId);
    if (input.channel) query.set("channel", input.channel);
    if (input.temperature) query.set("temperature", input.temperature);
    if (input.search) query.set("search", input.search);
    if (input.page) query.set("page", String(input.page));
    if (input.limit) query.set("limit", String(input.limit));
    return cachedRequest<LeadAnalyzerResponse>(
      `/lead-analyzer?${query.toString()}`,
      15_000,
      ["/lead-analyzer", "/agents"],
    );
  },
  updateLeadAnalyzerStatus: (enabled: boolean) =>
    mutation<{ ok: boolean; analyzerEnabled: boolean }>(
      "/lead-analyzer/status",
      {
        method: "PUT",
        body: JSON.stringify({ enabled }),
      },
      ["/lead-analyzer", "/agents"],
    ),
  updateLeadAnalyzerPrompt: (input: {
    agentId: string;
    channel?: LeadAnalyzerChannel;
    systemPrompt: string;
    enabled?: boolean;
  }) =>
    mutation<{ agent: LeadAnalyzerAgent }>(
      "/lead-analyzer/prompt",
      {
        method: "PUT",
        body: JSON.stringify(input),
      },
      ["/lead-analyzer", "/agents"],
    ),
  runLeadAnalyzer: (input: {
    agentId: string;
    channel?: LeadAnalyzerChannel;
    systemPrompt?: string;
    reanalyzeAll?: boolean;
    callId?: string;
    limit?: number;
  }) =>
    mutation<{
      agentId: string;
      analyzedCount: number;
      failedCount: number;
      totalMatched: number;
    }>(
      "/lead-analyzer/analyze",
      {
        method: "POST",
        body: JSON.stringify(input),
      },
      ["/lead-analyzer", "/agents"],
    ),
};
