// ALLOCATE'S COLUMN LINES, IN A BROWSER (v2.25, item 173; Brad, 2 Dec 2026: "A with the totals heading from B"). What the eye
// needs to tell one column of the every-requirement sheet from the next, measured in Chromium on what it painted, on a populated
// board (the fixture of tools/alloc-view.mjs: 50 requirements over six services, splits and the lane walk, mandatory drawn; and the
// same board with mandatory off), in every theme (Midnight, Navy, Parchment, Blueprint, Harbor) and every density (compact,
// comfortable, presentation), in the Sheet and in Present:
//   1. A line down every column: every two neighbouring cells of the two heading rows, the five pinned lines and the requirement
//      rows are parted by a painted line (a border 1px or wider whose colour is not transparent).
//   2. Each service's first column (Req) carries the rule, 2px or wider, in both heading rows, every pinned line and every
//      requirement row; the totals' first column a heavier one, 3px or wider. Found by position (the fixture's six services, two or
//      three columns each), never by the board's own class names.
//   3. Every rule can be seen: 3:1 or better against the cells on both sides of it (WCAG 1.4.11's measure for a part of a graphic).
//   4. The totals have their own heading, "All services", over exactly the four totals columns (Req, Funded, Unfunded, Funded %).
//   5. Every other requirement row is shaded (neighbouring rows' plain cells differ; rows two apart match), and the totals keep one
//      ground on shaded and plain rows alike, set apart from the plain cells.
//   6. A service that asks nothing shows a dash in each of its cells (which ones is worked out from the fixture's own asks).
//   7. The totals print in the type of the cell beside them (size and line height): the class first given them, tt, was the row
//      title's, and printed them at 12.5px beside 15.5px figures in Present.
//   8. Each pinned line keeps one ground across its figures and its totals (Left in the lane and Still unfunded are light in every
//      theme, and their dark figures are drawn for that ground).
//   9. The Funded % meter's track can be told from its cell on every requirement row (1.05:1 or more; the two panel colours are
//      1.11:1 to 1.20:1 apart in the five themes): on the totals' grey the track was first the cell's own colour, and the meter's
//      empty part could not be seen (found in the review).
// On the board before v2.25 (1811d0d) checks 1 to 6 fail in every theme, density and view (192 failures); 7 fails on a mutant that
// gives the totals the row title's class again; 8 on one that paints the pinned lines' totals grey (as first built); 9 on the
// board as first built (6e491a6) and on v225-int-173-meter-track.
//   --shots DIR writes the Sheet at 1440 and 1920 in Harbor and Midnight, at the start and scrolled to the totals.
//
//   node tools/alloc-lines.mjs [--board FILE] [--shots DIR]
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, mkdtempSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { CHROME } from './chrome.mjs';
import { boot, seed } from './export-audit/boot.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const FILE = resolve(opt('--board') || join(ROOT, 'prioritization-board-grid.html'));
const SHOTS = opt('--shots') ? resolve(opt('--shots')) : '';
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

// the fixture of tools/alloc-view.mjs, kept the same so the two checks look at one board
const SVCN = ['USAF', 'ANG', 'AFRC', 'STOVL', 'USMC-C', 'USN'], PMOS = ['PSM', 'PP', 'AV', 'MxS', 'CDS', 'TSS', 'ATL'];
const NAMES = ['Engine Module Repair Capacity', 'Depot Field Team Travel', 'ALIS/ODIN Infrastructure Refresh', 'Sustainment Fuel (Ferry Flights)',
  'Flight Test Instrumentation', 'Low Observable Restoration Kits', 'Training GDOS IT Support', 'Supply Chain Data Analytics', 'Tooling and GSE Calibration',
  'Software Maintenance Release'];
const items = Array.from({ length: 50 }, (_, i) => ({
  id: 'R' + String(i + 1).padStart(3, '0'), grp: PMOS[i % 7], team: PMOS[i % 7], sect: '', custom: false,
  title: 'OGC ' + NAMES[i % 10] + (i >= 10 ? ' ' + (1 + Math.floor(i / 10)) : ''), event: 'OGC ' + NAMES[i % 10] + (i >= 10 ? ' ' + (1 + Math.floor(i / 10)) : ''),
  ccar: '', fy26: SVCN.map(() => 0), alloc: null,
  ask: SVCN.map((_, j) => ((i * 7 + j * 3) % 4 === 0) ? 0 : Math.round((120 + ((i * 37 + j * 53) % 780)) * 1000)) }));
