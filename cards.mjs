#!/usr/bin/env node
// Renders a 1200x630 preview card per specimen into img/cards/, for link previews on X and elsewhere.
// Needs Playwright (the only script here that does). Run after adding a specimen: `node cards.mjs`,
// which then reruns build.mjs so the pages pick the cards up. Existing cards are redrawn every time.

import { readFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { score } from './build.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s);

const card = (joke) => {
  const { final, rung } = score(joke);
  const quote = clip(joke.translation ?? joke.text, 190);
  const label = joke.withdrawn ? 'Withdrawn' : joke.designation;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; margin: 0; }
  body { width: 1200px; height: 630px; overflow: hidden; background: #07060a; color: #f4efe6;
    font-family: ui-sans-serif, system-ui, 'Helvetica Neue', Arial, sans-serif; }
  .glow { position: absolute; inset: 0;
    background: radial-gradient(60% 70% at 15% 0%, rgba(255,95,168,.20), transparent 70%),
                radial-gradient(50% 60% at 85% 100%, ${rung.color}33, transparent 70%); }
  .frame { position: absolute; inset: 36px; border: 1px solid #241d2e; border-left: 6px solid ${rung.color};
    border-radius: 18px; background: rgba(16,13,22,.86); padding: 46px 56px; display: grid;
    grid-template-columns: 1fr 260px; gap: 40px; }
  .eyebrow { font-size: 20px; font-weight: 700; letter-spacing: .22em; text-transform: uppercase; color: #f6c445; }
  .tag { margin-left: 14px; padding: 3px 12px; border: 1px solid #f6c44577; border-radius: 999px; letter-spacing: .12em; font-size: 16px; }
  h1 { margin-top: 18px; font-size: 54px; line-height: 1.05; letter-spacing: -.01em; }
  q { display: block; margin-top: 22px; font: 400 27px/1.42 ui-serif, Georgia, serif; color: #e9e1d4; quotes: none; }
  .score { align-self: center; text-align: center; }
  .num { font-size: 190px; font-weight: 800; line-height: .9; color: ${rung.color}; text-shadow: 0 0 40px ${rung.color}88; }
  .of { font-size: 34px; color: #9a8f82; font-weight: 700; }
  .rung { margin-top: 14px; font-size: 22px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: ${rung.color}; }
  .site { position: absolute; left: 56px; bottom: 40px; font-size: 20px; letter-spacing: .18em; text-transform: uppercase; color: #9a8f82; }
  .site b { color: #ff5fa8; }
</style></head><body><div class="glow"></div><div class="frame">
  <div>
    <div class="eyebrow">Specimen ${esc(joke.id)}${label ? `<span class="tag">${esc(clip(label, 34))}</span>` : ''}</div>
    <h1>${esc(joke.title)}</h1>
    <q>${esc(quote)}</q>
    <div class="site"><b>LaughterScale</b>.com · jokes measured 0 to 11</div>
  </div>
  <div class="score"><div class="num">${esc(final)}</div><div class="of">/ 11</div><div class="rung">${esc(rung.name)}</div></div>
</div></body></html>`;
};

const jokes = JSON.parse(readFileSync(new URL('./jokes.json', import.meta.url), 'utf8'));
mkdirSync(new URL('./img/cards/', import.meta.url), { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
for (const joke of jokes) {
  await page.setContent(card(joke));
  await page.screenshot({ path: new URL(`./img/cards/${joke.id}.png`, import.meta.url).pathname });
}
await browser.close();
console.log(`Rendered ${jokes.length} cards into img/cards/.`);
execFileSync(process.execPath, [new URL('./build.mjs', import.meta.url).pathname], { stdio: 'inherit' });
