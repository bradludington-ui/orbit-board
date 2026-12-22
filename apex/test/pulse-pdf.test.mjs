// Pulse on page 1 of every spend plan PDF (CONTRACT §119). Brad, 21 Dec 2026: "Let's also add the pulse to the first page of
// each of the spend plan PDFs and include the POCs chart as well. Only show the PMO specific ones on the PMO specific spend plans
// except add the roles for the ones I added individually ... Keep the original contents of the first page as well. I need all
// this to fit on the first page"; of three layouts, "Go with option C"; on an appropriation's PDF, "That appropriation's".
// In Chromium, on the design check's plan of invented data (make_fixture.py): every PDF of Publish spend plan is made with
// Pulse empty, then with Pulse at its fullest (pulse-print.test's message, ten dates, eight roles, contacts in most offices,
// two lines for all PMOs), and each page 1 is read as pdftotext reads it:
//   - with Pulse empty, page 1 says nothing from Pulse and is laid out as it always was (rows 11 points apart, notes 9);
//   - with Pulse full, every word page 1 had is still on page 1 and the page count is the same;
//   - the message, the next five dates and every role are on every PDF;
//   - an appropriation's PDF names its own column's contacts and no other column's; a PMO's PDF its own office's and no other's;
//   - nothing on page 1 runs past the page or into the CUI line, and no two lines of text lie on each other.
// APEX_SHOTS=<folder> keeps page 1 of the O&M PDF and of a PMO's, before and after, as pictures.
//
//   node apex/test/pulse-pdf.test.mjs
process.env.TZ = 'America/New_York';
import { chromium } from 'playwright-core';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CHROME } from '../../tools/chrome.mjs';
import { pageHtml, scratchDir, checks } from './harness.mjs';

