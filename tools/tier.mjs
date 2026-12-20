#!/usr/bin/env node
// npm run tier [-- <base> [<head>]] [--claim N] [--proof]
//
// Item 166 (v2.27): a release check sized to the change. Reads the diff and names the LEAST tier it allows:
//   1  wording or look        npm run check, the blocks nearest the change, and the browser checks
//   2  a screen's behaviour   tier 1, plus every suite that covers that screen, run whole
//   3  money or saving data   the full gate, as before
// Anything touching tiers(), the money helpers, an export, buildSavedHtml, an import door or storage is tier 3, and a change
// cannot claim a lower tier than this says (--claim N exits 1 when N is lower). The answer is a floor, never a ceiling: the person
// running the gate may always run more.
//
// With no arguments it reads the working tree against where this branch left main (git merge-base origin/main HEAD).
// --proof classifies the last ten ORBIT versions and the last ten APEX versions, each of a kind known from SHIPPED.md, and fails if
// any is called lower than its kind (calling one higher is reported, and allowed).
//
// It reads git only; it writes nothing.
import { execFileSync } from 'node:child_process';

const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 30 });
const BOARD = 'prioritization-board-grid.html';

// ── What is money or saving data ─────────────────────────────────────────────────────────────────────────────────────────────
// The board: named in CLAUDE.md §2-§5 and §7, each one implementation of a rule about money, a figure that leaves the file, or what
// is kept. A function whose name matches is tier 3 wherever a hunk falls inside it or a changed line declares it.
const BOARD_MONEY = new RegExp('^(?:' + [
  'tiers\\w*', 'tierTotals', 'flowEnts\\w*', 'basis\\w*', 'apportion', 'apExact', 'D\\$', 'parseAmt', 'amt[A-Z]\\w*', 'qtyRead',
  'buyDollars', 'money', 'askVecOf', 'applyAskVec', 'setAsk', 'svcAlloc', 'seedSplit', 'convertAllToSplit', 'setFsrc\\w*',
  'scalarSrcVec', 'fsDirVec', 'drew\\w*', 'directedLine', 'trimAbsorb', 'clin(?:Split|ToRow|ReadOnly|List|Set\\w*)',
  '\\w*(?:Unf|unf)\\w*Of', 'unfTotOf', 'beyondSvcOf', 'trimSvcOf', 'mc[A-Z]\\w*', 'pmo(?:Shares|Parts)Of', 'pmoSplit', 'pmoKeys',
  'baOf', 'ba[A-Z]\\w*', 'applyBudget', 'ppLanesOf', 'pp(?:Mig|Apply)\\w*', 'fit(?:Model|Vs)', 'mand(?:On|Live|LeftOf)', 'landSvc',
  'monSpreadOf', 'forecast', 'crBuckets', 'awd(?:Cmp|Norm|Day)', 'budResolve', 'cyc[A-Z]\\w*', 'fydp\\w*', 'cbr\\w*', 'certify\\w*',
  'cert[A-Z]\\w*', 'ndData', 'scenOpt', 'rcnOfClinSvc', 'src[A-Z]\\w*', 'SRC_\\w+',
  'export\\w*', 'exp(?:Name|Title|Stamp)', 'xlsx\\w*', 'buildXlsx', '_x\\w*', 'csvCell',
  'save\\w*', 'saved\\w*', 'buildSaved\\w*', 'persist', 'ls[A-Z]\\w*', 'keepAside', 'kept\\w*', 'fh[A-Z]\\w*', 'writer\\w*',
  'apply(?:Store|State)', 'normalizeStore', 'retiredDrop', 'stray\\w*', '_boot\\w*', 'inbound\\w*', 'in[A-Z]\\w*Why', 'inRefuse',
  'imp[A-Z]\\w*', 'fullImport\\w*', 'cons[A-Z]\\w*', 'pkg\\w*', 'svc(?:Remap|Relabel|SaveList|Rename|Check)\\w*',
  'pmo(?:Submit|Take|Apply|Sync|Norm|SaveCopy|Bare|Fields|KeysOf|HomeOf)\\w*', 'publishPmoCopy',
  'req(?:Create|Apply|Purge|Needs)', 'newReqSeq', 'yearCopy', 'years?Mend\\w*', 'customMend\\w*', 'jrnl\\w*', 'reopenPage',
  'memOnlyNow', 'apStoreOf', 'dest(?:Migrate|Of)',
].join('|') + ')$');
// Words that are storage or the saved file wherever they appear in changed code.
const STORE_WORDS = /\blocalStorage\b|\bsessionStorage\b|\bindexedDB\b|\bpubState\b|\bSRC0\b|\bDecompressionStream\b|\bshowSaveFilePicker\b|\bcreateWritable\b/;

