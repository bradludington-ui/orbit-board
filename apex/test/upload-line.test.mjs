// §87 THE "DATA UPLOADED" LINE FITS A PHONE (item 181; Brad, 9 Dec 2026: "Go on 181"). Where the pulls on screen came in on
// different days the mark at the top names the oldest pull too: "Data uploaded 8 Dec 2026 · yesterday (oldest pull 2 Oct 2026,
// 68 days ago)". It was one line that nothing let wrap, 387 to 419 px wide: on a phone its end was cut off at the edge of the
// screen and every page could be dragged sideways, on every day but the day of an import. On a phone (640 px and narrower) the
// note about the oldest pull is now the mark's second line. §109 (item 183; Brad, 19 Dec 2026: "Go on 206, 183 and 182"): so
// it is at every width, since on one line (422 px) on a wide screen it pushed Manage data (1440 px) and Help (1366 px) onto a
// second row of the top bar.
//
// Held here, in Chromium, on the page built from src, with a plan of invented data (the fixture make_fixture.py writes):
//   - the words: one sentence in two parts, the same at every width, on the day of an import, the day after and eleven days on;
//   - on a phone: two lines, neither broken, the mark as wide as its longer line, corners 10 px, inside the screen, no
//     view or Help wider than the screen, and the CUI banner at the foot of the page on the foot of the screen, in the
//     keeper's page and in a view-only copy;
//   - on a wider screen: the same two lines, and at 1440 and 1366 px the top bar one row, in the keeper's page and in a
//     view-only copy, at the line's usual wording and at its widest;
//   - the short line (every pull imported on one day): one part, one line and round ends at every width, as before.
// The pulls come in on different days the way a keeper's do: the page's clock is held on one day for the plan's import, on a
// later day for a later pull of O&M, and on the day of each reading. Nothing reaches into the plan's state.
//
//   node apex/test/upload-line.test.mjs
process.env.TZ = 'America/New_York';
import { chromium } from 'playwright-core';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CHROME } from '../../tools/chrome.mjs';
import { pageHtml, scratchDir, checks } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const C = checks('upload-line');
const J = x => JSON.stringify(x);
const tmp = scratchDir('apex-upline-');
const noon = d => d + 'T15:00:00.000Z';                  // 10 or 11 in the morning in New York: the same calendar day there

// what the browser drew: the mark, its parts as laid out, the page's width against the layout's, and where the banner at the
// foot of the page ends against the layout's height
const READ = () => {
  const u = document.getElementById('uiUpd'), de = document.documentElement, cui = document.querySelector('.cui-bottom');
  if (!u) return null;
  const cs = getComputedStyle(u), n1 = x => Math.round(x * 10) / 10;
  const words = e => { const g = document.createRange(); g.selectNodeContents(e); const rs = [...g.getClientRects()].filter(x => x.width > 0), b = g.getBoundingClientRect();
    return { rows: new Set(rs.map(x => Math.round(x.top))).size, l: n1(b.left), t: n1(b.top), r: n1(b.right), b: n1(b.bottom), w: n1(b.width) }; };
  const r = u.getBoundingClientRect();
  return { hidden: u.hidden, cls: u.className, text: u.textContent, title: u.title, parts: [...u.children].map(k => ({ cls: k.className, text: k.textContent, at: words(k) })),
    box: { l: n1(r.left), r: n1(r.right), w: n1(r.width), h: n1(r.height) },
    edge: n1(parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth)),
    corners: [...new Set([cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius])].join(' '), sw: de.scrollWidth, cw: de.clientWidth,
    foot: cui ? n1(cui.getBoundingClientRect().bottom) : -1, ch: de.clientHeight, bar: barRows() };
  // §109 the top bar's rows: what the bar shows, grouped where their heights overlap (the two-line mark beside a button
  // is one row; a button that has dropped under the mark is a row of its own)
  function barRows() {
    const bar = document.querySelector('header.top .bar1'); if (!bar) return -1;
    const rows = [];
    for (const k of bar.children) { const x = k.getBoundingClientRect(); if (!x.width || !x.height || getComputedStyle(k).display === 'none') continue;
      const r = rows.find(y => x.top < y.b - 2 && x.bottom > y.t + 2); if (r) { r.t = Math.min(r.t, x.top); r.b = Math.max(r.b, x.bottom); } else rows.push({ t: x.top, b: x.bottom }); }
    return rows.length;
  }
};
const PHONES = [320, 344, 360, 390, 412, 430, 640], WIDE = [641, 1024, 1366, 1440];