const C = checks('pulse-pdf');
const J = x => JSON.stringify(x);
const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = process.env.APEX_SHOTS || '';
const DAY = new Date('2026-12-15T15:00:00Z');
function py(args) {
  const r = spawnSync('python3', ['-I', ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error('python3 ' + args[0] + ' failed: ' + r.stderr.slice(-800));
  return r.stdout;
}
const pagesOf = buf => (buf.toString('latin1').match(/\/Type\s*\/Page(?![s\w])/g) || []).length;
const unx = t => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, '&');
// page 1's lines of text with where each stands, as pdftotext reads them
const page1 = f => {
  const bb = spawnSync('pdftotext', ['-f', '1', '-l', '1', '-bbox-layout', f, '-'], { encoding: 'utf8', maxBuffer: 1 << 26 }).stdout || '';
  const pg = bb.split('<page ')[1] || '';
  const W = Number((/width="([\d.]+)"/.exec(pg) || [])[1]), H = Number((/height="([\d.]+)"/.exec(pg) || [])[1]);
  const ls = [...pg.matchAll(/<line xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([\s\S]*?)<\/line>/g)]
    .map(m => ({ x0: +m[1], y0: +m[2], x1: +m[3], y1: +m[4], t: [...m[5].matchAll(/>([^<]*)<\/word>/g)].map(x => unx(x[1])).join(' ') }));
  return { W, H, ls, text: ls.map(l => l.t).join('\n') };
};
const words = t => t.split(/\s+/).filter(Boolean).reduce((m, w) => m.set(w, (m.get(w) || 0) + 1), new Map());
const ROLES = [['Division Chief', 'Avery Quill'], ['Deputy', 'Rowan Pike'], ['Operations Officer', 'Jordan Vale'], ['O&M Branch Lead', 'Morgan Reed'],
  ['Procurement Section Chief', 'Casey Lund'], ['Spares Section Chief', 'Drew Halley'], ['Reimbursables (RBA)', 'Sam Ortiz'], ['Analytics & Integration', 'VACANT']];
const MSG = 'Thank you for a strong first quarter. Before the holiday break, please confirm the award date of every requirement you expect to place in January and February, and flag anything that has slipped, with the reason and the new date. '
  + 'A line with no award date is not counted in the CR window, and the budget office cannot defend money it cannot place in a month.\n\n'
  + 'The SFCB in January will set the mid-year priorities. Bring your unfunded list in rank order, with a one-line reason for each, and name the office lead who will speak to it. '
  + 'Spend plans are due to the budget office by the end of January; the template has not changed since last year.\n\nQuestions go to your office’s analyst, listed below.';
const HEAD = 'Year-end push: confirm your award dates';

let browser = null;
const tmp = scratchDir('apex-ppdf-');
try {
  const FX = join(tmp.dir, 'fx'); mkdirSync(FX);
  py([join(HERE, 'fixture', 'make_fixture.py'), '--out', FX]);
  const BAE = join(tmp.dir, 'Report__BAE_ALL_Services_USAF_and_DoN_2026-01-31_120000.xlsx');
  writeFileSync(BAE, readFileSync(join(FX, 'bae.xlsx')));
  const PAGE = join(tmp.dir, 'apex.html');
  writeFileSync(PAGE, pageHtml());
  browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const cx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await cx.clock.setFixedTime(DAY);
  const p = await cx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  p.on('dialog', d => d.accept());
  await p.goto(pathToFileURL(PAGE).href);
  await p.waitForSelector('#uiMain');
  await p.setInputFiles('#uiFile', [join(FX, 'pull-all.xlsx'), BAE]);
  await p.waitForFunction(() => window.SP && SP.state && SP.state.pulls && SP.state.pulls.current && Object.keys(SP.state.pulls.current).length > 0, null, { timeout: 60000 });
  await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector('#uiNav [data-v="publish"]').click());
  await p.waitForTimeout(600);
  // every PDF, as Download makes it (both modes' documents are the same set; Discretionary is read)
  const make = async tag => {
    const docs = await p.evaluate(() => {
      const R = ui.reg.pub.d, ctx = ui_pubCtx(R.Mp, R.P);
      return R.D.docs.map(d => ({ id: d.id, kind: d.kind, label: d.label, code: d.code, ap: d.ap,
        b: (u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); })(SP.publishPdf(d, ctx)) }));
    });
    return docs.map((d, i) => {
      const f = join(tmp.dir, tag + '-' + i + '.pdf'), buf = Buffer.from(d.b, 'base64');
      writeFileSync(f, buf);
      return Object.assign(d, { f, n: pagesOf(buf), p1: page1(f) });
    });
  };
  const A = await make('empty');
  C.chk('(an appropriation PDF and a PMO PDF are made)', A.some(d => d.kind === 'ap') && A.some(d => d.kind === 'pmo') && A.length >= 6, J(A.map(d => d.id)));
  const PULSE_WORDS = ['MESSAGE', 'Coming up', 'WHO SUPPORTS YOU', 'Key leadership', 'points of contact'];
  const said = A.filter(d => PULSE_WORDS.some(w => d.p1.text.includes(w))).map(d => d.id);
  C.chk('§119 with Pulse empty, no PDF prints anything from it', !said.length, J(said));
  // the old layout: the tables' rows 11 points apart (the gap between the two tables set aside) and the notes 9, a wrapped note 18
  const pitch = (d, re) => { const ys = d.p1.ls.filter(l => re.test(l.t)).map(l => l.y0); return ys.slice(1).map((y, i) => Math.round((y - ys[i]) * 10) / 10); };
  const om0 = A.find(d => d.id === 'ap:om');
  const rows0 = pitch(om0, /^FY2\d\b/), notes0 = pitch(om0, /^(Green|On this page|How to read|Figures on|No unfunded|Unfunded list)/);
  C.chk('§119 with Pulse empty, page 1 is laid out as it always was (rows 11 points apart, notes 9)', rows0.filter(v => v < 20).length >= 10 && rows0.filter(v => v < 20).every(v => v === 11) && notes0.length >= 2 && notes0.every(v => v > 0 && v % 9 === 0), J({ rows0, notes0 }));

  // Pulse at its fullest
  const seeded = await p.evaluate(([R, M, H]) => {
    const ok = [SP.pulseSetMsg('2026-12', H, M), SP.pulseSetMsg('2026-11', 'November', 'Earlier words.')];
    const D = [['2026-12-08', 'sfwg', 'Funded list review'], ['2027-01-06', 'sfwg', 'Unfunded ranking for the read-ahead'], ['2027-01-13', 'sfcb', 'Mid-year priorities'],
      ['2027-01-30', 'other', 'to the budget office', 'Spend plans due'], ['2027-02-10', 'sfwg', 'Execution review'], ['2027-02-24', 'other', 'for the March SFCB', 'Read-ahead due'],
      ['2027-03-10', 'sfcb', 'Mid-year review'], ['2027-04-07', 'sfwg', 'Third-quarter plan'], ['2027-05-12', 'sfcb', 'Fourth-quarter decisions'], ['2027-06-09', 'sfwg', '']];
    for (const [d, k, w, n] of D) ok.push(SP.pulseSetMeet(null, { d, k, w, n: n || '' }));
    const C0 = SP.pulseOf().poc, cols = C0.cols, first = ['Lee', 'Kim', 'Morgan', 'Taylor', 'Jordan', 'Casey', 'Riley', 'Avery', 'Quinn', 'Rowan', 'Sage', 'Ellis'];
    C0.rows.forEach((r, i) => {
      const c = {};
      if (i % 4 !== 3) c[cols[i % cols.length].id] = { p: { n: first[i % 12] + ' Tran' + i, r: 'Budget Analyst', e: 'analyst' + i + '@example.mil' }, a: { n: first[(i + 5) % 12] + ' Park' + i, r: 'Analyst', e: 'alt' + i + '@example.mil' } };
      if (i % 2 === 0) c[cols[(i + 1) % cols.length].id] = { p: { n: first[(i + 3) % 12] + ' Moss' + i, r: 'Sustainment Financial Analyst', e: 'sfa' + i + '@example.mil' } };
      if (i % 3 === 0) c[cols[(i + 2) % cols.length].id] = { na: true };
      ok.push(SP.pulseSetRow(r.id, { l: r.l, c }));
    });
    ok.push(SP.pulseSetAll(null, { l: 'Initial Spares', p: { n: 'Drew Halley', r: '', e: 'd.halley@example.mil' }, a: { n: 'Sam Ortiz', r: '', e: '' } }));
    ok.push(SP.pulseSetAll(null, { l: 'Reimbursables', p: { n: 'Sam Ortiz', r: '', e: 's.ortiz@example.mil' } }));
    for (const [r, n] of R) ok.push(SP.pulseSetRole(null, { r, n }));
    const P = SP.pulseOf().poc;
    // every named contact, with the column and the row it is in
    const names = P.rows.flatMap(r => Object.entries(r.c || {}).flatMap(([k, v]) => [[v.p && v.p.n, 'p'], [v.a && v.a.n, 'a']].filter(x => x[0]).map(([n, w]) => ({ n, w, col: k, row: r.l }))));
    const na = Object.fromEntries(P.cols.map(c => [c.id, P.rows.filter(r => r.c && r.c[c.id] && r.c[c.id].na).map(r => r.l)]));
    return { ok: ok.every(x => x && x.ok), cols: P.cols.map(c => c.id), rows: P.rows.map(r => r.l), names, na };
  }, [ROLES, MSG, HEAD]);
  C.chk('(Pulse at its fullest: every setter took, contacts in most offices and every column)', seeded.ok && seeded.rows.length >= 9 && seeded.cols.every(k => seeded.names.some(x => x.col === k)), J(seeded));
  const B = await make('full');

  for (const b of B) {
    const a = A.find(x => x.id === b.id), T = b.p1.text;
    // everything page 1 had, word for word (as many times), and no new page
    const wa = words(a.p1.text), wb = words(T), lost = [...wa].filter(([w, k]) => (wb.get(w) || 0) < k).map(([w, k]) => w + ' x' + (k - (wb.get(w) || 0)));
    C.chk('§119 ' + b.id + ': every word page 1 had is still on page 1, and the PDF has as many pages', !lost.length && b.n === a.n, J({ lost: lost.slice(0, 12), pages: [a.n, b.n] }));
    // the message, the next five dates, every role
    const want = ['DECEMBER 2026 MESSAGE', HEAD, 'Thank you for a strong first quarter', 'The whole message is on Pulse in APEX.', 'Coming up',
      '6 Jan', 'Unfunded ranking for the read-ahead', '13 Jan', '30 Jan', 'Spend plans due', '10 Feb', '24 Feb', 'Read-ahead due', 'in 22 days', 'WHO SUPPORTS YOU · DECEMBER 2026', 'Key leadership and roles']
      .concat(ROLES.flat());
    const miss = want.filter(w => !T.replace(/\s+/g, ' ').includes(w));
    C.chk('§119 ' + b.id + ': the message, the next five dates and every role are on page 1', !miss.length, J(miss));
    const past = ['Funded list review', '10 Mar', 'Third-quarter plan'].filter(w => T.includes(w));
    C.chk('§119 ' + b.id + ': no past date and no date after the fifth', !past.length, J(past));
    // the contacts that are the document's own, and no other's
    const mine = b.kind === 'ap' ? seeded.names.filter(x => x.col === b.ap) : seeded.names.filter(x => x.row === b.label);
    const others = seeded.names.filter(x => !mine.some(m => m.n === x.n));
    const missN = mine.filter(x => !T.includes(x.n)).map(x => x.n), extra = others.filter(x => T.includes(x.n)).map(x => x.n + ' (' + x.col + ', ' + x.row + ')');
    C.chk('§119 ' + b.id + ': ' + (b.kind === 'ap' ? 'that appropriation’s contacts for every office, and no other column’s' : 'that office’s contacts alone'), !missN.length && !extra.length && !/more on Pulse/.test(T), J({ missN, extra }));
    // §122 one card for the appropriation: its title on the head, and each column of offices under PMO, Primary and Alternate
    if (b.kind === 'ap' && mine.length) {
      const hd = b.p1.ls.find(l => l.t.includes(b.label + ' points of contact, by PMO')), cols = Math.min(3, seeded.rows.length);
      const heads = b.p1.ls.filter(l => hd && l.y0 > hd.y1 && l.y0 < hd.y1 + 12).map(l => l.t).join(' ');
      C.chk('§122 ' + b.id + ': the heading names the appropriation, and every column of offices is headed PMO, Primary, Alternate', !!hd && (heads.match(/\bPMO\b/g) || []).length === cols && (heads.match(/\bPrimary\b/g) || []).length === cols && (heads.match(/\bAlternate\b/g) || []).length === cols, heads);
    }
    if (b.kind === 'pmo' && mine.length) C.chk('§122 ' + b.id + ': each column a card under its own name, each contact marked Primary or Alternate, with role and email', T.includes(b.label + ' points of contact') && (T.match(/\bPrimary\b/g) || []).length >= mine.filter(x => x.w === 'p').length && (T.match(/\bAlternate\b/g) || []).length >= mine.filter(x => x.w === 'a').length && /@example\.mil/.test(T), T.slice(-600));
    // an office's name on the contacts list: whole, or cut with its short name in brackets kept
    if (b.kind === 'ap' && mine.length) {
      const hd = b.p1.ls.find(l => l.t.includes('points of contact, by PMO')), below = hd ? b.p1.ls.filter(l => l.y0 > hd.y1).map(l => l.t).join('\n') : '';
      const offs = seeded.rows.filter(o => !(seeded.na[b.ap] || []).includes(o));   // an office marked not applicable there is left off
      const gone = offs.filter(o => { const m = /\(([^()]*)\)\s*$/.exec(o); return !below.includes(o) && !(m && below.includes('(' + m[1] + ')')); });
      C.chk('§119 ' + b.id + ': every office on the contacts list, by its name or its short name in brackets', !!hd && !gone.length, J({ gone }));
    }
    // the All PMOs lines: Initial Spares on its own PDF alone
    if (b.kind === 'ap') C.chk('§119 ' + b.id + ': All PMOs only for the appropriation it names', (b.ap === 'sp') === /All PMOs/.test(T), b.ap);
    else C.chk('§119 ' + b.id + ': no All PMOs line on a PMO’s PDF', !/All PMOs/.test(T), b.id);
    // nothing off the page, into the CUI line or on another line
    const L = b.p1.ls, cui = L.filter(l => /^CUI/.test(l.t)), foot = cui.length ? Math.max(...cui.map(l => l.y0)) : NaN;
    const out = L.filter(l => l.x0 < 0 || l.x1 > b.p1.W || l.y0 < 0 || l.y1 > b.p1.H || (!/^CUI/.test(l.t) && l.y0 > foot - 2 && !/^APEX Spend Plan|^Page \d/.test(l.t) && l.y1 > foot)).map(l => l.t);
    const lap = [];
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const u = L[i], v = L[j], dx = Math.min(u.x1, v.x1) - Math.max(u.x0, v.x0), dy = Math.min(u.y1, v.y1) - Math.max(u.y0, v.y0);
      if (dx > 0.5 && dy > 1.2) lap.push(u.t.slice(0, 30) + ' / ' + v.t.slice(0, 30));
    }
    C.chk('§119 ' + b.id + ': nothing on page 1 runs past the page or into the CUI line, and no two lines lie on each other', isFinite(foot) && !out.length && !lap.length, J({ foot, out, lap: lap.slice(0, 6) }));
  }
  // §119 the rows tighten only as far as they must: with Pulse full the O&M tables do not fit at their own size, and do at a
  // size between it and the smallest
  const rowsB = pitch(B.find(d => d.id === 'ap:om'), /^FY2\d\b/).filter(v => v < 20);
  C.chk('§119 full O&M: the rows tightened, and only as far as needed (not the smallest)', rowsB.length >= 10 && rowsB.every(v => v < 11 && v > 8.5), J(rowsB));
  // fuller still: nineteen roles (§122: three rows of six boxes, the last saying how many more) and every office named in O&M, so the foot
  // is taller than the room left under the O&M tables at their own size: the rows and notes must tighten, and still fit page 1
  const fuller = await p.evaluate(() => {
    const ok = [];
    for (let i = 0; i < 11; i++) ok.push(SP.pulseSetRole(null, { r: 'Sustainment Finance Section Lead ' + (i + 1), n: 'Lead Person' + (i + 1) }));   // §122 long roles: fewer boxes to a row
    const P = SP.pulseOf().poc;
    P.rows.forEach((r, i) => { const c = Object.assign({}, r.c || {}); c.om = { p: { n: 'Om Person' + i, r: 'Budget Analyst', e: '' }, a: { n: 'Om Alt' + i, r: '', e: '' } }; ok.push(SP.pulseSetRow(r.id, { l: r.l, c })); });
    return { ok: ok.every(x => x && x.ok), roles: SP.pulseOf().poc.roles.length, rows: P.rows.length };
  });
  C.chk('(fuller: eleven more roles and every office named in O&M)', fuller.ok && fuller.roles === 19 && fuller.rows <= 12, J(fuller));
  const F = (await make('fuller')).find(d => d.id === 'ap:om'), a0 = A.find(d => d.id === 'ap:om'), FT = F.p1.text;
  const lostF = [...words(a0.p1.text)].filter(([w, k]) => (words(FT).get(w) || 0) < k).map(([w]) => w);
  const rowsF = pitch(F, /^FY2\d\b/).filter(v => v < 20);
  C.chk('§119 fuller O&M: every word page 1 had is still on page 1, as many pages, the rows tightened to fit', !lostF.length && F.n === a0.n && rowsF.length >= 10 && rowsF.every(v => v < 11 && v >= 8.5), J({ lostF: lostF.slice(0, 10), rowsF, pages: [a0.n, F.n] }));
  // §122 as many roles as three rows of boxes hold, each whole and in order; past that the last box says how many more
  const moreF = /and (\d+) more on Pulse in APEX/.exec(FT), shownF = 19 - (moreF ? +moreF[1] : 0), roleNames = ROLES.map(r => r[1]).concat(Array.from({ length: 11 }, (_, i) => 'Lead Person' + (i + 1)));
  const missF = Array.from({ length: fuller.rows }, (_, i) => 'Om Person' + i).concat(roleNames.slice(0, shownF)).filter(w => !new RegExp(w + '(?!\\d)').test(FT));
  const extraF = roleNames.slice(shownF).filter(w => new RegExp(w + '(?!\\d)').test(FT));
  C.chk('§122 fuller O&M: every office’s contact, the roles three rows hold, whole and in order, and how many more', !missF.length && !extraF.length && !!moreF && shownF >= 11, J({ missF, extraF, shownF }));
  C.chk('§122 fuller O&M: a long role is printed whole, its name beside it', /Sustainment Finance Section Lead 1\b/.test(FT), FT.slice(-400));
  {
    const L = F.p1.ls, lap = [];
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const u = L[i], v = L[j], dx = Math.min(u.x1, v.x1) - Math.max(u.x0, v.x0), dy = Math.min(u.y1, v.y1) - Math.max(u.y0, v.y0);
      if (dx > 0.5 && dy > 1.2) lap.push(u.t.slice(0, 30) + ' / ' + v.t.slice(0, 30));
    }
    C.chk('§119 fuller O&M: no two lines of page 1 lie on each other', !lap.length, J(lap.slice(0, 6)));
  }
  if (OUT) spawnSync('pdftoppm', ['-f', '1', '-l', '1', '-r', '110', '-png', '-singlefile', F.f, join(OUT, 'pdf1-om-fuller')]);
  if (OUT) {
    mkdirSync(OUT, { recursive: true });
    const pick = [['ap:om', 'om'], [B.find(d => d.kind === 'pmo' && /\(AV\)/.test(d.label)) ? B.find(d => d.kind === 'pmo' && /\(AV\)/.test(d.label)).id : B.find(d => d.kind === 'pmo').id, 'pmo']];
    for (const [id, nm] of pick) for (const [S, tag] of [[A, 'before'], [B, 'after']]) {
      const d = S.find(x => x.id === id);
      spawnSync('pdftoppm', ['-f', '1', '-l', '1', '-r', '110', '-png', '-singlefile', d.f, join(OUT, 'pdf1-' + nm + '-' + tag)]);
    }
  }
  C.chk('(no error on the page)', !errs.length, J(errs));
} catch (e) {
  C.chk('(the test ran to its end)', false, String(e && e.stack || e));
} finally {
  if (browser) await browser.close().catch(() => {});
  tmp.rm();
}
C.done();
