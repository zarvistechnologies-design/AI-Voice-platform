"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  adminApi,
  convertCurrency,
  downloadTextFile,
  formatConverted,
  formatShortDate,
  type AdminAnalyticsResponse,
  type DisplayCurrency,
} from "@/lib/adminApi";

const CHART_COLORS = ["#2563eb", "#059669", "#7c3aed", "#d97706", "#e11d48", "#0891b2"];

function formatAvgSecondsLabel(seconds: number) {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}m ${String(rem).padStart(2, "0")}s`;
}

function KpiCard({
  label,
  value,
  sub,
  tone = "teal",
}: {
  label: string;
  value: ReactNode;
  sub: string;
  tone?: "teal" | "blue" | "amber" | "rose";
}) {
  const accent =
    tone === "blue"
      ? "border-t-2 border-t-[#3b82f6] bg-gradient-to-b from-[#f8fbff] to-white"
      : tone === "amber"
        ? "border-t-2 border-t-[#f59e0b] bg-gradient-to-b from-[#fffcf5] to-white"
        : tone === "rose"
          ? "border-t-2 border-t-[#f43f5e] bg-gradient-to-b from-[#fff8f9] to-white"
          : "border-t-2 border-t-[#2563eb] bg-gradient-to-b from-[#eff6ff] to-white";
  const dot =
    tone === "blue"
      ? "bg-blue-500"
      : tone === "amber"
        ? "bg-amber-500"
        : tone === "rose"
          ? "bg-rose-500"
          : "bg-[#2563eb]";
  return (
    <div className={`rounded-2xl border border-[#eaeaea] ${accent} p-4 shadow-[0_4px_18px_rgba(0,0,0,0.03)] transition hover:-translate-y-0.5 hover:shadow-[0_8px_24px_rgba(0,0,0,0.06)]`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#6d7f7a]">{label}</p>
        <span className={`size-2 rounded-full ${dot}`} />
      </div>
      <strong className="mt-2 block text-2xl font-extrabold tracking-tight text-[#171717]">
        {value}
      </strong>
      <p className="mt-1.5 text-xs text-[#71717a]">{sub}</p>
    </div>
  );
}

