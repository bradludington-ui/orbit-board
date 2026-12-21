// §108 EVERY TITLE ON ONE LINE, EVERY PICTURE THE SAME SIZE (Brad, 18 Dec 2026: "In the spend plans, let's make sure that
// the record titles can be viewed on one line each without wrapping"; option A, "but let's find a way to make all the charts
// the same size. I can't have them varying so let's find a way to maximize the line but have it fit in a slide deck.
// Possibly shrink the font a little for extra long titles"; "For now let's do ..."). In Chromium, on the invented plan
// make_fixture.py writes, with two of Air Vehicle's titles made long: one of about 90 characters, one of 155.
//   Pictures (every appropriation block and every PMO block):
//     G  every picture has one grid: the title column 542 units, every figure column 78, the same scale, the table at the
//        region's top;
//     R  a requirement title is one line: a short one at full size and whole; the 90-character one whole, a half pixel
//        smaller at a time and never under four fifths of the size; the 155-character one at its smallest, cut with "…"
//        inside its column, the rest of it the title's own start; the band's labels whole;
//     D  the drawn PNG is 2000 wide, as every picture is.
//   Screen (1440 and 1366 wide; 390 for a phone):
//     L  every record title (a tree's second level) is one line, held to 30em (Brad, 19 Dec 2026: "On the dashboard, the
//        line is too long. Reduce by 25%"): one that fits is whole, a longer one ends in "…" and says itself on hover; the
//        PMO above and the plan events below wrap as before (CONTRACT §108, UX-1);
//     W  a page's trees are one width;
//     P  scrolled sideways, a tree keeps its title column in place, and the page itself never scrolls sideways;
//     F  on a phone the title column is narrow and wraps, as before (§38).
//
//   node apex/test/one-line.test.mjs                  the page assembled from the sources
//   ONELINE_HTML=<a built apex.html> node …           the same checks on that page (how each check was shown to fail)
process.env.TZ = 'America/New_York';
import { chromium } from 'playwright-core';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CHROME } from '../../tools/chrome.mjs';
import { pageHtml, scratchDir, checks } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const C = checks('one-line');
const J = x => JSON.stringify(x);
const tmp = scratchDir('apex-oneline-');
const LONG = 'Integrated Depot Repair and Overhaul Support for Propulsion Line Replaceable Units, Phase 2';   // 90 characters
const TOOLONG = 'Consolidated Sustainment Engineering, Depot Activation, Field Service Representative and Technical Data Support for the Whole Fleet, Increments 1 through 4';
const FPMO = 14.5;   // a requirement title's size in a picture, in its own units (PIC_T.fPmo), written here, not asked
const LEAST = 12;    // the smallest it is drawn: half a pixel at a time from 14.5, never under four fifths (11.6), stops at 12

