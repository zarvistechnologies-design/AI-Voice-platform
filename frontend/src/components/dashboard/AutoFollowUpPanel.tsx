"use client";

import { useEffect, useState } from "react";

import {
  publicVoiceMessage,
  voiceApi,
  type AgentAutoFollowUpConfig,
  type ScheduledFollowUp,
} from "@/lib/voice";

type AgentOption = { id: string; name: string; status: string };

const statusBadgeClass: Record<ScheduledFollowUp["status"], string> = {
  scheduled: "bg-sky-50 text-sky-700",
  calling: "bg-amber-50 text-amber-700",
  completed: "bg-emerald-50 text-emerald-700",
  skipped: "bg-slate-100 text-slate-600",
  failed: "bg-rose-50 text-rose-700",
  cancelled: "bg-slate-100 text-slate-500",
};

export function AutoFollowUpPanel({
  agentId,
  config,
  agents,
  onChange,
}: {
  agentId: string;
  config: AgentAutoFollowUpConfig;
  agents: AgentOption[];
  onChange: (next: AgentAutoFollowUpConfig) => void;
}) {
  const [result, setResult] = useState<{
    agentId: string;
    followUps: ScheduledFollowUp[];
    error: string;
  } | null>(null);
  const [busyId, setBusyId] = useState("");
  const [actionError, setActionError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;
    void voiceApi
      .agentFollowUps(agentId)
      .then((response) => {
        if (active) setResult({ agentId, followUps: response.followUps, error: "" });
      })
      .catch((reason: unknown) => {
        if (active) {
          setResult({
            agentId,
            followUps: [],
            error: publicVoiceMessage(reason, "Could not load scheduled follow-ups."),
          });
        }
      });
    return () => {
      active = false;
    };
  }, [agentId, reloadTick]);

  const current = result?.agentId === agentId ? result : null;
  const loading = current === null;
  const followUps = current?.followUps ?? [];
  const error = actionError || current?.error || "";

  async function handleAction(followUpId: string, action: "cancel" | "retry") {
    setBusyId(followUpId);
    setActionError("");
    try {
      const res =
        action === "cancel"
          ? await voiceApi.cancelAgentFollowUp(agentId, followUpId)
          : await voiceApi.retryAgentFollowUp(agentId, followUpId);
      setResult((prev) =>
        prev && prev.agentId === agentId
          ? { ...prev, followUps: prev.followUps.map((item) => (item._id === followUpId ? res.followUp : item)) }
          : prev,
      );
    } catch (reason) {
      setActionError(publicVoiceMessage(reason, `Could not ${action} follow-up.`));
    } finally {
      setBusyId("");
    }
  }

  return (
    <section className="overflow-hidden rounded-xl border border-[#c5ded5] bg-white">
      <div className="flex flex-col gap-3 border-b border-[#dce7e3] bg-[#f1f9f6] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="app-section-title m-0">Auto Booking Follow-Up Calls</h3>
          <span className="app-caption">
            Automatically call clients by name when they book a service, appointment, site visit, or reservation.
          </span>
        </div>
        <label className="app-label flex items-center gap-2 rounded-lg border border-[#c5ded5] bg-white px-3 py-2">
          <input
            className="size-4 accent-[#118778]"
            type="checkbox"
            checked={config.enabled}
            onChange={(event) => onChange({ ...config, enabled: event.target.checked })}
          />
          {config.enabled ? "Auto Follow-Up Enabled" : "Enable Auto Follow-Up"}
        </label>
      </div>

      <div className="grid gap-3 p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="grid gap-1 text-xs font-medium text-[#29423b]">
            Who receives follow-up
            <select
              className="app-control-text min-h-10 rounded-lg border border-[#dbe4e1] bg-white px-3 outline-none transition focus:border-[#118778]"
              value={config.triggerOn}
              onChange={(event) =>
                onChange({
                  ...config,
                  triggerOn: event.target.value as AgentAutoFollowUpConfig["triggerOn"],
                })
              }
            >
              <option value="confirmed_booking">Confirmed Bookings &amp; Appointments Only</option>
              <option value="hot_or_booking">Confirmed Bookings + Hot Leads with Date</option>
            </select>
          </label>

          <label className="grid gap-1 text-xs font-medium text-[#29423b]">
            When to place follow-up call
            <select
              className="app-control-text min-h-10 rounded-lg border border-[#dbe4e1] bg-white px-3 outline-none transition focus:border-[#118778]"
              value={config.scheduleMode}
              onChange={(event) =>
                onChange({
                  ...config,
                  scheduleMode: event.target.value as AgentAutoFollowUpConfig["scheduleMode"],
                })
              }
            >
              <option value="booking_day_time">On Booking Date at Fixed Time (e.g. 8:00 AM)</option>
              <option value="minutes_before">Minutes Before Scheduled Booking</option>
              <option value="days_after">Days After Service / Visit</option>
            </select>
          </label>

          {config.scheduleMode === "minutes_before" ? (
            <label className="grid gap-1 text-xs font-medium text-[#29423b]">
              Minutes before booking
              <input
                type="number"
                min={5}
                max={43200}
                className="app-control-text min-h-10 rounded-lg border border-[#dbe4e1] bg-white px-3 outline-none transition focus:border-[#118778]"
                value={config.offsetValue}
                onChange={(event) =>
                  onChange({ ...config, offsetValue: Math.max(5, Number(event.target.value) || 60) })
                }
              />
            </label>
          ) : (
            <label className="grid gap-1 text-xs font-medium text-[#29423b]">
              {config.scheduleMode === "days_after" ? "Reminder time (HH:mm)" : "Call time on booking day"}
              <input
                type="time"
                className="app-control-text min-h-10 rounded-lg border border-[#dbe4e1] bg-white px-3 outline-none transition focus:border-[#118778]"
                value={config.reminderTime || "08:00"}
                onChange={(event) => onChange({ ...config, reminderTime: event.target.value || "08:00" })}
              />
            </label>
          )}

          {config.scheduleMode === "days_after" ? (
            <label className="grid gap-1 text-xs font-medium text-[#29423b]">
              Days after booking
              <input
                type="number"
                min={1}
                max={30}
                className="app-control-text min-h-10 rounded-lg border border-[#dbe4e1] bg-white px-3 outline-none transition focus:border-[#118778]"
                value={config.offsetValue || 1}
                onChange={(event) =>
                  onChange({ ...config, offsetValue: Math.max(1, Number(event.target.value) || 1) })
                }
              />
            </label>
          ) : (
            <label className="grid gap-1 text-xs font-medium text-[#29423b]">
              Time zone
              <input
                type="text"
                className="app-control-text min-h-10 rounded-lg border border-[#dbe4e1] bg-white px-3 outline-none transition focus:border-[#118778]"
                value={config.timezone || "Asia/Kolkata"}
                onChange={(event) => onChange({ ...config, timezone: event.target.value })}
              />
            </label>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <label className="grid gap-1 text-xs font-medium text-[#29423b]">
            Agent making follow-up call
            <select
              className="app-control-text min-h-10 rounded-lg border border-[#dbe4e1] bg-white px-3 outline-none transition focus:border-[#118778]"
              value={config.targetAgentId || ""}
              onChange={(event) => onChange({ ...config, targetAgentId: event.target.value })}
            >
              <option value="">Same Agent (Default)</option>
              {agents.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.status})
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-xs font-medium text-[#29423b]">
            Follow-up call goal / script note (optional)
            <input
              type="text"
              maxLength={1000}
              className="app-control-text min-h-10 rounded-lg border border-[#dbe4e1] bg-white px-3 outline-none transition focus:border-[#118778]"
              value={config.goalPrompt}
              placeholder="Remind customer of today's booking using their name, confirm attendance, or offer reschedule."
              onChange={(event) => onChange({ ...config, goalPrompt: event.target.value })}
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#edf0f4] pt-3">
          <span className="app-caption">
            Make sure a <strong>Ready Outbound / Both</strong> phone number is assigned to this agent, then click{" "}
            <strong>Save agent</strong> to apply settings.
          </span>
          <button
            type="button"
            className="app-button-text rounded-lg border border-[#dbe4e1] bg-white px-3 py-1.5 text-xs text-[#29423b] hover:bg-[#fafcfb]"
            onClick={() => setReloadTick((tick) => tick + 1)}
          >
            Refresh queue
          </button>
        </div>

        {error ? <p className="text-xs text-rose-700">{error}</p> : null}

        {loading ? (
          <p className="text-xs text-[#71817d]">Loading scheduled follow-ups…</p>
        ) : followUps.length === 0 ? (
          <p className="text-xs text-[#71817d]">
            No follow-up calls queued yet. Any new confirmed booking on this agent will automatically appear here.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-[#e6ecea]">
            <table className="w-full min-w-[740px] text-left text-xs">
              <thead className="border-b border-[#e6ecea] bg-[#fafcfb] uppercase tracking-wide text-[#71817d]">
                <tr>
                  <th className="px-3 py-2.5">Client</th>
                  <th className="px-3 py-2.5">Service / Staff</th>
                  <th className="px-3 py-2.5">Booking Slot</th>
                  <th className="px-3 py-2.5">Follow-Up Scheduled</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf0f4]">
                {followUps.map((item) => (
                  <tr key={item._id}>
                    <td className="px-3 py-2.5">
                      <strong className="block text-[#14231f]">{item.customerName}</strong>
                      <span className="text-[#71817d]">{item.customerPhone}</span>
                    </td>
                    <td className="px-3 py-2.5 text-[#40564f]">
                      <span className="block">{item.serviceLabel || "Service"}</span>
                      {item.providerName ? <span className="text-[#71817d]">{item.providerName}</span> : null}
                    </td>
                    <td className="px-3 py-2.5 text-[#14231f]">
                      {item.bookingDate} {item.bookingTimeText}
                    </td>
                    <td className="px-3 py-2.5 text-[#14231f]">
                      {new Intl.DateTimeFormat("en-IN", {
                        timeZone: item.timezone || "Asia/Kolkata",
                        dateStyle: "medium",
                        timeStyle: "short",
                      }).format(new Date(item.followUpAt))}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusBadgeClass[item.status]}`}
                        title={item.error || undefined}
                      >
                        {item.status}
                      </span>
                      {item.error ? (
                        <span className="mt-0.5 block max-w-[200px] truncate text-[10px] text-[#71817d]" title={item.error}>
                          {item.error}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-1.5">
                        {item.status === "scheduled" || item.status === "failed" ? (
                          <button
                            type="button"
                            disabled={busyId === item._id}
                            className="rounded border border-[#dbe4e1] px-2 py-1 text-[11px] text-[#40564f] hover:bg-slate-50 disabled:opacity-50"
                            onClick={() => void handleAction(item._id, "cancel")}
                          >
                            Cancel
                          </button>
                        ) : null}
                        {item.status === "failed" || item.status === "skipped" || item.status === "cancelled" ? (
                          <button
                            type="button"
                            disabled={busyId === item._id}
                            className="rounded border border-[#c5ded5] bg-[#f1f9f6] px-2 py-1 text-[11px] font-medium text-[#0e6f62] hover:bg-[#e3f4ee] disabled:opacity-50"
                            onClick={() => void handleAction(item._id, "retry")}
                          >
                            Call Now
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
