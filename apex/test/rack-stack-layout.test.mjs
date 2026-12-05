// Rack & Stack in Chromium (CONTRACT §68): Brad, 2 Dec 2026, "make sure we can clearly read everything and that words are
// not wrapping or numbers are not wrapping". At 1920, 1440 and 1366 px wide: no text in the view breaks onto a second
// line, no figure or heading is cut, the page does not scroll sideways, and the left menu is folded away. A name too long
// for its column is cut with an ellipsis and is whole on hover (its title). At 390 px (a phone) the table scrolls inside
// its own box and the page does not. Invented data; the layout is measured in Chromium, the only place a layout exists.
// Review B2: at 1280, 1200, 1100 and 1024 px (a 1366 px laptop at 125%, a 1920 px screen at 150%) the Requirement column
// shrank to nothing and the page scrolled sideways. At every width the name keeps at least 180 px; a table that cannot fit
// with it scrolls inside its own box, its head pinned at the box's top and Rank, Requirement and PMO kept on the left as it
// scrolls sideways, and the page never scrolls sideways.
//
//   node apex/test/rack-stack-layout.test.mjs
process.env.TZ = 'America/New_York';
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CHROME } from '../../tools/chrome.mjs';
import { pageHtml, scratchDir, checks } from './harness.mjs';

const C = checks('rack-stack-layout');
const J = x => JSON.stringify(x);
const HEADERS = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description', 'OPR', 'PMT PID#', 'Contracting POC', 'Material Lead', 'PM/TPOC',
  'Obligation Category', 'PMO', 'Sub-PMO', 'Category', 'Navy SI Code', 'IPT', 'Spares WBS', 'Quantity', 'CLINs', 'AF EEIC', 'RCN', 'PSR', 'CSR', 'Contract Mod', 'Cost Element'];   // CONTRACT §2, restated
const q = v => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = rows => [HEADERS.join(',')].concat(rows.map(o => HEADERS.map(h => q(o[h])).join(','))).join('\n');
const NA = 'Not Allocated', AV = 'Air Vehicle (AV)', PP = 'Propulsion (PP)';
const B = { disc: 'USAF O&M- Tessa Base Discretionary', mUsaf: 'USAF O&M- Tessa Base Mandatory', mStovl: 'USN STOVL O&M Tessa Mandatory', mAfrc: 'USAF AFRC O&M Tessa Mandatory' };
const row = (ccar, Title, Budget, pe, Date, Amount, PMO) => ({ FY: 2027, 'CCaR No': ccar, Title, Budget, 'Plan Event': pe, Date, Amount, Alloc: NA, PMO });
// THE PULL, O&M FY2027 ($K):
//   K1 Tessa A  "Lot 2 Engine Repair"   USAF Mandatory 4,000; USAF Discretionary 3,000      PP
//   K2 Tessa B  "Phase II Overhaul"     STOVL Mandatory 2,000                               AV
//   K2 Tessa B  "Option Year Spares"    USAF Mandatory 500                                  AV
//   K3 Tessa C  "Kit"                   AFRC Mandatory 800                                  AV
//   Mandatory in all: 4 plan events, $7,300K.
const OM = [row('K1', 'Tessa A', B.mUsaf, 'Lot 2 Engine Repair', '2026-12-01', '4000000', PP), row('K1', 'Tessa A', B.disc, 'Lot 2 Engine Repair', '2026-12-01', '3000000', PP),
  row('K2', 'Tessa B', B.mStovl, 'Phase II Overhaul', '2027-01-01', '2000000', AV), row('K2', 'Tessa B', B.mUsaf, 'Option Year Spares', '2027-02-01', '500000', AV),
  row('K3', 'Tessa C', B.mAfrc, 'Kit', '2027-03-01', '800000', AV)];
