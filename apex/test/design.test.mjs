// §82 THE LOOK IS PROFESSIONAL, AND HELD (Brad, 5 Dec 2026: "We need to add a firm rule for APEX design. It must always look
// professional and not as if it was thrown together over night. All buttons and filters and images should be professional").
//
// Every view, opened in Chromium on a plan of invented data (the fixture make_fixture.py writes, a BAE report beside it, an
// invented UFR tracker), at 1440, 1366, 1024 and 390 px, in the keeper's page and in a view-only copy, and in the states that
// draw more controls (a filter's menu open, Rack & Stack, the unfunded line's editor, Help). On each it measures what the
// browser drew, never what the code meant to draw:
//   K  one look for each kind of control: a button grey, a button that is on navy, a field white; the palette's colours;
//      the token sizes (30, 26 compact, 34 in the meeting modes) and corners (6, 4 compact); the page's font;
//   R  controls side by side in one row are one height;
//   T  every control is a target of at least 24 by 24 px (WCAG 2.5.8); a checkbox is pressed through a label that makes it so;
//   C  no button's words cut off or spilling out, no two controls overlapping, no sideways scroll of the page;
//   W  no "undefined", "NaN", "null" or "[object Object]" on screen, no machine time (2026-12-05T14:03), and "…" never "...";
//   P  no picture stretched or drawn with fewer pixels than the screen shows (a chart or a mark is a vector).
// The desktop widths are held to the sizes; a phone (§72) has its own (at least 36 px, 40 in a bar of pickers) and is held to
// everything else.
//
// §87 (item 181; Brad, 9 Dec 2026: "Go on 181"). Two things this test could not see, and now does:
//   - a page wider than a phone's screen. "No sideways scroll" was the page's width against window.innerWidth, and in a phone's
//     window that number is the width the browser shows zoomed all the way out: it grows with the page (a strip 600 px wide in
//     a 390 px window read 600), so nothing up to four times the screen's width failed. It is now the layout's width
//     (clientWidth), which stays the screen's, and each kind of window opened here is asked to prove it: a strip 2 px wider
//     than the window is laid over the page and must be reported, to the pixel;
//   - the top line in its long form. The plan is imported in one go, so its "Data uploaded" line is the short one. Where the
//     pulls came in on different days the line names the oldest too, and as one line that was 7 to 39 px past a 390 px screen,
//     on every view, on every day but the day of an import ("today" is four letters shorter than "yesterday"). Each width is
//     measured again with it, in the keeper's page and in a copy made from it, with the clock held as the days go by.
//
//   node apex/test/design.test.mjs                the page assembled from the sources (as build.mjs writes it)
//   DESIGN_HTML=<a built apex.html> node …         the same checks on that page (how each check was shown to fail)
//   DESIGN_SHOTS=<folder> node …                   also photographs every state it measures, one PNG each (the photographs §82
//                                                  asks for before a change to the screen is called done)
//   DESIGN_OUT=<file.json> node …                  also writes every finding, with how many states showed it and the first
process.env.TZ = 'America/New_York';
import { chromium } from 'playwright-core';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, appendFileSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CHROME } from '../../tools/chrome.mjs';
import { pageHtml, scratchDir, checks } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const C = checks('design');
const J = x => JSON.stringify(x);
const tmp = scratchDir('apex-design-');

// The named exceptions (CONTRACT §82), each with its reason: a control matching one is held to what is given here in place
// of the kind's height, weight or text size. A control inside a meeting mode's table (Rack & Stack, SFWG mode) takes that
// table's own text size, as the words around it do.
const EXCEPT = [
  ['.rsmv:not(.rstop), .rsed', { minHeight: '24px' }, 'Rack & Stack’s ▲ ▼ and ✎ beside a line’s rank: icon buttons, at the 24 px floor'],
  ['.rsmv.rstop', { minHeight: '46px' }, 'Rack & Stack’s Top: as tall as the ▲ ▼ stacked beside it'],
  ['.rsrkw .urk', { weight: '700', size: '15px' }, 'Rack & Stack’s rank box: bold and 15 px, read across the room (§68)'],
];

