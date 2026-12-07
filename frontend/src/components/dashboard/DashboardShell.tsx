"use client";

import { availableModelIds } from "@/config/shutdownModels";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { announceDashboardNavigation } from "@/components/dashboard/DashboardNavigationFeedback";
import { DashboardPageHeader } from "@/components/dashboard/DashboardPageHeader";
import { ElevenLabsVoiceClonePanel } from "@/components/dashboard/ElevenLabsVoiceClonePanel";
import { SarvamVoiceClonePanel } from "@/components/dashboard/SarvamVoiceClonePanel";
import { NativeAppointmentsPanel } from "@/components/dashboard/NativeAppointmentsPanel";
import {
  DashboardSidebar,
  getDashboardSidebarInitialState,
} from "@/components/dashboard/DashboardSidebar";
import {
  getServerSession,
  getSession,
  logoutSession,
  subscribeToSession,
} from "@/lib/auth";
import {
  publicVoiceMessage,
  voiceApi,
  type AgentAnalysisPlan,
  type AgentBehavior,
  type AgentBusinessHours,
  type AgentCallSettings,
  type AgentRuntimeSnapshot,
  type AgentTool,
  type AgentToolParameter,
  type AgentWidget,
  type BackendAgent,
  type BusinessHoursDay,
  type CallRecord,
  type FirstMessageMode,
  type KnowledgeDocument,
  type ModelCatalog,
  type ModelProvider,
  type PipelineMode,
  type PipelineProvider,
  type PricingGuide,
  type RealtimeProvider,
  type SttProvider,
  type VoiceLanguageOption,
  type VoicePreviewRequest,
  type VoiceProfile,
} from "@/lib/voice";

type AgentStatus = "Live" | "Draft" | "Paused";
type AgentTab = "builder" | "behavior" | "tools" | "calls" | "widget";
type StackConfig = "llm" | "stt" | "voice";

const TestCallPanel = dynamic(
  () =>
    import("@/components/dashboard/TestCallPanel").then(
      (module) => module.TestCallPanel,
    ),
  { ssr: false },
);

type VoiceAgent = {
  id: string;
  name: string;
  team: string;
  status: AgentStatus;
  phone: string;
  language: string;
  multilingualEnabled: boolean;
  languageSwitchingEnabled: boolean;
  supportedLanguages: string[];
  voice: string;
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
  interruptionSensitivity: BackendAgent["interruptionSensitivity"];
  backgroundNoise: BackendAgent["backgroundNoise"];
  callbackEmail: string;
  businessHoursEnabled: boolean;
  businessHours: AgentBusinessHours;
  calls: number;
  success: string;
  prompt: string;
  firstMessage: string;
  guidedSetup?: BackendAgent["guidedSetup"];
  nativeAppointments?: BackendAgent["nativeAppointments"];
  firstMessageMode: FirstMessageMode;
  behavior: AgentBehavior;
  callSettings: AgentCallSettings;
  tools: AgentTool[];
  knowledgeDocuments: KnowledgeDocument[];
  knowledgeSourceCount: number;
  dynamicVariables: string[];
  prefetchWebhook: string;
  endOfCallWebhook: string;
  googleCalendar: BackendAgent["googleCalendar"];
  googleSheets: BackendAgent["googleSheets"];
  analysisPlan: AgentAnalysisPlan;
  widget: AgentWidget;
  version: number;
};

