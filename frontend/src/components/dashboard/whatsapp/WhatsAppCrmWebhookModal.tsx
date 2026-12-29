"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { API_URL } from "@/lib/apiBase";
import {
  whatsappCrmWebhookApi,
  type WebhookDelivery,
  type WebhookEndpoint,
  type WebhookEvent,
} from "@/lib/developer";

const WHATSAPP_EVENTS: Array<{
  id: WebhookEvent;
  label: string;
  description: string;
}> = [
    {
      id: "whatsapp.message.received",
      label: "WhatsApp message received",
      description: "Every inbound query with contact name, phone, source, sourceId & referral data.",
    },
    {
      id: "whatsapp.form.submitted",
      label: "WhatsApp form submitted",
      description: "Meta Flow / Flow Maker form submissions with all captured form fields.",
    },
    {
      id: "whatsapp.lead.analyzed",
      label: "WhatsApp lead analyzed",
      description: "Lead score, Hot/Warm/Cold classification, summary & extracted lead details.",
    },
  ];

const CUSTOM_FIELD_PRESETS: Array<{ key: string; placeholder: string }> = [
  { key: "source_id", placeholder: "crm_src_01" },
  { key: "crm_pipeline", placeholder: "WhatsApp Inbound" },
  { key: "source_system", placeholder: "vozon_whatsapp" },
  { key: "campaign_tag", placeholder: "Meta_Ads_Lead" },
];

const WHATSAPP_PAYLOAD_FIELDS: Array<{ group: string; field: string; desc: string }> = [
  { group: "Contact", field: "data.contactPhone / data.phone10 / data.e164Phone", desc: "Customer WhatsApp phone in E.164 (+91...) and 10-digit formats" },
  { group: "Contact", field: "data.name / data.contactName / data.customerPhone", desc: "WhatsApp profile name or customer-submitted form name & phone" },
  { group: "Query", field: "data.query / data.message / data.messageType", desc: "Inbound query text, interactive reply, or form response summary" },
  { group: "Meta Ad", field: "data.source / data.sourceId / data.adSourceId", desc: "Attribution source ('ctwa_ad', 'whatsapp_form', 'whatsapp_flow') & Meta Ad ID" },
  { group: "Meta Ad", field: "data.sourceType / data.sourceUrl / data.ctwaClid", desc: "Referral type ('ad'), Instagram/Facebook post URL & Meta Click ID" },
  { group: "Meta Ad", field: "data.adHeadline / data.adBody / data.adVideoUrl", desc: "Ad headline, body copy, and video/image media URL from Referral Data" },
  { group: "Meta Ad", field: "data.referral.*", desc: "Raw Meta referral object (source_id, source_url, source_type, headline, body, video_url)" },
  { group: "Flow & Form", field: "data.flowId / data.flowName / data.formFields", desc: "Triggered Flow ID/name & key-value answers from Meta Flows or Flow forms" },
  { group: "Location", field: "data.location.*", desc: "Shared GPS coordinates: latitude, longitude, mapsUrl, address" },
  { group: "AI Lead", field: "data.leadAnalysis.*", desc: "temperature (hot/warm/cold), score (0-100), summary, reason, extractedDetails" },
  { group: "Custom", field: "data.webhookCustomFields / data.customData", desc: "Your fixed key-value CRM fields merged with live dynamic lead data" },
];

const NODE_VERIFY_SNIPPET = `import { createHmac, timingSafeEqual } from "node:crypto";

// Express example: receive & verify Vozon WhatsApp CRM Webhook
app.post("/webhooks/whatsapp-leads", express.raw({ type: "application/json" }), (req, res) => {
  const signature = String(req.headers["x-ai-voice-signature"] || "").replace(/^v1=/, "");
  const expected = createHmac("sha256", process.env.VOZON_WEBHOOK_SECRET)
    .update(req.body)
    .digest("hex");

  if (!signature || signature.length !== expected.length ||
      !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
    return res.status(401).send("Invalid signature");
  }

  const { event, data } = JSON.parse(req.body.toString("utf8"));
  // Access lead query, contact, Meta Ad sourceId, formFields & customData:
  console.log({
    event,
    name: data.name,
    phone: data.phone10,
    query: data.query,
    source: data.source,
    sourceId: data.sourceId,
    sourceUrl: data.sourceUrl,
    customData: data.customData,
  });

  res.status(200).json({ ok: true });
});`;

