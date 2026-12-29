"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { API_URL as API_BASE } from "@/lib/apiBase";
import {
  whatsappApi,
  type EcommerceProvider,
  type EcommerceStoreSummary,
  type WhatsAppAccountItem,
  type WhatsAppConnectionStatus,
  type WhatsAppFlow,
  type WhatsAppFlowEdge,
  type WhatsAppFlowListSection,
  type WhatsAppFlowNode,
  type WhatsAppFlowSimulationResult,
  type WhatsAppFlowTriggerType,
  type WhatsAppTemplate,
} from "@/lib/whatsapp";
import {
  CreateWhatsAppFlowDialog,
  EcommerceStoreHubDialog,
  LivePhoneTestDialog,
} from "./WhatsAppFlowDialogs";
import { WhatsAppFlowStepInspector } from "./WhatsAppFlowStepInspector";
import { WhatsAppFlowGrowthTools } from "./WhatsAppFlowGrowthTools";
import {
  STUDIO_BLOCK_PRESETS,
  autoLayoutFlowNodes,
  getNodeIcon,
  getNodeKicker,
  getNodeToneClass,
  validateWhatsAppFlowReadiness,
  type FlowBlueprintPreset,
  type StudioBlockPreset,
} from "./whatsappFlowStudioData";

const NODE_WIDTH = 252;

type StudioView = "studio" | "gallery";
type StudioTab = "canvas" | "simulator" | "settings";

type DragState =
  | {
    kind: "node";
    nodeId: string;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    snapshot: { nodes: WhatsAppFlowNode[]; edges: WhatsAppFlowEdge[] };
  }
  | { kind: "pan"; startX: number; startY: number; originX: number; originY: number };

type SimMessage = {
  id: string;
  sender: "user" | "bot";
  text: string;
  buttons?: Array<{ id: string; title: string }>;
  listButtonText?: string;
  listSections?: WhatsAppFlowListSection[];
  ctaButton?: { label: string; url: string } | null;
  templatePreview?: { name: string; language: string; variables: string[] } | null;
  media?: { type: "image" | "document"; url: string } | null;
  time: string;
};

const QUICK_VARIABLES = [
  "{{name}}",
  "{{phone}}",
  "{{storeName}}",
  "{{orderNumber}}",
  "{{fulfillmentStatus}}",
  "{{orderTotal}}",
  "{{trackingUrl}}",
  "{{cartUrl}}",
  "{{couponCode}}",
  "{{paymentLink}}",
  "{{caseNumber}}",
];

function createNodeFromPreset(preset: StudioBlockPreset, x: number, y: number): WhatsAppFlowNode {
  const uid = `${preset.nodeType}_${Date.now().toString(36).slice(-5)}_${Math.random().toString(36).slice(2, 5)}`;
  return {
    id: uid,
    type: preset.nodeType,
    title: preset.defaultTitle,
    description: preset.defaultDescription,
    x,
    y,
    buttons: preset.defaultButtons ? [...preset.defaultButtons] : undefined,
    messageMode: preset.messageMode,
    listButtonText: preset.defaultListButtonText,
    listSections: preset.defaultListSections
      ? preset.defaultListSections.map((s) => ({ title: s.title, rows: s.rows.map((r) => ({ ...r })) }))
      : undefined,
    ctaLabel: preset.defaultCtaLabel,
    ctaUrl: preset.defaultCtaUrl,
    captureField: preset.nodeType === "form" ? "customerEmail" : undefined,
    validationType: preset.nodeType === "form" ? "email" : undefined,
    delayValue: preset.nodeType === "delay" ? 15 : undefined,
    delayUnit: preset.nodeType === "delay" ? "minutes" : undefined,
    cancelOnReply: preset.nodeType === "delay" ? true : undefined,
    apiMethod: preset.nodeType === "api_request" ? "POST" : undefined,
    responseMappings:
      preset.nodeType === "api_request" ? [{ jsonPath: "data.status", variableName: "apiStatus" }] : undefined,
    conditionMode: preset.conditionMode || (preset.nodeType === "condition" ? "reply" : undefined),
    actionKind: preset.actionKind,
    ecommerceProvider: preset.group === "ecommerce" ? "auto" : undefined,
    ecommerceLimit: preset.actionKind === "ecommerce_catalog" ? 4 : undefined,
    ecommerceDiscountCode: preset.actionKind === "ecommerce_cart_recovery" ? "SAVE10" : undefined,
    paymentAmount: preset.actionKind === "razorpay" ? 999 : undefined,
    paymentCurrency: preset.actionKind === "razorpay" ? "INR" : undefined,
    caseAction: preset.actionKind === "support_case" ? "create" : undefined,
    casePriority: preset.actionKind === "support_case" ? "high" : undefined,
  };
}