const tot = j => items.reduce((a, x) => a + x.ask[j], 0);
const sc = { services: SVCN, items, order: items.map(x => x.id), disc: SVCN.map((_, j) => Math.round(tot(j) * 0.45)), mand: SVCN.map((_, j) => Math.round(tot(j) * 0.15)) };
// which service cells ask nothing, row by row in priority order (the order is the fixture's): worked out here, never read off the page
const NONE = items.map(x => x.ask.map(v => v === 0));
if (!NONE.some(r => r.some(Boolean)) || !NONE.some(r => r.some(v => !v))) throw new Error('the fixture must hold services that ask and services that ask nothing');
const dir = mkdtempSync(join(tmpdir(), 'orbit-lines-'));
process.on('exit', () => { try { rmSync(dir, { recursive: true, force: true }); } catch {} });
const make = (mandOff) => {
  const { ev } = boot({ html: readFileSync(FILE, 'utf8') });
  seed(ev, sc);
  ev(`BASE_ITEMS.length=0; DATA.items.forEach(function(i){ BASE_ITEMS.push(i); BASE_ASK[i.id]=i.ask.slice(); }); applyState(S);
    S.order.forEach(function(id, n){ if(n%3!==2) seedSplit(id); }); ${mandOff ? 'S.mandOff=true; ' : ''}applyState(S); save(); 'ok'`);
  const f = join(dir, mandOff ? 'board-off.html' : 'board.html'); writeFileSync(f, ev('buildSavedHtml()')); return f;
};
const BOARDS = { on: make(false), off: make(true) };

