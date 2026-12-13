// The plan's saved format, and what an older APEX file does with a plan that holds a start of the year (CONTRACT §85;
// NEXT-VERSION item 180). Brad, 9 Dec 2026: "Yes, log it", then "Go on item 180".
//
// The gap it closes: an APEX file older than the start of the year (§84) takes any format-1 plan whole, and the view-only copy
// it publishes cuts only the pulls it knows, so a start-of-year pull taken into it travelled in that copy with every column.
// An older file cannot be changed. So a plan that holds a start of the year is written as format 2, the one mark every older
// file already refuses by name, changing nothing; a plan that holds none is format 1 as ever. What this file holds:
//   A  this version writes the format from what the plan holds: set, save (2), open again, Clear, save (1 again); one
//      appropriation's start of the year is enough, and the last one cleared ends it;
//   B  a file the build of 2026-12-09.2 saved (format 1, holding a start of the year) is still taken here, whole and by what
//      was typed, and is format 2 from then on;
//   C  two older builds, each read out of this clone's history as the file a person holds (the one before §84, and the last
//      one before this change), refuse the format-2 plan by name at both doors that read another APEX file (SP.takePlan, the
//      whole plan; SP.takeSettings, what was typed), that page unchanged and nothing asked; the same plan with its start of
//      the year cleared is taken there as it always was. And the gap itself, so the refusal is seen to matter: the same plan
//      as format 1 IS taken by the build before §84, and its copy carries the start-of-year pull uncut;
//   D  a format this version does not know (3) is refused at both doors and at opening, naming the formats it reads;
//   E  the view-only copy of a plan holding a start of the year is format 2 and opens; one of a plan with none is format 1;
//   F  the write itself decides, whatever number the plan in memory carries;
//   G  in Chromium, by the real buttons and the bytes on disk: Save here, then the older file's own Import from last version
//      (on a page with no pull, and on one with a pull) and its Import, given the saved file.
// Invented data throughout.
//
//   node apex/test/plan-format.test.mjs
process.env.TZ = 'America/New_York';
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { CHROME } from '../../tools/chrome.mjs';
import { loadTool, pageHtml, scratchDir, checks } from './harness.mjs';

const C = checks('plan-format');
const J = x => JSON.stringify(x);
const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const settle = (ms = 40) => new Promise(res => setTimeout(res, ms));
const HEADERS = ['FY', 'Month', 'CCaR No', 'Title', 'Budget', 'C/L', 'SB', 'Plan Event', 'Date', 'Amount', 'Alloc', 'Event Description', 'OPR', 'PMT PID#', 'Contracting POC', 'Material Lead', 'PM/TPOC',
  'Obligation Category', 'PMO', 'Sub-PMO', 'Category', 'Navy SI Code', 'IPT', 'Spares WBS', 'Quantity', 'CLINs', 'AF EEIC', 'RCN', 'PSR', 'CSR', 'Contract Mod', 'Cost Element'];