export function WhatsAppFlowMakerView({
  flows,
  accounts,
  whatsappConnected,
  webhook,
  webhookChecking = false,
  onRecheckWebhook,
  templates = [],
  publicWebhookBaseUrl = "",
  onRefresh,
  onOpenConnectWhatsApp,
  onOpenCrmWebhook,
}: {
  flows: WhatsAppFlow[];
  accounts: WhatsAppAccountItem[];
  whatsappConnected?: boolean;
  webhook?: WhatsAppConnectionStatus["webhook"];
  webhookChecking?: boolean;
  onRecheckWebhook?: () => void;
  templates?: WhatsAppTemplate[];
  publicWebhookBaseUrl?: string;
  onRefresh: () => void;
  onOpenConnectWhatsApp?: () => void;
  onOpenCrmWebhook?: () => void;
}) {
  const initialFlow = flows[0] || null;
  const [view, setView] = useState<StudioView>("gallery");
  const [studioTab, setStudioTab] = useState<StudioTab>("canvas");

  // Active Flow Editable Draft State
  const [activeFlowId, setActiveFlowId] = useState<string>(() => initialFlow?._id || "");
  const [name, setName] = useState<string>(() => initialFlow?.name || "");
  const [description, setDescription] = useState<string>(() => initialFlow?.description || "");
  const [status, setStatus] = useState<WhatsAppFlow["status"]>(() => initialFlow?.status || "draft");
  const [triggerType, setTriggerType] = useState<WhatsAppFlowTriggerType>(() => initialFlow?.triggerType || "keyword");
  const [triggerKeyword, setTriggerKeyword] = useState<string>(() => initialFlow?.triggerKeyword || "");
  const [phoneNumberId, setPhoneNumberId] = useState<string>(() => initialFlow?.phoneNumberId || "");
  const [ecommerceStoreProvider, setEcommerceStoreProvider] = useState<string>(
    () => initialFlow?.ecommerceStoreProvider || "",
  );
  const [nodes, setNodes] = useState<WhatsAppFlowNode[]>(() =>
    initialFlow ? autoLayoutFlowNodes(initialFlow.nodes || [], initialFlow.edges || []) : [],
  );
  const [edges, setEdges] = useState<WhatsAppFlowEdge[]>(() => initialFlow?.edges || []);
  const [dirty, setDirty] = useState(false);

  // Canvas & Studio Controls
  const [selectedId, setSelectedId] = useState<string>("");
  const [libraryOpen, setLibraryOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [showChecks, setShowChecks] = useState(false);
  const [showAiBar, setShowAiBar] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [zoom, setZoom] = useState(0.86);
  const [pan, setPan] = useState({ x: 280, y: 90 });
  const [connectingFrom, setConnectingFrom] = useState<{ nodeId: string; caseLabel?: string; matchKeywords?: string } | null>(null);
  const [undoStack, setUndoStack] = useState<Array<{ nodes: WhatsAppFlowNode[]; edges: WhatsAppFlowEdge[] }>>([]);
  const [redoStack, setRedoStack] = useState<Array<{ nodes: WhatsAppFlowNode[]; edges: WhatsAppFlowEdge[] }>>([]);

  // Stores, Gallery Search, Notifications & Modals
  const [stores, setStores] = useState<EcommerceStoreSummary[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "draft" | "paused">("all");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [ecomDialogState, setEcomDialogState] = useState<{ open: boolean; provider: EcommerceProvider }>({
    open: false,
    provider: "shopify",
  });
  const [showLiveTestDialog, setShowLiveTestDialog] = useState(false);

  // Simulator State
  const [simCustomerName, setSimCustomerName] = useState("Alex Rivera");
  const [simCustomerPhone, setSimCustomerPhone] = useState("+919876543210");
  const [simInput, setSimInput] = useState("");
  const [simMessages, setSimMessages] = useState<SimMessage[]>([]);
  const [simAwaitingNodeId, setSimAwaitingNodeId] = useState("");
  const [simAwaitingType, setSimAwaitingType] = useState("");
  const [simAwaitingDelayLabel, setSimAwaitingDelayLabel] = useState("");
  const [simFlowCtx, setSimFlowCtx] = useState<Record<string, string>>({});
  const [simTrace, setSimTrace] = useState<WhatsAppFlowSimulationResult["traceSteps"]>([]);
  const [simSwitchedHuman, setSimSwitchedHuman] = useState(false);
  const [simBusy, setSimBusy] = useState(false);
  const [showNodeStats, setShowNodeStats] = useState(true);

  const canvasRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const graphRef = useRef({ nodes, edges });

  useEffect(() => {
    graphRef.current = { nodes, edges };
  }, [nodes, edges]);

  const activeFlowRecord = useMemo(
    () => flows.find((f) => f._id === activeFlowId) || null,
    [flows, activeFlowId],
  );

  // Load connected E-Commerce stores asynchronously
  useEffect(() => {
    let cancelled = false;
    whatsappApi
      .listEcommerceStores()
      .then((res) => {
        if (!cancelled) setStores(res.stores || []);
      })
      .catch(() => {
        /* ignore store fetch errors in offline preview */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const fitCanvasToNodes = useCallback(
    (targetNodes: WhatsAppFlowNode[] = graphRef.current.nodes) => {
      const container = canvasRef.current;
      if (!container || targetNodes.length === 0) return;
      const rect = container.getBoundingClientRect();
      if (rect.width < 120 || rect.height < 120) return;

      const positioned = targetNodes.map((n, i) => ({
        x: typeof n.x === "number" ? n.x : 80 + i * 320,
        y: typeof n.y === "number" ? n.y : 200,
      }));
      const minX = Math.min(...positioned.map((n) => n.x));
      const maxX = Math.max(...positioned.map((n) => n.x + NODE_WIDTH));
      const minY = Math.min(...positioned.map((n) => n.y));
      const maxY = Math.max(...positioned.map((n) => n.y + 170));

      const leftPad = libraryOpen && rect.width > 900 ? 268 : 40;
      const rightPad = inspectorOpen && rect.width > 900 ? 344 : 40;
      const availW = Math.max(260, rect.width - leftPad - rightPad);
      const availH = Math.max(220, rect.height - 88);
      const nextZoom = Math.min(1.05, Math.max(0.38, Math.min(availW / (maxX - minX + 40), availH / (maxY - minY + 40))));

      setZoom(+nextZoom.toFixed(2));
      setPan({
        x: Math.round(leftPad + (availW - (maxX - minX) * nextZoom) / 2 - minX * nextZoom),
        y: Math.round(48 + (availH - (maxY - minY) * nextZoom) / 2 - minY * nextZoom),
      });
    },
    [libraryOpen, inspectorOpen],
  );

  const openFlowInStudio = useCallback(
    (flow: WhatsAppFlow) => {
      const laidOut = autoLayoutFlowNodes(flow.nodes || [], flow.edges || []);
      setActiveFlowId(flow._id);
      setName(flow.name);
      setDescription(flow.description || "");
      setStatus(flow.status);
      setTriggerType(flow.triggerType || "keyword");
      setTriggerKeyword(flow.triggerKeyword || "");
      setPhoneNumberId(flow.phoneNumberId || "");
      setEcommerceStoreProvider(flow.ecommerceStoreProvider || "");
      setNodes(laidOut);
      setEdges(flow.edges || []);
      setDirty(false);
      setSelectedId("");
      setInspectorOpen(false);
      setShowChecks(false);
      setConnectingFrom(null);
      setUndoStack([]);
      setRedoStack([]);
      setSimMessages([]);
      setSimAwaitingNodeId("");
      setSimAwaitingType("");
      setSimAwaitingDelayLabel("");
      setSimFlowCtx({});
      setSimTrace([]);
      setSimSwitchedHuman(false);
      setView("studio");
      setStudioTab("canvas");
      setNotice("");
      setError("");
      requestAnimationFrame(() => fitCanvasToNodes(laidOut));
    },
    [fitCanvasToNodes],
  );

  const pushGraphMutation = useCallback(
    (updater: (prevNodes: WhatsAppFlowNode[], prevEdges: WhatsAppFlowEdge[]) => { nodes: WhatsAppFlowNode[]; edges: WhatsAppFlowEdge[] }) => {
      setUndoStack((hist) => [...hist.slice(-24), graphRef.current]);
      setRedoStack([]);
      const result = updater(graphRef.current.nodes, graphRef.current.edges);
      setNodes(result.nodes);
      setEdges(result.edges);
      setDirty(true);
    },
    [],
  );

  const undoGraph = () => {
    const previous = undoStack.at(-1);
    if (!previous) return;
    setRedoStack((r) => [...r.slice(-24), graphRef.current]);
    setUndoStack((u) => u.slice(0, -1));
    setNodes(previous.nodes);
    setEdges(previous.edges);
    setDirty(true);
  };

  const redoGraph = () => {
    const next = redoStack.at(-1);
    if (!next) return;
    setUndoStack((u) => [...u.slice(-24), graphRef.current]);
    setRedoStack((r) => r.slice(0, -1));
    setNodes(next.nodes);
    setEdges(next.edges);
    setDirty(true);
  };

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      if (!nodeId) return;
      pushGraphMutation((prevNodes, prevEdges) => ({
        nodes: prevNodes.filter((n) => n.id !== nodeId),
        edges: prevEdges.filter((e) => e.from !== nodeId && e.to !== nodeId),
      }));
      if (selectedId === nodeId) {
        setSelectedId("");
        setInspectorOpen(false);
      }
    },
    [pushGraphMutation, selectedId],
  );

  // Keyboard shortcuts (Escape / Delete)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (connectingFrom) {
          setConnectingFrom(null);
          return;
        }
        if (isFullscreen) {
          setIsFullscreen(false);
          return;
        }
      }
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if ((event.key === "Delete" || event.key === "Backspace") && selectedId && view === "studio" && studioTab === "canvas") {
        handleDeleteNode(selectedId);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [connectingFrom, isFullscreen, selectedId, view, studioTab, handleDeleteNode]);

  // Global Pointer Panning & Node Dragging
  useEffect(() => {
    const onPointerMove = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      if (drag.kind === "pan") {
        setPan({
          x: drag.originX + (event.clientX - drag.startX),
          y: drag.originY + (event.clientY - drag.startY),
        });
      } else {
        const nextX = Math.max(0, Math.round(drag.originX + (event.clientX - drag.startX) / zoom));
        const nextY = Math.max(0, Math.round(drag.originY + (event.clientY - drag.startY) / zoom));
        setNodes((curr) =>
          curr.map((node) => (node.id === drag.nodeId ? { ...node, x: nextX, y: nextY } : node)),
        );
      }
    };

    const onPointerUp = () => {
      const drag = dragRef.current;
      if (!drag) return;
      if (drag.kind === "pan") {
        setIsPanning(false);
      } else if (JSON.stringify(drag.snapshot.nodes) !== JSON.stringify(graphRef.current.nodes)) {
        setUndoStack((hist) => [...hist.slice(-24), drag.snapshot]);
        setRedoStack([]);
        setDirty(true);
      }
      dragRef.current = null;
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [zoom]);

  const addNodeFromPreset = (preset: StudioBlockPreset, coords?: { x: number; y: number }) => {
    const fallbackAnchor = nodes.find((n) => n.id === selectedId) || nodes.at(-1);
    const nextX = coords?.x ?? (fallbackAnchor ? (fallbackAnchor.x ?? 80) + 330 : 100);
    const nextY = coords?.y ?? (fallbackAnchor ? fallbackAnchor.y ?? 200 : 200);
    const newNode = createNodeFromPreset(preset, nextX, nextY);

    if (preset.triggerPreset) {
      setTriggerType(preset.triggerPreset);
    }

    pushGraphMutation((prevNodes, prevEdges) => {
      const nextEdges = [...prevEdges];
      if (!coords && selectedId && fallbackAnchor && fallbackAnchor.type !== "condition") {
        const alreadyHasOutgoing = prevEdges.some((e) => e.from === selectedId);
        if (!alreadyHasOutgoing) {
          nextEdges.push({ from: selectedId, to: newNode.id });
        }
      }
      return { nodes: [...prevNodes, newNode], edges: nextEdges };
    });

    setSelectedId(newNode.id);
    setShowChecks(false);
    setInspectorOpen(true);
  };

  const connectEdge = (targetNodeId: string) => {
    if (!connectingFrom || connectingFrom.nodeId === targetNodeId) {
      setConnectingFrom(null);
      return;
    }
    pushGraphMutation((prevNodes, prevEdges) => {
      const filtered = prevEdges.filter(
        (e) =>
          !(
            e.from === connectingFrom.nodeId &&
            e.to === targetNodeId &&
            (e.caseLabel || "") === (connectingFrom.caseLabel || "")
          ),
      );
      return {
        nodes: prevNodes,
        edges: [
          ...filtered,
          {
            from: connectingFrom.nodeId,
            to: targetNodeId,
            ...(connectingFrom.caseLabel ? { caseLabel: connectingFrom.caseLabel } : {}),
            ...(connectingFrom.matchKeywords ? { matchKeywords: connectingFrom.matchKeywords } : {}),
          },
        ],
      };
    });
    setConnectingFrom(null);
  };

  const patchNode = (nodeId: string, patch: Partial<WhatsAppFlowNode>) => {
    setNodes((prev) => prev.map((n) => (n.id === nodeId ? { ...n, ...patch } : n)));
    setDirty(true);
  };

  const tidyCanvas = () => {
    pushGraphMutation((prevNodes, prevEdges) => {
      const laid = autoLayoutFlowNodes(prevNodes.map((n) => ({ ...n, x: undefined, y: undefined })), prevEdges);
      requestAnimationFrame(() => fitCanvasToNodes(laid));
      return { nodes: laid, edges: prevEdges };
    });
    setNotice("Auto-arranged flow layout cleanly.");
  };

  const issues = useMemo(
    () =>
      validateWhatsAppFlowReadiness(
        {
          triggerType,
          triggerKeyword,
          nodes,
          edges,
          ecommerceStoreProvider,
        },
        stores,
      ),
    [triggerType, triggerKeyword, nodes, edges, ecommerceStoreProvider, stores],
  );

  const issueNodeIds = useMemo(() => {
    const map = new Map<string, number>();
    for (const issue of issues) {
      if (issue.nodeId) map.set(issue.nodeId, (map.get(issue.nodeId) || 0) + 1);
    }
    return map;
  }, [issues]);

  const saveCurrentFlow = async (overrideStatus?: WhatsAppFlow["status"]) => {
    if (!name.trim()) {
      setError("Flow name is required before saving.");
      return null;
    }
    setBusy(true);
    setError("");
    try {
      const targetStatus = overrideStatus || status;
      const res = await whatsappApi.saveFlow({
        _id: activeFlowId || undefined,
        name: name.trim(),
        description: description.trim(),
        triggerType,
        triggerKeyword: triggerKeyword.trim(),
        phoneNumberId: phoneNumberId || "",
        ecommerceStoreProvider: ecommerceStoreProvider || "",
        status: targetStatus,
        nodes,
        edges,
      });
      setActiveFlowId(res.flow._id);
      setStatus(res.flow.status);
      setDirty(false);
      setNotice(overrideStatus === "active" ? "Flow saved and activated live!" : "Flow draft saved.");
      onRefresh();
      return res.flow;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save WhatsApp flow.");
      return null;
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateWithAi = async (promptText: string, preferredStore?: string, openModalClose = false) => {
    if (!promptText.trim()) return;
    setBusy(true);
    setError("");
    try {
      const res = await whatsappApi.generateFlowDraft({
        prompt: promptText.trim(),
        preferredStore: preferredStore || ecommerceStoreProvider || undefined,
      });
      const draft = res.draft;
      const laidOut = autoLayoutFlowNodes(draft.nodes || [], draft.edges || []);
      if (view === "gallery" || openModalClose) {
        const created = await whatsappApi.saveFlow({
          name: draft.name,
          description: draft.description,
          triggerType: draft.triggerType || "keyword",
          triggerKeyword: draft.triggerKeyword || "",
          ecommerceStoreProvider: draft.ecommerceStoreProvider || "",
          status: "draft",
          nodes: laidOut,
          edges: draft.edges || [],
        });
        openFlowInStudio(created.flow);
        setShowCreateDialog(false);
        setNotice(`AI Architect built "${created.flow.name}" (${res.draft.source}).`);
        onRefresh();
      } else {
        setUndoStack((hist) => [...hist.slice(-24), graphRef.current]);
        setRedoStack([]);
        setName(draft.name);
        setDescription(draft.description);
        setTriggerType(draft.triggerType || "keyword");
        setTriggerKeyword(draft.triggerKeyword || "");
        setEcommerceStoreProvider(draft.ecommerceStoreProvider || ecommerceStoreProvider);
        setNodes(laidOut);
        setEdges(draft.edges || []);
        setDirty(true);
        setSelectedId("");
        setInspectorOpen(false);
        setShowAiBar(false);
        requestAnimationFrame(() => fitCanvasToNodes(laidOut));
        setNotice(`AI Architect drafted "${draft.name}". Review steps & click Save Draft or Activate.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI Flow Architect failed to generate draft.");
    } finally {
      setBusy(false);
    }
  };

  const handleCreateFromBlueprint = async (preset: FlowBlueprintPreset) => {
    setBusy(true);
    setError("");
    try {
      const created = await whatsappApi.saveFlow({
        name: preset.name,
        description: preset.description,
        triggerType: preset.triggerType,
        triggerKeyword: preset.triggerKeyword,
        ecommerceStoreProvider: preset.ecommerceStoreProvider || stores.find((s) => s.connected)?.provider || "",
        status: "draft",
        nodes: preset.nodes,
        edges: preset.edges,
      });
      setShowCreateDialog(false);
      openFlowInStudio(created.flow);
      setNotice(`Created "${created.flow.name}" from blueprint.`);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create blueprint flow.");
    } finally {
      setBusy(false);
    }
  };

  const handleCreateBlank = async () => {
    setBusy(true);
    setError("");
    try {
      const blankNodes: WhatsAppFlowNode[] = [
        {
          id: "trig_1",
          type: "trigger",
          title: "Inbound Keyword Trigger",
          description: "Fires when customer sends HI or MENU.",
          x: 90,
          y: 220,
        },
        {
          id: "msg_1",
          type: "message",
          title: "Welcome Message",
          description: "Hi {{name}}! 👋 How can we assist you today?",
          buttons: ["Browse Store", "Talk to Agent"],
          x: 440,
          y: 220,
        },
      ];
      const blankEdges: WhatsAppFlowEdge[] = [{ from: "trig_1", to: "msg_1" }];
      const created = await whatsappApi.saveFlow({
        name: "Untitled WhatsApp Flow",
        description: "Custom visual WhatsApp automation flow.",
        triggerType: "keyword",
        triggerKeyword: "hi, menu",
        status: "draft",
        nodes: blankNodes,
        edges: blankEdges,
      });
      setShowCreateDialog(false);
      openFlowInStudio(created.flow);
      setNotice("Created blank studio flow.");
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create blank flow.");
    } finally {
      setBusy(false);
    }
  };

  const handleDuplicateFlow = async (flowIdToDup: string) => {
    setBusy(true);
    setError("");
    try {
      const res = await whatsappApi.duplicateFlow(flowIdToDup);
      onRefresh();
      openFlowInStudio(res.flow);
      setNotice(`Duplicated as "${res.flow.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not duplicate flow.");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteFlow = async (flowToDelete: WhatsAppFlow) => {
    if (!window.confirm(`Delete "${flowToDelete.name}"? This cannot be undone.`)) return;
    setBusy(true);
    setError("");
    try {
      await whatsappApi.deleteFlow(flowToDelete._id);
      if (flowToDelete._id === activeFlowId) {
        setActiveFlowId("");
        setView("gallery");
      }
      setNotice(`Deleted "${flowToDelete.name}".`);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete flow.");
    } finally {
      setBusy(false);
    }
  };

  const runSimulationTurn = async (textOverride?: string, opts?: { fastForwardDelay?: boolean }) => {
    const isFastForward = Boolean(opts?.fastForwardDelay);
    const outboundMsg = isFastForward
      ? "⏭ Fast-forward delay timer"
      : (textOverride ?? simInput).trim() || (triggerKeyword || "HI").split(",")[0].trim() || "HI";
    if (!textOverride && !isFastForward) setSimInput("");
    const nowTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    setSimMessages((prev) => [
      ...prev,
      { id: `in_${Date.now()}`, sender: "user", text: outboundMsg, time: nowTime },
    ]);
    setSimBusy(true);
    try {
      const res = await whatsappApi.simulateFlow({
        flowId: activeFlowId || undefined,
        flow: {
          name,
          description,
          triggerType,
          triggerKeyword,
          ecommerceStoreProvider,
          nodes,
          edges,
        },
        messageText: isFastForward ? "" : outboundMsg,
        contactName: simCustomerName,
        contactPhone: simCustomerPhone,
        awaitingNodeId: simAwaitingNodeId || undefined,
        fastForwardDelay: isFastForward,
        flowCtx: simFlowCtx,
      });
      const sim = res.simulation;
      setSimAwaitingNodeId(sim.awaitingNodeId || "");
      setSimAwaitingType(sim.awaitingNodeType || "");
      setSimAwaitingDelayLabel(sim.awaitingDelayLabel || "");
      setSimFlowCtx(sim.flowCtx || {});
      setSimTrace((prev) => [...prev, ...(sim.traceSteps || [])]);
      if (sim.switchToHuman) setSimSwitchedHuman(true);
      setSimMessages((prev) => [
        ...prev,
        {
          id: `bot_${Date.now()}`,
          sender: "bot",
          text: sim.replyText,
          buttons: sim.buttons,
          listButtonText: sim.listButtonText,
          listSections: sim.listSections,
          ctaButton: sim.ctaButton,
          templatePreview: sim.templatePreview,
          media: sim.media,
          time: nowTime,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Simulator execution failed.");
    } finally {
      setSimBusy(false);
    }
  };

  const resetSimulator = () => {
    setSimMessages([]);
    setSimAwaitingNodeId("");
    setSimAwaitingType("");
    setSimAwaitingDelayLabel("");
    setSimFlowCtx({});
    setSimTrace([]);
    setSimSwitchedHuman(false);
  };

  const selectedNode = useMemo(() => nodes.find((n) => n.id === selectedId) || null, [nodes, selectedId]);
  const selectedOutgoingEdges = useMemo(
    () => (selectedNode ? edges.filter((e) => e.from === selectedNode.id) : []),
    [edges, selectedNode],
  );
  const connectedStoreCount = stores.filter((s) => s.connected).length;

  const filteredFlows = useMemo(() => {
    return flows.filter((f) => {
      if (statusFilter !== "all" && f.status !== statusFilter) return false;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        (f.description || "").toLowerCase().includes(q) ||
        (f.triggerKeyword || "").toLowerCase().includes(q)
      );
    });
  }, [flows, statusFilter, searchQuery]);

  const resolvedWebhookBase =
    publicWebhookBaseUrl.replace(/\/$/, "") ||
    API_BASE.replace(/\/$/, "") ||
    (typeof window !== "undefined" ? window.location.origin : "");

  const webhookEndpoint = activeFlowId
    ? `${resolvedWebhookBase}/api/webhooks/whatsapp-flow/${activeFlowId}?secret=${encodeURIComponent(activeFlowRecord?.webhookSecret || "")}`
    : "";

  const copyWebhookUrl = async () => {
    if (!webhookEndpoint) return;
    try {
      await navigator.clipboard.writeText(webhookEndpoint);
      setNotice("Signed Flow Webhook URL copied.");
    } catch {
      setNotice("Copy the webhook URL from the input field.");
    }
  };

  const handleRotateSecret = async () => {
    if (!activeFlowId || !window.confirm("Rotate this flow webhook secret? External callers must update to the new URL.")) return;
    setBusy(true);
    try {
      await whatsappApi.rotateFlowWebhookSecret(activeFlowId);
      setNotice("Rotated Flow webhook secret.");
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not rotate webhook secret.");
    } finally {
      setBusy(false);
    }
  };

  const inboundReady = Boolean(whatsappConnected && webhook?.receiverReady && webhook?.subscribed);
  const liveReadiness = (
    <div role="status" className={`mx-4 mt-3 flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-[12px] ${inboundReady
      ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200"
      : "border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200"}`}>
      <strong>{inboundReady ? "WhatsApp inbound ready" : "WhatsApp inbound is not ready"}</strong>
      <span>{!whatsappConnected
        ? "Connect a WhatsApp Business number before testing on a phone."
        : !webhook?.receiverReady
          ? "The backend cannot verify incoming WhatsApp messages. Check the Meta app secret."
          : !webhook?.subscribed
            ? `Meta is not delivering messages to ${webhook.callbackUrl || "the WhatsApp webhook"}. Check the messages subscription in Meta.`
            : "Send this flow's trigger keyword from a WhatsApp phone to start it."}</span>
      {!inboundReady && whatsappConnected && onRecheckWebhook && (
        <button type="button" onClick={onRecheckWebhook} disabled={webhookChecking} className="ml-auto rounded-md border border-current px-2 py-1 font-semibold disabled:opacity-60">
          {webhookChecking ? "Checking..." : "Recheck webhook"}
        </button>
      )}
      {!whatsappConnected && onOpenConnectWhatsApp && (
        <button type="button" onClick={onOpenConnectWhatsApp} className="ml-auto rounded-md border border-current px-2 py-1 font-semibold">Connect WhatsApp</button>
      )}
    </div>
  );

  // Gallery View (All Flows + Connected Stores Strip)
  if (view === "gallery" || (!activeFlowId && flows.length === 0)) {
    return (
      <div className="wa-flow-studio-shell">
        <div className="wa-studio-top">
          <div className="wa-studio-identity">
            <span className="text-[14px] font-bold tracking-tight">All WhatsApp Flows</span>
            <span className="wa-studio-status wa-studio-status-active">{flows.length} Flows</span>
          </div>
          <div className="wa-studio-actions">
            <button
              type="button"
              className="wa-top-btn wa-top-btn-ecom"
              onClick={() => setEcomDialogState({ open: true, provider: "shopify" })}
            >
              🛒 E-Commerce Hub {connectedStoreCount > 0 ? `(${connectedStoreCount} Live)` : "(Connect Store)"}
            </button>
            <button type="button" className="wa-top-btn wa-top-btn-ai" onClick={() => setShowCreateDialog(true)}>
              ✦ AI Create Flow
            </button>
            <button type="button" className="wa-top-btn wa-top-btn-primary" onClick={() => setShowCreateDialog(true)}>
              + New Flow
            </button>
          </div>
        </div>

        {liveReadiness}

        {(error || notice) && (
          <div className={`wa-studio-banner ${error ? "wa-studio-banner-error" : "wa-studio-banner-success"}`}>
            <span>{error || notice}</span>
            <button type="button" onClick={() => { setError(""); setNotice(""); }}>✕</button>
          </div>
        )}

        <div className="wa-secondary-scroll space-y-6">
          {/* E-Commerce Integrations Readiness Card */}
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 rounded-2xl border border-teal-200/80 bg-gradient-to-r from-teal-50/70 via-white to-emerald-50/70 p-5 dark:border-teal-900/40 dark:from-teal-950/30 dark:via-zinc-900 dark:to-emerald-950/20">
            <div className="space-y-1">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                AiSensy & WATI Commerce Engine
              </span>
              <h2 className="text-[17px] font-bold">Connect Online Stores for Live Catalog, Order Tracking & Cart Recovery</h2>
              <p className="text-[12px] text-slate-600 dark:text-zinc-400">
                Shopify, WooCommerce, Magento, BigCommerce, and webhook stores sync live directly into visual WhatsApp Flow nodes.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {stores.map((s) => (
                  <button
                    key={s.provider}
                    type="button"
                    onClick={() => setEcomDialogState({ open: true, provider: s.provider })}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${s.connected
                      ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                      : "border-slate-200 bg-white text-slate-600 hover:border-teal-400 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300"
                      }`}
                  >
                    <span className={`size-2 rounded-full ${s.connected ? "bg-emerald-500" : "bg-slate-300 dark:bg-zinc-700"}`} />
                    {s.platformLabel}: {s.connected ? s.storeName : "Connect"}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onOpenCrmWebhook && (
                <button
                  type="button"
                  onClick={onOpenCrmWebhook}
                  className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-3 text-[12px] font-semibold text-slate-700 hover:border-blue-500 hover:text-blue-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200"
                >
                  CRM Webhook
                </button>
              )}
              {accounts.length === 0 && whatsappConnected !== true && onOpenConnectWhatsApp && (
                <button type="button" onClick={onOpenConnectWhatsApp} className="wa-top-btn">
                  Connect WhatsApp Line
                </button>
              )}
            </div>
          </div>

          <div className="mx-auto max-w-6xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-[15px] font-bold">Your WhatsApp Flows</h3>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search flows or keywords..."
                  aria-label="Search flows"
                  className="h-9 w-60 rounded-lg border border-slate-200 bg-white px-3 text-[12px] dark:border-zinc-800 dark:bg-zinc-900"
                />
                <select
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-[12px] dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active Live</option>
                  <option value="draft">Drafts</option>
                  <option value="paused">Paused</option>
                </select>
              </div>
            </div>

            {filteredFlows.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-zinc-800 dark:bg-zinc-900">
                <p className="text-[14px] font-semibold">No WhatsApp flows match your filter yet.</p>
                <p className="mt-1 text-[12px] text-slate-500 dark:text-zinc-400">
                  Launch one with AI Architect or an E-Commerce blueprint in under 5 seconds.
                </p>
                <button type="button" onClick={() => setShowCreateDialog(true)} className="wa-top-btn wa-top-btn-primary mt-4">
                  + Create First Flow
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
                {filteredFlows.map((flow) => (
                  <div
                    key={flow._id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-emerald-400 dark:border-zinc-800 dark:bg-zinc-900"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <span className={`wa-studio-status wa-studio-status-${flow.status}`}>{flow.status}</span>
                        <span className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400">
                          {flow.executionCount} runs
                        </span>
                      </div>
                      <h4 className="text-[14.5px] font-bold">{flow.name}</h4>
                      <p className="line-clamp-2 text-[11.5px] text-slate-500 dark:text-zinc-400">
                        {flow.description || "Interactive automated WhatsApp journey."}
                      </p>
                    </div>

                    <div className="space-y-2.5 pt-2">
                      <div className="flex flex-wrap gap-1.5 text-[10.5px] font-semibold">
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300">
                          {flow.triggerType === "keyword" ? `Keyword: ${flow.triggerKeyword || "—"}` : flow.triggerType.replace(/_/g, " ")}
                        </span>
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300">
                          {flow.nodes?.length || 0} blocks
                        </span>
                        {flow.ecommerceStoreProvider && (
                          <span className="rounded bg-teal-50 px-2 py-0.5 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
                            {flow.ecommerceStoreProvider}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-zinc-800">
                        <button
                          type="button"
                          onClick={() => openFlowInStudio(flow)}
                          className="wa-top-btn wa-top-btn-primary flex-1 justify-center"
                        >
                          Open Visual Studio
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDuplicateFlow(flow._id)}
                          title="Duplicate flow"
                          className="wa-top-btn"
                        >
                          Copy
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteFlow(flow)}
                          title="Delete flow"
                          className="wa-top-btn text-rose-600 dark:text-rose-400"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <CreateWhatsAppFlowDialog
          open={showCreateDialog}
          busy={busy}
          connectedStores={stores}
          onClose={() => setShowCreateDialog(false)}
          onGenerateWithAi={(p, s) => handleGenerateWithAi(p, s, true)}
          onCreateFromBlueprint={handleCreateFromBlueprint}
          onCreateBlank={handleCreateBlank}
        />

        <EcommerceStoreHubDialog
          open={ecomDialogState.open}
          initialProvider={ecomDialogState.provider}
          stores={stores}
          onClose={() => setEcomDialogState((prev) => ({ ...prev, open: false }))}
          onStoresChanged={setStores}
        />
      </div>
    );
  }

  return (
    <div className={`wa-flow-studio-shell ${isFullscreen ? "wa-is-fullscreen" : ""}`}>
      {/* Studio Top Bar */}
      <div className="wa-studio-top">
        <div className="wa-studio-identity">
          <button type="button" className="wa-studio-back-btn" onClick={() => setView("gallery")}>
            ← Back to All Flows
          </button>
          {flows.length > 1 && (
            <select
              aria-label="Switch WhatsApp flow"
              value={activeFlowId}
              onChange={(e) => {
                const target = flows.find((f) => f._id === e.target.value);
                if (target) openFlowInStudio(target);
              }}
              className="h-8 max-w-44 rounded-md border border-slate-200 bg-slate-50 px-2 text-[12px] font-medium dark:border-zinc-800 dark:bg-zinc-900"
            >
              {flows.map((f) => (
                <option key={f._id} value={f._id}>
                  {f.name}
                </option>
              ))}
            </select>
          )}
          <input
            aria-label="Flow name"
            className="wa-studio-name-input"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setDirty(true);
            }}
          />
          <span className={`wa-studio-status wa-studio-status-${status}`}>{status}</span>
          <span className="wa-studio-save-hint">{dirty ? "Unsaved changes" : "Saved"}</span>
        </div>

        <div className="wa-studio-actions">
          <button
            type="button"
            className={`wa-top-btn wa-top-btn-ai ${showAiBar ? "active" : ""}`}
            onClick={() => setShowAiBar((v) => !v)}
          >
            ✦ AI Architect
          </button>

          <button
            type="button"
            className="wa-top-btn wa-top-btn-ecom"
            onClick={() => setEcomDialogState({ open: true, provider: (ecommerceStoreProvider as EcommerceProvider) || "shopify" })}
          >
            🛒 Stores {connectedStoreCount > 0 ? `(${connectedStoreCount})` : ""}
          </button>

          <div role="tablist" aria-label="Studio workspace tabs" className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
            {(
              [
                { id: "canvas", label: "▦ Canvas" },
                { id: "simulator", label: "▶ Simulator" },
                { id: "settings", label: "⚙ Settings" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={studioTab === t.id}
                onClick={() => setStudioTab(t.id)}
                className={`rounded-md px-2.5 py-1 text-[11.5px] font-semibold ${studioTab === t.id
                  ? "bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-zinc-400"
                  }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className={`wa-top-btn wa-top-btn-check ${issues.length > 0 ? "has-issues" : "is-ready"}`}
            onClick={() => {
              setStudioTab("canvas");
              setSelectedId("");
              setShowChecks((prev) => {
                const next = !prev;
                setInspectorOpen(next);
                return next;
              });
            }}
          >
            {issues.length > 0 ? `△ ${issues.length} to check` : "✓ Ready"}
          </button>

          <button
            type="button"
            disabled={busy || !dirty}
            onClick={() => void saveCurrentFlow()}
            className="wa-top-btn"
          >
            Save Draft
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => void saveCurrentFlow(status === "active" && !dirty ? "paused" : "active")}
            className="wa-top-btn wa-top-btn-primary"
          >
            {busy ? "Saving..." : status === "active" && !dirty ? "Pause Flow" : "Activate Flow"}
          </button>
        </div>
      </div>

      {liveReadiness}

      {/* Expandable AI Architect Bar */}
      {showAiBar && (
        <div className="wa-ai-bar">
          <div className="wa-ai-prompt-row">
            <span className="wa-ai-badge">✦ AI Architect</span>
            <input
              type="text"
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="Describe any WhatsApp journey: e.g. Shopify catalog showcase + live order tracking + abandoned cart Razorpay checkout..."
              aria-label="AI flow prompt"
            />
            <button
              type="button"
              disabled={busy || !aiPrompt.trim()}
              onClick={() => void handleGenerateWithAi(aiPrompt)}
              className="wa-top-btn wa-top-btn-primary"
            >
              {busy ? "Building..." : "Generate Flow"}
            </button>
          </div>
          <div className="wa-ai-blueprints">
            <small>Playbooks:</small>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void handleGenerateWithAi(
                  "Shopify store concierge with welcome quick replies, live product catalog, order number lookup, fulfillment status condition, and tracking URL.",
                )
              }
            >
              🛍️ Shopify Catalog & Order Tracker
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void handleGenerateWithAi(
                  "Abandoned cart recovery flow with SAVE10 discount code, checkout URL, express Razorpay link, and specialist chat handover.",
                )
              }
            >
              🛒 Abandoned Cart Recovery
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void handleGenerateWithAi(
                  "Cash-on-delivery verification flow that confirms COD orders or converts buyers to prepaid Razorpay UPI links and logs cancellations.",
                )
              }
            >
              ✅ COD Order Verify
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void handleGenerateWithAi(
                  "SaaS sales qualification flow with Demo, Pricing, and Support branches that books calendar slots, sends Razorpay checkout, and syncs CRM.",
                )
              }
            >
              📅 Sales & Booking
            </button>
          </div>
        </div>
      )}

      {(error || notice) && (
        <div className={`wa-studio-banner ${error ? "wa-studio-banner-error" : "wa-studio-banner-success"}`}>
          <span>{error || notice}</span>
          <button type="button" onClick={() => { setError(""); setNotice(""); }}>✕</button>
        </div>
      )}

      {/* TAB 1: Interactive Node-and-Edge Canvas */}
      {studioTab === "canvas" && (
        <div className="wa-studio-workspace">
          <div className="wa-canvas-wrap">
            {libraryOpen ? (
              <aside className="wa-floating-blocks" aria-label="Flow blocks library">
                <div className="wa-panel-title">
                  <span>BLOCKS</span>
                  <button
                    type="button"
                    className="wa-panel-arrow"
                    onClick={() => setLibraryOpen(false)}
                    aria-label="Hide blocks panel"
                  >
                    ◀
                  </button>
                </div>
                <div className="wa-floating-blocks-list">
                  {(
                    [
                      { id: "triggers", label: "Entry Triggers" },
                      { id: "messaging", label: "WhatsApp Messaging & Capture" },
                      { id: "logic", label: "Logic, Delays & Routing" },
                      { id: "ecommerce", label: "E-Commerce Actions" },
                      { id: "integrations", label: "REST API, Payments & CRM" },
                    ] as const
                  ).map((group) => (
                    <div key={group.id} className="space-y-1">
                      <div className="wa-blocks-group-label">{group.label}</div>
                      {STUDIO_BLOCK_PRESETS.filter((p) => p.group === group.id).map((preset) => (
                        <button
                          key={preset.key}
                          type="button"
                          draggable
                          className={`wa-library-item ${preset.toneClass}`}
                          onDragStart={(e) => e.dataTransfer.setData("application/wa-block-key", preset.key)}
                          onClick={() => addNodeFromPreset(preset)}
                        >
                          <span className="wa-lib-icon">{preset.icon}</span>
                          <span className="wa-lib-text">
                            <strong>{preset.name}</strong>
                            <small>{preset.detail}</small>
                          </span>
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              </aside>
            ) : (
              <button type="button" className="wa-floating-pill" onClick={() => setLibraryOpen(true)}>
                <span>BLOCKS</span>
                <span>▶</span>
              </button>
            )}

            <div className={`wa-canvas-toolbar ${inspectorOpen ? "shifted" : ""}`}>
              <button type="button" disabled={undoStack.length === 0} onClick={undoGraph} title="Undo">
                ↶
              </button>
              <button type="button" disabled={redoStack.length === 0} onClick={redoGraph} title="Redo">
                ↷
              </button>
              <span className="wa-toolbar-sep" />
              <button type="button" onClick={tidyCanvas}>🧹 Tidy up</button>
              <button type="button" onClick={() => fitCanvasToNodes()}>
                Fit ({Math.round(zoom * 100)}%)
              </button>
              <button
                type="button"
                onClick={() => setShowNodeStats((v) => !v)}
                className={showNodeStats ? "active" : ""}
                title="Toggle per-step execution & drop-off counters"
              >
                {showNodeStats ? "📊 Stats On" : "📊 Stats Off"}
              </button>
              <button type="button" onClick={() => setShowCreateDialog(true)}>+ New</button>
              <button type="button" onClick={() => setShowLiveTestDialog(true)}>📲 Phone Test</button>
              {isFullscreen && (
                <button type="button" onClick={() => setIsFullscreen(false)}>
                  ✕ Exit Fullscreen
                </button>
              )}
            </div>

            <div
              ref={canvasRef}
              className={`wa-canvas ${isPanning ? "panning" : ""}`}
              onDragOver={(e) => {
                if (e.dataTransfer.types.includes("application/wa-block-key")) e.preventDefault();
              }}
              onDrop={(e) => {
                const key = e.dataTransfer.getData("application/wa-block-key");
                const preset = STUDIO_BLOCK_PRESETS.find((p) => p.key === key);
                if (!preset) return;
                e.preventDefault();
                const rect = canvasRef.current?.getBoundingClientRect();
                if (!rect) return;
                addNodeFromPreset(preset, {
                  x: Math.max(0, Math.round((e.clientX - rect.left - pan.x) / zoom)),
                  y: Math.max(0, Math.round((e.clientY - rect.top - pan.y) / zoom)),
                });
              }}
              onPointerDown={(e) => {
                if (e.target === e.currentTarget || (e.target instanceof Element && e.target.classList.contains("wa-canvas-surface"))) {
                  dragRef.current = {
                    kind: "pan",
                    startX: e.clientX,
                    startY: e.clientY,
                    originX: pan.x,
                    originY: pan.y,
                  };
                  setIsPanning(true);
                  setSelectedId("");
                  setInspectorOpen(false);
                }
              }}
            >
              <div
                className="wa-canvas-surface"
                style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
              >
                {/* SVG Bezier Edge Connector Layer */}
                <svg className="wa-edges" width="10000" height="10000" aria-hidden="true">
                  <defs>
                    <marker id="wa-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                      <path d="M1 1 L6 3.5 L1 6" fill="none" stroke="#64748b" strokeWidth="1.6" />
                    </marker>
                    <marker id="wa-arrow-cond" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                      <path d="M1 1 L6 3.5 L1 6" fill="none" stroke="#8b5cf6" strokeWidth="1.6" />
                    </marker>
                    <marker id="wa-arrow-good" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                      <path d="M1 1 L6 3.5 L1 6" fill="none" stroke="#10b981" strokeWidth="1.6" />
                    </marker>
                  </defs>
                  {edges.map((edge, idx) => {
                    const fromNode = nodes.find((n) => n.id === edge.from);
                    const toNode = nodes.find((n) => n.id === edge.to);
                    if (!fromNode || !toNode) return null;
                    const fromOuts = edges.filter((e) => e.from === fromNode.id);
                    const slotIdx = Math.max(0, fromOuts.indexOf(edge));
                    const fx = typeof fromNode.x === "number" ? fromNode.x : 80;
                    const fy = typeof fromNode.y === "number" ? fromNode.y : 200;
                    const tx = typeof toNode.x === "number" ? toNode.x : 420;
                    const ty = typeof toNode.y === "number" ? toNode.y : 200;
                    const sx = fx + NODE_WIDTH;
                    const sy = fy + 92 + slotIdx * 24;
                    const targetY = ty + 52;
                    const dx = Math.max(55, Math.abs(tx - sx) / 2);
                    const isCond = fromNode.type === "condition";
                    const isGood =
                      fromNode.type === "message" ||
                      String(fromNode.actionKind || "").startsWith("ecommerce_");
                    const label = edge.caseLabel || (edge.matchKeywords ? edge.matchKeywords.split(",")[0] : "");
                    return (
                      <g
                        key={`${edge.from}_${edge.to}_${idx}`}
                        className={`wa-edge ${isCond ? "wa-edge-condition" : isGood ? "wa-edge-good" : ""}`}
                      >
                        <path
                          d={`M${sx} ${sy} C${sx + dx} ${sy}, ${tx - dx} ${targetY}, ${tx} ${targetY}`}
                          markerEnd={isCond ? "url(#wa-arrow-cond)" : isGood ? "url(#wa-arrow-good)" : "url(#wa-arrow)"}
                        />
                        {label && (
                          <text x={(sx + tx) / 2} y={(sy + targetY) / 2 - 7} textAnchor="middle">
                            {label}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>

                {/* Draggable Visual Nodes */}
                {nodes.map((node, index) => {
                  const nx = typeof node.x === "number" ? node.x : 80 + index * 320;
                  const ny = typeof node.y === "number" ? node.y : 200;
                  const outgoing = edges.filter((e) => e.from === node.id);
                  const issueCount = issueNodeIds.get(node.id) || 0;

                  return (
                    <div
                      key={node.id}
                      style={{ left: nx, top: ny, width: NODE_WIDTH }}
                      className={`wa-node ${getNodeToneClass(node)} ${selectedId === node.id ? "selected" : ""} ${issueCount > 0 ? "has-issue" : ""}`}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => {
                        if (connectingFrom && connectingFrom.nodeId !== node.id) {
                          connectEdge(node.id);
                          return;
                        }
                        setSelectedId(node.id);
                        setShowChecks(false);
                        setInspectorOpen(true);
                      }}
                    >
                      {node.type !== "trigger" && (
                        <button
                          type="button"
                          className="wa-input-port"
                          title={connectingFrom ? "Connect branch here" : "Input port"}
                          aria-label={`Connect into ${node.title}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (connectingFrom) connectEdge(node.id);
                          }}
                        />
                      )}

                      <div
                        className="wa-node-head"
                        onPointerDown={(e) => {
                          if (e.button !== 0) return;
                          e.preventDefault();
                          dragRef.current = {
                            kind: "node",
                            nodeId: node.id,
                            startX: e.clientX,
                            startY: e.clientY,
                            originX: nx,
                            originY: ny,
                            snapshot: graphRef.current,
                          };
                          setSelectedId(node.id);
                          setShowChecks(false);
                          setInspectorOpen(true);
                        }}
                      >
                        <span className="wa-node-icon">{getNodeIcon(node)}</span>
                        <div className="wa-node-title-wrap">
                          <span className="wa-node-kicker">{getNodeKicker(node)}</span>
                          <strong title={node.title}>{node.title}</strong>
                        </div>
                        {issueCount > 0 && <span className="wa-node-issue-badge">{issueCount} !</span>}
                      </div>

                      <div className="wa-node-body">
                        {node.description || "Click to configure step settings"}
                      </div>

                      {node.type === "message" && Array.isArray(node.buttons) && node.buttons.length > 0 && (
                        <div className="wa-node-btn-chips">
                          {node.buttons.slice(0, 3).map((b, bIdx) => (
                            <span key={`${node.id}-chip-${bIdx}`}>{b}</span>
                          ))}
                        </div>
                      )}

                      {node.type === "message" && node.messageMode === "list" && (
                        <div className="wa-node-btn-chips">
                          <span>☰ {node.listButtonText || "List"} ({(node.listSections || []).reduce((a, s) => a + (s.rows?.length || 0), 0)} rows)</span>
                        </div>
                      )}

                      {node.type === "message" && node.messageMode === "cta_url" && (
                        <div className="wa-node-btn-chips">
                          <span>↗ {node.ctaLabel || "Open URL"}</span>
                        </div>
                      )}

                      {node.type === "message" && node.messageMode === "template" && node.templateName && (
                        <div className="wa-node-btn-chips">
                          <span>📄 {node.templateName}</span>
                        </div>
                      )}

                      {node.type === "form" && (
                        <div className="wa-node-btn-chips">
                          <span>{`{{${node.captureField || "reply"}}}`} · {node.validationType || "text"}</span>
                        </div>
                      )}

                      {showNodeStats && activeFlowRecord?.nodeStats?.[node.id] && (
                        <div className="wa-node-analytics-pill">
                          <span>Entered {activeFlowRecord.nodeStats[node.id].entered ?? 0}</span>
                          <span>·</span>
                          <span>Done {activeFlowRecord.nodeStats[node.id].completed ?? 0}</span>
                        </div>
                      )}

                      <div className="wa-node-ports">
                        {node.type === "condition" ? (
                          <>
                            {outgoing.map((edge, eIdx) => (
                              <button
                                key={`${node.id}-out-${eIdx}`}
                                type="button"
                                className="wa-port-btn"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setConnectingFrom({
                                    nodeId: node.id,
                                    caseLabel: edge.caseLabel,
                                    matchKeywords: edge.matchKeywords,
                                  });
                                }}
                                title="Click, then click a destination step to re-route"
                              >
                                <span className="truncate">
                                  {edge.caseLabel || edge.matchKeywords || `Branch ${eIdx + 1}`}
                                </span>
                                <span className="wa-output-port wa-output-dot" />
                              </button>
                            ))}
                            <button
                              type="button"
                              className={`wa-port-btn ${connectingFrom?.nodeId === node.id ? "connecting" : ""}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setConnectingFrom({
                                  nodeId: node.id,
                                  caseLabel: outgoing.length === 0 ? "Option A" : outgoing.length === 1 ? "Default" : `Branch ${outgoing.length + 1}`,
                                  matchKeywords: outgoing.length === 1 ? "default" : "",
                                });
                              }}
                            >
                              <span>+ Connect Branch</span>
                              <span className="wa-output-port wa-output-dot" />
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className={`wa-port-btn ${connectingFrom?.nodeId === node.id ? "connecting" : ""}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setConnectingFrom({ nodeId: node.id });
                            }}
                          >
                            <span>Next Step</span>
                            <span className="wa-output-port wa-output-dot" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {connectingFrom && (
              <div className="wa-connect-banner">
                <span>
                  Click any target step to connect{connectingFrom.caseLabel ? ` "${connectingFrom.caseLabel}"` : ""}
                </span>
                <button type="button" onClick={() => setConnectingFrom(null)}>
                  Cancel
                </button>
              </div>
            )}

            <div className={`wa-minimap ${inspectorOpen ? "shifted" : ""}`} aria-label="Flow minimap">
              {nodes.map((node, idx) => {
                const nx = typeof node.x === "number" ? node.x : 80 + idx * 320;
                const ny = typeof node.y === "number" ? node.y : 200;
                return (
                  <span
                    key={`mini-${node.id}`}
                    className={getNodeToneClass(node)}
                    style={{
                      left: `${Math.min(88, Math.max(4, nx / 24))}%`,
                      top: `${Math.min(82, Math.max(8, ny / 10))}%`,
                    }}
                  />
                );
              })}
            </div>

            <div className={`wa-zoom-vertical ${inspectorOpen ? "shifted" : ""}`}>
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => setZoom((z) => Math.min(1.4, +(z + 0.1).toFixed(2)))}
              >
                +
              </button>
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => setZoom((z) => Math.max(0.35, +(z - 0.1).toFixed(2)))}
              >
                −
              </button>
              <button
                type="button"
                className={isFullscreen ? "active" : ""}
                aria-label={isFullscreen ? "Exit fullscreen" : "Expand fullscreen"}
                onClick={() => setIsFullscreen((f) => !f)}
              >
                {isFullscreen ? "⤢" : "⛶"}
              </button>
            </div>
          </div>

          {/* Right Floating Inspector Drawer */}
          {inspectorOpen && (
            <aside className={`wa-floating-inspector ${selectedNode ? getNodeToneClass(selectedNode) : ""}`}>
              <div className="wa-panel-title">
                <span>{selectedNode ? "STEP SETTINGS" : showChecks ? "READINESS CHECKS" : "FLOW SUMMARY"}</span>
                <button type="button" className="wa-panel-arrow" onClick={() => setInspectorOpen(false)} aria-label="Close inspector">
                  ✕
                </button>
              </div>

              <div className="wa-inspector-scroll space-y-3">
                {selectedNode ? (
                  <>
                    <div className="wa-inspector-hero">
                      <span className="wa-inspector-hero-icon">{getNodeIcon(selectedNode)}</span>
                      <div>
                        <span className="wa-node-kicker">{getNodeKicker(selectedNode)}</span>
                        <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                          Configure WhatsApp copy, branches, or commerce action.
                        </p>
                      </div>
                    </div>

                    <div className="wa-field">
                      <label htmlFor="wa-insp-title">Step Title</label>
                      <input
                        id="wa-insp-title"
                        value={selectedNode.title}
                        onChange={(e) => patchNode(selectedNode.id, { title: e.target.value })}
                      />
                    </div>

                    {selectedNode.type === "trigger" && (
                      <>
                        <div className="wa-field">
                          <label htmlFor="wa-insp-trig-type">Trigger Event</label>
                          <select
                            id="wa-insp-trig-type"
                            value={triggerType}
                            onChange={(e) => {
                              setTriggerType(e.target.value as WhatsAppFlowTriggerType);
                              setDirty(true);
                            }}
                          >
                            <option value="keyword">Inbound Keyword Match</option>
                            <option value="ctwa_ad">📣 Click-to-WhatsApp Meta Ad</option>
                            <option value="any_message">Any Inbound WhatsApp Message</option>
                            <option value="new_contact">New Conversation Started</option>
                            <option value="campaign_response">Broadcast / Campaign Reply</option>
                            <option value="order_created">E-Commerce: Order Created</option>
                            <option value="cart_abandoned">E-Commerce: Abandoned Cart</option>
                            <option value="order_shipped">E-Commerce: Order Shipped</option>
                            <option value="cod_confirmation">E-Commerce: COD Verification</option>
                            <option value="order_delivered">E-Commerce: Order Delivered</option>
                            <option value="webhook">External Webhook POST</option>
                          </select>
                        </div>
                        {triggerType === "keyword" && (
                          <div className="wa-field">
                            <label htmlFor="wa-insp-keywords">Keywords (comma-separated)</label>
                            <input
                              id="wa-insp-keywords"
                              value={triggerKeyword}
                              onChange={(e) => {
                                setTriggerKeyword(e.target.value);
                                setDirty(true);
                              }}
                              placeholder="hi, shop, order, track"
                            />
                            <span className="wa-field-hint">Any customer message containing one of these phrases starts this flow.</span>
                          </div>
                        )}
                      </>
                    )}

                    <div className="wa-field">
                      <label htmlFor="wa-insp-desc">
                        {selectedNode.type === "message"
                          ? "WhatsApp Message Copy"
                          : selectedNode.type === "form"
                            ? "Prompt Question Sent to Customer"
                            : "Step Description / Notes"}
                      </label>
                      <textarea
                        id="wa-insp-desc"
                        rows={4}
                        value={selectedNode.description}
                        onChange={(e) => patchNode(selectedNode.id, { description: e.target.value })}
                      />
                      {(selectedNode.type === "message" || selectedNode.type === "form") && (
                        <div className="wa-var-pills">
                          {QUICK_VARIABLES.map((v) => (
                            <button
                              key={v}
                              type="button"
                              onClick={() =>
                                patchNode(selectedNode.id, {
                                  description: `${selectedNode.description}${selectedNode.description ? " " : ""}${v}`,
                                })
                              }
                            >
                              +{v}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <WhatsAppFlowStepInspector
                      key={selectedNode.id}
                      selectedNode={selectedNode}
                      nodes={nodes}
                      edges={edges}
                      selectedOutgoingEdges={selectedOutgoingEdges}
                      templates={templates}
                      triggerType={triggerType}
                      onPatchNode={patchNode}
                      onUpdateEdges={(nextEdges) => {
                        setEdges(nextEdges);
                        setDirty(true);
                      }}
                      onAddBranch={() => {
                        const target = nodes.find((n) => n.id !== selectedNode.id);
                        if (!target) return;
                        pushGraphMutation((prevNodes, prevEdges) => ({
                          nodes: prevNodes,
                          edges: [
                            ...prevEdges,
                            {
                              from: selectedNode.id,
                              to: target.id,
                              caseLabel: selectedOutgoingEdges.length === 0 ? "Option 1" : "Default Fallback",
                              matchKeywords: selectedOutgoingEdges.length === 0 ? "yes,1" : "default",
                            },
                          ],
                        }));
                      }}
                      onRemoveEdge={(edge) => {
                        pushGraphMutation((pn, pe) => ({
                          nodes: pn,
                          edges: pe.filter((item) => item !== edge),
                        }));
                      }}
                    />

                    {/* Connection management for current node */}
                    {selectedNode.type !== "condition" && (
                      <div className="wa-field">
                        <label htmlFor="wa-insp-next-step">Connect Next Step</label>
                        <select
                          id="wa-insp-next-step"
                          value={selectedOutgoingEdges[0]?.to || ""}
                          onChange={(e) => {
                            const nextTarget = e.target.value;
                            pushGraphMutation((pn, pe) => ({
                              nodes: pn,
                              edges: [
                                ...pe.filter((item) => item.from !== selectedNode.id),
                                ...(nextTarget ? [{ from: selectedNode.id, to: nextTarget }] : []),
                              ],
                            }));
                          }}
                        >
                          <option value="">End of journey (no next step)</option>
                          {nodes
                            .filter((n) => n.id !== selectedNode.id)
                            .map((n) => (
                              <option key={n.id} value={n.id}>
                                → {n.title}
                              </option>
                            ))}
                        </select>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDeleteNode(selectedNode.id)}
                      className="w-full rounded-lg border border-rose-200 bg-rose-50 py-2 text-[11.5px] font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-400"
                    >
                      Delete Step
                    </button>
                  </>
                ) : (
                  <div className="space-y-2.5">
                    <h4 className="text-[12.5px] font-bold">Launch Readiness ({issues.length} notes)</h4>
                    {issues.length === 0 ? (
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-[12px] text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
                        ✓ All nodes, branches, keywords, and integrations look clean and ready to activate!
                      </div>
                    ) : (
                      issues.map((issue) => (
                        <button
                          key={issue.id}
                          type="button"
                          onClick={() => {
                            if (issue.nodeId) setSelectedId(issue.nodeId);
                          }}
                          className="w-full rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-left text-[11.5px] text-amber-950 hover:bg-amber-100 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200"
                        >
                          <span className="font-bold uppercase">{issue.severity}:</span> {issue.message}
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            </aside>
          )}
        </div>
      )}

      {/* TAB 2: Interactive WhatsApp Phone Simulator */}
      {studioTab === "simulator" && (
        <div className="wa-secondary-scroll">
          <div className="wa-sim-grid">
            <div className="wa-phone-frame">
              <div className="wa-phone-header">
                <div className="flex items-center gap-2.5">
                  <span className="grid size-8 place-items-center rounded-full bg-white/20 text-[13px] font-bold">
                    WA
                  </span>
                  <div>
                    <strong className="block text-[13px]">{name || "WhatsApp Bot"}</strong>
                    <small className="block text-[10.5px] opacity-85">
                      Interactive Dry-Run Simulator {simSwitchedHuman ? "· Handed over to Agent" : ""}
                    </small>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowLiveTestDialog(true)}
                    className="rounded-md bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/25"
                  >
                    📲 Real Phone
                  </button>
                  <button
                    type="button"
                    onClick={resetSimulator}
                    className="rounded-md bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/25"
                  >
                    Restart
                  </button>
                </div>
              </div>

              <div className="wa-phone-messages">
                {simMessages.length === 0 ? (
                  <div className="my-auto text-center text-[12px] text-slate-600">
                    Send <strong>{(triggerKeyword || "HI").split(",")[0].trim()}</strong> or tap a test phrase below to step through the entire flow interactively.
                  </div>
                ) : (
                  simMessages.map((msg) => (
                    <div key={msg.id} className={msg.sender === "user" ? "wa-phone-msg-in" : "wa-phone-msg-out"}>
                      {msg.media && (
                        <div className="mb-1.5 rounded bg-slate-100 px-2 py-1 text-[10.5px] font-semibold text-slate-600">
                          📎 Attached {msg.media.type}: {msg.media.url}
                        </div>
                      )}
                      {msg.sender === "bot" && msg.templatePreview && (
                        <div className="mb-1.5 rounded border border-indigo-200 bg-indigo-50 px-2 py-1 text-[10px] font-bold text-indigo-800">
                          📄 WABA Template: {msg.templatePreview.name} ({msg.templatePreview.language})
                        </div>
                      )}
                      <div>{msg.text}</div>
                      {msg.sender === "bot" && msg.buttons && msg.buttons.length > 0 && (
                        <div className="mt-2 grid gap-1 border-t border-slate-100 pt-1.5">
                          {msg.buttons.map((b) => (
                            <button
                              key={b.id}
                              type="button"
                              disabled={simBusy}
                              onClick={() => void runSimulationTurn(b.title)}
                              className="rounded-md border border-slate-200 bg-slate-50 py-1.5 text-[11.5px] font-semibold text-sky-700 hover:bg-sky-50"
                            >
                              {b.title}
                            </button>
                          ))}
                        </div>
                      )}
                      {msg.sender === "bot" && msg.listSections && msg.listSections.length > 0 && (
                        <div className="mt-2 space-y-1.5 border-t border-slate-100 pt-1.5">
                          <div className="text-[10.5px] font-bold uppercase tracking-wide text-sky-700">
                            ☰ {msg.listButtonText || "Select an Option"}
                          </div>
                          {msg.listSections.map((sec, sIdx) => (
                            <div key={`${msg.id}-sec-${sIdx}`} className="space-y-1">
                              <div className="text-[10px] font-bold text-slate-400">{sec.title}</div>
                              {sec.rows.map((row) => (
                                <button
                                  key={row.id}
                                  type="button"
                                  disabled={simBusy}
                                  onClick={() => void runSimulationTurn(row.title)}
                                  className="block w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-left text-[11px] hover:bg-sky-50"
                                >
                                  <strong className="block font-semibold text-sky-800">{row.title}</strong>
                                  {row.description && (
                                    <span className="block text-[10px] text-slate-500">{row.description}</span>
                                  )}
                                </button>
                              ))}
                            </div>
                          ))}
                        </div>
                      )}
                      {msg.sender === "bot" && msg.ctaButton && (
                        <div className="mt-2 border-t border-slate-100 pt-1.5">
                          <a
                            href={msg.ctaButton.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex w-full items-center justify-center gap-1 rounded-md border border-sky-200 bg-sky-50 py-1.5 text-[11.5px] font-semibold text-sky-700 hover:bg-sky-100"
                          >
                            ↗ {msg.ctaButton.label}
                          </a>
                        </div>
                      )}
                      <span className="mt-1 block text-right text-[9.5px] text-slate-400">{msg.time}</span>
                    </div>
                  ))
                )}
              </div>

              {simAwaitingType === "delay" && simAwaitingNodeId && (
                <div className="flex items-center justify-between gap-2 border-t border-amber-200 bg-amber-50 px-3 py-2 text-[11.5px] text-amber-900">
                  <span>⏳ Wait timer paused ({simAwaitingDelayLabel || "drip delay"})</span>
                  <button
                    type="button"
                    disabled={simBusy}
                    onClick={() => void runSimulationTurn("", { fastForwardDelay: true })}
                    className="rounded-md bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-700"
                  >
                    ⏭ Fast-Forward Wait
                  </button>
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void runSimulationTurn();
                }}
                className="flex items-center gap-2 border-t border-slate-200 bg-white p-2.5 dark:border-zinc-800 dark:bg-zinc-900"
              >
                <input
                  aria-label="Simulated customer WhatsApp message"
                  value={simInput}
                  onChange={(e) => setSimInput(e.target.value)}
                  placeholder="Type reply (e.g. hi, Browse Catalog, #1001)..."
                  className="h-9 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 text-[12.5px] dark:border-zinc-800 dark:bg-zinc-950"
                />
                <button type="submit" disabled={simBusy} className="wa-top-btn wa-top-btn-primary">
                  {simBusy ? "..." : "Send"}
                </button>
              </form>
            </div>

            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
                <h3 className="text-[14px] font-bold">Quick Test Triggers & Persona</h3>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div className="wa-field">
                    <label htmlFor="wa-sim-name">Customer Name</label>
                    <input
                      id="wa-sim-name"
                      value={simCustomerName}
                      onChange={(e) => setSimCustomerName(e.target.value)}
                    />
                  </div>
                  <div className="wa-field">
                    <label htmlFor="wa-sim-phone">Customer Phone</label>
                    <input
                      id="wa-sim-phone"
                      value={simCustomerPhone}
                      onChange={(e) => setSimCustomerPhone(e.target.value)}
                    />
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[
                    (triggerKeyword || "HI").split(",")[0].trim(),
                    ...(triggerType === "ctwa_ad" ? ["Hi! Saw your ad for a VIP demo"] : []),
                    "Browse Catalog",
                    "Track Order",
                    "#1001",
                    "alex@company.com",
                    "Confirm COD",
                  ]
                    .filter(Boolean)
                    .map((phrase, i) => (
                      <button
                        key={`sim-pill-${i}`}
                        type="button"
                        disabled={simBusy}
                        onClick={() => void runSimulationTurn(phrase)}
                        className="wa-top-btn text-[11px]"
                      >
                        Try “{phrase}”
                      </button>
                    ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex items-center justify-between">
                  <h3 className="text-[14px] font-bold">Execution Trace ({simTrace.length})</h3>
                  {simAwaitingNodeId && (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                      Waiting on: {simAwaitingNodeId}
                    </span>
                  )}
                </div>
                {simTrace.length === 0 ? (
                  <p className="mt-2 text-[12px] text-slate-500">
                    Step trace will appear here showing which nodes executed and whether connected store data or sample fallback was used.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {simTrace.map((t, i) => (
                      <li key={`trace-${i}`} className="flex items-start justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-[11.5px] dark:border-zinc-800 dark:bg-zinc-950">
                        <div>
                          <strong className="font-bold">{t.title}</strong>
                          <p className="text-slate-600 dark:text-zinc-400">{t.detail}</p>
                        </div>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[9.5px] font-bold uppercase ${t.mode === "live_store"
                            ? "bg-emerald-100 text-emerald-800"
                            : t.mode === "simulated"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-slate-200 text-slate-700"
                            }`}
                        >
                          {t.mode || "logic"}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {Object.keys(simFlowCtx).length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
                  <h3 className="text-[13px] font-bold">Session Variables (flowCtx)</h3>
                  <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {Object.entries(simFlowCtx).map(([k, v]) => (
                      <div key={k} className="rounded bg-slate-50 px-2.5 py-1.5 text-[11px] dark:bg-zinc-950">
                        <span className="font-mono text-slate-500">{`{{${k}}}`}:</span>{" "}
                        <strong className="break-all">{String(v)}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Triggers, Connected Line, Store Binding & Webhooks */}
      {studioTab === "settings" && (
        <div className="wa-secondary-scroll">
          <div className="mx-auto grid max-w-5xl grid-cols-1 gap-5 md:grid-cols-2">
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <h3 className="text-[15px] font-bold">Trigger & Line Configuration</h3>
              <div className="wa-field">
                <label htmlFor="wa-set-desc">Flow Description</label>
                <textarea
                  id="wa-set-desc"
                  rows={2}
                  value={description}
                  onChange={(e) => { setDescription(e.target.value); setDirty(true); }}
                />
              </div>
              <div className="wa-field">
                <label htmlFor="wa-set-trig-type">Trigger Mode</label>
                <select
                  id="wa-set-trig-type"
                  value={triggerType}
                  onChange={(e) => { setTriggerType(e.target.value as WhatsAppFlowTriggerType); setDirty(true); }}
                >
                  <option value="keyword">Inbound Keyword Match</option>
                  <option value="ctwa_ad">📣 Click-to-WhatsApp Meta Ad Referral</option>
                  <option value="any_message">Any Inbound Message</option>
                  <option value="new_contact">First Message from New Contact</option>
                  <option value="campaign_response">Campaign Reply</option>
                  <option value="order_created">E-Commerce: Order Created Webhook</option>
                  <option value="cart_abandoned">E-Commerce: Cart Abandoned Webhook</option>
                  <option value="order_shipped">E-Commerce: Order Shipped Webhook</option>
                  <option value="cod_confirmation">E-Commerce: COD Verification Webhook</option>
                  <option value="order_delivered">E-Commerce: Order Delivered Webhook</option>
                  <option value="webhook">Custom External Webhook</option>
                </select>
              </div>
              <div className="wa-field">
                <label htmlFor="wa-set-keywords">Keywords (comma-separated)</label>
                <input
                  id="wa-set-keywords"
                  value={triggerKeyword}
                  onChange={(e) => { setTriggerKeyword(e.target.value); setDirty(true); }}
                  placeholder="shop, track, order, hi"
                />
              </div>
              <div className="wa-field">
                <label htmlFor="wa-set-line">Assigned WhatsApp Business Number</label>
                <select
                  id="wa-set-line"
                  value={phoneNumberId}
                  onChange={(e) => { setPhoneNumberId(e.target.value); setDirty(true); }}
                >
                  <option value="">All Connected WhatsApp Numbers</option>
                  {accounts.map((acc) => (
                    <option key={acc.accountId} value={acc.phoneNumberId || acc.accountId}>
                      {acc.displayPhoneNumber} ({acc.verifiedName || acc.label || "WABA"})
                    </option>
                  ))}
                </select>
              </div>
              <div className="wa-field">
                <label htmlFor="wa-set-ecom">Default E-Commerce Store</label>
                <select
                  id="wa-set-ecom"
                  value={ecommerceStoreProvider}
                  onChange={(e) => { setEcommerceStoreProvider(e.target.value); setDirty(true); }}
                >
                  <option value="">Auto-detect primary store</option>
                  {stores.map((s) => (
                    <option key={s.provider} value={s.provider}>
                      {s.platformLabel} {s.connected ? `(${s.storeName})` : "(not connected yet)"}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <h3 className="text-[15px] font-bold">E-Commerce Inbound Webhook Endpoint</h3>
              <p className="text-[12px] text-slate-500 dark:text-zinc-400">
                Paste this URL into Shopify Webhooks, WooCommerce Webhooks, Shiprocket, or Zapier/Make to trigger this WhatsApp Flow automatically on store events.
              </p>
              <div className="wa-field">
                <label htmlFor="wa-set-wh-url">Signed Webhook URL (POST JSON)</label>
                <input
                  id="wa-set-wh-url"
                  readOnly
                  value={webhookEndpoint || "Save flow first to generate signed webhook URL."}
                  onFocus={(e) => e.currentTarget.select()}
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={!webhookEndpoint} onClick={() => void copyWebhookUrl()} className="wa-top-btn">
                  Copy Webhook URL
                </button>
                <button type="button" disabled={!activeFlowId || busy} onClick={() => void handleRotateSecret()} className="wa-top-btn">
                  Rotate Secret
                </button>
                <button
                  type="button"
                  onClick={() => setEcomDialogState({ open: true, provider: "shopify" })}
                  className="wa-top-btn wa-top-btn-ecom"
                >
                  Open E-Commerce Hub
                </button>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] dark:border-zinc-800 dark:bg-zinc-950">
                <strong className="block text-slate-700 dark:text-zinc-200">
                  Accepted Payload Variables ({templates.length} approved WABA templates synced)
                </strong>
                <p className="mt-1 font-mono text-[10.5px] text-slate-600 dark:text-zinc-400">
                  {`{"phone":"+919876543210","customer_name":"Alex","order_number":"#1001","fulfillment_status":"shipped","tracking_url":"https://...","cart_url":"https://...","coupon_code":"SAVE10"}`}
                </p>
              </div>

              {activeFlowRecord && (
                <div className="flex items-center justify-between border-t border-slate-100 pt-4 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => void handleDuplicateFlow(activeFlowRecord._id)}
                    className="wa-top-btn"
                  >
                    Duplicate Flow
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteFlow(activeFlowRecord)}
                    className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-[12px] font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-400"
                  >
                    Delete Flow
                  </button>
                </div>
              )}
            </div>
          </div>

          <WhatsAppFlowGrowthTools
            key={`${activeFlowId}:${triggerType}:${triggerKeyword}`}
            activeFlowId={activeFlowId}
            flowName={name}
            triggerKeyword={triggerKeyword}
            triggerType={triggerType}
            flowStatus={status}
            accounts={accounts}
            selectedPhoneNumberId={phoneNumberId}
            stores={stores}
            preferredProvider={ecommerceStoreProvider}
            defaultPublicWebhookUrl={resolvedWebhookBase}
            onNotice={setNotice}
            onError={setError}
          />
        </div>
      )}

      <CreateWhatsAppFlowDialog
        open={showCreateDialog}
        busy={busy}
        connectedStores={stores}
        onClose={() => setShowCreateDialog(false)}
        onGenerateWithAi={(p, s) => handleGenerateWithAi(p, s, true)}
        onCreateFromBlueprint={handleCreateFromBlueprint}
        onCreateBlank={handleCreateBlank}
      />

      <EcommerceStoreHubDialog
        open={ecomDialogState.open}
        initialProvider={ecomDialogState.provider}
        stores={stores}
        onClose={() => setEcomDialogState((prev) => ({ ...prev, open: false }))}
        onStoresChanged={setStores}
      />

      <LivePhoneTestDialog
        open={showLiveTestDialog}
        flowName={name}
        triggerKeyword={triggerKeyword}
        triggerType={triggerType}
        accounts={accounts}
        webhookBaseUrl={resolvedWebhookBase}
        flowId={activeFlowId}
        hasUnsavedChanges={dirty}
        senderPhoneNumberId={phoneNumberId}
        webhookSecret={activeFlowRecord?.webhookSecret}
        onClose={() => setShowLiveTestDialog(false)}
        onSuccess={(msg) => setNotice(msg)}
      />
    </div>
  );
}
