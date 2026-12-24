"use client";

import { useEffect, useState } from "react";

import { getSession } from "@/lib/auth";
import {
  detectedVoicemailMessage,
  isVoicemailCallRecord,
  publicVoiceMessage,
  voiceApi,
  type CallRecord,
  type CostPricingDetail,
} from "@/lib/voice";

function agentName(call: CallRecord) {
  return call.agentId && typeof call.agentId === "object" && call.agentId.name
    ? call.agentId.name
    : "Voice agent";
}

function titleCase(value: string) {
  return value ? value[0].toUpperCase() + value.slice(1) : "All";
}

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${minutes}:${String(remainder).padStart(2, "0")}`;
}

function formatDate(value?: string) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function formatTime(value?: string) {
  if (!value) return "";
  return new Intl.DateTimeFormat("en-US", { timeStyle: "medium" }).format(new Date(value));
}

function money(value: number, currency = "USD", inrPerUsd = 96.5) {
  const rupees = currency?.toUpperCase() === "INR" ? value : value * inrPerUsd;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: Math.abs(rupees) < 1 ? 4 : 2,
    maximumFractionDigits: Math.abs(rupees) < 1 ? 4 : 2,
  }).format(rupees);
}

function configuredStack(provider: string, model: string) {
  return [provider, model].filter(Boolean).join(" / ") || "-";
}

function configuredTtsStack(call: CallRecord) {
  return [configuredStack(call.ttsProvider, call.ttsModel), call.ttsVoice].filter((item) => item && item !== "-").join(" / ") || "-";
}

function isRealtimeAudioCall(call: CallRecord) {
  const stack = [call.llmProvider, call.llmModel].filter(Boolean).join(" ").toLowerCase();
  return stack.includes("realtime") || stack.includes("live");
}

function configuredCallStack(call: CallRecord) {
  if (call.pipelineMode === "realtime" || isRealtimeAudioCall(call)) {
    return `Realtime: ${configuredStack(call.llmProvider, call.llmModel)}`;
  }
  return `${configuredStack(call.llmProvider, call.llmModel)} / ${configuredStack(call.sttProvider, call.sttModel)} / ${configuredTtsStack(call)}`;
}

function formatRoomPhone(digits: string, destinationDigits = "") {
  if (!digits) return "";
  if (destinationDigits.startsWith("91") && digits.length === 11 && digits.startsWith("0")) {
    return `+91${digits.slice(1)}`;
  }
  if (destinationDigits.startsWith("91") && digits.length === 10) {
    return `+91${digits}`;
  }
  return digits.length >= 11 ? `+${digits}` : digits;
}

function inboundRoomNumbers(roomName: string) {
  const match = /^inbound-(\d{7,15})-(.*)$/.exec(roomName);
  if (!match) return { callerNumber: "", calledNumber: "" };
  const destinationDigits = match[1] ?? "";
  const suffix = match[2] ?? "";
  const callerDigits = [...suffix.matchAll(/\d{7,15}/g)]
    .map((item) => item[0])
    .find((digits) => digits !== destinationDigits) ?? "";
  return {
    callerNumber: formatRoomPhone(callerDigits, destinationDigits),
    calledNumber: formatRoomPhone(destinationDigits),
  };
}

function callRoute(call: CallRecord) {
  if (call.direction === "web") {
    return {
      from: "Browser caller",
      fromSource: "recorded",
      fromMissing: false,
      to: "Voice agent",
      toSource: "recorded",
    };
  }

  const inferredInboundNumbers = call.direction === "inbound" ? inboundRoomNumbers(call.livekitRoomName) : { callerNumber: "", calledNumber: "" };
  const from = call.callerNumber || inferredInboundNumbers.callerNumber;
  const fromSource = call.callerNumberSource || (!call.callerNumber && inferredInboundNumbers.callerNumber ? "room_name" : "recorded");
  const toSource = call.calledNumberSource || (!call.calledNumber && inferredInboundNumbers.calledNumber ? "room_name" : "recorded");
  return {
    from,
    fromSource,
    fromMissing: call.direction === "inbound" && !from,
    to: call.calledNumber || inferredInboundNumbers.calledNumber || (call.direction === "outbound" ? "Dialed number" : "Assigned number"),
    toSource,
  };
}

function CallRoute({ call }: { call: CallRecord }) {
  const route = callRoute(call);
  const numberClass = "min-w-0 truncate rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-sm font-semibold text-slate-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white";
  return (
    <div className="grid gap-1.5">
      <div className="grid min-w-0 grid-cols-[44px_minmax(0,1fr)] items-center gap-2">
        <span className="rounded-md bg-[#f4f4f5] px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-[#171717] dark:bg-zinc-800 dark:text-zinc-300">From</span>
        {route.fromMissing ? (
          <span className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-400">
            Caller ID not sent
          </span>
        ) : (
          <span className={numberClass} title={route.from}>
            {route.from}{route.fromSource === "room_name" ? <span className="ml-1 font-sans text-[10px] font-bold uppercase text-amber-600">inferred</span> : null}
          </span>
        )}
      </div>
      <div className="grid min-w-0 grid-cols-[44px_minmax(0,1fr)] items-center gap-2">
        <span className="rounded-md bg-slate-100 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-600 dark:bg-zinc-800 dark:text-zinc-300">To</span>
        <span className={numberClass} title={route.to}>
          {route.to}{route.toSource === "room_name" ? <span className="ml-1 font-sans text-[10px] font-bold uppercase text-amber-600">inferred</span> : null}
        </span>
      </div>
    </div>
  );
}

function displaySttSeconds(call: CallRecord) {
  if (call.sttSeconds > 0) return { seconds: call.sttSeconds, estimated: Boolean(call.costBreakdown?.pricing?.stt?.estimated) };
  if (
    (call.status === "completed" || call.status === "failed") &&
    call.durationSeconds > 0 &&
    call.sttProvider &&
    call.sttModel &&
    !isRealtimeAudioCall(call)
  ) {
    return { seconds: call.durationSeconds, estimated: true };
  }
  return { seconds: 0, estimated: false };
}

function sourceLabel(source?: CostPricingDetail["source"]) {
  if (source === "override") return "Override";
  if (source === "account") return "Account";
  if (source === "unpriced") return "Unpriced";
  if (source === "not_applicable") return "N/A";
  if (source === "mixed") return "Mixed";
  return "Catalog";
}

function rate(value: number | null | undefined, suffix: string) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "";
  return `$${value.toLocaleString("en-US", { maximumFractionDigits: 4 })}${suffix}`;
}

function localizedCount(value: number | null | undefined) {
  return (value ?? 0).toLocaleString("en-US");
}

function rateLabel(detail?: CostPricingDetail) {
  if (!detail) return "-";
  if (detail.models?.length) return `${sourceLabel(detail.source)}: ${detail.models.length} model rates`;
  const parts = [
    detail.inputPerMillionTokens !== undefined ? rate(detail.inputPerMillionTokens, "/M in") : "",
    detail.cachedInputPerMillionTokens !== undefined ? rate(detail.cachedInputPerMillionTokens, "/M cached") : "",
    detail.outputPerMillionTokens !== undefined ? rate(detail.outputPerMillionTokens, "/M out") : "",
    detail.inputAudioPerMillionTokens !== undefined ? rate(detail.inputAudioPerMillionTokens, "/M audio in") : "",
    detail.outputAudioPerMillionTokens !== undefined ? rate(detail.outputAudioPerMillionTokens, "/M audio out") : "",
    detail.perMinute !== undefined ? rate(detail.perMinute, "/min") : "",
    detail.perMillionCharacters !== undefined ? rate(detail.perMillionCharacters, "/M chars") : "",
    detail.perMillionAudioTokens !== undefined ? rate(detail.perMillionAudioTokens, "/M audio tokens") : "",
  ].filter(Boolean);
  const multiplier = detail.voiceMultiplier ? ` x${detail.voiceMultiplier}` : "";
  const estimated = detail.estimated ? " est." : "";
  return `${sourceLabel(detail.source)}: ${parts.join(", ") || detail.unit || detail.key || "-"}${multiplier}${estimated}`;
}

function rateTitle(detail?: CostPricingDetail) {
  if (!detail) return "";
  const models = detail.models?.map((item) => `${item.provider || ""}/${item.model || ""} ${rateLabel(item)}`).join("\n");
  return [detail.key, detail.note, models].filter(Boolean).join("\n");
}

function statusTone(status: CallRecord["status"], isVoicemail = false) {
  if (isVoicemail) return "bg-amber-50 text-amber-800 ring-amber-200";
  if (status === "completed") return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  if (status === "failed" || status === "cancelled") return "bg-rose-50 text-rose-700 ring-rose-200";
  if (status === "active") return "bg-[#edf7f4] text-[#123d35] ring-[#b8c8c3]";
  return "bg-amber-50 text-amber-700 ring-amber-200";
}

export function CallDetailDrawer({ call, inrPerUsd = 96.5, onClose }: { call: CallRecord; inrPerUsd?: number; onClose: () => void }) {
  const isVoicemail = isVoicemailCallRecord(call);
  const vmMessage = isVoicemail ? detectedVoicemailMessage(call) : "";
  const billing = call.billing;
  const charged = isVoicemail ? 0 : (billing?.estimatedChargeCredits ?? billing?.chargedCredits ?? 0);
  const cost = call.costBreakdown;
  const hasStructuredOutput = call.structuredOutput && Object.keys(call.structuredOutput).length > 0;
  const [recordingObjectUrl, setRecordingObjectUrl] = useState({ callId: "", url: "" });
  const [recordingLoadState, setRecordingLoadState] = useState({ callId: "", loading: false, error: "" });
  const transcript = [...call.transcript].sort(
    (left, right) => new Date(left.timestamp).getTime() - new Date(right.timestamp).getTime(),
  );
  const privateRecording = Boolean(call.recordingKey && !call.recordingKey.startsWith("http") && call.recordingStatus !== "failed");
  const recordingHref = privateRecording
    ? ""
    : call.recordingUrl.startsWith("http")
      ? call.recordingUrl
      : call.recordingKey.startsWith("http")
        ? call.recordingKey
        : "";
  const recordingPlayerHref = recordingObjectUrl.callId === call._id ? recordingObjectUrl.url || recordingHref : recordingHref;
  const recordingLoading = recordingLoadState.callId === call._id && recordingLoadState.loading;
  const recordingLoadError = recordingLoadState.callId === call._id ? recordingLoadState.error : "";
  const llmUsage = call.llmInputTokens || call.llmOutputTokens
    ? `${localizedCount(call.llmInputTokens)} in / ${localizedCount(call.llmOutputTokens)} out`
    : call.llmTokens ? `${localizedCount(call.llmTokens)} tokens` : "0 tokens";
  const sttDisplay = displaySttSeconds(call);
  const sttSecondsLabel = sttDisplay.seconds
    ? `${Math.round(sttDisplay.seconds)} sec${sttDisplay.estimated ? " est." : ""}`
    : "0 sec";
  const sttUsage = [
    sttSecondsLabel,
    call.sttInputTokens || call.sttOutputTokens
      ? `${localizedCount(call.sttInputTokens)} in / ${localizedCount(call.sttOutputTokens)} out`
      : "",
  ].filter(Boolean).join(" / ");
  const ttsUsage = [
    call.ttsCharacters ? `${localizedCount(call.ttsCharacters)} chars` : "0 chars",
    call.ttsInputTokens || call.ttsOutputTokens
      ? `${localizedCount(call.ttsInputTokens)} in / ${localizedCount(call.ttsOutputTokens)} out`
      : "",
    call.ttsAudioSeconds ? `${Math.round(call.ttsAudioSeconds)} sec generated audio` : "",
  ].filter(Boolean).join(" / ");
  const callErrorMessage = !isVoicemail && call.errorMessage
    ? publicVoiceMessage(call.errorMessage, "Call ended before the agent could finish.")
    : "";
  const providerCostItems = (call.pipelineMode === "realtime" || isRealtimeAudioCall(call)
    ? [
      ["Realtime", configuredStack(call.llmProvider, call.llmModel), llmUsage, cost?.pricing?.llm, cost?.llm ?? 0],
    ]
    : [
      ["LLM", configuredStack(call.llmProvider, call.llmModel), llmUsage, cost?.pricing?.llm, cost?.llm ?? 0],
      ["STT", configuredStack(call.sttProvider, call.sttModel), sttUsage, cost?.pricing?.stt, cost?.stt ?? 0],
      ["TTS", configuredTtsStack(call), ttsUsage, cost?.pricing?.tts, cost?.tts ?? 0],
    ]) as readonly (readonly [string, string, string, CostPricingDetail | undefined, number])[];
  const isWhiteLabelCustomer = Boolean(getSession()?.organization?.whiteLabelAccountId);
  const costItems = isWhiteLabelCustomer
    ? providerCostItems
    : [
      ...providerCostItems,
      [
        "Vozon platform",
        "Vozon",
        `${call.durationSeconds} sec`,
        cost?.pricing?.platformFee,
        cost?.platformFee ?? 0,
      ] as const,
    ];

  useEffect(() => {
    let active = true;
    let objectUrl = "";
    if (!privateRecording) {
      return undefined;
    }

    void (async () => {
      await Promise.resolve();
      if (!active) return;
      setRecordingObjectUrl({ callId: "", url: "" });
      setRecordingLoadState({ callId: call._id, loading: true, error: "" });

      let lastError = "";
      const retryDelaysMs = [0, 1500, 3500, 7000];
      for (const delayMs of retryDelaysMs) {
        if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
        if (!active) return;
        try {
          const blob = await voiceApi.callRecordingBlob(call._id);
          if (!active) return;
          objectUrl = URL.createObjectURL(blob);
          setRecordingObjectUrl({ callId: call._id, url: objectUrl });
          setRecordingLoadState({ callId: call._id, loading: false, error: "" });
          return;
        } catch (error) {
          lastError = publicVoiceMessage(error, "Could not load the call recording.");
        }
      }
      if (active) setRecordingLoadState({ callId: call._id, loading: false, error: lastError });
    })();

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [call._id, privateRecording]);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 p-0 backdrop-blur-md sm:py-2 sm:pr-2" onClick={onClose}>
      <aside
        className="dashboard-overlay-panel h-full w-full max-w-2xl overflow-y-auto border-l border-slate-200 bg-white sm:rounded-l-2xl dark:border-zinc-800 dark:bg-zinc-900 text-slate-900 dark:text-white"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-200 bg-white/95 p-6 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/95">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${statusTone(call.status, isVoicemail)}`}>
                {isVoicemail ? "Voicemail Detection" : titleCase(call.status)}
              </span>
              <span className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-zinc-400">{call.direction}</span>
            </div>
            <h2 className="m-0 text-xl font-semibold text-slate-950 dark:text-white">{agentName(call)}</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
              Started {formatDate(call.startedAt ?? call.createdAt)}
              {call.endedAt ? <> &middot; Ended {formatDate(call.endedAt)}</> : null}
            </p>
          </div>
          <button className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700" type="button" onClick={onClose}>
            Close
          </button>
        </header>

        <div className="grid gap-6 p-6">
          <section className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {[
              ["Duration", formatDuration(call.durationSeconds)],
              ["Sentiment", call.sentimentLabel ? titleCase(call.sentimentLabel) : "—"],
              ["Language", call.language || "—"],
              ["Total cost", isVoicemail ? "Voicemail Detection" : money(charged, billing?.currency, inrPerUsd)],
              ["Balance after", billing?.balanceAfterCredits != null ? money(billing.balanceAfterCredits, billing.currency, inrPerUsd) : "—"],
            ].map(([label, value]) => (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-zinc-800 dark:bg-zinc-950" key={label}>
                <span className="block text-xs font-medium text-slate-500 dark:text-zinc-400">{label}</span>
                <strong className="mt-1 block truncate text-sm text-slate-950 dark:text-white">{value}</strong>
              </div>
            ))}
          </section>

          {call.callbackRequested ? (
            <section className="rounded-xl border border-teal-200 bg-[#effaf7] p-4 text-sm text-[#0e6f62]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#0e6f62]" />
                  <strong className="text-sm font-bold text-[#061b18]">Callback Requested</strong>
                </div>
                {call.callbackEmailStatus === "sent" ? (
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                    Email sent
                  </span>
                ) : call.callbackEmailStatus === "failed" ? (
                  <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                    Email failed
                  </span>
                ) : null}
              </div>
              <div className="mt-3 grid gap-1.5 sm:grid-cols-2 text-xs text-[#2c3e3a]">
                {call.callbackDetails?.callerName ? (
                  <div><span className="text-[#60716d]">Caller:</span> <strong>{call.callbackDetails.callerName}</strong></div>
                ) : null}
                {call.callbackDetails?.callbackNumber ? (
                  <div>
                    <span className="text-[#60716d]">Callback Phone:</span>{" "}
                    <a className="font-bold text-[#0e6f62] underline" href={`tel:${call.callbackDetails.callbackNumber}`}>
                      {call.callbackDetails.callbackNumber}
                    </a>
                  </div>
                ) : null}
                {call.callbackDetails?.preferredTime ? (
                  <div><span className="text-[#60716d]">Preferred time:</span> <strong>{call.callbackDetails.preferredTime}</strong></div>
                ) : null}
                {call.callbackDetails?.reason ? (
                  <div className="sm:col-span-2"><span className="text-[#60716d]">Reason:</span> {call.callbackDetails.reason}</div>
                ) : null}
              </div>
            </section>
          ) : null}

          {callErrorMessage ? (
            <section className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
              <strong className="block">Call error</strong>
              {callErrorMessage}
            </section>
          ) : null}

          {cost?.pricingStatus === "unpriced" ? (
            <section className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
              <strong className="block">Billing paused: exact pricing unavailable</strong>
              {(cost.missingPricing ?? []).map((item) => `${item.provider}/${item.model}`).join(", ") || "A provider/model rate is missing."}
            </section>
          ) : null}

          <section className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 dark:border-zinc-800 dark:bg-zinc-950">
            <div><span className="mb-2 block text-xs font-medium text-slate-500 dark:text-zinc-400">From / To</span><CallRoute call={call} /></div>
            <div><span className="block text-xs font-medium text-slate-500 dark:text-zinc-400">Usage</span><strong className="mt-1 block text-sm text-slate-950 dark:text-white">{llmUsage} / {sttSecondsLabel} STT / {ttsUsage}</strong></div>
            <div><span className="block text-xs font-medium text-slate-500 dark:text-zinc-400">Configured stack</span><strong className="mt-1 block text-sm text-slate-950 dark:text-white">{configuredCallStack(call)}</strong></div>
            <div><span className="block text-xs font-medium text-slate-500 dark:text-zinc-400">Tags</span><strong className="mt-1 block text-sm text-slate-950 dark:text-white">{call.tags.length ? call.tags.join(", ") : "No tags"}</strong></div>
            <div><span className="block text-xs font-medium text-slate-500 dark:text-zinc-400">End reason</span><strong className="mt-1 block text-sm text-slate-950 dark:text-white">{isVoicemail || call.endReason === "voicemail_detected" ? "Voicemail Detection" : (call.endReason || "—")}</strong></div>
            {isVoicemail ? (
              <div className="col-span-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 dark:border-amber-900/40 dark:bg-amber-950/30">
                <strong className="block text-xs font-semibold text-amber-800 dark:text-amber-300">Voicemail Detection</strong>
                <span className="mt-0.5 block text-xs text-amber-700 dark:text-amber-400">
                  {call.status === "failed" || call.endReason === "voicemail_detected"
                    ? "Voicemail was detected on this outbound call. The call was disconnected immediately with zero billing (no charges)."
                    : "The agent left a voicemail message and ended the call with zero billing."}
                </span>
                {vmMessage ? (
                  <div className="mt-2 rounded-md border border-amber-200/80 bg-white/80 px-2.5 py-1.5 text-xs text-slate-800 dark:border-amber-900/40 dark:bg-zinc-900/80 dark:text-zinc-200">
                    <span className="font-semibold text-amber-800 dark:text-amber-300">Detected message:</span>{" "}
                    <span>&ldquo;{vmMessage}&rdquo;</span>
                  </div>
                ) : null}
              </div>
            ) : null}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h3 className="m-0 text-sm font-semibold text-slate-950 dark:text-white">Recording</h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">{call.recordingStatus ? titleCase(call.recordingStatus) : "Not recorded"}</p>
              </div>
              {call.recordingDuration ? <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400">{formatDuration(call.recordingDuration)}</span> : null}
            </div>
            {recordingPlayerHref ? (
              <div className="grid gap-3">
                <audio className="w-full rounded-lg" controls src={recordingPlayerHref} />
                <div className="flex gap-3">
                  <a className="text-sm font-semibold text-blue-700 hover:text-blue-800 dark:text-blue-300 dark:hover:text-blue-200" href={recordingPlayerHref} target="_blank" rel="noreferrer">
                    Open in new tab
                  </a>
                  <a className="text-sm font-semibold text-slate-600 hover:text-blue-700 dark:text-zinc-300 dark:hover:text-blue-300" href={recordingPlayerHref} download>
                    ↓ Download
                  </a>
                </div>
              </div>
            ) : recordingLoading ? (
              <div className="rounded-xl border border-dashed border-[#b8c8c3] bg-[#edf7f4] p-4 text-sm text-[#123d35] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                Loading recording...
              </div>
            ) : recordingLoadError ? (
              <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-400">
                The recording is saved but temporarily unavailable. {recordingLoadError}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
                {call.recordingStatus === "failed"
                  ? "Recording could not be created for this call."
                  : call.recordingKey
                    ? "The recording is saved but temporarily unavailable."
                    : "No recording is available for this call."}
              </div>
            )}
          </section>

          <section className="call-cost-breakdown overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex flex-col gap-2 border-b border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-zinc-900">
              <div>
                <h3 className="m-0 text-sm font-semibold text-slate-950 dark:text-white">Call cost breakdown</h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">Provider usage plus the platform fee, prorated by seconds.</p>
                {call.ttsAudioSeconds > 0 && (
                  <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                    TTS duration is generated audio and may exceed call time when speech is interrupted.
                    {call.ttsProvider === "murf" ? " Murf is billed by generated characters." : ""}
                  </p>
                )}
              </div>
              <div className="grid gap-1 text-right text-xs">
                <span className="text-slate-500 dark:text-zinc-400">
                  Customer total:{" "}
                  <strong className="text-blue-700 dark:text-blue-300">
                    {isVoicemail
                      ? "Voicemail Detection (No charge)"
                      : money(billing?.customerCost ?? cost?.customerCost ?? charged ?? 0, billing?.currency || cost?.currency, inrPerUsd)}
                  </strong>
                </span>
              </div>
            </div>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full table-fixed text-left text-xs sm:text-sm">
                <colgroup>
                  <col className="w-[16%]" />
                  <col className="w-[24%]" />
                  <col className="w-[12%]" />
                  <col className="w-[33%]" />
                  <col className="w-[15%]" />
                </colgroup>
                <thead className="bg-white text-xs uppercase tracking-wider text-slate-500 dark:bg-zinc-900 dark:text-zinc-400">
                  <tr>
                    {["Component", "Provider / Model", "Usage", "Rate used", "Cost"].map((item) => <th className="px-4 py-3" key={item}>{item}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                  {costItems.map(([label, provider, usage, pricing, providerCost]) => (
                    <tr key={label}>
                      <td className="break-words px-2.5 py-3 font-semibold text-slate-950 dark:text-white sm:px-3">{label}</td>
                      <td className="break-words px-2.5 py-3 text-slate-600 dark:text-zinc-300 sm:px-3">{provider}</td>
                      <td className="break-words px-2.5 py-3 text-slate-600 dark:text-zinc-300 sm:px-3">{usage}</td>
                      <td className="break-words px-2.5 py-3 text-[11px] font-semibold leading-4 text-slate-600 dark:text-zinc-300 sm:px-3 sm:text-xs" title={rateTitle(pricing)}>{rateLabel(pricing)}</td>
                      <td className="break-words px-2.5 py-3 text-slate-700 dark:text-zinc-200 sm:px-3">{money(providerCost, cost?.currency, inrPerUsd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-zinc-800 md:hidden">
              {costItems.map(([label, provider, usage, pricing, providerCost]) => (
                <article className="grid gap-3 px-4 py-3" key={label}>
                  <div className="flex items-start justify-between gap-3">
                    <strong className="text-sm font-semibold text-slate-950 dark:text-white">{label}</strong>
                    <strong className="shrink-0 text-sm font-semibold text-slate-950 dark:text-white">{money(providerCost, cost?.currency, inrPerUsd)}</strong>
                  </div>
                  <span className="break-words text-xs text-slate-600 dark:text-zinc-300">{provider}</span>
                  <div className="grid min-w-0 grid-cols-2 gap-3 text-xs">
                    <div className="min-w-0">
                      <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-zinc-400">Usage</span>
                      <span className="mt-1 block break-words text-slate-700 dark:text-zinc-300">{usage}</span>
                    </div>
                    <div className="min-w-0">
                      <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-zinc-400">Rate used</span>
                      <span className="mt-1 block break-words text-slate-700 dark:text-zinc-300" title={rateTitle(pricing)}>{rateLabel(pricing)}</span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {hasStructuredOutput ? (
            <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
              <h3 className="m-0 mb-3 text-sm font-semibold text-slate-950 dark:text-white">Extracted data</h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {Object.entries(call.structuredOutput!).map(([key, value]) => (
                  <div key={key} className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900">
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">{key.replace(/_/g, " ")}</span>
                    <strong className="mt-0.5 block truncate text-sm text-slate-950 dark:text-white">
                      {value === null || value === undefined ? "—" : typeof value === "object" ? JSON.stringify(value) : String(value)}
                    </strong>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <section>
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h3 className="m-0 text-sm font-semibold text-slate-950 dark:text-white">Conversation transcript</h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">{transcript.length} captured messages</p>
              </div>
            </div>
            <div className="grid gap-3">
              {transcript.length ? (
                transcript.map((item) => (
                  <article
                    className={`call-transcript-message max-w-[88%] rounded-2xl border px-4 py-3 ${item.role === "assistant"
                      ? "justify-self-start rounded-bl-md border-blue-100 bg-blue-50 text-[#30313a] dark:border-blue-950 dark:bg-[#111827] dark:text-zinc-100"
                      : item.role === "user"
                        ? "call-transcript-user-message justify-self-end rounded-br-md border-blue-600 bg-blue-600 text-white dark:border-blue-500 dark:bg-blue-600 dark:text-white"
                        : "justify-self-center border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-400"
                      }`}
                    key={item.itemId}
                  >
                    <span className={`mb-1 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider ${item.role === "user" ? "opacity-75" : "text-[#71817d] dark:text-zinc-400"}`}>
                      <span>{item.role === "assistant" ? agentName(call) : titleCase(item.role)}</span>
                      {item.timestamp ? <span className="font-normal normal-case opacity-70">{formatTime(item.timestamp)}</span> : null}
                    </span>
                    <p className="m-0 text-sm leading-6">{item.text}</p>
                  </article>
                ))
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
                  Transcript messages will appear here while the agent and caller speak.
                </div>
              )}
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
}
