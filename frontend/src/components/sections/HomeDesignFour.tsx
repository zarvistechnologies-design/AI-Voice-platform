import Image from "next/image";
import Link from "next/link";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import styles from "./HomeDesignFour.module.css";
import "./HomeDesignFourGrid.css";
import "./HomeDesignFourHero.css";
import "./HomeDesignFourEnding.css";
import "./AgentVoiceLandingHero.css";
import "./HomeAnimations.css";
import { IndustryPipelineSection } from "./IndustryPipelineSection";
import { BrandLogoCarouselSection } from "./BrandLogoCarouselSection";
import { BadaBazarPlatformSection } from "./BadaBazarPlatformSection";
import { VozonNumbersSection } from "./VozonNumbersSection";
import { IntegrationsShowcaseSection } from "./IntegrationsShowcaseSection";
import { DeveloperApiSection } from "./DeveloperApiSection";
import { PrivacyAssuranceSection } from "./PrivacyAssuranceSection";
import { GlobalVoicesMapSection } from "./GlobalVoicesMapSection";
import { HomeFaqSection } from "./HomeFaqSection";
import { HomeCustomerStories } from "./HomeCustomerStories";
import { EnterpriseScaleSection } from "./EnterpriseScaleSection";
import { PlatformComparisonSection } from "./PlatformComparisonSection";
import { HomepageVoiceDemo } from "./HomepageVoiceDemo";
import { HomeRevealObserver } from "./HomeRevealObserver";

