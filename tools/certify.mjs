// CERTIFY THIS BOARD, IN A BROWSER (v2.25 W2, item 168). What jsdom cannot hold: the real sealed frame the file reopens in (the
// harness's stand-in answers at once; Chromium's answers when the frame's board has opened, so certifyRun() hands back a promise
// here), the print stylesheet, a real download, and the box at real widths. Held in Chromium on a populated board -- verify-file's
// self-test board (six services, a trimmed allocation, a split, a minimum increment, a dated award, a note holding </script>) with
// a sub-band, a second year and a locked cycle -- at 1440 and 1024 wide, in Harbor and in Midnight:
//   A. Reports & exports › Working Documents › Certify This Board, the section's first item and tagged VIEW, opens the box, and the
//      checks run in the real frame: the certificate draws six checks, each ✓ Holds, under the board's title, naming the file, the
//      build, the editor, the appropriation and both years held.
//   B. Running it changed nothing: the plan, the requirements, browser storage and the unsaved mark, read by this check before
//      and after (the certificate's own sixth check reads them too; this is the check that does not trust it).
//   C. Print or save as PDF: the browser is asked to print with html.certPrint set, and under print media the page shows the
//      certificate alone -- every other child of body hidden except the CUI lines, each printed inside the page and centred on it,
//      the box's heading and buttons hidden too, no requirement of the board's on the page, black words -- and afterprint takes the
//      mark off again.
//   D. Download the certificate: one workbook, named for the appropriation and year, a zip whose one sheet (read with a real XML
//      parser, never the board's own reader) carries the board's title and the six checks, each "holds ✓".
//   E. The box fits: the page never scrolls sideways, the box is inside the window and does not scroll sideways itself, its
//      buttons are at least 24 by 24, and Esc closes it.
//   F. (1440, Harbor) A file that loses a value fails: with Save's assembly made to drop D's note, the reopen check fails in the
//      real frame -- alone -- and names the year, the requirement, the field and the value lost; the box draws it as a failure.
//      With the assembly put back, Run again certifies the board again.
//   G. (1440, Harbor) The board as it ships, opened fresh, certifies, and its certificate prints with both CUI lines: the one at the
//      top first and the one at the foot inside the page, each centred. (A board saved by 💾 Save has lost the line at the foot --
//      a live fault found here, not this item's, recovery/v225/notes-W2.md -- so C prints every line the page carries; it says so
//      when one is missing.)
// Photographs (--shots DIR): the box at each width and theme, the printed certificate in each theme, and the failing certificate;
// the printed certificate as Chromium saves it as a PDF, for the populated board and for the board as it ships.
// FAILS ON 1811d0df (the v2.25 slot commit, before item 168): there is no Certify This Board to open.
//
//   node tools/certify.mjs [--board FILE] [--shots DIR]
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { JSDOM } from 'jsdom';
import { boot, seed } from './export-audit/boot.mjs';
import { CHROME } from './chrome.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const FILE = resolve(opt('--board') || join(ROOT, 'prioritization-board-grid.html'));
const SHOTS = opt('--shots');
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

