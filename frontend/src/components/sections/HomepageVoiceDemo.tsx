"use client";

import { useHomepageVoiceCall } from "@/components/sections/useHomepageVoiceCall";

export function HomepageVoiceDemo() {
  const voiceCall = useHomepageVoiceCall();
  const isEngaged = voiceCall.active || voiceCall.busy;

  return (
    <div className="reel-talk-anchor">
      <button
        aria-label={isEngaged ? "End live call with Vozon" : "Try Talk with Vozon live voice demo"}
        className={`reel-talk-pill${isEngaged ? " is-active" : ""}`}
        disabled={!voiceCall.ready && !isEngaged}
        onClick={() => (isEngaged ? voiceCall.disconnect() : void voiceCall.start("English"))}
        type="button"
      >
        <span className="reel-talk-mic" aria-hidden="true">
          {isEngaged ? (
            <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
              <rect x="6" y="6" width="12" height="12" rx="2.5" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
              <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
              <line x1="12" x2="12" y1="19" y2="22" />
            </svg>
          )}
        </span>
        <span className="reel-talk-copy">
          <strong>
            {voiceCall.active
              ? "End Live Call"
              : voiceCall.busy
                ? "Connecting..."
                : "Try Talk with Vozon"}
          </strong>
          <small>
            {voiceCall.active
              ? `Live (${voiceCall.speakingLanguage || "Listening"})`
              : voiceCall.busy
                ? "Starting voice agent..."
                : "Say in any language you speak"}
          </small>
        </span>
      </button>
    </div>
  );
}
