// The Monthly Outlook printed (CONTRACT §90). Brad, 11 Dec 2026: "I need to be able to view and print on one page, a 30-60-90 day
// outlook". In Chromium, on the design check's plan of invented data (make_fixture.py, a BAE report beside it) with the page at
// its fullest: every appropriation's unfunded list holds seven lines, so five are listed for each, and every name is long. The
// page is printed as the browser's print window prints it (Letter, landscape, the CUI line in the margins) and must be ONE sheet;
// on paper every listed name is one line (cut with … where it is longer) and nothing runs off the sheet's side. On screen the
// same names are whole. Laid out again in §91: five tiles, three months of five requirements, O&M, Full Fund and Initial Spares
// unfunded in one row (OPN's seven lines are seeded and must not be listed), expiring money in the charts' row. APEX_SHOTS=<folder> keeps the printed page as a PDF and a picture of it.
//
//   node apex/test/outlook-print.test.mjs
process.env.TZ = 'America/New_York';
import { chromium } from 'playwright-core';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CHROME } from '../../tools/chrome.mjs';
import { pageHtml, scratchDir, checks } from './harness.mjs';
const fy2 = y => 'FY' + String(y).slice(-2);   // CONTRACT §96: a fiscal year reads FY27, worked out here, not by the page

const C = checks('outlook-print');
const J = x => JSON.stringify(x);
const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = process.env.APEX_SHOTS || '';
const LONG = 'An invented unfunded requirement with a name far longer than its column on a printed sheet, number ';
function py(args) {
  const r = spawnSync('python3', ['-I', ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error('python3 ' + args[0] + ' failed: ' + r.stderr.slice(-800));
  return r.stdout;
}
// the PDF's pages, counted as a reader counts them: its page objects
const pagesOf = buf => (buf.toString('latin1').match(/\/Type\s*\/Page(?![s\w])/g) || []).length;

let browser = null;
const tmp = scratchDir('apex-olp-');
try {
  const FX = join(tmp.dir, 'fx'); mkdirSync(FX);
  py([join(HERE, 'fixture', 'make_fixture.py'), '--out', FX]);
  const BAE = join(tmp.dir, 'Report__BAE_ALL_Services_USAF_and_DoN_2026-01-31_120000.xlsx');
  writeFileSync(BAE, readFileSync(join(FX, 'bae.xlsx')));
  const PAGE = join(tmp.dir, 'apex.html');
  writeFileSync(PAGE, pageHtml());
  browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const cx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await cx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  await p.goto(pathToFileURL(PAGE).href);
  await p.waitForSelector('#uiMain');
  await p.setInputFiles('#uiFile', [join(FX, 'pull-all.xlsx'), BAE]);
  await p.waitForFunction(() => window.SP && SP.state && SP.state.pulls && SP.state.pulls.current && Object.keys(SP.state.pulls.current).length > 0, null, { timeout: 60000 });
  await p.waitForTimeout(300);
  // the unfunded list of the execution year, seven lines in each appropriation
  const fy = await p.evaluate(long => {
    const E = ui_model().E, lines = [];
    SP.APS.forEach((a, k) => { for (let i = 0; i < 7; i++) lines.push({ ap: a.id, fy: E, sheet: a.label, row: 10 + i, rank: String(i + 1), title: long + (k * 10 + i + 1), pmo: ['AV', 'PP', 'CDS'][i % 3],
      ccar: 'TS' + k + i, cents: [4e7 + i * 1e7, 1e7, 0, 0, 0, 0, 0], total: 5e7 + i * 1e7, status: 'Unfunded', exec: '', sfcb: '' }); });
    SP.setUfr({ ok: true, fy: E, name: 'UFR ' + fy2(E) + '.xlsx', unit: 1000, tabs: [], notes: [], ignored: [], lines }, '2026-12-11T15:00:00.000Z');
    return E;
  }, LONG);
  await p.evaluate(() => { const nb = document.getElementById('uiNavBtn'); if (nb && !nb.hidden && nb.getAttribute('aria-expanded') === 'false') nb.click(); document.querySelector('#uiNav [data-v="outlook"]').click(); });
  await p.waitForTimeout(400);
  const scr = await p.evaluate(() => ({
    groups: [...document.querySelectorAll('#uiOlUfr .olug')].map(g => g.querySelectorAll('tr').length),
    wins: [...document.querySelectorAll('#uiOlHappen section')].map(s => s.querySelectorAll('tr:not(.olmore)').length),
    cut: [...document.querySelectorAll('#uiOlUfr td.olnm')].filter(td => td.scrollWidth > td.clientWidth + 1).length,
    sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
  C.eq('the page at its fullest: O&M, Full Fund and Initial Spares, five unfunded lines each (OPN seeded, not listed)', J(scr.groups), J([5, 5, 5]));
  C.chk('… and each of the three months lists five', scr.wins.length === 3 && scr.wins.every(n => n === 5), J(scr.wins));
  C.eq('on screen every name is whole and the page does not scroll sideways', J([scr.cut, scr.sideways]), J([0, 0]));

  // printed: as the print window prints it
  const pdf = await p.pdf({ preferCSSPageSize: true, printBackground: true });
  if (OUT) { mkdirSync(OUT, { recursive: true }); writeFileSync(join(OUT, 'outlook-printed.pdf'), pdf); }
  C.eq('printed, the Monthly Outlook is one sheet', pagesOf(pdf), 1);
  C.chk('… and the page count is read from a real PDF', pdf.slice(0, 5).toString() === '%PDF-' && /\/Type\s*\/Pages/.test(pdf.toString('latin1')));
  // §92 the CUI marking once at the sheet's top and once at its foot (Brad, 12 Dec 2026: "Can we remove the double CUI notice?"),
  // and §95 the header naming the portfolio on paper, read from the PDF's text as a reader reads it
  const PF = join(tmp.dir, 'ol.pdf'); writeFileSync(PF, pdf);
  const cuiAt = f => {
    const bb = spawnSync('pdftotext', ['-bbox-layout', f, '-'], { encoding: 'utf8', maxBuffer: 1 << 26 }).stdout || '';
    return bb.split('<page ').slice(1).map(pg => {
      const H = Number((/^[^>]*height="([\d.]+)"/.exec(pg) || [])[1]);
      const ls = [...pg.matchAll(/<line xMin="[\d.]+" yMin="([\d.]+)" xMax="[\d.]+" yMax="([\d.]+)">([\s\S]*?)<\/line>/g)]
        .map(m => ({ y0: +m[1], y1: +m[2], t: [...m[3].matchAll(/>([^<]*)<\/word>/g)].map(x => x[1]).join(' ') }));
      const c = ls.filter(l => l.t === 'CUI//REL TO US DoW');
      return { top: c.filter(l => l.y0 < 54).length, foot: c.filter(l => l.y1 > H - 54).length, all: c.length, text: ls.map(l => l.t).join('\n') };
    });
  };
  const pc = cuiAt(PF);
  C.eq('§92 printed, the sheet says CUI once at its top and once at its foot, nowhere else', J(pc.map(x => [x.top, x.foot, x.all])), J([[1, 1, 2]]));
  C.chk('§95 on paper the header names the portfolio', /F-35 Sustainment Portfolio · Monthly Outlook: 30, 60 and 90 days/.test(pc[0] ? pc[0].text : ''), (pc[0] ? pc[0].text : '').slice(0, 200));
  // §93 each office alone, printed: still one sheet, its header naming the office
  const offices = await p.evaluate(() => [...document.querySelectorAll('#uiOlPmo option')].map(o => [o.value, o.textContent]).filter(o => o[0] !== '*'));
  C.chk('(the plan has offices to choose)', offices.length >= 2, J(offices));
  const each = [];
  for (const [v, label] of offices) {
    await p.selectOption('#uiOlPmo', v);
    await p.waitForTimeout(150);
    const f = join(tmp.dir, 'ol-' + each.length + '.pdf'), b = await p.pdf({ preferCSSPageSize: true, printBackground: true });
    writeFileSync(f, b);
    const t = cuiAt(f), code = (/\(([^()]*)\)/.exec(label) || [])[1] || label;
    each.push([label, pagesOf(b), t.length && t[0].text.includes('F-35 Sustainment Portfolio · ' + code + ' · Monthly Outlook')]);
  }
  C.eq('§93 every office printed alone is one sheet whose header names it', J(each.filter(x => x[1] !== 1 || !x[2])), '[]');
  await p.selectOption('#uiOlPmo', '*');
  await p.waitForTimeout(150);
  // what paper draws: the print rules, at the sheet's width (Letter landscape, less the 0.4 in sides: 10.2 in, 979 px)
  await p.emulateMedia({ media: 'print' });
  await p.setViewportSize({ width: 979, height: 710 });
  await p.waitForTimeout(200);
  const pr = await p.evaluate(() => {
    const lineH = el => { const r = document.createRange(); r.selectNodeContents(el); return new Set([...r.getClientRects()].map(x => Math.round(x.top))).size; };
    const names = [...document.querySelectorAll('main.ol table.olli td.olnm')];
    return {
      twoLine: names.filter(td => lineH(td) > 1).map(td => td.textContent.slice(0, 30)),
      cutUfr: [...document.querySelectorAll('#uiOlUfr td.olnm')].filter(td => td.scrollWidth > td.clientWidth + 1).length,
      ell: getComputedStyle(document.querySelector('#uiOlUfr td.olnm')).textOverflow,
      past: [...document.querySelectorAll('main.ol *')].filter(el => el.getClientRects().length && el.getBoundingClientRect().right > document.documentElement.clientWidth + 1).map(el => el.tagName + '.' + el.className).slice(0, 5),
      bar: getComputedStyle(document.querySelector('main.ol .olbar')).display,
      sign: getComputedStyle(document.querySelector('main.ol .olsign')).display,
      charts: document.querySelectorAll('main.ol .olcharts .ovsvg').length,
      // each row of boxes stays one row on the sheet (a window this narrow would put them in two or three)
      rows: ['.oltiles > .tile', '.olgrid > section', '.olufrs > .olug', '.olcharts > *'].map(q => {
        const els = [...document.querySelectorAll('main.ol ' + q)], tops = new Set(els.map(e => Math.round(e.getBoundingClientRect().top)));
        // and the row is filled: its last box ends at the row's right edge (five tiles in six columns would leave one empty)
        const box = els.length ? els[0].parentElement.getBoundingClientRect() : null, ends = els.map(e => e.getBoundingClientRect().right);
        return [q, els.length, tops.size === 1, !!box && Math.abs(Math.max(...ends) - box.right) <= 2]; }),
      last: (document.querySelector('main.ol .olcharts > :last-child') || {}).id,
      head: (document.getElementById('uiPrintHead') || {}).textContent || '',
    };
  });
  C.eq('on paper the five tiles, the three months, the three unfunded lists, and the four charts with expiring money each keep one row and fill it',
    J(pr.rows), J([['.oltiles > .tile', 5, true, true], ['.olgrid > section', 3, true, true], ['.olufrs > .olug', 3, true, true], ['.olcharts > *', 5, true, true]]));
  C.eq('… expiring money last in the charts’ row', pr.last, 'uiOlExp');
  C.chk('the printed line names Data through and no import date', /· Data through \w{3}-\d{4} · /.test(pr.head) && !/imported/.test(pr.head), pr.head);
  C.eq('on paper every listed name is one line', J(pr.twoLine), '[]');
  C.chk('… a long one cut with …', pr.cutUfr > 0 && pr.ell === 'ellipsis', J([pr.cutUfr, pr.ell]));
  C.eq('… and nothing runs off the sheet’s side', J(pr.past), '[]');
  C.eq('on paper the bar and its button are not printed, the notes and reviewed lines are, and the charts stay', J([pr.bar, pr.sign, pr.charts]), J(['none', 'flex', 4]));
  if (OUT) await p.screenshot({ path: join(OUT, 'outlook-printed.png'), fullPage: true });
  C.eq('no script error', J(errs), '[]');
  C.chk('the plan’s execution year was read', Number.isInteger(fy) && fy > 2000, String(fy));
  await cx.close();
} catch (err) {
  console.error(err);
  C.chk('the test ran to its end', false, (err && err.message) || String(err));
} finally {
  if (browser) await browser.close();
  tmp.rm();
}
C.done();