// the measure, run in the page: every finding is [rule, what, where, detail]
const MEASURE = (args) => {
  const { phone, except } = args;
  const out = [];
  const add = (rule, el, detail) => {
    const what = (el.tagName || '').toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
    // a checkbox is named by its label's words, never its value ("on")
    const box = el.tagName === 'INPUT' && /^(checkbox|radio)$/i.test(el.type || '');
    const text = ((el.getAttribute && (el.getAttribute('aria-label') || el.getAttribute('placeholder'))) || (box ? (el.closest('label') || {}).textContent : '') || el.textContent || (box ? '' : el.value) || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    out.push([rule, what + (text ? ' “' + text + '”' : ''), detail]);
  };
  const vis = el => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false;
      if (e.hidden) return false;
    }
    return true;
  };
  // the palette, read from :root as the browser resolves it
  const probe = document.createElement('span'); document.body.appendChild(probe);
  const rgb = v => { probe.style.color = ''; probe.style.color = v; return getComputedStyle(probe).color; };
  const tok = n => rgb('var(' + n + ')');
  const P = {}; ['--sbtn', '--acc', '--onAcc', '--spanel2', '--gold', '--navy2', '--soft', '--wine', '--sedge', '--sline', '--ochre', '--sink', '--smut'].forEach(n => { P[n] = tok(n); });
  const WHITE = rgb('#fff'), BLACK = rgb('#000');
  probe.remove();
  const BTN_BG = new Set([P['--sbtn'], P['--acc'], P['--spanel2'], P['--onAcc'], WHITE]);
  const BTN_EDGE = new Set([P['--sedge'], P['--acc'], P['--sline'], P['--onAcc'], P['--wine'], P['--ochre']]);
  const BTN_INK = new Set([P['--sink'], P['--onAcc'], P['--acc'], P['--smut'], P['--wine']]);
  const FLD_BG = new Set([WHITE, P['--spanel2']]);
  const FLD_EDGE = new Set([P['--sedge'], P['--ochre']]);
  const FLD_INK = new Set([P['--sink'], P['--smut']]);
  const SIZES = new Set(['26px', '30px', '34px']);
  const RADII = new Set(['4px', '6px']);
  const FONTS = new Set(['12px', '13px', '15px']);
  const exceptOf = el => { for (const [sel, o] of except) if (el.matches(sel)) return o; return {}; };
  const meetingType = el => { const t = el.closest('table.rst, table.sft'); return t ? getComputedStyle(t).fontSize : null; };

  const all = [...document.querySelectorAll('button, select, input, textarea, a[href], [role=button]')].filter(vis);
  const isQuiet = (el, s) => el.tagName === 'BUTTON' && (s.backgroundColor === 'rgba(0, 0, 0, 0)' && (parseFloat(s.borderTopWidth) === 0 || s.borderTopColor === 'rgba(0, 0, 0, 0)'));
  const inNav = el => !!el.closest('#uiNav, .navbtn, .skip');
  const boxes = [];
  for (const el of all) {
    const s = getComputedStyle(el), r = el.getBoundingClientRect();
    const tag = el.tagName, type = (el.getAttribute('type') || '').toLowerCase();
    // the page's font on every control
    if (!/^(Calibri|Carlito)/.test(s.fontFamily.replace(/"/g, ''))) add('K', el, 'font ' + s.fontFamily.split(',')[0]);
    if (tag === 'INPUT' && (type === 'checkbox' || type === 'radio')) {
      if (s.accentColor !== P['--acc']) add('K', el, 'a checkbox in the browser’s colour (' + s.accentColor + '), not the navy');
      // the target is the box and the label it is pressed through: together at least 24 by 24
      const lab = el.closest('label') || (el.id && document.querySelector('label[for="' + CSS.escape(el.id) + '"]'));
      if (!lab) add('T', el, 'a checkbox with no label to press');
      else { const lr = lab.getBoundingClientRect(); if (Math.max(lr.width, r.width) < 23.5 || Math.max(lr.height, r.height) < 23.5) add('T', el, 'a checkbox pressed through a label of ' + Math.round(lr.width) + '×' + Math.round(lr.height) + ' px'); }
      continue;
    }
    if (tag === 'INPUT' && (type === 'file' || type === 'hidden')) continue;
    if (tag === 'A' || inNav(el)) {
      if (tag === 'A') continue;                       // a link in words, or the skip link: its own kind
      if (r.height < 24 || r.width < 24) add('T', el, Math.round(r.width) + '×' + Math.round(r.height) + ' px');
      continue;
    }
    if (isQuiet(el, s)) continue;                       // a title, a tree's row, a link-like action: no box, held to nothing here
    const field = tag !== 'BUTTON' || el.classList.contains('fddb');
    boxes.push({ el, r, s, field });
    // T: a target of at least 24 by 24
    if (r.height < 23.5 || r.width < 23.5) add('T', el, Math.round(r.width) + '×' + Math.round(r.height) + ' px');
    // C: a button's words fit inside it
    if (tag === 'BUTTON' && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 2)) add('C', el, 'its words spill out: ' + el.scrollWidth + ' wide in ' + el.clientWidth);
    if (phone) continue;
    // K: the kind's look
    const ex = exceptOf(el), mt = meetingType(el);
    if (ex.minHeight) { if (s.minHeight !== ex.minHeight) add('K', el, 'min-height ' + s.minHeight + ', its exception says ' + ex.minHeight); }
    else if (!SIZES.has(s.minHeight)) add('K', el, 'min-height ' + s.minHeight + ' is not a token size (26, 30, 34 px)');
    if (!RADII.has(s.borderTopLeftRadius)) add('K', el, 'corners ' + s.borderTopLeftRadius);
    if (ex.size) { if (s.fontSize !== ex.size) add('K', el, 'text ' + s.fontSize + ', its exception says ' + ex.size); }
    else if (!FONTS.has(s.fontSize) && s.fontSize !== mt) add('K', el, 'text ' + s.fontSize);
    if (field) {
      if (!FLD_BG.has(s.backgroundColor)) add('K', el, 'a field’s fill ' + s.backgroundColor);
      if (!FLD_EDGE.has(s.borderTopColor)) add('K', el, 'a field’s edge ' + s.borderTopColor);
      if (!FLD_INK.has(s.color)) add('K', el, 'a field’s ink ' + s.color);
      if (s.fontWeight !== (ex.weight || '400')) add('K', el, 'a field in weight ' + s.fontWeight);
    } else {
      if (!BTN_BG.has(s.backgroundColor)) add('K', el, 'a button’s fill ' + s.backgroundColor);
      if (!BTN_EDGE.has(s.borderTopColor)) add('K', el, 'a button’s edge ' + s.borderTopColor);
      if (!BTN_INK.has(s.color)) add('K', el, 'a button’s ink ' + s.color);
      if (s.fontWeight !== (ex.weight || '600')) add('K', el, 'a button in weight ' + s.fontWeight);
      if (parseFloat(s.borderTopWidth) !== 1) add('K', el, 'a ' + s.borderTopWidth + ' edge');
    }
  }
  // R: side by side in one row (one flex or grid row, centres within 3 px) means one height
  // the row is the nearest flex or grid box holding more than this control: a label wrapped round one picker is not a row
  const boxSet = new Set(boxes.map(b => b.el));
  const rowOf = el => { for (let e = el.parentElement; e; e = e.parentElement) { const d = getComputedStyle(e).display;
    if (/flex|grid/.test(d) && [...e.querySelectorAll('button, select, input, textarea')].filter(x => boxSet.has(x)).length > 1) return e; } return null; };
  const groups = new Map();
  for (const b of boxes) {
    if (b.el.closest('table')) continue;                // a table's cells are rows of their own
    const row = rowOf(b.el); if (!row) continue;
    if (!groups.has(row)) groups.set(row, []);
    groups.get(row).push(b);
  }
  for (const [, L] of groups) {
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j], ca = a.r.top + a.r.height / 2, cb = b.r.top + b.r.height / 2;
      if (Math.abs(ca - cb) > 3) continue;
      if (Math.abs(a.r.height - b.r.height) > 1.5) add('R', a.el, Math.round(a.r.height) + ' px beside “' + (b.el.textContent || b.el.value || '').trim().slice(0, 24) + '” at ' + Math.round(b.r.height) + ' px');
    }
  }
  // C: no two controls overlap (a menu open over the page is a menu, not an overlap)
  const flat = boxes.filter(b => !b.el.closest('.fmenu'));
  for (let i = 0; i < flat.length; i++) for (let j = i + 1; j < flat.length; j++) {
    const a = flat[i].r, b = flat[j].r;
    const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (w > 2 && h > 2 && !flat[i].el.contains(flat[j].el) && !flat[j].el.contains(flat[i].el)) add('C', flat[i].el, 'overlaps “' + (flat[j].el.textContent || flat[j].el.value || '').trim().slice(0, 24) + '”');
  }
  // C: the page never scrolls sideways. Against the LAYOUT's width, never window.innerWidth (§87): in a phone's window
  // innerWidth is the page's own width once the page is wider than the screen, so the comparison could not fail there.
  const sw = document.documentElement.scrollWidth, cw = document.documentElement.clientWidth;
  if (sw > cw + 1) out.push(['C', 'the page', 'scrolls sideways: ' + sw + ' px in a ' + cw + ' px window']);
  // W: the words on screen
  const said = [document.body.innerText];
  document.querySelectorAll('[title], [aria-label], [placeholder]').forEach(el => { if (vis(el)) ['title', 'aria-label', 'placeholder'].forEach(a => { const v = el.getAttribute(a); if (v) said.push(v); }); });
  const words = said.join('\n');
  for (const [re, name] of [[/\bundefined\b/, 'undefined'], [/\bNaN\b/, 'NaN'], [/\bnull\b/, 'null'], [/\[object Object\]/, '[object Object]'],
    [/\b\d{4}-\d\d-\d\dT\d\d:\d\d/, 'a machine time'], [/\.\.\./, 'three dots, not …']]) {
    const m = re.exec(words);
    if (m) out.push(['W', name, '“' + words.slice(Math.max(0, m.index - 30), m.index + 30).replace(/\s+/g, ' ') + '”']);
  }
  // P: pictures drawn properly
  const dpr = 2;                                        // held to a 2× screen: a picture shown sharp there is sharp anywhere
  for (const img of document.querySelectorAll('img')) {
    if (!vis(img)) continue;
    const r = img.getBoundingClientRect(), s = getComputedStyle(img);
    if (!img.complete || !img.naturalWidth) { add('P', img, 'a picture that did not load'); continue; }
    const fit = s.objectFit;
    const boxA = r.width / r.height, natA = img.naturalWidth / img.naturalHeight;
    if ((fit === 'fill' || !fit) && Math.abs(boxA - natA) / natA > 0.02) add('P', img, 'stretched: drawn ' + boxA.toFixed(2) + ' wide to its ' + natA.toFixed(2));
    const shown = fit === 'contain' ? Math.min(r.width, r.height * natA) : r.width;
    if (img.naturalWidth < shown * dpr - 1) add('P', img, img.naturalWidth + ' px wide shown at ' + Math.round(shown) + ' px: soft on a 2× screen');
  }
  for (const svg of document.querySelectorAll('svg')) {
    if (!vis(svg) || svg.closest('svg') !== svg) continue;
    if (!svg.getAttribute('viewBox')) { add('P', svg, 'a drawing with no viewBox'); continue; }
    if ((svg.getAttribute('preserveAspectRatio') || '').startsWith('none')) {
      const vb = svg.getAttribute('viewBox').trim().split(/[\s,]+/).map(Number), r = svg.getBoundingClientRect();
      if (Math.abs(r.width / r.height - vb[2] / vb[3]) / (vb[2] / vb[3]) > 0.02) add('P', svg, 'stretched: preserveAspectRatio none');
    }
  }
  for (const cv of document.querySelectorAll('canvas')) {
    if (!vis(cv)) continue;
    const r = cv.getBoundingClientRect();
    if (cv.width < r.width * dpr - 1) add('P', cv, cv.width + ' px drawn shown at ' + Math.round(r.width) + ' px');
  }
  return out;
};