let browser = null;
try {
  const FX = join(tmp.dir, 'fx'); mkdirSync(FX);
  const py = spawnSync('python3', ['-I', join(HERE, 'fixture', 'make_fixture.py'), '--out', FX], { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (py.status !== 0) throw new Error('make_fixture.py failed: ' + py.stderr.slice(-800));
  const BAE = join(tmp.dir, 'Report__BAE_ALL_Services_USAF_and_DoN_2026-01-31_120000.xlsx');
  writeFileSync(BAE, readFileSync(join(FX, 'bae.xlsx')));
  const PAGE = join(tmp.dir, 'apex.html');
  writeFileSync(PAGE, pageHtml());
  browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });

  const open = async (file, width, phone, at) => {
    const cx = await browser.newContext(phone ? { viewport: { width, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } : { viewport: { width, height: 900 } });
    await cx.clock.setFixedTime(new Date(at));
    const p = await cx.newPage(), errs = [];
    p.on('pageerror', e => errs.push(String(e)));
    await p.goto(pathToFileURL(file).href);
    await p.waitForSelector('#uiMain');
    return { p, cx, errs };
  };
  const go = async (p, v) => {
    await p.evaluate(v => { const nb = document.getElementById('uiNavBtn'); if (nb && !nb.hidden && nb.getAttribute('aria-expanded') === 'false') nb.click(); document.querySelector('#uiNav [data-v="' + v + '"]').click(); }, v);
    await p.waitForTimeout(220);
  };
  // the page drawn again on the day the clock now holds, at this width
  const drawn = async (o, at, width) => {
    await o.cx.clock.setFixedTime(new Date(at));
    if (width) await o.p.setViewportSize({ width, height: o.phone ? 844 : 900 });
    await go(o.p, 'outlook'); await go(o.p, 'overview');
    return o.p.evaluate(READ);
  };
  // a keeper's page: the whole plan imported on `first`, and (when given) a later pull of O&M on `later`
  const keeper = async (width, phone, first, later) => {
    const o = await open(PAGE, width, phone, noon(first)); o.phone = phone;
    await o.p.setInputFiles('#uiFile', [join(FX, 'pull-all.xlsx'), BAE]);
    await o.p.waitForFunction(() => window.SP && SP.state && SP.state.pulls && SP.state.pulls.current && Object.keys(SP.state.pulls.current).length > 0, null, { timeout: 60000 });
    await o.p.waitForTimeout(300);
    if (later) {
      const was = await o.p.evaluate(() => SP.state.pulls.current.om.importedAt);
      await o.cx.clock.setFixedTime(new Date(noon(later)));
      await o.p.setInputFiles('#uiFile', [join(FX, 'gen2', 'pull-om.xlsx')]);
      await o.p.waitForFunction(t => SP.state.pulls.current.om.importedAt !== t, was, { timeout: 60000 });
      await o.p.waitForTimeout(300);
    }
    return o;
  };
  // every view and Help, on a phone: how far each is past the screen
  const everyView = async o => {
    const V = await o.p.evaluate(() => [...document.querySelectorAll('#uiNav [data-v]')].map(b => b.getAttribute('data-v'))), past = [];
    const wide = () => o.p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    for (const v of V) { await go(o.p, v); const s = await wide(); if (s > 1) past.push(v + ' +' + s); }
    await o.p.evaluate(() => { const m = document.getElementById('uiMore'); if (m && m.getAttribute('aria-expanded') === 'false') m.click(); document.getElementById('uiHelp').click(); });
    await o.p.waitForTimeout(220);
    const h = await wide(); if (h > 1) past.push('help +' + h);
    const help = await o.p.evaluate(() => document.getElementById('uiHelp').getAttribute('aria-pressed'));
    return { n: V.length, past, help };
  };

  // ---- what the mark must be, said once: `m` is what READ returned, `W` the window this test asked for. A part the page did
  // not draw measures as nothing (every comparison with it is false), so each check fails by its own name and none throws.
  const NONE = { rows: 0, l: NaN, t: NaN, r: NaN, b: NaN, w: NaN };
  const partsAt = m => [0, 1].map(i => (m.parts[i] && m.parts[i].at) || NONE);
  const twoLines = (who, W, m, line) => {
    const [a, b] = partsAt(m), where = who + ' at ' + W + ' px';
    C.eq(where + ': the words are the one sentence', m.text, line);
    C.chk(where + ': each part is on one line of its own, the note under the day', a.rows === 1 && b.rows === 1 && b.t >= a.b - 1 && Math.abs(b.l - a.l) <= 0.5, J(m.parts));
    C.chk(where + ': the mark is as wide as its longer line', Math.abs(m.box.w - (Math.max(a.w, b.w) + m.edge)) <= 1, J([m.box.w, a.w, b.w, m.edge]));
    C.eq(where + ': two lines take corners of 10 px', m.corners, '10px');
    C.chk(where + ': the mark is inside the screen', m.box.l >= 0 && m.box.r <= W, J(m.box));
    C.eq(where + ': the layout is the window’s width', m.cw, W);
    // 360 px is the narrowest this page is held to (test/phone); narrower, the mark itself must still fit, as checked above
    if (W >= 360) C.chk(where + ': the page is no wider than the screen', m.sw <= W + 1, m.sw + ' in ' + W);
    // a page wider than a phone's screen is also taller, as the browser lays it out: with the line as it was, the CUI banner
    // pinned to the foot of the page ended 16 px below the foot of an 844 px screen (the page 397 px wide, 4 px of the
    // banner's 20 showing) and 85 px below it at the widest wording (429 px: none of it showing)
    if (W >= 360) C.chk(where + ': the CUI banner at the foot of the page ends at the foot of the screen', Math.abs(m.foot - m.ch) <= 1, m.foot + ' of ' + m.ch);
  };
  // §109 on a wide screen the mark is the same two lines, and at the two desktop widths every screen change is photographed at
  // (§82) the top bar is one row: with the note beside the day it was two rows at 1440 px (Manage data alone) and 1366 px
  const wideLines = (who, W, m, line) => {
    twoLines(who, W, m, line);
    if (W >= 1366) C.eq(who + ' at ' + W + ' px: the top bar is one row', m.bar, 1);
  };
  const parts = (who, m, cls, day, note) => C.eq(who + ': the mark is its two parts, the day and the note, and is marked as two', J([m.hidden, m.cls, m.parts.map(x => [x.cls, x.text])]),
    J([false, cls, [['updt', day], ['updm', note]]]));

  // ================= pulls imported on different days: 2 Oct 2026, then O&M again on 8 Dec 2026
  // 2 Oct to 8 Dec is 29 + 30 + 8 = 67 days; a day more on the 9th; eleven more on the 19th
  const DAY = 'Data uploaded 8 Dec 2026', OLD = 'oldest pull 2 Oct 2026';
  const READS = [
    ['2026-12-08', 'the day of the import', DAY + ' · today', '(' + OLD + ', 67 days ago)'],
    ['2026-12-09', 'the day after', DAY + ' · yesterday', '(' + OLD + ', 68 days ago)'],
    ['2026-12-19', 'eleven days after', DAY + ' · 11 days ago', '(' + OLD + ', 78 days ago)']];
  let copy = null;
  {
    const o = await keeper(390, true, '2026-10-02', '2026-12-08');
    for (const [at, when, day, note] of READS) {
      const m = await drawn(o, noon(at), 390);
      parts('a phone, ' + when, m, 'upd upd-old upd2', day, note);
      twoLines('a phone, ' + when + ',', 390, m, day + ' ' + note);
    }
    // the day after, at every phone width (the line's wording on the day it first ran past the screen)
    for (const W of PHONES) twoLines('a phone, the day after,', W, await drawn(o, noon('2026-12-09'), W), READS[1][2] + ' ' + READS[1][3]);
    const tip = (await drawn(o, noon('2026-12-09'), 390)).title;
    C.chk('the mark’s tooltip still names each pull’s import, the later O&M pull and the earlier ones', /^O&M imported 2026-12-08 .*; Full Fund imported 2026-10-02 .*More than 30 days old: import a newer CCaR pull/.test(tip), tip);
    for (const W of [390, 360]) {
      await drawn(o, noon('2026-12-09'), W);
      const e = await everyView(o);
      C.chk('a phone at ' + W + ' px, the day after: Help opened, and the keeper’s page has its views', e.help === 'true' && e.n >= 15, J([e.help, e.n]));
      C.eq('a phone at ' + W + ' px, the day after: no view of the keeper’s page, nor Help, is wider than the screen', J(e.past), '[]');
    }
    copy = await o.p.evaluate(() => SP.viewOnlyHtml());
    C.eq('no script error in the keeper’s page on a phone', J(o.errs), '[]');
    await o.cx.close();
  }
  {
    const o = await keeper(1440, false, '2026-10-02', '2026-12-08');
    for (const [at, when, day, note] of READS) {
      const m = await drawn(o, noon(at), 1440);
      parts('a wide screen, ' + when, m, 'upd upd-old upd2', day, note);
      wideLines('a wide screen, ' + when + ',', 1440, m, day + ' ' + note);
    }
    for (const W of WIDE) wideLines('a wide screen, the day after,', W, await drawn(o, noon('2026-12-09'), W), READS[1][2] + ' ' + READS[1][3]);
    C.eq('no script error in the keeper’s page on a wide screen', J(o.errs), '[]');
    await o.cx.close();
  }
  // ---- a view-only copy of that page, read the day after
  const COPY = join(tmp.dir, 'apex-copy.html');
  writeFileSync(COPY, copy);
  {
    const o = await open(COPY, 390, true, noon('2026-12-09')); o.phone = true;
    await o.p.waitForTimeout(400);
    for (const W of [390, 360]) {
      const m = await drawn(o, noon('2026-12-09'), W);
      if (W === 390) parts('a copy on a phone', m, 'upd upd-old upd2', READS[1][2], READS[1][3]);
      twoLines('a copy on a phone', W, m, READS[1][2] + ' ' + READS[1][3]);
      const e = await everyView(o);
      C.chk('a copy on a phone at ' + W + ' px: Help opened, and the copy has its views', e.help === 'true' && e.n >= 8, J([e.help, e.n]));
      C.eq('a copy on a phone at ' + W + ' px: no view of the copy, nor Help, is wider than the screen', J(e.past), '[]');
    }
    C.eq('no script error in the copy on a phone', J(o.errs), '[]');
    await o.cx.close();
  }
  {
    const o = await open(COPY, 1440, false, noon('2026-12-09')); o.phone = false;
    await o.p.waitForTimeout(400);
    for (const W of [1440, 1366]) wideLines('a copy on a wide screen', W, await drawn(o, noon('2026-12-09'), W), READS[1][2] + ' ' + READS[1][3]);
    C.eq('no script error in the copy on a wide screen', J(o.errs), '[]');
    await o.cx.close();
  }

  // ================= the line at its widest plain wording: 22 Aug 2026, then O&M again on 28 Nov 2026, read on 9 Dec 2026
  // 22 Aug to 9 Dec is 9 + 30 + 31 + 30 + 9 = 109 days
  {
    const day = 'Data uploaded 28 Nov 2026 · 11 days ago', note = '(oldest pull 22 Aug 2026, 109 days ago)';
    const o = await keeper(390, true, '2026-08-22', '2026-11-28');
    for (const W of PHONES) twoLines('a phone, the widest wording,', W, await drawn(o, noon('2026-12-09'), W), day + ' ' + note);
    for (const W of [390, 360]) {
      await drawn(o, noon('2026-12-09'), W);
      const e = await everyView(o);
      C.chk('a phone at ' + W + ' px, the widest wording: Help opened, and the page has its views', e.help === 'true' && e.n >= 15, J([e.help, e.n]));
      C.eq('a phone at ' + W + ' px, the widest wording: no view, nor Help, is wider than the screen', J(e.past), '[]');
    }
    C.eq('no script error with the widest wording', J(o.errs), '[]');
    await o.cx.close();
  }
  {
    // §109 the widest wording on a wide screen: two lines, and the top bar one row at 1440 and 1366 px
    const day = 'Data uploaded 28 Nov 2026 · 11 days ago', note = '(oldest pull 22 Aug 2026, 109 days ago)';
    const o = await keeper(1440, false, '2026-08-22', '2026-11-28');
    for (const W of WIDE) wideLines('a wide screen, the widest wording,', W, await drawn(o, noon('2026-12-09'), W), day + ' ' + note);
    C.eq('no script error with the widest wording on a wide screen', J(o.errs), '[]');
    await o.cx.close();
  }

  // ================= every pull imported on one day: the short line, as it was
  for (const [phone, widths] of [[true, PHONES], [false, WIDE]]) {
    const o = await keeper(widths[0], phone, '2026-12-08', null), who = phone ? 'a phone' : 'a wide screen';
    for (const W of widths) {
      const m = await drawn(o, noon('2026-12-09'), W), a = m.parts[0] && m.parts[0].at;
      C.eq(who + ' at ' + W + ' px, one day’s import: the mark is the day alone, one part, not marked as two', J([m.hidden, m.cls, m.text, m.parts.map(x => [x.cls, x.text])]),
        J([false, 'upd upd-fresh', 'Data uploaded 8 Dec 2026 · yesterday', [['updt', 'Data uploaded 8 Dec 2026 · yesterday']]]));
      C.chk(who + ' at ' + W + ' px, one day’s import: one line with its round ends, inside the screen', !!a && a.rows === 1 && m.corners === '999px' && Math.abs(m.box.w - (a.w + m.edge)) <= 1 && m.box.l >= 0 && m.box.r <= W && (W < 360 || m.sw <= W + 1), J([m.parts, m.corners, m.box, m.sw]));
    }
    C.eq('no script error with one day’s import, ' + who, J(o.errs), '[]');
    await o.cx.close();
  }

  // ================= no pull: no mark
  {
    const o = await open(PAGE, 390, true, noon('2026-12-09'));
    const m = await o.p.evaluate(READ);
    C.eq('with no pull imported there is no mark', J([m.hidden, m.cls, m.text, m.parts.length]), J([true, 'upd', '', 0]));
    await o.cx.close();
  }
} catch (err) {
  console.error(err);
  C.chk('the test ran to its end', false, (err && err.message) || String(err));
}
if (browser) await browser.close();
tmp.rm();
C.done();
