"use client";

import { useEffect, useState } from "react";
import { API_URL } from "@/lib/apiBase";

type Announcement = {
  enabled: boolean;
  tone: "info" | "success" | "warning";
  title: string;
  message: string;
  ctaLabel: string;
  ctaUrl: string;
  updatedAt: string;
};

export function DashboardAnnouncementBanner({
  className = "",
}: {
  className?: string;
}) {
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const [dismissedAt, setDismissedAt] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`${API_URL}/api/public/announcement`, { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { announcement?: Announcement | null } | null) => {
        if (!active || !data?.announcement) return;
        try {
          const seen = sessionStorage.getItem("vozon:dismissed-announcement");
          if (seen && seen === data.announcement.updatedAt) return;
        } catch {
          // ignore storage errors
        }
        setAnnouncement(data.announcement);
      })
      .catch(() => {
        // non-blocking banner
      });
    return () => {
      active = false;
    };
  }, []);

  if (!announcement || dismissedAt === announcement.updatedAt) return null;

  const toneStyle =
    announcement.tone === "warning"
      ? "border-amber-200 bg-amber-50 text-amber-950"
      : announcement.tone === "success"
        ? "border-emerald-200 bg-emerald-50 text-emerald-950"
        : "border-teal-200 bg-teal-50 text-teal-950";

  return (
    <div className={`border-b px-4 py-2.5 text-xs transition-[padding] duration-300 ${toneStyle} ${className}`} role="status">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {announcement.title ? <strong className="font-bold">{announcement.title}</strong> : null}
          {announcement.message ? <span>{announcement.message}</span> : null}
          {announcement.ctaLabel && announcement.ctaUrl ? (
            <a
              href={announcement.ctaUrl}
              className="font-bold underline underline-offset-2"
              target={/^https?:\/\//i.test(announcement.ctaUrl) ? "_blank" : undefined}
              rel={/^https?:\/\//i.test(announcement.ctaUrl) ? "noopener noreferrer" : undefined}
            >
              {announcement.ctaLabel} →
            </a>
          ) : null}
        </div>
        <button
          type="button"
          aria-label="Dismiss announcement"
          onClick={() => {
            setDismissedAt(announcement.updatedAt);
            try {
              sessionStorage.setItem("vozon:dismissed-announcement", announcement.updatedAt);
            } catch {
              // ignore
            }
          }}
          className="rounded px-1.5 py-0.5 text-xs font-bold opacity-70 hover:opacity-100"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
