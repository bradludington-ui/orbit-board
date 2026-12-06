// THE CHANGE BRIDGE, IN A BROWSER (v2.25 W1, item 157). What jsdom cannot see -- where the bridge lands in the box, what fits, what
// the keyboard and a real pointer do -- checked in Chromium on a board written through the board's own code in jsdom and opened as a
// saved file, the way a person opens one. PB27 is locked holding FY27 and FY28; the working plan then moves on in FY27 so that every
// step of the bridge has a requirement (the fixture of audit-recon's v2.25 W1 block, with names a person would read), and the change
// journal carries the names of who did what.
//   A. At 1440 and 1024 wide, in Harbor and in Midnight: Cycles & compare › Compare two cycles, A = PB27, B = the working plan. The
//      bridge is the box's first section, above Every year, every figure; neither the page nor the box scrolls sideways; no figure on
//      a tile or a bar is cut; every bar says its figure in words and a bar that took unfunded away is hatched as well as coloured;
//      the end bars stand as high as their figures over the axis the chart names; the year buttons, the bars and Show every change are
//      at least 24 by 24.
//   B. The keyboard: Tab from the A chooser reaches each year button, then every bar, in that order; Enter on a step's bar lists only
//      that step and the keyboard stays on the bar; Space lists every change again; Enter on FY28 shows FY28 (nothing changed) and the
//      keyboard stays on FY28; Esc closes the box.
//   C. A real pointer: a click on a step's bar presses it and narrows the list; a click on Show every change brings every change back.
//   --shots DIR writes the box at each width and theme, and Harbor at 1440 with a step pressed.
//
//   node tools/cmp-bridge.mjs [--board FILE] [--shots DIR]
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, mkdtempSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { CHROME } from './chrome.mjs';
import { boot, seed } from './export-audit/boot.mjs';
import { seedLs } from './cyc-seed.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const FILE = resolve(opt('--board') || join(ROOT, 'prioritization-board-grid.html'));
const SHOTS = opt('--shots') ? resolve(opt('--shots')) : '';
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

// ---- the board: PB27 locked, then the plan moves on (one requirement per step, and the journal says who) ----------------------------
const U = 100000;
const T = { SPL: 'Engine Module Repair Capacity', VAL0: 'Depot Field Team Travel', X1: 'ALIS/ODIN Infrastructure Refresh',
  ANGR: 'Low Observable Restoration Kits', DN: 'Flight Test Instrumentation', UP: 'Training GDOS IT Support', REM: 'Sustainment Fuel (Ferry Flights)',
  LOW: 'Tooling and GSE Calibration', VAL1: 'Supply Chain Data Analytics', SPR: 'Software Maintenance Release' };
const ASK = { SPL: [20 * U, 0, 0], VAL0: [10 * U, 0, 0], X1: [15 * U, 0, 0], ANGR: [0, 18 * U, 0], DN: [30 * U, 0, 0], UP: [40 * U, 0, 0],
  REM: [0, 20 * U + 3, 0], LOW: [10 * U, 0, 0], VAL1: [10 * U, 0, 0], SPR: [5 * U, 5 * U, 0] };
