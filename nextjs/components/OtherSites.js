// « Our other websites » band (#7) — MFWA's other sites as a row of cards
// (name, host, optional logo). Its own section, separate from <Footer>: the
// footer renders it at its very top, above the links and the bottom bar.
// API: data { title, items[] { name, host, href, logo? } } — see getFooter()
// in lib/content.js. Renders nothing without items.
// 2026-12-08 (at Yv's call): extracted from components/Footer.js.
import SiteLogo from "./SiteLogo";

export default function OtherSites({ data }) {
  if (!data?.items?.length) return null;
  return (
    <section className="other-sites" aria-label={data.title}>
      <p className="other-sites-title">{data.title}</p>
      <ul className="other-sites-list">
        {data.items.map((site) => (
          <li key={site.href}>
            <a href={site.href} target="_blank" rel="noopener noreferrer">
              <span className="other-sites__site-name">{site.name}</span>
              <span className="other-sites__site-host">{site.host}</span>
              <SiteLogo src={site.logo} name={site.name} />
              <svg className="other-sites__site-arrow" width="11" height="11" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 1h6v6M9 1 1 9" />
              </svg>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
