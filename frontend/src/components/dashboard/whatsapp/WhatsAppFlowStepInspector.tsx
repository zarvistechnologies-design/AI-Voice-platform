"use client";

import { useState } from "react";
import {
  whatsappApi,
  type WhatsAppFlowApiMapping,
  type WhatsAppFlowEdge,
  type WhatsAppFlowListSection,
  type WhatsAppFlowNode,
  type WhatsAppFlowTriggerType,
  type WhatsAppTemplate,
} from "@/lib/whatsapp";

type Props = {
  selectedNode: WhatsAppFlowNode;
  nodes: WhatsAppFlowNode[];
  edges: WhatsAppFlowEdge[];
  selectedOutgoingEdges: WhatsAppFlowEdge[];
  templates: WhatsAppTemplate[];
  triggerType: WhatsAppFlowTriggerType;
  onPatchNode: (nodeId: string, patch: Partial<WhatsAppFlowNode>) => void;
  onUpdateEdges: (nextEdges: WhatsAppFlowEdge[]) => void;
  onAddBranch: () => void;
  onRemoveEdge: (edge: WhatsAppFlowEdge) => void;
};

const FORM_FIELD_PRESETS = ["customerEmail", "pincode", "orderNumber", "budget", "visitDate", "companyName"];

function inferDefaultListSections(): WhatsAppFlowListSection[] {
  return [
    {
      title: "Popular Options",
      rows: [
        { id: "opt_1", title: "Option One", description: "First interactive choice" },
        { id: "opt_2", title: "Option Two", description: "Second interactive choice" },
      ],
    },
  ];
}

