"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  adminApi,
  downloadTextFile,
  type AdminSection,
  type DisplayCurrency,
} from "@/lib/adminApi";
import { getSession, logoutSession, validateStoredSession } from "@/lib/auth";
import { AdminAuditSection } from "./AdminAuditSection";
import { AdminEconomicsSection } from "./AdminEconomicsSection";
import { AdminEmailsSection } from "./AdminEmailsSection";
import { AdminInvoicesSection } from "./AdminInvoicesSection";
import { AdminOperationsSection } from "./AdminOperationsSection";
import { AdminOverviewSection } from "./AdminOverviewSection";
import { AdminPlansSection } from "./AdminPlansSection";
import { AdminSidebar, type SidebarNavItem } from "./AdminSidebar";
import { AdminSupportSection } from "./AdminSupportSection";
import { AdminTeamSection } from "./AdminTeamSection";
import { AdminUsersSection } from "./AdminUsersSection";
import { AdminWhiteLabelSection } from "./AdminWhiteLabelSection";
import { RecordOfflinePaymentModal } from "./RecordOfflinePaymentModal";

const SECTION_META: Record<AdminSection, { title: string; subtitle: string }> = {
  overview: {
    title: "Overview & Analytics",
    subtitle: "Analyze system usage, dashboard module adoption, call metrics, and GST revenue.",
  },
  users: {
    title: "Users & Workspaces",
    subtitle: "Per-user analytics, workspace diagnostics, credits, invoices, email, and lifecycle.",
  },
  plans: {
    title: "Plans & Vobiz Pool",
    subtitle: "Edit Voice & WhatsApp plans, bundle discounts, Vobiz Master credentials & number pool.",
  },
  operations: {
    title: "Live Operations & Telephony",
    subtitle: "Real-time active/failed calls monitor, phone number inventory, and payment webhooks.",
  },
  economics: {
    title: "Unit Economics & Alerts",
    subtitle: "Net profit margins (billed vs provider cost), low-balance/churn alerts, and referrals.",
  },
  invoices: {
    title: "Invoices & GST",
    subtitle: "View, print, and download exact customer tax invoices or export GSTR-1 CSV.",
  },
  "white-label": {
    title: "White-Label Partners",
    subtitle: "Partners, end-users, wallet credits, domain/brand verification, and payment proofs.",
  },
  support: {
    title: "Support & Announcements",
    subtitle: "Triage customer support/sales cases and publish user dashboard announcement banners.",
  },
  emails: {
    title: "Communications",
    subtitle: "Send branded emails to individual or multiple users and inspect delivery logs.",
  },
  team: {
    title: "Team Access & Permissions",
    subtitle: "Grant granular checkbox permissions and organize admin staff or department sub-teams.",
  },
  audit: {
    title: "Audit Logs",
    subtitle: "Track all privileged super-admin operations across billing, lifecycle, and white-label.",
  },
};