const GRP = { SPL: 'PSM', VAL0: 'PSM', X1: 'ATL', ANGR: 'ATL', DN: 'TSS', UP: 'TSS', REM: 'SE', LOW: 'SE', VAL1: 'LOG', SPR: 'LOG' };
const ORD = ['SPL', 'VAL0', 'X1', 'ANGR', 'DN', 'UP', 'REM', 'LOW', 'VAL1', 'SPR'];
const dir = mkdtempSync(join(tmpdir(), 'orbit-bridge-'));
process.on('exit', () => { try { rmSync(dir, { recursive: true, force: true }); } catch {} });
const board = (() => {
  const { ev } = boot({ html: readFileSync(FILE, 'utf8') });
  seed(ev, { services: ['USAF', 'ANG', 'AFRC'], disc: [100 * U, 20 * U, 12 * U], mand: [0, 10 * U, 0], order: ORD,
    items: ORD.map(id => ({ id, grp: GRP[id], team: GRP[id], sect: '', custom: false, title: T[id], event: T[id], ccar: 'CC' + id,
      fy26: ASK[id].map(() => 0), ask: ASK[id], alloc: null })),
    fsrc: { SPL: { m: 'split', dv: [20 * U, 0, 0], mv: [0, 0, 0] } } });
  ev(`BASE_ITEMS.length=0; DATA.items.forEach(function(i){ BASE_ITEMS.push(i); BASE_ASK[i.id]=i.ask.slice(); });
    try{ localStorage.setItem('prio27who', 'Board Tester'); }catch(e){} applyState(S); save(); render(); 'ok'`);
  const y0 = +ev('MS.cur');
  ev(`window.confirm=function(){ return true; }; switchYear(${y0 + 1}); switchYear(${y0}); blCyc='PB'; blYr=${y0}; cycLock(); 'ok'`);
  const t0 = +ev(`(blGet('PB|${y0}')||{}).ts||0`);
  if (!t0 || ev(`cycHeld('PB|${y0}').join(',')`) !== `${y0},${y0 + 1}`) throw new Error('the fixture could not lock PB holding two years');
  ev(`_jrnlOff=1; S.asks=S.asks||{}; S.band=S.band||{};
    S.asks['VAL0']=[${13 * U},0,0]; S.asks['VAL1']=[${16 * U},0,0]; S.asks['SPR']=[${8 * U},${2 * U},0];
    S.fsrc['SPL']={m:'split', dv:[${12 * U},0,0], mv:[0,0,0]}; S.alloc['VAL1']={m:'t', v:${14 * U}};
    S.removed.push('REM');
    S.custom.push({id:'NEW-1', grp:'PSM', sect:'new', custom:true, title:'Depot Surge Team', event:'Depot Surge Team', ccar:'CCNEW', fy26:[0,0,0],
      ask:[0,0,${30 * U + 1}], alloc:null, from:{pmo:'PSM', nid:'PSM-1'}});
    S.order=['VAL0','X1','SPL','ANGR','UP','DN','VAL1','LOW','NEW-1','SPR'];
    S.band['X1']='pdm';
    if(S.bm && S.bm.disc){ S.bm.disc[1]=${6 * U}; } else { S.discSvc[1]=${6 * U}; }
    applyState(S); MS.years[MS.cur]=S; save(); render(); jrnlSync(); _jrnlOff=0; 'ok'`);
  const JL = [[60000, 'K Jones', ['asks', 'VAL0', 0], 10 * U, 13 * U], [180000, 'R Smith', ['alloc', 'VAL1'], null, { m: 't', v: 14 * U }],
    [240000, 'K Jones', ['asks', 'SPR', 1], 5 * U, 2 * U], [300000, 'P Diaz', ['fsrc', 'SPL', 'dv', 0], 20 * U, 12 * U],
    [360000, 'P Diaz', ['removed', 0], null, 'REM'], [420000, 'Reviewer', ['custom', 'NEW-1'], null, { _b: 400 }],
    [480000, 'B Lee', ['band', 'X1'], null, 'pdm'], [660000, 'K Jones', ['asks', 'VAL1', 0], 10 * U, 16 * U]];
  ev(`${JSON.stringify(JL)}.forEach(function(x){ jrnlAdd({t:${t0}+x[0], by:x[1], fy:${y0}, p:x[2], a:x[3], b:x[4]}); }); save(); 'ok'`);
  const f = join(dir, 'board.html'); writeFileSync(f, ev('buildSavedHtml()')); return { f, y0, key: 'PB|' + y0 };
})();
const FY = y => 'FY' + (y % 100);

