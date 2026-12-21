// EVERY ACTION HAS ONE HOME, ON THE LEFT MENU (v2.00, menu -- Brad, 19 Oct 2026: "Move every top-right menu into the left
// menu, and remove every duplicate, so each action has exactly one home").
//
// Until then the board's actions lived in five places at the top right -- the 💾 Save button, Reports & exports ▾, Data ▾,
// Setup ▾ and 📁 File ▾ -- and three left-menu flyouts (FYDP ▸, Execution ▸, History & recovery ▸) repeated some of them and
// linked to the others. This boots the board in Chromium and checks, against values written out by hand:
//
//   A. REACHED FROM THE LEFT MENU, EXACTLY ONCE. Every left-menu entry is opened the way a person opens it (its flyout, its
//      box, every folded group in it), and every control in it is read for the call it makes. Each call the old menus made
//      (the inventory, $SP/rec/L8/menu/INVENTORY.md) is there exactly as often as WANT says: once, except the three reached two
//      ways on purpose, each named. Nothing else is there, so an item added twice, or a call nothing listed, fails by name.
//      Work kept aside is set, so its three items are drawn.
//   B. CTRL+S SAVES: the same call as the pinned 💾 Save (saveInPlace), and the browser's own "save this page" is held back.
//   C. THE FIVE TOP-BAR CONTROLS ARE GONE -- Save, Reports & exports ▾, Data ▾, Setup ▾, 📁 File ▾ -- and what stays there
//      stays: Appropriation, Fiscal year, the PMO filter, search, Filter, the message line and Help -- and, since v2.13 (item 136),
//      the PPBE cycle beside the fiscal year.
//   D. A PMO COPY: the Save spot is ✉ Submit input (pmoSubmit), reached once; Program offices is not shown and holds
//      nothing. v2.09 (item 127): the copy's own 💾 Save (pmoSaveCopy) sits above it, reached once, and its ▾ offers the
//      copy's own Save a copy (pmoSaveCopyDl), nothing of the board's -- they were listed there, off, until v2.09.
//   F. (Brad, 19 Oct) NO REPEAT ON THE TASK BAR: Bands is on no task-bar control in any mode, nor in its folded Tools menu --
//      the left menu (A) is its one home. (Executive decision, the PowerPoint deck and the Exec synopsis were held here too, until
//      v2.05 removed them, item 114.)
//   G. (v2.05, items 114 and 115; Brad, 23 Oct 2026) NOTHING ON THE LEFT MENU SCROLLS SIDEWAYS AND NO ITEM CARRIES AN ICON: every
//      side panel and box, every folded group in it opened in turn, at 1920, 1440, 1366 and 1024 wide, in the board's font and
//      in the Segoe stand-in -- its scroll width is its width, no item reaches past its edge, and no item's title starts with an
//      icon (a tick, ● and ○ for the theme in use, and … or ▸ at the end are not icons). Four side panels scrolled 6px on v2.04,
//      every hint 22px past its button.
//   E. TEXT ONLY, ALWAYS WIDE, AND FROM THE KEYBOARD ALONE (v2.21, item 152; until then: folded to icons): the menu is 168px of
//      words and nothing folds it; every entry is there, in order, and reached with Tab, Save before them in the header; Enter
//      opens a flyout with the keyboard in it, Tab reaches its items, Esc closes it with the keyboard back on its entry; Enter
//      opens a box the same way; Enter on an item runs it and its box gives the keyboard back to the entry; unsaved work shows
//      as the header's brown badge.
//      v2.26 (item 208, option B; Brad, 16 Dec 2026: "I like Option B"): APEX's look and five headings by the job -- Plan, FYDP,
//      Budget Year, Briefing, Board -- each entry under its own, every word capitalised; the four reports FYDP ▸ and Budget Year ▸
//      listed are entries of their own, and Enter on one opens its box with the keyboard in it, Esc closing it back onto the entry;
//      the page on screen carries APEX's 3px blue bar; every entry is 33px; the menu is a card that ends after its last entry.
//   H. ON A PHONE, ONE MENU BUTTON (v2.26, item 208; APEX's CONTRACT §38): at 640px and narrower the menu folds behind #uiNavBtn,
//      which names the page on screen; pressed, it opens two entries to a row, each 42px or more; an entry chosen folds it again
//      with the keyboard on the button, and a box opened from an entry gives the keyboard back to the button.
//
//   node tools/left-menu.mjs [--board FILE]
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { boot, seed } from './export-audit/boot.mjs';
import { CHROME } from './chrome.mjs';
import { withStandin } from './font-standin.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const bi = process.argv.indexOf('--board');
const FILE = resolve(bi >= 0 ? process.argv[bi + 1] : join(ROOT, 'prioritization-board-grid.html'));

