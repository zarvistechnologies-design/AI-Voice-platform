"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent } from "react";
import {
  adminApi,
  formatDateTime,
  type AdminEmailAttachmentPayload,
  type AdminEmailsListResponse,
  type AdminUserRow,
} from "@/lib/adminApi";

type LocalAttachment = {
  id: string;
  filename: string;
  sizeBytes: number;
  contentType: string;
  contentBase64: string;
  previewUrl?: string;
  disposition: "attachment" | "inline";
};

const MAX_ATTACHMENTS = 8;
const MAX_SINGLE_BYTES = 8 * 1024 * 1024;
const MAX_TOTAL_BYTES = 10 * 1024 * 1024;
const BLOCKED_EXTS = new Set([".exe", ".bat", ".cmd", ".com", ".msi", ".sh", ".ps1", ".vbs", ".js", ".mjs", ".cjs", ".scr"]);

const EMAIL_PRESETS = [
  {
    id: "custom",
    label: "Custom Email",
    subject: "",
    category: "Platform Update",
    message: "",
  },
  {
    id: "credit-added",
    label: "Credits Added Notice",
    subject: "Credits have been added to your Vozon wallet",
    category: "Billing & Credits",
    message:
      "We have added credits to your **Vozon workspace wallet**. You can review your updated balance and recent transactions in the Billing tab of your dashboard.\n\n- Check your live wallet balance anytime\n- Download your GST tax invoice directly from Billing\n\nReply to this email if you need any assistance.",
  },
  {
    id: "gst-reminder",
    label: "GST / Billing Details Reminder",
    subject: "Complete your GST & billing profile on Vozon",
    category: "GST Compliance",
    message:
      "To ensure your **GSTIN** and business address appear accurately on your tax invoices, please verify your Billing Details in your Vozon dashboard under **Billing -> Invoice Information**.\n\nLet us know if you need an updated invoice.",
  },
  {
    id: "account-checkin",
    label: "Account Onboarding Check-in",
    subject: "Need help launching your AI Voice Agents?",
    category: "Customer Success",
    message:
      "We noticed you signed up on Vozon and wanted to check in. Our team can help you set up your first **AI voice agent**, connect phone numbers, or configure campaigns.\n\nReply anytime and we will be happy to assist.",
  },
];

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getFileBadge(filename: string, contentType: string) {
  const lower = filename.toLowerCase();
  if (contentType.startsWith("image/")) return { label: "IMG", cls: "bg-blue-50 text-blue-700 border-blue-200" };
  if (lower.endsWith(".pdf") || contentType === "application/pdf") {
    return { label: "PDF", cls: "bg-rose-50 text-rose-700 border-rose-200" };
  }
  if (lower.endsWith(".csv") || lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
    return { label: "SHEET", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" };
  }
  if (lower.endsWith(".doc") || lower.endsWith(".docx") || lower.endsWith(".txt")) {
    return { label: "DOC", cls: "bg-indigo-50 text-indigo-700 border-indigo-200" };
  }
  return { label: "FILE", cls: "bg-slate-100 text-slate-700 border-slate-200" };
}

function readFileAsBase64(file: File): Promise<{ base64: string; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? "");
      const idx = dataUrl.indexOf(",");
      resolve({ base64: idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl, dataUrl });
    };
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function renderRichPreviewBlocks(text: string, inlineByFilename: Map<string, LocalAttachment>) {
  return text.split(/\n{2,}/).map((block, idx) => {
    const trimmed = block.trim();
    if (!trimmed) return null;
    if (trimmed === "---") {
      return <hr key={idx} className="my-3 border-[#e2e8f0]" />;
    }
    const lines = trimmed.split("\n");
    const isList = lines.every((l) => /^\s*[-*•]\s+/.test(l));
    if (isList) {
      return (
        <ul key={idx} className="mb-3 list-disc space-y-1 pl-5 text-[13px] text-[#334155]">
          {lines.map((l, li) => (
            <li key={li}>{renderInlinePreviewSpans(l.replace(/^\s*[-*•]\s+/, ""), inlineByFilename)}</li>
          ))}
        </ul>
      );
    }
    return (
      <p key={idx} className="mb-3 text-[13px] leading-relaxed text-[#334155]">
        {lines.map((l, li) => (
          <span key={li}>
            {li > 0 ? <br /> : null}
            {renderInlinePreviewSpans(l, inlineByFilename)}
          </span>
        ))}
      </p>
    );
  });
}

