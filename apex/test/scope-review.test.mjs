// APEX's frame and Overview in a real browser (CONTRACT §18): what the review of §18 found that jsdom cannot see, because
// jsdom has no layout, no scrollbar and no print. Every name and amount is the synthetic fixture's (make_fixture.py).
//
//   UX-1        at 1366 px with a real 15 px scrollbar, every tree opened to CCaR keeps its full width beside the menu
//   RF-2, UX-4  at 900 px and narrower the Overview, the switches and the sheet keep a gutter on the left as on the right
//   UX-2        a printed Overview's charts keep their names
//   UX-3        a printed Overview's words and marks can be read on white, and its keys and status fills are printed
//   RF-1        a chart with nothing in Oct to Sep says so, inside its own picture
//
//   node apex/test/scope-review.test.mjs
process.env.TZ = 'America/New_York';
import { chromium } from 'playwright-core';
import { spawnSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CHROME } from '../../tools/chrome.mjs';
import { pageHtml, checks, scratchDir } from './harness.mjs';
const fy2 = y => 'FY' + String(y).slice(-2);   // CONTRACT §96: a fiscal year reads FY27, worked out here, not by the page

const HERE = dirname(fileURLToPath(import.meta.url));
const C = checks('scope-review');
const tmp = scratchDir('scope-rev-');
const J = x => JSON.stringify(x);

// in the page: WCAG contrast of a colour against white
const CONTRAST = `(c => { const m = String(c).match(/[0-9.]+/g).map(Number); const a = m.length > 3 ? m[3] : 1;
  const ch = v => { v = (v * a + 255 * (1 - a)) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const L = 0.2126 * ch(m[0]) + 0.7152 * ch(m[1]) + 0.0722 * ch(m[2]); return 1.05 / (L + 0.05); })`;

