// w4-xlsx-same.mjs [--ref REF] [--board FILE] -- v2.25 W4 (item 176): EVERY WORKBOOK THE BOARD BUILDS, BEFORE AND AFTER, BYTE FOR
// BYTE. Item 176 removes options of buildXlsx and _stylesXml that no caller sets (a font's name, a shared style, a row's own
// height, a sheet's printed page and its gridlines, a sheet kept plain in a dressed workbook -- s.plain, the IDS template's,
// for which it also counts every sheet handed to buildXlsx that carries the name at all, own or inherited, and fails on
// one). Removing an option nobody asks for must not change one byte of any
// workbook a caller builds, so this builds every export that writes a workbook -- each caller of buildXlsx -- from the board at
// REF (default: the v2.25 slot commit) and from the working tree, on one fixed fixture with the clock held still, and compares
// the bytes buildXlsx hands back to each caller. Exits 1 on any difference, or when an export built nothing (a check that
// cannot run reads as a pass). Reads only; run from the repository root.
import { boot, seed } from '../../../tools/export-audit/boot.mjs';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const argOf = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const REF = argOf('--ref', '1811d0dfc973cd1575d35a10836d8c8200f67a4d');
const FILE = argOf('--board', 'prioritization-board-grid.html');
const J = JSON.stringify;
// every caller of buildXlsx in the board, by the function a person's click runs (grep "buildXlsx(" in the board: ten calls)
const EXPORTS = ['exportExcel', 'exportCSV', 'exportSrc', 'exportPlans', 'exportFydpPlan', 'exportCycCompare', 'exportFcView', 'crExport', 'exportRlgPlan', 'pmoReport'];
const mk = (id, grp, ask) => ({ id, grp, team: grp, sect: '', custom: false,
  title: id + ' title', event: id + ' event', ccar: 'JSF' + id, fy26: ask.map(() => 0), ask, alloc: null });
const FIX = { services: ['USAF', 'ANG', 'AFRC'],
  items: [mk('A', 'PSM', [12000000, 1500000, 900000]), mk('B', 'AV', [6000000, 2200000, 400000]),
          mk('C', 'MxS', [5000000, 800000, 300000]), mk('D', 'TSS', [3000000, 600000, 250000])],
  disc: [14000000, 2000000, 1000000], mand: [4000000, 900000, 300000], order: ['A', 'B', 'C', 'D'], mc: { B: true },
  alloc: { C: { m: 's', v: [3000000, 500000, 200000] } } };

// the clock held still, so a printed date or a stamp cannot differ between the two builds
const STILL = `(function(){ var R=Date, T=Date.UTC(2026,11,6,15,0,0); function D(){ return arguments.length? new (Function.prototype.bind.apply(R, [null].concat([].slice.call(arguments))))() : new R(T); }
  D.prototype=R.prototype; D.now=function(){ return T; }; D.UTC=R.UTC; D.parse=R.parse; Date=D; })(); 'ok'`;
const QUIET = `window.confirm=function(){ return true; }; window.alert=function(){}; window.prompt=function(){ return null; };
  HTMLAnchorElement.prototype.click=function(){}; 'ok'`;
const grab = (ev, fn) => JSON.parse(ev(`(function(){ var got=[], plain=0, sheets=0, _b=buildXlsx, threw='';
  buildXlsx=function(sh){ (sh||[]).forEach(function(s){ sheets++; if(s && ('plain' in Object(s))) plain++; });
    var r=_b.apply(this, arguments); got.push(r? Array.prototype.join.call(r, ',') : 'null'); return r; };
  try{ ${fn}(); }catch(e){ threw=String((e&&e.message)||e); } buildXlsx=_b; return JSON.stringify({got:got, threw:threw, plain:plain, sheets:sheets}); })()`));

