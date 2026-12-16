"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent } from "react";
import "./IndustryPipelineSection.css";

type FlowNode = { title: string; detail: string; icon?: string; symbol?: string };
type IndustryFlow = {
  name: string;
  shortName: string;
  tabIcon: string;
  accent: string;
  title: string;
  description: string;
  liveSummary: string;
  href: string;
  source: FlowNode;
  agent: FlowNode;
  decision: string;
  yes: FlowNode;
  no: FlowNode;
  outcome: FlowNode;
};

const industries: IndustryFlow[] = [
  {
    name: "Financial Services",
    shortName: "Finance",
    tabIcon: "₹",
    accent: "#155dfc",
    title: "From a loan enquiry to an advisor meeting.",
    description: "Qualify interest quickly, offer an approved next step, and let the customer choose a time to speak with your team.",
    liveSummary: "Pre-qualified in 42s · WhatsApp advisor slots & calendar invite synced",
    href: "/business/industries/financial-services",
    source: { title: "Meta lead", detail: "Loan enquiry arrives", icon: "/images/company-logos/meta.svg" },
    agent: { title: "AI qualification call", detail: "Need and timing captured", icon: "/images/vozon-logo.svg" },
    decision: "Ready to meet?",
    yes: { title: "WhatsApp slots", detail: "Advisor times shared", icon: "/images/integrations/whatsapp.svg" },
    no: { title: "Follow-up task", detail: "Team gets the context", symbol: "↗" },
    outcome: { title: "Meeting booked", detail: "Lead converted", icon: "/images/integrations/google-calendar.svg" },
  },
  {
    name: "Retail & Ecommerce",
    shortName: "Retail",
    tabIcon: "▣",
    accent: "#155dfc",
    title: "Recover an abandoned cart with a useful follow-up.",
    description: "Reach the shopper, understand what held them back, and make it easy to return to checkout.",
    liveSummary: "Shopper re-engaged in 35s · Instant WhatsApp checkout link delivered",
    href: "/business/industries/retail-consumer",
    source: { title: "Cart abandoned", detail: "Checkout left unfinished", symbol: "▣" },
    agent: { title: "AI recovery call", detail: "Question or concern captured", icon: "/images/vozon-logo.svg" },
    decision: "Still interested?",
    yes: { title: "WhatsApp checkout", detail: "Cart link sent in chat", icon: "/images/integrations/whatsapp.svg" },
    no: { title: "Reason recorded", detail: "Support can follow up", symbol: "≡" },
    outcome: { title: "Order resumed", detail: "Shopper returns to checkout", symbol: "✓" },
  },
  {
    name: "Healthcare",
    shortName: "Healthcare",
    tabIcon: "+",
    accent: "#16a34a",
    title: "Turn a patient request into a confirmed visit.",
    description: "Capture the reason and preferred time, check a suitable slot, and keep the front desk informed.",
    liveSummary: "Doctor slot confirmed · Automated 4hr WhatsApp reminder scheduled",
    href: "/business/industries/healthcare",
    source: { title: "Patient request", detail: "Appointment enquiry arrives", symbol: "+" },
    agent: { title: "AI scheduling call", detail: "Timing preference captured", icon: "/images/vozon-logo.svg" },
    decision: "Slot available?",
    yes: { title: "Slot confirmation", detail: "WhatsApp details sent", icon: "/images/integrations/whatsapp.svg" },
    no: { title: "Front-desk task", detail: "Staff finds another time", symbol: "↗" },
    outcome: { title: "Visit booked", detail: "Calendar updated", icon: "/images/integrations/google-calendar.svg" },
  },
  {
    name: "Insurance",
    shortName: "Insurance",
    tabIcon: "◇",
    accent: "#155dfc",
    title: "Route a new claim to the right next step.",
    description: "Collect first-notice details on a call, identify cases needing a specialist, and give the customer a clear update.",
    liveSummary: "FNOL intake captured · Claim summary routed to specialist queue",
    href: "/business/industries/insurance",
    source: { title: "Claim enquiry", detail: "Customer reports incident", symbol: "◇" },
    agent: { title: "AI intake call", detail: "First facts collected", icon: "/images/vozon-logo.svg" },
    decision: "Specialist needed?",
    yes: { title: "Case handoff", detail: "Adjuster gets summary", symbol: "↗" },
    no: { title: "Status update", detail: "WhatsApp guidance sent", icon: "/images/integrations/whatsapp.svg" },
    outcome: { title: "Case routed", detail: "Next owner assigned", symbol: "✓" },
  },
  {
    name: "Logistics",
    shortName: "Logistics",
    tabIcon: "↗",
    accent: "#155dfc",
    title: "Turn a failed delivery into a new plan.",
    description: "Verify the address or access issue, send the right instruction to dispatch, and help avoid another failed attempt.",
    liveSummary: "Address confirmed on call · Dispatch updated for next-day delivery",
    href: "/business/industries/logistics",
    source: { title: "Delivery exception", detail: "Attempt incomplete", symbol: "↗" },
    agent: { title: "AI address call", detail: "Recipient details checked", icon: "/images/vozon-logo.svg" },
    decision: "Address verified?",
    yes: { title: "Dispatch update", detail: "New instruction shared", symbol: "✓" },
    no: { title: "Location request", detail: "WhatsApp reply requested", icon: "/images/integrations/whatsapp.svg" },
    outcome: { title: "Redelivery planned", detail: "Team sees next attempt", symbol: "✓" },
  },
  {
    name: "Hospitality",
    shortName: "Hospitality",
    tabIcon: "✦",
    accent: "#155dfc",
    title: "Guide a stay enquiry towards a reservation.",
    description: "Confirm dates and preferences, share a suitable option, and make the guest's next step simple.",
    liveSummary: "Dates & room type confirmed · WhatsApp booking link sent instantly",
    href: "/business/industries/travel-hospitality",
    source: { title: "Stay enquiry", detail: "Guest asks about dates", icon: "/images/company-logos/meta.svg" },
    agent: { title: "AI concierge call", detail: "Dates and needs confirmed", icon: "/images/vozon-logo.svg" },
    decision: "Room available?",
    yes: { title: "WhatsApp option", detail: "Reservation link shared", icon: "/images/integrations/whatsapp.svg" },
    no: { title: "Alternative stay", detail: "Other dates suggested", symbol: "✦" },
    outcome: { title: "Booking requested", detail: "Front desk updated", symbol: "✓" },
  },
];

