"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  whatsappApi,
  type EcommerceProvider,
  type EcommerceStoreSummary,
  type WhatsAppAccountItem,
  type WhatsAppFlow,
  type WhatsAppFlowTriggerType,
} from "@/lib/whatsapp";

type Props = {
  activeFlowId: string;
  flowName: string;
  triggerKeyword: string;
  triggerType: WhatsAppFlowTriggerType;
  flowStatus: WhatsAppFlow["status"];
  accounts: WhatsAppAccountItem[];
  selectedPhoneNumberId: string;
  stores: EcommerceStoreSummary[];
  preferredProvider: string;
  defaultPublicWebhookUrl?: string;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
};

export function WhatsAppFlowGrowthTools({
  activeFlowId,
  flowName,
  triggerKeyword,
  triggerType,
  flowStatus,
  accounts,
  selectedPhoneNumberId,
  stores,
  preferredProvider,
  defaultPublicWebhookUrl = "",
  onNotice,
  onError,
}: Props) {
  const activeAccount = selectedPhoneNumberId
    ? accounts.find((a) => a.phoneNumberId === selectedPhoneNumberId || a.accountId === selectedPhoneNumberId) || null
    : accounts.find((a) => a.isPrimary) || accounts[0] || null;

  const displayDigits = String(activeAccount?.displayPhoneNumber || "").replace(/\D+/g, "");
  const phoneIdDigits = String(activeAccount?.phoneNumberId || "").replace(/\D+/g, "");
  const digitsOnly = displayDigits.length >= 10 && displayDigits.length <= 15 && displayDigits !== phoneIdDigits
    ? displayDigits
    : "";
  const canStartFromChat = triggerType === "keyword" || triggerType === "any_message" || triggerType === "new_contact";
  const keywordReady = triggerType !== "keyword" || Boolean(triggerKeyword.trim());
  const defaultPhrase = (triggerKeyword || "Hi").split(",")[0]?.trim() || "Hi";
  const [prefillText, setPrefillText] = useState(defaultPhrase);
  const [qrDataUrl, setQrDataUrl] = useState("");

  const effectivePrefill = prefillText || defaultPhrase;
  const keywordMatchesPrefill = triggerType !== "keyword" || triggerKeyword.split(",")
    .map((keyword) => keyword.trim().toLowerCase())
    .filter(Boolean)
    .some((keyword) => effectivePrefill.toLowerCase().includes(keyword));
  const qrReady = flowStatus === "active" && canStartFromChat && keywordReady && keywordMatchesPrefill && Boolean(digitsOnly);
  const waShareLink = qrReady
    ? `https://wa.me/${digitsOnly}?text=${encodeURIComponent(effectivePrefill)}`
    : "";

  useEffect(() => {
    let cancelled = false;
    if (!waShareLink) return;
    QRCode.toDataURL(waShareLink, { margin: 1, width: 176 })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl("");
      });
    return () => {
      cancelled = true;
    };
  }, [waShareLink]);

  const connectedStores = stores.filter((s) => s.connected && (s.provider === "shopify" || s.provider === "woocommerce"));
  const defaultStoreProvider =
    (connectedStores.find((s) => s.provider === preferredProvider)?.provider as EcommerceProvider | undefined) ||
    (connectedStores[0]?.provider as EcommerceProvider | undefined) ||
    "shopify";

  const [bindProvider, setBindProvider] = useState<EcommerceProvider>(defaultStoreProvider);
  const [publicBaseUrl, setPublicBaseUrl] = useState("");
  const [bindBusy, setBindBusy] = useState(false);
  const [bindReport, setBindReport] = useState<{
    registered: Array<{ topic: string; id: string }>;
    failed: Array<{ topic: string; reason: string }>;
    webhookUrl: string;
  } | null>(null);

  const handleCopyShareLink = async () => {
    if (!waShareLink) return;
    try {
      await navigator.clipboard.writeText(waShareLink);
      onNotice("WhatsApp wa.me entry link copied to clipboard.");
    } catch {
      onNotice("Copy the wa.me link directly from the field.");
    }
  };

  const handleDownloadQrSvg = async () => {
    if (!waShareLink) return;
    try {
      const svgString = await QRCode.toString(waShareLink, { type: "svg", margin: 1, width: 256 });
      const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${(flowName || "whatsapp-flow").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-qr.svg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      onNotice("Downloaded high-res ISO QR SVG.");
    } catch (err) {
      onError(err instanceof Error ? err.message : "Could not generate SVG QR file.");
    }
  };

  const handleAutoBindStoreWebhooks = async () => {
    if (!activeFlowId) {
      onError("Save the WhatsApp flow first before registering store webhooks.");
      return;
    }
    setBindBusy(true);
    setBindReport(null);
    try {
      const res = await whatsappApi.registerStoreWebhooksForFlow(activeFlowId, {
        provider: bindProvider,
        ...(publicBaseUrl.trim() ? { publicBaseUrl: publicBaseUrl.trim() } : {}),
      });
      setBindReport({
        registered: res.registration.registered,
        failed: res.registration.failed,
        webhookUrl: res.webhookUrl,
      });
      if (res.registration.registered.length > 0) {
        onNotice(
          `Bound ${res.registration.registered.length} webhook(s) to ${res.registration.storeName}.`,
        );
      } else {
        onError("No webhooks registered — verify public HTTPS URL and store permissions.");
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : "Auto-registration failed.");
    } finally {
      setBindBusy(false);
    }
  };

  return (
    <div className="mx-auto mt-5 grid max-w-5xl grid-cols-1 gap-5 md:grid-cols-2">
      {/* Entry Share Link + ISO QR Generator */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div>
          <h3 className="text-[15px] font-bold">wa.me Share Link & Print QR Code</h3>
          <p className="text-[12px] text-slate-500 dark:text-zinc-400">
            Scan or open the link, then tap Send in WhatsApp. The QR opens a chat with your trigger pre-filled; scanning alone does not send it.
          </p>
        </div>

        <div className="wa-field">
          <label htmlFor="wa-growth-prefill">Pre-filled Greeting Text</label>
          <input
            id="wa-growth-prefill"
            value={prefillText}
            onChange={(e) => setPrefillText(e.target.value)}
            placeholder={defaultPhrase}
          />
        </div>

        {!qrReady ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[12px] text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
            {flowStatus !== "active"
              ? "Activate this flow before sharing its live QR code."
              : !canStartFromChat
                ? "This flow trigger cannot start from a QR chat. Choose Keyword, Any Inbound Message, or First Message from New Contact."
                : !keywordReady
                  ? "Enter a trigger keyword before generating a live QR code."
                  : !keywordMatchesPrefill
                    ? "The pre-filled message must contain one of this flow's trigger keywords."
                  : selectedPhoneNumberId && !activeAccount
                    ? "The WhatsApp number assigned to this flow is no longer connected. Choose a connected number in Settings."
                    : "The connected account has no usable public WhatsApp phone number. Refresh the connection before creating a QR code."}
          </div>
        ) : (
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            {waShareLink && qrDataUrl && (
              <div className="shrink-0 rounded-xl border border-slate-200 bg-white p-2 shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrDataUrl}
                  alt={`WhatsApp QR code for ${flowName || "flow"}`}
                  width={132}
                  height={132}
                />
              </div>
            )}
            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="wa-field">
                <label htmlFor="wa-growth-link">Direct Entry URL</label>
                <input
                  id="wa-growth-link"
                  readOnly
                  value={waShareLink}
                  onFocus={(e) => e.currentTarget.select()}
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <a href={waShareLink} target="_blank" rel="noreferrer" className="wa-top-btn">
                  Open WhatsApp
                </a>
                <button type="button" onClick={() => void handleCopyShareLink()} className="wa-top-btn">
                  Copy wa.me Link
                </button>
                <button type="button" onClick={() => void handleDownloadQrSvg()} className="wa-top-btn wa-top-btn-primary">
                  Download QR (.svg)
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 1-Click Auto-Register Store Webhooks */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <div>
          <h3 className="text-[15px] font-bold">1-Click Shopify / WooCommerce Webhook Bind</h3>
          <p className="text-[12px] text-slate-500 dark:text-zinc-400">
            Automatically subscribe store events (order created, checkout/cart update, fulfilled) to this flow via API — zero manual pasting.
          </p>
        </div>

        {connectedStores.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-[12px] text-slate-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
            Connect Shopify or WooCommerce in the <strong>Stores</strong> hub first to enable 1-click webhook subscription.
          </div>
        ) : (
          <>
            <div className="wa-field">
              <label htmlFor="wa-bind-store">Target Connected Store</label>
              <select
                id="wa-bind-store"
                value={bindProvider}
                onChange={(e) => setBindProvider(e.target.value as EcommerceProvider)}
              >
                {connectedStores.map((s) => (
                  <option key={s.provider} value={s.provider}>
                    {s.platformLabel}: {s.storeName} ({s.storeUrl})
                  </option>
                ))}
              </select>
            </div>

            <div className="wa-field">
              <label htmlFor="wa-bind-base">Public HTTPS Backend URL (override for local dev)</label>
              <input
                id="wa-bind-base"
                type="url"
                value={publicBaseUrl}
                onChange={(e) => setPublicBaseUrl(e.target.value)}
                placeholder={
                  defaultPublicWebhookUrl.startsWith("https://")
                    ? `Auto: ${defaultPublicWebhookUrl} (leave blank in production)`
                    : "https://api.yourdomain.com (required if localhost)"
                }
              />
            </div>

            <button
              type="button"
              disabled={bindBusy || !activeFlowId}
              onClick={() => void handleAutoBindStoreWebhooks()}
              className="wa-top-btn wa-top-btn-primary w-full justify-center"
            >
              {bindBusy ? "Registering Store Webhooks..." : "⚡ Auto-Bind Store Webhooks"}
            </button>

            {bindReport && (
              <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] dark:border-zinc-800 dark:bg-zinc-950">
                <div className="font-bold">Webhook Target: {bindReport.webhookUrl}</div>
                {bindReport.registered.map((r) => (
                  <div key={r.topic} className="text-emerald-700 dark:text-emerald-400">
                    ✓ {r.topic} (ID: {r.id})
                  </div>
                ))}
                {bindReport.failed.map((f) => (
                  <div key={f.topic} className="text-rose-600 dark:text-rose-400">
                    ✕ {f.topic}: {f.reason}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
