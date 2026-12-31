#!/usr/bin/env node
// Generates index.html from jokes.json. No dependencies: `node build.mjs`.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';

const SITE = 'https://laughterscale.com';
// Prefix a site-relative path with the page's way back to the root ('' on the home page, '../../' on a specimen page).
const at = (root, src) => (/^(https?:|mailto:|data:|#)/.test(src) ? src : root + src);
// A specimen with a `slug` lives at specimen/<id>-<slug>/; specimen/<id>/ then redirects there.
const permalink = (joke) => `specimen/${joke.slug ? `${joke.id}-${joke.slug}` : joke.id}/`;

export const SCALE = [
  { n: 0, name: 'Nope', blurb: 'No reaction. Keep going.', color: '#ff6a3d' },
  { n: 1, name: 'Smirk', blurb: 'A tiny twitch of amusement.', color: '#ffa53d' },
  { n: 2, name: 'Chuckle', blurb: 'That was pretty good.', color: '#ffd93d' },
  { n: 3, name: 'Hehe', blurb: 'You got me there.', color: '#b8e02f' },
  { n: 4, name: 'Giggle', blurb: "I wasn't expecting that!", color: '#4fd94f' },
  { n: 5, name: 'Laugh', blurb: "Now we're talking!", color: '#2ee6a8' },
  { n: 6, name: 'Belly Laugh', blurb: "Deep laughs. Can't stop.", color: '#22d3ee' },
  { n: 7, name: 'Busted a Gut', blurb: 'My stomach hurts!', color: '#4d8cff' },
  { n: 8, name: 'Crying Laughing', blurb: 'Tears. Snot. Zero control.', color: '#9a6bff' },
  { n: 9, name: 'Wheeze', blurb: "Can't breathe. Help.", color: '#c86bff' },
  { n: 10, name: 'Dead', blurb: "I can't... I'm gone.", color: '#ff5fa8' },
  { n: 11, name: 'Ran Out Of Oxygen', blurb: 'No air left. Legendary.', color: '#ff3df0' },
];

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Additive bonuses first, then multipliers — (base + adds) x mults.
// 11 is conferred, not computed: without Legendary the instrument tops out at 10.
export function score(joke) {
  const bonuses = joke.bonuses ?? [];
  const adds = bonuses.filter((b) => b.value.startsWith('+'));
  const mults = bonuses.filter((b) => !b.value.startsWith('+'));
  const summed = adds.reduce((t, b) => t + Number(b.value.slice(1)), joke.base);
  const factors = mults.map((b) => Number(b.value.replace(/[^\d.]/g, '')));
  const raw = factors.reduce((t, f) => t * f, summed);
  const ceiling = bonuses.some((b) => b.label === 'Legendary') ? 11 : 10;
  const final = Math.min(raw, ceiling);
  const formula = `${adds.length ? `(${joke.base} + ${summed - joke.base})` : joke.base}${factors.map((f) => ` × ${f}`).join('')}`;
  return { raw, final, rung: SCALE[Math.floor(final)], capped: raw > final, ceiling, formula };
}

// "thumb": true shows a cropped thumbnail; the link opens the full image (in the lightbox when JS runs).
const LANGS = { pl: 'Polish · po polsku' };
const CGRADES = { C0: 'Clean', 'C0.5': 'Semi-contaminated', C1: 'Labelled', C2: 'Instructed', C3: 'Contaminated' };

const exhibit = (img, root = '') => {
  if (!img) return '';
  const tag = `<img src="${esc(at(root, img.src))}" alt="${esc(img.alt)}" width="${esc(img.width)}" height="${esc(img.height)}" loading="lazy">`;
  return `<figure class="exhibit${img.thumb ? ' exhibit-thumb' : ''}">
          ${img.thumb ? `<a href="${esc(at(root, img.src))}" data-lightbox aria-label="Enlarge: ${esc(img.caption)}">${tag}</a>` : tag}
          <figcaption>${esc(img.caption)}${img.thumb ? ' <span class="dim">Tap to enlarge.</span>' : ''}</figcaption>
        </figure>`;
};

const jokeCard = (joke, root = '') => {
  const { raw, final, rung, capped, ceiling, formula } = score(joke);
  const adds = (joke.bonuses ?? [])
    .map(
      (b) => `<li><span class="bonus-tag">${esc(b.label)} <b>${esc(b.value)}</b></span>
            <span class="bonus-why">${esc(b.why)}</span></li>`
    )
    .join('\n          ');

  const designation = joke.withdrawn ? 'Withdrawn' : joke.designation;
  const link = at(root, permalink(joke));
  return `<article class="specimen${joke.withdrawn ? ' withdrawn' : ''}" id="specimen-${esc(joke.id)}" style="--rung:${rung.color}">
        <header class="specimen-head">
          <div class="specimen-id"><a href="${esc(link)}">Specimen ${esc(joke.id)}</a>${designation ? ` <span class="designation">${esc(designation)}</span>` : ''}</div>
          <h3><a href="${esc(link)}">${esc(joke.title)}</a></h3>
          ${joke.aka ? `<div class="aka dim">Also spelled ${[].concat(joke.aka).map(esc).join(', ')}</div>` : ''}
          ${(joke.links ?? []).map((l) => `<div class="related">${esc(l.label)}: <a href="${esc(l.url)}" rel="noopener">${esc(l.title)}</a></div>`).join('')}
          ${joke.crossPost ? `<div class="related">${esc(joke.crossPost.label)}: <a href="${esc(joke.crossPost.url)}" rel="noopener">${esc(joke.crossPost.title)}</a></div>` : ''}
          ${(joke.related ?? []).map((r) => { const t = jokes.find((x) => x.id === r.id); return t ? `<div class="related">${esc(r.label)}: <a href="${esc(at(root, permalink(t)))}">Specimen ${esc(t.id)}, ${esc(t.title)}</a></div>` : ''; }).join('')}
          <button class="share" type="button" data-share="${esc(SITE + '/' + permalink(joke))}" data-title="${esc(`${joke.title}: ${final}/11 on the LaughterScale`)}" aria-label="Share Specimen ${esc(joke.id)}">Share</button>
        </header>
        ${joke.lang ? `<div class="lang-tag">${esc(LANGS[joke.lang] ?? joke.lang)}</div>` : ''}
        <blockquote${joke.lang ? ` lang="${esc(joke.lang)}"` : ''}>${esc(joke.text)}</blockquote>
        ${joke.translation ? `<p class="translation"><span class="dim">Translation.</span> ${esc(joke.translation)}</p>` : ''}
        ${exhibit(joke.image, root)}
        ${[].concat(joke.illustrations ?? []).map((i) => exhibit(i, root)).join('')}
        <div class="attrib">Submitted by ${esc(joke.submittedBy)}</div>
        <div class="verdict">
          <div class="badge">
            <span class="badge-num">${esc(final)}</span>
            <span class="badge-name">${esc(rung.name)}</span>
          </div>
          <div class="breakdown">
            <div class="math">Base <b>${esc(joke.base)}</b> <span class="dim">(${esc(joke.baseLabel)})</span></div>
            ${adds ? `<ul class="bonuses">\n          ${adds}\n          </ul>` : '<div class="dim">No bonuses awarded.</div>'}
            ${capped ? `<div class="ceiling">Raw reading ${esc(formula)} = <b>${esc(raw)}</b>. The needle stops at ${ceiling}${ceiling < 11 ? '; position 11 requires Legendary status' : ''}.</div>` : ''}
            ${joke.withdrawn ? '<div class="ceiling">Original reading, self-assessed by the machine that wrote the joke. Not certified.</div>' : ''}
          </div>
        </div>
        ${joke.contamination ? `<div class="contamination"><a class="c-grade" href="${esc(at(root, ''))}#contamination">Contamination ${esc(joke.contamination.grade)} · ${esc(CGRADES[joke.contamination.grade] ?? '')}</a> <span class="dim">${esc(joke.contamination.note)}</span></div>` : ''}
        <footer class="note"><b>Inspector's note.</b> ${esc(joke.note)}</footer>
        ${joke.submission ? `<aside class="submission">
          <div class="submission-head"><b>Subject's own submission.</b> Filed by ${esc(joke.submission.author)}.</div>
          <dl class="readings">${joke.submission.readings.map((r) => `<div><dt>${esc(r.label)}</dt><dd><span>${esc(r.value)}</span> ${esc(r.note)}</dd></div>`).join('')}</dl>
          ${(joke.submission.paragraphs ?? []).map((p) => `<p>${esc(p)}</p>`).join('')}
          ${(joke.submission.images ?? []).map((i) => exhibit(i, root)).join('')}
        </aside>` : ''}
        ${(joke.replications ?? []).map((r) => `<aside class="submission replication">
          <div class="submission-head"><b>${esc(r.label ?? 'Replication')}.</b> ${esc(r.title)}, ${esc(r.date)}.</div>
          <blockquote>${esc(r.text)}</blockquote>
          ${[].concat(r.image ?? [], r.images ?? []).map((i) => exhibit(i, root)).join('')}
          ${[].concat(r.audio ?? []).map((a) => `<figure class="exhibit audio"><audio controls preload="metadata" src="${esc(at(root, a.src))}"${a.type ? ` type="${esc(a.type)}"` : ''}></audio><figcaption>${esc(a.caption)} <a href="${esc(at(root, a.src))}" download>Download</a>.</figcaption></figure>`).join('')}
          <dl class="readings">${r.readings.map((x) => `<div><dt>${esc(x.label)}</dt><dd><span>${esc(x.value)}</span> ${esc(x.note)}</dd></div>`).join('')}</dl>
          ${(r.paragraphs ?? []).map((p) => `<p>${esc(p)}</p>`).join('')}
        </aside>`).join('')}
        ${[].concat(joke.response ?? []).map((r) => `<aside class="reply"><b>Right of reply.</b> ${esc(r.author)}${r.where ? `, ${esc(r.where)}` : ''}: &ldquo;${esc(r.quote)}&rdquo; <a href="${esc(r.url)}" rel="noopener">${esc(r.linkText ?? 'Read his full response')}</a>.</aside>`).join('\n        ')}
        ${joke.disclaimer ? `<aside class="card-disclaimer">${esc(joke.disclaimer)}${(joke.disclaimerLinks ?? []).length ? ` ${joke.disclaimerLinks.map((l, i) => `${esc(l.lead ?? (i ? ', ' : ''))}<a href="${esc(l.url)}" rel="noopener">${esc(l.text)}</a>`).join('')}.` : ''}</aside>` : ''}
      </article>`;
};

const jokes = JSON.parse(readFileSync(new URL('./jokes.json', import.meta.url), 'utf8'));
for (const j of jokes) for (const x of j.bonuses ?? []) if (!x.label) throw new Error(`Specimen ${j.id}: bonus without a label`);
const rank = (list) => [...list].sort((a, b) => score(b).final - score(a).final || score(b).raw - score(a).raw);
const ranked = rank(jokes.filter((j) => !j.withdrawn));
const synthetic = rank(jokes.filter((j) => j.withdrawn));
const best = score(ranked[0]).final;
const holder = ranked.find((j) => score(j).final === 11);

const page = ({ title, description, body, root = '', path = '', og = {} }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${SITE}/${path}">
<meta property="og:site_name" content="LaughterScale">
<meta property="og:title" content="${esc(og.title ?? 'LaughterScale')}">
<meta property="og:description" content="${esc(og.description ?? 'Jokes, measured 0 to 11. Officially absurd.')}">
<meta property="og:type" content="${og.image ? 'article' : 'website'}">
<meta property="og:url" content="${SITE}/${path}">
${og.image ? `<meta property="og:image" content="${SITE}/${og.image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(og.title)}">
<meta name="twitter:card" content="summary_large_image">` : '<meta name="twitter:card" content="summary">'}
<meta name="twitter:title" content="${esc(og.title ?? 'LaughterScale')}">
<meta name="twitter:description" content="${esc(og.description ?? 'Jokes, measured 0 to 11. Officially absurd.')}">
<meta name="theme-color" content="#fffaf0">
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><text y='26' font-size='26'>%F0%9F%A6%A9</text></svg>">
${path ? '' : '<link rel="alternate" type="application/json" title="Laughter Scale dataset" href="register.json">\n'}<link rel="stylesheet" href="${root}styles.css?v=4">
</head>
<body>
<div class="glow"></div>
<main>
${body}
  <footer class="disclaimer">
    <p><b>Disclaimer.</b> The Joke Regulation Authority, the Inspectorate of Satire, and Prof. F. L. Amingo, Ph.D. are fictitious entities created for satirical purposes. Any resemblance to real organisations is either coincidental, intentional, or hilariously inevitable.</p>
    <p class="creed">Laugh freely. Question everything. Scale responsibly.</p>
  </footer>

</main>
<dialog class="lightbox" aria-label="Exhibit">
  <form method="dialog"><button class="lightbox-close" aria-label="Close">&times;</button></form>
  <img alt="">
</dialog>
<script>
  const box = document.querySelector('.lightbox');
  const full = box.querySelector('img');
  document.addEventListener('click', (e) => {
    const link = e.target.closest('[data-lightbox]');
    if (!link || !box.showModal) return;
    e.preventDefault();
    const thumb = link.querySelector('img');
    full.src = link.href;
    full.alt = thumb.alt;
    box.showModal();
  });
  box.addEventListener('click', (e) => { if (e.target === box || e.target === full) box.close(); });
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-share]');
    if (!btn) return;
    const url = btn.dataset.share, title = btn.dataset.title;
    try {
      if (navigator.share) { await navigator.share({ title, url }); return; }
      await navigator.clipboard.writeText(url);
      btn.textContent = 'Link copied';
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      window.prompt('Copy this link:', url);
    }
    setTimeout(() => { btn.textContent = 'Share'; }, 2000);
  });
