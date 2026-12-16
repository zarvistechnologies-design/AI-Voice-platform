"use client";

import Link from "next/link";
import { useState } from "react";
import "./DeveloperApiSection.css";

type SnippetKey = "node" | "python" | "curl" | "mcp" | "whatsapp";

const snippets: Record<
  SnippetKey,
  { label: string; filename: string; response: string; lines: Array<{ text: string; tone?: "comment" | "key" | "str" | "kw" }> }
> = {
  node: {
    label: "Node.js",
    filename: "trigger-call.mjs",
    response: "200 OK · Call dispatched in 34ms",
    lines: [
      { text: 'const res = await fetch("https://api.vozon.ai/v1/calls/outbound", {', tone: "kw" },
      { text: '  method: "POST",', tone: "str" },
      { text: '  headers: { Authorization: `Bearer ${process.env.VOZON_API_KEY}` },', tone: "key" },
      { text: "  body: JSON.stringify({", tone: "kw" },
      { text: '    agent_id: "agt_isha_recovery_v2",', tone: "str" },
      { text: '    to: "+919876543210",', tone: "str" },
      { text: '    variables: { customer_name: "Ananya", pending_due: "50,000" },', tone: "key" },
      { text: "  }),", tone: "kw" },
      { text: "});", tone: "kw" },
    ],
  },
  python: {
    label: "Python",
    filename: "call_agent.py",
    response: "200 OK · Call ID call_89f1c2 queued",
    lines: [
      { text: "import requests", tone: "kw" },
      { text: 'url = "https://api.vozon.ai/v1/calls/outbound"', tone: "str" },
      { text: "payload = {", tone: "kw" },
      { text: '    "agent_id": "agt_isha_recovery_v2",', tone: "str" },
      { text: '    "to_number": "+919876543210",', tone: "str" },
      { text: '    "from_number": "+918071579839",', tone: "str" },
      { text: '    "context": {"language": "Hinglish", "balance": "50,000"},', tone: "key" },
      { text: "}", tone: "kw" },
      { text: 'requests.post(url, json=payload, headers={"Authorization": "Bearer <key>"})', tone: "key" },
    ],
  },
  curl: {
    label: "cURL",
    filename: "terminal.sh",
    response: "200 OK · Webhook & transcript stream active",
    lines: [
      { text: "curl -X POST https://api.vozon.ai/v1/calls/outbound \\", tone: "kw" },
      { text: '  -H "Authorization: Bearer $VOZON_API_KEY" \\', tone: "key" },
      { text: '  -H "Content-Type: application/json" \\', tone: "key" },
      { text: "  -d '{", tone: "str" },
      { text: '    "agent_id": "agt_isha_recovery_v2",', tone: "str" },
      { text: '    "to": "+919876543210",', tone: "str" },
      { text: '    "whatsapp_fallback": true', tone: "key" },
      { text: "  }'", tone: "str" },
    ],
  },
  mcp: {
    label: "Vozon MCP",
    filename: "mcp-config.json",
    response: "MCP connected · Cursor & Claude ready",
    lines: [
      { text: "{", tone: "kw" },
      { text: '  "mcpServers": {', tone: "key" },
      { text: '    "vozon": {', tone: "key" },
      { text: '      "command": "npx",', tone: "str" },
      { text: '      "args": ["-y", "@vozon-ai/mcp-server"],', tone: "str" },
      { text: '      "env": { "VOZON_API_KEY": "vz_live_••••••••" }', tone: "key" },
      { text: "    }", tone: "kw" },
      { text: "  }", tone: "kw" },
      { text: "}", tone: "kw" },
    ],
  },
  whatsapp: {
    label: "WhatsApp API",
    filename: "send-flow.ts",
    response: "200 OK · Interactive WhatsApp flow delivered",
    lines: [
      { text: 'await vozon.whatsapp.sendFlow({', tone: "kw" },
      { text: '  phoneNumberId: "wa_clinic_01",', tone: "str" },
      { text: '  to: "+919876543210",', tone: "str" },
      { text: '  template: "appointment_slot_picker",', tone: "str" },
      { text: '  reminderBeforeMinutes: 240,', tone: "key" },
      { text: "});", tone: "kw" },
    ],
  },
};

const steps = [
  {
    id: "Step 01",
    title: "Connect Account",
    desc: "Instant API key & MCP auth",
    icon: "🔑",
  },
  {
    id: "Step 02",
    title: "Configure Agent",
    desc: "Prompt, voice & workflows",
    icon: "🎛",
  },
  {
    id: "Step 03",
    title: "Click to Call",
    desc: "Launch live AI calls",
    icon: "📞",
  },
] as const;

