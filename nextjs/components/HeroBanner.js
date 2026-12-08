"use client";

// Homepage hero, "classic" variant (2026-12-07, at Yv's call — replaces the
// previous photo + navy panel carousel): a 700px banner (500px until 2026-12-08)
// whose background photo is picked at random on every page load among
// HERO_BACKGROUNDS, the title on the side, and the latest publications in a card
// at the bottom right — since 2026-12-08 a carousel of the 4 most recent
// (cross-fade, discreet prev/next arrows at the bottom of the card, autoplay
// that pauses on hover/focus, when the tab is hidden and under reduced motion).
// CSS: "Hero bannière" block at the end of globals.css.
//
// The photo is chosen in the browser (a server pick would be frozen by the
// page cache, and a render-time Math.random() would break hydration). It
// fades in as soon as it is chosen; until then the navy background shows.
import { useEffect, useRef, useState } from "react";
import FadeImg from "./FadeImg";

// The 5 banner photos (landscape, ≥1920px wide, subject kept in the middle:
// the banner crops them to 700px tall). Replace the files in public/images/hero/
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

const SLIDE_DELAY = 6000;

const CHEVRON_PREV = (
  <svg width="13" height="9" viewBox="0 0 17 11" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M17 5.5H1M5.2 1 1 5.5 5.2 10" />
  </svg>
);
const CHEVRON_NEXT = (
  <svg width="13" height="9" viewBox="0 0 17 11" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M0 5.5h16M11.8 1 16 5.5 11.8 10" />
  </svg>
);

export default function HeroBanner({ data }) {
  const bgRef = useRef(null);
  const items = Array.isArray(data.latest) ? data.latest : data.latest ? [data.latest] : [];
  const total = items.length;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [tick, setTick] = useState(0);

  // Autoplay: re-armed on every change (manual or automatic). None under
  // prefers-reduced-motion; a tick that fires while the tab is hidden is
  // skipped (the `tick` counter re-arms the timer without changing slide).
  useEffect(() => {
    if (total < 2 || paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const timer = window.setTimeout(() => {
      if (document.hidden) setTick((t) => t + 1);
      else setIndex((i) => (i + 1) % total);
    }, SLIDE_DELAY);
    return () => window.clearTimeout(timer);
  }, [index, tick, paused, total]);

  const go = (i) => setIndex(((i % total) + total) % total);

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

        {total > 0 && (
          <div
            className="hero-banner__card"
            role="group"
            aria-roledescription="carousel"
            aria-label="Latest publications"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) setPaused(false);
            }}
          >
            {items.map((item, i) => {
              const active = i === index;
              return (
                <article
                  className={`hero-banner__slide${active ? " is-active" : ""}`}
                  key={item.link}
                  aria-roledescription="slide"
                  aria-label={`${i + 1} of ${total}`}
                  aria-hidden={active ? "false" : "true"}
                  inert={!active}
                >
                  {item.image?.src && (
                    <div className="hero-banner__card-media">
                      <FadeImg src={item.image.src} alt="" removeOnError />
                    </div>
                  )}
                  <div className="hero-banner__card-body">
                    <p className="hero-banner__label">
                      Latest publication{item.date ? <span> · {item.date}</span> : null}
                    </p>
                    <h2 className="hero-banner__card-title">{item.title}</h2>
                    {/* stretched link: the whole slide is clickable */}
                    <a className="hero-banner__link" href={item.link}>
                      {item.linkLabel}
                      <span className="visually-hidden">: {item.title}</span>
                      {ARROW}
                    </a>
                  </div>
                </article>
              );
            })}

            {total > 1 && (
              <div className="hero-banner__nav">
                <button type="button" onClick={() => go(index - 1)} aria-label="Previous publication">
                  {CHEVRON_PREV}
                </button>
                <button type="button" onClick={() => go(index + 1)} aria-label="Next publication">
                  {CHEVRON_NEXT}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