function py(args) {
  const r = spawnSync('python3', ['-I', ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error('python3 ' + args[0] + ' failed: ' + r.stderr.slice(-800));
  return r.stdout;
}

let browser = null;
const found = [];                                        // every finding, with where it was seen
const seen = new Map();                                  // one line per rule + control + detail, with the states it was seen in
const note = (state, list) => {
  for (const [rule, what, detail] of list) {
    const k = rule + ' | ' + what + ' | ' + detail;
    if (!seen.has(k)) { seen.set(k, []); found.push(k); }
    seen.get(k).push(state);
  }
};
let states = 0, rankSeen = 0;
try {
  const FX = join(tmp.dir, 'fx'); mkdirSync(FX);
  py([join(HERE, 'fixture', 'make_fixture.py'), '--out', FX]);
  const BAE = join(tmp.dir, 'Report__BAE_ALL_Services_USAF_and_DoN_2026-01-31_120000.xlsx');
  writeFileSync(BAE, readFileSync(join(FX, 'bae.xlsx')));
  const PAGE = join(tmp.dir, 'apex.html');
  writeFileSync(PAGE, process.env.DESIGN_HTML ? readFileSync(resolve(process.env.DESIGN_HTML), 'utf8') : pageHtml());
  browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });

  // the keeper's page with a plan in it, and an invented UFR tracker naming some of its CCaRs
  // `at`: the day this window's clock is held on (the top line counts days from the imports to today); none, the day it is
  const open = async (width, file, phone, at) => {
    const cx = await browser.newContext(phone ? { viewport: { width, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } : { viewport: { width, height: 900 } });
    if (at) await cx.clock.setFixedTime(new Date(at));
    const p = await cx.newPage(), errs = [];
    p.on('pageerror', e => errs.push(String(e)));
    await p.goto(pathToFileURL(file).href);
    await p.waitForSelector('#uiMain');
    return { p, errs, cx };
  };
  const seed = async p => {
    await p.setInputFiles('#uiFile', [join(FX, 'pull-all.xlsx'), BAE]);
    await p.waitForFunction(() => window.SP && SP.state && SP.state.pulls && SP.state.pulls.current && Object.keys(SP.state.pulls.current).length > 0, null, { timeout: 60000 });
    await p.waitForTimeout(300);
    await p.evaluate(() => {
      const H = SP.RAW_HEADERS, rows = Object.values(SP.state.pulls.current).flatMap(x => x.rows || []);
      const fy = Math.max(...rows.map(r => +r.c[H.indexOf('FY')]).filter(x => x > 2000));
      const om = (SP.state.pulls.current.om || { rows: [] }).rows;
      const ccars = [...new Set(om.map(r => r.c[H.indexOf('CCaR No')]).filter(Boolean))].slice(0, 4);
      const line = (rank, title, pmo, ccar, c) => ({ ap: 'om', fy, sheet: 'O&M', row: 10 + rank, rank: String(rank), title, pmo, ccar, cents: c.concat([0]),
        total: c.reduce((a, b) => a + b, 0), status: 'Unfunded', exec: rank % 2 ? 'Yes' : 'No', sfcb: rank === 1 ? 'Approved' : '' });
      const lines = ccars.map((cc, i) => line(i + 1, 'Invented requirement ' + (i + 1), 'AV', cc, [4e7 + i * 1e7, 1e7, 0, 2e7 - i * 5e6, 0, 5e6]));
      lines.push(line(lines.length + 1, 'A new unfunded thing', 'PP', 'TS9999', [7e7, 0, 0, 0, 0, 0]));
      SP.setUfr({ ok: true, fy, name: 'UFR FY' + fy + '.xlsx', unit: 1000, tabs: [], notes: [], ignored: [], lines }, '2026-11-14T15:00:00.000Z');
    });
    await p.waitForTimeout(200);
  };
  const measure = async (p, state, phone) => {
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(40);
    const list = await p.evaluate(MEASURE, { phone, except: EXCEPT.map(e => [e[0], e[1]]) });
    note(state, list); states++;
    // §120 DESIGN_STYLES=<file>: a fingerprint of every element's computed style in this state (and of its ::before, ::after and
    // ::first-letter), one line a state, so two builds can be shown to paint the same. Records only; it checks nothing.
    if (process.env.DESIGN_STYLES) {
      const fp = await p.evaluate(() => {
        const h = s => { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return (x >>> 0).toString(36); };
        // a custom property (--topH, --theadH, Rack & Stack's --rs…) is the page's own measure of itself, set as it draws and
        // read by real properties, which are compared: left out, so a run's timing is not read as a change of style
        const all = cs => { let t = ''; for (let i = 0; i < cs.length; i++) if (!cs[i].startsWith('--')) t += cs[i] + ':' + cs.getPropertyValue(cs[i]) + ';'; return t; };
        const path = el => { const a = []; for (let e = el; e && e !== document.documentElement; e = e.parentElement) { let i = 1; for (let s = e.previousElementSibling; s; s = s.previousElementSibling) i++; a.push(e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + ':' + i); } return a.reverse().join('>'); };
        const out = {};
        for (const el of document.querySelectorAll('body, body *')) {
          const r = el.getBoundingClientRect();
          // s: every computed property, and the ::before, ::after and ::first-letter parts'; r: its place and size; t: its own words
          const own = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.nodeValue).join('');
          out[path(el)] = { s: h(all(getComputedStyle(el)) + ['::before', '::after', '::first-letter'].map(ps => all(getComputedStyle(el, ps))).join('|')),
            r: [r.x, r.y, r.width, r.height].map(v => Math.round(v * 10) / 10).join(','), t: h(own) };
        }
        return out;
      });
      appendFileSync(process.env.DESIGN_STYLES, JSON.stringify({ state, fp }) + '\n');
    }
    if (process.env.DESIGN_SHOTS) {
      mkdirSync(process.env.DESIGN_SHOTS, { recursive: true });
      await p.screenshot({ path: join(process.env.DESIGN_SHOTS, String(states).padStart(3, '0') + ' ' + state.replace(/[^\w&,-]+/g, ' ').trim() + '.png'), fullPage: false });
    }
    await rankBoxes(p, state);
  };
  // §124 (Brad, 22 Dec 2026: "The unfunded ranking is partially cutoff by the arrows to move it up and down") a rank box is a
  // number field, and the browser draws its own up/down arrows inside it. They are not an element, so MEASURE cannot see
  // what they cover. Here every rank box on screen with the longest number, and the first, is hovered (the arrows show on a
  // hover), photographed and read back pixel by pixel: inside its edge, everywhere but where its number is written, the box
  // is its own ground; and the number fits in the room between its paddings. After the photographs, so they are not hovered.
  const rankBoxes = async (p, state) => {
    const ids = await p.evaluate(() => {
      const v = [...document.querySelectorAll('input.urk')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && e.value !== ''; });
      if (!v.length) return [];
      const long = v.reduce((a, e) => (e.value.length > a.value.length ? e : a), v[0]);
      return [...new Set([v[0], long])].map((e, i) => (e.setAttribute('data-rkchk', String(i)), String(i)));
    });
    for (const id of ids) {
      const el = p.locator('input.urk[data-rkchk="' + id + '"]');
      await el.scrollIntoViewIfNeeded(); await el.hover(); await p.waitForTimeout(60);
      const png = (await el.screenshot()).toString('base64');
      const r = await p.evaluate(async ([id, png]) => {
        const e = document.querySelector('input.urk[data-rkchk="' + id + '"]'), cs = getComputedStyle(e), b = e.getBoundingClientRect();
        const img = new Image(); img.src = 'data:image/png;base64,' + png; await img.decode();
        const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const g = cv.getContext('2d'); g.drawImage(img, 0, 0);
        const px = g.getImageData(0, 0, img.width, img.height).data, k = img.width / b.width;
        // from the computed style alone: an input's clientLeft and clientWidth are not its border and inner width in Chromium
        // (9 and 23 on a 41 px box), and its font shorthand reads empty
        g.font = [cs.fontStyle, cs.fontWeight, cs.fontSize, cs.fontFamily].join(' '); const tw = g.measureText(e.value).width;
        const n = k => parseFloat(cs[k]) || 0, bl = n('borderLeftWidth'), br = n('borderRightWidth'), bt = n('borderTopWidth'), bb = n('borderBottomWidth');
        const x0 = bl + n('paddingLeft'), x1 = b.width - br - n('paddingRight'), room = x1 - x0;
        const al = cs.textAlign, t0 = al === 'right' || al === 'end' ? x1 - tw : al === 'center' ? x0 + (room - tw) / 2 : x0, t1 = t0 + tw;
        const bg = (cs.backgroundColor.match(/[\d.]+/g) || []).map(Number);
        let off = 0;
        // the rows a rounded corner reaches are left out: the arrows stand in the middle of the box
        const rad = Math.max(n('borderTopRightRadius'), n('borderBottomRightRadius'), n('borderTopLeftRadius'), n('borderBottomLeftRadius'));
        for (let y = Math.ceil(Math.max(bt + 1, rad) * k); y < Math.floor(Math.min(b.height - bb - 1, b.height - rad) * k); y++)
          for (let x = Math.ceil((bl + 1) * k); x < Math.floor((b.width - br - 1) * k); x++) {
            if (x >= (t0 - 2) * k && x <= (t1 + 2) * k) continue;
            const i = (y * img.width + x) * 4;
            if (Math.abs(px[i] - bg[0]) > 24 || Math.abs(px[i + 1] - bg[1]) > 24 || Math.abs(px[i + 2] - bg[2]) > 24) off++;
          }
        e.removeAttribute('data-rkchk');
        return { what: 'input.urk “' + (e.getAttribute('aria-label') || 'rank') + '”', tw, room, off };
      }, [id, png]);
      const f = [];
      if (r.off > 2) f.push(['C', r.what, 'something besides its number is drawn inside the rank box (the browser’s up/down arrows)']);
      if (r.tw > r.room + 0.5) f.push(['C', r.what, 'its number is wider than the room inside the box']);
      note(state, f); rankSeen++;
    }
    if (ids.length) await p.mouse.move(0, 0);
  };
  // §87 THE CHECK CAN SEE A PAGE WIDER THAN ITS WINDOW. A strip 2 px wider than the window is laid over the page, measured
  // and taken away: with it the measure must say so, to the pixel, and without it nothing. `width` is the window this test
  // asked for, never a number read back from the page. Asked of each kind of window opened here (the keeper's and the copy's,
  // at each width) on the plan as first imported; it is the phone's that could not.
  const sideways = async (p, phone) => (await p.evaluate(MEASURE, { phone, except: EXCEPT.map(e => [e[0], e[1]]) })).filter(x => x[0] === 'C' && x[1] === 'the page').map(x => x[2]);
  const sees = async (p, width, phone, who) => {
    await p.evaluate(w => { const d = document.createElement('div'); d.id = 'designWide'; d.style.cssText = 'position:absolute;left:0;top:0;height:1px;pointer-events:none;width:' + w + 'px'; document.body.appendChild(d); }, width + 2);
    const withIt = await sideways(p, phone);
    await p.evaluate(() => document.getElementById('designWide').remove());
    C.eq('at ' + width + ' px, ' + who + ': the check sees a page 2 px wider than the window, and says nothing once it is not', J([withIt, await sideways(p, phone)]),
      J([['scrolls sideways: ' + (width + 2) + ' px in a ' + width + ' px window'], []]));
  };
  const views = p => p.evaluate(() => [...document.querySelectorAll('#uiNav [data-v]')].map(b => b.getAttribute('data-v')));
  const go = async (p, v) => {
    await p.evaluate(v => {
      const nb = document.getElementById('uiNavBtn');
      if (nb && !nb.hidden && nb.getAttribute('aria-expanded') === 'false') nb.click();
      document.querySelector('#uiNav [data-v="' + v + '"]').click();
    }, v);
    await p.waitForTimeout(250);
  };
  const help = async p => { await p.evaluate(() => document.getElementById('uiHelp').click()); await p.waitForTimeout(250); };

  const annual = async (p, who, phone, keeper) => {
    await go(p, 'outlook');
    const on = async () => { const ok = await p.evaluate(() => { const b = document.querySelector('[data-act=olmode][data-m=annual]'); if (b) b.click(); return !!b; }); await p.waitForTimeout(300); return ok; };
    if (keeper) {
      C.chk(who + ': the Outlook’s Annual opens, and says no start of the year is set', await on() && await p.evaluate(() => !!document.getElementById('uiAnNone')));
      await measure(p, who + ' Outlook Annual, no start of the year', phone);
      const set = await p.evaluate(() => ['om', 'ff'].map(ap => SP.setYearStart(ap, 'current', '2026-11-14T16:00:00.000Z').ok));
      C.eq(who + ': the start of the year is set for O&M and Full Fund', J(set), J([true, true]));
      await go(p, 'outlook');
    }
    C.chk(who + ': the Annual Outlook draws its year in review', await on() && await p.evaluate(() => !!document.getElementById('uiAnRes') && !document.getElementById('uiAnNone')));
    await measure(p, who + ' Outlook Annual, All PMOs', phone);
    const one = await p.evaluate(() => { const s = document.getElementById('uiOlPmo'); const o = s && [...s.options].find(x => x.value !== '' && x.value !== '*'); if (!o) return null; s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); return o.value; });
    await p.waitForTimeout(300);
    C.chk(who + ': one office picked, its scorecard is by IPT', !!one && await p.evaluate(() => /IPT/.test((document.getElementById('uiAnSecScore') || {}).textContent || '')), String(one));
    await measure(p, who + ' Outlook Annual, one office', phone);
    await p.evaluate(() => { const b = document.querySelector('[data-act=olmode][data-m=month]'); if (b) b.click(); }); await p.waitForTimeout(250);
  };
  // §110 Sustainment Pulse filled in through the page's own setters, once a page; made-up words throughout
  const pulse = p => p.evaluate(() => {
    if (SP.pulseOf().meet.length) return true;
    const t = new Date(), day = n => { const d = new Date(t.getFullYear(), t.getMonth(), t.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    const r = [SP.pulseSetMsg(day(0).slice(0, 7), 'Year-end push: confirm the next award dates in your record',
      'Award packages for the next quarter go to contracting soon. Check every award date in your record: a line with no date is not counted in the CR window.\n\nBring your unfunded ranking up to date before the next SFWG.'),
      SP.pulseSetMsg(day(-35).slice(0, 7) === day(0).slice(0, 7) ? day(-60).slice(0, 7) : day(-35).slice(0, 7), 'An earlier month', 'Earlier words.'),
      SP.pulseSetMeet(null, { d: day(-8), k: 'sfwg', w: 'Funded list review' }), SP.pulseSetMeet(null, { d: day(9), k: 'sfwg', w: 'Unfunded ranking for the read-ahead' }),
      SP.pulseSetMeet(null, { d: day(16), k: 'sfcb', w: 'Quarter decisions · read-ahead due a week before' }), SP.pulseSetMeet(null, { d: day(44), k: 'sfwg', w: '' }),
      SP.pulseSetMeet(null, { d: day(72), k: 'sfcb', w: 'Mid-year review' }),
      // §111 Other dates, named by the keeper, one with the longest name a date may have (40 characters)
      SP.pulseSetMeet(null, { d: day(12), k: 'other', n: 'Spend plans due', w: 'Every PMO, in CCaR' }), SP.pulseSetMeet(null, { d: day(30), k: 'other', n: 'Mid-year data call for every office, all', w: 'The longest name a date may have' }),
      SP.pulseSetPocs(null, { om: { n: 'Pat Lin', r: 'O&M analyst', e: 'p.lin@example.mil' }, ff: { n: 'Mo Silva', r: 'Procurement analyst', e: 'm.silva@example.mil' },
        sp: { n: 'Mo Silva', r: 'Procurement analyst', e: 'm.silva@example.mil' }, opn: { n: 'Ana Cole', r: 'OPN analyst', e: 'a.cole@example.mil' } }),
      SP.pulseSetPocs('Air Vehicle (AV)', { om: { n: 'Dana Reyes', r: 'Financial manager', e: 'dana.reyes.longer.address@example.mil' }, sp: { n: 'Sam Okafor', r: 'Spares lead', e: 's.okafor@example.mil' } })];
    // §113 two names in a cell, a cell marked N/A, a fifth column, a row of the keeper's own, a line for all PMOs, roles (one
    // VACANT) and the line under the card
    const C0 = SP.pulseOf().poc, av = C0.rows.find(x => x.l === 'Air Vehicle (AV)');
    r.push(SP.pulseSetCols(C0.cols.concat([{ id: null, l: 'Support Equipment' }])));
    const se = SP.pulseOf().poc.cols[4].id;
    r.push(SP.pulseSetRow(av.id, { l: av.l, c: { om: { p: { n: 'Dana Reyes', r: 'Financial manager', e: 'dana.reyes.longer.address@example.mil' }, a: { n: 'Jo Park', r: 'Deputy', e: 'j.park@example.mil' } }, opn: { na: true }, [se]: { p: { n: 'Ray Diaz', r: 'SE lead', e: '' } } } }));
    r.push(SP.pulseSetRow(null, { l: 'Logistics Integration (LI)', c: { ff: { p: { n: 'Ivy Moss', r: '', e: 'i.moss@example.mil' } } } }));
    r.push(SP.pulseSetAll(null, { l: 'Initial Spares', p: { n: 'Lee Tran', r: 'Spares analyst', e: 'l.tran@example.mil' }, a: { n: 'Kim Patel', r: '', e: 'k.patel@example.mil' } }));
    r.push(SP.pulseSetRole(null, { r: 'Branch Chief', n: 'Alex Moreau' }), SP.pulseSetRole(null, { r: 'Deputy Branch Chief', n: 'VACANT' }), SP.pulseSetNote('Takes effect 1 January'));
    // §115 enough roles for the boxes to fill a row at every width and wrap (made-up names)
    r.push(SP.pulseSetRole(null, { r: 'Operations Officer', n: 'Jordan Vale' }), SP.pulseSetRole(null, { r: 'Procurement Section Chief', n: 'Casey Lund' }),
      SP.pulseSetRole(null, { r: 'Reimbursables (RBA)', n: 'Sam Ortiz' }), SP.pulseSetRole(null, { r: 'Analytics & Integration', n: 'VACANT' }),
      SP.pulseSetRole(null, { r: 'Spares Section Chief', n: 'Drew Halley' }), SP.pulseSetRole(null, { r: 'O&M Branch Lead', n: 'Morgan Reed' }));
    return r.every(x => x.ok);
  });
  let copyHtml = null;
  for (const [width, phone] of [[1440, false], [1366, false], [1024, false], [390, true]]) {
    const { p, errs, cx } = await open(width, PAGE, phone);
    await seed(p);
    const V = await views(p);
    C.chk('at ' + width + ' px: the keeper’s page has its views', V.length >= 15, J(V));
    for (const v of V) { await go(p, v); await measure(p, 'keeper ' + width + ' ' + v, phone); }
    await help(p); await measure(p, 'keeper ' + width + ' help', phone);
    if (!phone) {
      // the states that draw more controls
      await go(p, 'find');
      await p.evaluate(() => document.querySelector('#uiFilters .fddb').click()); await p.waitForTimeout(200);
      await measure(p, 'keeper ' + width + ' find, Services menu open', phone);
      await p.keyboard.press('Escape'); await p.waitForTimeout(100);
      await go(p, 'ufr');
      const rs = await p.evaluate(() => { const b = document.querySelector('button.rsbtn'); if (b) b.click(); return !!b; }); await p.waitForTimeout(300);
      C.chk('at ' + width + ' px: Rack & Stack opens', rs);
      await measure(p, 'keeper ' + width + ' Rack & Stack', phone);
      const ed = await p.evaluate(() => { const b = document.querySelector('button.uaddbtn'); if (b) b.click(); return !!b; }); await p.waitForTimeout(300);
      C.chk('at ' + width + ' px: the unfunded line’s editor opens', ed);
      await measure(p, 'keeper ' + width + ' Rack & Stack, Add a line', phone);
    }
    // §89 SFWG mode's funded list ranked 1 to N, one line moved (lit), at every width, a phone's too
    await go(p, 'sfwg');
    const sr = await p.evaluate(() => { const b = document.querySelector('[data-act=sfby][data-v=rank]'); if (b) b.click(); return !!b; }); await p.waitForTimeout(300);
    const sm = await p.evaluate(() => { const b = document.querySelector('#uiSfT [data-act=sfmv][data-to=down]'); if (b) b.click(); return !!b; }); await p.waitForTimeout(300);
    C.chk('at ' + width + ' px: SFWG mode’s Ranked 1–N opens, and a line moves', sr && sm);
    await measure(p, 'keeper ' + width + ' SFWG, Ranked 1–N', phone);
    await p.evaluate(() => { const b = document.querySelector('[data-act=sfwg][data-v=off]'); if (b) b.click(); }); await p.waitForTimeout(250);
    // §110 Sustainment Pulse filled in (made-up words, the meetings around the page's own today) and each of its three forms
    // open, at every width, a phone's too; the copy below is made with it filled, so the copy's Pulse is measured filled
    const filled = await pulse(p);
    C.chk('at ' + width + ' px: Sustainment Pulse is filled in: a message, five meetings, two other dates, contacts', filled);
    await go(p, 'pulse'); await measure(p, 'keeper ' + width + ' Sustainment Pulse, filled', phone);
    // §113 the plan holds requirements with no PMO: the engine's "(no PMO)" is not an office, and is never a row of contacts
    const noPmo = await p.evaluate(() => [0, [...document.querySelectorAll('#uiPlPoc > section.plo:not(.ploall) .ploh')].map(h => h.textContent)]);
    C.chk('at ' + width + ' px: Sustainment Pulse lists no “(no PMO)” row of contacts', noPmo[1].length > 3 && !noPmo[1].includes('(no PMO)'), J(noPmo[1]));
    // §116 a card for each office (Brad, 21 Dec 2026: "Go with the cards by office"): one height in a row, nothing cut off,
    // four to a row at 1440 and 1366 px, two or three at 1024, one on a phone; All PMOs the last card
    const crd = await p.evaluate(() => {
      const L = [...document.querySelectorAll('#uiPlPoc > section.plo')].filter(x => x.offsetParent !== null), rows = new Map();
      for (const c of L) { const r = c.getBoundingClientRect(), t = Math.round(r.top); if (!rows.has(t)) rows.set(t, []); rows.get(t).push(Math.round(r.height)); }
      return { n: L.length, all: document.querySelectorAll('#uiPlPoc > section.plo').length, rows: [...rows.values()], cut: L.filter(c => c.scrollWidth > c.clientWidth + 1 || c.scrollHeight > c.clientHeight + 1).map(c => c.getAttribute('aria-label')),
        last: L.length ? L[L.length - 1].id : '', empty: L.filter(c => c.classList.contains('ploempty')).length };
    });
    C.chk('at ' + width + ' px: Sustainment Pulse, the contacts are a card for each office, one height in a row, none cut off, '
      + (phone ? 'one' : width >= 1366 ? 'four' : 'two or three') + ' to a row, All PMOs last', crd.n === crd.all && crd.n === noPmo[1].length + 1 && crd.empty > 0 && !crd.cut.length && crd.last === 'uiPlAllPmo'
      && crd.rows.every(r => r.every(x => x === r[0])) && crd.rows.length >= 2
      && (phone ? crd.rows.every(r => r.length === 1) : crd.rows.slice(0, -1).every(r => width >= 1366 ? r.length === 4 : r.length === 2 || r.length === 3)), J(crd));
    const addAt = await p.evaluate(() => { const b = [...document.querySelectorAll('#uiPlPoc .ploempty button.ploadd')].find(x => x.offsetParent !== null); if (!b) return null; b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2, b.closest('section').getAttribute('aria-label')]; });
    if (addAt) await p.mouse.click(addAt[0], addAt[1]); await p.waitForTimeout(250);
    C.chk('at ' + width + ' px: Sustainment Pulse, Add a contact on an empty card, pressed with a real pointer, opens that office’s row', !!addAt && await p.evaluate(n => { const e = document.getElementById('uiPlEd'); return !!e && (e.querySelector('[data-f=l]') || {}).value === n; }, addAt && addAt[2]), J(addAt));
    await p.evaluate(() => { const b = document.querySelector('#uiMain [data-act=plcancel]'); if (b) b.click(); }); await p.waitForTimeout(200);
    // §113 an alternate with no role: the email is a line of its own under the name, never run into it
    const altM = await p.evaluate(() => [...document.querySelectorAll('#uiMain .plalt')].filter(x => x.offsetParent !== null && x.querySelector('.plmail')).map(x => {
      const n = x.querySelector('.pln').getBoundingClientRect(), m = x.querySelector('.plmail').getBoundingClientRect(); return [x.textContent, Math.round(m.top - n.bottom)]; }));
    C.chk('at ' + width + ' px: Sustainment Pulse, an alternate’s email is under the name, never beside it', altM.length >= 2 && altM.every(x => x[1] >= -1), J(altM));
    // §115 key leadership and roles as a row of boxes, as on Brad's slide: the position above who holds it, one height in a row,
    // four or more to a row on a computer and two on a phone, and the whole box presses (a real pointer, at its far corner)
    const box = await p.evaluate(() => {
      const L = [...document.querySelectorAll('#uiPlRoles > li')].filter(x => x.offsetParent !== null), rows = new Map();
      for (const li of L) { const r = li.getBoundingClientRect(), t = Math.round(r.top); if (!rows.has(t)) rows.set(t, []); rows.get(t).push(Math.round(r.height)); }
      const order = L.map(li => { const b = li.querySelector(':scope > b'), n = li.querySelector(':scope > .pln'); return !!b && !!n && b.getBoundingClientRect().bottom <= n.getBoundingClientRect().top + 1; });
      const h = (document.querySelector('#uiPlRoles') || {}).previousElementSibling;
      return { n: L.length, rows: [...rows.values()], above: order.every(Boolean), head: h ? h.textContent : '' };
    });
    C.chk('at ' + width + ' px: Sustainment Pulse, the roles are boxes under “Key leadership and roles”, each position above who holds it, one height in a row, '
      + (phone ? 'two' : 'four or more') + ' to a row', box.n === 8 && box.head === 'Key leadership and roles' && box.above && box.rows.every(r => r.every(x => x === r[0]))
      && (phone ? box.rows.every((r, i) => r.length === 2 || (i === box.rows.length - 1 && r.length === 1)) : box.rows[0].length >= 4 && box.rows.length >= 2), J(box));
    const far = await p.evaluate(() => { const li = [...document.querySelectorAll('#uiPlRoles > li')].find(x => x.offsetParent !== null); li.scrollIntoView({ block: 'center' }); const r = li.getBoundingClientRect(); return [r.right - 6, r.bottom - 6]; });
    await p.mouse.click(far[0], far[1]); await p.waitForTimeout(250);
    C.chk('at ' + width + ' px: Sustainment Pulse, pressing a role’s box away from its words opens that role’s form', await p.evaluate(() => { const e = document.getElementById('uiPlEd'); return !!e && /Edit the role/.test(e.getAttribute('aria-label') || '') && (e.querySelector('[data-f=r]') || {}).value === 'Branch Chief'; }));
    await p.evaluate(() => { const b = document.querySelector('#uiMain [data-act=plcancel]'); if (b) b.click(); }); await p.waitForTimeout(200);
    for (const [act, what] of [['pledmsg', 'the message form'], ['pledmeet', 'the date form'], ['pledpoc', 'the contacts form'],
      ['pladd][data-v=cols', 'the columns form (§113)'], ['pledall', 'the line for all PMOs (§113)'], ['pledrole', 'the role form (§113)'], ['pladd][data-v=note', 'the line under the contacts (§113)']]) {
      const ok = await p.evaluate(a => { const b = [...document.querySelectorAll('#uiMain [data-act=' + a + ']')].find(x => x.offsetParent !== null); if (b) b.click(); return !!b; }, act); await p.waitForTimeout(250);
      C.chk('at ' + width + ' px: Sustainment Pulse, ' + what + ' opens', ok && await p.evaluate(() => !!document.getElementById('uiPlEd')));
      await measure(p, 'keeper ' + width + ' Sustainment Pulse, ' + what, phone);
      await p.evaluate(() => { const b = document.querySelector('#uiMain [data-act=plcancel]'); if (b) b.click(); }); await p.waitForTimeout(200);
    }
    // §111 the date form with Other chosen (its Name box shown), and Every date open
    const oth = await p.evaluate(() => { const b = document.querySelector('#uiMain [data-act=pledmeet][data-v=""]'); if (!b) return false; b.click(); const k = document.querySelector('#uiMain [data-f=k]'); k.value = 'other'; k.dispatchEvent(new Event('change', { bubbles: true })); return true; }); await p.waitForTimeout(250);
    C.chk('at ' + width + ' px: Sustainment Pulse, the date form with Other chosen shows its Name box', oth && await p.evaluate(() => !!document.querySelector('#uiPlEd [data-f=n]')));
    await measure(p, 'keeper ' + width + ' Sustainment Pulse, the date form, Other', phone);
    await p.evaluate(() => { const b = document.querySelector('#uiMain [data-act=plcancel]'); if (b) b.click(); }); await p.waitForTimeout(200);
    const ev = await p.evaluate(() => { const b = document.querySelector('#uiMain [data-act=plall]'); if (b) b.click(); return !!b; }); await p.waitForTimeout(250);
    C.chk('at ' + width + ' px: Sustainment Pulse, Every date opens', ev && await p.evaluate(() => !!document.getElementById('uiPlAll')));
    await measure(p, 'keeper ' + width + ' Sustainment Pulse, Every date', phone);
    await p.evaluate(() => { const b = document.querySelector('#uiMain [data-act=plall]'); if (b) b.click(); }); await p.waitForTimeout(200);
    // §101 the Outlook's Annual: before a start of the year is set (it says so), then with one set (O&M and Full Fund, from
    // the plan as imported), for All PMOs and for one office (its scorecard by IPT); the copy below is made with it set
    await annual(p, 'keeper ' + width, phone, true);
    if (!copyHtml) copyHtml = await p.evaluate(() => SP.viewOnlyHtml());
    await sees(p, width, phone, 'the keeper’s page');
    C.eq('at ' + width + ' px: no script error in the keeper’s page', J(errs), '[]');
    await cx.close();
  }
  // a view-only copy, as a reader opens it
  const COPY = join(tmp.dir, 'apex-copy.html');
  writeFileSync(COPY, copyHtml);
  for (const [width, phone] of [[1440, false], [390, true]]) {
    const { p, errs, cx } = await open(width, COPY, phone);
    await p.waitForTimeout(400);
    const V = await views(p);
    C.chk('at ' + width + ' px: the copy has its views', V.length >= 8, J(V));
    for (const v of V) { await go(p, v); await measure(p, 'copy ' + width + ' ' + v, phone); }
    await help(p); await measure(p, 'copy ' + width + ' help', phone);
    await annual(p, 'copy ' + width, phone, false);
    await sees(p, width, phone, 'the copy');
    C.eq('at ' + width + ' px: no script error in the copy', J(errs), '[]');
    await cx.close();
  }
  // §87 THE TOP LINE IN ITS LONG FORM, at every width, as a keeper comes to have it: the clock is held on one day for the
  // plan's import, on a later day for a later pull of O&M, and then on the days it is read: the day after the newest pull (the
  // line says "yesterday") and eleven days after (its widest plain wording). 22 Aug to 29 Nov is 9 + 30 + 31 + 29 = 99 days,
  // and ten more to 9 Dec. Nothing here writes to the plan's state: the dates are the imports' own.
  const LONG = { first: '2026-08-22T15:00:00.000Z', later: '2026-11-28T15:00:00.000Z', read: [
    ['2026-11-29T15:00:00.000Z', 'the day after the newest pull', 'Data uploaded 28 Nov 2026 · yesterday (oldest pull 22 Aug 2026, 99 days ago)'],
    ['2026-12-09T15:00:00.000Z', 'eleven days after it', 'Data uploaded 28 Nov 2026 · 11 days ago (oldest pull 22 Aug 2026, 109 days ago)']] };
  const longLine = async (p, cx, who, width, phone) => {
    for (const [at, when, line] of LONG.read) {
      await cx.clock.setFixedTime(new Date(at));
      await go(p, 'outlook'); await go(p, 'overview');   // drawn again, on that day
      C.eq('at ' + width + ' px, ' + when + ': the top line of ' + (who === 'keeper' ? 'the keeper’s page' : 'the copy') + ' is the long one', await p.evaluate(() => (document.getElementById('uiUpd') || {}).textContent), line);
      await measure(p, who + ' ' + width + ' overview, pulls imported on different days, ' + when, phone);
    }
  };
  let longCopy = null;
  for (const [width, phone] of [[1440, false], [1366, false], [1024, false], [390, true]]) {
    const { p, errs, cx } = await open(width, PAGE, phone, LONG.first);
    await seed(p);
    const first = await p.evaluate(() => SP.state.pulls.current.om.importedAt);
    await cx.clock.setFixedTime(new Date(LONG.later));
    await p.setInputFiles('#uiFile', [join(FX, 'gen2', 'pull-om.xlsx')]);
    await p.waitForFunction(t => SP.state.pulls.current.om.importedAt !== t, first, { timeout: 60000 });
    await p.waitForTimeout(300);
    if (!longCopy) longCopy = await p.evaluate(() => SP.viewOnlyHtml());
    await longLine(p, cx, 'keeper', width, phone);
    C.eq('at ' + width + ' px: no script error in the keeper’s page with the long line', J(errs), '[]');
    await cx.close();
  }
  const LCOPY = join(tmp.dir, 'apex-copy-long.html');
  writeFileSync(LCOPY, longCopy);
  for (const [width, phone] of [[1440, false], [390, true]]) {
    const { p, errs, cx } = await open(width, LCOPY, phone, LONG.read[0][0]);
    await p.waitForTimeout(400);
    await longLine(p, cx, 'copy', width, phone);
    C.eq('at ' + width + ' px: no script error in the copy with the long line', J(errs), '[]');
    await cx.close();
  }
} catch (err) {
  console.error(err);
  C.chk('the test ran to its end', false, (err && err.message) || String(err));
}
if (browser) await browser.close();
tmp.rm();