let bad = 0;
const chk = (what, ok, detail) => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${detail && !ok ? '   ' + detail : ''}`); };
const J = JSON.stringify;
const say = e => String((e && e.message) || e).split('\n')[0].slice(0, 200);

// ── WHAT THE CERTIFICATE MUST SAY, written out by hand from the contract (recovery/v225/contract.md §1.2), never read off the board
const WHAT = ['The file reopens with every value', 'Every requirement’s lanes add to its value, per service, in every year held',
  'No lane is drawn past its budget', 'Every export’s totals add to their rows', 'The workbook’s totals agree with the board',
  'Running the checks changed nothing'];
const WHO = 'Pat Certifier';

// ── THE BOARD: built in jsdom the way verify-file's self-test builds its board, saved, and written outside the repository ──────
const dir = mkdtempSync(join(tmpdir(), 'orbit-certify-'));
process.on('exit', () => { try { rmSync(dir, { recursive: true, force: true }); } catch {} });
const it = (id, grp, ask) => ({ id, grp, team: grp, sect: '', custom: false, title: 'Req ' + id, event: 'Ev ' + id, ccar: 'CC' + id,
  fy26: ask.map(() => 0), ask, alloc: null });
const SC = { services: ['USAF', 'ANG', 'AFRC', 'STOVL', 'USMC-C', 'USN'],
  items: [it('A', 'PSM', [9000000, 2000000, 1000000, 4000000, 1500000, 2500001]), it('B', 'ATL', [3000000, 500000, 250000, 1000000, 0, 750000]),
          it('C', 'TSS', [1200000, 300000, 150000, 333333, 200000, 100000]), it('D', 'SE', [750000, 125000, 62500, 400000, 175000, 87500]),
          it('E', 'LOG', [2400000, 600000, 300000, 900000, 450000, 225000])],
  disc: [8000000, 1500000, 600000, 3000000, 1400000, 1600000], mand: [3000000, 600000, 400000, 1500000, 800000, 900000],
  order: ['A', 'B', 'C', 'D', 'E'], mc: { A: true, C: true } };
const boardFile = join(dir, 'certify-board.html');
try {
  const { ev } = boot({ html: readFileSync(FILE, 'utf8') });
  seed(ev, SC);
  ev(`BASE_ITEMS.length=0; DATA.items.forEach(function(i){ BASE_ITEMS.push(i); BASE_ASK[i.id]=i.ask.slice(); });
    S.alloc['B']={m:'t', v:3900001}; seedSplit('C'); S.minInc['E']=250000;
    S.awards['A']={mode:'single', d:FYMON[2][0], day:7}; S.notes['D']='a note with a literal </script> in it';
    applyState(S); MS.years[MS.cur]=S; BANDS_LIST(); MS.bands.find(function(x){ return x.id==='pdm'; }).of='netavail';
    S.band['A']='pdm'; S.band['B']='netavail';
    yearCopy('A', MS.cur+1, 'c'); yearCopy('B', MS.cur+1, 'c'); save(); blCyc='PB'; blYr=MS.cur; cycLock(); 'ok'`);
  const fx = JSON.parse(ev(`JSON.stringify({yrs:Object.keys(MS.years).sort(), cur:MS.cur, cyc:cycReportable().length, note:S.notes.D})`));
  chk('CONTROL: the fixture holds two years (FY27 on screen), a locked cycle and D’s note', J(fx),
    J({ yrs: ['2027', '2028'], cur: 2027, cyc: 1, note: 'a note with a literal </script> in it' }));
  writeFileSync(boardFile, ev('buildSavedHtml()'));
} catch (e) { chk('the fixture board was built and saved', false, say(e)); }

// ── a workbook read the way another program reads it: the zip's central directory, each part inflated, XML parsed for real ─────
const unzip = buf => {
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0 || eocd + 22 > buf.length) throw new Error('no end-of-directory record');
  const n = buf.readUInt16LE(eocd + 10), parts = {};
  let q = buf.readUInt32LE(eocd + 16);
  for (let i = 0; i < n; i++) {
    if (q + 46 > buf.length || buf.readUInt32LE(q) !== 0x02014b50) throw new Error('a central-directory entry is out of bounds');
    const method = buf.readUInt16LE(q + 10), csize = buf.readUInt32LE(q + 20), nLen = buf.readUInt16LE(q + 28),
      xLen = buf.readUInt16LE(q + 30), cLen = buf.readUInt16LE(q + 32), lho = buf.readUInt32LE(q + 42);
    const nm = buf.toString('utf8', q + 46, q + 46 + nLen);
    if (lho + 30 > buf.length) throw new Error(nm + ': its local header is out of bounds');
    const at = lho + 30 + buf.readUInt16LE(lho + 26) + buf.readUInt16LE(lho + 28);
    if (at + csize > buf.length) throw new Error(nm + ': its data is out of bounds');
    const raw = buf.subarray(at, at + csize);
    parts[nm] = (method === 0 ? raw : inflateRawSync(raw)).toString('utf8');
    q += 46 + nLen + xLen + cLen;
  }
  return parts;
};
const DP = new JSDOM('').window.DOMParser;
const xml = (s, what) => { const d = new DP().parseFromString(s, 'application/xml');
  if (d.getElementsByTagName('parsererror').length) throw new Error(what + ' is not well-formed XML'); return d; };
// every cell of a sheet as text, by reference: inline strings, shared strings and numbers
const cellsOf = (parts, sheetPath) => {
  const ss = parts['xl/sharedStrings.xml'] ? [...xml(parts['xl/sharedStrings.xml'], 'sharedStrings').getElementsByTagName('si')].map(s => s.textContent) : [];
  const out = {};
  for (const c of xml(parts[sheetPath], sheetPath).getElementsByTagName('c')) {
    const t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0];
    out[c.getAttribute('r')] = t === 'inlineStr' ? (c.getElementsByTagName('is')[0] || { textContent: '' }).textContent
      : t === 's' ? (ss[+(v && v.textContent)] ?? '') : (v ? v.textContent : '');
  }
  return out;
};

// ── the page ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
const b = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
const open = async (w, theme, file = boardFile) => {
  const ctx = await b.newContext({ viewport: { width: w, height: 900 }, acceptDownloads: true });
  // the theme as a person leaves it ('' is Midnight), and the editor's name the certificate says ran it
  await ctx.addInitScript(([t, who]) => { try { localStorage.setItem('spmtTheme', t); localStorage.setItem('prio27who', who); } catch (e) {} }, [theme, WHO]);
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.dismiss());
  await p.goto('file://' + file);
  await p.waitForFunction(() => typeof render === 'function' && document.documentElement.classList.contains('ui-on'), null, { timeout: 40000 });
  await p.waitForTimeout(600);   // the board's own work after opening (the unsaved mark cleared) runs on the first turns of the loop
  return { p, ctx, errs };
};
// what this check reads to say nothing changed: its own reading, not certifyRun's
const snap = p => p.evaluate(() => JSON.stringify({ plan: JSON.stringify(MS), items: JSON.stringify(DATA.items),
  ls: (function () { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; })(),
  mark: [DIRTY, _baseDirty, _dlOnly], saved: [LASTKNOWN, _saveGen, _sideGen], title: document.title }));
// Reports & exports › Working Documents › Certify This Board, as a person reaches it; the certificate drawn, or why not
// certifyRun() is watched, never changed: what each call handed back (a promise, when the file is reopened in the real frame)
const runFromMenu = async p => {
  await p.evaluate(() => { window.__certRet = []; const run = certifyRun;
    certifyRun = function () { const x = run.apply(this, arguments); window.__certRet.push(!!(x && typeof x.then === 'function')); return x; }; });
  await p.click('#uiNav_rep');
  await p.waitForSelector('#uiRepPanel.open', { timeout: 10000 });
  const wd = p.locator('#uiRepPanel section.uiRs', { has: p.locator('h4', { hasText: 'Working Documents' }) });
  const item = await p.evaluate(() => {
    const secs = [...document.querySelectorAll('#uiRepPanel section.uiRs')], sec = secs.find(x => /^Working Documents/.test((x.querySelector('h4') || {}).textContent || ''));
    const first = sec && sec.querySelector('button.ri'), words = first ? first.cloneNode(true) : null;
    if (words) words.querySelectorAll('.chk, .fmt, .sub').forEach(x => x.remove());
    return { section: sec ? 'Working Documents' : '', first: words ? words.textContent.trim() : '',
      fmt: first ? (first.querySelector('.fmt') || {}).textContent : '', call: first ? first.getAttribute('onclick') : '',
      homes: [...document.querySelectorAll('#uiSide button, #uiSave button, #uiRepPanel button, #uiImpPanel button, #uiDataPanel button')]
        .filter(e => /toggleCert/.test(e.getAttribute('onclick') || '')).length };
  });
  await wd.locator('button.ri').first().click();
  await p.waitForFunction(() => { const bg = document.getElementById('certPanel');
    return !!(bg && bg.classList.contains('open') && (document.getElementById('certDoc') || /could not be run/.test((document.getElementById('certBody') || {}).textContent || ''))); },
    null, { timeout: 180000 });
  return item;
};
const readCert = p => p.evaluate(() => {
  const d = document.getElementById('certDoc'), T = e => (e ? e.textContent : '').trim();
  if (!d) return { drawn: false, body: T(document.getElementById('certBody')) };
  const meta = {}; const dt = [...d.querySelectorAll('.certMeta dt')];
  dt.forEach(x => { meta[T(x)] = T(x.nextElementSibling); });
  return { drawn: true, mark: T(d.querySelector('.certMark')), title: T(d.querySelector('.certT')), meta, sum: T(d.querySelector('.certSum')),
    sumNo: !!d.querySelector('.certSum.certNo'), checks: [...d.querySelectorAll('li.certC')].map(li => ({ ok: li.classList.contains('ok'),
      no: li.classList.contains('no'), head: T(li.querySelector('.certH')), fails: [...li.querySelectorAll('.certF li')].map(T) })),
    note: T(d.querySelector('.certNote')), status: T(document.getElementById('certSay')), titleNow: expTitle(), build: BUILD,
    runs: (window.__certRet || []).slice() };
});
const btn = (p, label) => p.locator('#certBody .certBtns button', { hasText: label });
// Print or save as PDF, pressed: the browser's print is counted (never opened), and the page is read as print media lays it out
const printView = async p => {
  await p.evaluate(() => { window.__printN = 0; window.print = function () { window.__printN++; }; });
  await btn(p, 'Print or save as PDF').click();
  const pr = await p.evaluate(() => [window.__printN, document.documentElement.classList.contains('certPrint')]);
  await p.emulateMedia({ media: 'print' });
  const pv = await p.evaluate(() => {
    const vis = e => { if (!e) return false; const s = getComputedStyle(e); return s.display !== 'none' && s.visibility !== 'hidden' && e.getClientRects().length > 0; };
    const bg = document.getElementById('certPanel'), d = document.getElementById('certDoc');
    const page = Math.round(Math.max(document.documentElement.scrollHeight, innerHeight)), wide = document.documentElement.clientWidth;
    return { shown: [...document.body.children].filter(vis).map(e => e.id ? '#' + e.id : '.' + [...e.classList].join('.')),
      head: vis(bg.querySelector('h3')), btns: vis(bg.querySelector('.certBtns')), doc: vis(d),
      checks: d ? [...d.querySelectorAll('li.certC')].filter(vis).length : 0, ink: d ? getComputedStyle(d).color : '',
      // each CUI line: [which, on the page, shown, its top, its bottom, the page's height, its left, its right, the page's width]
      cui: ['cui-top', 'cui-bottom'].map(k => { const e = document.querySelector('body > .cui.' + k), r = e ? e.getBoundingClientRect() : null;
        return [k, !!e, vis(e), r ? Math.round(r.top) : -1, r ? Math.round(r.bottom) : -1, page,
          r ? Math.round(r.left) : -1, r ? Math.round(r.right) : -1, wide]; }),
      text: document.body.innerText };
  });
  return { pr, pv };
};
const said = {};
// a printed CUI line [.., left, right, page width] is inside the page from side to side and centred on it (to a pixel each side)
const cuiAcross = c => c[6] >= 0 && c[7] <= c[8] && Math.abs(c[6] + c[7] - c[8]) <= 2;

const PLAN = [[1440, 'harbor'], [1024, 'harbor'], [1440, ''], [1024, '']];
for (const [w, theme] of PLAN) {
  const tn = theme || 'midnight', tag = `${w} ${tn === 'harbor' ? 'Harbor' : 'Midnight'}`;
  console.log(`\n${tag}`);
  let pg = null;
  try {
    pg = await open(w, theme); const { p } = pg;
    chk(`${tag} · CONTROL: the theme is the one asked for`, (await p.evaluate(() => document.documentElement.getAttribute('data-theme') || '')) === theme);
    chk(`${tag} · CONTROL: the board is on screen, its requirements with it`,
      await p.evaluate(() => /Req A/.test(document.body.innerText) && document.querySelectorAll('#list .row').length > 0));
    const s0 = await snap(p);
    // A. from the menu, run in the real frame
    const item = await runFromMenu(p);
    chk(`${tag} · A · Certify This Board is Working Documents’ first item, tagged VIEW, and its one home`,
      J(item) === J({ section: 'Working Documents', first: 'Certify This Board', fmt: 'VIEW', call: 'mRun(toggleCert)', homes: 1 }), J(item));
    const C = await readCert(p);
    chk(`${tag} · A · the certificate is drawn`, C.drawn === true, C.body);
    if (C.drawn) {
      chk(`${tag} · A · certifyRun() ran once and answered with a promise: the file was reopened in the real sealed frame`, J(C.runs) === J([true]), J(C.runs));
      chk(`${tag} · A · six checks, in the contract’s order, each ✓ Holds`,
        J(C.checks.map(c => [c.ok, c.head])) === J(WHAT.map(x => [true, '✓ Holds ' + x])), J(C.checks.map(c => [c.ok, c.head, c.fails[0] || ''])));
      chk(`${tag} · A · one line says so, and the box tells a screen reader`, J([C.sum, C.sumNo, C.status]) === J(['✓ Every check holds', false, 'Certificate: Every check holds.']), J([C.sum, C.status]));
      chk(`${tag} · A · under the board’s own title: ORBIT board certificate`, J([C.mark, C.title]) === J([C.titleNow, 'ORBIT board certificate']), J([C.mark, C.title]));
      chk(`${tag} · A · it names the file, the build, who ran it, the appropriation and both years held`,
        J([C.meta.File, C.meta.Build, / by Pat Certifier$/.test(C.meta.Run || ''), C.meta.Appropriation, C.meta['Years checked']])
        === J(['certify-board.html', C.build, true, 'O&M', 'FY27 and FY28 (FY27 on screen)']), J(C.meta));
      chk(`${tag} · A · and no other appropriation to name: this file carries O&M alone`, C.note === '', C.note);
    }
    // B. nothing changed
    const s1 = await snap(p);
    chk(`${tag} · B · running it changed nothing: the plan, the requirements, browser storage and the unsaved mark`, s1 === s0,
      (() => { const a = JSON.parse(s0), c = JSON.parse(s1); return Object.keys(a).filter(k => J(a[k]) !== J(c[k])).join(', '); })());
    if (SHOTS) await p.locator('#certPanel .modal').screenshot({ path: join(SHOTS, `certify-${w}-${tn}.png`) });
    // E. it fits
    const fit = await p.evaluate(() => {
      const m = document.querySelector('#certPanel .modal'), r = m.getBoundingClientRect(), de = document.documentElement;
      return { side: de.scrollWidth <= de.clientWidth, inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
        own: m.scrollWidth <= m.clientWidth,
        small: [...document.querySelectorAll('#certPanel button')].filter(x => x.getClientRects().length)
          .map(x => { const q = x.getBoundingClientRect(); return [x.textContent.trim(), Math.round(q.width), Math.round(q.height)]; })
          .filter(x => x[1] < 24 || x[2] < 24) };
    });
    chk(`${tag} · E · the page does not scroll sideways, the box is inside the window and does not scroll sideways itself`,
      fit.side && fit.inside && fit.own, J(fit));
    chk(`${tag} · E · every button in the box is at least 24 by 24`, fit.small.length === 0, J(fit.small));
    // C. printed alone
    const { pr, pv } = await printView(p);
    chk(`${tag} · C · Print or save as PDF asks the browser to print once, with the certificate marked to print alone`, J(pr) === J([1, true]), J(pr));
    chk(`${tag} · C · under print, body shows the certificate and the CUI marking, nothing else`,
      J(pv.shown.filter(s => !/^\.cui\b/.test(s))) === J(['#certPanel']), J(pv.shown));
    // the board as it ships carries a CUI line at the top and one at the foot (G prints both); a board saved by 💾 Save has lost
    // the foot's (a live fault, not this item's: recovery/v225/notes-W2.md), so here every line the page carries is printed
    chk(`${tag} · C · every CUI line the page carries is printed, the top one at the top, inside the page`,
      pv.cui[0][1] && pv.cui.filter(c => c[1]).every(c => c[2] && c[3] >= 0 && c[4] <= c[5]) && pv.cui[0][3] === 0, J(pv.cui));
    // on screen the lines reach back over the left menu by a negative margin; printed alone, with no menu, that put the top line
    // half a menu off-centre and its left end off the page (found by this check's PDF, fixed in the board's v225w2 print rules)
    chk(`${tag} · C · and each is inside the page from side to side, centred on it`, pv.cui.filter(c => c[1]).every(cuiAcross), J(pv.cui.map(c => [c[0], c[6], c[7], c[8]])));
    if (!pv.cui[1][1] && !said.cuiFoot) { said.cuiFoot = true;
      console.log('  NOTE LIVE FAULT, not counted here: this board, saved by 💾 Save, has no CUI line at the foot of the page (recovery/v225/notes-W2.md)'); }
    chk(`${tag} · C · the box’s heading and buttons are not printed; the certificate and its six checks are, in black`,
      J([pv.head, pv.btns, pv.doc, pv.checks, pv.ink]) === J([false, false, true, 6, 'rgb(0, 0, 0)']), J([pv.head, pv.btns, pv.doc, pv.checks, pv.ink]));
    chk(`${tag} · C · the printed page carries the certificate and no requirement of the board’s`,
      /ORBIT board certificate/.test(pv.text) && /Every check holds/.test(pv.text) && !/Req [A-E]\b/.test(pv.text), pv.text.slice(0, 160));
    if (SHOTS && w === 1440) {
      await p.screenshot({ path: join(SHOTS, `certify-print-${tn}.png`), fullPage: true });
      // and as Chromium saves it as a PDF (the print the browser makes, not an emulation of it), once
      if (theme === 'harbor') { const pdf = await p.pdf({ path: join(SHOTS, 'certify-print.pdf'), format: 'Letter' });
        chk(`${tag} · C · Chromium saves the printed certificate as a PDF`, pdf.subarray(0, 5).toString() === '%PDF-', pdf.subarray(0, 8).toString()); }
    }
    await p.emulateMedia({ media: 'screen' });
    await p.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    chk(`${tag} · C · afterprint takes the mark off: the board prints whole again`, !(await p.evaluate(() => document.documentElement.classList.contains('certPrint'))));
    // D. downloaded. The name is read where the board sets it: headless Chromium on Linux reports any name carrying the board's em
    // dashes as "download" (tools/fydp-frames.mjs found it first), so the download event proves only that the file was handed over.
    await p.evaluate(() => { window.__dlNames = []; const k = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () { if (this.download) window.__dlNames.push(this.download); return k.call(this); }; });
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 30000 }), btn(p, 'Download the certificate').click()]);
    const names = await p.evaluate(() => window.__dlNames.slice()), fp = join(dir, `cert-${w}-${tn}.xlsx`);
    await dl.saveAs(fp);
    chk(`${tag} · D · one workbook, named for the appropriation and the year`,
      names.length === 1 && /^ORBIT Board Certificate — O&M FY27 — \d{4}-\d{2}-\d{2}\.xlsx$/.test(names[0]), J(names));
    try {
      const parts = unzip(readFileSync(fp));
      const sheets = [...xml(parts['xl/workbook.xml'], 'workbook').getElementsByTagName('sheet')].map(s => s.getAttribute('name'));
      chk(`${tag} · D · its one sheet is Certificate`, J(sheets) === J(['Certificate']), J(sheets));
      const cl = cellsOf(parts, 'xl/worksheets/sheet1.xml');
      const rowOf = what => { const k = Object.keys(cl).find(r => /^A\d+$/.test(r) && cl[r] === what); return k ? +k.slice(1) : 0; };
      chk(`${tag} · D · its title row is the board’s title, then ORBIT board certificate`, cl.A1 === C.titleNow + '  —  ORBIT board certificate', cl.A1);
      const got = WHAT.map(x => { const r = rowOf(x); return r ? cl['B' + r] : 'missing'; });
      chk(`${tag} · D · each of the six checks is a row, each “holds ✓”`, J(got) === J(WHAT.map(() => 'holds ✓')), J(got));
      chk(`${tag} · D · and the one line: Every check holds`, Object.values(cl).includes('Every check holds'));
    } catch (e) { chk(`${tag} · D · the workbook could be read as another program reads it`, false, say(e)); }
    // E. Esc closes it
    await p.focus('#certBody .certBtns button >> nth=0');
    await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    chk(`${tag} · E · Esc closes the box`, !(await p.evaluate(() => document.getElementById('certPanel').classList.contains('open'))));
    chk(`${tag} · nothing threw`, pg.errs.length === 0, pg.errs.slice(0, 2).join(' | '));
  } catch (e) { chk(`${tag} · the section ran`, false, say(e)); }
  if (pg) await pg.ctx.close();
}

// ── F. a file that loses a value: the reopen check fails in the real frame, alone, by name ────────────────────────────────────
console.log('\n1440 Harbor, a save that drops a value');
{
  let pg = null;
  try {
    pg = await open(1440, 'harbor'); const { p } = pg;
    await p.evaluate(() => { window.__keep = savedHtmlOf;
      savedHtmlOf = function (appns, cyc, lists) { const A = JSON.parse(JSON.stringify(appns)); delete A[mySlug()].years[MS.cur].notes.D; return window.__keep(A, cyc, lists); }; });
    await runFromMenu(p);
    const C = await readCert(p);
    const fails = C.drawn ? C.checks.filter(c => !c.ok) : [];
    chk('F · the reopen check fails, and no other', C.drawn && J(C.checks.map(c => c.ok)) === J([false, true, true, true, true, true]), J(C.checks || C.body));
    chk('F · it names the year, the requirement, the field and the value lost',
      fails.length === 1 && /^FY27 · .+ \(D\) · notes: “a note with a literal <\/script> in it” on screen, missing after reopening$/.test(fails[0].fails[0] || ''),
      J(fails.map(c => c.fails)));
    chk('F · the box draws it as a failure: ✗ Fails, and one line, 1 check fails',
      J([fails[0] && fails[0].no, fails[0] && fails[0].head.slice(0, 7), C.sum, C.sumNo]) === J([true, '✗ Fails', '✗ 1 check fails', true]), J([C.sum, fails[0] && fails[0].head]));
    if (SHOTS) await p.locator('#certPanel .modal').screenshot({ path: join(SHOTS, 'certify-fails-1440-harbor.png') });
    await p.evaluate(() => { savedHtmlOf = window.__keep; });
    await btn(p, 'Run again').click();
    await p.waitForFunction(() => { const s = document.querySelector('#certDoc .certSum'); return !!s && /Every check holds/.test(s.textContent); }, null, { timeout: 180000 });
    chk('F · CONTROL: with Save’s assembly put back, Run again certifies the board again', true);
    chk('F · nothing threw', pg.errs.length === 0, pg.errs.slice(0, 2).join(' | '));
  } catch (e) { chk('F · the section ran', false, say(e)); }
  if (pg) await pg.ctx.close();
}

// ── G. the board as it ships, opened fresh: its certificate prints with the CUI line at the top and the one at the foot ──────
console.log('\n1440 Harbor, the board as it ships');
{
  let pg = null;
  try {
    pg = await open(1440, 'harbor', FILE); const { p } = pg;
    await runFromMenu(p);
    const C = await readCert(p);
    chk('G · CONTROL: the board as it ships certifies', C.drawn && C.checks.length === 6 && C.checks.every(c => c.ok), J(C.checks || C.body));
    const { pr, pv } = await printView(p);
    chk('G · printed, the certificate alone', J(pr) === J([1, true]) && J(pv.shown.filter(s => !/^\.cui\b/.test(s))) === J(['#certPanel']) && pv.doc, J([pr, pv.shown]));
    chk('G · and both CUI lines with it: the one at the top first, the one at the foot inside the page, each centred on it',
      J(pv.cui.map(c => [c[0], c[1], c[2], c[3] === 0 || c[0] === 'cui-bottom', c[4] <= c[5], cuiAcross(c)]))
      === J([['cui-top', true, true, true, true, true], ['cui-bottom', true, true, true, true, true]]), J(pv.cui));
    if (SHOTS) await p.pdf({ path: join(SHOTS, 'certify-print-as-shipped.pdf'), format: 'Letter' });
    chk('G · nothing threw', pg.errs.length === 0, pg.errs.slice(0, 2).join(' | '));
  } catch (e) { chk('G · the section ran', false, say(e)); }
  if (pg) await pg.ctx.close();
}

await b.close();
console.log(bad ? `\nCERTIFY BROWSER CHECK: ${bad} FAILED` : '\nCERTIFY BROWSER CHECK: ALL CHECKS PASSED');
process.exit(bad ? 1 : 0);