// APEX: one module per job (apex/src). An engine, an export, a reader and the store are tier 3; the screens are tier 2; the look
// is tier 1. In the store a hunk that only raises SP.VERSION is tier 1 (every APEX change raises it).
const APEX_MOD = {
  '10-util.js': 2, '20-xlsx-read.js': 3, '30-import.js': 3, '40-engine.js': 3, '46-publish.js': 3, '47-pdf.js': 3,
  '48-emblem.js': 1, '50-xlsx-write.js': 3, '60-export.js': 3, '70-pictures.js': 2, '80-store.js': 3, '90-ui.js': 2,
  'style.css': 1, 'shell.html': 1,
};
const APEX_UTIL_MONEY = /^(?:fmt\w*|money\w*|round\w*|cents\w*|dollars\w*|num\w*|parse\w*|sum\w*|ap[A-Z]\w*|fy\w*)$/;

// ── Reading a diff ───────────────────────────────────────────────────────────────────────────────────────────────────────────
// Each hunk: the new file's lines it starts at, and the lines taken out and put in.
function hunks(diff) {
  const files = new Map();
  let f = null, h = null;
  for (const ln of diff.split('\n')) {
    if (ln.startsWith('diff --git ')) { f = null; h = null; continue; }
    if (ln.startsWith('+++ ')) { const p = ln.slice(4); f = p === '/dev/null' ? null : p.replace(/^b\//, ''); if (f && !files.has(f)) files.set(f, []); continue; }
    if (ln.startsWith('--- ')) { const p = ln.slice(4); if (p !== '/dev/null') { const o = p.replace(/^a\//, ''); if (!files.has(o)) files.set(o, []); f = o; } continue; }
    const m = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(ln);
    if (m) { h = { at: +m[3], oldAt: +m[1], del: [], add: [] }; if (f) files.get(f).push(h); continue; }
    if (!h) continue;
    if (ln.startsWith('-')) h.del.push(ln.slice(1)); else if (ln.startsWith('+')) h.add.push(ln.slice(1));
  }
  return files;
}

// A changed line's code with its strings and comments taken out: a hunk whose code is the same either side changed only words.
function codeOnly(lines) {
  let s = lines.join('\n');
  s = s.replace(/\/\*[\s\S]*?\*\//g, ' ');
  s = s.replace(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g, "''");
  s = s.replace(/(^|[^:\\])\/\/[^\n]*/g, '$1');
  return s.replace(/\s+/g, '');
}

// The board's regions, by line: style, the guide's template, markup, the main script.
function boardRegions(text) {
  const L = text.split('\n'), reg = new Array(L.length + 2).fill('markup');
  let mode = 'markup';
  for (let i = 0; i < L.length; i++) {
    const s = L[i];
    if (mode === 'markup') {
      if (/<style\b/.test(s)) mode = 'style';
      else if (/<template id="helpDoc"/.test(s)) mode = 'guide';
      else if (/<script\b(?![^>]*type="application\/json")/.test(s) && !/<\/script>/.test(s)) mode = 'script';
    }
    reg[i + 1] = mode;
    if (mode === 'style' && /<\/style>/.test(s)) mode = 'markup';
    else if (mode === 'guide' && /<\/template>/.test(s)) mode = 'markup';
    else if (mode === 'script' && /<\/script>/.test(s)) mode = 'markup';
  }
  return { L, reg };
}

// The top-level declaration a line falls in: the nearest declaration at the start of a line above it.
const DECL = /^(?:async\s+)?function\s*\*?\s*([\w$]+)\s*\(|^(?:const|let|var)\s+([\w$]+)\s*=|^SP\.([\w$]+)\s*=|^([\w$]+)\s*=\s*function\b/;
function enclosing(L, at) {
  for (let i = Math.min(at, L.length) - 1; i >= 0; i--) { const m = DECL.exec(L[i]); if (m) return m[1] || m[2] || m[3] || m[4]; }
  return '';
}
function declared(lines) {
  const out = [];
  for (const s of lines) {
    const m = DECL.exec(s.replace(/^\s+/, '')); if (m) out.push(m[1] || m[2] || m[3] || m[4]);
  }
  return out;
}

function readAt(rev, path) {
  try { return rev === null ? execFileSync('cat', [path], { encoding: 'utf8', maxBuffer: 1 << 30 }) : git('show', rev + ':' + path); }
  catch (e) { return ''; }
}

// ── Classifying ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
function classify(base, head) {
  const args = ['diff', '-U0', '--no-color', '--no-renames', base].concat(head ? [head] : []);
  const files = hunks(git(...args));
  const out = [];
  for (const [path, H] of files) {
    const r = { path, tier: 1, why: [] };
    const up = (t, w) => { if (t > r.tier) { r.tier = t; r.why = []; } if (t === r.tier && r.why.length < 4 && !r.why.includes(w)) r.why.push(w); };
    if (/\.md$/.test(path) || /^recovery\//.test(path) || /^assets\//.test(path) || /^apex\/assets\//.test(path) || /^apex\/docs\//.test(path)) {
      up(1, 'notes, records or pictures');
    } else if (path === 'apex/apex.html') {
      up(1, 'built from apex/src (node apex/build.mjs --check holds them together)');
    } else if (/^apex\/test\/[\w.-]+\.test\.mjs$/.test(path) || /^tools\/export-audit\/audit[\w-]*\.mjs$/.test(path) || /^tools\/(?!check\.mjs|chrome\.mjs|tier\.mjs)[\w-]+\.mjs$/.test(path)) {
      up(1, 'one check: run it whole');
    } else if (/^\.github\//.test(path) || /^tools\//.test(path) || /^apex\/test\//.test(path) || path === 'package.json' || path === 'apex/build.mjs') {
      up(2, 'a check, or how the checks run: run the suites it belongs to whole');
    } else if (path === BOARD) {
      const text = readAt(head || null, path), { L, reg } = boardRegions(text);
      const oldText = readAt(base, path), oldL = oldText.split('\n');
      for (const h of H) {
        const at = Math.max(1, h.at), region = reg[at] || 'markup';
        const all = h.add.concat(h.del), code = codeOnly(h.add) !== codeOnly(h.del);
        if (STORE_WORDS.test(all.join('\n'))) { up(3, 'storage or the saved file (' + (all.join('\n').match(STORE_WORDS) || [''])[0] + ')'); continue; }
        if (all.every(s => /^\s*const BUILD='v\d+\.\d+ \([^)]*\)';\s*$/.test(s) || /^\s*$/.test(s))) { up(1, 'the BUILD stamp'); continue; }
        if (region === 'style') { up(1, 'the look (style)'); continue; }
        if (region === 'guide') { up(1, 'the guide\'s words'); continue; }
        if (region === 'markup') {
          if (all.some(s => /<script|Content-Security-Policy|on[a-z]+=/i.test(s))) up(2, 'markup with a handler, a script or the CSP');
          else up(1, 'markup');
          continue;
        }
        const names = new Set([enclosing(L, at), enclosing(oldL, Math.max(1, h.oldAt))].concat(declared(all)).filter(Boolean));
        const money = [...names].filter(n => BOARD_MONEY.test(n));
        if (money.length) { up(3, 'money or saving: ' + money.slice(0, 3).join(', ')); continue; }
        if (!code) { up(1, 'words or comments in ' + ([...names][0] || 'the script')); continue; }
        up(2, 'behaviour: ' + ([...names].slice(0, 2).join(', ') || 'the script'));
      }
    } else if (/^apex\/src\//.test(path)) {
      const mod = path.slice('apex/src/'.length), base0 = APEX_MOD[mod] || 2;
      const text = readAt(head || null, path), L = text.split('\n'), oldL = readAt(base, path).split('\n');
      for (const h of H) {
        const all = h.add.concat(h.del), code = codeOnly(h.add) !== codeOnly(h.del);
        if (all.every(s => /^\s*SP\.VERSION\s*=\s*'[\d.-]+';\s*$/.test(s) || /^\s*$/.test(s))) { up(1, 'SP.VERSION'); continue; }
        if (base0 === 1) { up(1, 'the look (' + mod + ')'); continue; }
        if (STORE_WORDS.test(all.join('\n'))) { up(3, 'storage or the saved file (' + mod + ')'); continue; }
        if (!code) { up(1, 'words or comments in ' + mod); continue; }
        const names = new Set([enclosing(L, h.at), enclosing(oldL, Math.max(1, h.oldAt))].concat(declared(all)).filter(Boolean));
        if (mod === '10-util.js') {
          const m = [...names].filter(n => APEX_UTIL_MONEY.test(n));
          if (m.length) { up(3, 'money helpers: ' + m.slice(0, 3).join(', ')); continue; }
        }
        up(base0, (base0 === 3 ? 'money, an export, a reader or the store: ' : 'behaviour: ') + mod + ([...names][0] ? ' (' + [...names][0] + ')' : ''));
      }
    } else {
      up(2, 'another file');
    }
    out.push(r);
  }
  const tier = out.reduce((t, r) => Math.max(t, r.tier), 1);
  return { tier, files: out };
}

const RUN = {
  1: 'npm run check; the blocks nearest the change; the browser checks for what moved (apex: node apex/test/design.test.mjs)',
  2: 'tier 1, plus every suite that covers that screen, run whole (apex: node apex/test/run-all.mjs)',
  3: 'the full gate: npm run check, npm run audit whole with 8 GB, the browser checks of CLAUDE.md §10, apex run-all, and the proof of every new or retargeted mutation',
};
const NAME = { 1: 'wording or look', 2: 'a screen\'s behaviour', 3: 'money or saving data' };

// ── The proof: the last ten versions of each tool, each of a kind known from SHIPPED.md ─────────────────────────────────────
const PROOF = [
  // ORBIT
  ['2e30ed14', 'ORBIT v2.26', 2, 'the left menu kept consistent with APEX (menus and the paths named in messages)'],
  ['0009e798', 'ORBIT v2.25', 3, 'the change bridge, Certify this board, the Spend Plan Source\'s active year'],
  ['0ce315f5', 'ORBIT v2.24', 3, 'Allocate prints $K; one walk per draw (tiersDraw); dead code removed'],
  ['ea0a2733', 'ORBIT v2.23', 3, 'mandatory on or off, per year; Allocate every requirement'],
  ['3f63fd99', 'ORBIT v2.22', 2, 'the new look, the Funding page\'s tiles, the record as a card'],
  ['fc3445de', 'ORBIT v2.21', 2, 'ORBIT in APEX\'s look; code nothing reached removed'],
  ['7d6792b0', 'ORBIT v2.20', 3, 'copy one PPBE cycle\'s controls into another (writes a position\'s figures)'],
  ['ce0783c4', 'ORBIT v2.19', 3, 'removed features\' data dropped on opening (retiredDrop)'],
  ['275d2f72', 'ORBIT v2.18', 3, 'the row, the tiles and the journal print the figures they name'],
  ['97aaac31', 'ORBIT v2.17', 3, 'what could put a wrong value in the board'],
  // APEX
  ['646385b1', 'APEX 2026-12-20.2', 3, 'Sustainment Pulse and its dates, kept in the plan'],
  ['4d1eb025', 'APEX 2026-12-19.2', 1, 'a long heading wraps, the Data uploaded note, every view fits 320 px'],
  ['f1edb9bd', 'APEX 2026-12-19', 1, 'every record title on one line, every picture one size'],
  ['01282420', 'APEX 2026-12-16', 1, 'the unused styles taken out'],
  ['59cd67d5', 'APEX 2026-12-15', 3, 'CR Cash Needs for one PMO, and a By PMO workbook sheet'],
  ['4054214d', 'APEX 2026-12-14.2', 3, 'Plan vs Actual for one PMO (engine, workbook, slides)'],
  ['1d6db9b9', 'APEX 2026-12-14', 1, 'the Overview\'s columns say what they are'],
  ['77757a30', 'APEX 2026-12-13.4', 3, 'Plan vs Actual reads the OBBBA marks (engine)'],
  ['ada1685a', 'APEX 2026-12-13.3', 3, 'the Annual Outlook\'s months agree with Results (engine)'],
  ['35c476a9', 'APEX 2026-12-13.2', 3, 'the Annual Outlook, the year in review (engine, workbook)'],
];

const argv = process.argv.slice(2);
if (argv.includes('--proof')) {
  let bad = 0, over = 0;
  for (const [sha, what, known, why] of PROOF) {
    const { tier, files } = classify(sha + '^1', sha);
    const mark = tier < known ? 'LOW ' : tier > known ? 'high' : 'ok  ';
    if (tier < known) bad++; if (tier > known) over++;
    const top = files.filter(f => f.tier === tier).slice(0, 2).map(f => f.path + ': ' + f.why[0]).join('; ');
    console.log(mark + ' ' + what.padEnd(18) + ' known ' + known + '  said ' + tier + '   ' + why + (tier !== known ? '\n       ' + top : ''));
  }
  console.log('\n' + (bad ? '✗ ' + bad + ' version(s) called lower than their kind' : '✓ no version is called lower than its kind') +
    (over ? '; ' + over + ' called higher (allowed: the answer is a floor)' : ''));
  process.exit(bad ? 1 : 0);
}

const claimAt = argv.indexOf('--claim'), claim = claimAt >= 0 ? +argv[claimAt + 1] : null;
const pos = argv.filter((a, i) => !a.startsWith('--') && !(claimAt >= 0 && i === claimAt + 1));
let base = pos[0], head = pos[1] || null;
if (!base) { try { base = git('merge-base', 'origin/main', 'HEAD').trim(); } catch (e) { base = 'HEAD'; } }
const { tier, files } = classify(base, head);
console.log('Tier against ' + base.slice(0, 12) + (head ? '..' + head : ' (the working tree)') + ':\n');
for (const f of files.sort((a, b) => b.tier - a.tier || a.path.localeCompare(b.path))) {
  console.log('  ' + f.tier + '  ' + f.path + (f.why.length ? '  —  ' + f.why.join('; ') : ''));
}
if (!head) {
  const un = git('ls-files', '--others', '--exclude-standard').split('\n').filter(Boolean);
  if (un.length) console.log('\n  not yet added to git, so not read (git add them, or git add -N): ' + un.join(', '));
}
console.log('\nThe least tier this change allows: ' + tier + ' (' + NAME[tier] + ')\nRun: ' + RUN[tier]);
if (claim !== null) {
  if (!(claim >= 1 && claim <= 3)) { console.log('\n✗ --claim takes 1, 2 or 3'); process.exit(2); }
  if (claim < tier) { console.log('\n✗ the change claims tier ' + claim + ', lower than the ' + tier + ' it allows'); process.exit(1); }
  console.log('\n✓ the claim of tier ' + claim + ' is allowed');
}