// THE UFR TRACKER, O&M FY2027 ($K):
//   1 Engine Depot Repair - Lot 2   K1 PP  USAF 6,000 ANG 1,000   -> one tracker line and one Mandatory plan event on K1: combined,
//                                                                     though the titles differ: USAF 10,000, ANG 1,000 = 11,000
//   2 Overhaul, Phase II            K2 AV  USAF 1,500             -> "Phase II Overhaul" is the same words: combined, STOVL 2,000 = 3,500
//   3 Simulator Upgrade             K2 AV  USAF 700               -> K2's other plan event, "Option Year Spares", matches neither title:
//                                                                     a pair to confirm with the first line it is nearest (none share a word)
//   4 Depot tooling                 K9 AV  USAF 900               -> no Mandatory plan event
//   Tracker in all $10,100K; with Mandatory $17,400K.
const K = k => k * 100000;
const tl = (rank, title, pmo, ccar, c) => ({ ap: 'om', fy: 2027, sheet: 'O&M', row: 9 + rank, rank: String(rank), title, pmo, ccar, cents: c.map(K), total: K(c.reduce((a, b) => a + b, 0)), status: 'Unfunded', exec: rank === 1 ? 'Yes' : '', sfcb: '' });
const TRK = { ok: true, fy: 2027, name: 'UFR FY27.xlsx', unit: 1000, tabs: [], notes: [], ignored: [], lines: [
  tl(1, 'Engine Depot Repair and Overhaul Support Services - Lot 2 Follow-On', 'PP', 'K1', [6000, 1000, 0, 0, 0, 0, 0]), tl(2, 'Overhaul, Phase II', 'AV', 'K2', [1500, 0, 0, 0, 0, 0, 0]),
  tl(3, 'Simulator Upgrade', 'AV', 'K2', [700, 0, 0, 0, 0, 0, 0]), tl(4, 'Depot tooling', 'AV', 'K9', [900, 0, 0, 0, 0, 0, 0]),
  Object.assign(tl(1, 'Echo Spares Kit', 'PP', 'K5', [0, 0, 0, 250, 0, 0, 0]), { ap: 'sp', sheet: 'Initial Spares' })] };
