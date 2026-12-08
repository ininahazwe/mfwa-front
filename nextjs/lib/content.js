// lib/content.js
//
// Content layer for the MFWA homepage. Each function below returns the
// data for one homepage section, in the shape implied by the
// `<!-- API: ... -->` comments found next to that section in the original
// static `index.html`. Right now every function returns the real,
// hand-authored copy that already lives in that mockup (no placeholder
// text). Once the WordPress REST API is available, only the body of each
// function needs to change — the shape returned should stay the same so
// the components that consume it do not need to change.

import { cache } from "react";
import {
  getWpCategoryBySlug,
  getWpCategoryPosts,
  getWpCountryBySlug,
  getWpCountryPosts,
  getWpImpactStories,
  getWpReports,
  getAllWpReports,
  getWpCategories,
  getWpCountriesBySlug,
  getWpFilteredPosts,
  getWpPostTeasers,
  getWpHomePosts,
  getWpBodyExcerpts,
  searchWp,
  getWpPostBySlug,
  getWpRelatedPosts,
  getIssuesInFocusPosts,
  getOpportunityPosts,
  getWpTagBySlug,
  getWpContentTotals,
} from "./wp";
import { prepareArticleHtml } from "./articleHtml";
import { STAFF, STAFF_TEAMS } from "./staff";
import { BOARD, BOARD_ROLES } from "./board";
import {
  PROGRAMMES,
  SECTIONS,
  LEGAL_SUPPORT,
  STAFF_BY_PROGRAMME,
  programmeBySlug,
  sectionBySlug,
  programmeTiles,
  subpageTiles,
  programmeHref,
} from "./programmeSections";

// Future: return fetch(`${process.env.WP_API_BASE}/wp/v2/menu?slug=primary`).then(r => r.json())
export async function getHeader() {
  return {
    logo: { src: "/images/mfwa-logo-01.png", alt: "" },
    homeAriaLabel: "Media Foundation for West Africa — home",
    brandNameLines: ["Media Foundation", "for West Africa"],
    // "Our Work" points at its own hub (/programmes), "Where We Work" and
    // "Our Impact" (the live site's own label for this item) are real
    // pages too now. Donate has a real destination too, matching the
    // external link already used elsewhere on the site (e.g. getCta,
    // PROGRAMME_TILES' "Donate" tile). "Where We Work" now also covers the
    // live site's "Issues" menu (its 13 categories are chips on that same
    // page — see getWhereWeWorkPage()) — deliberately no separate "Issues"
    // entry. "Reports" (2026-09-27, at Yv's call) replaces the previous
    // "Stories" entry — that one only pointed at the homepage's own
    // "Latest" section (components/Latest.js#stories, still there,
    // unchanged); this instead links to a real page for the live site's
    // Publications > Reports archive — see getReportsPage().
    // 2026-10-16 (retours équipe com, #8/#9/#10): "Reports" becomes
    // "Publications" (the old site's label) and "Data" is back as a tab.
    // Dropdowns are deliberately minimal — never more than 3 entries
    // (#8). Items without `href` are button-only parents (Data has no page
    // of its own, like on the old site); `children[].external` opens the
    // standalone site in a new tab. Revert: restore the flat 5-item array.
    nav: [
      { label: "Our Impact", href: "/impact-stories" },
      // Retours com round 2 (2026-11-03): About gets a 3-entry dropdown.
      // The parent stays a link to /about-us (NavDropdown/MobileNav support
      // href + children). "Board & Staff" targets the #people block of the
      // hub, which presents both and links to each directory.
      {
        label: "Publications",
        href: "/reports",
        children: [
          { label: "Reports", href: "/reports" },
          { label: "Newsletter", href: "https://mfwa.org/newsletter/", external: true },
          { label: "Blog", href: "https://mfwa.org/publication-type/blog/", external: true },
        ],
      },
      {
        label: "Data",
        children: [
          { label: "Mediascape", href: "https://mediascape.mfwa.org", external: true },
          { label: "The Red List", href: "https://memorial.mfwa.org/", external: true },
          { label: "Media Ownership Monitor", href: "https://ghana.mom-gmr.org/", external: true },
        ],
      },

      {
        label: "About us",
        href: "/about-us",
        children: [
          { label: "Our Work", href: "/programmes" },
          { label: "Where We Work", href: "/where-we-work" },
          { label: "Mission and vision", href: "/about-us#drives" },
          { label: "Board & Staff", href: "/about-us#people" },
          { label: "Partners & Funders", href: "/about-us/our-partners" },
        ],
      },
    ],
    // NGOSource badge (#18, 2026-10-16): moved here from the footer —
    // same asset/caption that getFooter() used to carry as `credential`.
    credential: {
      image: { src: "/images/ngo-source.png", alt: "NGOSource Equivalency Determination" },
      caption: "NGOSource Equivalency Determination",
    },
    searchAriaLabel: "Search the site",
    donate: { label: "Donate", href: "https://mfwa.org/donate" },
  };
}

// Future: return fetch(`${process.env.WP_API_BASE}/mfwa/v1/utility-bar`).then(r => r.json())
// Note: the utility bar is HTML-commented-out in the static mockup (hidden
// on purpose by the site owner). This function still extracts its data for
// completeness, but nothing currently renders it.
export async function getUtilityBar() {
  return {
    ngosource: {
      label: "NGOsource",
      badgeMark: { prefix: "NGO", emphasis: "source" },
      caption: "Equivalency Determination on File",
      url: "https://www.ngosource.org/",
    },
    languages: [
      { code: "en", label: "EN", href: "#lang-en", active: true },
      { code: "fr", label: "FR", href: "#lang-fr", active: false },
    ],
  };
}

// Future: return fetch(`${process.env.WP_API_BASE}/wp/v2/hero-slides`).then(r => r.json())
// Homepage news feed — reworked 2026-10-20 (Yv's choices) once
// /wp-json/wp/v2/types showed that the site's news stories are the
// "Issues in Focus" post type (https://mfwa.org/issues-in-focus/) and that
// regular WordPress posts are the opportunities (see STORIES/OPPORTUNITIES
// in lib/wp.js). Both sections now show Issues in Focus:
// - hero carousel: the stories the com team tags « featured »
//   (FEATURED_TAG_SLUG — Issues in Focus have no "sticky" checkbox),
//   up to HERO_COUNT, topped up with the most recent stories that have a
//   featured image;
// - « What's happening »: the most recent stories NOT already in the hero.
// cache() makes getHero() and getLatestStories() share one fetch per render.
// Editorial rule for the com team: a « featured » story needs a featured
// image and an excerpt (the carousel shows both); remove the tag from old ones.
const HERO_COUNT = 4;
const FEATURED_TAG_SLUG = "featured";
const getHomeFeed = cache(async () => {
  const featuredTag = await getWpTagBySlug(FEATURED_TAG_SLUG).catch((err) => {
    console.error(`getHomeFeed: tag "${FEATURED_TAG_SLUG}" unavailable —`, err);
    return null;
  });
  const featured = featuredTag
    ? await getWpHomePosts({ perPage: HERO_COUNT, tagId: featuredTag.id }).catch((err) => {
        console.error("getHomeFeed: featured stories unavailable —", err);
        return [];
      })
    : [];
  const pool = await getWpHomePosts({
    perPage: HERO_COUNT + LATEST_COUNT + 5,
    exclude: featured.map((p) => p.id),
  }).catch((err) => {
    console.error("getHomeFeed: recent stories unavailable —", err);
    return [];
  });
  const hero = featured.filter((p) => p.hasImage);
  for (const post of pool) {
    if (hero.length >= HERO_COUNT) break;
    if (post.hasImage) hero.push(post);
  }
  // 2026-10-21: hero stories without an excerpt get one from their body
  // (see getWpBodyExcerpts in lib/wp.js) — the panel never stays empty.
  const missing = hero.filter((p) => !p.excerpt).map((p) => p.id);
  if (missing.length) {
    const bodies = await getWpBodyExcerpts(missing).catch((err) => {
      console.error("getHomeFeed: body excerpts unavailable —", err);
      return new Map();
    });
    for (const post of hero) if (!post.excerpt && bodies.has(post.id)) post.excerpt = bodies.get(post.id);
  }
  const heroIds = new Set(hero.map((p) => p.id));
  const latest = pool.filter((p) => !heroIds.has(p.id)).slice(0, LATEST_COUNT);
  return { hero, latest };
});

// 2026-12-07 (at Yv's call): the « classic » hero shows the very latest
// publication (most recent Issues in Focus story, featured or not) in the
// card at the bottom right. null if WordPress can't answer — the card is then
// simply not rendered.
// 2026-12-08 (at Yv's call): the card is now a carousel of the 4 most recent
// publications (was: the single latest one). [] if WordPress can't answer.
const HERO_LATEST_COUNT = 4;
const getLatestPublications = cache(async () => {
  const posts = await getWpHomePosts({ perPage: HERO_LATEST_COUNT }).catch((err) => {
    console.error("getLatestPublications: unavailable —", err);
    return [];
  });
  return posts.map((post) => ({
    id: post.id,
    image: post.hasImage ? post.image : null,
    title: post.heading,
    date: post.date,
    link: post.link,
    linkLabel: "Read more",
  }));
});

export async function getHero() {
  return {
    latest: await getLatestPublications(), // array (see HeroBanner.js)
    // 2026-10-19 (at Yv's call): ONE carousel in the hero. The left column is
    // now a fixed statement (official tagline + lede + 2 links) instead of
    // the 4 auto-rotating `slides` below, which stay here unused: delete
    // `intro` to bring the rotating slides back (Hero.js falls back to them).
    intro: {
      title: "Empowering Media & Voices for Public Good",
      lede: "Strengthening media, freedom of expression and democratic participation across West Africa.",
      primary: { label: "Explore our work", href: "#our-work" },
      secondary: { label: "About MFWA", href: "/about-us" },
    },
    // eyebrow removed 2026-10-16 (retours équipe com #3): the logo already
    // sits at the top of every page, so the left box no longer repeats
    // "Media Foundation for West Africa". Hero.js renders the eyebrow only
    // when this field is set — restore the string to bring it back.
    slides: [
      {
        title: "Media & Voices for Public Good",
        lede: "Strengthening media, freedom of expression and democratic participation across West Africa.",
        cta: { label: "Explore our work", href: "#our-work" },
      },
      {
        title: "Defending Journalists on the Front Line",
        lede: "Legal support, safety training and rapid response for reporters facing threats across the region.",
        cta: { label: "See how we help", href: "#safety" },
      },
      {
        title: "Fighting Disinformation with Facts",
        lede: "Fact-checking newsrooms and media literacy campaigns that help citizens tell truth from noise.",
        cta: { label: "See the initiative", href: "#fact-checking" },
      },
      {
        title: "Digital Rights Are Human Rights",
        lede: "Pushing back on internet shutdowns, surveillance and laws that silence people online.",
        cta: { label: "Read the campaign", href: "#digital-rights" },
      },
    ],
    // Swipe-through news carousel (retours équipe com #1, 2026-10-16): the
    // single "Latest news" featured article + its inner image gallery is
    // replaced by four stories the reader swipes (or arrows/dots) through,
    // and the "Latest news" label is gone. Sample copy, like every story
    // in this file, until the WordPress feed is wired in — the first is
    // the former featured article, the other three reuse the titles of
    // the "Latest" grid below.
    // API: news.stories[] { image, region, country, title, excerpt, link, linkLabel }
    news: {
      ariaLabel: "Latest stories",
      // Pinned WordPress stories (see getHomeFeed() above). The hand-written
      // sample stories that used to be here are in lib/content.js.bak-sticky.
      stories: (await getHomeFeed()).hero.map((post) => ({
        image: post.image,
        region: post.categoryName ?? "West Africa",
        country: post.countryName ?? "",
        title: post.heading,
        excerpt: post.excerpt,
        link: post.link,
        linkLabel: "Read more",
      })),
    },
  };
}

// Future: return fetch(`${process.env.WP_API_BASE}/wp/v2/categories?parent=0`).then(r => r.json())
//         and    fetch(`${process.env.WP_API_BASE}/wp/v2/posts?_embed&per_page=4`).then(r => r.json())
export async function getLatestStories() {
  // 2026-10-19 (at Yv's call): the 3 most recent WordPress posts instead of
  // hand-written sample stories, and topics that LINK to the full archive
  // of that issue (the Where We Work explorer) instead of filtering these 3
  // cards in place — see components/Latest.js. If WordPress can't answer,
  // the section shows a short "temporarily unavailable" line instead of
  // failing the homepage or showing made-up stories.
  // Topic choices (Yv left the open questions to me): "MFWA Now" dropped
  // (the 3 cards ARE the latest), "Democracy" → "Accountability", the
  // transparency-and-accountability issue (no "democracy" category exists
  // among the explorer's 13 issues), "Opportunities" → Get Involved
  // (internships, volunteering), the site's own opportunities page.
  // Previous version: lib/content.js.bak-home.
  // Most recent posts not already shown in the hero carousel (getHomeFeed()).
  const items = (await getHomeFeed()).latest;
  return {
    eyebrow: "What’s happening",
    title: "The latest from MFWA",
    titleLines: ["The latest", "from MFWA"],
    // 2026-10-20: the Issues in Focus archive (app/issues-in-focus/page.js)
    // 2026-11-02 (finding 05): two "View all stories" links on the homepage
    // lead to different pages; srSuffix (visually hidden) tells them apart
    // for screen readers without changing the visible label.
    viewAll: { label: "View all stories", srSuffix: " — Issues in Focus", href: "/issues-in-focus" },
    // Retours com round 2 (2026-11-03): six topics, in the com team's order.
    // "Journalist Safety" and the short "Accountability" label left the row.
    // "Peace and social cohesion" has no category among the explorer's 13
    // issues, so it links to the matching programme page.
    topics: [
      { label: "Media Development", href: "/where-we-work?category=media-development" },
      { label: "Transparency and Accountability", href: "/where-we-work?category=transparency-and-accountability" },
      { label: "Peace and Social Cohesion", href: "/programmes/media-peace-social-cohesion" },
      { label: "Free Expression", href: "/where-we-work?category=freedom-of-expression" },
      { label: "Digital Rights", href: "/where-we-work?category=digital-rights" },
      { label: "Investigative Journalism", href: "/where-we-work?category=investigative-journalism" },
    ],
    // 2026-10-21 (homepage UX review, point 5): "Opportunities" (calls,
    // fellowships, vacancies) is not an editorial topic — it left the topics
    // row and sits as its own link next to "View all stories".
    opportunities: { label: "Opportunities", href: "/opportunities" },
    stories: items,
  };
}

// "Stats" band — homepage, right after "The latest from MFWA" (2026-10-30,
// at Yv's call): 3 or 4 key figures in a row, depending on what is
// available. Candidates in priority order; a null figure (WordPress down,
// project count not confirmed yet…) is skipped, the first 4 available are
// kept, and the band is hidden altogether below 3. The live WordPress
// totals come first so the band doesn't repeat the impact figures further
// down (16 countries, 100+ partners…) unless it has to fall back on them.
const KEY_STATS_MAX = 4;
const KEY_STATS_MIN = 3;

// Retours com round 2 (2026-11-03): the bar now shows the three figures the
// com team asked for. PROVISIONAL VALUES — placeholders chosen by Claude, NOT
// real figures: replace them with MFWA's confirmed numbers before launch
// (the labels follow the com team's wording; "FOE" = freedom of expression).
// Previous version (WordPress totals + partners/projects/countries):
// lib/content.js.bak-keystats.
const PROVISIONAL_KEY_FIGURES = [
  { count: 30, suffix: "", label: "years of impact" },
  { count: 150, suffix: "+", label: "media houses supported" },
  { count: 10000, suffix: "+", label: "journalists and civic actors trained" },
  /*{ count: 2000, suffix: "+", label: "impactful stories" },*/
  { count: 1000, suffix: "+", label: "actions carried out" },
];

