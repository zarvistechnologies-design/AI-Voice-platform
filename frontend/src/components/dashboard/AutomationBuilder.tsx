"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { DashboardSidebar, getDashboardSidebarInitialState } from "@/components/dashboard/DashboardSidebar";
import { DashboardPageHeader } from "@/components/dashboard/DashboardPageHeader";
import { API_URL } from "@/lib/apiBase";
import { getServerSession, getSession, logoutSession, subscribeToSession } from "@/lib/auth";
import { automationsApi, type Automation, type AutomationRun, type AutomationVersion, type BlockType, type Branch, type FlowGraph, type FlowIssue, type FlowNode } from "@/lib/automations";
import { voiceApi, type AgentSummary, type BackendPhoneNumber, type BackendCampaign } from "@/lib/voice";
import { whatsappApi, type WhatsAppAccountItem, type WhatsAppContactGroup, type WhatsAppTemplate } from "@/lib/whatsapp";

const palette: Array<{ type: BlockType; name: string; icon: string; detail: string }> = [
  { type: "trigger", name: "Start when", icon: "✦", detail: "WhatsApp, Call, Lead, or API" },
  { type: "call", name: "AI Voice Call", icon: "☎", detail: "Autonomous AI agent call" },
  { type: "whatsapp", name: "Send WhatsApp", icon: "◉", detail: "Template or AI dynamic chat" },
  { type: "decision", name: "AI Agent Router", icon: "✧", detail: "Autonomous Call + Chat routing" },
  { type: "condition", name: "Conditional", icon: "⑂", detail: "Branch on reply, tag, or status" },
  { type: "wait", name: "Smart Wait", icon: "◷", detail: "Delay the next step" },
  { type: "payment", name: "Razorpay Payment", icon: "₹", detail: "Generate & send link" },
  { type: "calendar", name: "Book on Calendar", icon: "▦", detail: "Google Calendar & Calendly" },
  { type: "crm", name: "Sync to CRM", icon: "▥", detail: "HubSpot, Zoho, Sheets & more" },
  { type: "case", name: "Support Case", icon: "❖", detail: "Open CASE-xxxx ticket & SLA" },
  { type: "sms", name: "Instant Alert", icon: "▤", detail: "Slack team alert & notify" },
  { type: "end", name: "End Journey", icon: "✓", detail: "Complete & log outcome" },
];
const blockTag = (type: BlockType) => ({ trigger: "TRIGGER", call: "VOICE AI", whatsapp: "WHATSAPP", decision: "AI ROUTER", condition: "CONDITION", wait: "DELAY", payment: "PAYMENT", calendar: "CALENDAR", crm: "CRM SYNC", case: "CASE", sms: "ALERT", end: "END" })[type];
const branches = (type: BlockType): Branch[] => type === "decision" ? ["interested", "callback", "not_interested", "unknown"] : type === "condition" ? ["yes", "no"] : type === "call" ? ["default", "failed"] : type === "end" ? [] : ["default"];
const branchLabel = (branch: Branch) => ({ default: "Next", interested: "Interested", callback: "Call back later", not_interested: "Not interested", unknown: "Unknown", yes: "Yes", no: "No", failed: "Call failed" })[branch];
const initials = (name: string) => name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
const nodeWidth = 228;

type Tab = "builder" | "runs" | "settings";
type DragState = { kind: "node"; nodeId: string; startX: number; startY: number; originX: number; originY: number; before: FlowGraph } | { kind: "pan"; startX: number; startY: number; originX: number; originY: number };

