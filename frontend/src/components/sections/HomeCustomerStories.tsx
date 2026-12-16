"use client";

import Link from "next/link";
import "./HomeCustomerStories.css";

const customer = {
  name: "Bada Bazar",
  industry: "Retail",
  description: "A customer calls to check product availability. Vozon answers, follows up on WhatsApp, and helps the customer reach the next step.",
};

export function HomeCustomerStories() {
  return (
    <section className="home-customer-stories" aria-labelledby="home-customer-stories-title">
      <div className="home-customer-stories__inner">
        <div className="home-customer-stories__heading">
          <span className="home-customer-stories__eyebrow"><i /> CUSTOMERS</span>
          <h2 id="home-customer-stories-title">Teams that keep their <span>customers close</span> with Vozon</h2>
          <p>From product enquiries to follow-ups, see how Vozon can make every customer conversation easier.</p>
        </div>

        <div className="home-customer-stories__selector" role="tablist" aria-label="Choose a customer story">
          <button type="button" role="tab" aria-selected="true" aria-controls="home-customer-story" id="customer-story-tab-bada-bazar">
            <span className="home-customer-stories__wordmark">Bada Bazar</span>
            <span className="home-customer-stories__industry">Retail</span>
          </button>
        </div>

        <article className="home-customer-stories__story" id="home-customer-story" role="tabpanel" aria-labelledby="customer-story-tab-bada-bazar">
          <div className="home-customer-stories__quote">
            <span className="home-customer-stories__quote-mark" aria-hidden="true">“</span>
            <p className="home-customer-stories__story-copy">{customer.description}</p>
            <div className="home-customer-stories__author">
              <span className="home-customer-stories__avatar" aria-hidden="true">B</span>
              <div><strong>{customer.name}</strong><span>{customer.industry}</span></div>
            </div>
          </div>
          <aside className="home-customer-stories__outcome">
            <span className="home-customer-stories__outcome-label">RETAIL CUSTOMER JOURNEY</span>
            <div className="home-customer-stories__outcome-logo"><span>B</span><strong>Bada Bazar</strong></div>
            <div className="home-customer-stories__metrics">
              <div><strong>01</strong><span>Product enquiry answered</span></div>
              <div><strong>02</strong><span>Availability checked</span></div>
              <div><strong>03</strong><span>WhatsApp follow-up sent</span></div>
              <div><strong>04</strong><span>Customer guided to purchase</span></div>
            </div>
            <Link href="/business/industries/retail-consumer">Explore retail workflows <span aria-hidden="true">→</span></Link>
          </aside>
        </article>

      </div>
    </section>
  );
}
