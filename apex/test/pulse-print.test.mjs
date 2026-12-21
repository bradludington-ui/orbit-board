// Sustainment Pulse printed (CONTRACT §117). Brad, 21 Dec 2026, of four print layouts drawn: "the one-page bulletin". In
// Chromium, on the design check's plan of invented data (make_fixture.py) with Pulse at its fullest: a long message, a full
// Coming up list, eight roles, a card for every office with two or three contacts in most, and two lines for all PMOs. The page
// is printed as the browser's print window prints it and must be ONE sheet, Letter and upright, with the CUI marking once at
// its top and once at its foot; the heading names the portfolio, the page and the day printed; no button, form or hint is on
// paper, and every office, role and contact is. The Outlook still prints landscape. Pressing Print opens the print window, in
// the keeper's page and in a view-only copy. APEX_SHOTS=<folder> keeps the printed page as a PDF.
//
//   node apex/test/pulse-print.test.mjs
process.env.TZ = 'America/New_York';
import { chromium } from 'playwright-core';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CHROME } from '../../tools/chrome.mjs';
import { pageHtml, scratchDir, checks } from './harness.mjs';

const C = checks('pulse-print');
const J = x => JSON.stringify(x);
const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = process.env.APEX_SHOTS || '';
const DAY = new Date('2026-12-15T15:00:00Z');
function py(args) {
  const r = spawnSync('python3', ['-I', ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error('python3 ' + args[0] + ' failed: ' + r.stderr.slice(-800));
  return r.stdout;
}
// the PDF's pages as a reader counts them, and each page's size in points
const pagesOf = buf => (buf.toString('latin1').match(/\/Type\s*\/Page(?![s\w])/g) || []).length;
const sizesOf = buf => [...buf.toString('latin1').matchAll(/\/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]/g)].map(m => [Math.round(m[3] - m[1]), Math.round(m[4] - m[2])]);
// the XML's five escapes read back (pdftotext writes & as &amp;)
const unx = t => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, '&');
// the text of each page, its lines with where they stand, as pdftotext reads them
const linesOf = f => {
  const bb = spawnSync('pdftotext', ['-bbox-layout', f, '-'], { encoding: 'utf8', maxBuffer: 1 << 26 }).stdout || '';
  return bb.split('<page ').slice(1).map(pg => {
    const H = Number((/^[^>]*height="([\d.]+)"/.exec(pg) || [])[1]);
    const ls = [...pg.matchAll(/<line xMin="[\d.]+" yMin="([\d.]+)" xMax="[\d.]+" yMax="([\d.]+)">([\s\S]*?)<\/line>/g)]
      .map(m => ({ y0: +m[1], y1: +m[2], t: [...m[3].matchAll(/>([^<]*)<\/word>/g)].map(x => unx(x[1])).join(' ') }));
    return { H, ls, text: ls.map(l => l.t).join('\n') };
  });
};
const ROLES = [['Division Chief', 'Avery Quill'], ['Deputy', 'Rowan Pike'], ['Operations Officer', 'Jordan Vale'], ['O&M Branch Lead', 'Morgan Reed'],
  ['Procurement Section Chief', 'Casey Lund'], ['Spares Section Chief', 'Drew Halley'], ['Reimbursables (RBA)', 'Sam Ortiz'], ['Analytics & Integration', 'VACANT']];
const MSG = 'Thank you for a strong first quarter. Before the holiday break, please confirm the award date of every requirement you expect to place in January and February, and flag anything that has slipped, with the reason and the new date. '
  + 'A line with no award date is not counted in the CR window, and the budget office cannot defend money it cannot place in a month.\n\n'
  + 'The SFCB in January will set the mid-year priorities. Bring your unfunded list in rank order, with a one-line reason for each, and name the office lead who will speak to it. '
  + 'Spend plans are due to the budget office by the end of January; the template has not changed since last year.\n\nQuestions go to your office’s analyst, listed below.';

