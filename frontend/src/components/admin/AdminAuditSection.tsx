"use client";

import { useEffect, useState } from "react";
import { adminApi, formatDateTime, type AdminAuditLogsResponse } from "@/lib/adminApi";

export function AdminAuditSection() {
  const [page, setPage] = useState(1);
  const [actionFilter, setActionFilter] = useState("");
  const [data, setData] = useState<AdminAuditLogsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    adminApi
      .auditLogs(page, actionFilter.trim())
      .then((res) => {
        if (active) {
          setData(res);
          setError("");
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load platform audit logs.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [actionFilter, page]);

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#eaeaea] bg-white px-5 py-4 shadow-xs">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#2563eb]">
            Security &amp; Compliance
          </p>
          <h2 className="mt-0.5 text-lg font-bold text-[#171717]">Platform Audit Trail</h2>
          <p className="mt-0.5 text-xs text-[#71717a]">
            Immutable record of credit assignments, account suspensions/reactivations, emails sent, and white-label changes.
          </p>
        </div>
        <input
          type="text"
          value={actionFilter}
          onChange={(e) => { setActionFilter(e.target.value); setPage(1); }}
          placeholder="Filter by action (e.g. platform.user_account_suspended)"
          className="h-10 w-full max-w-xs rounded-lg border border-[#eaeaea] px-3 text-xs outline-none focus:border-[#2563eb]"
        />
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          {error}
        </div>
      ) : null}

      <div className="overflow-hidden rounded-xl border border-[#eaeaea] bg-white shadow-xs">
        <div className="divide-y divide-[#f4f4f5]">
          {loading && !data ? (
            <p className="p-8 text-center text-xs text-[#71717a]">Loading audit logs…</p>
          ) : data?.auditLogs.length ? (
            data.auditLogs.map((log) => (
              <div key={log._id} className="grid gap-2 px-5 py-4 text-xs sm:grid-cols-[minmax(0,1fr)_180px] sm:items-start">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-sm text-[#171717]">{log.action}</strong>
                    <span className="rounded bg-[#eff6ff] px-2 py-0.5 text-[10px] font-bold uppercase text-[#2563eb]">
                      {log.resource}
                    </span>
                  </div>
                  <p className="mt-1 text-[#71717a]">
                    Actor: <strong>{log.actorEmail || log.actorUserId?.email || "system"}</strong>
                    {log.resourceId ? ` · Target: ${log.resourceId}` : ""}
                  </p>
                  {log.reason ? (
                    <p className="mt-1.5 rounded-md border-l-2 border-[#2563eb] bg-[#fafafa] px-3 py-1.5 text-[#52525b]">
                      {log.reason}
                    </p>
                  ) : null}
                </div>
                <time className="text-left text-[11px] text-[#71717a] sm:text-right">
                  {formatDateTime(log.createdAt)}
                </time>
              </div>
            ))
          ) : (
            <p className="p-8 text-center text-xs text-[#71717a]">No audit events found.</p>
          )}
        </div>
        {data && data.pagination.pages > 1 ? (
          <div className="flex items-center justify-between border-t border-[#eaeaea] px-5 py-3 text-xs">
            <span className="text-[#71717a]">
              Page {data.pagination.page} of {data.pagination.pages} ({data.pagination.total} logs)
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
                disabled={page >= data.pagination.pages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-md border border-[#eaeaea] px-3 py-1 font-semibold disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