C.chk('it measured every view (' + states + ' states)', states >= 80, String(states));
// §124 the rank boxes were found and read: on the Unfunded page, in Rack & Stack and in SFWG mode, at every width
C.chk('it read the rank boxes back from the screen (' + rankSeen + ' boxes)', rankSeen >= 18, String(rankSeen));
console.log('design: ' + states + ' states measured, ' + found.length + ' different findings' + (found.length ? ' (' + Object.entries(found.reduce((o, k) => (o[k[0]] = (o[k[0]] || 0) + 1, o), {})).map(([r, n]) => r + ' ' + n).join(', ') + ')' : ''));
if (process.env.DESIGN_OUT) writeFileSync(process.env.DESIGN_OUT, JSON.stringify([...seen].map(([k, v]) => [k, v.length, v[0]]), null, 1));   // every finding, for working through them
const RULES = { K: 'one look for each kind of control', R: 'side by side, one height', T: 'a target of at least 24 by 24 px',
  C: 'nothing cut off, overlapping, or scrolling sideways', W: 'no machine words on screen', P: 'pictures drawn properly' };
for (const r of Object.keys(RULES)) {
  const mine = found.filter(k => k.startsWith(r + ' |'));
  C.chk(r + ': ' + RULES[r] + ' (' + mine.length + ' found)', !mine.length,
    mine.slice(0, 12).map(k => k.slice(4) + ' [' + seen.get(k).length + ' state(s), first ' + seen.get(k)[0] + ']').join('; '));
}
C.done();