let browser = null;
const tmp = scratchDir('apex-plp-');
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
  // Pulse at its fullest
  const seeded = await p.evaluate(([R, M]) => {
    const ok = [SP.pulseSetMsg('2026-12', 'Year-end push: confirm your award dates and bring the unfunded list in rank order', M), SP.pulseSetMsg('2026-11', 'November', 'Earlier words.')];
    const D = [['2026-12-08', 'sfwg', 'Funded list review'], ['2027-01-06', 'sfwg', 'Unfunded ranking for the read-ahead'], ['2027-01-13', 'sfcb', 'Mid-year priorities'],
      ['2027-01-30', 'other', 'Spend plans due to the budget office', 'Spend plans due'], ['2027-02-10', 'sfwg', 'Execution review'], ['2027-02-24', 'other', 'Read-ahead due for the March SFCB', 'Read-ahead due'],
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
    ok.push(SP.pulseSetNote('Contacts are reviewed each quarter'));
    const C = SP.pulseOf().poc;
    return { ok: ok.every(x => x && x.ok), rows: C.rows.map(r => r.l), filled: C.rows.filter(r => Object.keys(r.c || {}).length).length, names: C.rows.flatMap(r => Object.values(r.c || {}).flatMap(v => [v.p && v.p.n, v.a && v.a.n]).filter(Boolean)) };
  }, [ROLES, MSG]);
  C.chk('(Pulse at its fullest: every setter took, at least nine offices, most with contacts)', seeded.ok && seeded.rows.length >= 9 && seeded.filled >= Math.ceil(seeded.rows.length * 0.7), J(seeded));
  const go = async v => { await p.evaluate(v => { const nb = document.getElementById('uiNavBtn'); if (nb && !nb.hidden && nb.getAttribute('aria-expanded') === 'false') nb.click(); document.querySelector('#uiNav [data-v="' + v + '"]').click(); }, v); await p.waitForTimeout(300); };
  await go('pulse');
  const scr = await p.evaluate(() => ({ cards: document.querySelectorAll('#uiPlPoc > section.plo').length, cu: document.querySelectorAll('#uiPlCu > li').length, roles: document.querySelectorAll('#uiPlRoles > li').length,
    print: (document.getElementById('uiPlPrint') || {}).textContent || null }));
  C.chk('(on screen: a card for every office and All PMOs, Coming up full, eight roles)', scr.cards === seeded.rows.length + 1 && scr.cu === 9 && scr.roles === 8, J(scr));
  C.eq('§117 Pulse has a Print button', scr.print, 'Print');
  // §118 on screen, at both desktop widths: the message runs the card's width, and who is which is said in words
  for (const w of [1440, 1366]) {
    await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(200);
    const s8 = await p.evaluate(() => {
      const card = document.getElementById('uiPlMsg'), tx = card && card.querySelector('.pltext'), cs = card && getComputedStyle(card);
      const inner = card ? card.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) : 0;
      const k = q => { const e = document.querySelector(q); if (!e) return null; const c = getComputedStyle(e), r = e.getBoundingClientRect();
        return { t: e.textContent, x: Math.round(r.left - e.closest('li').getBoundingClientRect().left), h: Math.round(r.height), bg: c.backgroundColor, fs: c.fontSize, fw: c.fontWeight, col: c.color }; };
      const li = [...document.querySelectorAll('#uiPlPoc li')].find(l => l.querySelector('.plalt'));
      if (li) li.setAttribute('data-t118', '1');
      return { text: tx ? Math.round(tx.getBoundingClientRect().width) : 0, inner: Math.round(inner), circles: document.querySelectorAll('#uiPulse .plav').length,
        pri: k('#uiPlPoc li[data-t118] .plpri > .plkey'), alt: k('#uiPlPoc li[data-t118] .plalt > .plkey'),
        bare: [...document.querySelectorAll('#uiPlPoc .plpri, #uiPlPoc .plalt')].filter(e => !(e.firstElementChild && e.firstElementChild.classList.contains('plkey'))).length };
    });
    C.chk('§118 at ' + w + ' px the message runs the whole width of its card', s8.inner > 600 && s8.text >= s8.inner - 2, J(s8));
    C.chk('§118 … every primary is marked Primary and every alternate Alt, in front of the name', s8.pri && s8.pri.t === 'Primary' && s8.alt && s8.alt.t === 'Alt' && s8.bare === 0, J(s8));
    C.chk('§118 … the two tags drawn alike and from the same left edge, and no circle of initials', s8.pri && s8.alt && s8.pri.x === s8.alt.x && s8.pri.h === s8.alt.h
      && s8.pri.bg === s8.alt.bg && s8.pri.fs === s8.alt.fs && s8.pri.fw === s8.alt.fw && s8.pri.col === s8.alt.col && s8.circles === 0, J(s8));
  }
  await p.setViewportSize({ width: 1440, height: 900 });
  // §118 a message whose first paragraph is one line at the card's width: the large first letter stays in that paragraph
  {
    const T8 = 'Year-end push: confirm your award dates and bring the unfunded list in rank order';
    const set = await p.evaluate(T8 => SP.pulseSetMsg('2026-12', T8, 'Short first line.\n\nThe second paragraph starts at the left edge of the card.').ok, T8);
    await go('pulse');
    for (const w of [1440, 1366]) {
      await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(200);
      const m = await p.evaluate(() => {
        const tx = document.querySelector('#uiPlMsg .pltext'), ps = tx ? tx.querySelectorAll('p') : [], rg = document.createRange();
        if (!ps[1] || !ps[1].firstChild) return { ps: ps.length };
        rg.setStart(ps[1].firstChild, 0); rg.setEnd(ps[1].firstChild, 1);
        return { ps: ps.length, indent: Math.round(rg.getClientRects()[0].left - tx.getBoundingClientRect().left), cap: getComputedStyle(ps[0], '::first-letter').float };
      });
      C.chk('§118 at ' + w + ' px a one-line first paragraph keeps its large letter, and the second starts at the left', set && m.ps === 2 && m.cap === 'left' && m.indent === 0, J(m));
    }
    const back = await p.evaluate(([T8, M]) => SP.pulseSetMsg('2026-12', T8, M).ok, [T8, MSG]);
    C.chk('(the fullest message put back)', back);
    await go('pulse');
  }
  // pressing Print opens the browser's print window
  await p.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed++; }; });
  { const b = await p.$('#uiPlPrint'); if (b) await b.click(); }   // looked for, not waited on: a page without it fails above, by name
  C.eq('§117 … which opens the print window', await p.evaluate(() => window.__printed), 1);

  // printed, as the print window prints it
  const pdf = await p.pdf({ preferCSSPageSize: true, printBackground: true });
  const PF = join(tmp.dir, 'pulse.pdf'); writeFileSync(PF, pdf);
  if (OUT) { mkdirSync(OUT, { recursive: true }); writeFileSync(join(OUT, 'pulse-printed.pdf'), pdf); }
  C.chk('(the page count is read from a real PDF)', pdf.slice(0, 5).toString() === '%PDF-' && /\/Type\s*\/Pages/.test(pdf.toString('latin1')));
  C.eq('§117 printed, Pulse at its fullest is one sheet', pagesOf(pdf), 1);
  C.eq('§117 … Letter, upright (8.5 by 11 inches)', J(sizesOf(pdf)), J([[612, 792]]));
  const pg = linesOf(PF)[0] || { ls: [], text: '', H: 0 };
  const cui = pg.ls.filter(l => l.t === 'CUI//REL TO US DoW');
  C.eq('§117 … CUI once at its top and once at its foot, nowhere else', J([cui.filter(l => l.y0 < 54).length, cui.filter(l => l.y1 > pg.H - 54).length, cui.length]), J([1, 1, 2]));
  const lines = pg.ls.map(l => l.t);
  C.chk('§117 … headed with the portfolio, the page and its month, and the day printed', lines.some(t => t.replace(/\s+/g, '') === 'F-35SUSTAINMENTPORTFOLIO') && lines.some(t => /^Sustainment Pulse · December 2026/.test(t)) && /Printed 15 Dec 2026/.test(pg.text), lines.slice(0, 8).join(' | '));
  const flat = pg.text.replace(/\s+/g, ' ');
  const missing = [...seeded.rows, ...seeded.names, ...ROLES.flat(), 'All PMOs', 'Initial Spares', 'Reimbursables', 'Contacts are reviewed each quarter', 'Questions go to your office’s analyst'].filter(w => !flat.includes(w));
  C.eq('§117 … every office, contact and role is on the sheet, the message whole, and the note', J(missing), '[]');
  C.chk('§118 … the primaries marked Primary on paper too', (flat.match(/Primary /g) || []).length >= seeded.filled, flat.slice(0, 400));
  const words = ['Print', 'Edit', 'Add a contact', 'Add a date', 'Every date', 'Write a message', 'Add a row', 'Columns…', 'Add a role', 'Press a card', 'Past messages', 'Data through'];
  C.eq('§117 … and no button, hint, list of past messages or line of figures', J(words.filter(w => new RegExp('(^|[^\\w])' + w.replace(/[.*+?^${}()|[\]\\…]/g, '\\$&') + '([^\\w]|$)').test(pg.text))), '[]');
  // what paper draws: the print rules, at the sheet's width (Letter upright less the 0.4 in sides: 7.7 in, 739 px)
  await p.emulateMedia({ media: 'print' });
  await p.setViewportSize({ width: 739, height: 950 });
  await p.waitForTimeout(200);
  const pr = await p.evaluate(() => {
    const W = document.documentElement.clientWidth, vis = el => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
    const row = q => { const els = [...document.querySelectorAll(q)].filter(vis); return els.length ? els.filter(e => Math.round(e.getBoundingClientRect().top) === Math.round(els[0].getBoundingClientRect().top)).length : 0; };
    return {
      buttons: [...document.querySelectorAll('#uiPulse button:not(.plnm)')].filter(vis).map(b => b.textContent.trim()).slice(0, 5),
      forms: [...document.querySelectorAll('#uiPulse input, #uiPulse textarea, #uiPulse select')].filter(vis).length,
      past: [...document.querySelectorAll('#uiPulse *')].filter(el => vis(el) && el.getBoundingClientRect().right > W + 1).map(el => el.tagName + '.' + el.className).slice(0, 5),
      cards: row('#uiPlPoc > section.plo'), roles: row('#uiPlRoles > li'),
      pens: [...document.querySelectorAll('#uiPulse .plpen')].filter(vis).length,
      head: getComputedStyle(document.getElementById('uiPrintHead')).display,
    };
  });
  C.eq('§117 on paper no button is drawn but the names, no box and no pencil', J([pr.buttons, pr.forms, pr.pens]), J([[], 0, 0]));
  C.eq('§117 … nothing runs off the sheet’s side', J(pr.past), '[]');
  C.eq('§117 … the offices three to a row and the roles four', J([pr.cards, pr.roles]), J([3, 4]));
  C.eq('§117 … and the printed line of figures is not drawn', pr.head, 'none');
  await p.emulateMedia({ media: 'screen' });
  await p.setViewportSize({ width: 1440, height: 900 });
  // every other page still prints landscape
  await go('outlook');
  const ol = await p.pdf({ preferCSSPageSize: true, printBackground: true });
  C.chk('§117 the Outlook still prints landscape', sizesOf(ol).length >= 1 && sizesOf(ol).every(([w, h]) => w === 792 && h === 612), J(sizesOf(ol)));
  // a view-only copy: the same button, the same sheet
  const copy = await p.evaluate(() => SP.viewOnlyHtml());
  const CP = join(tmp.dir, 'copy.html'); writeFileSync(CP, copy);
  const q = await cx.newPage(), qerr = [];
  q.on('pageerror', e => qerr.push(String(e)));
  await q.goto(pathToFileURL(CP).href); await q.waitForSelector('#uiMain');
  await q.evaluate(() => { const nb = document.getElementById('uiNavBtn'); if (nb && !nb.hidden && nb.getAttribute('aria-expanded') === 'false') nb.click(); document.querySelector('#uiNav [data-v="pulse"]').click(); });
  await q.waitForTimeout(300);
  await q.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed++; }; });
  const qb = await q.$('#uiPlPrint');
  if (qb) await qb.click();
  C.eq('§117 a view-only copy has Print too, and it opens the print window', await q.evaluate(() => window.__printed), 1);
  const qpdf = await q.pdf({ preferCSSPageSize: true, printBackground: true });
  C.eq('§117 … and prints the same one upright sheet', J([pagesOf(qpdf), sizesOf(qpdf)]), J([1, [[612, 792]]]));
  C.eq('no script error', J(errs.concat(qerr)), '[]');
} catch (e) {
  C.chk('the checks ran to the end', false, String(e && e.stack || e));
} finally {
  if (browser) await browser.close();
  tmp.rm();
}
C.done();
