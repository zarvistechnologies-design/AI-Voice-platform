"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { integrationsApi, type IntegrationProvider } from "@/lib/integrations";
import {
  CUSTOM_WHATSAPP_PRESETS,
  type CustomWhatsAppAuthType,
} from "@/lib/whatsappCustomPresets";

declare global {
  interface Window {
    FB?: {
      init: (options: Record<string, unknown>) => void;
      login: (
        callback: (response: {
          authResponse?: { code?: string; accessToken?: string };
          status?: string;
          error?: string;
          error_message?: string;
          error_description?: string;
        }) => void,
        options?: Record<string, unknown>,
      ) => void;
    };
    fbAsyncInit?: () => void;
  }
}

interface WhatsAppModalProps {
  integration: IntegrationProvider | undefined;
  onClose: () => void;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}

export function WhatsAppModal({
  integration,
  onClose,
  onSuccess,
  onError,
}: WhatsAppModalProps) {
  const isConnected = integration?.connected ?? false;
  const metadata = (integration?.metadata ?? {}) as Record<string, unknown>;

  const [busy, setBusy] = useState(false);
  const [connectMode, setConnectMode] = useState<"popup" | "manual" | "custom_api">("popup");
  const [useCoexistence, setUseCoexistence] = useState(false);
  const [sdkStatus, setSdkStatus] = useState<"loading" | "ready" | "error">("loading");
  const metaAppId = process.env.NEXT_PUBLIC_META_APP_ID?.trim();
  const metaConfigId = process.env.NEXT_PUBLIC_META_CONFIG_ID?.trim();
  const hasValidMetaIds = /^\d+$/.test(metaAppId ?? "") && /^\d+$/.test(metaConfigId ?? "");
  const canUseMetaSdk = typeof window === "undefined" ||
    window.location.protocol === "https:" ||
    ["localhost", "127.0.0.1"].includes(window.location.hostname);

  // Manual / Sandbox credentials state
  const [manualPhoneId, setManualPhoneId] = useState("");
  const [manualWabaId, setManualWabaId] = useState("");
  const [manualAccessToken, setManualAccessToken] = useState("");

  // Third-Party / Custom API state
  const [customPresetId, setCustomPresetId] = useState("custom");
  const [customProviderName, setCustomProviderName] = useState(CUSTOM_WHATSAPP_PRESETS[0].providerName);
  const [customDisplayPhone, setCustomDisplayPhone] = useState("");
  const [customApiUrl, setCustomApiUrl] = useState(CUSTOM_WHATSAPP_PRESETS[0].apiUrl);
  const [customAuthType, setCustomAuthType] = useState<CustomWhatsAppAuthType>(CUSTOM_WHATSAPP_PRESETS[0].authType);
  const [customAuthHeaderName, setCustomAuthHeaderName] = useState(CUSTOM_WHATSAPP_PRESETS[0].authHeaderName);
  const [customAuthQueryParam, setCustomAuthQueryParam] = useState(CUSTOM_WHATSAPP_PRESETS[0].authQueryParam);
  const [customApiKey, setCustomApiKey] = useState("");
  const [customDefaultTemplate, setCustomDefaultTemplate] = useState("");
  const [customDefaultLanguage, setCustomDefaultLanguage] = useState("en");
  const [customPayloadTemplate, setCustomPayloadTemplate] = useState(CUSTOM_WHATSAPP_PRESETS[0].payloadTemplate);

  const isConnectedCustomApi = metadata.connectionType === "custom_api";
  const selectedPreset = CUSTOM_WHATSAPP_PRESETS.find((p) => p.id === customPresetId) || CUSTOM_WHATSAPP_PRESETS[0];

  function applyCustomPreset(presetId: string) {
    setCustomPresetId(presetId);
    const preset = CUSTOM_WHATSAPP_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setCustomProviderName(preset.providerName);
    setCustomApiUrl(preset.apiUrl);
    setCustomAuthType(preset.authType);
    setCustomAuthHeaderName(preset.authHeaderName);
    setCustomAuthQueryParam(preset.authQueryParam);
    setCustomPayloadTemplate(preset.payloadTemplate);
  }

  const sessionInfoRef = useRef<{
    waba_id?: string;
    phone_number_id?: string;
    business_id?: string;
    event?: string;
    isCoexistence?: boolean;
  }>({});

  // Test message state
  const [recipientPhone, setRecipientPhone] = useState("");
  const [testTemplateName, setTestTemplateName] = useState(String(metadata.defaultTemplateName || ""));
  const [testTemplateVars, setTestTemplateVars] = useState("");
  const [testMessage, setTestMessage] = useState(
    "✅ *Appointment Confirmed - Vozon Health*\n\nHello! Your appointment is confirmed for tomorrow at 11:30 AM with Dr. Saroya.\n📍 Location: City Branch\n\nPlease arrive 10 minutes prior.",
  );
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    messageId?: string;
    error?: string;
  } | null>(null);

  // Initialize the Facebook SDK and listen for Embedded Signup session details.
  useEffect(() => {
    if (!hasValidMetaIds || !canUseMetaSdk) return;

    const initializeSdk = () => {
      if (!window.FB) {
        setSdkStatus("error");
        return;
      }
      window.FB.init({
        appId: metaAppId,
        autoLogAppEvents: true,
        xfbml: true,
        version: "v22.0",
      });
      setSdkStatus("ready");
    };

    window.fbAsyncInit = initializeSdk;
    let script = document.getElementById("facebook-jssdk") as HTMLScriptElement | null;
    const handleSdkError = () => setSdkStatus("error");
    if (window.FB) {
      initializeSdk();
    } else if (!script) {
      script = document.createElement("script");
      script.id = "facebook-jssdk";
      script.src = "https://connect.facebook.net/en_US/sdk.js";
      script.async = true;
      script.defer = true;
      document.body.appendChild(script);
    }
    script?.addEventListener("error", handleSdkError);

    const handleMessage = (event: MessageEvent) => {
      if (
        event.origin !== "https://www.facebook.com" &&
        event.origin !== "https://web.facebook.com" &&
        event.origin !== window.location.origin
      ) {
        return;
      }

      try {
        const data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        if (data?.type === "WA_EMBEDDED_SIGNUP") {
          const signupEvent = typeof data.event === "string" ? data.event : "";
          if (signupEvent === "CANCEL" || signupEvent === "ERROR") {
            return;
          }
          const info = data.data as {
            waba_id?: string;
            phone_number_id?: string;
            business_id?: string;
          } | undefined;
          if (info) {
            sessionInfoRef.current = {
              ...info,
              event: signupEvent || undefined,
              isCoexistence: signupEvent === "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING",
            };
          }
        }
      } catch {
        // Non-JSON message from other extensions, ignore safely
      }
    };

    window.addEventListener("message", handleMessage);
    return () => {
      script?.removeEventListener("error", handleSdkError);
      window.removeEventListener("message", handleMessage);
      if (window.fbAsyncInit === initializeSdk) window.fbAsyncInit = undefined;
    };
  }, [metaAppId, hasValidMetaIds, canUseMetaSdk]);

  const handleProcessCode = async (code: string) => {
    const wabaId = sessionInfoRef.current.waba_id;
    const phoneNumberId = sessionInfoRef.current.phone_number_id;
    const businessId = sessionInfoRef.current.business_id;
    const detectedCoexistence = sessionInfoRef.current.isCoexistence ?? useCoexistence;

    try {
      setBusy(true);
      const res = await integrationsApi.completeWhatsAppEmbeddedSignup({
        code,
        wabaId: wabaId || undefined,
        phoneNumberId: phoneNumberId || undefined,
        businessId: businessId || undefined,
        isCoexistence: detectedCoexistence,
        signupEvent: sessionInfoRef.current.event,
      });
      onSuccess(res.message || "WhatsApp Business connected successfully!");
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to connect WhatsApp account.");
    } finally {
      setBusy(false);
    }
  };

  // Launch Meta Embedded Signup Popup
  const handleLaunchSignup = () => {
    if (!hasValidMetaIds) {
      onError("Meta Embedded Signup needs a valid numeric App ID and WhatsApp Embedded Signup configuration ID from the same Meta app.");
      return;
    }
    if (!canUseMetaSdk || sdkStatus !== "ready" || !window.FB) {
      onError("Meta signup could not load. Check that this site uses HTTPS and that the Facebook SDK is allowed in your browser.");
      return;
    }

    sessionInfoRef.current = {};
    setBusy(true);

    const extras: Record<string, unknown> = {
      setup: {},
      sessionInfoVersion: "3",
    };
    if (useCoexistence) {
      extras.featureType = "whatsapp_business_app_onboarding";
    }

    try {
      window.FB.login(
        (response) => {
          if (response.authResponse?.code) {
            void handleProcessCode(response.authResponse.code);
          } else {
            setBusy(false);
            onError("Meta signup did not return an authorization code. If Meta says the feature is unavailable, check this app's Embedded Signup configuration, allowed domain, and app access in Meta for Developers.");
          }
        },
        {
          config_id: metaConfigId,
          response_type: "code",
          override_default_response_type: true,
          extras,
        },
      );
    } catch (error) {
      setBusy(false);
      onError(error instanceof Error ? error.message : "Could not open Meta signup.");
    }
  };

  // Direct manual connect for developer testing / sandbox credentials
  const handleManualConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualPhoneId.trim() || !manualWabaId.trim() || !manualAccessToken.trim()) {
      onError("Please fill in Phone Number ID, WABA ID, and Access Token.");
      return;
    }

    setBusy(true);
    try {
      const res = await integrationsApi.completeWhatsAppEmbeddedSignup({
        wabaId: manualWabaId.trim(),
        phoneNumberId: manualPhoneId.trim(),
        accessToken: manualAccessToken.trim(),
      });
      onSuccess(res.message || "WhatsApp connected successfully!");
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to connect credentials.");
    } finally {
      setBusy(false);
    }
  };

  // Send a test WhatsApp message to phone
  const handleSendTestMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientPhone.trim()) {
      onError("Please enter a recipient phone number.");
      return;
    }

    setBusy(true);
    setTestResult(null);

    try {
      const parsedVars = testTemplateVars
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean);
      const res = await integrationsApi.sendWhatsAppTestMessage(
        recipientPhone.trim(),
        testMessage.trim(),
        isConnectedCustomApi
          ? {
              templateName: testTemplateName.trim() || String(metadata.defaultTemplateName || "") || undefined,
              language: String(metadata.defaultLanguage || "en"),
              variables: parsedVars,
            }
          : undefined,
      );
      setTestResult({ ok: true, messageId: res.messageId });
      onSuccess(`Test message sent successfully to ${res.sentTo}!`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to send test message.";
      setTestResult({ ok: false, error: message });
      onError(message);
    } finally {
      setBusy(false);
    }
  };

  const handleCustomApiConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customApiUrl.trim() || !customApiKey.trim()) {
      onError("Please provide API Endpoint URL and API Key.");
      return;
    }
    setBusy(true);
    try {
      const res = await integrationsApi.connectWhatsAppCustomApi({
        providerName: customProviderName.trim() || "Custom WhatsApp API",
        displayPhoneNumber: customDisplayPhone.trim() || undefined,
        apiUrl: customApiUrl.trim(),
        httpMethod: "POST",
        authType: customAuthType,
        authHeaderName: customAuthHeaderName.trim() || undefined,
        authQueryParam: customAuthQueryParam.trim() || undefined,
        apiKey: customApiKey.trim(),
        payloadTemplate: customPayloadTemplate.trim(),
        defaultTemplateName: customDefaultTemplate.trim() || undefined,
        defaultLanguage: customDefaultLanguage.trim() || "en",
      });
      onSuccess(res.message || "Third-party WhatsApp API connected!");
      onClose();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to connect third-party WhatsApp API.");
    } finally {
      setBusy(false);
    }
  };

  // Disconnect integration
  const handleDisconnect = async () => {
    if (!confirm("Are you sure you want to disconnect WhatsApp?")) return;
    setBusy(true);
    try {
      await integrationsApi.disconnectWhatsApp();
      onSuccess("WhatsApp disconnected.");
      onClose();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to disconnect.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="wa-integration-backdrop fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/35 p-4 backdrop-blur-[6px]">
      <div id="whatsapp-integration-dialog" role="dialog" aria-modal="true" aria-labelledby="whatsapp-modal-title" className="wa-integration-dialog w-full max-w-xl rounded-2xl border border-[#dfe7e4] bg-white p-6 shadow-[0_28px_80px_rgba(34,38,74,0.24)] text-slate-900">
        {/* Header */}
        <div className="wa-integration-header flex items-start justify-between gap-4 pb-4 border-b border-[#dfe7e4]">
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 place-items-center rounded-xl bg-[#edf7f4] border border-[#b8c8c3] p-2.5 shadow-xs">
              <Image
                src="/images/integrations/whatsapp.svg"
                alt="WhatsApp logo"
                width={32}
                height={32}
                className="h-7 w-7 object-contain"
              />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#0e6f62]">
                  Messaging
                </span>
                {isConnected ? (
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700 uppercase">
                    Connected
                  </span>
                ) : (
                  <span className="rounded-full bg-slate-100 border border-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600 uppercase">
                    Available
                  </span>
                )}
              </div>
              <h2 id="whatsapp-modal-title" className="mt-0.5 text-xl font-semibold text-slate-950">
                WhatsApp Business Platform
              </h2>
            </div>
          </div>
          <button
            className="wa-integration-close rounded-lg px-2.5 py-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition cursor-pointer"
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {/* Modal Body */}
        <div className="py-5 space-y-5">
          {!isConnected ? (
            /* Disconnected State - Choice between Meta Popup or Developer Token */
            <div className="space-y-4">
              {/* Tab Selector */}
              <div className="wa-integration-tabs flex border-b border-[#dfe7e4] gap-6 text-sm font-medium">
                <button
                  type="button"
                  onClick={() => setConnectMode("popup")}
                  className={`wa-integration-tab pb-2.5 transition -mb-px cursor-pointer ${
                    connectMode === "popup"
                      ? "text-[#118778] border-b-2 border-[#118778] font-semibold"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Meta Embedded Popup
                </button>
                <button
                  type="button"
                  onClick={() => setConnectMode("manual")}
                  className={`wa-integration-tab pb-2.5 transition -mb-px cursor-pointer ${
                    connectMode === "manual"
                      ? "text-[#118778] border-b-2 border-[#118778] font-semibold"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Manual Meta Tokens
                </button>
                <button
                  type="button"
                  onClick={() => setConnectMode("custom_api")}
                  className={`wa-integration-tab pb-2.5 transition -mb-px cursor-pointer ${
                    connectMode === "custom_api"
                      ? "text-[#118778] border-b-2 border-[#118778] font-semibold"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Third-Party API
                </button>
              </div>

              {connectMode === "popup" ? (
                <div className="space-y-4">
                  <div className="wa-integration-surface rounded-xl border border-[#dfe7e4] bg-[#edf7f4]/70 p-4 space-y-2 text-xs leading-5 text-slate-700">
                    <strong className="block text-sm font-semibold text-[#123d35]">
                      Automated WhatsApp Messaging for Vozon Voice Agents
                    </strong>
                    <p className="text-slate-600">
                      Connect your WhatsApp Business number to send automated appointment slips,
                      clinic directions, doctor consultation reminders, and post-call notifications
                      directly to patient phones.
                    </p>
                    <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-semibold text-[#0e6f62]">
                      <span>✓ Zero middleman markup</span>
                      <span>✓ Official Meta Cloud API</span>
                      <span>✓ Instant appointment slips</span>
                    </div>
                  </div>

                  {/* Coexistence Option */}
                  <div className="wa-integration-surface flex items-start gap-3 rounded-xl border border-[#dfe7e4] bg-[#f7f9f8] p-3.5 text-xs text-slate-700 transition hover:bg-[#edf7f4]/40">
                    <input
                      type="checkbox"
                      id="coexistenceToggle"
                      checked={useCoexistence}
                      onChange={(e) => setUseCoexistence(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#118778] accent-[#118778] focus:ring-[#118778] cursor-pointer"
                    />
                    <label htmlFor="coexistenceToggle" className="cursor-pointer space-y-0.5 select-none">
                      <strong className="block font-semibold text-slate-900 flex items-center gap-1.5">
                        <span>📲</span> WhatsApp Business App Coexistence
                      </strong>
                      <span className="text-slate-600 block text-[11px] leading-relaxed">
                        Keep using your existing WhatsApp Business mobile app on your phone for daily chats, while Vozon uses Cloud API simultaneously. <em>(Leave unchecked if testing standard Embedded Signup or if Meta Coexistence is not yet approved).</em>
                      </span>
                    </label>
                  </div>

                  <div className="pt-1">
                    {(!hasValidMetaIds || !canUseMetaSdk || sdkStatus === "error") && (
                      <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900" role="alert">
                        {!hasValidMetaIds
                          ? "Meta Embedded Signup needs a numeric Meta App ID and WhatsApp Embedded Signup configuration ID from the same Meta app. Ask the platform administrator to configure both."
                          : "Meta signup could not load. Use HTTPS (or localhost) and allow the Facebook SDK, then try again."}
                      </p>
                    )}
                    <button
                      type="button"
                      disabled={busy || !hasValidMetaIds || !canUseMetaSdk || sdkStatus !== "ready"}
                      onClick={() => handleLaunchSignup()}
                      className="wa-integration-primary w-full flex items-center justify-center gap-2.5 py-3 px-4 rounded-xl font-semibold text-white bg-[#118778] hover:bg-[#0e6f62] shadow-sm transition disabled:opacity-50 text-sm cursor-pointer"
                    >
                      {busy || (sdkStatus === "loading" && hasValidMetaIds) ? (
                        <span className="flex items-center gap-2">
                          <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24">
                            <circle
                              className="opacity-25"
                              cx="12"
                              cy="12"
                              r="10"
                              stroke="currentColor"
                              strokeWidth="4"
                              fill="none"
                            />
                            <path
                              className="opacity-75"
                              fill="currentColor"
                              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                            />
                          </svg>
                          {busy ? "Connecting with Meta..." : "Loading Meta signup..."}
                        </span>
                      ) : (
                        <>
                          <Image
                            src="/images/integrations/whatsapp.svg"
                            alt="WhatsApp logo"
                            width={20}
                            height={20}
                            className="h-5 w-5 object-contain"
                          />
                          <span>Connect WhatsApp with Meta</span>
                        </>
                      )}
                    </button>
                    <p className="mt-2 text-center text-xs text-slate-500">
                      Opens Meta&apos;s official Embedded Signup dialog to register your number.
                    </p>
                  </div>
                </div>
              ) : connectMode === "manual" ? (
                /* Developer / Sandbox Direct Connect */
                <form onSubmit={handleManualConnect} className="space-y-3 text-xs">
                  <div className="wa-integration-surface rounded-xl border border-[#b8c8c3] bg-[#edf7f4] p-3 text-[#123d35]">
                    💡 <strong>Developer / Sandbox Testing</strong>: Enter your test credentials from
                    Meta Developer Console (<em>WhatsApp &gt; Basic setup &gt; Step 1. Try it out</em>).
                  </div>

                  <label className="grid gap-1.5 font-semibold text-slate-700">
                    Phone Number ID
                    <input
                      type="text"
                      placeholder="e.g. 523674827493021"
                      value={manualPhoneId}
                      onChange={(e) => setManualPhoneId(e.target.value)}
                      required
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-900 placeholder:text-slate-400 focus:border-[#118778] focus:outline-none"
                    />
                  </label>

                  <label className="grid gap-1.5 font-semibold text-slate-700">
                    WhatsApp Business Account ID (WABA ID)
                    <input
                      type="text"
                      placeholder="e.g. 102938475610293"
                      value={manualWabaId}
                      onChange={(e) => setManualWabaId(e.target.value)}
                      required
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-900 placeholder:text-slate-400 focus:border-[#118778] focus:outline-none"
                    />
                  </label>

                  <label className="grid gap-1.5 font-semibold text-slate-700">
                    Meta Access Token
                    <input
                      type="password"
                      placeholder="EAAG..."
                      value={manualAccessToken}
                      onChange={(e) => setManualAccessToken(e.target.value)}
                      required
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-900 placeholder:text-slate-400 focus:border-[#118778] focus:outline-none"
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={busy}
                    className="wa-integration-primary mt-2 w-full rounded-xl bg-[#118778] py-2.5 px-4 text-sm font-semibold text-white hover:bg-[#0e6f62] shadow-sm transition disabled:opacity-50 cursor-pointer"
                  >
                    {busy ? "Verifying..." : "Connect Credentials"}
                  </button>
                </form>
              ) : null}
              {connectMode === "custom_api" && (
                <form onSubmit={handleCustomApiConnect} className="space-y-3 text-xs">
                  <div className="wa-integration-surface rounded-xl border border-[#b8c8c3] bg-[#edf7f4] p-3 text-[#123d35]">
                    <strong>Third-Party WhatsApp API</strong>: Connect AiSensy, Interakt, Wati, DoubleTick, or any REST API to send templates directly without Meta tokens.
                    <div className="mt-1 text-[11px] text-slate-600">{selectedPreset.hint}</div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="grid gap-1 font-semibold text-slate-700">
                      Platform Preset
                      <select
                        value={customPresetId}
                        onChange={(e) => applyCustomPreset(e.target.value)}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-normal text-slate-900 focus:border-[#118778] focus:outline-none"
                      >
                        {CUSTOM_WHATSAPP_PRESETS.map((preset) => (
                          <option key={preset.id} value={preset.id}>{preset.label}</option>
                        ))}
                      </select>
                    </label>
                    <label className="grid gap-1 font-semibold text-slate-700">
                      Provider Name
                      <input
                        type="text"
                        required
                        value={customProviderName}
                        onChange={(e) => setCustomProviderName(e.target.value)}
                        placeholder="e.g. AiSensy / Wati"
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-normal text-slate-900 focus:border-[#118778] focus:outline-none"
                      />
                    </label>
                  </div>

                  <label className="grid gap-1 font-semibold text-slate-700">
                    API Endpoint URL (HTTPS)
                    <input
                      type="url"
                      required
                      value={customApiUrl}
                      onChange={(e) => setCustomApiUrl(e.target.value)}
                      placeholder="https://api.yourprovider.com/v1/sendTemplate"
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs font-normal text-slate-900 focus:border-[#118778] focus:outline-none"
                    />
                  </label>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="grid gap-1 font-semibold text-slate-700">
                      Auth Method
                      <select
                        value={customAuthType}
                        onChange={(e) => setCustomAuthType(e.target.value as CustomWhatsAppAuthType)}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-normal text-slate-900 focus:border-[#118778] focus:outline-none"
                      >
                        <option value="bearer">Bearer Token</option>
                        <option value="header">Custom Header</option>
                        <option value="body">In JSON Body ({"{{api_key}}"})</option>
                        <option value="query">Query Param</option>
                      </select>
                    </label>
                    <label className="grid gap-1 font-semibold text-slate-700">
                      API Key / Token
                      <input
                        type="password"
                        required
                        value={customApiKey}
                        onChange={(e) => setCustomApiKey(e.target.value)}
                        placeholder="Paste API key"
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs font-normal text-slate-900 focus:border-[#118778] focus:outline-none"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="grid gap-1 font-semibold text-slate-700">
                      Default Template Name (Optional)
                      <input
                        type="text"
                        value={customDefaultTemplate}
                        onChange={(e) => setCustomDefaultTemplate(e.target.value)}
                        placeholder="e.g. appointment_confirmation"
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs font-normal text-slate-900 focus:border-[#118778] focus:outline-none"
                      />
                    </label>
                    <label className="grid gap-1 font-semibold text-slate-700">
                      Display Phone (Optional)
                      <input
                        type="text"
                        value={customDisplayPhone}
                        onChange={(e) => setCustomDisplayPhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs font-normal text-slate-900 focus:border-[#118778] focus:outline-none"
                      />
                    </label>
                  </div>

                  <label className="grid gap-1 font-semibold text-slate-700">
                    JSON Payload Template
                    <textarea
                      rows={5}
                      required
                      value={customPayloadTemplate}
                      onChange={(e) => setCustomPayloadTemplate(e.target.value)}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-[11px] font-normal text-slate-900 focus:border-[#118778] focus:outline-none"
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={busy}
                    className="wa-integration-primary mt-2 w-full rounded-xl bg-[#118778] py-2.5 px-4 text-sm font-semibold text-white hover:bg-[#0e6f62] shadow-sm transition disabled:opacity-50 cursor-pointer"
                  >
                    {busy ? "Saving..." : "Connect Third-Party API"}
                  </button>
                </form>
              )}
            </div>
          ) : (
            /* Connected State - Management & Test Message */
            <div className="space-y-4">
              {/* Account Details */}
              <div className="wa-integration-surface rounded-xl border border-[#dfe7e4] bg-[#f7f9f8] p-4 text-xs leading-5 text-slate-700 space-y-2">
                <div className="flex items-center justify-between border-b border-[#dfe7e4] pb-2">
                  <strong className="text-sm font-semibold text-slate-900">
                    Connected Account Information
                  </strong>
                  <div className="flex items-center gap-1.5">
                    {isConnectedCustomApi ? (
                      <span className="rounded-full bg-violet-50 border border-violet-200 px-2 py-0.5 text-[10px] font-bold text-violet-700 uppercase">
                        Third-Party API
                      </span>
                    ) : null}
                    {metadata.coexistence ? (
                      <span className="rounded-full bg-teal-50 border border-teal-200 px-2 py-0.5 text-[10px] font-bold text-teal-700 uppercase">
                        Coexistence
                      </span>
                    ) : null}
                    <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700 uppercase">
                      {isConnectedCustomApi ? String(metadata.providerName || "Connected") : "Active WABA"}
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 pt-1">
                  {isConnectedCustomApi ? (
                    <>
                      <div className="col-span-2">
                        <span className="text-slate-500 block text-[11px]">API Endpoint</span>
                        <span className="font-mono text-slate-900 text-xs font-semibold break-all">
                          {String(metadata.apiUrl || "—")}
                        </span>
                      </div>
                      {metadata.defaultTemplateName ? (
                        <div>
                          <span className="text-slate-500 block text-[11px]">Default Template</span>
                          <span className="font-mono text-slate-900 text-xs font-semibold">
                            {String(metadata.defaultTemplateName)}
                          </span>
                        </div>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <div>
                        <span className="text-slate-500 block text-[11px]">Phone Number ID</span>
                        <span className="font-mono text-slate-900 text-xs font-semibold">
                          {String(metadata.phoneNumberId || integration?.accountId || "—")}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block text-[11px]">WABA ID</span>
                        <span className="font-mono text-slate-900 text-xs font-semibold">
                          {String(metadata.wabaId || "—")}
                        </span>
                      </div>
                    </>
                  )}
                  {metadata.businessName || metadata.businessId ? (
                    <div className="col-span-2">
                      <span className="text-slate-500 block text-[11px]">Business Portfolio</span>
                      <span className="text-slate-900 text-xs font-semibold">
                        {String(metadata.businessName || metadata.businessId)}
                      </span>
                      {metadata.businessName && metadata.businessId ? (
                        <span className="ml-2 font-mono text-[10px] text-slate-500">
                          {String(metadata.businessId)}
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                  {metadata.displayPhoneNumber ? (
                    <div>
                      <span className="text-slate-500 block text-[11px]">Display Number</span>
                      <span className="text-[#0e6f62] font-semibold text-xs">
                        {String(metadata.displayPhoneNumber)}
                      </span>
                    </div>
                  ) : null}
                  {metadata.verifiedName ? (
                    <div>
                      <span className="text-slate-500 block text-[11px]">Verified Name</span>
                      <span className="text-slate-900 font-medium text-xs">
                        {String(metadata.verifiedName)}
                      </span>
                    </div>
                  ) : null}
                </div>
              </div>

              {/* Test Message Form (For Meta App Review Video!) */}
              <form
                onSubmit={handleSendTestMessage}
                className="wa-integration-surface rounded-xl border border-[#b8c8c3] bg-[#edf7f4] p-4 space-y-3 text-xs"
              >
                <div className="flex items-center justify-between">
                  <strong className="text-sm font-semibold text-[#123d35] flex items-center gap-1.5">
                    <span>⚡</span> Send Test Message (App Review Demo)
                  </strong>
                  <span className="rounded-full bg-emerald-100 border border-emerald-300 px-2 py-0.5 text-[10px] font-bold text-emerald-800 uppercase">
                    Ready
                  </span>
                </div>
                <p className="text-slate-600">
                  Send a real WhatsApp appointment confirmation slip to verify your integration and
                  record the demo video for Meta App Review.
                </p>

                <label className="grid gap-1.5 font-semibold text-slate-700">
                  Recipient Phone Number (with Country Code)
                  <input
                    type="tel"
                    placeholder="e.g. +91 98765 43210"
                    value={recipientPhone}
                    onChange={(e) => setRecipientPhone(e.target.value)}
                    required
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-900 placeholder:text-slate-400 focus:border-[#118778] focus:outline-none"
                  />
                </label>

                {isConnectedCustomApi ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="grid gap-1.5 font-semibold text-slate-700">
                      Template / Campaign Name
                      <input
                        type="text"
                        placeholder={String(metadata.defaultTemplateName || "e.g. appointment_confirmation")}
                        value={testTemplateName}
                        onChange={(e) => setTestTemplateName(e.target.value)}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs font-normal text-slate-900 placeholder:text-slate-400 focus:border-[#118778] focus:outline-none"
                      />
                    </label>
                    <label className="grid gap-1.5 font-semibold text-slate-700">
                      Variables (comma separated)
                      <input
                        type="text"
                        placeholder="John, Tomorrow 11 AM"
                        value={testTemplateVars}
                        onChange={(e) => setTestTemplateVars(e.target.value)}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-normal text-slate-900 placeholder:text-slate-400 focus:border-[#118778] focus:outline-none"
                      />
                    </label>
                  </div>
                ) : (
                  <label className="grid gap-1.5 font-semibold text-slate-700">
                    Message Body
                    <textarea
                      rows={3}
                      value={testMessage}
                      onChange={(e) => setTestMessage(e.target.value)}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#118778] focus:outline-none"
                    />
                  </label>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-xl bg-[#118778] py-2.5 px-4 text-sm font-semibold text-white hover:bg-[#0e6f62] shadow-sm transition disabled:opacity-50 cursor-pointer"
                >
                  {busy ? "Sending Message..." : "Send Test Message Now"}
                </button>

                {testResult?.ok && (
                  <div className="rounded-xl border border-emerald-300 bg-emerald-100/80 p-3 text-xs text-emerald-900 flex items-start gap-2">
                    <span className="text-emerald-700 font-bold">✓</span>
                    <div>
                      <strong className="block">Message Dispatched Successfully!</strong>
                      <span className="font-mono text-[11px] text-emerald-800">
                        Message ID: {testResult.messageId}
                      </span>
                    </div>
                  </div>
                )}

                {testResult?.error && (
                  <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-800">
                    {testResult.error}
                  </div>
                )}
              </form>

              {/* Disconnect Button */}
              <div className="pt-1 flex justify-end">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleDisconnect}
                  className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 transition cursor-pointer"
                >
                  Disconnect WhatsApp
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-[#dfe7e4] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#dfe7e4] px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