type DashboardVoiceConfig = {
  configured: boolean;
  agentName: string;
  pricing: PricingGuide;
  modelCatalogReady: boolean;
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

const defaultBehavior: AgentBehavior = {
  interruptions: true,
  userStartsFirst: false,
  autoFillResponses: true,
  agentCanTerminate: true,
  voicemailHandling: true,
  voicemailAction: "hangup",
  dtmfDial: false,
  dtmfSequence: "",
  endpointingMode: "fast",
  responseDelayMs: 0,
  maxCallDurationSeconds: 1200,
  maxIdleSeconds: 60,
  transferPhone: "",
  transferMessage: "Please hold while I transfer your call.",
  timezone: "UTC",
  voicemailMessage:
    "Sorry we missed you. Please leave a message after the tone.",
};

const defaultCallSettings: AgentCallSettings = {
  recordingEnabled: false,
  doNotCallDetection: true,
  sessionContinuation: true,
  memoryEnabled: true,
};

const defaultWidget: AgentWidget = {
  enabled: false,
  publicKey: "",
  allowedDomains: [],
  theme: "auto",
  position: "bottom-right",
  buttonText: "Talk to us",
  accentColor: "#171717",
};

const defaultBusinessHours: AgentBusinessHours = {
  timezone: "UTC",
  schedule: [
    { day: "sun", enabled: false, start: "09:00", end: "17:00" },
    { day: "mon", enabled: true, start: "09:00", end: "17:00" },
    { day: "tue", enabled: true, start: "09:00", end: "17:00" },
    { day: "wed", enabled: true, start: "09:00", end: "17:00" },
    { day: "thu", enabled: true, start: "09:00", end: "17:00" },
    { day: "fri", enabled: true, start: "09:00", end: "17:00" },
    { day: "sat", enabled: false, start: "09:00", end: "17:00" },
  ],
};

const businessDayLabels: Record<BusinessHoursDay["day"], string> = {
  sun: "Sun",
  mon: "Mon",
  tue: "Tue",
  wed: "Wed",
  thu: "Thu",
  fri: "Fri",
  sat: "Sat",
};

const agents: VoiceAgent[] = [
  {
    id: "loading",
    name: "Loading agent",
    team: "Voice team",
    status: "Draft",
    phone: "Not assigned",
    language: "English",
    multilingualEnabled: false,
    languageSwitchingEnabled: false,
    supportedLanguages: ["English"],
    voice: "Puck",
    pipelineMode: "realtime",
    realtimeProvider: "gemini",
    realtimeModel: "gemini-3.1-flash-live-preview",
    llmProvider: "openai",
    llmModel: "gpt-4.1-mini",
    sttProvider: "openai",
    sttModel: "gpt-4o-mini-transcribe",
    ttsProvider: "openai",
    ttsModel: "gpt-4o-mini-tts",
    temperature: 0.35,
    maxConcurrentCalls: 5,
    voiceSpeed: 1,
    voicePitch: 0,
    interruptionSensitivity: "medium",
    backgroundNoise: "none",
    callbackEmail: "",
    businessHoursEnabled: false,
    businessHours: defaultBusinessHours,
    calls: 0,
    success: "-",
    prompt: "",
    firstMessage: "",
    firstMessageMode: "assistant-speaks-first",
    behavior: defaultBehavior,
    callSettings: defaultCallSettings,
    tools: [],
    knowledgeDocuments: [],
    knowledgeSourceCount: 0,
    dynamicVariables: ["FromPhone", "ToPhone"],
    prefetchWebhook: "",
    endOfCallWebhook: "",
    googleCalendar: {
      enabled: false,
      calendarId: "",
      calendarName: "",
      timezone: "Asia/Kolkata",
      appointmentDurationMinutes: 30,
    },
    googleSheets: {
      enabled: false,
      spreadsheetId: "",
      spreadsheetName: "",
      sheetName: "Sheet1",
    },
    analysisPlan: { enabled: true, fields: [] },
    widget: defaultWidget,
    version: 1,
  },
];

const fallbackLanguageCatalog: VoiceLanguageOption[] = [
  {
    value: "Multilingual",
    label: "Auto detect",
    code: "unknown",
    sarvamStt: true,
    sarvamTts: false,
  },
  {
    value: "English",
    label: "English (India)",
    code: "en-IN",
    sarvamStt: true,
    sarvamTts: true,
  },
  {
    value: "English US",
    label: "English (US)",
    code: "en-US",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "English UK",
    label: "English (UK)",
    code: "en-GB",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "English Australia",
    label: "English (Australia)",
    code: "en-AU",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Hindi",
    label: "Hindi",
    code: "hi-IN",
    sarvamStt: true,
    sarvamTts: true,
  },
  {
    value: "Bengali",
    label: "Bengali",
    code: "bn-IN",
    sarvamStt: true,
    sarvamTts: true,
  },
  {
    value: "Tamil",
    label: "Tamil",
    code: "ta-IN",
    sarvamStt: true,
    sarvamTts: true,
  },
  {
    value: "Telugu",
    label: "Telugu",
    code: "te-IN",
    sarvamStt: true,
    sarvamTts: true,
  },
  {
    value: "Kannada",
    label: "Kannada",
    code: "kn-IN",
    sarvamStt: true,
    sarvamTts: true,
  },
  {
    value: "Malayalam",
    label: "Malayalam",
    code: "ml-IN",
    sarvamStt: true,
    sarvamTts: true,
  },
  {
    value: "Marathi",
    label: "Marathi",
    code: "mr-IN",
    sarvamStt: true,
    sarvamTts: true,
  },
  {
    value: "Gujarati",
    label: "Gujarati",
    code: "gu-IN",
    sarvamStt: true,
    sarvamTts: true,
  },
  {
    value: "Punjabi",
    label: "Punjabi",
    code: "pa-IN",
    sarvamStt: true,
    sarvamTts: true,
  },
  {
    value: "Odia",
    label: "Odia",
    code: "od-IN",
    sarvamStt: true,
    sarvamTts: true,
  },
  {
    value: "Assamese",
    label: "Assamese",
    code: "as-IN",
    sarvamStt: true,
    sarvamTts: false,
  },
  {
    value: "Urdu",
    label: "Urdu",
    code: "ur-IN",
    sarvamStt: true,
    sarvamTts: false,
  },
  {
    value: "Nepali",
    label: "Nepali",
    code: "ne-IN",
    sarvamStt: true,
    sarvamTts: false,
  },
  {
    value: "Konkani",
    label: "Konkani",
    code: "kok-IN",
    sarvamStt: true,
    sarvamTts: false,
  },
  {
    value: "Kashmiri",
    label: "Kashmiri",
    code: "ks-IN",
    sarvamStt: true,
    sarvamTts: false,
  },
  {
    value: "Sindhi",
    label: "Sindhi",
    code: "sd-IN",
    sarvamStt: true,
    sarvamTts: false,
  },
  {
    value: "Sanskrit",
    label: "Sanskrit",
    code: "sa-IN",
    sarvamStt: true,
    sarvamTts: false,
  },
  {
    value: "Santali",
    label: "Santali",
    code: "sat-IN",
    sarvamStt: true,
    sarvamTts: false,
  },
  {
    value: "Manipuri",
    label: "Manipuri",
    code: "mni-IN",
    sarvamStt: true,
    sarvamTts: false,
  },
  {
    value: "Bodo",
    label: "Bodo",
    code: "brx-IN",
    sarvamStt: true,
    sarvamTts: false,
  },
  {
    value: "Maithili",
    label: "Maithili",
    code: "mai-IN",
    sarvamStt: true,
    sarvamTts: false,
  },
  {
    value: "Dogri",
    label: "Dogri",
    code: "doi-IN",
    sarvamStt: true,
    sarvamTts: false,
  },
  {
    value: "Spanish",
    label: "Spanish",
    code: "es-ES",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "French",
    label: "French",
    code: "fr-FR",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "German",
    label: "German",
    code: "de-DE",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Italian",
    label: "Italian",
    code: "it-IT",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Portuguese Brazil",
    label: "Portuguese (Brazil)",
    code: "pt-BR",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Portuguese Portugal",
    label: "Portuguese (Portugal)",
    code: "pt-PT",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Dutch",
    label: "Dutch",
    code: "nl-NL",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Arabic",
    label: "Arabic",
    code: "ar-SA",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Chinese Mandarin",
    label: "Chinese (Mandarin)",
    code: "zh-CN",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Japanese",
    label: "Japanese",
    code: "ja-JP",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Korean",
    label: "Korean",
    code: "ko-KR",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Russian",
    label: "Russian",
    code: "ru-RU",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Turkish",
    label: "Turkish",
    code: "tr-TR",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Indonesian",
    label: "Indonesian",
    code: "id-ID",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Malay",
    label: "Malay",
    code: "ms-MY",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Thai",
    label: "Thai",
    code: "th-TH",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Vietnamese",
    label: "Vietnamese",
    code: "vi-VN",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Filipino",
    label: "Filipino",
    code: "fil-PH",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Polish",
    label: "Polish",
    code: "pl-PL",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Ukrainian",
    label: "Ukrainian",
    code: "uk-UA",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Romanian",
    label: "Romanian",
    code: "ro-RO",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Greek",
    label: "Greek",
    code: "el-GR",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Hebrew",
    label: "Hebrew",
    code: "he-IL",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Swedish",
    label: "Swedish",
    code: "sv-SE",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Norwegian",
    label: "Norwegian",
    code: "nb-NO",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Danish",
    label: "Danish",
    code: "da-DK",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Finnish",
    label: "Finnish",
    code: "fi-FI",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Czech",
    label: "Czech",
    code: "cs-CZ",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Hungarian",
    label: "Hungarian",
    code: "hu-HU",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Swahili",
    label: "Swahili",
    code: "sw-KE",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Khmer",
    label: "Khmer",
    code: "km-KH",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Lao",
    label: "Lao",
    code: "lo-LA",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Burmese",
    label: "Burmese",
    code: "my-MM",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Cantonese",
    label: "Cantonese",
    code: "yue-HK",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Mongolian",
    label: "Mongolian",
    code: "mn-MN",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Kurdish",
    label: "Kurdish",
    code: "ku-IQ",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Kazakh",
    label: "Kazakh",
    code: "kk-KZ",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Uzbek",
    label: "Uzbek",
    code: "uz-UZ",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Kyrgyz",
    label: "Kyrgyz",
    code: "ky-KG",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Georgian",
    label: "Georgian",
    code: "ka-GE",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Tajik",
    label: "Tajik",
    code: "tg-TJ",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Turkmen",
    label: "Turkmen",
    code: "tk-TM",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Armenian",
    label: "Armenian",
    code: "hy-AM",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Guarani",
    label: "Guaraní",
    code: "gn-PY",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Quechua",
    label: "Quechua",
    code: "qu-PE",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Aymara",
    label: "Aymara",
    code: "ay-BO",
    sarvamStt: false,
    sarvamTts: false,
  },
  {
    value: "Sranan Tongo",
    label: "Sranan Tongo",
    code: "srn-SR",
    sarvamStt: false,
    sarvamTts: false,
  },
];

const cartesiaTtsLanguageCodes = new Set([
  "ar", "bg", "bn", "cs", "da", "de", "el", "en", "es", "fi", "fr", "gu",
  "he", "hi", "hr", "hu", "id", "it", "ja", "ka", "kn", "ko", "ml", "mr",
  "ms", "nl", "no", "or", "pa", "pl", "pt", "ro", "ru", "sk", "sv", "ta",
  "te", "th", "tl", "tr", "uk", "ur", "vi", "zh",
]);
const cartesiaBaseLanguageCode = (code: string) => {
  const base = code.split("-")[0]?.toLowerCase() ?? "";
  if (base === "od") return "or";
  if (base === "fil") return "tl";
  if (base === "nb") return "no";
  return base;
};
const fallbackCartesiaTtsLanguages = fallbackLanguageCatalog.filter(
  (language) =>
    language.code !== "unknown" &&
    cartesiaTtsLanguageCodes.has(cartesiaBaseLanguageCode(language.code)),
);
const fallbackCartesiaEnglishLanguages = fallbackLanguageCatalog.filter(
  (language) => cartesiaBaseLanguageCode(language.code) === "en",
);
const fallbackCartesiaVoices = [
  "db6b0ed5-d5d3-463d-ae85-518a07d3c2b4",
  "47c38ca4-5f35-497b-b1a3-415245fb35e1",
  "9626c31c-bec5-4cca-baa8-f8ba9e84c8bc",
  "62ae83ad-4f6a-430b-af41-a9bede9286ca",
  "ef191366-f52f-447a-a398-ed8c0f2943a1",
];
const fallbackCartesiaVoiceProfiles: VoiceProfile[] = [
  {
    value: fallbackCartesiaVoices[0],
    label: "Skylar",
    gender: "female",
    model: "sonic-3.6",
    useCase: "Conversational agents",
    tone: "warm and natural",
    languageCodes: ["en-US"],
  },
  {
    value: fallbackCartesiaVoices[1],
    label: "Daniel",
    gender: "male",
    model: "sonic-3.6",
    useCase: "Sales and support",
    tone: "clear and confident",
    languageCodes: ["en-US"],
  },
  {
    value: fallbackCartesiaVoices[2],
    label: "Jacqueline",
    gender: "female",
    model: "sonic-3.6",
    useCase: "Customer care",
    tone: "professional and friendly",
    languageCodes: ["en-US"],
  },
  {
    value: fallbackCartesiaVoices[3],
    label: "Gemma",
    gender: "female",
    model: "sonic-3.6",
    useCase: "Conversational agents",
    tone: "natural British English",
    languageCodes: ["en-GB"],
  },
  {
    value: fallbackCartesiaVoices[4],
    label: "Archie",
    gender: "male",
    model: "sonic-3.6",
    useCase: "Sales and support",
    tone: "confident British English",
    languageCodes: ["en-GB"],
  },
];

const fallbackDeepgramVoices = [
  "aura-2-thalia-en",
  "aura-2-asteria-en",
  "aura-2-luna-en",
  "aura-2-orion-en",
  "aura-2-arcas-en",
  "aura-2-aurora-en",
  "aura-asteria-en",
  "aura-luna-en",
  "aura-orion-en",
];

const fallbackDeepgramVoiceProfiles: VoiceProfile[] = [
  {
    value: "aura-2-thalia-en",
    label: "Thalia (Aura-2)",
    gender: "female",
    model: "aura-2",
    useCase: "Conversational agents",
    tone: "clear and friendly",
    languageCodes: ["en-US"],
  },
  {
    value: "aura-2-asteria-en",
    label: "Asteria (Aura-2)",
    gender: "female",
    model: "aura-2",
    useCase: "Customer support",
    tone: "warm and natural",
    languageCodes: ["en-US"],
  },
  {
    value: "aura-2-luna-en",
    label: "Luna (Aura-2)",
    gender: "female",
    model: "aura-2",
    useCase: "Virtual assistants",
    tone: "calm and pleasant",
    languageCodes: ["en-US"],
  },
  {
    value: "aura-2-orion-en",
    label: "Orion (Aura-2)",
    gender: "male",
    model: "aura-2",
    useCase: "Sales and outreach",
    tone: "confident and engaging",
    languageCodes: ["en-US"],
  },
  {
    value: "aura-2-arcas-en",
    label: "Arcas (Aura-2)",
    gender: "male",
    model: "aura-2",
    useCase: "Technical assistance",
    tone: "authoritative and deep",
    languageCodes: ["en-US"],
  },
  {
    value: "aura-asteria-en",
    label: "Asteria (Aura)",
    gender: "female",
    model: "aura-1",
    useCase: "Customer care",
    tone: "conversational",
    languageCodes: ["en-US"],
  },
  {
    value: "aura-orion-en",
    label: "Orion (Aura)",
    gender: "male",
    model: "aura-1",
    useCase: "Sales calls",
    tone: "clear and professional",
    languageCodes: ["en-US"],
  },
];

const fallbackAzureVoices = [
  "en-US-JennyNeural",
  "en-US-GuyNeural",
  "en-US-AriaNeural",
  "en-US-DavisNeural",
  "en-IN-NeerjaNeural",
  "en-IN-PrabhatNeural",
  "hi-IN-SwaraNeural",
  "hi-IN-MadhurNeural",
  "en-GB-SoniaNeural",
  "en-GB-RyanNeural",
  "es-ES-ElviraNeural",
  "fr-FR-DeniseNeural",
  "de-DE-KatjaNeural",
  "ar-SA-ZariyahNeural",
];

const fallbackAzureVoiceProfiles: VoiceProfile[] = [
  {
    value: "en-US-JennyNeural",
    label: "Jenny (en-US)",
    gender: "female",
    model: "azure-neural",
    useCase: "Conversational & support",
    tone: "warm and friendly",
    languageCodes: ["en-US"],
  },
  {
    value: "en-US-GuyNeural",
    label: "Guy (en-US)",
    gender: "male",
    model: "azure-neural",
    useCase: "Professional assistance",
    tone: "natural and confident",
    languageCodes: ["en-US"],
  },
  {
    value: "en-US-AriaNeural",
    label: "Aria (en-US)",
    gender: "female",
    model: "azure-neural",
    useCase: "Dynamic conversation",
    tone: "versatile and expressive",
    languageCodes: ["en-US"],
  },
  {
    value: "en-US-DavisNeural",
    label: "Davis (en-US)",
    gender: "male",
    model: "azure-neural",
    useCase: "Customer service",
    tone: "calm and reassuring",
    languageCodes: ["en-US"],
  },
  {
    value: "en-IN-NeerjaNeural",
    label: "Neerja (en-IN)",
    gender: "female",
    model: "azure-neural",
    useCase: "Indian English calling",
    tone: "natural Indian English",
    languageCodes: ["en-IN"],
  },
  {
    value: "en-IN-PrabhatNeural",
    label: "Prabhat (en-IN)",
    gender: "male",
    model: "azure-neural",
    useCase: "Indian English calling",
    tone: "clear Indian English",
    languageCodes: ["en-IN"],
  },
  {
    value: "hi-IN-SwaraNeural",
    label: "Swara (hi-IN)",
    gender: "female",
    model: "azure-neural",
    useCase: "Hindi conversation",
    tone: "expressive Hindi",
    languageCodes: ["hi-IN", "hi"],
  },
  {
    value: "hi-IN-MadhurNeural",
    label: "Madhur (hi-IN)",
    gender: "male",
    model: "azure-neural",
    useCase: "Hindi assistance",
    tone: "professional Hindi",
    languageCodes: ["hi-IN", "hi"],
  },
  {
    value: "en-GB-SoniaNeural",
    label: "Sonia (en-GB)",
    gender: "female",
    model: "azure-neural",
    useCase: "British English",
    tone: "natural British",
    languageCodes: ["en-GB"],
  },
  {
    value: "en-GB-RyanNeural",
    label: "Ryan (en-GB)",
    gender: "male",
    model: "azure-neural",
    useCase: "British English",
    tone: "professional British",
    languageCodes: ["en-GB"],
  },
  {
    value: "es-ES-ElviraNeural",
    label: "Elvira (es-ES)",
    gender: "female",
    model: "azure-neural",
    useCase: "Spanish conversation",
    tone: "warm and natural Spanish",
    languageCodes: ["es-ES", "es"],
  },
  {
    value: "fr-FR-DeniseNeural",
    label: "Denise (fr-FR)",
    gender: "female",
    model: "azure-neural",
    useCase: "French conversation",
    tone: "natural French",
    languageCodes: ["fr-FR", "fr"],
  },
  {
    value: "de-DE-KatjaNeural",
    label: "Katja (de-DE)",
    gender: "female",
    model: "azure-neural",
    useCase: "German conversation",
    tone: "clear German",
    languageCodes: ["de-DE", "de"],
  },
  {
    value: "ar-SA-ZariyahNeural",
    label: "Zariyah (ar-SA)",
    gender: "female",
    model: "azure-neural",
    useCase: "Arabic conversation",
    tone: "natural Arabic",
    languageCodes: ["ar-SA", "ar"],
  },
];

const fallbackMurfVoices = [
  "en-US-gordon",
  "en-US-natalie",
  "en-US-alina",
  "en-US-daniel",
  "en-US-miles",
  "en-US-luna",
  "en-UK-hazel",
  "en-UK-hugo",
  "en-IN-isha",
  "en-IN-samar",
  "en-IN-arohi",
  "en-IN-nikhil",
  "hi-IN-khyati",
  "hi-IN-chirag",
  "es-ES-elvira",
  "fr-FR-justine",
  "de-DE-lara",
];

const fallbackMurfVoiceProfiles: VoiceProfile[] = [
  {
    value: "en-US-gordon",
    label: "Gordon (M) · en-US",
    gender: "male",
    model: "falcon-2.1",
    useCase: "Real-time conversational agent",
    tone: "natural and crisp",
    languageCodes: ["en-US", "en"],
  },
  {
    value: "en-US-natalie",
    label: "Natalie (F) · en-US",
    gender: "female",
    model: "falcon-2.1",
    useCase: "Customer support & booking",
    tone: "warm and conversational",
    languageCodes: ["en-US", "en"],
  },
  {
    value: "en-US-alina",
    label: "Alina (F) · en-US",
    gender: "female",
    model: "falcon-2.1",
    useCase: "Concierge & front desk",
    tone: "friendly and clear",
    languageCodes: ["en-US", "en"],
  },
  {
    value: "en-US-daniel",
    label: "Daniel (M) · en-US",
    gender: "male",
    model: "falcon-2.1",
    useCase: "Sales & advisory calls",
    tone: "confident and authoritative",
    languageCodes: ["en-US", "en"],
  },
  {
    value: "en-US-miles",
    label: "Miles (M) · en-US",
    gender: "male",
    model: "falcon-2.1",
    useCase: "Casual outreach",
    tone: "relaxed and engaging",
    languageCodes: ["en-US", "en"],
  },
  {
    value: "en-US-luna",
    label: "Luna (F) · en-US",
    gender: "female",
    model: "falcon-2.1",
    useCase: "Healthcare & intake",
    tone: "calm and empathetic",
    languageCodes: ["en-US", "en"],
  },
  {
    value: "en-UK-hazel",
    label: "Hazel (F) · en-GB",
    gender: "female",
    model: "falcon-2.1",
    useCase: "UK reception & advisory",
    tone: "articulate British",
    languageCodes: ["en-GB", "en"],
  },
  {
    value: "en-UK-hugo",
    label: "Hugo (M) · en-GB",
    gender: "male",
    model: "falcon-2.1",
    useCase: "UK customer service",
    tone: "polished British",
    languageCodes: ["en-GB", "en"],
  },
  {
    value: "en-IN-isha",
    label: "Isha (F) · en-IN",
    gender: "female",
    model: "falcon-2.1",
    useCase: "Indian English & Hindi calls",
    tone: "warm Indian conversational",
    languageCodes: ["en-IN", "hi-IN"],
  },
  {
    value: "en-IN-samar",
    label: "Samar (M) · en-IN",
    gender: "male",
    model: "falcon-2.1",
    useCase: "Indian sales & support",
    tone: "clear and professional",
    languageCodes: ["en-IN", "hi-IN"],
  },
  {
    value: "en-IN-arohi",
    label: "Arohi (F) · en-IN",
    gender: "female",
    model: "falcon-2.1",
    useCase: "Bilingual support",
    tone: "expressive and natural",
    languageCodes: ["en-IN", "hi-IN"],
  },
  {
    value: "en-IN-nikhil",
    label: "Nikhil (M) · en-IN",
    gender: "male",
    model: "falcon-2.1",
    useCase: "Operations & callbacks",
    tone: "steady and helpful",
    languageCodes: ["en-IN", "hi-IN"],
  },
  {
    value: "hi-IN-khyati",
    label: "Khyati (F) · hi-IN",
    gender: "female",
    model: "falcon-2.1",
    useCase: "Hindi customer care",
    tone: "natural Hindi",
    languageCodes: ["hi-IN", "en-IN"],
  },
  {
    value: "hi-IN-chirag",
    label: "Chirag (M) · hi-IN",
    gender: "male",
    model: "falcon-2.1",
    useCase: "Hindi sales & assistance",
    tone: "confident Hindi",
    languageCodes: ["hi-IN", "en-IN"],
  },
  {
    value: "es-ES-elvira",
    label: "Elvira (F) · es-ES",
    gender: "female",
    model: "falcon-2.1",
    useCase: "Spanish customer care",
    tone: "warm Spanish",
    languageCodes: ["es-ES", "es"],
  },
  {
    value: "fr-FR-justine",
    label: "Justine (F) · fr-FR",
    gender: "female",
    model: "falcon-2.1",
    useCase: "French conversation",
    tone: "natural French",
    languageCodes: ["fr-FR", "fr"],
  },
  {
    value: "de-DE-lara",
    label: "Lara (F) · de-DE",
    gender: "female",
    model: "falcon-2.1",
    useCase: "German conversation",
    tone: "clear German",
    languageCodes: ["de-DE", "de"],
  },
];

const elevenLabsV25LanguageCodes = new Set([
  "en",
  "hi",
  "ta",
  "es",
  "fr",
  "pt",
  "ar",
  "zh",
  "id",
  "ms",
  "nl",
  "ru",
  "vi",
]);
const elevenLabsV3LanguageCodes = new Set([
  "en",
  "as",
  "bn",
  "gu",
  "hi",
  "kn",
  "ml",
  "mr",
  "ne",
  "pa",
  "sd",
  "ta",
  "te",
  "ur",
  "es",
  "fr",
  "pt",
  "ar",
  "zh",
  "id",
  "ha",
  "hy",
  "ka",
  "kk",
  "ky",
  "ms",
  "nl",
  "ru",
  "sw",
  "vi",
]);
const fallbackElevenLabsV25Languages = fallbackLanguageCatalog.filter(
  (language) =>
    elevenLabsV25LanguageCodes.has(language.code.split("-")[0]?.toLowerCase()),
);
const fallbackElevenLabsV3Languages = fallbackLanguageCatalog.filter(
  (language) =>
    elevenLabsV3LanguageCodes.has(language.code.split("-")[0]?.toLowerCase()),
);
const fallbackElevenLabsLanguagesByModel = {
  eleven_flash_v2_5: fallbackElevenLabsV25Languages,
  eleven_flash_v2: fallbackLanguageCatalog.filter(
    (language) => language.code.split("-")[0]?.toLowerCase() === "en",
  ),
  eleven_turbo_v2_5: fallbackElevenLabsV25Languages,
  eleven_turbo_v2: fallbackLanguageCatalog.filter(
    (language) => language.code.split("-")[0]?.toLowerCase() === "en",
  ),
  eleven_multilingual_v2: fallbackElevenLabsV25Languages,
  eleven_v3_conversational: fallbackElevenLabsV3Languages,
  eleven_v3: fallbackElevenLabsV3Languages,
};

const fallbackSarvamV3Voices = [
  "shubh",
  "aditya",
  "ritu",
  "priya",
  "neha",
  "rahul",
  "pooja",
  "rohan",
  "simran",
  "kavya",
  "amit",
  "dev",
  "ishita",
  "shreya",
  "ratan",
  "varun",
  "manan",
  "sumit",
  "roopa",
  "kabir",
  "aayan",
  "ashutosh",
  "advait",
  "anand",
  "tanya",
  "tarun",
  "sunny",
  "mani",
  "gokul",
  "vijay",
  "shruti",
  "suhani",
  "mohit",
  "kavitha",
  "rehan",
  "soham",
  "rupali",
];

const fallbackSarvamV4Voices = [
  "shubh_en_narration",
  "shubh_hi_customer",
  "shubh_enhi_companion",
  "simran_en_conversation",
  "simran_hi_conversation",
  "ishita_en_customer",
  "ishita_hi_customer",
  "amit_hi_conversational",
  "aditya_hi_conversational",
  "aparna_en_companion",
  "aparna_hi_customer",
  "ashutosh_hi_conversational",
  "dev_en_conversational",
  "kabir_hi_conversational",
  "kavya_hi_conversational",
  "neha_en_customer",
  "priya_hi_recovery",
  "rahul_hi_conversational",
  "ratan_hi_customer_expressive",
  "ritu_en_customer",
  "ritu_hi_customer",
  "rohan_en_recovery",
  "roopa_en_conversational",
  "roopa_hi_conversational",
  "sanchita_en_companion",
  "sanchita_hi_assistant",
  "sunny_en_social",
  "sunny_hi_ads",
  "tarun_hi_conversational",
  "amelia_en_conversational",
  "sophia_en_conversational",
];

const fallbackSarvamV2Voices = [
  "anushka",
  "manisha",
  "vidya",
  "arya",
  "abhilash",
  "karun",
  "hitesh",
];

const fallbackSarvamVoices = [
  ...fallbackSarvamV4Voices,
  ...fallbackSarvamV3Voices,
  ...fallbackSarvamV2Voices,
];

function fallbackSarvamVoiceProfile(
  value: string,
  label: string,
  gender: "male" | "female",
  model: "bulbul:v2" | "bulbul:v3" | "bulbul:v4",
  meta: {
    languageCodes?: readonly string[];
    useCase: string;
    tone: string;
    qualityTier?: string;
    note?: string;
  },
): VoiceProfile {
  const languageCodes = meta.languageCodes ?? [];
  return {
    value,
    label,
    gender,
    model,
    useCase: meta.useCase,
    tone: meta.tone,
    qualityTier: meta.qualityTier,
    note: meta.note,
    ...(languageCodes.length
      ? {
        languageCodes,
        languageLabels: languageCodes.map(
          (code) =>
            fallbackLanguageCatalog.find((language) => language.code === code)
              ?.label ?? code,
        ),
      }
      : {}),
  };
}

const fallbackSarvamVoiceProfiles: VoiceProfile[] = [
  fallbackSarvamVoiceProfile("shubh", "Shubh", "male", "bulbul:v3", {
    languageCodes: ["hi-IN", "te-IN", "kn-IN", "od-IN", "ml-IN"],
    useCase: "Customer support",
    tone: "neutral and reliable",
    qualityTier: "Tier 2 - Good",
  }),
  fallbackSarvamVoiceProfile("aditya", "Aditya", "male", "bulbul:v3", {
    useCase: "Sales outreach",
    tone: "confident and direct",
    qualityTier: "Tier 3 - Moderate",
  }),
  fallbackSarvamVoiceProfile("ritu", "Ritu", "female", "bulbul:v3", {
    languageCodes: ["ta-IN", "od-IN", "mr-IN", "gu-IN"],
    useCase: "Customer care",
    tone: "warm and reassuring",
    qualityTier: "Tier 3 - Moderate",
  }),
  fallbackSarvamVoiceProfile("priya", "Priya", "female", "bulbul:v3", {
    languageCodes: ["hi-IN", "te-IN", "mr-IN", "gu-IN"],
    useCase: "Customer support",
    tone: "clear and warm",
    qualityTier: "Tier 1 - Excellent",
  }),
  fallbackSarvamVoiceProfile("neha", "Neha", "female", "bulbul:v3", {
    languageCodes: ["te-IN", "kn-IN"],
    useCase: "Helpdesk",
    tone: "calm and patient",
    qualityTier: "Tier 3 - Moderate",
  }),
  fallbackSarvamVoiceProfile("rahul", "Rahul", "male", "bulbul:v3", {
    useCase: "Service desk",
    tone: "clear and practical",
    qualityTier: "Tier 2 - Good",
  }),
  fallbackSarvamVoiceProfile("pooja", "Pooja", "female", "bulbul:v3", {
    languageCodes: ["od-IN", "ml-IN"],
    useCase: "Appointment desk",
    tone: "polite and helpful",
    qualityTier: "Tier 2 - Good",
  }),
  fallbackSarvamVoiceProfile("rohan", "Rohan", "male", "bulbul:v3", {
    languageCodes: ["ta-IN"],
    useCase: "Business support",
    tone: "professional and steady",
  }),
  fallbackSarvamVoiceProfile("simran", "Simran", "female", "bulbul:v3", {
    useCase: "Care desk",
    tone: "friendly and expressive",
    qualityTier: "Tier 3 - Moderate",
  }),
  fallbackSarvamVoiceProfile("kavya", "Kavya", "female", "bulbul:v3", {
    useCase: "Virtual assistant",
    tone: "polished and composed",
  }),
  fallbackSarvamVoiceProfile("amit", "Amit", "male", "bulbul:v3", {
    useCase: "Business support",
    tone: "crisp and formal",
    qualityTier: "Tier 2 - Good",
  }),
  fallbackSarvamVoiceProfile("dev", "Dev", "male", "bulbul:v3", {
    useCase: "Operator",
    tone: "concise and neutral",
    qualityTier: "Tier 3 - Moderate",
  }),
  fallbackSarvamVoiceProfile("ishita", "Ishita", "female", "bulbul:v3", {
    languageCodes: ["en-IN", "kn-IN", "ta-IN"],
    useCase: "Appointment booking",
    tone: "soft and clear",
    qualityTier: "Tier 1 - Excellent",
  }),
  fallbackSarvamVoiceProfile("shreya", "Shreya", "female", "bulbul:v3", {
    useCase: "Customer support",
    tone: "energetic and bright",
    qualityTier: "Tier 3 - Moderate",
  }),
  fallbackSarvamVoiceProfile("ratan", "Ratan", "male", "bulbul:v3", {
    languageCodes: ["en-IN", "te-IN", "kn-IN", "ta-IN", "mr-IN", "gu-IN"],
    useCase: "Customer support",
    tone: "steady and dependable",
    qualityTier: "Tier 2 - Good",
  }),
  fallbackSarvamVoiceProfile("varun", "Varun", "male", "bulbul:v3", {
    useCase: "Drama or suspense",
    tone: "deep and dramatic",
    qualityTier: "Tier 1 - Special use",
    note: "Not a neutral customer-support default.",
  }),
  fallbackSarvamVoiceProfile("manan", "Manan", "male", "bulbul:v3", {
    useCase: "Formal assistant",
    tone: "measured and official",
    qualityTier: "Tier 3 - Moderate",
  }),
  fallbackSarvamVoiceProfile("sumit", "Sumit", "male", "bulbul:v3", {
    useCase: "Operations desk",
    tone: "practical and direct",
  }),
  fallbackSarvamVoiceProfile("roopa", "Roopa", "female", "bulbul:v3", {
    languageCodes: ["bn-IN", "pa-IN"],
    useCase: "Care coordinator",
    tone: "warm and patient",
    qualityTier: "Tier 2 - Good",
  }),
  fallbackSarvamVoiceProfile("kabir", "Kabir", "male", "bulbul:v3", {
    useCase: "Sales qualification",
    tone: "calm and persuasive",
  }),
  fallbackSarvamVoiceProfile("aayan", "Aayan", "male", "bulbul:v3", {
    useCase: "Young support",
    tone: "fresh and approachable",
  }),
  fallbackSarvamVoiceProfile("ashutosh", "Ashutosh", "male", "bulbul:v3", {
    languageCodes: ["hi-IN"],
    useCase: "Senior advisory",
    tone: "calm and mature",
    qualityTier: "Tier 2 - Good",
  }),
  fallbackSarvamVoiceProfile("advait", "Advait", "male", "bulbul:v3", {
    useCase: "Neutral assistant",
    tone: "balanced and simple",
  }),
  fallbackSarvamVoiceProfile("anand", "Anand", "male", "bulbul:v3", {
    useCase: "Service desk",
    tone: "friendly and grounded",
    qualityTier: "Tier 3 - Moderate",
  }),
  fallbackSarvamVoiceProfile("tanya", "Tanya", "female", "bulbul:v3", {
    useCase: "Customer care",
    tone: "kind and conversational",
  }),
  fallbackSarvamVoiceProfile("tarun", "Tarun", "male", "bulbul:v3", {
    useCase: "Quick support",
    tone: "fast and clear",
  }),
  fallbackSarvamVoiceProfile("sunny", "Sunny", "male", "bulbul:v3", {
    useCase: "Sales outreach",
    tone: "upbeat and energetic",
    qualityTier: "Tier 2 - Good",
  }),
  fallbackSarvamVoiceProfile("mani", "Mani", "male", "bulbul:v3", {
    languageCodes: ["pa-IN"],
    useCase: "Customer support",
    tone: "natural and reliable",
    qualityTier: "Tier 1 - Excellent",
  }),
  fallbackSarvamVoiceProfile("gokul", "Gokul", "male", "bulbul:v3", {
    useCase: "Regional care",
    tone: "grounded and patient",
  }),
  fallbackSarvamVoiceProfile("vijay", "Vijay", "male", "bulbul:v3", {
    useCase: "Authority desk",
    tone: "firm and confident",
  }),
  fallbackSarvamVoiceProfile("shruti", "Shruti", "female", "bulbul:v3", {
    useCase: "Customer care",
    tone: "clear and friendly",
  }),
  fallbackSarvamVoiceProfile("suhani", "Suhani", "female", "bulbul:v3", {
    languageCodes: ["hi-IN", "bn-IN", "pa-IN"],
    useCase: "Reception and appointments",
    tone: "sweet and friendly",
    qualityTier: "Tier 3 - Moderate",
  }),
  fallbackSarvamVoiceProfile("mohit", "Mohit", "male", "bulbul:v3", {
    useCase: "Technical support",
    tone: "focused and precise",
  }),
  fallbackSarvamVoiceProfile("kavitha", "Kavitha", "female", "bulbul:v3", {
    useCase: "Regional support",
    tone: "clear and local",
  }),
  fallbackSarvamVoiceProfile("rehan", "Rehan", "male", "bulbul:v3", {
    languageCodes: ["bn-IN"],
    useCase: "Support desk",
    tone: "calm and grounded",
    qualityTier: "Tier 2 - Good",
  }),
  fallbackSarvamVoiceProfile("soham", "Soham", "male", "bulbul:v3", {
    useCase: "Formal support",
    tone: "steady and professional",
  }),
  fallbackSarvamVoiceProfile("rupali", "Rupali", "female", "bulbul:v3", {
    useCase: "Patient helpdesk",
    tone: "gentle and attentive",
    qualityTier: "Tier 3 - Moderate",
  }),
  fallbackSarvamVoiceProfile("anushka", "Anushka", "female", "bulbul:v2", {
    useCase: "Classic support",
    tone: "clear and professional",
  }),
  fallbackSarvamVoiceProfile("manisha", "Manisha", "female", "bulbul:v2", {
    useCase: "Classic helpdesk",
    tone: "warm and friendly",
  }),
  fallbackSarvamVoiceProfile("vidya", "Vidya", "female", "bulbul:v2", {
    useCase: "Classic assistant",
    tone: "articulate and precise",
  }),
  fallbackSarvamVoiceProfile("arya", "Arya", "female", "bulbul:v2", {
    useCase: "Classic desk",
    tone: "young and energetic",
  }),
  fallbackSarvamVoiceProfile("abhilash", "Abhilash", "male", "bulbul:v2", {
    useCase: "Classic support",
    tone: "deep and authoritative",
  }),
  fallbackSarvamVoiceProfile("karun", "Karun", "male", "bulbul:v2", {
    useCase: "Classic operator",
    tone: "natural and conversational",
  }),
  fallbackSarvamVoiceProfile("hitesh", "Hitesh", "male", "bulbul:v2", {
    useCase: "Classic advisor",
    tone: "professional and engaging",
  }),
];

const fallbackElevenLabsVoices = [
  "Xb7hH8MSUJpSbSDYk0k2",
  "pNInz6obpgDQGcFmaJgB",
  "ErXwobaYiN019PkySvjV",
  "VR6AewLTigWG4xSOukaG",
  "pqHfZKP75CvOlQylNhV4",
  "9BWtsMINqrJLrRacOk9x",
  "EXAVITQu4vr4xnSDxMaL",
  "bIHbv24MWmeRgasZH58o",
];

const fallbackElevenLabsVoiceProfiles: VoiceProfile[] = [
  {
    value: "bIHbv24MWmeRgasZH58o",
    label: "Will",
    gender: "male",
    model: "eleven_multilingual_v2",
    useCase: "Customer support",
    tone: "friendly and natural",
    accent: "American",
    category: "premade",
    languageCodes: ["en-US"],
    languageLabels: ["English (US)"],
  },
];

const defaultGeminiRealtimeModel = "gemini-3.1-flash-live-preview";
const geminiRealtimeModels = [
  "gemini-3.8-live",
  "gemini-3.8-live-extended-thinking",
  "gemini-3.1-flash-live-preview",
  "gemini-3.1-pro-live-preview",
  "gemini-2.5-flash-native-audio",
  "gemini-2.5-pro-native-audio",
];
const geminiRealtimeVoices = [
  "Puck",
  "Charon",
  "Kore",
  "Fenrir",
  "Aoede",
  "Leda",
  "Orus",
  "Zephyr",
  "Achernar",
  "Algenib",
  "Algieba",
  "Alkaid",
  "Alnilam",
  "Alphard",
  "Alpheratz",
  "Altair",
  "Autonoe",
  "Callirrhoe",
  "Despina",
  "Enceladus",
  "Erinome",
  "Gacrux",
  "Iapetus",
  "Laomedeia",
  "Pulcherrima",
  "Rasalgethi",
  "Sadachbia",
  "Sadaltager",
  "Schedar",
  "Sulafat",
  "Umbriel",
  "Vindemiatrix",
  "Zubenelgenubi",
];
const geminiRealtimeModelAliases: Record<string, string> = {
  "gemini-3.8": "gemini-3.8-live",
  "gemini-3.8-live": "gemini-3.8-live",
  "gemini-3.8-live-preview": "gemini-3.8-live",
  "gemini-3.8-realtime": "gemini-3.8-live",
  "gemini-realtime-3.8": "gemini-3.8-live",
  "gemini-realtime-3.8-live": "gemini-3.8-live",
  "gemini-live-3.8": "gemini-3.8-live",
  "gemini-3.8-flash-live": "gemini-3.8-live",
  "gemini-3.8-extended-thinking": "gemini-3.8-live-extended-thinking",
  "gemini-3.8-thinking": "gemini-3.8-live-extended-thinking",
  "gemini-3.1-pro-live-preview": "gemini-3.1-flash-live-preview",
  "gemini-2.5-pro-native-audio": "gemini-2.5-flash-native-audio",
  "gemini-2.5-flash-native-audio-preview-12-2025": "gemini-2.5-flash-native-audio",
  "gemini-2.5-flash-native-audio-latest": "gemini-2.5-flash-native-audio",
  "gemini-2.5-flash-native-audio-preview-09-2025": "gemini-2.5-flash-native-audio",
  "gemini-2.5-flash-preview-native-audio-dialog": "gemini-2.5-flash-native-audio",
  "gemini-2.5-flash-exp-native-audio-thinking-dialog": "gemini-2.5-flash-native-audio",
  "gemini-live-2.5-flash-preview": "gemini-2.5-flash-native-audio",
  "gemini-live-2.5-flash-native-audio": "gemini-2.5-flash-native-audio",
  "gemini-2.0-flash-live-001": defaultGeminiRealtimeModel,
};
const defaultGeminiLlmModel = "gemini-2.5-flash";
const geminiLlmModels = [
  "gemini-3.6-flash",
  "gemini-3.5-flash",
  "gemini-3.5-flash-lite",
  "gemini-2.5-flash",
  "gemini-2.5-pro",
  "gemini-2.5-flash-lite",
];
const defaultGeminiTtsModel = "gemini-2.5-flash-preview-tts";
const geminiTtsModels = [
  "gemini-2.5-flash-preview-tts",
  "gemini-3.1-flash-tts-preview",
  "gemini-2.5-pro-preview-tts",
];
const voiceSpeedRange = { min: 0.5, max: 2, step: 0.05, fallback: 1 };
const voicePitchRange = { min: -10, max: 10, step: 1, fallback: 0 };
const concurrentCallsRange = { min: 1, max: 100, step: 1, fallback: 1 };

function clampNumericInput(
  value: string,
  { min, max, fallback }: { min: number; max: number; fallback: number },
) {
  const next = Number(value);
  if (!Number.isFinite(next)) return fallback;
  return Math.min(max, Math.max(min, next));
}

const fallbackDeepgramSttModels = [
  "flux-general-en",
  "flux-general-multi",
  "nova-3",
  "nova-3-general",
  "nova-3-medical",
  "nova-2-general",
  "nova-2-meeting",
  "nova-2-phonecall",
  "nova-2-finance",
  "nova-2-conversationalai",
  "nova-2-voicemail",
  "nova-2-video",
  "nova-2-medical",
  "nova-2-drivethru",
  "nova-2-automotive",
  "nova-general",
  "nova-phonecall",
  "nova-meeting",
  "enhanced-general",
  "enhanced-meeting",
  "enhanced-phonecall",
  "enhanced-finance",
  "base",
  "meeting",
  "phonecall",
  "finance",
  "conversationalai",
  "voicemail",
  "video",
  "whisper-tiny",
  "whisper-base",
  "whisper-small",
  "whisper-medium",
  "whisper-large",
];

const openaiRealtimeModelAliases: Record<string, string> = {
  "gpt-realtime": "gpt-realtime-2.1",
  "gpt-realtime-2": "gpt-realtime-2.1",
  "gpt-realtime-mini": "gpt-realtime-2.1-mini",
  "gpt-4o-realtime-preview": "gpt-realtime-2.1",
  "gpt-4o-mini-realtime-preview": "gpt-realtime-2.1-mini",
  "gpt-4o-realtime": "gpt-realtime-2.1",
  "gpt-4o-mini-realtime": "gpt-realtime-2.1-mini",
};

const defaultOpenAIRealtimeModel = "gpt-realtime-2.1";
const openaiRealtimeModels = [
  "gpt-realtime-2.1",
  "gpt-realtime-2.1-mini",
];

function normalizeRealtimeModel(provider: RealtimeProvider, model: string) {
  let normalized = (model || "").trim();
  if (normalized.startsWith("models/")) {
    normalized = normalized.slice("models/".length).trim();
  }
  if (provider === "gemini") {
    const resolved = geminiRealtimeModelAliases[normalized] ?? normalized;
    return geminiRealtimeModels.includes(resolved)
      ? resolved
      : defaultGeminiRealtimeModel;
  }
  // OpenAI: resolve legacy aliases first, then validate against known models
  const resolved = openaiRealtimeModelAliases[normalized] ?? normalized;
  return openaiRealtimeModels.includes(resolved)
    ? resolved
    : defaultOpenAIRealtimeModel;
}

function normalizeGeminiLlmModel(provider: PipelineProvider, model: string) {
  if (provider !== "gemini") return model;
  return geminiLlmModels.includes(model) ? model : defaultGeminiLlmModel;
}

function normalizeGeminiTtsModel(provider: PipelineProvider, model: string) {
  if (provider !== "gemini") return model;
  return geminiTtsModels.includes(model) ? model : defaultGeminiTtsModel;
}

const fallbackSarvamRecommendedVoicesByLanguageCode: Record<
  string,
  readonly string[]
> = {
  "en-IN": ["ratan", "ishita"],
  "hi-IN": ["shubh", "ashutosh", "priya", "suhani"],
  "te-IN": ["shubh", "ratan", "neha", "priya"],
  "kn-IN": ["shubh", "ratan", "neha", "ishita"],
  "bn-IN": ["rehan", "roopa", "suhani"],
  "ta-IN": ["ratan", "rohan", "ishita", "ritu"],
  "od-IN": ["shubh", "ritu", "pooja"],
  "ml-IN": ["shubh", "pooja"],
  "mr-IN": ["ratan", "priya", "ritu"],
  "pa-IN": ["mani", "roopa", "suhani"],
  "gu-IN": ["ratan", "priya", "ritu"],
};

function voicesByLanguageFromRecommendations(
  recommendations: Record<string, readonly string[]>,
  languages: readonly VoiceLanguageOption[],
) {
  const voicesByLanguage = new Map<string, string[]>();

  for (const [code, recommendedVoices] of Object.entries(recommendations)) {
    const language = languages.find((item) => item.code === code);
    const keys = [code, language?.value, language?.label].filter(
      Boolean,
    ) as string[];
    for (const key of keys) {
      voicesByLanguage.set(key, [...recommendedVoices]);
    }
  }

  return Object.fromEntries(voicesByLanguage);
}

function voicesByLanguageFromProfiles(
  profiles: readonly VoiceProfile[],
  languages: readonly VoiceLanguageOption[],
) {
  const voicesByLanguage = new Map<string, string[]>();

  for (const profile of profiles) {
    for (const code of profile.languageCodes ?? []) {
      const language = languages.find((item) => item.code === code);
      const keys = [code, language?.value, language?.label].filter(
        Boolean,
      ) as string[];
      for (const key of keys) {
        const voices = voicesByLanguage.get(key) ?? [];
        if (!voices.includes(profile.value)) voices.push(profile.value);
        voicesByLanguage.set(key, voices);
      }
    }
  }

  return Object.fromEntries(voicesByLanguage);
}

const fallbackCatalog: ModelCatalog = {
  realtime: [
    {
      provider: "openai",
      label: "OpenAI Realtime",
      configured: true,
      models: openaiRealtimeModels,
      voices: [
        "alloy",
        "ash",
        "ballad",
        "coral",
        "echo",
        "sage",
        "shimmer",
        "verse",
        "marin",
        "cedar",
      ],
    },
    {
      provider: "gemini",
      label: "Gemini Live",
      configured: true,
      models: geminiRealtimeModels,
      voices: geminiRealtimeVoices,
    },
  ],
  llm: [
    {
      provider: "openai",
      label: "OpenAI",
      configured: true,
      models: ["gpt-4.1-mini"],
    },
    {
      provider: "gemini",
      label: "Gemini",
      configured: true,
      models: geminiLlmModels,
    },
    {
      provider: "sarvam",
      label: "Sarvam",
      configured: true,
      models: ["sarvam-105b-conversations", "sarvam-105b"],
    },
    {
      provider: "inception",
      label: "Inception Mercury",
      configured: false,
      models: ["mercury-2.5"],
    },
    {
      provider: "azure",
      label: "Azure OpenAI",
      configured: true,
      models: ["gpt-4o-mini", "gpt-4o"],
    },
  ],
  stt: [
    {
      provider: "openai",
      label: "OpenAI",
      configured: true,
      models: ["gpt-4o-mini-transcribe"],
    },
    {
      provider: "sarvam",
      label: "Sarvam",
      configured: true,
      models: ["saaras:v3"],
      languages: fallbackLanguageCatalog.filter(
        (language) => language.sarvamStt,
      ),
    },
    {
      provider: "elevenlabs",
      label: "ElevenLabs",
      configured: true,
      models: [
        "scribe_v2_realtime",
        "scribe_v2",
        "scribe_v2_medical",
        "scribe_v1",
      ],
      languages: fallbackLanguageCatalog,
    },
    {
      provider: "deepgram",
      label: "Deepgram",
      configured: true,
      models: fallbackDeepgramSttModels,
      languages: fallbackLanguageCatalog,
    },
    {
      provider: "cartesia",
      label: "Cartesia",
      configured: true,
      models: ["ink-2"],
      languages: fallbackLanguageCatalog,
      languagesByModel: {
        "ink-2": fallbackLanguageCatalog,
      },
    },
    {
      provider: "azure",
      label: "Azure Speech",
      configured: true,
      models: ["azure-speech-stt"],
      languages: fallbackLanguageCatalog,
    },
    {
      provider: "murf",
      label: "Murf AI",
      configured: true,
      models: ["finch_indic_1.0", "finch_global_1.0"],
      languages: fallbackLanguageCatalog,
      languagesByModel: {
        "finch_indic_1.0": fallbackLanguageCatalog,
        "finch_global_1.0": fallbackLanguageCatalog,
      },
    },
  ],
  tts: [
    {
      provider: "openai",
      label: "OpenAI",
      configured: true,
      models: ["gpt-4o-mini-tts"],
      voices: ["alloy"],
    },
    {
      provider: "gemini",
      label: "Gemini",
      configured: true,
      models: geminiTtsModels,
      voices: geminiRealtimeVoices,
    },
    {
      provider: "sarvam",
      label: "Sarvam",
      configured: true,
      models: ["bulbul:v4", "bulbul:v3"],
      voices: fallbackSarvamVoices,
      voiceProfiles: fallbackSarvamVoiceProfiles,
      languages: fallbackLanguageCatalog.filter(
        (language) => language.sarvamTts,
      ),
      voicesByLanguage: voicesByLanguageFromRecommendations(
        fallbackSarvamRecommendedVoicesByLanguageCode,
        fallbackLanguageCatalog,
      ),
      showAllVoicesWithLanguageOrder: true,
      voicesByModel: {
        "bulbul:v4": fallbackSarvamV4Voices,
        "bulbul:v3": fallbackSarvamV3Voices,
        "bulbul:v2": fallbackSarvamV2Voices,
      },
    },
    {
      provider: "elevenlabs",
      label: "ElevenLabs",
      configured: true,
      models: [
        "eleven_flash_v2_5",
        "eleven_flash_v2",
        "eleven_multilingual_v2",
        "eleven_v3_conversational",
        "eleven_v3",
        "eleven_turbo_v2_5",
        "eleven_turbo_v2",
      ],
      voices: fallbackElevenLabsVoices,
      voiceProfiles: fallbackElevenLabsVoiceProfiles,
      languages: fallbackElevenLabsV3Languages,
      languagesByModel: fallbackElevenLabsLanguagesByModel,
      voicesByLanguage: voicesByLanguageFromProfiles(
        fallbackElevenLabsVoiceProfiles,
        fallbackLanguageCatalog,
      ),
      showAllVoicesWithLanguageOrder: true,
    },
    {
      provider: "cartesia",
      label: "Cartesia",
      configured: true,
      models: ["sonic-3.6"],
      voices: fallbackCartesiaVoices,
      voiceProfiles: fallbackCartesiaVoiceProfiles,
      languages: fallbackCartesiaTtsLanguages,
      voicesByLanguage: voicesByLanguageFromProfiles(
        fallbackCartesiaVoiceProfiles,
        fallbackLanguageCatalog,
      ),
      showAllVoicesWithLanguageOrder: true,
    },
    {
      provider: "deepgram",
      label: "Deepgram Aura",
      configured: true,
      models: ["aura-2", "aura-1"],
      voices: fallbackDeepgramVoices,
      voiceProfiles: fallbackDeepgramVoiceProfiles,
      languages: fallbackLanguageCatalog.filter((l) => l.code.startsWith("en")),
      voicesByLanguage: voicesByLanguageFromProfiles(
        fallbackDeepgramVoiceProfiles,
        fallbackLanguageCatalog,
      ),
      showAllVoicesWithLanguageOrder: true,
    },
    {
      provider: "azure",
      label: "Azure Speech",
      configured: true,
      models: ["azure-neural"],
      voices: fallbackAzureVoices,
      voiceProfiles: fallbackAzureVoiceProfiles,
      languages: fallbackLanguageCatalog,
      voicesByLanguage: voicesByLanguageFromProfiles(
        fallbackAzureVoiceProfiles,
        fallbackLanguageCatalog,
      ),
      showAllVoicesWithLanguageOrder: true,
    },
    {
      provider: "murf",
      label: "Murf AI",
      configured: true,
      models: ["falcon-2.1", "falcon-2"],
      voices: fallbackMurfVoices,
      voiceProfiles: fallbackMurfVoiceProfiles,
      languages: fallbackLanguageCatalog,
      voicesByLanguage: voicesByLanguageFromProfiles(
        fallbackMurfVoiceProfiles,
        fallbackLanguageCatalog,
      ),
      showAllVoicesWithLanguageOrder: true,
    },
  ],
};

function enrichProvider(
  provider: ModelProvider,
  fallback?: ModelProvider,
): ModelProvider {
  if (!fallback) return provider;
  return {
    ...provider,
    voices: provider.voices?.length ? provider.voices : fallback.voices,
    voiceProfiles: provider.voiceProfiles?.length
      ? provider.voiceProfiles
      : fallback.voiceProfiles,
    voicesByModel: provider.voicesByModel ?? fallback.voicesByModel,
    voicesByLanguage: provider.voicesByLanguage ?? fallback.voicesByLanguage,
    languagesByModel: provider.languagesByModel ?? fallback.languagesByModel,
    showAllVoicesWithLanguageOrder:
      provider.showAllVoicesWithLanguageOrder ??
      fallback.showAllVoicesWithLanguageOrder,
    languages: provider.languages?.length
      ? provider.languages
      : fallback.languages,
  };
}

function enrichModelCatalog(catalog: ModelCatalog): ModelCatalog {
  const enrichLayer = (layer: keyof ModelCatalog) =>
    catalog[layer].map((provider) => ({ ...provider, models: availableModelIds(provider.provider, provider.models) }))
    .filter((provider) => provider.models.length > 0)
    .map((provider) =>
      enrichProvider(
        provider,
        fallbackCatalog[layer].find(
          (fallback) => fallback.provider === provider.provider,
        ),
      ),
    );

  return {
    realtime: enrichLayer("realtime"),
    llm: enrichLayer("llm"),
    stt: enrichLayer("stt"),
    tts: enrichLayer("tts"),
  };
}

function getProvider(
  catalog: ModelCatalog,
  layer: keyof ModelCatalog,
  provider: string,
) {
  return (
    catalog[layer].find((item) => item.provider === provider) ??
    catalog[layer][0]
  );
}

function providerLanguagesForModel(provider: ModelProvider, model: string) {
  return provider.languagesByModel?.[model] ?? provider.languages ?? [];
}

function modelSupportsLanguage(
  provider: ModelProvider,
  model: string,
  language: string,
  languageCatalog: readonly VoiceLanguageOption[],
) {
  const supported = providerLanguagesForModel(provider, model);
  if (!supported.length || !language) return true;
  const keys = new Set(
    languageKeys(language, languageCatalog).map((key) => key.toLowerCase()),
  );
  return supported.some((option) =>
    [option.value, option.label, option.code].some((candidate) =>
      keys.has(candidate.toLowerCase()),
    ),
  );
}

function modelForLanguage(
  provider: ModelProvider,
  language: string,
  languageCatalog: readonly VoiceLanguageOption[],
) {
  return (
    provider.models.find((model) =>
      modelSupportsLanguage(provider, model, language, languageCatalog),
    ) ?? provider.models[0]
  );
}

function languageKeys(
  language: string,
  languageCatalog: readonly VoiceLanguageOption[],
) {
  const normalized = language.trim().toLowerCase();
  const matched = languageCatalog.find((item) =>
    [item.value, item.label, item.code].some(
      (candidate) => candidate.toLowerCase() === normalized,
    ),
  );
  return [
    ...new Set(
      [language, matched?.value, matched?.label, matched?.code].filter(
        Boolean,
      ) as string[],
    ),
  ];
}

function getVoices(
  catalog: ModelCatalog,
  layer: "realtime" | "tts",
  provider: string,
  model: string,
  language = "",
  languageCatalog: readonly VoiceLanguageOption[] = [],
) {
  const item = getProvider(catalog, layer, provider);
  const modelVoices = item.voicesByModel?.[model] ?? item.voices ?? [];
  const languageVoices = language
    ? languageKeys(language, languageCatalog)
      .map((key) => item.voicesByLanguage?.[key])
      .find((voices) => voices && voices.length)
    : undefined;

  if (languageVoices?.length && modelVoices.length) {
    const allowed = new Set(languageVoices);
    const filtered = modelVoices.filter((voice) => allowed.has(voice));
    if (item.showAllVoicesWithLanguageOrder && filtered.length) {
      return [
        ...filtered,
        ...modelVoices.filter((voice) => !allowed.has(voice)),
      ];
    }
    return filtered.length ? filtered : [...modelVoices];
  }

  return languageVoices ? [...languageVoices] : [...modelVoices];
}

function getDisplayedVoices(
  catalog: ModelCatalog,
  layer: "realtime" | "tts",
  provider: string,
  model: string,
  language = "",
  languageCatalog: readonly VoiceLanguageOption[] = [],
) {
  const item = getProvider(catalog, layer, provider);
  if (!item.showAllVoicesWithLanguageOrder) {
    return getVoices(
      catalog,
      layer,
      provider,
      model,
      language,
      languageCatalog,
    );
  }

  const modelVoices = item.voicesByModel?.[model];
  const allVoices = modelVoices && modelVoices.length > 0
    ? [...modelVoices]
    : item.voices?.length
      ? [...item.voices]
      : [...new Set(Object.values(item.voicesByModel ?? {}).flat())];
  const languageVoices = language
    ? languageKeys(language, languageCatalog)
      .map((key) => item.voicesByLanguage?.[key])
      .find((voices) => voices && voices.length)
    : undefined;

  if (!languageVoices?.length) return allVoices;
  const recommended = new Set(languageVoices);
  return [
    ...allVoices.filter((voice) => recommended.has(voice)),
    ...allVoices.filter((voice) => !recommended.has(voice)),
  ];
}

function getLanguageSpecificVoices(
  catalog: ModelCatalog,
  layer: "realtime" | "tts",
  provider: string,
  language = "",
  languageCatalog: readonly VoiceLanguageOption[] = [],
) {
  if (!language) return [];
  const item = getProvider(catalog, layer, provider);
  return (
    languageKeys(language, languageCatalog)
      .map((key) => item.voicesByLanguage?.[key])
      .find((voices) => voices && voices.length) ?? []
  );
}

type SelectOption =
  string | { value: string; label: string; disabled?: boolean };

function getSelectOptionValue(option: SelectOption) {
  return typeof option === "string" ? option : option.value;
}

function getSelectOptionLabel(option: SelectOption) {
  return typeof option === "string" ? option : option.label;
}

function getSelectOptionDisabled(option: SelectOption) {
  return typeof option === "string" ? false : Boolean(option.disabled);
}

function getOptionLabel(options: SelectOption[], value: string) {
  return getSelectOptionLabel(
    options.find((option) => getSelectOptionValue(option) === value) ?? value,
  );
}

function splitVoiceOptionLabel(label: string) {
  if (label.includes(" - ")) {
    const [name, ...details] = label.split(/\s+-\s+/);
    return {
      name: name?.trim() || label,
      detail: details.join(" - ").trim(),
    };
  }
  if (label.includes("_")) {
    const parts = label.split("_");
    const capitalizedName = parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
    const detail = parts.slice(1).map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(" ");
    return {
      name: capitalizedName,
      detail,
    };
  }
  return {
    name: label.charAt(0).toUpperCase() + label.slice(1),
    detail: "",
  };
}

function formatCompactDuration(seconds: number) {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0s";
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const minutes = seconds / 60;
  return `${minutes % 1 === 0 ? minutes.toFixed(0) : minutes.toFixed(1)}m`;
}

const voiceLabels: Record<string, string> = {
  shubh: "Shubh - Indian English support",
  aditya: "Aditya - confident sales",
  ritu: "Ritu - warm Hindi support",
  priya: "Priya - Hindi customer support",
  neha: "Neha - calm helpdesk",
  rahul: "Rahul - clear service desk",
  pooja: "Pooja - appointment desk",
  rohan: "Rohan - professional support",
  simran: "Simran - friendly care",
  kavya: "Kavya - polished assistant",
  amit: "Amit - business support",
  dev: "Dev - concise operator",
  ishita: "Ishita - soft support",
  shreya: "Shreya - energetic support",
  ratan: "Ratan - steady advisor",
  varun: "Varun - sales outreach",
  manan: "Manan - formal assistant",
  sumit: "Sumit - Hindi operations",
  roopa: "Roopa - care coordinator",
  kabir: "Kabir - calm sales",
  aayan: "Aayan - young support",
  ashutosh: "Ashutosh - senior advisor",
  advait: "Advait - neutral assistant",
  anand: "Anand - service desk",
  tanya: "Tanya - customer care",
  tarun: "Tarun - quick support",
  sunny: "Sunny - upbeat sales",
  mani: "Mani - regional support",
  gokul: "Gokul - regional care",
  vijay: "Vijay - authoritative desk",
  shruti: "Shruti - clear customer care",
  suhani: "Suhani - friendly receptionist",
  mohit: "Mohit - technical support",
  kavitha: "Kavitha - South India support",
  rehan: "Rehan - calm operator",
  soham: "Soham - formal support",
  rupali: "Rupali - patient helpdesk",
  anushka: "Anushka - classic support",
  manisha: "Manisha - classic helpdesk",
  vidya: "Vidya - classic assistant",
  arya: "Arya - classic desk",
  abhilash: "Abhilash - classic support",
  karun: "Karun - classic operator",
  hitesh: "Hitesh - classic advisor",
  Xb7hH8MSUJpSbSDYk0k2: "Alice - ElevenLabs",
  VR6AewLTigWG4xSOukaG: "Arnold - ElevenLabs",
  pqHfZKP75CvOlQylNhV4: "Bill - ElevenLabs",
  "9BWtsMINqrJLrRacOk9x": "Aria - ElevenLabs",
  bIHbv24MWmeRgasZH58o: "Will - ElevenLabs default",
  "21m00Tcm4TlvDq8ikWAM": "Rachel - female",
  EXAVITQu4vr4xnSDxMaL: "Sarah - ElevenLabs",
  MF3mGyEYCl7XYWbV9V6O: "Elli - female",
  pNInz6obpgDQGcFmaJgB: "Adam - ElevenLabs",
  ErXwobaYiN019PkySvjV: "Antoni - ElevenLabs",
  TxGEqnHWrfWFTfGW9XjX: "Josh - ElevenLabs",
};

function findLanguageOption(
  language: string,
  languageCatalog: readonly VoiceLanguageOption[],
) {
  const normalized = language.trim().toLowerCase();
  return languageCatalog.find((item) =>
    [item.value, item.label, item.code].some(
      (candidate) => candidate.toLowerCase() === normalized,
    ),
  );
}

function languageDisplayName(
  language: string,
  languageCatalog: readonly VoiceLanguageOption[],
) {
  const matched = findLanguageOption(language, languageCatalog);
  return matched?.label ?? language;
}

function voiceRecommendedForLanguage(
  profile: VoiceProfile | undefined,
  language: string,
  languageCatalog: readonly VoiceLanguageOption[],
) {
  if (!profile || !language) return false;
  const keys = new Set(
    languageKeys(language, languageCatalog).map((key) => key.toLowerCase()),
  );
  return [
    ...(profile.languageCodes ?? []),
    ...(profile.languageLabels ?? []),
    ...(profile.languages ?? []),
  ].some((candidate) => keys.has(candidate.toLowerCase()));
}

function shortVoiceName(name: string, voice: string) {
  if (name === voice) return voice;
  return name.split(/\s+-\s+/)[0]?.trim() || name;
}

function compactLanguageTag(
  profile: VoiceProfile | undefined,
  language: string,
  languageCatalog: readonly VoiceLanguageOption[],
) {
  if (!profile) return "";
  if (
    language &&
    voiceRecommendedForLanguage(profile, language, languageCatalog)
  ) {
    return languageDisplayName(language, languageCatalog);
  }
  const labels = profile.languageLabels?.filter(Boolean) ?? [];
  if (labels.length === 0) return "";
  return `Best for ${labels[0]}`;
}

function voiceSelectOptions(
  voices: readonly string[],
  profiles: readonly VoiceProfile[] = [],
  language = "",
  languageCatalog: readonly VoiceLanguageOption[] = [],
  languageSpecificVoices: readonly string[] = [],
): SelectOption[] {
  const profilesByValue = new Map(
    profiles.map((profile) => [profile.value, profile]),
  );
  const specific = new Set(languageSpecificVoices);
  return voices.map((voice) => ({
    value: voice,
    label: (() => {
      const profile = profilesByValue.get(voice);
      const fallbackLabel = voiceLabels[voice];
      const name = shortVoiceName(
        profile?.label ?? fallbackLabel ?? voice,
        voice,
      );
      if (specific.has(voice) && language) {
        return `${name} - Best for ${languageDisplayName(language, languageCatalog)}`;
      }
      const languageTag = compactLanguageTag(
        profile,
        language,
        languageCatalog,
      );
      if (languageTag) return `${name} - ${languageTag}`;
      return fallbackLabel ? name : voice;
    })(),
  }));
}

function coerceLanguage(
  language: string,
  options: readonly VoiceLanguageOption[],
  fallback = "English",
) {
  return options.some((option) => option.value === language)
    ? language
    : (options[0]?.value ?? fallback);
}

function coerceVoice(
  voice: string,
  options: readonly string[],
  fallback = "alloy",
) {
  return options.includes(voice) ? voice : (options[0] ?? fallback);
}

function supportsVoicePitch(agent: VoiceAgent) {
  return (
    agent.pipelineMode === "pipeline" &&
    agent.ttsProvider === "sarvam" &&
    agent.ttsModel === "bulbul:v2"
  );
}

const deepgramMultilingualSafeModels = new Set([
  "flux-general-multi",
  "nova-3",
  "nova-3-general",
  "nova-2-general",
  "nova-general",
  "enhanced-general",
  "base",
  "whisper-tiny",
  "whisper-base",
  "whisper-small",
  "whisper-medium",
  "whisper-large",
]);

const deepgramFluxMultiLanguages = new Set([
  "en",
  "es",
  "fr",
  "de",
  "hi",
  "ru",
  "pt",
  "ja",
  "it",
  "nl",
]);
const deepgramNova3Languages = new Set([
  "en",
  "es",
  "fr",
  "de",
  "it",
  "ja",
  "ko",
  "nl",
  "pt",
  "ru",
  "tr",
  "zh",
  "hi",
  "bn",
  "gu",
  "kn",
  "mr",
  "ta",
  "te",
  "ur",
  "id",
]);
const deepgramNova2GeneralLanguages = new Set([
  "en",
  "es",
  "fr",
  "de",
  "it",
  "ja",
  "ko",
  "nl",
  "pt",
  "ru",
  "tr",
  "zh",
  "hi",
  "id",
  "th",
  "pl",
  "uk",
  "sv",
  "no",
  "da",
]);
const deepgramEnhancedGeneralLanguages = new Set([
  "en",
  "es",
  "fr",
  "de",
  "it",
  "ja",
  "ko",
  "nl",
  "pt",
  "ru",
  "zh",
  "hi",
  "ta",
]);
const deepgramBaseLanguages = new Set([
  "en",
  "es",
  "fr",
  "de",
  "it",
  "ja",
  "ko",
  "nl",
  "pt",
  "ru",
  "zh",
  "hi",
]);
const deepgramWhisperModels = new Set([
  "whisper-tiny",
  "whisper-base",
  "whisper-small",
  "whisper-medium",
  "whisper-large",
]);
const deepgramEnglishOnlyModels = new Set([
  "flux-general-en",
  "nova-2-meeting",
  "nova-2-phonecall",
  "nova-2-finance",
  "nova-2-conversationalai",
  "nova-2-voicemail",
  "nova-2-video",
  "nova-2-medical",
  "nova-2-drivethru",
  "nova-2-automotive",
  "nova-phonecall",
  "nova-meeting",
  "enhanced-meeting",
  "enhanced-phonecall",
  "enhanced-finance",
  "meeting",
  "phonecall",
  "finance",
  "conversationalai",
  "voicemail",
  "video",
]);

function deepgramLanguageCodeForUi(
  language: string,
  languageCatalog: readonly VoiceLanguageOption[],
) {
  const matched = findLanguageOption(language, languageCatalog);
  const code = matched?.code ?? language;
  const value = matched?.value ?? language;
  const aliases: Record<string, string> = {
    Multilingual: "multi",
    unknown: "multi",
    "hi-IN": "hi",
    "bn-IN": "bn",
    "gu-IN": "gu",
    "kn-IN": "kn",
    "mr-IN": "mr",
    "ta-IN": "ta",
    "te-IN": "te",
    "ur-IN": "ur",
    "es-ES": "es",
    "fr-FR": "fr",
    "de-DE": "de",
    "it-IT": "it",
    "pt-PT": "pt",
    "nl-NL": "nl",
    "ja-JP": "ja",
    "ko-KR": "ko",
    "ru-RU": "ru",
    "tr-TR": "tr",
    "id-ID": "id",
    "th-TH": "th",
    "pl-PL": "pl",
    "uk-UA": "uk",
    "sv-SE": "sv",
    "nb-NO": "no",
    "da-DK": "da",
    Hindi: "hi",
    Bengali: "bn",
    Gujarati: "gu",
    Kannada: "kn",
    Marathi: "mr",
    Tamil: "ta",
    Telugu: "te",
    Urdu: "ur",
  };
  return aliases[code] ?? aliases[value] ?? code.split("-")[0] ?? "multi";
}

function deepgramModelsForLanguage(
  models: readonly string[],
  language: string,
  languageCatalog: readonly VoiceLanguageOption[],
) {
  const code = deepgramLanguageCodeForUi(language, languageCatalog);
  const baseCode = code.split("-")[0];
  if (code === "multi") {
    return models.filter(
      (model) =>
        model === "flux-general-multi" ||
        deepgramMultilingualSafeModels.has(model),
    );
  }
  if (baseCode === "en") return [...models];

  return models.filter((model) => {
    if (model === "flux-general-multi")
      return deepgramFluxMultiLanguages.has(baseCode);
    if (model === "nova-3" || model === "nova-3-general")
      return deepgramNova3Languages.has(baseCode);
    if (model === "nova-2-general" || model === "nova-general")
      return deepgramNova2GeneralLanguages.has(baseCode);
    if (model === "enhanced-general")
      return deepgramEnhancedGeneralLanguages.has(baseCode);
    if (model === "base") return deepgramBaseLanguages.has(baseCode);
    if (deepgramWhisperModels.has(model)) return true;
    return !deepgramEnglishOnlyModels.has(model);
  });
}

const murfIndicSttLanguageCodes = new Set([
  "en", "hi", "as", "bn", "gu", "kn", "ml", "mr", "or", "od", "pa", "ta", "te",
]);
const murfGlobalSttLanguageCodes = new Set([
  "en", "de", "es", "fr", "it", "pt", "nl",
]);

function normalizeSttModelForLanguage(
  provider: string,
  model: string,
  language: string,
  languageCatalog: readonly VoiceLanguageOption[],
) {
  if (provider === "cartesia") {
    return "ink-2";
  }
  if (provider === "murf") {
    const matched = languageCatalog.find(
      (item) =>
        item.value === language ||
        item.label === language ||
        item.code === language,
    );
    const code = (matched?.code ?? language).trim().toLowerCase();
    const baseCode = code.split("-")[0] ?? "";
    const resolvedModel = model || "finch_indic_1.0";
    if (!baseCode || baseCode === "unknown" || baseCode === "multilingual") {
      return resolvedModel;
    }
    if (
      resolvedModel === "finch_global_1.0" &&
      !murfGlobalSttLanguageCodes.has(baseCode) &&
      murfIndicSttLanguageCodes.has(baseCode)
    ) {
      return "finch_indic_1.0";
    }
    if (
      resolvedModel !== "finch_global_1.0" &&
      !murfIndicSttLanguageCodes.has(baseCode) &&
      murfGlobalSttLanguageCodes.has(baseCode)
    ) {
      return "finch_global_1.0";
    }
    return resolvedModel;
  }
  if (provider !== "deepgram") return model;
  const models = deepgramModelsForLanguage(
    fallbackDeepgramSttModels,
    language,
    languageCatalog,
  );
  if (models.includes(model)) return model;
  return models[0] ?? "nova-3";
}

function cartesiaSttModelsForLanguage(
  models: readonly string[],
  _language: string,
  _languageCatalog: readonly VoiceLanguageOption[],
) {
  return models.length > 0 ? [...models] : ["ink-2"];
}

function getLanguageOptions(
  catalog: ModelCatalog,
  agent: VoiceAgent,
  languageCatalog: VoiceLanguageOption[],
): SelectOption[] {
  let options = languageCatalog;
  if (agent.pipelineMode === "pipeline") {
    const ttsProvider = getProvider(catalog, "tts", agent.ttsProvider);
    const ttsLanguages = providerLanguagesForModel(ttsProvider, agent.ttsModel);
    const sttLanguages = getProvider(
      catalog,
      "stt",
      agent.sttProvider,
    ).languages;
    if (ttsLanguages?.length) {
      options = [...ttsLanguages];
    } else if (sttLanguages?.length) {
      options = [...sttLanguages];
    }
  }

  const mapped = options.map((language) => ({
    value: language.value,
    label:
      language.code === "unknown"
        ? language.label
        : `${language.label} (${language.code})`,
  }));
  return mapped.some((option) => option.value === agent.language)
    ? mapped
    : [{ value: agent.language, label: agent.language }, ...mapped];
}

const tabs: { id: AgentTab; label: string }[] = [
  { id: "builder", label: "Builder" },
  { id: "behavior", label: "Behavior" },
  { id: "tools", label: "Tools" },
  { id: "calls", label: "Calls" },
  { id: "widget", label: "Widget" },
];

const tabPresentation: Record<AgentTab, { title: string; detail: string }> = {
  builder: {
    title: "Conversation designer",
    detail: "Build the intelligence and experience behind every call.",
  },
  behavior: {
    title: "Behavior studio",
    detail: "Shape turn-taking, safeguards, handoff, and availability.",
  },
  tools: {
    title: "Capability hub",
    detail: "Connect native integrations, webhooks, and reusable variables.",
  },
  calls: {
    title: "Call operations",
    detail: "Control telephony readiness, routing, safeguards, and activity.",
  },
  widget: {
    title: "Web deployment",
    detail: "Configure, preview, and install the public voice experience.",
  },
};

function dispatchLabel(
  state: AgentRuntimeSnapshot["dispatch"]["state"] | undefined,
) {
  if (!state) return "Connecting";
  return state.charAt(0).toUpperCase() + state.slice(1);
}

function dispatchTone(
  state: AgentRuntimeSnapshot["dispatch"]["state"] | undefined,
) {
  if (state === "running") return "text-[#059669]";
  if (state === "failed" || state === "missing") return "text-[#dc2626]";
  if (state === "pending" || state === "waiting") return "text-[#d97706]";
  return "text-[#64748b]";
}

function dispatchBadge(
  state: AgentRuntimeSnapshot["dispatch"]["state"] | undefined,
) {
  if (state === "running") return "bg-[#dcfce7] text-[#047857]";
  if (state === "failed" || state === "missing")
    return "bg-[#fee2e2] text-[#b91c1c]";
  if (state === "pending" || state === "waiting")
    return "bg-[#fef3c7] text-[#b45309]";
  return "bg-[#e2e8f0] text-[#475569]";
}

const flowSettings = [
  {
    field: "interruptions",
    title: "Interruptions",
    detail: "Allow callers to interrupt and keep the interruption message.",
  },
  {
    field: "userStartsFirst",
    title: "User starts first",
    detail: "Wait for caller speech before the agent opens.",
  },
  {
    field: "autoFillResponses",
    title: "Auto fill responses",
    detail: "Send short filler phrases when response generation is slow.",
  },
  {
    field: "agentCanTerminate",
    title: "Agent terminate call",
    detail: "Let the agent end a call after completion or repeated silence.",
  },
  {
    field: "voicemailHandling",
    title: "Voicemail handling",
    detail: "Detect voicemail on outbound calls and hang up immediately or leave a custom message.",
  },
  {
    field: "dtmfDial",
    title: "DTMF dial",
    detail: "Allow keypad dialing instructions for IVR navigation.",
  },
] satisfies { field: keyof AgentBehavior; title: string; detail: string }[];

const firstMessageModeOptions: SelectOption[] = [
  { value: "assistant-speaks-first", label: "Assistant speaks first" },
  { value: "user-speaks-first", label: "User speaks first" },
  { value: "model-generated", label: "Model generated" },
];

const endpointingModeOptions: SelectOption[] = [
  { value: "fast", label: "Fast" },
  { value: "balanced", label: "Balanced" },
  { value: "patient", label: "Patient" },
];

const voicemailActionOptions: SelectOption[] = [
  { value: "leave-message", label: "Leave message" },
  { value: "hangup", label: "Hang up" },
];

const commonTimezoneOptions: SelectOption[] = [
  { value: "UTC", label: "UTC" },
  { value: "Asia/Kolkata", label: "IST - India (Asia/Kolkata)" },
  { value: "America/New_York", label: "Eastern Time (America/New_York)" },
  { value: "America/Chicago", label: "Central Time (America/Chicago)" },
  { value: "America/Denver", label: "Mountain Time (America/Denver)" },
  { value: "America/Los_Angeles", label: "Pacific Time (America/Los_Angeles)" },
  { value: "Europe/London", label: "UK (Europe/London)" },
  { value: "Europe/Berlin", label: "Central Europe (Europe/Berlin)" },
  { value: "Asia/Dubai", label: "Gulf (Asia/Dubai)" },
  { value: "Asia/Singapore", label: "Singapore (Asia/Singapore)" },
  { value: "Australia/Sydney", label: "Sydney (Australia/Sydney)" },
];

const systemDynamicVariables = [
  "FromPhone",
  "ToPhone",
  "CallId",
  "SessionId",
  "AgentName",
  "CallDirection",
  "CurrentDate",
  "CurrentISODate",
  "CurrentTime",
  "CurrentHour",
  "CurrentDay",
  "CurrentMonth",
  "CurrentYear",
  "CurrentDateTime",
  "Timezone",
  "now",
  "date",
  "iso_date",
  "time",
  "current_hour",
  "day",
  "month",
  "year",
  "timezone",
  "current_time",
  "current_calendar",
];

const toolMethodOptions: AgentTool["method"][] = [
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
];
const toolParameterTypeOptions: AgentToolParameter["type"][] = [
  "string",
  "number",
  "boolean",
  "object",
];
const toolNamePattern = /^[a-zA-Z][a-zA-Z0-9_]{1,79}$/;
const keyNamePattern = /^[a-zA-Z][a-zA-Z0-9_]{0,79}$/;
const headerNamePattern = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

type HeaderDraft = { name: string; value: string };

function createEmptyToolDraft(): AgentTool {
  return {
    name: "",
    description: "",
    method: "POST",
    url: "",
    headers: {},
    timeoutSeconds: 8,
    enabled: true,
    parameters: [],
    runAfterCall: false,
    triggerOnCallerIntent: "",
    executeAfterMessage: false,
    excludeSessionId: true,
    messages: [],
  };
}

function createEmptyToolParameter(name = "param_1"): AgentToolParameter {
  return {
    name,
    type: "string",
    description: "",
    required: true,
  };
}

function nextParameterName(parameters: readonly AgentToolParameter[] = []) {
  let index = parameters.length + 1;
  while (parameters.some((parameter) => parameter.name === `param_${index}`)) {
    index += 1;
  }
  return `param_${index}`;
}

function headersToDrafts(headers: Record<string, string> = {}): HeaderDraft[] {
  return Object.entries(headers).map(([name, value]) => ({ name, value }));
}

function draftsToHeaders(
  drafts: readonly HeaderDraft[],
  keepIncomplete = false,
) {
  return Object.fromEntries(
    drafts
      .map((header) => [header.name.trim(), header.value.trim()] as const)
      .filter(([name, value]) =>
        keepIncomplete ? name || value : name && value,
      ),
  );
}

function isHttpUrl(value: string) {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

function sampleValueForParameter(parameter: AgentToolParameter) {
  if (parameter.type === "number") return 123;
  if (parameter.type === "boolean") return true;
  if (parameter.type === "object") return { sample: true };
  return `sample_${parameter.name || "value"}`;
}

function sampleArgsForTool(tool: AgentTool) {
  return Object.fromEntries(
    (tool.parameters ?? [])
      .filter((parameter) => keyNamePattern.test(parameter.name))
      .map((parameter) => [parameter.name, sampleValueForParameter(parameter)]),
  );
}

function normalizeTool(tool: AgentTool): AgentTool {
  return {
    ...tool,
    name: tool.name.trim(),
    description: tool.description.trim(),
    url: tool.url.trim(),
    headers: draftsToHeaders(headersToDrafts(tool.headers)),
    timeoutSeconds: Math.min(30, Math.max(1, Number(tool.timeoutSeconds) || 8)),
    enabled: tool.enabled !== false,
    parameters: (tool.parameters ?? []).map((parameter) => ({
      ...parameter,
      name: parameter.name.trim(),
      description: parameter.description.trim(),
      type: toolParameterTypeOptions.includes(parameter.type)
        ? parameter.type
        : "string",
      required: parameter.required === true,
    })),
    runAfterCall: tool.runAfterCall === true,
    triggerOnCallerIntent: tool.triggerOnCallerIntent === "whatsapp_details" ? "whatsapp_details" : "",
    executeAfterMessage: tool.executeAfterMessage === true,
    excludeSessionId: tool.excludeSessionId !== false,
    messages: (tool.messages ?? [])
      .map((message) => message.trim())
      .filter(Boolean)
      .slice(0, 5),
  };
}

function createWidgetPublicKey() {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().replace(/-/g, "")
      : Array.from({ length: 32 }, () =>
        Math.floor(Math.random() * 16).toString(16),
      ).join("");
  return `wpk_${random}`;
}

function getTimezoneOptions(timezone: string): SelectOption[] {
  const selected = timezone || "UTC";
  return commonTimezoneOptions.some(
    (option) => getSelectOptionValue(option) === selected,
  )
    ? commonTimezoneOptions
    : [
      { value: selected, label: `Custom (${selected})` },
      ...commonTimezoneOptions,
    ];
}

function noticeToast(value: string) {
  const normalized = value.toLowerCase();
  const isError =
    /could not|failed|invalid|must|cannot|can't|expired|error/.test(normalized);
  const isWarning = /warning|paused|missing|needs|requires|wait/.test(
    normalized,
  );
  const isBusy = /saving|syncing|testing|loading/.test(normalized);
  if (isError) {
    return {
      title: "Needs attention",
      dot: "bg-[#dc2626]",
      panel: "border-[#fecdd3] bg-[#fff1f2] text-[#991b1b]",
      body: "text-[#7f1d1d]",
      button: "text-[#991b1b] hover:bg-[#ffe4e6]",
    };
  }
  if (isWarning) {
    return {
      title: "Check this",
      dot: "bg-[#d97706]",
      panel: "border-[#fde68a] bg-[#fffbeb] text-[#92400e]",
      body: "text-[#78350f]",
      button: "text-[#92400e] hover:bg-[#fef3c7]",
    };
  }
  if (isBusy) {
    return {
      title: "Working",
      dot: "bg-[#118778]",
      panel: "border-[#b8c8c3] bg-[#edf7f4] text-[#0e7490]",
      body: "text-[#155e75]",
      button: "text-[#0e7490] hover:bg-[#cffafe]",
    };
  }
  return {
    title: "Done",
    dot: "bg-[#059669]",
    panel: "border-[#bbf7d0] bg-[#ecfdf5] text-[#047857]",
    body: "text-[#064e3b]",
    button: "text-[#047857] hover:bg-[#dcfce7]",
  };
}

type IconName =
  | "agent"
  | "check"
  | "close"
  | "edit"
  | "plus"
  | "save"
  | "phone"
  | "play"
  | "route"
  | "tool"
  | "book"
  | "shield"
  | "code"
  | "copy"
  | "widget";

function Icon({ icon }: { icon: IconName }) {
  const iconClass = "size-4 fill-none stroke-current stroke-2";

  if (icon === "check") {
    return (
      <svg className={iconClass} viewBox="0 0 24 24" aria-hidden="true">
        <path d="m5 12 4 4L19 6" />
      </svg>
    );
  }

  if (icon === "close") {
    return (
      <svg className={iconClass} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 6 18 18M18 6 6 18" />
      </svg>
    );
  }

  if (icon === "edit") {
    return (
      <svg className={iconClass} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" />
      </svg>
    );
  }

  if (icon === "plus") {
    return (
      <svg className={iconClass} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 5v14M5 12h14" />
      </svg>
    );
  }

  if (icon === "save") {
    return (
      <svg className={iconClass} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 3h12l2 2v16H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
        <path d="M8 3v6h8V3M8 21v-7h8v7" />
      </svg>
    );
  }

  if (icon === "phone") {
    return (
      <svg className={iconClass} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6.6 4.8 9 7.2a2 2 0 0 1 .4 2.2l-.8 1.7a12 12 0 0 0 5.3 5.3l1.7-.8a2 2 0 0 1 2.2.4l2.4 2.4a1.8 1.8 0 0 1-.2 2.7c-1 .7-2.2 1-3.6.8C9.4 20.7 3.3 14.6 2.1 7.6 1.9 6.2 2.2 5 2.9 4a1.8 1.8 0 0 1 2.7-.2Z" />
      </svg>
    );
  }

  if (icon === "play") {
    return (
      <svg className={iconClass} viewBox="0 0 24 24" aria-hidden="true">
        <path d="m8 5 11 7L8 19V5Z" />
      </svg>
    );
  }

  if (icon === "route") {
    return (
      <svg className={iconClass} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 5a3 3 0 1 0 0 6h12a3 3 0 1 1 0 6H8" />
        <path d="M8 15 5 18l3 3" />
      </svg>
    );
  }

  if (icon === "tool") {
    return (
      <svg className={iconClass} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M14.7 6.3a4 4 0 0 0-5 5L4 17v3h3l5.7-5.7a4 4 0 0 0 5-5l-2.5 2.5-3-3 2.5-2.5Z" />
      </svg>
    );
  }

  if (icon === "book") {
    return (
      <svg className={iconClass} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 4h11a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3V5a1 1 0 0 1 1-1Z" />
        <path d="M7 17h12M8 8h7M8 12h5" />
      </svg>
    );
  }

  if (icon === "shield") {
    return (
      <svg className={iconClass} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 3 5 6v5c0 4.4 2.8 8.4 7 10 4.2-1.6 7-5.6 7-10V6l-7-3Z" />
        <path d="m9 12 2 2 4-5" />
      </svg>
    );
  }

  if (icon === "code") {
    return (
      <svg className={iconClass} viewBox="0 0 24 24" aria-hidden="true">
        <path d="m8 9-4 3 4 3M16 9l4 3-4 3M14 5l-4 14" />
      </svg>
    );
  }

  if (icon === "copy") {
    return (
      <svg className={iconClass} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M8 8h10v12H8z" />
        <path d="M6 16H4V4h12v2" />
      </svg>
    );
  }

  if (icon === "widget") {
    return (
      <svg className={iconClass} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 5h14v10H5z" />
        <path d="M8 19h8M12 15v4" />
        <path d="M9 10h.01M12 10h.01M15 10h.01" />
      </svg>
    );
  }

  return (
    <svg className={iconClass} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 10h10a3 3 0 0 1 3 3v4a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-4a3 3 0 0 1 3-3Z" />
      <path d="M12 10V6M9 6h6M8.5 15h.01M15.5 15h.01" />
    </svg>
  );
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function getStatusTone(status: AgentStatus) {
  if (status === "Live") {
    return {
      dot: "bg-[#059669]",
      badge: "bg-[#ecfdf5] text-[#047857]",
      text: "text-[#059669]",
    };
  }

  if (status === "Draft") {
    return {
      dot: "bg-[#d97706]",
      badge: "bg-[#fff7ed] text-[#c2410c]",
      text: "text-[#d97706]",
    };
  }

  return {
    dot: "bg-[#64748b]",
    badge: "bg-[#f1f5f9] text-[#475569]",
    text: "text-[#64748b]",
  };
}

function cleanRuntimeLabel(value: string) {
  return value
    .replaceAll("\u00e2\u2020\u2019", "→")
    .replaceAll("\u00c3\u00a2\u00c2\u2020\u00c2\u2019", "→")
    .replaceAll(" -> ", " → ");
}

function ToggleRow({
  title,
  detail,
  enabled,
  disabled = false,
  compact = false,
  onChange,
}: {
  title: string;
  detail: string;
  enabled: boolean;
  disabled?: boolean;
  compact?: boolean;
  onChange?: (enabled: boolean) => void;
}) {
  return (
    <label
      className={`group grid grid-cols-[minmax(0,1fr)_44px] items-start gap-3 transition ${compact ? "py-3" : "rounded-lg border border-[#e6ecea] bg-white p-3"} ${disabled
        ? "cursor-not-allowed opacity-60"
        : compact
          ? "cursor-pointer"
          : "cursor-pointer hover:border-[#b8c8c3] hover:bg-[#f8fbff]"
        }`}
    >
      <span className="min-w-0">
        <span className="app-strong block">{title}</span>
        <span className="app-caption block">{detail}</span>
      </span>
      <input
        className="peer sr-only accent-[#2563eb]"
        type="checkbox"
        checked={enabled}
        disabled={disabled}
        onChange={
          onChange ? (event) => onChange(event.target.checked) : undefined
        }
      />
      <span
        aria-hidden="true"
        className={`relative mt-0.5 h-6 w-11 rounded-full transition peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#2563eb] ${enabled ? "bg-[#118778]" : "bg-[#cbd5e1]"
          }`}
      >
        <span
          className={`absolute top-1 size-4 rounded-full bg-[#ffffff] shadow-sm transition ${enabled ? "left-6" : "left-1"
            }`}
        />
      </span>
    </label>
  );
}

function BehaviorPanel({
  title,
  detail,
  icon,
  children,
}: {
  title: string;
  detail: string;
  icon: IconName;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-[#dbe4e1] bg-white">
      <div className="flex items-center gap-3 border-b border-[#edf0f5] bg-white px-4 py-3.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#edf7f4] text-[#0e6f62]">
          <Icon icon={icon} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="app-section-title m-0">{title}</h3>
          <span className="app-caption">{detail}</span>
        </div>
      </div>
      <div className="grid gap-4 bg-[#fbfbfe] p-4">{children}</div>
    </section>
  );
}

function BehaviorMetric({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "sky" | "green" | "amber" | "slate";
}) {
  const toneClass = {
    sky: "text-[#0e6f62]",
    green: "text-[#047857]",
    amber: "text-[#b45309]",
    slate: "text-[#334155]",
  }[tone];

  return (
    <div className={`bg-white px-4 py-3 ${toneClass}`}>
      <span className="app-label block opacity-80">{label}</span>
      <strong className="app-strong mt-0.5 block truncate text-current">
        {value}
      </strong>
    </div>
  );
}

function SelectField({
  label,
  defaultValue,
  options,
  value,
  onChange,
}: {
  label: string;
  defaultValue: string;
  options: SelectOption[];
  value?: string;
  onChange?: (value: string) => void;
}) {
  return (
    <label className="app-label grid gap-2">
      <span>{label}</span>
      <span className="relative block">
        <select
          className="app-control-text min-h-10 w-full appearance-none rounded-lg border border-[#dbe4e1] bg-white py-2 pr-10 pl-3 text-black outline-none transition hover:border-[#c4c8db] focus:border-[#118778] focus:ring-4 focus:ring-[#118778]/10"
          {...(value === undefined ? { defaultValue } : { value })}
          onChange={
            onChange ? (event) => onChange(event.target.value) : undefined
          }
        >
          {options.map((option) => (
            <option
              key={getSelectOptionValue(option)}
              value={getSelectOptionValue(option)}
              disabled={getSelectOptionDisabled(option)}
            >
              {getSelectOptionLabel(option)}
            </option>
          ))}
        </select>
        <svg
          className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-[#737789]"
          viewBox="0 0 20 20"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="m6 8 4 4 4-4"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </label>
  );
}

const modelPresentation: Record<string, { label: string; detail: string }> = {
  eleven_flash_v2_5: {
    label: "Eleven Flash v2.5",
    detail: "Hindi and Tamil · No Kannada support",
  },
  eleven_flash_v2: {
    label: "Eleven Flash v2",
    detail: "Lowest-latency English TTS",
  },
  eleven_turbo_v2_5: {
    label: "Eleven Turbo v2.5",
    detail: "Hindi and Tamil · No Kannada support",
  },
  eleven_turbo_v2: {
    label: "Eleven Turbo v2 (deprecated)",
    detail: "Use Eleven Flash v2 for lower latency",
  },
  eleven_multilingual_v2: {
    label: "Eleven Multilingual v2",
    detail: "Higher voice quality · Hindi and Tamil · No Kannada support",
  },
  eleven_v3_conversational: {
    label: "Eleven v3 Conversational",
    detail: "Expressive realtime conversation model",
  },
  eleven_v3: {
    label: "Eleven v3",
    detail: "Kannada and 70+ languages",
  },
  scribe_v2_realtime: {
    label: "Scribe v2 Realtime (recommended)",
    detail: "~150 ms streaming transcription",
  },
  scribe_v2: {
    label: "Scribe v2 (batch)",
    detail: "High-accuracy transcription with higher turn latency",
  },
  scribe_v2_medical: {
    label: "Scribe v2 Medical (batch)",
    detail: "Clinical transcription with higher turn latency",
  },
  scribe_v1: {
    label: "Scribe v1",
    detail: "Use Scribe v2 or Scribe v2 Realtime",
  },
  "finch_indic_1.0": {
    label: "Finch Indic 1.0 (recommended)",
    detail: "Realtime streaming STT · English (IN) & 11 Indian languages",
  },
  "finch_global_1.0": {
    label: "Finch Global 1.0",
    detail: "Realtime streaming STT · US/UK/AU English & European languages",
  },
  "falcon-2.1": {
    label: "Murf Falcon 2.1 (recommended)",
    detail: "Ultra-low latency (~100 ms TTFA) conversational TTS",
  },
  "falcon-2": {
    label: "Murf Falcon 2",
    detail: "Realtime streaming conversational TTS",
  },
};

function modelDisplayLabel(model: string) {
  return modelPresentation[model]?.label ?? model;
}

function VoiceChoiceList({
  options,
  profiles,
  value,
  previewingVoice,
  previewKey,
  onChange,
  onPreview,
}: {
  options: SelectOption[];
  profiles: readonly VoiceProfile[];
  value: string;
  previewingVoice: string;
  previewKey: (voice: string) => string;
  onChange: (voice: string) => void;
  onPreview: (voice: string) => void;
}) {
  const profilesByValue = new Map(
    profiles.map((profile) => [profile.value, profile]),
  );

  return (
    <div className="max-h-[440px] overflow-y-auto border-y border-[#e6ecea]">
      {options.map((option) => {
        const voice = getSelectOptionValue(option);
        const parts = splitVoiceOptionLabel(getSelectOptionLabel(option));
        const profile = profilesByValue.get(voice);
        const active = voice === value;
        const isPreviewing = previewingVoice === previewKey(voice);
        const primaryLanguages = new Set(profile?.languageLabels ?? []);
        const additionallyVerified = (
          profile?.verifiedLanguageLabels ?? []
        ).filter((language) => !primaryLanguages.has(language));
        const detail = [
          parts.detail,
          additionallyVerified.length
            ? `Also verified: ${additionallyVerified.join(", ")}`
            : "",
          profile?.model,
          profile?.source,
          profile?.qualityTier,
          profile?.gender,
          profile?.accent,
          profile?.tone,
        ]
          .filter(Boolean)
          .join(" / ");
        return (
          <div
            key={voice}
            className={`grid min-h-16 grid-cols-[minmax(0,1fr)_44px] items-center border-b border-[#eef2f7] last:border-b-0 ${active ? "bg-[#edf7f4]" : "bg-white"
              }`}
          >
            <button
              className="grid min-w-0 grid-cols-[40px_minmax(0,1fr)] items-center gap-3 px-3 py-2 text-left transition hover:bg-[#f8fafc]"
              type="button"
              aria-pressed={active}
              onClick={() => onChange(voice)}
            >
              <span
                className={`grid size-10 place-items-center rounded-lg text-sm font-bold ${active ? "bg-[#118778] text-white" : "bg-[#eef2f7] text-[#64748b]"}`}
              >
                {(parts.name || voice).slice(0, 1).toUpperCase()}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-[#0f172a]">
                  {parts.name}
                </span>
                <span className="block text-xs font-medium leading-5 text-[#64748b]">
                  {detail || profile?.category || "Available voice"}
                </span>
              </span>
            </button>
            <button
              className="grid size-9 place-items-center rounded-lg text-[#118778] transition hover:bg-white disabled:cursor-wait disabled:opacity-50"
              type="button"
              aria-label={`Preview ${parts.name}`}
              title={isPreviewing ? "Loading preview" : "Preview voice"}
              disabled={isPreviewing}
              onClick={() => onPreview(voice)}
            >
              <Icon icon="play" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

function StackConfigurationModal({
  stack,
  agent,
  catalog,
  languageCatalog,
  languageOptions,
  previewingVoice,
  saving,
  dirty,
  onChange,
  onLanguageChange,
  onPipelineModeChange,
  onPreview,
  onVoiceCloned,
  onClose,
  onSave,
}: {
  stack: StackConfig;
  agent: VoiceAgent;
  catalog: ModelCatalog;
  languageCatalog: VoiceLanguageOption[];
  languageOptions: SelectOption[];
  previewingVoice: string;
  saving: boolean;
  dirty: boolean;
  onChange: (changes: Partial<VoiceAgent>) => void;
  onLanguageChange: (language: string) => void;
  onPipelineModeChange: (mode: PipelineMode) => void;
  onPreview: (
    input: Pick<VoicePreviewRequest, "mode" | "provider" | "model"> & {
      voice?: string;
    },
  ) => void;
  onVoiceCloned: (profile: VoiceProfile) => void;
  onClose: () => void;
  onSave: () => void;
}) {
  const realtime = agent.pipelineMode === "realtime";
  const layer: keyof ModelCatalog = realtime
    ? "realtime"
    : stack === "llm"
      ? "llm"
      : stack === "stt"
        ? "stt"
        : "tts";
  const providers = catalog[layer];
  const providerId = realtime
    ? agent.realtimeProvider
    : stack === "llm"
      ? agent.llmProvider
      : stack === "stt"
        ? agent.sttProvider
        : agent.ttsProvider;
  const provider = getProvider(catalog, layer, providerId);
  const selectedModel = realtime
    ? agent.realtimeModel
    : stack === "llm"
      ? agent.llmModel
      : stack === "stt"
        ? agent.sttModel
        : agent.ttsModel;
  const effectiveLanguage = agent.multilingualEnabled
    ? "Multilingual"
    : agent.language;
  const modelOptions = useMemo(
    () =>
      stack === "stt" && provider.provider === "deepgram"
        ? deepgramModelsForLanguage(
          provider.models,
          effectiveLanguage,
          languageCatalog,
        )
        : stack === "stt" && provider.provider === "cartesia"
          ? cartesiaSttModelsForLanguage(
            provider.models,
            effectiveLanguage,
            languageCatalog,
          )
          : [...provider.models],
    [
      effectiveLanguage,
      languageCatalog,
      provider.models,
      provider.provider,
      stack,
    ],
  );
  const selectedModelValue = modelOptions.includes(selectedModel)
    ? selectedModel
    : (modelOptions[0] ?? selectedModel);
  const title =
    stack === "llm"
      ? "Agent LLM"
      : stack === "stt"
        ? "Agent STT"
        : realtime
          ? "Agent Realtime Voice"
          : "Agent TTS & Voice";
  const languageName = languageDisplayName(agent.language, languageCatalog);
  const normalizedLanguageOptions = languageOptions.map((option) =>
    typeof option === "string" ? { value: option, label: option } : option,
  );
  const selectedModelLanguages = providerLanguagesForModel(
    provider,
    selectedModelValue,
  );
  const primaryLanguageOptions = (
    stack !== "llm" && selectedModelLanguages.length
      ? selectedModelLanguages.map((language) => ({
        value: language.value,
        label:
          language.code === "unknown"
            ? language.label
            : `${language.label} (${language.code})`,
      }))
      : normalizedLanguageOptions
  ).filter((option) => option.value !== "Multilingual");
  const allowedLanguageOptions = normalizedLanguageOptions.filter(
    (option) => option.value !== "Multilingual",
  );

  useEffect(() => {
    if (stack === "stt" && selectedModelValue !== selectedModel) {
      onChange({ sttModel: selectedModelValue });
    }
  }, [onChange, selectedModel, selectedModelValue, stack]);

  useEffect(() => {
    if (
      stack !== "voice" ||
      realtime ||
      modelSupportsLanguage(
        provider,
        selectedModelValue,
        agent.language,
        languageCatalog,
      )
    )
      return;
    const compatibleModel = modelForLanguage(
      provider,
      agent.language,
      languageCatalog,
    );
    if (compatibleModel && compatibleModel !== selectedModelValue) {
      onChange({ ttsModel: compatibleModel });
    }
  }, [
    agent.language,
    languageCatalog,
    onChange,
    provider,
    realtime,
    selectedModelValue,
    stack,
  ]);

  const selectProvider = (nextProviderId: string) => {
    const next = getProvider(catalog, layer, nextProviderId);
    if (realtime) {
      const voices = getVoices(
        catalog,
        "realtime",
        nextProviderId,
        next.models[0],
        effectiveLanguage,
        languageCatalog,
      );
      onChange({
        realtimeProvider: nextProviderId as RealtimeProvider,
        realtimeModel: next.models[0],
        voice: voices.includes(agent.voice)
          ? agent.voice
          : (voices[0] ?? agent.voice),
      });
      return;
    }
    if (stack === "llm") {
      onChange({
        llmProvider: nextProviderId as PipelineProvider,
        llmModel: next.models[0],
      });
      return;
    }
    if (stack === "stt") {
      const nextLanguage = next.languages?.length
        ? coerceLanguage(
          agent.language,
          next.languages.filter(
            (language) => language.value !== "Multilingual",
          ),
        )
        : agent.language;
      const nextModel = normalizeSttModelForLanguage(
        nextProviderId,
        next.models[0],
        agent.multilingualEnabled ? "Multilingual" : nextLanguage,
        languageCatalog,
      );
      onChange({
        sttProvider: nextProviderId as SttProvider,
        sttModel: nextModel,
        language: nextLanguage,
      });
      return;
    }

    const nextModel = modelForLanguage(next, agent.language, languageCatalog);
    const nextLanguages = providerLanguagesForModel(next, nextModel);
    const nextLanguage = nextLanguages.length
      ? coerceLanguage(
        agent.language,
        nextLanguages.filter((language) => language.value !== "Multilingual"),
      )
      : agent.language;
    const voices = getVoices(
      catalog,
      "tts",
      nextProviderId,
      nextModel,
      agent.multilingualEnabled ? "Multilingual" : nextLanguage,
      languageCatalog,
    );
    onChange({
      ttsProvider: nextProviderId as PipelineProvider,
      ttsModel: nextModel,
      language: nextLanguage,
      voice: voices.includes(agent.voice)
        ? agent.voice
        : (voices[0] ?? agent.voice),
    });
  };

  const selectModel = (model: string) => {
    if (realtime) {
      const voices = getVoices(
        catalog,
        "realtime",
        agent.realtimeProvider,
        model,
        effectiveLanguage,
        languageCatalog,
      );
      onChange({
        realtimeModel: model,
        voice: voices.includes(agent.voice)
          ? agent.voice
          : (voices[0] ?? agent.voice),
      });
    } else if (stack === "llm") {
      onChange({ llmModel: model });
    } else if (stack === "stt") {
      onChange({
        sttModel: normalizeSttModelForLanguage(
          provider.provider,
          model,
          effectiveLanguage,
          languageCatalog,
        ),
      });
    } else {
      const modelLanguages = providerLanguagesForModel(provider, model);
      const nextLanguage = modelLanguages.length
        ? coerceLanguage(
          agent.language,
          modelLanguages.filter(
            (language) => language.value !== "Multilingual",
          ),
        )
        : agent.language;
      const voices = getVoices(
        catalog,
        "tts",
        agent.ttsProvider,
        model,
        agent.multilingualEnabled ? "Multilingual" : nextLanguage,
        languageCatalog,
      );
      onChange({
        ttsModel: model,
        language: nextLanguage,
        voice: voices.includes(agent.voice)
          ? agent.voice
          : (voices[0] ?? agent.voice),
      });
    }
  };

  const voiceLayer = realtime ? "realtime" : "tts";
  const voiceProviderId = realtime ? agent.realtimeProvider : agent.ttsProvider;
  const voiceModel = realtime ? agent.realtimeModel : agent.ttsModel;
  const voices =
    stack === "voice"
      ? getDisplayedVoices(
        catalog,
        voiceLayer,
        voiceProviderId,
        voiceModel,
        effectiveLanguage,
        languageCatalog,
      )
      : [];
  const languageSpecificVoices =
    stack === "voice"
      ? getLanguageSpecificVoices(
        catalog,
        voiceLayer,
        voiceProviderId,
        effectiveLanguage,
        languageCatalog,
      )
      : [];
  const profiles = stack === "voice" ? (provider.voiceProfiles ?? []) : [];
  const voiceOptions =
    stack === "voice"
      ? voiceSelectOptions(
        voices,
        profiles,
        effectiveLanguage,
        languageCatalog,
        languageSpecificVoices,
      )
      : [];
  const previewMode: PipelineMode = realtime ? "realtime" : "pipeline";
  const previewProvider = voiceProviderId as
    RealtimeProvider | PipelineProvider;
  const modelForVoice = (voice: string) => {
    if (voiceModel) {
      return voiceModel;
    }
    const profileModel = profiles.find(
      (profile) => profile.value === voice,
    )?.model;
    return profileModel && provider.models.includes(profileModel)
      ? profileModel
      : provider.models[0] ?? "";
  };
  const previewKey = (voice: string) =>
    [
      agent.id,
      previewMode,
      previewProvider,
      modelForVoice(voice),
      voice,
      agent.language,
      agent.voiceSpeed,
    ].join(":");
  const noElevenLabsLanguageVoice =
    stack === "voice" &&
    provider.provider === "elevenlabs" &&
    !agent.multilingualEnabled &&
    languageSpecificVoices.length === 0 &&
    !agent.language.toLowerCase().startsWith("english");
  const sarvamDynamicLanguageTts =
    agent.pipelineMode === "pipeline" &&
    agent.ttsProvider === "sarvam" &&
    agent.multilingualEnabled &&
    agent.languageSwitchingEnabled &&
    new Set(
      agent.supportedLanguages.filter(
        (language) => language && language !== "Multilingual",
      ),
    ).size > 1;
  const selectLanguage = (language: string) => {
    onLanguageChange(language);
  };
  const setMultilingualEnabled = (enabled: boolean) => {
    const nextLanguage = enabled ? "Multilingual" : agent.language;
    onChange({
      multilingualEnabled: enabled,
      languageSwitchingEnabled: enabled
        ? agent.languageSwitchingEnabled
        : false,
      supportedLanguages: [
        ...new Set([agent.language, ...agent.supportedLanguages]),
      ],
      sttModel: normalizeSttModelForLanguage(
        agent.sttProvider,
        agent.sttModel,
        nextLanguage,
        languageCatalog,
      ),
    });
  };
  const toggleAllowedLanguage = (language: string, enabled: boolean) => {
    const nextLanguages = enabled
      ? [...new Set([...agent.supportedLanguages, language])]
      : agent.supportedLanguages.filter((item) => item !== language);
    onChange({
      supportedLanguages: [...new Set([agent.language, ...nextLanguages])],
    });
  };

  return (
    <div
      className="agent-stack-config-backdrop fixed inset-0 z-80 grid place-items-center bg-[#0f172a]/35 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <section
        className="agent-stack-config-dialog grid max-h-[calc(100vh-32px)] w-full max-w-4xl grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden rounded-xl border border-[#dbe2ea] bg-white shadow-[0_24px_80px_rgba(15,23,42,0.24)]"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="agent-stack-config-header flex flex-col gap-4 border-b border-[#e6ecea] px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h3 className="m-0 text-xl font-bold text-[#0f172a] sm:text-2xl">
              {title}
            </h3>
            <p className="mt-1 mb-0 text-sm font-medium text-[#64748b]">
              {stack === "voice"
                ? agent.multilingualEnabled
                  ? "Showing multilingual voices for the selected allowed languages."
                  : `Showing voices for ${languageName}. Language-specific choices appear first.`
                : stack === "stt"
                  ? `Configure speech recognition for ${languageName}.`
                  : "Choose the provider and model used for agent reasoning."}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <div className="agent-stack-config-mode-list flex rounded-lg border border-[#dbe4e1] bg-[#f8fafc] p-1">
              {(["pipeline", "realtime"] as const).map((mode) => (
              <button
                  key={mode}
                  className={`agent-stack-config-mode min-h-8 rounded-md px-3 text-xs font-semibold capitalize transition ${agent.pipelineMode === mode
                    ? "bg-[#118778] text-white shadow-sm"
                    : "text-[#64748b] hover:bg-white hover:text-[#0f172a]"
                    }`}
                  type="button"
                  aria-pressed={agent.pipelineMode === mode}
                  onClick={() => onPipelineModeChange(mode)}
                >
                  {mode}
                </button>
              ))}
            </div>
            <button
              className="agent-stack-config-close grid size-10 place-items-center rounded-lg border border-[#dbe4e1] bg-white text-[#64748b] transition hover:border-[#9fcfc3] hover:text-[#0e6f62]"
              type="button"
              onClick={onClose}
              aria-label="Close configuration"
            >
              <Icon icon="close" />
            </button>
          </div>
        </header>

        <div className="min-h-0 overflow-y-auto overscroll-contain">
          <main className="p-4 sm:p-6">
            <div className="mx-auto grid max-w-4xl gap-5">
              <section className="agent-stack-config-panel overflow-hidden rounded-xl border border-[#dbe4e1] bg-white">
                <div className="agent-stack-config-panel-heading border-b border-[#edf0f5] bg-[#fafcfb] px-4 py-3 sm:px-5">
                  <h4 className="app-section-title m-0">Model configuration</h4>
                  <p className="app-caption mt-1 mb-0">
                    Select one connected provider and one model. Changes apply
                    after you save.
                  </p>
                </div>
                <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
                  <SelectField
                    label="Provider"
                    defaultValue={providerId}
                    value={providerId}
                    onChange={selectProvider}
                    options={providers.map((item) => ({
                      value: item.provider,
                      label: `${item.label} — ${item.configured ? "Connected" : "Not connected"}`,
                      disabled: !item.configured,
                    }))}
                  />
                  <SelectField
                    label={
                      stack === "voice"
                        ? "Voice model"
                        : stack === "stt"
                          ? "Speech recognition model"
                          : "Language model"
                    }
                    defaultValue={selectedModelValue}
                    value={selectedModelValue}
                    onChange={selectModel}
                    options={modelOptions.map((model) => ({
                      value: model,
                      label: modelDisplayLabel(model),
                    }))}
                  />
                </div>
              </section>

              {stack === "voice" ? (
                <section className="grid gap-4 rounded-xl border border-[#dbe4e1] bg-[#fafcfb] p-4 sm:p-5">
                  <div>
                    <h4 className="app-section-title m-0">Language settings</h4>
                    <p className="app-caption mt-1 mb-0">
                      Set the language used for speech output and optional
                      multilingual conversations.
                    </p>
                  </div>
                  <SelectField
                    label="Primary language"
                    defaultValue={agent.language}
                    value={agent.language}
                    onChange={selectLanguage}
                    options={primaryLanguageOptions}
                  />
                  <div className="grid gap-3 lg:grid-cols-2">
                    <ToggleRow
                      title="Multilingual"
                      detail="Understand and speak only the languages selected below."
                      enabled={agent.multilingualEnabled}
                      onChange={setMultilingualEnabled}
                    />
                    <ToggleRow
                      title="Automatic language switching"
                      detail="Follow the caller when they change to another allowed language."
                      enabled={agent.languageSwitchingEnabled}
                      disabled={!agent.multilingualEnabled}
                      onChange={(languageSwitchingEnabled) =>
                        onChange({ languageSwitchingEnabled })
                      }
                    />
                  </div>
                  {sarvamDynamicLanguageTts ? (
                    <p className="m-0 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                      Sarvam TTS remains selected. The worker sends its
                      supported language code for each reply, so choose a voice
                      that supports every allowed language.
                    </p>
                  ) : null}
                  {agent.multilingualEnabled ? (
                    <div>
                      <div className="mb-2 flex items-center justify-between gap-3">
                        <span className="app-label">Allowed languages</span>
                        <span className="app-caption">
                          {agent.supportedLanguages.length} selected
                        </span>
                      </div>
                      <div className="grid gap-2 rounded-lg border border-[#dbe4e1] bg-white p-2 sm:grid-cols-2">
                        {allowedLanguageOptions.map((option) => {
                          const required = option.value === agent.language;
                          const checked =
                            required ||
                            agent.supportedLanguages.includes(option.value);
                          return (
                            <label
                              className={`flex min-h-10 items-center gap-2 rounded-md border px-3 text-sm font-semibold transition ${checked
                                ? "border-[#9fcfc3] bg-[#edf7f4] text-[#0e6f62]"
                                : "border-[#e6ecea] bg-white text-[#475569] hover:border-[#9fcfc3]"
                                } ${required ? "cursor-not-allowed" : "cursor-pointer"}`}
                              key={option.value}
                            >
                              <input
                                className="size-4 accent-[#118778]"
                                type="checkbox"
                                checked={checked}
                                disabled={required}
                                onChange={(event) =>
                                  toggleAllowedLanguage(
                                    option.value,
                                    event.target.checked,
                                  )
                                }
                              />
                              <span className="min-w-0 truncate">
                                {option.label}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}
                </section>
              ) : null}

              {noElevenLabsLanguageVoice ? (
                <div className="rounded-lg border border-[#fde68a] bg-[#fffbeb] px-3 py-2 text-sm font-medium text-[#92400e]">
                  No voice is tagged as primarily trained for {languageName}. A
                  multilingual voice may still speak it, but pronunciation and
                  accent quality can be worse.
                </div>
              ) : null}

              {stack === "voice" &&
                provider.provider === "elevenlabs" &&
                languageSpecificVoices.length > 0 ? (
                <div className="rounded-lg border border-[#9fcfc3] bg-[#edf7f4] px-3 py-2 text-sm font-medium text-[#0e6f62]">
                  “Best for” is the primary/native training language. “Also
                  verified” names every other language ElevenLabs reports for
                  that voice, but those may not have a native accent. Match
                  “Best for” to the agent language for better pronunciation. A
                  library voice is added when you save.
                </div>
              ) : null}

              {stack === "voice" && provider.provider === "elevenlabs" ? (
                <ElevenLabsVoiceClonePanel
                  configured={provider.configured}
                  language={agent.language}
                  onCloned={onVoiceCloned}
                />
              ) : null}

              {stack === "voice" && provider.provider === "sarvam" ? (
                <SarvamVoiceClonePanel
                  configured={provider.configured}
                  language={agent.language}
                  onCloned={onVoiceCloned}
                />
              ) : null}

              {stack === "voice" ? (
                <section className="overflow-hidden rounded-xl border border-[#dbe4e1] bg-white">
                  <div className="flex items-center justify-between gap-3 border-b border-[#edf0f5] bg-[#fafcfb] px-4 py-3 sm:px-5">
                    <span className="app-label">
                      {provider.provider === "elevenlabs"
                        ? "Your voices + Curated Voice Library"
                        : "Available voices"}
                    </span>
                    <span className="app-caption">
                      {languageSpecificVoices.length
                        ? `${languageSpecificVoices.length} best for ${languageName} / ${voices.length} total`
                        : `${voices.length} voices`}
                    </span>
                  </div>
                  <div className="p-2 sm:p-3">
                    <VoiceChoiceList
                      options={voiceOptions}
                      profiles={profiles}
                      value={agent.voice}
                      previewingVoice={previewingVoice}
                      previewKey={previewKey}
                      onChange={(voice) => {
                        const model = modelForVoice(voice);
                        onChange(
                          realtime
                            ? { voice, realtimeModel: model }
                            : { voice, ttsModel: model },
                        );
                      }}
                      onPreview={(voice) =>
                        onPreview({
                          mode: previewMode,
                          provider: previewProvider,
                          model: modelForVoice(voice),
                          voice,
                        })
                      }
                    />
                  </div>
                </section>
              ) : null}
            </div>
          </main>
        </div>

        <footer className="agent-stack-config-footer flex flex-col-reverse gap-2 border-t border-[#e6ecea] bg-[#fbfdff] px-5 py-4 sm:flex-row sm:justify-end">
          <button
            className="agent-stack-config-cancel app-button-text rounded-lg border border-[#dbe4e1] bg-white px-4 py-2.5 text-[#475569] transition hover:bg-[#f8fafc]"
            type="button"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            className="agent-stack-config-save app-button-text rounded-lg bg-[#2563eb] px-4 py-2.5 text-white shadow-sm transition hover:bg-[#1d4ed8] disabled:cursor-not-allowed disabled:opacity-60"
            type="button"
            disabled={saving || !dirty}
            onClick={onSave}
          >
            {saving ? "Saving..." : dirty ? "Save changes" : "Saved"}
          </button>
        </footer>
      </section>
    </div>
  );
}

function SliderField({
  label,
  value,
  min,
  max,
  step,
  valueText,
  disabled,
  title,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  valueText?: string;
  disabled?: boolean;
  title?: string;
  onChange: (value: number) => void;
}) {
  return (
    <label
      className="app-label grid gap-2 rounded-lg border border-[#e6ecea] bg-white p-3"
      title={title}
    >
      <span className="flex min-w-0 items-center justify-between gap-3">
        <span className="truncate">{label}</span>
        <strong className="app-strong shrink-0 rounded-md bg-[#edf7f4] px-2 py-1 text-[#0e6f62]">
          {valueText ?? value}
        </strong>
      </span>
      <input
        className="h-2 w-full cursor-pointer accent-[#118778] disabled:cursor-not-allowed disabled:opacity-50"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        title={title}
        onChange={(event) =>
          onChange(
            clampNumericInput(event.target.value, {
              min,
              max,
              fallback: value,
            }),
          )
        }
      />
    </label>
  );
}

function InputField({
  label,
  defaultValue,
  placeholder,
  type = "text",
  min,
  max,
  step,
  disabled,
  title,
  value,
  onChange,
}: {
  label: string;
  defaultValue?: string;
  placeholder?: string;
  type?: string;
  min?: number | string;
  max?: number | string;
  step?: number | string;
  disabled?: boolean;
  title?: string;
  value?: string;
  onChange?: (value: string) => void;
}) {
  return (
    <label className="app-label grid gap-2" title={title}>
      <span>{label}</span>
      <input
        className="app-control-text min-h-10 rounded-lg border border-[#dbe4e1] bg-white px-3 text-black outline-none transition focus:border-[#118778] focus:ring-4 focus:ring-[#118778]/10 disabled:cursor-not-allowed disabled:bg-[#f8fafc] disabled:text-[#94a3b8]"
        {...(value === undefined ? { defaultValue } : { value })}
        placeholder={placeholder}
        type={type}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        title={title}
        onChange={
          onChange ? (event) => onChange(event.target.value) : undefined
        }
      />
    </label>
  );
}

function ToolParameterEditor({
  parameter,
  onChange,
  onRemove,
}: {
  parameter: AgentToolParameter;
  onChange: (changes: Partial<AgentToolParameter>) => void;
  onRemove: () => void;
}) {
  return (
    <article className="grid gap-3 rounded-lg border border-[#e6ecea] bg-white p-3 lg:grid-cols-[minmax(0,1fr)_150px_118px_88px]">
      <InputField
        label="Name"
        value={parameter.name}
        placeholder="email"
        onChange={(name) => onChange({ name })}
      />
      <SelectField
        label="Type"
        defaultValue="string"
        value={parameter.type}
        options={toolParameterTypeOptions}
        onChange={(type) =>
          onChange({ type: type as AgentToolParameter["type"] })
        }
      />
      <label className="app-label flex min-h-10 items-center gap-2 self-end rounded-lg border border-[#e6ecea] bg-[#f8fafc] px-3">
        <input
          className="size-4 accent-[#118778]"
          type="checkbox"
          checked={parameter.required}
          onChange={(event) => onChange({ required: event.target.checked })}
        />
        Required
      </label>
      <button
        className="app-button-text min-h-10 self-end rounded-lg border border-rose-200 bg-white px-3 text-rose-600 transition hover:bg-rose-50"
        type="button"
        onClick={onRemove}
      >
        Remove
      </button>
      <label className="app-label grid gap-2 lg:col-span-4">
        <span>Description</span>
        <input
          className="app-control-text min-h-10 rounded-lg border border-[#dbe4e1] bg-white px-3 text-black outline-none transition focus:border-[#118778] focus:ring-4 focus:ring-[#118778]/10"
          value={parameter.description}
          placeholder="What value should the agent collect before calling this tool?"
          onChange={(event) => onChange({ description: event.target.value })}
        />
      </label>
    </article>
  );
}

function HeaderEditor({
  header,
  onChange,
  onRemove,
}: {
  header: HeaderDraft;
  onChange: (changes: Partial<HeaderDraft>) => void;
  onRemove: () => void;
}) {
  return (
    <article className="grid gap-3 rounded-lg border border-[#e6ecea] bg-white p-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_88px]">
      <InputField
        label="Header"
        value={header.name}
        placeholder="Authorization"
        onChange={(name) => onChange({ name })}
      />
      <InputField
        label="Value"
        value={header.value}
        placeholder="Bearer token"
        onChange={(value) => onChange({ value })}
      />
      <button
        className="app-button-text min-h-10 self-end rounded-lg border border-rose-200 bg-white px-3 text-rose-600 transition hover:bg-rose-50"
        type="button"
        onClick={onRemove}
      >
        Remove
      </button>
    </article>
  );
}

type DashboardShellProps = {
  initialAgentId: string;
};

function getAgentDashboardHref(agentId: string) {
  return `/dashboard/agents/${encodeURIComponent(agentId)}`;
}

export function DashboardShell({ initialAgentId }: DashboardShellProps) {
  const router = useRouter();
  const session = useSyncExternalStore(
    subscribeToSession,
    getSession,
    getServerSession,
  );
  const [showUserSidebar, setShowUserSidebar] = useState(
    getDashboardSidebarInitialState,
  );
  const [agentList, setAgentList] = useState(agents);
  const [selectedAgentId, setSelectedAgentId] = useState(initialAgentId);
  const [agentNameDraft, setAgentNameDraft] = useState("");
  const [renamingAgentSaving, setRenamingAgentSaving] = useState(false);
  const [showAgentNameEditor, setShowAgentNameEditor] = useState(false);
  const [activeTab, setActiveTab] = useState<AgentTab>("builder");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [agentLoading, setAgentLoading] = useState(true);
  const [agentLoadError, setAgentLoadError] = useState("");
  const [agentMutation, setAgentMutation] = useState<
    "" | "syncing" | "cloning" | "deleting"
  >("");
  const [showTestCall, setShowTestCall] = useState(false);
  const [promptExpanded, setPromptExpanded] = useState(false);
  const [showAdvancedBuilder, setShowAdvancedBuilder] = useState(false);
  const [expandedToolKey, setExpandedToolKey] = useState("");
  const [showToolCreator, setShowToolCreator] = useState(false);
  const [openStackConfig, setOpenStackConfig] = useState<StackConfig | null>(
    null,
  );
  const [modelCatalog, setModelCatalog] =
    useState<ModelCatalog>(() => enrichModelCatalog(fallbackCatalog));
  const [languageCatalog, setLanguageCatalog] = useState<VoiceLanguageOption[]>(
    fallbackLanguageCatalog,
  );
  const [voiceConfig, setVoiceConfig] = useState<DashboardVoiceConfig | null>(
    null,
  );
  const voiceConfigLoaded = voiceConfig !== null;
  const modelCatalogReady = voiceConfig?.modelCatalogReady;
  const [recentCalls, setRecentCalls] = useState<CallRecord[]>([]);
  const [toolDraft, setToolDraft] = useState<AgentTool>(() =>
    createEmptyToolDraft(),
  );
  const [variableDraft, setVariableDraft] = useState("");
  const [extractionFieldDraft, setExtractionFieldDraft] = useState("");
  const [previewingVoice, setPreviewingVoice] = useState("");
  const [testingToolKey, setTestingToolKey] = useState("");
  const [, setRuntimeRegions] = useState<Record<string, string>>({});
  const [runtimeSnapshot, setRuntimeSnapshot] =
    useState<AgentRuntimeSnapshot | null>(null);
  const [runtimeStreamState, setRuntimeStreamState] = useState<
    "connecting" | "live" | "reconnecting"
  >("connecting");
  const [appOrigin] = useState(() =>
    typeof window === "undefined"
      ? "http://localhost:3000"
      : window.location.origin,
  );
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewUrlRef = useRef("");
  const unsavedChangesRef = useRef(false);
  const editRevisionRef = useRef(0);
  const savePromiseRef = useRef<Promise<boolean> | null>(null);
  const agentMutationRef = useRef(false);
  const renamingAgentSavingRef = useRef(false);

  const selectedAgent = useMemo(
    () =>
      agentList.find((agent) => agent.id === selectedAgentId) ??
      agentList[0] ??
      agents[0],
    [agentList, selectedAgentId],
  );
  const selectedAgentLoaded = useMemo(
    () => agentList.some((agent) => agent.id === selectedAgentId),
    [agentList, selectedAgentId],
  );
  const agentMutationBusy =
    saving || renamingAgentSaving || Boolean(agentMutation);
  const voicePitchSupported = supportsVoicePitch(selectedAgent);
  const languageOptions = getLanguageOptions(
    modelCatalog,
    selectedAgent,
    languageCatalog,
  );
  const selectedSchedule = selectedAgent.businessHours.schedule.length
    ? selectedAgent.businessHours.schedule
    : defaultBusinessHours.schedule;
  const selectedTone = getStatusTone(selectedAgent.status);
  const selectedRuntimeSnapshot =
    runtimeSnapshot?.agentId === selectedAgent.id ? runtimeSnapshot : null;
  const selectedRuntimeStreamState = selectedRuntimeSnapshot
    ? runtimeStreamState
    : "connecting";
  const selectedRuntimeItems = [
    {
      label: "Call status",
      value: dispatchLabel(selectedRuntimeSnapshot?.dispatch.state),
      tone: dispatchTone(selectedRuntimeSnapshot?.dispatch.state),
    },
    {
      label: "Model",
      value: cleanRuntimeLabel(
        selectedRuntimeSnapshot?.pipeline.label ??
        (selectedAgent.pipelineMode === "realtime"
          ? `${selectedAgent.realtimeProvider}/${selectedAgent.realtimeModel}`
          : `${selectedAgent.sttProvider} → ${selectedAgent.llmProvider} → ${selectedAgent.ttsProvider}`),
      ),
      tone: "text-blue-600 dark:text-blue-300",
    },
  ];
  const voiceStackCards = [
    {
      id: "stt" as const,
      label: "Speech recognition",
      step: "01",
      title:
        selectedAgent.pipelineMode === "realtime"
          ? "Native realtime"
          : `${selectedAgent.sttProvider} STT`,
      provider:
        selectedAgent.pipelineMode === "realtime"
          ? selectedAgent.realtimeModel
          : selectedAgent.sttModel,
    },
    {
      id: "llm" as const,
      label: "Intelligence",
      step: "02",
      title:
        selectedAgent.pipelineMode === "realtime"
          ? `${selectedAgent.realtimeProvider} realtime`
          : `${selectedAgent.llmProvider} LLM`,
      provider:
        selectedAgent.pipelineMode === "realtime"
          ? selectedAgent.realtimeModel
          : selectedAgent.llmModel,
    },
    {
      id: "voice" as const,
      label: "Voice output",
      step: "03",
      title:
        selectedAgent.pipelineMode === "realtime"
          ? "Realtime voice"
          : `${selectedAgent.ttsProvider} TTS`,
      provider: `${selectedAgent.voice}${selectedAgent.pipelineMode === "pipeline" ? ` / ${selectedAgent.ttsModel}` : ""}`,
    },
  ];
  const phoneAssigned = Boolean(
    selectedAgent.phone && selectedAgent.phone !== "Not assigned",
  );
  const liveCallsEnabled = selectedAgent.status === "Live";
  const testCallsEnabled =
    selectedAgent.status !== "Paused" && selectedAgent.id !== "loading";
  const inboundReady = Boolean(
    selectedRuntimeSnapshot?.phoneRoute.inboundReady ??
    (phoneAssigned &&
      voiceConfig?.sip.inboundConfigured &&
      voiceConfig?.sip.inboundDestinationConfigured),
  );
  const outboundReady = Boolean(
    selectedRuntimeSnapshot?.phoneRoute.outboundReady ??
    (phoneAssigned &&
      voiceConfig?.sip.outboundConfigured &&
      voiceConfig?.vobiz.configured),
  );
  const browserTestReady = testCallsEnabled && Boolean(voiceConfig?.agentName);
  const hoursGuardLabel = !selectedAgent.businessHoursEnabled
    ? "Off"
    : selectedRuntimeSnapshot
      ? selectedRuntimeSnapshot.businessHours.open
        ? "Open"
        : "Closed"
      : "Checking";
  const callReadiness = [
    {
      label: "Browser test",
      ready: browserTestReady,
      value: browserTestReady
        ? "Ready"
        : selectedAgent.status === "Paused"
          ? "Paused"
          : "Needs agent",
    },
    {
      label: "Inbound calls",
      ready: liveCallsEnabled && inboundReady,
      value: !liveCallsEnabled
        ? "Disabled"
        : inboundReady
          ? "Ready"
          : "Needs route",
    },
    {
      label: "Outbound calls",
      ready: liveCallsEnabled && outboundReady,
      value: !liveCallsEnabled
        ? "Disabled"
        : outboundReady
          ? "Ready"
          : "Needs route",
    },
    {
      label: "Hours guard",
      ready: !selectedAgent.businessHoursEnabled || hoursGuardLabel === "Open",
      value: hoursGuardLabel,
    },
  ];
  const behaviorMetrics = [
    {
      label: "Opening",
      value: getOptionLabel(
        firstMessageModeOptions,
        selectedAgent.firstMessageMode,
      ),
      tone: "sky" as const,
    },
    {
      label: "Endpointing",
      value: getOptionLabel(
        endpointingModeOptions,
        selectedAgent.behavior.endpointingMode,
      ),
      tone: "green" as const,
    },
    {
      label: "Idle limit",
      value: formatCompactDuration(selectedAgent.behavior.maxIdleSeconds),
      tone: "amber" as const,
    },
    {
      label: "Call cap",
      value: formatCompactDuration(
        selectedAgent.behavior.maxCallDurationSeconds,
      ),
      tone: "slate" as const,
    },
  ];
  const widgetUrl = `${appOrigin}/agents/embedded?id=${selectedAgent.id}&k=${selectedAgent.widget.publicKey || "not-configured"}&position=inline`;
  const widgetEmbedCode = `<div id="voice-agent-widget"></div>
<script
  src="${appOrigin}/widget.js"
  data-agent-id="${selectedAgent.id}"
  data-public-key="${selectedAgent.widget.publicKey}"
  data-theme="${selectedAgent.widget.theme}"
  data-position="${selectedAgent.widget.position}"
  data-accent="${selectedAgent.widget.accentColor}"
  data-metadata="${selectedAgent.dynamicVariables.join(",")}"
></script>`;
  const toast = notice ? noticeToast(notice) : null;
  const contentGridClass =
    "voice-agent-workspace grid w-full min-w-0 gap-3 pb-6 pt-2 lg:grid-cols-[minmax(0,1fr)] 2xl:grid-cols-[minmax(0,1fr)_360px]";
  const runtimeAsideClass =
    "grid min-w-0 content-start gap-3 self-start xl:grid-cols-2 2xl:sticky 2xl:top-[136px] 2xl:grid-cols-1 2xl:pr-1";

  useEffect(() => {
    return () => {
      previewAudioRef.current?.pause();
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      if (
        !unsavedChangesRef.current &&
        !savePromiseRef.current &&
        !agentMutationRef.current &&
        !renamingAgentSavingRef.current
      )
        return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, []);

  useEffect(() => {
    const browserNavigation = (
      window as unknown as {
        navigation?: { currentEntry?: { index?: number } };
      }
    ).navigation;
    const editorEntryIndex = browserNavigation?.currentEntry?.index;
    const editorEntryStateKey = "__voiceAgentEditorEntry";
    const forwardEntryStateKey = "__voiceAgentEditorForwardFrom";
    type EditorHistoryState = Record<string, unknown> & {
      [editorEntryStateKey]?: string;
      [forwardEntryStateKey]?: string;
    };
    const currentState = (
      window.history.state && typeof window.history.state === "object"
        ? window.history.state
        : {}
    ) as EditorHistoryState;
    const editorEntryKey =
      currentState[editorEntryStateKey] ??
      (typeof window.crypto.randomUUID === "function"
        ? window.crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
    const editorEntryState = { ...currentState };
    delete editorEntryState[forwardEntryStateKey];
    window.history.replaceState(
      { ...editorEntryState, [editorEntryStateKey]: editorEntryKey },
      "",
      window.location.href,
    );

    // Keep a single lineage tracker installed for this browser document. It
    // propagates the editor key through every later pushed descendant, even
    // after this component unmounts, so multi-entry Forward traversals remain
    // distinguishable on browsers without the Navigation API.
    type TrackedHistory = History & {
      __voiceAgentPushTracker?: History["pushState"];
    };
    const trackedHistory = window.history as TrackedHistory;
    if (trackedHistory.__voiceAgentPushTracker !== trackedHistory.pushState) {
      const originalPushState = trackedHistory.pushState;
      const pushTracker: History["pushState"] =
        function trackAgentEditorLineage(data, unused, url) {
          const nextState =
            data && typeof data === "object"
              ? (data as EditorHistoryState)
              : {};
          const activeState = (
            trackedHistory.state && typeof trackedHistory.state === "object"
              ? trackedHistory.state
              : {}
          ) as EditorHistoryState;
          const lineage =
            nextState[forwardEntryStateKey] ??
            activeState[editorEntryStateKey] ??
            activeState[forwardEntryStateKey];
          return originalPushState.call(
            trackedHistory,
            lineage
              ? { ...nextState, [forwardEntryStateKey]: lineage }
              : nextState,
            unused,
            url,
          );
        };
      trackedHistory.pushState = pushTracker;
      trackedHistory.__voiceAgentPushTracker = pushTracker;
    }

    const originalReplaceState = window.history.replaceState;
    const taggedReplaceState: History["replaceState"] =
      function taggedAgentEditorReplaceState(data, unused, url) {
        const nextState = (
          data && typeof data === "object" ? data : {}
        ) as EditorHistoryState;
        const cleanEditorState = { ...nextState };
        delete cleanEditorState[forwardEntryStateKey];
        return originalReplaceState.call(
          window.history,
          { ...cleanEditorState, [editorEntryStateKey]: editorEntryKey },
          unused,
          url,
        );
      };
    window.history.replaceState = taggedReplaceState;
    let restoringStep: -1 | 0 | 1 = 0;
    let restoringTimeout: number | undefined;
    let walkingRestoration = false;

    const clearRestoration = () => {
      restoringStep = 0;
      if (restoringTimeout !== undefined) window.clearTimeout(restoringTimeout);
      restoringTimeout = undefined;
    };
    const armRestorationTimeout = () => {
      if (restoringTimeout !== undefined) window.clearTimeout(restoringTimeout);
      restoringTimeout = window.setTimeout(clearRestoration, 2_000);
    };
    const walkHistoryToEditor = (step: -1 | 1) => {
      walkingRestoration = true;
      let walkTimeout: number | undefined;
      const cleanupWalk = () => {
        walkingRestoration = false;
        if (walkTimeout !== undefined) window.clearTimeout(walkTimeout);
        window.removeEventListener("popstate", continueWalk);
      };
      const armWalkTimeout = () => {
        if (walkTimeout !== undefined) window.clearTimeout(walkTimeout);
        walkTimeout = window.setTimeout(cleanupWalk, 2_000);
      };
      const continueWalk = (walkEvent: PopStateEvent) => {
        const walkState = (
          walkEvent.state && typeof walkEvent.state === "object"
            ? walkEvent.state
            : {}
        ) as EditorHistoryState;
        if (walkState[editorEntryStateKey] === editorEntryKey) {
          cleanupWalk();
          return;
        }
        armWalkTimeout();
        window.history.go(step);
      };
      window.addEventListener("popstate", continueWalk);
      armWalkTimeout();
      window.history.go(step);
    };

    const guardBrowserBack = (event: PopStateEvent) => {
      const traversedState = (
        event.state && typeof event.state === "object" ? event.state : {}
      ) as EditorHistoryState;
      const traversedEntryIndex = browserNavigation?.currentEntry?.index;
      const reachedEditorEntry =
        traversedState[editorEntryStateKey] === editorEntryKey ||
        (typeof editorEntryIndex === "number" &&
          typeof traversedEntryIndex === "number" &&
          editorEntryIndex === traversedEntryIndex);
      if (restoringStep) {
        if (reachedEditorEntry) {
          clearRestoration();
        } else {
          armRestorationTimeout();
          window.history.go(restoringStep);
        }
        return;
      }
      if (walkingRestoration) return;
      const updateInProgress = Boolean(
        savePromiseRef.current ||
        agentMutationRef.current ||
        renamingAgentSavingRef.current,
      );
      if (updateInProgress) {
        setNotice("Please wait for the current agent update to finish.");
      }
      const canLeave =
        !updateInProgress &&
        (!unsavedChangesRef.current ||
          window.confirm(
            "Discard the unsaved agent changes and leave this page?",
          ));
      if (!canLeave) {
        if (
          typeof editorEntryIndex === "number" &&
          typeof traversedEntryIndex === "number"
        ) {
          const restoreDelta = editorEntryIndex - traversedEntryIndex;
          if (restoreDelta === 0) return;
          restoringStep = restoreDelta < 0 ? -1 : 1;
          armRestorationTimeout();
          window.history.go(restoreDelta);
        } else {
          walkHistoryToEditor(
            traversedState[forwardEntryStateKey] === editorEntryKey ? -1 : 1,
          );
        }
        return;
      }
    };

    window.addEventListener("popstate", guardBrowserBack);
    return () => {
      window.removeEventListener("popstate", guardBrowserBack);
      clearRestoration();
      if (window.history.replaceState === taggedReplaceState) {
        window.history.replaceState = originalReplaceState;
      }
    };
  }, []);

  useEffect(() => {
    if (!notice) return undefined;
    const timeout = window.setTimeout(() => setNotice(""), 3000);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  useEffect(() => {
    if (!session) {
      router.replace("/login?next=/dashboard");
      return;
    }
    const applyBackendAgents = (backendAgents: BackendAgent[]) => {
      const mapped = backendAgents.map(mapBackendAgent);
      setAgentList(mapped);
      setSelectedAgentId((current) =>
        mapped.some((agent) => agent.id === current)
          ? current
          : (mapped[0]?.id ?? current),
      );
    };

    const refreshAgents = async () => {
      if (
        cancelled ||
        unsavedChangesRef.current ||
        document.visibilityState !== "visible"
      ) {
        return;
      }
      const backendAgents = [(await voiceApi.agent(initialAgentId)).agent];
      if (cancelled || unsavedChangesRef.current) return;
      applyBackendAgents(backendAgents);
    };

    let cancelled = false;

    void (async () => {
      const { agent, config } = await voiceApi.agentDashboard(initialAgentId);
      if (cancelled) return;
      applyBackendAgents([agent]);
      setVoiceConfig(config);
      setModelCatalog(enrichModelCatalog(config.modelCatalog));
      setLanguageCatalog(config.languageCatalog ?? fallbackLanguageCatalog);
      setAgentLoading(false);
    })().catch((error) => {
      if (cancelled) return;
      setAgentLoadError(
        error instanceof Error ? error.message : "Could not load the agent.",
      );
      setAgentLoading(false);
    });

    const refreshTimer = window.setInterval(() => {
      void refreshAgents().catch(() => undefined);
    }, 60000);

    return () => {
      cancelled = true;
      window.clearInterval(refreshTimer);
    };
  }, [initialAgentId, router, session]);

  useEffect(() => {
    if (!session || !voiceConfigLoaded || modelCatalogReady === true) return;

    let cancelled = false;
    let retryTimer: number | undefined;
    let attempt = 0;
    const retryDelays = [1_500, 3_000, 6_000, 12_000, 30_000] as const;

    const scheduleRetry = () => {
      const delay = retryDelays[attempt++];
      if (delay === undefined || cancelled) return;
      retryTimer = window.setTimeout(() => {
        void refreshCatalog();
      }, delay);
    };

    const refreshCatalog = async () => {
      try {
        const config = await voiceApi.config();
        if (cancelled) return;
        setVoiceConfig(config);
        setModelCatalog(enrichModelCatalog(config.modelCatalog));
        setLanguageCatalog(config.languageCatalog ?? fallbackLanguageCatalog);
        if (config.modelCatalogReady !== true) scheduleRetry();
      } catch {
        scheduleRetry();
      }
    };

    scheduleRetry();
    return () => {
      cancelled = true;
      if (retryTimer !== undefined) window.clearTimeout(retryTimer);
    };
  }, [initialAgentId, modelCatalogReady, session, voiceConfigLoaded]);

  useEffect(() => {
    if (
      !session ||
      !selectedAgentLoaded ||
      !selectedAgentId ||
      selectedAgentId === "loading" ||
      selectedAgentId === "maya"
    ) {
      return;
    }

    const stream = voiceApi.agentRuntimeStream(selectedAgentId);

    const handleRuntime = (event: Event) => {
      try {
        const snapshot = JSON.parse(
          (event as MessageEvent<string>).data,
        ) as AgentRuntimeSnapshot;
        setRuntimeSnapshot(snapshot);
        setRuntimeStreamState("live");
        if (snapshot.region) {
          setRuntimeRegions((current) => ({
            ...current,
            [snapshot.agentId]: snapshot.region,
          }));
        }
      } catch {
        setRuntimeStreamState("reconnecting");
      }
    };

    stream.addEventListener("runtime", handleRuntime);
    stream.onopen = () => setRuntimeStreamState("live");
    stream.onerror = () => setRuntimeStreamState("reconnecting");

    return () => {
      stream.removeEventListener("runtime", handleRuntime);
      stream.close();
    };
  }, [selectedAgentId, selectedAgentLoaded, session]);

  useEffect(() => {
    if (
      !session ||
      activeTab !== "calls" ||
      !selectedAgentId ||
      selectedAgentId === "loading" ||
      selectedAgentId === "maya"
    )
      return;
    void voiceApi
      .calls({ agentId: selectedAgentId, limit: 5, recent: true })
      .then((result) => setRecentCalls(result.calls))
      .catch(() => setRecentCalls([]));
  }, [activeTab, selectedAgentId, session]);

  function beginAgentMutation(kind: "syncing" | "cloning" | "deleting") {
    if (
      agentMutationRef.current ||
      savePromiseRef.current ||
      renamingAgentSavingRef.current
    ) {
      setNotice("Please wait for the current agent update to finish.");
      return false;
    }
    agentMutationRef.current = true;
    setAgentMutation(kind);
    return true;
  }

  function finishAgentMutation() {
    agentMutationRef.current = false;
    setAgentMutation("");
  }

  async function handleSyncPhoneRoutes() {
    if (
      agentMutationRef.current ||
      savePromiseRef.current ||
      renamingAgentSavingRef.current
    ) {
      setNotice("Please wait for the current agent update to finish.");
      return;
    }
    if (unsavedChangesRef.current && !(await handleSave())) return;
    if (!beginAgentMutation("syncing")) return;
    try {
      setNotice("Syncing phone routes...");
      const response = await voiceApi.syncPhoneNumbers();
      const [{ agents: backendAgents }, config] = await Promise.all([
        voiceApi.agents(),
        voiceApi.config(),
      ]);
      const mappedAgents = backendAgents.map(mapBackendAgent);
      setAgentList((current) =>
        mappedAgents.map((serverAgent) => {
          if (!unsavedChangesRef.current || serverAgent.id !== selectedAgent.id)
            return serverAgent;
          return (
            current.find((item) => item.id === serverAgent.id) ?? serverAgent
          );
        }),
      );
      setVoiceConfig(config);
      setNotice(
        `Synced ${response.vobiz.total} phone numbers, checked ${response.routes.total} routes, repaired ${response.routes.repaired}, needs setup ${response.routes.needsSetup}.`,
      );
    } catch (error) {
      setNotice(publicVoiceMessage(error, "Could not sync phone routes."));
    } finally {
      finishAgentMutation();
    }
  }

  function handleSave(changes: Partial<BackendAgent> = {}) {
    if (agentMutationRef.current || renamingAgentSavingRef.current) {
      setNotice("Please wait for the current agent update to finish.");
      return Promise.resolve(false);
    }
    const hasExplicitChanges = Object.keys(changes).length > 0;
    if (!unsavedChangesRef.current && !hasExplicitChanges) {
      return Promise.resolve(true);
    }
    if (savePromiseRef.current) return savePromiseRef.current;

    const saveRevision = editRevisionRef.current;
    const savingAgent = selectedAgent;

    const savePromise = (async () => {
      setSaving(true);
      setNotice("Saving agent...");
      try {
        const { agent, routingWarning } = await voiceApi.saveAgent(
          savingAgent.id,
          {
            version: savingAgent.version,
            name: savingAgent.name,
            team: savingAgent.team,
            status: savingAgent.status,
            language: savingAgent.language,
            multilingualEnabled: savingAgent.multilingualEnabled,
            languageSwitchingEnabled: savingAgent.languageSwitchingEnabled,
            supportedLanguages: savingAgent.supportedLanguages,
            voice: savingAgent.voice,
            pipelineMode: savingAgent.pipelineMode,
            realtimeProvider: savingAgent.realtimeProvider,
            realtimeModel: savingAgent.realtimeModel,
            llmProvider: savingAgent.llmProvider,
            llmModel: savingAgent.llmModel,
            sttProvider: savingAgent.sttProvider,
            sttModel: savingAgent.sttModel,
            ttsProvider: savingAgent.ttsProvider,
            ttsModel: savingAgent.ttsModel,
            temperature: savingAgent.temperature,
            maxConcurrentCalls: savingAgent.maxConcurrentCalls,
            voiceSpeed: savingAgent.voiceSpeed,
            voicePitch: savingAgent.voicePitch,
            interruptionSensitivity: savingAgent.interruptionSensitivity,
            backgroundNoise: savingAgent.backgroundNoise,
            callbackEmail: savingAgent.callbackEmail,
            businessHoursEnabled: savingAgent.businessHoursEnabled,
            businessHours: savingAgent.businessHours,
            prompt: savingAgent.prompt,
            firstMessage: savingAgent.firstMessage,
            firstMessageMode: savingAgent.firstMessageMode,
            behavior: savingAgent.behavior,
            callSettings: savingAgent.callSettings,
            tools: savingAgent.tools.map(normalizeTool),
            dynamicVariables: savingAgent.dynamicVariables,
            prefetchWebhook: savingAgent.prefetchWebhook,
            endOfCallWebhook: savingAgent.endOfCallWebhook,
            googleCalendar: savingAgent.googleCalendar,
            googleSheets: savingAgent.googleSheets,
            analysisPlan: savingAgent.analysisPlan,
            widget: savingAgent.widget,
            ...changes,
          },
        );

        if (editRevisionRef.current !== saveRevision) {
          // Preserve the user's newer local edits, but advance the server
          // revision so the next save can pass optimistic concurrency.
          setAgentList((current) =>
            current.map((item) =>
              item.id === agent._id
                ? { ...item, version: agent.version }
                : item,
            ),
          );
          setNotice(
            routingWarning
              ? `${publicVoiceMessage(routingWarning, "Agent saved, but phone routing still needs setup.")} Newer changes still need saving.`
              : "Agent saved, but newer changes still need saving.",
          );
          return false;
        }

        const mapped = mapBackendAgent(agent);
        setAgentList((current) =>
          current.map((item) => (item.id === mapped.id ? mapped : item)),
        );
        unsavedChangesRef.current = false;
        setHasUnsavedChanges(false);
        setNotice(
          routingWarning
            ? publicVoiceMessage(
              routingWarning,
              "Agent saved, but phone routing still needs setup.",
            )
            : "Agent saved.",
        );
        return true;
      } catch (error) {
        setNotice(
          error instanceof Error ? error.message : "Could not save agent.",
        );
        return false;
      } finally {
        setSaving(false);
      }
    })();

    savePromiseRef.current = savePromise;
    void savePromise.finally(() => {
      if (savePromiseRef.current === savePromise) savePromiseRef.current = null;
    });
    return savePromise;
  }

  async function handlePreviewVoice(
    input: Pick<VoicePreviewRequest, "mode" | "provider" | "model"> & {
      voice?: string;
    },
  ) {
    const request: VoicePreviewRequest = {
      ...input,
      voice: input.voice ?? selectedAgent.voice,
      language: selectedAgent.language,
      voiceSpeed: selectedAgent.voiceSpeed,
      voicePitch: selectedAgent.voicePitch,
    };
    const key = [
      selectedAgent.id,
      request.mode,
      request.provider,
      request.model,
      request.voice,
      request.language,
      request.voiceSpeed,
      request.voicePitch,
    ].join(":");
    setPreviewingVoice(key);
    setNotice("");
    try {
      const blob = await voiceApi.voicePreview(request);
      previewAudioRef.current?.pause();
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      previewUrlRef.current = url;
      previewAudioRef.current = audio;
      audio.addEventListener(
        "ended",
        () => {
          if (previewUrlRef.current === url) {
            URL.revokeObjectURL(url);
            previewUrlRef.current = "";
          }
        },
        { once: true },
      );
      audio.addEventListener(
        "error",
        () => {
          if (previewUrlRef.current === url) {
            URL.revokeObjectURL(url);
            previewUrlRef.current = "";
          }
        },
        { once: true },
      );
      await audio.play();
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Could not play this voice preview.",
      );
    } finally {
      setPreviewingVoice("");
    }
  }

  function updateSelectedAgent(changes: Partial<VoiceAgent>) {
    if (agentMutationRef.current) {
      setNotice("Please wait for the current agent update to finish.");
      return;
    }
    editRevisionRef.current += 1;
    unsavedChangesRef.current = true;
    setHasUnsavedChanges(true);
    setAgentList((current) =>
      current.map((agent) =>
        agent.id === selectedAgent.id ? { ...agent, ...changes } : agent,
      ),
    );
  }

  function beginSelectedAgentRename() {
    if (
      renamingAgentSavingRef.current ||
      savePromiseRef.current ||
      agentMutationRef.current
    )
      return;
    setAgentNameDraft(selectedAgent.name);
    setNotice("");
    setShowAgentNameEditor(true);
  }

  function cancelAgentRename() {
    if (renamingAgentSavingRef.current) return;
    setAgentNameDraft("");
    setShowAgentNameEditor(false);
  }

  async function saveAgentName(agent: VoiceAgent) {
    if (
      renamingAgentSavingRef.current ||
      savePromiseRef.current ||
      agentMutationRef.current
    ) {
      setNotice("Please wait for the current agent update to finish.");
      return;
    }
    const name = agentNameDraft.trim();
    if (!name) {
      setNotice("Agent name cannot be empty.");
      return;
    }
    if (name === agent.name) {
      cancelAgentRename();
      return;
    }

    renamingAgentSavingRef.current = true;
    setRenamingAgentSaving(true);
    setNotice("Renaming agent...");
    try {
      const { agent: savedAgent, routingWarning } = await voiceApi.saveAgent(
        agent.id,
        {
          name,
          version: agent.version,
        },
      );
      setAgentList((current) =>
        current.map((item) =>
          item.id === agent.id
            ? { ...item, name: savedAgent.name, version: savedAgent.version }
            : item,
        ),
      );
      setAgentNameDraft("");
      setShowAgentNameEditor(false);
      setNotice(
        routingWarning
          ? publicVoiceMessage(
            routingWarning,
            "Agent renamed, but phone routing still needs setup.",
          )
          : "Agent renamed.",
      );
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not rename agent.",
      );
    } finally {
      renamingAgentSavingRef.current = false;
      setRenamingAgentSaving(false);
    }
  }

  function updateAgentLanguage(language: string) {
    const effectiveLanguage = selectedAgent.multilingualEnabled
      ? "Multilingual"
      : language;
    const voices =
      selectedAgent.pipelineMode === "realtime"
        ? getVoices(
          modelCatalog,
          "realtime",
          selectedAgent.realtimeProvider,
          selectedAgent.realtimeModel,
          effectiveLanguage,
          languageCatalog,
        )
        : getVoices(
          modelCatalog,
          "tts",
          selectedAgent.ttsProvider,
          selectedAgent.ttsModel,
          effectiveLanguage,
          languageCatalog,
        );
    updateSelectedAgent({
      language,
      supportedLanguages: [
        ...new Set([language, ...selectedAgent.supportedLanguages]),
      ],
      voice: coerceVoice(selectedAgent.voice, voices, selectedAgent.voice),
      sttModel: normalizeSttModelForLanguage(
        selectedAgent.sttProvider,
        selectedAgent.sttModel,
        effectiveLanguage,
        languageCatalog,
      ),
    });
  }

  function updatePipelineMode(pipelineMode: PipelineMode) {
    const ttsLanguages = getProvider(
      modelCatalog,
      "tts",
      selectedAgent.ttsProvider,
    ).languages;
    const nextLanguage =
      pipelineMode === "pipeline" && ttsLanguages?.length
        ? coerceLanguage(
          selectedAgent.language,
          ttsLanguages.filter(
            (language) => language.value !== "Multilingual",
          ),
        )
        : selectedAgent.language;
    const effectiveLanguage = selectedAgent.multilingualEnabled
      ? "Multilingual"
      : nextLanguage;
    const nextVoices =
      pipelineMode === "realtime"
        ? getVoices(
          modelCatalog,
          "realtime",
          selectedAgent.realtimeProvider,
          selectedAgent.realtimeModel,
          effectiveLanguage,
          languageCatalog,
        )
        : getVoices(
          modelCatalog,
          "tts",
          selectedAgent.ttsProvider,
          selectedAgent.ttsModel,
          effectiveLanguage,
          languageCatalog,
        );
    updateSelectedAgent({
      pipelineMode,
      language: nextLanguage,
      voice: coerceVoice(selectedAgent.voice, nextVoices, selectedAgent.voice),
      sttModel: normalizeSttModelForLanguage(
        selectedAgent.sttProvider,
        selectedAgent.sttModel,
        effectiveLanguage,
        languageCatalog,
      ),
    });
  }

  async function saveStackConfig() {
    const saved = await handleSave();
    if (saved) setOpenStackConfig(null);
  }

  function addClonedVoice(profile: VoiceProfile) {
    const clonedProvider = profile.source?.toLowerCase().includes("sarvam")
      ? "sarvam"
      : "elevenlabs";
    setModelCatalog((current) => ({
      ...current,
      tts: current.tts.map((provider) => {
        if (provider.provider !== clonedProvider) return provider;
        const voices = [
          profile.value,
          ...(provider.voices ?? []).filter((voice) => voice !== profile.value),
        ];
        const voiceProfiles = [
          profile,
          ...(provider.voiceProfiles ?? []).filter(
            (candidate) => candidate.value !== profile.value,
          ),
        ];
        const voicesByModel = profile.model
          ? {
            ...(provider.voicesByModel ?? {}),
            [profile.model]: [
              profile.value,
              ...(provider.voicesByModel?.[profile.model] ?? []).filter(
                (voice) => voice !== profile.value,
              ),
            ],
          }
          : provider.voicesByModel;
        return { ...provider, voices, voiceProfiles, voicesByModel };
      }),
    }));
    updateSelectedAgent({
      pipelineMode: "pipeline",
      ttsProvider: clonedProvider,
      ...(profile.model ? { ttsModel: profile.model } : {}),
      voice: profile.value,
    });
    setNotice(`${clonedProvider === "sarvam" ? "Sarvam" : "ElevenLabs"} voice cloned and selected. Save changes to use it for calls.`);
  }

  function updateBehavior(
    changes: Partial<AgentBehavior>,
    agentChanges: Partial<VoiceAgent> = {},
  ) {
    updateSelectedAgent({
      ...agentChanges,
      behavior: { ...selectedAgent.behavior, ...changes },
    });
  }

  function updateFirstMessageMode(firstMessageMode: FirstMessageMode) {
    updateBehavior(
      { userStartsFirst: firstMessageMode === "user-speaks-first" },
      { firstMessageMode },
    );
  }

  function renderBehaviorToggle(setting: (typeof flowSettings)[number]) {
    return (
      <ToggleRow
        key={setting.title}
        title={setting.title}
        detail={setting.detail}
        enabled={Boolean(selectedAgent.behavior[setting.field])}
        onChange={(enabled) => {
          if (setting.field === "userStartsFirst") {
            updateBehavior(
              { userStartsFirst: enabled },
              {
                firstMessageMode: enabled
                  ? "user-speaks-first"
                  : "assistant-speaks-first",
              },
            );
            return;
          }
          updateBehavior({
            [setting.field]: enabled,
          } as Partial<AgentBehavior>);
        }}
      />
    );
  }

  function updateBusinessHours(changes: Partial<AgentBusinessHours>) {
    updateSelectedAgent({
      businessHours: {
        ...selectedAgent.businessHours,
        schedule: selectedSchedule,
        ...changes,
      },
    });
  }

  function updateBusinessDay(
    day: BusinessHoursDay["day"],
    changes: Partial<BusinessHoursDay>,
  ) {
    updateBusinessHours({
      schedule: selectedSchedule.map((item) =>
        item.day === day ? { ...item, ...changes } : item,
      ),
    });
  }

  function clearUnsavedChanges() {
    editRevisionRef.current += 1;
    unsavedChangesRef.current = false;
    setHasUnsavedChanges(false);
  }

  function confirmLeaveAgentEditor() {
    if (
      savePromiseRef.current ||
      agentMutationRef.current ||
      renamingAgentSavingRef.current
    ) {
      setNotice("Please wait for the current agent update to finish.");
      return false;
    }
    if (!unsavedChangesRef.current) return true;
    if (
      !window.confirm("Discard the unsaved agent changes and leave this page?")
    )
      return false;
    return true;
  }

  async function handleLogout() {
    if (!confirmLeaveAgentEditor()) return;
    await logoutSession();
    router.replace("/login");
  }

  function navigateToDashboardPage(href: string, force = false) {
    if (!force && !confirmLeaveAgentEditor()) return;
    if (href !== window.location.pathname) {
      announceDashboardNavigation(href, window.location.pathname);
    }
    router.push(href);
  }

  function navigateToAgent(agentId: string, force = false) {
    const href = getAgentDashboardHref(agentId);
    if (href === window.location.pathname) return;
    if (!force && !confirmLeaveAgentEditor()) return;
    announceDashboardNavigation(href, window.location.pathname);
    router.push(href);
  }

  async function handleCloneAgent() {
    if (
      agentMutationRef.current ||
      savePromiseRef.current ||
      renamingAgentSavingRef.current
    ) {
      setNotice("Please wait for the current agent update to finish.");
      return;
    }
    if (unsavedChangesRef.current && !(await handleSave())) return;
    if (!beginAgentMutation("cloning")) return;
    const cloneRevision = editRevisionRef.current;
    try {
      const { agent } = await voiceApi.cloneAgent(selectedAgent.id);
      const mapped = mapBackendAgent(agent);
      if (editRevisionRef.current !== cloneRevision) {
        setAgentList((current) => [...current, mapped]);
        setNotice(
          "Agent cloned, but newer edits remain on this agent and still need saving.",
        );
        return;
      }
      clearUnsavedChanges();
      setAgentList((current) => [...current, mapped]);
      setSelectedAgentId(mapped.id);
      navigateToAgent(mapped.id, true);
      setNotice("Agent cloned as a new draft.");
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not clone agent.",
      );
    } finally {
      finishAgentMutation();
    }
  }

  async function handleDeleteAgent() {
    if (
      agentMutationRef.current ||
      savePromiseRef.current ||
      renamingAgentSavingRef.current
    ) {
      setNotice("Please wait for the current agent update to finish.");
      return;
    }
    const unsavedWarning = unsavedChangesRef.current
      ? " Unsaved changes will also be discarded."
      : "";
    if (
      !window.confirm(
        `Delete ${selectedAgent.name}? This cannot be undone.${unsavedWarning}`,
      )
    )
      return;
    if (!beginAgentMutation("deleting")) return;
    try {
      await voiceApi.deleteAgent(selectedAgent.id);
      clearUnsavedChanges();
      const nextAgents = agentList.filter(
        (agent) => agent.id !== selectedAgent.id,
      );
      setAgentList(nextAgents);
      setSelectedAgentId("");
      navigateToDashboardPage("/dashboard/agents", true);
      setNotice("Agent deleted.");
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not delete agent.",
      );
    } finally {
      finishAgentMutation();
    }
  }

  function validateTool(tool: AgentTool) {
    const normalized = normalizeTool(tool);
    if (!toolNamePattern.test(normalized.name)) {
      setNotice(
        "Tool names must start with a letter and use letters, numbers, or underscores.",
      );
      return null;
    }
    if (!isHttpUrl(normalized.url)) {
      setNotice("Webhook URL must start with http:// or https://.");
      return null;
    }
    const parameters = normalized.parameters ?? [];
    if (parameters.some((parameter) => !keyNamePattern.test(parameter.name))) {
      setNotice(
        "Parameter names must start with a letter and use letters, numbers, or underscores.",
      );
      return null;
    }
    const duplicateParameter = parameters.find(
      (parameter, index) =>
        parameters.findIndex((item) => item.name === parameter.name) !== index,
    );
    if (duplicateParameter) {
      setNotice(`Parameter "${duplicateParameter.name}" is duplicated.`);
      return null;
    }
    if (
      Object.keys(normalized.headers ?? {}).some(
        (name) => !headerNamePattern.test(name),
      )
    ) {
      setNotice("Header names must be valid HTTP header names.");
      return null;
    }
    return normalized;
  }

  function addTool() {
    if (selectedAgent.tools.length >= 20) {
      setNotice("An agent can have at most 20 tools.");
      return;
    }
    const tool = validateTool(toolDraft);
    if (!tool) return;
    updateSelectedAgent({ tools: [...selectedAgent.tools, tool] });
    setToolDraft(createEmptyToolDraft());
    setShowToolCreator(false);
    setNotice("Webhook tool added. Save to deploy it.");
  }

  function updateTool(index: number, changes: Partial<AgentTool>) {
    updateSelectedAgent({
      tools: selectedAgent.tools.map((tool, toolIndex) =>
        toolIndex === index ? { ...tool, ...changes } : tool,
      ),
    });
  }

  function removeTool(index: number) {
    updateSelectedAgent({
      tools: selectedAgent.tools.filter((_, toolIndex) => toolIndex !== index),
    });
  }

  function duplicateTool(index: number) {
    const source = selectedAgent.tools[index];
    if (!source || selectedAgent.tools.length >= 20) {
      setNotice("An agent can have at most 20 tools.");
      return;
    }
    updateSelectedAgent({
      tools: [
        ...selectedAgent.tools,
        normalizeTool({
          ...source,
          _id: undefined,
          name: `${source.name}_copy`.slice(0, 80),
          enabled: false,
          parameters: (source.parameters ?? []).map((parameter) => ({
            ...parameter,
            _id: undefined,
          })),
        }),
      ],
    });
    setNotice("Tool duplicated as disabled. Review it before saving.");
  }

  function addToolParameter(index: number) {
    const tool = selectedAgent.tools[index];
    if (!tool) return;
    const parameters = tool.parameters ?? [];
    if (parameters.length >= 20) {
      setNotice("A tool can have at most 20 parameters.");
      return;
    }
    updateTool(index, {
      parameters: [
        ...parameters,
        createEmptyToolParameter(nextParameterName(parameters)),
      ],
    });
  }

  function updateToolParameter(
    toolIndex: number,
    parameterIndex: number,
    changes: Partial<AgentToolParameter>,
  ) {
    const tool = selectedAgent.tools[toolIndex];
    if (!tool) return;
    updateTool(toolIndex, {
      parameters: (tool.parameters ?? []).map((parameter, index) =>
        index === parameterIndex ? { ...parameter, ...changes } : parameter,
      ),
    });
  }

  function removeToolParameter(toolIndex: number, parameterIndex: number) {
    const tool = selectedAgent.tools[toolIndex];
    if (!tool) return;
    updateTool(toolIndex, {
      parameters: (tool.parameters ?? []).filter(
        (_, index) => index !== parameterIndex,
      ),
    });
  }

  function updateToolHeader(
    toolIndex: number,
    headerIndex: number,
    changes: Partial<HeaderDraft>,
  ) {
    const tool = selectedAgent.tools[toolIndex];
    if (!tool) return;
    const drafts = headersToDrafts(tool.headers);
    updateTool(toolIndex, {
      headers: draftsToHeaders(
        drafts.map((header, index) =>
          index === headerIndex ? { ...header, ...changes } : header,
        ),
        true,
      ),
    });
  }

  function addToolHeader(index: number) {
    const tool = selectedAgent.tools[index];
    if (!tool) return;
    updateTool(index, { headers: { ...(tool.headers ?? {}), "": "" } });
  }

  function removeToolHeader(toolIndex: number, headerIndex: number) {
    const tool = selectedAgent.tools[toolIndex];
    if (!tool) return;
    updateTool(toolIndex, {
      headers: draftsToHeaders(
        headersToDrafts(tool.headers).filter(
          (_, index) => index !== headerIndex,
        ),
      ),
    });
  }

  function addDraftParameter() {
    const parameters = toolDraft.parameters ?? [];
    if (parameters.length >= 20) {
      setNotice("A tool can have at most 20 parameters.");
      return;
    }
    setToolDraft((current) => ({
      ...current,
      parameters: [
        ...(current.parameters ?? []),
        createEmptyToolParameter(nextParameterName(current.parameters ?? [])),
      ],
    }));
  }

  function updateDraftParameter(
    index: number,
    changes: Partial<AgentToolParameter>,
  ) {
    setToolDraft((current) => ({
      ...current,
      parameters: (current.parameters ?? []).map((parameter, parameterIndex) =>
        parameterIndex === index ? { ...parameter, ...changes } : parameter,
      ),
    }));
  }

  function removeDraftParameter(index: number) {
    setToolDraft((current) => ({
      ...current,
      parameters: (current.parameters ?? []).filter(
        (_, parameterIndex) => parameterIndex !== index,
      ),
    }));
  }

  function updateDraftHeader(
    headerIndex: number,
    changes: Partial<HeaderDraft>,
  ) {
    setToolDraft((current) => {
      const drafts = headersToDrafts(current.headers);
      return {
        ...current,
        headers: draftsToHeaders(
          drafts.map((header, index) =>
            index === headerIndex ? { ...header, ...changes } : header,
          ),
          true,
        ),
      };
    });
  }

  async function handleStartTestCall() {
    if (!testCallsEnabled) {
      setNotice(
        "Paused agents cannot start test calls. Enable calls or switch the agent back to Draft/Live first.",
      );
      return;
    }

    if (!unsavedChangesRef.current) {
      setShowTestCall(true);
      return;
    }

    const testRevision = editRevisionRef.current;
    const saved = await handleSave();
    if (
      saved &&
      !unsavedChangesRef.current &&
      editRevisionRef.current === testRevision
    ) {
      setShowTestCall(true);
    }
  }

  function handleSetLiveCalls(enabled: boolean) {
    if (savePromiseRef.current) {
      setNotice("Please wait for the current save to finish.");
      return;
    }
    const status: AgentStatus = enabled ? "Live" : "Paused";
    updateSelectedAgent({ status });
    void handleSave({ status });
  }

  function addDraftHeader() {
    setToolDraft((current) => ({
      ...current,
      headers: { ...(current.headers ?? {}), "": "" },
    }));
  }

  function removeDraftHeader(headerIndex: number) {
    setToolDraft((current) => ({
      ...current,
      headers: draftsToHeaders(
        headersToDrafts(current.headers).filter(
          (_, index) => index !== headerIndex,
        ),
      ),
    }));
  }

  async function handleTestTool(index: number) {
    const tool = selectedAgent.tools[index];
    if (!tool) return;
    const normalized = validateTool(tool);
    if (!normalized) return;
    const key = normalized._id ?? `${normalized.name}-${index}`;
    setTestingToolKey(key);
    setNotice(`Testing ${normalized.name}...`);
    try {
      const { result } = await voiceApi.testAgentTool(selectedAgent.id, {
        tool: normalized,
        args: sampleArgsForTool(normalized),
      });
      setNotice(
        `Tool ${normalized.name} returned HTTP ${result.status} in ${result.elapsedMs}ms.`,
      );
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Tool test failed.");
    } finally {
      setTestingToolKey("");
    }
  }

  function addVariable() {
    const value = variableDraft.trim().replace(/[{}]/g, "");
    if (!value || selectedAgent.dynamicVariables.includes(value)) return;
    updateSelectedAgent({
      dynamicVariables: [...selectedAgent.dynamicVariables, value],
    });
    setVariableDraft("");
  }

  function addExtractionField() {
    const label = extractionFieldDraft.trim().slice(0, 80);
    const normalizedKey = label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 70);
    const baseKey = normalizedKey ? (/^[a-z]/.test(normalizedKey) ? normalizedKey : `field_${normalizedKey}`) : "custom_field";
    let key = baseKey;
    let suffix = 2;
    while (selectedAgent.analysisPlan.fields.some((field) => field.key === key)) key = `${baseKey}_${suffix++}`.slice(0, 80);
    if (!label) return;
    updateSelectedAgent({
      analysisPlan: {
        enabled: true,
        fields: [...selectedAgent.analysisPlan.fields, { key, label, type: "string" as const, description: `Extract ${label.toLowerCase()} from the completed call.` }].slice(0, 20),
      },
    });
    setExtractionFieldDraft("");
  }

  function copyVariableSnippet(snippet: string) {
    if (!navigator.clipboard) {
      setVariableDraft(snippet.replace(/[{}]/g, ""));
      setNotice(`Added ${snippet} to the variable box.`);
      return;
    }
    void navigator.clipboard.writeText(snippet).then(
      () => setNotice(`Copied ${snippet}.`),
      () => {
        setVariableDraft(snippet.replace(/[{}]/g, ""));
        setNotice(`Added ${snippet} to the variable box.`);
      },
    );
  }

  function copyAgentId() {
    if (!navigator.clipboard) {
      setNotice(`Agent ID: ${selectedAgent.id}`);
      return;
    }
    void navigator.clipboard.writeText(selectedAgent.id).then(
      () => setNotice("Agent ID copied."),
      () => setNotice(`Agent ID: ${selectedAgent.id}`),
    );
  }

  async function handleCopyWidgetCode() {
    try {
      await navigator.clipboard.writeText(widgetEmbedCode);
      setNotice("Widget embed code copied.");
    } catch {
      setNotice(
        "Could not copy automatically. Select the code and copy it manually.",
      );
    }
  }

  function handleGenerateWidgetKey() {
    updateSelectedAgent({
      widget: {
        ...selectedAgent.widget,
        enabled: true,
        publicKey: createWidgetPublicKey(),
      },
    });
    setNotice(
      "Widget key generated. Save the agent before using the embed code.",
    );
  }

  if (!session || agentLoading) {
    return (
      <main
        className="app-strong grid min-h-screen place-items-center gap-3 bg-[#f7f9f8] text-[#71817d]"
        role="status"
      >
        <span
          className="size-9 animate-spin rounded-full border-3 border-white/10 border-t-[#118778] motion-reduce:animate-none"
          aria-hidden="true"
        />
        Loading voice agent
      </main>
    );
  }

  if (agentLoadError || !selectedAgentLoaded) {
    return (
      <main className="agents-home-palette grid min-h-screen place-items-center bg-[#f7f9f8] px-4 text-center">
        <section className="grid max-w-lg gap-4 rounded-2xl border border-rose-300/20 bg-[#ffffff] p-6 shadow-[0_18px_46px_rgba(0,0,0,0.32)]">
          <h1 className="app-page-title m-0 text-white">
            Could not load this agent
          </h1>
          <p className="app-body m-0 text-rose-200">
            {agentLoadError || "The requested agent was not found."}
          </p>
          <button
            className="app-button-text mx-auto min-h-10 rounded-xl bg-[#118778] px-4 text-[#ffffff] transition hover:bg-[#0e6f62]"
            type="button"
            onClick={() => window.location.reload()}
          >
            Try again
          </button>
        </section>
      </main>
    );
  }

  return (
    <main
      className={`voice-agent-theme dashboard-home-theme grid min-h-screen w-full min-w-0 overflow-x-clip bg-[#f7f9f8] text-[#171717] ${showUserSidebar
        ? "lg:grid-cols-[248px_minmax(0,1fr)]"
        : "lg:grid-cols-[64px_minmax(0,1fr)]"
        }`}
    >
      <DashboardSidebar
        activeLabel="Voice Agents"
        userInitials={getInitials(session.name)}
        userName={session.name}
        userEmail={session.email}
        onLogout={handleLogout}
        onBeforeNavigate={() => confirmLeaveAgentEditor()}
        showUserSidebar={showUserSidebar}
        setShowUserSidebar={setShowUserSidebar}
      />

      <section
        className="grid min-w-0 content-start gap-0"
        aria-busy={agentMutationBusy}
        inert={agentMutation ? true : undefined}
      >
        <DashboardPageHeader
          eyebrow="Voice agent"
          title={
            <span className="flex min-w-0 flex-wrap items-center gap-2">
              <span
                className="truncate text-[20px] font-semibold leading-6 tracking-[-0.025em]"
                title={selectedAgent.name}
              >
                {selectedAgent.name}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-wider ${selectedAgent.status === "Live" ? "bg-[#edf7f4] text-[#123d35] ring-1 ring-[#b8c8c3]" : selectedAgent.status === "Paused" ? "bg-amber-50 text-amber-700 ring-1 ring-amber-200" : "bg-slate-100 text-slate-600 ring-1 ring-slate-200"}`}
              >
                <span
                  className={`size-1.5 rounded-full ${selectedAgent.status === "Live" ? "bg-[#118778]" : selectedAgent.status === "Paused" ? "bg-amber-500" : "bg-slate-400"}`}
                />
                {selectedAgent.status}
              </span>
              <button
                className="grid size-8 shrink-0 place-items-center rounded-lg border border-[#dfe7e4] bg-white text-[#60716c] transition hover:border-blue-500 hover:text-blue-700 disabled:opacity-45"
                type="button"
                aria-label={`Edit ${selectedAgent.name} name`}
                title="Edit name"
                disabled={agentMutationBusy}
                onClick={beginSelectedAgentRename}
              >
                <Icon icon="edit" />
              </button>
            </span>
          }
          description={
            <span className="inline-flex max-w-full flex-wrap items-center gap-2">
              <span className="text-xs text-[#60716c]">
                {selectedAgent.team || "Voice team"}
              </span>
              <span className="text-[#c5c8d4]" aria-hidden="true">
                •
              </span>
              <span className="shrink-0 text-[10px] font-bold uppercase tracking-[0.14em] text-[#71817d]">
                Agent ID
              </span>
              <code className="max-w-[260px] truncate rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
                {selectedAgent.id}
              </code>
              <button
                className="grid size-6 shrink-0 place-items-center rounded-md border border-[#dfe7e4] bg-white text-blue-700 transition hover:border-blue-500 hover:bg-blue-50"
                type="button"
                aria-label="Copy agent ID"
                title="Copy agent ID"
                onClick={copyAgentId}
              >
                <Icon icon="copy" />
              </button>
            </span>
          }
          actions={
            <>
              <button
                  className="app-button-text inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-[#dfe7e4] bg-white px-3 text-[#52645f] transition hover:border-blue-500 hover:text-blue-700 active:translate-y-px disabled:opacity-45"
                type="button"
                disabled={agentMutationBusy}
                onClick={() => navigateToDashboardPage("/dashboard/agents")}
              >
                <svg
                  className="size-4"
                  viewBox="0 0 20 20"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="m12 5-5 5 5 5"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                Back to agents
              </button>
              {hasUnsavedChanges ? (
                <button
                  className="app-button-text inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 text-blue-700 transition hover:bg-blue-100 active:translate-y-px disabled:opacity-45"
                  type="button"
                  disabled={agentMutationBusy}
                  title="Save agent changes"
                  onClick={() => void handleSave()}
                >
                  <Icon icon="save" />
                  {saving ? "Saving..." : "Save changes"}
                </button>
              ) : (
                <span
                  className="app-button-text inline-flex min-h-9 items-center gap-2 px-1.5 text-[#60716c]"
                  title="All changes are saved"
                >
                  <span className="grid size-5 place-items-center rounded-full bg-emerald-50 text-emerald-600">
                    <Icon icon="save" />
                  </span>
                  Saved
                </span>
              )}
              <button
                className="app-button-text inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3.5 text-blue-700 transition hover:border-blue-500 hover:bg-blue-100 active:translate-y-px disabled:opacity-45"
                type="button"
                disabled={!testCallsEnabled || agentMutationBusy}
                title={
                  testCallsEnabled
                    ? "Start browser test call"
                    : "Paused agents cannot start test calls"
                }
                onClick={() => void handleStartTestCall()}
              >
                <Icon icon="phone" />
                Test call
              </button>
              <button
                className="app-button-text inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border-0 bg-blue-600 px-4 text-white shadow-[0_8px_20px_rgba(37,99,235,0.20)] transition hover:bg-blue-700 hover:shadow-[0_10px_24px_rgba(37,99,235,0.26)] active:translate-y-px disabled:opacity-45"
                type="button"
                disabled={agentMutationBusy || (selectedAgent.status === "Live" && !hasUnsavedChanges)}
                onClick={() => {
                  updateSelectedAgent({ status: "Live" });
                  void handleSave({ status: "Live" });
                }}
              >
                <Icon icon="play" />
                {saving
                  ? "Saving..."
                  : selectedAgent.status === "Live"
                    ? hasUnsavedChanges ? "Save live changes" : "Live"
                    : "Publish"}
              </button>
              <details className="group relative">
                <summary
                  className="app-button-text grid min-h-9 min-w-9 cursor-pointer list-none place-items-center rounded-lg border border-[#dfe7e4] bg-white px-2 text-[#60716c] transition hover:border-blue-500 hover:text-blue-700"
                  aria-label="More agent actions"
                  title="More actions"
                >
                  <svg
                    className="size-4"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <circle cx="4" cy="10" r="1.5" />
                    <circle cx="10" cy="10" r="1.5" />
                    <circle cx="16" cy="10" r="1.5" />
                  </svg>
                </summary>
                <div className="absolute top-[calc(100%+8px)] right-0 z-50 grid w-48 overflow-hidden rounded-xl border border-[#dbe4e1] bg-white p-1.5 shadow-[0_18px_48px_rgba(37,40,74,0.16)]">
                  <button
                    className="app-button-text flex min-h-10 items-center gap-2 rounded-lg px-3 text-left text-[#52645f] transition hover:bg-[#f3f6f5] hover:text-[#123d35] disabled:opacity-45"
                    type="button"
                    disabled={agentMutationBusy}
                    onClick={(event) => {
                      event.currentTarget
                        .closest("details")
                        ?.removeAttribute("open");
                      void handleCloneAgent();
                    }}
                  >
                    <Icon icon="copy" /> Clone agent
                  </button>
                  <div className="my-1 h-px bg-[#eceef4]" />
                  <button
                    className="app-button-text flex min-h-10 items-center gap-2 rounded-lg px-3 text-left text-rose-600 transition hover:bg-rose-50 disabled:opacity-45"
                    type="button"
                    disabled={agentMutationBusy}
                    onClick={(event) => {
                      event.currentTarget
                        .closest("details")
                        ?.removeAttribute("open");
                      void handleDeleteAgent();
                    }}
                  >
                    <svg
                      className="size-4"
                      viewBox="0 0 20 20"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M4.5 6h11M8 6V4.5h4V6m-6 0 .6 9h6.8l.6-9M8.5 9v3.5m3-3.5v3.5"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    Delete agent
                  </button>
                </div>
              </details>
            </>
          }
        />

        <section className={contentGridClass}>
          <section className="grid min-w-0 content-start gap-4">
            <article className="agent-editor-shell dashboard-flat-panel min-w-0 overflow-hidden bg-white">
              <div className="agent-editor-header flex flex-col gap-4 bg-white px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <h2 className="m-0 text-sm font-semibold tracking-[-0.02em] text-[#171821]">
                    {tabPresentation[activeTab].title}
                  </h2>
                  <p className="app-caption mt-1 mb-0">
                    {tabPresentation[activeTab].detail}
                  </p>
                </div>
                <div
                  className="flex max-w-full gap-1 overflow-x-auto rounded-xl bg-blue-50 p-1"
                  role="group"
                  aria-label="Agent editor sections"
                >
                  {tabs.map((tab) => (
                    <button
                      className={`app-button-text min-h-8 rounded-lg px-3 py-1.5 transition focus-visible:ring-2 focus-visible:ring-blue-500/60 ${activeTab === tab.id
                        ? "bg-blue-600 text-white shadow-[0_5px_12px_rgba(37,99,235,0.18)]"
                        : "text-[#52645f] hover:bg-white hover:text-blue-700"
                        }`}
                      key={tab.id}
                      type="button"
                      aria-pressed={activeTab === tab.id}
                      onClick={() => setActiveTab(tab.id)}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="agent-editor-body bg-white px-4 pb-5 sm:px-5">
                {activeTab === "builder" ? (
                  <div className="grid gap-4">
                    {selectedAgent.guidedSetup?.templateId && selectedAgent.guidedSetup.integrationMode !== "requests" && selectedAgent.status === "Draft" ? (
                      <div className="rounded-xl border border-[#c5ded5] bg-[#f1f9f6] p-4 text-sm text-[#29423b]">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                          <div><strong className="block">Launch checklist</strong><p className="mt-1 text-xs leading-5">Complete these steps, then enable live calls. Advanced model and webhook settings are optional.</p></div>
                          <span className="w-fit rounded-full bg-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#0e6f62]">Guided setup</span>
                        </div>
                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          {[
                            { label: "Automation tools", ready: selectedAgent.guidedSetup.integrationMode === "collect" || selectedAgent.tools.some((tool) => tool.enabled !== false), detail: selectedAgent.guidedSetup.integrationMode === "native" ? `${selectedAgent.tools.filter((tool) => tool.managedBy === "vozon" && tool.enabled !== false).length} Vozon tools active` : selectedAgent.guidedSetup.integrationMode === "collect" ? "Collect-only mode ready" : "Connect and test a business tool" },
                            { label: "Result fields", ready: selectedAgent.analysisPlan.enabled && selectedAgent.analysisPlan.fields.length > 0, detail: `${selectedAgent.analysisPlan.fields.length} fields configured` },
                            { label: "Test call", ready: recentCalls.length > 0, detail: recentCalls.length > 0 ? "A call has been recorded" : "Run one successful and one failed test" },
                            { label: "Phone route", ready: selectedAgent.phone !== "Not assigned", detail: selectedAgent.phone === "Not assigned" ? "Assign a phone number" : "Number assigned; enable live calls after testing" },
                          ].map((item) => (
                            <div className="flex items-start gap-2 rounded-lg border border-[#c5ded5] bg-white p-3" key={item.label}>
                              <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-[10px] font-bold ${item.ready ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>{item.ready ? "✓" : "!"}</span>
                              <span><strong className="block text-xs text-[#14231f]">{item.label}</strong><span className="mt-0.5 block text-xs leading-5 text-[#71817d]">{item.detail}</span></span>
                            </div>
                          ))}
                        </div>
                        <div className="mt-3 flex flex-wrap gap-3">
                          <button className="text-xs font-bold text-[#0e6f62] hover:underline" type="button" onClick={() => setActiveTab("tools")}>Review tools and results →</button>
                          <button className="text-xs font-bold text-[#0e6f62] hover:underline" type="button" onClick={() => setShowTestCall(true)}>Make a test call →</button>
                          <button className="text-xs font-bold text-[#0e6f62] hover:underline" type="button" onClick={() => setActiveTab("calls")}>Phone and go live →</button>
                          {selectedAgent.guidedSetup.integrationMode === "digitalbot" ? <Link className="text-xs font-bold text-[#0e6f62] hover:underline" href="/dashboard/integrations">Connect DigitalBot →</Link> : null}
                        </div>
                      </div>
                    ) : null}
                    <div className="hidden gap-3 lg:grid-cols-2">
                      <InputField
                        label="Agent name"
                        value={selectedAgent.name}
                        onChange={(name) => updateSelectedAgent({ name })}
                      />
                      <InputField
                        label="Business / team"
                        value={selectedAgent.team}
                        onChange={(team) => updateSelectedAgent({ team })}
                      />
                    </div>

                    {selectedAgent.guidedSetup?.templateId ? (
                      <button className="flex min-h-11 w-full items-center justify-between rounded-xl border border-[#dbe4e1] bg-[#f8fafc] px-4 text-left" type="button" aria-expanded={showAdvancedBuilder} onClick={() => setShowAdvancedBuilder((current) => !current)}>
                        <span><strong className="block text-sm text-[#14231f]">Advanced voice settings</strong><span className="mt-0.5 block text-xs text-[#71817d]">Models, providers, speed, concurrency, and audio tuning</span></span>
                        <span className="text-sm font-bold text-[#0e6f62]">{showAdvancedBuilder ? "Hide" : "Show"}</span>
                      </button>
                    ) : null}

                    {!selectedAgent.guidedSetup?.templateId || showAdvancedBuilder ? <section className="agent-stack-panel overflow-hidden bg-white">
                      <div className="flex flex-col gap-2 px-1 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <h3 className="app-section-title m-0">
                            Voice pipeline
                          </h3>
                          <p className="app-caption mt-1 mb-0">
                            The three connected services that listen, reason,
                            and respond.
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-blue-700">
                            {selectedAgent.pipelineMode}
                          </span>
                        </div>
                      </div>

                      <div className="voice-pipeline-flow flex flex-col gap-3 rounded-2xl bg-blue-50/40 p-3 lg:flex-row lg:items-stretch lg:p-4">
                        {voiceStackCards.map((card) => (
                          <div className="contents" key={card.id}>
                            <button
                              className={`voice-pipeline-node group relative grid min-h-32 min-w-0 flex-1 cursor-pointer gap-3 overflow-hidden rounded-xl border bg-white p-4 text-left transition duration-200 hover:border-blue-500 ${openStackConfig === card.id
                                ? "z-10 border-blue-500 ring-4 ring-blue-500/10"
                                : "border-[#dbe4e1]"
                                }`}
                              type="button"
                              aria-label={`Configure ${card.label}`}
                              aria-pressed={openStackConfig === card.id}
                              onClick={() => setOpenStackConfig(card.id)}
                            >
                              <span
                                aria-hidden="true"
                                className="absolute inset-x-0 top-0 h-1 bg-blue-600"
                              />
                              <span className="flex items-center justify-between gap-3">
                                <span className="flex min-w-0 items-center gap-2">
                                  <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-blue-50 text-[10px] font-bold text-blue-700">
                                    {card.step}
                                  </span>
                                  <span className="app-label truncate text-[#64748b]">
                                    {card.label}
                                  </span>
                                </span>
                                <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-[#d7e0dd] bg-white text-[#737789] transition group-hover:border-blue-400 group-hover:bg-blue-50 group-hover:text-blue-700">
                                  <Icon icon="edit" />
                                </span>
                              </span>
                              <span className="grid min-w-0 gap-1">
                                <strong className="block truncate text-[13px] font-semibold leading-5 tracking-[-0.01em] text-[#111827]">
                                  {card.title}
                                </strong>
                                <span className="app-caption block truncate text-[#64748b]">
                                  {card.provider}
                                </span>
                              </span>
                            </button>
                          </div>
                        ))}
                      </div>
                    </section> : null}

                    {promptExpanded ? (
                      <button
                        className="fixed inset-0 z-50 cursor-default bg-slate-950/30 backdrop-blur-sm"
                        type="button"
                        aria-label="Close expanded prompt editor"
                        onClick={() => setPromptExpanded(false)}
                      />
                    ) : null}
                    <section
                      className={`agent-prompt-editor overflow-hidden bg-white transition ${promptExpanded ? "fixed inset-4 z-60 grid grid-rows-[auto_minmax(0,1fr)] rounded-xl border border-[#dbe4e1] shadow-[0_30px_90px_rgba(27,27,34,0.24)] sm:inset-8" : "border-t border-[#e6ecea]"}`}
                    >
                      <div className={`flex flex-col gap-3 bg-white py-4 sm:flex-row sm:items-center sm:justify-between ${promptExpanded ? "px-5" : "px-1"}`}>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="app-section-title m-0">
                              System instructions
                            </h3>
                            <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-blue-700">
                              Version {selectedAgent.version}
                            </span>
                          </div>
                          <p className="app-caption mt-1 mb-0">
                            Define how the agent introduces itself, reasons, and
                            responds.
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <button
                              className="app-button-text inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-blue-600 bg-blue-600 px-2.5 text-white transition hover:border-blue-700 hover:bg-blue-700"
                            type="button"
                            aria-pressed={promptExpanded}
                            onClick={() =>
                              setPromptExpanded((current) => !current)
                            }
                          >
                            <svg
                              className="size-4"
                              viewBox="0 0 20 20"
                              fill="none"
                              aria-hidden="true"
                            >
                              <path
                                d={
                                  promptExpanded
                                    ? "M7 3v4H3m10-4v4h4M7 17v-4H3m10 4v-4h4"
                                    : "M3 7V3h4m10 4V3h-4M3 13v4h4m10-4v4h-4"
                                }
                                stroke="currentColor"
                                strokeWidth="1.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                            {promptExpanded ? "Collapse" : "Expand"}
                          </button>
                        </div>
                      </div>

                      <div
                        className={`grid gap-4 ${promptExpanded ? "min-h-0 grid-rows-[auto_minmax(0,1fr)] px-5 pb-5" : "px-1 pb-4"}`}
                      >
                        <label className="app-label grid gap-2">
                          <span>Opening message</span>
                          <input
                            className="app-control-text min-h-12 rounded-lg border border-[#d9e2ec] bg-white px-4 text-black shadow-[0_1px_2px_rgba(15,23,42,0.04)] outline-none transition focus:border-[#118778] focus:ring-4 focus:ring-[#118778]/10"
                            value={selectedAgent.firstMessage}
                            onChange={(event) =>
                              updateSelectedAgent({
                                firstMessage: event.target.value,
                              })
                            }
                          />
                        </label>

                        <label className="app-label grid min-h-0 gap-2">
                          <span className="flex items-center justify-between gap-3">
                            <span>Prompt</span>
                            <span className="app-caption font-normal">
                              {selectedAgent.prompt.length.toLocaleString(
                                "en-IN",
                              )}{" "}
                              characters · ~
                              {Math.ceil(
                                selectedAgent.prompt.length / 4,
                              ).toLocaleString("en-IN")}{" "}
                              tokens
                            </span>
                          </span>
                          <textarea
                            className={`app-control-text min-h-72 resize-y overflow-y-auto rounded-lg border border-[#d9e2ec] bg-white p-4 leading-6 text-black shadow-[0_1px_2px_rgba(15,23,42,0.04)] outline-none transition focus:border-[#118778] focus:ring-4 focus:ring-[#118778]/10 ${promptExpanded ? "h-full max-h-none resize-none" : "h-[340px] max-h-[65vh] lg:h-[400px]"}`}
                            value={selectedAgent.prompt}
                            onChange={(event) =>
                              updateSelectedAgent({
                                prompt: event.target.value,
                              })
                            }
                          />
                        </label>
                      </div>
                    </section>

                    {openStackConfig ? (
                      <StackConfigurationModal
                        stack={openStackConfig}
                        agent={selectedAgent}
                        catalog={modelCatalog}
                        languageCatalog={languageCatalog}
                        languageOptions={languageOptions}
                        previewingVoice={previewingVoice}
                        saving={agentMutationBusy}
                        dirty={hasUnsavedChanges}
                        onChange={updateSelectedAgent}
                        onLanguageChange={updateAgentLanguage}
                        onPipelineModeChange={updatePipelineMode}
                        onPreview={(input) => void handlePreviewVoice(input)}
                        onVoiceCloned={addClonedVoice}
                        onClose={() => setOpenStackConfig(null)}
                        onSave={() => void saveStackConfig()}
                      />
                    ) : null}

                    {!selectedAgent.guidedSetup?.templateId || showAdvancedBuilder ? <>
                      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_240px]">
                        <div className="min-w-0 rounded-lg bg-[#f8fafc] px-4 py-3">
                          <span className="app-label block">Active runtime</span>
                          <strong className="app-strong block wrap-break-word">
                            {selectedAgent.pipelineMode === "realtime"
                              ? `${selectedAgent.realtimeProvider} / ${selectedAgent.realtimeModel}`
                              : `${selectedAgent.sttProvider} -> ${selectedAgent.llmProvider} -> ${selectedAgent.ttsProvider}`}
                          </strong>
                        </div>
                        <label className="app-label grid gap-2 rounded-lg bg-[#f8fafc] px-4 py-3">
                          <span>Creativity</span>
                          <input
                            className="accent-[#118778]"
                            type="range"
                            min="0"
                            max="2"
                            step="0.05"
                            value={selectedAgent.temperature}
                            onChange={(event) =>
                              updateSelectedAgent({
                                temperature: Number(event.target.value),
                              })
                            }
                          />
                        </label>
                      </div>

                      <section className="grid gap-3 rounded-xl border border-[#e6ecea] bg-[#f8fafc] p-4">
                        <div>
                          <h3 className="app-section-title m-0">Voice tuning</h3>
                          <span className="app-caption">
                            Control how quickly, clearly, and aggressively the
                            live agent responds.
                          </span>
                        </div>
                        <div className="grid gap-3 lg:grid-cols-3">
                          <SliderField
                            label="Voice speed"
                            value={selectedAgent.voiceSpeed}
                            min={voiceSpeedRange.min}
                            max={voiceSpeedRange.max}
                            step={voiceSpeedRange.step}
                            valueText={`${selectedAgent.voiceSpeed.toFixed(2)}x`}
                            onChange={(value) =>
                              updateSelectedAgent({ voiceSpeed: value })
                            }
                          />
                          <SliderField
                            label="Voice pitch"
                            value={selectedAgent.voicePitch}
                            min={voicePitchRange.min}
                            max={voicePitchRange.max}
                            step={voicePitchRange.step}
                            valueText={
                              selectedAgent.voicePitch > 0
                                ? `+${selectedAgent.voicePitch}`
                                : String(selectedAgent.voicePitch)
                            }
                            disabled={!voicePitchSupported}
                            title={
                              voicePitchSupported
                                ? "Pitch applies to Sarvam bulbul:v2."
                                : "Pitch is available only for Sarvam bulbul:v2."
                            }
                            onChange={(value) =>
                              updateSelectedAgent({ voicePitch: value })
                            }
                          />
                          <SliderField
                            label="Concurrent calls"
                            value={selectedAgent.maxConcurrentCalls}
                            min={concurrentCallsRange.min}
                            max={concurrentCallsRange.max}
                            step={concurrentCallsRange.step}
                            valueText={String(selectedAgent.maxConcurrentCalls)}
                            onChange={(value) =>
                              updateSelectedAgent({ maxConcurrentCalls: value })
                            }
                          />
                          <SelectField
                            label="Interruption sensitivity"
                            defaultValue="medium"
                            value={selectedAgent.interruptionSensitivity}
                            options={["low", "medium", "high"]}
                            onChange={(value) =>
                              updateSelectedAgent({
                                interruptionSensitivity:
                                  value as BackendAgent["interruptionSensitivity"],
                              })
                            }
                          />
                          <SelectField
                            label="Background profile"
                            defaultValue="none"
                            value={selectedAgent.backgroundNoise}
                            options={["none", "office", "cafe", "street"]}
                            onChange={(value) =>
                              updateSelectedAgent({
                                backgroundNoise:
                                  value as BackendAgent["backgroundNoise"],
                              })
                            }
                          />
                          <InputField
                            label="Callback email"
                            value={selectedAgent.callbackEmail}
                            placeholder="ops@example.com"
                            onChange={(callbackEmail) =>
                              updateSelectedAgent({ callbackEmail })
                            }
                          />
                        </div>
                      </section>
                    </> : null}
                  </div>
                ) : null}

                {activeTab === "behavior" ? (
                  <div className="grid gap-4">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                      <div>
                        <span className="app-label text-[#0e6f62]">
                          Conversation policy
                        </span>
                        <h3 className="mt-1 mb-0 text-lg font-bold tracking-[-0.02em] text-[#171821]">
                          Behavior and call flow
                        </h3>
                        <p className="app-caption mt-1 mb-0">
                          Control turn-taking, safeguards, handoff,
                          availability, and voicemail.
                        </p>
                      </div>
                      <span className="app-caption">
                        Changes are applied when the agent is saved.
                      </span>
                    </div>

                    <div className="grid gap-px overflow-hidden rounded-xl border border-[#dbe4e1] bg-[#e7e9f1] md:grid-cols-2 xl:grid-cols-4">
                      {behaviorMetrics.map((metric) => (
                        <BehaviorMetric
                          key={metric.label}
                          label={metric.label}
                          value={metric.value}
                          tone={metric.tone}
                        />
                      ))}
                    </div>

                    <BehaviorPanel
                      title="Conversation Flow"
                      detail="Opening behavior, turn taking, and caller control"
                      icon="agent"
                    >
                      <div className="grid gap-3 lg:grid-cols-2">
                        <SelectField
                          label="Opening mode"
                          defaultValue="assistant-speaks-first"
                          value={selectedAgent.firstMessageMode}
                          options={firstMessageModeOptions}
                          onChange={(value) =>
                            updateFirstMessageMode(value as FirstMessageMode)
                          }
                        />
                        <SelectField
                          label="Endpointing mode"
                          defaultValue="fast"
                          value={selectedAgent.behavior.endpointingMode}
                          options={endpointingModeOptions}
                          onChange={(value) =>
                            updateBehavior({
                              endpointingMode:
                                value as AgentBehavior["endpointingMode"],
                            })
                          }
                        />
                      </div>

                      <div className="grid gap-3 lg:grid-cols-2">
                        {flowSettings
                          .filter(
                            (setting) =>
                              setting.field === "interruptions" ||
                              setting.field === "userStartsFirst" ||
                              setting.field === "autoFillResponses" ||
                              setting.field === "agentCanTerminate",
                          )
                          .map(renderBehaviorToggle)}
                      </div>
                    </BehaviorPanel>

                    <div className="grid gap-4 xl:grid-cols-2">
                      <BehaviorPanel
                        title="Timing Limits"
                        detail="Response delay, silence handling, and call duration"
                        icon="code"
                      >
                        <div className="grid gap-3">
                          <InputField
                            label="Response delay (ms)"
                            value={String(
                              selectedAgent.behavior.responseDelayMs,
                            )}
                            onChange={(value) =>
                              updateBehavior({
                                responseDelayMs: Number(value) || 0,
                              })
                            }
                          />
                          <InputField
                            label="Max idle time (seconds)"
                            value={String(
                              selectedAgent.behavior.maxIdleSeconds,
                            )}
                            onChange={(value) =>
                              updateBehavior({
                                maxIdleSeconds: Number(value) || 5,
                              })
                            }
                          />
                          <InputField
                            label="Max call duration (seconds)"
                            value={String(
                              selectedAgent.behavior.maxCallDurationSeconds,
                            )}
                            onChange={(value) =>
                              updateBehavior({
                                maxCallDurationSeconds: Number(value) || 30,
                              })
                            }
                          />
                        </div>
                      </BehaviorPanel>

                      <BehaviorPanel
                        title="Handoff And Keypad"
                        detail="Human transfer target and IVR keypad sequence"
                        icon="route"
                      >
                        <div className="grid gap-3">
                          {flowSettings
                            .filter((setting) => setting.field === "dtmfDial")
                            .map(renderBehaviorToggle)}
                          <InputField
                            label="Transfer phone"
                            value={selectedAgent.behavior.transferPhone}
                            placeholder="+14155550123"
                            onChange={(value) =>
                              updateBehavior({ transferPhone: value })
                            }
                          />
                          <InputField
                            label="Transfer message"
                            value={selectedAgent.behavior.transferMessage}
                            placeholder="Please hold while I transfer your call."
                            onChange={(value) =>
                              updateBehavior({ transferMessage: value })
                            }
                          />
                          <InputField
                            label="DTMF sequence"
                            value={selectedAgent.behavior.dtmfSequence}
                            placeholder="1234,w,#"
                            onChange={(value) =>
                              updateBehavior({ dtmfSequence: value })
                            }
                          />
                        </div>
                      </BehaviorPanel>
                    </div>

                    <BehaviorPanel
                      title="Availability"
                      detail="Timezone and daily call window"
                      icon="shield"
                    >
                      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_260px]">
                        <ToggleRow
                          title="Business hours guard"
                          detail="Block browser and phone calls outside the schedule below."
                          enabled={selectedAgent.businessHoursEnabled}
                          onChange={(businessHoursEnabled) =>
                            updateSelectedAgent({ businessHoursEnabled })
                          }
                        />
                        <SelectField
                          label="Agent timezone"
                          defaultValue="UTC"
                          value={selectedAgent.businessHours.timezone || "UTC"}
                          options={getTimezoneOptions(
                            selectedAgent.businessHours.timezone,
                          )}
                          onChange={(timezone) =>
                            updateBusinessHours({ timezone })
                          }
                        />
                      </div>

                      <div className="overflow-hidden rounded-lg border border-[#e6ecea]">
                        {selectedSchedule.map((item) => (
                          <div
                            className="grid gap-2 border-b border-[#edf0f5] bg-white p-3 last:border-b-0 sm:grid-cols-[64px_92px_minmax(0,1fr)_minmax(0,1fr)]"
                            key={item.day}
                          >
                            <span className="app-strong self-center">
                              {businessDayLabels[item.day]}
                            </span>
                            <label className="app-label flex items-center gap-2">
                              <input
                                className="size-4 accent-[#118778]"
                                type="checkbox"
                                checked={item.enabled}
                                onChange={(event) =>
                                  updateBusinessDay(item.day, {
                                    enabled: event.target.checked,
                                  })
                                }
                              />
                              Open
                            </label>
                            <label className="app-label grid gap-1">
                              <span>Start</span>
                              <input
                                className="app-control-text min-h-10 rounded-lg border border-[#dbe4e1] bg-white px-3 text-black outline-none transition focus:border-[#118778] focus:ring-4 focus:ring-[#118778]/10"
                                type="time"
                                value={item.start}
                                onChange={(event) =>
                                  updateBusinessDay(item.day, {
                                    start: event.target.value,
                                  })
                                }
                              />
                            </label>
                            <label className="app-label grid gap-1">
                              <span>End</span>
                              <input
                                className="app-control-text min-h-10 rounded-lg border border-[#dbe4e1] bg-white px-3 text-black outline-none transition focus:border-[#118778] focus:ring-4 focus:ring-[#118778]/10"
                                type="time"
                                value={item.end}
                                onChange={(event) =>
                                  updateBusinessDay(item.day, {
                                    end: event.target.value,
                                  })
                                }
                              />
                            </label>
                          </div>
                        ))}
                      </div>
                    </BehaviorPanel>

                    <BehaviorPanel
                      title="Voicemail"
                      detail="Detection policy and message"
                      icon="phone"
                    >
                      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_260px]">
                        {flowSettings
                          .filter(
                            (setting) => setting.field === "voicemailHandling",
                          )
                          .map(renderBehaviorToggle)}
                        <SelectField
                          label="Voicemail action"
                          defaultValue="hangup"
                          value={selectedAgent.behavior.voicemailAction}
                          options={voicemailActionOptions}
                          onChange={(value) =>
                            updateBehavior({
                              voicemailAction:
                                value as AgentBehavior["voicemailAction"],
                            })
                          }
                        />
                      </div>

                      <label className="app-label grid gap-2">
                        <span>Voicemail message</span>
                        <textarea
                          className="app-control-text min-h-24 resize-y rounded-lg border border-[#dbe4e1] bg-white p-3 text-black outline-none transition focus:border-[#118778] focus:ring-4 focus:ring-[#118778]/10"
                          value={selectedAgent.behavior.voicemailMessage}
                          onChange={(event) =>
                            updateBehavior({
                              voicemailMessage: event.target.value,
                            })
                          }
                        />
                      </label>
                    </BehaviorPanel>
                  </div>
                ) : null}

                {activeTab === "tools" ? (
                  <div className="grid gap-4">
                    {selectedAgent.nativeAppointments?.enabled ? (
                      <NativeAppointmentsPanel agentId={selectedAgent.id} timezone={selectedAgent.nativeAppointments.timezone} />
                    ) : null}
                    <section className="overflow-hidden rounded-xl border border-[#dbe4e1] bg-white">
                      <div className="flex flex-col gap-2 border-b border-[#edf0f4] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <h3 className="app-section-title m-0">Call result fields</h3>
                          <span className="app-caption">Choose the information extracted after every completed call.</span>
                        </div>
                        <label className="app-label flex items-center gap-2 rounded-lg border border-[#dbe4e1] bg-[#fafcfb] px-3 py-2">
                          <input className="size-4 accent-[#2563eb]" type="checkbox" checked={selectedAgent.analysisPlan.enabled} onChange={(event) => updateSelectedAgent({ analysisPlan: { ...selectedAgent.analysisPlan, enabled: event.target.checked } })} />
                          Extract results
                        </label>
                      </div>
                      <div className="grid gap-3 p-4">
                        <div className="flex flex-wrap gap-2">
                          {selectedAgent.analysisPlan.fields.map((field) => {
                            const isCore = ["outcome", "caller_name", "next_step"].includes(field.key);
                            return (
                              <span className="inline-flex min-h-9 items-center gap-2 rounded-full border border-[#c5ded5] bg-[#f1f9f6] px-3 text-xs font-semibold text-[#29423b]" key={field.key} title={field.description}>
                                {field.label}
                                {isCore ? <span className="text-[9px] uppercase tracking-wide text-[#0e6f62]">Core</span> : <button className="text-base leading-none text-[#71817d] hover:text-rose-600" type="button" aria-label={`Remove ${field.label}`} onClick={() => updateSelectedAgent({ analysisPlan: { ...selectedAgent.analysisPlan, fields: selectedAgent.analysisPlan.fields.filter((item) => item.key !== field.key) } })}>×</button>}
                              </span>
                            );
                          })}
                        </div>
                        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_120px]">
                          <input className="app-control-text min-h-10 rounded-lg border border-[#dbe4e1] bg-white px-3 outline-none transition focus:border-[#118778] focus:ring-4 focus:ring-[#118778]/10" value={extractionFieldDraft} maxLength={80} placeholder="Example: Preferred location" onChange={(event) => setExtractionFieldDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addExtractionField(); } }} />
                          <button className="app-button-text rounded-lg border border-[#b8c8c3] bg-white px-3 text-[#0e6f62] disabled:opacity-50" type="button" disabled={!extractionFieldDraft.trim() || selectedAgent.analysisPlan.fields.length >= 20} onClick={addExtractionField}>Add field</button>
                        </div>
                        <span className="app-caption">These values appear in call details, API responses, and connected Google Sheets.</span>
                      </div>
                    </section>
                    <section className="overflow-hidden rounded-xl border border-[#dbe4e1] bg-white">
                      <div className="flex flex-col gap-3 border-b border-[#edf0f4] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <h3 className="app-section-title m-0">
                            Google Workspace
                          </h3>
                          <span className="app-caption">
                            Configure Calendar and Sheets destinations for this
                            agent.
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-emerald-700">
                            {Number(selectedAgent.googleCalendar.enabled) +
                              Number(selectedAgent.googleSheets.enabled)}{" "}
                            resources enabled
                          </span>
                          <button
                            className="min-h-8 rounded-lg border border-[#d7e0dd] bg-white px-3 text-xs font-semibold text-[#0e6f62] transition hover:border-[#9fcfc3] hover:bg-[#edf7f4]"
                            type="button"
                            onClick={() =>
                              router.push("/dashboard/integrations")
                            }
                          >
                            Manage connection
                          </button>
                        </div>
                      </div>
                      <div className="divide-y divide-[#edf0f4] px-4">
                        <article>
                          <ToggleRow
                            title="Google Calendar"
                            detail="Check availability and create confirmed appointments during calls."
                            enabled={selectedAgent.googleCalendar.enabled}
                            compact
                            onChange={(enabled) =>
                              updateSelectedAgent({
                                googleCalendar: {
                                  ...selectedAgent.googleCalendar,
                                  enabled,
                                },
                              })
                            }
                          />
                          {selectedAgent.googleCalendar.enabled ? (
                            <div className="grid gap-3 border-t border-[#edf0f4] bg-[#fafcfb] px-4 py-4 sm:grid-cols-2">
                              <InputField
                                label="Calendar ID"
                                value={selectedAgent.googleCalendar.calendarId}
                                placeholder="primary or calendar email"
                                onChange={(calendarId) =>
                                  updateSelectedAgent({
                                    googleCalendar: {
                                      ...selectedAgent.googleCalendar,
                                      calendarId,
                                    },
                                  })
                                }
                              />
                              <InputField
                                label="Calendar name"
                                value={
                                  selectedAgent.googleCalendar.calendarName
                                }
                                placeholder="Sales appointments"
                                onChange={(calendarName) =>
                                  updateSelectedAgent({
                                    googleCalendar: {
                                      ...selectedAgent.googleCalendar,
                                      calendarName,
                                    },
                                  })
                                }
                              />
                              <InputField
                                label="Timezone"
                                value={selectedAgent.googleCalendar.timezone}
                                placeholder="Asia/Kolkata"
                                onChange={(timezone) =>
                                  updateSelectedAgent({
                                    googleCalendar: {
                                      ...selectedAgent.googleCalendar,
                                      timezone,
                                    },
                                  })
                                }
                              />
                              <InputField
                                label="Duration (minutes)"
                                value={String(
                                  selectedAgent.googleCalendar
                                    .appointmentDurationMinutes,
                                )}
                                onChange={(value) =>
                                  updateSelectedAgent({
                                    googleCalendar: {
                                      ...selectedAgent.googleCalendar,
                                      appointmentDurationMinutes:
                                        Number(value) || 30,
                                    },
                                  })
                                }
                              />
                            </div>
                          ) : null}
                        </article>
                        <article>
                          <ToggleRow
                            title="Google Sheets"
                            detail="Automatically copy completed calls and confirmed workflow outcomes. Requires a connected Google Workspace account."
                            enabled={selectedAgent.googleSheets.enabled}
                            compact
                            onChange={(enabled) =>
                              updateSelectedAgent({
                                googleSheets: {
                                  ...selectedAgent.googleSheets,
                                  enabled,
                                },
                              })
                            }
                          />
                          {selectedAgent.googleSheets.enabled ? (
                            <div className="grid gap-3 border-t border-[#edf0f4] bg-[#fafcfb] px-4 py-4 sm:grid-cols-2">
                              <InputField
                                label="Google Sheet link or ID"
                                value={selectedAgent.googleSheets.spreadsheetId}
                                placeholder="https://docs.google.com/spreadsheets/d/.../edit"
                                onChange={(spreadsheetId) =>
                                  updateSelectedAgent({
                                    googleSheets: {
                                      ...selectedAgent.googleSheets,
                                      spreadsheetId,
                                    },
                                  })
                                }
                              />
                              <InputField
                                label="Spreadsheet name"
                                value={
                                  selectedAgent.googleSheets.spreadsheetName
                                }
                                placeholder="Inbound leads"
                                onChange={(spreadsheetName) =>
                                  updateSelectedAgent({
                                    googleSheets: {
                                      ...selectedAgent.googleSheets,
                                      spreadsheetName,
                                    },
                                  })
                                }
                              />
                              <InputField
                                label="Sheet tab"
                                value={selectedAgent.googleSheets.sheetName}
                                placeholder="Sheet1"
                                onChange={(sheetName) =>
                                  updateSelectedAgent({
                                    googleSheets: {
                                      ...selectedAgent.googleSheets,
                                      sheetName,
                                    },
                                  })
                                }
                              />
                              <span className="app-caption self-end pb-3">
                                Only {selectedAgent.name} writes to this Sheet
                                destination.
                              </span>
                            </div>
                          ) : null}
                        </article>
                      </div>
                    </section>
                    <section className="grid gap-3">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                        <div>
                          <h3 className="app-section-title m-0">
                            Webhook tools
                          </h3>
                          <span className="app-caption">
                            Configure functions with a webhook URL, headers,
                            parameters, method, timeout, and execution options.
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="app-label w-fit rounded-full border border-[#b8c8c3] bg-[#edf7f4] px-2.5 py-1 text-[#118778]">
                            {selectedAgent.tools.length} / 20 configured
                          </span>
                          <button
                            className="app-button-text min-h-9 rounded-lg bg-[#118778] px-3 text-white transition hover:bg-[#0e6f62]"
                            type="button"
                            onClick={() =>
                              setShowToolCreator((current) => !current)
                            }
                          >
                            {showToolCreator ? "Close creator" : "+ New tool"}
                          </button>
                        </div>
                      </div>

                      {selectedAgent.tools.map((tool, index) => {
                        const parameters = tool.parameters ?? [];
                        const headers = headersToDrafts(tool.headers);
                        const toolKey = tool._id ?? `${tool.name}-${index}`;
                        const isTesting = testingToolKey === toolKey;
                        const isDigitalBotManaged = tool.managedBy === "digitalbot";
                        const isVozonManaged = tool.managedBy === "vozon";

                        if (isDigitalBotManaged || isVozonManaged) {
                          return (
                            <article
                              className="flex flex-col gap-3 rounded-xl border border-[#b8c8c3] bg-[#edf7f4] p-4 sm:flex-row sm:items-center sm:justify-between"
                              key={toolKey}
                            >
                              <div className="flex min-w-0 items-center gap-3">
                                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-white text-[#118778]">
                                  <Icon icon="tool" />
                                </span>
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <strong className="app-strong">
                                      {tool.name}
                                    </strong>
                                    <span className="app-label rounded-full border border-[#b8c8c3] bg-white px-2 py-0.5 text-[#008c96]">
                                      {isVozonManaged
                                        ? (session?.organization?.whiteLabelAccountId ? "Built-in integration" : "Managed by Vozon")
                                        : "Managed by DigitalBot"}
                                    </span>
                                  </div>
                                  <span className="app-caption block">
                                    {tool.description}
                                  </span>
                                </div>
                              </div>
                              <div className="flex shrink-0 items-center gap-2">
                                <span className="app-label rounded-lg border border-[#b8c8c3] bg-white px-3 py-2 text-[#008c96]">
                                  {tool.enabled !== false
                                    ? "Active"
                                    : "Inactive"}
                                </span>
                                {isVozonManaged ? (
                                  <span className="app-label rounded-lg border border-[#b8c8c3] bg-white px-3 py-2 text-[#0e6f62]">Built in</span>
                                ) : (
                                  <button
                                    className="app-button-text min-h-9 rounded-lg border border-[#b8c8c3] bg-white px-3 text-[#118778] transition hover:bg-[#f0fdff] disabled:cursor-not-allowed disabled:opacity-60"
                                    type="button"
                                    disabled={isTesting}
                                    onClick={() => void handleTestTool(index)}
                                  >
                                    {isTesting ? "Testing..." : "Test"}
                                  </button>
                                )}
                              </div>
                            </article>
                          );
                        }

                        return (
                          <article
                            className="overflow-hidden rounded-xl border border-[#dbe4e1] bg-white shadow-[0_10px_26px_rgba(15,23,42,0.05)]"
                            key={toolKey}
                          >
                            <div className="flex flex-col gap-3 border-b border-[#edf0f5] bg-[#f8fafc] px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
                              <div className="flex min-w-0 items-center gap-3">
                                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#edf7f4] text-[#118778]">
                                  <Icon icon="tool" />
                                </span>
                                <div className="min-w-0">
                                  <strong className="app-strong block truncate">
                                    {tool.name || `Tool ${index + 1}`}
                                  </strong>
                                  <span className="app-caption block truncate">
                                    {tool.url || "Webhook URL required"}
                                  </span>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                <label className="app-label flex min-h-9 items-center gap-2 rounded-lg border border-[#dbe4e1] bg-white px-3">
                                  <input
                                    className="size-4 accent-[#118778]"
                                    type="checkbox"
                                    checked={tool.enabled !== false}
                                    onChange={(event) =>
                                      updateTool(index, {
                                        enabled: event.target.checked,
                                      })
                                    }
                                  />
                                  Enabled
                                </label>
                                <button
                                  className={`app-button-text min-h-9 rounded-lg border px-3 transition ${expandedToolKey === toolKey ? "border-[#9fcfc3] bg-[#edf7f4] text-[#0e6f62]" : "border-[#d5d8df] bg-white text-[#475569] hover:border-[#9fcfc3]"}`}
                                  type="button"
                                  onClick={() =>
                                    setExpandedToolKey((current) =>
                                      current === toolKey ? "" : toolKey,
                                    )
                                  }
                                >
                                  {expandedToolKey === toolKey
                                    ? "Close"
                                    : "Configure"}
                                </button>
                                <button
                                  className="app-button-text min-h-9 rounded-lg border border-[#b8c8c3] bg-white px-3 text-[#118778] transition hover:bg-[#edf7f4] disabled:cursor-not-allowed disabled:opacity-60"
                                  type="button"
                                  disabled={isTesting}
                                  onClick={() => void handleTestTool(index)}
                                >
                                  {isTesting ? "Testing..." : "Test"}
                                </button>
                                <button
                                  className="app-button-text min-h-9 rounded-lg border border-[#d5d8df] bg-white px-3 text-[#475569] transition hover:bg-[#f8fafc]"
                                  type="button"
                                  onClick={() => duplicateTool(index)}
                                >
                                  Duplicate
                                </button>
                                <button
                                  className="app-button-text min-h-9 rounded-lg border border-rose-200 bg-white px-3 text-rose-600 transition hover:bg-rose-50"
                                  type="button"
                                  onClick={() => removeTool(index)}
                                >
                                  Remove
                                </button>
                              </div>
                            </div>

                            {expandedToolKey === toolKey ? (
                              <div className="grid gap-4 p-4">
                                <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_150px_160px]">
                                  <InputField
                                    label="Function name"
                                    value={tool.name}
                                    placeholder="getUserInfo"
                                    onChange={(name) =>
                                      updateTool(index, { name })
                                    }
                                  />
                                  <SelectField
                                    label="Method"
                                    defaultValue="POST"
                                    value={tool.method}
                                    options={toolMethodOptions}
                                    onChange={(method) =>
                                      updateTool(index, {
                                        method: method as AgentTool["method"],
                                      })
                                    }
                                  />
                                  <InputField
                                    label="Timeout seconds"
                                    value={String(tool.timeoutSeconds)}
                                    onChange={(timeoutSeconds) =>
                                      updateTool(index, {
                                        timeoutSeconds:
                                          Number(timeoutSeconds) || 8,
                                      })
                                    }
                                  />
                                </div>

                                <InputField
                                  label="Webhook URL"
                                  value={tool.url}
                                  placeholder="https://api.company.com/user"
                                  onChange={(url) => updateTool(index, { url })}
                                />

                                <label className="app-label grid gap-2">
                                  <span>Description</span>
                                  <textarea
                                    className="app-control-text min-h-20 resize-y rounded-lg border border-[#dbe4e1] bg-white p-3 text-black outline-none transition focus:border-[#118778] focus:ring-4 focus:ring-[#118778]/10"
                                    value={tool.description}
                                    placeholder="Tell the agent exactly when to use this function."
                                    onChange={(event) =>
                                      updateTool(index, {
                                        description: event.target.value,
                                      })
                                    }
                                  />
                                </label>

                                <div className="grid gap-3 rounded-xl border border-[#e6ecea] bg-[#f8fafc] p-3">
                                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                    <div>
                                      <strong className="app-strong block">
                                        Headers
                                      </strong>
                                      <span className="app-caption">
                                        Authorization, API keys, content type
                                        overrides, or tenant headers.
                                      </span>
                                    </div>
                                    <button
                                      className="app-button-text min-h-9 rounded-lg border border-[#d5d8df] bg-white px-3 text-[#118778]"
                                      type="button"
                                      onClick={() => addToolHeader(index)}
                                    >
                                      Add header
                                    </button>
                                  </div>
                                  {headers.length ? (
                                    <div className="grid gap-2">
                                      {headers.map((header, headerIndex) => (
                                        <HeaderEditor
                                          key={`${toolKey}-header-${headerIndex}`}
                                          header={header}
                                          onChange={(changes) =>
                                            updateToolHeader(
                                              index,
                                              headerIndex,
                                              changes,
                                            )
                                          }
                                          onRemove={() =>
                                            removeToolHeader(index, headerIndex)
                                          }
                                        />
                                      ))}
                                    </div>
                                  ) : (
                                    <span className="app-caption rounded-lg border border-dashed border-[#cbd5e1] bg-white p-3 text-center">
                                      No custom headers.
                                    </span>
                                  )}
                                </div>

                                <div className="grid gap-3 rounded-xl border border-[#e6ecea] bg-[#f8fafc] p-3">
                                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                    <div>
                                      <strong className="app-strong block">
                                        Parameters
                                      </strong>
                                      <span className="app-caption">
                                        These become the JSON fields the agent
                                        sends to your webhook.
                                      </span>
                                    </div>
                                    <button
                                      className="app-button-text min-h-9 rounded-lg border border-[#d5d8df] bg-white px-3 text-[#118778]"
                                      type="button"
                                      onClick={() => addToolParameter(index)}
                                    >
                                      Add parameter
                                    </button>
                                  </div>
                                  {parameters.length ? (
                                    <div className="grid gap-2">
                                      {parameters.map(
                                        (parameter, parameterIndex) => (
                                          <ToolParameterEditor
                                            key={
                                              parameter._id ??
                                              `${toolKey}-parameter-${parameterIndex}`
                                            }
                                            parameter={parameter}
                                            onChange={(changes) =>
                                              updateToolParameter(
                                                index,
                                                parameterIndex,
                                                changes,
                                              )
                                            }
                                            onRemove={() =>
                                              removeToolParameter(
                                                index,
                                                parameterIndex,
                                              )
                                            }
                                          />
                                        ),
                                      )}
                                    </div>
                                  ) : (
                                    <span className="app-caption rounded-lg border border-dashed border-[#cbd5e1] bg-white p-3 text-center">
                                      No parameters yet.
                                    </span>
                                  )}
                                </div>

                                <div className="grid gap-3 rounded-xl border border-[#e6ecea] bg-white p-3">
                                  <strong className="app-strong block">
                                    Execution and filler
                                  </strong>
                                  <div className="grid gap-3 lg:grid-cols-3">
                                    <ToggleRow
                                      title="Run after call"
                                      detail="Execute this webhook after the session closes."
                                      enabled={tool.runAfterCall === true}
                                      onChange={(runAfterCall) =>
                                        updateTool(index, { runAfterCall })
                                      }
                                    />
                                    <ToggleRow
                                      title="Send when caller requests WhatsApp details"
                                      detail="Run this webhook during the call when the caller asks for details on WhatsApp or accepts your offer."
                                      enabled={tool.triggerOnCallerIntent === "whatsapp_details"}
                                      onChange={(enabled) => updateTool(index, { triggerOnCallerIntent: enabled ? "whatsapp_details" : "", ...(enabled ? { runAfterCall: false } : {}) })}
                                    />
                                    <ToggleRow
                                      title="Wait for filler"
                                      detail="Speak filler first, then call the webhook."
                                      enabled={
                                        tool.executeAfterMessage === true
                                      }
                                      onChange={(executeAfterMessage) =>
                                        updateTool(index, {
                                          executeAfterMessage,
                                        })
                                      }
                                    />
                                    <ToggleRow
                                      title="Exclude session id"
                                      detail="Do not add call/session metadata to webhook args."
                                      enabled={tool.excludeSessionId !== false}
                                      onChange={(excludeSessionId) =>
                                        updateTool(index, { excludeSessionId })
                                      }
                                    />
                                  </div>
                                  <label className="app-label grid gap-2">
                                    <span>
                                      Filler messages while calling tool
                                    </span>
                                    <textarea
                                      className="app-control-text min-h-24 resize-y rounded-lg border border-[#dbe4e1] bg-white p-3 text-black outline-none transition focus:border-[#118778] focus:ring-4 focus:ring-[#118778]/10"
                                      value={(tool.messages ?? []).join("\n")}
                                      placeholder={
                                        "Let me check that for you.\nOne moment while I look that up."
                                      }
                                      onChange={(event) =>
                                        updateTool(index, {
                                          messages: event.target.value
                                            .split("\n")
                                            .map((item) => item.trim())
                                            .filter(Boolean),
                                        })
                                      }
                                    />
                                    <span className="app-caption">
                                      One line is picked at random. If wait is
                                      off, the webhook starts while the agent
                                      says it.
                                    </span>
                                  </label>
                                </div>
                              </div>
                            ) : null}
                          </article>
                        );
                      })}

                      {!selectedAgent.tools.length ? (
                        <span className="app-caption rounded-xl border border-dashed border-[#cbd5e1] bg-white p-5 text-center">
                          No webhook tools configured yet.
                        </span>
                      ) : null}
                    </section>

                    {showToolCreator ? (
                      <section className="grid gap-4 rounded-xl border border-[#9fcfc3] bg-[#f7f9f8] p-4 shadow-[0_16px_40px_rgba(37,40,74,0.08)]">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                          <div>
                            <h3 className="app-section-title m-0">
                              Add webhook tool
                            </h3>
                            <span className="app-caption">
                              Set the name, description, webhook, headers,
                              parameters, method, and timeout.
                            </span>
                          </div>
                          <button
                            className="app-button-text min-h-10 rounded-lg bg-[#118778] px-4 text-white shadow-sm"
                            type="button"
                            onClick={addTool}
                          >
                            Add tool
                          </button>
                        </div>

                        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_150px_160px]">
                          <InputField
                            label="Function name"
                            value={toolDraft.name}
                            placeholder="getUserInfo"
                            onChange={(name) =>
                              setToolDraft((current) => ({ ...current, name }))
                            }
                          />
                          <SelectField
                            label="Method"
                            defaultValue="POST"
                            value={toolDraft.method}
                            options={toolMethodOptions}
                            onChange={(method) =>
                              setToolDraft((current) => ({
                                ...current,
                                method: method as AgentTool["method"],
                              }))
                            }
                          />
                          <InputField
                            label="Timeout seconds"
                            value={String(toolDraft.timeoutSeconds)}
                            onChange={(timeoutSeconds) =>
                              setToolDraft((current) => ({
                                ...current,
                                timeoutSeconds: Number(timeoutSeconds) || 8,
                              }))
                            }
                          />
                        </div>
                        <InputField
                          label="Webhook URL"
                          value={toolDraft.url}
                          placeholder="https://api.company.com/user"
                          onChange={(url) =>
                            setToolDraft((current) => ({ ...current, url }))
                          }
                        />
                        <InputField
                          label="Description"
                          value={toolDraft.description}
                          placeholder="Retrieves user information using their email."
                          onChange={(description) =>
                            setToolDraft((current) => ({
                              ...current,
                              description,
                            }))
                          }
                        />

                        <div className="grid gap-3 rounded-xl border border-[#b8c8c3] bg-white p-3">
                          <div>
                            <strong className="app-strong block">
                              Filler while tool runs
                            </strong>
                            <span className="app-caption">
                              Messages the agent can say while calling this
                              webhook.
                            </span>
                          </div>
                          <ToggleRow
                            title="Wait for filler"
                            detail="Speak filler first, then call the webhook."
                            enabled={toolDraft.executeAfterMessage === true}
                            onChange={(executeAfterMessage) =>
                              setToolDraft((current) => ({
                                ...current,
                                executeAfterMessage,
                              }))
                            }
                          />
                          <label className="app-label grid gap-2">
                            <span>Filler messages</span>
                            <textarea
                              className="app-control-text min-h-24 resize-y rounded-lg border border-[#dbe4e1] bg-white p-3 text-black outline-none transition focus:border-[#118778] focus:ring-4 focus:ring-[#118778]/10"
                              value={(toolDraft.messages ?? []).join("\n")}
                              placeholder={
                                "Let me check that for you.\nOne moment while I look that up."
                              }
                              onChange={(event) =>
                                setToolDraft((current) => ({
                                  ...current,
                                  messages: event.target.value
                                    .split("\n")
                                    .map((item) => item.trim())
                                    .filter(Boolean),
                                }))
                              }
                            />
                          </label>
                        </div>

                        <div className="grid gap-3 rounded-xl border border-[#b8c8c3] bg-white p-3">
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                              <strong className="app-strong block">
                                Headers
                              </strong>
                              <span className="app-caption">
                                Example: Authorization: Bearer token.
                              </span>
                            </div>
                            <button
                              className="app-button-text min-h-9 rounded-lg border border-[#d5d8df] bg-white px-3 text-[#118778]"
                              type="button"
                              onClick={addDraftHeader}
                            >
                              Add header
                            </button>
                          </div>
                          {headersToDrafts(toolDraft.headers).length ? (
                            <div className="grid gap-2">
                              {headersToDrafts(toolDraft.headers).map(
                                (header, headerIndex) => (
                                  <HeaderEditor
                                    key={`draft-header-${headerIndex}`}
                                    header={header}
                                    onChange={(changes) =>
                                      updateDraftHeader(headerIndex, changes)
                                    }
                                    onRemove={() =>
                                      removeDraftHeader(headerIndex)
                                    }
                                  />
                                ),
                              )}
                            </div>
                          ) : (
                            <span className="app-caption rounded-lg border border-dashed border-[#cbd5e1] bg-[#f8fafc] p-3 text-center">
                              No custom headers.
                            </span>
                          )}
                        </div>

                        <div className="grid gap-3 rounded-xl border border-[#b8c8c3] bg-white p-3">
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                              <strong className="app-strong block">
                                Parameters
                              </strong>
                              <span className="app-caption">
                                Fields the agent should collect and send.
                              </span>
                            </div>
                            <button
                              className="app-button-text min-h-9 rounded-lg border border-[#d5d8df] bg-white px-3 text-[#118778]"
                              type="button"
                              onClick={addDraftParameter}
                            >
                              Add parameter
                            </button>
                          </div>
                          {(toolDraft.parameters ?? []).length ? (
                            <div className="grid gap-2">
                              {(toolDraft.parameters ?? []).map(
                                (parameter, parameterIndex) => (
                                  <ToolParameterEditor
                                    key={`draft-parameter-${parameterIndex}`}
                                    parameter={parameter}
                                    onChange={(changes) =>
                                      updateDraftParameter(
                                        parameterIndex,
                                        changes,
                                      )
                                    }
                                    onRemove={() =>
                                      removeDraftParameter(parameterIndex)
                                    }
                                  />
                                ),
                              )}
                            </div>
                          ) : (
                            <span className="app-caption rounded-lg border border-dashed border-[#cbd5e1] bg-[#f8fafc] p-3 text-center">
                              No parameters added.
                            </span>
                          )}
                        </div>
                      </section>
                    ) : null}

                    <section className="grid gap-3 rounded-xl border border-[#e6ecea] bg-white p-4">
                      <div>
                        <h3 className="app-section-title m-0">
                          Lifecycle webhooks
                        </h3>
                        <span className="app-caption">
                          Send context before a call or receive call results
                          after completion.
                        </span>
                      </div>
                      <div className="grid gap-3 lg:grid-cols-2">
                        <InputField
                          label="Prefetch data webhook"
                          value={selectedAgent.prefetchWebhook}
                          placeholder="https://api.company.com/prefetch"
                          onChange={(value) =>
                            updateSelectedAgent({ prefetchWebhook: value })
                          }
                        />
                        <InputField
                          label="End-of-call webhook"
                          value={selectedAgent.endOfCallWebhook}
                          placeholder="https://api.company.com/calls/end"
                          onChange={(value) =>
                            updateSelectedAgent({ endOfCallWebhook: value })
                          }
                        />
                      </div>
                    </section>

                    <section className="grid gap-3 rounded-xl border border-[#e6ecea] bg-white p-4">
                      <div>
                        <h3 className="app-section-title m-0">
                          Dynamic variables
                        </h3>
                        <span className="app-caption">
                          Reusable values for prompts, widgets, and webhooks.
                        </span>
                      </div>
                      <div className="grid gap-2 rounded-lg border border-[#e6ecea] bg-[#f8fafc] p-3">
                        <strong className="app-strong block">
                          System variables
                        </strong>
                        <div className="flex flex-wrap gap-2">
                          {systemDynamicVariables.map((variable) => (
                            <button
                              className="app-label rounded-full border border-[#b8c8c3] bg-white px-2.5 py-1 text-[#118778] transition hover:border-[#b8c8c3] hover:bg-[#edf7f4]"
                              key={variable}
                              type="button"
                              title="Copy variable"
                              aria-label={`Copy ${variable} variable`}
                              onClick={() =>
                                copyVariableSnippet(`{${variable}}`)
                              }
                            >
                              {`{${variable}}`}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {selectedAgent.dynamicVariables.map((variable) => (
                          <button
                            className="app-label rounded-full border border-[#b8c8c3] bg-[#edf7f4] px-2.5 py-1 text-[#118778] transition hover:border-[#b8c8c3] hover:bg-white"
                            key={variable}
                            type="button"
                            title="Remove variable"
                            aria-label={`Remove ${variable} variable`}
                            onClick={() =>
                              updateSelectedAgent({
                                dynamicVariables:
                                  selectedAgent.dynamicVariables.filter(
                                    (item) => item !== variable,
                                  ),
                              })
                            }
                          >
                            {`{${variable}}`} x
                          </button>
                        ))}
                      </div>
                      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_84px]">
                        <input
                          className="app-control-text min-h-10 rounded-lg border border-[#dbe4e1] bg-white px-3 outline-none transition focus:border-[#118778] focus:ring-4 focus:ring-[#118778]/10"
                          aria-label="New dynamic variable name"
                          value={variableDraft}
                          placeholder="customerID"
                          onChange={(event) =>
                            setVariableDraft(event.target.value)
                          }
                        />
                        <button
                          className="app-button-text rounded-lg border border-[#d5d8df] bg-white px-3 text-[#118778]"
                          type="button"
                          onClick={addVariable}
                        >
                          Add
                        </button>
                      </div>
                    </section>
                  </div>
                ) : null}

                {activeTab === "calls" ? (
                  <div className="grid gap-4">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                      <div>
                        <span className="app-label text-[#0e6f62]">
                          Telephony operations
                        </span>
                        <h3 className="mt-1 mb-0 text-lg font-bold tracking-[-0.02em] text-[#171821]">
                          Calling and routing
                        </h3>
                        <p className="app-caption mt-1 mb-0">
                          Verify readiness, control safeguards, and review this
                          agent’s latest calls.
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] ${inboundReady && outboundReady ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}
                      >
                        {inboundReady && outboundReady
                          ? "Routes ready"
                          : "Needs attention"}
                      </span>
                    </div>
                    <section className="grid gap-4 rounded-xl border border-[#dbe4e1] bg-white p-4">
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                        <div>
                          <h3 className="app-section-title m-0">
                            Call enablement
                          </h3>
                          <span className="app-caption">
                            Live phone traffic requires a Live agent and ready
                            phone route. Dashboard test calls work for Draft
                            agents.
                          </span>
                        </div>
                        <button
                          className="app-button-text inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#118778] px-3 text-white transition hover:bg-[#0e6f62] disabled:cursor-not-allowed disabled:opacity-60"
                          type="button"
                          disabled={!testCallsEnabled || agentMutationBusy}
                          onClick={() => void handleStartTestCall()}
                        >
                          <Icon icon="phone" />
                          Test call
                        </button>
                      </div>

                      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_240px]">
                        <ToggleRow
                          title="Enable live phone calls"
                          detail="Allow inbound and outbound phone calls for this agent."
                          enabled={liveCallsEnabled}
                          onChange={handleSetLiveCalls}
                        />
                        <div className="rounded-lg border border-[#dbe4e1] bg-[#fafcfb] p-3">
                          <span className="app-label block">Agent status</span>
                          <strong
                            className={`app-strong block ${selectedTone.text}`}
                          >
                            {selectedAgent.status}
                          </strong>
                          <span className="app-caption">
                            Save happens automatically when toggled.
                          </span>
                        </div>
                      </div>

                      <div className="grid overflow-hidden rounded-lg border border-[#dbe4e1] bg-[#edf0f4] gap-px md:grid-cols-2 xl:grid-cols-4">
                        {callReadiness.map((item) => (
                          <div
                            className={`p-3 ${item.ready
                              ? "bg-white text-[#047857]"
                              : "bg-white text-[#b45309]"
                              }`}
                            key={item.label}
                          >
                            <span className="app-label block opacity-80">
                              {item.label}
                            </span>
                            <strong className="app-strong block text-current">
                              {item.value}
                            </strong>
                          </div>
                        ))}
                      </div>
                    </section>

                    <div className="grid gap-px overflow-hidden rounded-lg border border-[#dbe4e1] bg-[#edf0f4] lg:grid-cols-4">
                      <div className="bg-white p-3">
                        <span className="app-label block">Assigned phone</span>
                        <strong className="app-strong block truncate">
                          {selectedAgent.phone}
                        </strong>
                      </div>
                      <div className="bg-white p-3">
                        <span className="app-label block">
                          Incoming call routing
                        </span>
                        <strong
                          className={`app-strong ${voiceConfig?.sip.inboundConfigured ? "text-[#059669]" : "text-[#dc2626]"}`}
                        >
                          {voiceConfig?.sip.inboundConfigured
                            ? "Configured"
                            : "Missing"}
                        </strong>
                      </div>
                      <div className="bg-white p-3">
                        <span className="app-label block">Voice service</span>
                        <strong
                          className={`app-strong ${voiceConfig?.agentName ? "text-[#059669]" : "text-[#dc2626]"}`}
                        >
                          {voiceConfig?.agentName ? "Available" : "Missing"}
                        </strong>
                      </div>
                      <div className="bg-white p-3">
                        <span className="app-label block">Phone provider</span>
                        <strong
                          className={`app-strong ${voiceConfig?.vobiz.configured ? "text-[#059669]" : "text-[#dc2626]"}`}
                        >
                          {voiceConfig?.vobiz.configured
                            ? "Connected"
                            : "Missing"}
                        </strong>
                      </div>
                    </div>

                    {!voiceConfig?.sip.inboundConfigured ? (
                      <p className="app-caption m-0 rounded-lg border border-[#fecaca] bg-[#fef2f2] p-3 text-[#b91c1c]">
                        Incoming call routing is not configured. Contact your
                        administrator, then sync phone routes.
                      </p>
                    ) : null}

                    {!voiceConfig?.sip.inboundDestinationConfigured ? (
                      <p className="app-caption m-0 rounded-lg border border-[#fecaca] bg-[#fef2f2] p-3 text-[#b91c1c]">
                        The incoming call destination is not configured. Contact
                        your administrator, then sync phone routes.
                      </p>
                    ) : null}

                    <div className="flex flex-wrap gap-2">
                      <button
                        className="app-button-text min-h-10 rounded-lg border border-blue-200 bg-white px-3 text-blue-700 transition hover:border-blue-400 hover:bg-blue-50"
                        type="button"
                        disabled={agentMutationBusy}
                        onClick={() => void handleSyncPhoneRoutes()}
                      >
                        Sync phone routes
                      </button>
                      <button
                        className="app-button-text min-h-10 rounded-lg border border-blue-200 bg-white px-3 text-blue-700 transition hover:border-blue-400 hover:bg-blue-50"
                        type="button"
                        disabled={agentMutationBusy}
                        onClick={() =>
                          navigateToDashboardPage("/dashboard/phone-number")
                        }
                      >
                        Manage numbers
                      </button>
                    </div>

                    <BehaviorPanel
                      title="Call safeguards"
                      detail="Recording, consent, continuity, and caller memory"
                      icon="shield"
                    >
                      <div className="grid gap-3 lg:grid-cols-2">
                        <ToggleRow
                          title="Enable recording"
                          detail="Store recording URL in end-of-call webhook payload."
                          enabled={selectedAgent.callSettings.recordingEnabled}
                          onChange={(enabled) =>
                            updateSelectedAgent({
                              callSettings: {
                                ...selectedAgent.callSettings,
                                recordingEnabled: enabled,
                              },
                            })
                          }
                        />
                        <ToggleRow
                          title="Do-not-call detection"
                          detail="Detect opt-out intent and mark session metadata."
                          enabled={
                            selectedAgent.callSettings.doNotCallDetection
                          }
                          onChange={(enabled) =>
                            updateSelectedAgent({
                              callSettings: {
                                ...selectedAgent.callSettings,
                                doNotCallDetection: enabled,
                              },
                            })
                          }
                        />
                        <ToggleRow
                          title="Session continuation"
                          detail="Continue conversations by session or caller identifier."
                          enabled={
                            selectedAgent.callSettings.sessionContinuation
                          }
                          onChange={(enabled) =>
                            updateSelectedAgent({
                              callSettings: {
                                ...selectedAgent.callSettings,
                                sessionContinuation: enabled,
                              },
                            })
                          }
                        />
                        <ToggleRow
                          title="Memory"
                          detail="Use a caller identifier key for repeat interactions."
                          enabled={selectedAgent.callSettings.memoryEnabled}
                          onChange={(enabled) =>
                            updateSelectedAgent({
                              callSettings: {
                                ...selectedAgent.callSettings,
                                memoryEnabled: enabled,
                              },
                            })
                          }
                        />
                      </div>
                    </BehaviorPanel>

                    <section className="overflow-hidden rounded-xl border border-[#dbe4e1] bg-white">
                      <div className="flex items-center justify-between gap-3 border-b border-[#edf0f4] px-4 py-3.5">
                        <div>
                          <h3 className="app-section-title m-0">
                            Recent calls
                          </h3>
                          <span className="app-caption">
                            Latest activity for this voice agent
                          </span>
                        </div>
                        <button
                          className="app-button-text min-h-9 rounded-lg border border-[#d5d8df] bg-white px-3 text-[#118778]"
                          type="button"
                          onClick={() =>
                            navigateToDashboardPage("/dashboard/calls")
                          }
                        >
                          View all
                        </button>
                      </div>
                      <div className="grid gap-2 bg-[#fbfbfe] p-4">
                        {recentCalls.map((call) => (
                          <article
                            className="grid gap-3 rounded-lg border border-[#e6ecea] bg-white p-3 md:grid-cols-[minmax(0,1fr)_120px_90px]"
                            key={call._id}
                          >
                            <strong className="app-strong truncate">
                              {call.callerNumber ||
                                call.calledNumber ||
                                "Browser caller"}
                            </strong>
                            <span className="app-caption capitalize">
                              {call.status}
                            </span>
                            <span className="app-caption md:text-right">
                              {Math.floor(call.durationSeconds / 60)}:
                              {String(call.durationSeconds % 60).padStart(
                                2,
                                "0",
                              )}
                            </span>
                          </article>
                        ))}
                        {!recentCalls.length ? (
                          <div className="rounded-lg border border-dashed border-[#d5d8df] bg-[#f8fafc] p-5 text-center">
                            <span className="app-caption">
                              No real calls recorded for this agent yet.
                            </span>
                          </div>
                        ) : null}
                      </div>
                    </section>
                  </div>
                ) : null}

                {activeTab === "widget" ? (
                  <div className="grid gap-4">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                      <div>
                        <span className="app-label text-[#0e6f62]">
                          Web deployment
                        </span>
                        <h3 className="mt-1 mb-0 text-lg font-bold tracking-[-0.02em] text-[#171821]">
                          Website voice widget
                        </h3>
                        <p className="app-caption mt-1 mb-0">
                          Configure access, appearance, and deployment from one
                          focused workspace.
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] ${selectedAgent.widget.enabled ? "bg-emerald-50 text-emerald-700" : "bg-[#edf7f4] text-[#0e6f62]"}`}
                      >
                        {selectedAgent.widget.enabled ? "Enabled" : "Draft"}
                      </span>
                    </div>

                    <section className="flex flex-col gap-3 rounded-xl border border-[#dfe7e4] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-3">
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#edf7f4] text-[#0e6f62]">
                          <Icon icon="widget" />
                        </span>
                        <div>
                          <strong className="app-strong block">
                            Public widget
                          </strong>
                          <span className="app-caption">
                            Allow website visitors to start browser voice
                            sessions.
                          </span>
                        </div>
                      </div>
                      <label className="relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center">
                        <input
                          className="peer sr-only"
                          type="checkbox"
                          checked={selectedAgent.widget.enabled}
                          onChange={(event) =>
                            updateSelectedAgent({
                              widget: {
                                ...selectedAgent.widget,
                                enabled: event.target.checked,
                              },
                            })
                          }
                        />
                        <span className="absolute inset-0 rounded-full bg-[#cbd5e1] transition peer-checked:bg-[#118778] peer-focus-visible:ring-4 peer-focus-visible:ring-[#118778]/15" />
                        <span className="absolute left-1 size-5 rounded-full bg-white shadow-sm transition peer-checked:translate-x-5" />
                      </label>
                    </section>

                    <section className="grid gap-4 rounded-xl border border-[#dbe4e1] bg-white p-4">
                      <div>
                        <h3 className="app-section-title m-0">
                          Access and appearance
                        </h3>
                        <span className="app-caption">
                          Secure the widget and match it to the website where it
                          will be installed.
                        </span>
                      </div>
                      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_120px]">
                          <InputField
                            label="Public widget key"
                            value={selectedAgent.widget.publicKey}
                            onChange={(value) =>
                              updateSelectedAgent({
                                widget: {
                                  ...selectedAgent.widget,
                                  publicKey: value,
                                },
                              })
                            }
                          />
                          <button
                            className="app-button-text min-h-10 self-end rounded-lg border border-[#d5d8df] bg-white px-3 text-[#118778]"
                            type="button"
                            onClick={handleGenerateWidgetKey}
                          >
                            Generate
                          </button>
                        </div>
                        <InputField
                          label="Allowed domains (comma separated)"
                          value={selectedAgent.widget.allowedDomains.join(", ")}
                          placeholder="example.com, app.example.com"
                          onChange={(value) =>
                            updateSelectedAgent({
                              widget: {
                                ...selectedAgent.widget,
                                allowedDomains: value
                                  .split(",")
                                  .map((item) => item.trim())
                                  .filter(Boolean),
                              },
                            })
                          }
                        />
                      </div>

                      <div className="grid gap-3 lg:grid-cols-4">
                        <SelectField
                          label="Widget theme"
                          defaultValue="auto"
                          value={selectedAgent.widget.theme}
                          options={["light", "dark", "auto"]}
                          onChange={(value) =>
                            updateSelectedAgent({
                              widget: {
                                ...selectedAgent.widget,
                                theme: value as AgentWidget["theme"],
                              },
                            })
                          }
                        />
                        <SelectField
                          label="Position"
                          defaultValue="bottom-right"
                          value={selectedAgent.widget.position}
                          options={["bottom-right", "bottom-left", "inline"]}
                          onChange={(value) =>
                            updateSelectedAgent({
                              widget: {
                                ...selectedAgent.widget,
                                position: value as AgentWidget["position"],
                              },
                            })
                          }
                        />
                        <InputField
                          label="Button text"
                          value={selectedAgent.widget.buttonText}
                          onChange={(value) =>
                            updateSelectedAgent({
                              widget: {
                                ...selectedAgent.widget,
                                buttonText: value,
                              },
                            })
                          }
                        />
                        <label className="app-label grid gap-2">
                          <span>Accent color</span>
                          <span className="grid grid-cols-[44px_minmax(0,1fr)] gap-2">
                            <input
                              aria-label="Widget accent color"
                              className="h-10 w-11 rounded-lg border border-[#dbe4e1] bg-white p-1"
                              type="color"
                              value={selectedAgent.widget.accentColor}
                              onChange={(event) =>
                                updateSelectedAgent({
                                  widget: {
                                    ...selectedAgent.widget,
                                    accentColor: event.target.value,
                                  },
                                })
                              }
                            />
                            <input
                              className="app-control-text min-h-10 rounded-lg border border-[#dbe4e1] bg-white px-3 text-black outline-none transition focus:border-[#118778] focus:ring-4 focus:ring-[#118778]/10"
                              aria-label="Widget accent color hex value"
                              value={selectedAgent.widget.accentColor}
                              onChange={(event) =>
                                updateSelectedAgent({
                                  widget: {
                                    ...selectedAgent.widget,
                                    accentColor: event.target.value,
                                  },
                                })
                              }
                            />
                          </span>
                        </label>
                      </div>
                    </section>

                    {selectedAgent.status !== "Live" ||
                      !selectedAgent.widget.publicKey ? (
                      <p className="app-caption m-0 rounded-lg border border-[#fde68a] bg-[#fffbeb] p-3 text-[#92400e]">
                        {selectedAgent.status !== "Live"
                          ? "Publish this agent before enabling the widget on a public website."
                          : "Generate and save a public widget key before installation."}
                      </p>
                    ) : null}

                    <section className="overflow-hidden rounded-xl border border-[#dbe4e1] bg-white">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf0f4] px-4 py-3.5">
                        <div>
                          <h3 className="app-section-title m-0">
                            Preview and installation
                          </h3>
                          <span className="app-caption">
                            Confirm the visitor experience, then copy the embed
                            code to your website.
                          </span>
                        </div>
                        <span className="grid size-8 place-items-center rounded-lg bg-[#edf7f4] text-[#118778]">
                          <Icon icon="widget" />
                        </span>
                      </div>

                      <div className="grid gap-px bg-[#e5e7ef] lg:grid-cols-[minmax(340px,1.15fr)_minmax(300px,.85fr)]">
                        <div className="bg-white p-4">
                          <div className="mb-3 flex items-center justify-between gap-3">
                            <div>
                              <h3 className="app-section-title m-0">Preview</h3>
                              <span className="app-caption">
                                Public site widget
                              </span>
                            </div>
                            <span className="rounded-full bg-[#edf7f4] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[.1em] text-[#0e6f62]">
                              {selectedAgent.widget.position.replace("-", " ")}
                            </span>
                          </div>

                          <div className="widget-preview-canvas relative grid min-h-[230px] content-end overflow-hidden rounded-xl border border-[#dbe4e1] p-4">
                            <div
                              className="absolute inset-x-0 top-0 flex h-10 items-center gap-1.5 border-b border-[#dbe4e1] bg-white/80 px-3"
                              aria-hidden="true"
                            >
                              <span className="size-2 rounded-full bg-[#d6d8e3]" />
                              <span className="size-2 rounded-full bg-[#d6d8e3]" />
                              <span className="size-2 rounded-full bg-[#d6d8e3]" />
                              <span className="ml-2 h-5 flex-1 rounded-md bg-[#f0f1f7]" />
                            </div>
                            <div
                              className={`w-full max-w-[270px] rounded-xl border border-[#dfe7e4] bg-white p-4 shadow-[0_18px_45px_rgba(37,40,74,0.14)] ${selectedAgent.widget.position === "bottom-left" ? "justify-self-start" : "justify-self-end"}`}
                            >
                              <div className="mb-3 flex items-center gap-2">
                                <span
                                  className="grid size-8 place-items-center rounded-full text-white"
                                  style={{
                                    backgroundColor:
                                      selectedAgent.widget.accentColor,
                                  }}
                                >
                                  <Icon icon="phone" />
                                </span>
                                <span>
                                  <strong className="app-strong block">
                                    {selectedAgent.name}
                                  </strong>
                                  <span className="app-caption">
                                    Voice assistant
                                  </span>
                                </span>
                              </div>
                              <div
                                aria-hidden="true"
                                className="app-button-text inline-flex min-h-9 w-full items-center justify-center gap-2 rounded-lg px-3 text-white"
                                style={{
                                  backgroundColor:
                                    selectedAgent.widget.accentColor,
                                }}
                              >
                                <Icon icon="phone" />
                                {selectedAgent.widget.buttonText}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="grid content-start gap-3 bg-[#fbfbfe] p-4">
                          <div>
                            <h3 className="app-section-title m-0">
                              Installation readiness
                            </h3>
                            <span className="app-caption">
                              Complete these checks before going live.
                            </span>
                          </div>
                          <div className="grid overflow-hidden rounded-xl border border-[#dbe4e1] bg-white">
                            {[
                              {
                                label: "Agent published",
                                ready: selectedAgent.status === "Live",
                              },
                              {
                                label: "Public key generated",
                                ready: Boolean(selectedAgent.widget.publicKey),
                              },
                              {
                                label: "Allowed domain added",
                                ready:
                                  selectedAgent.widget.allowedDomains.length >
                                  0,
                              },
                            ].map((item) => (
                              <span
                                className="flex items-center justify-between gap-3 border-b border-[#edf0f4] px-3 py-2.5 last:border-b-0"
                                key={item.label}
                              >
                                <span className="app-body">{item.label}</span>
                                <span
                                  className={`app-label rounded-full px-2 py-0.5 ${item.ready ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}
                                >
                                  {item.ready ? "Ready" : "Required"}
                                </span>
                              </span>
                            ))}
                          </div>

                          <details className="overflow-hidden rounded-xl border border-[#dbe4e1] bg-white">
                            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-3 marker:hidden">
                              <span>
                                <strong className="app-strong block">
                                  Embed code
                                </strong>
                                <span className="app-caption">
                                  Paste before the closing body tag.
                                </span>
                              </span>
                              <span className="app-button-text rounded-lg bg-[#edf7f4] px-2.5 py-1.5 text-[#0e6f62]">
                                View code
                              </span>
                            </summary>
                            <div className="border-t border-[#edf0f4] p-3">
                              <button
                                className="app-button-text mb-3 inline-flex min-h-9 w-full items-center justify-center gap-2 rounded-lg border border-[#d5d8df] bg-white px-3 text-[#111827]"
                                type="button"
                                onClick={handleCopyWidgetCode}
                              >
                                <Icon icon="copy" />
                                Copy embed code
                              </button>
                              <pre className="m-0 max-h-[180px] overflow-auto rounded-lg bg-[#111827] p-3 text-xs leading-5 text-[#cbd5e1]">
                                {widgetEmbedCode}
                              </pre>
                            </div>
                          </details>

                          <button
                            className="app-button-text min-h-10 w-full rounded-lg border border-[#b8c8c3] bg-white px-3 text-[#0e6f62] transition hover:bg-[#edf7f4] disabled:cursor-not-allowed disabled:opacity-50"
                            type="button"
                            disabled={!selectedAgent.widget.publicKey}
                            onClick={() =>
                              window.open(
                                widgetUrl,
                                "_blank",
                                "noopener,noreferrer",
                              )
                            }
                          >
                            Open widget page
                          </button>
                        </div>
                      </div>
                    </section>

                    <div className="grid gap-3 rounded-lg border border-[#e6ecea] bg-white p-3">
                      <div>
                        <h3 className="app-section-title m-0">
                          Metadata parameters
                        </h3>
                        <span className="app-caption">
                          These query values can become session metadata for
                          prompt variables and webhooks.
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {selectedAgent.dynamicVariables.map((item) => (
                          <span
                            className="app-label rounded-full border border-[#b8c8c3] bg-[#edf7f4] px-2.5 py-1 text-[#118778]"
                            key={item}
                          >
                            {item}
                          </span>
                        ))}
                      </div>
                      <code className="app-caption block max-w-full overflow-x-auto break-all rounded-lg bg-[#f8fafc] p-3 text-[#334155]">
                        {widgetUrl}
                      </code>
                    </div>
                  </div>
                ) : null}
              </div>
            </article>
          </section>

          <aside className={runtimeAsideClass}>
            <article className="agent-runtime-card min-w-0 overflow-hidden rounded-xl border border-[#e6ecea] bg-white">
              <div className="border-b border-[#dbe4e1] px-4 pt-4 pb-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="app-label block">Live operations</span>
                    <h2 className="mt-1 mb-0 text-sm font-semibold tracking-[-0.02em] text-[#171821]">
                      Runtime health
                    </h2>
                  </div>
                  <span
                    className={`app-label shrink-0 rounded-full px-2.5 py-1 ${dispatchBadge(selectedRuntimeSnapshot?.dispatch.state)}`}
                    title="Voice service status"
                  >
                    {dispatchLabel(selectedRuntimeSnapshot?.dispatch.state)}
                  </span>
                </div>

                <div className="agent-runtime-health-summary mt-3 rounded-xl border border-blue-100 bg-blue-50/40 p-3.5">
                  <div className="flex items-center gap-2">
                    <span className="relative flex size-2.5 shrink-0">
                      {selectedRuntimeStreamState === "live" ? (
                        <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-50 motion-reduce:animate-none" />
                      ) : null}
                      <span
                        className={`relative inline-flex size-2.5 rounded-full ${selectedRuntimeStreamState === "live" ? "bg-emerald-500" : "bg-amber-400"}`}
                      />
                    </span>
                    <strong className="text-[13px] font-semibold text-[#171821]">
                      {selectedRuntimeStreamState === "live"
                        ? "Operational"
                        : selectedRuntimeStreamState === "connecting"
                          ? "Connecting"
                          : "Reconnecting"}
                    </strong>
                  </div>
                  <p className="app-caption mt-1 mb-0">
                    {selectedRuntimeStreamState === "live"
                      ? "Voice services are online and ready for calls."
                      : "Waiting for the live service connection."}
                  </p>
                  <div className="mt-3 grid grid-cols-2 divide-x divide-[#dfe2f0] border-t border-[#dfe2f0] pt-3">
                    <span className="pr-3">
                      <span className="app-label block">Service mode</span>
                      <strong className="mt-0.5 block text-base font-semibold capitalize text-blue-700">
                        {selectedAgent.pipelineMode}
                      </strong>
                    </span>
                    <span className="pl-3">
                      <span className="app-label block">Active calls</span>
                      <strong className="mt-0.5 block text-base font-semibold text-[#171821]">
                        {selectedRuntimeSnapshot
                          ? `${selectedRuntimeSnapshot.activeCalls} / ${selectedRuntimeSnapshot.maxConcurrentCalls}`
                          : "—"}
                      </strong>
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid divide-y divide-[#edf0f4] px-4 py-1">
                {selectedRuntimeItems.map((item) => (
                  <span
                    className="grid min-w-0 grid-cols-[96px_minmax(0,1fr)] items-start gap-3 py-3"
                    key={item.label}
                  >
                    <span className="app-label truncate">{item.label}</span>
                    <strong
                      className={`app-strong min-w-0 break-words text-right text-[12px] leading-4 ${item.tone}`}
                    >
                      {item.value}
                    </strong>
                  </span>
                ))}
                <span className="grid grid-cols-[96px_minmax(0,1fr)] items-center gap-3 py-3">
                  <span className="app-label">Hours guard</span>
                  <strong
                    className="app-strong text-right"
                    title={selectedRuntimeSnapshot?.businessHours.timezone}
                  >
                    {!selectedRuntimeSnapshot
                      ? "Checking"
                      : !selectedRuntimeSnapshot.businessHours.enabled
                        ? "Off"
                        : selectedRuntimeSnapshot.businessHours.open
                          ? "Open"
                          : "Closed"}
                  </strong>
                </span>
              </div>
            </article>

            <article className="agent-runtime-card overflow-hidden rounded-xl border border-[#e6ecea] bg-white">
              <div className="p-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="app-section-title m-0">Phone route</h2>
                    <span className="app-caption block truncate">
                      {selectedRuntimeSnapshot
                        ? [
                          selectedRuntimeSnapshot.phoneRoute.provider,
                          selectedRuntimeSnapshot.phoneRoute.direction,
                        ]
                          .filter(Boolean)
                          .join(" / ") || "No route assigned"
                        : "Connecting live stream..."}
                    </span>
                  </div>
                  <span
                    className={`grid size-8 shrink-0 place-items-center rounded-lg ${selectedRuntimeSnapshot?.phoneRoute.status === "Ready" ? "bg-[#ecfdf5] text-[#059669]" : "bg-[#fff7ed] text-[#d97706]"}`}
                  >
                    <Icon icon="route" />
                  </span>
                </div>

                <div className="grid gap-2.5">
                  <div className="min-w-0">
                    <span className="app-label block">Number</span>
                    <strong
                      className="app-strong block truncate"
                      title={
                        selectedRuntimeSnapshot?.phoneRoute.number ||
                        selectedAgent.phone
                      }
                    >
                      {selectedRuntimeSnapshot?.phoneRoute.number ||
                        selectedAgent.phone ||
                        "Not assigned"}
                    </strong>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <span>
                      <span className="app-label block">Calls</span>
                      <strong className="app-strong block">
                        {selectedRuntimeSnapshot?.phoneRoute.totalCalls ?? "-"}
                      </strong>
                      <span className="app-caption">
                        {selectedRuntimeSnapshot
                          ? `${selectedRuntimeSnapshot.phoneRoute.activeCalls} active`
                          : "Connecting..."}
                      </span>
                    </span>
                    <span>
                      <span className="app-label block">Completion</span>
                      <strong className="app-strong text-[#059669]">
                        {selectedRuntimeSnapshot?.phoneRoute.completionRate ===
                          null ||
                          selectedRuntimeSnapshot?.phoneRoute.completionRate ===
                          undefined
                          ? "-"
                          : `${selectedRuntimeSnapshot.phoneRoute.completionRate}%`}
                      </strong>
                    </span>
                  </div>
                  {selectedRuntimeSnapshot ? (
                    <div className="flex flex-wrap gap-2 border-t border-[#eef2f7] pt-3">
                      {selectedRuntimeSnapshot.phoneRoute.direction !==
                        "Outbound" &&
                        selectedRuntimeSnapshot.phoneRoute.direction ? (
                        <span
                          className={`app-label rounded-full px-2.5 py-1 ${selectedRuntimeSnapshot.phoneRoute.inboundReady ? "bg-[#dcfce7] text-[#047857]" : "bg-[#fee2e2] text-[#b91c1c]"}`}
                        >
                          Inbound{" "}
                          {selectedRuntimeSnapshot.phoneRoute.inboundReady
                            ? "ready"
                            : "not ready"}
                        </span>
                      ) : null}
                      {selectedRuntimeSnapshot.phoneRoute.direction !==
                        "Inbound" &&
                        selectedRuntimeSnapshot.phoneRoute.direction ? (
                        <span
                          className={`app-label rounded-full px-2.5 py-1 ${selectedRuntimeSnapshot.phoneRoute.outboundReady ? "bg-[#dcfce7] text-[#047857]" : "bg-[#fee2e2] text-[#b91c1c]"}`}
                        >
                          Outbound{" "}
                          {selectedRuntimeSnapshot.phoneRoute.outboundReady
                            ? "ready"
                            : "not ready"}
                        </span>
                      ) : null}
                      {!selectedRuntimeSnapshot.phoneRoute.direction ? (
                        <span className="app-label rounded-full bg-[#f1f5f9] px-2.5 py-1 text-[#64748b]">
                          Unassigned
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </div>
            </article>
          </aside>
        </section>
      </section>
      {showAgentNameEditor ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/35 px-4 py-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-agent-name-title"
          aria-describedby="edit-agent-name-description"
          aria-busy={renamingAgentSaving}
        >
          <form
            className="dashboard-overlay-panel grid max-h-[calc(100dvh-2rem)] w-full max-w-md gap-4 overflow-y-auto rounded-2xl border border-[#dbe4e1] bg-white p-5"
            onSubmit={(event) => {
              event.preventDefault();
              void saveAgentName(selectedAgent);
            }}
          >
            <div>
              <h2 className="app-section-title m-0" id="edit-agent-name-title">
                Edit agent name
              </h2>
              <p
                className="app-caption mt-1 mb-0"
                id="edit-agent-name-description"
              >
                Update the name shown across the dashboard.
              </p>
            </div>
            {notice ? (
              <div
                className="rounded-lg border border-amber-300/20 bg-amber-400/10 px-3 py-2 text-xs font-semibold text-amber-200"
                role="status"
                aria-live="polite"
              >
                {notice}
              </div>
            ) : null}
            <label className="grid gap-1.5">
              <span className="app-label text-[#0e6f62]">Agent name</span>
              <input
                autoFocus
                required
                className="app-control-text min-h-11 rounded-lg border border-[#d7e0dd] bg-white px-3 text-[#171821] outline-none transition focus:border-[#118778] focus:ring-4 focus:ring-[#118778]/10"
                value={agentNameDraft}
                maxLength={80}
                onChange={(event) => setAgentNameDraft(event.target.value)}
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                className="app-button-text min-h-10 rounded-lg border border-[#d7e0dd] bg-white px-4 text-[#52645f] transition hover:bg-[#f7f9f8] active:translate-y-px disabled:opacity-50"
                type="button"
                disabled={renamingAgentSaving}
                onClick={cancelAgentRename}
              >
                Cancel
              </button>
              <button
                className="app-button-text inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[#118778]/24 bg-[#118778]/[0.07] px-4 text-[#0e6f62] shadow-sm transition hover:border-[#118778]/40 hover:bg-[#118778]/12 active:translate-y-px disabled:opacity-50"
                type="submit"
                disabled={renamingAgentSaving}
              >
                <Icon icon="save" />
                {renamingAgentSaving ? "Saving..." : "Save name"}
              </button>
            </div>
          </form>
        </div>
      ) : null}
      {showTestCall ? (
        <TestCallPanel
          agentId={selectedAgent.id}
          agentName={selectedAgent.name}
          knowledgeCount={
            selectedAgent.knowledgeSourceCount ??
            selectedAgent.knowledgeDocuments.length
          }
          recordingEnabled={selectedAgent.callSettings.recordingEnabled}
          onRegionChange={(region) =>
            setRuntimeRegions((current) => ({
              ...current,
              [selectedAgent.id]: region,
            }))
          }
          onClose={() => setShowTestCall(false)}
        />
      ) : null}
      {notice && toast && !showAgentNameEditor ? (
        <div
          className={`fixed right-4 bottom-4 z-[90] grid w-[min(420px,calc(100vw-32px))] grid-cols-[36px_minmax(0,1fr)_28px] items-start gap-3 rounded-lg border p-3 shadow-[0_20px_56px_rgba(15,23,42,0.22)] ${toast.panel}`}
          role="status"
          aria-live="polite"
        >
          <span
            className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-white/80 shadow-sm`}
          >
            <span className={`size-2.5 rounded-full ${toast.dot}`} />
          </span>
          <div className="min-w-0">
            <strong className="app-strong block text-current">
              {toast.title}
            </strong>
            <p
              className={`app-caption m-0 mt-0.5 min-w-0 wrap-break-word ${toast.body}`}
            >
              {notice}
            </p>
          </div>
          <button
            aria-label="Dismiss notification"
            className={`grid size-7 shrink-0 place-items-center rounded-md transition ${toast.button}`}
            type="button"
            onClick={() => setNotice("")}
          >
            x
          </button>
        </div>
      ) : null}
    </main>
  );
}

function mapBackendAgent(agent: BackendAgent): VoiceAgent {
  const firstMessageMode: FirstMessageMode = agent.behavior?.userStartsFirst
    ? "user-speaks-first"
    : (agent.firstMessageMode ?? "assistant-speaks-first");
  const realtimeProvider = agent.realtimeProvider ?? "gemini";
  const legacyMultilingual = agent.language === "Multilingual";
  const primaryLanguage = legacyMultilingual ? "English" : agent.language;
  const supportedLanguages = [
    ...new Set([primaryLanguage, ...(agent.supportedLanguages ?? [])]),
  ].filter((language) => language && language !== "Multilingual");
  const llmProvider = agent.llmProvider ?? "openai";
  const ttsProvider = agent.ttsProvider ?? "openai";

  return {
    id: agent._id,
    name: agent.name,
    team: agent.team,
    status: agent.status,
    phone: agent.phone || "Not assigned",
    language: primaryLanguage,
    multilingualEnabled: agent.multilingualEnabled ?? legacyMultilingual,
    languageSwitchingEnabled:
      (agent.multilingualEnabled ?? legacyMultilingual) &&
      (agent.languageSwitchingEnabled ?? legacyMultilingual),
    supportedLanguages,
    voice:
      (agent.pipelineMode === "realtime" || !agent.pipelineMode) && realtimeProvider === "gemini"
        ? coerceVoice(agent.voice, geminiRealtimeVoices, "Puck")
        : agent.voice || "Puck",
    pipelineMode: agent.pipelineMode ?? "realtime",
    realtimeProvider,
    realtimeModel: normalizeRealtimeModel(
      realtimeProvider,
      agent.realtimeModel ?? defaultGeminiRealtimeModel,
    ),
    llmProvider,
    llmModel: normalizeGeminiLlmModel(
      llmProvider,
      agent.llmModel ?? "gpt-4.1-mini",
    ),
    sttProvider: agent.sttProvider ?? "openai",
    sttModel: agent.sttModel ?? "gpt-4o-mini-transcribe",
    ttsProvider,
    ttsModel: normalizeGeminiTtsModel(
      ttsProvider,
      agent.ttsModel ?? "gpt-4o-mini-tts",
    ),
    temperature: agent.temperature ?? 0.35,
    maxConcurrentCalls: agent.maxConcurrentCalls ?? 5,
    voiceSpeed: agent.voiceSpeed ?? 1,
    voicePitch: agent.voicePitch ?? 0,
    interruptionSensitivity: agent.interruptionSensitivity ?? "medium",
    backgroundNoise: agent.backgroundNoise ?? "none",
    callbackEmail: agent.callbackEmail ?? "",
    businessHoursEnabled: agent.businessHoursEnabled ?? false,
    businessHours: {
      ...defaultBusinessHours,
      ...agent.businessHours,
      schedule: agent.businessHours?.schedule?.length
        ? agent.businessHours.schedule
        : defaultBusinessHours.schedule,
    },
    calls: 0,
    success: "-",
    prompt: agent.prompt,
    firstMessage: agent.firstMessage,
    guidedSetup: agent.guidedSetup,
    nativeAppointments: agent.nativeAppointments,
    firstMessageMode,
    behavior: {
      ...defaultBehavior,
      ...agent.behavior,
      userStartsFirst: firstMessageMode === "user-speaks-first",
    },
    callSettings: { ...defaultCallSettings, ...agent.callSettings },
    tools: (agent.tools ?? []).map(normalizeTool),
    knowledgeDocuments: agent.knowledgeDocuments ?? [],
    knowledgeSourceCount:
      agent.knowledgeSourceCount ?? agent.knowledgeDocuments?.length ?? 0,
    dynamicVariables: agent.dynamicVariables ?? ["FromPhone", "ToPhone"],
    prefetchWebhook: agent.prefetchWebhook ?? "",
    endOfCallWebhook: agent.endOfCallWebhook ?? "",
    googleCalendar: agent.googleCalendar ?? {
      enabled: false,
      calendarId: "",
      calendarName: "",
      timezone: "Asia/Kolkata",
      appointmentDurationMinutes: 30,
    },
    googleSheets: agent.googleSheets ?? {
      enabled: false,
      spreadsheetId: "",
      spreadsheetName: "",
      sheetName: "Sheet1",
    },
    analysisPlan: agent.analysisPlan ?? { enabled: true, fields: [] },
    widget: { ...defaultWidget, ...agent.widget },
    version: agent.version ?? 1,
  };
}