export function DeveloperApiSection() {
  const [activeTab, setActiveTab] = useState<SnippetKey>("python");
  const [activeStep, setActiveStep] = useState(0);
  const [copied, setCopied] = useState(false);

  const snippet = snippets[activeTab];

  const handleCopy = async () => {
    const code = snippet.lines.map((l) => l.text).join("\n");
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="vozon-dev-api" aria-labelledby="vozon-dev-api-title">
      <div className="vozon-dev-api__inner">
        {/* Top Centered Header & CTAs */}
        <header className="vozon-dev-api__header">
          <span className="vozon-dev-api__eyebrow">&lt;/&gt; DEVELOPER API &amp; MCP</span>
          <h2 id="vozon-dev-api-title">
            Built for developers, easy for every team.
          </h2>
          <p className="vozon-dev-api__sub">
            Trigger Voice AI calls, launch interactive WhatsApp flows, or connect Claude &amp; Cursor through Vozon MCP.
          </p>

          <div className="vozon-dev-api__links">
            <Link href="/signup" className="vozon-dev-api__btn-primary">
              Get your API key <span aria-hidden="true">→</span>
            </Link>
            <Link href="/docs" className="vozon-dev-api__btn-ghost">
              Read API docs <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </header>

        {/* Hero-Echo 3-Column Composition: Floating Pastel Micro-Cards + Centered Dark IDE */}
        <div className="vozon-dev-api__showcase">
          {/* Left Floating Column */}
          <div className="vozon-dev-api__wing is-left">
            <div className="vozon-dev-api__pill is-mint">
              <span className="vozon-dev-api__pill-dot" aria-hidden="true" />
              <span>38ms API · 99.98% Uptime</span>
            </div>
            <button
              type="button"
              className={`vozon-dev-api__step-card ${activeStep === 0 ? "is-active" : ""}`}
              onMouseEnter={() => setActiveStep(0)}
              onClick={() => setActiveStep(0)}
            >
              <span className="vozon-dev-api__step-icon" aria-hidden="true">{steps[0].icon}</span>
              <span className="vozon-dev-api__step-copy">
                <strong>{steps[0].id} · {steps[0].title}</strong>
                <small>{steps[0].desc}</small>
              </span>
            </button>
          </div>

          {/* Center Dark Obsidian IDE */}
          <div className="vozon-dev-api__console">
            <div className="vozon-dev-api__console-bar">
              <div className="vozon-dev-api__dots" aria-hidden="true">
                <span className="is-red" />
                <span className="is-yellow" />
                <span className="is-green" />
              </div>
              <div className="vozon-dev-api__tabs" role="tablist" aria-label="Code language examples">
                {(Object.keys(snippets) as SnippetKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === key}
                    className={activeTab === key ? "is-active" : ""}
                    onClick={() => setActiveTab(key)}
                  >
                    {snippets[key].label}
                  </button>
                ))}
              </div>
              <button type="button" className="vozon-dev-api__copy" onClick={handleCopy} aria-label="Copy code snippet">
                {copied ? "Copied ✓" : "Copy"}
              </button>
            </div>

            <div className="vozon-dev-api__code-body" role="tabpanel">
              <pre>
                <code>
                  {snippet.lines.map((line, i) => (
                    <span key={`${activeTab}-${i}`} className={`vozon-code-line ${line.tone ? `is-${line.tone}` : ""}`}>
                      <i>{i + 1}</i>
                      <span>{line.text}</span>
                    </span>
                  ))}
                </code>
              </pre>
            </div>

            <div className="vozon-dev-api__console-foot">
              <span className="vozon-dev-api__status-dot" aria-hidden="true" />
              <span>{snippet.response}</span>
            </div>
          </div>

          {/* Right Floating Column */}
          <div className="vozon-dev-api__wing is-right">
            <div className="vozon-dev-api__pill is-yellow">
              <span>Voice + WhatsApp + MCP</span>
            </div>
            {steps.slice(1).map((step, idx) => {
              const stepIdx = idx + 1;
              return (
                <button
                  key={step.id}
                  type="button"
                  className={`vozon-dev-api__step-card ${activeStep === stepIdx ? "is-active" : ""}`}
                  onMouseEnter={() => setActiveStep(stepIdx)}
                  onClick={() => setActiveStep(stepIdx)}
                >
                  <span className="vozon-dev-api__step-icon" aria-hidden="true">{step.icon}</span>
                  <span className="vozon-dev-api__step-copy">
                    <strong>{step.id} · {step.title}</strong>
                    <small>{step.desc}</small>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