let browser = null;
try {
  const FX = join(tmp.dir, 'fx');
  mkdirSync(FX);
  const mk = spawnSync('python3', ['-I', join(HERE, 'fixture', 'make_fixture.py'), '--out', FX], { encoding: 'utf8' });
  if (mk.status !== 0) throw new Error('make_fixture.py failed: ' + mk.stderr.slice(-400));
  const file = join(tmp.dir, 'apex.html');
  writeFileSync(file, pageHtml({}));
  // a REAL scrollbar, as Windows draws it: Playwright hides scrollbars unless told not to, which is how UX-1 passed the suite
  browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'], ignoreDefaultArgs: ['--hide-scrollbars'] });
  // on a phone-wide window the menu is folded behind the Menu button (CONTRACT §38): it is opened first, as a person would
  const go = async (p, v) => {
    await p.waitForSelector('#uiNav [data-act=view][data-v=' + v + ']', { state: 'attached', timeout: 60000 });
    if (await p.evaluate(() => { const b = document.getElementById('uiNavBtn'), n = document.getElementById('uiNav'); return !!b && getComputedStyle(b).display !== 'none' && getComputedStyle(n).display === 'none'; })) await p.click('#uiNavBtn');
    await p.click('#uiNav [data-act=view][data-v=' + v + ']');
  };
  const open = async (w, h) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, timezoneId: 'America/New_York' });
    const p = await ctx.newPage();
    p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message));
    p.on('dialog', d => d.accept().catch(() => {}));
    await p.goto(pathToFileURL(file).href);
    await p.waitForSelector('#uiMain'); await p.evaluate(() => { const b = document.getElementById('uiManageBtn'); if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); });   // these checks drive the controls a keeper of the plan uses: the Manage data bar is opened (CONTRACT §20)
    await p.waitForSelector('#uiMain');
    await p.setInputFiles('#uiFile', [join(FX, 'pull-all.xlsx'), join(FX, 'bae.xlsx')]);
    // the page opens on Find a requirement (CONTRACT §20); these checks are the Overview's
    await go(p, 'overview');
    await p.waitForSelector('#uiMain .ovsum table.top', { timeout: 60000 });
    await p.fill('#uiAsOf', '2026-10'); await p.dispatchEvent('#uiAsOf', 'change');
    await p.waitForTimeout(400);
    return p;
  };
  const view = async (p, v) => { await go(p, v); await p.waitForTimeout(250); };

  // ================================================================================================= UX-1: 1366 px
  {
    const p = await open(1366, 768);
    let all = 0; const boxed = [], side = [];
    let sb = null;
    for (const v of ['om', 'ff', 'sp', 'opn', 'pmos']) {
      await view(p, v);
      const k = await p.locator('#uiMain select[data-act=lvl]').count();
      for (let i = 0; i < k; i++) await p.locator('#uiMain select[data-act=lvl]').nth(i).selectOption('4');
      await p.waitForTimeout(400);
      const r = await p.evaluate(() => ({ sb: innerWidth - document.documentElement.clientWidth, sx: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        trees: [...document.querySelectorAll('#uiMain .tw.treew')].map(tw => ({ box: tw.classList.contains('box'), w: tw.querySelector('table').offsetWidth, room: tw.clientWidth })) }));
      sb = r.sb; all += r.trees.length;
      for (const t of r.trees) if (t.box || t.w > t.room + 1) boxed.push(v + ' ' + t.w + '/' + t.room);
      if (r.sx > 0) side.push(v + ' ' + r.sx);
    }
    C.chk('UX-1: the window has a real scrollbar taking room (the suite’s other browsers hide it)', sb >= 10, 'scrollbar ' + sb + ' px');
    C.chk('UX-1: at 1366 px, scrollbar included, every tree opened to CCaR keeps its full width beside the menu (' + all + ' trees)', all >= 20 && !boxed.length, J(boxed));
    C.chk('UX-1: … and no view scrolls sideways', !side.length, J(side));
    const nav = await p.evaluate(() => { const n = document.getElementById('uiNav'), m = document.getElementById('uiMain').getBoundingClientRect();
      return { beside: n.getBoundingClientRect().right <= m.left + 1, cut: [...n.querySelectorAll('button')].filter(b => b.scrollWidth > b.clientWidth + 1 || b.offsetHeight > 40).map(b => b.textContent) }; });
    C.chk('UX-1: the menu is still beside the view, and no name in it is cut or wrapped', nav.beside && !nav.cut.length, J(nav));
    C.eq('1366 px: no script error', p.errs, []);
    await p.context().close();
  }

  // ================================================================================================= RF-2, UX-4: narrow
  for (const w of [900, 600]) {
    const p = await open(w, 800);
    const g = sel => p.evaluate(s => { const cw = document.documentElement.clientWidth;
      return s.map(x => { const e = document.querySelector(x); if (!e) return null; if (getComputedStyle(e).display === 'none') return 'hidden'; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(cw - r.right)]; }); }, sel);
    const ov = await g(['#uiMain .ovsum h2.title', '#uiMain .ovsum .l3', '#uiMain .ovtitle', '#uiFilters .filtbar']);
    // §65 the "shown" line shows only when something is filtered (the Filter button says it otherwise): hidden here, as nothing is
    // §99 the Summary's table is the Overview's top: its heading, its "shown" line, By fiscal year and the switches
    C.chk('RF-2: at ' + w + ' px the Overview’s table heading, its “shown” line, By fiscal year and the switches keep 8 px off the left edge, as off the right',
      ov.every(x => x && x !== 'hidden' && x[0] >= 8 && x[1] >= 8), J(ov));
    await view(p, 'om');
    const su = await g(['main.sheet', '#uiFilters .filtbar']);
    C.chk('UX-4: at ' + w + ' px a sheet and the switches keep 8 px off both edges', su.every(x => x && x[0] >= 8 && x[1] >= 8), J(su));
    C.eq('at ' + w + ' px nothing scrolls sideways', await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0);
    await p.context().close();
  }

  // ================================================================================================= print, and RF-1
  {
    const p = await open(1366, 768);
    await p.click('#uiMain [data-act=ovfy][data-fy=all]'); await p.waitForTimeout(300);
    // RF-1: the fixture has a block for the year after the execution year
    const rf = await p.evaluate(() => [...document.querySelectorAll('figure.ovc')].filter(f => f.querySelector('text.ovnone')).map(f => {
      const s = f.querySelector('svg'), vb = s.viewBox.baseVal;
      return { k: f.getAttribute('data-bk'), words: [...f.querySelectorAll('text.ovnone')].map(t => t.textContent),
        inside: [...f.querySelectorAll('text.ovnone')].every(t => { const b = t.getBBox(); return b.x >= 0 && b.x + b.width <= vb.width && b.y >= 0 && b.y + b.height <= vb.height; }),
        tall: [...f.querySelectorAll('rect.b')].filter(r => Number(r.getAttribute('height')) > 0).length, goal: !!f.querySelector('polyline.gline') };
    }));
    C.chk('RF-1: a chart with no bar and no goal line says why, inside its picture', rf.length >= 1 && rf.every(x => x.inside && !x.tall && !x.goal
      && x.words.slice(0, 2).join(' ') === 'Nothing obligated or planned in Oct to Sep, and no OSD goal'), J(rf));
    const bare = await p.evaluate(() => [...document.querySelectorAll('figure.ovc')].filter(f => !f.querySelector('text.ovnone')
      && ![...f.querySelectorAll('rect.b')].some(r => Number(r.getAttribute('height')) > 0) && !f.querySelector('polyline.gline')).map(f => f.getAttribute('data-bk')));
    C.eq('RF-1: no chart is an empty plot with no word on it', bare, []);

    await p.click('[data-fkey="fdd:svc"]'); await p.click('#uiFilters input[data-act=svc] >> nth=1'); await p.keyboard.press('Escape'); await p.waitForTimeout(400);     // one switch off: the amber line
    const names = await p.evaluate(() => [...document.querySelectorAll('figure.ovc')].map(f => f.getAttribute('data-bk')));
    await p.emulateMedia({ media: 'print' });
    const pr = await p.evaluate(`(() => { const contrast = ${CONTRAST};
      const vis = e => !!e && getComputedStyle(e).display !== 'none' && e.getClientRects().length > 0;
      const cs = (s, k) => [...document.querySelectorAll(s)].map(e => getComputedStyle(e)[k]);
      const min = a => Math.min(...a.map(contrast));
      return { names: [...document.querySelectorAll('figure.ovc')].map(f => { const b = f.querySelector('.ovopen'); return vis(b) ? b.textContent : null; }),
        nameInk: min(cs('figure.ovc .ovopen', 'color')), under: cs('figure.ovc .ovopen', 'textDecorationLine')[0],
        otherButtons: [...document.querySelectorAll('main.ov button:not(.ovopen)')].filter(vis).length, nOther: document.querySelectorAll('main.ov button:not(.ovopen)').length,
        ts: min(cs('.ovsum table.top tr:not(.total) td:not(.st)', 'color')), nTs: document.querySelectorAll('.ovsum table.top tr:not(.total) td:not(.st)').length, shown: min(cs('.ovsum .l3.filtered', 'color')), nShown: document.querySelectorAll('.ovsum .l3.filtered').length,
        ba: min(cs('.ovsvg rect.ba', 'fill')), bp: min(cs('.ovsvg rect.bp', 'stroke')), ka: min(cs('.ovleg .ka', 'backgroundColor')), kp: min(cs('.ovleg .kp', 'borderTopColor')),
        adjust: ['.ovaps .k', '.ovleg .k', 'figure.ovc .stc', '.ovsum td.st', '.ovsum tr.total td'].map(s => [...new Set(cs(s, 'printColorAdjust').concat(cs(s, 'webkitPrintColorAdjust')))].join('/')) }; })()`);
    C.eq('UX-2: printed, every chart keeps its name (the appropriation and FY)', pr.names, names.map(k => ({ om: 'O&M', ff: 'Full Fund', sp: 'Initial Spares', opn: 'OPN' })[k.split('|')[0]] + ' ' + fy2(k.split('|')[1])));
    C.chk('UX-2: … in dark ink, not underlined as a link, and every other button of the Overview stays off the paper', pr.nameInk >= 7 && pr.under === 'none' && pr.nOther >= 3 && pr.otherButtons === 0, J([pr.nameInk, pr.under, pr.otherButtons, pr.nOther]));
    C.chk('UX-3: printed, the Overview’s table words off a fill (not a status, not the total) clear 4.5:1 on white', pr.nTs >= 8 && pr.ts >= 4.5, pr.nTs + ' cells, ' + pr.ts.toFixed(2) + ':1');
    C.chk('UX-3: printed, the line saying a switch is off clears 4.5:1 on white', pr.nShown === 1 && pr.shown >= 4.5, pr.shown.toFixed(2) + ':1');
    C.chk('UX-3: printed, the actual bar and the plan bar’s outline clear 3:1 on white, and their keys with them', Math.min(pr.ba, pr.bp, pr.ka, pr.kp) >= 3, J([pr.ba, pr.bp, pr.ka, pr.kp].map(x => x.toFixed(2))));
    C.chk('UX-3: printed, the colour keys and the status fills are kept (print-color-adjust: exact)', pr.adjust.every(a => a === 'exact'), J(pr.adjust));
    await p.emulateMedia({ media: null });
    const scr = await p.evaluate(() => ({ ts: getComputedStyle(document.querySelector('.ovsum .l3.filtered')).color, ba: getComputedStyle(document.querySelector('.ovsvg rect.ba')).fill,
      hidden: getComputedStyle(document.querySelector('main.ov .seg button')).display }));
    C.eq('on screen nothing changed: the table’s “shown” line, the actual bar and the FY buttons are as before', scr, { ts: 'rgb(138, 58, 0)', ba: 'url("#uiSpotGrad") rgb(29, 78, 216)', hidden: 'block' });     // §25: ORBIT's Harbor muted ink; §123 (Brad, 23 Dec 2026, "Go on 226"): the bar is Spotlight's royal-blue shading
    C.eq('print: no script error', p.errs, []);
    await p.context().close();
  }
  // ------------------------------------------------------------ the Award calendar's month headings stay in view (Brad, 13 Nov 2026)
  // "Also need the header to stay static as we scroll." Wide, the page scrolls and the headings stay under the top bar;
  // narrow, the table scrolls in its card and they stay at the card's top. Read after scrolling far into the list.
  for (const [w, h] of [[1920, 900], [1366, 768], [1000, 800]]) {
    const p = await open(w, h);
    await go(p, 'cal'); await p.waitForSelector('.calt');
    const m = await p.evaluate(async () => {
      const tw = document.querySelector('.calcard .tw'), wide = innerWidth > 1100;
      if (wide) window.scrollTo(0, 1500); else { tw.scrollIntoView(); tw.scrollTop = 1500; }
      await new Promise(r => setTimeout(r, 200));
      const hd = document.querySelector('.calt thead th:nth-child(3)').getBoundingClientRect(), bar = document.querySelector('header.top').getBoundingClientRect().bottom;
      const below = [...document.querySelectorAll('.calt tbody tr')].find(r => r.getBoundingClientRect().top >= hd.bottom - 1);
      return { wide, scrolled: wide ? scrollY : tw.scrollTop, top: Math.round(hd.top), want: Math.round(wide ? bar : tw.getBoundingClientRect().top), shown: hd.bottom < innerHeight, rowBelow: !!below,
        firstRowGone: document.querySelector('.calt tbody tr').getBoundingClientRect().bottom < hd.top };
    });
    C.chk('at ' + w + ' px, scrolled far into the calendar, the month headings are still in view, ' + (m.wide ? 'under the top bar' : 'at the top of the card'),
      m.scrolled >= 1000 && m.firstRowGone && m.shown && m.rowBelow && Math.abs(m.top - m.want) <= 2, J(m));
    C.eq('calendar at ' + w + ' px: no script error', p.errs, []);
    await p.context().close();
  }
  // ------------------------------------------------------------ the Not Allocated lists line up (Brad, 16 Nov 2026)
  // "After the month, it's hit or miss on how far out it will be spaced." The month is one fixed column in every block's
  // list, whatever the length of its lines: read on every view that draws the lists, where a block with one short line
  // sits under blocks with long ones.
  {
    const p = await open(1600, 900), seen = [];
    await p.fill('#uiAsOf', '2026-10'); await p.dispatchEvent('#uiAsOf', 'change'); await p.waitForTimeout(300);     // a month the fixture has Not Allocated money after
    for (const v of ['slides', 'pmos', 'om', 'ff', 'sp', 'opn']) {
      await go(p, v); await p.waitForTimeout(200);
      seen.push(...await p.evaluate(() => [...document.querySelectorAll('#uiMain table.nalines')].map(t => { const th = t.querySelector('th'), td = t.querySelector('td');
        return th && td ? [Math.round(th.getBoundingClientRect().width), Math.round(td.getBoundingClientRect().left - t.getBoundingClientRect().left), td.textContent.length] : null; }).filter(Boolean)));
    }
    const widths = [...new Set(seen.map(s => s[0]))], lefts = [...new Set(seen.map(s => s[1]))];
    C.chk('the fixture has Not Allocated lists with short lines and long ones', seen.length >= 6 && seen.some(s => s[2] < 60) && seen.some(s => s[2] > 200), J([seen.length, seen.map(s => s[2]).slice(0, 12)]));
    C.chk('every Not Allocated list has the same month column, so its text starts at the same place', widths.length === 1 && lefts.length === 1 && widths[0] < 120, J({ widths, lefts }));
    // a break above Monthly Totals (Brad, 16 Nov 2026), on every block of an appropriation view and of a PMO's tab
    const gaps = [];
    for (const v of ['om', 'sp', 'pmos']) {
      await go(p, v); await p.waitForTimeout(200);
      gaps.push(...await p.evaluate(() => [...document.querySelectorAll('#uiMain table.blk')].map(t => { const first = t.querySelector('tr.band'), prev = first && first.previousElementSibling;
        return first ? [first.querySelector('th').textContent, parseFloat(getComputedStyle(first.querySelector('th')).borderTopWidth), Math.round(first.getBoundingClientRect().top - (prev ? prev.getBoundingClientRect().bottom : 0)) >= 0,
          parseFloat(getComputedStyle(first.nextElementSibling.querySelector('th')).borderTopWidth)] : null; }).filter(Boolean)));
    }
    C.chk('every block has a break of about 10 px above Monthly Totals, and none between the rows of the totals', gaps.length >= 6 && gaps.every(g => g[0] === 'Monthly Totals' && g[1] >= 8 && g[1] <= 14 && g[3] <= 2), J(gaps.slice(0, 4)));
    C.eq('Not Allocated lists: no script error', p.errs, []);
    await p.context().close();
  }
} catch (e) {
  C.chk('the run stopped before the end: ' + String((e && e.stack) || e).split('\n').slice(0, 3).join(' | '), false);
} finally {
  if (browser) await browser.close().catch(() => {});
  tmp.rm();
}
C.done();