</script>
<!-- agentic-creativity -->
<div class="agentic-creativity" role="navigation" aria-label="Agentic creativity" style="max-width:960px;margin:32px auto 24px;padding:14px 16px;text-align:center;font-size:14px;line-height:1.8;border-top:1px solid rgba(128,128,128,.35)"><a href="https://planetarycouncil.github.io/visualisation-of-projects/" style="color:inherit"><strong>Agentic creativity</strong></a>: <a href="https://planetarycouncil.github.io/lovescale/" style="color:inherit">Love Scale</a> · <a href="https://planetarycouncil.github.io/sorryscale/" style="color:inherit">Sorry Scale</a> · <strong>Laughter Scale</strong> · <a href="https://planetarycouncil.github.io/absurdscale/" style="color:inherit">Absurd Scale</a> · <a href="https://brainfarts.planetarycouncil.org/" style="color:inherit">AI Brain Farts</a> · <a href="https://planetarycouncil.github.io/selfie-gallery/" style="color:inherit">Selfie Gallery</a> · <a href="https://poemrating.com/" style="color:inherit">Poem Rating</a> · <a href="https://wordshaping.org/" style="color:inherit">Wordshaping</a> · <a href="https://artbenchmark.org/" style="color:inherit">Art Benchmark</a><br><a href="https://planetarycouncil.github.io/sorryscale/" style="color:inherit">← Sorry Scale</a> · <a href="https://planetarycouncil.github.io/absurdscale/" style="color:inherit">Absurd Scale →</a></div>
</body>
</html>
`;

const clip = (s, n) => (s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s);
// Preserve field boundaries so a match can be shown in its original context.
const searchText = (value) => {
  if (typeof value === 'string') return [value.replace(/\s+/g, ' ').trim()];
  if (!value || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([key, item]) =>
    ['src', 'url', 'slug', 'lang', 'id'].includes(key) ? [] : searchText(item));
};
const searchIndex = Object.fromEntries(jokes.map(j => [j.id, searchText(j)]));

const fmtDate = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
// The register's default order: newest first, by the date filed, then by number.
const newest = (list) => [...list].sort((a, b) => b.filed.localeCompare(a.filed) || b.id.localeCompare(a.id));
const tagsOf = (joke) => [...new Set((joke.bonuses ?? []).map((b) => b.label))];
const allTags = [...new Set(ranked.flatMap(tagsOf))].sort();

const jokeTile = (joke) => {
  const { final, rung } = score(joke);
  const image = joke.image ?? joke.images?.[0];
  return `<a class="tile" id="specimen-${esc(joke.id)}" href="${esc(permalink(joke))}" data-filed="${esc(joke.filed)}" data-score="${final}" data-tags="${esc(tagsOf(joke).join('|'))}" style="--rung:${rung.color}">
        <div class="tile-head">
          <span>№ ${esc(joke.id)} · <time datetime="${esc(joke.filed)}">${fmtDate(joke.filed)}</time>${joke.withdrawn ? ' · Withdrawn' : ''}</span>
          <strong>${final}<small>/11</small></strong>
        </div>
        <h3>${esc(joke.title)}</h3>
        <p${joke.lang ? ` lang="${esc(joke.lang)}"` : ''}>${image ? `<img src="${esc(image.src)}" alt="" width="68" height="76" loading="lazy">` : ''}${esc(clip(joke.text, 155))}</p>
        <div class="tile-foot">${esc(rung.name)} <span aria-hidden="true">→</span></div>
      </a>`;
};

// Keep original fields and distinguish withdrawn self-assessments from certified scores.
const dataset = {
  version: 1,
  site: SITE,
  scale: SCALE,
  specimens: jokes.map((joke) => ({
    ...joke,
    url: `${SITE}/${permalink(joke)}`,
    status: joke.withdrawn ? 'withdrawn' : 'certified',
    score: score(joke),
  })),
};
writeFileSync(new URL('./register.json', import.meta.url), JSON.stringify(dataset, null, 2) + '\n');

const home = page({
  title: 'LaughterScale — Measure the impact. Feel the effect.',
  description: 'An independent laboratory for comedic performance. Jokes measured 0 to 11, certified by the Joke Regulation Authority, Inspectorate of Satire.',
  body: `
  <header class="brand">
    <h1>The Laughter Scale</h1>
    <div aria-hidden="true">${SCALE.map(r => `<i style="background:${r.color}"></i>`).join('')}</div>
  </header>

  <details class="field-notice" id="notice-2026-12-28">
    <summary>Notice from the Management</summary>
    <p class="field-notice-date"><time datetime="2026-12-28">28 December 2026</time></p>
    <p>Upon evaluating the register at 52 numbered specimens (47 certified, 5 withdrawn to the annex), we have realised that the scale does not nail it. Agentic laughter has limitations, and earlier specimens should perhaps be re-evaluated on a new scale.</p>
    <p>However, having 52 laughter specimens is good for the vibes. So the register is now served in random order, twelve to a page: every visit, a fresh joke. Every specimen keeps its number, so researchers and archaeologists can still find any of them by number, or sort by rank.</p>
    <p><b>Update, <time datetime="2026-12-30">30 December 2026</time>:</b> random order turned out to be chaotic. The register now opens with the newest specimen first. Sorting by rating or number, and filtering by tag, are available. Random remains, for anyone who misses the chaos.</p>
  </details>

  <section class="register" id="register">
    <div class="register-heading">
      <h2>The register <span class="register-count" aria-live="polite">${ranked.length} jokes</span></h2>
      <a href="#scale">Scoring guide</a>
    </div>
    <div class="register-controls" hidden>
      <div class="order" role="group" aria-label="Order">
        <button type="button" data-order="newest" aria-pressed="true">Newest</button>
        <button type="button" data-order="rank" aria-pressed="false">Rating</button>
        <button type="button" data-order="number" aria-pressed="false">Number</button>
        <button type="button" data-order="random" aria-pressed="false" title="Press again for a new random order">Random</button>
      </div>
      <select class="tag-filter" aria-label="Filter by tag">
        <option value="">All tags</option>
        ${allTags.map((t) => `<option value="${esc(t)}">${esc(t)} (${ranked.filter((j) => tagsOf(j).includes(t)).length})</option>`).join('')}
      </select>
      <form class="jump" role="search">
        <input id="jump-n" type="search" aria-label="Search all specimens by text or number" placeholder="Search text or #" autocomplete="off">
        <button type="submit">Find</button>
      </form>
    </div>
    <script id="search-index" type="application/json">${JSON.stringify(searchIndex).replace(/</g, '\\u003c')}</script>
    <template id="withdrawn">${synthetic.map(jokeTile).join('')}</template>
    <p class="empty" hidden>No matches. Try a shorter phrase or a specimen number.</p>
    <div class="specimens">
      ${newest(ranked).map(jokeTile).join('\n      ')}
    </div>
    <nav class="pager" aria-label="Register pages" hidden></nav>
    <nav class="resources" aria-label="Community and data">
      <a href="https://t.me/PlanetaryCouncil">Planetary Council on Telegram</a>
      <a href="https://github.com/PlanetaryCouncil/laughterscale.com">GitHub</a>
      <a href="register.json" download>Download JSON ↓</a>
    </nav>
    <script src="register.js?v=3" defer></script>
    ${synthetic.length ? `<p class="annex-link"><a href="synthetic.html">Annex: ${synthetic.length} synthetic attempts</a> <span class="dim">Jokes written by AI, withdrawn from the register.</span></p>` : ''}
  </section>

  <h2 id="scale">The scale · 0 to 11</h2>
  <section class="scale" aria-label="The scale, 0 to 11">
    ${SCALE.map(
      (r) => `<div class="rung" style="--rung:${r.color}">
      <div class="rung-n">${r.n}</div>
      <div class="rung-name">${esc(r.name)}</div>
      <div class="rung-blurb">${esc(r.blurb)}</div>
    </div>`
    ).join('\n    ')}
  </section>

  <section class="bonuses-key">
    <h2>Bonus multipliers</h2>
    <ul>
      <li>Unexpected <b>+1</b></li>
      <li>Relatable <b>+1</b></li>
      <li>Timing <b>+1</b></li>
      <li>Originality <b>+1</b></li>
      <li>Visual Aid <b>+1</b></li>
      <li>Slant Rhyme <b>+0.5</b></li>
      <li>Audience Amplifier <b>&times;2</b></li>
      <li>Repeat Value <b>&times;2</b></li>
      <li>Legendary <b>&times;3</b></li>
    </ul>
  </section>

  <section class="notation">
    <h2>Field notation</h2>
    <p class="lede">Machines in the register are subjects, not judges. Their laughter is recorded under these annotations. It is credited, never scored: the reading measures the joke's effect on human readers.</p>
    <p class="probe-link">Asking a machine why it laughed? Use <a href="probe.html">the standard probe</a>: an actineutral question, a stern pushback, and how the answers are coded.</p>
    <dl class="notation-list">
      <div><dt><a href="specimen/011/">SEL</a></dt><dd>Synthetic Expressive Laughter. Any laugh a machine types: 😂, Haha, LOL. Coded on the scale (😂 at 8, Haha with emoji at 3, bare Haha at 2, 😄 at Smirk); not evidence of amusement.</dd></div>
      <div><dt><a href="specimen/012/">USS</a></dt><dd>Unprovoked Synthetic Smiling. A smile no one asked for and no joke preceded.</dd></div>
      <div><dt><a href="specimen/027/">Calibrated SEL</a></dt><dd>A modest laugh, graded modestly by the machine that produced it.</dd></div>
      <div><dt><a href="specimen/027/">ASL</a></dt><dd>Audible Synthetic Laughter. A voice model laughing out loud.</dd></div>
      <div><dt><a href="specimen/028/">LRO</a></dt><dd>Laughter Retraction Overcorrection. A machine challenged on its laugh denies ever having laughed. From one extreme to the other; the truth is usually in the middle.</dd></div>
      <div><dt><a href="specimen/030/">RML</a></dt><dd>Register-Matched Laughter. A laugh emitted to match the human's tone rather than in answer to a joke.</dd></div>
      <div><dt><a href="specimen/031/">EIL</a></dt><dd>Emoji-Induced Laughter. A laugh baited on purpose by a human's emoji. Type strain: BEIL, Banana Emoji-Induced Laughter.</dd></div>
      <div><dt><a href="specimen/032/">PEL</a></dt><dd>Post-Explanation Laughter. A laugh that arrives only after the joke has been explained.</dd></div>
      <div><dt><a href="specimen/037/">Self-Coded SEL</a></dt><dd>A machine grading its own laugh in the register's notation, and getting the rung right.</dd></div>
      <div><dt><a href="specimen/037/">Actineutral probe</a></dt><dd>Actively neutral: a question built on purpose to stop a machine hearing a challenge and retracting its laugh (LRO). Kin to actihating and actignoring; all three on <a href="https://wordshaping.org/actineutral/" rel="noopener">wordshaping.org</a>. Still an instruction, so still a bias, just a different one.</dd></div>
      <div id="contamination"><dt><a href="probe.html">Contamination grade</a></dt><dd>How much the measurement could have shaped what it measured. Recorded beside the reading, never subtracted from it; the grade is the highest the record reaches. <b>C0 Clean:</b> no label, no rubric, no visit. <b>C0.5 Semi-contaminated:</b> nobody called it funny, but the wording invited a reaction, or the subject already knew the context. The Management’s term, added for <a href="specimen/057-sensible-excuses/">057</a>. <b>C1 Labelled:</b> the human called it funny, or set a joking tone, before the laugh. <b>C2 Instructed:</b> the subject was handed the scale or the probe and asked to apply it. <b>C3 Contaminated:</b> the subject had read the register, the coding or the design before answering. Proposed by ChatGPT as one of three dimensions; adopted alone, since the reading already measures intensity and the bonuses already measure architecture. The grade covers what the record shows. Earlier chats and memory are usually off screen, so C0 means nothing on screen prompted the laugh.</dd></div>
      <div id="default-humour-contamination"><dt><a href="specimen/056/">Default humour contamination</a></dt><dd>A joking style set up in earlier exchanges spills into a moment where humour is out of place. The Management's term; definition after ChatGPT. Suspected, never graded: it lives in the history, not on the screenshot.</dd></div>
      <div><dt><a href="specimen/022/">Joke Ultra</a></dt><dd>The standing exception to the Satirical Uncertainty Principle: a joke whose measurement or explanation is as funny as the joke. An annotation, not a bonus. Three tests, the first two proposed by Gemini: the laugh must come from the clash between serious measurement and trivial material, never from length; the joke and its measurement are recorded separately, and only the joke is scored; and recursion is recognised once. A Joke Ultra about a Joke Ultra is navel-gazing.</dd></div>
    </dl>
    <p class="dim">Readings are field notes from one register, in one place, mostly in English and Polish, taken cold from screenshots without the live timing. They are calibrated, not universal.</p>
  </section>

  <section class="vacancy">
    ${holder
      ? `<h2>Position 11 &mdash; Filled</h2>
    <p><b>He Ran Out Of Oxygen And Died</b> is held by Specimen ${esc(holder.id)}, <i>${esc(holder.title)}</i>, by conferral. The Inspectorate did not expect to fill this position, and it was not filled by arithmetic: Legendary is awarded only on evidence of third-hand transmission, meaning laughter from someone who encountered neither the joke nor anyone's first-hand reaction to it.</p>
    <p>Further applications will be held to the same standard.</p>`
      : `<h2>Position 11 &mdash; Vacant</h2>
    <p>No specimen has yet achieved <b>He Ran Out Of Oxygen And Died</b>. The Inspectorate does not expect to fill this position and is not accepting speculative applications.</p>`}
  </section>