const routePaths = {
  first: "M 186 148 L 252 148",
  second: "M 436 148 L 502 148",
  yes: "M 678 116 C 706 116, 704 76, 732 76",
  no: "M 678 180 C 706 180, 704 220, 732 220",
  yesEnd: "M 912 76 C 924 76, 922 148, 934 148",
  noEnd: "M 912 220 C 924 220, 922 148, 934 148",
} as const;

function NodeIcon({ node }: { node: FlowNode }) {
  if (node.icon) return <Image src={node.icon} alt="" width={24} height={24} />;
  return <span aria-hidden="true">{node.symbol ?? "✦"}</span>;
}

export function IndustryPipelineSection() {
  const [selected, setSelected] = useState(0);
  const [step, setStep] = useState(0);
  const [run, setRun] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const item = industries[selected];

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    setStep(0);
    const timers = [150, 850, 1550, 2250, 2950].map((delay, index) => window.setTimeout(() => setStep(index), delay));
    return () => timers.forEach(window.clearTimeout);
  }, [selected, run, reducedMotion]);

  const activeStep = reducedMotion ? 4 : step;
  const choose = (index: number) => {
    if (index === selected) setRun((value) => value + 1);
    else setSelected(index);
  };
  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % industries.length;
    else if (event.key === "ArrowLeft") next = (index - 1 + industries.length) % industries.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = industries.length - 1;
    else return;
    event.preventDefault();
    choose(next);
    tabRefs.current[next]?.focus();
  };

  const flowStyle = { "--flow-accent": item.accent } as CSSProperties;
  const nodeClass = (name: string, at: number) =>
    `industry-pipeline__node industry-pipeline__node--${name} ${activeStep >= at ? "is-visible" : ""} ${activeStep === at ? "is-current" : ""}`;

  return (
    <section id="industry-pipeline" className="industry-pipeline" aria-labelledby="industry-pipeline-heading">
      <div className="industry-pipeline__inner" style={flowStyle}>
        <div className="industry-pipeline__intro">
          <span className="industry-pipeline__eyebrow"><i /> WORKFLOWS FOR REAL TEAMS</span>
          <h2 id="industry-pipeline-heading">
            AI workflows for <span>every industry.</span>
          </h2>
          <p>Select an industry to see how Vozon handles incoming requests end to end.</p>
          <div className="industry-pipeline__head-actions">
            <Link href={item.href} className="industry-pipeline__cta">
              <span>Explore {item.shortName} Solutions</span>
              <span aria-hidden="true">↗</span>
            </Link>
            <button type="button" className="industry-pipeline__replay" onClick={() => choose(selected)} aria-label="Replay workflow animation">
              ↻ Replay flow
            </button>
          </div>
        </div>

        {/* Middle: Soft Cobalt Stage Framing the Workflow Card */}
        <div className="industry-pipeline__stage">
          <div className="industry-pipeline__panel" role="tabpanel" id="industry-pipeline-panel" aria-labelledby={`industry-tab-${selected}`}>
            <div className="industry-pipeline__panel-head">
              <div>
                <span className="industry-pipeline__label">{item.name.toUpperCase()} WORKFLOW</span>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </div>
              <span className="industry-pipeline__stage-status">
                <i aria-hidden="true" />
                Live flow
              </span>
            </div>

          <div className="industry-pipeline__diagram" aria-label={`${item.name} illustrated AI workflow`}>
            <div className="industry-pipeline__canvas">
              <svg className="industry-pipeline__links" viewBox="0 0 1120 296" fill="none" aria-hidden="true">
                <defs>
                  <marker id="industry-flow-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" />
                  </marker>
                </defs>
                {Object.entries(routePaths).map(([name, path]) => (
                  <path
                    key={`base-${name}`}
                    className={`industry-pipeline__link-base ${name === "no" || name === "noEnd" ? "is-alternative" : ""}`}
                    d={path}
                  />
                ))}
                {(["first", "second", "yes", "yesEnd"] as const).map((name, index) => (
                  <g key={`progress-${name}`}>
                    <path
                      className={`industry-pipeline__link-progress ${activeStep >= index + 1 ? "is-drawn" : ""}`}
                      d={routePaths[name]}
                    />
                    {activeStep === index + 1 && !reducedMotion && (
                      <circle r="4" fill={item.accent}>
                        <animateMotion dur="0.9s" repeatCount="indefinite" path={routePaths[name]} />
                      </circle>
                    )}
                  </g>
                ))}
              </svg>

              <div className={nodeClass("source", 0)}>
                <span className="industry-pipeline__node-icon"><NodeIcon node={item.source} /></span>
                <span className="industry-pipeline__node-kicker">01 · TRIGGER</span>
                <strong>{item.source.title}</strong>
                <small>{item.source.detail}</small>
              </div>

              <div className={nodeClass("agent", 1)}>
                <span className="industry-pipeline__node-icon"><NodeIcon node={item.agent} /></span>
                <span className="industry-pipeline__node-kicker">02 · AI AGENT</span>
                <strong>{item.agent.title}</strong>
                <small>{item.agent.detail}</small>
              </div>

              <div className={nodeClass("decision", 2)}>
                <div className="industry-pipeline__decision-head">
                  <span className="industry-pipeline__decision-icon">◇</span>
                  <div>
                    <span className="industry-pipeline__node-kicker">03 · CONDITION</span>
                    <strong>{item.decision}</strong>
                  </div>
                </div>
                <div className="industry-pipeline__decision-rows">
                  <span>Yes · continue <i>↗</i></span>
                  <span>No · alternate <i>↘</i></span>
                </div>
              </div>

              <div className={nodeClass("yes", 3)}>
                <span className="industry-pipeline__branch">YES PATH</span>
                <span className="industry-pipeline__node-icon"><NodeIcon node={item.yes} /></span>
                <strong>{item.yes.title}</strong>
                <small>{item.yes.detail}</small>
              </div>

              <div className={`${nodeClass("no", 3)} is-alternative`}>
                <span className="industry-pipeline__branch">IF NO</span>
                <span className="industry-pipeline__node-icon"><NodeIcon node={item.no} /></span>
                <strong>{item.no.title}</strong>
                <small>{item.no.detail}</small>
              </div>

              <div className={nodeClass("outcome", 4)}>
                <span className="industry-pipeline__node-icon"><NodeIcon node={item.outcome} /></span>
                <span className="industry-pipeline__node-kicker">04 · OUTCOME</span>
                <strong>{item.outcome.title}</strong>
                <small>{item.outcome.detail}</small>
              </div>
            </div>
          </div>

          <div className="industry-pipeline__live-bar">
            <span className="industry-pipeline__live-dot" aria-hidden="true" />
            <span>
              <strong>Live outcome:</strong> {item.liveSummary}
            </span>
          </div>
          </div>
        </div>

        {/* Bottom: Clean Unboxed 6-Column Industry Strip */}
        <div className="industry-pipeline__tabs" role="tablist" aria-label="Choose an industry">
          {industries.map((industry, index) => (
            <button
              key={industry.name}
              ref={(element) => {
                tabRefs.current[index] = element;
              }}
              type="button"
              role="tab"
              id={`industry-tab-${index}`}
              aria-controls="industry-pipeline-panel"
              aria-selected={selected === index}
              tabIndex={selected === index ? 0 : -1}
              className={selected === index ? "is-active" : ""}
              onClick={() => choose(index)}
              onKeyDown={(event) => onTabKeyDown(event, index)}
            >
              <span className="industry-pipeline__tab-num">0{index + 1}</span>
              <span className="industry-pipeline__tab-title">
                <span className="industry-pipeline__tab-icon" aria-hidden="true">{industry.tabIcon}</span>
                <span className="industry-pipeline__tab-full">{industry.name}</span>
                <span className="industry-pipeline__tab-short">{industry.shortName}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
