import Image from "next/image";
import type { CSSProperties } from "react";
import { FooterSoundWave } from "@/components/layout/FooterSoundWave";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import styles from "./HomeDesignFour.module.css";
import "./HomeDesignFourGrid.css";
import "./HomeDesignFourHero.css";
import "./HomeDesignFourEnding.css";
import "./AgentVoiceLandingHero.css";
import { WorkflowCanvasSection } from "./WorkflowCanvasSection";
import { IndustryShowcaseSection } from "./IndustryShowcaseSection";
import { ConversationInsightsSection } from "./ConversationInsightsSection";
import { AgentUseCasesSection } from "./AgentUseCasesSection";
import { AutomotiveVoiceAgentSection } from "./AutomotiveVoiceAgentSection";
import { IntegrationsShowcaseSection } from "./IntegrationsShowcaseSection";
import { PrivacyAssuranceSection } from "./PrivacyAssuranceSection";
import { GlobalVoicesMapSection } from "./GlobalVoicesMapSection";
import { HomeFaqSection } from "./HomeFaqSection";
import { EnterpriseScaleSection } from "./EnterpriseScaleSection";
import { PlatformComparisonSection } from "./PlatformComparisonSection";
import { HomepageVoiceDemo } from "./HomepageVoiceDemo";
import { HomepageIntroVideo } from "./HomepageIntroVideo";
import { HomepageLiveCallButton } from "./HomepageLiveCallButton";
import { HomeRevealObserver } from "./HomeRevealObserver";

const partnerLogos = [
  ["Google Calendar", "/images/integrations/google-calendar.svg"],
  ["WhatsApp", "/images/integrations/whatsapp.svg"],
  ["Gmail", "/images/integrations/gmail.svg"],
  ["Salesforce", "/images/integrations/salesforce.svg"],
  ["Slack", "/images/integrations/slack.svg"],
  ["Claude", "/images/integrations/claude.svg"],
] as const;

const waveHeights = [100, 72, 54, 42, 36, 42, 54, 72, 100];

export function HomeDesignFour() {
  return (
    <div className={`${styles.page} home-design-four`}>
      <HomeRevealObserver />
      <SiteHeader />

      <main>
        <section className={`${styles.hero} home-design-four__hero agentvoice-hero`}>
          <div className="agentvoice-hero-content">
            <div className="agentvoice-channel-kicker">MULTICHANNEL AGENTIC PLATFORM</div>
            <h1>One Autonomous Brain<br />for Voice &amp; WhatsApp.</h1>
            <p>Deploy agentic workflows that call leads, chat in real time, and close every loop across both channels automatically.</p>
            <HomepageVoiceDemo />
          </div>
          <FooterSoundWave variant="hero" />
          <div aria-hidden="true" className="agentvoice-hero-tags">
            {partnerLogos.map(([name, src]) => (
              <span key={name}><i><Image alt="" src={src} width={21} height={21} priority /></i><b>{name}</b></span>
            ))}
          </div>
          <div aria-hidden="true" className="agentvoice-wave">
            {waveHeights.map((height, index) => (
              <span key={index} style={{ "--wave-height": `${height}%` } as CSSProperties} />
            ))}
          </div>
        </section>

        <AutomotiveVoiceAgentSection />
        <ConversationInsightsSection />
        <AgentUseCasesSection />
        <WorkflowCanvasSection />
        <HomepageIntroVideo />
        <IndustryShowcaseSection />
        <IntegrationsShowcaseSection />
        <PrivacyAssuranceSection />
        <EnterpriseScaleSection />
        <PlatformComparisonSection />
        <GlobalVoicesMapSection />
        <HomeFaqSection />
      </main>

      <SiteFooter />
      <HomepageLiveCallButton />
    </div>
  );
}
