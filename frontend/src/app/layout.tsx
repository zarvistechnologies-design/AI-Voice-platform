import type { Metadata, Viewport } from "next";
import { Geist_Mono, Roboto } from "next/font/google";
import Script from "next/script";
import type { CSSProperties } from "react";

import { BrandProvider } from "@/components/branding/BrandProvider";
import { ThemeRouteSync } from "@/components/layout/ThemeRouteSync";
import { requestBrandConfig } from "@/lib/brandServer";

import "./globals.css";

const roboto = Roboto({
  variable: "--font-site-sans",
  weight: ["400", "500", "700", "900"],
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-commit-mono",
  subsets: ["latin"],
  preload: false,
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

const platformMetadata: Metadata = {
  metadataBase: new URL("https://www.vozon.ai"),
  title: {
    default: "Vozon | Multichannel Agentic AI Platform",
    template: "%s | Vozon",
  },
  description: "The multichannel agentic AI platform for autonomous agents across voice, WhatsApp, and web chat—reason over context, call live tools, and execute end-to-end workflows.",
  applicationName: "Vozon",
  icons: {
    icon: [
      { url: "/vozon-favicon.ico", sizes: "any" },
      { url: "/icons/vozon-mark-192.png", type: "image/png", sizes: "192x192" },
      { url: "/icons/vozon-mark-512.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [
      { url: "/icons/vozon-mark-180.png", type: "image/png", sizes: "180x180" },
    ],
  },
  keywords: ["multichannel agentic platform", "agentic AI platform", "autonomous AI agents", "AI voice agent", "WhatsApp AI agent", "workflow automation"],
  authors: [{ name: "Vozon", url: "https://www.vozon.ai" }],
  creator: "Vozon",
  publisher: "Vozon",
  openGraph: { type: "website", locale: "en_US", url: "/", siteName: "Vozon", title: "Multichannel Agentic AI Platform | Vozon", description: "Deploy autonomous AI agents across voice, WhatsApp, and web chat that reason, call tools, and automate workflows.", images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Vozon multichannel agentic AI platform" }] },
  twitter: { card: "summary_large_image", title: "Multichannel Agentic AI Platform | Vozon", description: "Deploy autonomous AI agents across voice, WhatsApp, and web chat that reason, call tools, and automate workflows.", images: ["/opengraph-image"] },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } },
  category: "technology",
  other: {
    "facebook-domain-verification": "hs7xv0aby3bor2uybe6y440jg6wnkk",
  },
};

function safeMetadataBase(hostname: string) {
  try {
    return new URL(`https://${hostname || "www.vozon.ai"}`);
  } catch {
    return new URL("https://www.vozon.ai");
  }
}

function fallbackBrandFaviconDataUri(productName: string, primaryColor: string) {
  const letter = (productName.trim().slice(0, 1) || "V").toUpperCase().replace(/[^A-Z0-9]/g, "") || "V";
  const bg = /^#[0-9a-fA-F]{3,8}$/.test(primaryColor.trim()) ? primaryColor.trim() : "#111113";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${bg}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="Arial,sans-serif" font-size="34" font-weight="700">${letter}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export async function generateMetadata(): Promise<Metadata> {
  const brand = await requestBrandConfig();
  if (brand.source === "platform") return platformMetadata;
  const rawIcon = brand.iconUrl || brand.logoDarkUrl || brand.logoUrl || "";
  const isVozonAsset = rawIcon.includes("logo_2.svg") || rawIcon.includes("vozon-logo.svg") || rawIcon.includes("vozon-mark");
  const faviconUrl = (!rawIcon || isVozonAsset)
    ? fallbackBrandFaviconDataUri(brand.productName, brand.colors.primary)
    : rawIcon;
  return {
    metadataBase: safeMetadataBase(brand.hostname),
    title: { default: `${brand.productName} | AI Voice Platform`, template: `%s | ${brand.productName}` },
    description: "Build multilingual AI phone agents for inbound and outbound calls, lead qualification, appointment booking, customer support, and workflow automation.",
    icons: {
      icon: [{ url: faviconUrl }],
      apple: [{ url: faviconUrl }],
      shortcut: [{ url: faviconUrl }],
    },
    keywords: ["AI voice agent", "AI phone agent", "voice AI platform", "automated phone calls", "AI receptionist", "call automation"],
    authors: [{ name: brand.companyName, url: brand.support.websiteUrl || undefined }],
    creator: brand.companyName,
    publisher: brand.companyName,
    openGraph: { type: "website", locale: "en_US", url: "/", siteName: brand.productName, title: `${brand.productName} AI Voice Platform`, description: "Build and operate production AI voice agents." },
    twitter: { card: "summary_large_image", title: `${brand.productName} AI Voice Platform`, description: "Build multilingual AI phone agents for production workflows." },
    robots: { index: false, follow: false, nocache: true },
    category: "technology",
    other: {
      "facebook-domain-verification": "hs7xv0aby3bor2uybe6y440jg6wnkk",
    },
  };
}

function platformStructuredData() {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", "@id": "https://www.vozon.ai/#organization", name: "Vozon", url: "https://www.vozon.ai/", logo: "https://www.vozon.ai/images/vozon-logo.svg", email: "hello@vozon.ai" },
      { "@type": "WebSite", "@id": "https://www.vozon.ai/#website", url: "https://www.vozon.ai/", name: "Vozon", description: "AI voice agents for inbound and outbound phone call automation.", publisher: { "@id": "https://www.vozon.ai/#organization" }, inLanguage: "en" },
    ],
  }).replace(/</g, "\\u003c");
}