let browser = null, scratch = null;
try {
  scratch = scratchDir('apex-rs-');
  const file = join(scratch.dir, 'apex.html');
  writeFileSync(file, pageHtml({}));
  browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  for (const [width, mobile] of [[1920, false], [1440, false], [1366, false], [1280, false], [1200, false], [1100, false], [1024, false], [390, true]]) {
    const cx = await browser.newContext(mobile ? { viewport: { width, height: 800 }, isMobile: true, hasTouch: true } : { viewport: { width, height: 900 } });
    const p = await cx.newPage(), errs = [];
    p.on('pageerror', e => errs.push(String(e)));
    await p.goto(pathToFileURL(file).href);
    await p.waitForSelector('#uiMain');
    await p.evaluate(async ([text, ufr]) => { SP.applyImport(await SP.parseFiles([{ name: 'om.csv', data: text }], { now: '2026-11-09T12:00:00.000Z' })); SP.setSettings({ asOf: '2026-10' }); SP.setUfr(ufr, '2026-11-10T12:00:00.000Z'); SP.setUfrMandatory(true); }, [csv(OM), TRK]);
    await p.waitForSelector('#uiNav button[data-v=ufr]', { state: 'attached' });
    await p.evaluate(() => { document.querySelector('#uiNav button[data-v=ufr]').click(); });
    await p.waitForTimeout(150);
    await p.evaluate(() => document.getElementById('uiRsBtn').click());
    await p.waitForTimeout(150);
    // a move, so the lit line and its "was" badge are measured too
    await p.evaluate(() => document.querySelectorAll('#uiRsT tr.rsrow')[0].querySelector('[data-to=down]').click());
    await p.waitForTimeout(150);
    // §69 a line added and a line edited, so the New and Edited marks and the ✎ buttons are measured too
    await p.evaluate(() => { SP.ufrAddLine({ ap: 'om', fy: 2027, title: 'Test Rig Spares and Support Equipment', ccar: 'K7', pmo: 'Propulsion (PP)', cents: [30000000, 0, 0, 20000000, 0, 0, 0] });
      const e = ui.reg.ufrEd.find(x => x.now.title === 'Simulator Upgrade'); SP.ufrEditLine(e.key, Object.assign({}, e.now, { cents: [95000000, 5000000, 0, 0, 0, 0, 0] }), e.was); ui_render(); });
    await p.waitForTimeout(150);
    const m = await p.evaluate(() => {
      const out = { wrapped: [], cutFig: [], cutNoTitle: [], cutNames: 0 };
      // §71 on a phone the strip's labels may wrap, whole: they are checked below, on the screen and not cut
      const phone = window.innerWidth <= 640;
      const root = document.querySelectorAll('#uiRsT th, #uiRsT td, ' + (phone ? '' : '#uiRsStrip .rsc, ') + '.rshead button, .rsbar button, .rsfy');
      out.tiles = [...document.querySelectorAll('#uiRsStrip .rsc')].filter(t => { const r = t.getBoundingClientRect(), l = t.querySelector('.rsl'); return r.left < 0 || r.right > window.innerWidth + 1 || l.scrollWidth > l.clientWidth + 1; }).map(t => t.querySelector('.rsl').textContent);
      for (const el of root) { if (el.closest('tr.rsstripr') && el.tagName === 'TD') continue;
        const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n;
        while ((n = tw.nextNode())) { if (!n.textContent.trim()) continue; const r = document.createRange(); r.selectNodeContents(n);
          if (new Set([...r.getClientRects()].map(x => Math.round(x.top))).size > 1) out.wrapped.push(n.textContent.trim().slice(0, 40)); } }
      // figures, headings and the strip are never cut; a name or its second line may be, with the whole of it on hover
      for (const el of document.querySelectorAll('#uiRsT td.n, #uiRsT thead tr.hd th, #uiRsStrip .rsv, #uiRsStrip .rsl, #uiRsT td.rspmo, #uiRsT .rswas, #uiRsT input.urk'))
        if (el.scrollWidth > el.clientWidth + 1) out.cutFig.push(el.textContent.trim().slice(0, 30));
      for (const el of document.querySelectorAll('#uiRsT .rsn1 .tg, #uiRsT .rsn2')) if (el.scrollWidth > el.clientWidth + 1) { out.cutNames++; const t = el.getAttribute('title') || (el.closest('.rsn2') && el.closest('.rsn2').getAttribute('title')) || ''; if (!t) out.cutNoTitle.push(el.textContent.slice(0, 30)); }
      const de = document.documentElement, box = document.querySelector('.rstw');
      out.sideways = de.scrollWidth - de.clientWidth; out.inBox = box.scrollWidth - box.clientWidth;
      out.nav = getComputedStyle(document.getElementById('uiNav')).display;
      out.pos = getComputedStyle(document.querySelector('#uiRsT thead')).position;
      out.box = box.classList.contains('box');
      out.name = Math.round(document.querySelector('#uiRsT thead tr.hd th.lab').getBoundingClientRect().width);
      return out;
    });
    C.eq('at ' + width + ' px: no text in Rack & Stack breaks onto a second line', J(m.wrapped), '[]');
    C.eq('at ' + width + ' px: the page does not scroll sideways', m.sideways, 0);
    C.eq('at ' + width + ' px: every tile of the strip is on the screen, its words whole (§71: on a phone it stays put as the table scrolls)', J(m.tiles), '[]');
    C.eq('at ' + width + ' px: anything cut is a name or its second line, and has its whole text on hover', J(m.cutNoTitle), '[]');
    C.chk('at ' + width + ' px: the Requirement column keeps at least 180 px (review B2: it shrank to nothing at 1024 to 1280)', m.name >= 180, m.name);
    if (!mobile && m.box) {
      // review B2: too narrow for every column and the name's room, the table scrolls inside its own box, never the page
      C.eq('at ' + width + ' px: no figure, heading, PMO or strip value is cut', J(m.cutFig), '[]');
      C.eq('at ' + width + ' px: the table scrolls inside its own box, the menu is folded away, and the head is pinned', J([m.inBox > 0, m.nav, m.pos]), J([true, 'none', 'sticky']));
      // scrolled inside the box to its foot and its far right: the strip and the headings stay at the box's top, Rank,
      // Requirement and PMO stay at its left with a fill of their own, and the last column is in view
      await p.setViewportSize({ width, height: 600 });   // short enough for the box to scroll, tall enough for its head
      await p.evaluate(() => { const b = document.querySelector('.rstw'); window.scrollTo(0, window.scrollY + b.getBoundingClientRect().top - parseFloat(document.documentElement.style.getPropertyValue('--topH'))); });
      await p.waitForTimeout(100);
      await p.evaluate(() => { const b = document.querySelector('.rstw'); b.scrollTop = b.scrollHeight; b.scrollLeft = b.scrollWidth; });
      await p.waitForTimeout(100);
      const b = await p.evaluate(() => {
        const bx = document.querySelector('.rstw'), br = bx.getBoundingClientRect(), R = el => el.getBoundingClientRect(), T = document.getElementById('uiRsT');
        const st = R(document.getElementById('uiRsStrip')), hd = R(T.querySelector('thead tr.hd')), rows = [...T.querySelectorAll('tbody tr.rsrow')];
        const last = rows[rows.length - 1], odd = rows[0], even = rows[1], hs = [...T.querySelectorAll('thead tr.hd th')];
        // a pinned cell's own fill is opaque, or the figures scrolling under it show through
        const opaque = el => { const c = getComputedStyle(el).backgroundColor, a = /^rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)$/.exec(c); return c !== 'transparent' && (!a || Number(a[1]) === 1); };
        return { scrolled: bx.scrollTop > 0 && bx.scrollLeft > 0, strip: Math.abs(st.top - br.top) <= 2, head: Math.abs(hd.top - st.bottom) <= 2, under: R(odd).top < st.top,
          rank: Math.abs(R(last.querySelector('td.rsrk')).left - br.left) <= 2, name: Math.abs(R(last.querySelector('th.rsnm')).left - R(last.querySelector('td.rsrk')).right) <= 1,
          pmo: Math.abs(R(last.querySelector('td.rspmo')).left - R(last.querySelector('th.rsnm')).right) <= 1, end: R(hs[hs.length - 1]).right <= br.right + 1,
          fill: [odd, even].every(r => [...r.querySelectorAll('.fz')].every(opaque)), sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      });
      C.eq('at ' + width + ' px, scrolled inside its box to the foot and the far right: strip and headings at the box’s top, Rank, Requirement and PMO on its left with a fill of their own, the last column in view, the page not sideways',
        J(b), J({ scrolled: true, strip: true, head: true, under: true, rank: true, name: true, pmo: true, end: true, fill: true, sideways: 0 }));
    } else if (!mobile) {
      C.eq('at ' + width + ' px: no figure, heading, PMO or strip value is cut', J(m.cutFig), '[]');
      C.eq('at ' + width + ' px: the table fits the page without its own scroll bar, the menu is folded away, and the head (strip and headings) is pinned', J([m.inBox <= 0, m.nav, m.pos]), J([true, 'none', 'sticky']));
      if (width === 1920) C.eq('at 1920 px: every name is whole', m.cutNames, 0);
      // scrolled: the strip and the headings stay at the top
      await p.setViewportSize({ width, height: 420 }); await p.evaluate(() => { const t = document.getElementById('uiRsT').getBoundingClientRect(); window.scrollTo(0, window.scrollY + t.bottom - window.innerHeight); });   // the table's last line at the foot of the window (cards below it make the page longer) await p.waitForTimeout(100);
      const s = await p.evaluate(() => { const h = document.querySelector('#uiRsT thead tr.hd').getBoundingClientRect(), st = document.getElementById('uiRsStrip').getBoundingClientRect(), r = document.querySelector('#uiRsT tbody tr').getBoundingClientRect(); return { stTop: Math.round(st.top), gap: Math.round(h.top - st.bottom), topH: parseFloat(document.documentElement.style.getPropertyValue('--topH')) || 0, tableTop: Math.round(document.getElementById('uiRsT').getBoundingClientRect().top), firstRow: Math.round(r.top) }; });
      C.chk('at ' + width + ' px, scrolled: the table has scrolled under the top bar, and the strip sits there with the headings directly under it', s.tableTop < s.topH && Math.abs(s.stTop - s.topH) <= 2 && Math.abs(s.gap) <= 2 && s.firstRow < s.stTop, J(s));
    } else C.chk('at 390 px: the table scrolls in its own box', m.inBox > 0, m.inBox);
    if (width >= 1366) C.chk('at ' + width + ' px: the table fits, with no box of its own', !m.box);
    if (width === 1024) C.chk('at 1024 px: the table cannot fit with the name’s room, so its box is the one measured', m.box);
    // §69 the Edit form: nothing in it wraps, and the page still does not scroll sideways
    await p.setViewportSize({ width, height: mobile ? 800 : 900 });
    await p.evaluate(() => document.querySelector('#uiRsT .rsed').click()); await p.waitForTimeout(150);
    const f = await p.evaluate(() => { const F = document.getElementById('uiUfrEd'), de = document.documentElement;
      return { open: !!F, sideways: de.scrollWidth - de.clientWidth, wrapped: [...F.querySelectorAll('.ufld > span, .acts button')].filter(el => { const r = document.createRange(); r.selectNodeContents(el); return new Set([...r.getClientRects()].map(x => Math.round(x.top))).size > 1; }).map(el => el.textContent),
        out: [...F.querySelectorAll('input, select, button')].filter(el => el.getBoundingClientRect().right > de.clientWidth + 1).map(el => el.getAttribute('data-f') || el.textContent) }; });
    C.eq('at ' + width + ' px: the Edit form opens; no label or button in it wraps, nothing runs past the page, and the page does not scroll sideways', J(f), J({ open: true, sideways: 0, wrapped: [], out: [] }));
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