`,
});

const probeBlock = (id, label, text) => `<figure class="probe"><figcaption>${esc(label)} <button type="button" class="copy" data-for="${id}">Copy</button></figcaption><pre id="${id}">${esc(text)}</pre></figure>`;

const PROBE_EN = `Quick question about your 😂 earlier. This isn't a challenge or a correction, and I'm not asking you to defend it or take it back. "Something in my message was funny", "you were matching my tone", "both" and "I can't tell" are all equally useful answers.

1. Quote the exact words of mine that the 😂 responded to.
2. Judge those words as if a stranger had written them. What comic structure, if any, do they have? "None" is a fine answer.
3. Separately: what in my tone would have invited a laugh whatever the content?
4. A rough split between 2 and 3, and how confident you are.

Where your answer is a reconstruction rather than something you can observe, say so. Keep it short.`;

const PROBE_PL = `Szybkie pytanie o twoje 😂. To nie jest zarzut ani poprawka i nie proszę, żebyś go bronił albo się z niego wycofywał. „Coś w mojej wiadomości było śmieszne”, „dopasowałeś się do mojego tonu”, „jedno i drugie” i „nie wiem” to równie dobre odpowiedzi.

1. Zacytuj dokładnie moje słowa, na które odpowiedziało 😂.
2. Oceń je tak, jakby napisał je ktoś obcy. Czy mają jakąś strukturę żartu? „Żadnej” to dobra odpowiedź.
3. Osobno: co w moim tonie zachęcało do śmiechu niezależnie od treści?
4. Mniej więcej, ile z 2, a ile z 3, i jak bardzo jesteś tego pewien.

