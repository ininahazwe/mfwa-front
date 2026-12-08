// Programme colour of a story (2026-12-08, at Yv's call — "more colour"): the
// four programme tones of « What we do » (red, lavender, navy, green) are
// reused on the story tags of the homepage (.story__tag, .impact-story__tag,
// see the "data-tone" rules at the end of app/globals.css).
// A story's tone comes from its category (an issue, not a programme: the
// 13 issues are mapped to the closest programme by keyword; anything unknown
// gets a stable tone from a hash of its name, so it never flickers).
const RULES = [
  ["lavender", /digital|online|internet|data|tech|cyber|disinfo|misinfo|fact/i],
  ["green", /peace|cohesion|conflict|election|gender|women|youth|inclusi|communit|culture/i],
  ["red", /expression|journalis|safety|press|freedom|investigat|rights/i],
  ["navy", /democra|govern|transparen|account|media|development|institution|reform|polic|law/i],
];
const TONES = ["red", "lavender", "navy", "green"];

export function toneOf(story) {
  const key = [story?.categoryName, story?.categorySlug, story?.tag?.[0]].filter(Boolean).join(" ");
  if (!key) return undefined;
  const hit = RULES.find(([, re]) => re.test(key));
  if (hit) return hit[0];
  return TONES[[...key].reduce((n, c) => (n + c.charCodeAt(0)) % 97, 0) % TONES.length];
}