function MetaPixel() {
  return (
    <>
      <Script
        id="meta-pixel"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{
          __html: `!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '1394172395546382');
fbq('track', 'PageView');`,
        }}
      />
      <noscript>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          height="1"
          width="1"
          style={{ display: "none" }}
          src="https://www.facebook.com/tr?id=1394172395546382&ev=PageView&noscript=1"
          alt=""
        />
      </noscript>
    </>
  );
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const brand = await requestBrandConfig();
  const fontClasses = `${roboto.variable} ${geistMono.variable} h-full scroll-smooth antialiased`;
  if (brand.source === "platform") {
    return (
      <html
        lang="en"
        suppressHydrationWarning
        data-dashboard-theme="light"
        data-scroll-behavior="smooth"
        className={fontClasses}
      >
        <head>
          <meta name="facebook-domain-verification" content="hs7xv0aby3bor2uybe6y440jg6wnkk" />
          <script async src="https://www.googletagmanager.com/gtag/js?id=G-C4ZBBGK9SP" />
          <script
            dangerouslySetInnerHTML={{
              __html: `window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', 'G-C4ZBBGK9SP');`,
            }}
          />
          <script
            dangerouslySetInnerHTML={{
              __html: `(function(){try{document.documentElement.setAttribute("data-dashboard-theme","light");document.documentElement.classList.remove("dark");localStorage.removeItem("vozon_dashboard_theme");}catch(e){}})()`,
            }}
          />
        </head>
        <body className="flex min-h-full flex-col bg-background text-foreground">
          <ThemeRouteSync />
          <MetaPixel />
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: platformStructuredData() }} />
          <BrandProvider brand={brand}>{children}</BrandProvider>
        </body>
      </html>
    );
  }

  const brandStyle = {
    "--brand-primary": brand.colors.primary,
    "--brand-secondary": brand.colors.secondary,
    "--brand-accent": brand.colors.accent,
    "--brand-surface": brand.colors.surface,
  } as CSSProperties;
  const iconTarget = brand.iconUrl || brand.logoDarkUrl || brand.logoUrl;
  const isVozonIcon = iconTarget.includes("logo_2.svg") || iconTarget.includes("vozon-logo.svg") || iconTarget.includes("vozon-mark");
  const effectiveIconTarget = (!iconTarget || isVozonIcon)
    ? fallbackBrandFaviconDataUri(brand.productName, brand.colors.primary)
    : iconTarget;

  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-brand-source="white_label"
      data-dashboard-theme="light"
      data-scroll-behavior="smooth"
      className={fontClasses}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{document.documentElement.setAttribute("data-dashboard-theme","light");document.documentElement.classList.remove("dark");localStorage.removeItem("vozon_dashboard_theme");document.querySelectorAll("link[rel~='icon'],link[rel='shortcut icon'],link[rel='apple-touch-icon']").forEach(function(el){if((el.getAttribute("href")||"").indexOf("favicon.ico")!==-1||(el.getAttribute("href")||"").indexOf("vozon")!==-1){el.parentNode&&el.parentNode.removeChild(el);}});}catch(e){}})()`,
          }}
        />
        <link rel="icon" href={effectiveIconTarget} />
        <link rel="shortcut icon" href={effectiveIconTarget} />
        <link rel="apple-touch-icon" href={effectiveIconTarget} />
      </head>
      <body className="flex min-h-full flex-col bg-background text-foreground" style={brandStyle}>
        <ThemeRouteSync />
        <BrandProvider brand={brand}>{children}</BrandProvider>
      </body>
    </html>
  );
}
