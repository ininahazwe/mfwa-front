// « Latest from our partners » — homepage, right under « Our partners »
// (2026-12-08, at Yv's call). Layout made to stand apart from the other news
// blocks (image cards with text underneath, featured + list, dated list):
// "covers" — tall portrait tiles where the photo fills the card and the title
// sits on it, a country chip with the country's map colour at the top.
// Same head as « What we do » (title left, text + link right).
// API: partnerHighlights { title, text, viewAll { label, href }, items[] { id, link,
//      heading, date, country, color?, image { src, alt, isFallback? } } } — see
//      getPartnerHighlights() (lib/content.js). Cards open mfwa.org in a new tab.
import Reveal from "./Reveal";
import FadeImg from "./FadeImg";

const ARROW = (
  <svg width="15" height="9" viewBox="0 0 15 9" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M0 4.5h13M9.4 1 13 4.5 9.4 8" />
  </svg>
);

export default function PartnerHighlights({ data }) {
  if (!data?.items?.length) return null;
  return (
    <section className="pnews" id="partner-highlights" aria-labelledby="pnews-title">
      <div className="pnews__head">
        <Reveal as="h2" className="pnews__title" id="pnews-title">
          {data.title}
        </Reveal>
        <div className="pnews__summary">
          <p className="pnews__text">{data.text}</p>
          <a className="pnews__all" href={data.viewAll.href} target="_blank" rel="noopener noreferrer">
            {data.viewAll.label}
            {ARROW}
          </a>
        </div>
      </div>

      <Reveal as="ul" className="pnews__grid" stagger>
        {data.items.map((item) => (
          <li key={item.id ?? item.link}>
            <a className="pnews__card" href={item.link} target="_blank" rel="noopener noreferrer">
              <span className={`pnews__media${item.image?.isFallback ? " is-fallback" : ""}`} aria-hidden="true">
                <FadeImg src={item.image.src} alt="" removeOnError />
              </span>
              {item.country && (
                <span className="pnews__chip">
                  <i style={item.color ? { background: item.color } : undefined} />
                  {item.country}
                </span>
              )}
              <span className="pnews__body">
                <span className="pnews__heading">{item.heading}</span>
                <span className="pnews__meta">
                  <span>{item.date}</span>
                  <span className="pnews__go">{ARROW}</span>
                </span>
                <span className="visually-hidden"> (opens mfwa.org in a new tab)</span>
              </span>
            </a>
          </li>
        ))}
      </Reveal>
    </section>
  );
}