function py(args) {
  const r = spawnSync('python3', ['-I', ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error('python3 ' + args[0] + ' failed: ' + r.stderr.slice(-800));
  return r.stdout;
}

let browser = null;
try {
  C.chk('the two long titles are as long as they say', Math.abs([...LONG].length - 90) <= 2 && [...TOOLONG].length >= 150, [...LONG].length + ' ' + [...TOOLONG].length);
  const FX = join(tmp.dir, 'fx'); mkdirSync(FX);
  py([join(HERE, 'fixture', 'make_fixture.py'), '--out', FX]);
  const BAE = join(tmp.dir, 'Report__BAE_ALL_Services_USAF_and_DoN_2026-01-31_120000.xlsx');
  writeFileSync(BAE, readFileSync(join(FX, 'bae.xlsx')));
  const PAGE = join(tmp.dir, 'apex.html');
  writeFileSync(PAGE, process.env.ONELINE_HTML ? readFileSync(resolve(process.env.ONELINE_HTML), 'utf8') : pageHtml());
  browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });

  // a page on the invented plan, with two of Air Vehicle's O&M titles made long; how many lines each changed
  async function open(ctxOpt) {
    const cx = await browser.newContext(ctxOpt);
    await cx.clock.setFixedTime(new Date('2026-12-05T15:00:00.000Z'));
    const p = await cx.newPage(), errs = [];
    p.on('pageerror', e => errs.push(String(e)));
    await p.goto(pathToFileURL(PAGE).href);
    await p.waitForSelector('#uiMain');
    await p.setInputFiles('#uiFile', [join(FX, 'pull-all.xlsx'), BAE]);
    await p.waitForFunction(() => window.SP && SP.state && SP.state.pulls && Object.keys(SP.state.pulls.current || {}).length > 0, null, { timeout: 60000 });
    await p.waitForTimeout(300);
    const was = await p.evaluate(([a, b]) => {
      const it = SP.RAW_HEADERS.indexOf('Title'), rows = SP.state.pulls.current.om.rows, n = [0, 0];
      for (const r of rows) { if (r.c[it] === 'Marrow Depot Labor') { r.c[it] = a; n[0]++; } else if (r.c[it] === 'Brimlow Bench Support') { r.c[it] = b; n[1]++; } }
      ui_invalidate(); ui_render();
      return n;
    }, [LONG, TOOLONG]);
    return { cx, p, errs, was };
  }
  const go = async (p, v) => {
    await p.evaluate(v => { const nb = document.getElementById('uiNavBtn'); if (nb && !nb.hidden && nb.getAttribute('aria-expanded') === 'false') nb.click(); document.querySelector('#uiNav [data-v="' + v + '"]').click(); }, v);
    await p.waitForTimeout(350);
  };

  // ---- the pictures -------------------------------------------------------------------------------------------------
  {
    const { cx, p, errs, was } = await open({ viewport: { width: 1440, height: 900 } });
    C.chk('two of Air Vehicle’s O&M titles were made long', was[0] > 0 && was[1] > 0, J(was));
    await go(p, 'slides');
    const A = await p.evaluate(() => { const M = ui_model(), ctx = document.createElement('canvas').getContext('2d');
      return ui.reg.blocks.map(b => { const L = pic_layout(ctx, b, M, {}); return { k: b.apLabel + ' ' + b.fy, w: L.widths.map(x => Math.round(x * 100) / 100), s: L.scale, oy: L.oy, ry: L.region.y }; }); });
    await go(p, 'pmos');
    // every PMO's blocks: the picker walked through each PMO in turn
    const P = await p.evaluate(async () => {
      const out = [], sel = document.querySelector('#uiMain select[data-act=pmo]');
      const n = sel ? sel.options.length : 1;
      for (let i = 0; i < n; i++) {
        if (sel) { const s = document.querySelector('#uiMain select[data-act=pmo]'); s.value = s.options[i].value; s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r => setTimeout(r, 120)); }
        const M = ui_model(), ctx = document.createElement('canvas').getContext('2d');
        for (const { pmo, block } of ui.reg.pblocks) {
          const L = pic_layout(ctx, block, M, { pmo });
          const rows = L.rows.filter(r => r.kind === 'pmo').map(r => { const c = r.cells[0]; ctx.font = c.font; return { t: c.t, lines: c.lines, font: c.font, w: ctx.measureText(c.t).width, h: r.h }; });
          const bands = L.rows.filter(r => r.kind !== 'pmo' && r.kind !== 'head' && r.kind !== 'spacer').map(r => r.cells[0].t);
          out.push({ k: (pmo.code || pmo.label) + ' ' + block.apLabel + ' ' + block.fy, w: L.widths.map(x => Math.round(x * 100) / 100), s: L.scale, oy: L.oy, ry: L.region.y, rows, bands, padX: 7 });
        }
      }
      return out;
    });
    const all = A.concat(P);
    C.chk('G there are pictures to hold: every appropriation block and many PMO blocks', A.length >= 4 && P.length >= 10, A.length + ' + ' + P.length);
    const gridBad = all.filter(x => x.w[0] !== 542 || x.w.slice(1).some(v => v !== 78)).map(x => x.k + ' ' + J(x.w));
    C.chk('G every picture’s title column is 542 units and every figure column 78', !gridBad.length, gridBad.slice(0, 4).join(' | '));
    const sc = [...new Set(all.map(x => x.s.toFixed(6)))];
    C.chk('G every picture has the same scale', sc.length === 1, J(sc));
    const topBad = all.filter(x => Math.abs(x.oy - x.ry) > 1e-9).map(x => x.k);
    C.chk('G every table starts at its region’s top', !topBad.length, topBad.join(', '));
    const rows = P.flatMap(x => x.rows.map(r => Object.assign({ k: x.k }, r)));
    const px = f => +(/(\d+(?:\.\d+)?)px/.exec(f) || [])[1];
    const multi = rows.filter(r => r.lines.length !== 1 || r.lines[0] !== r.t || r.h !== 22);
    C.chk('R every requirement title in every picture is one line, its row one height (' + rows.length + ' titles)', rows.length >= 30 && !multi.length, J(multi.slice(0, 3)));
    const over = rows.filter(r => r.w > 542 - 14 + 1e-6);
    C.chk('R every title fits inside its column', !over.length, J(over.slice(0, 3).map(r => [r.k, r.t, r.w])));
    const shortR = rows.filter(r => r.t !== LONG && !r.t.startsWith(TOOLONG.slice(0, 20)));
    const shortBad = shortR.filter(r => px(r.font) !== FPMO || /…$/.test(r.t));
    C.chk('R a title that fits is drawn whole at full size', shortR.length > 20 && !shortBad.length, J(shortBad.slice(0, 3)));
    const lg = rows.filter(r => r.t === LONG);
    C.chk('R the 90-character title is whole, one line, smaller than full size and at least four fifths of it', lg.length >= 1 && lg.every(r => px(r.font) < FPMO && px(r.font) >= FPMO * 0.8 - 1e-9 && r.lines.length === 1),
      J(lg.map(r => [r.k, r.font])));
    const tl = rows.filter(r => r.t.startsWith(TOOLONG.slice(0, 20)));
    C.chk('R the 155-character title is at its smallest (12, the last half-pixel step not under four fifths of 14.5), ends in “…”, and is the title’s own start', tl.length >= 1
      && tl.every(r => px(r.font) === LEAST && /…$/.test(r.t) && TOOLONG.startsWith(r.t.slice(0, -1).trimEnd()) && r.t.length > 60), J(tl.map(r => [r.k, r.font, r.t])));
    const bandCut = P.flatMap(x => x.bands).filter(t => /…$/.test(t));
    C.chk('R the band’s labels are whole', P.every(x => x.bands.length >= 4) && !bandCut.length, J(bandCut));
    // the PNG itself: drawn for the PMO block holding the long titles
    const png = await p.evaluate(async () => {
      const sel = document.querySelector('#uiMain select[data-act=pmo]'), o = sel && [...sel.options].find(x => /\(AV\)/.test(x.textContent));
      if (o) { sel.value = o.value; sel.dispatchEvent(new Event('change', { bubbles: true })); await new Promise(r => setTimeout(r, 150)); }
      const i = ui.reg.pblocks.findIndex(x => /\(AV\)/.test(x.pmo.label) && x.block.apLabel === 'O&M');
      if (i < 0) return null;
      const M = ui_model(), c = SP.blockCanvas(ui.reg.pblocks[i].block, M, { pmo: ui.reg.pblocks[i].pmo });
      return [c.width, c.height];
    });
    C.chk('D the picture holding the long titles is drawn 2000 wide', png && png[0] === 2000 && png[1] > 0, J(png));
    C.eq('no script error on the picture pages', errs, []);
    await cx.close();
  }

  // ---- the screen ---------------------------------------------------------------------------------------------------
  const SCREEN = () => {
    const tws = [...document.querySelectorAll('#uiMain .tw.treew')];
    const labs = [...document.querySelectorAll('#uiMain table.tree tbody th.lab.lv2')].filter(th => th.offsetParent);
    // the lines a title's words take: the tops of its text's boxes, a new line where one starts 6 px or more below the last
    const line = th => { const el = th.querySelector('.leaf,.tg') || th, w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), tops = [];
      for (let t = w.nextNode(); t; t = w.nextNode()) { if (t.parentElement.closest('.arr')) continue; const r = document.createRange(); r.selectNodeContents(t); for (const q of r.getClientRects()) if (q.width > 0) tops.push(q.top); }
      tops.sort((x, y) => x - y); let n = tops.length ? 1 : 0; for (let i = 1; i < tops.length; i++) if (tops[i] - tops[i - 1] >= 6) n++; return n; };
    return {
      n: labs.length,
      lines: labs.map(th => [th.textContent.replace(/\s+/g, ' ').trim(), line(th)]).filter(x => x[1] !== 1),
      clip: labs.filter(th => th.scrollWidth > th.clientWidth + 1).map(th => th.textContent.trim()).slice(0, 3),
      // each title's own span: cut (its words wider than it), its width, its hover, its words, the 30em it may take
      spans: labs.map(th => th.querySelector('span.rtitle')).filter(Boolean).map(x => ({ t: x.textContent, cut: x.scrollWidth > x.clientWidth + 1, w: x.getBoundingClientRect().width, full: x.scrollWidth,
        hover: x.getAttribute('title'), em: 30 * parseFloat(getComputedStyle(x).fontSize), end: getComputedStyle(x).textOverflow })),
      widths: tws.map(t => t.querySelector('table').offsetWidth),
      page: [document.documentElement.scrollWidth, document.documentElement.clientWidth],
    };
  };
  for (const w of [1440, 1366]) {
    const { cx, p, errs } = await open({ viewport: { width: w, height: 900 } });
    for (const v of ['om', 'pmos']) {
      await go(p, v);
      const s = await p.evaluate(SCREEN);
      const hasLong = await p.evaluate(L => [...document.querySelectorAll('#uiMain table.tree th.lab')].some(th => th.textContent.includes(L)), LONG);
      C.chk('L ' + w + ' ' + v + ': every record title in the trees is one line, none spilling out of its cell (' + s.n + ' titles, the long ones among them)', s.n >= 10 && hasLong && !s.lines.length && !s.clip.length, J([s.lines.slice(0, 3), s.clip]));
      // Brad, 19 Dec 2026: "On the dashboard, the line is too long. Reduce by 25%"; a longer title "End in …"
      const sp = s.spans, cutL = sp.filter(x => x.cut), whole = sp.filter(x => !x.cut);
      C.chk('L ' + w + ' ' + v + ': every record title is held to 30em (about 68 characters); the long ones are cut there with “…” and say the whole title on hover',
        sp.length === s.n && sp.every(x => x.w <= x.em + 1) && cutL.length >= 2 && cutL.every(x => x.end === 'ellipsis' && x.hover === x.t && Math.abs(x.w - x.em) <= 1)
        && cutL.some(x => x.t === LONG) && cutL.some(x => x.t === TOOLONG), J(cutL.map(x => [x.t.slice(0, 20), x.w, x.em, x.hover && x.hover.slice(0, 20)])));
      C.chk('L ' + w + ' ' + v + ': a title that fits is whole, with no hover of its own', whole.length >= 10 && whole.every(x => x.hover === null && x.t !== LONG && x.t !== TOOLONG), J(whole.filter(x => x.hover !== null).slice(0, 3)));
      const lg = cutL.filter(x => x.t === LONG);
      C.chk('L ' + w + ' ' + v + ': the 90-character title takes about a quarter less room than it would whole (20% to 32% less)',
        lg.length >= 1 && lg.every(x => x.w / x.full >= 0.68 && x.w / x.full <= 0.8), J(lg.map(x => [x.w, x.full, +(1 - x.w / x.full).toFixed(3)])));
      C.chk('W ' + w + ' ' + v + ': the page’s trees are one width', s.widths.length >= 2 && new Set(s.widths).size === 1, J(s.widths));
      C.chk('P ' + w + ' ' + v + ': the page does not scroll sideways', s.page[0] <= s.page[1], J(s.page));
    }
    // pinned: the O&M page's first tree, scrolled sideways inside its box
    await go(p, 'om');
    const pin = await p.evaluate(L => {
      const tw = [...document.querySelectorAll('#uiMain .tw.treew')].find(t => t.querySelector('th.lab') && [...t.querySelectorAll('th.lab')].some(th => th.textContent.includes(L)));
      if (!tw) return null;
      const th = [...tw.querySelectorAll('tbody th.lab')].find(x => x.textContent.includes(L)), td = th.parentElement.querySelector('td');
      const head = tw.querySelector('thead th.lab');
      tw.scrollIntoView({ block: 'start' });
      const b0 = tw.getBoundingClientRect().left, l0 = th.getBoundingClientRect().left, d0 = td.getBoundingClientRect().left, h0 = head.getBoundingClientRect().left;
      const room = tw.scrollWidth - tw.clientWidth;
      let r0 = 0;
      tw.scrollLeft = room; r0 = tw.scrollLeft;
      const r = { box: tw.classList.contains('box'), room, moved: r0, b0, l0, l1: th.getBoundingClientRect().left, d0, d1: td.getBoundingClientRect().left, h0, h1: head.getBoundingClientRect().left,
        bg: getComputedStyle(th).backgroundColor, at: document.elementFromPoint(th.getBoundingClientRect().left + 20, th.getBoundingClientRect().top + 8) };
      r.at = r.at ? (th.contains(r.at) ? 'title' : r.at.tagName) : null;
      tw.scrollLeft = 0;
      return r;
    }, LONG);
    C.chk('P ' + w + ': a tree wider than its box scrolls inside it, and its title column (and its heading) stays put while the figures move under it',
      pin && pin.box && pin.room >= 50 && Math.abs(pin.l1 - pin.l0) <= 1.5 && Math.abs(pin.h1 - pin.h0) <= 1.5 && pin.d0 - pin.d1 >= pin.moved - 1 && pin.moved >= 50 && pin.at === 'title' && pin.bg !== 'rgba(0, 0, 0, 0)', J(pin));
    C.eq('no script error at ' + w, errs, []);
    await cx.close();
  }
  {
    const { cx, p, errs } = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await go(p, 'om');
    const ph = await p.evaluate(L => {
      const th = [...document.querySelectorAll('#uiMain table.tree tbody th.lab')].find(x => x.textContent.includes(L));
      if (!th) return null;
      const cs = getComputedStyle(th);
      return { ws: cs.whiteSpace, w: th.getBoundingClientRect().width, h: th.getBoundingClientRect().height, rowH: Math.min(...[...document.querySelectorAll('#uiMain table.tree tbody th.lab')].filter(x => x.offsetParent).map(x => x.getBoundingClientRect().height)),
        page: [document.documentElement.scrollWidth, document.documentElement.clientWidth] };
    }, LONG);
    C.chk('F 390: on a phone the title column is narrow and the long title wraps, as before; the page does not scroll sideways',
      ph && ph.ws === 'normal' && ph.w <= 390 * 0.6 && ph.h > ph.rowH && ph.page[0] <= ph.page[1], J(ph));
    C.eq('no script error at 390', errs, []);
    await cx.close();
  }
} catch (e) {
  C.chk('the test ran to its end', false, String(e && e.stack || e));
} finally {
  if (browser) await browser.close();
  tmp.rm();
}
C.done();
