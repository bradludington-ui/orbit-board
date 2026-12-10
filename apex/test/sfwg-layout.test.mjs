// SFWG mode in Chromium (CONTRACT §70), as §68 holds Rack & Stack: at 1920, 1440 and 1366 px wide no figure, heading, PMO
// line or strip value in the funded list is cut or breaks onto a second line, a requirement's name too long for its column
// ends in an ellipsis and is whole on hover, the page does not scroll sideways, the left menu is folded away and the head is
// pinned. At 390 px (a phone) the table scrolls in its own box and the page does not. Invented data, with one name long
// enough to be cut and a requirement opened, so its plan events and its note are measured too.
// Review B2: at 1280, 1200, 1100 and 1024 px (a 1366 px laptop at 125%, a 1920 px screen at 150%) the Requirement column
// shrank to nothing and the page scrolled sideways. At every width the name keeps at least 180 px; a table that cannot fit
// with it scrolls inside its own box, its head pinned at the box's top and # and Requirement kept on the left as it scrolls
// sideways, so the Discussed tick at the far right is always beside the name it is for; the page never scrolls sideways.
// §89 the same at every width for Ranked 1–N, the funded list ranked as one.
// APEX_SHOTS=<folder> keeps a picture of the view (and of Ranked 1–N) at 1100 px.
//
//   node apex/test/sfwg-layout.test.mjs
process.env.TZ = 'America/New_York';
import { chromium } from 'playwright-core';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CHROME } from '../../tools/chrome.mjs';
import { pageHtml, scratchDir, checks } from './harness.mjs';

const C = checks('sfwg-layout');
const J = x => JSON.stringify(x);
const HEADERS = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description', 'OPR', 'PMT PID#', 'Contracting POC', 'Material Lead', 'PM/TPOC',
  'Obligation Category', 'PMO', 'Sub-PMO', 'Category', 'Navy SI Code', 'IPT', 'Spares WBS', 'Quantity', 'CLINs', 'AF EEIC', 'RCN', 'PSR', 'CSR', 'Contract Mod', 'Cost Element'];   // CONTRACT §2, restated
const q = v => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = rows => [HEADERS.join(',')].concat(rows.map(o => HEADERS.map(h => q(o[h])).join(','))).join('\n');
const SV = ['USAF O&M- Tessa Base Discretionary', 'USAF ANG O&M Tessa', 'USAF AFRC O&M Tessa', 'USN STOVL O&M Tessa', 'USN USMC CV O&M Tessa', 'USN CV O&M Tessa'];
const PMOS = ['Air Vehicle (AV)', 'Propulsion (PP)', 'Combat Data Systems (CDS)', 'Product Support Management (PSM)'];
const TITLES = ['Airframe Readiness Bundle', 'Engine Module Pool', 'Mission Data File Tools', 'Depot Activation Phase 2', 'Landing Gear Repair Line',
  'An invented requirement title long enough to run past its column at every width this test measures and be cut with an ellipsis, as Rack and Stack cuts its names'];
// every service on every requirement, two plan events each, amounts up to nine figures of dollars so the widest $K figures are measured
const rows = [];
TITLES.forEach((t, i) => SV.forEach((b, s) => [0, 1].forEach(e => rows.push({ FY: 2027, 'CCaR No': 'TS' + (1001 + i), Title: t, Budget: b, 'Plan Event': 'Invented event ' + i + '-' + e,
  Date: e ? '2027-03-02' : '2026-10-05', Amount: String(98765432 + i * 1000000 + s * 10000 + e), Alloc: e ? 'Not Allocated' : 'Actual Execution is allocated', PMO: PMOS[i % 4] }))));
const TRK = { ok: true, fy: 2027, name: 'UFR FY27.xlsx', unit: 1000, tabs: [], notes: [], ignored: [], lines: [
  { ap: 'om', fy: 2027, sheet: 'O&M', row: 10, rank: '1', title: 'Invented unfunded line', pmo: 'AV', ccar: 'TS2001', cents: [60000000, 0, 0, 0, 0, 0, 0], total: 60000000, status: 'Unfunded', exec: '', sfcb: '' }] };