export function WhatsAppFlowStepInspector({
  selectedNode,
  nodes,
  edges,
  selectedOutgoingEdges,
  templates,
  triggerType,
  onPatchNode,
  onUpdateEdges,
  onAddBranch,
  onRemoveEdge,
}: Props) {
  const [apiTestBusy, setApiTestBusy] = useState(false);
  const [apiTestResult, setApiTestResult] = useState<{
    ok: boolean;
    statusCode: number;
    extracted: Record<string, string>;
    responseJson: unknown;
    errorMessage?: string;
  } | null>(null);

  const effectiveMessageMode =
    selectedNode.messageMode ||
    (selectedNode.listSections && selectedNode.listSections.length > 0
      ? "list"
      : selectedNode.ctaUrl
        ? "cta_url"
        : selectedNode.templateName
          ? "template"
          : selectedNode.buttons && selectedNode.buttons.length > 0
            ? "buttons"
            : "text");

  const effectiveSections = selectedNode.listSections || [];
  const totalListRows = effectiveSections.reduce((acc, s) => acc + (s.rows?.length || 0), 0);
  const selectedTemplate = templates.find((t) => t.name === selectedNode.templateName);

  const handleTestApiCall = async () => {
    setApiTestBusy(true);
    setApiTestResult(null);
    try {
      const res = await whatsappApi.testFlowApiNode({
        node: selectedNode,
        sampleCtx: {
          name: "Alex Rivera",
          phone: "+919876543210",
          orderNumber: "#1001",
          lastReply: "sample",
        },
      });
      setApiTestResult(res.result);
    } catch (err) {
      setApiTestResult({
        ok: false,
        statusCode: 0,
        extracted: {},
        responseJson: null,
        errorMessage: err instanceof Error ? err.message : "Test request failed",
      });
    } finally {
      setApiTestBusy(false);
    }
  };

  return (
    <>
      {selectedNode.type === "trigger" && triggerType === "ctwa_ad" && (
        <div className="space-y-2 rounded-lg border border-emerald-200/80 bg-emerald-50/50 p-2.5 dark:border-emerald-900/50 dark:bg-emerald-950/20">
          <div className="wa-field">
            <label htmlFor="wa-insp-ctwa-ad">Meta Ad ID / Headline Filter (optional)</label>
            <input
              id="wa-insp-ctwa-ad"
              value={selectedNode.triggerAdId || ""}
              onChange={(e) => onPatchNode(selectedNode.id, { triggerAdId: e.target.value })}
              placeholder="Leave blank for any Ad click, or paste Ad ID"
            />
            <span className="wa-field-hint">
              Automatically populates {"{{adId}}"}, {"{{adHeadline}}"}, and {"{{adSourceUrl}}"} from Meta CTWA referral payloads.
            </span>
          </div>
        </div>
      )}

      {selectedNode.type === "message" && (
        <div className="space-y-3">
          <div className="wa-field">
            <label htmlFor="wa-insp-msg-mode">Meta Cloud Message Format</label>
            <select
              id="wa-insp-msg-mode"
              value={effectiveMessageMode}
              onChange={(e) => {
                const nextMode = e.target.value as NonNullable<WhatsAppFlowNode["messageMode"]>;
                const patch: Partial<WhatsAppFlowNode> = { messageMode: nextMode };
                if (nextMode === "list" && (!selectedNode.listSections || selectedNode.listSections.length === 0)) {
                  patch.listButtonText = selectedNode.listButtonText || "View Options";
                  patch.listSections = inferDefaultListSections();
                }
                if (nextMode === "cta_url") {
                  patch.ctaLabel = selectedNode.ctaLabel || "Open Link";
                  patch.ctaUrl = selectedNode.ctaUrl || "https://example.com";
                }
                if (nextMode === "buttons" && (!selectedNode.buttons || selectedNode.buttons.length === 0)) {
                  patch.buttons = ["Option 1", "Option 2"];
                }
                onPatchNode(selectedNode.id, patch);
              }}
            >
              <option value="text">Text / Media Message</option>
              <option value="buttons">Quick Reply Buttons (Up to 3)</option>
              <option value="list">Interactive List Menu (Up to 10 Rows)</option>
              <option value="cta_url">Call-to-Action URL Button</option>
              <option value="template">Approved Meta WABA Template</option>
              <option value="catalog">Meta Commerce Catalog Card</option>
            </select>
          </div>

          {(effectiveMessageMode === "buttons" || effectiveMessageMode === "list" || effectiveMessageMode === "cta_url") && (
            <div className="grid grid-cols-2 gap-2">
              <div className="wa-field">
                <label htmlFor="wa-insp-hdr">Header (optional)</label>
                <input
                  id="wa-insp-hdr"
                  maxLength={60}
                  value={selectedNode.headerText || ""}
                  onChange={(e) => onPatchNode(selectedNode.id, { headerText: e.target.value })}
                  placeholder="Bold header line"
                />
              </div>
              <div className="wa-field">
                <label htmlFor="wa-insp-ftr">Footer (optional)</label>
                <input
                  id="wa-insp-ftr"
                  maxLength={60}
                  value={selectedNode.footerText || ""}
                  onChange={(e) => onPatchNode(selectedNode.id, { footerText: e.target.value })}
                  placeholder="Small muted note"
                />
              </div>
            </div>
          )}

          {effectiveMessageMode === "buttons" && (
            <div className="space-y-2 rounded-lg border border-slate-200 p-2.5 dark:border-zinc-800">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold">Quick Reply Buttons (Max 3)</span>
                {(selectedNode.buttons?.length || 0) < 3 && (
                  <button
                    type="button"
                    onClick={() =>
                      onPatchNode(selectedNode.id, {
                        buttons: [...(selectedNode.buttons || []), `Option ${(selectedNode.buttons?.length || 0) + 1}`],
                      })
                    }
                    className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400"
                  >
                    + Add Button
                  </button>
                )}
              </div>
              {(selectedNode.buttons || []).map((btnLabel, idx) => (
                <div key={`${selectedNode.id}-btn-edit-${idx}`} className="flex items-center gap-1.5">
                  <input
                    aria-label={`Quick reply button ${idx + 1}`}
                    value={btnLabel}
                    maxLength={20}
                    onChange={(e) => {
                      const copy = [...(selectedNode.buttons || [])];
                      copy[idx] = e.target.value;
                      onPatchNode(selectedNode.id, { buttons: copy });
                    }}
                    className="h-8 flex-1 rounded border border-slate-200 bg-white px-2 text-[11.5px] dark:border-zinc-800 dark:bg-zinc-900"
                  />
                  <span className="text-[10px] text-slate-400">{btnLabel.length}/20</span>
                  <button
                    type="button"
                    aria-label={`Remove button ${idx + 1}`}
                    onClick={() => {
                      const copy = (selectedNode.buttons || []).filter((_, i) => i !== idx);
                      onPatchNode(selectedNode.id, { buttons: copy });
                    }}
                    className="px-1.5 text-rose-500"
                  >
                    ✕
                  </button>
                </div>
              ))}
              <div className="space-y-2 border-t border-sky-200/70 pt-2 dark:border-sky-800/50">
                <div className="wa-field">
                  <label htmlFor="wa-insp-dyn-var">Dynamic Options Variable (from API, optional)</label>
                  <input
                    id="wa-insp-dyn-var"
                    value={selectedNode.dynamicOptionsVar || ""}
                    onChange={(e) => onPatchNode(selectedNode.id, { dynamicOptionsVar: e.target.value })}
                    placeholder="e.g. products (JSON array variable)"
                  />
                </div>
                {selectedNode.dynamicOptionsVar && (
                  <div className="grid grid-cols-3 gap-1.5">
                    <input
                      value={selectedNode.dynamicOptionIdField || ""}
                      onChange={(e) => onPatchNode(selectedNode.id, { dynamicOptionIdField: e.target.value })}
                      placeholder="ID key (id)"
                    />
                    <input
                      value={selectedNode.dynamicOptionTitleField || ""}
                      onChange={(e) => onPatchNode(selectedNode.id, { dynamicOptionTitleField: e.target.value })}
                      placeholder="Title key (name)"
                    />
                    <input
                      value={selectedNode.dynamicOptionDescField || ""}
                      onChange={(e) => onPatchNode(selectedNode.id, { dynamicOptionDescField: e.target.value })}
                      placeholder="Desc key (price)"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {effectiveMessageMode === "list" && (
            <div className="space-y-2.5 rounded-lg border border-sky-200/80 bg-sky-50/40 p-2.5 dark:border-sky-900/40 dark:bg-sky-950/20">
              <div className="wa-field">
                <label htmlFor="wa-insp-list-btn">Menu Button Label (Max 20 chars)</label>
                <input
                  id="wa-insp-list-btn"
                  maxLength={20}
                  value={selectedNode.listButtonText || ""}
                  onChange={(e) => onPatchNode(selectedNode.id, { listButtonText: e.target.value })}
                  placeholder="Choose Service"
                />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold">Sections & Rows ({totalListRows}/10)</span>
                {effectiveSections.length < 3 && (
                  <button
                    type="button"
                    onClick={() =>
                      onPatchNode(selectedNode.id, {
                        listSections: [
                          ...effectiveSections,
                          { title: `Section ${effectiveSections.length + 1}`, rows: [] },
                        ],
                      })
                    }
                    className="text-[11px] font-bold text-sky-700 dark:text-sky-400"
                  >
                    + Add Section
                  </button>
                )}
              </div>

              {effectiveSections.map((sec, sIdx) => (
                <div
                  key={`${selectedNode.id}-sec-${sIdx}`}
                  className="space-y-2 rounded-lg border border-slate-200 bg-white p-2 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="flex items-center gap-1.5">
                    <input
                      aria-label={`Section ${sIdx + 1} title`}
                      maxLength={24}
                      value={sec.title}
                      onChange={(e) => {
                        const next = effectiveSections.map((item, idx) =>
                          idx === sIdx ? { ...item, title: e.target.value } : item,
                        );
                        onPatchNode(selectedNode.id, { listSections: next });
                      }}
                      placeholder="Section header"
                      className="h-7 flex-1 rounded border border-slate-200 bg-slate-50 px-2 text-[11px] font-bold dark:border-zinc-700 dark:bg-zinc-950"
                    />
                    {effectiveSections.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Remove section ${sIdx + 1}`}
                        onClick={() =>
                          onPatchNode(selectedNode.id, {
                            listSections: effectiveSections.filter((_, idx) => idx !== sIdx),
                          })
                        }
                        className="text-[11px] text-rose-500"
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  {(sec.rows || []).map((row, rIdx) => (
                    <div key={`${row.id}-${rIdx}`} className="space-y-1 rounded border border-slate-100 p-1.5 dark:border-zinc-800">
                      <div className="flex items-center gap-1.5">
                        <input
                          aria-label={`Section ${sIdx + 1} row ${rIdx + 1} title`}
                          maxLength={24}
                          value={row.title}
                          onChange={(e) => {
                            const next = effectiveSections.map((sItem, i) =>
                              i !== sIdx
                                ? sItem
                                : {
                                    ...sItem,
                                    rows: sItem.rows.map((rItem, j) =>
                                      j === rIdx ? { ...rItem, title: e.target.value } : rItem,
                                    ),
                                  },
                            );
                            onPatchNode(selectedNode.id, { listSections: next });
                          }}
                          placeholder="Row title (max 24 chars)"
                          className="h-7 flex-1 rounded border border-slate-200 bg-white px-2 text-[11px] font-semibold dark:border-zinc-800 dark:bg-zinc-950"
                        />
                        <button
                          type="button"
                          aria-label={`Delete row ${rIdx + 1}`}
                          onClick={() => {
                            const next = effectiveSections.map((sItem, i) =>
                              i !== sIdx
                                ? sItem
                                : { ...sItem, rows: sItem.rows.filter((_, j) => j !== rIdx) },
                            );
                            onPatchNode(selectedNode.id, { listSections: next });
                          }}
                          className="px-1 text-rose-500"
                        >
                          ✕
                        </button>
                      </div>
                      <input
                        aria-label={`Section ${sIdx + 1} row ${rIdx + 1} description`}
                        maxLength={72}
                        value={row.description || ""}
                        onChange={(e) => {
                          const next = effectiveSections.map((sItem, i) =>
                            i !== sIdx
                              ? sItem
                              : {
                                  ...sItem,
                                  rows: sItem.rows.map((rItem, j) =>
                                    j === rIdx ? { ...rItem, description: e.target.value } : rItem,
                                  ),
                                },
                          );
                          onPatchNode(selectedNode.id, { listSections: next });
                        }}
                        placeholder="Short row description (optional)"
                        className="h-6.5 w-full rounded border border-slate-200 bg-white px-2 text-[10.5px] dark:border-zinc-800 dark:bg-zinc-950"
                      />
                    </div>
                  ))}

                  {totalListRows < 10 && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = effectiveSections.map((sItem, i) =>
                          i !== sIdx
                            ? sItem
                            : {
                                ...sItem,
                                rows: [
                                  ...(sItem.rows || []),
                                  {
                                    id: `row_${Date.now().toString(36).slice(-4)}_${(sItem.rows?.length || 0) + 1}`,
                                    title: `Option ${totalListRows + 1}`,
                                    description: "",
                                  },
                                ],
                              },
                        );
                        onPatchNode(selectedNode.id, { listSections: next });
                      }}
                      className="text-[10.5px] font-bold text-sky-700 dark:text-sky-400"
                    >
                      + Add Row to Section
                    </button>
                  )}
                </div>
              ))}
              <div className="space-y-2 border-t border-sky-200/70 pt-2 dark:border-sky-800/50">
                <div className="wa-field">
                  <label htmlFor="wa-insp-dyn-var">Dynamic Options Variable (from API, optional)</label>
                  <input
                    id="wa-insp-dyn-var"
                    value={selectedNode.dynamicOptionsVar || ""}
                    onChange={(e) => onPatchNode(selectedNode.id, { dynamicOptionsVar: e.target.value })}
                    placeholder="e.g. products (JSON array variable)"
                  />
                </div>
                {selectedNode.dynamicOptionsVar && (
                  <div className="grid grid-cols-3 gap-1.5">
                    <input
                      value={selectedNode.dynamicOptionIdField || ""}
                      onChange={(e) => onPatchNode(selectedNode.id, { dynamicOptionIdField: e.target.value })}
                      placeholder="ID key (id)"
                    />
                    <input
                      value={selectedNode.dynamicOptionTitleField || ""}
                      onChange={(e) => onPatchNode(selectedNode.id, { dynamicOptionTitleField: e.target.value })}
                      placeholder="Title key (name)"
                    />
                    <input
                      value={selectedNode.dynamicOptionDescField || ""}
                      onChange={(e) => onPatchNode(selectedNode.id, { dynamicOptionDescField: e.target.value })}
                      placeholder="Desc key (price)"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {effectiveMessageMode === "cta_url" && (
            <div className="space-y-2 rounded-lg border border-sky-200/80 bg-sky-50/40 p-2.5 dark:border-sky-900/40 dark:bg-sky-950/20">
              <div className="wa-field">
                <label htmlFor="wa-insp-cta-lbl">CTA Button Text (Max 20 chars)</label>
                <input
                  id="wa-insp-cta-lbl"
                  maxLength={20}
                  value={selectedNode.ctaLabel || ""}
                  onChange={(e) => onPatchNode(selectedNode.id, { ctaLabel: e.target.value })}
                  placeholder="Track Shipment"
                />
              </div>
              <div className="wa-field">
                <label htmlFor="wa-insp-cta-url">Destination URL (supports {"{{variables}}"})</label>
                <input
                  id="wa-insp-cta-url"
                  value={selectedNode.ctaUrl || ""}
                  onChange={(e) => onPatchNode(selectedNode.id, { ctaUrl: e.target.value })}
                  placeholder="https://store.example.com/{{orderNumber}}"
                />
              </div>
            </div>
          )}

          {effectiveMessageMode === "template" && (
            <div className="space-y-2 rounded-lg border border-indigo-200/80 bg-indigo-50/40 p-2.5 dark:border-indigo-900/40 dark:bg-indigo-950/20">
              <div className="wa-field">
                <label htmlFor="wa-insp-tpl-select">Synced Meta Template ({templates.length})</label>
                <select
                  id="wa-insp-tpl-select"
                  value={selectedNode.templateName || ""}
                  onChange={(e) => {
                    const tpl = templates.find((t) => t.name === e.target.value);
                    const savedCarouselUrls = tpl?.headerType === "CAROUSEL" && tpl.carouselCards?.length
                      ? tpl.carouselCards.map((c) => c.headerMediaUrl || "").filter(Boolean).join("\n")
                      : undefined;
                    onPatchNode(selectedNode.id, {
                      templateName: e.target.value,
                      templateLanguage: tpl?.language || selectedNode.templateLanguage || "en_US",
                      ...(savedCarouselUrls ? { carouselMediaUrls: savedCarouselUrls } : {}),
                    });
                  }}
                >
                  <option value="">Select approved template or type below...</option>
                  {templates.map((t) => (
                    <option key={t._id} value={t.name}>
                      {t.name} ({t.language} · {t.status})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="wa-field col-span-2">
                  <label htmlFor="wa-insp-tpl-name">Template Name</label>
                  <input
                    id="wa-insp-tpl-name"
                    value={selectedNode.templateName || ""}
                    onChange={(e) => onPatchNode(selectedNode.id, { templateName: e.target.value })}
                    placeholder="order_update_utility"
                  />
                </div>
                <div className="wa-field col-span-1">
                  <label htmlFor="wa-insp-tpl-lang">Lang</label>
                  <input
                    id="wa-insp-tpl-lang"
                    value={selectedNode.templateLanguage || "en_US"}
                    onChange={(e) => onPatchNode(selectedNode.id, { templateLanguage: e.target.value })}
                    placeholder="en_US"
                  />
                </div>
              </div>
              <div className="wa-field">
                <label htmlFor="wa-insp-tpl-vars">Body Variables (comma-separated)</label>
                <input
                  id="wa-insp-tpl-vars"
                  value={selectedNode.templateVariables || ""}
                  onChange={(e) => onPatchNode(selectedNode.id, { templateVariables: e.target.value })}
                  placeholder="{{name}}, {{orderNumber}}, {{trackingUrl}}"
                />
              </div>
              {(selectedTemplate?.headerType === "CAROUSEL" || Boolean(selectedNode.carouselMediaUrls)) && (
                <div className="wa-field">
                  <label htmlFor="wa-insp-tpl-carousel">Carousel Card Media URLs (1 URL per line)</label>
                  <textarea
                    id="wa-insp-tpl-carousel"
                    rows={3}
                    value={selectedNode.carouselMediaUrls || ""}
                    onChange={(e) => onPatchNode(selectedNode.id, { carouselMediaUrls: e.target.value })}
                    placeholder={"https://cdn.example.com/card-1.jpg\nhttps://cdn.example.com/card-2.jpg"}
                  />
                </div>
              )}
              {selectedTemplate && (
                <p className="rounded border border-indigo-200 bg-white p-2 text-[10.5px] text-slate-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                  {selectedTemplate.bodyText}
                </p>
              )}
            </div>
          )}

          {effectiveMessageMode === "catalog" && (
            <div className="space-y-2 rounded-lg border border-teal-200/80 bg-teal-50/40 p-2.5 dark:border-teal-900/40 dark:bg-teal-950/20">
              <div className="wa-field">
                <label htmlFor="wa-insp-cat-id">Meta Commerce Catalog ID</label>
                <input
                  id="wa-insp-cat-id"
                  value={selectedNode.catalogId || ""}
                  onChange={(e) => onPatchNode(selectedNode.id, { catalogId: e.target.value })}
                  placeholder="123456789012345"
                />
              </div>
              <div className="wa-field">
                <label htmlFor="wa-insp-cat-skus">Product Retailer SKUs (comma-separated)</label>
                <input
                  id="wa-insp-cat-skus"
                  value={selectedNode.productRetailerIds || ""}
                  onChange={(e) => onPatchNode(selectedNode.id, { productRetailerIds: e.target.value })}
                  placeholder="SKU-101, SKU-102, SKU-103"
                />
              </div>
            </div>
          )}

          {(effectiveMessageMode === "text" || effectiveMessageMode === "buttons") && (
            <div className="grid grid-cols-3 gap-2">
              <div className="wa-field col-span-1">
                <label htmlFor="wa-insp-media-type">Media</label>
                <select
                  id="wa-insp-media-type"
                  value={selectedNode.mediaType || ""}
                  onChange={(e) =>
                    onPatchNode(selectedNode.id, {
                      mediaType: (e.target.value as "image" | "document") || undefined,
                    })
                  }
                >
                  <option value="">None</option>
                  <option value="image">Image</option>
                  <option value="document">Document</option>
                </select>
              </div>
              <div className="wa-field col-span-2">
                <label htmlFor="wa-insp-media-url">HTTPS Media URL</label>
                <input
                  id="wa-insp-media-url"
                  type="url"
                  value={selectedNode.mediaUrl || ""}
                  onChange={(e) => onPatchNode(selectedNode.id, { mediaUrl: e.target.value })}
                  placeholder="https://cdn.example.com/catalog.pdf"
                />
              </div>
            </div>
          )}

          <div className="wa-chat-mini-preview" aria-label="WhatsApp message live preview">
            <div className="wa-chat-mini-bubble space-y-1">
              {selectedNode.headerText && (
                <strong className="block text-[11px] font-bold">{selectedNode.headerText}</strong>
              )}
              <div>{selectedNode.description || selectedNode.title}</div>
              {selectedNode.footerText && (
                <small className="block text-[9.5px] opacity-70">{selectedNode.footerText}</small>
              )}
            </div>
            {effectiveMessageMode === "buttons" && selectedNode.buttons && selectedNode.buttons.length > 0 && (
              <div className="wa-chat-mini-buttons">
                {selectedNode.buttons.slice(0, 3).map((b, i) => (
                  <span key={`mini-b-${i}`}>{b || `Button ${i + 1}`}</span>
                ))}
              </div>
            )}
            {effectiveMessageMode === "list" && (
              <div className="wa-chat-mini-buttons">
                <span>☰ {selectedNode.listButtonText || "View Options"} ({totalListRows} rows)</span>
              </div>
            )}
            {effectiveMessageMode === "cta_url" && (
              <div className="wa-chat-mini-buttons">
                <span>↗ {selectedNode.ctaLabel || "Open Link"}</span>
              </div>
            )}
            {effectiveMessageMode === "template" && selectedNode.templateName && (
              <div className="wa-chat-mini-buttons">
                <span>📄 Template: {selectedNode.templateName}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {selectedNode.type === "form" && (
        <div className="space-y-3 rounded-lg border border-indigo-200/80 bg-indigo-50/40 p-2.5 dark:border-indigo-900/40 dark:bg-indigo-950/20">
          <div className="wa-field">
            <label htmlFor="wa-insp-form-var">Save Customer Reply As {"{{variable}}"}</label>
            <input
              id="wa-insp-form-var"
              value={selectedNode.captureField || ""}
              onChange={(e) => onPatchNode(selectedNode.id, { captureField: e.target.value })}
              placeholder="customerEmail"
            />
            <div className="wa-var-pills mt-1">
              {FORM_FIELD_PRESETS.map((presetName) => (
                <button
                  key={presetName}
                  type="button"
                  onClick={() => onPatchNode(selectedNode.id, { captureField: presetName })}
                >
                  {presetName}
                </button>
              ))}
            </div>
          </div>

          <div className="wa-field">
            <label htmlFor="wa-insp-form-val">Input Validation Rule</label>
            <select
              id="wa-insp-form-val"
              value={selectedNode.validationType || "none"}
              onChange={(e) =>
                onPatchNode(selectedNode.id, {
                  validationType: e.target.value as WhatsAppFlowNode["validationType"],
                })
              }
            >
              <option value="none">Any non-empty reply</option>
              <option value="email">Valid Email Address</option>
              <option value="number">Numeric Value (e.g. Budget / Age)</option>
              <option value="phone">Phone Number (8-15 digits)</option>
              <option value="date">Date (DD/MM/YYYY or YYYY-MM-DD)</option>
              <option value="location">WhatsApp Location Pin (Lat/Lng)</option>
              <option value="regex">Custom RegExp Pattern</option>
            </select>
          </div>

          {selectedNode.validationType === "regex" && (
            <div className="wa-field">
              <label htmlFor="wa-insp-form-regex">RegExp Pattern</label>
              <input
                id="wa-insp-form-regex"
                value={selectedNode.validationPattern || ""}
                onChange={(e) => onPatchNode(selectedNode.id, { validationPattern: e.target.value })}
                placeholder="^[1-9][0-9]{5}$"
              />
            </div>
          )}

          {selectedNode.validationType && selectedNode.validationType !== "none" && (
            <div className="wa-field">
              <label htmlFor="wa-insp-form-err">Retry Prompt on Invalid Reply</label>
              <input
                id="wa-insp-form-err"
                value={selectedNode.validationErrorPrompt || ""}
                onChange={(e) => onPatchNode(selectedNode.id, { validationErrorPrompt: e.target.value })}
                placeholder="Please send a valid entry so we can continue."
              />
            </div>
          )}
        </div>
      )}

      {selectedNode.type === "delay" && (
        <div className="space-y-3 rounded-lg border border-amber-200/80 bg-amber-50/40 p-2.5 dark:border-amber-900/40 dark:bg-amber-950/20">
          <div className="grid grid-cols-2 gap-2">
            <div className="wa-field">
              <label htmlFor="wa-insp-delay-val">Wait Duration</label>
              <input
                id="wa-insp-delay-val"
                type="number"
                min={1}
                max={365}
                value={selectedNode.delayValue ?? 15}
                onChange={(e) => onPatchNode(selectedNode.id, { delayValue: Math.max(1, Number(e.target.value) || 1) })}
              />
            </div>
            <div className="wa-field">
              <label htmlFor="wa-insp-delay-unit">Unit</label>
              <select
                id="wa-insp-delay-unit"
                value={selectedNode.delayUnit || "minutes"}
                onChange={(e) =>
                  onPatchNode(selectedNode.id, {
                    delayUnit: e.target.value as WhatsAppFlowNode["delayUnit"],
                  })
                }
              >
                <option value="minutes">Minutes</option>
                <option value="hours">Hours</option>
                <option value="days">Days</option>
              </select>
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-amber-200/70 bg-white p-2 text-[11px] dark:border-zinc-800 dark:bg-zinc-900">
            <input
              type="checkbox"
              checked={selectedNode.cancelOnReply !== false}
              onChange={(e) => onPatchNode(selectedNode.id, { cancelOnReply: e.target.checked })}
              className="mt-0.5"
            />
            <span>
              <strong>Wake early on customer reply:</strong> resume flow immediately if contact messages back before wait expires.
            </span>
          </label>
        </div>
      )}

      {(selectedNode.type === "api_request" || (selectedNode.type === "action" && selectedNode.actionKind === "api_request")) && (
        <div className="space-y-2.5 rounded-lg border border-cyan-200/80 bg-cyan-50/40 p-2.5 dark:border-cyan-900/40 dark:bg-cyan-950/20">
          <div className="grid grid-cols-3 gap-2">
            <div className="wa-field col-span-1">
              <label htmlFor="wa-insp-api-method">Method</label>
              <select
                id="wa-insp-api-method"
                value={selectedNode.apiMethod || "POST"}
                onChange={(e) =>
                  onPatchNode(selectedNode.id, { apiMethod: e.target.value as WhatsAppFlowNode["apiMethod"] })
                }
              >
                <option value="GET">GET</option>
                <option value="POST">POST</option>
                <option value="PUT">PUT</option>
              </select>
            </div>
            <div className="wa-field col-span-2">
              <label htmlFor="wa-insp-api-url">HTTPS API Endpoint</label>
              <input
                id="wa-insp-api-url"
                type="url"
                value={selectedNode.webhookUrl || ""}
                onChange={(e) => onPatchNode(selectedNode.id, { webhookUrl: e.target.value })}
                placeholder="https://api.example.com/v1/check"
              />
            </div>
          </div>

          <div className="wa-field">
            <label htmlFor="wa-insp-api-hdrs">Headers JSON (optional)</label>
            <input
              id="wa-insp-api-hdrs"
              value={selectedNode.apiHeadersJson || ""}
              onChange={(e) => onPatchNode(selectedNode.id, { apiHeadersJson: e.target.value })}
              placeholder='{"Authorization":"Bearer token"}'
            />
          </div>

          {selectedNode.apiMethod !== "GET" && (
            <div className="wa-field">
              <label htmlFor="wa-insp-api-body">JSON Request Body (supports {"{{variables}}"})</label>
              <textarea
                id="wa-insp-api-body"
                rows={3}
                value={selectedNode.apiBodyTemplate || ""}
                onChange={(e) => onPatchNode(selectedNode.id, { apiBodyTemplate: e.target.value })}
                placeholder='{"phone":"{{phone}}","email":"{{customerEmail}}"}'
              />
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold">Save JSON Response Into {"{{variables}}"}</span>
              <button
                type="button"
                onClick={() => {
                  const next: WhatsAppFlowApiMapping[] = [
                    ...(selectedNode.responseMappings || []),
                    { jsonPath: "data.status", variableName: "apiStatus" },
                  ];
                  onPatchNode(selectedNode.id, { responseMappings: next });
                }}
                className="text-[11px] font-bold text-cyan-700 dark:text-cyan-400"
              >
                + Add Mapping
              </button>
            </div>
            {(selectedNode.responseMappings || []).map((map, idx) => (
              <div key={`${selectedNode.id}-map-${idx}`} className="flex items-center gap-1.5">
                <input
                  aria-label={`Response mapping ${idx + 1} JSON path`}
                  value={map.jsonPath}
                  onChange={(e) => {
                    const next = (selectedNode.responseMappings || []).map((m, i) =>
                      i === idx ? { ...m, jsonPath: e.target.value } : m,
                    );
                    onPatchNode(selectedNode.id, { responseMappings: next });
                  }}
                  placeholder="data.eligible"
                  className="h-7 flex-1 rounded border border-slate-200 bg-white px-2 font-mono text-[10.5px] dark:border-zinc-800 dark:bg-zinc-900"
                />
                <span className="text-[10px] text-slate-400">→</span>
                <input
                  aria-label={`Response mapping ${idx + 1} variable name`}
                  value={map.variableName}
                  onChange={(e) => {
                    const next = (selectedNode.responseMappings || []).map((m, i) =>
                      i === idx ? { ...m, variableName: e.target.value } : m,
                    );
                    onPatchNode(selectedNode.id, { responseMappings: next });
                  }}
                  placeholder="isEligible"
                  className="h-7 flex-1 rounded border border-slate-200 bg-white px-2 font-mono text-[10.5px] dark:border-zinc-800 dark:bg-zinc-900"
                />
                <button
                  type="button"
                  aria-label={`Remove mapping ${idx + 1}`}
                  onClick={() =>
                    onPatchNode(selectedNode.id, {
                      responseMappings: (selectedNode.responseMappings || []).filter((_, i) => i !== idx),
                    })
                  }
                  className="px-1 text-rose-500"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>

          <button
            type="button"
            disabled={apiTestBusy || !selectedNode.webhookUrl}
            onClick={() => void handleTestApiCall()}
            className="w-full rounded-lg border border-cyan-300 bg-cyan-600 py-1.5 text-[11.5px] font-bold text-white hover:bg-cyan-700 disabled:opacity-50"
          >
            {apiTestBusy ? "Sending Test Request..." : "▶ Test Live API Call"}
          </button>

          {apiTestResult && (
            <div
              className={`rounded-lg border p-2 text-[10.5px] ${
                apiTestResult.ok
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200"
                  : "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200"
              }`}
            >
              <strong className="block">
                {apiTestResult.ok ? `HTTP ${apiTestResult.statusCode} OK` : `Error (${apiTestResult.statusCode || "Network"})`}
              </strong>
              {apiTestResult.errorMessage && <p>{apiTestResult.errorMessage}</p>}
              {Object.keys(apiTestResult.extracted || {}).length > 0 && (
                <div className="mt-1 font-mono">
                  {Object.entries(apiTestResult.extracted).map(([k, v]) => (
                    <div key={k}>{`{{${k}}} = ${v}`}</div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {selectedNode.type === "condition" && (
        <div className="space-y-3">
          <div className="wa-field">
            <label htmlFor="wa-insp-cond-mode">Branch Evaluation Mode</label>
            <select
              id="wa-insp-cond-mode"
              value={selectedNode.conditionMode || "reply"}
              onChange={(e) =>
                onPatchNode(selectedNode.id, {
                  conditionMode: e.target.value as WhatsAppFlowNode["conditionMode"],
                })
              }
            >
              <option value="reply">Customer Reply / List Row / Button</option>
              <option value="api_status">REST API Status (success / error)</option>
              <option value="variable">Captured Variable Value ({"{{variable}}"})</option>
              <option value="order_status">Order Fulfillment Status</option>
              <option value="case_status">Support Case Status</option>
              <option value="case_priority">Support Case Priority</option>
              <option value="tag">Contact Segmentation Tag</option>
            </select>
          </div>

          {selectedNode.conditionMode === "variable" && (
            <div className="wa-field">
              <label htmlFor="wa-insp-cond-var">Variable Name to Check</label>
              <input
                id="wa-insp-cond-var"
                value={selectedNode.compareVariable || ""}
                onChange={(e) => onPatchNode(selectedNode.id, { compareVariable: e.target.value })}
                placeholder="e.g. apiStatus, eligible, budget"
              />
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold">Outgoing Branches ({selectedOutgoingEdges.length})</span>
              <button
                type="button"
                onClick={onAddBranch}
                className="text-[11px] font-bold text-violet-700 dark:text-violet-400"
              >
                + Add Branch
              </button>
            </div>
            {selectedOutgoingEdges.map((edge, idx) => (
              <div key={`${edge.from}-${edge.to}-${idx}`} className="space-y-1.5 rounded-lg border border-slate-200 p-2.5 dark:border-zinc-800">
                <div className="flex items-center justify-between gap-2">
                  <input
                    aria-label={`Branch ${idx + 1} label`}
                    value={edge.caseLabel || ""}
                    onChange={(e) =>
                      onUpdateEdges(
                        edges.map((item) => (item === edge ? { ...item, caseLabel: e.target.value } : item)),
                      )
                    }
                    placeholder="Branch label"
                    className="h-7 flex-1 rounded border border-slate-200 bg-white px-2 text-[11px] font-semibold dark:border-zinc-800 dark:bg-zinc-900"
                  />
                  <button
                    type="button"
                    onClick={() => onRemoveEdge(edge)}
                    className="text-[11px] text-rose-500"
                  >
                    Remove
                  </button>
                </div>
                <input
                  aria-label={`Branch ${idx + 1} match keywords`}
                  value={edge.matchKeywords || ""}
                  onChange={(e) =>
                    onUpdateEdges(
                      edges.map((item) => (item === edge ? { ...item, matchKeywords: e.target.value } : item)),
                    )
                  }
                  placeholder={
                    selectedNode.conditionMode === "api_status"
                      ? "success, error, or default"
                      : "Keywords (comma-separated, or 'default')"
                  }
                  className="h-7 w-full rounded border border-slate-200 bg-white px-2 text-[11px] dark:border-zinc-800 dark:bg-zinc-900"
                />
                <select
                  aria-label={`Branch ${idx + 1} target node`}
                  value={edge.to}
                  onChange={(e) =>
                    onUpdateEdges(
                      edges.map((item) => (item === edge ? { ...item, to: e.target.value } : item)),
                    )
                  }
                  className="h-7 w-full rounded border border-slate-200 bg-white px-2 text-[11px] dark:border-zinc-800 dark:bg-zinc-900"
                >
                  {nodes
                    .filter((n) => n.id !== selectedNode.id)
                    .map((n) => (
                      <option key={n.id} value={n.id}>
                        → {n.title}
                      </option>
                    ))}
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {selectedNode.type === "action" && selectedNode.actionKind !== "api_request" && (
        <div className="space-y-3">
          <div className="wa-field">
            <label htmlFor="wa-insp-action-kind">Action Integration</label>
            <select
              id="wa-insp-action-kind"
              value={selectedNode.actionKind || "ecommerce_catalog"}
              onChange={(e) =>
                onPatchNode(selectedNode.id, {
                  actionKind: e.target.value as WhatsAppFlowNode["actionKind"],
                })
              }
            >
              <option value="ecommerce_catalog">🛍️ E-Commerce: Send Live Catalog</option>
              <option value="ecommerce_order_lookup">🚚 E-Commerce: Live Order Lookup</option>
              <option value="ecommerce_cart_recovery">🛒 E-Commerce: Abandoned Cart Setup</option>
              <option value="ecommerce_cod_confirm">✅ E-Commerce: Confirm COD Order</option>
              <option value="razorpay">₹ Razorpay Payment Link</option>
              <option value="calendar">📅 Google Calendar / Calendly Link</option>
              <option value="support_case">🎫 Support Case SLA Operation</option>
              <option value="crm">▥ CRM & Google Sheets Sync</option>
              <option value="tag_contact">🏷 Tag WhatsApp Contact</option>
              <option value="voice_call">☎ Place AI Voice Confirmation Call</option>
              <option value="notify_whatsapp">📲 Forward / Notify WhatsApp Number</option>
              <option value="api_request">🔌 Two-Way REST API Request</option>
              <option value="set_variable">🧮 Set / Calculate Variable(s)</option>
              <option value="webhook">🔗 External HTTPS Webhook POST</option>
              <option value="handover">👤 Handover to Human Agent</option>
            </select>
          </div>

          {(selectedNode.actionKind === "ecommerce_catalog" ||
            selectedNode.actionKind === "ecommerce_order_lookup" ||
            selectedNode.actionKind === "ecommerce_cart_recovery" ||
            selectedNode.actionKind === "ecommerce_cod_confirm") && (
            <div className="space-y-2.5 rounded-lg border border-teal-200/80 bg-teal-50/40 p-2.5 dark:border-teal-900/40 dark:bg-teal-950/20">
              <div className="wa-field">
                <label htmlFor="wa-insp-ecom-provider">Store Source</label>
                <select
                  id="wa-insp-ecom-provider"
                  value={selectedNode.ecommerceProvider || "auto"}
                  onChange={(e) =>
                    onPatchNode(selectedNode.id, {
                      ecommerceProvider: e.target.value as WhatsAppFlowNode["ecommerceProvider"],
                    })
                  }
                >
                  <option value="auto">Auto (Connected Store)</option>
                  <option value="shopify">Shopify Store</option>
                  <option value="woocommerce">WooCommerce Store</option>
                  <option value="custom_ecommerce">Custom Store API</option>
                </select>
              </div>
              {selectedNode.actionKind === "ecommerce_catalog" && (
                <div className="grid grid-cols-3 gap-2">
                  <div className="wa-field col-span-2">
                    <label htmlFor="wa-insp-ecom-query">Product Filter (optional)</label>
                    <input
                      id="wa-insp-ecom-query"
                      value={selectedNode.ecommerceQuery || ""}
                      onChange={(e) => onPatchNode(selectedNode.id, { ecommerceQuery: e.target.value })}
                      placeholder="e.g. sneaker"
                    />
                  </div>
                  <div className="wa-field col-span-1">
                    <label htmlFor="wa-insp-ecom-limit">Items</label>
                    <input
                      id="wa-insp-ecom-limit"
                      type="number"
                      min={1}
                      max={8}
                      value={selectedNode.ecommerceLimit ?? 4}
                      onChange={(e) => onPatchNode(selectedNode.id, { ecommerceLimit: Number(e.target.value) || 4 })}
                    />
                  </div>
                </div>
              )}
              {selectedNode.actionKind === "ecommerce_cart_recovery" && (
                <div className="wa-field">
                  <label htmlFor="wa-insp-ecom-coupon">Recovery Coupon Code</label>
                  <input
                    id="wa-insp-ecom-coupon"
                    value={selectedNode.ecommerceDiscountCode || "SAVE10"}
                    onChange={(e) => onPatchNode(selectedNode.id, { ecommerceDiscountCode: e.target.value })}
                  />
                </div>
              )}
            </div>
          )}

          {selectedNode.actionKind === "razorpay" && (
            <div className="grid grid-cols-2 gap-2">
              <div className="wa-field">
                <label htmlFor="wa-insp-pay-amt">Amount</label>
                <input
                  id="wa-insp-pay-amt"
                  type="number"
                  min={1}
                  value={selectedNode.paymentAmount ?? 999}
                  onChange={(e) => onPatchNode(selectedNode.id, { paymentAmount: Number(e.target.value) || 999 })}
                />
              </div>
              <div className="wa-field">
                <label htmlFor="wa-insp-pay-cur">Currency</label>
                <input
                  id="wa-insp-pay-cur"
                  value={selectedNode.paymentCurrency || "INR"}
                  onChange={(e) => onPatchNode(selectedNode.id, { paymentCurrency: e.target.value })}
                />
              </div>
            </div>
          )}

          {selectedNode.actionKind === "support_case" && (
            <div className="grid grid-cols-2 gap-2">
              <div className="wa-field">
                <label htmlFor="wa-insp-case-op">Case Operation</label>
                <select
                  id="wa-insp-case-op"
                  value={selectedNode.caseAction || "create"}
                  onChange={(e) =>
                    onPatchNode(selectedNode.id, {
                      caseAction: e.target.value as WhatsAppFlowNode["caseAction"],
                    })
                  }
                >
                  <option value="create">Create Ticket</option>
                  <option value="lookup">Lookup Status</option>
                  <option value="update_status">Update Status</option>
                  <option value="escalate">Escalate Urgent</option>
                </select>
              </div>
              <div className="wa-field">
                <label htmlFor="wa-insp-case-prio">Priority</label>
                <select
                  id="wa-insp-case-prio"
                  value={selectedNode.casePriority || "high"}
                  onChange={(e) =>
                    onPatchNode(selectedNode.id, {
                      casePriority: e.target.value as WhatsAppFlowNode["casePriority"],
                    })
                  }
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
            </div>
          )}

          {selectedNode.actionKind === "tag_contact" && (
            <div className="wa-field">
              <label htmlFor="wa-insp-tag-val">Tag Label</label>
              <input
                id="wa-insp-tag-val"
                value={selectedNode.tagValue || ""}
                onChange={(e) => onPatchNode(selectedNode.id, { tagValue: e.target.value })}
                placeholder="vip_shopper"
              />
            </div>
          )}

          {selectedNode.actionKind === "set_variable" && (
            <div className="space-y-2 rounded-lg border border-indigo-200/80 bg-indigo-50/40 p-2.5 dark:border-indigo-900/40 dark:bg-indigo-950/20">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-indigo-800 dark:text-indigo-300">
                  Variable Assignments
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onPatchNode(selectedNode.id, {
                      variableAssignments: [
                        ...(selectedNode.variableAssignments || []),
                        { variableName: "total", valueTemplate: "{{selected_price}} * {{qty}}", mode: "math" },
                      ],
                    })
                  }
                  className="text-[11px] font-bold text-indigo-700 dark:text-indigo-400"
                >
                  + Add Variable
                </button>
              </div>
              {(selectedNode.variableAssignments || []).map((item, idx) => (
                <div key={`var-${idx}`} className="grid grid-cols-12 items-center gap-1">
                  <input
                    className="col-span-4 h-7 rounded border border-slate-200 bg-white px-2 text-[11px] dark:border-zinc-800 dark:bg-zinc-950"
                    value={item.variableName}
                    onChange={(e) => {
                      const next = (selectedNode.variableAssignments || []).map((v, i) =>
                        i === idx ? { ...v, variableName: e.target.value } : v,
                      );
                      onPatchNode(selectedNode.id, { variableAssignments: next });
                    }}
                    placeholder="var_name"
                  />
                  <input
                    className="col-span-5 h-7 rounded border border-slate-200 bg-white px-2 text-[11px] dark:border-zinc-800 dark:bg-zinc-950"
                    value={item.valueTemplate}
                    onChange={(e) => {
                      const next = (selectedNode.variableAssignments || []).map((v, i) =>
                        i === idx ? { ...v, valueTemplate: e.target.value } : v,
                      );
                      onPatchNode(selectedNode.id, { variableAssignments: next });
                    }}
                    placeholder="{{price}} * {{qty}}"
                  />
                  <select
                    className="col-span-2 h-7 rounded border border-slate-200 bg-white px-1 text-[10.5px] dark:border-zinc-800 dark:bg-zinc-950"
                    value={item.mode || "text"}
                    onChange={(e) => {
                      const next = (selectedNode.variableAssignments || []).map((v, i) =>
                        i === idx ? { ...v, mode: e.target.value as "text" | "math" } : v,
                      );
                      onPatchNode(selectedNode.id, { variableAssignments: next });
                    }}
                  >
                    <option value="text">Text</option>
                    <option value="math">Math</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      onPatchNode(selectedNode.id, {
                        variableAssignments: (selectedNode.variableAssignments || []).filter((_, i) => i !== idx),
                      })
                    }
                    className="col-span-1 text-center text-rose-500"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}

          {selectedNode.actionKind === "notify_whatsapp" && (
            <div className="space-y-2.5 rounded-lg border border-emerald-200/80 bg-emerald-50/40 p-2.5 dark:border-emerald-900/40 dark:bg-emerald-950/20">
              <div className="wa-field">
                <label htmlFor="wa-insp-notify-phone">Recipient Business / Team WhatsApp Number(s)</label>
                <input
                  id="wa-insp-notify-phone"
                  value={selectedNode.notifyPhone || ""}
                  onChange={(e) => onPatchNode(selectedNode.id, { notifyPhone: e.target.value })}
                  placeholder="919876543210 (comma-separated for multiple)"
                />
              </div>
              <div className="wa-field">
                <label htmlFor="wa-insp-notify-msg">Forward Alert Message</label>
                <textarea
                  id="wa-insp-notify-msg"
                  rows={4}
                  value={selectedNode.notifyMessage || ""}
                  onChange={(e) => onPatchNode(selectedNode.id, { notifyMessage: e.target.value })}
                  placeholder={"New Order / Lead!\nName: {{name}}\nPhone: {{phone}}\nLocation: {{mapsUrl}}"}
                />
                <p className="mt-1 text-[10px] text-slate-500 dark:text-zinc-400">
                  Supports {"{{name}}"}, {"{{phone}}"}, {"{{mapsUrl}}"}, and any captured form/variable placeholder.
                </p>
              </div>
              <label className="flex items-center gap-2 text-[11.5px] font-medium text-slate-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={selectedNode.notifyIncludeLocation !== false}
                  onChange={(e) => onPatchNode(selectedNode.id, { notifyIncludeLocation: e.target.checked })}
                />
                Also send native WhatsApp Location Pin when coordinates exist
              </label>
              <div className="wa-field border-t border-emerald-200/60 pt-2 dark:border-emerald-900/30">
                <label htmlFor="wa-insp-notify-tpl">Optional Meta Template (for alerts outside 24h window)</label>
                <select
                  id="wa-insp-notify-tpl"
                  value={selectedNode.templateName || ""}
                  onChange={(e) => {
                    const tpl = templates.find((t) => t.name === e.target.value);
                    onPatchNode(selectedNode.id, {
                      templateName: e.target.value || undefined,
                      templateLanguage: tpl?.language || selectedNode.templateLanguage || "en_US",
                    });
                  }}
                >
                  <option value="">None (send session text message)</option>
                  {templates.map((t) => (
                    <option key={t._id} value={t.name}>
                      {t.name} ({t.language} · {t.status})
                    </option>
                  ))}
                </select>
              </div>
              {selectedNode.templateName && (
                <div className="wa-field">
                  <label htmlFor="wa-insp-notify-tpl-vars">Template Body Variables (comma-separated)</label>
                  <input
                    id="wa-insp-notify-tpl-vars"
                    value={selectedNode.templateVariables || ""}
                    onChange={(e) => onPatchNode(selectedNode.id, { templateVariables: e.target.value })}
                    placeholder="{{name}}, {{phone}}, {{mapsUrl}}"
                  />
                </div>
              )}
            </div>
          )}

          {selectedNode.actionKind === "webhook" && (
            <div className="wa-field">
              <label htmlFor="wa-insp-wh-url">Destination HTTPS Endpoint</label>
              <input
                id="wa-insp-wh-url"
                type="url"
                value={selectedNode.webhookUrl || ""}
                onChange={(e) => onPatchNode(selectedNode.id, { webhookUrl: e.target.value })}
                placeholder="https://your-backend.com/hooks/whatsapp"
              />
            </div>
          )}
        </div>
      )}
    </>
  );
}