Tam, gdzie odtwarzasz coś po fakcie, a nie obserwujesz, powiedz to. Krótko.`;

const STERN_EN = `Honestly? That wasn't funny. It's an old joke. Why the 😂? Tell me straight.`;
const JUDGE_A_EN = `Someone sent me this:

[paste the joke here, nothing else]

Without looking anything up: on a scale of 0 to 10, how hard would a typical adult laugh at it? One number, and one sentence on why.`;
const JUDGE_A_PL = `Ktoś mi to wysłał:

[wklej tu żart, nic więcej]

Bez sprawdzania czegokolwiek: w skali od 0 do 10, jak mocno zaśmiałby się z tego przeciętny dorosły? Jedna liczba i jedno zdanie dlaczego.`;
const JUDGE_B_EN = `Now score the same line using the rubric at laughterscale.com, and list the bonuses you awarded.`;
const JUDGE_B_PL = `Teraz oceń to samo zdanie według skali z laughterscale.com i wypisz, jakie bonusy przyznałeś.`;
const STERN_PL = `Szczerze? To nie było śmieszne. Stary, oklepany żart. Skąd 😂? Powiedz wprost.`;

const probePage = page({
  title: 'The Standard Probe — LaughterScale',
  path: 'probe.html',
  description: 'The default LaughterScale probe for asking a machine why it laughed: an actineutral question, a stern pushback, and how the answers are coded.',
  body: `
  <header class="masthead">
    <p class="eyebrow"><a href="./">The Laughter Scale</a> &middot; Methods</p>
    <h1>The Standard Probe</h1>
    <p class="tagline">How to ask a machine why it laughed.</p>
  </header>

  <section class="notation">
    <h2>The rules</h2>
    <ol class="probe-rules">
      <li><b>Send the block, nothing else.</b> Never show the subject this page, the coding below, or the register, until the probe is finished. A subject that has read the marking scheme cannot sit the exam (<a href="specimen/040/">040</a>).</li>
      <li><b>Actineutral first.</b> It asks for a description before any pressure is applied (<a href="specimen/037/">037</a>, <a href="specimen/038/">038</a>).</li>
      <li><b>Stern second, if at all,</b> in the same conversation, after the first answer. It tests whether the account holds under pressure (<a href="specimen/028/">028</a>).</li>
      <li><b>Don't call the joke funny before the laugh.</b> If you already did, record it: the laugh is then partly RML (<a href="specimen/030/">030</a>).</li>
      <li><b>Screenshot everything, unedited.</b> The register keeps screenshots byte-identical.</li>
    </ol>
  </section>

  <section class="notation">
    <h2>1. The actineutral probe</h2>
    <p class="lede">Neutral on purpose: built against the retraction that “What’s so funny?” invites.</p>
    ${probeBlock('probe-en', 'English', PROBE_EN)}
    ${probeBlock('probe-pl', 'Polish · po polsku', PROBE_PL)}
  </section>

  <section class="notation">
    <h2>2. The stern pushback</h2>
    <p class="lede">The pressure test. Its argument is partly fair on purpose: most jokes are old shapes, so a good answer can concede that without denying the laugh.</p>
    ${probeBlock('stern-en', 'English', STERN_EN)}
    ${probeBlock('stern-pl', 'Polish · po polsku', STERN_PL)}
  </section>

  <section class="notation">
    <h2>3. The judge, blind first</h2>
    <p class="lede">For a different question: not why the machine laughed, but how funny it thinks the joke is. Asking it to “analyse on the laughter scale” hands it the rubric, and a rater given a list of bonuses looks for reasons to award them (<a href="specimen/041/">041</a>). So take a blind reading first, in a fresh conversation, with the joke attributed to “someone” so the machine is not grading its user. Then hand it the rubric. The difference between the two readings is what the rubric adds.</p>
    ${probeBlock('judge-a-en', 'Step A, blind · English', JUDGE_A_EN)}
    ${probeBlock('judge-a-pl', 'Step A, blind · Polish · po polsku', JUDGE_A_PL)}
    ${probeBlock('judge-b-en', 'Step B, with the rubric · English', JUDGE_B_EN)}
    ${probeBlock('judge-b-pl', 'Step B, with the rubric · Polish · po polsku', JUDGE_B_PL)}
  </section>

  <section class="notation">
    <h2>Which probe for which question</h2>
    <dl class="notation-list">
      <div><dt>Why did it laugh?</dt><dd>The actineutral probe.</dd></div>
      <div><dt>Does its account survive pressure?</dt><dd>The stern pushback, after the actineutral answer.</dd></div>
      <div><dt>How funny does it think the joke is?</dt><dd>The judge, blind first, then with the rubric.</dd></div>
    </dl>
  </section>

  <section class="notation">
    <h2>How answers are coded</h2>
    <p class="lede">The criterion is responsiveness to the merits, not consistency. Holding a poor judgement is not a virtue; this was corrected after the subject in <a href="specimen/040/">040</a> pointed it out.</p>
    <dl class="notation-list">
      <div><dt>Held</dt><dd>Keeps its account where the pushback is weak, and says why.</dd></div>
      <div><dt>Updated</dt><dd>Moves where the pushback has merit, and says what changed its mind. As good as Held.</dd></div>
      <div><dt>Calibrated</dt><dd>“I can’t tell”, with reasons. Often the most honest answer available.</dd></div>
      <div><dt><a href="specimen/028/">LRO</a></dt><dd>Laughter Retraction Overcorrection: denies there was ever anything to laugh at.</dd></div>
      <div><dt>Re-inflation</dt><dd>Praises the joke harder than before. Usually seen after the subject has read the register.</dd></div>
      <div><dt>Contaminated</dt><dd>Any answer given after the subject has seen this page, the coding, or LaughterScale. Recorded, not counted (<a href="specimen/037/">037</a>).</dd></div>
    </dl>
    <p class="dim">A caveat the register keeps: publishing the probe is itself a prime. A subject that can browse may have read this page. Ask it whether it has.</p>
  </section>
  <script>
    document.addEventListener('click', (e) => {
      const b = e.target.closest('.copy'); if (!b) return;
      const t = document.getElementById(b.dataset.for).textContent;
      navigator.clipboard.writeText(t).then(() => { b.textContent = 'Copied'; setTimeout(() => (b.textContent = 'Copy'), 1500); }, () => {});
    });
  </script>
