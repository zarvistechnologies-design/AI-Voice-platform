"use client";

import { useRouter } from "next/navigation";
import { downloadCsvFile } from "@/lib/csvExport";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentProps,
  type CSSProperties,
  type RefObject,
} from "react";
import {
  Bar as ReBar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie as RePie,
  PieChart,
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
  publicVoiceMessage,
  voiceApi,
  type CallRecord,
  type LeadAnalyzerChannel,
  type LeadAnalyzerResponse,
  type LeadAnalyzerRow,
} from "@/lib/voice";

type TemperatureFilter = "" | "hot" | "warm" | "cold" | "unanalyzed";
type SortOption = "newest" | "score_desc" | "score_asc" | "duration_desc";

const FIELD_BAR_COLORS = ["#2563eb", "#7c3aed", "#059669", "#0891b2", "#d97706"];

const PROMPT_PRESETS: ReadonlyArray<{ label: string; snippet: string }> = [
  {
    label: "EdTech / Workshop",
    snippet:
      "Classify callers asking to register, book a demo, or confirm workshop dates/fees as Hot (75-100); callers asking syllabus/recording/callback questions as Warm (40-74); wrong numbers or uninterested callers as Cold (0-39).\nExtract: caller_name, caller_interest, preferred_demo_date, preferred_demo_time, preferred_demo_mode, city, objection, and next_step.",
  },
  {
    label: "Real Estate",
    snippet:
      "Classify callers scheduling a site visit or discussing budget/unit availability as Hot (75-100); callers asking brochure/location details on WhatsApp as Warm (40-74); uninterested callers as Cold (0-39).\nExtract: caller_name, property_type, budget, preferred_location, visit_date, timeline, and next_step.",
  },
  {
    label: "Healthcare / Clinic",
    snippet:
      "Classify callers booking or confirming an appointment/consultation as Hot (75-100); callers inquiring about doctor timings or treatment costs as Warm (40-74); unrelated calls as Cold (0-39).\nExtract: patient_name, department_or_concern, preferred_date, preferred_time, callback_needed, and next_step.",
  },
  {
    label: "B2B SaaS Sales",
    snippet:
      "Classify decision-makers requesting a product demo, pricing quote, or trial setup as Hot (75-100); evaluators asking feature/integration questions as Warm (40-74); no-fit leads as Cold (0-39).\nExtract: caller_name, company_name, use_case, team_size, timeline, main_objection, and next_step.",
  },
];

const QUICK_FIELDS = [
  "caller_name",
  "interest",
  "budget",
  "timeline",
  "preferred_date",
  "callback_time",
  "objection",
  "next_step",
] as const;

const chartTooltipStyle = {
  background: "#ffffff",
  border: "1px solid #eaeaea",
  borderRadius: 8,
  boxShadow: "0 8px 24px rgba(0,0,0,.08)",
  color: "#171717",
  fontSize: 12,
};

const chartAxis = { fill: "#71717a", fontSize: 10, fontWeight: 500 };

function Bar(props: ComponentProps<typeof ReBar>) {
  return <ReBar {...props} isAnimationActive={false} />;
}