export async function getKeyStats() {
  return {
    label: "MFWA in figures",
    stats: PROVISIONAL_KEY_FIGURES,
    // 2026-11-04 (step D): sentence for KeyStats variant="statement";
    // numbers are indexes into stats. Figures still provisional.
    // 2026-11-19 (at Yv's call): new sentence and figures (30 years, 150+, 10,000+, 2,000+, 1,000+).
    statement: [
      0, " years of supporting ", 1, " media houses, training ", 2,
      " journalists and civic actors with ", 3, " impactful stories and carrying out ", 4,
      " actions contributing to free expression and democratic governance in West Africa.",
    ],
    // 2026-11-20 (at Yv's call): version "figures" of the band (see
    // KEY_FIGURES_VARIANT in components/KeyStats.js) — the same sentence
    // without the figures, which are shown below it with their labels.
    statementPlain: [
      "Supporting media houses, training journalists and civic actors, telling impactful stories and carrying out actions that contribute to ",
      { strong: "free expression and democratic governance" },
      " in West Africa.",
    ],
  };
}

const LATEST_COUNT = 3;

export async function getWork() {
  return {
    eyebrow: "Our work",
    title: "What we do",
    text: "MFWA works to promote press freedom, strengthen independent media, and protect journalists through advocacy, capacity building and research.",
    link: { label: "Discover our work", href: "/programmes" },
    // 2026-10-30 (at Yv's call): each card opens on a 4:3 photo instead of
    // the number + icon row. Placeholder photos from /public/images until
    // the programmes' own pictures are supplied; `position` = object-position
    // (focal point of the crop). The icons stay in components/Work.js.
    items: [
      {
        num: "01",
        icon: "shield",
        heading: "Freedom of Expression",
        desc: "Protecting journalists and media rights.",
        href: "/programmes/freedom-of-expression",
        tone: "red",
        image: { src: "/images/ghana.jpg", alt: "", position: "50% 40%" },
      },
      {
        num: "02",
        icon: "network",
        heading: "Digital Rights",
        desc: "Safer digital spaces for everyone.",
        href: "/programmes/digital-rights",
        tone: "lavender",
        image: { src: "/images/ghana1.jpg", alt: "", position: "50% 30%" },
      },
      {
        num: "03",
        icon: "document",
        heading: "Media for Democracy and Good Governance",
        desc: "Stronger media for informed societies.",
        href: "/programmes/media-democracy-governance",
        tone: "navy",
        image: { src: "/images/ghana4.jpg", alt: "", position: "50% 55%" },
      },
      {
        num: "04",
        icon: "connections",
        heading: "Peace & Social Cohesion",
        desc: "Media for more inclusive and resilient communities.",
        href: "/programmes/media-peace-social-cohesion",
        tone: "green",
        image: { src: "/images/ghana2.jpg", alt: "", position: "60% 35%" },
      },
    ],
  };
}

// "Opportunities" band — homepage, between "What we do" and "Our expertise"
// (2026-10-30, at Yv's call): the 4 most recent opportunities (WordPress'
// regular posts = calls, fellowships, grants, vacancies — see OPPORTUNITIES
// in lib/wp.js), shown as a dated list on a navy band rather than as image
// cards, to vary from "What's happening" and "Impact stories". If WordPress
// can't answer, or there is nothing to show, the band is simply not rendered.
// 2026-12-08 (at Yv's call): 6 (was 4) — two columns of 3 on the homepage.
const HOME_OPPORTUNITIES_COUNT = 6;