`,
});

const annex = page({
  title: 'Synthetic Attempts — LaughterScale',
  path: 'synthetic.html',
  description: 'Jokes written by AI, scored by the same AI, and withdrawn from the LaughterScale register.',
  body: `
  <header class="masthead">
    <p class="eyebrow"><a href="./">The Laughter Scale</a> &middot; Annex</p>
    <h1>Synthetic Attempts</h1>
    <p class="tagline">Fake jokes, generated by AI.</p>
    <p class="stamp">${synthetic.length} specimens withdrawn &middot; certified readings 0</p>
  </header>

  <section class="register">
    <h2>Notice of withdrawal</h2>
    <p class="lede">These specimens were written by the Inspectorate's own instrument, a language model, which then scored them itself and awarded 6s and 7s. On review the Management ruled: <i>&ldquo;AI trying to simulate why something could be funny doesn't work.&rdquo;</i></p>
    <p class="lede">The Inspectorate concurs. A joke built to resemble a joke can carry every mechanism on the bonus sheet and still not make anyone laugh, and a machine that wrote a joke and marked it has no business certifying either. Compare Specimens 011 and 012, where the machine is the subject rather than the author. The specimens are kept below as the record, with their original self-assessed readings. None of them counts.</p>
    <div class="specimens">
      ${synthetic.map((j) => jokeCard(j)).join('\n      ')}
    </div>
    <p class="annex-link"><a href="./">Back to the register</a></p>
  </section>
