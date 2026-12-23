// The test harness for APEX (until November 2026 the SFCB Spend Plan dashboard). Every test boots the tool from its SOURCES (build.mjs assemble),
// never from the built file on disk, so tests run by two builders at once cannot read a half-written page.
//
//   const t = loadTool({ modules: ['util','xlsx-read','import'] });   // only these modules
//   const t = loadTool();                                              // every module, as the built page
//   const t = loadTool({ state: {...} });                              // with a saved state in the spState tag
//   t.SP              the tool's public API (window.SP)
//   t.window          the jsdom window
//   t.errors          script errors jsdom reported (a test should assert this is empty)
//   t.close()
//
// What jsdom lacks and the tool needs (streams, Blob.stream, Response) is taken from Node, the SAME realm for all of them:
// a jsdom Blob piped into a Node stream does not interop, and that failure looks like a damaged workbook.
import { JSDOM, VirtualConsole } from 'jsdom';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assemble } from '../build.mjs';

export function pageHtml({ modules = null, state = null } = {}) {
  let html = assemble({ modules });
  if (state !== null && state !== undefined) {
    const json = JSON.stringify(state).replace(/</g, '\\u003c');
    html = html.replace('<script id="spState" type="application/json">null</script>',
      () => '<script id="spState" type="application/json">' + json + '</script>');
  }
  return html;
}

// §23: O&M FY2025 is left out entirely by default. The tests of the FY2025 O&M OBBBA rule (§15, §17) and of anything else
// that needs O&M FY2025 rows call keepEveryYear() first: every tool they load afterwards leaves nothing out, which is the
// tool with settings.leftOut = [].
let leftOutDefault;
export function keepEveryYear() { leftOutDefault = []; oldHeadings = true; }
// The lists of what is not yet obligated were headed "Not Allocated Requirements" until 19 Nov 2026. A test that compares
// the page or the workbook with a build from before then calls oldHeadings() (keepEveryYear does too): every tool it loads
// afterwards heads those lists as that build did, and nothing else about it changes.
let oldHeadings = false;
export function oldUnobligatedHeadings() { oldHeadings = true; }
export function loadTool({ modules = null, state = null, html = null, url = 'file:///tmp/apex.html', quiet = true } = {}) {
  const vc = new VirtualConsole();
  const errors = [];
  vc.on('jsdomError', e => errors.push(e && (e.message || String(e))));
  if (!quiet) vc.sendTo(console);
  const src = html != null ? html : pageHtml({ modules, state });
  const dom = new JSDOM(src, {
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    url,
    virtualConsole: vc,
    beforeParse(win) {
      for (const g of ['Blob', 'Response', 'Request', 'Headers', 'ReadableStream', 'WritableStream',
                       'TransformStream', 'DecompressionStream', 'CompressionStream', 'TextEncoder', 'TextDecoder']) {
        if (typeof globalThis[g] === 'function') win[g] = globalThis[g];
      }
      win.URL.createObjectURL = () => 'blob:stub';
      win.URL.revokeObjectURL = () => {};
      win.alert = () => {}; win.confirm = () => true; win.prompt = () => null;
    },
  });
  const w = dom.window;
  // §24: and keeps the $0.00 plan events; and the default Special CCaRs are the two the earlier builds had (a third was added
  // on 16 Nov 2026), since these files compare the page with those builds
  if (oldHeadings && w.SP) { w.SP.UNOB_WORD = 'Not Allocated'; w.SP.UNOB_HEAD = 'Not Allocated Requirements'; w.SP.UFR_IN_SETTINGS = false; w.SP.PIC_CUI_WORDS = 'are marked CUI'; w.SP.ORDER_DRAG = false; w.SP.IPT_PICK = false; w.SP.PMO_PICTURES = false; w.SP.PMO_LINKS = false; }   // and Settings without §39's Unfunded list section
  if (oldHeadings && w.SP) w.SP.NA_FOLD = false;   // and an appropriation's Unobligated lists drawn open, as before review I02
  if (leftOutDefault !== undefined && w.SP) { w.SP.LEFT_OUT_DEFAULT = leftOutDefault.slice(); w.SP.KEEP_ZERO_DEFAULT = true; w.SP.SPECIAL_CCARS_DEFAULT = Object.freeze(['PP 2000', 'JSF6654']); }
  return {
    window: w,
    SP: w.SP,
    errors,
    ev: expr => w.eval(expr),
    close: () => { try { w.close(); } catch {} },
  };
}

