"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  adminApi,
  formatDateTime,
  type AdminAnnouncementConfig,
  type AdminSupportCasesResponse,
} from "@/lib/adminApi";

export function AdminSupportSection({
  isSuperAdmin,
  onInspectUser,
  onOpenEmailModal,
}: {
  isSuperAdmin: boolean;
  onInspectUser: (orgId: string) => void;
  onOpenEmailModal: (target: { orgId: string; name: string; email: string }) => void;
}) {
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [casesData, setCasesData] = useState<AdminSupportCasesResponse | null>(null);
  const [updatingId, setUpdatingId] = useState("");

  const [announcement, setAnnouncement] = useState<AdminAnnouncementConfig>({
    enabled: false,
    tone: "info",
    title: "",
    message: "",
    ctaLabel: "",
    ctaUrl: "",
    updatedAt: "",
    updatedBy: "",
  });
  const [savingBanner, setSavingBanner] = useState(false);
  const [notice, setNotice] = useState<{ error?: boolean; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    adminApi
      .supportCases({ page, status: statusFilter, type: typeFilter, q: search })
      .then((res) => {
        if (active) setCasesData(res);
      })
      .catch((err) => {
        if (active) setNotice({ error: true, text: err instanceof Error ? err.message : "Could not load support cases." });
      });
    return () => {
      active = false;
    };
  }, [page, search, statusFilter, typeFilter]);

  useEffect(() => {
    let active = true;
    adminApi
      .getAnnouncement()
      .then((res) => {
        if (active) setAnnouncement(res.announcement);
      })
      .catch(() => {
        // ignore banner load failure
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleCaseStatus(caseId: string, nextStatus: "new" | "contacted" | "resolved") {
    setUpdatingId(caseId);
    setNotice(null);
    try {
      await adminApi.updateSupportCase(caseId, nextStatus);
      const refreshed = await adminApi.supportCases({ page, status: statusFilter, type: typeFilter, q: search });
      setCasesData(refreshed);
      setNotice({ text: `Case updated to ${nextStatus}.` });
    } catch (err) {
      setNotice({ error: true, text: err instanceof Error ? err.message : "Could not update case." });
    } finally {
      setUpdatingId("");
    }
  }

  async function handleSaveAnnouncement(e: FormEvent) {
    e.preventDefault();
    setSavingBanner(true);
    setNotice(null);
    try {
      const res = await adminApi.saveAnnouncement({
        enabled: announcement.enabled,
        tone: announcement.tone,
        title: announcement.title,
        message: announcement.message,
        ctaLabel: announcement.ctaLabel,
        ctaUrl: announcement.ctaUrl,
      });
      setAnnouncement(res.announcement);
      setNotice({
        text: res.announcement.enabled
          ? "Platform banner is now live across user dashboards."
          : "Platform banner disabled.",
      });
    } catch (err) {
      setNotice({ error: true, text: err instanceof Error ? err.message : "Could not save announcement." });
    } finally {
      setSavingBanner(false);
    }
  }

  return (
    <div className="grid gap-6">
      {notice ? (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-xs font-semibold ${
            notice.error ? "border-rose-200 bg-rose-50 text-rose-700" : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)}>✕</button>
        </div>
      ) : null}

      {/* Platform Announcement Banner Publisher */}
      <section className="rounded-xl border border-[#eaeaea] bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eaeaea] pb-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#2563eb]">
              User Dashboard Banner
            </p>
            <h2 className="mt-0.5 text-base font-bold text-[#171717]">
              Platform Announcement Control
            </h2>
            <p className="text-xs text-[#71717a]">
              Display a dismissible notice (maintenance, release, or billing alert) at the top of user dashboards.
            </p>
          </div>
          <label className="flex cursor-pointer items-center gap-2 rounded-full border border-[#eaeaea] bg-[#fafafa] px-3.5 py-1.5 text-xs font-bold text-[#2563eb]">
            <input
              type="checkbox"
              disabled={!isSuperAdmin}
              checked={announcement.enabled}
              onChange={(e) => setAnnouncement((prev) => ({ ...prev, enabled: e.target.checked }))}
              className="size-4 accent-[#2563eb]"
            />
            <span>{announcement.enabled ? "Banner Live" : "Banner Off"}</span>
          </label>
        </div>

        <form onSubmit={handleSaveAnnouncement} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-xs font-bold text-[#52525b]">
            Title
            <input
              type="text"
              disabled={!isSuperAdmin}
              value={announcement.title}
              onChange={(e) => setAnnouncement((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="e.g. Scheduled Maintenance or New Feature"
              className="h-9 rounded-lg border border-[#eaeaea] px-3 text-xs outline-none focus:border-[#2563eb]"
            />
          </label>
          <label className="grid gap-1 text-xs font-bold text-[#52525b]">
            Tone
            <select
              aria-label="Announcement tone"
              disabled={!isSuperAdmin}
              value={announcement.tone}
              onChange={(e) => setAnnouncement((prev) => ({ ...prev, tone: e.target.value as "info" | "success" | "warning" }))}
              className="h-9 rounded-lg border border-[#eaeaea] bg-white px-3 text-xs font-semibold"
            >
              <option value="info">Info (Teal)</option>
              <option value="success">Success (Emerald)</option>
              <option value="warning">Warning (Amber)</option>
            </select>
          </label>
          <label className="grid gap-1 text-xs font-bold text-[#52525b] sm:col-span-2">
            Message
            <input
              type="text"
              disabled={!isSuperAdmin}
              value={announcement.message}
              onChange={(e) => setAnnouncement((prev) => ({ ...prev, message: e.target.value }))}
              placeholder="Short clear message shown to all signed-in users…"
              className="h-9 rounded-lg border border-[#eaeaea] px-3 text-xs outline-none focus:border-[#2563eb]"
            />
          </label>
          <label className="grid gap-1 text-xs font-bold text-[#52525b]">
            CTA Link Text (optional)
            <input
              type="text"
              disabled={!isSuperAdmin}
              value={announcement.ctaLabel}
              onChange={(e) => setAnnouncement((prev) => ({ ...prev, ctaLabel: e.target.value }))}
              placeholder="e.g. Read changelog"
              className="h-9 rounded-lg border border-[#eaeaea] px-3 text-xs outline-none focus:border-[#2563eb]"
            />
          </label>
          <label className="grid gap-1 text-xs font-bold text-[#52525b]">
            CTA URL (optional)
            <input
              type="text"
              disabled={!isSuperAdmin}
              value={announcement.ctaUrl}
              onChange={(e) => setAnnouncement((prev) => ({ ...prev, ctaUrl: e.target.value }))}
              placeholder="/docs or https://..."
              className="h-9 rounded-lg border border-[#eaeaea] px-3 text-xs outline-none focus:border-[#2563eb]"
            />
          </label>
          <div className="flex items-center justify-between gap-3 pt-1 sm:col-span-2">
            <span className="text-[11px] text-[#71717a]">
              {announcement.updatedAt ? `Last updated ${formatDateTime(announcement.updatedAt)} by ${announcement.updatedBy}` : "Not published yet"}
            </span>
            {isSuperAdmin ? (
              <button
                type="submit"
                disabled={savingBanner}
                className="h-9 rounded-lg bg-[#2563eb] px-4 text-xs font-bold text-white hover:bg-[#1d4ed8] disabled:opacity-50"
              >
                {savingBanner ? "Saving…" : "Save Banner"}
              </button>
            ) : (
              <span className="text-[11px] font-semibold text-[#71717a]">Super-admin required to edit banner</span>
            )}
          </div>
        </form>
      </section>

      {/* Customer Support & Service Cases */}
      <section className="grid gap-4">
        {casesData ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <button
              type="button"
              onClick={() => { setTypeFilter("bug"); setStatusFilter("all"); setPage(1); }}
              className="rounded-xl border border-[#eaeaea] bg-white p-4 text-left shadow-xs transition hover:border-rose-300"
            >
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#71717a]">Open Bug Reports</span>
              <strong className="mt-1 block text-2xl font-extrabold text-rose-700">{casesData.summary.openBugsCount}</strong>
              <span className="text-[11px] text-[#71717a]">Click to filter dashboard bug reports</span>
            </button>
            <div className="rounded-xl border border-[#eaeaea] bg-white p-4 shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#71717a]">New Open Cases</span>
              <strong className="mt-1 block text-2xl font-extrabold text-rose-700">{casesData.summary.newCount}</strong>
            </div>
            <div className="rounded-xl border border-[#eaeaea] bg-white p-4 shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#71717a]">Contacted / In Progress</span>
              <strong className="mt-1 block text-2xl font-extrabold text-amber-700">{casesData.summary.contactedCount}</strong>
            </div>
            <div className="rounded-xl border border-[#eaeaea] bg-white p-4 shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#71717a]">Resolved</span>
              <strong className="mt-1 block text-2xl font-extrabold text-emerald-700">{casesData.summary.resolvedCount}</strong>
            </div>
          </div>
        ) : null}

        <div className="flex flex-wrap gap-3 rounded-xl border border-[#eaeaea] bg-white p-4 shadow-xs">
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search case #, summary, page, name, email, company, or message…"
            className="h-9 min-w-[240px] flex-1 rounded-lg border border-[#eaeaea] px-3 text-xs outline-none focus:border-[#2563eb]"
          />
          <select
            aria-label="Filter case type"
            value={typeFilter}
            onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}
            className="h-9 rounded-lg border border-[#eaeaea] bg-white px-3 text-xs font-semibold text-[#52525b]"
          >
            <option value="all">All Types</option>
            <option value="bug">Bug Reports</option>
            <option value="support">Support Tickets</option>
            <option value="service">Sales Enquiries</option>
          </select>
          <select
            aria-label="Filter case status"
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            className="h-9 rounded-lg border border-[#eaeaea] bg-white px-3 text-xs font-semibold text-[#52525b]"
          >
            <option value="all">All Statuses</option>
            <option value="new">New</option>
            <option value="contacted">Contacted</option>
            <option value="resolved">Resolved</option>
          </select>
        </div>

        <div className="overflow-hidden rounded-xl border border-[#eaeaea] bg-white shadow-xs">
          <div className="divide-y divide-[#f4f4f5]">
            {casesData?.cases.map((c) => {
              const summaryText = c.bugSummary || c.service;
              return (
                <div key={c._id} className="grid gap-4 p-5 text-xs lg:grid-cols-[minmax(0,1fr)_auto]">
                  <div className="grid gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="font-mono text-sm text-[#171717]">{c.caseNumber}</strong>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        c.type === "bug"
                          ? "bg-rose-100 text-rose-700"
                          : c.type === "support"
                            ? "bg-purple-50 text-purple-700"
                            : "bg-blue-50 text-blue-700"
                      }`}>
                        {c.type === "bug" ? "Bug Report" : c.type === "support" ? "Support Ticket" : "Sales Enquiry"}
                      </span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        c.status === "resolved"
                          ? "bg-emerald-50 text-emerald-700"
                          : c.status === "contacted"
                            ? "bg-amber-50 text-amber-800"
                            : "bg-rose-50 text-rose-700"
                      }`}>
                        {c.status}
                      </span>
                      <span className="text-[11px] text-[#71717a]">{formatDateTime(c.createdAt)}</span>
                    </div>

                    {/* Summary & What Happened */}
                    <div className="grid gap-2.5 rounded-xl border border-[#eaeaea] bg-[#fafafa] p-3.5">
                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-[#71717a]">
                          {c.type === "bug" ? "Summary" : "Service / Subject"}
                        </span>
                        <strong className="mt-0.5 block text-sm font-bold text-[#171717]">
                          {summaryText || "No summary provided"}
                        </strong>
                      </div>
                      <div className="border-t border-[#eaeaea] pt-2.5">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-[#71717a]">
                          {c.type === "bug" ? "What happened?" : "Message"}
                        </span>
                        <p className="mt-1 whitespace-pre-wrap text-[13px] leading-relaxed text-[#1f2f2b]">
                          {c.message}
                        </p>
                      </div>
                    </div>

                    {/* Reporter & Technical Metadata */}
                    <div className="grid gap-2 rounded-lg border border-[#f4f4f5] bg-white p-3 sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-[#71717a]">Reported By</span>
                        <strong className="text-[#171717]">{c.name}</strong>
                        {c.email ? <span className="block truncate text-[11px] text-[#71717a]">{c.email}</span> : null}
                      </div>
                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-[#71717a]">Workspace &amp; Phone</span>
                        {c.company ? (
                          c.orgId ? (
                            <button
                              type="button"
                              onClick={() => onInspectUser(c.orgId!)}
                              className="block truncate text-left font-bold text-[#2563eb] hover:underline"
                            >
                              {c.company}
                            </button>
                          ) : (
                            <strong className="block truncate text-[#171717]">{c.company}</strong>
                          )
                        ) : (
                          <span className="text-[#71717a]">—</span>
                        )}
                        {c.phone ? <span className="block text-[11px] text-[#71717a]">{c.phone}</span> : null}
                      </div>
                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-[#71717a]">Page URL</span>
                        <span className="mt-0.5 inline-block max-w-full truncate rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-800" title={c.sourcePage}>
                          {c.sourcePage || "—"}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-[#71717a]">Environment / Alert</span>
                        <span className="block truncate text-[11px] text-[#52525b]" title={c.userAgent || ""}>
                          {c.viewport ? `Screen: ${c.viewport}` : "Screen: —"}
                        </span>
                        <span className="block truncate text-[10px] text-[#71717a]" title={c.userAgent || ""}>
                          {c.userAgent ? c.userAgent.slice(0, 60) : `Email: ${c.emailStatus}`}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-start gap-2">
                    {isSuperAdmin && c.orgId && c.email ? (
                      <button
                        type="button"
                        onClick={() => onOpenEmailModal({ orgId: c.orgId!, name: c.name, email: c.email })}
                        className="rounded-lg border border-[#eaeaea] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#2563eb] hover:bg-[#f4f4f5]"
                      >
                        Email User
                      </button>
                    ) : null}
                    {(["new", "contacted", "resolved"] as const).map((next) => (
                      <button
                        key={next}
                        type="button"
                        disabled={updatingId === c._id || c.status === next}
                        onClick={() => void handleCaseStatus(c._id, next)}
                        className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold capitalize transition ${
                          c.status === next
                            ? "border-[#2563eb] bg-[#eff6ff] text-[#1d4ed8]"
                            : "border-[#eaeaea] bg-white text-[#475569] hover:bg-[#f4f4f5]"
                        } disabled:opacity-60`}
                      >
                        {next}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
            {casesData && !casesData.cases.length ? (
              <p className="p-8 text-center text-xs text-[#71717a]">No bug reports, support tickets, or sales cases found.</p>
            ) : null}
          </div>
          {casesData && casesData.total > casesData.limit ? (
            <div className="flex items-center justify-between border-t border-[#eaeaea] px-5 py-3 text-xs">
              <span className="text-[#71717a]">
                Page {casesData.page} · {casesData.total} total cases
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-md border border-[#eaeaea] px-3 py-1 font-semibold disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page * casesData.limit >= casesData.total}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-md border border-[#eaeaea] px-3 py-1 font-semibold disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