let bad = 0;
const chk = (what, ok, detail) => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? '   ' + detail : ''}`); };
const b = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
const open = async (file, w, h, theme, density) => {
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript(([t, d]) => { try { localStorage.setItem('spmtTheme', t); localStorage.setItem('spmtDensity', d); localStorage.setItem('spmtMode', 'review'); } catch (e) {} }, [theme, density]);
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  p.on('dialog', d => d.accept());
  await p.goto('file://' + file);
  await p.waitForFunction(() => typeof render === 'function' && document.querySelectorAll('#list .row').length > 0, null, { timeout: 40000 });
  await p.waitForTimeout(250);
  return { p, ctx, errs };
};
const press = async (p, sel, wait = 300) => { const l = p.locator(sel).first(); await l.scrollIntoViewIfNeeded(); const bb = await l.boundingBox();
  if (!bb) throw new Error('nothing to press: ' + sel); await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.waitForTimeout(wait); };

// everything measured in the page: the sheet's cells by position, their borders and grounds as painted
const MEASURE = ([nSvc, nc, NONE, ROWS]) => {
  const T = document.querySelector('#allocView table.avs');
  if (!T || !T.getClientRects().length) return { err: 'no sheet on screen' };
  const col = s => { s = String(s || '').trim();
    let m = /^rgba?\(([^)]+)\)$/.exec(s);
    if (m) { const p = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; }
    m = /^color\(srgb\s+([^)]+)\)$/.exec(s);
    if (m) { const p = m[1].split(/[\s\/]+/).filter(Boolean).map(Number); return [p[0] * 255, p[1] * 255, p[2] * 255, p.length > 3 ? p[3] : 1]; }
    return null; };
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  // a cell's ground: its own background, or the first painted one behind it
  const ground = e => { for (let n = e; n && n.nodeType === 1; n = n.parentElement) { const c = col(getComputedStyle(n).backgroundColor); if (c && c[3] > 0.5) return c; } return [255, 255, 255, 1]; };
  const edge = (e, side) => { const s = getComputedStyle(e); return { w: parseFloat(s['border' + side + 'Width']) || 0, c: col(s['border' + side + 'Color']), st: s['border' + side + 'Style'] }; };
  const painted = x => x.w >= 1 && x.c && x.c[3] > 0 && x.st !== 'none' && x.st !== 'hidden';
  const rowsOf = sel => [...T.querySelectorAll(sel)];
  const h1 = T.querySelector('thead tr.h1'), h2 = T.querySelector('thead tr.h2');
  const pins = rowsOf('thead tr.pin'), body = rowsOf('tbody tr[data-id]').slice(0, ROWS);
  const out = { lines: [], rules: [], ruleSeen: [], tot: [], heading: null, stripe: null, dash: [], type: [], pinG: [], meter: [], counts: { pins: pins.length, body: body.length, h1: !!h1, h2: !!h2 } };
  if (!h1 || !h2 || pins.length !== 5 || body.length < ROWS) return Object.assign(out, { err: 'the sheet is not the shape the fixture makes' });
  const label = (r, k) => (r.className || r.parentElement.tagName) + '#' + k;
  // 1. a painted line between every two neighbouring cells of a row
  [h1, h2, ...pins, ...body].forEach(r => { const cs = [...r.children];
    for (let k = 0; k + 1 < cs.length; k++) if (!painted(edge(cs[k], 'Right')) && !painted(edge(cs[k + 1], 'Left'))) out.lines.push(label(r, k) + '|' + (k + 1)); });
  // 2 and 3. the rule on each service's first column and on the totals' first column, by position
  const ruleAt = (r, k, want, what) => { const cs = [...r.children], c = cs[k];
    if (!c) { out.rules.push(what + ': no cell ' + k); return; }
    const e = edge(c, 'Left');
    if (!(painted(e) && e.w >= want)) out.rules.push(what + ': ' + e.w + 'px ' + e.st);
    // the cell to its left in the same row; the first cell of the second heading row has none of its own (its neighbour spans two
    // rows from the first), so its rule is judged against its own cell
    else { const own = ground(c), left = cs[k - 1] ? ground(cs[k - 1]) : own, q = Math.min(ratio(e.c, left), ratio(e.c, own));
      if (q < 3) out.ruleSeen.push(what + ': ' + q.toFixed(2) + ':1'); } };
  for (let i = 0; i < nSvc; i++) {
    ruleAt(h1, 3 + i, 2, 'heading 1, service ' + i); ruleAt(h2, i * nc, 2, 'heading 2, service ' + i);
    pins.forEach((r, n) => ruleAt(r, 2 + i * nc, 2, 'pinned ' + n + ', service ' + i));
    body.forEach((r, n) => ruleAt(r, 3 + i * nc, 2, 'row ' + n + ', service ' + i));
  }
  ruleAt(h1, 3 + nSvc, 3, 'heading 1, totals'); ruleAt(h2, nSvc * nc, 3, 'heading 2, totals');
  pins.forEach((r, n) => ruleAt(r, 2 + nSvc * nc, 3, 'pinned ' + n + ', totals'));
  body.forEach((r, n) => ruleAt(r, 3 + nSvc * nc, 3, 'row ' + n + ', totals'));
  // 4. the totals' own heading
  const th = h1.children[3 + nSvc], subs = [...h2.children].slice(nSvc * nc).map(c => c.textContent.trim());
  out.heading = { text: th ? th.textContent.trim() : null, span: th ? th.colSpan : 0, subs, h1n: h1.children.length, h2n: h2.children.length };
  // 5. every other row shaded; the totals one ground on shaded and plain rows, set apart from the plain cells
  const key = c => c ? c.slice(0, 3).map(Math.round).join(',') : 'none';
  const plain = body.map(r => key(ground(r.children[2])));          // the PMO cell: a plain cell on every row
  const totG = body.map(r => [0, 1, 2, 3].map(k => key(ground(r.children[3 + nSvc * nc + k]))));
  out.stripe = { plain: plain.slice(0, 4), alt: plain.every((g, n) => n === 0 || g !== plain[n - 1]), two: plain.every((g, n) => n < 2 || g === plain[n - 2]),
    totOne: new Set(totG.flat()).size === 1, totApart: totG[0][0] !== plain[0] && totG[1][0] !== plain[1], tot: totG[0][0] };
  // 6. a dash in each cell of a service that asks nothing; a figure or a box where it asks
  body.forEach((r, n) => { for (let i = 0; i < nSvc; i++) { const cs = [...r.children].slice(3 + i * nc, 3 + (i + 1) * nc);
    if (NONE[n][i]) { if (!cs.every(c => c.textContent.trim() === '—')) out.dash.push('row ' + n + ' service ' + i + ': ' + JSON.stringify(cs.map(c => c.textContent.trim()))); }
    else if (cs.some(c => c.textContent.trim() === '—' || c.textContent.trim() === '·')) out.dash.push('row ' + n + ' service ' + i + ' asks, yet reads ' + JSON.stringify(cs.map(c => c.textContent.trim()))); } });
  // 7. the totals print in the type of the cell beside them: the class first given them (tt) was the row title's, and in Present
  //    it printed them at 12.5px beside 15.5px figures
  [...pins, ...body].forEach(r => { const cs = [...r.children], at = cs.length - 4, ref = getComputedStyle(cs[at - 1]);
    for (let k = 0; k < 4; k++) { const s = getComputedStyle(cs[at + k]);
      if (s.fontSize !== ref.fontSize || s.lineHeight !== ref.lineHeight) out.type.push(label(r, at + k) + ': ' + s.fontSize + '/' + s.lineHeight + ' beside ' + ref.fontSize + '/' + ref.lineHeight); } });
  // 8. each pinned line keeps one ground from its first figure to its last total: Left in the lane and Still unfunded are light in
  //    every theme and their dark figures are drawn for it (grey totals on them read at 1.1:1 on the dark themes)
  pins.forEach((r, n) => { const g = [...r.children].filter(c => c.tagName === 'TD').map(c => key(ground(c)));
    if (new Set(g).size !== 1) out.pinG.push('pinned ' + n + ': ' + [...new Set(g)].join(' / ')); });
  // 9. the Funded % meter's track can be told from its cell: on the totals' grey it was first the cell's own colour
  body.forEach((r, n) => { const c = r.children[r.children.length - 1], m = c && c.querySelector('.avm');
    if (!m) { out.meter.push('row ' + n + ': no meter in the last cell'); return; }
    const t = col(getComputedStyle(m).backgroundColor), g = ground(c);
    if (!t || t[3] <= 0.5) out.meter.push('row ' + n + ': the track is not painted (' + getComputedStyle(m).backgroundColor + ')');
    else if (ratio(t, g) < 1.05) out.meter.push('row ' + n + ': track ' + key(t) + ' on ' + key(g) + ', ' + ratio(t, g).toFixed(2) + ':1'); });
  return out;
};
const ROWS = 12;
const judge = async (p, tag, nc) => {
  const m = await p.evaluate(MEASURE, [SVCN.length, nc, NONE, ROWS]);
  if (m.err) { chk(`${tag}: the sheet was measured`, false, m.err + ' ' + JSON.stringify(m.counts || {})); return; }
  chk(`${tag}: a painted line between every two neighbouring cells, headings, pinned lines and rows`, m.lines.length === 0, m.lines.slice(0, 4).join(' · '));
  chk(`${tag}: the rule on each service’s first column (2px) and on the totals’ (3px), in every heading, pinned line and row`, m.rules.length === 0, m.rules.slice(0, 4).join(' · '));
  chk(`${tag}: every rule clears 3:1 against the cells either side of it`, m.ruleSeen.length === 0, m.ruleSeen.slice(0, 4).join(' · '));
  const H = m.heading;
  chk(`${tag}: the totals’ heading is All services, over Req, Funded, Unfunded and Funded %`,
    H.text === 'All services' && H.span === 4 && JSON.stringify(H.subs) === JSON.stringify(['Req', 'Funded', 'Unfunded', 'Funded %']), JSON.stringify(H));
  const S = m.stripe;
  chk(`${tag}: every other row shaded, and the totals one ground on every row, set apart from the plain cells`, S.alt && S.two && S.totOne && S.totApart, JSON.stringify(S));
  chk(`${tag}: a service that asks nothing shows a dash in each of its cells, and only there`, m.dash.length === 0, m.dash.slice(0, 3).join(' · '));
  chk(`${tag}: the totals print in the type of the cells beside them (size and line height)`, m.type.length === 0, m.type.slice(0, 3).join(' · '));
  chk(`${tag}: each pinned line keeps one ground across its figures and its totals`, m.pinG.length === 0, m.pinG.slice(0, 3).join(' · '));
  chk(`${tag}: the Funded % meter's track can be told from its cell on every requirement row`, m.meter.length === 0, m.meter.slice(0, 3).join(' · '));
};