// a temporary directory for fixtures and exported workbooks; never inside the repository
export function scratchDir(prefix = 'sfcbsp-') {
  const d = mkdtempSync(join(tmpdir(), prefix));
  return { dir: d, rm: () => { try { rmSync(d, { recursive: true, force: true }); } catch {} } };
}

// a tiny check collector shared by every test file: chk(name, ok, detail) and done() which prints and exits
export function checks(title) {
  const fails = [];
  let n = 0;
  return {
    chk(name, ok, detail = '') { n++; if (!ok) fails.push(name + (detail ? ' — ' + detail : '')); return !!ok; },
    eq(name, got, want) {
      const a = JSON.stringify(got), b = JSON.stringify(want);
      return this.chk(name, a === b, 'got ' + (a && a.length > 300 ? a.slice(0, 300) + '…' : a) + ', want ' + (b && b.length > 300 ? b.slice(0, 300) + '…' : b));
    },
    done() {
      if (fails.length) {
        console.log(title + ': ' + fails.length + ' FAILING CHECK(S) of ' + n);
        fails.slice(0, 200).forEach(f => console.log('  ✗ ' + f));
        process.exitCode = 1;
      } else {
        console.log(title + ': ALL ' + n + ' CHECKS PASSED');
      }
    },
  };
}