let bad = 0;
const chk = (what, ok, detail) => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${detail && !ok ? '   ' + detail : ''}`); };
const J = JSON.stringify;

// ── THE INVENTORY, BY HAND: each call the old menus made, and how many controls on the left menu make it now ─────────────
// A file picker is named by its input (#fullFile); a call with an argument keeps it (themeSetIdx(0)).
const WANT = {
  // Save, pinned at the foot (Ctrl+S is checked on its own, in B)
  saveInPlace: 1,
  // the ▾ beside Save
  publishState: 1,
  fhSaveNew: 1, fhRepick: 1,   // v2.15 W3 (item 146): Save as a new file… and Choose another file…, under the ▾ beside Save
  // History & recovery
  toggleLive: 2,          // TWO ON PURPOSE: History & recovery › Earlier copies… and Setup › Live view… open the same box (the copies are kept in Live view)
  keptPutBack: 2,         // TWO ON PURPOSE: History & recovery › Put back work kept aside…, and the save state's own "↶ work kept aside" notice at the foot, as it was in the context bar
  keptSaveFile: 1, keptDiscard: 1,
  // Program offices
  publishPmoCopy: 1, subOpenReview: 1, "uiPmoLoad('one')": 1, "uiPmoLoad('all')": 1,
  // Audit
  toggleJrnl: 1, showLog: 1, takePen: 1, 'whoAmI(true)': 1,
  // Imports & exports
  '#fullFile': 1, '#stateFile': 1, '#multiFile': 1, exportOneAppn: 1, togglePkg: 1,
  // Setup
  toggleSvcPanel: 1, togglePmo: 1, toggleEnt: 1, toggleBands: 1, toggleRcn: 1,   // v2.19 (item 150): toggleCoa removed with the Chart of Accounts
  toggleSi: 1,
  'themeSetIdx(0)': 1, 'themeSetIdx(1)': 1, 'themeSetIdx(2)': 1, 'themeSetIdx(3)': 1, 'themeSetIdx(4)': 1,
  'uiSetDensity("compact")': 1, 'uiSetDensity("comfortable")': 1, 'uiSetDensity("presentation")': 1,
  toggleDiag: 1,
  toggleUse: 1,           // v2.27 (item 169b): Setup › Usage count…, kept in this browser only
  clearComputer: 1,       // v2.04 (item 106): Setup › Clear this computer…
  // Data
  '#ccarFile': 1, '#budFile': 1, toggleBudReg: 1,
  // v2.24 (item 162): '#srcFile' (the CCaR QPE import) and toggleExw (WBS from execution data) went with the pull ORBIT
  // no longer takes
  // v2.19 (item 150): '#aceFile', toggleAce and aceRepShow removed with the Annual Cost Estimate
  // Reports & exports
  togglePf: 1, togglePlans: 1, crExport: 1, exportExcel: 1, exportCSV: 1,   // v2.05 (item 114): the deck, the synopsis and Executive Decision are gone
  fydpPickExport: 1, exportCycCompare: 1,   // v2.04 (item 112): 📊 FYDP Spend Plan (Excel) opens the plan picker first
  exportSrc: 1,   // v2.19 (item 150): toggleIds, exportCoa and exportAceTieout removed with their features
  toggleCert: 1,  // v2.25 W2 (item 168): Reports & exports › Working Documents › Certify This Board
  linkOpen: 1, linkSet: 1,
  // v2.19 (item 150): aiExport, '#aiFile' and aiOpen removed with the AI review
  // FYDP: Five-Year Spend Plan and PPBE Budget Positions -- views, entries of their own since v2.26 (item 208), FYDP ▸'s items until
  // then; an entry runs its call itself, and is read by what it runs (harvest)
  toggleFydp: 1, toggleP2: 1,
  // v2.19 (item 150): toggleSp, toggleFlow, toggleFdc and toggleFit removed with the Spruills, the Funds Flow, FYDP Disconnects
  // and Fit to the PPBE position (its figures are Needs attention's list of the overs)
  // Budget Year: Spend Plan Forecast and CR Cash Needs -- views, entries of their own since v2.26 (item 208); Budget Year ▸'s items
  // until then (it was Execution ▸ until v2.24 -- ⚖ Reprogramming Actions, and the ATR/BTR log export above,
  // went with the tracker in v2.02, and Active Year Execution (toggleEx), QPE coverage (toggleQpe) and ORBIT vs CCaR
  // (toggleDiv) in v2.24, item 162)
  toggleFc: 1, toggleCr: 1,
};
// The left menu's own furniture, which runs no action of the board's: opening and closing its entries and boxes, a group's
// heading, the fold.
const FURNITURE = /^(uiGo\(|uiRailToggle\(|uiImpClose\(|uiRepClose\(|uiDataClose\(|event\.stopPropagation\(\);menuGrp\()/;
// The call a control makes, as WANT names it
const callOf = h => {
  let s = String(h || '').replace(/\s+/g, ' ').trim().replace(/^uiFlyClose\(\);\s*/, '');
  const m = /^mRun\((.*)\)$/.exec(s); if (m) s = m[1].trim();
  let x;
  if ((x = /^\(\)=>document\.getElementById\('([^']+)'\)\.click\(\)$/.exec(s))) return '#' + x[1];
  if ((x = /^function\(\)\{ ?(themeSetIdx\(\d\)|uiSetDensity\("[a-z]+"\)) ?;?\}$/.exec(s))) return x[1];
  if (/^\(\)=>\{whoAmI\(true\);render\(\);\}$/.test(s)) return 'whoAmI(true)';
  if ((x = /^([A-Za-z_$][\w$]*)\(\)$/.exec(s))) return x[1];
  return s;
};

const b = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
const open = async (file, w = 1440, init) => {
  const ctx = await b.newContext({ viewport: { width: w, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('spmtTheme', 'harbor'); localStorage.removeItem('prio27uiRail'); } catch (e) {} });
  if (init) await ctx.addInitScript(init);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.dismiss());
  await p.goto('file://' + file);
  await p.waitForFunction(() => typeof render === 'function' && document.documentElement.classList.contains('ui-on'), null, { timeout: 40000 });
  await p.waitForTimeout(400);
  return { p, ctx, errs };
};
const shut = async p => {
  await p.evaluate(() => { try { uiFlyClose(); } catch (e) {} ['uiImpPanel', 'uiRepPanel', 'uiDataPanel'].forEach(id => { const e = document.getElementById(id); if (e) e.classList.remove('open'); }); });
  // v2.26 (item 208): a report's entry opens the report's own box (the five-year spend plan, PPBE Budget Positions, the forecast, CR
  // Cash Needs), which covers the menu until Esc closes it
  for (let i = 0; i < 4 && await p.evaluate(() => [...document.querySelectorAll('body > .modal-bg[id]')].some(dlgIsOpen)); i++) {
    await p.keyboard.press('Escape'); await p.waitForTimeout(150); }
};
// every entry opened as a person opens it, and every control in it read; a folded group is opened from its heading
const harvest = async p => {
  const got = [];
  // v2.21 (item 152): Save and its ▾ left the menu's foot for the header (#uiSave), as APEX has them; they are read there
  const navs = await p.evaluate(() => [...document.querySelectorAll('#uiSide button[id^="uiNav_"], #uiSave button[id^="uiNav_"]')].filter(e => e.getClientRects().length).map(e => e.id));
  const read = (sel) => p.evaluate(sel => [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length && !e.disabled)
    .map(e => ({ h: e.getAttribute('onclick') || '', t: (e.textContent || '').trim().slice(0, 50) })), sel);
  // v2.26 (item 208): an entry that runs a call itself (the four reports, entries of their own) is read by what it runs: every call
  // WANT names by a plain name is watched while each entry is pressed, and each one made is counted as that entry's
  await p.evaluate(ks => { window.__ran = []; ks.forEach(k => { const f = window[k]; if (typeof f !== 'function' || f.__watched) return;
    const w = function () { window.__ran.push(k); return f.apply(this, arguments); }; w.__watched = true; window[k] = w; }); },
    Object.keys(WANT).filter(k => /^[A-Za-z_$][\w$]*$/.test(k)));
  for (const id of navs) {
    await shut(p);
    await p.evaluate(() => { window.__ran = []; });
    await p.click('#' + id); await p.waitForTimeout(120);
    for (const k of await p.evaluate(() => window.__ran.splice(0))) got.push({ from: id, h: k + '()', t: '(the entry itself)' });
    const where = await p.evaluate(() => { const f = document.querySelector('#uiFly.open'); if (f) return '#uiFly';
      const m = document.querySelector('#uiImpPanel.open, #uiRepPanel.open, #uiDataPanel.open'); return m ? '#' + m.id : ''; });
    if (!where) continue;   // a view: it changes what is on screen, and runs nothing of the old menus'
    const seen = new Set();
    const take = async () => { for (const c of await read(where + ' button')) { const k = c.h + '|' + c.t; if (seen.has(k)) continue; seen.add(k); got.push({ from: id, ...c }); } };
    await take();
    const gs = await p.evaluate(w => [...document.querySelectorAll(w + ' .gh')].map(h => h.getAttribute('data-g')), where);
    for (const g of gs) {
      const was = await p.evaluate(([w, g]) => document.querySelector(w + ' .gh[data-g="' + g + '"]').getAttribute('aria-expanded'), [where, g]);
      if (was !== 'true') { await p.click(`${where} .gh[data-g="${g}"]`); await p.waitForTimeout(100); }
      await take();
    }
  }
  await shut(p);
  // Save, and whatever the save state offers: at the menu's foot until v2.21, in the header since (item 152)
  for (const c of await read('#uiSave button:not([id^="uiNav_"])')) got.push({ from: 'save', ...c });
  return got;
};
const tally = got => { const n = {}; got.forEach(c => { const k = callOf(c.h); if (FURNITURE.test(c.h)) return; n[k] = (n[k] || 0) + 1; }); return n; };

const dir = mkdtempSync(join(tmpdir(), 'orbit-leftmenu-'));
process.on('exit', () => { try { rmSync(dir, { recursive: true, force: true }); } catch {} });

// ── A. every call the old menus made, reached from the left menu, as often as WANT says ──────────────────────────────────
{
  const { p, ctx, errs } = await open(FILE);
  try {
    await p.evaluate(() => { _keptMeta = { t: 1790000000000, why: 'folder', by: 'K Jones' }; syncBtns(); });
    const got = await harvest(p);
    const n = tally(got);
    const keys = [...new Set([...Object.keys(WANT), ...Object.keys(n)])].sort();
    const off = keys.filter(k => (n[k] || 0) !== (WANT[k] || 0)).map(k => `${k}: ${n[k] || 0} (want ${WANT[k] || 0})`
      + (n[k] ? ' — ' + got.filter(c => callOf(c.h) === k).map(c => c.from + ' “' + c.t + '”').join(', ') : ''));
    chk(`A · each of the ${Object.keys(WANT).length} calls the old menus made is on the left menu as often as the inventory says (once; twice for the two named), and nothing else is`,
      // v2.03: 67 since v2.02 removed the ATR/BTR tracker's two calls; this read 69, failing, from v2.02 (outside verify:grid's run)
      // v2.04: 71 -- the three AI review entries (item 109) and Clear this computer (item 106)
      // v2.05: 68 -- the PowerPoint deck, the Exec synopsis and Executive decision removed (item 114)
      // v2.10: 69 -- FYDP › FYDP Disconnects… (item 130)
      // v2.12: 71 -- the cost estimate import's report (item 132) and FYDP › Fit to the PPBE position… (item 134)
      // v2.15 W3: 73 -- Save as a new file… and Choose another file…, under the ▾ beside Save (item 146)
      // v2.19 (item 150): 59 -- 14 calls removed with the cost estimate, the Spruills, FYDP Disconnects, Fit to the PPBE position,
      // the Funds Flow, the Chart of Accounts, the IDS export, the ACE tie-out and the AI review
      // v2.24 (item 162): 54 -- the CCaR QPE import, WBS from execution data, Active Year Execution, QPE coverage and ORBIT vs CCaR
      // v2.25 W2 (item 168): 55 -- Reports & exports › Working Documents › Certify This Board
      // v2.26 (item 208): 55 -- the four reports' calls made by entries of their own, no longer by FYDP ▸'s and Budget Year ▸'s items
      off.length === 0 && Object.keys(WANT).length === 55, off.slice(0, 12).join(' | '));
    chk('A · nothing threw', errs.length === 0, errs.slice(0, 2).join(' | '));
  } catch (e) { chk('A · the section ran on this board', false, String(e.message || e).split('\n')[0].slice(0, 160)); }
  await ctx.close();
}

// ── B. Ctrl+S, and the pinned button: the same call ────────────────────────────────────────────────────────────────────
{
  const { p, ctx, errs } = await open(FILE);
  try {
    await p.evaluate(() => { window.__saves = []; saveInPlace = function () { window.__saves.push('saveInPlace'); };
      window.__prevented = null; window.addEventListener('keydown', e => { if (e.key === 's' || e.key === 'S') window.__prevented = e.defaultPrevented; }); });
    await p.focus('#uiNav_req'); await p.keyboard.press('Control+s'); await p.waitForTimeout(80);
    const k = await p.evaluate(() => ({ saves: window.__saves.slice(), prevented: window.__prevented }));
    chk('B · Ctrl+S runs saveInPlace once, and the browser’s own save of the page is held back', J(k) === J({ saves: ['saveInPlace'], prevented: true }), J(k));
    await p.evaluate(() => { document.getElementById('q').focus(); });
    await p.keyboard.press('Control+s'); await p.waitForTimeout(80);
    chk('B · and from inside a field', J(await p.evaluate(() => window.__saves)) === J(['saveInPlace', 'saveInPlace']), J(await p.evaluate(() => window.__saves)));
    await p.click('#saveBtn'); await p.waitForTimeout(80);
    const c = await p.evaluate(() => ({ saves: window.__saves.length, onclick: document.getElementById('saveBtn').getAttribute('onclick'), text: document.getElementById('saveBtn').textContent.trim() }));
    chk('B · the pinned 💾 Save is the same call', J(c) === J({ saves: 3, onclick: 'saveInPlace()', text: 'Save' }), J(c));
    chk('B · nothing threw', errs.length === 0, errs.slice(0, 2).join(' | '));
  } catch (e) { chk('B · the section ran on this board', false, String(e.message || e).split('\n')[0].slice(0, 160)); }
  await ctx.close();
}

// ── C. the five top-bar controls are gone; what stays, stays ───────────────────────────────────────────────────────────
{
  const { p, ctx, errs } = await open(FILE);
  try {
    const r = await p.evaluate(() => {
      const gone = ['m_share', 'b_share', 'dd_share', 'm_reports', 'b_reports', 'm_data', 'b_data', 'm_setup', 'b_setup'].filter(id => document.getElementById(id));
      const top = document.getElementById('topStack');
      const sb = document.getElementById('saveBtn');
      const words = [...top.querySelectorAll('button')].filter(e => e.getClientRects().length).map(e => (e.textContent || '').replace(/\s+/g, ' ').trim())
        .filter(t => /^(💾 ?)?Save\b|File ▾|Reports|^Data|^Setup/.test(t));
      const shown = id => { const e = document.getElementById(id); return !!(e && e.getClientRects().length); };
      // v2.21 (item 152): Save and the save state are in the header, APEX's place for them; nothing of them is left on the menu
      const hdr = document.querySelector('.hdr');
      return { gone, saveInHdr: !!(sb && sb.closest('.hdr #uiSave')), stateInHdr: !!(hdr && hdr.querySelector('#uiSave #saveState')), onMenu: !!document.querySelector('#uiSide #saveBtn, #uiSide #saveState, #uiSide .uiSave'),
        words: words.filter(t => !/^(💾 ?)?Save\b/.test(t)),
        kept: ['appnSel', 'b_fy', 'b_cyc', 'b_pmo', 'q', 'b_view', 'helpBtn'].filter(shown), status: !!document.querySelector('#topStack #shareStat') && !!document.querySelector('#topStack #statBtn') };
    });
    chk('C · Reports & exports ▾, Data ▾, Setup ▾ and 📁 File ▾ are not in the page, and no button at the top says them',
      J([r.gone, r.words]) === J([[], []]), J(r));
    chk('C · Save and the save state are in the header (v2.21, item 152), and not on the left menu', r.saveInHdr && r.stateInHdr && !r.onMenu, J(r));
    // v2.13 (item 136): and the PPBE cycle (#b_cyc), which replaced the Cycle control the left menu's boot put at the bar's start
    chk('C · Appropriation, Fiscal year, the PPBE cycle, the PMO filter, search, Filter, Help and the message line stay', J([r.kept, r.status]) === J([['appnSel', 'b_fy', 'b_cyc', 'b_pmo', 'q', 'b_view', 'helpBtn'], true]), J(r));
    chk('C · nothing threw', errs.length === 0, errs.slice(0, 2).join(' | '));
  } catch (e) { chk('C · the section ran on this board', false, String(e.message || e).split('\n')[0].slice(0, 160)); }
  await ctx.close();
}

// ── D. a PMO copy: Submit input in the Save spot; Program offices hidden ───────────────────────────────────────────────
{
  let copyFile = '';
  try {
    // a copy published the way Program offices › Publish PMO copy… publishes one, from a board with synthetic requirements
    const SVCN = ['USAF', 'ANG', 'AFRC'];
    const items = Array.from({ length: 6 }, (_, i) => ({ id: 'R' + i, grp: ['PSM', 'ATL'][i % 2], team: 't', sect: '', custom: false,
      title: 'Requirement ' + i, event: 'Ev ' + i, ccar: 'CC' + i, fy26: SVCN.map(() => 0), ask: SVCN.map((_, j) => (i + 1) * (j + 1) * 100000), alloc: null }));
    const { ev } = boot({ html: readFileSync(FILE, 'utf8') });
    seed(ev, { services: SVCN, items, disc: [5000000, 1000000, 500000], mand: [1000000, 300000, 200000], order: items.map(x => x.id) });
    ev(`BASE_ITEMS.length=0; DATA.items.forEach(function(i){ BASE_ITEMS.push(i); BASE_ASK[i.id]=i.ask.slice(); }); applyState(S); save(); 'ok'`);
    const html = ev(`(function(){ let cap=null; const _B=window.Blob;
      window.Blob=function(pt,o){ if(!cap && o && o.type==='text/html') cap=String(pt[0]); return new _B(pt,o); };
      window.confirm=function(){ return true; }; try{ localStorage.setItem('prio27who','BLL'); }catch(e){}
      try{ publishPmoCopy(); }catch(e){} window.Blob=_B; return cap||''; })()`);
    copyFile = join(dir, 'copy.html'); writeFileSync(copyFile, html);
    chk('D · a PMO copy was published from a board with synthetic requirements', /"sandbox"|pubMode/.test(html) && html.length > 100000, 'length ' + html.length);
  } catch (e) { chk('D · a PMO copy could be published', false, String(e.message || e).split('\n')[0].slice(0, 160)); }
  if (copyFile) {
    const { p, ctx, errs } = await open(copyFile);
    try {
      const r = await p.evaluate(() => {
        const sb = document.getElementById('saveBtn'), po = document.getElementById('uiNav_pmo');
        return { sandbox: !!SANDBOX, hdr: !!(sb && sb.closest('.hdr #uiSave')), text: sb && sb.textContent.trim(), onclick: sb && sb.getAttribute('onclick'),
          pmoShown: !!(po && po.getClientRects().length), offices: (document.getElementById('dd_offices') || {}).innerHTML };
      });
      chk('D · the copy opens as a PMO copy, and the Save spot in the header is ✉ Submit input, pmoSubmit()',
        J(r.sandbox) === 'true' && r.hdr && r.text === '✉ Submit input' && r.onclick === 'pmoSubmit()', J(r));
      chk('D · Program Offices is not shown, and holds nothing', r.pmoShown === false && r.offices === '', J(r));
      const n = tally(await harvest(p));
      chk('D · ✉ Submit input is reached once; Publish PMO copy, Review submittals and the submittal loading not at all',
        J([n.pmoSubmit || 0, n.publishPmoCopy || 0, n.subOpenReview || 0, n["uiPmoLoad('one')"] || 0, n["uiPmoLoad('all')"] || 0]) === J([1, 0, 0, 0, 0]), J(n));
      // v2.09 (item 127): the copy's own Save, once, and its own Save a copy, once; the board's Save and Save a copy not at all
      chk('D · the copy’s 💾 Save and its Save a copy are each reached once, the board’s Save and Save a copy not at all',
        J([n.pmoSaveCopy || 0, n.pmoSaveCopyDl || 0, n.saveInPlace || 0, n.publishState || 0]) === J([1, 1, 0, 0]), J(n));
      // v2.19 (item 150): the check that a copy does not offer FYDP Disconnects removed with its feature
      await p.click('#uiNav_save'); await p.waitForTimeout(120);
      const off = await p.evaluate(() => [...document.querySelectorAll('#uiFly.open button.mi')].map(e => [e.getAttribute('onclick'), (e.querySelector('.sub') || {}).textContent]));
      // v2.09 (item 127): it listed the board's Save and Save a copy, off ("turned off in a PMO copy"); the copy saves now
      chk('D · under ▾, the copy’s own Save a copy, which downloads the office’s file',
        J(off) === J([['mRun(pmoSaveCopyDl)', 'downloads your office’s file, to hand on or keep']]), J(off));
      chk('D · nothing threw', errs.length === 0, errs.slice(0, 2).join(' | '));
    } catch (e) { chk('D · the section ran on the copy', false, String(e.message || e).split('\n')[0].slice(0, 160)); }
    await ctx.close();
  }
}

// ── E. the menu, text only and always wide, and from the keyboard alone ─────────────────────────────────────────────────
// v2.21 (item 152; Brad, 24 Nov 2026: "Text only, always wide"): the fold to a 64px rail of icons is gone with the icons -- APEX's
// menu is words. Until v2.21 this section folded the menu with ‹ and held the rail, its Tab order with Save after the entries, and
// the unsaved dot on the folded Save icon. Save is in the header now, before the menu in the page and in Tab order.
{
  const { p, ctx, errs } = await open(FILE);
  try {
    const r = await p.evaluate(() => {
      const s = document.getElementById('uiSide').getBoundingClientRect();
      const navs = [...document.querySelectorAll('#uiSide button[id^="uiNav_"]')].filter(e => e.getClientRects().length);
      return { fold: !!document.getElementById('uiCollapse'), rail: document.documentElement.classList.contains('ui-rail'), width: Math.round(s.width),
        order: navs.map(e => e.id.slice(6)),
        inside: navs.every(e => { const r = e.getBoundingClientRect(); return r.left >= s.left - 0.5 && r.right <= s.right + 0.5 && r.width >= 24 && r.height >= 24; }),
        words: navs.every(e => (e.textContent || '').trim().length > 2 && /^[A-Z]/.test((e.textContent || '').trim())),
        icons: document.querySelectorAll('#uiSide .uiNi .ic, #uiSide .uiNi svg').length };
    });
    // v2.23 W3: Allocate (item 159), a view, between Funding and FYDP. v2.26 (item 208): the four reports, entries of their own, in
    // the places FYDP ▸ and Budget Year ▸ held
    const ORDER = ['req', 'fund', 'alloc', 'fyplan', 'ppbe', 'cyc', 'fcast', 'crcash', 'brief', 'rep', 'imp', 'data', 'pmo', 'aud', 'hist', 'setup'];
    chk('E · the menu is 168px of words, nothing folds it, and every entry is there in order, 24px or more, starting with its word',
      J(r) === J({ fold: false, rail: false, width: 168, order: ORDER, inside: true, words: true, icons: 0 }), J(r));
    // v2.26 (item 208, option B): APEX's look -- five headings by the job, each entry under its own; every word of a name capitalised
    // (APEX's CONTRACT §56); the page on screen lit with the 3px blue bar (§25), and only it; entries 33px; a card rounded on the right
    // that ends after its last entry; the headings in APEX's lighter shade; the phone's Menu button not shown at this width (H)
    const L = await p.evaluate(() => {
      const side = document.getElementById('uiSide'), sr = side.getBoundingClientRect(), cs = getComputedStyle(side);
      const navs = [...document.querySelectorAll('#uiSide button[id^="uiNav_"]')].filter(e => e.getClientRects().length);
      const lit = navs.filter(e => e.classList.contains('on')), hd = document.querySelector('#uiSide .uiGrp');
      const nb = document.getElementById('uiNavBtn');
      return { groups: [...document.querySelectorAll('#uiSide .uiNg')].map(g => [(g.querySelector('.uiGrp') || {}).textContent, g.getAttribute('aria-label'),
          [...g.querySelectorAll('button[id^="uiNav_"]')].map(e => e.id.slice(6))]),
        title: navs.filter(e => !/^(?:[A-Z][\w-]*|&)(?: (?:[A-Z][\w-]*|&))*$/.test(((e.querySelector('.t') || {}).textContent || '').trim())).map(e => e.id),
        lit: lit.map(e => [e.id, e.getAttribute('aria-current'), getComputedStyle(e).boxShadow]),
        tall: [...new Set(navs.map(e => Math.round(e.getBoundingClientRect().height)))],
        card: [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].join(' '),
        end: Math.round(sr.bottom - navs[navs.length - 1].getBoundingClientRect().bottom), short: sr.bottom < window.innerHeight - 20,
        head: hd && getComputedStyle(hd).color, btn: !!(nb && nb.getClientRects().length) };
    });
    chk('E · five headings by the job, each entry under its own: Plan, FYDP, Budget Year, Briefing, Board (v2.26, item 208)',
      J(L.groups) === J([['Plan', 'Plan', ['req', 'fund', 'alloc']], ['FYDP', 'FYDP', ['fyplan', 'ppbe', 'cyc']], ['Budget Year', 'Budget Year', ['fcast', 'crcash']],
        ['Briefing', 'Briefing', ['brief', 'rep']], ['Board', 'Board', ['imp', 'data', 'pmo', 'aud', 'hist', 'setup']]]), J(L.groups));
    chk('E · every word of every entry’s name starts with a capital, as APEX’s do', J(L.title) === J([]), J(L.title));
    chk('E · the page on screen, and only it, is lit, with APEX’s 3px blue bar down its left edge',
      J(L.lit) === J([['uiNav_req', 'page', 'rgb(5, 87, 149) 3px 0px 0px 0px inset']]), J(L.lit));
    chk('E · every entry is 33px, and the menu is a card rounded on the right that ends after its last entry, its headings in APEX’s lighter shade',
      J([L.tall, L.card, L.end, L.short, L.head, L.btn]) === J([[33], '0px 8px 8px 0px', 10, true, 'rgb(201, 214, 227)', false]),
      J([L.tall, L.card, L.end, L.short, L.head, L.btn]));
    // Tab walks the entries in order; Save and its ▾ come before them, in the header
    await p.focus('#uiNav_req');
    const walk = ['uiNav_req'];
    for (let i = 0; i < ORDER.length; i++) { await p.keyboard.press('Tab'); walk.push(await p.evaluate(() => document.activeElement && document.activeElement.id)); }
    const before = await p.evaluate(() => { const sb = document.getElementById('saveBtn'), m = document.getElementById('uiNav_req');
      return !!(sb && m && (sb.compareDocumentPosition(m) & Node.DOCUMENT_POSITION_FOLLOWING)); });
    chk('E · Tab reaches every entry in order, and 💾 Save (in the header) comes before them', J(walk.slice(0, ORDER.length)) === J(ORDER.map(k => 'uiNav_' + k))
      && !/^(uiNav_|saveBtn)/.test(walk[ORDER.length] || '') && before, J([walk, before]));
    // v2.26 (item 208): a report's own entry -- Enter opens the report's box with the keyboard in it, as FYDP ▸'s and Budget Year ▸'s
    // items did; Esc closes it with the keyboard back on the entry
    const rb = [];
    for (const [k, box] of [['fyplan', 'fydpPanel'], ['ppbe', 'ppPanel'], ['fcast', 'fcPanel'], ['crcash', 'crPanel']]) {
      await p.focus('#uiNav_' + k); await p.keyboard.press('Enter'); await p.waitForTimeout(450);
      const o = await p.evaluate(box => ({ open: [...document.querySelectorAll('body > .modal-bg[id]')].filter(dlgIsOpen).map(b => b.id).join(','),
        inBox: !!(document.activeElement && document.activeElement.closest && document.activeElement.closest('#' + box)) }), box);
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      const c = await p.evaluate(() => ({ open: [...document.querySelectorAll('body > .modal-bg[id]')].filter(dlgIsOpen).map(b => b.id).join(','),
        focus: document.activeElement && document.activeElement.id }));
      rb.push([k, o, c]);
    }
    chk('E · Five-Year Spend Plan, PPBE Budget Positions, Spend Plan Forecast, CR Cash Needs: Enter opens the report’s own box with the keyboard in it; Esc closes it back onto the entry',
      J(rb) === J([['fyplan', { open: 'fydpPanel', inBox: true }, { open: '', focus: 'uiNav_fyplan' }], ['ppbe', { open: 'ppPanel', inBox: true }, { open: '', focus: 'uiNav_ppbe' }],
        ['fcast', { open: 'fcPanel', inBox: true }, { open: '', focus: 'uiNav_fcast' }], ['crcash', { open: 'crPanel', inBox: true }, { open: '', focus: 'uiNav_crcash' }]]), J(rb));
    // a flyout: Enter opens it with the keyboard inside, Tab reaches its items, Esc closes it back onto its entry. An item is named
    // by its own words, without the line under them.
    await p.evaluate(() => { window.own = e => [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim(); });
    await p.focus('#uiNav_aud'); await p.keyboard.press('Enter'); await p.waitForTimeout(150);
    const f1 = await p.evaluate(() => ({ open: document.getElementById('uiFly').classList.contains('open'), exp: document.getElementById('uiNav_aud').getAttribute('aria-expanded'),
      inFly: document.getElementById('uiFly').contains(document.activeElement), first: own(document.activeElement),
      left: Math.round(document.getElementById('uiFly').getBoundingClientRect().left - document.getElementById('uiNav_aud').getBoundingClientRect().right) }));
    const items = [];
    for (let i = 0; i < 3; i++) { await p.keyboard.press('Tab'); items.push(await p.evaluate(() => document.getElementById('uiFly').contains(document.activeElement) ? own(document.activeElement) : 'outside')); }
    await p.keyboard.press('Escape'); await p.waitForTimeout(120);
    const f2 = await p.evaluate(() => ({ open: document.getElementById('uiFly').classList.contains('open'), focus: document.activeElement && document.activeElement.id, exp: document.getElementById('uiNav_aud').getAttribute('aria-expanded') }));
    chk('E · Audit: Enter opens its flyout 6px right of its entry, beside the menu, with the keyboard on its first item; Tab reaches the rest; Esc closes it back onto Audit',
      J([f1, items, f2]) === J([{ open: true, exp: 'true', inFly: true, first: 'Change journal…', left: 6 }, ['Save history', 'Take the pen…', 'My editor name…']   /* v2.05 (item 114): no icons */, { open: false, focus: 'uiNav_aud', exp: 'false' }]), J([f1, items, f2]));
    // Enter on an item runs it: the flyout closes, its box opens with the keyboard in it, and Esc gives the keyboard back to Audit
    await p.focus('#uiNav_aud'); await p.keyboard.press('Enter'); await p.waitForTimeout(150);
    await p.keyboard.press('Enter'); await p.waitForTimeout(400);
    const g1 = await p.evaluate(() => ({ fly: document.getElementById('uiFly').classList.contains('open'), jrnl: !!jrnlOpen,
      inBox: !!(document.activeElement && document.activeElement.closest && document.activeElement.closest('.modal-bg')) }));
    await p.keyboard.press('Escape'); await p.waitForTimeout(250);
    const g2 = await p.evaluate(() => ({ jrnl: !!jrnlOpen, focus: document.activeElement && document.activeElement.id }));
    chk('E · Enter on Change journal… closes the flyout and opens the journal with the keyboard in it; Esc gives the keyboard back to Audit',
      J([g1, g2]) === J([{ fly: false, jrnl: true, inBox: true }, { jrnl: false, focus: 'uiNav_aud' }]), J([g1, g2]));
    // a box: Enter opens Reports & exports with the keyboard in Find; Esc closes it back onto its entry
    await p.focus('#uiNav_rep'); await p.keyboard.press('Enter'); await p.waitForTimeout(250);
    const h1 = await p.evaluate(() => ({ open: document.getElementById('uiRepPanel').classList.contains('open'), focus: document.activeElement && document.activeElement.id }));
    await p.keyboard.press('Escape'); await p.waitForTimeout(250);
    const h2 = await p.evaluate(() => ({ open: document.getElementById('uiRepPanel').classList.contains('open'), focus: document.activeElement && document.activeElement.id }));
    chk('E · Reports & Exports: Enter opens the box with the keyboard in Find; Esc closes it back onto its entry',
      J([h1, h2]) === J([{ open: true, focus: 'mFind' }, { open: false, focus: 'uiNav_rep' }]), J([h1, h2]));
    // unsaved work: the header's save state, APEX's brown badge (v2.21; it was a dot on the folded Save icon)
    const d = await p.evaluate(() => { const ss = document.getElementById('saveState');
      DIRTY = false; syncBtns(); const clean = ss.classList.contains('dirty'); DIRTY = true; syncBtns();
      const dirty = ss.classList.contains('dirty') && /Unsaved changes/.test(ss.textContent) && getComputedStyle(ss).backgroundColor === 'rgb(122, 74, 8)';
      DIRTY = false; syncBtns(); return { clean, dirty }; });
    chk('E · unsaved work shows as the header’s brown “Unsaved changes” badge', J(d) === J({ clean: false, dirty: true }), J(d));
    chk('E · nothing threw', errs.length === 0, errs.slice(0, 2).join(' | '));
  } catch (e) { chk('E · the section ran on this board', false, String(e.message || e).split('\n')[0].slice(0, 160)); }
  await ctx.close();
}

// ── H. on a phone, the menu folds behind one Menu button (v2.26, item 208; APEX's CONTRACT §38) ──────────────────────────────
// The one departure from E's "nothing folds it" (CLAUDE.md §8): at 640px and narrower, where the board is for review only and the
// 16 entries would fill the top of the screen, as APEX folds its own menu there.
{
  const { p, ctx, errs } = await open(FILE, 390);
  try {
    const st = () => p.evaluate(() => {
      const vis = e => !!(e && e.getClientRects().length && e.getBoundingClientRect().height > 0);
      const b = document.getElementById('uiNavBtn'), nis = [...document.querySelectorAll('#uiSide .uiNi')].filter(vis);
      return { btn: vis(b), exp: b && b.getAttribute('aria-expanded'), names: b && (b.querySelector('.nbv') || {}).textContent, menu: vis(document.getElementById('uiSide')),
        n: nis.length, cols: [...new Set(nis.map(e => Math.round(e.getBoundingClientRect().left)))].length, tall: nis.every(e => e.getBoundingClientRect().height >= 42),
        focus: document.activeElement && document.activeElement.id, fits: document.documentElement.scrollWidth <= window.innerWidth };
    });
    const s0 = await st();
    chk('H · at 390px the menu is folded behind the Menu button, which names the page on screen',
      J(s0) === J({ btn: true, exp: 'false', names: 'Requirements', menu: false, n: 0, cols: 0, tall: true, focus: s0.focus, fits: true }), J(s0));
    await p.focus('#uiNavBtn'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
    const s1 = await st();
    chk('H · Enter on it opens the menu: all 16 entries, two to a row, each 42px or more, nothing wider than the screen',
      J(s1) === J({ btn: true, exp: 'true', names: 'Requirements', menu: true, n: 16, cols: 2, tall: true, focus: 'uiNavBtn', fits: true }), J(s1));
    await p.focus('#uiNav_fund'); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
    const s2 = await st();
    chk('H · Funding chosen: the menu folds, and the button names Funding with the keyboard on it',
      J(s2) === J({ btn: true, exp: 'false', names: 'Funding', menu: false, n: 0, cols: 0, tall: true, focus: 'uiNavBtn', fits: true }), J(s2));
    await p.click('#uiNavBtn'); await p.waitForTimeout(200);
    await p.click('#uiNav_crcash'); await p.waitForTimeout(500);
    const s3 = await p.evaluate(() => ({ fold: !document.documentElement.classList.contains('ui-navopen'), open: [...document.querySelectorAll('body > .modal-bg[id]')].filter(dlgIsOpen).map(b => b.id).join(','),
      inBox: !!(document.activeElement && document.activeElement.closest && document.activeElement.closest('#crPanel')) }));
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    const s4 = await p.evaluate(() => ({ open: [...document.querySelectorAll('body > .modal-bg[id]')].filter(dlgIsOpen).map(b => b.id).join(','), focus: document.activeElement && document.activeElement.id }));
    chk('H · CR Cash Needs chosen: the menu folds and the box opens with the keyboard in it; Esc closes it with the keyboard on the Menu button',
      J([s3, s4]) === J([{ fold: true, open: 'crPanel', inBox: true }, { open: '', focus: 'uiNavBtn' }]), J([s3, s4]));
    // a ▸ entry on a phone opens its list where it stands, in the window, the menu left open (the list is the entry's, and the keyboard
    // comes back to the entry); Esc closes the list with the keyboard on Audit; the Menu button folds the menu again
    await p.click('#uiNavBtn'); await p.waitForTimeout(150);
    await p.focus('#uiNav_aud'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
    const s7 = await p.evaluate(() => { const f = document.getElementById('uiFly'), r = f.getBoundingClientRect();
      return { fly: f.classList.contains('open') && r.height > 0, inWin: r.left >= -0.5 && r.right <= innerWidth + 0.5 && r.top >= -0.5 && r.bottom <= innerHeight + 0.5,
        menu: document.documentElement.classList.contains('ui-navopen'), inFly: !!(document.activeElement && document.activeElement.closest && document.activeElement.closest('#uiFly')),
        fits: document.documentElement.scrollWidth <= window.innerWidth }; });
    await p.keyboard.press('Escape'); await p.waitForTimeout(250);
    const s8 = await p.evaluate(() => ({ fly: document.getElementById('uiFly').classList.contains('open'), menu: document.documentElement.classList.contains('ui-navopen'),
      focus: document.activeElement && document.activeElement.id }));
    await p.click('#uiNavBtn'); await p.waitForTimeout(150);
    const s9 = await st();
    chk('H · Audit ▸ chosen: its list opens in the window with the keyboard in it, the menu left open; Esc closes the list with the keyboard on Audit; the Menu button folds the menu',
      J([s7, s8, s9.menu, s9.exp]) === J([{ fly: true, inWin: true, menu: true, inFly: true, fits: true }, { fly: false, menu: true, focus: 'uiNav_aud' }, false, 'false']), J([s7, s8, s9]));
    // wider again, it is never folded: the menu shows, the button does not, and the next phone width opens folded
    await p.click('#uiNavBtn'); await p.waitForTimeout(150);
    await p.setViewportSize({ width: 1024, height: 900 }); await p.waitForTimeout(400);
    const s5 = await st();
    await p.setViewportSize({ width: 390, height: 900 }); await p.waitForTimeout(400);
    const s6 = await st();
    chk('H · opened, then widened to 1024px: no Menu button, the menu shown; narrowed again, it is folded',
      J([s5.btn, s5.menu, s6.btn, s6.exp, s6.menu]) === J([false, true, true, 'false', false]), J([s5, s6]));
    chk('H · nothing threw', errs.length === 0, errs.slice(0, 2).join(' | '));
  } catch (e) { chk('H · the section ran on this board', false, String(e.message || e).split('\n')[0].slice(0, 160)); }
  await ctx.close();
}

// ── F. the task bar repeats no left-menu item, in any mode, nor in its folded Tools menu ────────────────────────────────
{
  const { p, ctx, errs } = await open(FILE);
  try {
    const got = await p.evaluate(() => { const out = {};
      ['review', 'rank', 'fund', 'compare', 'brief', 'alloc'].forEach(m => { uiMode = m; uiApply(); syncBtns(); render();   // v2.23 W3: and Allocate
        out[m] = [...document.querySelectorAll('.tbar [onclick]')].map(e => e.getAttribute('onclick')); });
      uiMode = 'review'; uiApply(); render(); return out; });
    const REPEATS = ['toggleBands'];
    const hits = []; Object.entries(got).forEach(([m, hs]) => hs.forEach(h => { const k = callOf(h); if (REPEATS.includes(k)) hits.push(m + ': ' + h); }));
    chk('F · Bands is on no task-bar control in any mode, nor in its folded Tools menu',
      J(hits) === J([]) && Object.keys(got).length === 6 && got.brief.some(h => callOf(h) === 'briefFull'), J(hits));
    chk('F · nothing threw', errs.length === 0, errs.slice(0, 2).join(' | '));
  } catch (e) { chk('F · the section ran on this board', false, String(e.message || e).split('\n')[0].slice(0, 160)); }
  await ctx.close();
}

// ── G. nothing on the left menu scrolls sideways, and no item carries an icon (v2.05, items 114 and 115) ─────────────────────
{
  const copy = join(dir, 'standin.html');
  writeFileSync(copy, withStandin(readFileSync(FILE, 'utf8')));
  const wide = [], icons = new Set(); let seen = 0;
  for (const [file, font] of [[FILE, 'board font'], [copy, 'Segoe stand-in']]) for (const w of [1920, 1440, 1366, 1024]) {
    const { p, ctx, errs } = await open(file, w);
    try {
      const measure = (where, tag) => p.evaluate(([where, tag]) => {
        const box = where === '#uiFly' ? document.querySelector('#uiFly') : document.querySelector(where + ' .modal');
        const out = { wide: [], icons: [], n: 0 }; if (!box) return out;
        if (box.scrollWidth > box.clientWidth) out.wide.push(tag + ': scrolls sideways, ' + box.scrollWidth + ' inside ' + box.clientWidth);
        const r0 = box.getBoundingClientRect(), right = r0.left + box.clientLeft + box.clientWidth;
        const ICON = /^(?:(?![●○$])[^\p{L}\p{N}\s"'“(])+\s/u;
        box.querySelectorAll('button').forEach(e => {
          if (!e.getClientRects().length) return; out.n++;
          e.querySelectorAll('*').forEach(c => { const r = c.getBoundingClientRect(); if (r.width && r.right > right + 0.5)
            out.wide.push(tag + ': “' + (e.textContent || '').trim().slice(0, 30) + '” reaches ' + Math.round(r.right - right) + 'px past the edge'); });
          if (e.classList.contains('gh') || e.classList.contains('x')) return;
          const b = e.querySelector(':scope > b');
          const t = b ? b.textContent : [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('');
          if (ICON.test(t.trim() + ' ')) out.icons.push(t.trim().slice(0, 30));
        });
        return out; }, [where, tag]);
      const navs = await p.evaluate(() => [...document.querySelectorAll('#uiSide button[id^="uiNav_"]')].filter(e => e.getClientRects().length).map(e => e.id));
      for (const id of navs) {
        await shut(p); await p.click('#' + id); await p.waitForTimeout(120);
        const where = await p.evaluate(() => { const f = document.querySelector('#uiFly.open'); if (f) return '#uiFly';
          const m = document.querySelector('#uiImpPanel.open, #uiRepPanel.open, #uiDataPanel.open'); return m ? '#' + m.id : ''; });
        if (!where) continue;
        const tag = font + ' ' + w + ' ' + id.replace('uiNav_', '');
        const take = r => { seen += r.n; wide.push(...r.wide); r.icons.forEach(i => icons.add(id.replace('uiNav_', '') + ': ' + i)); };
        take(await measure(where, tag));
        const gs = await p.evaluate(w => [...document.querySelectorAll(w + ' .gh')].map(h => h.getAttribute('data-g')), where);
        for (const g of gs) {
          const was = await p.evaluate(([w, g]) => document.querySelector(w + ' .gh[data-g="' + g + '"]').getAttribute('aria-expanded'), [where, g]);
          if (was !== 'true') { await p.click(`${where} .gh[data-g="${g}"]`); await p.waitForTimeout(100); }
          take(await measure(where, tag + ' › ' + g));
        }
      }
      await shut(p);
      if (errs.length) wide.push(tag0(font, w) + ': page error ' + errs[0]);
    } catch (e) { wide.push(font + ' ' + w + ': the section did not run: ' + String(e.message || e).split('\n')[0].slice(0, 120)); }
    await ctx.close();
  }
  chk('G · the side panels and boxes were opened and their items read', seen > 400, 'only ' + seen + ' items read');
  chk('G · nothing on the left menu scrolls sideways, and no item reaches past its edge, at 1920, 1440, 1366 and 1024 in both fonts',
    wide.length === 0, J([...new Set(wide)].slice(0, 6)) + (wide.length > 6 ? ' … ' + wide.length + ' in all' : ''));
  chk('G · no item on the left menu starts with an icon', icons.size === 0, J([...icons].slice(0, 8)) + (icons.size > 8 ? ' … ' + icons.size + ' in all' : ''));
}
function tag0(f, w) { return f + ' ' + w; }

// ── I. A ▸ LIST OPENED WHILE A TOOLBAR MENU IS OPEN STAYS OPEN (v2.27, item 209) ─────────────────────────────────────
// In a browser whose click does not move the keyboard (Safari; Firefox on a Mac) a toolbar menu is still open when a ▸ entry is
// pressed. The list gave the keyboard to its first item, the toolbar's watcher closed its menu and drew the list afresh, and the
// list read its own vanished item as the keyboard leaving: it closed as it opened. Pressed here from script, which moves no
// keyboard, as those browsers do.
{
  const { p, ctx, errs } = await open(FILE);
  try {
    const got = {};
    for (const k of ['pmo', 'aud', 'hist', 'setup']) {
      await shut(p);
      const r = await p.evaluate(async k => {
        const nav = document.getElementById('uiNav_' + k); if (!nav || nav.offsetParent === null) return 'not shown';
        toggleMenu('view');
        const was = openMenu;
        nav.click();
        await new Promise(r => setTimeout(r, 250));
        const f = document.getElementById('uiFly');
        return [was, UI2.fly, !!(f && f.classList.contains('open')), f ? f.querySelectorAll('button').length > 0 : false, openMenu].join(' ');
      }, k);
      got[k] = r;
    }
    chk('I · CONTROL: each list was pressed with the Filter menu open', Object.values(got).every(v => /^view /.test(v)), J(got));
    chk('I · with a toolbar menu open, Program Offices, Audit, History & Recovery and Setup each open their list, with its items, and it stays open',
      J(got) === J({ pmo: 'view pmo true true ', aud: 'view aud true true ', hist: 'view hist true true ', setup: 'view setup true true ' }), J(got));
    chk('I · nothing threw', errs.length === 0, errs.slice(0, 2).join(' | '));
  } catch (e) { chk('I · the section ran on this board', false, String(e.message || e).split('\n')[0].slice(0, 160)); }
  await ctx.close();
}

await b.close();
console.log(bad ? `\n${bad} left-menu check(s) failed\n` : '\nEvery action has one home -- the left menu, or Save in the header -- it works from the keyboard, and the top bar keeps only what it should\n');
process.exit(bad ? 1 : 0);