const PYTHON_VERIFY_SNIPPET = `import hmac, hashlib, json
from flask import Flask, request, abort

@app.post("/webhooks/whatsapp-leads")
def receive_whatsapp_lead():
    raw = request.get_data()
    sig = request.headers.get("X-AI-Voice-Signature", "").removeprefix("v1=")
    expected = hmac.new(WEBHOOK_SECRET.encode(), raw, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(sig, expected):
        abort(401)

    payload = json.loads(raw.decode("utf-8"))
    data = payload["data"]
    # Example fields: data["name"], data["phone10"], data["query"], data["sourceId"], data["customData"]
    return {"ok": True}, 200`;

type CustomFieldRow = { id: string; key: string; value: string };

function rowsToRecord(rows: CustomFieldRow[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const row of rows) {
    const k = row.key.trim().replace(/[^A-Za-z0-9_.-]/g, "_").slice(0, 64);
    const v = row.value.trim().slice(0, 500);
    if (k && v) out[k] = v;
  }
  return out;
}

function recordToRows(record?: Record<string, string>): CustomFieldRow[] {
  if (!record || typeof record !== "object") return [{ id: "row-0", key: "", value: "" }];
  const entries = Object.entries(record).filter(([k, v]) => k && v);
  if (!entries.length) return [{ id: "row-0", key: "", value: "" }];
  return entries.map(([key, value], idx) => ({ id: `row-${idx}-${key}`, key, value }));
}

export function WhatsAppCrmWebhookModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [webhooks, setWebhooks] = useState<WebhookEndpoint[]>([]);
  const [deliveries, setDeliveries] = useState<WebhookDelivery[]>([]);
  const [createdSecret, setCreatedSecret] = useState("");
  const [modalTab, setModalTab] = useState<"endpoints" | "guide">("endpoints");
  const [snippetLang, setSnippetLang] = useState<"node" | "python">("node");

  // Composer / Edit state
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("WhatsApp CRM Sync");
  const [url, setUrl] = useState("");
  const [selectedEvents, setSelectedEvents] = useState<WebhookEvent[]>([
    "whatsapp.message.received",
    "whatsapp.form.submitted",
    "whatsapp.lead.analyzed",
  ]);
  const [customFieldRows, setCustomFieldRows] = useState<CustomFieldRow[]>([
    { id: "row-0", key: "source_system", value: "vozon_whatsapp" },
    { id: "row-1", key: "", value: "" },
  ]);

  const loadWebhooks = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await whatsappCrmWebhookApi.list();
      setWebhooks(res.webhooks || []);
      setDeliveries(res.deliveries || []);
      if (!(res.webhooks || []).length) {
        setComposerOpen(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load CRM webhooks.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
      void loadWebhooks();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open, loadWebhooks]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleClose = () => {
      dialog.returnValue = "";
      onClose();
    };
    dialog.addEventListener("close", handleClose);
    return () => dialog.removeEventListener("close", handleClose);
  }, [onClose]);

  const whatsappWebhooks = useMemo(
    () => webhooks.filter((w) => w.events.some((e) => e.startsWith("whatsapp."))),
    [webhooks],
  );
  const whatsappDeliveries = useMemo(
    () => deliveries.filter((d) => d.event.startsWith("whatsapp.")).slice(0, 10),
    [deliveries],
  );
  const customFieldsPreview = useMemo(() => rowsToRecord(customFieldRows), [customFieldRows]);

  const samplePayloadJson = useMemo(() => {
    return JSON.stringify(
      {
        id: "whatsapp.message.received:wamid.HBgM...",
        event: "whatsapp.message.received",
        createdAt: "2026-12-29T10:30:00.000Z",
        data: {
          channel: "whatsapp",
          eventType: "whatsapp.message.received",
          contactPhone: "+919876543210",
          phone10: "9876543210",
          name: "Aarav Sharma",
          query: "Hi, send pricing & catalog",
          messageType: "text",
          source: "ctwa_ad",
          sourceId: customFieldsPreview.source_id || "120250651013230724",
          sourceType: "ad",
          sourceUrl: "https://www.instagram.com/p/DhMvEmXs__z/",
          adSourceId: "120250651013230724",
          adHeadline: "Fresh Milk Only In Raipur",
          adBody: "Enjoy 3 days free milk with 4 days paid trial pack.",
          adVideoUrl: "https://video.xx.fbcdn.net/example.mp4",
          ctwaClid: "ctwa_clid_abc123",
          referral: {
            source_id: "120250651013230724",
            source_type: "ad",
            source_url: "https://www.instagram.com/p/DhMvEmXs__z/",
            headline: "Fresh Milk Only In Raipur",
            video_url: "https://video.xx.fbcdn.net/example.mp4",
          },
          flowId: "flow_123",
          flowName: "Sales Inquiry Flow",
          formFields: { customer_name: "Aarav Sharma", city: "Jaipur" },
          customData: {
            ...customFieldsPreview,
            adSourceId: "120250651013230724",
            customer_name: "Aarav Sharma",
          },
          webhookCustomFields: customFieldsPreview,
        },
      },
      null,
      2,
    );
  }, [customFieldsPreview]);

  function resetForm() {
    setEditingId(null);
    setName("WhatsApp CRM Sync");
    setUrl("");
    setSelectedEvents([
      "whatsapp.message.received",
      "whatsapp.form.submitted",
      "whatsapp.lead.analyzed",
    ]);
    setCustomFieldRows([
      { id: `row-${Date.now()}-0`, key: "source_system", value: "vozon_whatsapp" },
      { id: `row-${Date.now()}-1`, key: "", value: "" },
    ]);
  }

  function startEdit(hook: WebhookEndpoint) {
    setEditingId(hook._id);
    setName(hook.name);
    setUrl(hook.url);
    setSelectedEvents(hook.events);
    setCustomFieldRows(recordToRows(hook.customFields));
    setComposerOpen(true);
    setError("");
  }

  function toggleEvent(ev: WebhookEvent) {
    setSelectedEvents((curr) =>
      curr.includes(ev) ? curr.filter((x) => x !== ev) : [...curr, ev],
    );
  }

  function addCustomFieldRow(presetKey = "") {
    setCustomFieldRows((curr) => [
      ...curr,
      { id: `row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, key: presetKey, value: "" },
    ]);
  }

  function updateCustomFieldRow(id: string, patch: Partial<Pick<CustomFieldRow, "key" | "value">>) {
    setCustomFieldRows((curr) => curr.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }

  function removeCustomFieldRow(id: string) {
    setCustomFieldRows((curr) => (curr.length > 1 ? curr.filter((r) => r.id !== id) : [{ id: "row-0", key: "", value: "" }]));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim() || !selectedEvents.length) return;
    setSaving(true);
    setError("");
    setNotice("");
    const customFields = rowsToRecord(customFieldRows);
    try {
      if (editingId) {
        await whatsappCrmWebhookApi.update(editingId, {
          name: name.trim() || "WhatsApp CRM Webhook",
          url: url.trim(),
          events: selectedEvents,
          customFields,
        });
        setNotice("CRM webhook updated.");
      } else {
        const res = await whatsappCrmWebhookApi.create({
          name: name.trim() || "WhatsApp CRM Webhook",
          url: url.trim(),
          events: selectedEvents,
          customFields,
        });
        setCreatedSecret(res.secret);
        setNotice("CRM webhook created. Copy the signing secret below.");
      }
      resetForm();
      setComposerOpen(false);
      await loadWebhooks();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save CRM webhook.");
    } finally {
      setSaving(false);
    }
  }

  async function handleTest(hook: WebhookEndpoint) {
    setTestingId(hook._id);
    setError("");
    setNotice("");
    try {
      const testEvent = hook.events.find((e) => e.startsWith("whatsapp.")) || "whatsapp.message.received";
      const res = await whatsappCrmWebhookApi.test(hook._id, testEvent);
      await loadWebhooks();
      if (res.delivery?.status === "delivered") {
        setNotice(`Test payload delivered to ${hook.name} (HTTP ${res.delivery.responseStatus || 200}).`);
      } else {
        setError(res.delivery?.errorMessage || `Test webhook status: ${res.delivery?.status || "failed"}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send test payload.");
    } finally {
      setTestingId(null);
    }
  }

  async function handleToggle(hook: WebhookEndpoint) {
    setError("");
    try {
      await whatsappCrmWebhookApi.update(hook._id, { enabled: !hook.enabled });
      await loadWebhooks();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update webhook status.");
    }
  }

  async function handleDelete(hook: WebhookEndpoint) {
    setError("");
    try {
      await whatsappCrmWebhookApi.delete(hook._id);
      await loadWebhooks();
      setNotice(`Deleted "${hook.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete webhook.");
    }
  }

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setNotice(`${label} copied.`);
    } catch {
      setNotice(`Could not copy ${label.toLowerCase()}.`);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: "any" } as Record<string, string>)}
      onClick={(e) => {
        const dialog = dialogRef.current;
        if (!dialog || e.target !== dialog || "closedBy" in HTMLDialogElement.prototype) return;
        const rect = dialog.getBoundingClientRect();
        const inside =
          rect.top <= e.clientY &&
          e.clientY <= rect.top + rect.height &&
          rect.left <= e.clientX &&
          e.clientX <= rect.left + rect.width;
        if (!inside) dialog.close();
      }}
      className="m-auto w-[min(860px,calc(100vw-24px))] max-h-[90vh] overflow-hidden rounded-2xl border border-[#eaeaea] bg-white p-0 text-[#171717] shadow-2xl overscroll-contain backdrop:bg-black/45 backdrop:backdrop-blur-[2px] dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
    >
      <div className="flex max-h-[90vh] flex-col">
        <header className="flex items-start justify-between gap-4 border-b border-[#eaeaea] px-5 py-4 dark:border-zinc-800">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
              CRM Sync · Channel: WhatsApp
            </span>
            <h1 id={titleId} className="mt-1 text-[17px] font-semibold text-[#171717] dark:text-white">
              WhatsApp CRM Webhook
            </h1>
            <p className="mt-0.5 text-[12.5px] text-[#71717a] dark:text-zinc-400">
              Push every inbound WhatsApp query, name, phone, Meta Ad Source ID, form response & custom CRM fields in real time.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border border-[#eaeaea] bg-[#fafafa] p-0.5 text-[12px] font-semibold dark:border-zinc-800 dark:bg-zinc-900">
              <button
                type="button"
                onClick={() => setModalTab("endpoints")}
                className={`rounded-md px-2.5 py-1 transition ${modalTab === "endpoints" ? "bg-white text-[#171717] shadow-2xs dark:bg-zinc-800 dark:text-white" : "text-[#71717a] hover:text-[#171717] dark:text-zinc-400"}`}
              >
                Endpoints
              </button>
              <button
                type="button"
                onClick={() => setModalTab("guide")}
                className={`rounded-md px-2.5 py-1 transition ${modalTab === "guide" ? "bg-white text-[#2563eb] shadow-2xs dark:bg-zinc-800 dark:text-blue-400" : "text-[#71717a] hover:text-[#171717] dark:text-zinc-400"}`}
              >
                Developer Guide
              </button>
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Close CRM webhook dialog"
              className="grid size-8 place-items-center rounded-lg border border-[#eaeaea] text-sm font-semibold text-[#52525b] hover:bg-[#f4f4f5] dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-900"
            >
              ✕
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4 overscroll-contain">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
              {error}
            </div>
          )}
          {notice && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[12.5px] font-medium text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
              {notice}
            </div>
          )}

          {createdSecret && (
            <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 dark:border-emerald-800 dark:bg-emerald-950/40">
              <p className="text-[12.5px] font-semibold text-emerald-900 dark:text-emerald-200">
                Signing Secret (shown once — verify header <code className="rounded bg-white px-1 py-0.5 text-[11px] dark:bg-zinc-900">X-AI-Voice-Signature</code>)
              </p>
              <div className="mt-2 flex items-center gap-2">
                <code className="min-w-0 flex-1 truncate rounded-md border border-emerald-200 bg-white px-2.5 py-1.5 text-[12px] dark:border-zinc-800 dark:bg-zinc-900">
                  {createdSecret}
                </code>
                <button
                  type="button"
                  onClick={() => void copyText(createdSecret, "Webhook secret")}
                  className="h-8 shrink-0 rounded-md bg-emerald-700 px-3 text-[12px] font-semibold text-white hover:bg-emerald-800"
                >
                  Copy
                </button>
              </div>
            </div>
          )}

          {modalTab === "guide" ? (
            <div className="space-y-4">
              <section className="rounded-xl border border-[#eaeaea] bg-[#fafafa] p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
                <h2 className="text-[13.5px] font-semibold text-[#171717] dark:text-white">
                  1. Your WhatsApp CRM API Endpoints
                </h2>
                <p className="mt-1 text-[12px] text-[#71717a] dark:text-zinc-400">
                  Use the Endpoints tab for no-code setup, or use your{" "}
                  <a href="/docs/whatsapp-api" target="_blank" rel="noreferrer" className="font-semibold text-[#2563eb] underline">
                    WhatsApp CRM Guide
                  </a>{" "}
                  or{" "}
                  <a href="/docs/api" target="_blank" rel="noreferrer" className="font-semibold text-[#2563eb] underline">
                    API Reference
                  </a>{" "}
                  with your Developer API Key (<code>Authorization: Bearer avp_...</code>).
                </p>
                <div className="mt-3 space-y-1.5 font-mono text-[11.5px]">
                  {[
                    ["GET", `${API_URL || ""}/api/v1/whatsapp/leads`, "Pull WhatsApp leads, Meta Ad Source IDs & Lead Analyzer scores (API Key)"],
                    ["GET", `${API_URL || ""}/api/v1/whatsapp/leads/:conversationId`, "Pull single lead transcript & form submissions (API Key)"],
                    ["GET", `${API_URL || ""}/api/v1/whatsapp/form-submissions`, "Pull submitted WhatsApp Flow/Meta Forms (API Key)"],
                    ["GET", `${API_URL || ""}/api/v1/whatsapp/crm-webhooks`, "List WhatsApp CRM webhooks & delivery logs"],
                    ["POST", `${API_URL || ""}/api/v1/whatsapp/crm-webhooks`, "Create WhatsApp webhook (url, events, customFields)"],
                    ["POST", `${API_URL || ""}/api/v1/whatsapp/crm-webhooks/:webhookId/test`, "Send a signed WhatsApp CRM test payload"],
                  ].map(([method, endpointUrl, desc]) => (
                    <div
                      key={`${method}-${endpointUrl}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e4e4e7] bg-white px-3 py-2 dark:border-zinc-800 dark:bg-zinc-950"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="mr-2 rounded bg-blue-50 px-1.5 py-0.5 text-[10.5px] font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                          {method}
                        </span>
                        <span className="break-all text-[#171717] dark:text-zinc-100">{endpointUrl}</span>
                        <p className="mt-0.5 font-sans text-[11px] text-[#71717a] dark:text-zinc-400">{desc}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void copyText(endpointUrl, `${method} endpoint URL`)}
                        className="shrink-0 rounded border border-[#e4e4e7] px-2 py-1 font-sans text-[11px] font-medium text-[#52525b] hover:bg-[#f4f4f5] dark:border-zinc-700 dark:text-zinc-300"
                      >
                        Copy
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-xl border border-[#eaeaea] bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
                <h2 className="text-[13.5px] font-semibold text-[#171717] dark:text-white">
                  2. How to Connect Your CRM (4 Steps)
                </h2>
                <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-[12px] leading-relaxed text-[#3f3f46] dark:text-zinc-300">
                  <li>Open the <strong>Endpoints</strong> tab and paste your CRM&apos;s incoming webhook <strong>POST URL</strong> (any CRM, webhook receiver, or integration API).</li>
                  <li>Pick which WhatsApp events you want: <code>whatsapp.message.received</code>, <code>whatsapp.form.submitted</code>, or <code>whatsapp.lead.analyzed</code>.</li>
                  <li>Optional: add fixed <strong>Custom CRM Fields</strong> (e.g. <code>source_id</code>, <code>crm_pipeline</code>, <code>source_system</code>). Every webhook carries them inside <code>data.webhookCustomFields</code> and <code>data.customData</code>.</li>
                  <li>Save to get your <code>whsec_...</code> secret, click <strong>Send Test</strong>, and ensure your endpoint returns <code>HTTP 2xx</code> within 10s (failed deliveries retry 5 times: 1m, 5m, 30m, 2h, 12h).</li>
                </ol>
                <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                  <span className="rounded bg-[#f4f4f5] px-2 py-1 font-mono dark:bg-zinc-900">Header: X-AI-Voice-Event</span>
                  <span className="rounded bg-[#f4f4f5] px-2 py-1 font-mono dark:bg-zinc-900">Header: X-AI-Voice-Delivery</span>
                  <span className="rounded bg-[#f4f4f5] px-2 py-1 font-mono dark:bg-zinc-900">Header: X-AI-Voice-Signature: v1=...</span>
                </div>
              </section>

              <section className="rounded-xl border border-[#eaeaea] bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
                <h2 className="text-[13.5px] font-semibold text-[#171717] dark:text-white">
                  3. Data Fields Sent to Your CRM
                </h2>
                <div className="mt-2 overflow-hidden rounded-lg border border-[#eaeaea] dark:border-zinc-800">
                  <table className="w-full text-left text-[11.5px]">
                    <thead className="bg-[#fafafa] text-[#52525b] dark:bg-zinc-900 dark:text-zinc-400">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Group</th>
                        <th className="px-3 py-2 font-semibold">JSON Field(s)</th>
                        <th className="px-3 py-2 font-semibold">Description</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eaeaea] dark:divide-zinc-800">
                      {WHATSAPP_PAYLOAD_FIELDS.map((row) => (
                        <tr key={row.field}>
                          <td className="whitespace-nowrap px-3 py-2 font-semibold text-[#2563eb] dark:text-blue-400">{row.group}</td>
                          <td className="px-3 py-2 font-mono text-[11px] text-[#171717] dark:text-zinc-200">{row.field}</td>
                          <td className="px-3 py-2 text-[#52525b] dark:text-zinc-400">{row.desc}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="rounded-xl border border-[#eaeaea] bg-[#0f172a] p-4 text-slate-100 dark:border-zinc-800">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    4. Sample Payload JSON (Including Meta Ad Source ID)
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyText(samplePayloadJson, "Sample JSON")}
                    className="rounded border border-white/15 bg-white/10 px-2 py-0.5 text-[11px] font-medium text-white hover:bg-white/20"
                  >
                    Copy JSON
                  </button>
                </div>
                <pre className="max-h-60 overflow-auto text-[11.5px] leading-5 text-slate-200">
                  {samplePayloadJson}
                </pre>
              </section>

              <section className="rounded-xl border border-[#eaeaea] bg-[#0f172a] p-4 text-slate-100 dark:border-zinc-800">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    5. Webhook Signature Verification Code
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSnippetLang("node")}
                      className={`rounded px-2 py-0.5 text-[11px] font-medium ${snippetLang === "node" ? "bg-blue-600 text-white" : "bg-white/10 text-slate-300"}`}
                    >
                      Node.js
                    </button>
                    <button
                      type="button"
                      onClick={() => setSnippetLang("python")}
                      className={`rounded px-2 py-0.5 text-[11px] font-medium ${snippetLang === "python" ? "bg-blue-600 text-white" : "bg-white/10 text-slate-300"}`}
                    >
                      Python
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(
                          snippetLang === "node" ? NODE_VERIFY_SNIPPET : PYTHON_VERIFY_SNIPPET,
                          `${snippetLang} verification code`,
                        )
                      }
                      className="rounded border border-white/15 bg-white/10 px-2 py-0.5 text-[11px] font-medium text-white hover:bg-white/20"
                    >
                      Copy Code
                    </button>
                  </div>
                </div>
                <pre className="max-h-64 overflow-auto text-[11.5px] leading-5 text-slate-200">
                  {snippetLang === "node" ? NODE_VERIFY_SNIPPET : PYTHON_VERIFY_SNIPPET}
                </pre>
              </section>
            </div>
          ) : (
            <>

              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-[14px] font-semibold text-[#171717] dark:text-white">
                    Connected CRM Endpoints ({whatsappWebhooks.length})
                  </h2>
                  <p className="text-[12px] text-[#71717a] dark:text-zinc-400">
                    Works with any CRM, Lead Management tool, Google Sheets, Pabbly, Zapier, n8n, or REST API.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (composerOpen && editingId) resetForm();
                    setComposerOpen((c) => !c);
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#2563eb] px-3 text-[12.5px] font-semibold text-white hover:bg-[#1d4ed8]"
                >
                  {composerOpen ? "Cancel" : "+ Add CRM Webhook"}
                </button>
              </div>

              {composerOpen && (
                <form
                  onSubmit={(e) => void handleSave(e)}
                  className="space-y-4 rounded-xl border border-[#eaeaea] bg-[#fafafa] p-4 dark:border-zinc-800 dark:bg-zinc-900/60"
                >
                  <div className="grid gap-3 sm:grid-cols-[200px_minmax(0,1fr)]">
                    <label className="grid gap-1">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-[#52525b] dark:text-zinc-400">
                        CRM / Endpoint Name
                      </span>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="My CRM Webhook"
                        className="h-9 rounded-lg border border-[#e4e4e7] bg-white px-3 text-[12.5px] outline-none focus:border-[#2563eb] dark:border-zinc-700 dark:bg-zinc-950"
                      />
                    </label>
                        <label className="grid gap-1">
                          <span className="text-[11px] font-semibold uppercase tracking-wide text-[#52525b] dark:text-zinc-400">
                            CRM Webhook URL (POST)
                          </span>
                          <input
                            type="url"
                            required
                            value={url}
                            onChange={(e) => setUrl(e.target.value)}
                            placeholder="https://crm.yourdomain.com/webhooks/whatsapp-leads"
                            className="h-9 rounded-lg border border-[#e4e4e7] bg-white px-3 text-[12.5px] outline-none focus:border-[#2563eb] dark:border-zinc-700 dark:bg-zinc-950"
                          />
                        </label>
                      </div>

                      <div>
                        <span className="block text-[11px] font-semibold uppercase tracking-wide text-[#52525b] dark:text-zinc-400">
                          Trigger Events
                        </span>
                        <div className="mt-1.5 grid gap-2 sm:grid-cols-3">
                          {WHATSAPP_EVENTS.map((ev) => {
                            const active = selectedEvents.includes(ev.id);
                            return (
                              <label
                                key={ev.id}
                                className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 text-left transition ${active
                                  ? "border-[#2563eb] bg-white shadow-2xs dark:bg-zinc-950"
                                  : "border-[#e4e4e7] bg-white/60 dark:border-zinc-800 dark:bg-zinc-950/40"
                                  }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={active}
                                  onChange={() => toggleEvent(ev.id)}
                                  className="mt-0.5 accent-[#2563eb]"
                                />
                                <span className="min-w-0">
                                  <span className="block text-[12px] font-semibold text-[#171717] dark:text-white">
                                    {ev.label}
                                  </span>
                                  <span className="mt-0.5 block text-[11px] leading-snug text-[#71717a] dark:text-zinc-400">
                                    {ev.description}
                                  </span>
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="block text-[11px] font-semibold uppercase tracking-wide text-[#52525b] dark:text-zinc-400">
                              Custom CRM Fields (Key / Value included in every webhook)
                            </span>
                            <span className="text-[11px] text-[#71717a] dark:text-zinc-400">
                              Add fixed fields like source_id, pipeline, or campaign tag alongside live customer query & Meta Ad attribution.
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {CUSTOM_FIELD_PRESETS.map((preset) => (
                              <button
                                key={preset.key}
                                type="button"
                                onClick={() => addCustomFieldRow(preset.key)}
                                className="rounded-md border border-[#e4e4e7] bg-white px-2 py-0.5 text-[11px] font-medium text-[#52525b] hover:border-[#2563eb] hover:text-[#2563eb] dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                              >
                                + {preset.key}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="mt-2 space-y-2">
                          {customFieldRows.map((row) => (
                            <div key={row.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto] gap-2">
                              <input
                                type="text"
                                value={row.key}
                                onChange={(e) => updateCustomFieldRow(row.id, { key: e.target.value })}
                                placeholder="Field key (e.g. source_id)"
                                aria-label="Custom field key"
                                className="h-8.5 rounded-lg border border-[#e4e4e7] bg-white px-2.5 text-[12px] outline-none focus:border-[#2563eb] dark:border-zinc-700 dark:bg-zinc-950"
                              />
                              <input
                                type="text"
                                value={row.value}
                                onChange={(e) => updateCustomFieldRow(row.id, { value: e.target.value })}
                                placeholder="Value (e.g. WA_LEADS_2026)"
                                aria-label="Custom field value"
                                className="h-8.5 rounded-lg border border-[#e4e4e7] bg-white px-2.5 text-[12px] outline-none focus:border-[#2563eb] dark:border-zinc-700 dark:bg-zinc-950"
                              />
                              <button
                                type="button"
                                onClick={() => removeCustomFieldRow(row.id)}
                                aria-label="Remove custom field"
                                className="grid size-8.5 place-items-center rounded-lg border border-[#e4e4e7] bg-white text-[12px] text-[#71717a] hover:bg-rose-50 hover:text-rose-600 dark:border-zinc-700 dark:bg-zinc-950"
                              >
                                ✕
                              </button>
                            </div>
                          ))}
                          <button
                            type="button"
                            onClick={() => addCustomFieldRow("")}
                            className="text-[12px] font-semibold text-[#2563eb] hover:underline"
                          >
                            + Add another field
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-1">
                        {editingId && (
                          <button
                            type="button"
                            onClick={() => {
                              resetForm();
                              setComposerOpen(false);
                            }}
                            className="h-8.5 rounded-lg border border-[#e4e4e7] bg-white px-3 text-[12px] font-medium text-[#52525b] dark:border-zinc-700 dark:bg-zinc-950"
                          >
                            Cancel Edit
                          </button>
                        )}
                        <button
                          type="submit"
                          disabled={saving || !url.trim() || !selectedEvents.length}
                          className="h-8.5 rounded-lg bg-[#171717] px-4 text-[12.5px] font-semibold text-white hover:bg-black disabled:opacity-50 dark:bg-white dark:text-black"
                        >
                          {saving ? "Saving..." : editingId ? "Update CRM Webhook" : "Save CRM Webhook"}
                        </button>
                      </div>
                    </form>
                  )}

                  {loading ? (
                    <div className="py-8 text-center text-[12.5px] text-[#71717a]">Loading webhooks...</div>
                  ) : whatsappWebhooks.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#e4e4e7] p-6 text-center text-[12.5px] text-[#71717a] dark:border-zinc-800">
                      No WhatsApp CRM webhook configured yet. Add your CRM URL above to start receiving leads automatically.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {whatsappWebhooks.map((hook) => {
                        const customEntries = Object.entries(hook.customFields || {});
                        return (
                          <article
                            key={hook._id}
                            className="rounded-xl border border-[#eaeaea] bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900/40"
                          >
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`size-2 rounded-full ${hook.enabled ? "bg-emerald-500" : "bg-zinc-400"}`}
                                  />
                                  <strong className="text-[13.5px] font-semibold text-[#171717] dark:text-white">
                                    {hook.name}
                                  </strong>
                                  <span className="rounded bg-[#f4f4f5] px-1.5 py-0.5 text-[10.5px] font-medium text-[#52525b] dark:bg-zinc-800 dark:text-zinc-300">
                                    {hook.enabled ? "Active" : "Paused"}
                                  </span>
                                </div>
                                <p className="mt-1 truncate font-mono text-[11.5px] text-[#52525b] dark:text-zinc-400">
                                  {hook.url}
                                </p>
                                <div className="mt-1.5 flex flex-wrap gap-1.5">
                                  {hook.events.map((ev) => (
                                    <span
                                      key={ev}
                                      className="rounded-md border border-[#e4e4e7] bg-[#fafafa] px-2 py-0.5 text-[11px] font-medium text-[#3f3f46] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                                    >
                                      {ev}
                                    </span>
                                  ))}
                                  {customEntries.map(([k, v]) => (
                                    <span
                                      key={k}
                                      className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-800 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300"
                                    >
                                      {k}: {v}
                                    </span>
                                  ))}
                                </div>
                              </div>
                              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={testingId === hook._id}
                                  onClick={() => void handleTest(hook)}
                                  className="h-8 rounded-lg border border-[#e4e4e7] bg-white px-2.5 text-[11.5px] font-semibold text-[#171717] hover:bg-[#f4f4f5] disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                                >
                                  {testingId === hook._id ? "Sending..." : "Send Test"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => startEdit(hook)}
                                  className="h-8 rounded-lg border border-[#e4e4e7] bg-white px-2.5 text-[11.5px] font-semibold text-[#171717] hover:bg-[#f4f4f5] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleToggle(hook)}
                                  className="h-8 rounded-lg border border-[#e4e4e7] bg-white px-2.5 text-[11.5px] font-semibold text-[#171717] hover:bg-[#f4f4f5] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                                >
                                  {hook.enabled ? "Pause" : "Resume"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDelete(hook)}
                                  className="h-8 rounded-lg border border-rose-200 bg-white px-2.5 text-[11.5px] font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:bg-zinc-900 dark:text-rose-400"
                                >
                                  Delete
                                </button>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}

                  {whatsappDeliveries.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <h3 className="text-[12.5px] font-semibold text-[#171717] dark:text-white">
                        Recent WhatsApp Webhook Deliveries
                      </h3>
                      <div className="divide-y divide-[#eaeaea] rounded-xl border border-[#eaeaea] bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/40">
                        {whatsappDeliveries.map((d) => (
                          <div key={d._id} className="flex items-center justify-between gap-3 px-3.5 py-2 text-[11.5px]">
                            <div className="min-w-0">
                              <span className="font-semibold text-[#171717] dark:text-white">{d.event}</span>
                              {d.errorMessage ? (
                                <p className="truncate text-rose-600 dark:text-rose-400">{d.errorMessage}</p>
                              ) : (
                                <p className="text-[#71717a] dark:text-zinc-400">
                                  {d.attempts} {d.attempts === 1 ? "attempt" : "attempts"}
                                  {d.durationMs ? ` · ${d.durationMs} ms` : ""}
                                </p>
                              )}
                            </div>
                            <span
                              className={`shrink-0 rounded px-2 py-0.5 text-[11px] font-semibold ${d.status === "delivered"
                                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                                : d.status === "failed"
                                  ? "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
                                  : "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                                }`}
                            >
                              {d.responseStatus || d.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
        </div>
    </dialog>
  );
}