const THEMES = [['', 'Midnight'], ['navy', 'Navy'], ['parchment', 'Parchment'], ['blueprint', 'Blueprint'], ['harbor', 'Harbor']];
const DENS = ['compact', 'comfortable', 'presentation'];
for (const [t, tn] of THEMES) for (const d of DENS) {
  try {
    const { p, ctx, errs } = await open(BOARDS.on, 1440, 900, t, d);
    const set = await p.evaluate(() => [document.documentElement.getAttribute('data-theme') || '', document.documentElement.getAttribute('data-density')]);
    chk(`${tn} · ${d}: the board opened in that theme and density (CONTROL)`, set[0] === t && set[1] === d, JSON.stringify(set));
    await press(p, '#uiNav_alloc', 600);
    await judge(p, `${tn} · ${d} · Sheet`, 3);
    await press(p, '#allocView .avbar .avgrp:nth-of-type(2) button:nth-child(2)', 400);       // Present
    const pres = await p.evaluate(() => document.getElementById('allocView').classList.contains('avpres'));
    chk(`${tn} · ${d}: Present is on (CONTROL)`, pres);
    await judge(p, `${tn} · ${d} · Present`, 3);
    chk(`${tn} · ${d}: nothing threw`, errs.length === 0, errs.slice(0, 2).join(' | '));
    await ctx.close();
  } catch (e) { chk(`${tn} · ${d}: the section ran`, false, String(e.message || e).split('\n')[0].slice(0, 200)); }
}
// mandatory off: two columns a service (Brad's photograph was FY28, mandatory off)
for (const [t, tn] of [['harbor', 'Harbor'], ['', 'Midnight']]) {
  try {
    const { p, ctx, errs } = await open(BOARDS.off, 1440, 900, t, 'comfortable');
    await press(p, '#uiNav_alloc', 600);
    const mand = await p.evaluate(() => /Mand/.test((document.querySelector('#allocView .avs thead tr.h2') || {}).textContent || 'Mand'));
    chk(`${tn} · mandatory off: no Mandatory column (CONTROL)`, !mand);
    await judge(p, `${tn} · mandatory off · Sheet`, 2);
    chk(`${tn} · mandatory off: nothing threw`, errs.length === 0, errs.slice(0, 2).join(' | '));
    await ctx.close();
  } catch (e) { chk(`${tn} · mandatory off: the section ran`, false, String(e.message || e).split('\n')[0].slice(0, 200)); }
}
// the photographs: the start of the sheet and its totals, 1440 and 1920, Harbor and Midnight
if (SHOTS) for (const [t, tn] of [['harbor', 'harbor'], ['', 'midnight']]) for (const [w, h] of [[1440, 900], [1920, 1080]]) {
  const { p, ctx } = await open(BOARDS.on, w, h, t, 'comfortable');
  await press(p, '#uiNav_alloc', 600);
  await p.evaluate(() => { const s = document.getElementById('avScroll'); if (s) s.scrollIntoView({ block: 'start' }); });
  await p.waitForTimeout(150);
  await p.screenshot({ path: join(SHOTS, `sheet-${tn}-${w}.png`) });
  await p.evaluate(() => { const s = document.getElementById('avScroll'); if (s) s.scrollLeft = s.scrollWidth; });
  await p.waitForTimeout(150);
  await p.screenshot({ path: join(SHOTS, `sheet-${tn}-${w}-totals.png`) });
  await ctx.close();
}
await b.close();
console.log(bad ? `\n${bad} CHECK(S) FAILED` : '\nALL CHECKS PASSED');
process.exit(bad ? 1 : 0);
