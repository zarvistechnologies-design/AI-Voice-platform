import "./VozonNumbersSection.css";

const metrics = [
  {
    value: "2.5M+",
    label: "Minutes spoken every month",
  },
  {
    value: "450K+",
    label: "Conversations handled every day",
  },
  {
    value: "45K+",
    label: "Voice & WhatsApp agents built so far",
  },
] as const;

export function VozonNumbersSection() {
  return (
    <section className="vozon-numbers" aria-labelledby="vozon-numbers-title">
      <div className="vozon-numbers__inner">
        <header className="vozon-numbers__header">
          <span className="vozon-numbers__eyebrow">
            <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor" aria-hidden="true">
              <rect x="1.5" y="8" width="3" height="6.5" rx="0.8" />
              <rect x="6.5" y="4.5" width="3" height="10" rx="0.8" />
              <rect x="11.5" y="2" width="3" height="12.5" rx="0.8" />
            </svg>
            Vozon in numbers
          </span>
          <h2 id="vozon-numbers-title">
            Thousands of <span>voice conversations</span>, every day
          </h2>
          <p>Teams across India and beyond run their customer calls and WhatsApp workflows on Vozon AI agents.</p>
        </header>

        <div className="vozon-numbers__grid" role="list">
          {metrics.map((item) => (
            <div className="vozon-numbers__cell" key={item.label} role="listitem">
              <strong>{item.value}</strong>
              <span>{item.label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
