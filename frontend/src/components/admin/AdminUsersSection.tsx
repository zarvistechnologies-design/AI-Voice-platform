"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  adminApi,
  downloadTextFile,
  formatConverted,
  formatConvertedMinor,
  formatDateTime,
  formatMoneyMajor,
  formatShortDate,
  type AdminUserDetailResponse,
  type AdminUsersListResponse,
  type DisplayCurrency,
  type WorkspaceDiagnosticSnapshot,
} from "@/lib/adminApi";
import { AdminUserPlanOverrideCard } from "./AdminUserPlanOverrideCard";

type DetailTab = "overview" | "analytics" | "diagnostics" | "billing" | "security";

function ProofBadge({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
        ok ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-slate-100 text-slate-500 border border-slate-200"
      }`}
    >
      <span>{ok ? "✓" : "○"}</span>
      {label}
    </span>
  );
}

export function AdminUsersSection({
  isSuperAdmin = true,
  canManageLifecycle,
  canManageCredits,
  canOfflinePayment,
  canManagePlans,
  canSendEmail,
  displayCurrency,
  selectedOrgId,
  onSelectOrgId,
  onOpenEmailModal,
  onPreviewInvoice,
  onPreviewPartnerInvoice,
  onDataMutated,
}: {
  isSuperAdmin?: boolean;
  canManageLifecycle?: boolean;
  canManageCredits?: boolean;
  canOfflinePayment?: boolean;
  canManagePlans?: boolean;
  canSendEmail?: boolean;
  displayCurrency: DisplayCurrency;
  selectedOrgId: string;
  onSelectOrgId: (orgId: string) => void;
  onOpenEmailModal: (target: { orgId: string; name: string; email: string }) => void;
  onPreviewInvoice: (orgId: string, invoiceId: string, invoiceNumber: string) => void;
  onPreviewPartnerInvoice: (invoiceId: string, invoiceNumber: string) => void;
  onDataMutated?: () => void;
}) {
  const allowLifecycle = canManageLifecycle ?? isSuperAdmin;
  const allowCredits = canManageCredits ?? isSuperAdmin;
  const allowOfflinePayment = canOfflinePayment ?? isSuperAdmin;
  const allowPlans = canManagePlans ?? isSuperAdmin;
  const allowSendEmail = canSendEmail ?? isSuperAdmin;
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [listData, setListData] = useState<AdminUsersListResponse | null>(null);
  const [detail, setDetail] = useState<AdminUserDetailResponse | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>("overview");
  const [detailDays, setDetailDays] = useState<number | "all">(30);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [notice, setNotice] = useState<{ error?: boolean; text: string } | null>(null);

  // Credit form
  const [creditMode, setCreditMode] = useState<"add" | "set">("add");
  const [creditCurrency, setCreditCurrency] = useState<"INR" | "USD">("INR");
  const [creditAmount, setCreditAmount] = useState("");
  const [creditReason, setCreditReason] = useState("Admin credit assignment");
  const [busyAction, setBusyAction] = useState<"" | "credits" | "status" | "delete" | "logout" | "bulk" | "offline">("");

  // Offline Bank / UPI payment modal
  const [offlineModalOpen, setOfflineModalOpen] = useState(false);
  const [offlineAmount, setOfflineAmount] = useState("");
  const [offlineCurrency, setOfflineCurrency] = useState<"INR" | "USD">("INR");
  const [offlineTaxMode, setOfflineTaxMode] = useState<"inclusive" | "exclusive">("inclusive");
  const [offlineGstPercent, setOfflineGstPercent] = useState("18");
  const [offlineMethod, setOfflineMethod] = useState("NEFT");
  const [offlineRef, setOfflineRef] = useState("");
  const [offlineDate, setOfflineDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [offlineNote, setOfflineNote] = useState("");
  const [offlineNotify, setOfflineNotify] = useState(true);
  const [lastCreatedInvoice, setLastCreatedInvoice] = useState<{ orgId: string; invoiceId: string; invoiceNumber: string } | null>(null);

  // Bulk action selection
  const [selectedBulkIds, setSelectedBulkIds] = useState<string[]>([]);
  const [bulkActionModal, setBulkActionModal] = useState<{ status: "active" | "suspended" } | null>(null);
  const [bulkReason, setBulkReason] = useState("");

  // Read-only workspace diagnostics
  const [diagnostic, setDiagnostic] = useState<WorkspaceDiagnosticSnapshot | null>(null);
  const [loadingDiagnostic, setLoadingDiagnostic] = useState(false);

  // Suspend / Reactivate modal
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [statusReason, setStatusReason] = useState("");
  const [statusNotify, setStatusNotify] = useState(true);

  // Delete account confirmation modal
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deleteReason, setDeleteReason] = useState("");
  const [deleteStepConfirmed, setDeleteStepConfirmed] = useState(false);

  const loadList = useCallback(async () => {
    setLoadingList(true);
    try {
      const res = await adminApi.users({
        page,
        limit: 20,
        q: search,
        type: typeFilter,
        status: statusFilter,
      });
      setListData(res);
    } catch (err) {
      setNotice({ error: true, text: err instanceof Error ? err.message : "Could not load users." });
    } finally {
      setLoadingList(false);
    }
  }, [page, search, statusFilter, typeFilter]);

  const loadDetail = useCallback(async (orgId: string, daysWindow: number | "all") => {
    if (!orgId) {
      setDetail(null);
      return;
    }
    setLoadingDetail(true);
    try {
      const res = await adminApi.userDetail(orgId, daysWindow);
      setDetail(res);
      if (res.wallet?.currency === "USD" || res.wallet?.currency === "INR") {
        setCreditCurrency(res.wallet.currency);
      }
    } catch (err) {
      setNotice({ error: true, text: err instanceof Error ? err.message : "Could not load user profile." });
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadList(), 0);
    return () => window.clearTimeout(timer);
  }, [loadList]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDiagnostic(null);
      if (selectedOrgId) {
        void loadDetail(selectedOrgId, detailDays);
      } else {
        setDetail(null);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [detailDays, loadDetail, selectedOrgId]);

  async function handleAssignCredits(e: FormEvent) {
    e.preventDefault();
    if (!detail) return;
    const amountCredits = Number(creditAmount);
    if (!Number.isFinite(amountCredits) || amountCredits <= 0) {
      setNotice({ error: true, text: "Enter a valid credit amount greater than 0." });
      return;
    }
    setBusyAction("credits");
    setNotice(null);
    try {
      const res = await adminApi.assignCredits(detail.organization._id, {
        amountCredits,
        currency: creditCurrency,
        mode: creditMode,
        reason: creditReason.trim() || "Admin manual credit assignment",
      });
      setCreditAmount("");
      setNotice({
        text: `Credits updated! New balance: ${formatConverted(res.balanceAfterCredits, res.currency, displayCurrency, detail.inrPerUsd)} (Wallet: ${formatMoneyMajor(res.balanceAfterCredits, res.currency)}).`,
      });
      await Promise.all([loadDetail(detail.organization._id, detailDays), loadList()]);
      onDataMutated?.();
    } catch (err) {
      setNotice({ error: true, text: err instanceof Error ? err.message : "Could not assign credits." });
    } finally {
      setBusyAction("");
    }
  }

  async function handleToggleStatus(e: FormEvent) {
    e.preventDefault();
    if (!detail) return;
    const nextStatus = detail.organization.lifecycleStatus === "suspended" ? "active" : "suspended";
    if (statusReason.trim().length < 4) {
      setNotice({ error: true, text: "Please enter a reason (at least 4 characters)." });
      return;
    }
    setBusyAction("status");
    setNotice(null);
    try {
      const res = await adminApi.updateUserStatus(detail.organization._id, {
        status: nextStatus,
        reason: statusReason.trim(),
        notifyUser: statusNotify,
      });
      setStatusModalOpen(false);
      setStatusReason("");
      setNotice({
        text: `Account ${res.organization.name} is now ${res.organization.lifecycleStatus}.${
          res.emailStatus ? ` Notification email: ${res.emailStatus}.` : ""
        }`,
      });
      await Promise.all([loadDetail(detail.organization._id, detailDays), loadList()]);
      onDataMutated?.();
    } catch (err) {
      setNotice({ error: true, text: err instanceof Error ? err.message : "Could not update account status." });
    } finally {
      setBusyAction("");
    }
  }

  async function handleDeleteAccount(e: FormEvent) {
    e.preventDefault();
    if (!detail) return;
    if (!deleteStepConfirmed) {
      setNotice({ error: true, text: "Please check the confirmation box before deleting this account." });
      return;
    }
    if (deleteReason.trim().length < 4) {
      setNotice({ error: true, text: "Please enter a deletion reason (at least 4 characters)." });
      return;
    }
    setBusyAction("delete");
    setNotice(null);
    try {
      const res = await adminApi.deleteUser(detail.organization._id, {
        confirmation: deleteConfirmation.trim(),
        reason: deleteReason.trim(),
      });
      setDeleteModalOpen(false);
      setDeleteConfirmation("");
      setDeleteReason("");
      setDeleteStepConfirmed(false);
      onSelectOrgId("");
      setDetail(null);
      setNotice({
        text: `Account "${res.name}" permanently deleted${res.ownerUserDeleted ? " (owner login also removed)" : ""}.`,
      });
      await loadList();
      onDataMutated?.();
    } catch (err) {
      setNotice({ error: true, text: err instanceof Error ? err.message : "Could not delete account." });
    } finally {
      setBusyAction("");
    }
  }

  async function handleForceLogout() {
    if (!detail) return;
    setBusyAction("logout");
    setNotice(null);
    try {
      const res = await adminApi.forceLogout(detail.organization._id);
      setNotice({ text: `Revoked ${res.revokedCount} active session(s) for ${detail.organization.name}.` });
      await loadDetail(detail.organization._id, detailDays);
    } catch (err) {
      setNotice({ error: true, text: err instanceof Error ? err.message : "Could not revoke sessions." });
    } finally {
      setBusyAction("");
    }
  }

  async function handleBulkStatus(e: FormEvent) {
    e.preventDefault();
    if (!bulkActionModal || !selectedBulkIds.length) return;
    if (bulkReason.trim().length < 4) {
      setNotice({ error: true, text: "Enter an audit reason (at least 4 characters)." });
      return;
    }
    setBusyAction("bulk");
    setNotice(null);
    try {
      const res = await adminApi.bulkUpdateStatus({
        orgIds: selectedBulkIds,
        status: bulkActionModal.status,
        reason: bulkReason.trim(),
      });
      setNotice({ text: `Updated ${res.updatedCount} account(s) to ${bulkActionModal.status}.` });
      setBulkActionModal(null);
      setBulkReason("");
      setSelectedBulkIds([]);
      await loadList();
      if (selectedOrgId) await loadDetail(selectedOrgId, detailDays);
    } catch (err) {
      setNotice({ error: true, text: err instanceof Error ? err.message : "Bulk update failed." });
    } finally {
      setBusyAction("");
    }
  }

  async function openDiagnosticsTab() {
    setDetailTab("diagnostics");
    if (!detail || diagnostic?.organization._id === detail.organization._id) return;
    setLoadingDiagnostic(true);
    try {
      const snap = await adminApi.workspaceSnapshot(detail.organization._id);
      setDiagnostic(snap);
    } catch (err) {
      setNotice({ error: true, text: err instanceof Error ? err.message : "Could not load workspace diagnostics." });
    } finally {
      setLoadingDiagnostic(false);
    }
  }

  async function handleRecordOfflinePayment(e: FormEvent) {
    e.preventDefault();
    if (!detail) return;
    const amount = Number(offlineAmount);
    const gstRatePercent = Number(offlineGstPercent);
    if (!Number.isFinite(amount) || amount < 1) {
      setNotice({ error: true, text: "Enter a valid payment amount (at least 1)." });
      return;
    }
    if (!Number.isFinite(gstRatePercent) || gstRatePercent < 0 || gstRatePercent > 28) {
      setNotice({ error: true, text: "GST rate must be between 0% and 28%." });
      return;
    }
    if (offlineRef.trim().length < 3) {
      setNotice({ error: true, text: "Enter the UTR / UPI / Bank reference number (at least 3 characters)." });
      return;
    }
    setBusyAction("offline");
    setNotice(null);
    try {
      const res = await adminApi.recordOfflinePayment(detail.organization._id, {
        amount,
        currency: offlineCurrency,
        taxMode: offlineTaxMode,
        gstRatePercent,
        paymentMethod: offlineMethod,
        referenceNumber: offlineRef.trim(),
        paymentDate: offlineDate || undefined,
        note: offlineNote.trim(),
        notifyUser: offlineNotify,
      });
      setOfflineModalOpen(false);
      setOfflineAmount("");
      setOfflineRef("");
      setOfflineNote("");
      setLastCreatedInvoice({
        orgId: detail.organization._id,
        invoiceId: res.invoice._id,
        invoiceNumber: res.invoice.invoiceNumber,
      });
      setNotice({
        text: `Recorded ${offlineMethod} payment & generated GST Tax Invoice ${res.invoice.invoiceNumber}. New balance: ${formatConverted(res.balanceAfterCredits, res.walletCurrency, displayCurrency, detail.inrPerUsd)}.`,
      });
      await Promise.all([loadDetail(detail.organization._id, detailDays), loadList()]);
      onDataMutated?.();
    } catch (err) {
      setNotice({ error: true, text: err instanceof Error ? err.message : "Could not record offline payment." });
    } finally {
      setBusyAction("");
    }
  }

  async function handleDownloadInvoice(orgId: string, invoiceId: string, invoiceNumber: string) {
    try {
      const html = await adminApi.fetchInvoiceHtml(orgId, invoiceId);
      const safeName = (invoiceNumber || invoiceId).replace(/[^a-zA-Z0-9._-]/g, "-");
      downloadTextFile(html, `${safeName}.html`, "text/html;charset=utf-8");
    } catch (err) {
      setNotice({ error: true, text: err instanceof Error ? err.message : "Could not download invoice." });
    }
  }

  return (
    <div className="grid gap-5">
      {listData ? (
        <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {[
            ["Total Accounts", listData.summary.total, "all"],
            ["Active", listData.summary.active, "active"],
            ["Suspended", listData.summary.suspended, "suspended"],
            ["Direct Users", listData.summary.direct, "type:direct"],
            ["WL Partners", listData.summary.wlPartners, "type:wl_partner"],
            ["WL End-Users", listData.summary.wlCustomers, "type:wl_customer"],
          ].map(([label, val, filterKey]) => (
            <button
              key={String(label)}
              type="button"
              onClick={() => {
                setPage(1);
                if (filterKey === "all") {
                  setTypeFilter("all");
                  setStatusFilter("all");
                } else if (filterKey === "active" || filterKey === "suspended") {
                  setStatusFilter(filterKey);
                } else if (String(filterKey).startsWith("type:")) {
                  setTypeFilter(String(filterKey).slice(5));
                }
              }}
              className="rounded-xl border border-[#eaeaea] bg-white p-3.5 text-left shadow-xs transition hover:border-[#2563eb]"
            >
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#71717a]">{label}</span>
              <strong className="mt-1 block text-xl font-extrabold text-[#171717]">{val}</strong>
            </button>
          ))}
        </div>
      ) : null}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setSearch(query.trim());
        }}
        className="grid gap-3 rounded-xl border border-[#eaeaea] bg-white p-4 shadow-xs md:grid-cols-[minmax(0,1fr)_170px_150px_auto]"
      >
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search user name, email, workspace, GSTIN, phone, or referral code"
          className="h-10 rounded-lg border border-[#eaeaea] px-3 text-xs text-[#171717] outline-none focus:border-[#2563eb]"
        />
        <select
          aria-label="Filter by account type"
          value={typeFilter}
          onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}
          className="h-10 rounded-lg border border-[#eaeaea] bg-white px-3 text-xs font-semibold text-[#52525b]"
        >
          <option value="all">All Account Types</option>
          <option value="direct">Direct Customers</option>
          <option value="wl_partner">White-Label Partners</option>
          <option value="wl_customer">White-Label End-Users</option>
        </select>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          className="h-10 rounded-lg border border-[#eaeaea] bg-white px-3 text-xs font-semibold text-[#52525b]"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
          <option value="archived">Archived</option>
        </select>
        <button
          type="submit"
          className="h-10 rounded-lg bg-[#2563eb] px-5 text-xs font-bold text-white transition hover:bg-[#1d4ed8]"
        >
          Search
        </button>
      </form>

      {notice ? (
        <div
          className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border px-4 py-3 text-xs font-semibold ${
            notice.error
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <span>{notice.text}</span>
          <div className="flex items-center gap-3">
            {lastCreatedInvoice && !notice.error ? (
              <button
                type="button"
                onClick={() =>
                  onPreviewInvoice(
                    lastCreatedInvoice.orgId,
                    lastCreatedInvoice.invoiceId,
                    lastCreatedInvoice.invoiceNumber,
                  )
                }
                className="rounded-md bg-[#2563eb] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#1d4ed8]"
              >
                View GST Invoice ({lastCreatedInvoice.invoiceNumber})
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => {
                setNotice(null);
                setLastCreatedInvoice(null);
              }}
              className="opacity-65 hover:opacity-100"
            >
              ✕
            </button>
          </div>
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(330px,0.9fr)_minmax(0,1.35fr)]">
        {/* Left: Users List */}
        <section className="flex h-fit flex-col overflow-hidden rounded-xl border border-[#eaeaea] bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-[#eaeaea] px-4 py-3.5">
            <div>
              <h2 className="text-sm font-bold text-[#171717]">Users &amp; Workspaces</h2>
              <p className="text-[11px] text-[#71717a]">{listData?.total ?? 0} total matching accounts</p>
            </div>
            {allowLifecycle && selectedBulkIds.length > 0 ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => { setBulkReason(""); setBulkActionModal({ status: "suspended" }); }}
                  className="rounded bg-rose-600 px-2 py-1 text-[10px] font-bold text-white"
                >
                  Suspend ({selectedBulkIds.length})
                </button>
                <button
                  type="button"
                  onClick={() => { setBulkReason(""); setBulkActionModal({ status: "active" }); }}
                  className="rounded bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white"
                >
                  Activate
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedBulkIds([])}
                  className="rounded border border-[#eaeaea] px-2 py-1 text-[10px] font-semibold text-[#52525b]"
                >
                  Clear
                </button>
              </div>
            ) : null}
          </div>
          <div className="max-h-[760px] divide-y divide-[#f4f4f5] overflow-y-auto">
            {loadingList && !listData ? (
              <p className="p-8 text-center text-xs text-[#71717a]">Loading users…</p>
            ) : listData?.users.length ? (
              listData.users.map((u) => {
                const selected = selectedOrgId === u._id;
                const bulkChecked = selectedBulkIds.includes(u._id);
                const isSuspended = u.lifecycleStatus === "suspended";
                return (
                  <div
                    key={u._id}
                    className={`flex items-start gap-2.5 p-4 transition ${
                      selected ? "bg-[#eff6ff] ring-1 ring-inset ring-[#93c5fd]" : "hover:bg-[#fafafa]"
                    }`}
                  >
                    {allowLifecycle ? (
                      <input
                        type="checkbox"
                        aria-label={`Select ${u.name}`}
                        checked={bulkChecked}
                        onChange={(e) => {
                          setSelectedBulkIds((prev) =>
                            e.target.checked ? [...prev, u._id] : prev.filter((id) => id !== u._id),
                          );
                        }}
                        className="mt-1 size-4 shrink-0 accent-[#2563eb]"
                      />
                    ) : null}
                    <button
                      type="button"
                      onClick={() => {
                        onSelectOrgId(u._id);
                        setDetailTab("overview");
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <strong className="block truncate text-sm font-bold text-[#171717]">{u.name}</strong>
                          <span className="block truncate text-xs text-[#71717a]">
                            {u.owner?.name ? `${u.owner.name} · ` : ""}
                            {u.owner?.email || u.slug}
                          </span>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            isSuspended
                              ? "bg-rose-100 text-rose-700"
                              : "bg-emerald-100 text-emerald-700"
                          }`}
                        >
                          {u.lifecycleStatus}
                        </span>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-[#eff6ff] px-2 py-0.5 text-[10px] font-bold uppercase text-[#2563eb]">
                          {u.accountType === "wl_partner"
                            ? "WL Partner"
                            : u.accountType === "wl_customer"
                              ? "WL User"
                              : "Direct"}
                        </span>
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                          {u.wallet ? formatConverted(u.wallet.balanceCredits, u.wallet.currency, displayCurrency, listData?.inrPerUsd) : formatMoneyMajor(0, displayCurrency)}
                        </span>
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                          {u.metrics.totalCalls} calls · {u.metrics.totalMinutes}m
                        </span>
                        {u.proofs.hasGstin ? (
                          <span className="rounded bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                            GSTIN
                          </span>
                        ) : null}
                      </div>
                    </button>
                  </div>
                );
              })
            ) : (
              <p className="p-8 text-center text-xs text-[#71717a]">No matching user accounts.</p>
            )}
          </div>
          {listData && listData.total > listData.limit ? (
            <div className="flex items-center justify-between border-t border-[#eaeaea] px-4 py-3 text-xs">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="font-semibold text-[#2563eb] disabled:text-slate-300"
              >
                ← Prev
              </button>
              <span className="text-[#71717a]">
                Page {page} of {Math.ceil(listData.total / listData.limit)}
              </span>
              <button
                type="button"
                disabled={page * listData.limit >= listData.total}
                onClick={() => setPage((p) => p + 1)}
                className="font-semibold text-[#2563eb] disabled:text-slate-300"
              >
                Next →
              </button>
            </div>
          ) : null}
        </section>

        {/* Right: Complete Per-User ERP Inspector */}
        <section className="rounded-xl border border-[#eaeaea] bg-white shadow-xs">
          {loadingDetail && !detail ? (
            <div className="grid min-h-[520px] place-items-center text-xs font-semibold text-[#71717a]">
              Loading complete user analytics and records…
            </div>
          ) : detail ? (
            <div>
              {/* Header Bar */}
              <div className="border-b border-[#eaeaea] p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-xl font-extrabold text-[#171717]">{detail.organization.name}</h2>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          detail.organization.lifecycleStatus === "suspended"
                            ? "bg-rose-100 text-rose-700"
                            : "bg-emerald-100 text-emerald-700"
                        }`}
                      >
                        {detail.organization.lifecycleStatus}
                      </span>
                      <span className="rounded-full bg-[#eff6ff] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#2563eb]">
                        {detail.whiteLabelContext
                          ? `White-Label ${detail.whiteLabelContext.role}`
                          : "Direct Customer"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#71717a]">
                      Owner: <strong className="text-[#171717]">{detail.owner?.name}</strong> ({detail.owner?.email}) · Joined {formatShortDate(detail.organization.createdAt)}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      <ProofBadge ok={Boolean(detail.owner?.emailVerified)} label="Email Verified" />
                      <ProofBadge ok={Boolean(detail.owner?.twoFactorEnabled)} label="2FA Enabled" />
                      <ProofBadge ok={Boolean(detail.organization.billingProfile?.gstin)} label="GSTIN Added" />
                      <ProofBadge ok={Boolean(detail.organization.billingProfile?.address)} label="Billing Address" />
                      <ProofBadge ok={Boolean(detail.owner?.termsAcceptedAt)} label="Terms Accepted" />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {allowSendEmail && detail.owner?.email ? (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenEmailModal({
                            orgId: detail.organization._id,
                            name: detail.owner?.name || detail.organization.name,
                            email: detail.owner!.email,
                          })
                        }
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#eaeaea] bg-white px-3 text-xs font-bold text-[#2563eb] hover:bg-[#f4f4f5]"
                      >
                        Send Email
                      </button>
                    ) : null}
                    {allowLifecycle ? (
                      <>
                        <button
                          type="button"
                          disabled={busyAction === "logout"}
                          onClick={() => void handleForceLogout()}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#eaeaea] bg-white px-3 text-xs font-semibold text-[#475569] hover:bg-[#f4f4f5] disabled:opacity-50"
                        >
                          {busyAction === "logout" ? "Revoking…" : "Force Logout"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setStatusReason("");
                            setStatusModalOpen(true);
                          }}
                          className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold text-white transition ${
                            detail.organization.lifecycleStatus === "suspended"
                              ? "bg-emerald-600 hover:bg-emerald-700"
                              : "bg-rose-600 hover:bg-rose-700"
                          }`}
                        >
                          {detail.organization.lifecycleStatus === "suspended"
                            ? "Reactivate Account"
                            : "Suspend Account"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteConfirmation("");
                            setDeleteReason("");
                            setDeleteStepConfirmed(false);
                            setDeleteModalOpen(true);
                          }}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-700 transition hover:bg-rose-100"
                        >
                          Delete Account
                        </button>
                      </>
                    ) : !allowOfflinePayment && !allowCredits && !allowPlans ? (
                      <span className="rounded-full bg-[#eef3f1] px-3 py-1 text-[11px] font-semibold text-[#52525b]">
                        Read-only view
                      </span>
                    ) : null}
                  </div>
                </div>

                {/* Quick Credit Assignment / Offline Payment Bar */}
                {allowCredits || allowOfflinePayment ? (
                <form
                  onSubmit={handleAssignCredits}
                  className="mt-4 rounded-xl border border-[#eaeaea] bg-[#fafafa] p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#52525b]">
                      Wallet Balance:{" "}
                      <strong className="text-sm font-extrabold text-[#171717]">
                        {formatConverted(detail.wallet?.balanceCredits ?? 0, detail.wallet?.currency ?? "INR", displayCurrency, detail.inrPerUsd)}
                      </strong>
                      <span className="ml-2 text-[11px] text-[#71717a]">
                        (Lifetime loaded: {formatConverted(detail.wallet?.lifetimePurchasedCredits ?? 0, detail.wallet?.currency ?? "INR", displayCurrency, detail.inrPerUsd)})
                      </span>
                    </span>
                    {!detail.organization.whiteLabelAccountId && allowOfflinePayment ? (
                      <button
                        type="button"
                        onClick={() => {
                          setOfflineAmount("");
                          setOfflineRef("");
                          setOfflineNote("");
                          setOfflineModalOpen(true);
                        }}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#2563eb] px-3 text-[11px] font-bold text-white shadow-xs transition hover:bg-[#1d4ed8]"
                      >
                        + Record Bank / UPI Payment (Auto GST Invoice)
                      </button>
                    ) : detail.organization.whiteLabelAccountId ? (
                      <span className="rounded-md bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600">
                        White-label customer billing managed by partner
                      </span>
                    ) : null}
                  </div>
                  {allowCredits ? (
                  <div className="mt-2.5 grid gap-2 sm:grid-cols-[110px_95px_120px_1fr_auto]">
                    <select
                      aria-label="Credit mode"
                      value={creditMode}
                      onChange={(e) => setCreditMode(e.target.value as "add" | "set")}
                      className="h-9 rounded-lg border border-[#eaeaea] bg-white px-2 text-xs font-semibold"
                    >
                      <option value="add">Add Credits</option>
                      <option value="set">Set Exact</option>
                    </select>
                    <select
                      aria-label="Credit currency"
                      value={creditCurrency}
                      onChange={(e) => setCreditCurrency(e.target.value as "INR" | "USD")}
                      className="h-9 rounded-lg border border-[#eaeaea] bg-white px-2 text-xs font-semibold"
                    >
                      <option value="INR">INR (₹)</option>
                      <option value="USD">USD ($)</option>
                    </select>
                    <input
                      aria-label="Credit amount"
                      type="number"
                      min="0.01"
                      step="0.01"
                      placeholder="Amount"
                      value={creditAmount}
                      onChange={(e) => setCreditAmount(e.target.value)}
                      className="h-9 rounded-lg border border-[#eaeaea] bg-white px-3 text-xs"
                    />
                    <input
                      aria-label="Credit reason"
                      type="text"
                      placeholder="Audit reason"
                      value={creditReason}
                      onChange={(e) => setCreditReason(e.target.value)}
                      className="h-9 rounded-lg border border-[#eaeaea] bg-white px-3 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={busyAction === "credits"}
                      className="h-9 rounded-lg bg-[#2563eb] px-4 text-xs font-bold text-white hover:bg-[#1d4ed8] disabled:opacity-50"
                    >
                      {busyAction === "credits" ? "Saving…" : creditMode === "add" ? "Add Credits" : "Set Balance"}
                    </button>
                  </div>
                  ) : null}
                </form>
                ) : null}

                {/* Sub-tabs */}
                <nav className="mt-4 flex gap-5 overflow-x-auto border-t border-[#eaeaea] pt-3">
                  {([
                    ["overview", "Profile & Info"],
                    ["analytics", "Per-User Analytics"],
                    ["diagnostics", "Workspace Diagnostics"],
                    ["billing", `Invoices (${detail.invoices.length + detail.wlCustomerInvoices.length}) & Ledger`],
                    ["security", `Team, Emails & Audit`],
                  ] as const).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        if (key === "diagnostics") {
                          void openDiagnosticsTab();
                        } else {
                          setDetailTab(key);
                        }
                      }}
                      className={`border-b-2 pb-2 text-xs font-bold whitespace-nowrap transition ${
                        detailTab === key
                          ? "border-[#2563eb] text-[#2563eb]"
                          : "border-transparent text-[#71717a] hover:text-[#171717]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </nav>
              </div>

              {/* Sub-tab Body */}
              <div className="p-5">
                {detailTab === "overview" ? (
                  <div className="grid gap-5">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="rounded-xl border border-[#eaeaea] bg-[#fafafa] p-4 text-xs">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-[#2563eb]">
                          User &amp; Identity Info
                        </h3>
                        <dl className="mt-3 grid gap-2">
                          {[
                            ["Full Name", detail.owner?.name || "—"],
                            ["Email", detail.owner?.email || "—"],
                            ["Last Login", formatDateTime(detail.owner?.lastLoginAt)],
                            ["Last Login IP", detail.owner?.lastLoginIp || "—"],
                            ["Active Sessions", String(detail.activeSessions.length)],
                            ["Plan", detail.organization.plan || "free"],
                            ["Source", detail.organization.provisioningSource || "self_serve"],
                            ["Referral Code", detail.organization.referralCode || "—"],
                          ].map(([k, v]) => (
                            <div key={k} className="flex justify-between gap-4 border-b border-[#f4f4f5] pb-1.5 last:border-0">
                              <dt className="text-[#71717a]">{k}</dt>
                              <dd className="text-right font-semibold text-[#171717]">{v}</dd>
                            </div>
                          ))}
                        </dl>
                      </div>

                      <div className="rounded-xl border border-[#eaeaea] bg-[#fafafa] p-4 text-xs">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-[#2563eb]">
                          Billing &amp; GST Profile
                        </h3>
                        <dl className="mt-3 grid gap-2">
                          {[
                            ["Workspace Slug", detail.organization.slug],
                            ["GSTIN", detail.organization.billingProfile?.gstin || "Not provided"],
                            ["Business Phone", detail.organization.billingProfile?.phone || "Not provided"],
                            ["State", detail.organization.billingProfile?.state || "—"],
                            ["Country", detail.organization.billingProfile?.country || "—"],
                            ["Postal Code", detail.organization.billingProfile?.postalCode || "—"],
                            [
                              "Address",
                              detail.organization.billingProfile?.address || "No billing address saved",
                            ],
                          ].map(([k, v]) => (
                            <div key={k} className="flex justify-between gap-4 border-b border-[#f4f4f5] pb-1.5 last:border-0">
                              <dt className="text-[#71717a]">{k}</dt>
                              <dd className="max-w-[230px] text-right font-semibold text-[#171717]">{v}</dd>
                            </div>
                          ))}
                        </dl>
                      </div>
                    </div>

                    {detail.whiteLabelContext ? (
                      <div className="rounded-xl border border-[#bfdbfe] bg-[#eff6ff] p-4 text-xs">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-[#2563eb]">
                          White-Label {detail.whiteLabelContext.role === "partner" ? "Partner" : "Customer"} Details
                        </h3>
                        <div className="mt-2 grid gap-3 sm:grid-cols-3">
                          <div>
                            <span className="text-[#71717a]">Brands</span>
                            <strong className="mt-0.5 block text-sm text-[#171717]">
                              {detail.whiteLabelContext.brands.length} ({detail.whiteLabelContext.brands.filter((b) => b.status === "published").length} published)
                            </strong>
                          </div>
                          <div>
                            <span className="text-[#71717a]">Verified Domains</span>
                            <strong className="mt-0.5 block text-sm text-[#171717]">
                              {detail.whiteLabelContext.domains.filter((d) => d.status === "active").length} / {detail.whiteLabelContext.domains.length}
                            </strong>
                          </div>
                          {detail.whiteLabelContext.role === "partner" ? (
                            <div>
                              <span className="text-[#71717a]">End-Users Managed</span>
                              <strong className="mt-0.5 block text-sm text-[#171717]">
                                {detail.whiteLabelContext.wlCustomerCount} workspaces
                              </strong>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    ) : null}

                    {!detail.organization.whiteLabelAccountId ? (
                      <AdminUserPlanOverrideCard
                        key={`${detail.organization._id}:${detail.organization.updatedAt ?? ""}`}
                        detail={detail}
                        isSuperAdmin={allowPlans}
                        onSaved={() => void loadDetail(detail.organization._id, detailDays)}
                      />
                    ) : null}

                    {/* Quick Resource Counts */}
                    <div className="grid gap-3 sm:grid-cols-4">
                      {[
                        ["Voice Agents", detail.analytics.resources.agentsCount],
                        ["Phone Numbers", detail.analytics.resources.phoneNumbersCount],
                        ["Campaigns", detail.analytics.resources.campaignsCount],
                        ["Automations", detail.analytics.resources.automationsCount],
                        ["Knowledge Docs", detail.analytics.resources.knowledgeCount],
                        ["WhatsApp Chats", detail.analytics.resources.whatsappConversationsCount],
                        ["API Keys", detail.analytics.resources.apiKeysCount],
                        ["Team Members", detail.members.length],
                      ].map(([label, val]) => (
                        <div key={String(label)} className="rounded-lg border border-[#eaeaea] bg-white p-3">
                          <span className="text-[11px] font-semibold text-[#71717a]">{label}</span>
                          <strong className="mt-1 block text-lg font-extrabold text-[#171717]">{val}</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {detailTab === "analytics" ? (
                  <div className="grid gap-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-bold text-[#171717]">Per-User Usage Analytics</h3>
                        <p className="text-xs text-[#71717a]">Calls, duration, AI token usage, and agent activity for this account</p>
                      </div>
                      <div className="flex gap-1 rounded-lg border border-[#eaeaea] bg-[#fafafa] p-1">
                        {([7, 30, 90, "all"] as const).map((d) => (
                          <button
                            key={String(d)}
                            type="button"
                            onClick={() => setDetailDays(d)}
                            className={`rounded px-2.5 py-1 text-xs font-semibold ${
                              detailDays === d ? "bg-[#2563eb] text-white" : "text-[#52525b]"
                            }`}
                          >
                            {d === "all" ? "All" : `${d}d`}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      {[
                        ["Total Calls", detail.analytics.summary.totalCalls, `${detail.analytics.summary.completedCalls} completed · ${detail.analytics.summary.failedCalls} failed`],
                        ["Total Talk Time", `${detail.analytics.summary.totalDurationMinutes} min`, `Avg ${detail.analytics.summary.avgDurationSeconds}s / call`],
                        ["Avg Latency", `${detail.analytics.summary.avgLatencyMs} ms`, `${detail.analytics.summary.llmTokens.toLocaleString()} LLM tokens`],
                        ["Usage Cost", formatConverted(detail.analytics.summary.totalCost, detail.analytics.summary.costCurrency || "USD", displayCurrency, detail.inrPerUsd), `${detail.analytics.summary.sttSeconds}s STT · ${detail.analytics.summary.ttsCharacters} TTS chars`],
                      ].map(([label, val, sub]) => (
                        <div key={String(label)} className="rounded-xl border border-[#eaeaea] bg-[#fafafa] p-3.5">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-[#71717a]">{label}</span>
                          <strong className="mt-1 block text-xl font-extrabold text-[#171717]">{val}</strong>
                          <span className="mt-0.5 block text-[11px] text-[#71717a]">{sub}</span>
                        </div>
                      ))}
                    </div>

                    <div className="rounded-xl border border-[#eaeaea] p-4">
                      <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-[#71717a]">
                        Daily Calls &amp; Minutes
                      </h4>
                      {detail.analytics.dailySeries.length ? (
                        <div className="h-[220px] w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={detail.analytics.dailySeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" />
                              <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#71717a" }} />
                              <YAxis tick={{ fontSize: 10, fill: "#71717a" }} />
                              <Tooltip />
                              <Area type="monotone" dataKey="calls" name="Calls" stroke="#2563eb" fill="#2563eb" fillOpacity={0.18} isAnimationActive={false} />
                              <Area type="monotone" dataKey="durationMinutes" name="Minutes" stroke="#2563eb" fill="#2563eb" fillOpacity={0.12} isAnimationActive={false} />
                            </AreaChart>
                          </ResponsiveContainer>
                        </div>
                      ) : (
                        <div className="grid h-[160px] place-items-center text-xs text-[#71717a]">
                          No calls in this date range.
                        </div>
                      )}
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="rounded-xl border border-[#eaeaea] p-4">
                        <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#71717a]">
                          Voice Agents ({detail.analytics.resources.agentsCount})
                        </h4>
                        <div className="max-h-48 divide-y divide-[#f4f4f5] overflow-y-auto text-xs">
                          {detail.analytics.resources.agents.map((a) => (
                            <div key={a._id} className="flex items-center justify-between py-2">
                              <div>
                                <strong className="block text-[#171717]">{a.name}</strong>
                                <span className="text-[11px] text-[#71717a]">{a.providerModel}</span>
                              </div>
                              <span className="rounded-full bg-[#eff6ff] px-2 py-0.5 text-[10px] font-bold text-[#2563eb]">
                                {a.status}
                              </span>
                            </div>
                          ))}
                          {!detail.analytics.resources.agents.length ? (
                            <p className="py-4 text-[#71717a]">No agents created yet.</p>
                          ) : null}
                        </div>
                      </div>

                      <div className="rounded-xl border border-[#eaeaea] p-4">
                        <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#71717a]">
                          Phone Numbers ({detail.analytics.resources.phoneNumbersCount})
                        </h4>
                        <div className="max-h-48 divide-y divide-[#f4f4f5] overflow-y-auto text-xs">
                          {detail.analytics.resources.phoneNumbers.map((p) => (
                            <div key={p._id} className="flex items-center justify-between py-2">
                              <div>
                                <strong className="block font-mono text-[#171717]">{p.number}</strong>
                                <span className="text-[11px] text-[#71717a]">{p.label} · {p.provider}</span>
                              </div>
                              <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                                {p.direction}
                              </span>
                            </div>
                          ))}
                          {!detail.analytics.resources.phoneNumbers.length ? (
                            <p className="py-4 text-[#71717a]">No phone numbers provisioned.</p>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : null}

                {detailTab === "billing" ? (
                  <div className="grid gap-5">
                    <div>
                      <h3 className="text-sm font-bold text-[#171717]">
                        Tax Invoices (Exact User View for GST)
                      </h3>
                      <div className="mt-2 divide-y divide-[#f4f4f5] rounded-xl border border-[#eaeaea]">
                        {detail.invoices.map((inv) => (
                          <div key={inv._id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
                            <div>
                              <strong className="block text-sm text-[#171717]">
                                {inv.invoiceNumber || inv._id}
                              </strong>
                              <span className="text-[#71717a]">
                                {formatDateTime(inv.createdAt)} · {inv.status} ·{" "}
                                {formatConvertedMinor(inv.amountPaid || inv.amountDue, inv.currency?.toUpperCase() || "INR", displayCurrency, detail.inrPerUsd)}
                                {inv.customerGstin ? ` · GSTIN: ${inv.customerGstin}` : ""}
                              </span>
                            </div>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  onPreviewInvoice(detail.organization._id, inv._id, inv.invoiceNumber || inv._id)
                                }
                                className="rounded-md bg-[#eff6ff] px-3 py-1.5 font-bold text-[#2563eb] hover:bg-[#dbeafe]"
                              >
                                View / Print PDF
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleDownloadInvoice(detail.organization._id, inv._id, inv.invoiceNumber || inv._id)
                                }
                                className="rounded-md border border-[#eaeaea] px-3 py-1.5 font-semibold text-[#52525b] hover:bg-[#f4f4f5]"
                              >
                                Download
                              </button>
                            </div>
                          </div>
                        ))}
                        {!detail.invoices.length ? (
                          <p className="p-4 text-xs text-[#71717a]">No direct tax invoices yet.</p>
                        ) : null}
                      </div>
                    </div>

                    {detail.whiteLabelContext?.partnerInvoices.length ? (
                      <div>
                        <h3 className="text-sm font-bold text-[#171717]">White-Label Partner Invoices</h3>
                        <div className="mt-2 divide-y divide-[#f4f4f5] rounded-xl border border-[#eaeaea]">
                          {detail.whiteLabelContext.partnerInvoices.map((inv) => (
                            <div key={inv._id} className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
                              <div>
                                <strong className="block text-[#171717]">{inv.invoiceNumber}</strong>
                                <span className="text-[#71717a]">
                                  {formatDateTime(inv.createdAt)} · {inv.status} · {formatConvertedMinor(inv.totalMinor, inv.currency, displayCurrency, detail.inrPerUsd)}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => onPreviewPartnerInvoice(inv._id, inv.invoiceNumber)}
                                className="rounded-md bg-[#eff6ff] px-3 py-1.5 font-bold text-[#2563eb]"
                              >
                                View Tax Invoice
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}

                    <div>
                      <h3 className="text-sm font-bold text-[#171717]">Credit &amp; Payment Ledger</h3>
                      <div className="mt-2 max-h-72 divide-y divide-[#f4f4f5] overflow-y-auto rounded-xl border border-[#eaeaea]">
                        {detail.transactions.map((tx) => (
                          <div key={tx._id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                            <div className="min-w-0">
                              <strong className="block truncate text-[#171717]">{tx.description || tx.category}</strong>
                              <span className="text-[11px] text-[#71717a]">
                                {formatDateTime(tx.createdAt)} · {tx.category}
                                {tx.razorpayPaymentId ? ` · ${tx.razorpayPaymentId}` : ""}
                              </span>
                            </div>
                            <div className="shrink-0 text-right">
                              <strong className={tx.amountCredits >= 0 ? "text-emerald-700" : "text-slate-800"}>
                                {tx.amountCredits >= 0 ? "+" : ""}
                                {formatConverted(tx.amountCredits, tx.currency, displayCurrency, detail.inrPerUsd)}
                              </strong>
                              <span className="block text-[10px] text-[#71717a]">
                                Bal: {formatConverted(tx.balanceAfterCredits, tx.currency, displayCurrency, detail.inrPerUsd)}
                              </span>
                            </div>
                          </div>
                        ))}
                        {!detail.transactions.length ? (
                          <p className="p-4 text-xs text-[#71717a]">No credit transactions yet.</p>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ) : null}

                {detailTab === "diagnostics" ? (
                  <div className="grid gap-5">
                    <div className="rounded-xl border border-[#bfdbfe] bg-[#eff6ff] px-4 py-3 text-xs text-[#1d4ed8]">
                      <strong>Read-Only Workspace Inspection:</strong> Safe diagnostic snapshot of calls, campaigns, automations, webhooks, and API keys without impersonating user credentials.
                    </div>
                    {loadingDiagnostic ? (
                      <p className="py-8 text-center text-xs text-[#71717a]">Loading workspace diagnostics…</p>
                    ) : diagnostic ? (
                      <div className="grid gap-5">
                        <div>
                          <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#71717a]">
                            Recent Calls &amp; Errors ({diagnostic.recentCalls.length})
                          </h4>
                          <div className="max-h-60 divide-y divide-[#f4f4f5] overflow-y-auto rounded-xl border border-[#eaeaea] text-xs">
                            {diagnostic.recentCalls.map((rc) => (
                              <div key={rc._id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                                <div>
                                  <strong className="text-[#171717]">{rc.direction} · {rc.status}</strong>
                                  <span className="ml-2 font-mono text-[11px] text-[#71717a]">
                                    {rc.callerNumber || "web"} → {rc.calledNumber || "agent"} ({rc.durationSeconds}s)
                                  </span>
                                  {rc.errorMessage || rc.endReason ? (
                                    <span className="mt-0.5 block text-[11px] text-rose-700">
                                      {rc.errorMessage || rc.endReason}
                                    </span>
                                  ) : null}
                                </div>
                                <span className="text-[11px] text-[#71717a]">{formatDateTime(rc.createdAt)}</span>
                              </div>
                            ))}
                            {!diagnostic.recentCalls.length ? <p className="p-4 text-[#71717a]">No recent calls.</p> : null}
                          </div>
                        </div>

                        <div className="grid gap-4 md:grid-cols-2">
                          <div className="rounded-xl border border-[#eaeaea] p-4 text-xs">
                            <h4 className="mb-2 font-bold uppercase tracking-wider text-[#71717a]">
                              Campaigns ({diagnostic.campaigns.length}) &amp; Automations ({diagnostic.automations.length})
                            </h4>
                            <div className="space-y-1.5">
                              {diagnostic.campaigns.map((c) => (
                                <div key={c._id} className="flex justify-between">
                                  <span className="font-semibold text-[#171717]">{c.name}</span>
                                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase">{c.status}</span>
                                </div>
                              ))}
                              {diagnostic.automations.map((a) => (
                                <div key={a._id} className="flex justify-between">
                                  <span className="font-semibold text-[#171717]">{a.name}</span>
                                  <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-teal-700">{a.status}</span>
                                </div>
                              ))}
                              {!diagnostic.campaigns.length && !diagnostic.automations.length ? (
                                <p className="text-[#71717a]">None configured.</p>
                              ) : null}
                            </div>
                          </div>

                          <div className="rounded-xl border border-[#eaeaea] p-4 text-xs">
                            <h4 className="mb-2 font-bold uppercase tracking-wider text-[#71717a]">
                              Outbound Webhooks ({diagnostic.webhooks.length}) &amp; API Keys ({diagnostic.apiKeys.length})
                            </h4>
                            <div className="space-y-1.5">
                              {diagnostic.webhooks.map((w) => (
                                <div key={w._id} className="truncate">
                                  <strong className="text-[#171717]">{w.name}</strong> ·{" "}
                                  <span className={w.enabled ? "text-emerald-700" : "text-slate-500"}>
                                    {w.enabled ? "enabled" : "disabled"}
                                  </span>
                                </div>
                              ))}
                              {diagnostic.apiKeys.map((k) => (
                                <div key={k._id} className="flex justify-between">
                                  <span className="font-mono text-[#171717]">{k.name} ({k.keyPrefix}…)</span>
                                  <span className="text-[10px] text-[#71717a]">{k.revokedAt ? "revoked" : "active"}</span>
                                </div>
                              ))}
                              {!diagnostic.webhooks.length && !diagnostic.apiKeys.length ? (
                                <p className="text-[#71717a]">No webhooks or API keys.</p>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {detailTab === "security" ? (
                  <div className="grid gap-5">
                    <div>
                      <h3 className="text-sm font-bold text-[#171717]">Team Members ({detail.members.length})</h3>
                      <div className="mt-2 divide-y divide-[#f4f4f5] rounded-xl border border-[#eaeaea]">
                        {detail.members.map((m) => (
                          <div key={m._id} className="flex items-center justify-between px-4 py-2.5 text-xs">
                            <div>
                              <strong className="block text-[#171717]">{m.userId?.name || "Member"}</strong>
                              <span className="text-[#71717a]">{m.userId?.email || "—"}</span>
                            </div>
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                              {m.role}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 className="text-sm font-bold text-[#171717]">Recent Emails Sent ({detail.emails.length})</h3>
                      <div className="mt-2 max-h-52 divide-y divide-[#f4f4f5] overflow-y-auto rounded-xl border border-[#eaeaea]">
                        {detail.emails.map((em) => (
                          <div key={em._id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                            <div className="min-w-0">
                              <strong className="block truncate text-[#171717]">{em.subject}</strong>
                              <span className="text-[11px] text-[#71717a]">To: {em.to} · {formatDateTime(em.createdAt)}</span>
                            </div>
                            <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              em.status === "sent" ? "bg-emerald-50 text-emerald-700" : em.status === "failed" ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-700"
                            }`}>
                              {em.status}
                            </span>
                          </div>
                        ))}
                        {!detail.emails.length ? <p className="p-4 text-xs text-[#71717a]">No emails logged.</p> : null}
                      </div>
                    </div>

                    <div>
                      <h3 className="text-sm font-bold text-[#171717]">Admin Audit History</h3>
                      <div className="mt-2 max-h-52 divide-y divide-[#f4f4f5] overflow-y-auto rounded-xl border border-[#eaeaea]">
                        {detail.auditLogs.map((log) => (
                          <div key={log._id} className="px-4 py-2.5 text-xs">
                            <div className="flex justify-between gap-2">
                              <strong className="text-[#171717]">{log.action}</strong>
                              <span className="text-[11px] text-[#71717a]">{formatDateTime(log.createdAt)}</span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-[#71717a]">
                              By {log.actorEmail} {log.reason ? `· "${log.reason}"` : ""}
                            </p>
                          </div>
                        ))}
                        {!detail.auditLogs.length ? <p className="p-4 text-xs text-[#71717a]">No admin actions logged yet.</p> : null}
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="grid min-h-[520px] place-items-center p-8 text-center">
              <div>
                <p className="text-sm font-bold text-[#171717]">Select a user account from the list</p>
                <p className="mt-1 text-xs text-[#71717a]">
                  Inspect per-user analytics, GST billing profile, exact invoices, add credits, send email, or suspend/reactivate.
                </p>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Suspend / Reactivate Modal */}
      {statusModalOpen && detail ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[#eaeaea] bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-extrabold text-[#171717]">
              {detail.organization.lifecycleStatus === "suspended"
                ? `Reactivate ${detail.organization.name}?`
                : `Suspend ${detail.organization.name}?`}
            </h3>
            <p className="mt-1 text-xs text-[#71717a]">
              {detail.organization.lifecycleStatus === "suspended"
                ? "Restores login, dashboard, and voice call access immediately."
                : "Immediately revokes active sessions and blocks logins, dashboard access, and voice calls until reactivated."}
            </p>
            <form onSubmit={handleToggleStatus} className="mt-4 grid gap-3">
              <label className="grid gap-1.5 text-xs font-bold text-[#52525b]">
                Audit Reason (required)
                <textarea
                  required
                  minLength={4}
                  rows={3}
                  value={statusReason}
                  onChange={(e) => setStatusReason(e.target.value)}
                  placeholder="Explain why this account is being suspended or reactivated…"
                  className="rounded-lg border border-[#eaeaea] p-2.5 text-xs text-[#171717] outline-none focus:border-[#2563eb]"
                />
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#52525b]">
                <input
                  type="checkbox"
                  checked={statusNotify}
                  onChange={(e) => setStatusNotify(e.target.checked)}
                  className="size-4 accent-[#2563eb]"
                />
                <span>Notify account owner via email</span>
              </label>
              <div className="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setStatusModalOpen(false)}
                  className="h-9 rounded-lg border border-[#eaeaea] px-4 text-xs font-semibold text-[#52525b]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyAction === "status"}
                  className={`h-9 rounded-lg px-4 text-xs font-bold text-white disabled:opacity-50 ${
                    detail.organization.lifecycleStatus === "suspended"
                      ? "bg-emerald-600 hover:bg-emerald-700"
                      : "bg-rose-600 hover:bg-rose-700"
                  }`}
                >
                  {busyAction === "status"
                    ? "Updating…"
                    : detail.organization.lifecycleStatus === "suspended"
                      ? "Confirm Reactivate"
                      : "Confirm Suspend"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Delete Account Confirmation Modal */}
      {deleteModalOpen && detail ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-rose-100 text-lg font-extrabold text-rose-700">
                !
              </span>
              <div>
                <h3 className="text-lg font-extrabold text-[#171717]">
                  Confirm Account Deletion
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#71717a]">
                  Kya aap sure hain ki aap <strong className="text-[#171717]">{detail.organization.name}</strong> ({detail.owner?.email || detail.organization.slug}) ka account permanently delete karna chahte hain?
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-rose-100 bg-rose-50/70 p-3 text-xs text-rose-900">
              <strong className="block">Warning — Permanent Action:</strong>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px]">
                <li>Workspace, voice agents, phone numbers, campaigns, API keys, and active sessions delete ho jayenge.</li>
                <li>Agar is user ka koi aur workspace nahi hai, to owner login user bhi delete ho jayega.</li>
                <li>Tax/GST compliance ke liye purane paid invoices surakshit rahenge.</li>
              </ul>
            </div>

            <form onSubmit={handleDeleteAccount} className="mt-4 grid gap-3">
              <label className="grid gap-1.5 text-xs font-bold text-[#52525b]">
                Type <span className="font-mono text-rose-700">{detail.organization.slug}</span> or <span className="font-mono text-rose-700">DELETE</span> to confirm
                <input
                  required
                  type="text"
                  value={deleteConfirmation}
                  onChange={(e) => setDeleteConfirmation(e.target.value)}
                  placeholder={detail.organization.slug}
                  className="h-9 rounded-lg border border-[#eaeaea] px-3 text-xs text-[#171717] outline-none focus:border-rose-500"
                />
              </label>

              <label className="grid gap-1.5 text-xs font-bold text-[#52525b]">
                Deletion Reason (Audit Log)
                <textarea
                  required
                  minLength={4}
                  rows={2}
                  value={deleteReason}
                  onChange={(e) => setDeleteReason(e.target.value)}
                  placeholder="Reason for permanently deleting this account…"
                  className="rounded-lg border border-[#eaeaea] p-2.5 text-xs text-[#171717] outline-none focus:border-rose-500"
                />
              </label>

              <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-[#eaeaea] bg-[#fafafa] p-2.5 text-xs font-semibold text-[#52525b]">
                <input
                  type="checkbox"
                  checked={deleteStepConfirmed}
                  onChange={(e) => setDeleteStepConfirmed(e.target.checked)}
                  className="mt-0.5 size-4 accent-rose-600"
                />
                <span>Haan, maine verify kar liya hai aur main is account ko permanently delete karna chahta/chahti hoon.</span>
              </label>

              <div className="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteModalOpen(false)}
                  className="h-9 rounded-lg border border-[#eaeaea] px-4 text-xs font-semibold text-[#52525b] hover:bg-[#f4f4f5]"
                >
                  Cancel (Keep Account)
                </button>
                <button
                  type="submit"
                  disabled={busyAction === "delete" || !deleteStepConfirmed}
                  className="h-9 rounded-lg bg-rose-600 px-4 text-xs font-bold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {busyAction === "delete" ? "Deleting…" : "Yes, Permanently Delete"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Bulk Status Modal */}
      {bulkActionModal ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[#eaeaea] bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-extrabold text-[#171717]">
              {bulkActionModal.status === "suspended"
                ? `Bulk Suspend ${selectedBulkIds.length} Workspace(s)?`
                : `Bulk Reactivate ${selectedBulkIds.length} Workspace(s)?`}
            </h3>
            <p className="mt-1 text-xs text-[#71717a]">
              Super-admin workspaces are automatically excluded. All actions are recorded in the platform audit log.
            </p>
            <form onSubmit={handleBulkStatus} className="mt-4 grid gap-3">
              <label className="grid gap-1.5 text-xs font-bold text-[#52525b]">
                Audit Reason (required)
                <textarea
                  required
                  minLength={4}
                  rows={3}
                  value={bulkReason}
                  onChange={(e) => setBulkReason(e.target.value)}
                  placeholder="Reason for bulk status change…"
                  className="rounded-lg border border-[#eaeaea] p-2.5 text-xs text-[#171717] outline-none focus:border-[#2563eb]"
                />
              </label>
              <div className="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setBulkActionModal(null)}
                  className="h-9 rounded-lg border border-[#eaeaea] px-4 text-xs font-semibold text-[#52525b]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyAction === "bulk"}
                  className={`h-9 rounded-lg px-4 text-xs font-bold text-white disabled:opacity-50 ${
                    bulkActionModal.status === "suspended" ? "bg-rose-600" : "bg-emerald-600"
                  }`}
                >
                  {busyAction === "bulk" ? "Updating…" : "Confirm Bulk Action"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Record Bank / UPI Offline Payment + Auto GST Invoice Modal */}
      {offlineModalOpen && detail ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-[#eaeaea] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-[#eaeaea] pb-3.5">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#2563eb]">
                  B2B Offline Payment &amp; Tax Invoice
                </span>
                <h3 className="mt-0.5 text-lg font-extrabold text-[#171717]">
                  Record Bank / UPI Payment
                </h3>
                <p className="text-xs text-[#71717a]">
                  Adds wallet credits to <strong>{detail.organization.name}</strong> and automatically generates a GST Tax Invoice.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOfflineModalOpen(false)}
                className="rounded-lg p-1 text-[#71717a] hover:bg-[#f4f4f5]"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleRecordOfflinePayment} className="mt-4 grid gap-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-xs font-bold text-[#52525b]">
                  Payment Method
                  <select
                    value={offlineMethod}
                    onChange={(e) => setOfflineMethod(e.target.value)}
                    className="h-9 rounded-lg border border-[#eaeaea] bg-white px-2.5 text-xs font-semibold"
                  >
                    <option value="NEFT">NEFT</option>
                    <option value="UPI">UPI</option>
                    <option value="IMPS">IMPS</option>
                    <option value="RTGS">RTGS</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </label>

                <label className="grid gap-1 text-xs font-bold text-[#52525b]">
                  UTR / Transaction Ref #
                  <input
                    required
                    minLength={3}
                    type="text"
                    value={offlineRef}
                    onChange={(e) => setOfflineRef(e.target.value)}
                    placeholder="e.g. UTR1234567890"
                    className="h-9 rounded-lg border border-[#eaeaea] px-3 text-xs outline-none focus:border-[#2563eb]"
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <label className="grid gap-1 text-xs font-bold text-[#52525b]">
                  Amount
                  <input
                    required
                    min="1"
                    step="0.01"
                    type="number"
                    value={offlineAmount}
                    onChange={(e) => setOfflineAmount(e.target.value)}
                    placeholder="11800"
                    className="h-9 rounded-lg border border-[#eaeaea] px-3 text-xs outline-none focus:border-[#2563eb]"
                  />
                </label>
                <label className="grid gap-1 text-xs font-bold text-[#52525b]">
                  Currency
                  <select
                    value={offlineCurrency}
                    onChange={(e) => setOfflineCurrency(e.target.value as "INR" | "USD")}
                    className="h-9 rounded-lg border border-[#eaeaea] bg-white px-2.5 text-xs font-semibold"
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </label>
                <label className="grid gap-1 text-xs font-bold text-[#52525b]">
                  GST Rate (%)
                  <input
                    required
                    min="0"
                    max="28"
                    step="0.01"
                    type="number"
                    value={offlineGstPercent}
                    onChange={(e) => setOfflineGstPercent(e.target.value)}
                    className="h-9 rounded-lg border border-[#eaeaea] px-3 text-xs outline-none focus:border-[#2563eb]"
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-xs font-bold text-[#52525b]">
                  Tax Calculation Mode
                  <select
                    value={offlineTaxMode}
                    onChange={(e) => setOfflineTaxMode(e.target.value as "inclusive" | "exclusive")}
                    className="h-9 rounded-lg border border-[#eaeaea] bg-white px-2.5 text-xs font-semibold"
                  >
                    <option value="inclusive">GST Inclusive (Amount = Total Paid)</option>
                    <option value="exclusive">GST Exclusive (Amount = Credits + GST)</option>
                  </select>
                </label>
                <label className="grid gap-1 text-xs font-bold text-[#52525b]">
                  Payment Date
                  <input
                    type="date"
                    value={offlineDate}
                    onChange={(e) => setOfflineDate(e.target.value)}
                    className="h-9 rounded-lg border border-[#eaeaea] px-2.5 text-xs"
                  />
                </label>
              </div>

              {/* Live GST & Credit Preview */}
              {(() => {
                const amt = Number(offlineAmount) || 0;
                const gst = Math.max(0, Math.min(28, Number(offlineGstPercent) || 0));
                const bps = Math.round(gst * 100);
                const enteredMinor = Math.round(amt * 100);
                const subtotalMinor = offlineTaxMode === "exclusive"
                  ? enteredMinor
                  : Math.round((enteredMinor * 10_000) / (10_000 + bps));
                const taxMinor = offlineTaxMode === "exclusive"
                  ? Math.round((subtotalMinor * bps) / 10_000)
                  : enteredMinor - subtotalMinor;
                const totalMinor = subtotalMinor + taxMinor;
                return (
                  <div className="rounded-xl border border-[#bfdbfe] bg-[#eff6ff] p-3.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[#52525b]">Credits added to wallet (Taxable Value):</span>
                      <strong className="text-sm font-extrabold text-[#2563eb]">
                        {formatMoneyMajor(subtotalMinor / 100, offlineCurrency)}
                      </strong>
                    </div>
                    <div className="mt-1 flex items-center justify-between">
                      <span className="text-[#52525b]">GST ({gst}%):</span>
                      <strong className="text-[#171717]">{formatMoneyMajor(taxMinor / 100, offlineCurrency)}</strong>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between border-t border-[#dbeafe] pt-1.5">
                      <span className="font-bold text-[#171717]">Total Paid on GST Invoice:</span>
                      <strong className="text-sm font-extrabold text-[#171717]">
                        {formatMoneyMajor(totalMinor / 100, offlineCurrency)}
                      </strong>
                    </div>
                    <p className="mt-1.5 text-[11px] text-[#71717a]">
                      Customer GSTIN on invoice:{" "}
                      <strong>{detail.organization.billingProfile?.gstin || "None (B2C invoice)"}</strong>
                    </p>
                  </div>
                );
              })()}

              <label className="grid gap-1 text-xs font-bold text-[#52525b]">
                Note (optional)
                <input
                  type="text"
                  maxLength={240}
                  value={offlineNote}
                  onChange={(e) => setOfflineNote(e.target.value)}
                  placeholder="e.g. HDFC Bank NEFT received"
                  className="h-9 rounded-lg border border-[#eaeaea] px-3 text-xs outline-none focus:border-[#2563eb]"
                />
              </label>

              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#52525b]">
                <input
                  type="checkbox"
                  checked={offlineNotify}
                  onChange={(e) => setOfflineNotify(e.target.checked)}
                  className="size-4 accent-[#2563eb]"
                />
                <span>Send payment confirmation &amp; GST invoice notice email to owner</span>
              </label>

              <div className="mt-1 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOfflineModalOpen(false)}
                  className="h-9 rounded-lg border border-[#eaeaea] px-4 text-xs font-semibold text-[#52525b]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyAction === "offline"}
                  className="h-9 rounded-lg bg-[#2563eb] px-4 text-xs font-bold text-white hover:bg-[#1d4ed8] disabled:opacity-50"
                >
                  {busyAction === "offline" ? "Recording…" : "Record Payment & Issue Invoice"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