let bad = 0;
const chk = (what, ok, detail) => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? '   ' + detail : ''}`); };
const b = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
// a context of its own per width and theme: the theme is seeded from a page of its own, never from an init script (tools/cyc-seed.mjs)
const open = async (w, h, theme) => {
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  await seedLs(ctx, { spmtTheme: theme });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('file://' + board.f);
  await p.waitForFunction(() => typeof render === 'function' && document.querySelectorAll('#list .row').length > 0, null, { timeout: 40000 });
  await p.waitForTimeout(300);
  return { p, ctx, errs };
};
const press = async (p, sel, wait = 250) => { const l = p.locator(sel).first(); await l.scrollIntoViewIfNeeded(); const bb = await l.boundingBox();
  if (!bb) throw new Error('nothing to press: ' + sel); await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.waitForTimeout(wait); };
// the way a person gets there: the left menu's Cycles & compare, the Compare tools' Compare two cycles (below 1100 wide the tools
// fold into the Compare tools menu), then A
const toBridge = async p => {
  await press(p, '#uiNav_cyc', 500);
  if (await p.locator('#t_compare button:has-text("Compare two cycles")').first().isVisible()) await press(p, '#t_compare button:has-text("Compare two cycles")', 500);
  else { await press(p, '#b_modetools', 300); await press(p, '#dd_modetools button:has-text("Compare two cycles")', 500); }
  await p.locator('#cycCmpBody select').first().selectOption(board.key);
  await p.waitForTimeout(400);
};
const rows = p => p.evaluate(() => [...document.querySelectorAll('#cycCmpPanel section.cbr table.cbrlist tbody tr')].map(r => r.getAttribute('data-step')));
const at = p => p.evaluate(() => { const a = document.activeElement; return a && a !== document.body ? (a.id || a.tagName) : 'BODY'; });

// ── A. where it lands, what fits, what a bar says ──────────────────────────────────────────────────────────────────────────────
for (const [w, h] of [[1440, 900], [1024, 768]]) for (const [theme, tn] of [['harbor', 'Harbor'], ['', 'Midnight']]) {
  const tag = `A · ${w} ${tn}`;
  try {
    const { p, ctx, errs } = await open(w, h, theme);
    await toBridge(p);
    const r = await p.evaluate(() => {
      const bx = document.querySelector('#cycCmpPanel.open .modal'), s = bx && bx.querySelector('section.cbr'), se = document.scrollingElement;
      if (!s) return { s: false };
      const after = (x, y) => !!(x && y) && !!(x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING);
      const cut = [...s.querySelectorAll('.cbrv, .cbrt .v, .cbrt .d, .cbrt .w, .cbrk, .cbrl2')].filter(e => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1)
        .map(e => e.className + ':' + e.textContent.slice(0, 16));
      const out = [...s.querySelectorAll('*')].filter(e => e.getClientRects().length && e.getBoundingClientRect().right > s.getBoundingClientRect().right + 1).map(e => e.tagName + '.' + e.className);
      const bars = [...s.querySelectorAll('button.cbrbar')].map(b => { const x = b.querySelector('.cbrbx'), r = b.getBoundingClientRect(), cs = getComputedStyle(x);
        return { id: b.id, fig: (b.querySelector('.cbrv') || {}).textContent || '', cls: x.className.replace('cbrbx', '').trim(), img: cs.backgroundImage !== 'none',
          bh: Math.round(x.getBoundingClientRect().height), w: Math.round(r.width), h: Math.round(r.height), label: b.getAttribute('aria-label') || '' }; });
      const tgt = [...s.querySelectorAll('.cbryr button, button.cbrbar')].map(e => { const r = e.getBoundingClientRect(); return [e.id, Math.round(r.width), Math.round(r.height)]; });
      const mr = bx.getBoundingClientRect();
      return { s: true, theme: document.documentElement.getAttribute('data-theme') || '', h4: (s.querySelector('h4') || {}).textContent || '',
        first: s === bx.querySelector('#cycCmpBody > section, #cycCmpBody h4, #cycCmpBody table') && after(s, bx.querySelector('h4.cbrh2')) && after(s, bx.querySelector('table.cmptot')),
        pageSide: se.scrollWidth - se.clientWidth, boxSide: bx.scrollWidth - bx.clientWidth, secSide: s.scrollWidth - s.clientWidth, inWin: mr.left >= 0 && mr.right <= innerWidth,
        cut, out: out.slice(0, 4), bars, tgt, axis: (s.querySelector('.cbrcht span') || {}).textContent || '' };
    });
    chk(`${tag}: the box opens on the bridge, headed What changed since PB27, above Every year, every figure`, r.s && r.first && r.h4 === 'What changed since PB27'
      && r.theme === theme, JSON.stringify({ s: r.s, first: r.first, h4: r.h4, theme: r.theme }));
    chk(`${tag}: neither the page, the box nor the bridge scrolls sideways; the box is inside the window; nothing stands out of the bridge`,
      r.pageSide <= 0 && r.boxSide <= 1 && r.secSide <= 1 && r.inWin && !r.out.length, JSON.stringify({ page: r.pageSide, box: r.boxSide, sec: r.secSide, inWin: r.inWin, out: r.out }));
    chk(`${tag}: no figure on a tile or a bar, and no chip, is cut`, r.cut.length === 0, JSON.stringify(r.cut));
    const steps = (r.bars || []).slice(1, -1);
    chk(`${tag}: a bar for A, one for each of the six steps, one for B, each with its figure in words`,
      JSON.stringify((r.bars || []).map(x => x.id)) === JSON.stringify(['cbrB-a', 'cbrB-1', 'cbrB-2', 'cbrB-3', 'cbrB-4', 'cbrB-5', 'cbrB-6', 'cbrB-b'])
      && r.bars.every(x => /\$[\d.]+[KMB]?$/.test(x.fig) && /TOTAL unfunded/.test(x.label)), JSON.stringify((r.bars || []).map(x => [x.id, x.fig])));
    chk(`${tag}: colour is never alone -- a step that added unfunded is solid and says +, one that took it away is hatched and says −`,
      steps.length === 6 && steps.every(x => (x.fig[0] === '+' && x.cls === 'u' && !x.img) || (x.fig[0] === '−' && x.cls === 'dn' && x.img)), JSON.stringify(steps.map(x => [x.id, x.fig, x.cls, x.img])));
    // the levels the bridge walks, worked by hand in audit-recon's block: A, then after each step; the tallest is 150px over the axis
    const LV = [5300003, 7100004, 6300001, 6900001, 7700001, 6200001, 7400001], HI = Math.max(...LV);
    const fl = +((/\$([\d,]+)/.exec(r.axis) || [])[1] || 'NaN').replace(/,/g, ''), px = v => Math.round((Math.max(fl, v) - fl) / (HI - fl) * 150);
    const wantH = [px(LV[0])].concat([1, 2, 3, 4, 5, 6].map(k => Math.max(2, px(Math.max(LV[k - 1], LV[k])) - px(Math.min(LV[k - 1], LV[k])))), [px(LV[6])]);
    const gotH = (r.bars || []).map(x => x.bh);
    chk(`${tag}: the chart names where its axis starts, below the lowest level, and every bar stands as high as its figures over it`,
      /^axis starts at \$/.test(r.axis) && fl >= 0 && fl < Math.min(...LV) && gotH.length === 8 && gotH.every((v, i) => Math.abs(v - wantH[i]) <= 1),
      JSON.stringify({ axis: r.axis, got: gotH, want: wantH }));
    chk(`${tag}: every year button and bar is at least 24 by 24`, r.tgt.length === 10 && r.tgt.every(t => t[1] >= 24 && t[2] >= 24), JSON.stringify(r.tgt.filter(t => t[1] < 24 || t[2] < 24)));
    if (SHOTS) await p.screenshot({ path: join(SHOTS, `bridge-${tn.toLowerCase()}-${w}.png`) });
    if (w === 1440 && theme === 'harbor') {
      await press(p, '#cbrB-3', 400);
      const f = await p.evaluate(() => { const l = document.querySelector('#cycCmpPanel .cbrf button'); if (!l) return null; const r = l.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
      chk(`${tag}: Show every change, once a step is pressed, is at least 24 by 24`, !!f && f[0] >= 24 && f[1] >= 24, JSON.stringify(f));
      if (SHOTS) await p.screenshot({ path: join(SHOTS, `bridge-${tn.toLowerCase()}-${w}-step3.png`) });
    }
    chk(`${tag}: nothing threw`, errs.length === 0, errs.slice(0, 2).join(' | '));
    await ctx.close();
  } catch (e) { chk(`${tag}: the section ran`, false, String(e.message || e).split('\n')[0].slice(0, 200)); }
}

// ── B. the keyboard ──────────────────────────────────────────────────────────────────────────────────────────────────────────
try {
  const { p, ctx, errs } = await open(1440, 900, 'harbor');
  await toBridge(p);
  await p.locator('#cycCmpBody select').first().focus();
  const seen = [];
  for (let i = 0; i < 24; i++) { await p.keyboard.press('Tab'); const a = await at(p); if (/^cbr[YB]-/.test(a) && seen.indexOf(a) < 0) seen.push(a); if (a === 'cbrB-b') break; }
  const want = [`cbrY-${board.y0}`, `cbrY-${board.y0 + 1}`, 'cbrB-a', 'cbrB-1', 'cbrB-2', 'cbrB-3', 'cbrB-4', 'cbrB-5', 'cbrB-6', 'cbrB-b'];
  chk('B · Tab from the A chooser reaches each year button, then every bar, in order', JSON.stringify(seen) === JSON.stringify(want), JSON.stringify(seen));
  const all = await rows(p);
  await p.locator('#cbrB-3').focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  const b1 = { pressed: await p.evaluate(() => document.getElementById('cbrB-3').getAttribute('aria-pressed')), rows: await rows(p), at: await at(p) };
  chk('B · Enter on step 3’s bar lists only step 3, says it is pressed, and the keyboard stays on the bar',
    b1.pressed === 'true' && b1.rows.length === 3 && b1.rows.every(x => x === '3') && b1.at === 'cbrB-3', JSON.stringify(b1));
  await p.keyboard.press('Space'); await p.waitForTimeout(300);
  const b2 = { pressed: await p.evaluate(() => document.getElementById('cbrB-3').getAttribute('aria-pressed')), rows: await rows(p), at: await at(p) };
  chk('B · Space on it again lists every change, and the keyboard stays on the bar', b2.pressed === 'false' && JSON.stringify(b2.rows) === JSON.stringify(all)
    && all.length === 10 && b2.at === 'cbrB-3', JSON.stringify(b2));
  await p.locator(`#cbrY-${board.y0 + 1}`).focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  const b3 = await p.evaluate(y => { const s = document.querySelector('#cycCmpPanel section.cbr'), b = document.getElementById('cbrY-' + y), a = document.activeElement;
    return { pressed: b && b.getAttribute('aria-pressed'), sub: ((s && s.querySelector('.cbrsub')) || {}).textContent || '',
      none: s ? [...s.querySelectorAll(':scope > .cbrnote')].map(n => n.textContent).join(' | ') : '', at: a && a.id }; }, board.y0 + 1);
  chk(`B · Enter on ${FY(board.y0 + 1)} shows ${FY(board.y0 + 1)}, where nothing changed, and the keyboard stays on ${FY(board.y0 + 1)}`, b3.pressed === 'true'
    && b3.sub.indexOf(FY(board.y0 + 1) + ' · ') === 0 && /Nothing changed between PB27 and the working plan/.test(b3.none) && b3.at === `cbrY-${board.y0 + 1}`, JSON.stringify(b3));
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  const b4 = await p.evaluate(() => ({ open: document.getElementById('cycCmpPanel').classList.contains('open'), at: document.activeElement && document.activeElement.tagName }));
  chk('B · Esc closes the box and the keyboard is not left inside it', !b4.open && b4.at !== 'BODY', JSON.stringify(b4));
  chk('B · nothing threw', errs.length === 0, errs.slice(0, 2).join(' | '));
  await ctx.close();
} catch (e) { chk('B · the section ran', false, String(e.message || e).split('\n')[0].slice(0, 200)); }