export function HomeDesignFour() {
  return (
    <div className={`${styles.page} home-design-four`}>
      <HomeRevealObserver />
      <SiteHeader />

      <main>
        <section className={`${styles.hero} home-design-four__hero agentvoice-hero reel-editorial-hero`}>
          <div className="agentvoice-hero-content reel-hero-inner">
            <h1>
              <span className="hero-line-reveal hero-line-1">One Autonomous Brain</span>
              <br />
              <span className="hero-line-reveal hero-line-2">
                for Voice &amp; <span className="hero-gradient-flow">WhatsApp.</span>
              </span>
            </h1>

            <p className="hero-subtitle-reveal">
              Vozon is your conversational Voice &amp; WhatsApp AI platform. Build agents that speak naturally in Hindi, Tamil, and English, and automate every outcome.
            </p>

            <div className="reel-hero-actions">
              <Link href="/signup" className="reel-btn-primary">
                Start Building Free
              </Link>
              <Link href="/contact" className="reel-btn-secondary">
                Contact Sales
              </Link>
            </div>

            <div className="reel-showcase-stage" aria-label="Vozon AI Voice and WhatsApp live workflow showcase">
              <HomepageVoiceDemo />
              {/* Concentric rings + warm bottom sunlight glow */}
              <div className="reel-showcase-backdrop" aria-hidden="true">
                <div className="reel-warm-glow" />
                <span className="reel-ring reel-ring-outer" />
                <span className="reel-ring reel-ring-inner" />
              </div>

              {/* 1. Top-Left Studio Blue Voice Pod Card */}
              <div className="reel-card reel-card-pod">
                <Image
                  src="/images/hero-showcase/voice-pod.jpg"
                  alt="Vozon AI low-latency voice engine"
                  fill
                  sizes="220px"
                  className="reel-card-img"
                  priority
                />
                <span className="reel-pod-duration">0:42</span>
              </div>

              {/* 2. Mid-Left Pink 5-Star Rating Pill */}
              <div className="reel-card reel-card-stars" aria-label="Rated 5 out of 5 stars">
                {[0, 1, 2, 3, 4].map((idx) => (
                  <svg key={idx} viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true">
                    <path d="M12 2.2l2.92 6.08 6.68.92-4.86 4.68 1.18 6.64L12 17.34l-5.92 3.18 1.18-6.64L2.4 9.2l6.68-.92L12 2.2z" />
                  </svg>
                ))}
              </div>

              {/* 3. Bottom-Left Warm Yellow Conversion Card */}
              <div className="reel-card reel-card-conversion">
                <div className="reel-bars" aria-hidden="true">
                  <i style={{ height: "20px" }} />
                  <i style={{ height: "48px" }} />
                  <i style={{ height: "24px" }} />
                  <i style={{ height: "35px" }} />
                </div>
                <div className="reel-conversion-copy">
                  <small>Conversion</small>
                  <div className="reel-conversion-val">
                    <strong>40%</strong>
                    <span className="reel-up-badge" aria-hidden="true">
                      <svg viewBox="0 0 16 16" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M4 9.5L8 5.5L12 9.5" />
                      </svg>
                    </span>
                  </div>
                </div>
              </div>

              {/* 4. Center iPhone Mockup with Live Human Call */}
              <div className="reel-phone-frame">
                <div className="reel-phone-screen">
                  <Image
                    src="/images/hero-showcase/live-caller.jpg"
                    alt="Live customer speaking with Vozon AI Voice Agent"
                    fill
                    sizes="380px"
                    className="reel-phone-photo"
                    priority
                  />
                  <div className="reel-phone-topbar">
                    <div className="reel-caller-chip">
                      <span className="reel-caller-avatar">
                        <Image
                          src="/images/hero-showcase/live-caller.jpg"
                          alt=""
                          width={28}
                          height={28}
                        />
                      </span>
                      <b>Aanya · Vozon AI</b>
                    </div>
                    <span className="reel-live-pill">
                      <i aria-hidden="true" /> Live
                    </span>
                  </div>
                </div>
              </div>

              {/* 5. Top-Right Mint Green Calls & ₹2.50 Pricing Card */}
              <div className="reel-card reel-card-mint">
                <div className="reel-mint-copy">
                  <div className="reel-mint-headline">
                    <strong>1.2k</strong>
                    <span>calls</span>
                  </div>
                  <small>Booked this week</small>
                  <span className="reel-mint-price">₹2.50/call</span>
                </div>
                <div className="reel-mint-capsule" aria-hidden="true">
                  <div className="reel-capsule-cap" />
                  <div className="reel-capsule-body">
                    <span>AI</span>
                  </div>
                </div>
              </div>

              {/* 6. Bottom-Right White Social / WhatsApp Reply Card */}
              <div className="reel-card reel-card-social">
                <div className="reel-social-photo-wrap">
                  <Image
                    src="/images/hero-showcase/customer-green.jpg"
                    alt="Business founder automating WhatsApp leads"
                    fill
                    sizes="200px"
                    className="reel-card-img"
                    priority
                  />
                </div>
                <span className="reel-social-count">1.5k</span>
                <div className="reel-social-bar" aria-hidden="true">
                  <svg className="is-heart" viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
                    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                  </svg>
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor">
                    <path d="M20 2H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h3v3l4-3h9a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2z" />
                  </svg>
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor">
                    <path d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.01-.24c1.12.37 2.33.57 3.58.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.61 21 3 13.39 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.46.57 3.58a1 1 0 0 1-.25 1.01l-2.2 2.2z" />
                  </svg>
                  <svg className="is-send" viewBox="0 0 24 24" width="13" height="13" fill="currentColor">
                    <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
                  </svg>
                </div>
              </div>
            </div>
          </div>

        </section>

        <BrandLogoCarouselSection />
        <BadaBazarPlatformSection />
        <VozonNumbersSection />
        <IndustryPipelineSection />
        <DeveloperApiSection />
        <IntegrationsShowcaseSection />
        <PrivacyAssuranceSection />
        <EnterpriseScaleSection />
        <PlatformComparisonSection />
        <GlobalVoicesMapSection />
        <HomeCustomerStories />
        <HomeFaqSection />
      </main>

      <SiteFooter />
    </div>
  );
}
