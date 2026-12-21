"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  adminApi,
  formatDateTime,
  type AdminEmailsListResponse,
  type AdminUserRow,
} from "@/lib/adminApi";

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
      "We have added credits to your Vozon workspace wallet. You can review your updated balance and recent transactions in the Billing tab of your dashboard.\n\nReply to this email if you need any assistance.",
  },
  {
    id: "gst-reminder",
    label: "GST / Billing Details Reminder",
    subject: "Complete your GST & billing profile on Vozon",
    category: "GST Compliance",
    message:
      "To ensure your GSTIN and business address appear accurately on your tax invoices, please verify your Billing Details in your Vozon dashboard under Billing -> Invoice Information.\n\nLet us know if you need an updated invoice.",
  },
  {
    id: "account-checkin",
    label: "Account Onboarding Check-in",
    subject: "Need help launching your AI Voice Agents?",
    category: "Customer Success",
    message:
      "We noticed you signed up on Vozon and wanted to check in. Our team can help you set up your first AI voice agent, connect phone numbers, or configure campaigns.\n\nReply anytime and we will be happy to assist.",
  },
];

export function AdminEmailsSection({
  initialTarget,
}: {
  initialTarget: { orgId: string; name: string; email: string } | null;
}) {
  const [recipientMode, setRecipientMode] = useState<"users" | "direct">("users");
  const [userSearch, setUserSearch] = useState("");
  const [userChoices, setUserChoices] = useState<AdminUserRow[]>([]);
  const [selectedRecipients, setSelectedRecipients] = useState<Array<{ orgId: string; name: string; email: string }>>(
    initialTarget ? [initialTarget] : [],
  );
  const [directEmail, setDirectEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [categoryLabel, setCategoryLabel] = useState("Platform Update");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<{ error?: boolean; text: string } | null>(null);

  const [logs, setLogs] = useState<AdminEmailsListResponse | null>(null);
  const [logStatus, setLogStatus] = useState("all");
  const [logSearch, setLogSearch] = useState("");
  const [page, setPage] = useState(1);

  const loadUserChoices = useCallback(async (q: string) => {
    try {
      const res = await adminApi.users({ page: 1, limit: 25, q });
      setUserChoices(res.users);
    } catch {
      // ignore search error
    }
  }, []);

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

  function applyPreset(presetId: string) {
    const found = EMAIL_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    if (found.subject) setSubject(found.subject);
    if (found.category) setCategoryLabel(found.category);
    if (found.message) setMessage(found.message);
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
      setNotice({ error: true, text: "Enter a recipient email address." });
      return;
    }
    setSending(true);
    setNotice(null);
    try {
      const res = await adminApi.sendEmail(
        recipientMode === "users"
          ? {
              recipientOrgIds: selectedRecipients.map((r) => r.orgId),
              subject: subject.trim(),
              message: message.trim(),
              categoryLabel: categoryLabel.trim(),
              kind: "lifecycle",
            }
          : {
              to: directEmail.trim(),
              subject: subject.trim(),
              message: message.trim(),
              categoryLabel: categoryLabel.trim(),
              kind: "lifecycle",
            },
      );
      setNotice({
        error: res.failedCount > 0 && res.sentCount === 0,
        text: `Processed email delivery: ${res.sentCount} sent/queued${res.failedCount ? `, ${res.failedCount} failed` : ""}.`,
      });
      if (res.sentCount > 0) {
        setSubject("");
        setMessage("");
        setDirectEmail("");
        setSelectedRecipients([]);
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
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(340px,0.85fr)]">
        {/* Composer */}
        <section className="rounded-xl border border-[#eaeaea] bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eaeaea] pb-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#2563eb]">
                Communications
              </p>
              <h2 className="mt-0.5 text-lg font-bold text-[#171717]">Send Email to Users</h2>
            </div>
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
                  Selected Recipients ({selectedRecipients.length})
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
                Recipient Email Address
                <input
                  type="email"
                  required
                  value={directEmail}
                  onChange={(e) => setDirectEmail(e.target.value)}
                  placeholder="user@company.com"
                  className="h-10 rounded-lg border border-[#eaeaea] px-3 text-xs text-[#171717] outline-none focus:border-[#2563eb]"
                />
              </label>
            )}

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
                Badge / Category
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

            <label className="grid gap-1.5 text-xs font-bold text-[#52525b]">
              Message Body
              <textarea
                required
                minLength={2}
                rows={7}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write your message here (a branded Vozon header and greeting are added automatically)…"
                className="rounded-lg border border-[#eaeaea] p-3 text-xs leading-relaxed text-[#171717] outline-none focus:border-[#2563eb]"
              />
            </label>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={sending}
                className="h-10 rounded-lg bg-[#2563eb] px-5 text-xs font-bold text-white shadow-xs transition hover:bg-[#1d4ed8] disabled:opacity-50"
              >
                {sending
                  ? "Sending Email…"
                  : recipientMode === "users"
                    ? `Send to ${selectedRecipients.length || 0} Selected User(s)`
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
          <div className="max-h-[460px] divide-y divide-[#f4f4f5] overflow-y-auto">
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
                <th className="px-4 py-3">Subject</th>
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