function build(html) {
  const out = {};
  // the main board: four requirements on three services, both lanes, a split, Mission Critical, awards, a note, a locked PB
  // cycle compared with the working plan, a funding plan for a new requirement and a submittal held for review (the last two
  // as the suite's own route fixture sets them, audit-recon's "D. EVERY CALLER")
  const B = boot({ html }), ev = B.ev;
  ev(STILL);
  seed(ev, FIX);
  ev(`BASE_ITEMS.length=0; DATA.items.forEach(function(i){ BASE_ITEMS.push(i); BASE_ASK[i.id]=i.ask.slice(); }); applyState(S);
    S.awards['A']={mode:'single',d:FYMON[1][0],day:1}; S.awards['B']={mode:'single',d:FYMON[2][0],day:1}; S.awards['C']={mode:'single',d:FYMON[3][0],day:1};
    if(!S.notes) S.notes={}; S.notes.A='a note';
    S.wbs={A:[{w:'P6.2 - Depot Standup', v:[]}], B:[{w:'1.2.3', v:[]}], D:[{w:'P7', v:[]}, {w:'P8.1', v:[]}]}; save();
    MS.years[MS.cur]=S; blCyc='PB'; blYr=MS.cur; cycLock(); cycCmpA='PB|'+MS.cur; cycCmpB='working';
    rlgSrc=''; rlgTarget=0.2;
    pmoTake({spmtPkg:1,dir:'submit',ap:'',fy:MS.cur,ts:Date.now(),by:'PMO Lead',fromTs:1, svc:SVC.slice(), items:{A:{cons:'Their wording.'}}, base:{A:{cons:null}}},'s.json');
    fcView='p:AV'; 'ok'`);
  ev(QUIET);
  for (const fn of EXPORTS) if (fn !== 'crExport') out[fn] = grab(ev, fn);
  // the CR cash return is an O&M report on the three Navy services (the suite's XO, with a second award in the other half)
  const O = boot({ html, appn: 'O&M' }), eo = O.ev;
  eo(STILL);
  seed(eo, { services: ['STOVL', 'USMC CV', 'USN'], items: [mk('R1', 'AV', [900000, 200000, 100000]), mk('R2', 'PSM', [400000, 0, 300000])],
    disc: [5000000, 5000000, 5000000], mand: [0, 0, 0], order: ['R1', 'R2'] });
  eo(`BASE_ITEMS.length=0; DATA.items.forEach(function(i){ BASE_ITEMS.push(i); BASE_ASK[i.id]=i.ask.slice(); });
    S.awards={R1:{mode:'single', d:FYMON[2][0], day:3}, R2:{mode:'single', d:FYMON[4][0], day:20}}; applyState(S); save(); 'ok'`);
  eo(QUIET);
  out.crExport = grab(eo, 'crExport');
  return out;
}

const now = readFileSync(FILE, 'utf8');
const was = execFileSync('git', ['show', REF + ':prioritization-board-grid.html'], { maxBuffer: 1 << 28 }).toString();
const A = build(was), Bn = build(now);
let bad = 0;
const h = s => createHash('sha256').update(s).digest('hex').slice(0, 16);
for (const fn of EXPORTS) {
  const a = A[fn], b = Bn[fn];
  const same = J(a.got) === J(b.got), built = a.got.length > 0 && a.got.every(x => x !== 'null'), asked = a.plain + b.plain;
  if (!same || !built || a.threw || b.threw || asked) bad++;
  console.log((same && built && !a.threw && !b.threw && !asked ? 'same  ' : 'DIFFER') + '  ' + fn.padEnd(17) + ' workbooks ' + a.got.length + '/' + b.got.length
    + '  sheets ' + a.sheets + '/' + b.sheets + (asked ? '  SHEETS CARRYING plain: ' + a.plain + '/' + b.plain : '  none plain')
    + '  bytes ' + a.got.map(x => x.split(',').length).join('+') + ' / ' + b.got.map(x => x.split(',').length).join('+')
    + '  sha ' + a.got.map(h).join('+') + ' / ' + b.got.map(h).join('+') + (a.threw || b.threw ? '  threw: ' + (a.threw || b.threw).slice(0, 80) : ''));
}
console.log(bad ? bad + ' EXPORT(S) DIFFER, BUILT NOTHING OR HANDED A SHEET CARRYING plain' : 'EVERY WORKBOOK THE SAME, BYTE FOR BYTE, AND NO SHEET CARRYING plain (' + EXPORTS.length + ' exports, against ' + REF.slice(0, 8) + ')');
process.exit(bad ? 1 : 0);
