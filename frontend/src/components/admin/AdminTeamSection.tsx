"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  adminApi,
  formatDateTime,
  type AdminPermissionDefinition,
  type AdminTeamDirectoryResponse,
  type AdminTeamMemberRow,
} from "@/lib/adminApi";

export function AdminTeamSection({
  currentUserId,
}: {
  currentUserId?: string;
}) {
  const [data, setData] = useState<AdminTeamDirectoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<{
    error?: boolean;
    text: string;
    generatedPassword?: string;
    email?: string;
  } | null>(null);

  const [search, setSearch] = useState("");
  const [teamFilter, setTeamFilter] = useState("all");

  // Modal state (Add or Edit Member)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<AdminTeamMemberRow | null>(null);
  const [emailInput, setEmailInput] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [teamNameInput, setTeamNameInput] = useState("");
  const [activeInput, setActiveInput] = useState(true);
  const [selectedPerms, setSelectedPerms] = useState<string[]>([
    "overview.view",
    "users.view",
  ]);
  const [saving, setSaving] = useState(false);
  const [busyMemberId, setBusyMemberId] = useState("");
  const [confirmRemoveMember, setConfirmRemoveMember] = useState<AdminTeamMemberRow | null>(null);

  const refreshDirectory = useCallback(async () => {
    try {
      const res = await adminApi.teamDirectory();
      setData(res);
      setError("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load team directory.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await adminApi.teamDirectory();
        if (!cancelled) {
          setData(res);
          setError("");
        }
      } catch (caught) {
        if (!cancelled) {
          setError(caught instanceof Error ? caught.message : "Could not load team directory.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const grantableSet = useMemo(
    () => new Set(data?.grantablePermissions ?? []),
    [data?.grantablePermissions],
  );

  const groupedCatalog = useMemo(() => {
    const groups = new Map<string, AdminPermissionDefinition[]>();
    for (const perm of data?.catalog ?? []) {
      const list = groups.get(perm.group) ?? [];
      list.push(perm);
      groups.set(perm.group, list);
    }
    return Array.from(groups.entries());
  }, [data?.catalog]);

  const permissionLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const perm of data?.catalog ?? []) {
      map.set(perm.key, perm.label);
    }
    return map;
  }, [data?.catalog]);

  const existingTeams = useMemo(() => {
    const set = new Set<string>();
    for (const m of data?.members ?? []) {
      if (m.adminTeamName) set.add(m.adminTeamName);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [data?.members]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.members ?? []).filter((m) => {
      if (teamFilter !== "all" && (m.adminTeamName || "Unassigned") !== teamFilter) {
        return false;
      }
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.adminTeamName.toLowerCase().includes(q)
      );
    });
  }, [data?.members, search, teamFilter]);

  const stats = useMemo(() => {
    const members = data?.members ?? [];
    const total = members.length;
    const active = members.filter((m) => m.adminTeamActive && !m.isSuperAdmin).length;
    const mfaReady = members.filter((m) => m.twoFactorEnabled).length;
    return {
      total,
      activeStaff: active,
      mfaReady,
      pending2fa: total - mfaReady,
      teamsCount: existingTeams.length,
    };
  }, [data?.members, existingTeams.length]);

  function openAddModal() {
    setEditingMember(null);
    setEmailInput("");
    setNameInput("");
    setPasswordInput("");
    setTeamNameInput("");
    setActiveInput(true);
    const defaultPerms = ["overview.view", "users.view"].filter((k) => grantableSet.has(k));
    setSelectedPerms(
      defaultPerms.length
        ? defaultPerms
        : (data?.grantablePermissions ?? []).slice(0, 2),
    );
    setNotice(null);
    setModalOpen(true);
  }

  function openEditModal(member: AdminTeamMemberRow) {
    setEditingMember(member);
    setEmailInput(member.email);
    setNameInput(member.name);
    setPasswordInput("");
    setTeamNameInput(member.adminTeamName);
    setActiveInput(member.adminTeamActive);
    setSelectedPerms(member.adminPermissions.filter((k) => grantableSet.has(k)));
    setNotice(null);
    setModalOpen(true);
  }

  function togglePermission(key: string) {
    if (!grantableSet.has(key)) return;
    setSelectedPerms((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
    );
  }

  function applyPreset(perms: string[]) {
    setSelectedPerms(perms.filter((k) => grantableSet.has(k)));
  }

  async function handleSaveMember(event: FormEvent) {
    event.preventDefault();
    if (!selectedPerms.length) {
      setNotice({ error: true, text: "Select at least one permission checkbox." });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      if (editingMember) {
        await adminApi.updateTeamMember(editingMember.id, {
          name: nameInput.trim() || undefined,
          teamName: teamNameInput.trim(),
          permissions: selectedPerms,
          active: activeInput,
        });
        setNotice({
          text: `Updated permissions for ${editingMember.email} (${selectedPerms.length} checks active).`,
        });
      } else {
        const res = await adminApi.upsertTeamMember({
          email: emailInput.trim(),
          name: nameInput.trim() || undefined,
          password: passwordInput || undefined,
          teamName: teamNameInput.trim(),
          permissions: selectedPerms,
          active: activeInput,
        });
        setNotice({
          text: res.createdAccount
            ? `Created new staff account for ${res.member.email} with ${selectedPerms.length} checked permissions.`
            : `Updated admin team access for ${res.member.email} (${selectedPerms.length} checks enabled).`,
          generatedPassword: res.generatedPassword,
          email: res.member.email,
        });
      }
      setModalOpen(false);
      await refreshDirectory();
    } catch (caught) {
      setNotice({
        error: true,
        text: caught instanceof Error ? caught.message : "Could not save team member.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(member: AdminTeamMemberRow) {
    setBusyMemberId(member.id);
    setNotice(null);
    try {
      await adminApi.updateTeamMember(member.id, { active: !member.adminTeamActive });
      setNotice({
        text: `${member.email} is now ${!member.adminTeamActive ? "Active" : "Suspended (all admin sessions revoked)"}.`,
      });
      await refreshDirectory();
    } catch (caught) {
      setNotice({ error: true, text: caught instanceof Error ? caught.message : "Update failed." });
    } finally {
      setBusyMemberId("");
    }
  }

  async function handleRemoveMember() {
    if (!confirmRemoveMember) return;
    setBusyMemberId(confirmRemoveMember.id);
    setNotice(null);
    try {
      await adminApi.removeTeamMember(confirmRemoveMember.id);
      setNotice({ text: `Removed admin team access for ${confirmRemoveMember.email}.` });
      setConfirmRemoveMember(null);
      await refreshDirectory();
    } catch (caught) {
      setNotice({ error: true, text: caught instanceof Error ? caught.message : "Remove failed." });
    } finally {
      setBusyMemberId("");
    }
  }

  if (loading && !data) {
    return (
      <div className="rounded-xl border border-[#eaeaea] bg-white p-10 text-center text-xs text-[#71717a]">
        Loading Admin Team Access directory…
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header & KPI Cards */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#dbeafe] bg-gradient-to-r from-[#eff6ff] via-white to-[#f8fafc] p-5 shadow-xs">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2563eb]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#1d4ed8]">
            {data?.isGlobalTeamAdmin ? "Global Admin RBAC" : "Sub-Team Access Scope"}
          </span>
          <h2 className="mt-1.5 text-lg font-extrabold tracking-tight text-[#171717]">
            Admin Team &amp; Checkbox Access Control
          </h2>
          <p className="mt-0.5 max-w-2xl text-xs text-[#52525b]">
            Grant exact section &amp; action checkboxes to teammates or department leads. Team members only see checked tabs in{" "}
            <code className="rounded bg-[#eff6ff] px-1 py-0.5 font-mono text-[11px] text-[#1d4ed8]">/admin</code>{" "}
            and must enable Authenticator 2FA to sign in.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563eb] to-[#1d4ed8] px-4 py-2.5 text-xs font-bold text-white shadow-[0_4px_14px_rgba(37,99,235,0.28)] transition hover:brightness-105"
        >
          + Add Team Member
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-[#eaeaea] bg-white p-4 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#71717a]">Total Admin Users</p>
          <p className="mt-1 text-2xl font-extrabold text-[#171717]">{stats.total}</p>
          <p className="mt-0.5 text-[11px] text-[#71717a]">Including Super Admins &amp; staff</p>
        </div>
        <div className="rounded-xl border border-[#eaeaea] bg-white p-4 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#71717a]">Active Staff Members</p>
          <p className="mt-1 text-2xl font-extrabold text-[#2563eb]">{stats.activeStaff}</p>
          <p className="mt-0.5 text-[11px] text-[#71717a]">Scoped by checked permissions</p>
        </div>
        <div className="rounded-xl border border-[#eaeaea] bg-white p-4 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#71717a]">2FA Verified Ready</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-600">{stats.mfaReady}</p>
          <p className="mt-0.5 text-[11px] text-[#71717a]">
            {stats.pending2fa > 0 ? `${stats.pending2fa} pending authenticator setup` : "All members 2FA ready"}
          </p>
        </div>
        <div className="rounded-xl border border-[#eaeaea] bg-white p-4 shadow-2xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#71717a]">Departments / Teams</p>
          <p className="mt-1 text-2xl font-extrabold text-[#171717]">{stats.teamsCount}</p>
          <p className="mt-0.5 text-[11px] text-[#71717a]">Grouped sub-teams &amp; desks</p>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          {error}
        </div>
      ) : null}

      {notice ? (
        <div
          className={`rounded-xl border px-4 py-3 text-xs ${
            notice.error
              ? "border-rose-200 bg-rose-50 font-semibold text-rose-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-900"
          }`}
        >
          <p className="font-semibold">{notice.text}</p>
          {notice.generatedPassword ? (
            <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-emerald-300 bg-white px-3 py-2 text-[11px] text-[#171717]">
              <span>
                One-time login credentials for <strong>{notice.email}</strong>:
              </span>
              <code className="rounded bg-slate-100 px-2 py-0.5 font-mono font-bold text-[#1d4ed8]">
                {notice.generatedPassword}
              </code>
              <span className="text-[#52525b]">
                (Ask them to sign in, enable Two-Factor Auth in Settings, then sign into /admin.)
              </span>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#eaeaea] bg-white p-3.5 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search team member name, email, or team…"
            className="h-9 w-72 rounded-lg border border-[#eaeaea] px-3 text-xs outline-none focus:border-[#2563eb]"
          />
          <select
            aria-label="Filter by team"
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            className="h-9 rounded-lg border border-[#eaeaea] bg-white px-3 text-xs font-semibold text-[#52525b] outline-none focus:border-[#2563eb]"
          >
            <option value="all">All Teams ({data?.members.length ?? 0})</option>
            {existingTeams.map((team) => (
              <option key={team} value={team}>
                {team}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={() => void refreshDirectory()}
          className="h-9 rounded-lg border border-[#eaeaea] bg-white px-3 text-xs font-semibold text-[#52525b] hover:bg-[#f4f4f5]"
        >
          Refresh
        </button>
      </div>

      {/* Team Directory Table */}
      <div className="overflow-hidden rounded-xl border border-[#eaeaea] bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-xs">
            <thead className="border-b border-[#eaeaea] bg-[#f8fafc] text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
              <tr>
                <th className="px-4 py-3">Member &amp; Team</th>
                <th className="px-4 py-3">Security &amp; 2FA</th>
                <th className="px-4 py-3">Checked Permissions</th>
                <th className="px-4 py-3">Last Sign-In</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f5f9]">
              {filteredMembers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-xs text-[#71717a]">
                    No team members match this filter. Click &ldquo;+ Add Team Member&rdquo; to assign checkbox access.
                  </td>
                </tr>
              ) : (
                filteredMembers.map((member) => {
                  const isSelf = currentUserId && member.id === currentUserId;
                  const busy = busyMemberId === member.id;
                  return (
                    <tr key={member.id} className="hover:bg-[#fafafa]">
                      <td className="px-4 py-3.5 align-top">
                        <div className="flex items-center gap-2">
                          <strong className="text-[13px] font-bold text-[#171717]">{member.name}</strong>
                          {member.isSuperAdmin ? (
                            <span className="rounded-full bg-[#1d4ed8] px-2 py-0.5 text-[10px] font-bold text-white">
                              Super Admin
                            </span>
                          ) : member.adminTeamActive ? (
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                              Active
                            </span>
                          ) : (
                            <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                              Suspended
                            </span>
                          )}
                          {isSelf ? (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                              You
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#71717a]">{member.email}</p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          {member.adminTeamName ? (
                            <span className="rounded-md border border-[#bfdbfe] bg-[#eff6ff] px-2 py-0.5 text-[10px] font-semibold text-[#1d4ed8]">
                              {member.adminTeamName}
                            </span>
                          ) : null}
                          {member.leader ? (
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-[#52525b]">
                              Under: {member.leader.name}
                            </span>
                          ) : null}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div className="flex flex-col gap-1">
                          <span
                            className={`inline-flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              member.twoFactorEnabled
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : "bg-amber-50 text-amber-800 border border-amber-200"
                            }`}
                          >
                            {member.twoFactorEnabled ? "✓ 2FA Ready" : "⚠ Needs 2FA Setup"}
                          </span>
                          <span className="text-[10px] text-[#71717a]">
                            {member.emailVerified ? "Email Verified" : "Email Unverified"}
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        {member.isSuperAdmin ? (
                          <span className="inline-flex rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-[#1d4ed8]">
                            Full Platform Access (All Checkboxes)
                          </span>
                        ) : (
                          <div className="flex max-w-md flex-wrap gap-1">
                            {member.adminPermissions.slice(0, 6).map((perm) => (
                              <span
                                key={perm}
                                className="rounded-md border border-[#e2e8f0] bg-[#f8fafc] px-2 py-0.5 text-[10px] font-semibold text-[#334155]"
                              >
                                {permissionLabelMap.get(perm) ?? perm}
                              </span>
                            ))}
                            {member.adminPermissions.length > 6 ? (
                              <span className="rounded-md bg-[#eff6ff] px-2 py-0.5 text-[10px] font-bold text-[#2563eb]">
                                +{member.adminPermissions.length - 6} more
                              </span>
                            ) : null}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3.5 align-top text-[11px] text-[#71717a]">
                        {formatDateTime(member.lastLoginAt)}
                      </td>

                      <td className="px-4 py-3.5 text-right align-top">
                        {member.isSuperAdmin || isSelf ? (
                          <span className="text-[11px] text-[#a1a1aa]">Protected</span>
                        ) : (
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => openEditModal(member)}
                              className="rounded-lg border border-[#bfdbfe] bg-[#eff6ff] px-2.5 py-1.5 text-[11px] font-bold text-[#1d4ed8] hover:bg-[#dbeafe] disabled:opacity-50"
                            >
                              Edit Checkboxes
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleToggleActive(member)}
                              className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold disabled:opacity-50 ${
                                member.adminTeamActive
                                  ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                                  : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              }`}
                            >
                              {member.adminTeamActive ? "Suspend" : "Activate"}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setConfirmRemoveMember(member)}
                              className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                            >
                              Remove
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Checkbox Permissions Modal */}
      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-xs sm:p-6">
          <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#eaeaea] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#eaeaea] px-5 py-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#2563eb]">
                  {editingMember ? "Modify Access Checkboxes" : "Grant Admin Team Access"}
                </span>
                <h3 className="text-base font-extrabold text-[#171717]">
                  {editingMember ? `Edit ${editingMember.name} (${editingMember.email})` : "Add Team Member & Select Checkboxes"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-[#eaeaea] px-3 py-1.5 text-xs font-bold text-[#52525b] hover:bg-[#f4f4f5]"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleSaveMember} className="flex flex-1 flex-col overflow-hidden">
              <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="grid gap-1">
                    <span className="font-bold text-[#3f3f46]">Staff Email *</span>
                    <input
                      type="email"
                      required
                      disabled={Boolean(editingMember)}
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder="staff@company.com"
                      className="h-9 rounded-lg border border-[#eaeaea] px-3 text-xs outline-none focus:border-[#2563eb] disabled:bg-slate-100"
                    />
                  </label>
                  <label className="grid gap-1">
                    <span className="font-bold text-[#3f3f46]">Full Name</span>
                    <input
                      type="text"
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      placeholder="e.g. Rohan Sharma"
                      className="h-9 rounded-lg border border-[#eaeaea] px-3 text-xs outline-none focus:border-[#2563eb]"
                    />
                  </label>
                  <label className="grid gap-1">
                    <span className="font-bold text-[#3f3f46]">Team / Department Label</span>
                    <input
                      type="text"
                      value={teamNameInput}
                      onChange={(e) => setTeamNameInput(e.target.value)}
                      placeholder="e.g. Sales Closer Team"
                      className="h-9 rounded-lg border border-[#eaeaea] px-3 text-xs outline-none focus:border-[#2563eb]"
                    />
                  </label>
                  {!editingMember ? (
                    <label className="grid gap-1">
                      <span className="font-bold text-[#3f3f46]">Initial Password (if new user)</span>
                      <input
                        type="password"
                        minLength={8}
                        value={passwordInput}
                        onChange={(e) => setPasswordInput(e.target.value)}
                        placeholder="Optional (auto-generated)"
                        className="h-9 rounded-lg border border-[#eaeaea] px-3 text-xs outline-none focus:border-[#2563eb]"
                      />
                    </label>
                  ) : (
                    <label className="flex items-center gap-2 self-end rounded-lg border border-[#eaeaea] px-3 h-9">
                      <input
                        type="checkbox"
                        checked={activeInput}
                        onChange={(e) => setActiveInput(e.target.checked)}
                        className="size-4 accent-[#2563eb]"
                      />
                      <span className="font-bold text-[#171717]">Active Admin Access</span>
                    </label>
                  )}
                </div>

                {/* Role Presets */}
                <div className="rounded-xl border border-[#dbeafe] bg-[#f8fafc] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#1d4ed8]">
                      Quick Role Presets (One-Click Checkboxes)
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => applyPreset(data?.grantablePermissions ?? [])}
                        className="text-[11px] font-bold text-[#2563eb] hover:underline"
                      >
                        Select All ({data?.grantablePermissions.length ?? 0})
                      </button>
                      <span className="text-[#cbd5e1]">|</span>
                      <button
                        type="button"
                        onClick={() => setSelectedPerms([])}
                        className="text-[11px] font-semibold text-[#71717a] hover:underline"
                      >
                        Clear All
                      </button>
                    </div>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {(data?.presets ?? []).map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyPreset(preset.permissions)}
                        title={preset.description}
                        className="rounded-lg border border-[#cbd5e1] bg-white px-3 py-1.5 text-[11px] font-bold text-[#334155] transition hover:border-[#2563eb] hover:bg-[#eff6ff] hover:text-[#1d4ed8]"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Grouped Checkboxes */}
                <div className="grid gap-4 md:grid-cols-2">
                  {groupedCatalog.map(([groupName, perms]) => (
                    <div
                      key={groupName}
                      className="rounded-xl border border-[#eaeaea] bg-white p-3.5 shadow-2xs"
                    >
                      <h4 className="mb-2.5 border-b border-[#f1f5f9] pb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#2563eb]">
                        {groupName}
                      </h4>
                      <div className="space-y-2">
                        {perms.map((perm) => {
                          const grantable = grantableSet.has(perm.key);
                          const checked = selectedPerms.includes(perm.key);
                          return (
                            <label
                              key={perm.key}
                              className={`flex items-start gap-2.5 rounded-lg border p-2 transition ${
                                !grantable
                                  ? "cursor-not-allowed border-[#f1f5f9] bg-slate-50 opacity-50"
                                  : checked
                                    ? "cursor-pointer border-[#93c5fd] bg-[#eff6ff]/70"
                                    : "cursor-pointer border-transparent hover:bg-[#fafafa]"
                              }`}
                            >
                              <input
                                type="checkbox"
                                disabled={!grantable}
                                checked={checked}
                                onChange={() => togglePermission(perm.key)}
                                className="mt-0.5 size-4 shrink-0 accent-[#2563eb]"
                              />
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-bold text-[#171717]">{perm.label}</span>
                                  <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[9px] text-slate-600">
                                    {perm.key}
                                  </code>
                                </div>
                                <p className="mt-0.5 text-[11px] leading-snug text-[#64748b]">
                                  {perm.description}
                                </p>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eaeaea] bg-[#fafafa] px-5 py-3.5">
                <span className="text-xs font-semibold text-[#52525b]">
                  Selected Checkboxes: <strong className="text-[#2563eb]">{selectedPerms.length}</strong>
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="rounded-lg border border-[#eaeaea] bg-white px-4 py-2 text-xs font-semibold text-[#52525b] hover:bg-[#f4f4f5]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving || selectedPerms.length === 0}
                    className="rounded-lg bg-[#2563eb] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#1d4ed8] disabled:opacity-50"
                  >
                    {saving
                      ? "Saving Access…"
                      : editingMember
                        ? "Update Permissions"
                        : "Save & Grant Access"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Confirm Removal Modal */}
      {confirmRemoveMember ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[#eaeaea] bg-white p-5 shadow-xl">
            <h3 className="text-base font-extrabold text-[#171717]">Remove Admin Team Access?</h3>
            <p className="mt-2 text-xs leading-relaxed text-[#52525b]">
              This will revoke all checked admin permissions and sign out active sessions for{" "}
              <strong>{confirmRemoveMember.name}</strong> ({confirmRemoveMember.email}). Their regular workspace account stays intact.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmRemoveMember(null)}
                className="rounded-lg border border-[#eaeaea] px-3.5 py-2 text-xs font-semibold text-[#52525b]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyMemberId === confirmRemoveMember.id}
                onClick={() => void handleRemoveMember()}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {busyMemberId === confirmRemoveMember.id ? "Removing…" : "Confirm Remove"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