// « Latest from our partners » — homepage, under « Our partners » (2026-12-08,
// at Yv's call), like the live site's section of the same name: the most
// recent entries of the WordPress "partner-highlights" post type (country
// taxonomy, featured image, no excerpt). They are written by the partners
// and live on mfwa.org, so every card links to the live permalink (the site's
// own /articles/ template only knows stories and opportunities).
// Each card carries its country's colour from the Mediascape map (getReach()).
// null when WordPress can't answer or has nothing — the section is not rendered.
const PARTNER_HIGHLIGHTS_COUNT = 4;
const norm = (name) => String(name ?? "").toLowerCase().replace(/^the\s+/, "").replace(/[’']/g, "'").trim();
export async function getPartnerHighlights() {
  const posts = await getWpHomePosts({ perPage: PARTNER_HIGHLIGHTS_COUNT, base: "partner-highlights" }).catch((err) => {
    console.error("getPartnerHighlights failed —", err);
    return [];
  });
  if (!posts.length) return null;
  const colors = new Map((await getReach()).countries.map((c) => [norm(c.name), c.color]));
  return {
    title: "Latest from our partners",
    text: "News and activities from MFWA's country partners and networks across West Africa.",
    viewAll: { label: "More from our partners", href: "https://mfwa.org/partner-highlights/" },
    items: posts.slice(0, PARTNER_HIGHLIGHTS_COUNT).map((post) => ({
      id: post.id,
      link: post.sourceUrl,
      heading: post.heading,
      date: post.date,
      country: post.countryName ?? "",
      color: colors.get(norm(post.countryName)) ?? null,
      image: post.image,
    })),
  };
}

export async function getHomeOpportunities() {
  const res = await getOpportunityPosts({ page: 1, perPage: HOME_OPPORTUNITIES_COUNT }).catch((err) => {
    console.error("getHomeOpportunities failed —", err);
    return null;
  });
  return {
    eyebrow: "Get involved",
    title: "Latest opportunities",
    titleLines: ["Latest", "opportunities"],
    text: "Calls for applications, fellowships, grants, trainings and vacancies from the MFWA and its partners across West Africa.",
    viewAll: { label: "All opportunities", href: "/opportunities" },
    items: (res?.items ?? []).slice(0, HOME_OPPORTUNITIES_COUNT),
  };
}

// Future: return fetch(`${process.env.WP_API_BASE}/mfwa/v1/impact-stats`).then(r => r.json())
export async function getImpactStats() {
  // Funders showcase (retours équipe com #17 / #5, 2026-10-16): the same
  // funding-partner logos as /about-us/our-partners/funding-partners,
  // shown under the home statistics with their count, as "Partners
  // Highlights".
  const { logos: funderLogos } = await getFundingPartnersPage();
  return {
    funders: {
      // 2026-10-21 (homepage UX review, point 4): eyebrow was "Our funders"
      // under the title "Partners Highlights" (com team #17); the link now
      // opens the funding partners page itself (was /about-us/our-partners/).
      // 2026-11-02 (design review N2): no eyebrow, it repeated the title.
      // Previous: eyebrow: "Funding partners",
      eyebrow: null,
      // 2026-11-02 (design review I2): "Partners Highlights" -> sentence
      // case and singular, like the other section titles.
      title: "Our partners",
      count: funderLogos.length,
      countLabel: "funding partners",
      link: { label: "Meet our funding partners", href: "/about-us/our-partners/funding-partners" },
      items: funderLogos,
      // 2026-10-30: logos in a draggable horizontal rail + 3 entries below
      // to the partner pages (components/ImpactStats.js FundersSection).
      railLabel: "Funding partners' logos — drag or scroll sideways",
      nav: [
        { label: "Funding partners", desc: "The organisations that support our work", href: "/about-us/our-partners/funding-partners" },
        { label: "National partners", desc: "Our partner organisations in all 16 countries", href: "/about-us/our-partners/national-partners" },
        { label: "Our networks", desc: "The regional and global networks we belong to", href: "/about-us/our-partners/our-networks" },
      ],
    },
    media: { src: "/images/ghana5.jpg", alt: "" },
    titleLines: ["From story", "to change."],
    text: "Through investigative reporting, research and advocacy, MFWA has helped expose injustice, strengthen media and drive real change across West Africa.",
    cta: { label: "See our impact", href: "/impact-stories" },
    stats: [
      { count: 16, suffix: "", label: "countries" },
      { count: 100, suffix: "+", label: "partners" },
      { count: 1000, suffix: "+", label: "journalists supported" },
      { count: 300, suffix: "+", label: "stories with impact" },
    ],
  };
}

// Homepage « Impact stories » (2026-11-02, design review I5, at Yv's call):
// the 3 most recent WordPress impact stories — the same content as the
// /impact-stories archive — instead of hand-written samples, which carried
// made-up figures, dead #links and photos already used in « What we do ».
// The first one is the large card and needs an excerpt: WordPress's own
// if filled, otherwise the first paragraphs of the body (as in the hero).
// No read time in WordPress, so the cards don't show one. If WordPress
// can't answer, the section is left out rather than showing samples.
// Previous version: lib/content.js.bak-impact.
const IMPACT_HOME_COUNT = 3;
export async function getImpactHighlights() {
  const res = await getWpImpactStories({ perPage: IMPACT_HOME_COUNT, withExcerpt: true }).catch((err) => {
    console.error("getImpactHighlights failed —", err);
    return null;
  });
  const items = res?.items ?? [];
  if (!items.length) return null;

  const [first, ...rest] = items;
  if (!first.excerpt) {
    const bodies = await getWpBodyExcerpts([first.id], { base: "impact-stories", max: 300 }).catch((err) => {
      console.error("getImpactHighlights: body excerpt unavailable —", err);
      return new Map();
    });
    first.excerpt = bodies.get(first.id) ?? "";
  }
  const toCard = (story) => ({
    link: story.link,
    image: story.image,
    tag: [...story.tag, "Impact"],
    heading: story.heading,
    date: story.date,
  });

  return {
    // N2 (2026-11-02): no eyebrow, it repeated the title. Previous: "Impact"
    eyebrow: null,
    title: "Impact stories",
    viewAll: { label: "View all stories", srSuffix: " — impact stories", href: "/impact-stories" }, // finding 05
    featured: { ...toCard(first), excerpt: first.excerpt, ctaLabel: "Read the story" },
    compact: rest.map(toCard),
  };
}

// Future: return fetch(`${process.env.WP_API_BASE}/mfwa/v1/reach`).then(r => r.json())
// Note: `countries` carries the map hit coordinates, the name used by the
// two-column country list, and the `link` each country's map shape /
// marker / list entry navigates to on click — now the matching
// /where-we-work/<slug> page (see getCountryPage), ported from the real
// mfwa.org "country" archive for that country (e.g. Benin:
// https://mfwa.org/benin/). Slugs were confirmed against the live site's
// own "country" taxonomy rather than guessed, since a couple don't follow
// the obvious pattern (Cabo Verde's term is "Cape Verde" → cape-verde;
// Côte d’Ivoire → cote-divoire; The Gambia → gambia, not the-gambia).
export async function getReach() {
  return {
    eyebrow: "Our reach",
    // 2026-10-16 (retours équipe com #4): was ["16 countries.", "One
    // region."]. (#20 asks for "Mediascape" under "Our Reach" — the same
    // heading; see the hand-off note, not applied twice.)
    titleLines: ["Mediascape"],
    text: "We work across West Africa, supporting independent media and protecting press freedom in some of the region\u2019s most challenging environments.",
    link: { label: "Explore our countries", href: "/where-we-work" },
    // 2026-10-21 (homepage UX review, point 4): see Reach.js.
    secondaryLink: { label: "Open the Mediascape data platform", href: "https://mediascape.mfwa.org" },
    map: {
      ariaLabel: "Map of the 16 West African countries where MFWA works",
      // Base country geometries (Natural Earth 1:110m via world-atlas),
      // self-hosted so the map never depends on a third-party CDN at runtime.
      geographyUrl: "/data/countries-110m.json",
      // Frames West Africa the way the reference design does. Tuned by eye
      // against the rendered map \u2014 adjust `scale`/`center` together if the
      // covered countries ever need to sit differently in the frame.
      projection: "geoMercator",
      projectionConfig: { scale: 950, center: [-4, 13] },
    },
    // Alphabetical, matching the order of the static two-column list
    // (8 per column when rendered). `id` is the ISO 3166-1 numeric code,
    // used to match this list against the topojson features \u2014 far more
    // reliable than matching on country name spelling, which varies by
    // dataset (it is NOT the WordPress "country" taxonomy term id \u2014 see
    // getWhereWeWorkPage()'s note on that distinction). `coordinates` is
    // [longitude, latitude] of the capital, used to place each country's
    // marker dot (Cabo Verde has no landmass in the 110m dataset at all,
    // so it renders as a marker only, matching the reference design where
    // it shows as a small offshore dot cluster). `link` now points at the
    // merged Where We Work \u00d7 Issues explorer (see getWhereWeWorkPage())
    // rather than a dedicated per-country page.
    countries: [
      { name: "Benin", color: "#C5E08A", id: "204", slug: "benin", link: "https://mediascape.mfwa.org/country/benin", coordinates: [2.3912, 6.3703] },
      { name: "Burkina Faso", color: "#F08A84", id: "854", slug: "burkina-faso", link: "https://mediascape.mfwa.org/country/burkina-faso", coordinates: [-1.5197, 12.3714] },
      { name: "Cabo Verde", color: "#5C84D8", id: "132", slug: "cape-verde", link: "https://mediascape.mfwa.org/country/cape-verde", coordinates: [-23.5133, 14.9330] },
      { name: "C\u00f4te d\u2019Ivoire", color: "#F28F4F", id: "384", slug: "cote-divoire", link: "https://mediascape.mfwa.org/country/cote-divoire", coordinates: [-4.0083, 5.3599] },
      { name: "The Gambia", color: "#A39BE6", id: "270", slug: "gambia", link: "https://mediascape.mfwa.org/country/gambia", coordinates: [-16.5790, 13.4549] },
      { name: "Ghana", color: "#F7E27A", id: "288", slug: "ghana", link: "https://mediascape.mfwa.org/country/ghana", coordinates: [-0.1870, 5.6037] },
      { name: "Guinea", color: "#E39A7E", id: "324", slug: "guinea", link: "https://mediascape.mfwa.org/country/guinea", coordinates: [-13.5784, 9.6412] },
      { name: "Guinea-Bissau", color: "#D9687A", id: "624", slug: "guinea-bissau", link: "https://mediascape.mfwa.org/country/guinea-bissau", coordinates: [-15.5977, 11.8636] },
      { name: "Liberia", color: "#E88AA6", id: "430", slug: "liberia", link: "https://mediascape.mfwa.org/country/liberia", coordinates: [-10.7605, 6.2907] },
      { name: "Mali", color: "#F2C94C", id: "466", slug: "mali", link: "https://mediascape.mfwa.org/country/mali", coordinates: [-8.0029, 12.6392] },
      { name: "Mauritania", color: "#7FD6B0", id: "478", slug: "mauritania", link: "https://mediascape.mfwa.org/country/mauritania", coordinates: [-15.9582, 18.0735] },
      { name: "Niger", color: "#F7C08A", id: "562", slug: "niger", link: "https://mediascape.mfwa.org/country/niger", coordinates: [2.1128, 13.5127] },
      { name: "Nigeria", color: "#3FA97C", id: "566", slug: "nigeria", link: "https://mediascape.mfwa.org/country/nigeria", coordinates: [7.3986, 9.0765] },
      { name: "Senegal", color: "#FBF0A8", id: "686", slug: "senegal", link: "https://mediascape.mfwa.org/country/senegal", coordinates: [-17.4677, 14.7167] },
      { name: "Sierra Leone", color: "#A9D8F5", id: "694", slug: "sierra-leone", link: "https://mediascape.mfwa.org/country/sierra-leone", coordinates: [-13.2317, 8.4657] },
      { name: "Togo", color: "#B8E3C8", id: "768", slug: "togo", link: "https://mediascape.mfwa.org/country/togo", coordinates: [1.2314, 6.1725] },
    ],
  };
}

// Future: return fetch(`${process.env.WP_API_BASE}/mfwa/v1/expertise`).then(r => r.json())
export async function getExpertise() {
  return {
    eyebrow: "Our expertise",
    title: "Knowledge. Analysis. Impact.",
    titleLines: ["Knowledge. Analysis.", "Impact."],
    text: "We generate evidence and share insights to inform better policies, stronger media and more resilient democracies.",
    // 2026-10-20 (at Yv's call): leads to the reports archive.
    link: { label: "Explore our expertise", href: "/reports" },
    items: [
      {
        icon: "research",
        headingLines: ["Research &", "Analysis"],
        desc: "Evidence for lasting change.",
      },
      {
        icon: "policy",
        headingLines: ["Policy &", "Advocacy"],
        desc: "Amplifying voices, shaping policy.",
      },
      {
        icon: "capacity",
        headingLines: ["Capacity", "Building"],
        desc: "Stronger skills, stronger media.",
      },
      {
        icon: "innovation",
        headingLines: ["Media", "Innovation"],
        desc: "Technology for media freedom.",
      },
    ],
  };
}

// Future: return fetch(`${process.env.WP_API_BASE}/mfwa/v1/cta`).then(r => r.json())
export async function getCta() {
  return {
    media: { src: "/images/4.jpg", alt: "" },
    eyebrow: "Take action",
    // Tagline (retours équipe com #2, 2026-10-16): was "Stronger media /
    // Stronger voices". "Empowering Media & Voices for Public Good" is the
    // slogan the live mfwa.org footer carries — confirm it is the one the
    // com team means by "our official tagline".
    // 2026-10-21 (homepage UX review): the slogan above is already the
    // hero's headline — repeating it here wasted the closing call to action.
    // Previous titleLines: ["Empowering Media &", "Voices for Public Good"].
    titleLines: ["Stand with free expression", "in West Africa."],
    text: "Support our work and help build a future where media, rights and democracy thrive.",
    // `cards` (same review): one card per way to act, replacing the three
    // text links (which also pointed to dead #partner / #engage anchors).
    // Remove `cards` to get the previous text + links layout back.
    cards: [
      {
        label: "Donate",
        text: "Support investigations, legal aid for journalists and press-freedom advocacy across West Africa.",
        href: "https://mfwa.org/donate",
        primary: true,
      },
      {
        label: "Partner",
        text: "Meet the funders, national partners and networks we work with — and join them.",
        href: "/about-us/our-partners",
      },
      {
        label: "Engage",
        text: "Volunteer, intern or join our team at our Accra headquarters.",
        href: "/about-us/get-involved",
      },
    ],
    contact: { label: "Contact us", href: "/contact" },
    // The "Support MFWA" button above the footer was removed (#7) — Donate
    // already lives in the header — and the standalone sites below take
    // its place as a banner. Restore `button: { label, href }` to bring
    // the button back (Cta.js renders it only when present).
    links: [
      { label: "Partner", href: "#partner" },
      { label: "Engage", href: "#engage" },
      { label: "Contact", href: "/contact" },
    ],
    // The « Our other websites » banner moved to getFooter() (2026-12-07).
  };
}

// Future: return fetch(`${process.env.WP_API_BASE}/wp/v2/menu?slug=footer`).then(r => r.json())
export async function getFooter() {
  return {
    logo: { src: "/images/mfwa-logo-01.png", alt: "MFWA" },
    homeAriaLabel: "Media Foundation for West Africa — home",
    brandNameLines: ["Media Foundation", "for West Africa"],
    // Mirrors getHeader()'s nav — see the note there. 2026-10-16 (retours
    // équipe com #10/#9): "Reports" → "Publications" and "Data" is back;
    // the footer lists flat links only (the header carries the dropdowns).
    nav: [
      { label: "Our Work", href: "/programmes" },
      { label: "Where We Work", href: "/where-we-work" },
      { label: "Publications", href: "/reports" },
      { label: "Data", href: "https://mediascape.mfwa.org" },
      { label: "Our Impact", href: "/impact-stories" },
      { label: "About us", href: "/about-us" },
    ],
    // « Our other websites » banner (#7) — the live site's footer "Quick Links". 2026-12-07 (at Yv's call): moved here from getCta(), shown just above the footer's bottom bar.
    // `logo`: optional file in public/images/sites/ (PNG/SVG/WebP, any ratio,
    // shown in a 32px-high white tile after the link; no file = no tile).
    sites: {
      title: "Our other websites",
      items: [
        { name: "WAMECA", host: "wameca.mfwa.org", href: "https://wameca.mfwa.org", logo: "/images/sites/wameca.png" },
        { name: "The Fourth Estate", host: "thefourthestategh.com", href: "https://thefourthestategh.com/", logo: "/images/sites/the-fourth-estate.svg" },
        { name: "Fact-Check Ghana", host: "fact-checkghana.com", href: "https://fact-checkghana.com/", logo: "/images/sites/fact-check-ghana.png" },
        { name: "MediaGB", host: "mediagb.org", href: "https://mediagb.org", logo: "/images/sites/mediagb.png" },
        { name: "DPI Africa", host: "dpi.africa", href: "https://dpi.africa", logo: "/images/sites/dpi-logo.png" },
      ],
    },
    social: [
      { network: "LinkedIn", url: "#" },
      { network: "X (Twitter)", url: "#" },
      { network: "YouTube", url: "#" },
      { network: "Facebook", url: "#" },
      { network: "Instagram", url: "#" },
    ],
    // The NGOSource badge that used to live here (2026-09-28) moved to
    // the header on 2026-10-16 (retours équipe com #18) — see
    // getHeader().credential. Footer.js renders a credential block only
    // if this field comes back, so re-adding { image, caption } here
    // restores it.
    taglineLines: ["For a free and independent media", "in West Africa."],
    copy: "© 2026 MFWA. All rights reserved.",
    legal: [
      { label: "Privacy", href: "#privacy" },
      { label: "Terms", href: "#terms" },
      { label: "Contact", href: "/contact" },
    ],
  };
}

// -- Site search (retours équipe com #13, 2026-10-16) ----------------------
//
// /search?q=… combines two things: (1) a small hand-kept index of this
// site's own pages — the part WordPress can't answer, since most of them
// live in this file rather than in the WP database — matched on title +
// keywords, and (2) WordPress' own search over stories and reports (see
// searchWp() in lib/wp.js). Add a page here when a new top-level page ships.
const SEARCHABLE_PAGES = [
  { title: "Our programmes", href: "/programmes", keywords: "what we do programmes work thematic areas strategy" },
  { title: "Freedom of Expression", href: "/programmes/freedom-of-expression", keywords: "programme press freedom journalists access to information" },
  { title: "Tech & Digital Rights", href: "/programmes/digital-rights", keywords: "programme internet shutdowns surveillance online safety" },
  { title: "Media for Democracy & Good Governance", href: "/programmes/media-democracy-governance", keywords: "programme elections accountability investigative fact-checking" },
  { title: "Media for Peace & Social Cohesion", href: "/programmes/media-peace-social-cohesion", keywords: "programme conflict extremism disinformation peace" },
  { title: "Where we work", href: "/where-we-work", keywords: "countries map issues west africa benin ghana nigeria senegal" },
  { title: "Publications — Reports", href: "/reports", keywords: "reports annual research policy briefs publications" },
  { title: "Our impact stories", href: "/impact-stories", keywords: "impact stories change results" },
  { title: "About MFWA", href: "/about-us", keywords: "about mission vision objectives strategy values faq" },
  { title: "Our staff", href: "/about-us/our-staff", keywords: "team staff people directory" },
  { title: "Our board", href: "/about-us/our-board", keywords: "board members governance" },
  { title: "Our partners", href: "/about-us/our-partners", keywords: "partners" },
  { title: "Funding partners", href: "/about-us/our-partners/funding-partners", keywords: "funders donors funding partners supporters" },
  { title: "National partners", href: "/about-us/our-partners/national-partners", keywords: "national partner organisations" },
  { title: "Our networks", href: "/about-us/our-partners/our-networks", keywords: "networks ifex afex apai wacsof afic" },
  { title: "Get involved", href: "/about-us/get-involved", keywords: "donate volunteer intern support" },
  { title: "Intern", href: "/about-us/get-involved/intern", keywords: "internship intern apply" },
  { title: "Volunteer", href: "/about-us/get-involved/volunteer", keywords: "volunteer volunteering apply" },
  { title: "Contact us", href: "/contact", keywords: "contact email phone address accra" },
  { title: "Mediascape", href: "https://mediascape.mfwa.org", keywords: "data media landscape mediascape", external: true },
  { title: "The Red List", href: "https://memorial.mfwa.org/", keywords: "data memorial journalists killed red list", external: true },
  { title: "Media Ownership Monitor", href: "https://ghana.mom-gmr.org/", keywords: "data media ownership monitor", external: true },
];

export async function getSearchResults(rawQuery) {
  const query = (rawQuery ?? "").trim().slice(0, 100);
  if (!query) return { query: "", pages: [], posts: [], reports: [] };

  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const pages = SEARCHABLE_PAGES.filter((page) => {
    const haystack = `${page.title} ${page.keywords}`.toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });

  // `null` = that half of the WordPress search was unavailable (the page
  // says so instead of pretending nothing matched).
  const { posts, reports } = await searchWp(query);
  return { query, pages, posts, reports };
}

// -- Article page (app/articles/[slug]/page.js) ---------------------------
//
// Connected to WordPress 2026-10-19 (at Yv's call): getArticle(slug) loads
// the post with that slug (getWpPostBySlug), its cleaned-up HTML body
// (lib/articleHtml.js) and 3 related posts. Every post card on the site
// (homepage hero + "What's happening", Where We Work, search) now links
// here — /articles/<slug> — instead of the live mfwa.org permalink.
// Returns null for an unknown slug (→ 404). If WordPress is unreachable
// the error propagates, so an already-cached page keeps being served
// (ISR) instead of being replaced by an error.
// The original placeholder article below is kept as the design reference
// and still answers its own demo slug when WordPress has no such post.
const DEMO_ARTICLE_SLUG = "every-dollar-invested-millions-returned";
const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");

export const getArticle = cache(async (slug) => {
  let post;
  try {
    post = await getWpPostBySlug(slug);
  } catch (err) {
    if (slug === DEMO_ARTICLE_SLUG) return getDemoArticle(slug);
    throw err;
  }
  if (!post) return slug === DEMO_ARTICLE_SLUG ? getDemoArticle(slug) : null;

  const { html, readTime } = prepareArticleHtml(post.html);
  const isOpportunity = post.type === "opportunity";
  const related = await getWpRelatedPosts({
    excludeId: post.id,
    categoryId: isOpportunity ? undefined : post.category?.id,
    base: post.base,
  }).catch(() => []);
  // Until the new site is live, the public URL of a story is still its
  // mfwa.org permalink; set NEXT_PUBLIC_SITE_URL at launch to share
  // /articles/<slug> on the new domain instead.
  const url = SITE_URL ? `${SITE_URL}/articles/${post.slug}` : post.sourceUrl;

  return {
    slug: post.slug,
    source: "wordpress",
    tag: post.tag,
    tagLinks: isOpportunity
      ? [{ label: post.tag[0] ?? "Opportunity", href: "/opportunities" }, post.country && { label: post.country.name }].filter(Boolean)
      : [
          post.category && { label: post.category.name, href: `/where-we-work?category=${post.category.slug}` },
          post.country && { label: post.country.name, href: `/where-we-work?country=${post.country.slug}` },
        ].filter(Boolean),
    title: post.title,
    excerpt: post.excerpt,
    date: post.date,
    isoDate: post.isoDate,
    isoModified: post.isoModified,
    readTime,
    heroImage: post.heroImage,
    share: { url, title: post.title },
    html,
    related,
  };
});

// Placeholder article (layout proposal, 2026-09) — design reference only.
// Note: `author` is kept in the data shape (WordPress will provide one)
// but is intentionally not surfaced by ArticleHeader.js in this layout.
// No `excerpt` here on purpose — that belongs to the story-card shape
// used by pages that list/link to the article (Latest, RelatedArticles),
// not to the article page itself.
function getDemoArticle(slug) {
  return {
    slug,
    source: "demo",
    tag: ["Ghana", "Investigative journalism"],
    title: "Every Dollar Invested, Millions Returned",
    author: {
      name: "Ama Boateng",
      role: "Senior Investigative Reporter, MFWA",
      avatar: { src: "/images/ghana2.jpg", alt: "" },
    },
    date: "12 Sep 2026",
    readTime: "4 min read",
    heroImage: {
      src: "/images/ghana4.jpg",
      alt: "Image d'illustration : rassemblement public au Black Star Square, à Accra.",
    },
    share: {
      url: "https://mfwaonline.org/articles/every-dollar-invested-millions-returned",
      title: "Every Dollar Invested, Millions Returned",
    },
    body: [
      {
        type: "paragraph",
        text: "In 2023, MFWA quietly began funding a handful of community radio stations across three regions with a single condition: every grant had to fund original investigative reporting, not equipment or salaries. Two years on, that small bet has produced an outsized return.",
      },
      {
        type: "paragraph",
        text: "Across the six stations tracked for this report, journalists supported by the programme filed 214 original investigations. Thirty-one of them led directly to public inquiries, audits or policy reversals — a hit rate that surprised even the programme's own designers.",
      },
      {
        type: "heading",
        text: "A grant that kept paying back",
      },
      {
        type: "paragraph",
        text: "«We expected maybe one or two stories a year to really land,» says programme lead Kwame Asante. «What we underestimated was how much a small, reliable grant changes a newsroom's appetite for risk. Editors started assigning reporters to stories that would previously have been shelved for lack of budget.»",
      },
      {
        type: "quote",
        text: "The money was never the point. It was permission to spend three weeks on one story instead of covering three stories in three days.",
        attribution: "Community radio editor, Northern Region",
      },
      {
        type: "paragraph",
        text: "The clearest case is a station in the Northern Region, whose reporting on irregularities in a district water contract triggered an independent audit that recovered funds equivalent to more than 40 times the station's annual grant.",
      },
      {
        type: "heading",
        text: "What comes next",
      },
      {
        type: "paragraph",
        text: "MFWA is now expanding the model to four additional stations in 2027, with a lighter reporting requirement and a peer-mentoring component pairing newer investigative reporters with the programme's first cohort.",
      },
      {
        type: "paragraph",
        text: "The full dataset behind this report, including methodology and station-level outcomes, will be published alongside MFWA's annual impact report later this year.",
      },
    ],
    related: [
      {
        link: "#article-digital-rights",
        image: {
          src: "/images/ghana3.jpg",
          alt: "Image d'illustration : vue aérienne de pirogues de pêche alignées sur une plage.",
        },
        tag: ["Digital rights", "West Africa"],
        heading: "The digital rights challenges facing young people in West Africa",
        date: "10 Sep 2026",
        readTime: "5 min read",
      },
      {
        link: "#article-young-journalists",
        image: {
          src: "/images/ghana2.jpg",
          alt: "Image d'illustration : danseurs en tenues traditionnelles kente lors d'un festival.",
        },
        tag: ["Media", "Sierra Leone"],
        heading: "Supporting young journalists in Sierra Leone: from training to impact",
        date: "07 Sep 2026",
        readTime: "3 min read",
      },
      {
        link: "#article-community-radio",
        image: {
          src: "/images/ghana.jpg",
          alt: "Image d'illustration : une foule dans la rue lors d'un carnaval, avec des plumeaux colorés.",
        },
        tag: ["Democracy", "West Africa"],
        heading: "Why community radio remains vital for democracy in West Africa",
        date: "04 Sep 2026",
        readTime: "6 min read",
      },
    ],
  };
}

// Future: return fetch(`${process.env.WP_API_BASE}/mfwa/v1/newsletter`).then(r => r.json())
// The form itself will eventually POST to a subscribe endpoint (Mailchimp,
// Brevo, or a custom WP route) — see Newsletter.js for the placeholder
// submit handler.
export async function getNewsletter() {
  return {
    eyebrow: "Stay informed",
    titleLines: ["Get our stories", "in your inbox"],
    text: "A monthly digest of investigations, press-freedom alerts and impact stories from across West Africa.",
    placeholder: "you@email.com",
    buttonLabel: "Subscribe",
    privacyNote: "No spam. Unsubscribe anytime.",
  };
}

// -- Category / archive page ---------------------------------------------
//
// Superseded by the merged Where We Work × Issues explorer below —
// /category/<slug> now redirects to /where-we-work?category=<slug> (see
// next.config.mjs) instead of rendering this as its own page. Left in
// place (still correct, just unused) rather than deleted, in case a
// single-category archive without the map is ever wanted again.

const CATEGORY_PAGE_SIZE = 10;

// Returns null when the slug doesn't match a real WordPress category, so
// the page can call notFound() instead of rendering an empty archive.
// Back in use 2026-10-20 (at Yv's call) for categories that are NOT one of
// the 13 "Issues" of the Where We Work explorer — first of all
// "opportunities" (calls, fellowships, vacancies), which has nothing to do
// with a country map. Issue slugs still redirect to the explorer (see
// next.config.mjs and app/category/[slug]/page.js). CATEGORY_INTROS gives a
// category its own eyebrow/description; otherwise the WordPress category
// description is used.
const CATEGORY_INTROS = {
  opportunities: {
    eyebrow: "Get involved",
    description:
      "Calls for applications, fellowships, grants, trainings and vacancies from the MFWA and its partners across West Africa.",
  },
};

export function isIssueCategory(slug) {
  return ISSUE_CATEGORY_SLUGS.includes(slug);
}

export async function getCategoryPage(slug, perPage = CATEGORY_PAGE_SIZE) {
  const category = await getWpCategoryBySlug(slug);
  if (!category) return null;
  const intro = CATEGORY_INTROS[category.slug];

  const { items, totalPages, total } = await getWpCategoryPosts(category.id, {
    page: 1,
    perPage,
  });

  return {
    slug: category.slug,
    label: category.name,
    eyebrow: intro?.eyebrow ?? "Category",
    description:
      intro?.description || category.description || `Reporting, updates and impact stories tagged ${category.name}.`,
    articles: items,
    totalPages,
    total,
  };
}

// -- Where We Work / country archive page -----------------------------------
//
// Superseded the same way as getCategoryPage() just above —
// /where-we-work/<slug> now redirects to /where-we-work?country=<slug>.
// Kept for the same reason (still correct, just unused).
export async function getCountryPage(slug) {
  const country = await getWpCountryBySlug(slug);
  if (!country) return null;

  const { items, totalPages, total } = await getWpCountryPosts(country.id, {
    page: 1,
    perPage: CATEGORY_PAGE_SIZE,
  });

  return {
    slug: country.slug,
    label: country.name,
    eyebrow: "Where we work",
    description: country.description || `Reporting, updates and impact stories from ${country.name}.`,
    articles: items,
    totalPages,
    total,
  };
}

// -- Where We Work × Issues explorer -----------------------------------
//
// Originally two separate destinations: this "Where We Work" hub (map +
// country list), and a not-yet-built "Issues" menu meant to wire up the
// 13 /category/<slug> archives. Merged into one explorer at Yv's call
// (2026-09-25): every article on the live site already carries both a
// country AND a category term (see mapPost()'s two-part "Category ·
// Country" tag in lib/wp.js), so browsing by only one axis at a time just
// loses the other. This page now combines the interactive map (country
// filter) with a row of chips for the 13 Issues categories, both
// filtering the same article grid — /where-we-work/<slug> and
// /category/<slug> redirect here as ?country=/?category= (see
// next.config.mjs) rather than staying separate static archives.
//
// Country data (map/list) still comes from getReach() — single source of
// truth for the 16-country dataset. Category data comes fresh from
// getWpCategories(). Slugs match the live site's taxonomies exactly
// (country verified against /wp-json/wp/v2/country; the 13 category
// slugs match the live "Issues" submenu, read from mfwa.org's own nav) —
// note "cote-divoire", "cape-verde" and "gambia" (not "the-gambia") don't
// follow the obvious pattern from their display names; see getReach()'s
// own note.
//
// Map restyle (2026-09-25, at Yv's call): adopts the look of
// pressattack.africa/tracker — a choropleth shaded by intensity, a hover
// panel with "recent stories", a small stat strip — without adopting its
// data model. That tracker is backed by a real per-incident database
// (state-level location, a severity bucket, gender/assailant fields per
// record); MFWA's WordPress content has none of that, only articles
// tagged by country + category at country-level granularity. So
// "severity" here is really "how much has been published on this
// country" (optionally scoped to the active Issue filter, so the map
// answers "where is THIS topic reported most" when a category chip is
// selected), bucketed relative to the busiest country CURRENTLY in view
// rather than fixed absolute thresholds — those would need retuning
// forever as the archive grows, where a relative scale doesn't.
function severityOf(count, maxCount) {
  if (!count) return "none";
  const ratio = maxCount > 0 ? count / maxCount : 0;
  if (ratio <= 0.25) return "low";
  if (ratio <= 0.5) return "moderate";
  if (ratio <= 0.75) return "high";
  return "critical";
}

const EXPLORE_PAGE_SIZE = 12;
// Small on purpose: this only feeds the map's hover panel ("recent
// stories" for that country), not a results grid — see countryStats
// below.
const MAP_RECENT_PER_COUNTRY = 2;

const ISSUE_CATEGORY_SLUGS = [
  "access-to-information",
  "digital-rights",
  "free-expression-and-the-law",
  "free-expression-violations",
  "freedom-of-assembly",
  "freedom-of-expression",
  "general-news",
  "impunity",
  "investigative-journalism",
  "media-development",
  "regional-development",
  "transparency-and-accountability",
  "safety-of-journalists",
];

const WHERE_WE_WORK_HERO = {
  crumbs: [{ label: "Where we work" }],
  eyebrow: "Where we work",
  titleLines: ["Country", "highlights."],
  lede: "The MFWA works to promote freedom of expression, press freedom, access to information, internet freedom and media development throughout the 16 countries of West Africa — the 15 member states of ECOWAS, and Mauritania.",
  primary: { label: "About MFWA", href: "/about-us" },
  secondary: { label: "Our programmes", href: "/programmes" },
  // This hub's own children (the 16 countries + 13 issues) already
  // fill the full explorer section below, so — unlike
  // PROGRAMME_TILES, which cross-links a page to its four sibling
  // programmes — these tiles cross-link out to the other major site
  // destinations instead, the same "ab-tiles" treatment used on
  // /programmes to keep this hero from leaving the wide empty margin
  // a tile-less "ab-hero__copy--wide" hero otherwise does.
  tiles: [
    { id: "donate", label: "Donate", href: "https://mfwa.org/donate", variant: "halfspin", tone: "dark" },
    { id: "programmes", label: "Our Programmes", href: "/programmes", variant: "broadcast", tone: "pale" },
    { id: "about", label: "About MFWA", href: "/about-us", variant: "press", tone: "white" },
    { id: "involved", label: "Get Involved", href: "/about-us/get-involved", variant: "megaphone", tone: "pale" },
  ],
};

// Per-country coverage for the Where We Work map (count + 2 latest
// headlines), optionally scoped to one issue. Shared by
// getWhereWeWorkPage() and getWhereWeWorkCoverage() below. One failing
// country only greys that country out on the map instead of failing the
// whole call.
async function countryCoverage(countries, wpCountryBySlug, categoryId) {
  return Promise.all(
    countries.map(async (c) => {
      const wpCountry = wpCountryBySlug.get(c.slug);
      if (!wpCountry) return { slug: c.slug, count: 0, recent: [] };
      const { items: recent, total: count } = await getWpPostTeasers({
        countryId: wpCountry.id,
        categoryId,
        perPage: MAP_RECENT_PER_COUNTRY,
      }).catch(() => ({ items: [], total: 0 }));
      return { slug: c.slug, count, recent };
    })
  );
}

// Map coverage only (2026-10-19): what the Where We Work explorer fetches
// (via /api/where-we-work/coverage) when the reader switches issue in
// place — the map is recoloured without reloading the page. Returns
// { [countrySlug]: { count, severity, recent } }.
export async function getWhereWeWorkCoverage({ categorySlug } = {}) {
  const [reach, categories, wpCountries] = await Promise.all([
    getReach(),
    categorySlug ? getWpCategories(ISSUE_CATEGORY_SLUGS) : [],
    getReach().then((r) => getWpCountriesBySlug(r.countries.map((c) => c.slug))),
  ]);
  const category = categorySlug ? categories.find((c) => c.slug === categorySlug) ?? null : null;
  const wpCountryBySlug = new Map(wpCountries.map((c) => [c.slug, c]));
  const stats = await countryCoverage(reach.countries, wpCountryBySlug, category?.id);
  const maxCount = Math.max(0, ...stats.map((s) => s.count));
  return Object.fromEntries(
    stats.map((s) => [s.slug, { count: s.count, severity: severityOf(s.count, maxCount), recent: s.recent }])
  );
}

// Static part of /where-we-work (2026-10-18): hero, intro and the 16
// countries' names/links come from getReach() and this file only — no
// WordPress request — so app/where-we-work/page.js can render them (and the
// skeleton of the explorer) immediately while getWhereWeWorkPage() below
// waits on WordPress inside a <Suspense> boundary.
export async function getWhereWeWorkStatic({ countrySlug, categorySlug } = {}) {
  const reach = await getReach();
  function countryHref(slug) {
    const params = new URLSearchParams();
    if (slug !== countrySlug) params.set("country", slug);
    if (categorySlug) params.set("category", categorySlug);
    const qs = params.toString();
    return `/where-we-work${qs ? `?${qs}` : ""}`;
  }
  return {
    hero: WHERE_WE_WORK_HERO,
    intro: WHERE_WE_WORK_INTRO,
    countries: reach.countries.map((c) => ({ name: c.name, slug: c.slug, href: countryHref(c.slug) })),
    activeCountrySlug: countrySlug ?? null,
  };
}

const WHERE_WE_WORK_INTRO = [
  "In every country, we work through our national partner organisations, our in-country freedom of expression rights monitors, and members of our Network of Human Rights Lawyers, who offer pro-bono legal services in defence of victims of free expression rights violations.",
];

export async function getWhereWeWorkPage({ countrySlug, categorySlug } = {}) {
  // Speed-up (2026-10-18): this used to run as 4 sequential waves of
  // WordPress requests (reach+categories → 16 countries' ids → 16 map
  // queries with full card data, ~64 requests → the grid). It is now 2
  // waves — (1) categories + the 16 countries' ids together, (2) the 16
  // lean map queries (getWpPostTeasers, 1 request each) together with the
  // grid — i.e. ~23 requests instead of ~70, and half the round trips.
  const [reach, categories, wpCountries] = await Promise.all([
    getReach(),
    // Non-fatal (2026-09-28, at Yv's call): the 13 Issues chips are a
    // secondary filter layered on top of the country map/list, not the
    // reason this page exists. If the WordPress origin can't serve
    // /categories even after fetchJson()'s built-in retries (see
    // lib/wp.js) — as happened live, the same 522 origin-timeout seen
    // earlier on /reports, just on a different endpoint — that shouldn't
    // take the whole page down the way an unhandled rejection here
    // would. Falling back to an empty list just means the chips row
    // temporarily shows only "All issues" (WhereWeWorkList.js's chip
    // for that is unconditional, not driven by this array); the map,
    // country list and article grid, none of which depend on
    // categories, still render normally.
    getWpCategories(ISSUE_CATEGORY_SLUGS).catch((err) => {
      console.error("getWhereWeWorkPage: getWpCategories failed, continuing without Issues chips —", err);
      return [];
    }),
    getReach().then((r) => getWpCountriesBySlug(r.countries.map((c) => c.slug))),
  ]);

  const activeCountry = countrySlug
    ? reach.countries.find((c) => c.slug === countrySlug) ?? null
    : null;
  const activeCategory = categorySlug
    ? categories.find((c) => c.slug === categorySlug) ?? null
    : null;

  // getReach()'s country `id` is the ISO 3166-1 numeric code used to
  // match the map's topojson (see its own note) — a different id space
  // from the WordPress "country" taxonomy term id actually needed to
  // filter /posts. All 16 are resolved here in one batched request
  // (getWpCountriesBySlug) rather than one lookup per country, since the
  // map restyle below (severity/recent stories) needs every country's WP
  // id anyway, not just the active one.
  const wpCountryBySlug = new Map(wpCountries.map((c) => [c.slug, c]));
  const activeWpCountry = activeCountry ? wpCountryBySlug.get(activeCountry.slug) ?? null : null;

  // One /posts request per country (small perPage — this only needs a
  // count and a couple of recent headlines, not a full page), scoped to
  // the active category so the choropleth reflects the current Issue
  // filter when one is set. Cached via wp.js's REVALIDATE_SECONDS like
  // every other WP call here, so this doesn't mean 16 live requests on
  // every render — see the note above severityOf().
  const gridPromise = getWpFilteredPosts({
    countryId: activeWpCountry?.id,
    categoryId: activeCategory?.id,
    page: 1,
    perPage: EXPLORE_PAGE_SIZE,
  });
  const countryStats = await countryCoverage(reach.countries, wpCountryBySlug, activeCategory?.id);
  const statsBySlug = new Map(countryStats.map((s) => [s.slug, s]));
  const maxCount = Math.max(0, ...countryStats.map((s) => s.count));
  const countriesReporting = countryStats.filter((s) => s.count > 0).length;
  const busiestSlug = maxCount > 0 ? countryStats.find((s) => s.count === maxCount)?.slug ?? null : null;
  const busiestCountry = busiestSlug
    ? reach.countries.find((c) => c.slug === busiestSlug)?.name ?? null
    : null;

  const { items, totalPages, total } = await gridPromise;

  // Every filter link carries the OTHER axis's current selection along
  // with it (so switching country never drops the category filter, and
  // vice versa), and re-clicking an already-active filter clears it.
  function countryHref(slug) {
    const params = new URLSearchParams();
    if (slug !== activeCountry?.slug) params.set("country", slug);
    if (activeCategory) params.set("category", activeCategory.slug);
    const qs = params.toString();
    return `/where-we-work${qs ? `?${qs}` : ""}`;
  }

  function categoryHref(slug) {
    const params = new URLSearchParams();
    if (activeCountry) params.set("country", activeCountry.slug);
    if (slug !== activeCategory?.slug) params.set("category", slug);
    const qs = params.toString();
    return `/where-we-work${qs ? `?${qs}` : ""}`;
  }

  return {
    hero: WHERE_WE_WORK_HERO,
    intro: WHERE_WE_WORK_INTRO,
    map: reach.map,
    countries: reach.countries.map((c) => {
      const stats = statsBySlug.get(c.slug);
      const count = stats?.count ?? 0;
      return {
        name: c.name,
        id: c.id,
        slug: c.slug,
        href: countryHref(c.slug),
        coordinates: c.coordinates,
        // Map restyle fields (see the note above severityOf()): `count`
        // and `recent` are scoped to the active category filter, so they
        // change along with the chips, not just with the country map.
        count,
        severity: severityOf(count, maxCount),
        recent: stats?.recent ?? [],
      };
    }),
    categories: categories.map((c) => ({
      name: c.name,
      slug: c.slug,
      href: categoryHref(c.slug),
    })),
    activeCountrySlug: activeCountry?.slug ?? null,
    activeCategorySlug: activeCategory?.slug ?? null,
    allIssuesHref: activeCountry ? `/where-we-work?country=${activeCountry.slug}` : "/where-we-work",
    articles: items,
    totalPages,
    total,
    // Small stat strip above the map, echoing the tracker's look with
    // numbers this data model actually has (no verified-deaths-style
    // figures to show, since there's no incident database — see the note
    // above severityOf()).
    stats: {
      total,
      totalCountries: reach.countries.length,
      countriesReporting,
      busiestCountry,
    },
  };
}

// -- Our Impact / Impact Stories --------------------------------------------
//
// A single archive page (not a hub with sub-pages, so this is a plain
// static route rather than a [slug] family): mirrors the live site's own
// /impact-stories/ page (hero title + tagline, straight into a paginated
// story grid, 12 per page — see getWpImpactStories in lib/wp.js for the
// data-model caveat) and its newsletter sign-up block, reusing the
// existing Newsletter component/getNewsletter() as-is rather than
// inventing page-specific copy.
const IMPACT_STORIES_PAGE_SIZE = 12;

// Issues in Focus archive (app/issues-in-focus/page.js, 2026-10-20) — the
// « View all stories » target of the homepage « What's happening ».
export const ISSUES_IN_FOCUS_PAGE_SIZE = 12;
export async function getIssuesInFocusPage() {
  const res = await getIssuesInFocusPosts({ page: 1, perPage: ISSUES_IN_FOCUS_PAGE_SIZE }).catch((err) => {
    console.error("getIssuesInFocusPosts failed —", err);
    return null;
  });
  return {
    eyebrow: "What’s happening",
    label: "Issues in Focus",
    description:
      "News, statements and analysis from the MFWA on freedom of expression, press freedom, digital rights and democratic governance across West Africa.",
    articles: res?.items ?? [],
    totalPages: res?.totalPages ?? 0,
    total: res?.total ?? 0,
  };
}

// Opportunities archive (app/opportunities/page.js, 2026-10-20): every
// regular WordPress post — on this site, the opportunities.
export const OPPORTUNITIES_PAGE_SIZE = 12;
export async function getOpportunitiesPage() {
  const res = await getOpportunityPosts({ page: 1, perPage: OPPORTUNITIES_PAGE_SIZE }).catch((err) => {
    console.error("getOpportunityPosts failed —", err);
    return null;
  });
  return {
    eyebrow: "Get involved",
    label: "Opportunities",
    description:
      "Calls for applications, fellowships, grants, trainings and vacancies from the MFWA and its partners across West Africa.",
    articles: res?.items ?? [],
    totalPages: res?.totalPages ?? 0,
    total: res?.total ?? 0,
  };
}

export async function getImpactStoriesPage() {
  const { items, totalPages, total } = await getWpImpactStories({
    page: 1,
    perPage: IMPACT_STORIES_PAGE_SIZE,
  });

  return {
    eyebrow: "Our impact",
    label: "Impact Stories",
    description:
      "Documented outcomes from our investigative journalism, advocacy and capacity-building work across West Africa — policy reversals, recovered public funds, safer newsrooms and recognised journalism.",
    articles: items,
    totalPages,
    total,
  };
}

// -- Reports (Publications > Reports, 2026-09-27) --------------------------
//
// Mirrors getImpactStoriesPage() exactly — same card grid, same
// pagination size, same Newsletter footer — just pointed at
// getWpReports() (the site's "report" custom post type) instead. See the
// note above getWpReports() in lib/wp.js for what's still unconfirmed
// (the 3-tab category filter on the live archive).
export async function getReportsPage() {
  // Fetches every report (in size-capped batches — see the note on
  // getAllWpReports() in lib/wp.js, added after a single big per_page=100
  // request overflowed Next's 2MB fetch-cache limit on the real site),
  // since the sidebar-filtered grid below needs the whole set to compute
  // which filters actually have content and to filter client-side, not a
  // page at a time. See components/ReportsGrid.js for the sidebar itself.
  const { items, total } = await getAllWpReports();

  // Derive the sidebar's filter buttons from what's actually in the
  // fetched reports (Yv's call, 2026-09-27: "on affiche que les filtres
  // qui ont du contenu") rather than a hardcoded list mirroring the live
  // site's 8 report types — a type with zero reports today just doesn't
  // get a button, and one gets added automatically the day a report using
  // it is published. Sorted alphabetically, matching the live reference
  // page's own (non count-based) button order.
  const filterCounts = new Map();
  for (const item of items) {
    for (const term of item.filterTerms) {
      const existing = filterCounts.get(term.slug);
      if (existing) existing.count += 1;
      else filterCounts.set(term.slug, { slug: term.slug, name: term.name, count: 1 });
    }
  }
  const filters = [...filterCounts.values()].sort((a, b) => a.name.localeCompare(b.name));

  // The live site organises Publications > Reports by 3 higher-level
  // groupings (retours équipe com #11, 2026-10-16): Annual Reports,
  // Freedom of Expression & Digital Rights Reports, and Media for
  // Democracy & Good Governance Reports — the programmes' own reports.
  // Same "only what has content" rule as `filters`, in the live site's
  // order (anything else the taxonomy gains is appended alphabetically).
  const CATEGORY_ORDER = ["annual-reports", "foedr-reports", "mdgg-reports"];
  const categoryCounts = new Map();
  for (const item of items) {
    for (const term of item.categoryTerms ?? []) {
      const existing = categoryCounts.get(term.slug);
      if (existing) existing.count += 1;
      else categoryCounts.set(term.slug, { slug: term.slug, name: term.name, count: 1 });
    }
  }
  const categories = [...categoryCounts.values()].sort((a, b) => {
    const ai = CATEGORY_ORDER.indexOf(a.slug);
    const bi = CATEGORY_ORDER.indexOf(b.slug);
    if (ai !== -1 || bi !== -1) return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
    return a.name.localeCompare(b.name);
  });

  return {
    eyebrow: "Publications",
    label: "Reports",
    description:
      "Annual reports, policy papers and research from MFWA on media freedom, digital rights and democratic governance across West Africa.",
    articles: items,
    filters,
    categories,
    total,
  };
}

// -- About Us --------------------------------------------------------------
//
// Content audit (Sept 2026): on the live site, the intro paragraph, Mission,
// Vision and the 3 Strategic Objectives are duplicated verbatim across
// /about-us/, /about-us/vision-mission/ and /about-us/objectives/ — the
// latter is an entire page whose content is a strict subset of the other
// two. This page says each of those things exactly once: Mission / Vision
// / Strategic Goal as the three `drives` cards, Strategic Objectives and
// Core Values side by side in `strategy`. Everything below (statements,
// staff/board counts, network descriptions, statuses quoted in the FAQ) is
// taken from the live pages, read directly rather than guessed:
//   /about-us/, /about-us/our-staff/, /about-us/our-board/,
//   /about-us/our-partners/, /about-us/our-partners/our-networks/,
//   /about-us/get-involved/
// Sections that stay unique on the live site (the full staff directory,
// the board, partners, Intern/Volunteer detail) link out to mfwa.org — the
// same pattern as Reach.js's country links — until they are ported.
// Future: return fetch(`${process.env.WP_API_BASE}/mfwa/v1/about`).then(r => r.json())
// Number of projects for "At a glance" (#15). NOT provided yet — left null
// on purpose rather than inventing a figure; the "Projects" stat appears
// as soon as this is set to the real number.
const ABOUT_PROJECTS_COUNT = null;

export async function getAboutUs() {
  const fundersCount = (await getFundingPartnersPage()).logos.length;
  return {
    hero: {
      eyebrow: "About MFWA",
      titleLines: ["Defending the truth,", "and the people", "who tell it."],
      lede: "A regional independent NGO with national partner organisations in all 16 countries of West Africa — the region’s biggest media development and freedom of expression organisation.",
      primary: { label: "Get involved", href: "#get-involved" },
      secondary: { label: "Our mission", href: "#drives" },
    },

    glance: {
      eyebrow: "At a glance",
      title: "One organisation, sixteen countries",
      note: "Headquartered in Accra, Ghana",
      stats: [
        { label: "Countries covered", count: 16 },
        { label: "National partner organisations", count: 16 },
        // 2026-10-16 (retours équipe com #15): the "Team members 36" figure
        // was replaced by the funders count (derived from the funding
        // partners list by getAboutUs() below) and, once the number is
        // confirmed, the project count — see ABOUT_PROJECTS_COUNT.
        ...(ABOUT_PROJECTS_COUNT ? [{ label: "Projects", count: ABOUT_PROJECTS_COUNT }] : []),
        { label: "Funders", count: fundersCount },
        { label: "Regional & global networks", count: 6 },
      ],
      credentials: [
        "UN ECOSOC Consultative Status",
        "AU Observer Status (ACHPR)",
        "NGOSource Equivalency Determination",
        "MOU with ECOWAS", // retours com round 2 (2026-11-03)
        "Secretariat of AFEX",
      ],
    },

    drives: {
      eyebrow: "What drives us",
      title: "Mission, vision & goal",
      text: "One mission, one vision and one goal for the 2025–2029 strategic period — said once, in one place.",
      cards: [
        {
          id: "mission",
          num: "01",
          icon: "voice",
          title: "Our Mission",
          text: "To empower, promote and defend media and civic voices for good governance and democratic development in West Africa.",
        },
        {
          id: "vision",
          num: "02",
          icon: "eye",
          title: "Our Vision",
          text: "A peaceful West Africa in which media freedom is fully exercised and all persons are able to express themselves and participate in governance processes without fear, threat or intimidation.",
        },
        {
          id: "goal",
          num: "03",
          icon: "target",
          title: "Strategic Goal",
          text: "Media and civic voices respected and defended in West Africa, and trust in democratic institutions and the media restored through professional journalism and empowered civic voices that hold power to account.",
        },
      ],
    },

    strategy: {
      eyebrow: "Strategic plan",
      title: "Our strategy, 2025–2029",
      objectives: {
        label: "Where we are heading",
        title: "Strategic Objectives",
        items: [
          "A freer and safer environment for independent journalism and expression, offline and online",
          "Strengthened media capacity that enables participatory, responsive, transparent and accountable governance",
          "Increased efficiency, influence and impact of MFWA and its partner organisations",
        ],
      },
      values: {
        label: "How we work",
        title: "Core Values",
        items: [
          "Equality, liberty & social justice",
          "Independence, non-partisanship & non-sectarianism",
          "Excellence & professionalism",
          "Resilience",
          "Digital inclusion",
          "Accountability, transparency & good stewardship",
          "Teamwork, collaboration, cooperation, partnership & solidarity",
        ],
      },
    },

    people: {
      eyebrow: "Who we are",
      title: "The people behind the work",
      text: "Journalists, researchers, lawyers and programme specialists — based in Accra, with correspondents in nearly every country of the region.",
      rows: [
        {
          icon: "team",
          label: "Staff", // #16: was "Team members"
          // 2026-10-20: derived from the directory (lib/staff.js) so this figure
          // and the "Everyone" count on /about-us/our-staff can never drift apart
          // (it was hard-coded at 36 while the directory lists 37).
          count: STAFF.length,
          text: "Full-time staff, fellows and interns at our Accra headquarters, plus correspondents, researchers and a network of lawyers across West Africa who provide legal assistance.",
          href: "/about-us/our-staff",
          linkLabel: "Meet the team",
        },
        {
          icon: "board",
          label: "Board members",
          count: 6,
          text: "Chaired by Sophie Ly Sow, the board brings together the Executive Director and four members who provide governance and strategic oversight.",
          href: "/about-us/our-board",
          linkLabel: "See the board",
        },
      ],
    },

    networks: {
      eyebrow: "Our networks",
      title: "Part of a wider movement",
      text: "We belong to national, regional and international networks that build synergies, mutual learning and broad collaborative advocacy.",
      all: { label: "All our partners", href: "/about-us/our-partners" },
      href: "/about-us/our-partners/our-networks",
      items: [
        { id: "ifex", name: "IFEX", scope: "Global", desc: "Local and international organisations defending free expression as a fundamental human right.", href: "/about-us/our-partners/our-networks#ifex" },
        { id: "afex", name: "AFEX", scope: "Continental", desc: "Africa’s most prominent free-expression organisations — MFWA serves as its Secretariat.", href: "/about-us/our-partners/our-networks#afex" },
        { id: "apai", name: "APAI", scope: "Continental", desc: "The African Platform on Access to Information, advancing the right to information.", href: "/about-us/our-partners/our-networks#apai" },
        { id: "wacsof", name: "WACSOF", scope: "Regional", desc: "The West African Civil Society Forum, uniting CSOs from the fifteen ECOWAS states.", href: "/about-us/our-partners/our-networks#wacsof" },
        { id: "rti-ghana", name: "RTI Ghana", scope: "National", desc: "The coalition behind Ghana’s Right to Information law and its implementation.", href: "/about-us/our-partners/our-networks#rti-ghana" },
        { id: "afic", name: "AFIC", scope: "Continental", desc: "The African Freedom of Information Centre, around 30 CSOs promoting access to information.", href: "/about-us/our-partners/our-networks#afic" },
      ],
    },

    getInvolved: {
      eyebrow: "Get involved",
      title: "Three ways to stand with us",
      text: "Contribute to our work by making a donation, or join our team as a volunteer or an intern.",
      contact: { label: "info@mfwa.org", href: "mailto:info@mfwa.org" },
      actions: [
        {
          num: "01",
          label: "Donate",
          desc: "Support investigations, legal aid for journalists and press-freedom advocacy across West Africa.",
          href: "https://mfwa.org/donate",
        },
        {
          num: "02",
          label: "Intern",
          desc: "Join the Accra team and work alongside our programme, research and investigative staff.",
          href: "/about-us/get-involved/intern",
        },
        {
          num: "03",
          label: "Volunteer",
          desc: "Lend your time and skills to campaigns for media freedom and civic participation.",
          href: "/about-us/get-involved/volunteer",
        },
      ],
    },

    faq: {
      eyebrow: "FAQ",
      title: "Questions, answered",
      contact: { label: "Contact us", href: "mailto:info@mfwa.org" },
      items: [
        {
          q: "What is the MFWA?",
          a: "The Media Foundation for West Africa is a regional independent non-governmental organisation with a network of national partner organisations in all 16 countries of West Africa. It is the biggest and most influential media development and freedom of expression organisation in the region.",
        },
        {
          q: "Where does the MFWA work?",
          a: "Across all 16 countries of West Africa. Our headquarters are in Accra, Ghana, and we have correspondents and researchers in nearly every country of the region, as well as a network of lawyers who provide legal assistance.",
        },
        {
          q: "What official status does the MFWA hold?",
          a: "The MFWA has UN ECOSOC Consultative Status and, at the African Union level, Observer Status with the African Commission on Human and Peoples’ Rights. It holds an Equivalency Determination from NGOSource certifying it as the equivalent of a US public charity, and has a partnership agreement with ECOWAS.",
        },
        {
          q: "What is AFEX?",
          a: "The Africa Freedom of Expression Exchange is the continental network of the most prominent free expression and media development organisations in Africa. The MFWA serves as its Secretariat.",
        },
        {
          q: "How can I support the MFWA?",
          a: "You can make a donation or join our team as a staff member, a volunteer or an intern. For partnership or collaboration, write to info@mfwa.org.",
        },
      ],
    },
  };
}

// -- About Us › Our Staff ------------------------------------------------
//
// Directory data lives in lib/staff.js (see the note there on why it isn't
// fetched from WordPress yet). Team counts for the hero tiles are derived
// from it so they can never drift from the grid.
// Future: return fetch(`${process.env.WP_API_BASE}/mfwa/v1/team`).then(r => r.json())
export async function getStaffPage() {
  const teams = STAFF_TEAMS.map((team) => ({
    ...team,
    count: team.id === "all" ? STAFF.length : STAFF.filter((p) => p.team === team.id).length,
  }));
  return {
    hero: {
      crumbs: [{ label: "About us", href: "/about-us" }, { label: "Our staff" }],
      eyebrow: "Our staff",
      titleLines: ["The people", "behind the work."],
      lede: "Our Accra headquarters brings together full-time staff, fellows and interns — supported by correspondents and researchers in nearly every country of West Africa, and a network of lawyers who provide legal assistance.",
      primary: { label: "Meet the team", href: "#team" },
      secondary: { label: "Work with us", href: "#get-involved" },
    },
    teams,
    directory: {
      eyebrow: "The team",
      title: "Meet our staff",
      text: "Select a portrait to read the full profile, then browse from one profile to the next.",
      people: STAFF,
    },
  };
}

// -- About Us › Our Board ------------------------------------------------
//
// Board data lives in lib/board.js. Unlike the staff directory, the board
// is small enough (6 people) that it doesn't need a team filter — the
// hero tiles below are read-only counts by governance role.
// Future: return fetch(`${process.env.WP_API_BASE}/mfwa/v1/board`).then(r => r.json())
export async function getBoardPage() {
  const countByRole = (key) => BOARD.filter((p) => p.roleKey === key).length;
  return {
    hero: {
      crumbs: [{ label: "About us", href: "/about-us" }, { label: "Our board" }],
      eyebrow: "Our board",
      titleLines: ["Governance,", "at a glance."],
      lede: "MFWA is governed by a six-member board chaired by Sophie Ly Sow, bringing together the Executive Director and four independent members who provide strategic oversight.",
      primary: { label: "Meet the board", href: "#board" },
      secondary: { label: "Meet the team", href: "/about-us/our-staff" },
    },
    tiles: [
      { id: "all", label: "Board", count: BOARD.length, variant: "press", tone: "dark" },
      { id: "chair", label: BOARD_ROLES.chair, count: countByRole("chair"), variant: "quote", tone: "pale" },
      { id: "director", label: BOARD_ROLES.director, count: countByRole("director"), variant: "mic", tone: "white" },
      { id: "member", label: "Board Members", count: countByRole("member"), variant: "orbit", tone: "pale" },
    ],
    directory: {
      eyebrow: "The board",
      title: "Meet our board",
      text: "Select a portrait to read the full profile, then browse from one profile to the next.",
      people: BOARD,
    },
  };
}

// -- About Us › Get Involved ---------------------------------------------
//
// Content audit (Sept 2026): the live hub page (/about-us/get-involved/)
// is three quick-link tabs — Donate, Intern, Volunteer. Donate goes to
// https://mfwa.org/donate, an actual payment form, which stays an
// external link rather than being rebuilt here. Intern and Volunteer are
// full pages (/about-us/get-involved/vacancy/ and /volunteer/) ported in
// full below; the hub only teases them.
// Future: return fetch(`${process.env.WP_API_BASE}/mfwa/v1/get-involved`).then(r => r.json())
export async function getGetInvolvedPage() {
  return {
    hero: {
      crumbs: [{ label: "About us", href: "/about-us" }, { label: "Get involved" }],
      eyebrow: "Get involved",
      titleLines: ["Put your energy", "where it counts."],
      lede: "You can contribute to our work by making a donation, or joining our team as a volunteer or an intern. For partnership or collaboration, write to info@mfwa.org.",
      primary: { label: "Donate", href: "https://mfwa.org/donate" },
      secondary: { label: "Explore the ways", href: "#ways" },
    },
    tiles: [
      { id: "donate", label: "Donate", variant: "halfspin", tone: "dark", href: "https://mfwa.org/donate" },
      { id: "intern", label: "Intern", variant: "tower", tone: "pale", href: "/about-us/get-involved/intern" },
      { id: "volunteer", label: "Volunteer", variant: "megaphone", tone: "white", href: "/about-us/get-involved/volunteer" },
    ],
    ways: {
      eyebrow: "Two ways to join the team",
      title: "Intern or volunteer",
      panels: [
        {
          id: "intern",
          tone: "navy",
          motif: "tower",
          eyebrow: "Internship",
          title: "Join as an intern",
          text: "Six to 24-week placements with hands-on training in advocacy and project management — open to students and graduates across West Africa and beyond.",
          chips: ["6–24 week placements", "Open to graduates & final-year students", "Working knowledge of MS Office"],
          link: { label: "Learn more about interning", href: "/about-us/get-involved/intern" },
        },
        {
          id: "volunteer",
          tone: "red",
          motif: "megaphone",
          eyebrow: "Volunteer",
          title: "Volunteer with us",
          text: "Contribute your time and skills from wherever you're based — or join us in Accra or with any of our national partners.",
          items: ["Fundraising & programme ideas", "Reports & website content", "Events, campaigns & outreach"],
          link: { label: "Learn more about volunteering", href: "/about-us/get-involved/volunteer" },
        },
      ],
    },
  };
}

// -- About Us › Get Involved › Intern -------------------------------------
// Future: return fetch(`${process.env.WP_API_BASE}/wp/v2/pages?slug=vacancy`).then(r => r.json())
export async function getInternPage() {
  return {
    hero: {
      crumbs: [
        { label: "About us", href: "/about-us" },
        { label: "Get involved", href: "/about-us/get-involved" },
        { label: "Intern" },
      ],
      eyebrow: "Internship",
      titleLines: ["Learn by doing,", "on the front line."],
      lede: "Six to 24-week placements for students and graduates who want hands-on experience in advocacy and media development across West Africa.",
      primary: { label: "Apply by email", href: "mailto:recruitments@mfwa.org" },
      secondary: { label: "Volunteer instead", href: "/about-us/get-involved/volunteer" },
    },
    overview: { eyebrow: "Overview", title: "What the internship involves" },
    intro: [
      "If you have a passion or interest in contributing to making West Africa a better place where human rights, freedom of expression, access to information and assembly are respected, while transparent, accountable and participatory governance is practiced, then an internship at the Media Foundation for West Africa is for you.",
      "The MFWA internship offers you a rare opportunity to work in a diverse, multicultural and multinational environment with a dynamic team of people who are results-driven in pursuing freedom of expression and media development across West Africa. In addition to helping you understand the mandate of the organisation, the internship also gives you hands-on training in advocacy and project management, which can contribute to preparing you for your career.",
      "The duration of internships at the MFWA usually ranges between six and 24 weeks.",
    ],
    split: {
      id: "eligibility",
      eyebrow: "Before you apply",
      title: "Who we're looking for",
      panels: [
        {
          id: "who",
          tone: "navy",
          motif: "tower",
          eyebrow: "Eligibility",
          title: "Who can apply",
          text: "Open to anyone with an interest in promoting freedom of expression (online and offline) and media development, who has completed a first or second degree from a recognised university in a relevant field, or is enrolled in a graduate programme. Francophones, Anglophones with a good command of French, and non-Africans are all encouraged to apply.",
        },
        {
          id: "requirements",
          tone: "red",
          motif: "quote",
          eyebrow: "What we look for",
          title: "Requirements",
          chips: [
            "Open-minded and amenable",
            "Innovative, ready to take initiative",
            "Strong interpersonal & communication skills",
            "A team player who also works independently",
            "Working knowledge of Microsoft Office",
          ],
        },
      ],
    },
    involve: {
      eyebrow: "How to apply",
      title: "Ready to apply?",
      text: "We are unable to respond to every applicant. If you are selected, MFWA will contact you directly — no update within six months means the application was not successful this time.",
      contact: { label: "Prefer to volunteer instead?", href: "/about-us/get-involved/volunteer" },
      actions: [
        {
          num: "01",
          label: "Apply now",
          desc: "Submit your CV with a one-page motivation letter addressed to the Executive Director.",
          href: "mailto:recruitments@mfwa.org",
        },
      ],
    },
  };
}

// -- About Us › Get Involved › Volunteer ----------------------------------
// Future: return fetch(`${process.env.WP_API_BASE}/wp/v2/pages?slug=volunteer`).then(r => r.json())
export async function getVolunteerPage() {
  return {
    hero: {
      crumbs: [
        { label: "About us", href: "/about-us" },
        { label: "Get involved", href: "/about-us/get-involved" },
        { label: "Volunteer" },
      ],
      eyebrow: "Volunteer",
      titleLines: ["Give your time,", "wherever you are."],
      lede: "Contribute your skills to press freedom and media development in West Africa — remotely, from our Accra office, or with any of our national partners.",
      primary: { label: "Write to us", href: "mailto:info@mfwa.org" },
      secondary: { label: "Intern instead", href: "/about-us/get-involved/intern" },
    },
    overview: { eyebrow: "Overview", title: "How volunteering works" },
    intro: [
      "If you are passionate about the progress of society, creating conditions that allow people to freely express themselves, or empowering the media to demand accountability from people in power, we are happy to welcome you to our team to contribute to the change we are making. You also learn new skills, get to understand the West African development context, and network with new people in the process.",
      "With the help of technology and the internet, you can contribute to improving governance and human rights in West Africa from wherever you are based. You may also choose to join us at our head office in Accra, Ghana, or with any of our national partners.",
    ],
    split: {
      id: "ways",
      eyebrow: "Get involved",
      title: "Why volunteer, and how",
      panels: [
        {
          id: "why",
          tone: "navy",
          motif: "megaphone",
          eyebrow: "Why volunteer",
          title: "What you'll gain",
          text: "You learn new skills, get to understand the West African development context, and network with new people in the process — all while contributing to the change we are making.",
          chips: ["New skills", "Regional insight", "New connections"],
        },
        {
          id: "ways-to-contribute",
          tone: "red",
          motif: "orbit",
          eyebrow: "Ways to contribute",
          title: "Pick a way to help",
          items: [
            "Sharing your innovative programme ideas with us",
            "Supporting us in fundraising",
            "Writing reports",
            "Developing content for our website",
            "Supporting the organisation of events",
            "Supporting our online campaigns and outreach",
          ],
        },
      ],
    },
    involve: {
      eyebrow: "Join us",
      title: "Ready to join us?",
      text: "Write to us with your CV and tell us how you'd like to contribute — we read every message.",
      contact: { label: "Prefer an internship instead?", href: "/about-us/get-involved/intern" },
      actions: [
        {
          num: "01",
          label: "Get in touch",
          desc: "Send your CV and a short note on how you'd like to help.",
          href: "mailto:info@mfwa.org",
        },
      ],
    },
  };
}

// -- Contact ----------------------------------------------------------------
//
// Standalone page (2026-09-28, at Yv's call) — the site had "Contact"
// links pointing nowhere (getFooter()'s legal nav, getCta()'s "Take
// action" links on the home page, both now updated to /contact) but no
// real destination. No live-form backend exists anywhere on this site
// today (every other "get in touch" moment — Volunteer, Intern, the
// About FAQ — is a mailto: link, see getVolunteerPage() above), so this
// mirrors that same convention rather than introducing the site's first
// working form: address/phone/email as plain info, phone and email as
// tel:/mailto: links. Real values (address, both phone numbers) supplied
// directly by Yv — not guessed, and not reachable from this session
// (mfwa.org is unreachable from every tool surface here, see wp.js's
// notes). Social links deliberately NOT duplicated here — they live in
// getFooter().social (still "#" placeholders; Yv said he'll fill those in
// himself), and the footer already appears on this page like every other.
export async function getContactPage() {
  return {
    hero: {
      crumbs: [{ label: "Contact" }],
      eyebrow: "Contact",
      titleLines: ["Get in touch", "with our team."],
      lede: "Questions about our work, partnerships, media enquiries or anything else — reach us at our Accra head office, by phone, or by email.",
      primary: { label: "Write to us", href: "mailto:info@mfwa.org" },
      secondary: { label: "About MFWA", href: "/about-us" },
    },
    cards: [
      {
        id: "address",
        icon: "pin",
        title: "Address",
        lines: ["FA 678 Aar-Baakor Street, Ogbojo", "Adentan Municipality", "Accra-Ghana"],
      },
      {
        id: "telephone",
        icon: "phone",
        title: "Telephone",
        links: [
          { label: "+233 302 555327", href: "tel:+233302555327" },
          { label: "+233 302 955213", href: "tel:+233302955213" },
        ],
      },
      {
        id: "email",
        icon: "mail",
        title: "Email",
        links: [{ label: "info@mfwa.org", href: "mailto:info@mfwa.org" }],
      },
    ],
  };
}

// -- About Us › Our Partners (hub) ----------------------------------------
// Future: return fetch(`${process.env.WP_API_BASE}/wp/v2/pages?slug=our-partners`).then(r => r.json())
export async function getOurPartnersPage() {
  return {
    hero: {
      crumbs: [{ label: "About us", href: "/about-us" }, { label: "Our partners" }],
      eyebrow: "Our partners",
      titleLines: ["Stronger together,", "across West Africa."],
      lede: "We forge partnerships with credible national, regional and international organisations committed to open societies, freedom of expression, access to information and independent journalism.",
      primary: { label: "Meet our networks", href: "/about-us/our-partners/our-networks" },
      secondary: { label: "National partners", href: "/about-us/our-partners/national-partners" },
    },
    nav: {
      eyebrow: "Explore",
      title: "Three ways we work with others",
      text: "Learn more about our National Partners, our Funding Partners, and the wider Networks we belong to.",
      items: [
        {
          id: "funding",
          name: "Funding Partners",
          scope: "11 funders",
          desc: "The foundations, agencies and companies whose support makes our work across West Africa possible.",
          href: "/about-us/our-partners/funding-partners",
        },
        {
          id: "national",
          name: "National Partners",
          scope: "17 organisations",
          desc: "The leading press-freedom and media-development organisations we work with in each country of the region.",
          href: "/about-us/our-partners/national-partners",
        },
        {
          id: "networks",
          name: "Our Networks",
          scope: "6 networks",
          desc: "The national, regional and international networks that build synergies and broad collaborative advocacy.",
          href: "/about-us/our-partners/our-networks",
        },
      ],
    },
    involve: {
      eyebrow: "Work with us",
      title: "Become a partner",
      text: "Whether you fund, advocate or organise, we welcome new partnerships in pursuit of free expression and media development across West Africa.",
      contact: { label: "Read about our networks", href: "/about-us/our-partners/our-networks" },
      actions: [
        {
          num: "01",
          label: "Get in touch",
          desc: "Write to us about a potential partnership, collaboration or funding opportunity.",
          href: "mailto:info@mfwa.org",
        },
      ],
    },
  };
}

// -- About Us › Our Partners › Funding Partners ----------------------------
// Future: return fetch(`${process.env.WP_API_BASE}/wp/v2/pages?slug=funding-partners`).then(r => r.json())
export async function getFundingPartnersPage() {
  return {
    hero: {
      crumbs: [
        { label: "About us", href: "/about-us" },
        { label: "Our partners", href: "/about-us/our-partners" },
        { label: "Funding partners" },
      ],
      eyebrow: "Funding partners",
      titleLines: ["The support behind", "the work we do."],
      lede: "The work of the MFWA is supported by dedicated and committed funding partners — our impact across West Africa would not be possible without them.",
      primary: { label: "National partners", href: "/about-us/our-partners/national-partners" },
      secondary: { label: "Our networks", href: "/about-us/our-partners/our-networks" },
    },
    overview: { eyebrow: "Support", title: "Who supports our work" },
    intro: ["You may learn more about our funding partners by visiting their respective websites below."],
    logos: [
      { name: "Open Society Foundations", href: "https://www.opensocietyfoundations.org/", logo: "https://mfwa.org/wp-content/uploads/2020/04/Osiwa-1.jpg" },
      { name: "Open Society Initiative for West Africa (OSIWA)", href: "https://www.opensocietyfoundations.org/about/offices-foundations/open-society-initiative-west-africa", logo: "https://mfwa.org/wp-content/uploads/2020/04/Osiwa.jpg" },
      { name: "STAR-Ghana", href: "https://star-ghana.org/", logo: "https://mfwa.org/wp-content/uploads/2020/04/Star-Ghana.jpg" },
      { name: "UNESCO", href: "https://www.unesco.org/en", logo: "https://mfwa.org/wp-content/uploads/2020/04/UNESCO.jpg" },
      { name: "IFEX", href: "https://ifex.org/", logo: "https://mfwa.org/wp-content/uploads/2020/04/Ifex.jpg" },
      { name: "Oxfam IBIS", href: "https://oxfam.dk/en/our-work", logo: "https://mfwa.org/wp-content/uploads/2020/04/Oxfam-Ibis-1024x288.png" },
      { name: "Access Now", href: "https://www.accessnow.org/", logo: "https://mfwa.org/wp-content/uploads/2020/04/Accessnow.jpg" },
      { name: "Global Partners Digital", href: "https://www.gp-digital.org/", logo: "https://mfwa.org/wp-content/uploads/2020/04/Global-partners.jpg" },
      { name: "European Union", href: "https://european-union.europa.eu/index_en", logo: "https://mfwa.org/wp-content/uploads/2022/05/EU.jpg" },
      { name: "Web Foundation", href: "https://webfoundation.org/", logo: "https://mfwa.org/wp-content/uploads/2022/05/web-foundation-570x299-1.png" },
      { name: "MTN Ghana", href: "https://mtn.com.gh/", logo: "https://mfwa.org/wp-content/uploads/2020/04/Mtn.jpg" },
    ],
  };
}

// -- About Us › Our Partners › National Partners ---------------------------
// Future: return fetch(`${process.env.WP_API_BASE}/wp/v2/pages?slug=national-partners`).then(r => r.json())
export async function getNationalPartnersPage() {
  return {
    hero: {
      crumbs: [
        { label: "About us", href: "/about-us" },
        { label: "Our partners", href: "/about-us/our-partners" },
        { label: "National partners" },
      ],
      eyebrow: "National partners",
      titleLines: ["The most influential", "voices, in every country."],
      lede: "We work closely with the leading freedom-of-expression and press-advocacy organisations in each country of West Africa, sharing information and building capacity together.",
      primary: { label: "Funding partners", href: "/about-us/our-partners/funding-partners" },
      secondary: { label: "Our networks", href: "/about-us/our-partners/our-networks" },
    },
    overview: { eyebrow: "Working together", title: "Our partners, country by country" },
    intro: [
      "Our national partners are the most important and influential freedom of expression and press advocacy organisations in their respective countries. We work collaboratively through information sharing, mutual capacity building in organisational development and targeted advocacy objectives.",
    ],
    partners: [
      { id: "agepi", country: "Guinea", name: "AGEPI", text: "Guinea's independent newspaper publishers' association and the country's first press union, founded in 1991.", href: "http://www.mfwa.org/our-partners-list/lassociation-guineenne-des-editeurs-de-la-presse-independante-agepi/" },
      { id: "rpm", country: "Mauritania", name: "RPM", text: "An association of 32 media organisations that safeguards freedom of expression and journalist safety in Mauritania.", href: "https://web.facebook.com/profile.php?id=100069741345763" },
      { id: "olped", country: "Côte d’Ivoire", name: "OLPED", text: "Côte d'Ivoire's media self-regulatory body, promoting press freedom and journalism ethics since 1995.", href: "https://web.facebook.com/Olpedcotedivoire" },
      { id: "gpu", country: "The Gambia", name: "GPU", text: "Founded in 1979, the country's union of journalists pursuing media freedom and professionalism.", href: "http://www.gpu.gm/" },
      { id: "ipc", country: "Nigeria", name: "IPC", text: "A Lagos-based media resource centre building journalists' capacity to hold governance to account.", href: "http://www.ipcng.org" },
      { id: "odem", country: "Benin", name: "ODEM", text: "Benin's media self-regulatory body, promoting professionalism and ethics since 1999.", href: "https://www.mfwa.org/our-partners-list/benin-lobservatoire-de-la-deontologie-et-de-lethique-dans-les-medias-odem/" },
      { id: "synpics", country: "Senegal", name: "SYNPICS", text: "Senegal's journalists' union, defending journalist safety and media professionalism.", href: "https://www.mfwa.org/our-partners-list/synpics/" },
      { id: "mrcg", country: "Sierra Leone", name: "MRCG-SL", text: "A Freetown-based coalition working to strengthen independent, pluralistic media in Sierra Leone.", href: "https://mrcgonline.org/" },
      { id: "sinjotecs", country: "Guinea Bissau", name: "SINJOTECS", text: "Guinea-Bissau's press union, advocating for press freedom and the safety of journalists.", href: "https://web.facebook.com/sinjotecsguinebissau20218" },
      { id: "ujit", country: "Togo", name: "UJIT", text: "A media organisation formed in 1992, upholding excellence, ethics and cohesion in Togolese journalism.", href: "https://www.mfwa.org/our-partners-list/union-des-journalistes-independants-du-togo-ujit/" },
      { id: "cnp-nz", country: "Burkina Faso", name: "CNP-NZ", text: "Burkina Faso's leading press-freedom organisation, and organiser of the annual FILEP festival.", href: "https://cnpress-zongo.org/" },
      { id: "cemesp", country: "Liberia", name: "CEMESP", text: "A Liberian media-development organisation behind the country's Freedom of Information law.", href: "https://www.mfwa.org/our-partners-list/liberia-centre-for-media-studies-and-peace-building-cemesp/" },
      { id: "mp-mali", country: "Mali", name: "Maison de la Presse", text: "The umbrella association for more than fifty media organisations across Mali.", href: "https://www.mfwa.org/our-partners-list/mali-maison-de-la-presse-du-mali-mp/" },
      { id: "onimed", country: "Niger", name: "ONIMED", text: "Niger's self-regulating press body, upholding journalism ethics and training journalists.", href: "https://www.mfwa.org/our-partners-list/observatoire-nigerien-independant-des-medias-onimed/" },
      { id: "ajoc", country: "Cape Verde", name: "AJOC", text: "Cape Verde's independent association of journalists and media professionals, founded in 1990.", href: "https://mfwa.org/our-partners-list/a-associacao-sindical-dos-jornalistas-de-cabo-verde/" },
      { id: "africtivistes", country: "Pan-African", name: "AfricTivistes", text: "A pan-African network of bloggers and cyber-activists using digital tools to strengthen democracy across 45 countries.", href: "https://africtivistes.com/fr/about/history/" },
      { id: "tuwindi", country: "Mali", name: "Tuwindi Foundation", text: "A Mali-based civic-tech organisation running election-monitoring and fact-checking platforms.", href: "https://tuwindi.org/about" },
    ],
  };
}

// -- About Us › Our Partners › Our Networks --------------------------------
// Future: return fetch(`${process.env.WP_API_BASE}/wp/v2/pages?slug=our-networks`).then(r => r.json())
export async function getNetworksPage() {
  return {
    hero: {
      crumbs: [
        { label: "About us", href: "/about-us" },
        { label: "Our partners", href: "/about-us/our-partners" },
        { label: "Our networks" },
      ],
      eyebrow: "Our networks",
      titleLines: ["Part of a", "wider movement."],
      lede: "The MFWA belongs to national, regional and international networks that build synergies, mutual learning and broad collaborative advocacy.",
      primary: { label: "Funding partners", href: "/about-us/our-partners/funding-partners" },
      secondary: { label: "National partners", href: "/about-us/our-partners/national-partners" },
    },
    networks: {
      eyebrow: "Our networks",
      title: "Networks we belong to",
      text: "The MFWA works with different organisations and belongs to several networks — spanning national, regional and international levels.",
      all: { label: "All our partners", href: "/about-us/our-partners" },
      items: [
        { id: "ifex", name: "IFEX", scope: "Global", desc: "Local and international organisations defending free expression as a fundamental human right.", href: "https://ifex.org/" },
        { id: "afex", name: "AFEX", scope: "Continental", desc: "Africa’s most prominent free-expression organisations — MFWA serves as its Secretariat.", href: "https://www.africafex.org/" },
        { id: "apai", name: "APAI", scope: "Continental", desc: "The African Platform on Access to Information, advancing the right to information.", href: "https://www.africanplatform.org/" },
        { id: "wacsof", name: "WACSOF", scope: "Regional", desc: "The West African Civil Society Forum, uniting CSOs from the fifteen ECOWAS states.", href: "https://wacsof-foscao.org/en/" },
        { id: "rti-ghana", name: "RTI Ghana", scope: "National", desc: "The coalition behind Ghana’s Right to Information law and its implementation.", href: "https://www.rti.org/focus-area/international-development" },
        { id: "afic", name: "AFIC", scope: "Continental", desc: "The African Freedom of Information Centre, around 30 CSOs promoting access to information.", href: "https://www.africafoicentre.org/" },
      ],
    },
  };
}

// -- Programmes ("What We Do") ----------------------------------------------
//
// Content audit (Sept 2026): read directly from the live site's five
// programme pages plus the /programmes/ hub and the header mega-menu (for
// the real slugs — several don't follow the "/programmes/<slug>" pattern
// WordPress's own Quick Links box implies). Each programme page's "Quick
// Links" box advertises "Our Activities & Projects" / "Meet The Team" /
// "Success Stories" sub-pages; every one of those 404s on the live site
// itself, so none are replicated here — the one exception checked (Media
// for Democracy & Good Governance's "Next Gen. Investigative Journalism"
// quick link) also 404s, so that focus-area line stays plain text, not a
// link. Two real in-house initiatives ARE live and are kept as external
// links: The Fourth Estate and Fact-check Ghana, both under Media for
// Democracy & Good Governance. A few focus-area bullets on the Freedom of
// Expression page are themselves the exact text of a live "Issues" category
// link (verified against the header mega-menu's Issues submenu) — those
// become internal /category/<slug> links; the rest stay plain text.
// Future: return fetch(`${process.env.WP_API_BASE}/wp/v2/pages?slug=programmes`).then(r => r.json())
//
// Shared hero-tile data for the six Programmes pages: the same "ab-tiles"
// grid used by the About Us / Get Involved / Board / Staff heroes (a motif
// tile grid filling the column beside the copy, instead of the empty
// space a wide, tile-less hero leaves on those pages). The hub's hero
// shows all five; each detail page's hero shows the other four as
// cross-navigation. Each programme keeps the same motif everywhere it
// appears (hub tile, cross-nav tile, and — self only — its own focus
// section's aside motif), so the icon reads as that programme's identity.
const PROGRAMME_TILES = [
  // hubTone (2026-09-30, at Yv's call): the same red/lavender/navy/green/
  // amber palette as focus.tone/header--*/ab-hero--* elsewhere, but kept
  // as a SEPARATE field from "tone" — "tone" (dark/pale/white) is what the
  // 4 cross-nav tiles on each programme detail page's own hero still use,
  // unchanged. Only /programmes' own hub hero remaps tone -> hubTone for
  // its 5 tiles (see getProgrammesPage() below), so this stays scoped to
  // that one page. Revert: in getProgrammesPage(), set tiles back to
  // PROGRAMME_TILES (drop the .map override) — hubTone then goes unread.
  { id: "foe", label: "Freedom of Expression", href: "/programmes/freedom-of-expression", variant: "mic", tone: "dark", hubTone: "prog-red" },
  { id: "digital", label: "Digital Rights", href: "/programmes/digital-rights", variant: "orbit", tone: "pale", hubTone: "prog-lavender" },
  { id: "governance", label: "Media & Governance", href: "/programmes/media-democracy-governance", variant: "newspaper", tone: "white", hubTone: "prog-navy" },
  { id: "peace", label: "Peace & Cohesion", href: "/programmes/media-peace-social-cohesion", variant: "quote", tone: "pale", hubTone: "prog-green" },
  // Institutional Development (retours équipe com #12, 2026-10-16) was
  // removed from the Programmes section: no hub tile, no cross-nav tile,
  // no hub card. Its page (getInstitutionalDevelopmentPage) still exists
  // at /programmes/institutional-development, just no longer linked from
  // here. Revert: restore this entry
  //   { id: "institutional", label: "Institutional Dev.", href: "/programmes/institutional-development", variant: "search", tone: "white", hubTone: "prog-amber" }
  // and the matching hub card in getProgrammesPage().nav.items.
];

export async function getProgrammesPage() {
  return {
    hero: {
      crumbs: [{ label: "Programmes" }],
      eyebrow: "What we do",
      // Retours com round 2 (2026-11-03): hub aligned on two programmes.
      // Previous: "Four ways we" / four thematic areas incl. Media for Peace &
      // Social Cohesion (its page still exists, no longer listed here).
      titleLines: ["Two ways we", "defend free expression."],
      lede: "Over 27 years working across West Africa, our 2025–2029 Strategic Plan focuses on two thematic areas — Freedom of Expression, Tech & Digital Rights, and Media for Democracy & Good Governance — with Institutional Development as a cross-cutting pillar and women's empowerment as a cross-cutting theme.",
      primary: { label: "Our overall strategy", href: "https://mfwa.org/wp-content/uploads/2025/10/Strategic-Plan-doc_MFWA_2025-to-2029_clean-1.pdf" },
      secondary: { label: "About MFWA", href: "/about-us" },
      // Retours com round 2 (2026-11-03): the hub's tile grid shows 2 tiles,
      // not 4. Both still link to the CURRENT programme pages (kept intact
      // until the new pages' content is defined with Yv): the merged tile
      // opens Freedom of Expression, the other one Media & Governance.
      // Detail pages keep using PROGRAMME_TILES for their cross-navigation.
      // Revert: tiles: PROGRAMME_TILES.map((t) => ({ ...t, tone: t.hubTone })),
      // and drop tilesLayout.
      tilesLayout: "duo",
      tiles: [
        { id: "foe-digital", label: "Freedom of Expression, Tech and Digital Rights", href: "/programmes/freedom-of-expression", variant: "mic", tone: "prog-red" },
        { id: "governance", label: "Media for Democracy & Good Governance", href: "/programmes/media-democracy-governance", variant: "newspaper", tone: "prog-navy" },
      ],
    },
    nav: {
      eyebrow: "Explore",
      title: "Our two programmes",
      text: "Each programme is pursued through impact-oriented advocacy, strategic partnerships, research and documentation, and stronger institutional systems.",
      // Previous version: 4 cards (Freedom of Expression, Tech & Digital
      // Rights, Media for Democracy & Good Governance, Media for Peace &
      // Social Cohesion). The merged card links to the current Freedom of
      // Expression page until the new page exists.
      items: [
        {
          id: "foe-digital",
          icon: "mic",
          name: "Freedom of Expression, Tech and Digital Rights",
          scope: "Thematic area",
          desc: "Protecting the right to free expression and access to information, and building a freer and safer online environment for all, especially women.",
          href: "/programmes/freedom-of-expression",
        },
        {
          id: "governance",
          icon: "newspaper",
          name: "Media for Democracy & Good Governance",
          scope: "Thematic area",
          desc: "Strengthening the media's capacity to contribute to participatory, accountable governance.",
          href: "/programmes/media-democracy-governance",
        },
      ],
    },
    involve: {
      eyebrow: "Support this work",
      title: "Help power our programmes",
      text: "Every programme above is made possible by donors, partners and volunteers who share our commitment to free expression in West Africa.",
      contact: { label: "About MFWA", href: "/about-us" },
      actions: [
        {
          num: "01",
          label: "Donate",
          desc: "Support investigations, legal aid for journalists and press-freedom advocacy across West Africa.",
          href: "https://mfwa.org/donate",
        },
      ],
    },
  };
}

// -- Programmes › Freedom of Expression -------------------------------------
// Future: return fetch(`${process.env.WP_API_BASE}/wp/v2/pages?slug=freedom-of-expression-advocacy`).then(r => r.json())
export async function getFreedomOfExpressionPage() {
  return {
    hero: {
      crumbs: [{ label: "Programmes", href: "/programmes" }, { label: "Freedom of Expression" }],
      eyebrow: "Freedom of Expression",
      titleLines: ["Defending a", "fundamental right."],
      lede: "Freedom of Expression is a fundamental human right — yet violations continue to be a major challenge to participatory and accountable governance in West Africa.",
      primary: { label: "Donate", href: "https://mfwa.org/donate" },
      secondary: { label: "All programmes", href: "/programmes" },
      // 2026-10-21 (Yv): the four tiles open this programme's own content
      // (Projects / Meet the team / Legal support / Success stories — see
      // lib/programmeSections.js) instead of the other programmes.
      // Revert: tiles: PROGRAMME_TILES.filter((t) => t.id !== "foe"),
      tiles: programmeTiles("freedom-of-expression"),
      tilesLabel: "Explore this programme",
    },
    overview: { eyebrow: "Overview", title: "Why this programme matters" },
    intro: [
      "In many countries in the region, critical media and dissenting voices are not tolerated and are often abused. The MFWA and its national partners across West Africa work toward ensuring noticeable improvement in respecting and protecting the right to freedom of expression by state and non-state actors, and that the public's right to access information is guaranteed by regional and national laws and respected in practice.",
    ],
    focus: {
      eyebrow: "Areas of work",
      title: "Where we focus our efforts",
      motif: "mic",
      tone: "red",
      contact: { label: "All programmes", href: "/programmes" },
      items: [
        "Law and policy reform advocacy relating to digital migration, Internet freedom, and de-criminalisation of defamation laws",
        "FoE Rights Monitoring, Campaigns and Protection",
        { label: "Freedom of Assembly", href: "/category/freedom-of-assembly" },
        { label: "Freedom of Expression Violations", href: "/category/free-expression-violations" },
        { label: "Freedom of Expression and the Law", href: "/category/free-expression-and-the-law" },
        { label: "Access to information advocacy", href: "/category/access-to-information" },
        "Safety of journalists advocacy",
        { label: "Access to Justice and anti-impunity campaigns", href: "/category/impunity" },
      ],
    },
    // Reports for this programme (retours équipe com #11, 2026-10-16): the
    // live site files its reports under the programme they belong to; the
    // button opens /reports on that grouping.
    reports: {
      eyebrow: "Publications",
      title: "Reports from this programme",
      text: "Read the Freedom of Expression & Digital Rights reports published by MFWA.",
      cta: { label: "Browse the reports", href: "/reports?category=foedr-reports" },
    },
    involve: {
      eyebrow: "Get involved",
      title: "Support this programme",
      text: "Your support helps protect journalists, defend dissenting voices and guarantee the public's right to access information across West Africa.",
      contact: { label: "Explore all our programmes", href: "/programmes" },
      actions: [
        {
          num: "01",
          label: "Donate",
          desc: "Fund advocacy, monitoring and legal support for freedom of expression across the region.",
          href: "https://mfwa.org/donate",
        },
      ],
    },
  };
}

// -- Programmes › Tech & Digital Rights --------------------------------------
// Future: return fetch(`${process.env.WP_API_BASE}/wp/v2/pages?slug=digital-rights`).then(r => r.json())
export async function getDigitalRightsPage() {
  return {
    hero: {
      crumbs: [{ label: "Programmes", href: "/programmes" }, { label: "Tech & Digital Rights" }],
      eyebrow: "Tech & Digital Rights",
      titleLines: ["A freer, safer", "online space for all."],
      lede: "As internet access spreads across West Africa, governments are increasingly exploiting existing laws — and introducing new ones — to limit expression online, while gender inequality keeps many women offline.",
      primary: { label: "Donate", href: "https://mfwa.org/donate" },
      secondary: { label: "All programmes", href: "/programmes" },
      // 2026-10-21 (Yv): the four tiles open this programme's own content
      // (Projects / Meet the team / Legal support / Success stories — see
      // lib/programmeSections.js) instead of the other programmes.
      // Revert: tiles: PROGRAMME_TILES.filter((t) => t.id !== "digital"),
      tiles: programmeTiles("digital-rights"),
      tilesLabel: "Explore this programme",
    },
    overview: { eyebrow: "Overview", title: "Why this programme matters" },
    intro: [
      "In a number of countries in the region, fewer than 10 percent of women have regular internet access. To respond to this and other emerging challenges, the MFWA has decoupled digital rights from its Freedom of Expression programme to make it a full programme with a focus on digital rights issues alone, working with partners toward a freer and safer online environment for expression and participation by all, especially women.",
    ],
    focus: {
      eyebrow: "Areas of work",
      title: "Where we focus our efforts",
      motif: "orbit",
      tone: "lavender",
      contact: { label: "All programmes", href: "/programmes" },
      items: [
        "Improving the policy environment through research and stakeholder engagement",
        "Free expression online",
        "Cybersecurity",
        "Gender digital equity and equality, empowering women to assert their online rights",
      ],
    },
    // Reports for this programme (retours équipe com #11, 2026-10-16): the
    // live site files its reports under the programme they belong to; the
    // button opens /reports on that grouping.
    reports: {
      eyebrow: "Publications",
      title: "Reports from this programme",
      text: "Read the Freedom of Expression & Digital Rights reports published by MFWA.",
      cta: { label: "Browse the reports", href: "/reports?category=foedr-reports" },
    },
    involve: {
      eyebrow: "Get involved",
      title: "Support this programme",
      text: "Your support helps close the digital gender gap and defend a free, safe online space for expression across West Africa.",
      contact: { label: "Explore all our programmes", href: "/programmes" },
      actions: [
        {
          num: "01",
          label: "Donate",
          desc: "Fund digital-rights research, cybersecurity training and online-safety advocacy.",
          href: "https://mfwa.org/donate",
        },
      ],
    },
  };
}

// -- Programmes › Media for Democracy & Good Governance ---------------------
// Future: return fetch(`${process.env.WP_API_BASE}/wp/v2/pages?slug=media-good-governance-and-development`).then(r => r.json())
export async function getMediaGovernancePage() {
  return {
    hero: {
      crumbs: [{ label: "Programmes", href: "/programmes" }, { label: "Media for Democracy & Good Governance" }],
      eyebrow: "Media for Democracy & Good Governance",
      titleLines: ["Media that holds", "power to account."],
      lede: "Gains in the region's democratic consolidation have been dissipating amid coups, weak public-service delivery and corruption — a vibrant, professional and critical media can help rebuild them.",
      primary: { label: "Donate", href: "https://mfwa.org/donate" },
      secondary: { label: "All programmes", href: "/programmes" },
      // 2026-10-21 (Yv): the four tiles open this programme's own content
      // (Projects / Meet the team / Legal support / Success stories — see
      // lib/programmeSections.js) instead of the other programmes.
      // Revert: tiles: PROGRAMME_TILES.filter((t) => t.id !== "governance"),
      tiles: programmeTiles("media-democracy-governance"),
      tilesLabel: "Explore this programme",
    },
    overview: { eyebrow: "Overview", title: "Why this programme matters" },
    intro: [
      "Our strategic objective for this programme is to strengthen the capacity of the media to contribute effectively to participatory, responsive, transparent and accountable governance — expanding civic participation, holding duty bearers accountable, and countering extremist narratives.",
    ],
    focus: {
      eyebrow: "Areas of work",
      title: "Where we focus our efforts",
      motif: "newspaper",
      tone: "navy",
      contact: { label: "All programmes", href: "/programmes" },
      items: [
        "Access to information and civic participation in governance",
        "Media sustainability and professionalism",
        "Investigative reporting",
        "Next Generation Investigative Journalism Fellowship",
        "Mis/disinformation",
        "Citizens–authorities engagement",
      ],
      initiatives: [
        { name: "The Fourth Estate", href: "https://thefourthestategh.com/" },
        { name: "Fact-check Ghana", href: "https://www.fact-checkghana.com/" },
      ],
    },
    // Reports for this programme (retours équipe com #11, 2026-10-16): the
    // live site files its reports under the programme they belong to; the
    // button opens /reports on that grouping.
    reports: {
      eyebrow: "Publications",
      title: "Reports from this programme",
      text: "Read the Media for Democracy & Good Governance reports published by MFWA.",
      cta: { label: "Browse the reports", href: "/reports?category=mdgg-reports" },
    },
    involve: {
      eyebrow: "Get involved",
      title: "Support this programme",
      text: "Your support helps strengthen investigative journalism and counter mis/disinformation across West Africa.",
      contact: { label: "Explore all our programmes", href: "/programmes" },
      actions: [
        {
          num: "01",
          label: "Donate",
          desc: "Fund investigative reporting, fact-checking and media-accountability initiatives.",
          href: "https://mfwa.org/donate",
        },
      ],
    },
  };
}

// -- Programmes › Media for Peace & Social Cohesion --------------------------
// Future: return fetch(`${process.env.WP_API_BASE}/wp/v2/pages?slug=media-for-peace-social-cohesion`).then(r => r.json())
export async function getMediaPeacePage() {
  return {
    hero: {
      crumbs: [{ label: "Programmes", href: "/programmes" }, { label: "Media for Peace & Social Cohesion" }],
      eyebrow: "Media for Peace & Social Cohesion",
      titleLines: ["Media that builds", "peace, not division."],
      lede: "Political instability, violent extremism and the rapid spread of mis/disinformation are increasingly transnational — and the media can either mitigate or exacerbate the tensions they cause.",
      primary: { label: "Donate", href: "https://mfwa.org/donate" },
      secondary: { label: "All programmes", href: "/programmes" },
      // 2026-10-21 (Yv): the four tiles open this programme's own content
      // (Projects / Meet the team / Legal support / Success stories — see
      // lib/programmeSections.js) instead of the other programmes.
      // Revert: tiles: PROGRAMME_TILES.filter((t) => t.id !== "peace"),
      tiles: programmeTiles("media-peace-social-cohesion"),
      tilesLabel: "Explore this programme",
    },
    overview: { eyebrow: "Overview", title: "Why this programme matters" },
    intro: [
      "Our strategic objective for this programme, over 2025–2029, is to engage with the media to address extremism, polarisation and mis/disinformation, and to promote conflict prevention across the region.",
    ],
    focus: {
      eyebrow: "Areas of work",
      title: "Where we focus our efforts",
      motif: "quote",
      tone: "green",
      contact: { label: "All programmes", href: "/programmes" },
      items: [
        "Strengthening collaboration with ECOWAS to promote its conflict-prevention framework through the media",
        "Improving the media's capacity to contribute to regional peace and stability through conflict-sensitive journalism",
        "Countering mis/disinformation and polarising narratives, and mobilising stakeholders to address polarisation",
      ],
    },
    involve: {
      eyebrow: "Get involved",
      title: "Support this programme",
      text: "Your support helps train journalists in conflict-sensitive reporting and counter disinformation across West Africa.",
      contact: { label: "Explore all our programmes", href: "/programmes" },
      actions: [
        {
          num: "01",
          label: "Donate",
          desc: "Fund conflict-sensitive journalism training and anti-disinformation initiatives.",
          href: "https://mfwa.org/donate",
        },
      ],
    },
  };
}

// -- Programmes › Institutional Development ----------------------------------
// Future: return fetch(`${process.env.WP_API_BASE}/wp/v2/pages?slug=institutional-development`).then(r => r.json())
export async function getInstitutionalDevelopmentPage() {
  return {
    hero: {
      crumbs: [{ label: "Programmes", href: "/programmes" }, { label: "Institutional Development" }],
      eyebrow: "Institutional Development",
      titleLines: ["An organisation built", "to last."],
      lede: "Alongside delivering impactful projects, we are committed to building an efficient, nimble and resilient institution that is highly professional in the delivery of its mandate.",
      primary: { label: "Donate", href: "https://mfwa.org/donate" },
      secondary: { label: "All programmes", href: "/programmes" },
      // 2026-10-21 (Yv): the four tiles open this programme's own content
      // (Projects / Meet the team / Legal support / Success stories — see
      // lib/programmeSections.js) instead of the other programmes.
      // Revert: tiles: PROGRAMME_TILES.filter((t) => t.id !== "institutional"),
      tiles: programmeTiles("institutional-development"),
      tilesLabel: "Explore this programme",
    },
    overview: { eyebrow: "Overview", title: "Why this programme matters" },
    intro: [
      "This cross-cutting pillar is solely focused on ensuring the organisation runs as efficiently as possible, so that every other programme can deliver on its mandate.",
    ],
    focus: {
      eyebrow: "Areas of work",
      title: "Where we focus our efforts",
      motif: "search",
      tone: "amber",
      contact: { label: "All programmes", href: "/programmes" },
      items: [
        "Continuously monitoring, evaluating and strengthening institutional policies and practices in line with global best practices",
        "Ensuring compliance with institutional policies and systems, and with those of our funders, for value for money in all we do",
        "Strengthening the capacity of our staff and national partner organisations across the region for optimal delivery",
        "Communicating results, impact and learnings with our partners and funders to inspire and shape future thinking",
      ],
    },
    involve: {
      eyebrow: "Get involved",
      title: "Support this programme",
      text: "Your support helps build the resilient institution behind every one of our programmes across West Africa.",
      contact: { label: "Explore all our programmes", href: "/programmes" },
      actions: [
        {
          num: "01",
          label: "Donate",
          desc: "Fund the institutional systems that keep our programmes running efficiently.",
          href: "https://mfwa.org/donate",
        },
      ],
    },
  };
}


// -- Programmes › content sub-pages (2026-10-21) ------------------------------
//
// /programmes/<programme>/projects | team | legal-support | success-stories
// (app/programmes/[programme]/[section]/page.js). Built from the programme's
// own page data (hero lede, areas of work, reports, "get involved" band) and
// from lib/programmeSections.js. Returns null for an unknown pair → 404.
const PROGRAMME_GETTERS = {
  "freedom-of-expression": () => getFreedomOfExpressionPage(),
  "digital-rights": () => getDigitalRightsPage(),
  "media-democracy-governance": () => getMediaGovernancePage(),
  "media-peace-social-cohesion": () => getMediaPeacePage(),
  "institutional-development": () => getInstitutionalDevelopmentPage(),
};

export function getProgrammeSectionParams() {
  return PROGRAMMES.flatMap((p) => SECTIONS.map((s) => ({ programme: p.slug, section: s.slug })));
}

export async function getProgrammeSection(programmeSlug, sectionSlug) {
  const meta = programmeBySlug(programmeSlug);
  const section = sectionBySlug(sectionSlug);
  const getter = PROGRAMME_GETTERS[programmeSlug];
  if (!meta || !section || !getter) return null;

  const programme = await getter();
  const hero = {
    crumbs: [
      { label: "Programmes", href: "/programmes" },
      { label: meta.short, href: programmeHref(meta) },
      { label: section.label },
    ],
    eyebrow: meta.short,
    titleLines: section.titleLines,
    lede: section.lede(meta),
    primary: { label: "Donate", href: "https://mfwa.org/donate" },
    secondary: { label: meta.short, href: programmeHref(meta) },
    tiles: subpageTiles(programmeSlug, section.key),
    tilesLabel: `${meta.short}: more about this programme`,
  };

  const base = {
    key: section.key,
    programme: meta,
    section,
    hero,
    tone: programme.focus.tone,
    involve: programme.involve,
    title: `${section.label} — ${meta.short}`,
    description: hero.lede,
  };

  if (section.key === "projects") {
    return {
      ...base,
      overview: {
        eyebrow: "Projects",
        title: `Our work in ${meta.short}`,
        text: "Each programme is pursued through impact-oriented advocacy, strategic partnerships, research and documentation, and stronger institutional systems.",
      },
      focus: { ...programme.focus, eyebrow: "Areas of work", title: "What we are working on" },
      reports: programme.reports ?? null,
    };
  }

  if (section.key === "team") {
    const order = STAFF_BY_PROGRAMME[programmeSlug] ?? [];
    const people = order.map((slug) => STAFF.find((p) => p.slug === slug)).filter(Boolean);
    const teams = STAFF_TEAMS.filter((t) => t.id === "all" || people.some((p) => p.team === t.id)).map((t) => ({
      ...t,
      count: t.id === "all" ? people.length : people.filter((p) => p.team === t.id).length,
    }));
    return {
      ...base,
      teams,
      directory: {
        eyebrow: "Meet the team",
        title: `The ${meta.short} team`,
        text: "Select a portrait to read a colleague’s profile.",
        people,
      },
      directoryLink: { label: "See the whole MFWA team", href: "/about-us/our-staff" },
    };
  }

  if (section.key === "legal") {
    return {
      ...base,
      overview: { eyebrow: "Legal support", title: "Defending those whose rights are violated", text: LEGAL_SUPPORT.intro },
      focus: { ...LEGAL_SUPPORT.focus, tone: programme.focus.tone, contact: { label: meta.short, href: programmeHref(meta) } },
      contact: LEGAL_SUPPORT.contact,
    };
  }

  // stories
  const stories = await getImpactStoriesPage();
  return {
    ...base,
    overview: {
      eyebrow: "Success stories",
      title: "Change we have helped bring about",
      text: stories.description,
    },
    stories: {
      articles: stories.articles,
      totalPages: stories.totalPages,
      total: stories.total,
      all: { label: "All impact stories", href: "/impact-stories" },
    },
  };
}