function renderInlinePreviewSpans(line: string, inlineByFilename: Map<string, LocalAttachment>) {
  const parts = line.split(/(\[\[image:[^\]]+\]\]|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g);
  return parts.map((part, idx) => {
    const imgMatch = part.match(/^\[\[image:([^\]]+)\]\]$/);
    if (imgMatch) {
      const name = imgMatch[1].trim();
      const att = inlineByFilename.get(name) ?? inlineByFilename.get(name.toLowerCase());
      if (att?.previewUrl) {
        return (
          <span key={idx} className="my-2 block overflow-hidden rounded-lg border border-[#e2e8f0]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={att.previewUrl} alt={att.filename} className="max-h-60 w-auto object-contain" />
          </span>
        );
      }
      return (
        <span key={idx} className="mx-1 rounded bg-blue-50 px-1.5 py-0.5 text-[11px] font-semibold text-blue-700">
          [Image: {name}]
        </span>
      );
    }
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("*") && part.endsWith("*")) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={idx}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-[#2563eb] underline"
        >
          {linkMatch[1]}
        </a>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function AdminEmailsSection({
  initialTarget,
  canSendEmail = true,
}: {
  initialTarget: { orgId: string; name: string; email: string } | null;
  canSendEmail?: boolean;
}) {
  const [recipientMode, setRecipientMode] = useState<"users" | "direct">("users");
  const [userSearch, setUserSearch] = useState("");
  const [userChoices, setUserChoices] = useState<AdminUserRow[]>([]);
  const [selectedRecipients, setSelectedRecipients] = useState<Array<{ orgId: string; name: string; email: string }>>(
    initialTarget ? [initialTarget] : [],
  );
  const [directEmail, setDirectEmail] = useState("");
  const [showCcBcc, setShowCcBcc] = useState(false);
  const [ccInput, setCcInput] = useState("");
  const [bccInput, setBccInput] = useState("");
  const [replyToInput, setReplyToInput] = useState("");

  const [subject, setSubject] = useState("");
  const [categoryLabel, setCategoryLabel] = useState("Platform Update");
  const [message, setMessage] = useState("");
  const [composeTab, setComposeTab] = useState<"write" | "preview">("write");
  const [attachments, setAttachments] = useState<LocalAttachment[]>([]);
  const [draggingOver, setDraggingOver] = useState(false);

  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<{ error?: boolean; text: string } | null>(null);

  const [logs, setLogs] = useState<AdminEmailsListResponse | null>(null);
  const [logStatus, setLogStatus] = useState("all");
  const [logSearch, setLogSearch] = useState("");
  const [page, setPage] = useState(1);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const attachFileRef = useRef<HTMLInputElement | null>(null);
  const inlineImgRef = useRef<HTMLInputElement | null>(null);
  const nextAttachmentIdRef = useRef(0);

  const loadUserChoices = useCallback(async (q: string) => {
    if (!canSendEmail) return;
    try {
      const res = await adminApi.users({ page: 1, limit: 25, q });
      setUserChoices(res.users);
    } catch {
      // ignore search error
    }
  }, [canSendEmail]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadUserChoices(userSearch), 150);
    return () => window.clearTimeout(timer);
  }, [loadUserChoices, userSearch]);

  const loadLogs = useCallback(async () => {
    try {
      const res = await adminApi.emails({ page, status: logStatus, q: logSearch });
      setLogs(res);
    } catch (err) {
      setNotice({ error: true, text: err instanceof Error ? err.message : "Could not load email logs." });
    }
  }, [logSearch, logStatus, page]);

  useEffect(() => {
    let active = true;
    adminApi
      .emails({ page, status: logStatus, q: logSearch })
      .then((res) => {
        if (active) setLogs(res);
      })
      .catch((err) => {
        if (active) setNotice({ error: true, text: err instanceof Error ? err.message : "Could not load email logs." });
      });
    return () => {
      active = false;
    };
  }, [logSearch, logStatus, page]);

  const totalBytes = useMemo(
    () => attachments.reduce((sum, a) => sum + a.sizeBytes, 0),
    [attachments],
  );

  const inlineImageMap = useMemo(() => {
    const map = new Map<string, LocalAttachment>();
    for (const att of attachments) {
      if (att.disposition === "inline") {
        map.set(att.filename, att);
        map.set(att.filename.toLowerCase(), att);
      }
    }
    return map;
  }, [attachments]);

  function applyPreset(presetId: string) {
    const found = EMAIL_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    if (found.subject) setSubject(found.subject);
    if (found.category) setCategoryLabel(found.category);
    if (found.message) setMessage(found.message);
  }

  function insertAtCursor(snippet: string, wrapPair?: [string, string]) {
    const el = textareaRef.current;
    if (!el) {
      setMessage((prev) => `${prev}${prev && !prev.endsWith("\n") ? "\n" : ""}${snippet}`);
      return;
    }
    const start = el.selectionStart ?? message.length;
    const end = el.selectionEnd ?? message.length;
    const selected = message.slice(start, end);
    const inserted = wrapPair ? `${wrapPair[0]}${selected || "text"}${wrapPair[1]}` : snippet;
    const next = `${message.slice(0, start)}${inserted}${message.slice(end)}`;
    setMessage(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + inserted.length;
      el.setSelectionRange(pos, pos);
    });
  }

  async function processIncomingFiles(files: FileList | File[], disposition: "attachment" | "inline") {
    const incoming = Array.from(files);
    if (!incoming.length) return;

    const currentCount = attachments.length;
    if (currentCount + incoming.length > MAX_ATTACHMENTS) {
      setNotice({ error: true, text: `Maximum ${MAX_ATTACHMENTS} attachments allowed per email.` });
      return;
    }

    let runningBytes = totalBytes;
    const added: LocalAttachment[] = [];

    for (const file of incoming) {
      const dotIdx = file.name.lastIndexOf(".");
      const ext = dotIdx >= 0 ? file.name.slice(dotIdx).toLowerCase() : "";
      if (BLOCKED_EXTS.has(ext)) {
        setNotice({ error: true, text: `Blocked dangerous file type (${ext}): ${file.name}` });
        return;
      }
      if (file.size > MAX_SINGLE_BYTES) {
        setNotice({ error: true, text: `"${file.name}" exceeds the 8 MB single-file limit.` });
        return;
      }
      if (runningBytes + file.size > MAX_TOTAL_BYTES) {
        setNotice({ error: true, text: `Adding "${file.name}" exceeds the 10 MB total attachment limit.` });
        return;
      }
      if (disposition === "inline" && !file.type.startsWith("image/")) {
        setNotice({ error: true, text: `Only image files can be placed inline (${file.name}).` });
        return;
      }
      const { base64, dataUrl } = await readFileAsBase64(file);
      runningBytes += file.size;
      nextAttachmentIdRef.current += 1;
      const item: LocalAttachment = {
        id: `att-${nextAttachmentIdRef.current}-${file.name}`,
        filename: file.name,
        sizeBytes: file.size,
        contentType: file.type || "application/octet-stream",
        contentBase64: base64,
        previewUrl: file.type.startsWith("image/") ? dataUrl : undefined,
        disposition,
      };
      added.push(item);
    }

    setAttachments((prev) => [...prev, ...added]);
    if (disposition === "inline") {
      const tokens = added.map((a) => `[[image:${a.filename}]]`).join("\n");
      insertAtCursor(tokens);
    }
    setNotice(null);
  }

  function toggleInlineMode(id: string) {
    setAttachments((prev) =>
      prev.map((a) => {
        if (a.id !== id || !a.contentType.startsWith("image/")) return a;
        const nextMode = a.disposition === "inline" ? "attachment" : "inline";
        if (nextMode === "inline" && !message.includes(`[[image:${a.filename}]]`)) {
          insertAtCursor(`\n[[image:${a.filename}]]`);
        }
        return { ...a, disposition: nextMode };
      }),
    );
  }

  function removeAttachment(id: string) {
    const target = attachments.find((a) => a.id === id);
    setAttachments((prev) => prev.filter((a) => a.id !== id));
    if (target) {
      setMessage((prev) => prev.replaceAll(`[[image:${target.filename}]]`, "").replace(/\n{3,}/g, "\n\n"));
    }
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDraggingOver(false);
    if (e.dataTransfer?.files?.length) {
      void processIncomingFiles(e.dataTransfer.files, "attachment");
    }
  }

  function toggleRecipient(user: AdminUserRow) {
    if (!user.owner?.email) return;
    const exists = selectedRecipients.some((r) => r.orgId === user._id);
    if (exists) {
      setSelectedRecipients((prev) => prev.filter((r) => r.orgId !== user._id));
    } else {
      setSelectedRecipients((prev) => [
        ...prev,
        { orgId: user._id, name: user.owner!.name || user.name, email: user.owner!.email },
      ]);
    }
  }

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    if (recipientMode === "users" && !selectedRecipients.length) {
      setNotice({ error: true, text: "Select at least one user from the list." });
      return;
    }
    if (recipientMode === "direct" && !directEmail.trim()) {
      setNotice({ error: true, text: "Enter at least one recipient email address." });
      return;
    }
    setSending(true);
    setNotice(null);
    try {
      const payloadAttachments: AdminEmailAttachmentPayload[] = attachments.map((a) => ({
        filename: a.filename,
        contentBase64: a.contentBase64,
        contentType: a.contentType,
        disposition: a.disposition,
      }));

      const res = await adminApi.sendEmail(
        recipientMode === "users"
          ? {
              recipientOrgIds: selectedRecipients.map((r) => r.orgId),
              ...(ccInput.trim() ? { cc: ccInput.trim() } : {}),
              ...(bccInput.trim() ? { bcc: bccInput.trim() } : {}),
              ...(replyToInput.trim() ? { replyTo: replyToInput.trim() } : {}),
              subject: subject.trim(),
              message: message.trim(),
              categoryLabel: categoryLabel.trim(),
              kind: "lifecycle",
              ...(payloadAttachments.length ? { attachments: payloadAttachments } : {}),
            }
          : {
              to: directEmail.trim(),
              ...(ccInput.trim() ? { cc: ccInput.trim() } : {}),
              ...(bccInput.trim() ? { bcc: bccInput.trim() } : {}),
              ...(replyToInput.trim() ? { replyTo: replyToInput.trim() } : {}),
              subject: subject.trim(),
              message: message.trim(),
              categoryLabel: categoryLabel.trim(),
              kind: "lifecycle",
              ...(payloadAttachments.length ? { attachments: payloadAttachments } : {}),
            },
      );
      setNotice({
        error: res.failedCount > 0 && res.sentCount === 0,
        text: `Processed email delivery: ${res.sentCount} sent/queued${res.failedCount ? `, ${res.failedCount} failed` : ""}${attachments.length ? ` (${attachments.length} file${attachments.length > 1 ? "s" : ""} included)` : ""}.`,
      });
      if (res.sentCount > 0) {
        setSubject("");
        setMessage("");
        setDirectEmail("");
        setCcInput("");
        setBccInput("");
        setAttachments([]);
        setSelectedRecipients([]);
        setComposeTab("write");
      }
      await loadLogs();
    } catch (err) {
      setNotice({ error: true, text: err instanceof Error ? err.message : "Could not send email." });
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="grid gap-6">
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]">
        {/* Gmail-style Composer */}
        <section
          onDragOver={(e) => {
            e.preventDefault();
            setDraggingOver(true);
          }}
          onDragLeave={() => setDraggingOver(false)}
          onDrop={handleDrop}
          className={`rounded-xl border bg-white p-5 shadow-xs transition ${
            draggingOver ? "border-[#2563eb] ring-2 ring-[#2563eb]/20" : "border-[#eaeaea]"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eaeaea] pb-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#2563eb]">
                Communications Studio
              </p>
              <h2 className="mt-0.5 text-lg font-bold text-[#171717]">
                Compose Email (Images, PDF &amp; File Attachments)
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex gap-1 rounded-lg border border-[#eaeaea] bg-[#fafafa] p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setRecipientMode("users")}
                  className={`rounded-md px-3 py-1 ${recipientMode === "users" ? "bg-[#2563eb] text-white" : "text-[#52525b]"}`}
                >
                  Select Users
                </button>
                <button
                  type="button"
                  onClick={() => setRecipientMode("direct")}
                  className={`rounded-md px-3 py-1 ${recipientMode === "direct" ? "bg-[#2563eb] text-white" : "text-[#52525b]"}`}
                >
                  Direct Email
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowCcBcc((v) => !v)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                  showCcBcc
                    ? "border-blue-200 bg-blue-50 text-[#2563eb]"
                    : "border-[#eaeaea] bg-white text-[#52525b] hover:bg-[#f4f4f5]"
                }`}
              >
                CC / BCC
              </button>
            </div>
          </div>

          {notice ? (
            <div
              className={`mt-4 rounded-xl border px-4 py-3 text-xs font-semibold ${
                notice.error
                  ? "border-rose-200 bg-rose-50 text-rose-700"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800"
              }`}
            >
              {notice.text}
            </div>
          ) : null}

          <form onSubmit={handleSend} className="mt-4 grid gap-4">
            {recipientMode === "users" ? (
              <div className="grid gap-2">
                <span className="text-xs font-bold text-[#52525b]">
                  To — Selected Recipients ({selectedRecipients.length})
                </span>
                {selectedRecipients.length ? (
                  <div className="flex flex-wrap gap-1.5 rounded-lg border border-[#eaeaea] bg-[#fafafa] p-2.5">
                    {selectedRecipients.map((r) => (
                      <span
                        key={r.orgId}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#2563eb] px-2.5 py-1 text-[11px] font-semibold text-white"
                      >
                        {r.name} ({r.email})
                        <button
                          type="button"
                          onClick={() => setSelectedRecipients((prev) => prev.filter((x) => x.orgId !== r.orgId))}
                          className="text-white/75 hover:text-white"
                        >
                          ✕
                        </button>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#71717a]">
                    Pick one or more users from the directory picker on the right.
                  </p>
                )}
              </div>
            ) : (
              <label className="grid gap-1.5 text-xs font-bold text-[#52525b]">
                To — Recipient Email Address(es)
                <input
                  type="text"
                  required
                  value={directEmail}
                  onChange={(e) => setDirectEmail(e.target.value)}
                  placeholder="user@company.com, finance@company.com"
                  className="h-10 rounded-lg border border-[#eaeaea] px-3 text-xs text-[#171717] outline-none focus:border-[#2563eb]"
                />
              </label>
            )}

            {showCcBcc ? (
              <div className="grid gap-3 rounded-lg border border-[#eaeaea] bg-[#fafafa] p-3 sm:grid-cols-3">
                <label className="grid gap-1 text-[11px] font-bold text-[#52525b]">
                  CC (comma-separated)
                  <input
                    type="text"
                    value={ccInput}
                    onChange={(e) => setCcInput(e.target.value)}
                    placeholder="accounts@company.com"
                    className="h-9 rounded-md border border-[#eaeaea] bg-white px-2.5 text-xs font-normal text-[#171717] outline-none focus:border-[#2563eb]"
                  />
                </label>
                <label className="grid gap-1 text-[11px] font-bold text-[#52525b]">
                  BCC (comma-separated)
                  <input
                    type="text"
                    value={bccInput}
                    onChange={(e) => setBccInput(e.target.value)}
                    placeholder="team@vozon.io"
                    className="h-9 rounded-md border border-[#eaeaea] bg-white px-2.5 text-xs font-normal text-[#171717] outline-none focus:border-[#2563eb]"
                  />
                </label>
                <label className="grid gap-1 text-[11px] font-bold text-[#52525b]">
                  Reply-To (optional)
                  <input
                    type="email"
                    value={replyToInput}
                    onChange={(e) => setReplyToInput(e.target.value)}
                    placeholder="support@vozon.io"
                    className="h-9 rounded-md border border-[#eaeaea] bg-white px-2.5 text-xs font-normal text-[#171717] outline-none focus:border-[#2563eb]"
                  />
                </label>
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1.5 text-xs font-bold text-[#52525b]">
                Template Preset
                <select
                  aria-label="Template preset"
                  onChange={(e) => applyPreset(e.target.value)}
                  className="h-10 rounded-lg border border-[#eaeaea] bg-white px-3 text-xs font-semibold text-[#52525b]"
                >
                  {EMAIL_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>{p.label}</option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1.5 text-xs font-bold text-[#52525b]">
                Header Badge
                <input
                  type="text"
                  maxLength={60}
                  value={categoryLabel}
                  onChange={(e) => setCategoryLabel(e.target.value)}
                  placeholder="Platform Update"
                  className="h-10 rounded-lg border border-[#eaeaea] px-3 text-xs text-[#171717] outline-none focus:border-[#2563eb]"
                />
              </label>
            </div>

            <label className="grid gap-1.5 text-xs font-bold text-[#52525b]">
              Subject
              <input
                type="text"
                required
                minLength={2}
                maxLength={200}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Enter email subject"
                className="h-10 rounded-lg border border-[#eaeaea] px-3 text-xs text-[#171717] outline-none focus:border-[#2563eb]"
              />
            </label>

            {/* Rich Toolbar + Write/Preview Tabs */}
            <div className="overflow-hidden rounded-xl border border-[#eaeaea]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eaeaea] bg-[#fafafa] px-3 py-2">
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() => insertAtCursor("", ["**", "**"])}
                    className="rounded px-2 py-1 text-xs font-bold text-[#52525b] hover:bg-white hover:text-[#171717]"
                    title="Bold"
                  >
                    B
                  </button>
                  <button
                    type="button"
                    onClick={() => insertAtCursor("", ["*", "*"])}
                    className="rounded px-2 py-1 text-xs italic text-[#52525b] hover:bg-white hover:text-[#171717]"
                    title="Italic"
                  >
                    I
                  </button>
                  <button
                    type="button"
                    onClick={() => insertAtCursor("\n- List item")}
                    className="rounded px-2 py-1 text-xs font-semibold text-[#52525b] hover:bg-white hover:text-[#171717]"
                    title="Bullet list"
                  >
                    • List
                  </button>
                  <button
                    type="button"
                    onClick={() => insertAtCursor("[Open Dashboard](https://)")}
                    className="rounded px-2 py-1 text-xs font-semibold text-[#52525b] hover:bg-white hover:text-[#171717]"
                    title="Insert link"
                  >
                    Link
                  </button>
                  <button
                    type="button"
                    onClick={() => insertAtCursor("\n\n---\n\n")}
                    className="rounded px-2 py-1 text-xs font-semibold text-[#52525b] hover:bg-white hover:text-[#171717]"
                    title="Divider"
                  >
                    —
                  </button>
                  <span className="mx-1 h-4 w-px bg-[#e4e4e7]" />
                  <button
                    type="button"
                    onClick={() => inlineImgRef.current?.click()}
                    className="rounded-md bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-[#2563eb] hover:bg-blue-100"
                  >
                    + Inline Photo
                  </button>
                  <button
                    type="button"
                    onClick={() => attachFileRef.current?.click()}
                    className="rounded-md border border-[#eaeaea] bg-white px-2.5 py-1 text-[11px] font-bold text-[#171717] hover:bg-[#f4f4f5]"
                  >
                    Attach PDF / Files
                  </button>
                </div>

                <div className="flex rounded-md border border-[#eaeaea] bg-white p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setComposeTab("write")}
                    className={`rounded px-2.5 py-0.5 ${composeTab === "write" ? "bg-[#2563eb] text-white" : "text-[#71717a]"}`}
                  >
                    Write
                  </button>
                  <button
                    type="button"
                    onClick={() => setComposeTab("preview")}
                    className={`rounded px-2.5 py-0.5 ${composeTab === "preview" ? "bg-[#2563eb] text-white" : "text-[#71717a]"}`}
                  >
                    Preview
                  </button>
                </div>
              </div>

              {composeTab === "write" ? (
                <textarea
                  ref={textareaRef}
                  required
                  minLength={2}
                  rows={8}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Write your email here… Use **bold**, *italic*, - bullets, or drag & drop PDFs, images, spreadsheets, and docs anywhere here."
                  className="w-full resize-y border-0 bg-white p-3.5 text-xs leading-relaxed text-[#171717] outline-none"
                />
              ) : (
                <div className="bg-[#f1f5f9] p-4">
                  <div className="mx-auto max-w-[560px] overflow-hidden rounded-xl border border-[#e2e8f0] bg-white shadow-xs">
                    <div className="bg-gradient-to-r from-[#1d4ed8] to-[#2563eb] px-6 py-4 text-white">
                      <span className="inline-block rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                        {categoryLabel || "Platform Notification"}
                      </span>
                      <h3 className="mt-2 text-base font-bold">{subject || "(No subject)"}</h3>
                    </div>
                    <div className="px-6 py-5">
                      <p className="mb-3 text-xs font-bold text-[#0f172a]">
                        Hi {selectedRecipients[0]?.name || "Customer"},
                      </p>
                      {message.trim() ? (
                        renderRichPreviewBlocks(message, inlineImageMap)
                      ) : (
                        <p className="text-xs italic text-[#94a3b8]">Message preview will appear here…</p>
                      )}
                      {attachments
                        .filter((a) => a.disposition === "inline" && !message.includes(`[[image:${a.filename}]]`))
                        .map((a) => (
                          <div key={a.id} className="my-2 overflow-hidden rounded-lg border border-[#e2e8f0]">
                            {a.previewUrl ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img src={a.previewUrl} alt={a.filename} className="max-h-60 w-auto object-contain" />
                            ) : null}
                          </div>
                        ))}
                      {attachments.some((a) => a.disposition === "attachment") ? (
                        <div className="mt-3 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 text-[11px] text-[#475569]">
                          📎 {attachments.filter((a) => a.disposition === "attachment").length} file(s) attached
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Hidden File Inputs */}
            <input
              ref={attachFileRef}
              type="file"
              multiple
              accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.doc,.docx,.xls,.xlsx,.csv,.txt,.zip"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) {
                  void processIncomingFiles(e.target.files, "attachment");
                }
                e.target.value = "";
              }}
            />
            <input
              ref={inlineImgRef}
              type="file"
              multiple
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) {
                  void processIncomingFiles(e.target.files, "inline");
                }
                e.target.value = "";
              }}
            />

            {/* Drag-and-drop & Attachment List */}
            <div className="grid gap-2.5 rounded-xl border border-dashed border-[#cbd5e1] bg-[#f8fafc] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#475569]">
                  Attachments ({attachments.length}/{MAX_ATTACHMENTS}) · {formatBytes(totalBytes)} / 10 MB
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => attachFileRef.current?.click()}
                    className="rounded-md bg-white px-2.5 py-1 text-[11px] font-bold text-[#2563eb] shadow-2xs hover:bg-blue-50"
                  >
                    + Add PDF / Image / Doc
                  </button>
                </div>
              </div>

              {attachments.length ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  {attachments.map((att) => {
                    const badge = getFileBadge(att.filename, att.contentType);
                    const isImg = att.contentType.startsWith("image/");
                    return (
                      <div
                        key={att.id}
                        className="flex items-center justify-between gap-2.5 rounded-lg border border-[#eaeaea] bg-white p-2 shadow-2xs"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          {att.previewUrl ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={att.previewUrl}
                              alt={att.filename}
                              className="size-9 shrink-0 rounded-md border border-[#eaeaea] object-cover"
                            />
                          ) : (
                            <span
                              className={`grid size-9 shrink-0 place-items-center rounded-md border text-[10px] font-extrabold ${badge.cls}`}
                            >
                              {badge.label}
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-[#171717]" title={att.filename}>
                              {att.filename}
                            </p>
                            <div className="flex items-center gap-1.5 text-[10px] text-[#71717a]">
                              <span>{formatBytes(att.sizeBytes)}</span>
                              {isImg ? (
                                <button
                                  type="button"
                                  onClick={() => toggleInlineMode(att.id)}
                                  className={`rounded px-1.5 py-0.2 font-bold ${
                                    att.disposition === "inline"
                                      ? "bg-blue-50 text-[#2563eb]"
                                      : "bg-slate-100 text-slate-600"
                                  }`}
                                  title="Click to switch between inline image in body vs file attachment"
                                >
                                  {att.disposition === "inline" ? "Inline" : "Attachment"}
                                </button>
                              ) : null}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeAttachment(att.id)}
                          aria-label={`Remove ${att.filename}`}
                          className="shrink-0 rounded-md px-2 py-1 text-xs font-bold text-[#71717a] hover:bg-rose-50 hover:text-rose-600"
                        >
                          ✕
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-[11px] text-[#64748b]">
                  Drag &amp; drop PDF invoices, screenshots, images, CSV, Word/Excel documents, or ZIP files here.
                </p>
              )}
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="text-[11px] text-[#71717a]">
                Images marked <strong>Inline</strong> appear inside the message body; all other files attach as standard downloads.
              </span>
              <button
                type="submit"
                disabled={sending || !canSendEmail}
                className="h-10 shrink-0 rounded-lg bg-[#2563eb] px-5 text-xs font-bold text-white shadow-xs transition hover:bg-[#1d4ed8] disabled:opacity-50"
              >
                {!canSendEmail
                  ? "View-Only Email Access"
                  : sending
                    ? "Sending Email…"
                    : recipientMode === "users"
                      ? `Send to ${selectedRecipients.length || 0} User(s)`
                      : "Send Email"}
              </button>
            </div>
          </form>
        </section>

        {/* Recipient Picker */}
        <section className="flex flex-col overflow-hidden rounded-xl border border-[#eaeaea] bg-white shadow-xs">
          <div className="border-b border-[#eaeaea] p-4">
            <h3 className="text-sm font-bold text-[#171717]">Pick Users</h3>
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Filter users by name, email, or workspace…"
              className="mt-2.5 h-9 w-full rounded-lg border border-[#eaeaea] px-3 text-xs outline-none focus:border-[#2563eb]"
            />
          </div>
          <div className="max-h-[560px] divide-y divide-[#f4f4f5] overflow-y-auto">
            {userChoices.map((u) => {
              const checked = selectedRecipients.some((r) => r.orgId === u._id);
              return (
                <label
                  key={u._id}
                  className={`flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-xs transition ${
                    checked ? "bg-[#eff6ff]" : "hover:bg-[#fafafa]"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleRecipient(u)}
                      className="size-4 accent-[#2563eb]"
                    />
                    <div className="min-w-0">
                      <strong className="block truncate text-[#171717]">{u.owner?.name || u.name}</strong>
                      <span className="block truncate text-[11px] text-[#71717a]">
                        {u.owner?.email || "No email"} · {u.name}
                      </span>
                    </div>
                  </div>
                  <span className="shrink-0 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                    {u.accountType.replace("_", " ")}
                  </span>
                </label>
              );
            })}
          </div>
        </section>
      </div>

      {/* Email Delivery Log */}
      <section className="overflow-hidden rounded-xl border border-[#eaeaea] bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eaeaea] px-5 py-4">
          <div>
            <h3 className="text-sm font-bold text-[#171717]">Email Delivery History</h3>
            <p className="text-xs text-[#71717a]">
              {logs ? `${logs.summary.sent} sent · ${logs.summary.preview} preview · ${logs.summary.failed} failed` : "Recent platform emails"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={logSearch}
              onChange={(e) => { setLogSearch(e.target.value); setPage(1); }}
              placeholder="Search recipient or subject…"
              className="h-9 rounded-lg border border-[#eaeaea] px-3 text-xs outline-none focus:border-[#2563eb]"
            />
            <select
              aria-label="Filter email status"
              value={logStatus}
              onChange={(e) => { setLogStatus(e.target.value); setPage(1); }}
              className="h-9 rounded-lg border border-[#eaeaea] bg-white px-2.5 text-xs font-semibold text-[#52525b]"
            >
              <option value="all">All Status</option>
              <option value="sent">Sent</option>
              <option value="preview">Preview (No SMTP/Resend)</option>
              <option value="failed">Failed</option>
            </select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="bg-[#fafafa] text-[10px] font-bold uppercase tracking-wider text-[#71717a]">
              <tr>
                <th className="px-5 py-3">Recipient</th>
                <th className="px-4 py-3">Subject &amp; Attachments</th>
                <th className="px-4 py-3">Kind</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f4f4f5]">
              {logs?.deliveries.map((d) => (
                <tr key={d._id} className="hover:bg-[#fafafa]">
                  <td className="px-5 py-3">
                    <strong className="block text-[#171717]">{d.to}</strong>
                    {d.userId?.name ? (
                      <span className="text-[11px] text-[#71717a]">{d.userId.name}</span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-semibold text-[#171717]">{d.subject}</span>
                    {d.attachmentCount ? (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {(d.attachmentNames ?? []).map((name, idx) => (
                          <span
                            key={`${name}-${idx}`}
                            className="inline-flex items-center rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#2563eb]"
                          >
                            📎 {name}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    {d.errorMessage ? (
                      <span className="mt-0.5 block text-[11px] text-rose-600">{d.errorMessage}</span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 capitalize text-[#52525b]">{d.kind}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      d.status === "sent"
                        ? "bg-emerald-50 text-emerald-700"
                        : d.status === "failed"
                          ? "bg-rose-50 text-rose-700"
                          : "bg-amber-50 text-amber-700"
                    }`}>
                      {d.status}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-right text-[#71717a]">{formatDateTime(d.createdAt)}</td>
                </tr>
              ))}
              {logs && !logs.deliveries.length ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-[#71717a]">No email deliveries recorded yet.</td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