// §78 the filter bar moves each view's pickers into #uiFilters, the first child of main. A page compared with a build from
// before §78 is read the way both draw it: the bar set aside, the moved pickers set aside wherever they sit, a box their move
// emptied set aside too (as the page does), the held pulls' bar (§77) set aside, and §84's start-of-year bar and its choice
// (Since the last pull, Since the start of the year) set aside: they sit beside the held pulls' bar and hold no figure. Which
// pickers move is the page's own list, UI_PICK_SEL, read out of src/90-ui.js (review B3): a copy kept here could not notice a
// box the page moves and it leaves out.
const PICKS_78 = (() => {
  const src = readFileSync(new URL('../src/90-ui.js', import.meta.url), 'utf8');
  const m = /^const UI_PICK_SEL = ([\s\S]*?\.join\(','\));$/m.exec(src);
  const sel = m ? new Function('return (' + m[1] + ');')() : '';
  if (typeof sel !== 'string' || !/^select\[data-act="/.test(sel)) throw new Error('harness: UI_PICK_SEL in src/90-ui.js is not a selector of the pickers §78 moves');
  return sel;
})();
// §99 (Brad, 13 Dec 2026: "Let's merge Summary and Overview into an Overview section") the Summary is the Overview's top,
// drawn as it was (.ovsum). A build before §99 is held to it on its own Summary page: viewAsBefore opens that page on the
// older build (the Overview on this one), and mainAsBefore reads only the Summary part of this Overview, so every cell of
// the table, its notes and its legend are still compared byte for byte; By fiscal year, newer than the page compared, is
// set aside.
export function viewAsBefore(T, v) { return v === 'overview' && T.doc.querySelector('[data-act=view][data-v="summary"]') ? 'summary' : v; }
export function mainAsBefore(T, clone) {
  const m = clone || T.main().cloneNode(true);
  const sum = m.querySelector(':scope > .ovsum');
  if (sum) { for (const c of [...m.children]) if (c !== sum && c.id !== 'uiFilters') c.remove(); sum.replaceWith(...sum.childNodes); }
  for (const x of m.querySelectorAll('#uiFilters, #uiHold, #uiHoldC, #uiYsBar, #uiYsBarC, .sincebar')) x.remove();
  for (const s of [...m.querySelectorAll(PICKS_78)]) {
    const l = s.closest('label') || s, from = l.parentNode;
    l.remove();
    if (from && from !== m && !from.querySelector('input,select,button,a') && !from.textContent.trim()) from.remove();
  }
  return m.innerHTML;
}
// the service and lane switches as both builds draw them: which, its word, on or off
export function switchesOf(T) {
  return [...T.doc.querySelectorAll('#uiFilters input[data-act=svc], #uiFilters input[data-act=lane]')]
    .map(i => [i.getAttribute('data-act'), i.getAttribute('data-i') || i.getAttribute('data-l'), i.checked, (i.closest('label') || i).textContent.trim()].join(':')).join('|');
}

// CONTRACT §96 (Brad, 12 Dec 2026: "When speaking to a date I'm okay with 2027. However when we are referencing a fiscal year
// I wanted to be FY27"). A test that holds this APEX to what an older commit drew, cell for cell or byte for byte, builds that
// older APEX from git; every fiscal year it writes is then written FY27 by this rewrite of its source, and nothing else is
// touched, so the comparison still holds every other cell, pixel and word to the code before. It is the same rewrite §96
// made to src/: 'FY' + year -> SP.fyText(year), a workbook's FY cell -> SP.fyCell, its number format "FY"0 -> "FY"00.
export function fy96Source(name, text) {
  if (!/\.js$/.test(name)) return text;
  let s = String(text);
  const ID = String.raw`[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*|\[[\w$]+\])*`;
  s = s.replace(/'FY' \+ String\(\(?([\w$. +]+?)\)? % 100\)\.padStart\(2, '0'\)/g, 'SP.fyText($1)');
  s = s.replace(/FY' \+ (?:E2|ui_pad\(M\.E % 100\)) \+ /g, "' + SP.fyText(M.E) + ");
  s = s.replace(new RegExp(String.raw`'((?:[^'\\\n]|\\.)*?)FY' \+ ui_e\((${ID})\)(?=\s*[+),;:?\]'])`, 'g'), (m, pre, x) => (pre ? "'" + pre + "' + " : '') + 'ui_e(SP.fyText(' + x + '))');
  s = s.replace(new RegExp(String.raw`'((?:[^'\\\n]|\\.)*?)FY' \+ (${ID}(?:\([^()]*\))?)(?=\s*[+),;:?\]'])`, 'g'), (m, pre, x) => (pre ? "'" + pre + "' + " : '') + 'SP.fyText(' + x + ')');
  s = s.replace(/'"FY"0'/g, `'"FY"00'`);
  s = s.replace(/\{ v: ([\w$.]+\.fy), s: EXS\.(tFy|tFyAp|lFyY)\b/g, '{ v: SP.fyCell($1), s: EXS.$2');
  s = s.replace(/(['>( ])FY20(\d\d)(?=[ ’'<,.)])/g, '$1FY$2');
  if (/^SP\.normKey = /m.test(s) && !/SP\.fyText = /.test(s)) s += "\nSP.fyText = function fyText(fy) { const s = String(fy ?? '').trim(); return 'FY' + (/^\\d{4}$/.test(s) ? s.slice(2) : s); };\n"
    + "SP.fyCell = function fyCell(fy) { return typeof fy === 'number' && Number.isInteger(fy) && fy >= 1000 && fy <= 9999 ? fy % 100 : fy; };\n";
  return s;
}

// §108: the pictures are laid out on one grid (every column one width, each requirement title one line, the table at the
// region's top). A test that holds a picture to the code before a change (pictures.test.mjs, against 0c71592) gives that
// old code the same grid: `cur` is today's 70-pictures.js, from which the grid's own lines are taken whole, so the two
// draw alike exactly where nothing but the grid moved. Every rewrite must find its place, or this throws.
export function fy108Source(name, text, cur) {
  if (!/70-pictures\.js$/.test(name)) return text;
  let s = String(text);
  const one = (re, to, what) => { if (!re.test(s)) throw new Error('fy108Source: ' + what + ' not found'); s = s.replace(re, to); };
  const g = String(cur).match(/\/\/ §108 ONE GRID FOR EVERY PICTURE \(Brad[\s\S]*?\n(?=\/\/ -{20,}\n\/\/ LAYOUT)/);
  if (!g) throw new Error('fy108Source: the grid is not in the current source');
  one(/(?=\/\/ -{20,}\n\/\/ LAYOUT)/, () => g[0], 'the LAYOUT banner');
  one(/  \/\/ widths: each column as wide as its widest text[\s\S]*?\n  const title = ([^\n]*);\n[\s\S]*?covers the table\n/,
    (m, t) => '  const title0 = ' + t + ';\n  const { widths, natW, title, titleFont } = pic_grid(ctx, rows, nNum, title0);\n', 'the widths block');
  one(/oy = region\.y \+ \(region\.h - natH \* scale\) \/ 2;/, 'oy = region.y;', 'the centred top');
  one(/return \{ title, rows,/, 'return { title, titleFont, rows,', 'the layout\'s return');
  one(/ctx\.font = pic_font\(T\.fTitle, true\);( ctx\.textAlign = 'left'; ctx\.textBaseline = 'middle';\s*\n\s*ctx\.fillText\(L\.title,)/, 'ctx.font = L.titleFont || pic_font(T.fTitle, true);$1', 'the title bar\'s font');
  return s;
}

// §123 SPOTLIGHT (Brad, 23 Dec 2026: "Go with Spotlight, on the slides and PDFs too"): a slide lights the month the data runs
// through (a royal-blue heading, a pale-amber column, its Obligation % larger; a blank status cell stays unlit). A test that
// holds a picture to the code before a change gives that old code the same lit column, so the two draw alike everywhere
// else, byte for byte. Each rewrite must find its place exactly once, or it throws.
export function fy123Source(name, text) {
  if (!/70-pictures\.js$/.test(name)) return text;
  let s = String(text);
  for (const [a, b] of [
    ["  white: '#FFFFFF', filtered: '#8A3A00',", "  white: '#FFFFFF', filtered: '#8A3A00',\n  spot: '#1D4ED8', now: '#FFF4D6',"],
    ['  const closedFill = c => (c.closed ? PIC.closed : null);', '  const lit = c => c.index === model.asOfIndex;\n  const closedFill = c => (lit(c) ? PIC.now : c.closed ? PIC.closed : null);'],
    [".concat(V.map(c => cell(c.label, 'c', pic_font(T.fHead, true), PIC.ink, PIC.gold)),", ".concat(V.map(c => (lit(c) ? cell(c.label, 'c', pic_font(T.fHead, true), PIC.white, PIC.spot) : cell(c.label, 'c', pic_font(T.fHead, true), PIC.ink, PIC.gold))),"],
    [": cell(pic_pct(o.v), 'c', fBandB, PIC.navy, closedFill(c));", ": cell(pic_pct(o.v), 'c', lit(c) ? pic_font(T.fBand * 1.2, true) : fBandB, PIC.navy, closedFill(c));"],
    ["return cell('', 'c', fBandB, PIC.ink, c ? closedFill(c) : null);", "return cell('', 'c', fBandB, PIC.ink, c && c.closed ? PIC.closed : null);"]]) {
    if (s.split(a).length !== 2) throw new Error('fy123Source: ' + a.trim().slice(0, 60) + ' is not in the old pictures once');
    s = s.replace(a, b);
  }
  return s;
}

// §108 (Brad, 19 Dec 2026: "On the dashboard, the line is too long. Reduce by 25%"): a record title (a tree's second level)
// is drawn in its own span, so a long one can end in "…". A test that holds a view's markup to the code before a change gives
// that old code the same span (fy108Tree), so the two draw alike exactly where nothing but the span moved. It must find both
// places, or it throws.
export function fy108Tree(name, text) {
  if (!/90-ui\.js$/.test(name)) return text;
  let s = String(text);
  const W = "(n.level === 2 ? '<span class=\"rtitle\">' + ui_e(n.label) + '</span>' : ui_e(n.label))";
  for (const [a, b] of [["+ ui_e(n.label) + '</button>';", '+ ' + W + " + '</button>';"],
    ["lab = '<span class=\"leaf\">' + ui_e(n.label) + '</span>';", "lab = '<span class=\"leaf\">' + " + W + " + '</span>';"]]) {
    if (s.split(a).length !== 2) throw new Error('fy108Tree: ' + a + ' is not in the old tree once');
    s = s.replace(a, b);
  }
  return s;
}