export function AdminDashboardConsole() {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);
  const [platformRole, setPlatformRole] = useState<"user" | "support" | "admin_team" | "super_admin">("user");
  const [adminPermissions, setAdminPermissions] = useState<string[]>([]);
  const [adminTeamName, setAdminTeamName] = useState("");
  const [adminUserId, setAdminUserId] = useState("");
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const [adminName, setAdminName] = useState("Super Admin");
  const [adminEmail, setAdminEmail] = useState("");

  const [section, setSection] = useState<AdminSection>("overview");
  const [displayCurrency, setDisplayCurrency] = useState<DisplayCurrency>("INR");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedOrgId, setSelectedOrgId] = useState("");
  const [emailTarget, setEmailTarget] = useState<{ orgId: string; name: string; email: string } | null>(null);
  const [globalPaymentOpen, setGlobalPaymentOpen] = useState(false);
  const [globalPaymentBanner, setGlobalPaymentBanner] = useState<{
    orgId: string;
    invoiceId: string;
    invoiceNumber: string;
    text: string;
  } | null>(null);

  // Badges for sidebar
  const [counts, setCounts] = useState<{ users?: number; invoices?: number; wl?: number }>({});

  // Invoice Preview Modal
  const [invoiceModal, setInvoiceModal] = useState<{
    title: string;
    html: string;
    loading: boolean;
    error: string;
  } | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    const existing = getSession();
    if (!existing) {
      router.replace("/login?next=/admin");
      return;
    }
    void validateStoredSession({ force: true })
      .then((session) => {
        if (!session) {
          router.replace("/login?next=/admin");
          return;
        }
        setAdminName(session.name);
        setAdminEmail(session.email);
        setAdminUserId(session.id);
        setPlatformRole(session.platformRole);
        const perms = Array.isArray(session.adminPermissions) ? session.adminPermissions : [];
        setAdminPermissions(perms);
        setAdminTeamName(session.adminTeamName ?? "");
        const canEnter =
          session.platformRole === "super_admin" ||
          session.platformRole === "support" ||
          (session.platformRole === "admin_team" && session.adminTeamActive !== false);
        setAuthorized(canEnter);
        if (canEnter && session.platformRole !== "super_admin" && perms.length > 0) {
          const check = (key: string) => perms.includes(key);
          const firstAllowed: AdminSection =
            check("overview.view")
              ? "overview"
              : check("users.view") || check("users.plans") || check("users.credits") || check("users.offline_payment")
                ? "users"
                : check("plans.view") || check("plans.manage")
                  ? "plans"
                  : check("operations.view")
                    ? "operations"
                    : check("economics.view")
                      ? "economics"
                      : check("invoices.view")
                        ? "invoices"
                        : check("white_label.view")
                          ? "white-label"
                          : check("support.view") || check("support.manage")
                            ? "support"
                            : check("emails.view") || check("emails.send")
                              ? "emails"
                              : check("team.manage") || check("team.manage_subteam")
                                ? "team"
                                : check("audit.view")
                                  ? "audit"
                                  : "overview";
          setSection(firstAllowed);
        }
        setLoading(false);
      })
      .catch((caught) => {
        setAuthError(caught instanceof Error ? caught.message : "Could not verify platform access.");
        setLoading(false);
      });
  }, [router]);

  const isSuperAdmin = platformRole === "super_admin";

  const hasPerm = useCallback(
    (perm: string) => {
      if (isSuperAdmin) return true;
      return adminPermissions.includes(perm);
    },
    [adminPermissions, isSuperAdmin],
  );

  const refreshSidebarCounts = useCallback(() => {
    if (!authorized || !hasPerm("overview.view")) return;
    void adminApi
      .analytics(30)
      .then((res) => {
        setCounts({
          users: res.summary.totalOrganizations,
          invoices: res.summary.finance.directInvoicesCount,
          wl: res.summary.whiteLabelAccountsTotal,
        });
      })
      .catch(() => {
        // Non-blocking badge fetch
      });
  }, [authorized, hasPerm]);

  useEffect(() => {
    refreshSidebarCounts();
  }, [refreshSidebarCounts]);

  const navItems = useMemo<SidebarNavItem[]>(() => {
    const all: Array<SidebarNavItem & { allowed: boolean }> = [
      { id: "overview", label: "Overview & Analytics", description: "System & usage reports", allowed: hasPerm("overview.view") },
      {
        id: "users",
        label: "Users",
        description: "Profiles, credits & status",
        badge: counts.users || undefined,
        allowed: hasPerm("users.view") || hasPerm("users.plans") || hasPerm("users.credits") || hasPerm("users.offline_payment"),
      },
      { id: "plans", label: "Plans & Vobiz Pool", description: "Pricing, discounts & DIDs", allowed: hasPerm("plans.view") || hasPerm("plans.manage") },
      { id: "operations", label: "Live Ops & Calls", description: "Calls, numbers & webhooks", allowed: hasPerm("operations.view") },
      { id: "economics", label: "Unit Economics", description: "Profit, alerts & referrals", allowed: hasPerm("economics.view") },
      {
        id: "invoices",
        label: "Invoices & GST",
        description: "Tax invoices & CSV export",
        badge: counts.invoices || undefined,
        allowed: hasPerm("invoices.view"),
      },
      {
        id: "white-label",
        label: "White-Label",
        description: "Partners, credits & proofs",
        badge: counts.wl || undefined,
        allowed: hasPerm("white_label.view"),
      },
      { id: "support", label: "Support & Banners", description: "Cases & announcements", allowed: hasPerm("support.view") || hasPerm("support.manage") },
      { id: "emails", label: "Communications", description: "Emails & delivery logs", allowed: hasPerm("emails.view") || hasPerm("emails.send") },
      { id: "team", label: "Team Access", description: "Checkboxes & sub-teams", allowed: hasPerm("team.manage") || hasPerm("team.manage_subteam") },
      { id: "audit", label: "Audit Logs", description: "Security & activity trail", allowed: hasPerm("audit.view") },
    ];
    return all
      .filter((item) => item.allowed)
      .map((item) => ({
        id: item.id,
        label: item.label,
        description: item.description,
        ...(item.badge !== undefined ? { badge: item.badge } : {}),
      }));
  }, [counts.invoices, counts.users, counts.wl, hasPerm]);

  function inspectUser(orgId: string) {
    setSelectedOrgId(orgId);
    setSection("users");
  }

  function openEmailForUser(target: { orgId: string; name: string; email: string }) {
    setEmailTarget(target);
    setSection("emails");
  }

  async function previewInvoice(orgId: string, invoiceId: string, invoiceNumber: string) {
    setInvoiceModal({ title: invoiceNumber, html: "", loading: true, error: "" });
    try {
      const html = await adminApi.fetchInvoiceHtml(orgId, invoiceId);
      setInvoiceModal({ title: invoiceNumber, html, loading: false, error: "" });
    } catch (err) {
      setInvoiceModal({
        title: invoiceNumber,
        html: "",
        loading: false,
        error: err instanceof Error ? err.message : "Could not load invoice.",
      });
    }
  }

  async function previewPartnerInvoice(invoiceId: string, invoiceNumber: string) {
    setInvoiceModal({ title: invoiceNumber, html: "", loading: true, error: "" });
    try {
      const html = await adminApi.fetchPartnerInvoiceHtml(invoiceId);
      setInvoiceModal({ title: invoiceNumber, html, loading: false, error: "" });
    } catch (err) {
      setInvoiceModal({
        title: invoiceNumber,
        html: "",
        loading: false,
        error: err instanceof Error ? err.message : "Could not load partner invoice.",
      });
    }
  }

  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#fafafa] text-sm font-semibold text-[#71717a]">
        <span className="flex items-center gap-3">
          <span className="size-4 animate-spin rounded-full border-2 border-[#c6d4d0] border-t-[#2563eb]" />
          Verifying platform administrator access…
        </span>
      </main>
    );
  }

  if (!authorized) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#fafafa] p-6 text-[#171717]">
        <div className="max-w-md rounded-2xl border border-[#eaeaea] bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-extrabold">Platform access required</h1>
          <p className="mt-2 text-sm text-[#71717a]">
            {authError || "A verified super admin account with two-factor authentication is required to view this console."}
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link
              href="/dashboard/agents"
              className="rounded-lg bg-[#2563eb] px-4 py-2 text-xs font-bold text-white"
            >
              Return to dashboard
            </Link>
            <Link
              href="/login?next=/admin"
              className="rounded-lg border border-[#eaeaea] px-4 py-2 text-xs font-semibold text-[#52525b]"
            >
              Sign in again
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const meta = SECTION_META[section];

  return (
    <div className="flex min-h-screen bg-[#fafafa] text-[#171717]">
      <AdminSidebar
        activeSection={section}
        onSelectSection={setSection}
        items={navItems}
        adminName={adminName}
        adminEmail={adminEmail}
        adminRoleLabel={
          isSuperAdmin
            ? "Super Admin"
            : adminTeamName || `Team (${adminPermissions.length} checks)`
        }
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onLogout={() => void logoutSession().then(() => router.replace("/login"))}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-[#eaeaea] bg-white/90 backdrop-blur-md">
          <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-7">
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Open admin navigation"
                onClick={() => setMobileMenuOpen(true)}
                className="grid size-9 place-items-center rounded-lg border border-[#eaeaea] bg-white text-[#2563eb] shadow-xs lg:hidden"
              >
                ☰
              </button>
              <div>
                <h1 className="text-lg font-extrabold tracking-tight text-[#171717] sm:text-xl">
                  {meta.title}
                </h1>
                <p className="hidden text-xs text-[#71717a] sm:block">{meta.subtitle}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                className="flex items-center rounded-lg border border-[#eaeaea] bg-[#f6f9f8] p-0.5 text-[11px] font-bold"
                role="group"
                aria-label="Display currency"
              >
                {(["INR", "USD"] as const).map((curr) => (
                  <button
                    key={curr}
                    type="button"
                    onClick={() => setDisplayCurrency(curr)}
                    className={`rounded-md px-2.5 py-1 transition ${
                      displayCurrency === curr
                        ? "bg-white text-[#1d4ed8] shadow-xs"
                        : "text-[#71717a] hover:text-[#171717]"
                    }`}
                  >
                    {curr === "INR" ? "₹ INR" : "$ USD"}
                  </button>
                ))}
              </div>
              {hasPerm("users.view") ? (
                <button
                  type="button"
                  onClick={() => setSection("users")}
                  className="rounded-lg border border-[#eaeaea] bg-white px-3 py-1.5 text-xs font-semibold text-[#52525b] shadow-2xs transition hover:border-[#93c5fd] hover:bg-[#f4faf8]"
                >
                  Users
                </button>
              ) : null}
              {hasPerm("invoices.view") ? (
                <button
                  type="button"
                  onClick={() => setSection("invoices")}
                  className="rounded-lg border border-[#eaeaea] bg-white px-3 py-1.5 text-xs font-semibold text-[#52525b] shadow-2xs transition hover:border-[#93c5fd] hover:bg-[#f4faf8]"
                >
                  Invoices &amp; GST
                </button>
              ) : null}
              {hasPerm("users.offline_payment") ? (
                <button
                  type="button"
                  onClick={() => setGlobalPaymentOpen(true)}
                  className="rounded-lg border border-[#2563eb] bg-[#eff6ff] px-3 py-1.5 text-xs font-bold text-[#1d4ed8] shadow-2xs transition hover:bg-[#dbeafe]"
                >
                  + Record NEFT / UPI Payment
                </button>
              ) : null}
              {hasPerm("emails.send") ? (
                <button
                  type="button"
                  onClick={() => setSection("emails")}
                  className="rounded-lg bg-gradient-to-r from-[#2563eb] to-[#1d4ed8] px-3.5 py-1.5 text-xs font-bold text-white shadow-[0_3px_10px_rgba(37,99,235,0.22)] transition hover:brightness-105"
                >
                  + Send Email
                </button>
              ) : null}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1520px] flex-1 p-4 sm:p-7">
          {globalPaymentBanner ? (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
              <span>{globalPaymentBanner.text}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void previewInvoice(
                      globalPaymentBanner.orgId,
                      globalPaymentBanner.invoiceId,
                      globalPaymentBanner.invoiceNumber,
                    )
                  }
                  className="rounded-md bg-[#2563eb] px-3 py-1 text-[11px] font-bold text-white"
                >
                  View GST Invoice ({globalPaymentBanner.invoiceNumber})
                </button>
                <button
                  type="button"
                  onClick={() => setGlobalPaymentBanner(null)}
                  className="px-1 opacity-70 hover:opacity-100"
                >
                  ✕
                </button>
              </div>
            </div>
          ) : null}
          {section === "overview" ? (
            <AdminOverviewSection
              displayCurrency={displayCurrency}
              onInspectUser={inspectUser}
              onNavigate={(target) => setSection(target)}
            />
          ) : null}

          {section === "users" ? (
            <AdminUsersSection
              isSuperAdmin={isSuperAdmin}
              canManageLifecycle={hasPerm("users.lifecycle")}
              canManageCredits={hasPerm("users.credits")}
              canOfflinePayment={hasPerm("users.offline_payment")}
              canManagePlans={hasPerm("users.plans")}
              canSendEmail={hasPerm("emails.send")}
              displayCurrency={displayCurrency}
              selectedOrgId={selectedOrgId}
              onSelectOrgId={setSelectedOrgId}
              onOpenEmailModal={openEmailForUser}
              onPreviewInvoice={previewInvoice}
              onPreviewPartnerInvoice={previewPartnerInvoice}
              onDataMutated={refreshSidebarCounts}
            />
          ) : null}

          {section === "plans" ? (
            <AdminPlansSection isSuperAdmin={hasPerm("plans.manage")} />
          ) : null}

          {section === "operations" ? (
            <AdminOperationsSection
              displayCurrency={displayCurrency}
              onInspectUser={inspectUser}
            />
          ) : null}

          {section === "economics" ? (
            <AdminEconomicsSection
              displayCurrency={displayCurrency}
              onInspectUser={inspectUser}
            />
          ) : null}

          {section === "support" ? (
            <AdminSupportSection
              isSuperAdmin={hasPerm("support.manage")}
              onInspectUser={inspectUser}
              onOpenEmailModal={openEmailForUser}
            />
          ) : null}

          {section === "invoices" ? (
            <AdminInvoicesSection
              displayCurrency={displayCurrency}
              isSuperAdmin={hasPerm("users.offline_payment")}
              onOpenRecordPayment={() => setGlobalPaymentOpen(true)}
              onPreviewInvoice={previewInvoice}
              onInspectUser={inspectUser}
            />
          ) : null}

          {section === "white-label" ? (
            <AdminWhiteLabelSection
              displayCurrency={displayCurrency}
              onInspectUser={inspectUser}
              onPreviewPartnerInvoice={previewPartnerInvoice}
            />
          ) : null}

          {section === "emails" ? (
            <AdminEmailsSection
              key={emailTarget?.orgId ?? "compose"}
              initialTarget={emailTarget}
              canSendEmail={hasPerm("emails.send")}
            />
          ) : null}

          {section === "team" ? (
            <AdminTeamSection currentUserId={adminUserId} />
          ) : null}

          {section === "audit" ? <AdminAuditSection /> : null}
        </main>
      </div>

      {/* Exact Tax Invoice Modal */}
      {invoiceModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs sm:p-6">
          <div className="flex h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#eaeaea] bg-white shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eaeaea] px-5 py-3.5">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#2563eb]">
                  Customer Tax Invoice (GST Copy)
                </span>
                <h2 className="text-base font-extrabold text-[#171717]">{invoiceModal.title}</h2>
              </div>
              <div className="flex items-center gap-2">
                {invoiceModal.html ? (
                  <>
                    <button
                      type="button"
                      onClick={() => iframeRef.current?.contentWindow?.print()}
                      className="rounded-lg bg-[#2563eb] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#1d4ed8]"
                    >
                      Print / Save PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const safeName = invoiceModal.title.replace(/[^a-zA-Z0-9._-]/g, "-");
                        downloadTextFile(invoiceModal.html, `${safeName}.html`, "text/html;charset=utf-8");
                      }}
                      className="rounded-lg border border-[#eaeaea] px-3.5 py-1.5 text-xs font-semibold text-[#52525b] hover:bg-[#f4f4f5]"
                    >
                      Download HTML
                    </button>
                  </>
                ) : null}
                <button
                  type="button"
                  onClick={() => setInvoiceModal(null)}
                  className="rounded-lg border border-[#eaeaea] px-3 py-1.5 text-xs font-bold text-[#52525b] hover:bg-[#f4f4f5]"
                >
                  Close
                </button>
              </div>
            </div>
            <div className="flex-1 bg-[#eef1f5]">
              {invoiceModal.loading ? (
                <div className="grid h-full place-items-center text-sm font-semibold text-[#71717a]">
                  Rendering tax invoice…
                </div>
              ) : invoiceModal.error ? (
                <div className="grid h-full place-items-center p-6 text-sm font-semibold text-rose-700">
                  {invoiceModal.error}
                </div>
              ) : (
                <iframe
                  ref={iframeRef}
                  title={`Tax invoice ${invoiceModal.title}`}
                  srcDoc={invoiceModal.html}
                  className="h-full w-full border-0 bg-white"
                />
              )}
            </div>
          </div>
        </div>
      ) : null}

      <RecordOfflinePaymentModal
        key={globalPaymentOpen ? "open" : "closed"}
        open={globalPaymentOpen}
        onClose={() => setGlobalPaymentOpen(false)}
        onSuccess={(res) => {
          setGlobalPaymentOpen(false);
          setGlobalPaymentBanner({
            orgId: res.orgId,
            invoiceId: res.invoice._id,
            invoiceNumber: res.invoice.invoiceNumber,
            text: `Payment recorded for ${res.orgName} & GST Tax Invoice ${res.invoice.invoiceNumber} created.`,
          });
          refreshSidebarCounts();
          setSelectedOrgId(res.orgId);
        }}
      />
    </div>
  );
}
