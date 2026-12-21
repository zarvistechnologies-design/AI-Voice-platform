"use client";

import { useEffect, useState } from "react";
import {
  adminApi,
  formatConverted,
  formatDateTime,
  type DisplayCurrency,
  type OperationsEconomicsResponse,
} from "@/lib/adminApi";

export function AdminEconomicsSection({
  displayCurrency,
  onInspectUser,
}: {
  displayCurrency: DisplayCurrency;
  onInspectUser: (orgId: string) => void;
}) {
  const [days, setDays] = useState<number | "all">(30);
  const [data, setData] = useState<OperationsEconomicsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    adminApi
      .operationsEconomics(days)
      .then((res) => {
        if (active) {
          setData(res);
          setError("");
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Could not load unit economics.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [days]);

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#eaeaea] bg-white px-5 py-4 shadow-xs">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#2563eb]">
            Profitability, Alerts &amp; Growth
          </p>
          <h2 className="mt-0.5 text-lg font-bold text-[#171717]">
            Unit Economics, Low-Balance Risks &amp; Referrals
          </h2>
        </div>
        <div className="flex gap-1 rounded-lg border border-[#eaeaea] bg-[#fafafa] p-1">
          {([7, 30, 90, "all"] as const).map((option) => (
            <button
              key={String(option)}
              type="button"
              onClick={() => setDays(option)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                days === option ? "bg-[#2563eb] text-white" : "text-[#52525b] hover:bg-white"
              }`}
            >
              {option === "all" ? "All time" : `${option}d`}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          {error}
        </div>
      ) : null}

      {loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl border border-[#eaeaea] bg-white" />
          ))}
        </div>
      ) : data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-[#eaeaea] border-t-2 border-t-[#2563eb] bg-white p-4 shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#71717a]">Customer Call Billed</span>
              <strong className="mt-1.5 block text-2xl font-extrabold text-[#171717]">
                {formatConverted(data.economics.customerCostUsd, "USD", displayCurrency, data.inrPerUsd)}
              </strong>
              <span className="text-xs text-[#71717a]">
                {data.economics.calls} calls · {data.economics.minutes} min
              </span>
            </div>
            <div className="rounded-2xl border border-[#eaeaea] border-t-2 border-t-amber-500 bg-white p-4 shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#71717a]">AI &amp; Provider Cost</span>
              <strong className="mt-1.5 block text-2xl font-extrabold text-[#171717]">
                {formatConverted(data.economics.providerCostUsd, "USD", displayCurrency, data.inrPerUsd)}
              </strong>
              <span className="text-xs text-[#71717a]">
                LLM: {formatConverted(data.economics.llmCostUsd, "USD", displayCurrency, data.inrPerUsd)} · STT+TTS: {formatConverted(data.economics.sttCostUsd + data.economics.ttsCostUsd, "USD", displayCurrency, data.inrPerUsd)}
              </span>
            </div>
            <div className="rounded-2xl border border-[#eaeaea] border-t-2 border-t-emerald-600 bg-white p-4 shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#71717a]">Gross Margin (Net Profit)</span>
              <strong className="mt-1.5 block text-2xl font-extrabold text-emerald-700">
                {formatConverted(data.economics.grossMarginUsd, "USD", displayCurrency, data.inrPerUsd)}
              </strong>
              <span className="text-xs text-[#71717a]">
                {data.economics.marginPercent}% margin · Platform fee: {formatConverted(data.economics.platformFeeUsd, "USD", displayCurrency, data.inrPerUsd)}
              </span>
            </div>
            <div className="rounded-2xl border border-[#eaeaea] border-t-2 border-t-rose-500 bg-white p-4 shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#71717a]">Action Alerts</span>
              <strong className="mt-1.5 block text-2xl font-extrabold text-rose-700">
                {data.lowBalanceAlerts.length + data.churnAlerts.length}
              </strong>
              <span className="text-xs text-[#71717a]">
                {data.lowBalanceAlerts.length} low balance · {data.churnAlerts.length} inactive 14d
              </span>
            </div>
          </div>

          {/* Margin per Workspace */}
          <section className="overflow-hidden rounded-xl border border-[#eaeaea] bg-white shadow-xs">
            <div className="border-b border-[#eaeaea] px-5 py-4">
              <h3 className="text-sm font-bold text-[#171717]">Per-Workspace Profit &amp; Cost Breakdown</h3>
              <p className="text-xs text-[#71717a]">Top workspaces ranked by billed call cost vs provider cost</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-xs">
                <thead className="bg-[#fafafa] text-[10px] font-bold uppercase tracking-wider text-[#71717a]">
                  <tr>
                    <th className="px-5 py-3">Workspace</th>
                    <th className="px-3 py-3">Calls / Min</th>
                    <th className="px-3 py-3">Provider Cost</th>
                    <th className="px-3 py-3">Customer Billed</th>
                    <th className="px-3 py-3">Gross Margin</th>
                    <th className="px-5 py-3 text-right">Margin %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f4f4f5]">
                  {data.workspaceEconomics.map((w) => (
                    <tr key={w.orgId} className="hover:bg-[#fafafa]">
                      <td className="px-5 py-3">
                        <button
                          type="button"
                          onClick={() => onInspectUser(w.orgId)}
                          className="font-bold text-[#2563eb] hover:underline"
                        >
                          {w.orgName}
                        </button>
                        <span className="block text-[11px] text-[#71717a]">{w.ownerEmail}</span>
                      </td>
                      <td className="px-3 py-3 text-[#52525b]">
                        {w.calls} · {w.minutes}m
                      </td>
                      <td className="px-3 py-3 text-[#52525b]">
                        {formatConverted(w.providerCostUsd, "USD", displayCurrency, data.inrPerUsd)}
                      </td>
                      <td className="px-3 py-3 font-semibold text-[#171717]">
                        {formatConverted(w.customerCostUsd, "USD", displayCurrency, data.inrPerUsd)}
                      </td>
                      <td className="px-3 py-3 font-bold text-emerald-700">
                        {formatConverted(w.grossMarginUsd, "USD", displayCurrency, data.inrPerUsd)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                          {w.marginPercent}%
                        </span>
                      </td>
                    </tr>
                  ))}
                  {!data.workspaceEconomics.length ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-8 text-center text-[#71717a]">No call usage in this period.</td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </section>

          {/* Low Balance & Churn Risk Alerts */}
          <div className="grid gap-5 lg:grid-cols-2">
            <section className="overflow-hidden rounded-xl border border-[#eaeaea] bg-white shadow-xs">
              <div className="border-b border-[#eaeaea] px-5 py-4">
                <h3 className="text-sm font-bold text-[#171717]">Low-Balance Alerts (&lt; ₹500)</h3>
                <p className="text-xs text-[#71717a]">Active workspaces running low on credits</p>
              </div>
              <div className="max-h-80 divide-y divide-[#f4f4f5] overflow-y-auto">
                {data.lowBalanceAlerts.map((a) => (
                  <button
                    key={a.orgId}
                    type="button"
                    onClick={() => onInspectUser(a.orgId)}
                    className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left text-xs hover:bg-[#fafafa]"
                  >
                    <div className="min-w-0">
                      <strong className="block truncate text-[#171717]">{a.orgName}</strong>
                      <span className="block truncate text-[11px] text-[#71717a]">
                        {a.ownerEmail} · {a.agentsCount} agents
                      </span>
                    </div>
                    <strong className="shrink-0 rounded-full bg-rose-50 px-2.5 py-1 text-rose-700">
                      {formatConverted(a.balanceInr, "INR", displayCurrency, data.inrPerUsd)}
                    </strong>
                  </button>
                ))}
                {!data.lowBalanceAlerts.length ? (
                  <p className="p-6 text-center text-xs text-[#71717a]">No low-balance alerts right now.</p>
                ) : null}
              </div>
            </section>

            <section className="overflow-hidden rounded-xl border border-[#eaeaea] bg-white shadow-xs">
              <div className="border-b border-[#eaeaea] px-5 py-4">
                <h3 className="text-sm font-bold text-[#171717]">Churn / Inactivity Alerts (14d No Calls)</h3>
                <p className="text-xs text-[#71717a]">Configured workspaces with zero calls in the last 14 days</p>
              </div>
              <div className="max-h-80 divide-y divide-[#f4f4f5] overflow-y-auto">
                {data.churnAlerts.map((a) => (
                  <button
                    key={a.orgId}
                    type="button"
                    onClick={() => onInspectUser(a.orgId)}
                    className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left text-xs hover:bg-[#fafafa]"
                  >
                    <div className="min-w-0">
                      <strong className="block truncate text-[#171717]">{a.orgName}</strong>
                      <span className="block truncate text-[11px] text-[#71717a]">
                        {a.ownerEmail} · Last login: {formatDateTime(a.lastLoginAt)}
                      </span>
                    </div>
                    <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-800">
                      {a.agentsCount} agents
                    </span>
                  </button>
                ))}
                {!data.churnAlerts.length ? (
                  <p className="p-6 text-center text-xs text-[#71717a]">No churn-risk accounts detected.</p>
                ) : null}
              </div>
            </section>
          </div>

          {/* Referral Analytics */}
          <section className="overflow-hidden rounded-xl border border-[#eaeaea] bg-white shadow-xs">
            <div className="border-b border-[#eaeaea] px-5 py-4">
              <h3 className="text-sm font-bold text-[#171717]">Referral Code Performance</h3>
              <p className="text-xs text-[#71717a]">Signups and paid revenue attributed to referral codes</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead className="bg-[#fafafa] text-[10px] font-bold uppercase tracking-wider text-[#71717a]">
                  <tr>
                    <th className="px-5 py-3">Referral Code</th>
                    <th className="px-4 py-3">Signups</th>
                    <th className="px-4 py-3">Active Workspaces</th>
                    <th className="px-4 py-3">Paid Invoices</th>
                    <th className="px-5 py-3 text-right">Attributed Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f4f4f5]">
                  {data.referrals.map((r) => (
                    <tr key={r.code} className="hover:bg-[#fafafa]">
                      <td className="px-5 py-3 font-mono font-bold text-[#2563eb]">{r.code}</td>
                      <td className="px-4 py-3 font-semibold text-[#171717]">{r.signups}</td>
                      <td className="px-4 py-3 text-[#52525b]">{r.activeOrgs}</td>
                      <td className="px-4 py-3 text-[#52525b]">{r.paidInvoicesCount}</td>
                      <td className="px-5 py-3 text-right font-bold text-[#171717]">
                        {formatConverted(r.revenueInr, "INR", displayCurrency, data.inrPerUsd)}
                      </td>
                    </tr>
                  ))}
                  {!data.referrals.length ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-6 text-center text-[#71717a]">No referral signups recorded yet.</td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
