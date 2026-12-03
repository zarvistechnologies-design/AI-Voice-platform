"use client";

import { useRef, useState } from "react";

export function HomepageIntroVideo() {
  const [playing, setPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  return (
    <section aria-label="Vozon AI introduction video" className="vozon-intro-video">
      <div className="vozon-intro-video-stage">
        <div className="vozon-intro-video-header">
          <span className="vozon-intro-eyebrow"><i aria-hidden="true" /> PLATFORM DEMO</span>
          <h2>See Vozon in action.</h2>
          <p>Watch how autonomous voice and WhatsApp agents converse, trigger tools, and sync outcomes in real time.</p>
        </div>
        <div className="vozon-intro-video-card">
          <video
            aria-label="Vozon AI platform introduction"
            controls
            onPause={() => setPlaying(false)}
            onPlay={() => setPlaying(true)}
            playsInline
            preload="metadata"
            ref={videoRef}
          >
            <source src="/videos/vozon-home-intro.mp4" type="video/mp4" />
            Your browser does not support embedded video.
          </video>
          {!playing ? (
            <button
              aria-label="Play Vozon introduction video"
              className="vozon-intro-video-play"
              onClick={() => void videoRef.current?.play()}
              type="button"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d="m8 5 12 7-12 7V5Z" />
              </svg>
            </button>
          ) : null}
          <div className="vozon-intro-video-watermark" aria-hidden="true">
            Vozon <span>AI</span>
          </div>
        </div>
      </div>
    </section>
  );
}
