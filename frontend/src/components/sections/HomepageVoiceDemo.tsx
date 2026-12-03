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
          <span aria-hidden="true">{isEngaged ? "Stop" : "Call"}</span>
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
