"use client";

import { useEffect, useState } from "react";
import {
  adminApi,
  formatConverted,
  formatConvertedMinor,
  formatDateTime,
  type DisplayCurrency,
  type OperationsCallsResponse,
  type OperationsTelephonyResponse,
  type OperationsWebhooksResponse,
} from "@/lib/adminApi";

type OpsTab = "calls" | "telephony" | "webhooks";

export function AdminOperationsSection({
  displayCurrency,
  onInspectUser,
}: {
  displayCurrency: DisplayCurrency;
  onInspectUser: (orgId: string) => void;
}) {
  const [tab, setTab] = useState<OpsTab>("calls");

  // Calls state
  const [callStatus, setCallStatus] = useState("all");
  const [callSearch, setCallSearch] = useState("");
  const [callPage, setCallPage] = useState(1);
  const [callsData, setCallsData] = useState<OperationsCallsResponse | null>(null);

  // Telephony state
  const [telStatus, setTelStatus] = useState("all");
  const [telSearch, setTelSearch] = useState("");
  const [telPage, setTelPage] = useState(1);
  const [telData, setTelData] = useState<OperationsTelephonyResponse | null>(null);

  // Webhooks state
  const [whStatus, setWhStatus] = useState("all");
  const [whSearch, setWhSearch] = useState("");
  const [whData, setWhData] = useState<OperationsWebhooksResponse | null>(null);

  const [error, setError] = useState("");

  useEffect(() => {
    if (tab !== "calls") return;
    let active = true;
    adminApi
      .operationsCalls({ page: callPage, status: callStatus, q: callSearch })
      .then((res) => {
        if (active) {
          setCallsData(res);
          setError("");
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load calls monitor.");
      });
    return () => {
      active = false;
    };
  }, [callPage, callSearch, callStatus, tab]);

  useEffect(() => {
    if (tab !== "telephony") return;
    let active = true;
    adminApi
      .operationsTelephony({ page: telPage, status: telStatus, q: telSearch })
      .then((res) => {
        if (active) {
          setTelData(res);
          setError("");
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load telephony inventory.");
      });
    return () => {
      active = false;
    };
  }, [tab, telPage, telSearch, telStatus]);

  useEffect(() => {
    if (tab !== "webhooks") return;
    let active = true;
    adminApi
      .operationsWebhooks({ status: whStatus, q: whSearch })
      .then((res) => {
        if (active) {
          setWhData(res);
          setError("");
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load webhooks & billing queue.");
      });
    return () => {
      active = false;
    };
  }, [tab, whSearch, whStatus]);

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#eaeaea] bg-white px-5 py-4 shadow-xs">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#2563eb]">
            Live Operations
          </p>
          <h2 className="mt-0.5 text-lg font-bold text-[#171717]">
            Calls Monitor, Phone Inventory &amp; Payment Webhooks
          </h2>
        </div>
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#eaeaea] bg-[#f6f9f8] p-1">
          {([
            ["calls", "Live & Failed Calls"],
            ["telephony", "Phone & SIP Inventory"],
            ["webhooks", "Webhooks & Unpaid"],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                tab === key ? "bg-white text-[#1d4ed8] shadow-xs" : "text-[#52525b] hover:text-[#171717]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          {error}
        </div>
      ) : null}

      {/* Tab 1: Live & Failed Calls */}
      {tab === "calls" ? (
        <div className="grid gap-4">
          {callsData ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-xl border border-[#eaeaea] bg-white p-4 shadow-xs">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#71717a]">Live Active Calls</span>
                <strong className="mt-1.5 block text-2xl font-extrabold text-[#2563eb]">{callsData.summary.liveCalls}</strong>
                <span className="text-xs text-[#71717a]">Initiated, ringing, or in-progress</span>
              </div>
              <div className="rounded-xl border border-[#eaeaea] bg-white p-4 shadow-xs">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#71717a]">Calls (Last 24h)</span>
                <strong className="mt-1.5 block text-2xl font-extrabold text-[#171717]">{callsData.summary.total24h}</strong>
                <span className="text-xs text-[#71717a]">{callsData.summary.completed24h} completed</span>
              </div>
              <div className="rounded-xl border border-[#eaeaea] bg-white p-4 shadow-xs">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#71717a]">Failed (Last 24h)</span>
                <strong className={`mt-1.5 block text-2xl font-extrabold ${callsData.summary.failed24h > 0 ? "text-rose-600" : "text-[#171717]"}`}>
                  {callsData.summary.failed24h}
                </strong>
                <span className="text-xs text-[#71717a]">Check error column for causes</span>
              </div>
              <div className="rounded-xl border border-[#eaeaea] bg-white p-4 shadow-xs">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#71717a]">Avg Latency (24h)</span>
                <strong className="mt-1.5 block text-2xl font-extrabold text-[#171717]">{callsData.summary.avgLatency24h} ms</strong>
                <span className="text-xs text-[#71717a]">Voice agent response time</span>
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-3 rounded-xl border border-[#eaeaea] bg-white p-4 shadow-xs">
            <input
              type="text"
              value={callSearch}
              onChange={(e) => { setCallSearch(e.target.value); setCallPage(1); }}
              placeholder="Search phone number, workspace, LiveKit room, or error…"
              className="h-9 min-w-[240px] flex-1 rounded-lg border border-[#eaeaea] px-3 text-xs outline-none focus:border-[#2563eb]"
            />
            <select
              aria-label="Filter calls status"
              value={callStatus}
              onChange={(e) => { setCallStatus(e.target.value); setCallPage(1); }}
              className="h-9 rounded-lg border border-[#eaeaea] bg-white px-3 text-xs font-semibold text-[#52525b]"
            >
              <option value="all">All Calls</option>
              <option value="live">Live / Ringing Only</option>
              <option value="failed">Failed / Cancelled</option>
              <option value="completed">Completed</option>
            </select>
          </div>

          <div className="overflow-hidden rounded-xl border border-[#eaeaea] bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] text-left text-xs">
                <thead className="bg-[#fafafa] text-[10px] font-bold uppercase tracking-wider text-[#71717a]">
                  <tr>
                    <th className="px-4 py-3">Workspace / Agent</th>
                    <th className="px-3 py-3">Direction &amp; Numbers</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3">Duration / Latency</th>
                    <th className="px-3 py-3">Cost</th>
                    <th className="px-3 py-3">End Reason / Error</th>
                    <th className="px-4 py-3 text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f4f4f5]">
                  {callsData?.calls.map((c) => (
                    <tr key={c._id} className="hover:bg-[#fafafa]">
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => onInspectUser(c.orgId)}
                          className="font-bold text-[#2563eb] hover:underline"
                        >
                          {c.orgName}
                        </button>
                        <span className="block text-[11px] text-[#71717a]">
                          {c.agentName} {c.agentModel ? `(${c.agentModel})` : ""}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                          {c.direction}
                        </span>
                        <span className="mt-1 block font-mono text-[11px] text-[#52525b]">
                          {c.callerNumber || "web"} → {c.calledNumber || "agent"}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          c.status === "completed"
                            ? "bg-emerald-50 text-emerald-700"
                            : c.status === "failed"
                              ? "bg-rose-50 text-rose-700"
                              : ["active", "ringing", "initiated"].includes(c.status)
                                ? "bg-teal-50 text-teal-700"
                                : "bg-slate-100 text-slate-600"
                        }`}>
                          {c.status}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-[#52525b]">
                        <strong>{c.durationSeconds}s</strong>
                        <span className="block text-[10px] text-[#71717a]">{c.avgLatencyMs} ms avg</span>
                      </td>
                      <td className="px-3 py-3 font-semibold text-[#171717]">
                        {formatConverted(c.costUsd, "USD", displayCurrency, callsData.inrPerUsd)}
                      </td>
                      <td className="max-w-[240px] px-3 py-3">
                        {c.errorMessage ? (
                          <span className="block truncate font-semibold text-rose-700" title={c.errorMessage}>
                            {c.errorMessage}
                          </span>
                        ) : (
                          <span className="text-[#71717a]">{c.endReason || "—"}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right text-[11px] text-[#71717a]">
                        {formatDateTime(c.createdAt)}
                      </td>
                    </tr>
                  ))}
                  {callsData && !callsData.calls.length ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-8 text-center text-[#71717a]">
                        No matching calls found.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}

      {/* Tab 2: Phone & SIP Inventory */}
      {tab === "telephony" ? (
        <div className="grid gap-4">
          {telData ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-xl border border-[#eaeaea] bg-white p-4 shadow-xs">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#71717a]">Total Phone Numbers</span>
                <strong className="mt-1.5 block text-2xl font-extrabold text-[#171717]">{telData.summary.totalNumbers}</strong>
                <span className="text-xs text-[#71717a]">{telData.summary.readyNumbers} ready</span>
              </div>
              <div className="rounded-xl border border-[#eaeaea] bg-white p-4 shadow-xs">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#71717a]">Assigned to Agents</span>
                <strong className="mt-1.5 block text-2xl font-extrabold text-[#2563eb]">{telData.summary.assignedNumbers}</strong>
                <span className="text-xs text-[#71717a]">{telData.summary.unassignedNumbers} unassigned</span>
              </div>
              <div className="rounded-xl border border-[#eaeaea] bg-white p-4 shadow-xs sm:col-span-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#71717a]">By Telephony Provider</span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {telData.summary.byProvider.map((p) => (
                    <span key={p.provider} className="rounded-full border border-[#eaeaea] bg-[#fafafa] px-3 py-1 text-xs font-bold text-[#2563eb]">
                      {p.provider}: {p.count}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-3 rounded-xl border border-[#eaeaea] bg-white p-4 shadow-xs">
            <input
              type="text"
              value={telSearch}
              onChange={(e) => { setTelSearch(e.target.value); setTelPage(1); }}
              placeholder="Search phone number, label, provider, region, or workspace…"
              className="h-9 min-w-[240px] flex-1 rounded-lg border border-[#eaeaea] px-3 text-xs outline-none focus:border-[#2563eb]"
            />
            <select
              aria-label="Filter phone status"
              value={telStatus}
              onChange={(e) => { setTelStatus(e.target.value); setTelPage(1); }}
              className="h-9 rounded-lg border border-[#eaeaea] bg-white px-3 text-xs font-semibold text-[#52525b]"
            >
              <option value="all">All Statuses</option>
              <option value="Ready">Ready</option>
              <option value="Pending">Pending</option>
              <option value="Needs setup">Needs setup</option>
            </select>
          </div>

          <div className="overflow-hidden rounded-xl border border-[#eaeaea] bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-xs">
                <thead className="bg-[#fafafa] text-[10px] font-bold uppercase tracking-wider text-[#71717a]">
                  <tr>
                    <th className="px-4 py-3">Number &amp; Label</th>
                    <th className="px-3 py-3">Workspace</th>
                    <th className="px-3 py-3">Assigned Agent</th>
                    <th className="px-3 py-3">Provider &amp; Region</th>
                    <th className="px-3 py-3">Direction</th>
                    <th className="px-4 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f4f4f5]">
                  {telData?.numbers.map((n) => (
                    <tr key={n._id} className="hover:bg-[#fafafa]">
                      <td className="px-4 py-3">
                        <strong className="block font-mono text-sm text-[#171717]">{n.number}</strong>
                        <span className="text-[11px] text-[#71717a]">{n.label}</span>
                      </td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => onInspectUser(n.orgId)}
                          className="font-bold text-[#2563eb] hover:underline"
                        >
                          {n.orgName}
                        </button>
                        <span className="block text-[11px] text-[#71717a]">{n.ownerEmail}</span>
                      </td>
                      <td className="px-3 py-3 text-[#52525b]">
                        {n.agentName || <span className="text-amber-700">Unassigned</span>}
                      </td>
                      <td className="px-3 py-3 text-[#52525b]">
                        <strong>{n.provider}</strong> · {n.region}
                      </td>
                      <td className="px-3 py-3 text-[#52525b]">{n.direction}</td>
                      <td className="px-4 py-3 text-right">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          n.status === "Ready" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                        }`}>
                          {n.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {telData && !telData.numbers.length ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-8 text-center text-[#71717a]">No numbers found.</td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}

      {/* Tab 3: Payment Webhooks & Unpaid Invoices */}
      {tab === "webhooks" ? (
        <div className="grid gap-5">
          {whData ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-xl border border-[#eaeaea] bg-white p-4 shadow-xs">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#71717a]">Processed Webhooks</span>
                <strong className="mt-1.5 block text-2xl font-extrabold text-emerald-700">{whData.summary.processed}</strong>
                <span className="text-xs text-[#71717a]">{whData.summary.processing} currently processing</span>
              </div>
              <div className="rounded-xl border border-[#eaeaea] bg-white p-4 shadow-xs">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#71717a]">Failed Webhooks</span>
                <strong className={`mt-1.5 block text-2xl font-extrabold ${whData.summary.failed > 0 ? "text-rose-600" : "text-[#171717]"}`}>
                  {whData.summary.failed}
                </strong>
                <span className="text-xs text-[#71717a]">Razorpay signature / settlement errors</span>
              </div>
              <div className="rounded-xl border border-[#eaeaea] bg-white p-4 shadow-xs">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#71717a]">Unpaid Direct Invoices</span>
                <strong className="mt-1.5 block text-2xl font-extrabold text-amber-700">{whData.summary.unpaidDirectCount}</strong>
                <span className="text-xs text-[#71717a]">Open or failed direct customer bills</span>
              </div>
              <div className="rounded-xl border border-[#eaeaea] bg-white p-4 shadow-xs">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#71717a]">Past-Due / Open WL Invoices</span>
                <strong className="mt-1.5 block text-2xl font-extrabold text-amber-700">{whData.summary.unpaidPartnerCount}</strong>
                <span className="text-xs text-[#71717a]">White-label partner invoices pending</span>
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-3 rounded-xl border border-[#eaeaea] bg-white p-4 shadow-xs">
            <input
              type="text"
              value={whSearch}
              onChange={(e) => setWhSearch(e.target.value)}
              placeholder="Search webhook event type or error message…"
              className="h-9 min-w-[240px] flex-1 rounded-lg border border-[#eaeaea] px-3 text-xs outline-none focus:border-[#2563eb]"
            />
            <select
              aria-label="Filter webhook status"
              value={whStatus}
              onChange={(e) => setWhStatus(e.target.value)}
              className="h-9 rounded-lg border border-[#eaeaea] bg-white px-3 text-xs font-semibold text-[#52525b]"
            >
              <option value="all">All Events</option>
              <option value="failed">Failed Only</option>
              <option value="processed">Processed</option>
              <option value="processing">Processing</option>
            </select>
          </div>

          <div className="overflow-hidden rounded-xl border border-[#eaeaea] bg-white shadow-xs">
            <div className="border-b border-[#eaeaea] px-5 py-3.5">
              <h3 className="text-sm font-bold text-[#171717]">Razorpay Webhook Log</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="bg-[#fafafa] text-[10px] font-bold uppercase tracking-wider text-[#71717a]">
                  <tr>
                    <th className="px-4 py-3">Event</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3">Attempts</th>
                    <th className="px-3 py-3">Error Message</th>
                    <th className="px-4 py-3 text-right">Received</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f4f4f5]">
                  {whData?.events.map((ev) => (
                    <tr key={ev._id} className="hover:bg-[#fafafa]">
                      <td className="px-4 py-3 font-mono font-bold text-[#171717]">{ev.event}</td>
                      <td className="px-3 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          ev.status === "processed"
                            ? "bg-emerald-50 text-emerald-700"
                            : ev.status === "failed"
                              ? "bg-rose-50 text-rose-700"
                              : "bg-amber-50 text-amber-700"
                        }`}>
                          {ev.status}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-[#52525b]">{ev.attempts}</td>
                      <td className="max-w-[320px] px-3 py-3 text-rose-700">{ev.errorMessage || "—"}</td>
                      <td className="px-4 py-3 text-right text-[#71717a]">{formatDateTime(ev.createdAt)}</td>
                    </tr>
                  ))}
                  {whData && !whData.events.length ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-8 text-center text-[#71717a]">No webhook events recorded yet.</td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>

          {whData && (whData.unpaidDirectInvoices.length > 0 || whData.unpaidPartnerInvoices.length > 0) ? (
            <div className="overflow-hidden rounded-xl border border-[#eaeaea] bg-white shadow-xs">
              <div className="border-b border-[#eaeaea] px-5 py-3.5">
                <h3 className="text-sm font-bold text-[#171717]">Unpaid / Past-Due Invoices</h3>
              </div>
              <div className="divide-y divide-[#f4f4f5]">
                {whData.unpaidDirectInvoices.map((inv) => (
                  <div key={inv._id} className="flex items-center justify-between px-5 py-3 text-xs">
                    <div>
                      <strong className="text-[#171717]">{inv.invoiceNumber || inv._id}</strong>
                      <span className="ml-2 text-[#71717a]">
                        {inv.orgId?.name || "Customer"} · {inv.status}
                      </span>
                    </div>
                    <strong className="text-amber-700">
                      {formatConvertedMinor(inv.amountDue, inv.currency, displayCurrency, whData.inrPerUsd)}
                    </strong>
                  </div>
                ))}
                {whData.unpaidPartnerInvoices.map((inv) => (
                  <div key={inv._id} className="flex items-center justify-between px-5 py-3 text-xs">
                    <div>
                      <strong className="text-[#171717]">{inv.invoiceNumber}</strong>
                      <span className="ml-2 text-[#71717a]">
                        Partner: {inv.accountId?.name || "Partner"} · {inv.status}
                      </span>
                    </div>
                    <strong className="text-rose-700">
                      {formatConvertedMinor(inv.totalMinor, inv.currency, displayCurrency, whData.inrPerUsd)}
                    </strong>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