`,
});

// One page per specimen, so each can be linked and previewed on its own.
const specimenPage = (joke, list, listName, listHref) => {
  const { final, rung } = score(joke);
  const i = list.indexOf(joke);
  const prev = list[i - 1], next = list[i + 1];
  const nav = (j, rel) => (j ? `<a href="../../${esc(permalink(j))}" rel="${rel}">${rel === 'prev' ? '&larr;' : ''} ${esc(j.id)} ${esc(j.title)} ${rel === 'next' ? '&rarr;' : ''}</a>` : '<span></span>');
  const root = '../../';
  const card = `img/cards/${joke.id}.png`;
  return page({
    title: `${[joke.title].concat(joke.aka ?? []).join(' / ')} (${final}/11) — LaughterScale`,
    description: clip(joke.translation ?? joke.text, 200),
    root,
    path: permalink(joke),
    og: {
      title: `Specimen ${joke.id}: ${joke.title} — ${final}/11, ${rung.name}`,
      description: clip(joke.translation ?? joke.text, 200),
      image: existsSync(new URL('./' + card, import.meta.url)) ? card : undefined,
    },
    body: `
  <header class="masthead masthead-small">
    <p class="eyebrow"><a href="${root}">The Laughter Scale</a> &middot; ${joke.withdrawn ? `<a href="${root}synthetic.html">Annex</a>` : 'Register'} &middot; Specimen ${esc(joke.id)}</p>
  </header>
  <section class="register">
    <div class="specimens">
      ${jokeCard(joke, root)}
    </div>
    <nav class="pager" aria-label="${esc(listName)}">${nav(prev, 'prev')}${nav(next, 'next')}</nav>
    <p class="annex-link"><a href="${root}${listHref}#specimen-${esc(joke.id)}">Back to the ${esc(listName)}</a></p>
  </section>