const q = v => { const s = v === undefined || v === null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = rows => [HEADERS.join(',')].concat(rows.map(o => HEADERS.map(h => q(o[h])).join(','))).join('\n');
const AV = 'Air Vehicle (AV)';
// OPR is a column a view-only copy does not keep (§35): where a copy still holds 'Desk Lot 1', a pull travelled uncut
const row = (pe, date, k) => ({ FY: 2027, 'CCaR No': 'K1', Title: 'Lark Repair', Budget: 'USAF O&M- Tessa Base Discretionary', 'Plan Event': pe, Date: date, Amount: String(k * 1000), Alloc: 'Forecast', PMO: AV, OPR: 'Desk ' + pe });
const START = [row('Lot 1', '2026-10-15', 100), row('Lot 2', '2026-11-10', 200), row('Lot 3', '2027-03-01', 300)];   // the start of the year
const NOW = [row('Lot 1', '2026-10-15', 100), row('Lot 2', '2026-11-10', 150), row('Lot 3', '2027-06-01', 300)];     // the pull on screen
const NEWER = [row('Lot 1', '2026-10-15', 100), row('Lot 2', '2026-11-10', 150), row('Lot 3', '2027-07-01', 280)];   // a later pull, on the page that takes what was typed
const FF = [{ FY: 2027, 'CCaR No': 'K9', Title: 'Finch Kit', Budget: 'USAF Full Fund- Tessa Base Discretionary', 'Plan Event': 'Kit', Date: '2027-02-01', Amount: '40000', Alloc: 'Forecast', PMO: AV }];
// the plan an older page holds before anything is offered to it: another requirement, so a plan taken over it would show
const OWN = [{ FY: 2027, 'CCaR No': 'H7', Title: 'Heron Overhaul', Budget: 'USAF O&M- Tessa Base Discretionary', 'Plan Event': 'Phase 1', Date: '2027-01-20', Amount: '75000', Alloc: 'Forecast', PMO: AV }];
const T0 = '2026-10-01T13:00:00.000Z', TSET = '2026-10-01T14:00:00.000Z', T1 = '2026-12-08T15:00:00.000Z', TOWN = '2026-12-05T15:00:00.000Z',
  TNEWER = '2026-12-09T15:00:00.000Z', TCOPY = '2026-12-09T16:00:00.000Z';
const om = rows => ({ name: 'om.csv', data: csv(rows) }), ff = { name: 'ff.csv', data: csv(FF) };
const errs = t => t.errors.filter(e => !/^Not implemented: (Window's scrollTo\(\) method|HTMLInputElement\.prototype\.click|HTMLCanvasElement)/.test(String(e)));

// THE OLDER BUILDS, each as the file a person holds: that commit's own built apex.html, read out of this clone's history
const OLDER = [
  { commit: '2df5d7c8', version: '2026-12-07' },     // the last build before the start of the year (§84): the one the gap is in
  { commit: 'd0dff12a', version: '2026-12-09.2' },   // the last build before this change: it keeps a start of the year as format 1
];
function builtAt(commit) {
  if (spawnSync('git', ['-C', REPO, 'cat-file', '-e', commit + '^{commit}']).status !== 0) return null;
  const r = spawnSync('git', ['-C', REPO, 'show', commit + ':apex/apex.html'], { encoding: 'utf8', maxBuffer: 1 << 28 });
  return r.status === 0 && r.stdout ? r.stdout : null;
}
// what every one of them says, word for word (its own st_check, since the first build of 9 Nov 2026)
const REFUSED = name => 'Nothing was taken from “' + name + '”: it was saved by a newer version of this tool (format 2; this page reads format 1).';

// the plan saved in a page's text, read the way any reader of the file would, never through the tool
const TAG = '<script id="spState" type="application/json">';
function stateIn(html) {
  const a = html.indexOf(TAG), b = a < 0 ? -1 : html.indexOf('</script>', a);
  if (a < 0 || b < 0) throw new Error('the page has no saved-plan tag');
  return JSON.parse(html.slice(a + TAG.length, b));
}
// the same page, holding another plan
function withState(html, st) {
  const a = html.indexOf(TAG), b = a < 0 ? -1 : html.indexOf('</script>', a);
  if (a < 0 || b < 0) throw new Error('the page has no saved-plan tag');
  return html.slice(0, a + TAG.length) + J(st).replace(/</g, '\\u003c') + html.slice(b);
}
// one cell of a pull's row, found by the pull's own headings (a heading that is not there fails by name)
function cell(pull, i, head) {
  const k = pull.headers.indexOf(head);
  if (k < 0) throw new Error('the pull has no “' + head + '” column');
  return pull.rows[i].c[k];
}
// a page in jsdom, and its handles. Every question it asks is recorded and answered Yes, so nothing below is refused by a No.
async function page(html) {
  const t = loadTool({ html: html || pageHtml({}) }), W = t.window, doc = W.document, S = t.SP;
  for (let i = 0; i < 200 && !doc.getElementById('uiMain'); i++) await settle(5);
  const asked = [];
  W.confirm = text => { asked.push(String(text)); return true; };
  const imp = async (files, at) => { const r = S.applyImport(await S.parseFiles(files, { now: at })); await settle(60); return r; };
  const said = () => (doc.getElementById('uiMsg') || {}).textContent || '';
  return { t, W, doc, S, asked, imp, said };
}
const fmt = S => [S.state.v, stateIn(S.savedHtml()).v];   // the format in memory, and as a Save would write it

const builds = {};
for (const B of OLDER) builds[B.commit] = builtAt(B.commit);
let fileYS = null, filePlain = null, file9 = null, copyYS = null, copyPlain = null, stYS = null;

// ======== A  THIS VERSION WRITES THE FORMAT FROM WHAT THE PLAN HOLDS
try {
  const A = await page(), S = A.S;
  C.eq('A1 an empty page: format 1, in memory and as written', fmt(S), [1, 1]);
  await A.imp([om(START), ff], T0);
  S.setSettings({ firstFY: 2024 });   // something typed (the page starts at 2025), for the older file to take or not
  C.eq('A2 a pull imported, a setting typed: format 1 still', fmt(S), [1, 1]);
  const r0 = S.setYearStart('om', 'current', TSET);
  C.chk('A3 the start of the year is set for O&M, from the pull of 1 Oct', r0.ok === true && S.yearStartOf('om').importedAt === T0, r0.message);
  C.eq('A3 … and the plan is format 2 from that moment, in memory and as written', fmt(S), [2, 2]);
  await A.imp([om(NOW)], T1);
  C.eq('A4 the next pull comes in: the start of the year stays, and the format with it', [S.yearStartOf('om').importedAt, S.state.pulls.current.om.importedAt].concat(fmt(S)), [T0, T1, 2, 2]);
  fileYS = S.savedHtml(); stYS = stateIn(fileYS);
  C.chk('A5 saved: the file says format 2 and holds the start of the year, its record and its pull with every column',
    stYS.v === 2 && stYS.yearStart.om.setAt === TSET && stYS.pulls.yearStart.om.importedAt === T0 && cell(stYS.pulls.yearStart.om, 0, 'OPR') === 'Desk Lot 1', J([stYS.v, stYS.yearStart]));
  C.eq('A5 … and what the file holds is the plan in memory, whole', J(stYS), J(S.state));
  copyYS = S.viewOnlyHtml(TCOPY);

  const R = await page(fileYS);
  C.chk('A6 opened again: the plan is there with its start of the year, nothing unsaved, no error',
    R.S.state.pulls.current.om.importedAt === T1 && R.S.yearStartOf('om').importedAt === T0 && R.S.isDirty() === false && errs(R.t).length === 0, J([R.said(), errs(R.t)]));
  C.eq('A6 … the page holds what the file holds, format 2', J(R.S.state), J(stYS));
  const r1 = R.S.clearYearStart('om');
  C.chk('A7 Clear: the start of the year is gone', r1.ok === true && R.S.yearStartOf('om') === null, r1.message);
  C.eq('A7 … and the plan is format 1 again, in memory and as written', fmt(R.S), [1, 1]);
  filePlain = R.S.savedHtml();
  const stPlain = stateIn(filePlain);
  C.chk('A8 saved: the file says format 1 and holds no start of the year, neither record nor pull; the plan is otherwise the same',
    stPlain.v === 1 && stPlain.yearStart === undefined && stPlain.pulls.yearStart === undefined && stPlain.pulls.current.om.importedAt === T1 && stPlain.settings.firstFY === 2024
    && J(stPlain.pulls.current) === J(stYS.pulls.current) && J(stPlain.settings) === J(stYS.settings), J([stPlain.v, Object.keys(stPlain), Object.keys(stPlain.pulls)]));
  copyPlain = R.S.viewOnlyHtml(TCOPY);
  R.t.close();

  const R2 = await page(filePlain);
  C.chk('A9 that file opens as a plan with no start of the year, nothing unsaved', R2.S.state.v === 1 && R2.S.yearStartOf('om') === null && R2.S.state.pulls.current.om.importedAt === T1 && R2.S.isDirty() === false && errs(R2.t).length === 0);
  // a plan holds a start of the year when ANY appropriation has one
  const a = R2.S.setYearStart('om', 'current', TSET), b = R2.S.setYearStart('ff', 'current', TSET);
  C.chk('A10 set for O&M and for Full Fund: format 2', a.ok === true && b.ok === true && J(fmt(R2.S)) === '[2,2]', J([a.message, b.message, fmt(R2.S)]));
  R2.S.clearYearStart('om');
  C.eq('A10 … O&M cleared, Full Fund still set: format 2 still', [R2.S.yearStartOf('om'), !!R2.S.yearStartOf('ff')].concat(fmt(R2.S)), [null, true, 2, 2]);
  R2.S.clearYearStart('ff');
  C.eq('A10 … the last one cleared: format 1', [R2.S.yearStartOf('ff')].concat(fmt(R2.S)), [null, 1, 1]);
  R2.t.close();
  A.t.close();
} catch (e) { C.chk('A ran to its end', false, String((e && e.stack) || e).split('\n').slice(0, 4).join(' | ')); }

// ======== F  THE WRITE ITSELF DECIDES. No path on the page leaves the number in memory behind what the plan holds (st_changed
// keeps it); this holds the write, so a path added later that forgets to cannot put a start of the year into a format-1 file.
// The plans below are made by hand and are ones the door would not open: a pull kept with no record, a record with no pull.
try {
  if (C.chk('F needs A’s file with no start of the year', !!filePlain)) {
    const F = await page(filePlain), S = F.S;
    S.state.pulls.yearStart = { om: S.state.pulls.current.om };
    C.eq('F1 a start-of-year pull kept, by hand: memory still says 1, and the file is written as 2', fmt(S), [1, 2]);
    delete S.state.pulls.yearStart;
    S.state.yearStart = { om: { setAt: TSET } };
    C.eq('F2 a record alone: written as 2', fmt(S), [1, 2]);
    delete S.state.yearStart;
    C.eq('F3 neither: written as 1', fmt(S), [1, 1]);
    F.t.close();
  }
} catch (e) { C.chk('F ran to its end', false, String((e && e.stack) || e).split('\n').slice(0, 4).join(' | ')); }

// ======== B  A FILE THE BUILD OF 2026-12-09.2 SAVED: format 1, holding a start of the year. Made by that build itself.
try {
  const B9 = OLDER[1];
  if (C.chk('B the build of ' + B9.version + ' is in this clone (commit ' + B9.commit + '); in a shallow clone run git fetch --unshallow', !!builds[B9.commit]) && C.chk('B needs A’s file', !!fileYS)) {
    const O = await page(builds[B9.commit]);
    C.eq('B0 it is that version', O.S.VERSION, B9.version);
    await O.imp([om(START), ff], T0);
    O.S.setSettings({ firstFY: 2024 });
    const s = O.S.setYearStart('om', 'current', TSET);
    await O.imp([om(NOW)], T1);
    file9 = O.S.savedHtml();
    const st9 = stateIn(file9);
    C.chk('B1 the file it saves is format 1 and holds a start of the year: the same plan as A’s, but for the number',
      s.ok === true && st9.v === 1 && st9.yearStart.om.setAt === TSET && cell(st9.pulls.yearStart.om, 0, 'OPR') === 'Desk Lot 1'
      && J(st9.pulls) === J(stYS.pulls) && J(st9.settings) === J(stYS.settings)
      // §101 this build keeps the unfunded lists loaded when the start of the year is set (none here: {}); that build kept none
      && st9.yearStart.om.ufr === undefined && J(stYS.yearStart.om.ufr) === '{}' && J(st9.yearStart) === J({ om: { setAt: stYS.yearStart.om.setAt } }), J([st9.v, st9.yearStart, stYS.yearStart]));
    O.t.close();

    const N1 = await page();
    const t1 = N1.S.takePlan(file9, 'apex-dec9.html');
    C.chk('B2 this version takes it whole: the start of the year comes with it', t1.ok === true && N1.S.yearStartOf('om').importedAt === T0 && N1.S.state.pulls.current.om.importedAt === T1 && N1.S.state.settings.firstFY === 2024, t1.message);
    C.eq('B2 … and here the plan is format 2, in memory and as written', fmt(N1.S), [2, 2]);
    N1.t.close();
    const N2 = await page();
    await N2.imp([om(NEWER)], TNEWER);
    const t2 = N2.S.takeSettings(file9, 'apex-dec9.html');
    C.chk('B3 a page holding a newer pull takes what was typed, and the start of the year: its own pull stays',
      t2.ok === true && N2.S.yearStartOf('om').importedAt === T0 && N2.S.state.pulls.current.om.importedAt === TNEWER && N2.S.state.settings.firstFY === 2024, t2.message);
    C.eq('B3 … format 2', fmt(N2.S), [2, 2]);
    N2.t.close();
    // the same data put in this version's own page (no build writes such a file; the tests' pages do): the number held is the one written
    const N3 = await page(pageHtml({ state: st9 }));
    C.chk('B4 the same data as this page’s own: opened, nothing unsaved', N3.S.yearStartOf('om').importedAt === T0 && N3.S.isDirty() === false && errs(N3.t).length === 0, J([N3.said(), errs(N3.t)]));
    C.eq('B4 … held as format 2, and written as 2', fmt(N3.S), [2, 2]);
    N3.t.close();
  }
} catch (e) { C.chk('B ran to its end', false, String((e && e.stack) || e).split('\n').slice(0, 4).join(' | ')); }

// ======== C  THE OLDER FILES REFUSE THE FORMAT-2 PLAN, BY NAME, AT BOTH DOORS, and take the plan with no start of the year
for (const B of OLDER) {
  const tag = 'C ' + B.version + ': ';
  try {
    if (!C.chk(tag + 'the build is in this clone (commit ' + B.commit + '); in a shallow clone run git fetch --unshallow', !!builds[B.commit])) continue;
    if (!C.chk(tag + 'needs A’s files', !!fileYS && !!filePlain && !!copyYS && !!copyPlain)) continue;
    // -- a page with no pull: the plan whole
    const E = await page(builds[B.commit]);
    C.eq(tag + 'it is that version', E.S.VERSION, B.version);
    let before = J(E.S.state);
    const r = E.S.takePlan(fileYS, 'apex.html');
    C.eq(tag + 'a page with no pull, the whole plan: refused by name', [r.ok, r.message], [false, REFUSED('apex.html')]);
    const rc = E.S.takePlan(copyYS, 'copy.html');
    C.eq(tag + '… and the view-only copy of that plan: refused by name', [rc.ok, rc.message], [false, REFUSED('copy.html')]);
    C.chk(tag + '… that page unchanged: still empty, nothing unsaved, nothing asked', J(E.S.state) === before && Object.keys(E.S.state.pulls.current).length === 0 && E.S.isDirty() === false && E.asked.length === 0, J([E.S.isDirty(), E.asked]));
    // -- a page holding a pull of its own: what was typed, and the whole plan over its own
    await E.imp([om(OWN)], TOWN);
    const fy0 = E.S.state.settings.firstFY;
    before = J(E.S.state);
    const r2 = E.S.takeSettings(fileYS, 'apex.html');
    C.eq(tag + 'a page holding its own pull, what was typed: refused by name', [r2.ok, r2.message], [false, REFUSED('apex.html')]);
    const r3 = E.S.takePlan(fileYS, 'apex.html');
    C.eq(tag + '… and the whole plan over its own: refused by name, before any question', [r3.ok, r3.message], [false, REFUSED('apex.html')]);
    C.chk(tag + '… that page unchanged: its own plan and settings, nothing asked',
      J(E.S.state) === before && E.S.state.pulls.current.om.importedAt === TOWN && E.S.state.settings.firstFY === fy0 && fy0 !== 2024 && E.asked.length === 0, J([fy0, E.asked]));
    E.t.close();
    // -- THE SAME PLAN WITH ITS START OF THE YEAR CLEARED is taken there as it always was
    const G = await page(builds[B.commit]);
    const g = G.S.takePlan(filePlain, 'apex.html');
    C.chk(tag + 'the same plan with no start of the year: taken whole, pull and settings', g.ok === true && G.S.state.pulls.current.om.importedAt === T1 && G.S.state.settings.firstFY === 2024 && G.asked.length === 0, g.message);
    const gc = G.S.takePlan(copyPlain, 'copy.html');   // over the plan just taken, so it asks first, and Yes takes it
    C.chk(tag + '… and its view-only copy: taken (after the question a page with a plan asks)', gc.ok === true && G.asked.length === 1 && G.S.state.pulls.current.om.importedAt === T1 && G.S.state.viewOnly === undefined, J([gc.message, G.asked.length]));
    G.t.close();
    const H = await page(builds[B.commit]);
    await H.imp([om(OWN)], TOWN);
    const h0 = H.S.state.settings.firstFY;
    const h = H.S.takeSettings(filePlain, 'apex.html');
    C.chk(tag + '… and what was typed in it, by a page holding its own pull: taken, that pull kept', h.ok === true && h0 !== 2024 && H.S.state.settings.firstFY === 2024 && H.S.state.pulls.current.om.importedAt === TOWN, J([h.message, h0]));
    H.t.close();
  } catch (e) { C.chk(tag + 'ran to its end', false, String((e && e.stack) || e).split('\n').slice(0, 4).join(' | ')); }
}
// -- THE GAP ITSELF, so the refusal above is seen to matter: the same plan as the build of 2026-12-09.2 saved it (format 1) IS
// taken by the build before the start of the year, whole, and the view-only copy that build publishes carries the start-of-year
// pull with a column a copy never keeps, beside a pull on screen cut as every copy's is
try {
  const B7 = OLDER[0];
  if (C.chk('C the gap: needs the build of ' + B7.version + ' and the file of B', !!builds[B7.commit] && !!file9)) {
    const K = await page(builds[B7.commit]);
    const k = K.S.takePlan(file9, 'apex-dec9.html');
    C.chk('C the gap: the build of ' + B7.version + ' takes the same plan when it is format 1, start-of-year pull and all', k.ok === true && !!K.S.state.pulls.yearStart && K.S.state.pulls.yearStart.om.importedAt === T0, k.message);
    const kc = stateIn(K.S.viewOnlyHtml(TCOPY));
    C.eq('C the gap: … and its view-only copy carries that pull uncut (OPR), where its pull on screen is cut', [kc.viewOnly, cell(kc.pulls.yearStart.om, 0, 'OPR'), cell(kc.pulls.current.om, 0, 'OPR')], [true, 'Desk Lot 1', '']);
    K.t.close();
  }
} catch (e) { C.chk('C the gap: ran to its end', false, String((e && e.stack) || e).split('\n').slice(0, 4).join(' | ')); }

// ======== D  A FORMAT THIS VERSION DOES NOT KNOW (3) is refused, naming the two it reads
try {
  if (C.chk('D needs A’s file', !!fileYS)) {
    const WHY3 = 'it was saved by a newer version of this tool (format 3; this page reads formats 1 and 2)';
    const file3 = withState(fileYS, Object.assign({}, stYS, { v: 3 }));
    C.eq('D0 the fixture is A’s plan with the number 3', [stateIn(file3).v, J(Object.assign(stateIn(file3), { v: 2 })) === J(stYS)], [3, true]);
    const D = await page();
    await D.imp([om(OWN)], TOWN);
    const before = J(D.S.state);
    const d1 = D.S.takePlan(file3, 'later.html'), d2 = D.S.takeSettings(file3, 'later.html');
    C.eq('D1 refused at both doors, by name', [d1.ok, d1.message, d2.ok, d2.message], [false, 'Nothing was taken from “later.html”: ' + WHY3 + '.', false, 'Nothing was taken from “later.html”: ' + WHY3 + '.']);
    C.chk('D1 … this page unchanged, nothing asked', J(D.S.state) === before && D.asked.length === 0);
    D.t.close();
    const D2 = await page(withState(pageHtml({}), Object.assign({}, stYS, { v: 3 })));
    C.chk('D2 a page holding it opens empty and says why', Object.keys(D2.S.state.pulls.current).length === 0 && D2.said().includes('The data saved in this file was not opened: ' + WHY3 + '.'), D2.said());
    D2.t.close();
  }
} catch (e) { C.chk('D ran to its end', false, String((e && e.stack) || e).split('\n').slice(0, 4).join(' | ')); }

// ======== E  THE VIEW-ONLY COPY
try {
  if (C.chk('E needs A’s copies', !!copyYS && !!copyPlain)) {
    const cY = stateIn(copyYS), cP = stateIn(copyPlain);
    C.chk('E1 the copy of a plan holding a start of the year is format 2, and carries that pull cut as its pull on screen is',
      cY.v === 2 && cY.viewOnly === true && cY.yearStart.om.setAt === TSET && cY.pulls.yearStart.om.importedAt === T0 && cell(cY.pulls.yearStart.om, 0, 'OPR') === '' && cell(cY.pulls.current.om, 0, 'OPR') === ''
      && cell(cY.pulls.yearStart.om, 0, 'Plan Event') === 'Lot 1', J([cY.v, cY.viewOnly, cY.yearStart]));
    const V = await page(copyYS);
    C.chk('E2 … it opens: view-only, the start of the year there, no error', V.S.isViewOnly() === true && V.S.yearStartOf('om').importedAt === T0 && V.S.state.v === 2 && errs(V.t).length === 0, J([V.said(), errs(V.t)]));
    V.t.close();
    C.chk('E3 the copy of a plan with none is format 1, as every copy was', cP.v === 1 && cP.viewOnly === true && cP.yearStart === undefined && cP.pulls.yearStart === undefined && cP.pulls.current.om.importedAt === T1, J([cP.v, Object.keys(cP)]));
    const V2 = await page(copyPlain);
    C.chk('E3 … and opens', V2.S.isViewOnly() === true && V2.S.yearStartOf('om') === null && V2.S.state.v === 1 && errs(V2.t).length === 0);
    V2.t.close();
  }
} catch (e) { C.chk('E ran to its end', false, String((e && e.stack) || e).split('\n').slice(0, 4).join(' | ')); }

// ======== G  IN CHROMIUM, by the real buttons and the bytes on disk. Neither file window is offered, so Save downloads the
// page (§11) and what it wrote is read off the disk. This version: set, Save; open that file, Clear, Save; Publish view-only
// copy. Then the older file (2026-12-07) is opened as a person opens it, and its own Import from last version and Import are
// given those files.
const scratch = scratchDir('apex-fmt-'), OUT = scratch.dir;
const url = f => pathToFileURL(f).href;
const file = (name, rows) => ({ name, mimeType: 'text/csv', buffer: Buffer.from(csv(rows), 'utf8') });
let br = null;
try {
  const B7 = OLDER[0];
  if (C.chk('G needs the build of ' + B7.version + ' (commit ' + B7.commit + '); in a shallow clone run git fetch --unshallow', !!builds[B7.commit])) {
    writeFileSync(join(OUT, 'apex.html'), pageHtml({}));
    writeFileSync(join(OUT, 'apex-older.html'), builds[B7.commit]);
    br = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
    const cx = await br.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
    await cx.addInitScript(() => { window.showOpenFilePicker = undefined; window.showSaveFilePicker = undefined; });
    await cx.clock.setFixedTime(new Date('2026-12-08T13:00:00.000Z'));
    const open = async u => {
      const p = await cx.newPage(), bad = [], dialogs = [];
      p.answers = [];
      p.on('pageerror', e => bad.push('pageerror: ' + e.message));
      p.on('console', m => { if (m.type() === 'error') bad.push('console: ' + m.text()); });
      p.on('dialog', d => { dialogs.push(d.type() + ': ' + d.message()); const a = p.answers.length ? p.answers.shift() : false; (a ? d.accept() : d.dismiss()).catch(() => {}); });
      await p.goto(u); await p.waitForSelector('#uiMain');
      return { p, bad, dialogs };
    };
    const said = p => p.evaluate(() => (document.getElementById('uiMsg') || {}).textContent || '');
    const nav = async (p, v) => { await p.locator('#uiNav [data-v="' + v + '"]').click(); await p.waitForTimeout(250); };
    // Manage data is a toggle: open it only when it is closed (an empty page opens with it open)
    const manage = async p => { const b = p.locator('#uiManageBtn'); if (await b.getAttribute('aria-expanded') !== 'true') await b.click(); await p.waitForTimeout(150); };
    const imp = async (p, files) => { await p.setInputFiles('#uiFile', files); await p.waitForTimeout(1200); };
    const save = async (p, to) => { await manage(p); const [d] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.locator('[data-act=save]').click()]); await d.saveAs(to); await p.waitForTimeout(200); return stateIn(readFileSync(to, 'utf8')); };
    const last = async (p, f) => { await manage(p); const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.locator('[data-act=lastpick]:visible').first().click()]); await fc.setFiles(f); await p.waitForTimeout(1500); };
    const stateOf = p => p.evaluate(() => JSON.stringify(SP.state));

    // ---- this version: set by its button, Save by its button
    const P = await open(url(join(OUT, 'apex.html')));
    await imp(P.p, [file('om.csv', START)]);
    await nav(P.p, 'changes');
    await P.p.locator('#uiYearStart li[data-ys=om] [data-act=ystart][data-w=current]').click(); await P.p.waitForTimeout(300);
    const SAVED = join(OUT, 'saved.html'), CLEARED = join(OUT, 'cleared.html'), COPY = join(OUT, 'copy.html');
    const s1 = await save(P.p, SAVED);
    C.chk('G1 set by its button, Save by its button: the bytes on disk say format 2 and hold the start of the year, record and pull',
      s1.v === 2 && !!s1.yearStart && !!s1.yearStart.om && !!s1.pulls.yearStart && cell(s1.pulls.yearStart.om, 0, 'OPR') === 'Desk Lot 1', J([s1.v, s1.yearStart, await said(P.p)]));
    await manage(P.p);
    const [dv] = await Promise.all([P.p.waitForEvent('download', { timeout: 15000 }), P.p.locator('[data-act=viewcopy]').click()]);
    await dv.saveAs(COPY);
    const sc = stateIn(readFileSync(COPY, 'utf8'));
    C.chk('G2 Publish view-only copy, by its button: the bytes say format 2, view-only, the start-of-year pull cut', sc.v === 2 && sc.viewOnly === true && cell(sc.pulls.yearStart.om, 0, 'OPR') === '' && cell(sc.pulls.yearStart.om, 0, 'Plan Event') === 'Lot 1', J([sc.v, sc.viewOnly]));
    C.chk('G2 … no question, no script error', P.dialogs.length === 0 && P.bad.length === 0, J([P.dialogs, P.bad]));
    await P.p.close();
    // ---- that file opened; Clear by its button; Save
    const Q = await open(url(SAVED));
    C.chk('G3 the saved file opens with its start of the year, nothing unsaved', await Q.p.evaluate(() => !!SP.yearStartOf('om') && SP.state.v === 2 && !SP.isDirty()), await said(Q.p));
    await nav(Q.p, 'changes');
    Q.p.answers.push(true);
    await Q.p.locator('#uiYearStart li[data-ys=om] [data-act=yclear]').click(); await Q.p.waitForTimeout(300);
    const s2 = await save(Q.p, CLEARED);
    C.chk('G4 Clear by its button (it asks; Yes), Save: the bytes say format 1 and hold no start of the year; the pull on screen is kept',
      Q.dialogs.length === 1 && /^confirm: Clear the start of the year for O&M/.test(Q.dialogs[0]) && s2.v === 1 && s2.yearStart === undefined && s2.pulls.yearStart === undefined && !!s2.pulls.current.om, J([Q.dialogs, s2.v, Object.keys(s2)]));
    C.chk('G4 … no script error', Q.bad.length === 0, J(Q.bad));
    await Q.p.close();

    // ---- the older file, opened as a person opens it
    const X = await open(url(join(OUT, 'apex-older.html')));
    C.eq('G5 the older file is version ' + B7.version, await X.p.evaluate(() => SP.VERSION), B7.version);
    let st0 = await stateOf(X.p);
    await last(X.p, SAVED);
    C.eq('G6 its Import from last version, on a page with no pull, given the saved file: the message line refuses it by name', await said(X.p), REFUSED('saved.html'));
    await last(X.p, COPY);
    C.eq('G6 … and the view-only copy', await said(X.p), REFUSED('copy.html'));
    C.chk('G6 … the page unchanged: no plan, nothing unsaved, nothing asked', (await stateOf(X.p)) === st0 && await X.p.evaluate(() => Object.keys(SP.state.pulls.current).length === 0 && !SP.isDirty()) && X.dialogs.length === 0, J(X.dialogs));
    await imp(X.p, [file('om.csv', OWN)]);
    C.chk('G7 the older page imports a pull of its own', await X.p.evaluate(() => !!SP.state.pulls.current.om));
    st0 = await stateOf(X.p);
    const main0 = await X.p.evaluate(() => document.getElementById('uiMain').innerHTML), dirty0 = await X.p.evaluate(() => SP.isDirty());
    await last(X.p, SAVED);
    C.eq('G7 … Import from last version on that page (what was typed): refused by name', await said(X.p), REFUSED('saved.html'));
    C.chk('G7 … its plan and its screen as they were, nothing asked', (await stateOf(X.p)) === st0 && await X.p.evaluate(() => document.getElementById('uiMain').innerHTML) === main0
      && await X.p.evaluate(() => SP.isDirty()) === dirty0 && X.dialogs.length === 0, J(X.dialogs));
    // Import, given an APEX file, takes its plan whole (over this page's own, after asking): refused here before any question
    await X.p.setInputFiles('#uiFile', COPY); await X.p.waitForTimeout(1200);
    const saidCopy = await said(X.p);
    await X.p.setInputFiles('#uiFile', SAVED); await X.p.waitForTimeout(1200);
    C.eq('G7 … Import, given the view-only copy and then the saved file (the whole plan, over its own): each refused by name', [saidCopy, await said(X.p)], [REFUSED('copy.html'), REFUSED('saved.html')]);
    C.chk('G7 … its plan and its screen still as they were, nothing asked', (await stateOf(X.p)) === st0 && await X.p.evaluate(() => document.getElementById('uiMain').innerHTML) === main0
      && await X.p.evaluate(() => SP.isDirty()) === dirty0 && X.dialogs.length === 0, J(X.dialogs));
    C.chk('G7 … no script error in the older file', X.bad.length === 0, J(X.bad));
    await X.p.close();
    // ---- the plan saved after Clear is taken by the older file, as it always was
    const Y = await open(url(join(OUT, 'apex-older.html')));
    await last(Y.p, CLEARED);
    C.chk('G8 the file saved after Clear: the older file takes the plan whole', /^Took the plan in “cleared\.html”/.test(await said(Y.p)) && await Y.p.evaluate(() => !!SP.state.pulls.current.om && SP.isDirty()) && Y.bad.length === 0, J([await said(Y.p), Y.bad]));
    await Y.p.close();
  }
} catch (e) { C.chk('G ran to its end', false, String((e && e.stack) || e).split('\n').slice(0, 4).join(' | ')); }
finally { if (br) await br.close(); scratch.rm(); }
C.done();