export function AutomationBuilder({ automationId }: { automationId: string }) {
  const router = useRouter();
  const session = useSyncExternalStore(subscribeToSession, getSession, getServerSession);
  const [showSidebar, setShowSidebar] = useState(getDashboardSidebarInitialState);
  const [flow, setFlow] = useState<Automation | null>(null);
  const [graph, setGraph] = useState<FlowGraph | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [issues, setIssues] = useState<FlowIssue[]>([]);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [tab, setTab] = useState<Tab>("builder");
  const [testOutcome, setTestOutcome] = useState("qualified");
  const [testSteps, setTestSteps] = useState<Array<{ nodeId: string; title: string; type: string; detail: string }>>([]);
  const [runs, setRuns] = useState<AutomationRun[]>([]);
  const [versions, setVersions] = useState<AutomationVersion[]>([]);
  const [phone, setPhone] = useState("");
  const [contactName, setContactName] = useState("");
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [agents, setAgents] = useState<AgentSummary[]>([]);
  const [numbers, setNumbers] = useState<BackendPhoneNumber[]>([]);
  const [campaigns, setCampaigns] = useState<BackendCampaign[]>([]);
  const [whatsAppTemplates, setWhatsAppTemplates] = useState<WhatsAppTemplate[]>([]);
  const [whatsAppAccounts, setWhatsAppAccounts] = useState<WhatsAppAccountItem[]>([]);
  const [whatsAppGroups, setWhatsAppGroups] = useState<WhatsAppContactGroup[]>([]);
  const [bulkMode, setBulkMode] = useState<"group" | "paste">("group");
  const [bulkGroupId, setBulkGroupId] = useState("");
  const [bulkRawText, setBulkRawText] = useState("");
  const [bulkConsent, setBulkConsent] = useState(false);
  const [showAiCopilot, setShowAiCopilot] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [connecting, setConnecting] = useState<{ source: string; handle: Branch } | null>(null);
  const [zoom, setZoom] = useState(.85);
  const [pan, setPan] = useState({ x: 248, y: 96 });
  const [libraryOpen, setLibraryOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showChecks, setShowChecks] = useState(false);
  const [undo, setUndo] = useState<FlowGraph[]>([]);
  const [redo, setRedo] = useState<FlowGraph[]>([]);
  const dragRef = useRef<DragState | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const graphRef = useRef<FlowGraph | null>(null);
  const fittedOnceRef = useRef(false);
  const pendingRunRef = useRef<{ phone: string; eventId: string } | null>(null);
  graphRef.current = graph;

  const fitToView = useCallback((targetGraph?: FlowGraph | null, isLibOpen = libraryOpen, isInspOpen = inspectorOpen, fullscreenMode = isFullscreen) => {
    const activeGraph = targetGraph ?? graphRef.current;
    const el = canvasRef.current;
    if (!activeGraph || activeGraph.nodes.length === 0 || !el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width < 100 || rect.height < 100) return;

    const minX = Math.min(...activeGraph.nodes.map((n) => n.x));
    const maxX = Math.max(...activeGraph.nodes.map((n) => n.x + nodeWidth));
    const minY = Math.min(...activeGraph.nodes.map((n) => n.y));
    const maxY = Math.max(...activeGraph.nodes.map((n) => n.y + 160));

    const padLeft = isLibOpen && rect.width > 760 ? 234 : 36;
    const padRight = isInspOpen && rect.width > 760 ? 324 : 36;
    const padTop = 64;
    const padBottom = 112;

    const availW = Math.max(240, rect.width - padLeft - padRight);
    const availH = Math.max(200, rect.height - padTop - padBottom);
    const contentW = Math.max(nodeWidth, maxX - minX);
    const contentH = Math.max(160, maxY - minY);

    const maxZoomCap = fullscreenMode ? 1.15 : 0.95;
    const nextZoom = Math.max(0.42, Math.min(maxZoomCap, Math.min(availW / contentW, availH / contentH)));
    const nextPanX = Math.round(padLeft + (availW - contentW * nextZoom) / 2 - minX * nextZoom);
    const nextPanY = Math.round(padTop + (availH - contentH * nextZoom) / 2 - minY * nextZoom);

    setZoom(+nextZoom.toFixed(2));
    setPan({ x: nextPanX, y: nextPanY });
  }, [libraryOpen, inspectorOpen, isFullscreen]);

  const toggleFullscreen = useCallback(() => {
    setIsFullscreen((prev) => {
      const next = !prev;
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => fitToView(graphRef.current, libraryOpen, inspectorOpen, next));
      });
      return next;
    });
  }, [fitToView, libraryOpen, inspectorOpen]);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsFullscreen(false);
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => fitToView(graphRef.current, libraryOpen, inspectorOpen, false));
        });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isFullscreen, fitToView, libraryOpen, inspectorOpen]);

  useEffect(() => {
    if (!graph || tab !== "builder" || fittedOnceRef.current) return;
    const raf = window.requestAnimationFrame(() => {
      fitToView(graph, libraryOpen, inspectorOpen);
      fittedOnceRef.current = true;
    });
    return () => window.cancelAnimationFrame(raf);
  }, [graph, tab, fitToView, libraryOpen, inspectorOpen]);

  useEffect(() => {
    if (!session) return;
    let active = true;
    automationsApi.get(automationId).then(({ flow }) => {
      if (!active) return;
      setFlow(flow); setGraph(flow.draft); setName(flow.name); setDescription(flow.description);
    }).catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Could not load workflow."); });
    void Promise.allSettled([voiceApi.agentSummaries(), voiceApi.phoneNumbers(), voiceApi.campaigns(), whatsappApi.listTemplates(), whatsappApi.getStatus(), whatsappApi.listContactGroups()]).then(([agentResult, numberResult, campaignResult, templateResult, waStatusResult, waGroupsResult]) => {
      if (!active) return;
      if (agentResult.status === "fulfilled") setAgents(agentResult.value.agents);
      if (numberResult.status === "fulfilled") setNumbers(numberResult.value.numbers);
      if (campaignResult.status === "fulfilled") setCampaigns(campaignResult.value.campaigns);
      if (templateResult.status === "fulfilled" && templateResult.value.ok) setWhatsAppTemplates(templateResult.value.templates);
      if (waStatusResult.status === "fulfilled" && waStatusResult.value.accounts) setWhatsAppAccounts(waStatusResult.value.accounts);
      if (waGroupsResult.status === "fulfilled" && waGroupsResult.value.ok) setWhatsAppGroups(waGroupsResult.value.groups);
      if (agentResult.status === "rejected" || numberResult.status === "rejected") {
        setNotice("Some agent or phone number options could not be loaded. Refresh before configuring a call step.");
      }
    });
    return () => { active = false; };
  }, [automationId, session]);

  useEffect(() => {
    if (!graph || !flow) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void automationsApi.validate(flow._id, graph).then(({ issues }) => { if (active) setIssues(issues); }).catch(() => undefined);
    }, 400);
    return () => { active = false; window.clearTimeout(timer); };
  }, [graph, flow]);

  useEffect(() => {
    if (tab !== "runs" || !flow) return;
    let active = true;
    const refresh = () => void automationsApi.runs(flow._id).then(({ runs }) => { if (active) setRuns(runs); }).catch(() => undefined);
    refresh();
    const timer = window.setInterval(refresh, 7000);
    return () => { active = false; window.clearInterval(timer); };
  }, [tab, flow]);

  useEffect(() => {
    if (tab !== "settings" || !flow) return;
    let active = true;
    void automationsApi.versions(flow._id).then(({ versions }) => { if (active) setVersions(versions); }).catch(() => undefined);
    return () => { active = false; };
  }, [tab, flow]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const commit = useCallback((next: FlowGraph) => {
    const previous = graphRef.current;
    if (previous) setUndo((items) => [...items.slice(-29), previous]);
    setRedo([]); setGraph(next); setDirty(true); setNotice("");
  }, []);

  function patchNode(id: string, patch: Partial<FlowNode>) {
    if (!graph) return;
    commit({ ...graph, nodes: graph.nodes.map((node) => node.id === id ? { ...node, ...patch } : node) });
  }
  function patchConfig(id: string, key: string, value: string) {
    const target = graph?.nodes.find((node) => node.id === id);
    if (target) patchNode(id, { config: { ...target.config, [key]: value } });
  }
  function addNode(type: BlockType, position?: { x: number; y: number }) {
    if (!graph) return;
    if (type === "trigger" && graph.nodes.some((node) => node.type === "trigger")) { setNotice("This workflow already has a start trigger."); return; }
    const id = crypto.randomUUID();
    const block = palette.find((item) => item.type === type)!;
    const maxX = Math.max(0, ...graph.nodes.map((node) => node.x));
    const next: FlowNode = {
      id,
      type,
      title: block.name,
      x: Math.max(0, Math.min(position?.x ?? maxX + 300, 9500)),
      y: Math.max(0, Math.min(position?.y ?? 180 + (graph.nodes.length % 4) * 145, 9500)),
      config: type === "wait"
        ? { minutes: "60", waitMode: "duration" }
        : type === "trigger"
          ? { event: "manual" }
          : type === "call"
            ? { agentId: "auto", phoneNumberId: "auto", maxRetries: "0", retryDelayMinutes: "15" }
            : type === "payment"
              ? { amount: "999", currency: "INR", sendWhatsApp: "true", description: "Order payment for {{name}}" }
              : type === "case"
                ? { subject: "Support request for {{name}}", category: "Support", priority: "high", notifyCustomer: "true" }
                : {},
    };
    commit({ ...graph, nodes: [...graph.nodes, next] }); setSelectedId(id); setInspectorOpen(true); setTab("builder");
  }
  function connect(target: string) {
    if (!graph || !connecting) return;
    if (connecting.source === target) { setConnecting(null); return; }
    const edges = graph.edges.filter((edge) => !(edge.source === connecting.source && edge.sourceHandle === connecting.handle));
    edges.push({ id: crypto.randomUUID(), source: connecting.source, target, sourceHandle: connecting.handle });
    commit({ ...graph, edges }); setConnecting(null);
  }
  function deleteSelected() {
    if (!graph || !selectedId) return;
    commit({ ...graph, nodes: graph.nodes.filter((node) => node.id !== selectedId), edges: graph.edges.filter((edge) => edge.source !== selectedId && edge.target !== selectedId) });
    setSelectedId("");
  }
  function undoGraph() { if (!graph || !undo.length) return; const previous = undo[undo.length - 1]; setRedo((items) => [...items, graph]); setUndo((items) => items.slice(0, -1)); setGraph(previous); setDirty(true); }
  function redoGraph() { if (!graph || !redo.length) return; const next = redo[redo.length - 1]; setUndo((items) => [...items, graph]); setRedo((items) => items.slice(0, -1)); setGraph(next); setDirty(true); }
  function tidy() {
    if (!graph) return;
    const levels = new Map<string, number>();
    const trigger = graph.nodes.find((node) => node.type === "trigger");
    if (trigger) { levels.set(trigger.id, 0); const queue = [trigger.id]; while (queue.length) { const source = queue.shift()!; for (const edge of graph.edges.filter((item) => item.source === source)) if (!levels.has(edge.target)) { levels.set(edge.target, (levels.get(source) ?? 0) + 1); queue.push(edge.target); } } }
    const rows = new Map<number, number>();
    const tidied: FlowGraph = {
      ...graph,
      nodes: graph.nodes.map((node) => {
        const level = levels.get(node.id) ?? 0;
        const row = rows.get(level) ?? 0;
        rows.set(level, row + 1);
        return { ...node, x: 40 + level * 290, y: 60 + row * 175 };
      }),
    };
    commit(tidied);
    window.requestAnimationFrame(() => fitToView(tidied));
  }
  function autoConfigureGraph() {
    if (!graph) return;
    const liveAgent = agents.find((a) => a.status === "Live") || agents[0];
    const readyOutbound = numbers.find((n) => n.status === "Ready" && ["Outbound", "Both"].includes(n.direction)) || numbers[0];
    const readyInbound = numbers.find((n) => n.status === "Ready" && ["Inbound", "Both"].includes(n.direction)) || readyOutbound;
    const primaryWa = whatsAppAccounts.find((a) => a.isPrimary) || whatsAppAccounts[0];
    const defaultTmpl = whatsAppTemplates[0]?.name || "appointment_confirmation_v1";

    const nextNodes = graph.nodes.map((node) => {
      if (node.type === "trigger") {
        return {
          ...node,
          config: {
            ...node.config,
            event: node.config.event || "manual",
            consentConfirmed: "true",
            ...(node.config.event === "contact_added" && !node.config.campaignId ? { campaignId: "all" } : {}),
            ...(node.config.event === "missed_call" && !node.config.phoneNumberId && readyInbound ? { phoneNumberId: readyInbound._id } : {}),
            ...(node.config.event === "call_completed" ? {
              callDirection: node.config.callDirection || "all",
              agentId: node.config.agentId || "all",
              phoneNumberId: node.config.phoneNumberId || "all",
              campaignId: node.config.campaignId || "all",
            } : {}),
            ...(node.config.event === "booking_confirmed" ? {
              agentId: node.config.agentId || "all",
            } : {}),
          },
        };
      }
if (node.type === "call") {
  return {
    ...node,
    config: {
      ...node.config,
      agentId: node.config.agentId || liveAgent?._id || "auto",
      phoneNumberId: node.config.phoneNumberId || readyOutbound?._id || "auto",
      windowStart: node.config.windowStart || "09:00",
      windowEnd: node.config.windowEnd || "20:00",
      timezone: node.config.timezone || "Asia/Kolkata",
    },
  };
}
if (node.type === "whatsapp") {
  return {
    ...node,
    config: {
      ...node.config,
      messageMode: node.config.messageMode || "template",
      templateName: node.config.templateName || defaultTmpl,
      language: node.config.language || "en",
      bodyVariables: node.config.bodyVariables || "{{name}}, {{phone}}",
      ...(primaryWa && !node.config.senderPhoneNumberId ? { senderPhoneNumberId: primaryWa.accountId } : {}),
    },
  };
}
if (node.type === "decision") {
  return {
    ...node,
    config: {
      ...node.config,
      decisionType: node.config.decisionType || "agentic",
    },
  };
}
if (node.type === "condition") {
  return {
    ...node,
    config: {
      ...node.config,
      conditionType: node.config.conditionType || "outcome",
      value: node.config.value || "qualified",
    },
  };
}
if (node.type === "wait") {
  return {
    ...node,
    config: {
      ...node.config,
      minutes: node.config.minutes || "30",
    },
  };
}
if (node.type === "payment") {
  return {
    ...node,
    config: {
      ...node.config,
      amount: node.config.amount || "999",
      currency: node.config.currency || "INR",
      description: node.config.description || "Order payment for {{name}}",
      sendWhatsApp: node.config.sendWhatsApp || "true",
      senderPhoneNumberId: node.config.senderPhoneNumberId || primaryWa?.accountId || "auto",
    },
  };
}
if (node.type === "crm") {
  return {
    ...node,
    config: {
      ...node.config,
      crmStage: node.config.crmStage || "Qualified",
      crmTag: node.config.crmTag || "AI-Qualified",
    },
  };
}
if (node.type === "case") {
  return {
    ...node,
    config: {
      ...node.config,
      subject: node.config.subject || "Support request for {{name}}",
      category: node.config.category || "Support",
      priority: node.config.priority || "high",
      notifyCustomer: node.config.notifyCustomer || "true",
    },
  };
}
if (node.type === "calendar") {
  return {
    ...node,
    config: {
      ...node.config,
      calendarTitle: node.config.calendarTitle || "AI Consultation Call",
      durationMinutes: node.config.durationMinutes || "30",
    },
  };
}
if (node.type === "sms") {
  return {
    ...node,
    config: {
      ...node.config,
      messageText: node.config.messageText || "Hi {{name}}, thank you for connecting with us! Our AI specialist has logged your request.",
    },
  };
}
if (node.type === "end") {
  return {
    ...node,
    config: {
      ...node.config,
      outcome: node.config.outcome || "Completed",
    },
  };
}
return node;
    });

commit({ ...graph, nodes: nextNodes });
setNotice("⚡ All steps auto-configured with your workspace agents, numbers, and WhatsApp templates!");
  }
async function generateWithAi(customPrompt?: string) {
  const promptToRun = (customPrompt ?? aiPrompt).trim();
  if (!promptToRun || promptToRun.length < 10) {
    setError("Describe your workflow goal in at least 10 characters.");

    return;
  }
  setBusy(true); setError("");
  try {
    const { draft, issues: nextIssues } = await automationsApi.generate(promptToRun);
    commit(draft.graph);
    setName(draft.name || name);
    setDescription(draft.description || description);
    setIssues(nextIssues);
    setShowAiCopilot(false);
    setNotice("✨ AI Agentic Architect built and wired your workflow! Click Save or Publish when ready.");
  } catch (cause) {
    setError(cause instanceof Error ? cause.message : "Could not generate workflow.");
  } finally {
    setBusy(false);
  }
}

const keydownHandlerRef = useRef<(event: KeyboardEvent) => void>(() => {});
useEffect(() => {
  keydownHandlerRef.current = (event: KeyboardEvent) => {
    const input = event.target instanceof HTMLElement && Boolean(event.target.closest("input,textarea,select,[contenteditable]"));
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") { event.preventDefault(); void save(); }
    if (input) return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") { event.preventDefault(); undoGraph(); }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "y") { event.preventDefault(); redoGraph(); }
    if (event.key === "Escape") setConnecting(null);
    if (event.key === "Delete" || event.key === "Backspace") deleteSelected();
  };
});

useEffect(() => {
  const handler = (event: KeyboardEvent) => keydownHandlerRef.current(event);
  window.addEventListener("keydown", handler);
  return () => window.removeEventListener("keydown", handler);
}, []);

useEffect(() => {
  const onMove = (event: PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    if (drag.kind === "pan") setPan({ x: drag.originX + event.clientX - drag.startX, y: drag.originY + event.clientY - drag.startY });
    else setGraph((current) => current ? { ...current, nodes: current.nodes.map((node) => node.id === drag.nodeId ? { ...node, x: Math.max(0, Math.round(drag.originX + (event.clientX - drag.startX) / zoom)), y: Math.max(0, Math.round(drag.originY + (event.clientY - drag.startY) / zoom)) } : node) } : current);
  };
  const onUp = () => { const drag = dragRef.current; if (drag?.kind === "node" && graphRef.current && JSON.stringify(drag.before) !== JSON.stringify(graphRef.current)) { setUndo((items) => [...items.slice(-29), drag.before]); setRedo([]); setDirty(true); } dragRef.current = null; };
  window.addEventListener("pointermove", onMove); window.addEventListener("pointerup", onUp);
  return () => { window.removeEventListener("pointermove", onMove); window.removeEventListener("pointerup", onUp); };
}, [zoom]);

  async function save() {
    if (!flow || !graph || busy) return false;
    setBusy(true); setError("");
    try {
      const snapshot = JSON.stringify({ name, description, graph });
      const result = await automationsApi.save(flow._id, { name, description, graph, revision: flow.revision });
      setFlow(result.flow);
      if (snapshot === JSON.stringify({ name, description, graph: graphRef.current })) setDirty(false);
      setNotice("Draft saved."); return true;
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save workflow."); return false; }
    finally { setBusy(false); }
  }
  async function publish() {
    if (!flow || busy) return;
    const saved = dirty ? await save() : true;
    if (!saved) return;
    setBusy(true); setError("");
    try { const { flow: next } = await automationsApi.publish(flow._id); setFlow(next); setIssues([]); setNotice(`Version ${next.publishedVersion} is live.`); }
    catch (cause) { const issueError = cause as Error & { issues?: FlowIssue[] }; if (issueError.issues) { setIssues(issueError.issues); setShowChecks(true); setSelectedId(""); setTab("builder"); } setError(issueError.message); }
    finally { setBusy(false); }
  }
  async function test() {
    if (!flow || busy) return;
    const saved = dirty ? await save() : true;
    if (!saved) return;
    setBusy(true); setError("");
    try { const result = await automationsApi.test(flow._id, testOutcome); setTestSteps(result.steps); setNotice("Dry run completed. No calls or messages were sent."); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Dry run failed."); }
    finally { setBusy(false); }
  }
  async function toggleStatus() {
    if (!flow) return;
    setBusy(true); setError("");
    try { const result = await automationsApi.setStatus(flow._id, flow.status === "live" ? "paused" : "live"); setFlow(result.flow); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not update status."); }
    finally { setBusy(false); }
  }
  async function startRun() {
    if (!flow) return;
    setBusy(true); setError("");
    const pending = pendingRunRef.current?.phone === phone ? pendingRunRef.current : { phone, eventId: crypto.randomUUID() };
    pendingRunRef.current = pending;
    try { await automationsApi.start(flow._id, phone, contactName, pending.eventId); pendingRunRef.current = null; setConsentConfirmed(false); setNotice("Run started. Watch its progress below."); const result = await automationsApi.runs(flow._id); setRuns(result.runs); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not start run."); }
    finally { setBusy(false); }
  }
  async function startBulkRun() {
    if (!flow || busy) return;
    setBusy(true); setError("");
    try {
      const payload = bulkMode === "group"
        ? { groupId: bulkGroupId, consentConfirmed: true as const }
        : { rawText: bulkRawText, consentConfirmed: true as const };
      const res = await automationsApi.startBulk(flow._id, payload);
      setBulkConsent(false);
      if (bulkMode === "paste") setBulkRawText("");
      setNotice(`Bulk run queued: ${res.queued} contact${res.queued === 1 ? "" : "s"} started${res.skippedDuplicates ? ` · ${res.skippedDuplicates} duplicates skipped` : ""}${res.skippedDnc ? ` · ${res.skippedDnc} DNC skipped` : ""}${res.skippedInvalid ? ` · ${res.skippedInvalid} invalid` : ""}.`);
      const result = await automationsApi.runs(flow._id);
      setRuns(result.runs);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not start bulk run.");
    } finally {
      setBusy(false);
    }
  }
  async function cancelRun(runId: string) {
    if (!flow || busy) return;
    setBusy(true); setError("");
    try {
      await automationsApi.cancelRun(flow._id, runId);
      setRuns((items) => items.map((item) => item._id === runId ? { ...item, status: "cancelled" } : item));
      setNotice("Run cancelled. No further workflow steps will run.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not cancel the run."); }
    finally { setBusy(false); }
  }
  async function restore(version: number) {
    if (!flow || !window.confirm(`Restore version ${version} as a new published version? Unsaved draft changes will be replaced.`)) return;
    setBusy(true); setError("");
    try {
      const result = await automationsApi.restore(flow._id, version);
      setFlow(result.flow); setGraph(result.flow.draft); setName(result.flow.name); setDescription(result.flow.description);
      setDirty(false); setUndo([]); setRedo([]); setSelectedId("");
      setNotice(`Version ${version} restored as v${result.flow.publishedVersion}.`);
      const history = await automationsApi.versions(flow._id); setVersions(history.versions);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not restore version."); }
    finally { setBusy(false); }
  }
  async function removeFlow() {
    if (!flow || !window.confirm(`Delete “${flow.name}”? This cannot be undone.`)) return;
    setBusy(true); setError("");
    try { await automationsApi.remove(flow._id); router.push("/dashboard/automations"); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not delete workflow."); setBusy(false); }
  }

async function rotateWebhookSecret() {
  if (!flow || busy || !window.confirm("Rotate this workflow's webhook secret? Existing external webhook callers will need the new URL.")) return;
  setBusy(true); setError("");
  try {
    const { flow: next } = await automationsApi.rotateWebhookSecret(flow._id);
    setFlow(next);
    setNotice("Webhook secret rotated. Copy the updated URL.");
  } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not rotate webhook secret."); }
  finally { setBusy(false); }
}
function getWebhookUrl() {
  if (!flow) return "";
  const base = API_URL || (typeof window !== "undefined" ? window.location.origin : "");
  return `${base}/api/voice/automations/webhooks/${flow._id}?secret=${encodeURIComponent(flow.webhookSecret || "")}`;
}
async function copyWebhookUrl() {
  const url = getWebhookUrl();
  if (!url) return;
  try {
    await navigator.clipboard.writeText(url);
    setNotice("Webhook URL copied to clipboard.");
  } catch {
    setNotice("Select and copy the Webhook URL from the box.");
  }
}
  const selected = graph?.nodes.find((node) => node.id === selectedId);
  const selectedWaTemplate = useMemo(
    () => (selected?.type === "whatsapp" ? whatsAppTemplates.find((t) => t.name === selected.config.templateName) : undefined),
    [selected, whatsAppTemplates],
  );
  async function uploadNodeMediaFile(file: File | undefined, mode: "header" | { cardIndex: number }) {
    if (!file || !selected) return;
    try {
      setNotice("Uploading WhatsApp media asset...");
      const phoneId = selected.config.senderPhoneNumberId && selected.config.senderPhoneNumberId !== "auto"
        ? selected.config.senderPhoneNumberId
        : undefined;
      const uploaded = await whatsappApi.uploadTemplateHeaderSample(file, phoneId);
      const url = uploaded.mediaUrl || "";
      if (!url) {
        setError("Uploaded sample handle, but no public media URL was returned. Paste a public HTTPS image URL directly.");
        return;
      }
      if (mode === "header") {
        patchConfig(selected.id, "headerMediaUrl", url);
      } else {
        const expectedCount = selectedWaTemplate?.carouselCards?.length || 1;
        const lines = String(selected.config.carouselMediaUrls || "")
          .split(/\n+/)
          .map((s) => s.trim());
        while (lines.length < expectedCount) lines.push("");
        lines[mode.cardIndex] = url;
        patchConfig(selected.id, "carouselMediaUrls", lines.join("\n"));
      }
      setNotice("Uploaded media URL added.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload media asset.");
    }
  }
  const role = session?.organization?.role;
  const isReadOnly = role === "viewer";
  const isAdmin = role === "owner" || role === "admin";
  const canPublish = !isReadOnly;
  const canRun = !isReadOnly;
  const issueMap = useMemo(() => new Map(issues.map((item) => [item.nodeId, (issues.filter((entry) => entry.nodeId === item.nodeId)).length])), [issues]);
  if (!session) return <main className="automation-loading">Loading workflow…</main>;
  if (!canRun) return <main className="automation-loading"><div className="flex flex-col items-center gap-3 text-center"><p>Workflow editing is available to workspace owners, admins, and members.</p><Link className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#e4e4e7] bg-white px-4 text-xs font-semibold text-[#171717] no-underline shadow-2xs transition hover:bg-[#f4f4f5]" href="/dashboard/automations">← Back to workflows</Link></div></main>;
  return <main className={`automation-layout dashboard-home-theme ${showSidebar ? "automation-sidebar-open" : ""} ${isFullscreen ? "automation-is-fullscreen" : ""}`}>
    <DashboardSidebar activeLabel="Automation Workflow" userInitials={initials(session.name)} userName={session.name} userEmail={session.email} onLogout={() => void logoutSession().then(() => router.replace("/login"))} showUserSidebar={showSidebar} setShowUserSidebar={setShowSidebar} hidden={isFullscreen} />
    <section className={`automation-builder-shell ${isFullscreen ? "automation-fullscreen-shell" : ""}`}>{!isFullscreen && <DashboardPageHeader workspaceBarOnly />}
      {!flow || !graph ? <div className="automation-loading">{error || "Loading canvas…"}</div> : <>
        <div className="automation-builder-top">
          <div className="automation-builder-identity">
            <Link href="/dashboard/automations" className="automation-crumb-link">Workflows</Link>
            <span className="automation-divider">›</span>
            <input aria-label="Workflow name" value={name} onChange={(event) => { setName(event.target.value); setDirty(true); }} />
            <span className={`automation-status automation-status-${flow.status}`}>{flow.status}</span>
            <small>{dirty ? "Unsaved changes" : `Saved · v${flow.revision}`}</small>
          </div>
          <div className="automation-builder-actions">
            <button type="button" className={`automation-top-ghost ${showAiCopilot ? "active" : ""}`} onClick={() => setShowAiCopilot(!showAiCopilot)}>✦ AI Architect</button>
            <button type="button" className="automation-top-ghost" onClick={autoConfigureGraph} title="Automatically assign your live Voice Agent, Phone Number, and WhatsApp Template across all steps">⚡ Auto-Fill</button>
            <button type="button" className={`automation-top-ghost ${tab === "settings" ? "active" : ""}`} onClick={() => setTab(tab === "settings" ? "builder" : "settings")}>⚙ Settings</button>
            <button type="button" className={`automation-top-ghost ${tab === "runs" ? "active" : ""}`} onClick={() => setTab(tab === "runs" ? "builder" : "runs")}>☰ Runs</button>
            {tab !== "builder" && <button type="button" className="automation-top-ghost active" onClick={() => setTab("builder")}>▦ Canvas</button>}
            <button type="button" className={`automation-top-check ${issues.length ? "has-issues" : "is-ready"}`} onClick={() => { setTab("builder"); setSelectedId(""); setShowChecks((prev) => { const next = !prev; setInspectorOpen(next); return next; }); }}>{issues.length ? `△ ${issues.length} to check` : "✓ Ready"}</button>
            <button type="button" className="automation-save-btn" disabled={busy || !dirty} onClick={() => void save()}>Save draft</button>
            {canPublish && <button type="button" className="automation-primary" disabled={busy} onClick={() => void publish()}>{busy ? "Working…" : `Publish v${flow.publishedVersion + 1}`}</button>}
          </div>
        </div>
        {showAiCopilot && (
          <div className="automation-ai-bar">
            <div className="automation-ai-prompt-row">
              <span className="automation-ai-badge">✨ AI Architect</span>
              <input
                type="text"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="Describe any goal: e.g. When a lead messages on WhatsApp, qualify via AI Voice Call, book calendar & sync CRM..."
              />
              <button type="button" disabled={busy} onClick={() => void generateWithAi()} className="automation-primary">
                {busy ? "Building…" : "Generate Flow"}
              </button>
            </div>
            <div className="automation-ai-blueprints">
              <small>Blueprints:</small>
              <button type="button" disabled={busy} onClick={() => void generateWithAi("When a lead messages on WhatsApp, send welcome WhatsApp template, place an AI Voice Qualification Call, route interested leads to Calendar Booking and CRM Sync, and follow up callbacks after 60 minutes.")}>🤖 Omnichannel Qualifier</button>
              <button type="button" disabled={busy} onClick={() => void generateWithAi("When a missed inbound call occurs, immediately send a WhatsApp message, wait 15 minutes, place an AI callback, and if interested book on calendar and sync to CRM.")}>📞 Missed Call Recovery</button>
              <button type="button" disabled={busy} onClick={() => void generateWithAi("When a campaign lead is imported, place an AI Voice Call, use AI Agentic Router to qualify, book appointment on calendar, tag VIP in CRM, and send WhatsApp confirmation.")}>🚀 Outbound Sales Autopilot</button>
              <button type="button" disabled={busy} onClick={() => void generateWithAi("When an inbound WhatsApp message arrives, book an appointment on Google Calendar/Calendly, sync the lead to CRM & Google Sheets, create a ₹999 Razorpay payment link and send it via WhatsApp, and notify Slack.")}>💳 Payment + Calendar + CRM</button>
              <button type="button" disabled={busy} onClick={() => void generateWithAi("When a support case is opened, send WhatsApp acknowledgement with {{caseNumber}}, wait 30 minutes for case resolution SLA, check if case status is resolved, if yes send CSAT WhatsApp feedback, if no alert Slack for SLA breach and place an AI follow-up call.")}>🎫 Support Case SLA</button>
            </div>
          </div>
        )}
      {error && <div className="automation-alert" role="alert">{error}</div>}{notice && <div className="automation-success" role="status">{notice}</div>}
      {tab === "builder" ? <div className={`automation-workspace automation-canvas-full ${inspectorOpen ? "inspector-open" : "inspector-hidden"}`}>
        <div className="automation-canvas-wrap">
          {libraryOpen ? (
            <aside className="automation-floating-blocks">
              <div className="automation-panel-title">
                <span>BLOCKS</span>
                <button type="button" className="automation-panel-arrow" onClick={() => setLibraryOpen(false)} aria-label="Hide blocks" title="Hide Blocks">◀</button>
              </div>
              <div className="automation-floating-blocks-list">
                {palette.map((block) => (
                  <button key={block.type} type="button" draggable className={`automation-library-item automation-type-${block.type}`} onDragStart={(event) => event.dataTransfer.setData("application/vozon-block", block.type)} onClick={() => addNode(block.type)} title={block.detail}>
                    <span className="automation-lib-icon">{block.icon}</span>
                    <span className="automation-lib-name">{block.name}</span>
                  </button>
                ))}
              </div>
            </aside>
          ) : (
            <button type="button" className="automation-floating-pill automation-blocks-reopen" onClick={() => setLibraryOpen(true)} aria-label="Show blocks">
              <span>BLOCKS</span>
              <span>▶</span>
            </button>
          )}

          <div className={`automation-canvas-toolbar ${inspectorOpen ? "shifted" : ""}`}>
            <button type="button" disabled={!undo.length} onClick={undoGraph} title="Undo">↶</button>
            <button type="button" disabled={!redo.length} onClick={redoGraph} title="Redo">↷</button>
            <span className="automation-toolbar-sep" />
            <button type="button" onClick={tidy}>🧹 Tidy up</button>
            <button type="button" onClick={() => fitToView()} title={`Center & Fit (${Math.round(zoom * 100)}%)`}>Fit</button>
            {isFullscreen && <button type="button" className="automation-exit-fs-btn" onClick={toggleFullscreen}>✕ Exit Fullscreen</button>}
          </div>

          <div ref={canvasRef} className={`automation-canvas ${dragRef.current?.kind === "pan" ? "panning" : ""}`} onDragOver={(event) => { if (event.dataTransfer.types.includes("application/vozon-block")) event.preventDefault(); }} onDrop={(event) => { const type = event.dataTransfer.getData("application/vozon-block") as BlockType; if (!palette.some((item) => item.type === type)) return; event.preventDefault(); const rect = canvasRef.current?.getBoundingClientRect(); if (rect) addNode(type, { x: Math.round((event.clientX - rect.left - pan.x) / zoom), y: Math.round((event.clientY - rect.top - pan.y) / zoom) }); }} onPointerDown={(event) => { if (event.target === event.currentTarget || (event.target instanceof Element && event.target.closest(".automation-canvas-surface"))) { dragRef.current = { kind: "pan", startX: event.clientX, startY: event.clientY, originX: pan.x, originY: pan.y }; setSelectedId(""); setInspectorOpen(false); } }}>
            <div className="automation-canvas-surface" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}>
              <svg className="automation-edges" width="10000" height="10000" aria-hidden="true"><defs><marker id="automation-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M1 1 L6 3.5 L1 6" fill="none" stroke="#2563eb" strokeWidth="1.5" /></marker><marker id="automation-arrow-good" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M1 1 L6 3.5 L1 6" fill="none" stroke="#10b981" strokeWidth="1.5" /></marker><marker id="automation-arrow-bad" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M1 1 L6 3.5 L1 6" fill="none" stroke="#ef4444" strokeWidth="1.5" /></marker></defs>{graph.edges.map((edge) => { const from = graph.nodes.find((node) => node.id === edge.source); const to = graph.nodes.find((node) => node.id === edge.target); if (!from || !to) return null; const ports = branches(from.type); const index = ports.indexOf(edge.sourceHandle); const sy = from.y + 74 + Math.max(0, index) * 26; const ty = to.y + 64; const sx = from.x + nodeWidth; const tx = to.x; const dx = Math.max(55, Math.abs(tx - sx) / 2); const tone = edge.sourceHandle === "yes" || edge.sourceHandle === "interested" || from.type === "whatsapp" || from.type === "payment" ? "good" : edge.sourceHandle === "no" || edge.sourceHandle === "failed" || edge.sourceHandle === "not_interested" ? "bad" : "neutral"; return <g key={edge.id} className={`automation-edge automation-edge-${tone}`}><path d={`M${sx} ${sy} C${sx + dx} ${sy},${tx - dx} ${ty},${tx} ${ty}`} markerEnd={tone === "good" ? "url(#automation-arrow-good)" : tone === "bad" ? "url(#automation-arrow-bad)" : "url(#automation-arrow)"} /><text x={(sx + tx) / 2} y={(sy + ty) / 2 - 7}>{edge.sourceHandle !== "default" ? branchLabel(edge.sourceHandle) : ""}</text></g>; })}</svg>
              {graph.nodes.map((node) => <div key={node.id} className={`automation-node automation-type-${node.type} ${selectedId === node.id ? "selected" : ""} ${issueMap.has(node.id) ? "has-issue" : ""}`} style={{ left: node.x, top: node.y, width: nodeWidth }} onPointerDown={(event) => event.stopPropagation()} onClick={() => { setSelectedId(node.id); setInspectorOpen(true); if (connecting && connecting.source !== node.id) connect(node.id); }}><button className="automation-input-port" title={connecting ? "Connect here" : "Input"} onClick={(event) => { event.stopPropagation(); if (connecting) connect(node.id); }} aria-label={`Connect to ${node.title}`} /><div className="automation-node-head" onPointerDown={(event) => { if (event.button !== 0) return; event.preventDefault(); dragRef.current = { kind: "node", nodeId: node.id, startX: event.clientX, startY: event.clientY, originX: node.x, originY: node.y, before: graph }; setSelectedId(node.id); setInspectorOpen(true); }}><span className="automation-node-icon">{palette.find((item) => item.type === node.type)?.icon}</span><strong title={node.title}>{node.type === "trigger" ? "START WHEN" : node.title}</strong><small>{issueMap.has(node.id) ? `${issueMap.get(node.id)} !` : ""}</small></div><div className="automation-node-body">{node.type === "trigger" ? ({ manual: "Manual / API event", webhook: "External Webhook (Zapier / API)", contact_added: "Campaign lead imported", missed_call: "Missed inbound call", whatsapp_inbound: "WhatsApp message received", whatsapp_form_submitted: "WhatsApp form submitted", case_created: "Support case opened", case_resolved: "Support case resolved" }[node.config.event] || "Choose a start event") : node.type === "call" ? `${node.config.agentId === "auto" ? "Auto-Select Live Agent" : agents.find((item) => item._id === node.config.agentId)?.name || "Auto-Select Live Agent"}${Number(node.config.maxRetries || 0) > 0 ? ` · ${node.config.maxRetries}x retry` : ""}` : node.type === "whatsapp" ? (node.config.messageMode === "ai_dynamic" ? "AI Dynamic WhatsApp" : node.config.templateName || "Choose a template") : node.type === "wait" ? (node.config.waitMode === "whatsapp_reply" ? `Wait for reply (max ${node.config.minutes || "?"}m)` : node.config.waitMode === "payment_paid" ? `Wait for payment (max ${node.config.minutes || "?"}m)` : node.config.waitMode === "case_resolved" ? `Wait for case SLA (${node.config.minutes || "?"}m)` : `${node.config.minutes || "?"} min delay`) : node.type === "decision" ? (node.config.decisionType === "agentic" ? "AI Agentic Router (LLM)" : node.config.decisionType === "whatsapp" ? "WhatsApp sentiment" : "Call outcome") : node.type === "condition" ? ({ outcome: `Call outcome = ${node.config.value || "?"}`, whatsapp_status: `WhatsApp status = ${node.config.value || "?"}`, whatsapp_reply_contains: `Reply has "${node.config.value || "?"}"`, whatsapp_reply_equals: `Reply == "${node.config.value || "?"}"`, has_replied: "Customer replied", payment_paid: "Razorpay payment paid", case_status: `Case status = ${node.config.value || "?"}`, case_priority: `Case priority = ${node.config.value || "?"}`, contact_tag: `Tag = ${node.config.value || "?"}` }[node.config.conditionType || "outcome"] || `Outcome = ${node.config.value || "?"}`) : node.type === "payment" ? `Razorpay ${node.config.currency || "INR"} ${node.config.amount || "999"}` : node.type === "crm" ? `Stage: ${node.config.crmStage || "Qualified"}` : node.type === "case" ? `Open Case (${(node.config.priority || "medium").toUpperCase()} · ${node.config.category || "Support"})` : node.type === "calendar" ? `${node.config.calendarTitle || "AI Consultation"} (${node.config.durationMinutes || "30"}m)` : node.type === "sms" ? (node.config.messageText ? node.config.messageText.slice(0, 28) + "…" : "Slack / Instant Alert") : node.type === "end" ? node.config.outcome || "Journey complete" : "Configure this step"}</div><div className="automation-node-ports">{branches(node.type).map((branch) => <button key={branch} title={`Connect ${branchLabel(branch)} branch`} className={`automation-port-${branch} ${connecting?.source === node.id && connecting.handle === branch ? "connecting" : ""}`} onClick={(event) => { event.stopPropagation(); setConnecting({ source: node.id, handle: branch }); setSelectedId(node.id); }}>{branchLabel(branch)}<span className="automation-output-port" /></button>)}</div></div>)}
            </div>
            {connecting && <div className="automation-connect-hint">Select a target step for “{branchLabel(connecting.handle)}” <button onClick={() => setConnecting(null)}>Cancel</button></div>}
            <div className={`automation-minimap ${inspectorOpen ? "shifted" : ""}`} aria-label="Workflow minimap">{graph.nodes.map((node) => <span key={node.id} className={`automation-type-${node.type}`} style={{ left: `${Math.min(88, Math.max(4, node.x / 22))}%`, top: `${Math.min(82, Math.max(8, node.y / 12))}%` }} />)}</div>
            <div className={`automation-zoom-vertical ${inspectorOpen ? "shifted" : ""}`}>
              <button type="button" aria-label="Zoom in" title="Zoom in" onClick={() => setZoom((value) => Math.min(1.4, +(value + .1).toFixed(2)))}>+</button>
              <button type="button" aria-label="Zoom out" title="Zoom out" onClick={() => setZoom((value) => Math.max(.35, +(value - .1).toFixed(2)))}>−</button>
              <button type="button" className={isFullscreen ? "active" : ""} aria-label={isFullscreen ? "Exit fullscreen" : "Expand fullscreen"} title={isFullscreen ? "Exit fullscreen (Esc)" : "Expand workflow fullscreen"} onClick={toggleFullscreen}>{isFullscreen ? "⤢" : "⛶"}</button>
            </div>
          </div>

          {inspectorOpen && <aside className="automation-inspector automation-floating-inspector"><div className="automation-panel-title"><span>{selected ? "STEP SETTINGS" : showChecks ? "PUBLISH CHECKS" : "WORKFLOW"}</span><button type="button" className="automation-panel-arrow" onClick={() => setInspectorOpen(false)} aria-label="Hide step settings" title="Close">×</button></div>{selected ? <><div className={`automation-inspector-hero automation-type-${selected.type}`}><div className="automation-inspector-icon">{palette.find((item) => item.type === selected.type)?.icon}</div><div><span className="automation-node-kicker">{blockTag(selected.type)}</span><p className="automation-inspector-hero-sub">{palette.find((item) => item.type === selected.type)?.detail}</p></div></div><label className="automation-field">Step name<input value={selected.title} onChange={(event) => patchNode(selected.id, { title: event.target.value })} /></label>
            {selected.type === "trigger" && <><label className="automation-field">Start event<select value={selected.config.event || "manual"} onChange={(event) => patchConfig(selected.id, "event", event.target.value)}><option value="manual">Manual / API event</option><option value="webhook">External Webhook (Zapier / Meta / Site)</option><option value="booking_confirmed">Service / Appointment Booked</option><option value="call_completed">Call completed (Inbound / Outbound / Campaign)</option><option value="contact_added">Campaign lead imported</option><option value="missed_call">Missed inbound call</option><option value="whatsapp_inbound">WhatsApp message received</option><option value="whatsapp_form_submitted">WhatsApp form submitted</option><option value="case_created">Support case opened</option><option value="case_resolved">Support case resolved</option></select></label>
              {selected.config.event === "webhook" && <>
                <label className="automation-field">Inbound Webhook URL (POST)
                  <input readOnly value={getWebhookUrl()} onFocus={(event) => event.currentTarget.select()} />
                </label>
                <div className="automation-field-row">
                  <button type="button" className="automation-secondary" onClick={() => void copyWebhookUrl()}>Copy URL</button>
                  <button type="button" className="automation-secondary" disabled={busy} onClick={() => void rotateWebhookSecret()}>Rotate Secret</button>
                </div>
                <label className="automation-field">Payload keyword filter (optional)<input value={selected.config.keyword || ""} onChange={(event) => patchConfig(selected.id, "keyword", event.target.value)} placeholder="e.g. pricing or meta_lead (optional)" /></label>
                <label className="automation-consent"><input type="checkbox" checked={selected.config.consentConfirmed === "true"} onChange={(event) => patchConfig(selected.id, "consentConfirmed", String(event.target.checked))} /> I confirm contacts submitted via this webhook have consented to follow-up.</label>
                <p className="automation-inspector-help">Publish the workflow, then POST JSON like <code>{"{\"phone\":\"+919876543210\",\"name\":\"Aarav\"}"}</code> (or send header <code>x-webhook-secret</code>) from Zapier, Make, Meta Ads, Shopify, or your website.</p>
              </>}
              {selected.config.event === "contact_added" && <><label className="automation-field">Campaign<select value={selected.config.campaignId || ""} onChange={(event) => patchConfig(selected.id, "campaignId", event.target.value)}><option value="">Choose campaign</option><option value="all">All campaigns</option>{campaigns.map((campaign) => <option key={campaign._id} value={campaign._id}>{campaign.name}</option>)}</select></label><p className="automation-inspector-help">Only newly imported leads with confirmed workflow consent will start. A campaign may also call these leads separately.</p></>}
              {selected.config.event === "missed_call" && <><label className="automation-field">Inbound number<select value={selected.config.phoneNumberId || ""} onChange={(event) => patchConfig(selected.id, "phoneNumberId", event.target.value)}><option value="">Choose number</option>{numbers.filter((number) => number.status === "Ready" && ["Inbound", "Both"].includes(number.direction)).map((number) => <option key={number._id} value={number._id}>{number.number}</option>)}</select></label><label className="automation-consent"><input type="checkbox" checked={selected.config.consentConfirmed === "true"} onChange={(event) => patchConfig(selected.id, "consentConfirmed", String(event.target.checked))} /> I confirm inbound callers may receive this follow-up.</label><p className="automation-inspector-help">Starts after an inbound call ends without a conversation. Existing opt-outs are excluded.</p></>}
              {selected.config.event === "booking_confirmed" && <>
                <label className="automation-field">Voice agent filter
                  <select value={selected.config.agentId || "all"} onChange={(event) => patchConfig(selected.id, "agentId", event.target.value)}>
                    <option value="all">All voice agents</option>
                    {agents.map((agent) => <option key={agent._id} value={agent._id}>{agent.name} ({agent.status})</option>)}
                  </select>
                </label>
                <label className="automation-consent"><input type="checkbox" checked={selected.config.consentConfirmed === "true"} onChange={(event) => patchConfig(selected.id, "consentConfirmed", String(event.target.checked))} /> I confirm booked contacts may receive automated follow-up calls/messages.</label>
                <p className="automation-inspector-help">Starts automatically whenever a service booking or appointment is confirmed, carrying the client&apos;s name, booking date, and time into Wait &amp; Voice AI steps.</p>
              </>}
              {selected.config.event === "call_completed" && <>
                <label className="automation-field">Calls to trigger on
                  <select value={selected.config.callDirection || "all"} onChange={(event) => patchConfig(selected.id, "callDirection", event.target.value)}>
                    <option value="all">All calls (Inbound + Outbound + Campaigns)</option>
                    <option value="inbound">Inbound calls only</option>
                    <option value="outbound">Outbound &amp; Campaign calls only</option>
                  </select>
                </label>
                <label className="automation-field">Voice agent filter
                  <select value={selected.config.agentId || "all"} onChange={(event) => patchConfig(selected.id, "agentId", event.target.value)}>
                    <option value="all">All voice agents</option>
                    {agents.map((agent) => <option key={agent._id} value={agent._id}>{agent.name} ({agent.status})</option>)}
                  </select>
                </label>
                <label className="automation-field">Phone number filter
                  <select value={selected.config.phoneNumberId || "all"} onChange={(event) => patchConfig(selected.id, "phoneNumberId", event.target.value)}>
                    <option value="all">All phone numbers</option>
                    {numbers.map((number) => <option key={number._id} value={number._id}>{number.number}</option>)}
                  </select>
                </label>
                {(selected.config.callDirection || "all") !== "inbound" && (
                  <label className="automation-field">Campaign filter
                    <select value={selected.config.campaignId || "all"} onChange={(event) => patchConfig(selected.id, "campaignId", event.target.value)}>
                      <option value="all">All campaigns &amp; non-campaign calls</option>
                      {campaigns.map((campaign) => <option key={campaign._id} value={campaign._id}>{campaign.name}</option>)}
                    </select>
                  </label>
                )}
                <label className="automation-consent"><input type="checkbox" checked={selected.config.consentConfirmed === "true"} onChange={(event) => patchConfig(selected.id, "consentConfirmed", String(event.target.checked))} /> I confirm callers may receive workflow follow-up after calls complete.</label>
                <p className="automation-inspector-help">Starts automatically after any matching call finishes, passing the transcript and outcome straight into AI Agent Router, WhatsApp, or CRM blocks without placing another call.</p>
              </>}
              {selected.config.event === "whatsapp_inbound" && <><label className="automation-field">Keyword filter (optional)<input value={selected.config.keyword || ""} onChange={(event) => patchConfig(selected.id, "keyword", event.target.value)} placeholder="e.g. BOOK, HI, CALL (leave blank for any message)" /></label><label className="automation-consent"><input type="checkbox" checked={selected.config.consentConfirmed === "true"} onChange={(event) => patchConfig(selected.id, "consentConfirmed", String(event.target.checked))} /> I confirm inbound WhatsApp contacts may receive workflow follow-up.</label><p className="automation-inspector-help">Starts when a customer messages your WhatsApp business number or types this keyword.</p></>}
              {selected.config.event === "whatsapp_form_submitted" && <><label className="automation-field">Form ID / Keyword filter (optional)<input value={selected.config.keyword || ""} onChange={(event) => patchConfig(selected.id, "keyword", event.target.value)} placeholder="e.g. ENTERPRISE or BOOK" /></label><label className="automation-consent"><input type="checkbox" checked={selected.config.consentConfirmed === "true"} onChange={(event) => patchConfig(selected.id, "consentConfirmed", String(event.target.checked))} /> I confirm form respondents may receive workflow follow-up.</label><p className="automation-inspector-help">Starts when a lead fills an in-chat WhatsApp form or Meta Lead Form.</p></>}
              {(selected.config.event === "case_created" || selected.config.event === "case_resolved") && <>
                <label className="automation-field">Priority filter
                  <select value={selected.config.priority || "all"} onChange={(event) => patchConfig(selected.id, "priority", event.target.value)}>
                    <option value="all">All priorities</option>
                    <option value="urgent">Urgent only</option>
                    <option value="high">High only</option>
                    <option value="medium">Medium only</option>
                    <option value="low">Low only</option>
                  </select>
                </label>
                <label className="automation-field">Category / Keyword filter (optional)<input value={selected.config.keyword || ""} onChange={(event) => patchConfig(selected.id, "keyword", event.target.value)} placeholder="e.g. Billing, Refund, Outage" /></label>
                <label className="automation-consent"><input type="checkbox" checked={selected.config.consentConfirmed === "true"} onChange={(event) => patchConfig(selected.id, "consentConfirmed", String(event.target.checked))} /> I confirm support case contacts may receive workflow follow-up.</label>
                <p className="automation-inspector-help">{selected.config.event === "case_created" ? "Starts automatically whenever a new support case (CASE-xxxx) is opened. Exposes {{caseNumber}}, {{casePriority}}, and {{caseSubject}}." : "Starts automatically whenever a support case is marked Resolved — ideal for CSAT WhatsApp surveys or AI feedback calls."}</p>
              </>}
            </>}
            {selected.type === "call" && <><label className="automation-field">Voice agent<select value={selected.config.agentId || "auto"} onChange={(event) => patchNode(selected.id, { config: { ...selected.config, agentId: event.target.value, phoneNumberId: selected.config.phoneNumberId || "auto" } })}><option value="auto">⚡ Auto-Select Primary Live Agent</option>{agents.map((agent) => <option key={agent._id} value={agent._id}>{agent.name} ({agent.status})</option>)}</select></label><label className="automation-field">Outbound number<select value={selected.config.phoneNumberId || "auto"} onChange={(event) => patchConfig(selected.id, "phoneNumberId", event.target.value)}><option value="auto">⚡ Auto-Select Ready Outbound Number</option>{numbers.filter((item) => ["Outbound", "Both"].includes(item.direction)).map((number) => <option key={number._id} value={number._id}>{number.number} ({number.status})</option>)}</select></label><div className="automation-field-row"><label className="automation-field">From<input type="time" value={selected.config.windowStart || "09:00"} onChange={(event) => patchConfig(selected.id, "windowStart", event.target.value)} /></label><label className="automation-field">Until<input type="time" value={selected.config.windowEnd || "20:00"} onChange={(event) => patchConfig(selected.id, "windowEnd", event.target.value)} /></label></div><label className="automation-field">Time zone<input value={selected.config.timezone || "Asia/Kolkata"} onChange={(event) => patchConfig(selected.id, "timezone", event.target.value)} /></label><div className="automation-field-row"><label className="automation-field">Max retries<input type="number" min="0" max="5" value={selected.config.maxRetries ?? "0"} onChange={(event) => patchConfig(selected.id, "maxRetries", event.target.value)} /></label><label className="automation-field">Retry backoff (min)<input type="number" min="1" max="1440" value={selected.config.retryDelayMinutes ?? "15"} onChange={(event) => patchConfig(selected.id, "retryDelayMinutes", event.target.value)} /></label></div><p className="automation-inspector-help">Automatically retries missed, voicemail, or failed calls before taking the Call failed branch.</p></>}
            {selected.type === "whatsapp" && <>
              {whatsAppAccounts.length > 0 && (
                <label className="automation-field">Send From WhatsApp Number
                  <select value={selected.config.senderPhoneNumberId || "auto"} onChange={(event) => patchConfig(selected.id, "senderPhoneNumberId", event.target.value)}>
                    <option value="auto">⚡ Default / Sticky Line</option>
                    {whatsAppAccounts.map((acc) => (
                      <option key={acc.accountId} value={acc.accountId}>
                        {acc.displayPhoneNumber} — {acc.label || acc.verifiedName} {acc.isPrimary ? "(Default)" : ""}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="automation-field">Recipient
                <select value={selected.config.recipientMode || "contact"} onChange={(event) => patchConfig(selected.id, "recipientMode", event.target.value)}>
                  <option value="contact">Customer (Workflow Contact)</option>
                  <option value="custom">Team / Second WhatsApp Number</option>
                </select>
              </label>
              {selected.config.recipientMode === "custom" && (
                <label className="automation-field">Team / Alert WhatsApp Number
                  <input
                    value={selected.config.customRecipientPhone || ""}
                    onChange={(event) => patchConfig(selected.id, "customRecipientPhone", event.target.value)}
                    placeholder="e.g. 919876543210"
                  />
                </label>
              )}
              <label className="automation-field">Message Mode
                <select value={selected.config.messageMode || "template"} onChange={(event) => patchConfig(selected.id, "messageMode", event.target.value)}>
                  <option value="template">Approved WhatsApp Template</option>
                  <option value="ai_dynamic">✨ AI Dynamic Contextual Message</option>
                </select>
              </label>
              {selected.config.messageMode === "ai_dynamic" ? (
                <label className="automation-field">AI Message Prompt / Context
                  <textarea rows={3} value={selected.config.aiPrompt || ""} onChange={(event) => patchConfig(selected.id, "aiPrompt", event.target.value)} placeholder="e.g. Thank {{name}} for their time, summarize {{summary}}, and share the booking link." />
                </label>
              ) : (
                <>
                  <label className="automation-field">Approved template name
                    {whatsAppTemplates.length > 0 ? (
                      <select value={selected.config.templateName || ""} onChange={(event) => {
                        const tmpl = whatsAppTemplates.find((t) => t.name === event.target.value);
                        const savedCarouselUrls = tmpl?.headerType === "CAROUSEL" && tmpl.carouselCards?.length
                          ? tmpl.carouselCards.map((c) => c.headerMediaUrl || "").join("\n")
                          : undefined;
                        patchNode(selected.id, {
                          config: {
                            ...selected.config,
                            templateName: event.target.value,
                            language: tmpl?.language || selected.config.language || "en",
                            ...(savedCarouselUrls ? { carouselMediaUrls: savedCarouselUrls } : {}),
                            ...(tmpl?.headerMediaUrl ? { headerMediaUrl: tmpl.headerMediaUrl } : {}),
                          },
                        });
                      }}>
                        <option value="">Choose an approved template</option>
                        {whatsAppTemplates.map((t) => <option key={t._id} value={t.name}>{t.name} ({t.category})</option>)}
                      </select>
                    ) : (
                      <input value={selected.config.templateName || ""} onChange={(event) => patchConfig(selected.id, "templateName", event.target.value)} placeholder="appointment_confirmation_v1" />
                    )}
                  </label>
                  <label className="automation-field">Language code<input value={selected.config.language || "en"} onChange={(event) => patchConfig(selected.id, "language", event.target.value)} placeholder="en" /></label>
                  <label className="automation-field">Body variables, comma separated<input value={selected.config.bodyVariables || ""} onChange={(event) => patchConfig(selected.id, "bodyVariables", event.target.value)} placeholder="{{name}}, {{phone}}, {{outcome}}, {{summary}}" /></label>
                  {selectedWaTemplate && ["IMAGE", "VIDEO", "DOCUMENT"].includes(String(selectedWaTemplate.headerType).toUpperCase()) && (
                    <div className="automation-field">
                      <span>Header media URL ({selectedWaTemplate.headerType})</span>
                      <input
                        value={selected.config.headerMediaUrl || ""}
                        onChange={(event) => patchConfig(selected.id, "headerMediaUrl", event.target.value)}
                        placeholder="https://..."
                      />
                      <input
                        type="file"
                        accept={selectedWaTemplate.headerType === "IMAGE" ? "image/*" : selectedWaTemplate.headerType === "VIDEO" ? "video/mp4" : "application/pdf"}
                        onChange={(event) => void uploadNodeMediaFile(event.target.files?.[0], "header")}
                      />
                    </div>
                  )}
                  {(selectedWaTemplate?.headerType === "CAROUSEL" || Boolean(selected.config.carouselMediaUrls)) && (
                    <div className="automation-field">
                      <span>Carousel card media URLs ({selectedWaTemplate?.carouselCards?.length || "per card"}, one HTTPS URL per line)</span>
                      <textarea
                        rows={Math.min(6, Math.max(3, selectedWaTemplate?.carouselCards?.length || 3))}
                        value={selected.config.carouselMediaUrls || ""}
                        onChange={(event) => patchConfig(selected.id, "carouselMediaUrls", event.target.value)}
                        placeholder={"https://cdn.example.com/card-1.jpg\nhttps://cdn.example.com/card-2.jpg"}
                      />
                      {selectedWaTemplate?.carouselCards && selectedWaTemplate.carouselCards.length > 0 && (
                        <div className="space-y-1.5 pt-1">
                          {selectedWaTemplate.carouselCards.map((card, cIdx) => {
                            const currentUrl = String(selected.config.carouselMediaUrls || "")
                              .split(/\n+/)
                              .map((s) => s.trim())[cIdx] || "";
                            return (
                              <div key={cIdx} className="flex items-center gap-1.5 text-[11px]">
                                <span className="w-12 shrink-0 text-[#71717a]">Card {cIdx + 1}</span>
                                <input
                                  value={currentUrl}
                                  onChange={(event) => {
                                    const nextLines = String(selected.config.carouselMediaUrls || "").split(/\n+/);
                                    while (nextLines.length < selectedWaTemplate.carouselCards!.length) nextLines.push("");
                                    nextLines[cIdx] = event.target.value;
                                    patchConfig(selected.id, "carouselMediaUrls", nextLines.join("\n"));
                                  }}
                                  placeholder={card.bodyText || `Card ${cIdx + 1} URL`}
                                  className="min-w-0 flex-1"
                                />
                                <label className="cursor-pointer rounded border border-[#d4d4d8] px-1.5 py-0.5 text-[10px]">
                                  Upload
                                  <input
                                    type="file"
                                    className="hidden"
                                    accept={card.headerFormat === "VIDEO" ? "video/mp4" : "image/*"}
                                    onChange={(event) => void uploadNodeMediaFile(event.target.files?.[0], { cardIndex: cIdx })}
                                  />
                                </label>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
              <p className="automation-inspector-help">Supports multiple WhatsApp numbers, forwarding alerts to a team number, approved templates, or AI-generated contextual messages using {"{{name}}"}, {"{{phone}}"}, {"{{mapsUrl}}"}, {"{{outcome}}"}, {"{{summary}}"}, {"{{paymentLink}}"}, {"{{calendlyLink}}"}, {"{{calendarTime}}"}, {"{{crmStage}}"}, and {"{{caseNumber}}"}.</p>
            </>}
            {selected.type === "condition" && <><label className="automation-field">Condition type
              <select value={selected.config.conditionType || "outcome"} onChange={(event) => patchConfig(selected.id, "conditionType", event.target.value)}>
                <option value="outcome">Call Outcome (qualified, follow_up, not_interested, failed)</option>
                <option value="whatsapp_status">WhatsApp Delivery Status (delivered, read, failed)</option>
                <option value="whatsapp_reply_contains">WhatsApp Reply Contains (e.g. YES, BOOK, HELP)</option>
                <option value="whatsapp_reply_equals">WhatsApp Reply Equals</option>
                <option value="has_replied">Customer Has Replied (Yes/No)</option>
                <option value="payment_paid">Razorpay Payment Completed (Yes/No)</option>
                <option value="case_status">Support Case Status (open, in_progress, resolved)</option>
                <option value="case_priority">Support Case Priority (low, medium, high, urgent)</option>
                <option value="contact_tag">Customer Has Tag (e.g. VIP)</option>
              </select>
            </label>
              {selected.config.conditionType !== "has_replied" && selected.config.conditionType !== "payment_paid" && (
                <label className="automation-field">Value to compare
                  <input value={selected.config.value || ""} onChange={(event) => patchConfig(selected.id, "value", event.target.value)} placeholder={selected.config.conditionType === "whatsapp_reply_contains" ? "e.g. YES" : selected.config.conditionType === "whatsapp_status" ? "read" : selected.config.conditionType === "case_status" ? "resolved" : selected.config.conditionType === "case_priority" ? "urgent" : "qualified"} />
                </label>
              )}
              <p className="automation-inspector-help">Branches to <strong>Yes</strong> if this condition matches, or <strong>No</strong> otherwise.</p></>}
            {selected.type === "wait" && <>
              <label className="automation-field">Wait mode
                <select value={selected.config.waitMode || "duration"} onChange={(event) => patchConfig(selected.id, "waitMode", event.target.value)}>
                  <option value="duration">Fixed Duration Delay</option>
                  <option value="until_booking_time">Until Booking Date at Fixed Time (e.g. 8:00 AM)</option>
                  <option value="whatsapp_reply">Wait for WhatsApp Reply (with timeout)</option>
                  <option value="payment_paid">Wait for Razorpay Payment (with timeout)</option>
                  <option value="case_resolved">Wait for Case Resolved (SLA timeout)</option>
                </select>
              </label>
              {selected.config.waitMode === "until_booking_time" ? (
                <div className="automation-field-row">
                  <label className="automation-field">Target time (HH:mm)
                    <input type="time" value={selected.config.targetTime || "08:00"} onChange={(event) => patchConfig(selected.id, "targetTime", event.target.value)} />
                  </label>
                  <label className="automation-field">Time zone
                    <input value={selected.config.timezone || "Asia/Kolkata"} onChange={(event) => patchConfig(selected.id, "timezone", event.target.value)} />
                  </label>
                </div>
              ) : (
                <label className="automation-field">{selected.config.waitMode && selected.config.waitMode !== "duration" ? "Max timeout (minutes)" : "Minutes to wait"}
                  <input type="number" min="1" max="43200" value={selected.config.minutes || ""} onChange={(event) => patchConfig(selected.id, "minutes", event.target.value)} />
                </label>
              )}
              <p className="automation-inspector-help">{selected.config.waitMode === "until_booking_time" ? "Holds the contact until the scheduled booking date at this local time (e.g. 08:00 AM IST) before placing a reminder call or WhatsApp." : selected.config.waitMode === "whatsapp_reply" ? "Wakes up immediately when the customer replies on WhatsApp, or continues after the timeout so a Conditional / AI Router can branch." : selected.config.waitMode === "payment_paid" ? "Wakes up immediately when Razorpay confirms payment, or continues after the timeout so a Conditional (Razorpay Payment Completed) can follow up." : selected.config.waitMode === "case_resolved" ? "Acts as an SLA timer: wakes up immediately when the Support Case is marked Resolved, or continues after timeout so you can trigger an SLA breach escalation." : "Pauses this contact for the configured number of minutes before running the next step."}</p>
            </>}
            {selected.type === "case" && <>
              <label className="automation-field">Case Subject
                <input value={selected.config.subject || ""} onChange={(event) => patchConfig(selected.id, "subject", event.target.value)} placeholder="e.g. Support request for {{name}}: {{summary}}" />
              </label>
              <div className="automation-field-row">
                <label className="automation-field">Category
                  <input value={selected.config.category || "Support"} onChange={(event) => patchConfig(selected.id, "category", event.target.value)} placeholder="Support / Billing" />
                </label>
                <label className="automation-field">Priority
                  <select value={selected.config.priority || "high"} onChange={(event) => patchConfig(selected.id, "priority", event.target.value)}>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </label>
              </div>
              <label className="automation-field">Case Notes (optional)
                <textarea rows={2} value={selected.config.notes || ""} onChange={(event) => patchConfig(selected.id, "notes", event.target.value)} placeholder="Defaults to call summary or WhatsApp reply ({{summary}}, {{whatsappReply}})" />
              </label>
              <label className="automation-consent">
                <input type="checkbox" checked={selected.config.notifyCustomer !== "false"} onChange={(event) => patchConfig(selected.id, "notifyCustomer", String(event.target.checked))} />
                Send CASE number confirmation to customer on WhatsApp
              </label>
              <p className="automation-inspector-help">Opens a tracked <strong>CASE-xxxx</strong> ticket, notifies Slack &amp; connected CRMs, and sets {"{{caseNumber}}"} &amp; {"{{caseStatus}}"} for later SLA Wait, Condition, WhatsApp, or Alert steps.</p>
            </>}
            {selected.type === "crm" && <>
              <label className="automation-field">CRM Lead Stage
                <select value={selected.config.crmStage || "Qualified"} onChange={(event) => patchConfig(selected.id, "crmStage", event.target.value)}>
                  <option value="Qualified">Qualified Lead</option>
                  <option value="Hot Lead">Hot Lead / High Intent</option>
                  <option value="Appointment Booked">Appointment Booked</option>
                  <option value="Follow-up">Follow-up Needed</option>
                  <option value="Customer">Converted Customer</option>
                </select>
              </label>
              <label className="automation-field">Contact Tag
                <input value={selected.config.crmTag || "AI-Qualified"} onChange={(event) => patchConfig(selected.id, "crmTag", event.target.value)} placeholder="e.g. VIP-Lead, Hot-Prospect" />
              </label>
              <label className="automation-field">Google Spreadsheet ID (optional)
                <input value={selected.config.spreadsheetId || ""} onChange={(event) => patchConfig(selected.id, "spreadsheetId", event.target.value)} placeholder="Optional Sheets ID (leave blank to use default)" />
              </label>
              <label className="automation-field">Outbound Webhook URL (optional)
                <input value={selected.config.webhookUrl || ""} onChange={(event) => patchConfig(selected.id, "webhookUrl", event.target.value)} placeholder="https://your-crm.com/webhook" />
              </label>
              <p className="automation-inspector-help">Updates Vozon CRM stage & tags and live-syncs to all connected integrations (HubSpot, Zoho CRM, Salesforce, HighLevel, Freshsales, Google Sheets) plus optional webhook.</p>
            </>}
            {selected.type === "payment" && <>
              <div className="automation-field-row">
                <label className="automation-field">Amount
                  <input type="number" min="1" value={selected.config.amount || "999"} onChange={(event) => patchConfig(selected.id, "amount", event.target.value)} placeholder="999" />
                </label>
                <label className="automation-field">Currency
                  <select value={selected.config.currency || "INR"} onChange={(event) => patchConfig(selected.id, "currency", event.target.value)}>
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </label>
              </div>
              <label className="automation-field">Payment Description
                <input value={selected.config.description || ""} onChange={(event) => patchConfig(selected.id, "description", event.target.value)} placeholder="Order payment for {{name}}" />
              </label>
              {whatsAppAccounts.length > 0 && (
                <label className="automation-field">Send via WhatsApp Number
                  <select value={selected.config.senderPhoneNumberId || "auto"} onChange={(event) => patchConfig(selected.id, "senderPhoneNumberId", event.target.value)}>
                    <option value="auto">⚡ Default / Sticky Line</option>
                    {whatsAppAccounts.map((acc) => (
                      <option key={acc.accountId} value={acc.accountId}>
                        {acc.displayPhoneNumber} — {acc.label || acc.verifiedName} {acc.isPrimary ? "(Default)" : ""}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="automation-consent">
                <input type="checkbox" checked={selected.config.sendWhatsApp !== "false"} onChange={(event) => patchConfig(selected.id, "sendWhatsApp", String(event.target.checked))} />
                Auto-send Razorpay Payment Link on WhatsApp &amp; log in Live Chat
              </label>
              <p className="automation-inspector-help">Uses your workspace&apos;s connected Razorpay account to create a live payment link, sets {"{{paymentLink}}"} for later steps, and optionally sends it straight to the customer on WhatsApp.</p>
            </>}
            {selected.type === "calendar" && <>
              <label className="automation-field">Appointment / Meeting Title
                <input value={selected.config.calendarTitle || "AI Consultation Call"} onChange={(event) => patchConfig(selected.id, "calendarTitle", event.target.value)} placeholder="Product Demo & Consultation" />
              </label>
              <label className="automation-field">Duration (minutes)
                <select value={selected.config.durationMinutes || "30"} onChange={(event) => patchConfig(selected.id, "durationMinutes", event.target.value)}>
                  <option value="15">15 minutes</option>
                  <option value="30">30 minutes</option>
                  <option value="45">45 minutes</option>
                  <option value="60">60 minutes</option>
                </select>
              </label>
              <p className="automation-inspector-help">Books on your connected Google Calendar, creates a Calendly scheduling link (sets {"{{calendlyLink}}"} &amp; {"{{calendarTime}}"}), and tags the contact as Appointment-Booked.</p>
            </>}
            {selected.type === "sms" && <>
              <label className="automation-field">Notification / Slack Alert Text
                <textarea rows={3} value={selected.config.messageText || ""} onChange={(event) => patchConfig(selected.id, "messageText", event.target.value)} placeholder="Hi {{name}}, thank you for connecting with us! Your outcome: {{outcome}}." />
              </label>
              <p className="automation-inspector-help">Posts to your connected Slack channel and dispatches team alerts using {"{{name}}"}, {"{{phone}}"}, {"{{outcome}}"}, {"{{paymentLink}}"}, and {"{{caseNumber}}"}.</p>
            </>}
            {selected.type === "end" && <label className="automation-field">Outcome label<input value={selected.config.outcome || ""} onChange={(event) => patchConfig(selected.id, "outcome", event.target.value)} placeholder="Completed" /></label>}
            {selected.type === "decision" && <>
              <label className="automation-field">Decision Mode
                <select value={selected.config.decisionType || "agentic"} onChange={(event) => patchConfig(selected.id, "decisionType", event.target.value)}>
                  <option value="agentic">🤖 Autonomous AI Agent (Voice Call + WhatsApp + Context)</option>
                  <option value="call">Voice Call Outcome Only</option>
                  <option value="whatsapp">WhatsApp Reply Sentiment Only</option>
                </select>
              </label>
              <label className="automation-field">Agent Routing Goal (optional)
                <textarea rows={2} value={selected.config.agentGoal || ""} onChange={(event) => patchConfig(selected.id, "agentGoal", event.target.value)} placeholder="e.g. Route to Interested if customer asked for pricing/demo, Callback if busy..." />
              </label>
              <p className="automation-inspector-help">Uses live LLM intent classification guided by your Agent Routing Goal (with automatic deterministic fallback) to route contacts to Interested, Callback, Not Interested, or Unknown.</p>
            </>}
              {issueMap.has(selected.id) && <div className="automation-node-issues">{issues.filter((item) => item.nodeId === selected.id).map((item, index) => <p key={index}>⚠ {item.message}</p>)}</div>}
              <button className="automation-delete-step" onClick={deleteSelected}>Delete step</button>
            </> : showChecks ? <><p className="automation-inspector-help">Resolve these before publishing, or click ⚡ Auto-Fill.</p>{issues.length ? <><button className="automation-primary" style={{ marginBottom: "10px", width: "100%" }} onClick={autoConfigureGraph}>⚡ Auto-Fill All Steps</button>{issues.map((item, index) => <button key={index} className="automation-check-item" onClick={() => { if (item.nodeId) setSelectedId(item.nodeId); }}>{item.nodeId ? "⚠" : "!"} {item.message}</button>)}</> : <div className="automation-good">✓ All checks pass. Save and publish when ready.</div>}</> : <><p className="automation-inspector-help">Select a step to configure it, or use ✦ AI Architect to generate a workflow.</p><div className="automation-inspector-stat"><strong>{graph.nodes.length}</strong><span>Steps</span></div><div className="automation-inspector-stat"><strong>{graph.edges.length}</strong><span>Connections</span></div><div className="automation-inspector-stat"><strong>{issues.length}</strong><span>Checks to resolve</span></div><button className="automation-primary" style={{ marginBottom: "8px", width: "100%" }} onClick={autoConfigureGraph}>⚡ Auto-Fill Resources</button><button className="automation-secondary" style={{ width: "100%" }} onClick={() => setShowChecks(true)}>View publish checks</button></>}</aside>}
          </div>
        </div> : tab === "runs" ? <div className="automation-secondary-page"><div className="automation-secondary-head"><div><span className="automation-kicker">EXECUTION HISTORY</span><h2>Runs</h2><p>Each run follows the workflow version that started it.</p></div><span className={`automation-status automation-status-${flow.status}`}>{flow.status}</span></div>{flow.published?.nodes.find((node) => node.type === "trigger")?.config.event !== "manual" && flow.published && <div className="automation-run-form" style={{ marginBottom: "12px" }}><div><h3>⚡ Autonomous Event Trigger Active</h3><p>New matching events ({flow.published?.nodes.find((node) => node.type === "trigger")?.config.event?.replaceAll("_", " ")}) start runs automatically while this workflow is live. You can also launch an on-demand run below.</p></div></div>}<div className="automation-run-form"><div><h3>Start a live run</h3><p>Uses the published workflow. Calls, WhatsApp messages, CRM updates, and bookings will execute for this contact.</p></div><input aria-label="Contact name" placeholder="Contact name" value={contactName} onChange={(event) => setContactName(event.target.value)} /><input aria-label="Contact phone" placeholder="+919876543210" value={phone} onChange={(event) => setPhone(event.target.value)} /><label className="automation-consent"><input type="checkbox" checked={consentConfirmed} onChange={(event) => setConsentConfirmed(event.target.checked)} /> I confirm this contact may be called or messaged.</label>{canRun && <button className="automation-primary" disabled={busy || !consentConfirmed || flow.status !== "live" || !/^\+[1-9]\d{7,14}$/.test(phone)} onClick={() => void startRun()}>Start run</button>}</div>{isAdmin && <div className="automation-run-form" style={{ marginTop: "12px" }}><div><h3>🔒 Bulk Launch (Admin Only)</h3><p>Queue up to 500 contacts from a WhatsApp Contact Group or pasted phone list. Busy call lines auto-queue smoothly and DNC numbers are skipped.</p></div><div style={{ display: "flex", gap: "8px", width: "100%" }}><button type="button" className={bulkMode === "group" ? "automation-primary" : "automation-secondary"} onClick={() => setBulkMode("group")}>Contact Group</button><button type="button" className={bulkMode === "paste" ? "automation-primary" : "automation-secondary"} onClick={() => setBulkMode("paste")}>Paste Numbers / CSV</button></div>{bulkMode === "group" ? <select aria-label="WhatsApp contact group" value={bulkGroupId} onChange={(event) => setBulkGroupId(event.target.value)} style={{ minWidth: "240px", height: "34px", borderRadius: "6px", border: "1px solid #d4d4d8", padding: "0 10px" }}><option value="">Choose a WhatsApp Contact Group</option>{whatsAppGroups.map((g) => <option key={g._id} value={g._id}>{g.name} ({g.contactCount || 0} contacts)</option>)}</select> : <textarea aria-label="Bulk phone numbers" rows={3} style={{ width: "100%", borderRadius: "6px", border: "1px solid #d4d4d8", padding: "8px 10px", fontFamily: "monospace", fontSize: "12px" }} placeholder={"Paste 100+ numbers (one per line or Name, Phone):\nAarav, +919876543210\n+919811223344"} value={bulkRawText} onChange={(event) => setBulkRawText(event.target.value)} />}<label className="automation-consent"><input type="checkbox" checked={bulkConsent} onChange={(event) => setBulkConsent(event.target.checked)} /> I confirm all selected contacts have consented to calls &amp; WhatsApp follow-ups.</label><button type="button" className="automation-primary" disabled={busy || !bulkConsent || flow.status !== "live" || (bulkMode === "group" ? !bulkGroupId : !bulkRawText.trim())} onClick={() => void startBulkRun()}>{busy ? "Queueing…" : "Start Bulk Run"}</button></div>}<div className="automation-run-list">{runs.length ? runs.map((run) => <details key={run._id} className="automation-run-card"><summary><span className={`automation-run-dot automation-run-${run.status}`} /><strong>{run.contactName || run.contactPhone}</strong><span>{run.contactPhone}</span><span className={`automation-status automation-status-${run.status}`}>{run.status}</span><small>{new Date(run.createdAt).toLocaleString()}</small><b>⌄</b></summary><div className="automation-run-details"><p>Published version {run.version} · Event {run.eventId}</p>{canRun && ["queued", "waiting"].includes(run.status) && <button className="automation-secondary automation-cancel-run" disabled={busy} onClick={() => void cancelRun(run._id)}>Cancel run</button>}{run.steps.map((step, index) => <div key={index}><span className={`automation-run-dot automation-run-${step.status}`} /><strong>{step.title}</strong><span>{step.detail}</span><small>{new Date(step.at).toLocaleString()}</small></div>)}{run.error && <p className="automation-alert">{run.error}</p>}</div></details>) : <div className="automation-empty"><h3>No runs yet</h3><p>Publish the workflow, then start a run with an eligible contact.</p></div>}</div></div> : <div className="automation-secondary-page"><div className="automation-secondary-head"><div><span className="automation-kicker">WORKFLOW CONTROL</span><h2>Settings & test</h2><p>Define the workflow and test its route before going live.</p></div></div><div className="automation-settings-grid"><div className="automation-settings-card"><h3>Workflow details</h3><label className="automation-field">Name<input value={name} onChange={(event) => { setName(event.target.value); setDirty(true); }} /></label><label className="automation-field">Description<textarea value={description} onChange={(event) => { setDescription(event.target.value); setDirty(true); }} /></label><button className="automation-secondary" disabled={busy || !dirty} onClick={() => void save()}>Save draft</button></div><div className="automation-settings-card"><h3>Dry run</h3><p>Simulate the journey without placing calls or sending messages.</p><label className="automation-field">Sample call outcome<select value={testOutcome} onChange={(event) => setTestOutcome(event.target.value)}><option value="qualified">Qualified / interested</option><option value="follow_up">Follow up / callback</option><option value="not_interested">Not interested</option><option value="unknown">Unknown</option><option value="missed">Missed</option></select></label><button className="automation-primary" disabled={busy} onClick={() => void test()}>▶ Run dry test</button>{testSteps.length > 0 && <div className="automation-test-steps">{testSteps.map((step, index) => <div key={index}><b>{index + 1}</b><span><strong>{step.title}</strong><small>{step.detail}</small></span></div>)}</div>}</div><div className="automation-settings-card"><h3>Published version</h3><p>{flow.publishedVersion ? `Version ${flow.publishedVersion} published ${flow.publishedAt ? new Date(flow.publishedAt).toLocaleString() : ""}.` : "This workflow is still a draft."}</p>{canPublish && flow.publishedVersion > 0 && <button className="automation-secondary" disabled={busy} onClick={() => void toggleStatus()}>{flow.status === "live" ? "Pause new runs" : "Resume new runs"}</button>}<p className="automation-inspector-help">Pausing prevents new runs. Existing runs continue on their original version.</p>{versions.length > 0 && <div className="automation-version-list"><strong>Version history</strong>{versions.map((version) => <div key={version._id}><span>v{version.version} · {new Date(version.createdAt).toLocaleDateString()}</span>{canPublish && <button disabled={busy || version.version === flow.publishedVersion} onClick={() => void restore(version.version)}>Restore</button>}</div>)}</div>}</div><div className="automation-settings-card"><h3>Danger zone</h3><p>Deleting removes the workflow definition. Active runs must finish first.</p>{canPublish && <button className="automation-delete-step" disabled={busy} onClick={() => void removeFlow()}>Delete workflow</button>}</div></div></div>}
      </>}
    </section>
  </main>;
}
