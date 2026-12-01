"use client";

import dynamic from "next/dynamic";
import { useState } from "react";

const TalkToAgentWidget = dynamic(
  () => import("./TalkToAgentWidget").then((module) => module.TalkToAgentWidget),
  {
    ssr: false,
    loading: () => <p role="status">Loading the live call...</p>,
  },
);

export function HomepageLiveCallButton() {
  const [callModalOpen, setCallModalOpen] = useState(false);

  return (
    <>
      <button
        aria-label="Try a live phone call with Vozon AI"
        className="vozon-live-call-fab"
        onClick={() => setCallModalOpen(true)}
        type="button"
      >
        <span className="vozon-live-call-fab-dot" aria-hidden="true" />
        <span>Try a live call</span>
      </button>

      {callModalOpen ? (
        <div
          aria-label="Try a live phone call"
          aria-modal="true"
          className="agentvoice-call-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) setCallModalOpen(false);
          }}
          role="dialog"
        >
          <div className="vozon-talk-popup">
            <button
              aria-label="Close live call popup"
              className="vozon-talk-popup-close"
              onClick={() => setCallModalOpen(false)}
              type="button"
            >
              x
            </button>
            <TalkToAgentWidget variant="card" />
          </div>
        </div>
      ) : null}
    </>
  );
}
