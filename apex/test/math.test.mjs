// §103 THE MATH HOLDS ON EVERY VIEW (Brad, 13 Dec 2026: "Go on the permanent math test, 184 and 185"). The math review of
// 13 Dec ("Run through all the adds to make sure the math is consistent and accurate across APEX") was a crawl run by hand;
// this is that crawl, kept. It opens the page in Chromium on a plan of invented data (the fixture make_fixture.py writes, its
// BAE report beside it, an invented UFR tracker, a start of the year set, then the fixture's second pull of O&M and Full
// Fund a few days later), visits every view and every option of every picker on it, and reads every table cell by cell,
// by the cents each figure carries (data-c), never by the words drawn. On every state it holds:
//   F  every total row is the sum of the rows above it (subtotal rows set aside), column by column;
//   S  every subtotal row is the sum of its group;
//   L  every tree parent (lvN) is the sum of its children (lvN+1);
//   M  on a month table, Total = Prior Yr + Oct … Sep + FY28+ + No date on every row that spreads by month; every Total
//      column of a row agrees; a Cumulative row is the running sum of the totals row above it and, with No date, ends on
//      the Total;
//   P  no check the page prints of itself (data-want / data-got) disagrees.
// Across views, on the plan as it stands:
//   X  each appropriation page's FY table says what the Overview says, block by block; Unobligated = Approved − Obligated;
//   O  Obligated, Approved and Authorized per block are the fixture's own rows: Obligated the executed rows of the pulls the
//      plan holds (the second pull for O&M and Full Fund); Approved and Authorized the BAE report's in-scope rows, and where
//      the report has nothing for a block, the CCaR plan in both (§ and †) — worked out here from the fixture's manifest,
//      never asked of the page;
//   T  the PMO tabs' Obligated add up to the Overview's, and their Approved and Authorized to the Overview's less the report
//      money no plan event uses (the money every PMO tab's note names, on no PMO tab);
//   W  the workbook, read by openpyxl as Excel would: every TOTAL row is the sum of the rows above it (shares set aside),
//      and its Top-Line sheet says what the Overview says.
// A count of every kind of cell compared is held too, so a crawl that reads nothing cannot pass.
//
//   node apex/test/math.test.mjs                  the page assembled from the sources
//   MATH_HTML=<a built apex.html> node …          the same checks on that page (how each check was shown to fail)
process.env.TZ = 'America/New_York';
import { chromium } from 'playwright-core';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CHROME } from '../../tools/chrome.mjs';
import { pageHtml, scratchDir, checks } from './harness.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const C = checks('math');
const tmp = scratchDir('apex-math-');
const AP_OF = { 'O&M': 'om', 'Full Fund': 'ff', 'Initial Spares': 'sp', 'OPN': 'opn' };
const MONTHS = ['Prior Yr', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep'];
const TOT = /^(TOTAL|Total)\b/;

function py(args) {
  const r = spawnSync('python3', ['-I', ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error('python3 ' + args[0] + ' failed: ' + r.stderr.slice(-800));
  return r.stdout;
}

// every table in the main area, read in the page: a grid of cells with colspans and rowspans laid out, each cell its words
// and its cents (data-c), each row its class, its level and whether it is in the foot
const READ = () => {
  const txt = el => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
  const tables = [];
  for (const t of document.querySelectorAll('#uiMain table')) {
    if (t.closest('[hidden]') || (t.offsetParent === null && getComputedStyle(t).display === 'none')) continue;
    const cap = txt(t.querySelector('caption')) || txt(t.closest('section,div') && t.closest('section,div').querySelector('h3,h2'));
    const grid = tr => { const out = []; for (const c of tr.children) { const n = +c.getAttribute('colspan') || 1; for (let i = 0; i < n; i++) out.push(i === 0 ? c : null); } return out; };
    const headRows = [...t.querySelectorAll('thead tr')];
    const head = headRows.length ? grid(headRows[headRows.length - 1]).map(c => (c ? txt(c) : '')) : [];
    const rows = [], span = [];
    for (const tr of t.querySelectorAll('tr')) {
      if (tr.closest('thead')) continue;
      const g = []; let j = 0;
      const fill = () => { while (span[j] && span[j][1] > 0) { g.push(null); span[j][1]--; j++; } };
      for (const c of tr.children) {
        fill();
        const n = +c.getAttribute('colspan') || 1, rs = +c.getAttribute('rowspan') || 1;
        for (let i = 0; i < n; i++) { g.push(i === 0 ? c : null); if (rs > 1) span[j] = [c, rs - 1]; j++; }
      }
      fill();
      rows.push({ foot: !!tr.closest('tfoot'), cls: tr.className, label: txt(g.find(c => c) || null),
        cells: g.map(c => (c ? { t: txt(c), c: c.hasAttribute('data-c') ? Number(c.getAttribute('data-c')) : null } : null)) });
    }
    tables.push({ id: t.id || '', cap, head, rows });
  }
  const checks = [...document.querySelectorAll('#uiMain [data-want][data-got]')].map(e => ({ want: e.getAttribute('data-want'), got: e.getAttribute('data-got'), t: txt(e).slice(0, 80) }));
  return { tables, checks };
};

const cents = (r, j) => { const c = r.cells[j]; return c && c.c !== null ? c.c : null; };
const where = (s, t, extra) => s.state + ' · ' + (t.id || t.cap.slice(0, 50) || t.head.slice(0, 3).join('/')) + (extra ? ' · ' + extra : '');
const isTot = r => r.foot || /\b(total|tot|antot)\b/.test(r.cls) || TOT.test(r.label);
const isSub = r => /\b(sub)?total\b/i.test(r.label) || /\b(sub|grp|group)\b/.test(r.cls);

const n = { F: 0, S: 0, L: 0, M: 0, P: 0, X: 0, O: 0, T: 0, W: 0, WS: 0 };
const bad = { F: [], S: [], L: [], M: [], P: [], X: [], O: [], T: [], W: [], WS: [] };

// F, S, L, M, P on one state
function foot(s) {
  for (const c of s.checks) { n.P++; if (c.want !== c.got) bad.P.push(s.state + ' · ' + c.t + ': want ' + c.want + ', got ' + c.got); }
  for (const t of s.tables) {
    const rows = t.rows;
    if (!rows.length) continue;
    const ncol = Math.max(...rows.map(r => r.cells.length));
    // F: a total row against the body rows (every row that is neither a total nor a subtotal)
    const tots = rows.filter(isTot), body = rows.filter(r => !isTot(r) && !isSub(r));
    if (tots.length && body.length) {
      for (const tr of tots) for (let j = 0; j < ncol; j++) {
        const v = cents(tr, j); if (v === null) continue;
        const vals = body.map(r => cents(r, j)).filter(x => x !== null);
        if (!vals.length) continue;
        n.F++;
        const sm = vals.reduce((a, b) => a + b, 0);
        if (sm !== v) bad.F.push(where(s, t, tr.label.slice(0, 30) + ' / ' + (t.head[j] || j)) + ': total ' + v + ', rows ' + sm);
      }
    }
    // S: a subtotal row against the rows since the last subtotal
    let grp = [];
    for (const r of rows) {
      if ((isSub(r) && !TOT.test(r.label.slice(0, 5))) || /\b(sub|grp)\b/.test(r.cls)) {
        if (grp.length) r.cells.forEach((c, j) => {
          if (!c || c.c === null) return;
          const vals = grp.map(g => cents(g, j)).filter(x => x !== null);
          if (!vals.length) return;
          n.S++;
          const sm = vals.reduce((a, b) => a + b, 0);
          if (sm !== c.c) bad.S.push(where(s, t, r.label.slice(0, 30) + ' / ' + (t.head[j] || j)) + ': subtotal ' + c.c + ', rows ' + sm);
        });
        grp = [];
      } else if (!(r.foot || TOT.test(r.label))) grp.push(r);
    }
    // L: a tree parent against its children
    rows.forEach((r, k) => {
      const m = /\blv(\d)\b/.exec(r.cls); if (!m) return;
      const L = +m[1], kids = [];
      for (const r2 of rows.slice(k + 1)) {
        const m2 = /\blv(\d)\b/.exec(r2.cls);
        if (!m2 || +m2[1] <= L) break;
        if (+m2[1] === L + 1) kids.push(r2);
      }
      if (!kids.length) return;
      r.cells.forEach((c, j) => {
        if (!c || c.c === null) return;
        const vals = kids.map(x => cents(x, j)).filter(x => x !== null);
        if (!vals.length) return;
        n.L++;
        const sm = vals.reduce((a, b) => a + b, 0);
        if (sm !== c.c) bad.L.push(where(s, t, r.label.slice(0, 30) + ' / ' + (t.head[j] || j)) + ': parent ' + c.c + ', children ' + sm);
      });
    });
    // M: Total = the months, on a table that spreads by month
    const h = t.head;
    if (h.includes('Total') && h.includes('Oct')) {
      const ti = h.map((x, i) => (x === 'Total' ? i : -1)).filter(i => i >= 0);
      const mi = h.map((x, i) => (MONTHS.includes(x) || /^FY\d\d\+$/.test(x) || x === 'No date' ? i : -1)).filter(i => i >= 0);
      for (const r of rows) {
        const tot = cents(r, ti[0]); if (tot === null) continue;
        const parts = mi.map(i => cents(r, i)).filter(x => x !== null);
        if (!parts.length) continue;              // a row whose months are words (the calendar's Awarded / Projected), no figures
        n.M++;
        if (/cumulative/i.test(r.label)) {
          // a running sum of the totals row above it through the dated columns (a month can be negative: money given
          // back); what has no date is its own cell, or, where the slides leave it blank, the totals row's; with the last
          // running figure it makes the Total
          const nd = h.indexOf('No date'), dated = mi.filter(i => i !== nd);
          const above = rows.slice(0, rows.indexOf(r)).reverse().find(x => /total/i.test(x.label) && !/cumulative/i.test(x.label) && cents(x, ti[0]) !== null);
          let acc = 0, off = null;
          if (above) for (const i of dated) {
            acc += cents(above, i) || 0;
            if (cents(r, i) !== null && cents(r, i) !== acc && off === null) off = (t.head[i] || i) + ' ' + cents(r, i) + ' not ' + acc;
          } else off = 'no totals row above it';
          const run = dated.map(i => cents(r, i)).filter(x => x !== null), last = run.length ? run[run.length - 1] : 0;
          let und = nd >= 0 ? cents(r, nd) : null;
          if (nd >= 0 && und === null) und = above ? cents(above, nd) : 0;
          if (off !== null || last + (und || 0) !== tot) bad.M.push(where(s, t, r.label.slice(0, 30)) + ': cumulative ' + (off || JSON.stringify(run) + ', no date ' + und + ', total ' + tot));
          continue;
        }
        const sm = parts.reduce((a, b) => a + b, 0), all = ti.map(i => cents(r, i));
        if (sm !== tot || all.some(x => x !== tot)) bad.M.push(where(s, t, r.label.slice(0, 30)) + ': total ' + JSON.stringify(all) + ', months ' + sm);
      }
    }
  }
}

// a table with Appropriation and FY columns -> 'ap|fy' -> heading -> cents
function fyTable(s) {
  const out = {};
  for (const t of s.tables) {
    if (!t.head.includes('FY') || !t.head.some(x => /Approved|Plan/.test(x))) continue;
    const ai = t.head.indexOf('Appropriation'), fi = t.head.indexOf('FY');
    let ap = null;
    for (const r of t.rows) {
      const a = ai >= 0 && r.cells[ai] ? r.cells[ai].t : null;
      if (a !== null) ap = AP_OF[a] || (/^TOTAL|^Total/.test(a) ? null : ap);
      const f = r.cells[fi];
      if (!f || !/^FY\d\d/.test(f.t) || !ap) continue;
      const row = {};
      t.head.forEach((x, i) => { const v = cents(r, i); if (v !== null) row[x] = v; });
      out[ap + '|' + (2000 + +f.t.slice(2, 4))] = row;
    }
  }
  return out;
}

let browser = null, states = [];
try {
  const FX = join(tmp.dir, 'fx'); mkdirSync(FX);
  py([join(HERE, 'fixture', 'make_fixture.py'), '--out', FX]);
  const man = JSON.parse(readFileSync(join(FX, 'manifest.json'), 'utf8'));
  const BAE = join(tmp.dir, 'Report__BAE_ALL_Services_USAF_and_DoN_2026-01-31_120000.xlsx');
  writeFileSync(BAE, readFileSync(join(FX, 'bae.xlsx')));
  const PAGE = join(tmp.dir, 'apex.html');
  writeFileSync(PAGE, process.env.MATH_HTML ? readFileSync(resolve(process.env.MATH_HTML), 'utf8') : pageHtml());
  browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const cx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  await cx.clock.setFixedTime(new Date('2026-12-05T15:00:00.000Z'));
  const p = await cx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  await p.goto(pathToFileURL(PAGE).href);
  await p.waitForSelector('#uiMain');
  await p.setInputFiles('#uiFile', [join(FX, 'pull-all.xlsx'), BAE]);
  await p.waitForFunction(() => window.SP && SP.state && SP.state.pulls && Object.keys(SP.state.pulls.current || {}).length > 0, null, { timeout: 60000 });
  await p.waitForTimeout(400);
  // the design check's invented UFR tracker, and a start of the year on every appropriation
  await p.evaluate(() => {
    const H = SP.RAW_HEADERS, rows = Object.values(SP.state.pulls.current).flatMap(x => x.rows || []);
    const fy = Math.max(...rows.map(r => +r.c[H.indexOf('FY')]).filter(x => x > 2000));
    const om = (SP.state.pulls.current.om || { rows: [] }).rows;
    const ccars = [...new Set(om.map(r => r.c[H.indexOf('CCaR No')]).filter(Boolean))].slice(0, 4);
    const line = (rank, title, pmo, ccar, c) => ({ ap: 'om', fy, sheet: 'O&M', row: 10 + rank, rank: String(rank), title, pmo, ccar, cents: c.concat([0]),
      total: c.reduce((a, b) => a + b, 0), status: 'Unfunded', exec: rank % 2 ? 'Yes' : 'No', sfcb: rank === 1 ? 'Approved' : '' });
    const lines = ccars.map((cc, i) => line(i + 1, 'Invented requirement ' + (i + 1), 'AV', cc, [4e7 + i * 1e7, 1e7, 0, 2e7 - i * 5e6, 0, 5e6]));
    lines.push(line(lines.length + 1, 'A new unfunded thing', 'PP', 'TS9999', [7e7, 0, 0, 0, 0, 0]));
    SP.setUfr({ ok: true, fy, name: 'UFR FY' + fy + '.xlsx', unit: 1000, tabs: [], notes: [], ignored: [], lines }, '2026-12-05T15:10:00.000Z');
    for (const a of SP.APS) if (SP.state.pulls.current[a.id]) SP.setYearStart(a.id, 'current', '2026-12-05T15:20:00.000Z');
  });
  // the fixture's second pull of O&M and Full Fund, three days on
  await cx.clock.setFixedTime(new Date('2026-12-08T15:00:00.000Z'));
  await p.setInputFiles('#uiFile', [join(FX, 'gen2', 'pull-om.xlsx'), join(FX, 'gen2', 'pull-ff.csv')]);
  await p.waitForFunction(() => SP.state.history && SP.state.history.length > 0 || true);
  await p.waitForTimeout(2500);
  const took = await p.evaluate(() => (SP.state.pulls.current.om || { rows: [] }).rows.length);
  const gen2om = man.gen2.filter(r => r.tab === 'om').length;
  C.eq('the second pull of O&M is the one the plan holds (its rows)', took, gen2om);

  const snap = async name => { const r = await p.evaluate(READ); r.state = name; states.push(r); return r; };
  const go = async v => { await p.evaluate(v => document.querySelector('#uiNav [data-v="' + v + '"]').click(), v); await p.waitForTimeout(300); };
  const opts = sel => p.evaluate(sel => { const s = document.querySelector(sel); return s ? [...s.options].map(o => o.value) : []; }, sel);
  const pick = async (sel, v) => { await p.evaluate(([sel, v]) => { const s = document.querySelector(sel); s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); }, [sel, v]); await p.waitForTimeout(300); };
  const views = await p.evaluate(() => [...document.querySelectorAll('#uiNav [data-v]')].map(b => b.getAttribute('data-v')));
  C.chk('the page lists its views', views.length >= 15, String(views.length));
  for (const v of views) {
    if (v === 'sfwg') continue;                    // the meeting mode: Rack & Stack's figures in a room's type, the UFR view's own
    await go(v);
    await snap(v);
    if (v === 'settings') continue;                // its pickers name budgets, one per row: figures are not totalled there
    const sels = await p.evaluate(() => [...document.querySelectorAll('#uiMain select')].map(s => (s.id ? '#' + s.id : s.getAttribute('data-fkey') ? '#uiMain select[data-fkey="' + s.getAttribute('data-fkey') + '"]' : null)).filter(Boolean));
    for (const s of sels) {
      const os = await opts(s);
      if (os.length > 25) continue;
      for (const o of (v === 'pmos' ? os : os.slice(1))) { await pick(s, o); await snap(v + ' ' + s + '=' + o); }
      if (os.length) await pick(s, os[0]);
    }
    if (v === 'outlook') {
      await p.evaluate(() => document.querySelector('[data-act=olmode][data-m=annual]').click()); await p.waitForTimeout(350);
      await snap('annual');
      for (const s of ['#uiAnAp', '#uiOlPmo']) {
        const os = await opts(s);
        for (const o of os.slice(1)) { await pick(s, o); await snap('annual ' + s + '=' + o); }
        if (os.length) await pick(s, os[0]);
      }
      await p.evaluate(() => document.querySelector('[data-act=olmode][data-m=month]').click()); await p.waitForTimeout(300);
    }
  }
  for (const s of states) foot(s);
  const ST = Object.fromEntries(states.map(s => [s.state, s]));

  // X: each appropriation page against the Overview; U = A − O
  const ov = fyTable(ST.overview);
  C.chk('the Overview lists blocks', Object.keys(ov).length >= 8, Object.keys(ov).join(' '));
  const H4 = ['Approved ($M)', 'Authorized ($M)', 'Obligated ($M)', 'Unobligated ($M)'];
  for (const ap of ['om', 'ff', 'sp', 'opn']) {
    const s = ST[ap];
    if (!C.chk('the ' + ap + ' page was read', !!s)) continue;
    for (const t of s.tables) {
      if (t.head[0] !== 'FY' || t.head[1] !== 'Approved ($M)') continue;
      for (const r of t.rows) {
        const m = /^FY(\d\d)/.exec(r.label); if (!m) continue;
        const k = ap + '|' + (2000 + +m[1]);
        for (const h of H4) {
          const a = cents(r, t.head.indexOf(h)), b = (ov[k] || {})[h];
          if (a === null || b === undefined) continue;
          n.X++;
          if (a !== b) bad.X.push(k + ' ' + h + ': ' + ap + ' page ' + a + ', Overview ' + b);
        }
      }
    }
  }
  for (const [k, v] of Object.entries(ov)) {
    n.X++;
    if (v['Approved ($M)'] - v['Obligated ($M)'] !== v['Unobligated ($M)']) bad.X.push(k + ': Unobligated ' + v['Unobligated ($M)'] + ', Approved − Obligated ' + (v['Approved ($M)'] - v['Obligated ($M)']));
  }

  // O: the Overview against the fixture's own rows (gen1 for Initial Spares and OPN, gen2 for O&M and Full Fund)
  const rowsNow = man.gen1.filter(r => r.ap === 'sp' || r.ap === 'opn').concat(man.gen2.filter(r => r.ap === 'om' || r.ap === 'ff'));
  const add = (o, k, v) => { o[k] = (o[k] || 0) + v; };
  const obl = {}, plan = {}, bApp = {}, bAut = {}, inBae = new Set();
  for (const r of rowsNow) if (!r.bad.length) { add(plan, r.ap + '|' + r.fy, r.cents); if (r.status === 'exec') add(obl, r.ap + '|' + r.fy, r.cents); }
  for (const r of man.bae.gen1) if (r.kind === 'data' && r.scope === 'in' && !r.bad.length) { const k = r.ap + '|' + r.fy; inBae.add(k); add(bApp, k, r.approved); add(bAut, k, r.authorized); }
  C.chk('the fixture gives the report no figure for some block (so § and † are held)', Object.keys(ov).some(k => !inBae.has(k)));
  for (const [k, v] of Object.entries(ov)) {
    const want = { 'Obligated ($M)': obl[k] || 0, 'Approved ($M)': inBae.has(k) ? bApp[k] : plan[k] || 0, 'Authorized ($M)': inBae.has(k) ? bAut[k] : plan[k] || 0 };
    for (const [h, w] of Object.entries(want)) { n.O++; if (v[h] !== w) bad.O.push(k + ' ' + h + ': Overview ' + v[h] + ', the fixture\'s rows ' + w); }
  }

  // T: the PMO tabs add up to the Overview, less what no plan event uses
  const un = await p.evaluate(() => {
    const M = ui_model();                          // the model the page draws (its BAE report as the page reads it)
    return (M.bae && M.bae.unassigned || []).map(u => [u.ap + '|' + u.fy, u.approved, u.authorized]);
  });
  const pmoStates = states.filter(s => /^pmos #uiMain select\[data-fkey="pmo"\]=\d+$/.test(s.state));
  C.chk('every PMO tab was read', pmoStates.length >= 8, String(pmoStates.length));
  const pm = {};
  for (const s of pmoStates) for (const [k, v] of Object.entries(fyTable(s))) {
    pm[k] = pm[k] || { 'Approved ($M)': 0, 'Authorized ($M)': 0, 'Obligated ($M)': 0 };
    for (const h of Object.keys(pm[k])) pm[k][h] += v[h] || 0;
  }
  const unOf = Object.fromEntries(un.map(([k, a, b]) => [k, { 'Approved ($M)': a, 'Authorized ($M)': b }]));
  for (const [k, v] of Object.entries(ov)) {
    for (const h of ['Obligated ($M)', 'Approved ($M)', 'Authorized ($M)']) {
      const got = (pm[k] || {})[h] || 0, want = v[h] - (h === 'Obligated ($M)' ? 0 : ((unOf[k] || {})[h] || 0));
      n.T++;
      if (got !== want) bad.T.push(k + ' ' + h + ': PMO tabs ' + got + ', Overview less unassigned ' + want);
    }
  }

  // W: the workbook as a person downloads it, read by openpyxl
  await go('overview');
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.evaluate(() => document.querySelector('[data-act=export]').click())]);
  const XL = join(tmp.dir, 'book.xlsx'); await dl.saveAs(XL);
  const R = JSON.parse(py([join(HERE, 'xw-read.py'), 'full', XL]));
  const colN = a => [...a].reduce((x, ch) => x * 26 + ch.charCodeAt(0) - 64, 0);
  const num = c => c && typeof c.v === 'number' && !/%/.test(c.fmt || '');
  for (const sh of R.sheets) {
    const grid = [];
    for (const [ref, c] of Object.entries(sh.cells)) { const m = /^([A-Z]+)(\d+)$/.exec(ref); (grid[+m[2]] = grid[+m[2]] || [])[colN(m[1])] = c; }
    const lab = r => { const c = (r || []).find(x => x && typeof x.v === 'string' && x.v.trim()); return c ? c.v : ''; };
    for (let i = 1; i < grid.length; i++) {
      const r = grid[i]; if (!r || !TOT.test(lab(r))) continue;
      const body = [];
      for (let k = i - 1; k >= 1; k--) {
        const r2 = grid[k] || [];
        if (!r2.some(c => c && typeof c.v === 'number')) break;
        if (/\b(sub)?total\b|cumulative/i.test(lab(r2))) continue;
        body.push(r2);
      }
      if (!body.length) continue;
      r.forEach((c, j) => {
        if (!num(c)) return;
        const vals = body.map(x => x[j]).filter(num).map(x => x.v);
        if (!vals.length) return;
        n.W++;
        const sm = vals.reduce((a, b) => a + b, 0);
        if (Math.abs(sm - c.v) > 5e-7 * Math.max(1, Math.abs(c.v))) bad.W.push(sh.title + ' row ' + i + ' ' + lab(r).slice(0, 30) + ' col ' + j + ': ' + c.v + ', rows ' + sm);
      });
    }
  }
  // the Top-Line sheet against the Overview, $M against cents
  {
    const sh = R.sheets[0], grid = [];
    for (const [ref, c] of Object.entries(sh.cells)) { const m = /^([A-Z]+)(\d+)$/.exec(ref); (grid[+m[2]] = grid[+m[2]] || [])[colN(m[1])] = c; }
    const hi = grid.findIndex(r => r && r.some(c => c && c.v === 'FY') && r.some(c => c && typeof c.v === 'string' && /^Approved/.test(c.v)));
    C.chk('the workbook\'s first sheet has a block table', hi > 0, sh.title);
    if (hi > 0) {
      const head = Array.from(grid[hi], c => (c && typeof c.v === 'string' ? c.v.replace(/\s+/g, ' ').trim() : ''));
      const ai = head.findIndex(x => /^Appropriation/.test(x)), fi = head.indexOf('FY');
      let ap = null;
      for (let i = hi + 1; i < grid.length; i++) {
        const r = grid[i]; if (!r) continue;
        if (r[ai] && typeof r[ai].v === 'string' && /^(TOTAL|Total)/.test(r[ai].v)) break;
        if (r[ai] && typeof r[ai].v === 'string') ap = AP_OF[r[ai].v] || (/^TOTAL|^Total/i.test(r[ai].v) ? null : ap);
        const f = r[fi], fy = f && (typeof f.v === 'number' ? f.v : /^FY\d\d$/.test(String(f.v)) ? +String(f.v).slice(2) : NaN);
        if (!Number.isInteger(fy) || !ap) continue;     // the sheet writes the year as 26 (shown FY26)
        const k = ap + '|' + (2000 + fy);
        for (const h of ['Approved ($M)', 'Authorized ($M)', 'Obligated ($M)', 'Unobligated ($M)']) {
          const j = head.findIndex(x => x.startsWith(h.slice(0, h.indexOf(' ('))));
          if (j < 0 || !r[j] || typeof r[j].v !== 'number' || !ov[k] || ov[k][h] === undefined) continue;
          n.WS++;
          if (Math.abs(r[j].v * 1e8 - ov[k][h]) > 0.5) bad.WS.push(k + ' ' + h + ': workbook ' + r[j].v + ' $M, Overview ' + ov[k][h] + ' cents');
        }
      }
    }
  }
  C.eq('no script error on the page', errs, []);
  C.chk('it visited many states', states.length >= 200, String(states.length));
} catch (e) {
  C.chk('the crawl ran to its end', false, String(e && e.stack || e));
} finally {
  if (browser) await browser.close();
  tmp.rm();
}

// each kind of comparison: none failed, and enough were made that a crawl reading nothing could not pass
const FLOOR = { F: 600, S: 200, L: 10000, M: 3000, P: 20, X: 40, O: 30, T: 30, W: 50, WS: 30 };
const WHAT = { F: 'every total row is the sum of its rows', S: 'every subtotal is its group', L: 'every tree parent is its children',
  M: 'Total = the months; a Cumulative row runs the totals row and ends on the Total', P: 'no check the page prints of itself fails', X: 'the appropriation pages say what the Overview says; U = A − O',
  O: 'the Overview is the fixture\'s own rows', T: 'the PMO tabs add up to the Overview less what no plan event uses', W: 'the workbook\'s TOTAL rows are their rows',
  WS: 'the workbook\'s Top-Line sheet says what the Overview says' };
for (const k of Object.keys(FLOOR)) {
  C.chk(k + ' ' + WHAT[k] + ' (' + n[k] + ' compared)', !bad[k].length, bad[k].slice(0, 8).join(' | ') + (bad[k].length > 8 ? ' … and ' + (bad[k].length - 8) + ' more' : ''));
  if (FLOOR[k]) C.chk(k + ' compared at least ' + FLOOR[k], n[k] >= FLOOR[k], String(n[k]));
}
console.log('math: ' + states.length + ' states; compared ' + Object.entries(n).map(([k, v]) => k + ' ' + v).join(', '));
C.done();