export function AdminOverviewSection({
  displayCurrency,
  onInspectUser,
  onNavigate,
}: {
  displayCurrency: DisplayCurrency;
  onInspectUser: (orgId: string) => void;
  onNavigate: (section: "users" | "invoices" | "white-label" | "emails") => void;
}) {
  const [days, setDays] = useState<number | "all">(30);
  const [trendMode, setTrendMode] = useState<"calls_rev" | "minutes_rev" | "calls_minutes">("calls_rev");
  const [data, setData] = useState<AdminAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    adminApi
      .analytics(days)
      .then((res) => {
        if (active) {
          setData(res);
          setError("");
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load platform analytics.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [days]);

  function exportReportCsv() {
    if (!data) return;
    const rows = [
      ["Metric", "Value"],
      ["Total Organizations", data.summary.totalOrganizations],
      ["Active Organizations", data.summary.activeOrganizations],
      ["Suspended Organizations", data.summary.suspendedOrganizations],
      ["Direct Customers", data.summary.directOrganizations],
      ["White-Label Partners", data.summary.whiteLabelAccountsTotal],
      ["White-Label End-Users", data.summary.whiteLabelCustomerOrgs],
      ["Total Users", data.summary.totalUsers],
      ["Verified Users", data.summary.verifiedUsers],
      ["2FA Enabled Users", data.summary.twoFactorUsers],
      ["Active Sessions (24h)", data.summary.activeSessions24h],
      ["Total Calls", data.summary.calls.total],
      ["Completed Calls", data.summary.calls.completed],
      ["Failed Calls", data.summary.calls.failed],
      ["Total Talk Minutes", data.summary.calls.totalDurationMinutes],
      ["Voice Agents", data.summary.modules.agentsCount],
      ["Campaigns", data.summary.modules.campaignsCount],
      ["Phone Numbers", data.summary.modules.phoneNumbersCount],
      ["Automations", data.summary.modules.automationsCount],
      ["Knowledge Sources", data.summary.modules.knowledgeSourcesCount],
      ["WhatsApp Conversations", data.summary.modules.whatsappConversationsCount],
      ["Active API Keys", data.summary.modules.apiKeysCount],
      ["Direct Paid Revenue (INR)", data.summary.finance.directRevenueInr],
      ["Direct GST Collected (INR)", data.summary.finance.directTaxInr],
      ["Total Ecosystem Revenue (INR)", data.summary.finance.totalEcosystemRevenueInr],
      ["Total Wallet Credits Remaining (INR eq)", data.summary.finance.totalWalletBalanceInr],
    ];
    const csv = "\uFEFF" + rows.map((r) => r.map((c) => `"${String(c).replaceAll('"', '""')}"`).join(",")).join("\r\n");
    downloadTextFile(csv, `vozon-platform-report-${days}d.csv`, "text/csv;charset=utf-8");
  }

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#eaeaea] bg-white px-5 py-4 shadow-xs">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#2563eb]">
            System &amp; Report Analytics
          </p>
          <h2 className="mt-0.5 text-lg font-bold text-[#171717]">
            Platform Usage, Revenue &amp; Module Adoption
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-[#eaeaea] bg-[#fafafa] p-1">
            {([1, 7, 30, 90, "all"] as const).map((option) => (
              <button
                key={String(option)}
                type="button"
                onClick={() => setDays(option)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${days === option
                  ? "bg-[#2563eb] text-white shadow-xs"
                  : "text-[#52525b] hover:bg-white hover:text-[#171717]"
                  }`}
              >
                {option === 1 ? "Today" : option === "all" ? "All time" : `${option}d`}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={!data}
            onClick={exportReportCsv}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#eaeaea] bg-white px-3.5 text-xs font-bold text-[#2563eb] transition hover:bg-[#f4f4f5] disabled:opacity-45"
          >
            Export Report CSV
          </button>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      ) : null}

      {loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="h-28 animate-pulse rounded-xl border border-[#eaeaea] bg-white" />
          ))}
        </div>
      ) : data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="Total Workspaces & Users"
              value={`${data.summary.totalOrganizations} / ${data.summary.totalUsers}`}
              sub={`${data.summary.activeOrganizations} active · ${data.summary.suspendedOrganizations} suspended · ${data.summary.activeSessions24h} active 24h`}
              tone="teal"
            />
            <KpiCard
              label="Ecosystem Revenue"
              value={formatConverted(data.summary.finance.totalEcosystemRevenueInr, "INR", displayCurrency, data.inrPerUsd)}
              sub={`Direct GST: ${formatConverted(data.summary.finance.directTaxInr, "INR", displayCurrency, data.inrPerUsd)} · ${data.summary.finance.directPaidInvoicesCount} paid invoices`}
              tone="blue"
            />
            <KpiCard
              label="Voice Calls & Talk Duration"
              value={
                <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span>{data.summary.calls.total.toLocaleString("en-IN")}</span>
                  <span className="text-base font-bold text-[#2563eb]">
                    · {data.summary.calls.totalDurationMinutes.toLocaleString("en-IN")} min
                  </span>
                </span>
              }
              sub={`${(data.summary.calls.totalDurationMinutes / 60).toFixed(1)} hrs total · ${data.summary.calls.completed} completed · avg ${formatAvgSecondsLabel(data.summary.calls.avgDurationSeconds)}/call`}
              tone="teal"
            />
            <KpiCard
              label="White-Label Ecosystem"
              value={`${data.summary.whiteLabelAccountsTotal} Partners`}
              sub={`${data.summary.whiteLabelCustomerOrgs} end-customers · ${data.summary.whiteLabelAccountsActive} active partners`}
              tone="amber"
            />
            <KpiCard
              label="Total Wallet Credits"
              value={formatConverted(data.summary.finance.totalWalletBalanceInr, "INR", displayCurrency, data.inrPerUsd)}
              sub={`Lifetime loaded: ${formatConverted(data.summary.finance.totalLifetimeCreditsInr, "INR", displayCurrency, data.inrPerUsd)}`}
              tone="teal"
            />
            <KpiCard
              label="Voice Agents & Numbers"
              value={`${data.summary.modules.agentsCount} Agents`}
              sub={`${data.summary.modules.activeAgentsCount} active · ${data.summary.modules.phoneNumbersCount} phone numbers`}
              tone="blue"
            />
            <KpiCard
              label="Campaigns & Automations"
              value={`${data.summary.modules.campaignsCount} / ${data.summary.modules.automationsCount}`}
              sub={`${data.summary.modules.runningCampaignsCount} running campaigns · ${data.summary.modules.whatsappConversationsCount} WhatsApp chats`}
              tone="amber"
            />
            <KpiCard
              label="Security & Email Health"
              value={`${data.summary.verifiedUsers}/${data.summary.totalUsers} Verified`}
              sub={`${data.summary.twoFactorUsers} 2FA users · ${data.summary.emails.sent} emails sent (${data.summary.emails.failed} failed)`}
              tone={data.summary.emails.failed > 0 ? "rose" : "teal"}
            />
          </div>

          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <section className="rounded-xl border border-[#eaeaea] bg-white p-5 shadow-xs">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#171717]">
                    Daily Calls, Minutes Duration &amp; Revenue
                  </h3>
                  <p className="text-xs text-[#71717a]">
                    {trendMode === "calls_rev"
                      ? `Calls handled and invoice revenue (${displayCurrency})`
                      : trendMode === "minutes_rev"
                        ? `Total talk minutes and invoice revenue (${displayCurrency})`
                        : "Calls handled vs talk minutes duration across the selected window"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 rounded-lg border border-[#eaeaea] bg-[#fafafa] p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setTrendMode("calls_rev")}
                      className={`rounded-md px-2 py-1 font-semibold ${
                        trendMode === "calls_rev" ? "bg-white text-[#2563eb] shadow-2xs" : "text-[#71717a]"
                      }`}
                    >
                      Calls &amp; Rev
                    </button>
                    <button
                      type="button"
                      onClick={() => setTrendMode("minutes_rev")}
                      className={`rounded-md px-2 py-1 font-semibold ${
                        trendMode === "minutes_rev" ? "bg-white text-[#2563eb] shadow-2xs" : "text-[#71717a]"
                      }`}
                    >
                      Minutes &amp; Rev
                    </button>
                    <button
                      type="button"
                      onClick={() => setTrendMode("calls_minutes")}
                      className={`rounded-md px-2 py-1 font-semibold ${
                        trendMode === "calls_minutes" ? "bg-white text-[#2563eb] shadow-2xs" : "text-[#71717a]"
                      }`}
                    >
                      Calls &amp; Min
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate("invoices")}
                    className="text-xs font-semibold text-[#2563eb] hover:underline"
                  >
                    Open GST Invoices →
                  </button>
                </div>
              </div>
              {data.dailySeries.length ? (
                <div className="h-[270px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={data.dailySeries.map((row) => ({
                        ...row,
                        revenueDisplay: Math.round(convertCurrency(row.revenueInr, "INR", displayCurrency, data.inrPerUsd) * 100) / 100,
                      }))}
                      margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="adminCallsFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#2563eb" stopOpacity={0.28} />
                          <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
                        </linearGradient>
                        <linearGradient id="adminRevFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#059669" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" />
                      <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#71717a" }} />
                      <YAxis yAxisId="left" tick={{ fontSize: 10, fill: "#71717a" }} />
                      <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10, fill: "#059669" }} />
                      <Tooltip />
                      {trendMode === "calls_rev" ? (
                        <>
                          <Area yAxisId="left" type="monotone" dataKey="calls" name="Calls" stroke="#2563eb" fill="url(#adminCallsFill)" strokeWidth={2} isAnimationActive={false} />
                          <Area yAxisId="right" type="monotone" dataKey="revenueDisplay" name={`Revenue (${displayCurrency})`} stroke="#059669" fill="url(#adminRevFill)" strokeWidth={2} isAnimationActive={false} />
                        </>
                      ) : trendMode === "minutes_rev" ? (
                        <>
                          <Area yAxisId="left" type="monotone" dataKey="durationMinutes" name="Minutes" stroke="#2563eb" fill="url(#adminCallsFill)" strokeWidth={2} isAnimationActive={false} />
                          <Area yAxisId="right" type="monotone" dataKey="revenueDisplay" name={`Revenue (${displayCurrency})`} stroke="#059669" fill="url(#adminRevFill)" strokeWidth={2} isAnimationActive={false} />
                        </>
                      ) : (
                        <>
                          <Area yAxisId="left" type="monotone" dataKey="calls" name="Calls" stroke="#2563eb" fill="url(#adminCallsFill)" strokeWidth={2} isAnimationActive={false} />
                          <Area yAxisId="right" type="monotone" dataKey="durationMinutes" name="Minutes" stroke="#059669" fill="url(#adminRevFill)" strokeWidth={2} isAnimationActive={false} />
                        </>
                      )}
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="grid h-[270px] place-items-center rounded-lg border border-dashed border-[#eaeaea] bg-[#fafafa] text-xs text-[#71717a]">
                  No activity recorded in this period
                </div>
              )}
            </section>

            <section className="rounded-xl border border-[#eaeaea] bg-white p-5 shadow-xs">
              <div className="mb-4">
                <h3 className="text-sm font-bold text-[#171717]">Dashboard &amp; System Module Usage</h3>
                <p className="text-xs text-[#71717a]">Adoption across every product feature in the platform</p>
              </div>
              <div className="h-[270px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.moduleUsage} layout="vertical" margin={{ top: 4, right: 16, left: 20, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 10, fill: "#71717a" }} />
                    <YAxis dataKey="label" type="category" width={108} tick={{ fontSize: 11, fill: "#52525b", fontWeight: 600 }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Total Count" radius={[0, 6, 6, 0]} isAnimationActive={false}>
                      {data.moduleUsage.map((entry, idx) => (
                        <Cell key={entry.key} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            <section className="rounded-xl border border-[#eaeaea] bg-white p-5 shadow-xs">
              <h3 className="text-sm font-bold text-[#171717]">Call Status &amp; Direction</h3>
              <p className="text-xs text-[#71717a]">Distribution of call outcomes and channels</p>
              {data.callStatusBreakdown.length ? (
                <div className="mt-3 h-[210px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.callStatusBreakdown}
                        dataKey="count"
                        nameKey="status"
                        cx="50%"
                        cy="50%"
                        innerRadius={45}
                        outerRadius={76}
                        paddingAngle={3}
                        isAnimationActive={false}
                      >
                        {data.callStatusBreakdown.map((row, idx) => (
                          <Cell key={row.status} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="mt-4 grid h-[180px] place-items-center rounded-lg border border-dashed border-[#eaeaea] text-xs text-[#71717a]">
                  No calls yet
                </div>
              )}
              <div className="mt-2 flex flex-wrap gap-2">
                {data.callDirectionBreakdown.map((d) => (
                  <span key={d.direction} className="rounded-full bg-[#f4f4f5] px-2.5 py-1 text-[11px] font-semibold capitalize text-[#52525b]">
                    {d.direction}: {d.count}
                  </span>
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-[#eaeaea] bg-white p-5 shadow-xs lg:col-span-2">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#171717]">Revenue &amp; Billing Breakdown</h3>
                  <p className="text-xs text-[#71717a]">Direct customer invoices vs White-Label partner &amp; retail channels</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate("white-label")}
                  className="text-xs font-semibold text-[#2563eb] hover:underline"
                >
                  Open White-Label ERP →
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  ["Direct Customers Revenue", formatConverted(data.summary.finance.directRevenueInr, "INR", displayCurrency, data.inrPerUsd), `${data.summary.finance.directPaidInvoicesCount} paid · ${data.summary.finance.gstInvoicesCount} with GSTIN`],
                  ["Direct Taxable / GST", `${formatConverted(data.summary.finance.directSubtotalInr, "INR", displayCurrency, data.inrPerUsd)} / ${formatConverted(data.summary.finance.directTaxInr, "INR", displayCurrency, data.inrPerUsd)}`, "Taxable value vs GST tax collected"],
                  ["White-Label Partner Billing", formatConverted(data.summary.finance.wlPartnerRevenueInr, "INR", displayCurrency, data.inrPerUsd), `${data.summary.finance.wlPartnerInvoicesCount} partner invoices`],
                  ["White-Label Retail & Recharges", formatConverted(data.summary.finance.wlCustomerRevenueInr + data.summary.finance.wlRechargeRevenueInr, "INR", displayCurrency, data.inrPerUsd), `${data.summary.finance.wlCustomerInvoicesCount} sub invoices · ${data.summary.finance.wlRechargeOrdersCount} recharges`],
                ].map(([title, val, desc]) => (
                  <div key={title} className="rounded-lg border border-[#eaeaea] bg-[#fafafa] p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#71717a]">{title}</p>
                    <strong className="mt-1 block text-lg font-extrabold text-[#171717]">{val}</strong>
                    <p className="mt-1 text-xs text-[#71717a]">{desc}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,0.9fr)]">
            <section className="overflow-hidden rounded-xl border border-[#eaeaea] bg-white shadow-xs">
              <div className="flex items-center justify-between border-b border-[#eaeaea] px-5 py-4">
                <div>
                  <h3 className="text-sm font-bold text-[#171717]">Top Workspaces by System Usage</h3>
                  <p className="text-xs text-[#71717a]">Click any account to open full per-user analytics &amp; controls</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate("users")}
                  className="text-xs font-semibold text-[#2563eb] hover:underline"
                >
                  View all users →
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-xs">
                  <thead className="bg-[#fafafa] text-[10px] font-bold uppercase tracking-wider text-[#71717a]">
                    <tr>
                      <th className="px-5 py-3">Workspace / Owner</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Calls</th>
                      <th className="px-4 py-3">Minutes</th>
                      <th className="px-4 py-3">Wallet</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f4f4f5]">
                    {data.topOrganizations.map((org) => (
                      <tr key={org.orgId} className="hover:bg-[#fafafa]">
                        <td className="px-5 py-3">
                          <strong className="block text-sm text-[#171717]">{org.name}</strong>
                          <span className="text-[11px] text-[#71717a]">{org.ownerEmail || org.slug}</span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-full bg-[#eff6ff] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#2563eb]">
                            {org.accountType.replace("_", " ")}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-semibold text-[#171717]">
                          {org.calls.toLocaleString("en-IN")} <span className="font-normal text-[#71717a]">({org.completedCalls} ok)</span>
                        </td>
                        <td className="px-4 py-3 font-semibold text-[#171717]">
                          {org.durationMinutes.toLocaleString("en-IN")} min
                          <span className="block text-[10px] font-normal text-[#71717a]">
                            {org.calls > 0 ? `avg ${formatAvgSecondsLabel((org.durationMinutes * 60) / org.calls)}/call` : "—"}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-semibold text-[#171717]">
                          {formatConverted(org.walletBalance, org.walletCurrency, displayCurrency, data.inrPerUsd)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => onInspectUser(org.orgId)}
                            className="rounded-md border border-[#eaeaea] px-2.5 py-1 text-xs font-semibold text-[#2563eb] hover:bg-[#eff6ff]"
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    ))}
                    {!data.topOrganizations.length ? (
                      <tr>
                        <td colSpan={6} className="px-5 py-8 text-center text-[#71717a]">
                          No call activity recorded yet.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="overflow-hidden rounded-xl border border-[#eaeaea] bg-white shadow-xs">
              <div className="border-b border-[#eaeaea] px-5 py-4">
                <h3 className="text-sm font-bold text-[#171717]">Recent Signups</h3>
                <p className="text-xs text-[#71717a]">Latest workspaces onboarded onto the platform</p>
              </div>
              <div className="divide-y divide-[#f4f4f5]">
                {data.recentSignups.map((org) => (
                  <button
                    key={org._id}
                    type="button"
                    onClick={() => onInspectUser(org._id)}
                    className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left transition hover:bg-[#f7fbf9]"
                  >
                    <div className="min-w-0">
                      <strong className="block truncate text-xs font-bold text-[#171717]">{org.name}</strong>
                      <span className="block truncate text-[11px] text-[#71717a]">
                        {org.ownerUserId?.email || org.slug}
                      </span>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${org.lifecycleStatus === "suspended"
                        ? "bg-rose-50 text-rose-700"
                        : "bg-emerald-50 text-emerald-700"
                        }`}>
                        {org.lifecycleStatus || "active"}
                      </span>
                      <span className="mt-0.5 block text-[10px] text-[#71717a]">
                        {formatShortDate(org.createdAt)}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}