// ── C. a real pointer ────────────────────────────────────────────────────────────────────────────────────────────────────────
try {
  const { p, ctx, errs } = await open(1024, 768, '');
  await toBridge(p);
  const all = await rows(p);
  await press(p, '#cbrB-5', 400);
  const c1 = { pressed: await p.evaluate(() => document.getElementById('cbrB-5').getAttribute('aria-pressed')), rows: await rows(p) };
  chk('C · a click on step 5’s bar presses it and lists only the requirement that moved', c1.pressed === 'true' && JSON.stringify(c1.rows) === '["5"]', JSON.stringify(c1));
  await press(p, '#cycCmpPanel .cbrf button', 400);
  const c2 = { pressed: await p.evaluate(() => document.getElementById('cbrB-5').getAttribute('aria-pressed')), rows: await rows(p) };
  chk('C · a click on Show every change brings every change back', c2.pressed === 'false' && JSON.stringify(c2.rows) === JSON.stringify(all) && all.length === 10, JSON.stringify(c2));
  chk('C · nothing threw', errs.length === 0, errs.slice(0, 2).join(' | '));
  await ctx.close();
} catch (e) { chk('C · the section ran', false, String(e.message || e).split('\n')[0].slice(0, 200)); }

await b.close();
console.log(bad ? `\n${bad} FAILING CHECK(S)` : '\nALL CHECKS PASSED');
process.exit(bad ? 1 : 0);
