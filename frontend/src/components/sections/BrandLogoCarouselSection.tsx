import Image from "next/image";
import "./BrandLogoCarouselSection.css";

const officialBrands = [
  { name: "Google", src: "/images/company-logos/google.svg" },
  { name: "Meta", src: "/images/company-logos/meta.svg" },
  { name: "WhatsApp", src: "/images/integrations/whatsapp.svg" },
  { name: "Salesforce", src: "/images/integrations/salesforce.svg" },
  { name: "HubSpot", src: "/images/company-logos/hubspot.svg" },
  { name: "Shopify", src: "/images/company-logos/shopify.svg" },
  { name: "OpenAI", src: "/images/integrations/openai.png" },
  { name: "Claude", src: "/images/integrations/claude.svg" },
  { name: "Zoho", src: "/images/integrations/zoho.svg" },
  { name: "Razorpay", src: "/images/integrations/razorpay.png" },
  { name: "Slack", src: "/images/integrations/slack.svg" },
  { name: "Notion", src: "/images/company-logos/notion.svg" },
  { name: "Twilio", src: "/images/integrations/twilio.svg" },
  { name: "Zendesk", src: "/images/company-logos/zendesk.svg" },
  { name: "Zoom", src: "/images/company-logos/zoom.svg" },
  { name: "Calendly", src: "/images/integrations/calendly.svg" },
] as const;

export function BrandLogoCarouselSection() {
  return (
    <section className="vozon-brand-carousel" aria-label="Official platform integrations">
      <div className="vozon-brand-carousel__inner">
        <p className="vozon-brand-carousel__label">
          BUILT TO CONNECT WITH THE PLATFORMS TEAMS RUN ON
        </p>
        <div className="vozon-brand-carousel__viewport">
          <div className="vozon-brand-carousel__track">
            {[0, 1].map((dupIndex) => (
              <div
                className="vozon-brand-carousel__group"
                key={dupIndex}
                aria-hidden={dupIndex === 1}
              >
                {officialBrands.map((brand) => (
                  <div className="vozon-brand-carousel__item" key={`${dupIndex}-${brand.name}`}>
                    <Image
                      src={brand.src}
                      alt={dupIndex === 1 ? "" : brand.name}
                      width={22}
                      height={22}
                      className="vozon-brand-carousel__logo"
                    />
                    <span>{brand.name}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