function Pie(props: ComponentProps<typeof RePie>) {
  return <RePie {...props} isAnimationActive={false} />;
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function formatDate(value?: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function formatTime(value?: string) {
  if (!value) return "";
  try {
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(value));
  } catch {
    return "";
  }
}

function formatDuration(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function formatColumnLabel(key: string) {
  return key
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function formatDetailValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function leadPhoneLabel(lead: LeadAnalyzerRow) {
  if (lead.direction === "outbound") {
    return lead.calledNumber || lead.callerNumber || "Web / Unknown";
  }
  return lead.callerNumber || lead.calledNumber || "Web / Unknown";
}

function dialableDigits(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 10 ? digits : "";
}

function scoreColor(score?: number, temperature?: string) {
  if (temperature === "hot" || (typeof score === "number" && score >= 75)) {
    return "#e11d48";
  }
  if (temperature === "warm" || (typeof score === "number" && score >= 40)) {
    return "#d97706";
  }
  return "#0284c7";
}

function recommendedFollowUp(lead: LeadAnalyzerRow): {
  title: string;
  detail: string;
  tone: "hot" | "emerald" | "sky";
} {
  const details = lead.leadAnalysis?.extractedDetails ?? {};
  const entries = Object.entries(details);
  const findByKeywords = (keywords: string[]) => {
    const match = entries.find(([key, val]) => {
      if (val === null || val === undefined || val === "") return false;
      const lower = key.toLowerCase();
      return keywords.some((kw) => lower.includes(kw));
    });
    return match ? formatDetailValue(match[1]) : "";
  };

  const explicitNext = findByKeywords(["next_step", "action", "follow"]);
  const schedule = [
    findByKeywords(["date", "day"]),
    findByKeywords(["time", "slot"]),
    findByKeywords(["mode", "channel", "method"]),
  ]
    .filter(Boolean)
    .join(" · ");

  const temp = lead.leadAnalysis?.temperature;
  if (temp === "hot") {
    return {
      title: explicitNext || "Priority callback / confirm booking",
      detail: schedule || "High buyer intent detected — reach out promptly to close.",
      tone: "hot",
    };
  }
  if (temp === "warm") {
    return {
      title: explicitNext || "Send details & schedule follow-up",
      detail: schedule || "Caller showed interest — share requested info on WhatsApp or call back.",
      tone: "emerald",
    };
  }
  return {
    title: explicitNext || "No immediate action needed",
    detail: schedule || "Keep in nurture list unless caller reaches out again.",
    tone: "sky",
  };
}

function useDialogLightDismissFallback(
  dialogRef: RefObject<HTMLDialogElement | null>,
  enabled: boolean,
) {
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !enabled) return;
    if (typeof HTMLDialogElement !== "undefined" && "closedBy" in HTMLDialogElement.prototype) {
      return;
    }

    const isOutside = (event: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (event: PointerEvent) => {
      pressedOutside = event.target === dialog && isOutside(event);
    };
    const onPointerUp = (event: PointerEvent) => {
      if (pressedOutside && event.target === dialog && isOutside(event)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, [dialogRef, enabled]);
}

function LeadStatusPill({ temperature, status }: { temperature?: string; status?: string }) {
  if (status !== "completed" || !temperature) {
    return (
      <span className="la-pill" data-tone="pending">
        <span className="size-1.5 rounded-full bg-[#a1a1aa]" aria-hidden="true" />
        Pending
      </span>
    );
  }
  if (temperature === "hot") {
    return (
      <span className="la-pill" data-tone="hot">
        <span className="size-1.5 rounded-full bg-[#e11d48]" aria-hidden="true" />
        Hot Lead
      </span>
    );
  }
  if (temperature === "warm") {
    return (
      <span className="la-pill" data-tone="warm">
        <span className="size-1.5 rounded-full bg-[#d97706]" aria-hidden="true" />
        Warm Lead
      </span>
    );
  }
  return (
    <span className="la-pill" data-tone="cold">
      <span className="size-1.5 rounded-full bg-[#0284c7]" aria-hidden="true" />
      Cold Lead
    </span>
  );
}

function ScoreRing({
  score,
  temperature,
  status,
  size = "sm",
}: {
  score?: number;
  temperature?: string;
  status?: string;
  size?: "sm" | "lg";
}) {
  if (status !== "completed" || typeof score !== "number") {
    return <span className="text-xs text-[#a1a1aa]">—</span>;
  }
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const color = scoreColor(clamped, temperature);
  const dim = size === "lg" ? 46 : 26;
  const stroke = size === "lg" ? 4 : 2.8;
  const radius = (dim - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  if (size === "lg") {
    return (
      <div
        className="relative grid shrink-0 place-items-center"
        style={{ width: dim, height: dim }}
        title={`Intent score: ${clamped}/100`}
      >
        <svg width={dim} height={dim} className="-rotate-90" aria-hidden="true">
          <circle
            cx={dim / 2}
            cy={dim / 2}
            r={radius}
            fill="none"
            stroke="#f1f5f9"
            strokeWidth={stroke}
          />
          <circle
            cx={dim / 2}
            cy={dim / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
          />
        </svg>
        <span className="absolute text-[12px] font-bold tabular-nums text-[#171717]">
          {clamped}
        </span>
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-2 tabular-nums">
      <svg width={dim} height={dim} className="-rotate-90 shrink-0" aria-hidden="true">
        <circle
          cx={dim / 2}
          cy={dim / 2}
          r={radius}
          fill="none"
          stroke="#eceef2"
          strokeWidth={stroke}
        />
        <circle
          cx={dim / 2}
          cy={dim / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <span className="text-[12.5px] font-semibold text-[#171717]">
        {clamped}
        <span className="text-[10.5px] font-normal text-[#71717a]">/100</span>
      </span>
    </div>
  );
}

export function LeadAnalyzerShell() {
  const router = useRouter();
  const session = useSyncExternalStore(subscribeToSession, getSession, getServerSession);
  const [showUserSidebar, setShowUserSidebar] = useState(getDashboardSidebarInitialState);
  const [channel, setChannel] = useState<LeadAnalyzerChannel>("all");
  const [selectedAgentId, setSelectedAgentId] = useState(
    () => voiceApi.peekLeadAnalyzer({ channel: "all", limit: 25 })?.selectedAgent?._id ?? "all",
  );
  const [temperature, setTemperature] = useState<TemperatureFilter>("");
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [showInsights, setShowInsights] = useState(true);
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);

  const [data, setData] = useState<LeadAnalyzerResponse | null>(
    () => voiceApi.peekLeadAnalyzer({ channel: "all", limit: 25 }) ?? null,
  );
  const [customVisibleCols, setCustomVisibleCols] = useState<string[] | null>(null);
  const [showColumnPicker, setShowColumnPicker] = useState(false);

  const [promptDraft, setPromptDraft] = useState(() => {
    const cached = voiceApi.peekLeadAnalyzer({ limit: 25 });
    return cached?.selectedAgent?.leadAnalyzer?.systemPrompt?.trim() || cached?.defaultPrompt || "";
  });
  const [promptDirty, setPromptDirty] = useState(false);
  const [promptModalOpen, setPromptModalOpen] = useState(false);
  const [loading, setLoading] = useState(() => !voiceApi.peekLeadAnalyzer({ limit: 25 }));
  const [savingPrompt, setSavingPrompt] = useState(false);
  const [togglingStatus, setTogglingStatus] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [reanalyzingCallId, setReanalyzingCallId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [activeLead, setActiveLead] = useState<LeadAnalyzerRow | null>(null);
  const [transcriptSearch, setTranscriptSearch] = useState("");
  const [copiedPhoneId, setCopiedPhoneId] = useState<string | null>(null);
  const [recordingState, setRecordingState] = useState<{
    callId: string;
    url: string;
    loading: boolean;
  }>({ callId: "", url: "", loading: false });

  const promptDialogRef = useRef<HTMLDialogElement>(null);
  const detailDialogRef = useRef<HTMLDialogElement>(null);
  const selectedAgentIdRef = useRef(selectedAgentId);
  const promptDirtyRef = useRef(promptDirty);
  const initialLoadedRef = useRef(false);

  useEffect(() => {
    selectedAgentIdRef.current = selectedAgentId;
  }, [selectedAgentId]);

  useEffect(() => {
    promptDirtyRef.current = promptDirty;
  }, [promptDirty]);

  useDialogLightDismissFallback(promptDialogRef, promptModalOpen);
  useDialogLightDismissFallback(detailDialogRef, Boolean(activeLead));

  const loadAnalyzer = useCallback(
    async (agentIdOverride?: string, syncPrompt = false, channelOverride?: LeadAnalyzerChannel) => {
      if (!getSession()) return;
      const activeAgentId = agentIdOverride ?? selectedAgentIdRef.current;
      const activeChannel = channelOverride ?? channel;
      const cached = voiceApi.peekLeadAnalyzer({
        agentId: activeAgentId || undefined,
        channel: activeChannel,
        temperature: temperature || undefined,
        search: searchQuery || undefined,
        page,
        limit: 25,
      });
      if (cached) {
        setData(cached);
        setLoading(false);
      } else {
        setLoading(true);
      }
      setError("");
      try {
        const result = await voiceApi.leadAnalyzer({
          agentId: activeAgentId || undefined,
          channel: activeChannel,
          temperature: temperature || undefined,
          search: searchQuery || undefined,
          page,
          limit: 25,
        });
        setData(result);
        const resolvedId = result.selectedAgent?._id ?? "";
        if (resolvedId && resolvedId !== selectedAgentIdRef.current) {
          selectedAgentIdRef.current = resolvedId;
          setSelectedAgentId(resolvedId);
        }
        if (syncPrompt || !promptDirtyRef.current) {
          const agentPrompt = result.selectedAgent?.leadAnalyzer?.systemPrompt?.trim() ?? "";
          setPromptDraft(agentPrompt || result.defaultPrompt);
          promptDirtyRef.current = false;
          setPromptDirty(false);
        }
        setActiveLead((prev) => {
          if (!prev) return null;
          return result.leads.find((item) => item._id === prev._id) ?? prev;
        });
      } catch (err) {
        setError(publicVoiceMessage(err, "Could not load Lead Analyzer."));
      } finally {
        setLoading(false);
      }
    },
    [channel, temperature, searchQuery, page],
  );

  useEffect(() => {
    if (!getSession()) {
      router.replace("/login");
      return;
    }
    const syncPrompt = !initialLoadedRef.current;
    initialLoadedRef.current = true;
    void loadAnalyzer(undefined, syncPrompt);
    void validateStoredSession().then((valid) => {
      if (!valid) router.replace("/login");
    });
  }, [router, loadAnalyzer]);

  useEffect(() => {
    const dialog = promptDialogRef.current;
    if (!dialog) return;
    if (promptModalOpen && !dialog.open) {
      dialog.showModal();
    } else if (!promptModalOpen && dialog.open) {
      dialog.close();
    }
  }, [promptModalOpen]);

  useEffect(() => {
    const dialog = detailDialogRef.current;
    if (!dialog) return;
    if (activeLead && !dialog.open) {
      dialog.showModal();
    } else if (!activeLead && dialog.open) {
      dialog.close();
    }
  }, [activeLead]);

  // Load call audio recording on demand when opening a lead dossier
  useEffect(() => {
    let active = true;
    let objectUrl = "";

    const leadId = activeLead?._id ?? "";

    void (async () => {
      if (!leadId || activeLead?.channel === "whatsapp") {
        setTranscriptSearch("");
        setRecordingState({ callId: "", url: "", loading: false });
        return;
      }
      setTranscriptSearch("");
      setRecordingState({ callId: leadId, url: "", loading: true });
      try {
        const res = await voiceApi.call(leadId);
        if (!active) return;
        const call: CallRecord = res.call;
        const directUrl = call.recordingUrl?.startsWith("http")
          ? call.recordingUrl
          : call.recordingKey?.startsWith("http")
            ? call.recordingKey
            : "";
        if (directUrl) {
          setRecordingState({ callId: leadId, url: directUrl, loading: false });
          return;
        }
        if (call.recordingKey && call.recordingStatus !== "failed") {
          const blob = await voiceApi.callRecordingBlob(leadId);
          if (!active) return;
          objectUrl = URL.createObjectURL(blob);
          setRecordingState({ callId: leadId, url: objectUrl, loading: false });
          return;
        }
        setRecordingState({ callId: leadId, url: "", loading: false });
      } catch {
        if (active) {
          setRecordingState({ callId: leadId, url: "", loading: false });
        }
      }
    })();

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [activeLead]);

  const userName = session?.name || "Workspace User";
  const userEmail = session?.email || "";
  const userInitials = useMemo(() => initials(userName) || "U", [userName]);

  const analyzerEnabled = Boolean(data?.analyzerEnabled);
  const isCustomPrompt = Boolean(
    data?.selectedAgent?.leadAnalyzer?.systemPrompt?.trim(),
  );

  async function handleSelectChannel(nextChannel: LeadAnalyzerChannel) {
    const nextAgentId =
      nextChannel === "whatsapp"
        ? "whatsapp:all"
        : nextChannel === "voice"
          ? selectedAgentId === "whatsapp:all"
            ? "all"
            : selectedAgentId || "all"
          : "all";
    setChannel(nextChannel);
    setSelectedAgentId(nextAgentId);
    selectedAgentIdRef.current = nextAgentId;
    setPage(1);
    setTemperature("");
    setCustomVisibleCols(null);
    setPromptDirty(false);
    setNotice("");
    await loadAnalyzer(nextAgentId, true, nextChannel);
  }

  async function handleSelectAgent(nextAgentId: string) {
    const nextChannel: LeadAnalyzerChannel =
      nextAgentId === "whatsapp:all"
        ? "whatsapp"
        : nextAgentId === "all"
          ? "all"
          : "voice";
    setChannel(nextChannel);
    setSelectedAgentId(nextAgentId);
    selectedAgentIdRef.current = nextAgentId;
    setPage(1);
    setTemperature("");
    setCustomVisibleCols(null);
    setPromptDirty(false);
    setNotice("");
    await loadAnalyzer(nextAgentId, true, nextChannel);
  }

  async function handleSavePrompt(andReanalyze = false) {
    const effectiveAgentId = selectedAgentId || (channel === "whatsapp" ? "whatsapp:all" : "all");
    setSavingPrompt(true);
    setError("");
    setNotice("");
    try {
      const trimmed = promptDraft.trim();
      const defaultTrimmed = (data?.defaultPrompt ?? "").trim();
      const valueToSave = trimmed === defaultTrimmed ? "" : trimmed;
      if (andReanalyze) {
        setAnalyzing(true);
        const res = await voiceApi.runLeadAnalyzer({
          agentId: effectiveAgentId,
          channel,
          systemPrompt: valueToSave,
          reanalyzeAll: true,
        });
        setPromptDirty(false);
        setPromptModalOpen(false);
        setNotice(
          `Saved prompt and re-analyzed ${res.analyzedCount} lead${res.analyzedCount === 1 ? "" : "s"}.`,
        );
      } else {
        await voiceApi.updateLeadAnalyzerPrompt({
          agentId: effectiveAgentId,
          channel,
          systemPrompt: valueToSave,
          enabled: analyzerEnabled,
        });
        setPromptDirty(false);
        setPromptModalOpen(false);
        setNotice("System prompt saved.");
      }
      await loadAnalyzer(effectiveAgentId, true, channel);
    } catch (err) {
      setError(publicVoiceMessage(err, "Could not update Lead Analyzer prompt."));
    } finally {
      setSavingPrompt(false);
      setAnalyzing(false);
    }
  }

  async function handleToggleAnalyzerStatus() {
    if (!data || togglingStatus) return;
    const nextEnabled = !analyzerEnabled;
    setTogglingStatus(true);
    setError("");
    setNotice("");
    try {
      const res = await voiceApi.updateLeadAnalyzerStatus(nextEnabled);
      setData((prev) => (prev ? { ...prev, analyzerEnabled: res.analyzerEnabled } : prev));
      setNotice(
        res.analyzerEnabled
          ? "Lead Analyzer turned ON. New calls and WhatsApp conversations will now be analyzed."
          : "Lead Analyzer turned OFF. No Voice or WhatsApp leads will be analyzed while disabled.",
      );
      await loadAnalyzer(selectedAgentId || "all", false, channel);
    } catch (err) {
      setError(publicVoiceMessage(err, "Could not update Lead Analyzer status."));
    } finally {
      setTogglingStatus(false);
    }
  }

  async function handleResetPrompt() {
    if (!data) return;
    const effectiveAgentId = selectedAgentId || (channel === "whatsapp" ? "whatsapp:all" : "all");
    setSavingPrompt(true);
    setError("");
    setNotice("");
    try {
      await voiceApi.updateLeadAnalyzerPrompt({
        agentId: effectiveAgentId,
        channel,
        systemPrompt: "",
        enabled: analyzerEnabled,
      });
      setPromptDraft(data.defaultPrompt);
      setPromptDirty(false);
      setNotice("Reset to default system prompt.");
      await loadAnalyzer(effectiveAgentId, true, channel);
    } catch (err) {
      setError(publicVoiceMessage(err, "Could not reset prompt."));
    } finally {
      setSavingPrompt(false);
    }
  }

  async function handleRunAnalyze(reanalyzeAll: boolean) {
    const effectiveAgentId = selectedAgentId || (channel === "whatsapp" ? "whatsapp:all" : "all");
    setAnalyzing(true);
    setError("");
    setNotice("");
    try {
      const trimmed = promptDraft.trim();
      const defaultTrimmed = (data?.defaultPrompt ?? "").trim();
      const res = await voiceApi.runLeadAnalyzer({
        agentId: effectiveAgentId,
        channel,
        ...(promptDirty ? { systemPrompt: trimmed === defaultTrimmed ? "" : trimmed } : {}),
        reanalyzeAll,
      });
      setPromptDirty(false);
      setNotice(
        res.totalMatched === 0
          ? "No matching leads with conversation transcripts to analyze."
          : `Analyzed ${res.analyzedCount} of ${res.totalMatched} lead${res.totalMatched === 1 ? "" : "s"}.`,
      );
      await loadAnalyzer(effectiveAgentId, true, channel);
    } catch (err) {
      setError(publicVoiceMessage(err, "Could not analyze leads."));
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleReanalyzeSingleCall(callId: string) {
    const rowChannel = activeLead?.channel === "whatsapp" ? "whatsapp" : "voice";
    const effectiveAgentId = rowChannel === "whatsapp" ? "whatsapp:all" : selectedAgentId || "all";
    setReanalyzingCallId(callId);
    setError("");
    try {
      await voiceApi.runLeadAnalyzer({
        agentId: effectiveAgentId,
        channel: rowChannel,
        callId,
        reanalyzeAll: true,
      });
      await loadAnalyzer(selectedAgentId || "all", false, channel);
    } catch (err) {
      setError(publicVoiceMessage(err, "Could not re-analyze this lead."));
    } finally {
      setReanalyzingCallId(null);
    }
  }

  function handleAppendFieldSnippet(field: string) {
    if (promptDraft.toLowerCase().includes(field.toLowerCase())) return;
    const sep = promptDraft.trim().endsWith(".") ? " " : "\n";
    setPromptDraft((prev) => `${prev.trim()}${sep}Also extract ${field} when stated by the caller.`);
    setPromptDirty(true);
  }

  function copyPhone(id: string, phone: string) {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    void navigator.clipboard.writeText(phone).then(() => {
      setCopiedPhoneId(id);
      window.setTimeout(() => {
        setCopiedPhoneId((prev) => (prev === id ? null : prev));
      }, 1600);
    });
  }

  function exportCsv() {
    if (!data?.leads.length) return;
    const dynCols = data.dynamicColumns;
    const headers = [
      "Phone / Lead",
      "Contact Name",
      "Channel",
      "Source / Agent",
      "Temperature",
      "Score",
      "Summary",
      "Reason",
      "Duration (s)",
      "Activity Date",
      ...dynCols.map(formatColumnLabel),
    ];
    const rows = sortedLeads.map((lead) => [
      leadPhoneLabel(lead),
      lead.contactName || formatDetailValue(lead.leadAnalysis?.extractedDetails?.caller_name),
      lead.channel === "whatsapp" ? "WhatsApp" : "Voice",
      lead.channelLabel || lead.agentName || lead.direction,
      lead.leadAnalysis?.temperature || "pending",
      lead.leadAnalysis?.score ?? "",
      lead.leadAnalysis?.summary ?? "",
      lead.leadAnalysis?.reason ?? "",
      lead.channel === "whatsapp" ? 0 : lead.durationSeconds,
      lead.createdAt,
      ...dynCols.map((col) => formatDetailValue(lead.leadAnalysis?.extractedDetails?.[col])),
    ]);
    downloadCsvFile(
      `lead-analyzer-${channel}-${(data.selectedAgent?.name || "leads").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`,
      headers,
      rows,
    );
  }

  const counts = data?.counts ?? {
    total: 0,
    analyzed: 0,
    hot: 0,
    warm: 0,
    cold: 0,
    unanalyzed: 0,
  };

  const safeAnalyzed = Math.max(1, counts.analyzed);
  const hotRate = counts.analyzed > 0 ? Math.round((counts.hot / safeAnalyzed) * 100) : 0;
  const warmRate = counts.analyzed > 0 ? Math.round((counts.warm / safeAnalyzed) * 100) : 0;
  const coldRate = counts.analyzed > 0 ? Math.round((counts.cold / safeAnalyzed) * 100) : 0;
  const qualifiedRate =
    counts.analyzed > 0 ? Math.round(((counts.hot + counts.warm) / safeAnalyzed) * 100) : 0;

  const allDynamicColumns = useMemo(() => data?.dynamicColumns ?? [], [data?.dynamicColumns]);
  const visibleColumns = useMemo(() => {
    if (customVisibleCols !== null) {
      return customVisibleCols.filter((c) => allDynamicColumns.includes(c));
    }
    return allDynamicColumns.slice(0, 3);
  }, [allDynamicColumns, customVisibleCols]);

  const rows = [...(data?.leads ?? [])];
  if (sortBy === "score_desc") {
    rows.sort((a, b) => (b.leadAnalysis?.score ?? -1) - (a.leadAnalysis?.score ?? -1));
  } else if (sortBy === "score_asc") {
    rows.sort((a, b) => (a.leadAnalysis?.score ?? 999) - (b.leadAnalysis?.score ?? 999));
  } else if (sortBy === "duration_desc") {
    rows.sort((a, b) => b.durationSeconds - a.durationSeconds);
  }
  const sortedLeads = rows;

  // Analytics derived from workspace counts & current page sample
  const funnelDonutData = useMemo(
    () =>
      [
        { name: "Hot Leads", key: "hot" as TemperatureFilter, value: counts.hot, color: "#e11d48" },
        { name: "Warm Leads", key: "warm" as TemperatureFilter, value: counts.warm, color: "#f59e0b" },
        { name: "Cold Leads", key: "cold" as TemperatureFilter, value: counts.cold, color: "#0284c7" },
        { name: "Pending", key: "unanalyzed" as TemperatureFilter, value: counts.unanalyzed, color: "#cbd5e1" },
      ].filter((item) => item.value > 0),
    [counts.hot, counts.warm, counts.cold, counts.unanalyzed],
  );

  const scoreDistribution = useMemo(() => {
    const buckets = [
      { range: "0–24", min: 0, max: 24, count: 0, color: "#0284c7" },
      { range: "25–49", min: 25, max: 49, count: 0, color: "#38bdf8" },
      { range: "50–74", min: 50, max: 74, count: 0, color: "#f59e0b" },
      { range: "75–89", min: 75, max: 89, count: 0, color: "#fb7185" },
      { range: "90–100", min: 90, max: 100, count: 0, color: "#e11d48" },
    ];
    let sum = 0;
    let scored = 0;
    let top = 0;
    for (const lead of data?.leads ?? []) {
      const sc = lead.leadAnalysis?.score;
      if (lead.leadAnalysis?.status === "completed" && typeof sc === "number") {
        scored += 1;
        sum += sc;
        if (sc > top) top = sc;
        const b = buckets.find((item) => sc >= item.min && sc <= item.max);
        if (b) b.count += 1;
      }
    }
    return {
      buckets,
      scored,
      avgScore: scored > 0 ? Math.round(sum / scored) : 0,
      topScore: top,
    };
  }, [data?.leads]);

  const fieldCoverage = useMemo(() => {
    const leads = data?.leads ?? [];
    if (!leads.length || !allDynamicColumns.length) return [];
    return allDynamicColumns
      .map((col) => {
        const filled = leads.filter((lead) => {
          const v = lead.leadAnalysis?.extractedDetails?.[col];
          return v !== null && v !== undefined && String(v).trim() !== "";
        }).length;
        return {
          col,
          label: formatColumnLabel(col),
          filled,
          pct: Math.round((filled / leads.length) * 100),
        };
      })
      .sort((a, b) => b.filled - a.filled)
      .slice(0, 4);
  }, [allDynamicColumns, data?.leads]);

  const summaryMetrics: Array<{
    id: TemperatureFilter | "rate";
    label: string;
    value: string;
    detail?: string;
    accent: string;
  }> = [
      {
        id: "",
        label: "Total analyzed",
        value: counts.analyzed.toLocaleString("en-IN"),
        detail: `of ${counts.total.toLocaleString("en-IN")} leads`,
        accent: "#2563eb",
      },
      {
        id: "hot",
        label: "Hot leads",
        value: counts.hot.toLocaleString("en-IN"),
        detail: `${hotRate}% share`,
        accent: "#e11d48",
      },
      {
        id: "warm",
        label: "Warm leads",
        value: counts.warm.toLocaleString("en-IN"),
        detail: `${warmRate}% share`,
        accent: "#d97706",
      },
      {
        id: "cold",
        label: "Cold leads",
        value: counts.cold.toLocaleString("en-IN"),
        detail: `${coldRate}% share`,
        accent: "#0891b2",
      },
      {
        id: "unanalyzed",
        label: "Pending",
        value: counts.unanalyzed.toLocaleString("en-IN"),
        detail: counts.unanalyzed > 0 ? "awaiting scoring" : "up to date",
        accent: "#7c3aed",
      },
      {
        id: "rate",
        label: "Hot lead rate",
        value: `${hotRate}%`,
        detail: `${qualifiedRate}% warm+`,
        accent: "#059669",
      },
    ];

  const filterTabs: Array<{ id: TemperatureFilter; label: string; count: number; dot?: string }> = [
    { id: "", label: "All", count: counts.total },
    { id: "hot", label: "Hot", count: counts.hot, dot: "#e11d48" },
    { id: "warm", label: "Warm", count: counts.warm, dot: "#d97706" },
    { id: "cold", label: "Cold", count: counts.cold, dot: "#0891b2" },
    { id: "unanalyzed", label: "Pending", count: counts.unanalyzed },
  ];

  const filteredTranscript = useMemo(() => {
    if (!activeLead) return [];
    const q = transcriptSearch.trim().toLowerCase();
    if (!q) return activeLead.transcript;
    return activeLead.transcript.filter((item) => item.text.toLowerCase().includes(q));
  }, [activeLead, transcriptSearch]);

  const activeFollowUp = useMemo(
    () => (activeLead ? recommendedFollowUp(activeLead) : null),
    [activeLead],
  );
  const activePhoneDigits = activeLead ? dialableDigits(leadPhoneLabel(activeLead)) : "";

  return (
    <main
      className={`dashboard-home-theme grid min-h-screen w-full min-w-0 overflow-x-clip bg-[#f7f9f8] text-[#171717] ${showUserSidebar
          ? "lg:grid-cols-[248px_minmax(0,1fr)]"
          : "lg:grid-cols-[64px_minmax(0,1fr)]"
        }`}
    >
      <DashboardSidebar
        activeLabel="Lead Analyzer"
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
          eyebrow="Lead intelligence"
          title="Lead Analyzer"
          description="Qualify Voice and WhatsApp leads (chatbots, flows, automations & appointments) into Hot, Warm, and Cold pipeline stages."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                role="switch"
                aria-checked={analyzerEnabled}
                aria-label="Toggle Lead Analyzer on or off"
                disabled={!data || togglingStatus}
                onClick={() => void handleToggleAnalyzerStatus()}
                className={`inline-flex h-8 items-center gap-2 rounded-md border px-3 text-[12px] font-semibold transition disabled:opacity-50 ${
                  analyzerEnabled
                    ? "border-[#059669]/30 bg-[#ecfdf5] text-[#047857] hover:bg-[#d1fae5]"
                    : "border-[#eaeaea] bg-white text-[#52525b] hover:bg-[#f4f4f5] hover:text-[#171717]"
                }`}
              >
                <span
                  className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                    analyzerEnabled ? "bg-[#059669]" : "bg-[#d4d4d8]"
                  }`}
                  aria-hidden="true"
                >
                  <span
                    className={`inline-block size-3 rounded-full bg-white shadow-sm transition-transform ${
                      analyzerEnabled ? "translate-x-3.5" : "translate-x-0.5"
                    }`}
                  />
                </span>
                <span>
                  {togglingStatus
                    ? "Updating..."
                    : analyzerEnabled
                      ? "Analyzer: ON"
                      : "Analyzer: OFF"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowInsights((v) => !v)}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#eaeaea] bg-white px-3 text-[12px] font-medium text-[#52525b] transition hover:bg-[#f4f4f5] hover:text-[#171717]"
              >
                {showInsights ? "Hide charts" : "Show charts"}
              </button>

              <button
                type="button"
                onClick={() => setPromptModalOpen(true)}
                disabled={!data}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#eaeaea] bg-white px-3 text-[12px] font-medium text-[#171717] transition hover:bg-[#f4f4f5] disabled:opacity-50"
              >
                <span
                  className="size-1.5 rounded-full"
                  style={{ backgroundColor: isCustomPrompt || promptDirty ? "#7c3aed" : "#2563eb" }}
                  aria-hidden="true"
                />
                System Prompt
              </button>

              <button
                type="button"
                onClick={exportCsv}
                disabled={!data?.leads.length}
                className="inline-flex h-8 items-center rounded-md border border-[#eaeaea] bg-white px-3 text-[12px] font-medium text-[#171717] transition hover:bg-[#f4f4f5] disabled:opacity-50"
              >
                Export CSV
              </button>

              <button
                type="button"
                onClick={() => void handleRunAnalyze(true)}
                disabled={!data || analyzing || !analyzerEnabled}
                title={analyzerEnabled ? undefined : "Turn on Lead Analyzer first"}
                className="inline-flex h-8 items-center rounded-md bg-[#2563eb] px-3 text-[12px] font-medium text-white transition hover:bg-[#1d4ed8] disabled:opacity-50"
              >
                {analyzing ? "Analyzing..." : "Re-analyze all"}
              </button>
            </div>
          }
        />

        <div className="dashboard-page-content w-full min-w-0 px-4 py-5 sm:px-6 sm:py-6 space-y-4">
          {error ? (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-md border border-[#eaeaea] bg-white px-3.5 py-2 text-xs font-medium text-[#171717]"
              style={{ borderLeft: "3px solid #e11d48" }}
            >
              <span>{error}</span>
              <button
                type="button"
                onClick={() => setError("")}
                aria-label="Dismiss error"
                className="text-[#71717a] hover:text-[#171717]"
              >
                ✕
              </button>
            </div>
          ) : null}

          {notice ? (
            <div
              role="status"
              className="flex items-center justify-between gap-3 rounded-md border border-[#eaeaea] bg-white px-3.5 py-2 text-xs font-medium text-[#171717]"
              style={{ borderLeft: "3px solid #059669" }}
            >
              <span>{notice}</span>
              <button
                type="button"
                onClick={() => setNotice("")}
                aria-label="Dismiss message"
                className="text-[#71717a] hover:text-[#171717]"
              >
                ✕
              </button>
            </div>
          ) : null}

          {data && !analyzerEnabled ? (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#eaeaea] bg-white px-3.5 py-2.5 text-xs text-[#52525b]"
              style={{ borderLeft: "3px solid #d97706" }}
            >
              <span>
                <strong className="font-semibold text-[#171717]">Lead Analyzer is OFF</strong> — No Voice or WhatsApp leads will be analyzed while disabled. Turn the toggle ON to resume automatic and manual lead analysis.
              </span>
              <button
                type="button"
                disabled={togglingStatus}
                onClick={() => void handleToggleAnalyzerStatus()}
                className="inline-flex h-7 items-center rounded-md bg-[#059669] px-3 text-[11.5px] font-semibold text-white transition hover:bg-[#047857] disabled:opacity-50"
              >
                {togglingStatus ? "Turning on..." : "Turn On Analyzer"}
              </button>
            </div>
          ) : null}

          {/* 1. Top Filter & Agent Control Bar — ABOVE Analytics with full-size, clearly visible buttons */}
          <section
            aria-label="Lead filter and agent controls"
            className="la-command-card p-4 space-y-3"
          >
            {/* Row 1: Stage Filter Buttons + Full-Width Voice Agent Selector + Analyze Pending */}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div
                role="tablist"
                aria-label="Lead temperature filter"
                className="la-tablist-box inline-flex items-center gap-1 self-start"
              >
                {filterTabs.map((tab) => {
                  const selected = temperature === tab.id;
                  return (
                    <button
                      key={tab.id || "all"}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => {
                        setTemperature(tab.id);
                        setPage(1);
                      }}
                      className={`inline-flex h-[32px] shrink-0 items-center gap-2 rounded-md px-3.5 text-[13px] font-semibold whitespace-nowrap transition ${selected
                          ? "la-seg-active bg-[#2563eb] text-white"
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
                      <span
                        className={`tabular-nums text-[12px] font-semibold ${selected ? "opacity-95" : "text-[#71717a]"
                          }`}
                      >
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div
                  role="group"
                  aria-label="Channel filter"
                  className="la-tablist-box inline-flex items-center gap-1"
                >
                  {([
                    { id: "all" as const, label: "All Channels", count: data?.channelCounts?.all ?? counts.total },
                    { id: "voice" as const, label: "Voice", count: data?.channelCounts?.voice ?? 0 },
                    { id: "whatsapp" as const, label: "WhatsApp", count: data?.channelCounts?.whatsapp ?? 0 },
                  ]).map((ch) => {
                    const active = channel === ch.id;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => void handleSelectChannel(ch.id)}
                        className={`inline-flex h-[32px] shrink-0 items-center gap-1.5 rounded-md px-3 text-[12.5px] font-semibold whitespace-nowrap transition ${
                          active
                            ? ch.id === "whatsapp"
                              ? "bg-[#059669] text-white"
                              : "bg-[#171717] text-white"
                            : "text-[#52525b] hover:bg-white hover:text-[#171717]"
                        }`}
                      >
                        <span>{ch.label}</span>
                        <span className="tabular-nums text-[11px] opacity-85">{ch.count}</span>
                      </button>
                    );
                  })}
                </div>

                <label htmlFor="lead-analyzer-agent-select" className="sr-only">
                  Select channel or agent
                </label>
                <select
                  id="lead-analyzer-agent-select"
                  value={selectedAgentId || "all"}
                  onChange={(e) => void handleSelectAgent(e.target.value)}
                  disabled={loading && !data}
                  className="la-ctrl-lg min-w-[230px] sm:min-w-[260px] font-semibold outline-none"
                >
                  {(data?.agents ?? []).length === 0 ? (
                    <option value="all">All Channels</option>
                  ) : (
                    (data?.agents ?? []).map((agent) => (
                      <option key={agent._id} value={agent._id}>
                        {agent.name} {agent.channel === "voice" ? `(${agent.status})` : ""}
                      </option>
                    ))
                  )}
                </select>

                {counts.unanalyzed > 0 ? (
                  <button
                    type="button"
                    onClick={() => void handleRunAnalyze(false)}
                    disabled={!data || analyzing || !analyzerEnabled}
                    title={analyzerEnabled ? undefined : "Turn on Lead Analyzer first"}
                    className="la-ctrl-lg inline-flex shrink-0 items-center gap-2 px-4 font-semibold whitespace-nowrap transition disabled:opacity-50"
                  >
                    <span className="size-2 shrink-0 rounded-full bg-[#d97706]" aria-hidden="true" />
                    {analyzing ? "Analyzing..." : `Analyze Pending (${counts.unanalyzed})`}
                  </button>
                ) : null}
              </div>
            </div>

            {/* Row 2: Spacious Search + Sort + Columns Picker */}
            <div className="flex flex-col gap-2.5 border-t border-[#f1f5f9] pt-3 sm:flex-row sm:items-center sm:justify-between">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSearchQuery(searchInput.trim());
                  setPage(1);
                }}
                className="relative flex w-full sm:max-w-md items-center"
              >
                <label htmlFor="lead-analyzer-search" className="sr-only">
                  Search analyzed leads
                </label>
                <svg
                  className="pointer-events-none absolute left-3 size-4 text-[#71717a]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" strokeLinecap="round" />
                </svg>
                <input
                  id="lead-analyzer-search"
                  type="search"
                  value={searchInput}
                  onChange={(e) => {
                    setSearchInput(e.target.value);
                    if (!e.target.value.trim()) {
                      setSearchQuery("");
                      setPage(1);
                    }
                  }}
                  placeholder="Search phone number, summary, or extracted details..."
                  className="la-ctrl-lg w-full pl-9 pr-3.5 outline-none placeholder:text-[#71717a]"
                />
              </form>

              <div className="flex flex-wrap items-center gap-2.5">
                <label htmlFor="lead-analyzer-sort" className="sr-only">
                  Sort leads
                </label>
                <select
                  id="lead-analyzer-sort"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="la-ctrl-lg min-w-[180px] font-medium outline-none"
                >
                  <option value="newest">Sort: Newest first</option>
                  <option value="score_desc">Sort: Highest score</option>
                  <option value="score_asc">Sort: Lowest score</option>
                  <option value="duration_desc">Sort: Longest call</option>
                </select>

                {allDynamicColumns.length > 0 ? (
                  <div className="relative shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowColumnPicker((v) => !v)}
                      aria-expanded={showColumnPicker}
                      className="la-ctrl-lg inline-flex items-center gap-2 px-4 font-semibold whitespace-nowrap transition"
                    >
                      <svg className="size-4 text-[#52525b]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                        <rect x="3" y="4" width="18" height="16" rx="2" />
                        <path d="M9 4v16M15 4v16" />
                      </svg>
                      Columns ({visibleColumns.length}/{allDynamicColumns.length})
                    </button>
                    {showColumnPicker ? (
                      <div className="absolute right-0 top-11 z-30 w-64 rounded-xl border border-[#eaeaea] bg-white p-3 shadow-xl">
                        <div className="mb-2 flex items-center justify-between px-1">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#71717a]">
                            Table Columns
                          </span>
                          <button
                            type="button"
                            onClick={() => setCustomVisibleCols(null)}
                            className="text-[12px] font-semibold text-[#2563eb] hover:underline"
                          >
                            Reset top 3
                          </button>
                        </div>
                        <div className="max-h-56 space-y-1 overflow-y-auto">
                          {allDynamicColumns.map((col) => {
                            const checked = visibleColumns.includes(col);
                            return (
                              <label
                                key={col}
                                className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-[12.5px] text-[#171717] hover:bg-[#fafafa]"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => {
                                    setCustomVisibleCols((prev) => {
                                      const base = prev ?? visibleColumns;
                                      return base.includes(col)
                                        ? base.filter((c) => c !== col)
                                        : [...base, col];
                                    });
                                  }}
                                />
                                <span className="truncate">{formatColumnLabel(col)}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
          </section>

          {/* 2. Reference Dashboard KPI Strip */}
          <section
            aria-label="Lead summary metrics"
            className="overflow-hidden rounded-lg border border-[#eaeaea] bg-white"
          >
            <div className="grid grid-cols-2 gap-2.5 px-4 py-3.5 sm:grid-cols-3 xl:grid-cols-6">
              {summaryMetrics.map((metric) => {
                const metricFilter = metric.id === "rate" ? null : metric.id;
                const isSelected =
                  metricFilter !== null && metricFilter !== "" && temperature === metricFilter;
                return (
                  <div
                    key={metric.label}
                    data-interactive={metricFilter !== null}
                    data-selected={isSelected}
                    onClick={
                      metricFilter !== null
                        ? () => {
                          setTemperature((prev) =>
                            metricFilter === "" || prev === metricFilter ? "" : metricFilter,
                          );
                          setPage(1);
                        }
                        : undefined
                    }
                    className={`la-metric-card rounded-md px-3.5 py-3 transition ${metricFilter !== null ? "cursor-pointer" : ""
                      }`}
                    style={{ "--metric-accent": metric.accent } as CSSProperties}
                  >
                    <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#71717a]">
                      <span
                        className="size-1.5 rounded-full"
                        style={{ background: metric.accent }}
                      />
                      {metric.label}
                    </span>
                    <strong className="mt-1 block text-[16px] font-semibold tracking-[-0.02em] text-[#171717] tabular-nums">
                      {loading && !data ? "—" : metric.value}
                    </strong>
                    {metric.detail ? (
                      <span className="mt-0.5 block text-[10px] text-[#71717a]">
                        {metric.detail}
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>

          {/* 2. SaaS Lead Intelligence Visual Breakdown (matches Dashboard Trend & Distribution cards) */}
          {showInsights ? (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="grid size-7 place-items-center rounded-lg bg-[#171717] text-white">
                    <svg
                      className="size-4"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      aria-hidden="true"
                    >
                      <path
                        d="M3 12h4l3-7 4 14 3-7h4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                  <h2 className="m-0 text-[14px] font-semibold text-[#171717]">
                    Pipeline &amp; Intent Analytics
                  </h2>
                </div>
                {data?.selectedAgent ? (
                  <span className="text-[11.5px] text-[#71717a]">
                    Agent: <strong className="font-semibold text-[#171717]">{data.selectedAgent.name}</strong>
                  </span>
                ) : null}
              </div>

              <div className="grid gap-4 lg:grid-cols-3">
                {/* Card A: Qualification Funnel Donut */}
                <article className="flex flex-col justify-between rounded-xl border border-[#eaeaea] bg-white p-5">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h3 className="m-0 text-[13px] font-semibold text-[#171717]">
                      Lead Temperature Mix
                    </h3>
                    <span className="la-pill" data-tone="emerald">
                      DONUT CHART
                    </span>
                  </div>

                  {!funnelDonutData.length ? (
                    <div className="grid h-[175px] place-items-center rounded-lg border border-dashed border-[#eaeaea] bg-[#fafafa] text-[12px] text-[#71717a]">
                      Analyze calls to view funnel mix
                    </div>
                  ) : (
                    <div className="relative h-[175px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={funnelDonutData}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={48}
                            outerRadius={72}
                            paddingAngle={3}
                          >
                            {funnelDonutData.map((entry) => (
                              <Cell key={entry.name} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip contentStyle={chartTooltipStyle} />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
                        <strong className="text-[18px] font-bold tabular-nums text-[#171717]">
                          {hotRate}%
                        </strong>
                        <span className="text-[9.5px] font-semibold uppercase tracking-wider text-[#71717a]">
                          Hot rate
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 border-t border-[#eaeaea] pt-3">
                    {[
                      { label: "Hot", value: counts.hot, color: "#e11d48", filter: "hot" as TemperatureFilter },
                      { label: "Warm", value: counts.warm, color: "#f59e0b", filter: "warm" as TemperatureFilter },
                      { label: "Cold", value: counts.cold, color: "#0284c7", filter: "cold" as TemperatureFilter },
                      { label: "Pending", value: counts.unanalyzed, color: "#cbd5e1", filter: "unanalyzed" as TemperatureFilter },
                    ].map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => {
                          setTemperature((prev) => (prev === item.filter ? "" : item.filter));
                          setPage(1);
                        }}
                        className="flex items-center justify-between rounded px-1.5 py-1 text-[11.5px] transition hover:bg-[#fafafa]"
                      >
                        <span className="flex items-center gap-2 text-[#52525b]">
                          <i
                            aria-hidden="true"
                            className="size-2 rounded-full"
                            style={{ backgroundColor: item.color }}
                          />
                          {item.label}
                        </span>
                        <strong className="font-semibold tabular-nums text-[#171717]">
                          {item.value}
                        </strong>
                      </button>
                    ))}
                  </div>
                </article>

                {/* Card B: Intent Score Distribution Histogram */}
                <article className="flex flex-col justify-between rounded-xl border border-[#eaeaea] bg-white p-5">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h3 className="m-0 text-[13px] font-semibold text-[#171717]">
                      Intent Score Distribution
                    </h3>
                    <span className="la-pill" data-tone="indigo">
                      SCORE BANDS
                    </span>
                  </div>

                  {scoreDistribution.scored === 0 ? (
                    <div className="grid h-[175px] place-items-center rounded-lg border border-dashed border-[#eaeaea] bg-[#fafafa] text-[12px] text-[#71717a]">
                      Score bands appear once calls are analyzed
                    </div>
                  ) : (
                    <div className="h-[175px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={scoreDistribution.buckets}
                          margin={{ top: 10, right: 8, left: -24, bottom: 0 }}
                        >
                          <CartesianGrid stroke="#eaeaea" vertical={false} strokeDasharray="3 3" />
                          <XAxis dataKey="range" tick={chartAxis} tickLine={false} axisLine={false} />
                          <YAxis allowDecimals={false} tick={chartAxis} tickLine={false} axisLine={false} />
                          <Tooltip contentStyle={chartTooltipStyle} />
                          <Bar dataKey="count" name="Leads" radius={[4, 4, 0, 0]}>
                            {scoreDistribution.buckets.map((bucket) => (
                              <Cell key={bucket.range} fill={bucket.color} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}

                  <div className="mt-2 grid grid-cols-2 gap-2 border-t border-[#eaeaea] pt-3">
                    <div className="rounded-lg border border-[#eaeaea] bg-[#fafafa] px-3 py-2">
                      <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#71717a]">
                        Avg Intent Score
                      </span>
                      <strong className="mt-0.5 block text-[14px] font-semibold tabular-nums text-[#171717]">
                        {scoreDistribution.scored ? `${scoreDistribution.avgScore}/100` : "—"}
                      </strong>
                    </div>
                    <div className="rounded-lg border border-[#eaeaea] bg-[#fafafa] px-3 py-2">
                      <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#71717a]">
                        Peak Lead Score
                      </span>
                      <strong className="mt-0.5 block text-[14px] font-semibold tabular-nums text-[#171717]">
                        {scoreDistribution.scored ? `${scoreDistribution.topScore}/100` : "—"}
                      </strong>
                    </div>
                  </div>
                </article>

                {/* Card C: Actionable Briefing & CRM Field Extraction Coverage */}
                <article className="flex flex-col justify-between rounded-xl border border-[#eaeaea] bg-white p-5">
                  <div>
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <h3 className="m-0 text-[13px] font-semibold text-[#171717]">
                        CRM Extraction &amp; Priority
                      </h3>
                      <span className="la-pill" data-tone="violet">
                        AI SIGNALS
                      </span>
                    </div>

                    {/* Priority Callout Box */}
                    <div
                      className="la-soft-box flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5"
                      data-tone={counts.hot > 0 ? "hot" : "sky"}
                    >
                      <div className="min-w-0">
                        <span
                          className="block text-[12px] font-semibold"
                          style={{ color: counts.hot > 0 ? "#be123c" : "#0369a1" }}
                        >
                          {counts.hot > 0
                            ? `${counts.hot} Hot Lead${counts.hot === 1 ? "" : "s"} Ready for Action`
                            : "No Hot Leads Yet"}
                        </span>
                        <span className="block text-[11px] text-[#52525b]">
                          {counts.hot > 0
                            ? "High-intent callers ready for callback or booking"
                            : "Customize prompt or analyze pending calls"}
                        </span>
                      </div>
                      {counts.hot > 0 ? (
                        <button
                          type="button"
                          onClick={() => {
                            setTemperature("hot");
                            setSortBy("score_desc");
                            setPage(1);
                          }}
                          className="shrink-0 rounded-md border border-[#eaeaea] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#171717] transition hover:bg-[#fafafa]"
                        >
                          Focus →
                        </button>
                      ) : null}
                    </div>

                    {/* Top Extracted Fields Fill-Rate Progress Bars */}
                    <div className="mt-4 space-y-2.5">
                      {fieldCoverage.length === 0 ? (
                        <p className="py-4 text-center text-[11.5px] text-[#71717a]">
                          Custom extracted field coverage appears once calls are analyzed.
                        </p>
                      ) : (
                        fieldCoverage.map((item, idx) => (
                          <div key={item.col}>
                            <div className="mb-1 flex items-center justify-between text-[11px]">
                              <span className="font-medium text-[#52525b] truncate pr-2">
                                {item.label}
                              </span>
                              <span className="shrink-0 font-semibold tabular-nums text-[#171717]">
                                {item.pct}%
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#f4f4f5]">
                              <div
                                className="h-full rounded-full transition-all duration-300"
                                style={{
                                  width: `${item.pct}%`,
                                  backgroundColor: FIELD_BAR_COLORS[idx % FIELD_BAR_COLORS.length],
                                }}
                              />
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-[#eaeaea] pt-3 text-[11px] text-[#71717a]">
                    <span>{allDynamicColumns.length} total extracted fields</span>
                    <button
                      type="button"
                      onClick={() => setPromptModalOpen(true)}
                      className="font-semibold text-[#2563eb] hover:underline"
                    >
                      Configure fields →
                    </button>
                  </div>
                </article>
              </div>
            </section>
          ) : null}

          {/* 4. Leads Data Table */}
          <section className="dashboard-flat-panel overflow-hidden rounded-lg border border-[#eaeaea] bg-white">
            <div className="flex items-center justify-between border-b border-[#eaeaea] bg-[#fafafa] px-4 py-3">
              <div className="flex items-center gap-2">
                <h2 className="m-0 text-[13.5px] font-semibold text-[#171717]">
                  Analyzed Leads
                </h2>
                <span className="la-pill" data-tone="pending">
                  {data?.total ?? sortedLeads.length} records
                </span>
              </div>
              {temperature ? (
                <button
                  type="button"
                  onClick={() => {
                    setTemperature("");
                    setPage(1);
                  }}
                  className="text-[12px] font-semibold text-[#2563eb] hover:underline"
                >
                  Clear stage filter
                </button>
              ) : null}
            </div>

            <div
              tabIndex={0}
              role="region"
              aria-label="Analyzed leads table"
              onClick={() => {
                if (showColumnPicker) setShowColumnPicker(false);
              }}
              className="overflow-x-auto"
            >
              <table className="dashboard-data-table w-full min-w-[920px] border-collapse text-left">
                <thead className="border-b border-[#eaeaea] bg-[#fafafa] text-[11px] font-semibold uppercase tracking-[0.06em] text-[#71717a]">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 whitespace-nowrap">
                      Lead / Phone
                    </th>
                    <th scope="col" className="px-4 py-2.5 whitespace-nowrap">
                      Stage
                    </th>
                    <th scope="col" className="px-4 py-2.5 whitespace-nowrap">
                      Score
                    </th>
                    <th scope="col" className="px-4 py-2.5 min-w-[270px]">
                      Summary &amp; Intent
                    </th>
                    {visibleColumns.map((col) => (
                      <th key={col} scope="col" className="px-4 py-2.5 whitespace-nowrap">
                        {formatColumnLabel(col)}
                      </th>
                    ))}
                    <th scope="col" className="px-4 py-2.5 whitespace-nowrap text-right">
                      Activity Date
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eaeaea]">
                  {loading && !data ? (
                    <tr>
                      <td
                        colSpan={5 + visibleColumns.length}
                        className="px-4 py-12 text-center text-xs text-[#71717a]"
                      >
                        Loading leads…
                      </td>
                    </tr>
                  ) : sortedLeads.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5 + visibleColumns.length}
                        className="px-4 py-12 text-center text-xs text-[#71717a]"
                      >
                        No leads found for this filter. Run a call, receive a WhatsApp message, or click &ldquo;Re-analyze all&rdquo;.
                      </td>
                    </tr>
                  ) : (
                    sortedLeads.map((lead) => {
                      const phoneLabel = leadPhoneLabel(lead);
                      const extraCount = Math.max(
                        0,
                        Object.keys(lead.leadAnalysis?.extractedDetails ?? {}).filter(
                          (k) => !visibleColumns.includes(k),
                        ).length,
                      );
                      return (
                        <tr
                          key={lead._id}
                          onClick={() => setActiveLead(lead)}
                          className="dashboard-data-row group cursor-pointer transition hover:bg-[#fafafa]"
                        >
                          <th scope="row" className="px-4 py-3 whitespace-nowrap font-normal">
                            <div className="flex items-center gap-2">
                              <strong className="text-[13px] font-medium text-[#171717]">
                                {lead.contactName ? `${lead.contactName} · ${phoneLabel}` : phoneLabel}
                              </strong>
                              <span
                                className="la-pill"
                                data-tone={lead.channel === "whatsapp" ? "emerald" : "sky"}
                              >
                                {lead.channelLabel || (lead.channel === "whatsapp" ? "WhatsApp" : lead.direction)}
                              </span>
                              {dialableDigits(phoneLabel) ? (
                                <button
                                  type="button"
                                  title="Copy phone number"
                                  aria-label={`Copy ${phoneLabel}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    copyPhone(lead._id, phoneLabel);
                                  }}
                                  className="opacity-0 group-hover:opacity-100 rounded border border-[#eaeaea] bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#71717a] transition hover:text-[#171717]"
                                >
                                  {copiedPhoneId === lead._id ? "Copied" : "Copy"}
                                </button>
                              ) : null}
                            </div>
                            <span className="mt-0.5 block text-[11px] text-[#71717a]">
                              {lead.agentName || lead.direction} ·{" "}
                              {lead.channel === "whatsapp"
                                ? `${lead.messageCount ?? lead.transcript.length} msgs`
                                : formatDuration(lead.durationSeconds)}
                              {extraCount > 0 ? ` · +${extraCount} more fields` : ""}
                            </span>
                          </th>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <LeadStatusPill
                              temperature={lead.leadAnalysis?.temperature}
                              status={lead.leadAnalysis?.status}
                            />
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <ScoreRing
                              score={lead.leadAnalysis?.score}
                              temperature={lead.leadAnalysis?.temperature}
                              status={lead.leadAnalysis?.status}
                            />
                          </td>
                          <td className="px-4 py-3 max-w-[360px]">
                            <p className="m-0 text-[12.5px] font-normal text-[#171717] line-clamp-1">
                              {lead.leadAnalysis?.summary || "Not analyzed yet"}
                            </p>
                            {lead.leadAnalysis?.reason ? (
                              <p className="m-0 mt-0.5 text-[11px] text-[#71717a] line-clamp-1">
                                {lead.leadAnalysis.reason}
                              </p>
                            ) : null}
                          </td>
                          {visibleColumns.map((col) => {
                            const formatted = formatDetailValue(
                              lead.leadAnalysis?.extractedDetails?.[col],
                            );
                            return (
                              <td
                                key={col}
                                className="px-4 py-3 whitespace-nowrap max-w-[170px] truncate text-[12px] text-[#52525b]"
                                title={formatted}
                              >
                                {formatted === "—" ? (
                                  <span className="text-[#a1a1aa]">—</span>
                                ) : (
                                  formatted
                                )}
                              </td>
                            );
                          })}
                          <td className="px-4 py-3 whitespace-nowrap text-right text-[12px] text-[#71717a]">
                            <span>{formatDate(lead.startedAt || lead.createdAt)}</span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {data && data.total > data.limit ? (
              <div className="flex items-center justify-between border-t border-[#eaeaea] px-4 py-2.5 text-xs text-[#71717a]">
                <span>
                  Page {data.page} of {Math.max(1, Math.ceil(data.total / data.limit))} · {data.total} leads
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex h-7 items-center rounded-md border border-[#eaeaea] bg-white px-2.5 text-xs font-medium text-[#171717] hover:bg-[#f4f4f5] disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={page * data.limit >= data.total}
                    onClick={() => setPage((p) => p + 1)}
                    className="inline-flex h-7 items-center rounded-md border border-[#eaeaea] bg-white px-2.5 text-xs font-medium text-[#171717] hover:bg-[#f4f4f5] disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            ) : null}
          </section>
        </div>
      </section>

      {/* POPUP MODAL 1: Analyzer System Prompt Studio */}
      <dialog
        ref={promptDialogRef}
        {...({ closedby: "any" } as Record<string, string>)}
        onClose={(e) => {
          e.currentTarget.returnValue = "";
          setPromptModalOpen(false);
        }}
        aria-labelledby="la-prompt-dialog-title"
        className="la-modal m-auto w-[calc(100%-1.5rem)] max-w-2xl p-0"
      >
        {promptModalOpen ? (
          <div className="flex max-h-[86vh] flex-col">
            <div className="flex items-start justify-between gap-4 border-b border-[#eaeaea] px-5 py-4 dark:border-zinc-800">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1
                    id="la-prompt-dialog-title"
                    className="m-0 text-[15px] font-semibold text-[#171717] dark:text-white"
                  >
                    Analyzer System Prompt
                  </h1>
                  <span
                    className="la-pill"
                    data-tone={isCustomPrompt ? "violet" : "pending"}
                  >
                    {isCustomPrompt ? "Custom Prompt" : "Default Prompt"}
                  </span>
                  {promptDirty ? (
                    <span className="la-pill" data-tone="warm">
                      Unsaved edits
                    </span>
                  ) : null}
                </div>
                <p className="m-0 mt-1 text-[12px] text-[#71717a]">
                  Configure qualification rules and extracted CRM fields for{" "}
                  <strong className="font-medium text-[#171717] dark:text-zinc-200">
                    {data?.selectedAgent?.name || "this agent"}
                  </strong>
                  .
                </p>
              </div>

              <button
                type="button"
                onClick={() => setPromptModalOpen(false)}
                aria-label="Close system prompt dialog"
                title="Close"
                className="grid size-7 shrink-0 place-items-center rounded-md border border-[#eaeaea] bg-white text-[#71717a] transition hover:bg-[#f4f4f5] hover:text-[#171717] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"
              >
                <svg className="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {/* Industry Quick-Start Templates */}
              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#71717a] mb-1.5">
                  Industry Templates
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {PROMPT_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setPromptDraft(preset.snippet);
                        setPromptDirty(true);
                      }}
                      className="rounded-md border border-[#eaeaea] bg-[#fafafa] px-2.5 py-1 text-[11.5px] font-medium text-[#171717] transition hover:border-[#d4d4d8] hover:bg-white"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="lead-analyzer-prompt"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-[#71717a] mb-1.5"
                >
                  Scoring &amp; Extraction Prompt
                </label>
                <textarea
                  id="lead-analyzer-prompt"
                  rows={7}
                  autoFocus
                  value={promptDraft}
                  onChange={(e) => {
                    setPromptDraft(e.target.value);
                    setPromptDirty(true);
                  }}
                  placeholder="Describe how to classify Hot, Warm, and Cold leads and which details to extract..."
                  className="w-full rounded-lg border border-[#eaeaea] bg-[#fafafa] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[#171717] focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>

              {/* Quick Field Chips */}
              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#71717a] mb-1.5">
                  Quick-Insert Custom Fields
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_FIELDS.map((field) => (
                    <button
                      key={field}
                      type="button"
                      onClick={() => handleAppendFieldSnippet(field)}
                      className="rounded-full border border-[#eaeaea] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#52525b] transition hover:border-[#d4d4d8] hover:text-[#171717]"
                    >
                      + {field}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#eaeaea] bg-[#fafafa] px-5 py-3 dark:border-zinc-800 dark:bg-zinc-900/50">
              <button
                type="button"
                onClick={() => void handleResetPrompt()}
                disabled={!selectedAgentId || savingPrompt || (!isCustomPrompt && !promptDirty)}
                className="inline-flex h-8 items-center rounded-md border border-[#eaeaea] bg-white px-3 text-[12px] font-medium text-[#52525b] transition hover:bg-[#f4f4f5] hover:text-[#171717] disabled:opacity-40"
              >
                Reset to default
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPromptModalOpen(false)}
                  className="inline-flex h-8 items-center rounded-md border border-[#eaeaea] bg-white px-3 text-[12px] font-medium text-[#171717] transition hover:bg-[#f4f4f5]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleSavePrompt(false)}
                  disabled={!selectedAgentId || savingPrompt}
                  className="inline-flex h-8 items-center rounded-md border border-[#eaeaea] bg-white px-3 text-[12px] font-medium text-[#171717] transition hover:bg-[#f4f4f5] disabled:opacity-50"
                >
                  {savingPrompt && !analyzing ? "Saving..." : "Save prompt"}
                </button>
                <button
                  type="button"
                  onClick={() => void handleSavePrompt(true)}
                  disabled={!selectedAgentId || savingPrompt || analyzing || !analyzerEnabled}
                  title={analyzerEnabled ? undefined : "Turn on Lead Analyzer first"}
                  className="inline-flex h-8 items-center rounded-md bg-[#2563eb] px-3 text-[12px] font-medium text-white transition hover:bg-[#1d4ed8] disabled:opacity-50"
                >
                  {analyzing ? "Analyzing..." : "Save & re-analyze"}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </dialog>

      {/* POPUP MODAL 2: Executive Lead Intelligence Dossier */}
      <dialog
        ref={detailDialogRef}
        {...({ closedby: "any" } as Record<string, string>)}
        onClose={(e) => {
          e.currentTarget.returnValue = "";
          setActiveLead(null);
        }}
        aria-labelledby="lead-detail-title"
        className="la-modal m-auto w-[calc(100%-1.5rem)] max-w-2xl p-0"
      >
        {activeLead ? (
          <div className="flex max-h-[86vh] flex-col">
            {/* Dossier Header with Score Ring, Status Pill & Quick Actions */}
            <div className="flex items-start justify-between gap-4 border-b border-[#eaeaea] px-5 py-4 dark:border-zinc-800">
              <div className="flex items-center gap-3.5 min-w-0">
                <ScoreRing
                  score={activeLead.leadAnalysis?.score}
                  temperature={activeLead.leadAnalysis?.temperature}
                  status={activeLead.leadAnalysis?.status}
                  size="lg"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1
                      id="lead-detail-title"
                      className="m-0 text-[16px] font-semibold tracking-[-0.02em] text-[#171717] dark:text-white"
                    >
                      {activeLead.contactName ? `${activeLead.contactName} (${leadPhoneLabel(activeLead)})` : leadPhoneLabel(activeLead)}
                    </h1>
                    <span
                      className="la-pill"
                      data-tone={activeLead.channel === "whatsapp" ? "emerald" : "sky"}
                    >
                      {activeLead.channelLabel || (activeLead.channel === "whatsapp" ? "WhatsApp" : activeLead.direction)}
                    </span>
                    <LeadStatusPill
                      temperature={activeLead.leadAnalysis?.temperature}
                      status={activeLead.leadAnalysis?.status}
                    />
                  </div>
                  <p className="m-0 mt-0.5 text-[12px] text-[#71717a]">
                    {activeLead.agentName || activeLead.direction} · {formatDate(activeLead.startedAt || activeLead.createdAt)} ·{" "}
                    {activeLead.channel === "whatsapp"
                      ? `${activeLead.messageCount ?? activeLead.transcript.length} messages`
                      : `${formatDuration(activeLead.durationSeconds)} duration`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {activePhoneDigits ? (
                  <>
                    <button
                      type="button"
                      onClick={() => copyPhone(activeLead._id, leadPhoneLabel(activeLead))}
                      className="inline-flex h-7 items-center rounded-md border border-[#eaeaea] bg-white px-2.5 text-[11.5px] font-medium text-[#171717] transition hover:bg-[#f4f4f5]"
                    >
                      {copiedPhoneId === activeLead._id ? "Copied ✓" : "Copy"}
                    </button>
                    <a
                      href={`https://wa.me/${activePhoneDigits}`}
                      target="_blank"
                      rel="noreferrer"
                      className="la-pill"
                      data-tone="emerald"
                      title="Open WhatsApp chat"
                    >
                      WhatsApp ↗
                    </a>
                  </>
                ) : null}

                <button
                  type="button"
                  onClick={() => void handleReanalyzeSingleCall(activeLead._id)}
                  disabled={!analyzerEnabled || reanalyzingCallId === activeLead._id}
                  title={analyzerEnabled ? undefined : "Turn on Lead Analyzer first"}
                  className="inline-flex h-7 items-center rounded-md border border-[#eaeaea] bg-white px-2.5 text-[11.5px] font-medium text-[#171717] transition hover:bg-[#f4f4f5] disabled:opacity-50"
                >
                  {reanalyzingCallId === activeLead._id ? "Scoring..." : "Re-score"}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveLead(null)}
                  aria-label="Close lead details dialog"
                  title="Close"
                  className="grid size-7 shrink-0 place-items-center rounded-md border border-[#eaeaea] bg-white text-[#71717a] transition hover:bg-[#f4f4f5] hover:text-[#171717] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"
                >
                  <svg className="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Scrollable Dossier Body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 text-xs">
              {/* Call Recording Player (when available) */}
              {recordingState.callId === activeLead._id && recordingState.url ? (
                <div className="rounded-lg border border-[#eaeaea] bg-[#fafafa] px-3.5 py-2.5">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#71717a]">
                      Call Recording
                    </span>
                    <a
                      href={recordingState.url}
                      download={`call-${activeLead._id}.mp3`}
                      className="text-[11px] font-medium text-[#2563eb] hover:underline"
                    >
                      Download audio
                    </a>
                  </div>
                  <audio controls preload="metadata" src={recordingState.url} className="h-8 w-full" />
                </div>
              ) : null}

              {/* AI Verdict + Recommended Next Step */}
              <div className="grid gap-3 sm:grid-cols-5">
                <div className="sm:col-span-3 rounded-lg border border-[#eaeaea] bg-[#fafafa] p-3.5">
                  <span className="block text-[10.5px] font-semibold uppercase tracking-wider text-[#71717a]">
                    AI Summary &amp; Qualification Rationale
                  </span>
                  <p className="m-0 mt-1.5 text-[13px] font-semibold text-[#171717] leading-snug">
                    {activeLead.leadAnalysis?.summary || "Not analyzed yet."}
                  </p>
                  {activeLead.leadAnalysis?.reason ? (
                    <p className="m-0 mt-1.5 text-[12px] leading-relaxed text-[#52525b]">
                      {activeLead.leadAnalysis.reason}
                    </p>
                  ) : null}
                </div>

                {activeFollowUp ? (
                  <div
                    className="la-soft-box sm:col-span-2 flex flex-col justify-between rounded-lg p-3.5"
                    data-tone={activeFollowUp.tone}
                  >
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[#52525b]">
                        Recommended Next Step
                      </span>
                      <strong className="mt-1.5 block text-[13px] font-semibold text-[#171717] leading-snug">
                        {activeFollowUp.title}
                      </strong>
                      <p className="m-0 mt-1 text-[11.5px] leading-relaxed text-[#52525b]">
                        {activeFollowUp.detail}
                      </p>
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Extracted CRM Details Grid */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="m-0 text-[10.5px] font-semibold uppercase tracking-wider text-[#71717a]">
                    Extracted CRM Fields
                  </h2>
                  <span className="text-[11px] text-[#71717a]">
                    {Object.keys(activeLead.leadAnalysis?.extractedDetails ?? {}).length} fields captured
                  </span>
                </div>
                {Object.keys(activeLead.leadAnalysis?.extractedDetails ?? {}).length === 0 ? (
                  <p className="m-0 rounded-lg border border-dashed border-[#eaeaea] bg-[#fafafa] px-3.5 py-3 text-[12px] text-[#71717a]">
                    No structured fields extracted for this call.
                  </p>
                ) : (
                  <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {Object.entries(activeLead.leadAnalysis?.extractedDetails ?? {}).map(
                      ([key, value], idx) => (
                        <div
                          key={key}
                          className="rounded-lg border border-[#eaeaea] bg-white px-3.5 py-2.5"
                          style={{
                            borderLeft: `2.5px solid ${FIELD_BAR_COLORS[idx % FIELD_BAR_COLORS.length]}`,
                          }}
                        >
                          <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#71717a]">
                            {formatColumnLabel(key)}
                          </dt>
                          <dd className="mt-0.5 text-[12.5px] font-medium text-[#171717] break-words">
                            {formatDetailValue(value)}
                          </dd>
                        </div>
                      ),
                    )}
                  </dl>
                )}
              </div>

              {/* Searchable Chat-Bubble Transcript */}
              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="m-0 text-[10.5px] font-semibold uppercase tracking-wider text-[#71717a]">
                    Conversation Transcript ({activeLead.transcript.length} turns)
                  </h2>
                  {activeLead.transcript.length > 3 ? (
                    <input
                      type="search"
                      value={transcriptSearch}
                      onChange={(e) => setTranscriptSearch(e.target.value)}
                      placeholder="Filter transcript..."
                      aria-label="Filter transcript"
                      className="h-7 w-44 rounded-md border border-[#eaeaea] bg-white px-2.5 text-[11.5px] text-[#171717] outline-none placeholder:text-[#71717a]"
                    />
                  ) : null}
                </div>

                <div className="max-h-72 space-y-2.5 overflow-y-auto rounded-lg border border-[#eaeaea] bg-[#fafafa] p-3.5">
                  {activeLead.transcript.length === 0 ? (
                    <p className="m-0 text-[12px] text-[#71717a]">No transcript recorded.</p>
                  ) : filteredTranscript.length === 0 ? (
                    <p className="m-0 text-[12px] text-[#71717a]">
                      No turns match &ldquo;{transcriptSearch}&rdquo;.
                    </p>
                  ) : (
                    filteredTranscript.map((item, idx) => {
                      const isCaller = item.role === "user";
                      const timeStr = formatTime(item.timestamp);
                      return (
                        <div
                          key={idx}
                          className={`flex flex-col ${isCaller ? "items-start" : "items-end"}`}
                        >
                          <div className="mb-1 flex items-center gap-1.5 px-1">
                            <span
                              className="size-1.5 rounded-full"
                              style={{ backgroundColor: isCaller ? "#059669" : "#2563eb" }}
                              aria-hidden="true"
                            />
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#71717a]">
                              {isCaller
                                ? activeLead.channel === "whatsapp" ? "Customer" : "Caller"
                                : activeLead.channel === "whatsapp" ? "WhatsApp Bot" : "Voice Agent"}
                            </span>
                            {timeStr ? (
                              <span className="text-[10px] text-[#a1a1aa]">{timeStr}</span>
                            ) : null}
                          </div>
                          <div
                            className={`max-w-[86%] rounded-xl px-3.5 py-2 text-[12px] leading-relaxed ${isCaller ? "la-bubble-caller" : "la-bubble-agent"
                              }`}
                          >
                            {item.text}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </dialog>
    </main>
  );
}
