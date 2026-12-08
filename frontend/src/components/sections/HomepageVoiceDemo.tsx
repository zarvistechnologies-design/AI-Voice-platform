"use client";

import { useState } from "react";
import { useHomepageVoiceCall } from "@/components/sections/useHomepageVoiceCall";

const voiceLanguages = [
  "English",
  "Hindi",
  "Gujarati",
  "Kannada",
  "Bengali",
  "Marathi",
  "Tamil",
  "Telugu",
  "Malayalam",
  "Punjabi",
  "Odia",
  "Assamese",
] as const;

export function HomepageVoiceDemo() {
  const [activeLanguage, setActiveLanguage] = useState(0);
  const voiceCall = useHomepageVoiceCall();
  const selectedLanguage = voiceLanguages[activeLanguage];
  const isEngaged = voiceCall.active || voiceCall.busy;

  return (
    <>
      <div className="agentvoice-demo-control">
        <label className="agentvoice-demo-language">
          <span aria-hidden="true">IN</span>
          <select
            aria-label="Choose demo voice language"
            onChange={(event) => setActiveLanguage(Number(event.target.value))}
            value={activeLanguage}
          >
            {voiceLanguages.map((language, index) => (
              <option key={language} value={index}>{language}</option>
            ))}
          </select>
        </label>
        <button
          aria-label={isEngaged ? "End demo call" : `Try a ${selectedLanguage} voice agent`}
          className={`agentvoice-try-button${isEngaged ? " is-active" : ""}`}
          disabled={!voiceCall.ready && !isEngaged}
          onClick={() => isEngaged ? voiceCall.disconnect() : void voiceCall.start(selectedLanguage)}
          type="button"
        >
          <span aria-hidden="true" className="agentvoice-try-icon">
            {isEngaged ? (
              <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor">
                <rect x="6" y="6" width="12" height="12" rx="2.5" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
              </svg>
            )}
          </span>
          {isEngaged ? "End call" : voiceCall.busy ? "Connecting..." : "Try voice demo"}
        </button>
      </div>
      <span aria-live="polite" className="agentvoice-demo-status">
        {voiceCall.active
          ? `Live voice call - ${voiceCall.speakingLanguage || selectedLanguage}`
          : voiceCall.busy
            ? "Connecting to your voice agent..."
            : "Try a live voice call above, or click Try a live call on the left"}
      </span>
    </>
  );
}