const OUT = process.env.APEX_SHOTS || '';   // a folder for the picture at 1100 px, when asked for
let browser = null, scratch = null;
try {
  scratch = scratchDir('apex-sf-');
  const file = join(scratch.dir, 'apex.html');
  writeFileSync(file, pageHtml({}));
  browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  for (const [width, mobile] of [[1920, false], [1440, false], [1366, false], [1280, false], [1200, false], [1100, false], [1024, false], [390, true]]) {
    const cx = await browser.newContext(mobile ? { viewport: { width, height: 800 }, isMobile: true, hasTouch: true } : { viewport: { width, height: 900 } });
    const p = await cx.newPage(), errs = [];
    p.on('pageerror', e => errs.push(String(e)));
    await p.goto(pathToFileURL(file).href);
    await p.waitForSelector('#uiMain');
    await p.evaluate(async ([text, ufr]) => { SP.applyImport(await SP.parseFiles([{ name: 'om.csv', data: text }], { now: '2026-11-09T12:00:00.000Z' })); SP.setSettings({ asOf: '2026-10' }); SP.setUfr(ufr, '2026-11-10T12:00:00.000Z'); }, [csv(rows), TRK]);
    await p.waitForSelector('#uiNav button[data-v=sfwg]', { state: 'attached' });
    await p.evaluate(() => { document.querySelector('#uiNav button[data-v=sfwg]').click(); });
    await p.waitForTimeout(150);
    await p.evaluate(() => { document.querySelector('#uiSfT [data-act=sfopen]').click(); });
    await p.waitForTimeout(150);
    await p.evaluate(() => { const c = document.querySelector('#uiSfT input[data-act=sfdone]'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); });
    await p.waitForTimeout(150);
    const m = await p.evaluate(() => {
      const out = { wrapped: [], cutFig: [], cutNoTitle: [], cutNames: 0 };
      // a text node on two lines (each text node alone: a button and its note beside it sit at different heights by their sizes)
      const two = el => { const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; while ((n = tw.nextNode())) { if (!n.textContent.trim()) continue; const r = document.createRange(); r.selectNodeContents(n); if (new Set([...r.getClientRects()].map(x => Math.round(x.top))).size > 1) return true; } return false; };
      for (const el of document.querySelectorAll('#uiSfT td.n, #uiSfT thead tr.hd th, #uiSfT tr.sfpmo th, #uiSfT tr.utotal th, #uiSfT .sfst, #uiSfT td.c, #uiSfStrip .rsv, ' + (window.innerWidth <= 640 ? '' : '#uiSfStrip .rsl, ') + '#uiSfBar button, #uiSfHead button, .sfpes .sfpm, .sfpes .sfpa'))
        if (two(el)) out.wrapped.push(el.textContent.trim().slice(0, 40));
      for (const el of document.querySelectorAll('#uiSfT td.n, #uiSfT thead tr.hd th, #uiSfStrip .rsv, #uiSfStrip .rsl, #uiSfT .sfst'))
        if (el.scrollWidth > el.clientWidth + 1) out.cutFig.push(el.textContent.trim().slice(0, 30));
      for (const el of document.querySelectorAll('#uiSfT th.sfnm .tg')) if (el.scrollWidth > el.clientWidth + 1) { out.cutNames++; if (!el.getAttribute('title')) out.cutNoTitle.push(el.textContent.slice(0, 30)); }
      // the strip and an opened requirement's detail reach the table's last column, as the headings do
      const lastH = [...document.querySelectorAll('#uiSfT thead tr.hd th')].pop().getBoundingClientRect().right;
      out.span = [document.querySelector('#uiSfT tr.rsstripr > td'), document.querySelector('#uiSfT tr.sfdet > td:last-child')].map(td => Math.abs(td.getBoundingClientRect().right - lastH) <= 1);
      out.tiles = [...document.querySelectorAll('#uiSfStrip .rsc')].filter(t => { const r = t.getBoundingClientRect(), l = t.querySelector('.rsl'); return r.left < 0 || r.right > window.innerWidth + 1 || l.scrollWidth > l.clientWidth + 1; }).map(t => t.querySelector('.rsl').textContent);
      const de = document.documentElement, box = document.querySelector('.rstw');
      out.sideways = de.scrollWidth - de.clientWidth; out.inBox = box.scrollWidth - box.clientWidth;
      out.nav = getComputedStyle(document.getElementById('uiNav')).display;
      out.pos = getComputedStyle(document.querySelector('#uiSfT thead')).position;
      out.box = box.classList.contains('box');
      out.name = Math.round(document.querySelector('#uiSfT thead tr.hd th.lab').getBoundingClientRect().width);
      const ta = document.querySelector('#uiSfT textarea[data-act=sfnote]'); out.note = !!ta && ta.getBoundingClientRect().left >= 0 && ta.getBoundingClientRect().right <= de.clientWidth + 1;
      return out;
    });
    C.eq('at ' + width + ' px: no figure, heading, PMO line, status, strip value, or plan event month or amount breaks onto a second line (a plan event’s name may, and on a phone a tile’s label)', J(m.wrapped), '[]');
    C.eq('at ' + width + ' px: the page does not scroll sideways', m.sideways, 0);
    C.eq('at ' + width + ' px: every tile of the strip is on the screen, its words whole', J(m.tiles), '[]');
    C.eq('at ' + width + ' px: the strip and an opened requirement’s detail span the whole table', J(m.span), J([true, true]));
    C.eq('at ' + width + ' px: a name cut is whole on hover', J(m.cutNoTitle), '[]');
    C.chk('at ' + width + ' px: the opened requirement’s note box is whole on the screen (on a phone, without scrolling the table sideways)', m.note);
    C.chk('at ' + width + ' px: the Requirement column keeps at least 180 px (review B2: it shrank to nothing at 1024 to 1280)', m.name >= 180, m.name);
    if (OUT && width === 1100) { mkdirSync(OUT, { recursive: true }); await p.screenshot({ path: join(OUT, 'sfwg-1100.png') }); }
    if (!mobile && m.box) {
      // review B2: too narrow for every column and the name's room, the table scrolls inside its own box, never the page
      C.eq('at ' + width + ' px: no figure, heading, status or strip value is cut', J(m.cutFig), '[]');
      C.eq('at ' + width + ' px: the table scrolls inside its own box, the menu is folded away, and the head is pinned', J([m.inBox > 0, m.nav, m.pos]), J([true, 'none', 'sticky']));
      // scrolled inside the box to its foot and its far right: the strip and the headings stay at the box's top, # and the
      // Requirement stay at its left with a fill of their own, and the last column, Discussed, is in view
      await p.setViewportSize({ width, height: 600 });   // short enough for the box to scroll, tall enough for its head (two rows of tiles)
      await p.evaluate(() => { const b = document.querySelector('.rstw'); window.scrollTo(0, window.scrollY + b.getBoundingClientRect().top - parseFloat(document.documentElement.style.getPropertyValue('--topH'))); });
      await p.waitForTimeout(100);
      await p.evaluate(() => { const b = document.querySelector('.rstw'); b.scrollTop = b.scrollHeight; b.scrollLeft = b.scrollWidth; });
      await p.waitForTimeout(100);
      const b = await p.evaluate(() => {
        const bx = document.querySelector('.rstw'), br = bx.getBoundingClientRect(), R = el => el.getBoundingClientRect(), T = document.getElementById('uiSfT');
        const st = R(document.getElementById('uiSfStrip')), hd = R(T.querySelector('thead tr.hd')), rows = [...T.querySelectorAll('tbody tr.sfreq')];
        const last = rows[rows.length - 1], hs = [...T.querySelectorAll('thead tr.hd th')];
        // a pinned cell's own fill is opaque, or the figures scrolling under it show through
        const opaque = el => { const c = getComputedStyle(el).backgroundColor, a = /^rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)$/.exec(c); return c !== 'transparent' && (!a || Number(a[1]) === 1); };
        return { scrolled: bx.scrollTop > 0 && bx.scrollLeft > 0, strip: Math.abs(st.top - br.top) <= 2, head: Math.abs(hd.top - st.bottom) <= 2, under: R(rows[0]).top < st.top,
          no: Math.abs(R(last.querySelector('td.sfno')).left - br.left) <= 2, name: Math.abs(R(last.querySelector('th.sfnm')).left - R(last.querySelector('td.sfno')).right) <= 1,
          group: Math.abs(R(T.querySelector('tbody tr.sfpmo > th')).left - br.left) <= 2, end: R(hs[hs.length - 1]).right <= br.right + 1,
          fill: rows.slice(0, 2).every(r => [...r.querySelectorAll('.fz')].every(opaque)), sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      });
      C.eq('at ' + width + ' px, scrolled inside its box to the foot and the far right: strip and headings at the box’s top, # and Requirement (and each PMO’s line) on its left with a fill of their own, Discussed in view, the page not sideways',
        J(b), J({ scrolled: true, strip: true, head: true, under: true, no: true, name: true, group: true, end: true, fill: true, sideways: 0 }));
      await p.setViewportSize({ width, height: 900 });
    } else if (!mobile) {
      C.eq('at ' + width + ' px: no figure, heading, status or strip value is cut', J(m.cutFig), '[]');
      C.eq('at ' + width + ' px: the table fits without its own scroll bar, the menu is folded away, and the head is pinned', J([m.inBox <= 0, m.nav, m.pos]), J([true, 'none', 'sticky']));
      C.chk('at ' + width + ' px: the long name is cut and the others are whole', m.cutNames === 1, m.cutNames);
    } else C.chk('at 390 px: the table scrolls in its own box', m.inBox > 0, m.inBox);
    if (width >= 1366) C.chk('at ' + width + ' px: the table fits, with no box of its own', !m.box);
    if (width === 1024) C.chk('at 1024 px: the table cannot fit with the name’s room, so its box is the one measured', m.box);
    // §89 Ranked 1–N: one list, the rank's box and ▲ ▼ Top on every line, PMO and Running added; nothing wraps, the page never
    // scrolls sideways, the name keeps its room, and a box too narrow scrolls inside itself
    await p.evaluate(() => document.querySelector('[data-act=sfby][data-v=rank]').click()); await p.waitForTimeout(150);
    await p.evaluate(() => document.querySelector('#uiSfT [data-act=sfmv][data-to=down]').click()); await p.waitForTimeout(150);
    const k = await p.evaluate(() => {
      const two = el => { const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; while ((n = tw.nextNode())) { if (!n.textContent.trim()) continue; const r = document.createRange(); r.selectNodeContents(n); if (new Set([...r.getClientRects()].map(x => Math.round(x.top))).size > 1) return true; } return false; };
      const T = document.getElementById('uiSfT'), de = document.documentElement, box = document.querySelector('.rstw');
      const wrapped = [...T.querySelectorAll('td.n, thead tr.hd th, tr.utotal th, .sfst, td.rspmo, .rswas, #uiSfRk button, [data-act=sfby]')].filter(two).map(el => el.textContent.trim().slice(0, 40))
        .concat([...document.querySelectorAll('[data-act=sfby]')].filter(two).map(el => el.textContent));
      const cut = [...T.querySelectorAll('td.n, thead tr.hd th, td.rspmo')].filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.textContent.trim().slice(0, 30));
      const ctl = [...T.querySelectorAll('tr.sfreq')].slice(0, 3).flatMap(tr => [...tr.querySelectorAll('input[data-act=sfrank], [data-act=sfmv]')]).filter(el => { const r = el.getBoundingClientRect(); return r.width < 24 || r.height < 24; }).length;
      return { ranked: !!T.classList.contains('sfrk'), wrapped, cut, small: ctl, lit: !!T.querySelector('tr.rsmoved .rswas'), sideways: de.scrollWidth - de.clientWidth, inBox: box.scrollWidth - box.clientWidth,
        boxed: box.classList.contains('box'), name: Math.round(T.querySelector('thead tr.hd th.lab').getBoundingClientRect().width) };
    });
    C.eq('at ' + width + ' px, Ranked 1–N: drawn, the move lit, no figure, heading, PMO or button on two lines, every rank box and ▲ ▼ Top at least 24 px, the page not sideways',
      J([k.ranked, k.lit, k.wrapped, k.small, k.sideways]), J([true, true, [], 0, 0]));
    C.chk('at ' + width + ' px, Ranked 1–N: the Requirement column keeps at least 180 px', k.name >= 180, k.name);
    if (!mobile && !k.boxed) C.eq('at ' + width + ' px, Ranked 1–N: no figure, heading or PMO is cut', J(k.cut), '[]');
    if (mobile) C.chk('at 390 px, Ranked 1–N: the table scrolls in its own box', k.inBox > 0, k.inBox);
    if (width >= 1440) C.chk('at ' + width + ' px, Ranked 1–N: the table fits, with no box of its own', !k.boxed);
    if (OUT && width === 1100) await p.screenshot({ path: join(OUT, 'sfwg-rank-1100.png') });
    await p.evaluate(() => document.querySelector('[data-act=sfby][data-v=pmo]').click()); await p.waitForTimeout(100);
    // the Unfunded tab: Rack & Stack inside the mode, with no sideways scroll
    await p.evaluate(() => document.querySelector('[data-act=sftab][data-v=ufr]').click()); await p.waitForTimeout(150);
    const u = await p.evaluate(() => ({ rs: !!document.getElementById('uiRsT'), sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
    C.eq('at ' + width + ' px: the Unfunded tab draws Rack & Stack, and the page does not scroll sideways', J(u), J({ rs: true, sideways: 0 }));
    C.eq('at ' + width + ' px: no script error', J(errs), '[]');
    await cx.close();
  }
} catch (err) {
  console.error(err);
  C.chk('the test ran to its end', false, (err && err.message) || String(err));
} finally {
  if (browser) await browser.close();
  if (scratch) scratch.rm();
}
C.done();
