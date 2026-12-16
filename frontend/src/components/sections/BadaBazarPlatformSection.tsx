"use client";

import { useEffect, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import "./BadaBazarPlatformSection.css";

const products = [
  {
    title: "AI Agent Builder",
    detail: "Set the agent’s role, attach PDFs & knowledge, pick ultra-low latency voice, and wire live tools.",
    icon: "✳",
    href: "/product/ai-voice-agent",
    visual: "builder",
  },
  {
    title: "WhatsApp Agent Builder",
    detail: "Design node-based WhatsApp flows with triggers, AI intent routing, interactive flows, and CRM handoff.",
    icon: "◉",
    href: "/product/whatsapp-bot",
    visual: "whatsapp",
  },
  {
    title: "AI Voice Agents",
    detail: "Answer live calls, execute calendar & CRM tools mid-conversation, and fire WhatsApp follow-ups automatically.",
    icon: "⌁",
    href: "/product/ai-voice-agent",
    visual: "voice",
  },
  {
    title: "Automation Builder",
    detail: "Use Vozon’s visual node studio to orchestrate calls, conditionals, WhatsApp messages, payments, and CRM sync.",
    icon: "⌘",
    href: "/product/workflows",
    visual: "automation",
  },
  {
    title: "Conversation Insights",
    detail: "Track live call volume trends, completion rate, latency, sentiment, and transcript QA in one analytics view.",
    icon: "◌",
    href: "/product",
    visual: "insights",
  },
  {
    title: "Integrations & APIs",
    detail: "Stream real-time JSON events from webhooks and telephony through Vozon’s API router to every CRM & calendar.",
    icon: "↗",
    href: "/integrations",
    visual: "integrations",
  },
] as const;

const STUDIO_BLOCKS = [
  { type: "trigger", icon: "✦", label: "Start when" },
  { type: "call", icon: "☎", label: "AI Voice Call" },
  { type: "whatsapp", icon: "◉", label: "Send WhatsApp" },
  { type: "decision", icon: "✧", label: "AI Router" },
  { type: "condition", icon: "⑂", label: "Conditional" },
  { type: "calendar", icon: "▦", label: "Book Slot" },
  { type: "crm", icon: "▥", label: "Sync CRM" },
] as const;

/** Shared clean floating card container wrapping each product showcase panel. */
function MacWindowCard({
  title,
  subtitle,
  status,
  statusTone = "blue",
  caption,
  children,
}: {
  title: string;
  subtitle: string;
  status: ReactNode;
  statusTone?: "blue" | "green";
  caption: string;
  children: ReactNode;
}) {
  return (
    <div className="vp-canvas">
      <div className="vp-topline">
        <div className="vp-card-id">
          <span className="vp-card-avatar" aria-hidden="true">
            <span />
          </span>
          <strong className="vp-card-title">{title}</strong>
          <span className="vp-card-tag">{subtitle}</span>
        </div>
        <span className={`vp-status-text ${statusTone === "green" ? "is-green" : "is-blue"}`}>
          {status}
        </span>
      </div>
      <div className="vp-win-body">
        {children}
        <div className="vp-caption-bar">{caption}</div>
      </div>
    </div>
  );
}

function ProductVisual({ kind }: { kind: string }) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    setStep(0);
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const timer = window.setInterval(() => {
      setStep((prev) => (prev + 1) % 4);
    }, 1700);
    return () => window.clearInterval(timer);
  }, [kind]);

  /* ------------------------------------------------------------------------
     1. AI AGENT BUILDER: Fixed-Height Stages -> Exact Bus Wires -> Runtime
     ------------------------------------------------------------------------ */
  if (kind === "builder") {
    const stages = [
      { id: "01", title: "Role & Instructions", sub: "Admissions advisor · Natural tone", tag: "Prompt" },
      { id: "02", title: "Knowledge Base", sub: "Course_Guide_2026.pdf · Indexed", tag: "Docs" },
      { id: "03", title: "Voice & Latency", sub: "Vini (Hindi + English) · 340ms", tag: "Audio" },
      { id: "04", title: "Connected Tools", sub: "check_calendar(), sync_crm()", tag: "Tools" },
    ];
    const runtimeLogs = [
      "Persona & guardrails loaded",
      "Retrieved Course_Guide_2026.pdf (42ms)",
      "Streaming voice response @ 340ms",
      "calendar.book('Thu 11:30 AM') succeeded",
    ];
    const rowCenters = [33, 99, 165, 231];

    return (
      <MacWindowCard
        title="Agent Studio"
        subtitle="Build to Runtime"
        status={<><i /> Step {step + 1} active</>}
        caption="Prompt, docs, voice, and live tools compile straight into the runtime stream."
      >
        <div className="vp-builder-grid">
          <div className="vp-builder-list">
            {stages.map((s, idx) => (
              <div key={s.id} className={`vp-list-row ${step === idx ? "is-active" : step > idx ? "is-done" : ""}`}>
                <span className="vp-row-idx">{s.id}</span>
                <div className="vp-row-copy">
                  <b>{s.title}</b>
                  <small>{s.sub}</small>
                </div>
                <span className="vp-row-tag">{s.tag}</span>
              </div>
            ))}
          </div>

          <div className="vp-bridge-svg" aria-hidden="true">
            <svg viewBox="0 0 72 264" fill="none">
              {rowCenters.map((y, idx) => {
                const d = `M 0 ${y} C 34 ${y}, 38 132, 72 132`;
                const isActive = step === idx;
                return (
                  <g key={y}>
                    <path d={d} className={`vp-wire ${isActive ? "is-blue" : ""}`} />
                    <circle cx="2.5" cy={y} r="2.5" fill={isActive ? "#155dfc" : "#cbd5e1"} />
                    {isActive && (
                      <circle r="3.5" fill="#155dfc">
                        <animateMotion dur="1.1s" repeatCount="indefinite" path={d} />
                      </circle>
                    )}
                  </g>
                );
              })}
              <circle cx="69.5" cy="132" r="3" fill="#155dfc" />
            </svg>
          </div>

          <div className="vp-runtime-col">
            <div className="vp-runtime-top">
              <span className="vp-dot-avatar">V</span>
              <div>
                <b>Vozon Voice Runtime</b>
                <small>Live agent simulation</small>
              </div>
              <span className="vp-live-label"><i /> Live</span>
            </div>

            <div className="vp-wave-line" aria-hidden="true">
              {Array.from({ length: 26 }, (_, i) => (
                <i key={i} style={{ "--d": `${i * -0.06}s` } as CSSProperties} />
              ))}
            </div>

            <blockquote className="vp-quote-line">
              “Yes, admissions are open! I have reserved Thursday at 11:30 AM for your campus visit.”
            </blockquote>

            <div className="vp-trace-list">
              {runtimeLogs.map((log, idx) => (
                <div key={log} className={`vp-trace-item ${step >= idx ? "is-on" : ""}`}>
                  <i />
                  <span>{log}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </MacWindowCard>
    );
  }

  /* ------------------------------------------------------------------------
     2. WHATSAPP AGENT BUILDER: Flush Connected Flow -> Crisp Live Chat Thread
     ------------------------------------------------------------------------ */
  if (kind === "whatsapp") {
    return (
      <MacWindowCard
        title="WhatsApp Flow Maker"
        subtitle="Trigger to Reply"
        statusTone="green"
        status={<><Image src="/images/integrations/whatsapp.svg" alt="" width={13} height={13} /> Cloud API</>}
        caption="Logic runs on the canvas while customers experience a natural WhatsApp thread."
      >
        <div className="vp-wa-split">
          <div className="vp-wa-graph">
            <svg className="vp-wa-wires" viewBox="0 0 360 308" fill="none" aria-hidden="true">
              <defs>
                <marker id="wa-arr-slate" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                  <path d="M1 1 L5 3 L1 5" fill="none" stroke="#94a3b8" strokeWidth="1.4" />
                </marker>
                <marker id="wa-arr-blue" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                  <path d="M1 1 L5 3 L1 5" fill="none" stroke="#155dfc" strokeWidth="1.5" />
                </marker>
                <marker id="wa-arr-green" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                  <path d="M1 1 L5 3 L1 5" fill="none" stroke="#16a34a" strokeWidth="1.5" />
                </marker>
              </defs>

              <path
                d="M 180 72 L 180 114"
                className={`vp-wire ${step >= 1 ? "is-green" : ""}`}
                markerEnd={step >= 1 ? "url(#wa-arr-green)" : "url(#wa-arr-slate)"}
              />
              <path
                d="M 180 180 C 180 206, 87 204, 87 230"
                className={`vp-wire ${step >= 2 ? "is-blue" : ""}`}
                markerEnd={step >= 2 ? "url(#wa-arr-blue)" : "url(#wa-arr-slate)"}
              />
              <path
                d="M 180 180 C 180 206, 273 204, 273 230"
                className={`vp-wire ${step >= 3 ? "is-green" : ""}`}
                markerEnd={step >= 3 ? "url(#wa-arr-green)" : "url(#wa-arr-slate)"}
              />

              {/* Exact flush port anchor dots on node borders */}
              <circle cx="180" cy="72" r="3" fill={step >= 1 ? "#16a34a" : "#94a3b8"} />
              <circle cx="180" cy="180" r="3" fill={step >= 2 ? "#155dfc" : "#94a3b8"} />

              {step === 0 && (
                <circle r="3.5" fill="#16a34a">
                  <animateMotion dur="1.15s" repeatCount="indefinite" path="M 180 72 L 180 114" />
                </circle>
              )}
              {step === 1 && (
                <circle r="3.5" fill="#155dfc">
                  <animateMotion dur="1.15s" repeatCount="indefinite" path="M 180 180 C 180 206, 87 204, 87 230" />
                </circle>
              )}
              {step >= 2 && (
                <circle r="3.5" fill="#16a34a">
                  <animateMotion dur="1.15s" repeatCount="indefinite" path="M 180 180 C 180 206, 273 204, 273 230" />
                </circle>
              )}
            </svg>

            <div className={`vp-chip-node ${step === 0 ? "is-active" : ""}`} style={{ left: 76, top: 8, width: 208 }}>
              <small>Trigger</small>
              <b>Inbound Reply</b>
              <span>“Reschedule Friday”</span>
            </div>

            <div className={`vp-chip-node ${step === 1 ? "is-active" : ""}`} style={{ left: 56, top: 116, width: 248 }}>
              <small>AI Router</small>
              <b>Detect Intent &amp; Free Slots</b>
              <span>Book Slot · Other Question</span>
            </div>

            <div className={`vp-chip-node ${step === 2 ? "is-active" : ""}`} style={{ left: 6, top: 232, width: 162 }}>
              <small>Flow</small>
              <b>Slot Picker</b>
              <span>11:30 AM · 2:00 PM</span>
            </div>

            <div className={`vp-chip-node is-green ${step === 3 ? "is-active" : ""}`} style={{ left: 192, top: 232, width: 162 }}>
              <small>Action</small>
              <b>Confirm &amp; Sync</b>
              <span>4hr reminder queued</span>
            </div>
          </div>

          <div className="vp-wa-surface">
            <div className="vp-wa-bar">
              <Image src="/images/integrations/whatsapp.svg" alt="" width={16} height={16} />
              <div>
                <b>Greenwood Clinic</b>
                <small>online</small>
              </div>
            </div>
            <div className="vp-wa-messages">
              <div className={`vp-msg is-user ${step === 0 ? "is-current" : ""} ${step >= 0 ? "is-on" : ""}`}>
                Hi, can I move my appointment to Friday?
                <time>10:42 AM</time>
              </div>
              <div className={`vp-msg is-bot ${step === 1 ? "is-current" : ""} ${step >= 1 ? "is-on" : ""}`}>
                Sure — we have <b>11:30 AM</b> or <b>2:00 PM</b> open.
                <time>10:42 AM</time>
              </div>
              <div className={`vp-msg is-user ${step === 2 ? "is-current" : ""} ${step >= 2 ? "is-on" : ""}`}>
                2:00 PM works!
                <time>10:43 AM</time>
              </div>
              <div className={`vp-msg is-bot ${step === 3 ? "is-current" : ""} ${step >= 3 ? "is-on" : ""}`}>
                Confirmed for Friday 2:00 PM. Reminder set.
                <time className="is-ticks">10:43 AM ✓✓</time>
              </div>
            </div>
          </div>
        </div>
      </MacWindowCard>
    );
  }

  /* ------------------------------------------------------------------------
     3. AI VOICE AGENTS: Flush Timeline (Call Divider -> Connector -> WhatsApp)
     ------------------------------------------------------------------------ */
  if (kind === "voice") {
    return (
      <MacWindowCard
        title="AI Voice Agent"
        subtitle="Call to Follow-up"
        statusTone="green"
        status={<><i /> Live Handoff</>}
        caption="Call intent and calendar booking carry directly into an automatic WhatsApp follow-up."
      >
        <div className="vp-voice-timeline">
          <div className={`vp-voice-col is-call ${step <= 1 ? "is-focus" : ""}`}>
            <div className="vp-col-head">
              <b>Incoming Call</b>
              <span>+91 98••• 4210 · 00:34</span>
            </div>
            <div className="vp-dialogue">
              <p><span>Customer</span> “Do you have a demo slot this Thursday?”</p>
              <p className="is-vini"><span>Vini AI</span> “I can book 11:30 AM or 2:00 PM for your team.”</p>
            </div>
            <div className="vp-wave-line is-thin" aria-hidden="true">
              {Array.from({ length: 28 }, (_, i) => (
                <i key={i} style={{ "--d": `${i * -0.05}s` } as CSSProperties} />
              ))}
            </div>
          </div>

          <div className="vp-mid-connector" aria-hidden="true">
            <svg viewBox="0 0 96 30" fill="none">
              <circle cx="2" cy="15" r="2.8" fill={step >= 1 ? "#155dfc" : "#cbd5e1"} />
              <path d="M 2 15 L 92 15" className={`vp-wire ${step >= 1 ? "is-blue" : ""}`} />
              <path d="M 86 10 L 93 15 L 86 20" stroke={step >= 1 ? "#155dfc" : "#cbd5e1"} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              {step === 1 && (
                <circle r="3.5" fill="#155dfc">
                  <animateMotion dur="0.95s" repeatCount="indefinite" path="M 2 15 L 92 15" />
                </circle>
              )}
            </svg>
            <div className="vp-context-list">
              <span className={step >= 1 ? "is-lit" : ""}>Demo intent</span>
              <span className={step >= 2 ? "is-lit" : ""}>Thu 11:30 AM</span>
            </div>
          </div>

          <div className={`vp-voice-col is-wa ${step >= 2 ? "is-focus" : ""}`}>
            <div className="vp-col-head">
              <Image src="/images/integrations/whatsapp.svg" alt="" width={16} height={16} />
              <b>WhatsApp Follow-Up</b>
            </div>
            <div className="vp-wa-note">
              Hi Ananya, your Vozon demo is booked for <b>Thursday at 11:30 AM</b>. Calendar invite sent.
            </div>
            <div className="vp-delivered">✓✓ Delivered · Calendar synced</div>
          </div>
        </div>
      </MacWindowCard>
    );
  }

  /* ------------------------------------------------------------------------
     4. AUTOMATION BUILDER: Exact Port-Locked Studio Graph (0px Wire Gaps)
     ------------------------------------------------------------------------ */
  if (kind === "automation") {
    return (
      <MacWindowCard
        title="Automation Builder"
        subtitle="Lead Qualification & Booking"
        status={<><i /> Published v4</>}
        caption="Real multi-step Vozon workflow canvas: trigger ➔ call ➔ condition ➔ WhatsApp ➔ CRM."
      >
        <div className="vp-studio-strip">
          <div className="vp-studio-sidebar" aria-label="Workflow blocks">
            {STUDIO_BLOCKS.map((b) => (
              <div key={b.label} className={`vp-sb-item is-${b.type}`}>
                <span>{b.icon}</span>
                <b>{b.label}</b>
              </div>
            ))}
          </div>

          <div className="vp-studio-board">
            <svg className="vp-studio-wires" viewBox="0 0 584 260" fill="none" aria-hidden="true">
              <defs>
                <marker id="st-blue" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                  <path d="M1 1 L5 3 L1 5" fill="none" stroke="#155dfc" strokeWidth="1.5" />
                </marker>
                <marker id="st-green" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                  <path d="M1 1 L5 3 L1 5" fill="none" stroke="#16a34a" strokeWidth="1.5" />
                </marker>
              </defs>

              {/* Row 1 horizontal wires: exact center y=54 of top:22 height:64 */}
              <path d="M 162 54 L 212 54" stroke="#155dfc" strokeWidth="2" markerEnd="url(#st-blue)" />
              <path d="M 372 54 L 422 54" stroke="#155dfc" strokeWidth="2" markerEnd="url(#st-blue)" />
              {/* Conditional bottom center (500, 86) -> WhatsApp top center (140, 174) */}
              <path d="M 500 86 C 500 130, 140 128, 140 172" stroke="#16a34a" strokeWidth="2" markerEnd="url(#st-green)" />
              {/* Row 2 horizontal wire: exact center y=206 of top:174 height:64 */}
              <path d="M 232 206 L 310 206" stroke="#16a34a" strokeWidth="2" markerEnd="url(#st-green)" />

              {/* Port dots right on box borders */}
              <circle cx="162" cy="54" r="3" fill="#155dfc" />
              <circle cx="372" cy="54" r="3" fill="#155dfc" />
              <circle cx="500" cy="86" r="3" fill="#16a34a" />
              <circle cx="232" cy="206" r="3" fill="#16a34a" />

              {step === 0 && (
                <circle r="4" fill="#155dfc">
                  <animateMotion dur="1.05s" repeatCount="indefinite" path="M 162 54 L 212 54" />
                </circle>
              )}
              {step === 1 && (
                <circle r="4" fill="#155dfc">
                  <animateMotion dur="1.05s" repeatCount="indefinite" path="M 372 54 L 422 54" />
                </circle>
              )}
              {step === 2 && (
                <circle r="4.5" fill="#16a34a">
                  <animateMotion dur="1.2s" repeatCount="indefinite" path="M 500 86 C 500 130, 140 128, 140 172" />
                </circle>
              )}
              {step === 3 && (
                <circle r="4" fill="#16a34a">
                  <animateMotion dur="1.05s" repeatCount="indefinite" path="M 232 206 L 310 206" />
                </circle>
              )}
            </svg>

            <div className={`vp-sblock type-trigger ${step === 0 ? "is-lit" : ""}`} style={{ left: 8, top: 22, width: 154 }}>
              <small>START WHEN</small>
              <b>Webhook Lead</b>
            </div>

            <div className={`vp-sblock type-call ${step === 1 ? "is-lit" : ""}`} style={{ left: 214, top: 22, width: 158 }}>
              <small>VOICE AI</small>
              <b>Qualify Call · 2x</b>
            </div>

            <div className={`vp-sblock type-cond ${step === 2 ? "is-lit" : ""}`} style={{ left: 424, top: 22, width: 152 }}>
              <small>CONDITIONAL</small>
              <b>Outcome = Yes</b>
            </div>

            <div className={`vp-sblock type-wa ${step === 2 ? "is-lit" : ""}`} style={{ left: 48, top: 174, width: 184 }}>
              <small>WHATSAPP</small>
              <b>Send Booking Slot</b>
            </div>

            <div className={`vp-sblock type-crm ${step === 3 ? "is-lit" : ""}`} style={{ left: 312, top: 174, width: 204 }}>
              <small>CALENDAR &amp; CRM</small>
              <b>Confirmed · Synced</b>
            </div>
          </div>
        </div>
      </MacWindowCard>
    );
  }

  /* ------------------------------------------------------------------------
     5. CONVERSATION INSIGHTS: Unified Analytics View Inside Single Frame
     ------------------------------------------------------------------------ */
  if (kind === "insights") {
    const metrics = [
      { label: "Total Calls", value: "14,820", delta: "+38%" },
      { label: "Completion Rate", value: "94.2%", delta: "+6.1%" },
      { label: "Avg Latency", value: "390ms", delta: "-45ms" },
      { label: "Positive Sentiment", value: "89%", delta: "+12%" },
    ];
    const totalPath = "M 10 128 C 68 112, 108 94, 152 88 C 202 82, 236 52, 280 44 C 322 36, 348 24, 370 18";

    return (
      <MacWindowCard
        title="Analytics"
        subtitle="Call Volume & QA"
        status={<><i /> Last 30 days</>}
        caption="Track completion rates, latency, sentiment, and caller intents across every conversation."
      >
        <div className="vp-stat-strip">
          {metrics.map((m, idx) => (
            <div key={m.label} className={`vp-stat-col ${step === idx ? "is-lit" : ""}`}>
              <small>{m.label}</small>
              <div>
                <strong>{m.value}</strong>
                <span>{m.delta}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="vp-analytics-split">
          <div className="vp-chart-area">
            <div className="vp-chart-title">
              <b>Call Volume Trend</b>
              <div className="vp-legend">
                <span><i className="is-blue" /> Total</span>
                <span><i className="is-green" /> Completed</span>
              </div>
            </div>

            <svg className="vp-line-svg" viewBox="0 0 380 156" fill="none" role="img" aria-label="Call volume analytics graph">
              <defs>
                <linearGradient id="areaB" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#155dfc" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#155dfc" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="areaG" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#16a34a" stopOpacity="0.14" />
                  <stop offset="100%" stopColor="#16a34a" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[26, 64, 102, 140].map((y) => (
                <line key={y} x1="6" y1={y} x2="374" y2={y} stroke="#f1f5f9" strokeWidth="1" />
              ))}
              <path d={`${totalPath} L 370 140 L 10 140 Z`} fill="url(#areaB)" />
              <path d={totalPath} stroke="#155dfc" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M 10 132 C 68 120, 108 104, 152 98 C 202 92, 236 66, 280 58 C 322 50, 348 36, 370 30 L 370 140 L 10 140 Z" fill="url(#areaG)" />
              <path d="M 10 132 C 68 120, 108 104, 152 98 C 202 92, 236 66, 280 58 C 322 50, 348 36, 370 30" stroke="#16a34a" strokeWidth="2.2" strokeLinecap="round" />
              <circle cx="370" cy="18" r="4" fill="#ffffff" stroke="#155dfc" strokeWidth="2" />
              <circle cx="370" cy="30" r="3.5" fill="#ffffff" stroke="#16a34a" strokeWidth="2" />
              <circle r="3.5" fill="#155dfc">
                <animateMotion dur="3.4s" repeatCount="indefinite" path={totalPath} />
              </circle>
            </svg>
            <div className="vp-axis-days">
              <span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span>
            </div>
          </div>

          <div className="vp-qa-col">
            <div className="vp-qa-title">
              <b>Quality Breakdown</b>
              <span>98% QA</span>
            </div>
            <div className="vp-meters">
              <div>
                <span>Intent Match</span>
                <div><i style={{ width: "96%", background: "#155dfc" }} /></div>
                <b>96%</b>
              </div>
              <div>
                <span>Obedience</span>
                <div><i style={{ width: "94%", background: "#16a34a" }} /></div>
                <b>94%</b>
              </div>
              <div>
                <span>Latency SLA</span>
                <div><i style={{ width: "91%", background: "#0f172a" }} /></div>
                <b>91%</b>
              </div>
            </div>
            <div className="vp-intent-snippet">
              <small>TRANSCRIPT FLAG · 00:34</small>
              <p>“We miss WhatsApp &amp; phone leads after 7 PM — need 24/7 booking.”</p>
            </div>
          </div>
        </div>
      </MacWindowCard>
    );
  }

  /* ------------------------------------------------------------------------
     6. INTEGRATIONS & APIS: Flush Center-Aligned Event Stream Flow
     ------------------------------------------------------------------------ */
  const rowYs = [37, 111, 185];
  return (
    <MacWindowCard
      title="Integrations & APIs"
      subtitle="Event Stream"
      statusTone="green"
      status={<><i /> 200 OK · 38ms</>}
      caption="Webhooks and call events route straight to CRM, calendar, and WhatsApp in milliseconds."
    >
      <div className="vp-stream-grid">
        <div className="vp-stream-col">
          <div className={`vp-ep-row ${step === 0 ? "is-lit" : ""}`}>
            <Image src="/images/integrations/facebook.svg" alt="" width={20} height={20} />
            <div>
              <b>Meta Lead Ads</b>
              <small>POST /webhooks/lead</small>
            </div>
          </div>
          <div className={`vp-ep-row ${step === 1 ? "is-lit" : ""}`}>
            <Image src="/images/integrations/twilio.svg" alt="" width={20} height={20} />
            <div>
              <b>SIP &amp; Telephony</b>
              <small>wss://stream.vozon.ai</small>
            </div>
          </div>
          <div className={`vp-ep-row ${step === 2 ? "is-lit" : ""}`}>
            <Image src="/images/integrations/webhooks.svg" alt="" width={20} height={20} />
            <div>
              <b>REST API Event</b>
              <small>JSON payload</small>
            </div>
          </div>
        </div>

        <svg className="vp-stream-svg" viewBox="0 0 76 222" fill="none" aria-hidden="true">
          {rowYs.map((y, idx) => {
            const d = `M 0 ${y} C 36 ${y}, 40 111, 76 111`;
            return (
              <g key={y}>
                <path d={d} className={`vp-wire ${step === idx ? "is-blue" : ""}`} />
                <circle cx="2.5" cy={y} r="2.5" fill={step === idx ? "#155dfc" : "#cbd5e1"} />
                {step === idx && (
                  <circle r="3.5" fill="#155dfc">
                    <animateMotion dur="0.95s" repeatCount="indefinite" path={d} />
                  </circle>
                )}
              </g>
            );
          })}
          <circle cx="73.5" cy="111" r="2.5" fill="#155dfc" />
        </svg>

        <div className="vp-hub-pill">
          <Image src="/images/vozon-mark.svg" alt="Vozon" width={26} height={26} />
          <b>Vozon Router</b>
          <small>Context + Dispatch</small>
        </div>

        <svg className="vp-stream-svg" viewBox="0 0 76 222" fill="none" aria-hidden="true">
          {rowYs.map((y, idx) => {
            const d = `M 0 111 C 36 111, 40 ${y}, 76 ${y}`;
            return (
              <g key={y}>
                <path d={d} className={`vp-wire ${step >= 2 ? "is-green" : ""}`} />
                <circle cx="73.5" cy={y} r="2.5" fill={step >= 2 ? "#16a34a" : "#cbd5e1"} />
                {step >= 2 && (
                  <circle r="3.5" fill="#16a34a" begin={`${idx * 0.14}s`}>
                    <animateMotion dur="1.0s" repeatCount="indefinite" path={d} />
                  </circle>
                )}
              </g>
            );
          })}
          <circle cx="2.5" cy="111" r="2.5" fill={step >= 2 ? "#16a34a" : "#cbd5e1"} />
        </svg>

        <div className="vp-stream-col">
          <div className={`vp-ep-row is-out ${step === 3 ? "is-lit" : ""}`}>
            <Image src="/images/company-logos/hubspot.svg" alt="" width={20} height={20} />
            <div>
              <b>HubSpot / Zoho</b>
              <small>Lead synced</small>
            </div>
            <span>Synced</span>
          </div>
          <div className={`vp-ep-row is-out ${step === 3 ? "is-lit" : ""}`}>
            <Image src="/images/integrations/google-calendar.svg" alt="" width={20} height={20} />
            <div>
              <b>Google Calendar</b>
              <small>Thu 11:30 AM</small>
            </div>
            <span>Booked</span>
          </div>
          <div className={`vp-ep-row is-out ${step === 3 ? "is-lit" : ""}`}>
            <Image src="/images/integrations/whatsapp.svg" alt="" width={20} height={20} />
            <div>
              <b>WhatsApp Cloud</b>
              <small>Follow-up sent</small>
            </div>
            <span>Sent</span>
          </div>
        </div>
      </div>
    </MacWindowCard>
  );
}

export function BadaBazarPlatformSection() {
  const [active, setActive] = useState(0);
  const product = products[active];
  const selectByKeyboard = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const next = (active + (event.key === "ArrowDown" ? 1 : products.length - 1)) % products.length;
    setActive(next);
    document.getElementById(`vozon-product-${next}`)?.focus();
  };

  return (
    <section className="bada-platform" aria-labelledby="bada-platform-title">
      <div className="bada-platform__inner">
        <header className="bada-platform__header">
          <span className="bada-platform__eyebrow">
            <i aria-hidden="true" />
            VOZON PRODUCTS · VOICE &amp; WHATSAPP
          </span>
          <h2 id="bada-platform-title">
            Build agents. <span>Move work forward.</span>
          </h2>
          <p>Hover or select a product to see how Vozon’s builders, voice &amp; WhatsApp engines, analytics, and APIs work in sequence.</p>
        </header>
        <div className="bada-platform__layout">
          <div className="bada-platform__features">
            <div
              className="bada-platform__feature-list"
              role="tablist"
              aria-label="Vozon products"
              aria-orientation="vertical"
              onKeyDown={selectByKeyboard}
            >
              {products.map((item, index) => (
                <button
                  type="button"
                  role="tab"
                  aria-selected={active === index}
                  aria-controls="product-visual"
                  id={`vozon-product-${index}`}
                  key={item.title}
                  onMouseEnter={() => setActive(index)}
                  onFocus={() => setActive(index)}
                  onClick={() => setActive(index)}
                >
                  <span className="bada-platform__feature-icon" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span className="bada-platform__feature-copy">
                    <strong>{item.title}</strong>
                    {active === index && (
                      <small className="bada-platform__detail-text">{item.detail}</small>
                    )}
                  </span>
                  <span className="bada-platform__toggle" aria-hidden="true">
                    {active === index ? "−" : "+"}
                  </span>
                </button>
              ))}
            </div>
            <Link className="bada-platform__product-link" href={product.href}>
              <span>Explore {product.title}</span>
              <span className="bada-platform__link-arrow" aria-hidden="true">↗</span>
            </Link>
          </div>
          <div
            className="bada-platform__canvas"
            id="product-visual"
            role="tabpanel"
            aria-labelledby={`vozon-product-${active}`}
            key={product.visual}
          >
            <ProductVisual kind={product.visual} />
          </div>
        </div>
      </div>
    </section>
  );
}
