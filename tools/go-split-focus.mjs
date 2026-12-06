// Needs attention › Without a WBS › Go to it, on a requirement whose WBS is split across paragraphs, in Chromium (v2.25 W3,
// item 177: the sweep's survivor v212-w2-go-split-hidden).
//
//   node tools/go-split-focus.mjs [--board FILE]
//
// Go to it opens the edit box at the requirement's WBS (attGo -> openEdit(id, 'wbs')). A split WBS is not typed there: the
// box hides the WBS field and shows the split's own button, "Open the WBS split…" (erUpdate), and openEdit hands the keyboard
// to that button (v2.12, item 132). Without the hand-over the keyboard is asked onto the hidden field. A browser refuses to
// focus a field that is not drawn, the box controller then gives the keyboard to the box's first field, the plan event, and
// the person who went to fix the WBS is typing in the wrong field. jsdom has no layout and focuses a hidden field as readily as
// a shown one, so this is checked where the browser decides, with a real pointer and with the keyboard (Enter on the button),
// in Harbor and Midnight, at 1440 and 1024 wide.
// The fixture, built in jsdom through the board's own paths and opened from its saved file:
//   - A: a requirement funded $600,000 on USAF whose WBS is split over two paragraphs, $300,000 and $100,000, so $200,000 of it
//     goes out with the WBS column blank and Without a WBS lists it ("part of its WBS split not yet assigned");
//   - C: a requirement with no WBS at all, which the list also names: its Go to it lands on the WBS field itself (a CONTROL).
// Checks, at each theme and width, for each way in:
//   - the keyboard is on the split's button, inside the edit box, drawn and on screen;
//   - Enter there opens the requirement's WBS split, so what has the keyboard is the way to the fix.
// Controls: the list names A and C, and why; the edit box opens on A; its WBS field is not drawn and the split's button is; C's
// Go to it puts the keyboard on its WBS field; no script error.
// Proved on the board with that hand-over taken out (the v212-w2-go-split-hidden mutant): the keyboard lands on the plan event
// and Enter there opens nothing, so both checks fail in both themes, at both widths and both ways in (16 of 53); every control
// passes there too.
import { chromium } from 'playwright-core';
import { boot, seed } from './export-audit/boot.mjs';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { CHROME } from './chrome.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const bi = process.argv.indexOf('--board');
const FILE = resolve(bi >= 0 ? process.argv[bi + 1] : join(ROOT, 'prioritization-board-grid.html'));
let bad = 0;
const chk = (what, ok, detail) => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${detail && !ok ? '   ' + detail : ''}`); };
const J = (x) => JSON.stringify(x);

// ── THE FIXTURE, IN JSDOM ───────────────────────────────────────────────────────────────────────────────────────────────
const it = (id, grp, ask) => ({ id, grp, team: grp, sect: '', custom: false, title: 'Requirement ' + id + ' — a sustainment line',
  event: 'EV-' + id, ccar: '', fy26: ask.map(() => 0), ask, alloc: null });
const B = boot({ html: readFileSync(FILE, 'utf8') });
seed(B.ev, { services: ['USAF', 'ANG'], items: [it('A', 'AV', [600000, 0]), it('C', 'PSM', [200000, 50000])],
  disc: [2000000, 500000], mand: [0, 0], order: ['A', 'C'] });
B.ev(`window.confirm=function(){ return true; }; window.alert=function(){};
  BASE_ITEMS.length=0; DATA.items.forEach(function(i){ BASE_ITEMS.push(i); BASE_ASK[i.id]=i.ask.slice(); });
  S.bm={disc:S.discSvc, mand:S.mandSvc, adds:[]};
  S.ptype={A:'OGC', C:'OGC'};
  S.wbs={A:[{w:'1.2.1', v:[300000, 0]}, {w:'1.3', v:[100000, 0]}]};
  applyState(S); save(); 'ok'`);
// the list as the board reads it: A for the split's unassigned part, C for having no paragraph
const LIST = `JSON.stringify(attLists().wbs.map(function(r){ return [r.id, Math.round(r.blank), (r.why||[]).join(' · ')]; }))`;
const WANT = J([['A', 200000, 'part of its WBS split not yet assigned'], ['C', 250000, 'no paragraph']]);
chk('control — in jsdom, Without a WBS lists A for its split’s unassigned $200,000 and C for having no paragraph', B.ev(LIST) === WANT, B.ev(LIST));
const dir = mkdtempSync(join(tmpdir(), 'orbit-go-split-'));
const boardFile = join(dir, 'board.html');
writeFileSync(boardFile, B.ev('buildSavedHtml()'));

// where the keyboard is, and whether that element is drawn, inside the edit box and on screen
const KB = () => {
  const a = document.activeElement, r = a && a.getBoundingClientRect ? a.getBoundingClientRect() : null;
  const box = document.getElementById('editPanel');
  return { id: (a && a.id) || (a ? a.tagName.toLowerCase() : ''), text: a ? String(a.textContent || '').trim().slice(0, 40) : '',
    drawn: !!(a && a !== document.body && a.getClientRects().length > 0),
    inBox: !!(a && box && box.contains(a)),
    onScreen: !!(r && r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth) };
};

const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
try {
  for (const theme of ['harbor', '']) {
    for (const width of [1440, 1024]) {
      const tag = `${theme || 'midnight'} ${width}`;
      const ctx = await browser.newContext({ viewport: { width, height: 900 } });
      await ctx.addInitScript(t => { try { localStorage.setItem('spmtTheme', t); } catch (e) {} }, theme);
      const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
      await p.goto('file://' + boardFile);
      await p.waitForFunction(() => typeof render === 'function' && document.querySelectorAll('.row').length > 0, null, { timeout: 40000 });
      await p.waitForTimeout(200);
      const listed = await p.evaluate(LIST);
      chk(`${tag} · control — the board opened from its file lists A and C under Without a WBS, and why`, listed === WANT, listed);

      // opens Without a WBS and returns which "Go to it" is the requirement's, located by its own row's title
      const goIndex = (id) => p.evaluate((id) => {
        window.confirm = function () { return true; };
        erClose(); wbsOpen = null; attShow('wbs');
        const want = dispTitle(itemById(id)), rows = [].slice.call(document.querySelectorAll('#attBody tr'));
        const all = [].slice.call(document.querySelectorAll('#attBody button.attgo'));
        const row = rows.filter(function (tr) { const t = tr.querySelector('td.t'); return t && t.textContent === want; })[0];
        const b = row && row.querySelector('button.attgo');
        return b ? all.indexOf(b) : -1;
      }, id);
      const go = async (id, how) => {
        const n = await goIndex(id);
        if (n < 0) return { found: false };
        const b = p.locator('#attBody button.attgo').nth(n);
        if (how === 'pointer') await b.click();
        else { await b.focus(); await p.keyboard.press('Enter'); }
        await p.waitForTimeout(150);
        return { found: true, kb: await p.evaluate(KB), box: await p.evaluate(() => ({
          open: !!((document.getElementById('editPanel') || {}).classList || { contains() { return false; } }).contains('open'),
          on: typeof erOpen === 'undefined' ? null : erOpen,
          wbsDrawn: !!(document.getElementById('erWbs') && document.getElementById('erWbs').getClientRects().length > 0),
          splitDrawn: !!(document.getElementById('erWbsSplit') && document.getElementById('erWbsSplit').getClientRects().length > 0),
          splitText: (document.getElementById('erWbsSplit') || {}).textContent || '' })) };
      };

      for (const how of ['pointer', 'keyboard']) {
        const g = await go('A', how);
        chk(`${tag} · ${how}: control — A’s Go to it is on the list`, g.found);
        if (!g.found) continue;
        chk(`${tag} · ${how}: control — Go to it opened the edit box on A`, g.box.open && g.box.on === 'A', J(g.box));
        chk(`${tag} · ${how}: control — A’s WBS is split, so its WBS field is not drawn and “Open the WBS split…” is`,
          !g.box.wbsDrawn && g.box.splitDrawn && g.box.splitText === 'Open the WBS split…', J(g.box));
        chk(`${tag} · ${how}: the keyboard is on “Open the WBS split…”, drawn, on screen and inside the edit box`,
          g.kb.id === 'erWbsSplit' && g.kb.drawn && g.kb.onScreen && g.kb.inBox, J(g.kb));
        // Enter where the keyboard is: the split's own editor opens on A (on the mutant the keyboard is not there, so nothing opens)
        await p.keyboard.press('Enter');
        await p.waitForTimeout(150);
        const w = await p.evaluate(() => ({ open: !!(document.getElementById('wbsPanel') && document.getElementById('wbsPanel').classList.contains('open')),
          on: (typeof wbsOpen !== 'undefined' && wbsOpen) ? [wbsOpen.kind, wbsOpen.a] : null }));
        chk(`${tag} · ${how}: Enter there opens A’s WBS split`, w.open && J(w.on) === J(['req', 'A']), J(w));
        await p.evaluate(() => { wbsOpen = null; erClose(); render(); try { dlgSync(); } catch (e) {} });
      }
      // CONTROL: a requirement with no WBS at all goes to its WBS field, which is drawn
      const c = await go('C', 'pointer');
      chk(`${tag} · control — C’s Go to it puts the keyboard on its WBS field, drawn and inside the edit box`,
        c.found && c.kb.id === 'erWbs' && c.kb.drawn && c.kb.inBox, J(c));
      await p.evaluate(() => { erClose(); render(); try { dlgSync(); } catch (e) {} });
      chk(`${tag} · control — no script error`, errs.length === 0, errs.slice(0, 2).join(' | '));
      await ctx.close();
    }
  }
} finally { await browser.close(); rmSync(dir, { recursive: true, force: true }); }
console.log(bad ? `\n${bad} Go-to-the-split check(s) failed`
  : '\nGo to it on a split WBS puts the keyboard on the split’s own button, and Enter there opens the split, in both themes at both widths');
process.exit(bad ? 1 : 0);
