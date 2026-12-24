"use client";

import Link from "next/link";
import { BrandLogo } from "@/components/ui/BrandLogo";
import type { AdminSection } from "@/lib/adminApi";

export type SidebarNavItem = {
  id: AdminSection;
  label: string;
  description: string;
  badge?: number | string;
};

function NavIcon({ id }: { id: AdminSection }) {
  const cls = "size-4 shrink-0 fill-none stroke-current stroke-[1.85]";
  if (id === "overview") {
    return (
      <svg className={cls} viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 19V11M10 19V5M16 19V9M22 19H2" />
      </svg>
    );
  }
  if (id === "users") {
    return (
      <svg className={cls} viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M16 21v-1.5a4.5 4.5 0 0 0-4.5-4.5h-5A4.5 4.5 0 0 0 2 19.5V21" />
        <circle cx="9" cy="7.5" r="4" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M22 21v-1.5a4.5 4.5 0 0 0-3-4.24M16 3.5a4 4 0 0 1 0 7.75" />
      </svg>
    );
  }
  if (id === "plans") {
    return (
      <svg className={cls} viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M9 14h6" />
      </svg>
    );
  }
  if (id === "operations") {
    return (
      <svg className={cls} viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 12h4l2.5-6 4 12 2.5-6H21" />
      </svg>
    );
  }
  if (id === "economics") {
    return (
      <svg className={cls} viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 8.5c-.7-.7-1.6-1-2.8-1-1.6 0-2.8.8-2.8 2 0 3 5.8 1.3 5.8 4.4 0 1.2-1.2 2.1-3 2.1-1.3 0-2.4-.4-3.2-1.1M12 6v12" />
      </svg>
    );
  }
  if (id === "invoices") {
    return (
      <svg className={cls} viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M6 3h9l4 4v14l-3-1.5L13 21l-3-1.5L7 21l-3-1.5V5a2 2 0 0 1 2-2Z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 9h6M9 13h6M9 17h4" />
      </svg>
    );
  }
  if (id === "white-label") {
    return (
      <svg className={cls} viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 21V6a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v15M14 10h5a2 2 0 0 1 2 2v9M2 21h20M7 8h2M7 12h2M7 16h2" />
      </svg>
    );
  }
  if (id === "support") {
    return (
      <svg className={cls} viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 13a8 8 0 0 1 16 0v3a2 2 0 0 1-2 2h-2v-6h4M4 13v3a2 2 0 0 0 2 2h2v-6H4" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M18 18v1a3 3 0 0 1-3 3h-3" />
      </svg>
    );
  }
  if (id === "emails") {
    return (
      <svg className={cls} viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path strokeLinecap="round" strokeLinejoin="round" d="m3 7 9 6 9-6" />
      </svg>
    );
  }
  if (id === "team") {
    return (
      <svg className={cls} viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Zm7 8v-1.2A3.8 3.8 0 0 0 15.2 15H8.8A3.8 3.8 0 0 0 5 18.8V20" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M18 8a2.5 2.5 0 0 1 0 5M21 20v-1a3 3 0 0 0-2.2-2.9" />
      </svg>
    );
  }
  return (
    <svg className={cls} viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3 4.5 6v5.2c0 4.8 3 8.1 7.5 9.8 4.5-1.7 7.5-5 7.5-9.8V6L12 3Z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="m9 12 2 2 4-4" />
    </svg>
  );
}