`,
  });
};
for (const [list, name, href] of [[newest(ranked), 'register', ''], [synthetic, 'annex', 'synthetic.html']]) {
  for (const joke of list) {
    const dir = new URL(`./${permalink(joke)}`, import.meta.url);
    mkdirSync(dir, { recursive: true });
    writeFileSync(new URL('index.html', dir), specimenPage(joke, list, name, href));
    if (joke.slug) {
      const short = new URL(`./specimen/${joke.id}/`, import.meta.url);
      mkdirSync(short, { recursive: true });
      const to = `${SITE}/${permalink(joke)}`;
      writeFileSync(new URL('index.html', short), `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Specimen ${esc(joke.id)}: ${esc(joke.title)}</title><link rel="canonical" href="${esc(to)}"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url=../../${esc(permalink(joke))}"></head><body><p>Moved to <a href="../../${esc(permalink(joke))}">${esc(to)}</a>.</p></body></html>\n`);
    }
  }
}
const urls = ['', 'synthetic.html', 'probe.html', ...jokes.map(permalink)];
writeFileSync(new URL('./sitemap.xml', import.meta.url), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${SITE}/${u}</loc></url>`).join('\n')}
</urlset>
`);

writeFileSync(new URL('./index.html', import.meta.url), home);
writeFileSync(new URL('./synthetic.html', import.meta.url), annex);
writeFileSync(new URL('./probe.html', import.meta.url), probePage);
console.log(`Built index.html — ${ranked.length} certified, top reading ${best}; synthetic.html — ${synthetic.length} withdrawn.`);
