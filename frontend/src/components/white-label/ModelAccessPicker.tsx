"use client";

import type {
  WhiteLabelModelAccess,
  WhiteLabelModelCatalog,
  WhiteLabelModelCategory,
} from "@/lib/whiteLabel";

const categories: Array<{ key: WhiteLabelModelCategory; label: string; description: string }> = [
  { key: "stt", label: "STT models", description: "Speech-to-text models available in pipeline agents." },
  { key: "llm", label: "LLM and realtime models", description: "Language models plus native realtime voice models." },
  { key: "tts", label: "TTS models", description: "Text-to-speech models available in pipeline agents." },
];

const retiredModelReplacements: Record<WhiteLabelModelCategory, Record<string, string>> = {
  stt: {
    "cartesia:ink-whisper": "cartesia:ink-2",
    "openai:gpt-realtime-translate": "openai:gpt-realtime-whisper",
    "deepgram:nova-3-multilingual": "deepgram:nova-3",
    "deepgram:nova-general": "deepgram:nova-3",
    "deepgram:nova-phonecall": "deepgram:nova-3",
    "deepgram:nova-meeting": "deepgram:nova-3",
    "deepgram:enhanced-general": "deepgram:nova-3",
    "deepgram:enhanced-meeting": "deepgram:nova-3",
    "deepgram:enhanced-phonecall": "deepgram:nova-3",
    "deepgram:enhanced-finance": "deepgram:nova-3",
    "deepgram:base": "deepgram:nova-3",
    "deepgram:meeting": "deepgram:nova-3",
    "deepgram:phonecall": "deepgram:nova-3",
    "deepgram:finance": "deepgram:nova-3",
    "deepgram:conversationalai": "deepgram:nova-3",
    "deepgram:voicemail": "deepgram:nova-3",
    "deepgram:video": "deepgram:nova-3",
    "murf:finch": "murf:finch_global_1.0",
  },
  llm: {
    "sarvam:sarvam-30b": "sarvam:sarvam-105b-conversations",
    "sarvam:sarvam-m": "sarvam:sarvam-105b-conversations",
    "inception:mercury-voice": "inception:mercury-2.5",
    "openai:gpt-realtime": "openai:gpt-realtime-2.1",
    "openai:gpt-realtime-2": "openai:gpt-realtime-2.1",
    "openai:gpt-realtime-mini": "openai:gpt-realtime-2.1-mini",
    "openai:gpt-4o-realtime-preview": "openai:gpt-realtime-2.1",
    "openai:gpt-4o-realtime": "openai:gpt-realtime-2.1",
    "openai:gpt-4o-mini-realtime-preview": "openai:gpt-realtime-2.1-mini",
    "openai:gpt-4o-mini-realtime": "openai:gpt-realtime-2.1-mini",
    "openai:gpt-4": "openai:gpt-4.1-mini",
    "openai:gpt-4-turbo": "openai:gpt-4.1-mini",
    "openai:gpt-3.5-turbo": "openai:gpt-4.1-mini",
    "openai:gpt-4.1-nano": "openai:gpt-4.1-mini",
    "openai:gpt-4o-2024-05-13": "openai:gpt-4o",
    "openai:gpt-5.4-pro": "openai:gpt-5.4",
    "openai:gpt-5.4-mini": "openai:gpt-5-mini",
    "openai:gpt-5.4-nano": "openai:gpt-5-nano",
    "openai:gpt-5.3-chat-latest": "openai:gpt-5.2",
    "openai:gpt-5.2-chat-latest": "openai:gpt-5.2",
    "openai:gpt-5.1-chat-latest": "openai:gpt-5.1",
    "gemini:gemini-2.0-flash-live-001": "gemini:gemini-3.1-flash-live-preview",
    "gemini:gemini-3.1-pro-live-preview": "gemini:gemini-3.1-flash-live-preview",
    "gemini:gemini-2.5-pro-native-audio": "gemini:gemini-2.5-flash-native-audio",
    "gemini:gemini-3.1-pro-preview": "gemini:gemini-2.5-pro",
    "gemini:gemini-3.1-flash-lite": "gemini:gemini-3.5-flash-lite",
    "gemini:gemini-3-flash-preview": "gemini:gemini-3.5-flash",
    "gemini:gemini-1.5-flash": "gemini:gemini-2.5-flash",
    "gemini:gemini-1.5-pro": "gemini:gemini-2.5-pro",
    "gemini:gemini-2.0-flash": "gemini:gemini-2.5-flash",
    "gemini:gemini-2.0-flash-001": "gemini:gemini-2.5-flash",
    "gemini:gemini-2.0-flash-lite": "gemini:gemini-2.5-flash-lite",
    "gemini:gemini-2.0-flash-lite-001": "gemini:gemini-2.5-flash-lite",
    "gemini:gemini-2.0-flash-exp": "gemini:gemini-2.5-flash",
    "azure:gpt-4-turbo": "azure:gpt-4.1-mini",
    "azure:gpt-35-turbo": "azure:gpt-4.1-mini",
  },
  tts: {
    "sarvam:bulbul:v4-flash": "sarvam:bulbul:v4",
    "sarvam:bulbul-v4": "sarvam:bulbul:v4",
    "sarvam:bulbul-v4-flash": "sarvam:bulbul:v4",
    "sarvam:sarvam-v4": "sarvam:bulbul:v4",
    "sarvam:v4": "sarvam:bulbul:v4",
    "sarvam:bulbul-v3": "sarvam:bulbul:v3",
    "sarvam:sarvam-v3": "sarvam:bulbul:v3",
    "sarvam:v3": "sarvam:bulbul:v3",
    "sarvam:bulbul:v2": "sarvam:bulbul:v3",
    "sarvam:bulbul-v2": "sarvam:bulbul:v3",
    "sarvam:sarvam-v2": "sarvam:bulbul:v3",
    "sarvam:v2": "sarvam:bulbul:v3",
    "gemini:gemini-2.5-flash-preview-tts": "gemini:gemini-3.1-flash-tts-preview",
    "gemini:gemini-2.5-flash-tts": "gemini:gemini-3.1-flash-tts-preview",
    "gemini:gemini-2.5-flash-lite-preview-tts": "gemini:gemini-3.1-flash-tts-preview",
    "gemini:gemini-2.5-pro-preview-tts": "gemini:gemini-3.1-flash-tts-preview",
    "gemini:gemini-2.5-pro-tts": "gemini:gemini-3.1-flash-tts-preview",
    "elevenlabs:eleven_turbo_v2_5": "elevenlabs:eleven_flash_v2_5",
    "elevenlabs:eleven_turbo_v2": "elevenlabs:eleven_flash_v2",
    "cartesia:sonic": "cartesia:sonic-3.6",
    "cartesia:sonic-2": "cartesia:sonic-3.6",
    "cartesia:sonic-3": "cartesia:sonic-3.6",
    "deepgram:aura-1": "deepgram:aura-2",
    "deepgram:aura": "deepgram:aura-2",
    "murf:falcon-2": "murf:falcon-2.1",
    "murf:falcon": "murf:falcon-2.1",
  },
};

