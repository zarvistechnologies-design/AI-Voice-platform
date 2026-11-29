"use client";

import { useEffect, useRef, useState } from "react";
import { API_URL as API_BASE } from "@/lib/apiBase";
import { whatsappApi, type EcommerceProvider, type EcommerceStorePreview, type EcommerceStoreSummary, type WhatsAppAccountItem, type WhatsAppConnectionStatus, type WhatsAppFlowTriggerType } from "@/lib/whatsapp";
import { integrationsApi } from "@/lib/integrations";
import { WA_FLOW_BLUEPRINTS, type BlueprintIndustry, type FlowBlueprintPreset } from "./whatsappFlowStudioData";

function useNativeDialog(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleBackdropClick = (event: React.MouseEvent<HTMLDialogElement>) => {
    if (event.target === ref.current) {
      onClose();
    }
  };

  const handleCancel = (event: React.SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault();
    onClose();
  };

  return { ref, handleBackdropClick, handleCancel };
}

export function CreateWhatsAppFlowDialog({
  open,
  busy,
  connectedStores,
  onClose,
  onGenerateWithAi,
  onCreateFromBlueprint,
  onCreateBlank,
}: {
  open: boolean;
  busy: boolean;
  connectedStores: EcommerceStoreSummary[];
  onClose: () => void;
  onGenerateWithAi: (prompt: string, preferredStore?: string) => Promise<void>;
  onCreateFromBlueprint: (preset: FlowBlueprintPreset) => Promise<void>;
  onCreateBlank: () => Promise<void>;
}) {
  const { ref, handleBackdropClick, handleCancel } = useNativeDialog(open, onClose);
  const [prompt, setPrompt] = useState("");
  const [preferredStore, setPreferredStore] = useState("");
  const [promptError, setPromptError] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<BlueprintIndustry>("all");

  const activeStores = connectedStores.filter((s) => s.connected);
  const filteredBlueprints = WA_FLOW_BLUEPRINTS.filter(
    (b) => categoryFilter === "all" || b.category === categoryFilter,
  );

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!prompt.trim()) {
      setPromptError("Describe what this WhatsApp flow should do (for example: Shopify order tracking and catalog).");
      return;
    }
    setPromptError("");
    await onGenerateWithAi(prompt.trim(), preferredStore || undefined);
    setPrompt("");
  };

  return (
    <dialog
      ref={ref}
      className="wa-dialog"
      aria-labelledby="wa-create-flow-title"
      onClick={handleBackdropClick}
      onCancel={handleCancel}
    >
      <div className="wa-dialog-inner">
        <div className="wa-dialog-head">
          <div>
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              WhatsApp Flow Studio
            </span>
            <h2 id="wa-create-flow-title" className="mt-1 text-[19px] font-bold tracking-tight">
              Create WhatsApp Automation Flow
            </h2>
            <p className="mt-0.5 text-[12px] text-slate-500 dark:text-zinc-400">
              Build with AI Architect, start from an AiSensy/WATI e-commerce blueprint, or open a blank canvas.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close create flow dialog"
            className="grid size-8 place-items-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
          >
            ✕
          </button>
        </div>

        <div className="wa-dialog-body space-y-5">
          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="rounded-xl border border-violet-200 bg-violet-50/50 p-4 dark:border-violet-900/50 dark:bg-violet-950/20">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="wa-ai-create-prompt" className="text-[12.5px] font-bold text-slate-900 dark:text-zinc-100">
                ✦ AI Flow Architect
              </label>
              {activeStores.length > 0 && (
                <div className="flex items-center gap-2">
                  <label htmlFor="wa-ai-create-store" className="text-[11px] font-semibold text-slate-600 dark:text-zinc-400">
                    Store context
                  </label>
                  <select
                    id="wa-ai-create-store"
                    value={preferredStore}
                    onChange={(e) => setPreferredStore(e.target.value)}
                    className="h-7 rounded-md border border-slate-200 bg-white px-2 text-[11px] dark:border-zinc-700 dark:bg-zinc-900"
                  >
                    <option value="">Auto ({activeStores[0].storeName})</option>
                    {activeStores.map((s) => (
                      <option key={s.provider} value={s.provider}>
                        {s.platformLabel}: {s.storeName}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <textarea
              id="wa-ai-create-prompt"
              autoFocus
              rows={3}
              value={prompt}
              onChange={(e) => {
                setPrompt(e.target.value);
                if (promptError) setPromptError("");
              }}
              aria-describedby="wa-ai-create-hint wa-ai-create-err"
              aria-invalid={Boolean(promptError)}
              placeholder="e.g. Build an abandoned cart recovery flow for my Shopify store that greets the customer by name, shares a SAVE10 coupon + checkout URL, and routes replies to Razorpay payment or specialist chat."
              className="mt-2.5 w-full rounded-lg border border-slate-200 bg-white p-3 text-[12.5px] text-slate-900 focus:border-violet-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
            />
            <p id="wa-ai-create-hint" className="mt-1.5 text-[11px] text-slate-500 dark:text-zinc-400">
              AI generates positioned triggers, interactive quick-reply buttons, multi-branch conditions, and live e-commerce actions.
            </p>
            {promptError && (
              <p id="wa-ai-create-err" className="mt-1 text-[11.5px] font-semibold text-rose-600 dark:text-rose-400">
                {promptError}
              </p>
            )}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <button type="button" onClick={() => void onCreateBlank()} disabled={busy} className="wa-top-btn">
                + Blank Canvas
              </button>
              <button type="submit" disabled={busy} className="wa-top-btn-primary rounded-lg px-4 py-2 text-[12.5px]">
                {busy ? "Generating Flow..." : "✦ Generate & Open Studio"}
              </button>
            </div>
          </form>

          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[13.5px] font-bold">Ready-to-Launch Blueprints</h3>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                  Proven conversion playbooks modeled after AiSensy & WATI enterprise templates
                </p>
              </div>
              <div className="flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-zinc-800 dark:bg-zinc-900" role="tablist" aria-label="Blueprint categories">
                {(
                  [
                    { id: "all", label: "All (8)" },
                    { id: "ecommerce", label: "D2C Store" },
                    { id: "healthcare", label: "Healthcare" },
                    { id: "realestate", label: "Real Estate" },
                    { id: "edtech", label: "EdTech" },
                    { id: "fintech", label: "FinTech" },
                    { id: "saas", label: "SaaS / Ads" },
                  ] as const satisfies ReadonlyArray<{ id: BlueprintIndustry; label: string }>
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={categoryFilter === tab.id}
                    onClick={() => setCategoryFilter(tab.id)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                      categoryFilter === tab.id
                        ? "border border-slate-200 bg-white text-slate-900 shadow-sm dark:border-zinc-700 dark:bg-zinc-800 dark:text-white"
                        : "border border-transparent text-slate-500 hover:text-slate-800 dark:text-zinc-400"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {filteredBlueprints.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  disabled={busy}
                  onClick={() => void onCreateFromBlueprint(preset)}
                  className="flex flex-col items-start gap-1.5 rounded-xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-emerald-500 hover:bg-emerald-50/40 dark:border-zinc-800 dark:bg-zinc-900/70 dark:hover:border-emerald-500 dark:hover:bg-emerald-950/20"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[9.5px] font-bold tracking-wide text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                      {preset.badge}
                    </span>
                    <span className="text-[10.5px] text-slate-500 dark:text-zinc-400">
                      {preset.nodes.length} steps
                    </span>
                  </div>
                  <strong className="text-[13px] font-bold text-slate-900 dark:text-zinc-100">
                    {preset.name}
                  </strong>
                  <p className="line-clamp-2 text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">
                    {preset.description}
                  </p>
                  <span className="mt-1 text-[10.5px] font-semibold text-slate-600 dark:text-zinc-300">
                    Trigger: {preset.triggerKeyword || preset.triggerType}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
}

export function EcommerceStoreHubDialog({
  open,
  initialProvider = "shopify",
  stores,
  onClose,
  onStoresChanged,
}: {
  open: boolean;
  initialProvider?: EcommerceProvider;
  stores: EcommerceStoreSummary[];
  onClose: () => void;
  onStoresChanged: (nextStores: EcommerceStoreSummary[]) => void;
}) {
  const { ref, handleBackdropClick, handleCancel } = useNativeDialog(open, onClose);
  const [activeTab, setActiveTab] = useState<EcommerceProvider>(initialProvider);
  const [busy, setBusy] = useState(false);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [preview, setPreview] = useState<EcommerceStorePreview | null>(null);

  // Shopify fields
  const [shopifyDomain, setShopifyDomain] = useState("");
  const [shopifyName, setShopifyName] = useState("");
  const [shopifyToken, setShopifyToken] = useState("");

  // WooCommerce fields
  const [wooUrl, setWooUrl] = useState("");
  const [wooName, setWooName] = useState("");
  const [wooKey, setWooKey] = useState("");
  const [wooSecret, setWooSecret] = useState("");

  // Custom Store fields
  const [customMode, setCustomMode] = useState<"api" | "webhook">("api");
  const [customName, setCustomName] = useState("");
  const [customPlatform, setCustomPlatform] = useState("Magento / Custom API");
  const [customUrl, setCustomUrl] = useState("");
  const [customAuthHeader, setCustomAuthHeader] = useState("Authorization");
  const [customApiKey, setCustomApiKey] = useState("");
  const [customProductsEp, setCustomProductsEp] = useState("/api/products");
  const [customOrdersEp, setCustomOrdersEp] = useState("/api/orders");

  const selectedStore = stores.find((s) => s.provider === activeTab);

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const order: EcommerceProvider[] = ["shopify", "woocommerce", "custom_ecommerce"];
    const idx = order.indexOf(activeTab);
    if (event.key === "ArrowRight") {
      event.preventDefault();
      setActiveTab(order[(idx + 1) % order.length]);
      setError("");
      setSuccessMsg("");
      setPreview(null);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      setActiveTab(order[(idx - 1 + order.length) % order.length]);
      setError("");
      setSuccessMsg("");
      setPreview(null);
    }
  };

  const refreshStoreList = async () => {
    const res = await whatsappApi.listEcommerceStores();
    onStoresChanged(res.stores || []);
  };

  const handleConnect = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setSuccessMsg("");

    if (activeTab === "shopify") {
      if (!shopifyDomain.trim()) {
        setError("Enter your Shopify store domain (for example mybrand.myshopify.com).");
        return;
      }
      if (!shopifyToken.trim()) {
        setError("Enter your Shopify Admin API access token, or use One-Click OAuth below.");
        return;
      }
    } else if (activeTab === "woocommerce") {
      if (!wooUrl.trim() || !wooKey.trim() || !wooSecret.trim()) {
        setError("Store URL, Consumer Key, and Consumer Secret are all required for WooCommerce.");
        return;
      }
    } else if (customMode === "api" && !customUrl.trim()) {
      setError("Enter your Custom Store API base URL (must start with https://) or switch to Webhook mode.");
      return;
    }

    setBusy(true);
    try {
      const payload =
        activeTab === "shopify"
          ? {
            provider: "shopify" as const,
            storeUrl: shopifyDomain.trim(),
            storeName: shopifyName.trim() || undefined,
            accessToken: shopifyToken.trim(),
          }
          : activeTab === "woocommerce"
            ? {
              provider: "woocommerce" as const,
              storeUrl: wooUrl.trim(),
              storeName: wooName.trim() || undefined,
              consumerKey: wooKey.trim(),
              consumerSecret: wooSecret.trim(),
            }
            : {
              provider: "custom_ecommerce" as const,
              mode: customMode,
              storeName: customName.trim() || customPlatform.trim(),
              platformLabel: customPlatform.trim(),
              storeUrl: customUrl.trim(),
              authHeaderName: customAuthHeader.trim() || "Authorization",
              accessToken: customApiKey.trim(),
              productsEndpoint: customProductsEp.trim() || "/api/products",
              ordersEndpoint: customOrdersEp.trim() || "/api/orders",
            };

      const res = await whatsappApi.connectEcommerceStore(payload);
      await refreshStoreList();
      setSuccessMsg(`Connected ${res.store.platformLabel}: ${res.store.storeName}.`);
      setPreview(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not verify e-commerce store credentials.");
    } finally {
      setBusy(false);
    }
  };

  const handleShopifyOAuth = async () => {
    setError("");
    if (!shopifyDomain.trim()) {
      setError("Enter your Shopify shop domain first (e.g. mybrand.myshopify.com).");
      return;
    }
    setBusy(true);
    try {
      const res = await integrationsApi.shopifyOAuthUrl(shopifyDomain.trim());
      if (res.url) {
        window.location.href = res.url;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Shopify OAuth is not configured; connect with an Admin API Token instead.");
    } finally {
      setBusy(false);
    }
  };

  const handleLoadPreview = async () => {
    setPreviewBusy(true);
    setError("");
    try {
      const res = await whatsappApi.previewEcommerceStore(activeTab);
      setPreview(res.preview);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not pull live preview from store.");
    } finally {
      setPreviewBusy(false);
    }
  };

  const handleDisconnect = async () => {
    setBusy(true);
    setError("");
    setSuccessMsg("");
    try {
      await whatsappApi.disconnectEcommerceStore(activeTab);
      await refreshStoreList();
      setPreview(null);
      setSuccessMsg(`Disconnected ${activeTab} store.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not disconnect store.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={ref}
      className="wa-dialog"
      aria-labelledby="wa-ecom-hub-title"
      onClick={handleBackdropClick}
      onCancel={handleCancel}
    >
      <div className="wa-dialog-inner">
        <div className="wa-dialog-head">
          <div>
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
              Multi-Platform Commerce Connector
            </span>
            <h2 id="wa-ecom-hub-title" className="mt-1 text-[19px] font-bold tracking-tight">
              E-Commerce Store Hub
            </h2>
            <p className="mt-0.5 text-[12px] text-slate-500 dark:text-zinc-400">
              Connect Shopify, WooCommerce, Magento, BigCommerce, or any custom storefront so WhatsApp Flows pull live catalogs and real orders.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close e-commerce hub"
            className="grid size-8 place-items-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
          >
            ✕
          </button>
        </div>

        <div className="wa-dialog-body space-y-4">
          <div
            role="tablist"
            aria-label="E-Commerce Platforms"
            onKeyDown={handleTabKeyDown}
            className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-1.5 dark:border-zinc-800 dark:bg-zinc-900"
          >
            {(
              [
                { id: "shopify", label: "Shopify", sub: "GraphQL & OAuth" },
                { id: "woocommerce", label: "WooCommerce", sub: "REST API v3" },
                { id: "custom_ecommerce", label: "Custom Store API", sub: "Magento / BigCommerce / Webhook" },
              ] as const
            ).map((tab) => {
              const store = stores.find((s) => s.provider === tab.id);
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setError("");
                    setSuccessMsg("");
                    setPreview(null);
                  }}
                  className={`flex flex-col items-start rounded-lg px-3 py-2 text-left transition ${
                    isSelected
                      ? "bg-white text-slate-900 shadow-sm dark:bg-zinc-800 dark:text-white"
                      : "text-slate-600 hover:text-slate-900 dark:text-zinc-400"
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="text-[12.5px] font-bold">{tab.label}</span>
                    {store?.connected && (
                      <span className="size-2 rounded-full bg-emerald-500" title="Connected" />
                    )}
                  </div>
                  <span className="text-[10px] opacity-75">{tab.sub}</span>
                </button>
              );
            })}
          </div>

          {selectedStore?.connected && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-900/50 dark:bg-emerald-950/25">
              <div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                    CONNECTED
                  </span>
                  <strong className="text-[13px] font-bold">{selectedStore.storeName}</strong>
                </div>
                <p className="mt-1 text-[11px] text-slate-600 dark:text-zinc-400">
                  {selectedStore.storeUrl || "Webhook Mode"} · Verified {selectedStore.lastVerifiedAt ? new Date(selectedStore.lastVerifiedAt).toLocaleString() : "just now"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleLoadPreview()}
                  disabled={previewBusy}
                  className="wa-top-btn"
                >
                  {previewBusy ? "Pulling..." : "Test Live Catalog & Orders"}
                </button>
                <button
                  type="button"
                  onClick={() => void handleDisconnect()}
                  disabled={busy}
                  className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-[11.5px] font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900/60 dark:bg-zinc-900 dark:text-rose-400"
                >
                  Disconnect
                </button>
              </div>
            </div>
          )}

          {error && (
            <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12px] font-medium text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
              {error}
            </div>
          )}
          {successMsg && (
            <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[12px] font-medium text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
              {successMsg}
            </div>
          )}

          <form onSubmit={(e) => void handleConnect(e)} noValidate className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-zinc-800">
            {activeTab === "shopify" && (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="wa-field">
                    <label htmlFor="wa-shopify-domain">Shopify Store Domain</label>
                    <input
                      id="wa-shopify-domain"
                      type="text"
                      value={shopifyDomain}
                      onChange={(e) => { setShopifyDomain(e.target.value); setError(""); }}
                      placeholder="your-brand.myshopify.com"
                      required
                    />
                  </div>
                  <div className="wa-field">
                    <label htmlFor="wa-shopify-name">Display Store Name (optional)</label>
                    <input
                      id="wa-shopify-name"
                      type="text"
                      value={shopifyName}
                      onChange={(e) => setShopifyName(e.target.value)}
                      placeholder="Vozon D2C Store"
                    />
                  </div>
                </div>
                <div className="wa-field">
                  <label htmlFor="wa-shopify-token">Admin API Access Token (Custom App)</label>
                  <input
                    id="wa-shopify-token"
                    type="password"
                    value={shopifyToken}
                    onChange={(e) => { setShopifyToken(e.target.value); setError(""); }}
                    placeholder="shpat_xxxxxxxxxxxxxxxxxxxxxxxx"
                    aria-describedby="wa-shopify-token-hint"
                  />
                  <p id="wa-shopify-token-hint" className="wa-field-hint">
                    In Shopify Admin: Settings → Apps and sales channels → Develop apps → Admin API scopes (<code>read_products</code>, <code>read_orders</code>, <code>read_customers</code>). Or use 1-Click OAuth below.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  {selectedStore?.platformConfigured && (
                    <button type="button" onClick={() => void handleShopifyOAuth()} disabled={busy} className="wa-top-btn">
                      Connect via Shopify OAuth ↗
                    </button>
                  )}
                  <button type="submit" disabled={busy} className="wa-top-btn-primary ml-auto rounded-lg px-4 py-2 text-[12px]">
                    {busy ? "Verifying Shopify..." : "Verify & Save Shopify Token"}
                  </button>
                </div>
              </>
            )}

            {activeTab === "woocommerce" && (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="wa-field">
                    <label htmlFor="wa-woo-url">WordPress / WooCommerce Store URL</label>
                    <input
                      id="wa-woo-url"
                      type="url"
                      value={wooUrl}
                      onChange={(e) => { setWooUrl(e.target.value); setError(""); }}
                      placeholder="https://shop.yourcompany.com"
                      required
                    />
                  </div>
                  <div className="wa-field">
                    <label htmlFor="wa-woo-name">Store Display Name (optional)</label>
                    <input
                      id="wa-woo-name"
                      type="text"
                      value={wooName}
                      onChange={(e) => setWooName(e.target.value)}
                      placeholder="My Woo Store"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="wa-field">
                    <label htmlFor="wa-woo-key">REST Consumer Key</label>
                    <input
                      id="wa-woo-key"
                      type="text"
                      value={wooKey}
                      onChange={(e) => { setWooKey(e.target.value); setError(""); }}
                      placeholder="ck_xxxxxxxxxxxxxxxx"
                      required
                    />
                  </div>
                  <div className="wa-field">
                    <label htmlFor="wa-woo-secret">REST Consumer Secret</label>
                    <input
                      id="wa-woo-secret"
                      type="password"
                      value={wooSecret}
                      onChange={(e) => { setWooSecret(e.target.value); setError(""); }}
                      placeholder="cs_xxxxxxxxxxxxxxxx"
                      required
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                    WooCommerce → Settings → Advanced → REST API (Read permission)
                  </span>
                  <button type="submit" disabled={busy} className="wa-top-btn-primary rounded-lg px-4 py-2 text-[12px]">
                    {busy ? "Testing REST API..." : "Verify & Connect WooCommerce"}
                  </button>
                </div>
              </>
            )}

            {activeTab === "custom_ecommerce" && (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="wa-field">
                    <label htmlFor="wa-custom-mode">Integration Mode</label>
                    <select
                      id="wa-custom-mode"
                      value={customMode}
                      onChange={(e) => setCustomMode(e.target.value as "api" | "webhook")}
                    >
                      <option value="api">Live REST API Pull</option>
                      <option value="webhook">Inbound Webhook Push Only</option>
                    </select>
                  </div>
                  <div className="wa-field">
                    <label htmlFor="wa-custom-platform">Platform Label</label>
                    <input
                      id="wa-custom-platform"
                      type="text"
                      value={customPlatform}
                      onChange={(e) => setCustomPlatform(e.target.value)}
                      placeholder="Magento, BigCommerce, Dukaan..."
                    />
                  </div>
                  <div className="wa-field">
                    <label htmlFor="wa-custom-name">Store Display Name</label>
                    <input
                      id="wa-custom-name"
                      type="text"
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      placeholder="Flagship Storefront"
                    />
                  </div>
                </div>

                {customMode === "api" && (
                  <>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="wa-field">
                        <label htmlFor="wa-custom-url">Store HTTPS Base URL</label>
                        <input
                          id="wa-custom-url"
                          type="url"
                          value={customUrl}
                          onChange={(e) => { setCustomUrl(e.target.value); setError(""); }}
                          placeholder="https://api.yourstore.com"
                          required
                        />
                      </div>
                      <div className="wa-field">
                        <label htmlFor="wa-custom-header">Auth Header Name</label>
                        <input
                          id="wa-custom-header"
                          type="text"
                          value={customAuthHeader}
                          onChange={(e) => setCustomAuthHeader(e.target.value)}
                          placeholder="Authorization or X-Api-Key"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="wa-field">
                        <label htmlFor="wa-custom-products-ep">Products JSON Path</label>
                        <input
                          id="wa-custom-products-ep"
                          type="text"
                          value={customProductsEp}
                          onChange={(e) => setCustomProductsEp(e.target.value)}
                          placeholder="/api/products"
                        />
                      </div>
                      <div className="wa-field">
                        <label htmlFor="wa-custom-orders-ep">Orders JSON Path</label>
                        <input
                          id="wa-custom-orders-ep"
                          type="text"
                          value={customOrdersEp}
                          onChange={(e) => setCustomOrdersEp(e.target.value)}
                          placeholder="/api/orders"
                        />
                      </div>
                      <div className="wa-field">
                        <label htmlFor="wa-custom-key">API Key / Bearer Token</label>
                        <input
                          id="wa-custom-key"
                          type="password"
                          value={customApiKey}
                          onChange={(e) => setCustomApiKey(e.target.value)}
                          placeholder="Optional token"
                        />
                      </div>
                    </div>
                  </>
                )}

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-slate-500 dark:text-zinc-400">
                    Protected against SSRF; every Flow exposes a dedicated signed Webhook URL in Settings.
                  </span>
                  <button type="submit" disabled={busy} className="wa-top-btn-primary rounded-lg px-4 py-2 text-[12px]">
                    {busy ? "Verifying..." : "Save Custom Store"}
                  </button>
                </div>
              </>
            )}
          </form>

          {preview && (
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2 dark:border-zinc-800 dark:bg-zinc-900/50">
              <div>
                <h4 className="mb-2 text-[12px] font-bold">Live Catalog ({preview.products.length})</h4>
                {preview.products.length === 0 ? (
                  <p className="text-[11px] text-slate-500">No products returned by store endpoint.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {preview.products.map((prod) => (
                      <li key={prod.id} className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[11.5px] dark:border-zinc-800 dark:bg-zinc-950">
                        <span className="truncate font-semibold">{prod.title}</span>
                        <span className="ml-2 shrink-0 text-emerald-700 dark:text-emerald-400">
                          {prod.currency} {prod.price}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <h4 className="mb-2 text-[12px] font-bold">Recent Orders ({preview.orders.length})</h4>
                {preview.orders.length === 0 ? (
                  <p className="text-[11px] text-slate-500">No recent orders returned.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {preview.orders.map((ord) => (
                      <li key={ord.id} className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[11.5px] dark:border-zinc-800 dark:bg-zinc-950">
                        <div>
                          <strong className="font-bold">{ord.orderNumber}</strong>
                          <span className="ml-1.5 text-[10.5px] text-slate-500">{ord.fulfillmentStatus}</span>
                        </div>
                        <span className="font-semibold">{ord.currency} {ord.total}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}

export function LivePhoneTestDialog({
  open,
  flowName,
  triggerKeyword,
  triggerType,
  accounts,
  webhookBaseUrl,
  flowId,
  hasUnsavedChanges,
  senderPhoneNumberId,
  webhookSecret,
  onClose,
  onSuccess,
}: {
  open: boolean;
  flowName: string;
  triggerKeyword: string;
  triggerType: WhatsAppFlowTriggerType;
  accounts: WhatsAppAccountItem[];
  webhookBaseUrl?: string;
  flowId?: string;
  hasUnsavedChanges?: boolean;
  senderPhoneNumberId?: string;
  webhookSecret?: string;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}) {
  const { ref, handleBackdropClick, handleCancel } = useNativeDialog(open, onClose);
  const [phone, setPhone] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [liveConnection, setLiveConnection] = useState<WhatsAppConnectionStatus | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    whatsappApi.getStatus()
      .then((status) => { if (!cancelled) setLiveConnection(status); })
      .catch(() => { /* The send endpoint checks the connection directly. */ });
    return () => { cancelled = true; };
  }, [open]);

  const availableAccounts = liveConnection?.accounts ?? accounts;
  const senderAccount = senderPhoneNumberId
    ? availableAccounts.find((account) => account.phoneNumberId === senderPhoneNumberId || account.accountId === senderPhoneNumberId)
    : availableAccounts.find((account) => account.isPrimary) || availableAccounts[0];
  const startKeyword = triggerKeyword.split(",")[0]?.trim() || "Hi";

  const handleSend = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!phone.trim()) {
      setError("Enter a WhatsApp phone number including country code (e.g. +919876543210).");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (!flowId) throw new Error("Save this flow before testing it on a phone.");
      const res = await whatsappApi.sendFlowPhonePreview(flowId, phone.trim(), customerName.trim());
      onSuccess(`Sent ${flowName} to ${res.recipientPhone}. Continue the flow in WhatsApp.`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send live WhatsApp message. Make sure Meta WhatsApp is connected.");
    } finally {
      setBusy(false);
    }
  };

  const base = webhookBaseUrl || API_BASE || "";
  const sampleCurl = flowId
    ? `curl -X POST "${base}/api/webhooks/whatsapp-flow/${flowId}?secret=${webhookSecret || "YOUR_SECRET"}" -H "Content-Type: application/json" -d '{"phone":"+919876543210","name":"Alex","order_number":"#1001","cart_url":"https://store.example.com/cart"}'`
    : "";

  return (
    <dialog
      ref={ref}
      className="wa-dialog"
      aria-labelledby="wa-live-test-title"
      onClick={handleBackdropClick}
      onCancel={handleCancel}
    >
      <div className="wa-dialog-inner">
        <div className="wa-dialog-head">
          <div>
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Meta Cloud API Dispatch
            </span>
            <h2 id="wa-live-test-title" className="mt-1 text-[18px] font-bold tracking-tight">
              Send Live Phone Preview
            </h2>
            <p className="mt-0.5 text-[12px] text-slate-500 dark:text-zinc-400">
              Send the selected flow&apos;s first message and buttons to a WhatsApp phone.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close live test dialog"
            className="grid size-8 place-items-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
          >
            ✕
          </button>
        </div>

        <div className="wa-dialog-body space-y-4">
          {liveConnection?.connected === false && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-[12px] text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
              No WhatsApp Business number connected yet. Connect a Meta WABA line to send live messages, or use the built-in <strong>Simulator</strong> tab anytime for zero-cost testing.
            </div>
          )}

          <div className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-[12px] text-sky-900 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-200">
            <strong>Connected sender:</strong> {senderAccount?.displayPhoneNumber || "No matching connected number"}. <strong>Flow:</strong> {flowName}.
            From the recipient phone, first {triggerType === "keyword" ? <>send <strong>{startKeyword}</strong></> : "send a message"} to this business number. For a QR test, scan and tap Send in WhatsApp. Then use this preview button if needed. WhatsApp only allows these interactive messages while the customer chat is open.
          </div>

          {(hasUnsavedChanges || !flowId) && (
            <p className="text-[12px] font-semibold text-amber-800 dark:text-amber-300">
              Save this flow before sending a live phone preview. Draft flows can be tested without activating them.
            </p>
          )}

          <form onSubmit={(e) => void handleSend(e)} noValidate className="space-y-3">
            <div className="wa-field">
              <label htmlFor="wa-test-phone">Test phone to receive the flow (E.164)</label>
              <input
                id="wa-test-phone"
                autoFocus
                type="tel"
                value={phone}
                onChange={(e) => { setPhone(e.target.value); setError(""); }}
                placeholder="+919876543210"
                aria-invalid={Boolean(error)}
              />
            </div>

            <div className="wa-field">
              <label htmlFor="wa-test-name">Customer Name (optional)</label>
              <input
                id="wa-test-name"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Alex"
              />
            </div>

            {error && <p className="text-[12px] font-semibold text-rose-600 dark:text-rose-400">{error}</p>}

            <div className="flex justify-end gap-2">
              <button type="button" onClick={onClose} className="wa-top-btn">Cancel</button>
              <button type="submit" disabled={busy || !flowId || hasUnsavedChanges} className="wa-top-btn-primary rounded-lg px-4 py-2 text-[12px]">
                {busy ? "Sending..." : "Send Flow to Phone"}
              </button>
            </div>
          </form>

          {sampleCurl && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
              <span className="block text-[11px] font-bold text-slate-700 dark:text-zinc-300">
                Simulate Store Webhook via cURL
              </span>
              <code className="mt-1.5 block overflow-x-auto whitespace-pre rounded bg-slate-900 p-2.5 text-[10.5px] text-emerald-300">
                {sampleCurl}
              </code>
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
