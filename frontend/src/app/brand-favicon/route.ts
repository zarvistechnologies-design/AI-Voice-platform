import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

import { requestBrandConfig } from "@/lib/brandServer";

export const dynamic = "force-dynamic";

function fallbackBrandSvg(productName: string, primaryColor: string) {
  const letter = (productName.trim().slice(0, 1) || "V").toUpperCase().replace(/[^A-Z0-9]/g, "") || "V";
  const bg = /^#[0-9a-fA-F]{3,8}$/.test(primaryColor.trim()) ? primaryColor.trim() : "#111113";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${bg}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="Arial,sans-serif" font-size="34" font-weight="700">${letter}</text></svg>`;
}

export async function GET(request: Request) {
  const brand = await requestBrandConfig();

  if (brand.source === "platform") {
    try {
      const ico = await readFile(path.join(process.cwd(), "public", "vozon-favicon.ico"));
      return new NextResponse(ico, {
        status: 200,
        headers: {
          "Content-Type": "image/x-icon",
          "Cache-Control": "public, max-age=86400",
        },
      });
    } catch {
      return NextResponse.redirect(new URL("/vozon-favicon.ico", request.url), 302);
    }
  }

  const rawIcon = brand.iconUrl || brand.logoDarkUrl || brand.logoUrl || "";
  const isVozonAsset = rawIcon.includes("logo_2.svg")
    || rawIcon.includes("vozon-logo.svg")
    || rawIcon.includes("vozon-mark");

  if (rawIcon && !isVozonAsset && /^https:\/\//i.test(rawIcon)) {
    try {
      const upstream = await fetch(rawIcon, {
        next: { revalidate: 300 },
        signal: AbortSignal.timeout(5000),
      });
      if (upstream.ok) {
        const buffer = await upstream.arrayBuffer();
        const contentType = upstream.headers.get("content-type") || "image/png";
        return new NextResponse(buffer, {
          status: 200,
          headers: {
            "Content-Type": contentType,
            "Cache-Control": "public, max-age=300",
          },
        });
      }
    } catch {
      // Fall through to clean brand monogram SVG
    }
  }

  const svg = fallbackBrandSvg(brand.productName, brand.colors.primary);
  return new NextResponse(svg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
