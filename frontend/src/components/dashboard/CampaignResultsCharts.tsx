"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type {
  CampaignResultFunnel,
  CampaignResultTimelinePoint,
} from "@/lib/voice";

const chartTooltipStyle = {
  backgroundColor: "#ffffff",
  border: "1px solid #eaeaea",
  borderRadius: "8px",
  fontSize: "12px",
  boxShadow: "0 4px 12px rgb(0 0 0 / 0.06)",
};

export function CampaignResultsCharts({
  funnel,
  timeline,
}: {
  funnel: CampaignResultFunnel;
  timeline: CampaignResultTimelinePoint[];
}) {
  const funnelData = [
    { name: "Contacts", value: funnel.contacts, color: "#2563eb" },
    { name: "Attempted", value: funnel.attempted, color: "#0891b2" },
    { name: "Connected", value: funnel.connected, color: "#059669" },
    { name: "Classified", value: funnel.classified, color: "#7c3aed" },
    { name: "Goals", value: funnel.goals, color: "#d97706" },
    { name: "Verified", value: funnel.verifiedConversions, color: "#10b981" },
  ];
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <section className="cr-panel-card p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="m-0 text-[13px] font-semibold text-[#171717]">Conversion funnel</h3>
            <p className="mt-0.5 text-[11.5px] text-[#71717a]">
              From uploaded contacts to verified business results.
            </p>
          </div>
          <span className="cr-pill" data-tone="indigo">
            FUNNEL
          </span>
        </div>
        <div className="mt-4 h-60" aria-label="Campaign conversion funnel chart">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={funnelData} margin={{ left: -18, right: 8 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eaeaea" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#71717a" }} interval={0} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#71717a" }} />
              <Tooltip cursor={{ fill: "#f4f4f5" }} contentStyle={chartTooltipStyle} />
              <Bar dataKey="value" name="Contacts" radius={[6, 6, 0, 0]}>
                {funnelData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-[#f4f4f5] pt-3 text-[11px] text-[#52525b]">
          {funnelData.map((item) => (
            <span key={item.name} className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full" style={{ backgroundColor: item.color }} />
              {item.name}: <strong className="text-[#171717] tabular-nums">{item.value}</strong>
            </span>
          ))}
        </div>
      </section>
      <section className="cr-panel-card p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="m-0 text-[13px] font-semibold text-[#171717]">Campaign trend</h3>
            <p className="mt-0.5 text-[11.5px] text-[#71717a]">
              Daily attempts, connections, and achieved goals.
            </p>
          </div>
          <span className="cr-pill" data-tone="emerald">
            TIMELINE
          </span>
        </div>
        <div className="mt-4 h-60" aria-label="Campaign results over time chart">
          {timeline.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={timeline} margin={{ left: -18, right: 8 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eaeaea" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#71717a" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#71717a" }} />
                <Tooltip contentStyle={chartTooltipStyle} />
                <Line
                  type="monotone"
                  dataKey="attempts"
                  name="Attempts"
                  stroke="#2563eb"
                  strokeWidth={2.25}
                  dot={{ r: 3.5, fill: "#2563eb", strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                />
                <Line
                  type="monotone"
                  dataKey="connected"
                  name="Connected"
                  stroke="#059669"
                  strokeWidth={2.25}
                  dot={{ r: 3.5, fill: "#059669", strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                />
                <Line
                  type="monotone"
                  dataKey="goals"
                  name="Goals"
                  stroke="#7c3aed"
                  strokeWidth={2.25}
                  dot={{ r: 3.5, fill: "#7c3aed", strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="grid h-full place-items-center rounded-lg border border-dashed border-[#eaeaea] bg-[#fafafa] text-[12px] text-[#71717a]">
              Trend data appears after the first call.
            </div>
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-[#f4f4f5] pt-3 text-[11px] text-[#52525b]">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-[#2563eb]" />
            Attempts
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-[#059669]" />
            Connected
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-[#7c3aed]" />
            Goals
          </span>
        </div>
      </section>
    </div>
  );
}