export function resolveRetiredModelForProvider(
  category: WhiteLabelModelCategory,
  provider: string,
  model: string,
): string {
  const cleanProvider = provider.trim().toLowerCase();
  const cleanModel = model.trim().replace(/^models\//, "");
  if (!cleanProvider || !cleanModel) return model;
  const replacement = retiredModelReplacements[category][`${cleanProvider}:${cleanModel}`.toLowerCase()];
  if (!replacement) return model;
  const colon = replacement.indexOf(":");
  return colon > 0 ? replacement.slice(colon + 1) : replacement;
}

export function sanitizeModelAccessToCatalog(
  access: Partial<WhiteLabelModelAccess> | undefined,
  catalog: WhiteLabelModelCatalog,
): WhiteLabelModelAccess {
  const result = {} as WhiteLabelModelAccess;
  for (const category of categories) {
    const valid = new Set((catalog[category.key] ?? []).map((item) => item.key));
    const next: string[] = [];
    const seen = new Set<string>();
    for (const raw of access?.[category.key] ?? []) {
      const key = String(raw).trim();
      if (!key) continue;
      const resolved = valid.has(key)
        ? key
        : retiredModelReplacements[category.key][key.toLowerCase()];
      if (resolved && valid.has(resolved) && !seen.has(resolved)) {
        seen.add(resolved);
        next.push(resolved);
      }
    }
    result[category.key] = next;
  }
  return result;
}

export function ModelAccessPicker({
  catalog,
  value,
  onChange,
  disabled = false,
  tone = "light",
}: {
  catalog: WhiteLabelModelCatalog;
  value: WhiteLabelModelAccess;
  onChange(value: WhiteLabelModelAccess): void;
  disabled?: boolean;
  tone?: "dark" | "light";
}) {
  function setCategory(category: WhiteLabelModelCategory, keys: string[]) {
    const valid = new Set((catalog[category] ?? []).map((item) => item.key));
    const filtered = keys.filter((key) => valid.has(key));
    onChange({ ...sanitizeModelAccessToCatalog(value, catalog), [category]: filtered });
  }

  return <div className="grid gap-4">
    {categories.map((category) => {
      const options = catalog[category.key] ?? [];
      const valid = new Set(options.map((item) => item.key));
      const selected = new Set((value[category.key] ?? []).filter((key) => valid.has(key)));
      const hasRemoved = (value[category.key] ?? []).some((key) => !valid.has(key));
      return <section className={`rounded-xl border p-4 ${tone === "light" ? "border-[#dce7e3] bg-[#f8fbfa]" : "border-white/[0.08] bg-black/20"}`} key={category.key}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h4 className={`text-sm font-black ${tone === "light" ? "text-[#29423b]" : "text-white"}`}>{category.label}</h4>
            <p className={`mt-1 text-xs ${tone === "light" ? "text-[#71817d]" : "text-white/40"}`}>{category.description}</p>
            {hasRemoved ? <p className={`mt-1 text-[11px] font-medium ${tone === "light" ? "text-[#946816]" : "text-amber-200/80"}`}>Removed or unconfigured models in this category will be cleaned up automatically on save.</p> : null}
          </div>
          <div className="flex gap-2"><button className={`text-xs font-bold disabled:opacity-40 ${tone === "light" ? "text-[#118778]" : "text-[var(--brand-accent)]"}`} disabled={disabled} onClick={() => setCategory(category.key, options.map((item) => item.key))} type="button">Select all</button><button className={`text-xs font-bold disabled:opacity-40 ${tone === "light" ? "text-[#71817d]" : "text-white/45"}`} disabled={disabled} onClick={() => setCategory(category.key, [])} type="button">Clear</button></div>
        </div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {options.map((option) => <label className={`flex cursor-pointer items-start gap-2 rounded-lg border p-3 text-xs ${tone === "light" ? "border-[#dfe7e4] bg-white text-[#60716c]" : "border-white/[0.07] bg-white/[0.025] text-white/65"}`} key={option.key}><input checked={selected.has(option.key)} className="mt-0.5 accent-[var(--brand-primary)]" disabled={disabled} onChange={(event) => setCategory(category.key, event.target.checked ? [...selected, option.key] : [...selected].filter((key) => key !== option.key))} type="checkbox" /><span><strong className={`block ${tone === "light" ? "text-[#29423b]" : "text-white/80"}`}>{option.model}</strong><span className={`mt-1 block capitalize ${tone === "light" ? "text-[#84938f]" : "text-white/35"}`}>{option.provider}{option.kind === "realtime" ? " · realtime" : ""}</span></span></label>)}
          {!options.length ? <p className={`text-xs ${tone === "light" ? "text-[#946816]" : "text-amber-200/70"}`}>No configured models are available in this category.</p> : null}
        </div>
      </section>;
    })}
  </div>;
}
