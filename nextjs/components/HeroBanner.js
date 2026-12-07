"use client";

// Homepage hero, "classic" variant (2026-12-07, at Yv's call — replaces the
// previous photo + navy panel carousel): a 500px banner whose background photo
// is picked at random on every page load among HERO_BACKGROUNDS, the title
// on the right, and the very latest publication in a card at the bottom right.
// CSS: "Hero bannière" block at the end of globals.css.
//
// The photo is chosen in the browser (a server pick would be frozen by the
// page cache, and a render-time Math.random() would break hydration). It
// fades in as soon as it is chosen; until then the navy background shows.
import { useEffect, useRef } from "react";
import FadeImg from "./FadeImg";

// The 5 banner photos (landscape, ≥1920px wide, subject kept in the middle:
// the banner crops them to 500px tall). Replace the files in public/images/hero/
// — or edit this list — to change them.
export const HERO_BACKGROUNDS = [
  "/images/hero/hero-1.jpg",
  "/images/hero/hero-2.jpg",
  "/images/hero/hero-3.jpg",
  "/images/hero/hero-4.jpg",
  "/images/hero/hero-5.jpg",
];

const ARROW = (
  <svg width="15" height="9" viewBox="0 0 15 9" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M0 4.5h13M9.4 1 13 4.5 9.4 8" />
  </svg>
);

export default function HeroBanner({ data }) {
  const bgRef = useRef(null);
  const latest = data.latest ?? null;

  useEffect(() => {
    const bg = bgRef.current;
    if (!bg) return undefined;
    const src = HERO_BACKGROUNDS[Math.floor(Math.random() * HERO_BACKGROUNDS.length)];
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      bg.style.backgroundImage = `url("${src}")`;
      bg.classList.add("is-ready");
    };
    img.src = src;
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="hero-banner" id="hero" data-hero aria-label="Featured">
      <div className="hero-banner__bg" ref={bgRef} aria-hidden="true" />
      <div className="hero-banner__shade" aria-hidden="true" />

      <div className="hero-banner__inner">
        <h1 className="hero__title">{data.intro?.title}</h1>

        {latest && (
          <article className="hero-banner__card">
            {latest.image?.src && (
              <div className="hero-banner__card-media">
                <FadeImg src={latest.image.src} alt="" removeOnError />
              </div>
            )}
            <div className="hero-banner__card-body">
              <p className="hero-banner__label">
                Latest publication{latest.date ? <span> · {latest.date}</span> : null}
              </p>
              <h2 className="hero-banner__card-title">{latest.title}</h2>
              {/* stretched link: the whole card is clickable */}
              <a className="hero-banner__link" href={latest.link}>
                {latest.linkLabel}
                <span className="visually-hidden">: {latest.title}</span>
                {ARROW}
              </a>
            </div>
          </article>
        )}
      </div>
    </section>
  );
}