export function AdminSidebar({
  activeSection,
  onSelectSection,
  items,
  adminName,
  adminEmail,
  adminRoleLabel = "Super Admin",
  mobileOpen,
  onCloseMobile,
  onLogout,
}: {
  activeSection: AdminSection;
  onSelectSection: (section: AdminSection) => void;
  items: SidebarNavItem[];
  adminName: string;
  adminEmail: string;
  adminRoleLabel?: string;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onLogout: () => void;
}) {
  const initials =
    adminName
      .split(/\s+/)
      .map((p) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "SA";

  const sidebarBody = (
    <div className="flex h-full flex-col border-r border-[#eaeaea] bg-white text-[#171717]">
      <div className="flex items-center justify-between border-b border-[#eaeaea] px-5 py-4">
        <div className="flex items-center gap-2.5">
          <BrandLogo showWebsiteLogo />
          <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-700">
            Admin
          </span>
        </div>
        <button
          aria-label="Close navigation"
          className="rounded-lg p-1.5 text-[#71717a] hover:bg-[#f4f4f5] hover:text-[#171717] lg:hidden"
          onClick={onCloseMobile}
          type="button"
        >
          ✕
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4">
        <p className="px-2.5 pb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
          Management
        </p>
        <nav className="grid gap-1" aria-label="Admin sidebar navigation">
          {items.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectSection(item.id);
                  onCloseMobile();
                }}
                className={`group flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${
                  active
                    ? "bg-[#2563eb] text-white shadow-[0_2px_8px_rgba(37,99,235,0.22)]"
                    : "text-[#52525b] hover:bg-[#f4f4f5] hover:text-[#171717]"
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`grid size-7 shrink-0 place-items-center rounded-md transition-colors ${
                      active
                        ? "bg-white/15 text-white"
                        : "bg-[#f4f4f5] text-[#52525b] group-hover:bg-white group-hover:text-[#2563eb]"
                    }`}
                  >
                    <NavIcon id={item.id} />
                  </span>
                  <div className="min-w-0">
                    <span className="block truncate text-[13px] font-semibold">{item.label}</span>
                    <span
                      className={`block truncate text-[11px] ${
                        active ? "text-blue-100" : "text-[#71717a]"
                      }`}
                    >
                      {item.description}
                    </span>
                  </div>
                </div>
                {item.badge !== undefined ? (
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-[#f4f4f5] text-[#52525b] group-hover:bg-blue-50 group-hover:text-[#2563eb]"
                    }`}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="mt-5 border-t border-[#eaeaea] pt-4">
          <p className="px-2.5 pb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
            Quick Links
          </p>
          <div className="grid gap-1">
            <Link
              href="/platform-admin/white-label"
              className="flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium text-[#52525b] transition hover:bg-[#f4f4f5] hover:text-[#2563eb]"
            >
              <span>White-Label Configurator</span>
              <span className="text-[#a1a1aa]">↗</span>
            </Link>
            <Link
              href="/dashboard/agents"
              className="flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium text-[#52525b] transition hover:bg-[#f4f4f5] hover:text-[#2563eb]"
            >
              <span>Main App Dashboard</span>
              <span className="text-[#a1a1aa]">↗</span>
            </Link>
          </div>
        </div>
      </div>

      <div className="border-t border-[#eaeaea] bg-[#fafafa] p-3.5">
        <div className="flex items-center gap-2.5 rounded-lg border border-[#eaeaea] bg-white p-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#2563eb] text-xs font-bold text-white">
            {initials}
          </span>
          <div className="min-w-0 flex-1">
            <strong className="block truncate text-xs font-semibold text-[#171717]">{adminName}</strong>
            <span className="block truncate text-[11px] text-[#71717a]">{adminEmail}</span>
            <span className="mt-0.5 inline-block rounded bg-blue-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#2563eb]">
              {adminRoleLabel}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="mt-2 w-full rounded-lg border border-[#eaeaea] bg-white py-1.5 text-xs font-medium text-[#52525b] transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
        >
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:sticky lg:top-0 lg:block lg:h-screen lg:w-[268px] lg:shrink-0">
        {sidebarBody}
      </aside>
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-[280px] max-w-[85vw] shadow-2xl">{sidebarBody}</div>
          <button
            aria-label="Close menu backdrop"
            className="flex-1 bg-slate-900/30 backdrop-blur-xs"
            onClick={onCloseMobile}
            type="button"
          />
        </div>
      ) : null}
    </>
  );
}
