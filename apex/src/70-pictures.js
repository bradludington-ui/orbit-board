// §10 PICTURES — one slide block as a picture for PowerPoint (CONTRACT §10).
//
//   SP.blockCanvas(block, model)            -> a 2000 x 675 canvas: the block from its title bar through OSD Status
//   await SP.blockPng(block, model)         -> a PNG Blob of it
//   await SP.copyBlockPicture(block, model) -> {ok, message}: the PNG on the clipboard, or why not
//   await SP.allPicturesZip(model)          -> a zip Blob, one '{Ap} FY{fy}.png' per block
//
// 2000 x 675 px is 13.33 x 4.5 in at 150 dpi, the slide region v12's instructions named. v12 asked people to select a
// cell range and Copy as Picture, which came out about 1,664 x 286 px (5.8 : 1) against that 2.96 : 1 region, with the
// FY+ column hidden (FINDINGS look §10.2). Here the block is drawn to the region's own shape, every column shown.
//
// Every figure is READ from the model (SP.buildModel), printed with the tool's own formats: the picture, the screens and
// the workbook print the same numbers, so a slide can never disagree with the workbook it came from. Canvas text is
// never parsed as markup, so a hostile plan event is drawn as the characters it is.

// ---------------------------------------------------------------------------------------------------------------
// THE LOOK: §8's colours and words (FINDINGS "### look")
// ---------------------------------------------------------------------------------------------------------------
const PIC_W = 2000, PIC_H = 675;
const PIC = Object.freeze({
  navy: '#1F3A68', gold: '#FFE699', box: '#404040', grid: '#808080', ink: '#1A1A1A', closed: '#F2F2F2', plan: '#808080',
  white: '#FFFFFF', filtered: '#8A3A00',
  spot: '#1D4ED8', now: '#FFF4D6',   // §123 Spotlight: the month the data runs through, its heading and its column
  status: Object.freeze({ green: '#00B050', yellow: '#FFD700', red: '#C00000' }),
  // white on red and green, black on yellow: the word must be readable on its own colour, which never stands alone
  statusInk: Object.freeze({ green: '#FFFFFF', yellow: '#000000', red: '#FFFFFF' }),
});
const PIC_FONT = 'Calibri, Carlito, "Segoe UI", Arial, sans-serif';
// The picture's own frame, in canvas pixels: the CUI marking in a band at the top and the bottom, and the table in
// the region between, never under either band.
const PIC_CUI_BAND = 30, PIC_CUI_PX = 18, PIC_MARGIN = 16, PIC_SHOWN_H = 26;
// The table in its own units (about a pixel at 1:1), scaled as a whole to the region afterwards. Sizes follow v12:
// title bar 14 pt, header 11 pt, PMO rows 11 pt, the totals band 10 pt.
const PIC_T = Object.freeze({
  titleH: 34, headH: 30, rowH: 22, spacerH: 10, padX: 7,   // §108: the columns' widths are PIC_G's
  fTitle: 19, fHead: 14, fPmo: 14.5, fBand: 13.3,
  lPmo: 17, lBand: 16,        // line heights, for a label that wraps
});
function pic_font(px, bold, italic) { return (italic ? 'italic ' : '') + (bold ? 'bold ' : '') + px + 'px ' + PIC_FONT; }

// §108 ONE GRID FOR EVERY PICTURE (Brad, 18 Dec 2026: "make all the charts the same size. I can't have them varying so let's
// find a way to maximize the line but have it fit in a slide deck. Possibly shrink the font a little for extra long titles";
// then "For now let's do ..."). Each picture was laid out to its own titles and scaled to fill the width, so the title
// column, the months' places and the text size moved from slide to slide (377 or 520 units, text 17.7 to 19.6 px), and a
// title past 520 units took two lines. Now every column has one width: the title column holds about 85 characters at full
// size, every figure column the same, so every picture has the same scale. A requirement title is one line: too long, it
// is drawn a half pixel smaller at a time, to four fifths of its size at most, and past that it ends in "…" (the whole
// title is on the screen and in the workbook). The band's labels (Obligation % and the rest) wrap in the column as before:
// they are never cut. A figure wider than its column, which no amount under $100 billion is, widens that column rather
// than run over its neighbour. The title bar's words shrink the same way.
const PIC_G = Object.freeze({ labelW: 542, numW: 78, least: 0.8, step: 0.5 });
// one line of text in maxW: shrunk a half pixel at a time to `least` of px, then cut with "…"; {t, px}
function pic_oneLine(ctx, text, px, bold, maxW) {
  const t0 = String(text ?? '');
  let p = px;
  ctx.font = pic_font(p, bold);
  while (ctx.measureText(t0).width > maxW && p - PIC_G.step >= px * PIC_G.least - 1e-9) { p -= PIC_G.step; ctx.font = pic_font(p, bold); }
  if (ctx.measureText(t0).width <= maxW) return { t: t0, px: p };
  const ch = [...t0];
  let n = ch.length;
  while (n > 0 && ctx.measureText(ch.slice(0, n).join('').trimEnd() + '…').width > maxW) n--;
  return { t: ch.slice(0, n).join('').trimEnd() + '…', px: p };
}
function pic_grid(ctx, rows, nNum, title0) {
  const T = PIC_T, G = PIC_G;
  const widths = [G.labelW].concat(new Array(nNum).fill(G.numW));
  for (const r of rows) {
    r.cells.forEach((c, j) => {
      if (!j || !c.t) return;
      ctx.font = c.font;
      widths[j] = Math.max(widths[j], ctx.measureText(c.t).width + 2 * T.padX + (c.swatch ? 14 : 0));
    });
  }
  for (const r of rows) {
    if (r.kind === 'head') { r.h = T.headH; continue; }
    if (r.kind === 'spacer') { r.h = T.spacerH; continue; }
    const lab = r.cells[0];
    if (r.kind === 'pmo') {
      const f = pic_oneLine(ctx, lab.t, T.fPmo, true, widths[0] - 2 * T.padX);
      lab.t = f.t; lab.font = pic_font(f.px, true); lab.lines = [f.t];
      r.h = T.rowH; r.lh = T.lPmo;
      continue;
    }
    ctx.font = lab.font;
    lab.lines = pic_wrap(ctx, lab.t, widths[0] - 2 * T.padX);
    r.h = Math.max(T.rowH, lab.lines.length * T.lBand + 6);
    r.lh = T.lBand;
  }
  const natW = widths.reduce((a, b) => a + b, 0);
  const tf = pic_oneLine(ctx, title0, T.fTitle, true, natW - 2 * T.padX - 8);
  return { widths, natW, title: tf.t, titleFont: pic_font(tf.px, true) };
}
// ---------------------------------------------------------------------------------------------------------------
// LAYOUT: what goes in each cell, and how wide and tall everything is before scaling. Kept apart from the drawing, so
// a test can hold the layout to the region without reading pixels, and the pixels to the layout.
// ---------------------------------------------------------------------------------------------------------------
function pic_cols(model) { return model.cols.filter(c => c.id !== 'nodate' || model.showNoDate); }
function pic_money(c) { return typeof c === 'number' && isFinite(c) ? SP.fmtM(c) : ''; }
function pic_pct(x) { return typeof x === 'number' && isFinite(x) ? SP.fmtPct(x) : ''; }
// words into lines no wider than maxW; a word wider than a line is broken by characters, never left to run out
function pic_wrap(ctx, text, maxW) {
  const words = String(text).split(/\s+/).filter(w => w !== '');
  const lines = [];
  let cur = '';
  const push = w => {
    if (ctx.measureText(w).width <= maxW) return w;
    let piece = '';
    for (const ch of w) {
      if (piece && ctx.measureText(piece + ch).width > maxW) { lines.push(piece); piece = ch; } else piece += ch;
    }
    return piece;
  };
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (!cur || ctx.measureText(t).width <= maxW) { cur = cur ? t : push(w); continue; }
    lines.push(cur);
    cur = push(w);
  }
  if (cur || !lines.length) lines.push(cur);
  return lines;
}

// cell: {t: text, align: 'l'|'r'|'c', font, ink, fill, swatch?: status colour (a plan status)}
// §41 A PMO'S BLOCK. opt.pmo is the PMO (model.pmos[i]) whose block this is: its rows are that PMO's requirement titles
// in the block (the tree's Title level, as By PMO opens), under the same totals band. An appropriation's block lists PMOs.
function pic_rowsOf(block, opt) {
  if (!(opt && opt.pmo)) return block.pmoRows || [];
  const out = [];
  for (const n of block.tree || []) { if (n && n.kind === 'pmo') for (const c of n.children || []) out.push(c); else if (n) out.push(n); }
  return out;
}
SP.pictureName = function pictureName(block, opt) {
  const base = (block && block.apLabel ? block.apLabel : '') + ' ' + SP.fyText(block ? block.fy : '');
  if (opt && opt.ptp) return (opt.ptpPmo ? 'PMO ' + opt.ptpPmo.label + ' - ' : '') + base + ' Performance to Plan';   // §105 one office's names it
  return opt && opt.pmo ? 'PMO ' + (opt.pmo.code || opt.pmo.label || '') + ' - ' + base : base;
};
function pic_layout(ctx, block, model, opt) {
  const isPmo = !!(opt && opt.pmo);
  const T = PIC_T;
  const V = pic_cols(model);
  const nNum = V.length + 2;                 // Total, the columns, Total
  const fPmoB = pic_font(T.fPmo, true), fBandB = pic_font(T.fBand, true), fPlan = pic_font(T.fBand, true, true);
  const cell = (t, align, font, ink, fill) => ({ t, align, font, ink, fill: fill || null });
  // §123 SPOTLIGHT (Brad, 23 Dec 2026: "Go with Spotlight, on the slides and PDFs too"): the month the data runs through is
  // lit, a royal-blue heading over a pale-amber column, its Obligation % drawn larger. A status keeps its own colour.
  const lit = c => c.index === model.asOfIndex;
  const closedFill = c => (lit(c) ? PIC.now : c.closed ? PIC.closed : null);
  const rows = [];
  // the header
  rows.push({ kind: 'head', cells: [cell(isPmo ? 'Requirement Title' : 'PMO', 'c', pic_font(T.fHead, true), PIC.ink, PIC.gold), cell('Total', 'c', pic_font(T.fHead, true), PIC.ink, PIC.gold)]
    .concat(V.map(c => (lit(c) ? cell(c.label, 'c', pic_font(T.fHead, true), PIC.white, PIC.spot) : cell(c.label, 'c', pic_font(T.fHead, true), PIC.ink, PIC.gold))), [cell('Total', 'c', pic_font(T.fHead, true), PIC.ink, PIC.gold)]) });
  // the PMO rows: every PMO with money in the block (§6 item 11), never a typed list
  for (const p of pic_rowsOf(block, opt)) {
    rows.push({ kind: 'pmo', cells: [cell(p.label, 'l', fPmoB, PIC.navy), cell(pic_money(p.total), 'r', fPmoB, PIC.navy)]
      .concat(V.map(c => cell(pic_money(p.cols[c.index]), 'r', fPmoB, PIC.navy, closedFill(c))), [cell(pic_money(p.total), 'r', fPmoB, PIC.navy)]) });
  }
  rows.push({ kind: 'spacer', cells: [] });
  const band = (label, tot, each) => ({ kind: 'band', cells: [cell(label, 'r', fBandB, PIC.navy), tot].concat(V.map(each), [tot]) });
  // A slide measures the CCaR PLAN by month (CONTRACT §14.3, rule 6): its Total column is the plan and the plan's headline,
  // never a BAE report's Approved, which its months would not add to. SP.plannedOf and SP.slideOf give them; with no
  // report they are the block's own Approved and headline, so nothing on a picture moves. Only the label's word does.
  const plan = SP.plannedOf(block), sl = SP.slideOf(block);
  rows.push(band('Monthly Totals', cell(pic_money(plan), 'r', fBandB, PIC.navy),
    c => cell(pic_money(block.cols[c.index]), 'r', fBandB, PIC.navy, closedFill(c))));
  // the running sum ends in the last dated column; No date is outside it (§4.5), so its cell stays empty
  rows.push(band('Cumulative Totals', cell(pic_money(plan), 'r', fBandB, PIC.navy),
    c => cell(c.id === 'nodate' ? '' : pic_money(block.cum[c.index]), 'r', fBandB, PIC.navy, closedFill(c))));
  // the label in the one wording the screen and the workbook use too (SP.oblLabel: '0.00M', never '-M', review R7; and
  // 'CCaR plan' where a BAE report covers the block, §14.5)
  rows.push(band(SP.oblLabel(block, model),
    cell(pic_pct(sl.oblPct), 'c', fBandB, PIC.navy),
    c => {
      const o = block.obl[c.index] || {};
      // a planned percentage is not an obligation: italic and grey, as §8 prints it
      return o.kind === 'plan' ? cell(pic_pct(o.v), 'c', fPlan, PIC.plan, closedFill(c)) : cell(pic_pct(o.v), 'c', lit(c) ? pic_font(T.fBand * 1.2, true) : fBandB, PIC.navy, closedFill(c));
    }));
  rows.push(band('OSD Goal %', cell(pic_pct(sl.goal), 'c', fBandB, PIC.navy), c => cell(pic_pct(block.goalC[c.index]), 'c', fBandB, PIC.navy, closedFill(c))));
  // no status (no goal here, or No date): no fill but the closed months' grey, as the workbook and the screens draw it. A
  // word-less gold cell beside a yellow "Within 10" read as a status by colour alone (review S9)
  const st = (status, plan, c) => {
    // a blank status cell is never lit: pale amber beside a yellow "Within 10" would read as a status by colour alone (S9)
    if (!status || !PIC.status[status]) return cell('', 'c', fBandB, PIC.ink, c && c.closed ? PIC.closed : null);
    const word = SP.statusWord(status);
    // a plan status: its fill and readable ink, in italic, as the workbook prints it (CONTRACT §8)
    if (plan) return cell(word, 'c', fPlan, PIC.statusInk[status], PIC.status[status]);
    return cell(word, 'c', fBandB, PIC.statusInk[status], PIC.status[status]);
  };
  rows.push(band('OSD Status', st(sl.status, false, null), c => { const s = block.statusC[c.index] || {}; return st(s.status, s.kind === 'plan', c); }));

  // §108 ONE GRID FOR EVERY PICTURE (pic_grid): the same column widths, so the same scale, text size and column places on
  // every slide; each requirement title on one line
  const title0 = isPmo ? 'PMO: ' + (opt.pmo.label || '') + ' - ' + (block.apLabel || '') + ' ' + SP.fyText(block.fy) + ' - Spend Plan (slide-ready)'
    : (block.apLabel || '') + ' ' + SP.fyText(block.fy) + ' - Spend Plan (PMO Summary, slide-ready)';
  const { widths, natW, title, titleFont } = pic_grid(ctx, rows, nNum, title0);
  const natH = T.titleH + rows.reduce((a, r) => a + r.h, 0);

  // the region and the scale: fit the width, then shrink further if the height would not fit (CONTRACT §10)
  // NO WORDS ABOVE THE TABLE (§42; Brad, 20 Nov 2026, of the "Services shown: …; lanes shown: …" line on a filtered picture:
  // "I don't want any of the verbiage in the top left"). A picture is its table and nothing else; what a filtered picture
  // leaves out is said on the screen it was made from. SP.PIC_CUI, the older-build comparison's switch, draws it as before.
  const shown = SP.PIC_CUI === true && model.shown && !model.shown.all ? String(model.shown.text || '') : '';
  const top = PIC_CUI_BAND + (shown ? PIC_SHOWN_H : 0) + 4;
  const region = { x: PIC_MARGIN, y: top, w: PIC_W - 2 * PIC_MARGIN, h: PIC_H - PIC_CUI_BAND - 4 - top };
  let scale = region.w / natW, picH = PIC_H;
  // an appropriation's block has a row per PMO and is shrunk to the slide region's height (§10). A PMO's block has a row
  // per requirement, as many as the PMO has: shrunk to that height it could not be read, so it keeps its width's scale
  // and the picture is as tall as its rows need (§41)
  if (natH * scale > region.h) {
    if (isPmo) { region.h = Math.ceil(natH * scale); picH = top + region.h + 4 + PIC_CUI_BAND; }
    else scale = region.h / natH;
  }
  // §108 every table starts at the same place on its slide: the region's top, never centred on its own height
  const ox = region.x + (region.w - natW * scale) / 2, oy = region.y;
  return { title, titleFont, rows, widths, natW, natH, scale, ox, oy, region, shown, nCols: nNum + 1, picH,
    box: { x: ox, y: oy, w: natW * scale, h: natH * scale },
    edge: { top: { y: 0, h: PIC_CUI_BAND }, bottom: { y: picH - PIC_CUI_BAND, h: PIC_CUI_BAND } } };
}

// ---------------------------------------------------------------------------------------------------------------
// DRAWING
// ---------------------------------------------------------------------------------------------------------------
function pic_text(ctx, c, x, y, w, h, lines, lh) {
  if (!c.t) return;
  ctx.font = c.font;
  ctx.fillStyle = c.ink;
  ctx.textBaseline = 'middle';
  const T = PIC_T;
  const ls = lines || [c.t];
  const first = y + h / 2 - ((ls.length - 1) * (lh || 0)) / 2;
  ls.forEach((t, i) => {
    const yy = first + i * (lh || 0);
    if (c.swatch) {
      // a swatch beside a word (no caller draws one since the integration ruling; kept for a cell that asks)
      const tw = ctx.measureText(t).width, sw = 10, all = sw + 4 + tw;
      const sx = x + (w - all) / 2;
      ctx.fillStyle = c.swatch;
      ctx.fillRect(sx, yy - sw / 2, sw, sw);
      ctx.strokeStyle = PIC.grid; ctx.lineWidth = 0.75;
      ctx.strokeRect(sx, yy - sw / 2, sw, sw);
      ctx.fillStyle = c.ink;
      ctx.textAlign = 'left';
      ctx.fillText(t, sx + sw + 4, yy);
      return;
    }
    if (c.align === 'l') { ctx.textAlign = 'left'; ctx.fillText(t, x + T.padX, yy); }
    else if (c.align === 'r') { ctx.textAlign = 'right'; ctx.fillText(t, x + w - T.padX, yy); }
    else { ctx.textAlign = 'center'; ctx.fillText(t, x + w / 2, yy); }
  });
}

// §84 PERFORMANCE TO PLAN, one block as a slide picture: its months (plan, actual, the difference, both cumulative over the
// year's plan, and the OSD goal), then the block's line of the review's first table. Every figure is SP.ptpOf's, printed
// with the tool's formats, as the view prints it. 2000 px wide, as every picture; as tall as its rows.
function pic_ptpCanvas(b, opt) {
  if (!b || !Array.isArray(b.months)) throw new Error('There is no block to draw.');
  const cols = b.months.filter(c => c.id !== 'nodate' || c.plan || c.actual);
  const T = { titleH: 44, headH: 34, rowH: 30, gap: 16, labW: 330, fTitle: 22, fHead: 16, fRow: 16 };
  // no words above the table (§42), as every other picture: the line saying what the switches hide only where the marking is drawn
  const shown = SP.PIC_CUI === true && opt && opt.shown ? String(opt.shown) : '';
  const top = PIC_CUI_BAND + (shown ? PIC_SHOWN_H : 0);
  const W = PIC_W - 2 * PIC_MARGIN, colW = (W - T.labW) / (cols.length + 2);
  const H = top + T.titleH + T.headH + 6 * T.rowH + T.gap + T.headH + T.rowH + PIC_CUI_BAND;
  const cv = document.createElement('canvas');
  cv.width = PIC_W; cv.height = H;
  const ctx = cv.getContext && cv.getContext('2d');
  if (!ctx) throw new Error('This browser cannot draw pictures (it has no canvas), so no picture was made.');
  ctx.fillStyle = PIC.white; ctx.fillRect(0, 0, PIC_W, H);
  if (SP.PIC_CUI === true) {   // §41 as SP.blockCanvas draws it: off, the bands are left white
    ctx.fillStyle = '#000000'; ctx.font = pic_font(PIC_CUI_PX, true); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(SP.CUI, PIC_W / 2, PIC_CUI_BAND / 2); ctx.fillText(SP.CUI, PIC_W / 2, H - PIC_CUI_BAND / 2);
  }
  if (shown) { ctx.fillStyle = PIC.filtered; ctx.font = pic_font(16, true, true); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(shown, PIC_MARGIN, PIC_CUI_BAND + PIC_SHOWN_H / 2 + 2, W); }
  const x0 = PIC_MARGIN;
  let y = top;
  ctx.fillStyle = PIC.navy; ctx.fillRect(x0, y, W, T.titleH);
  ctx.fillStyle = PIC.white; ctx.font = pic_font(T.fTitle, true); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(b.apLabel + ' ' + SP.fyText(b.fy) + (b.pmo ? ' - ' + b.pmo.label : '') + ' - Performance to Plan ($M)', x0 + 12, y + T.titleH / 2, W - 24);   // §105
  y += T.titleH;
  const row = (cells, widths, h, head) => {
    let x = x0;
    cells.forEach((c, j) => {
      const w = widths[j];
      if (head || c.fill) { ctx.fillStyle = head ? PIC.gold : c.fill; ctx.fillRect(x, y, w, h); }
      pic_text(ctx, Object.assign({ align: head ? 'c' : j === 0 ? 'l' : 'r', font: pic_font(head ? T.fHead : T.fRow, head || !!c.bold), ink: c.ink || PIC.ink }, c), x, y, w, h, null, 0);
      if (head) { ctx.strokeStyle = PIC.box; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2); }
      else { ctx.strokeStyle = PIC.grid; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); }
      x += w;
    });
    y += h;
  };
  // To date and Year, as the view and the workbook have them (SP.ptpHow)
  const mw = [T.labW].concat(cols.map(() => colW), [colW, colW]);
  row([{ t: 'By month' }].concat(cols.map(c => ({ t: c.label })), [{ t: 'To date' }, { t: 'Year' }]), mw, T.headH, true);
  const line = (lab, f, fmt, d, yr) => row([{ t: lab, bold: true }].concat(cols.map(c => ({ t: fmt(c[f]) })), [{ t: d, bold: true }, { t: yr, bold: true }]), mw, T.rowH, false);
  line('Plan (start of the year)', 'plan', pic_money, pic_money(b.planToDate), pic_money(b.planYear));
  line('Actual (obligated)', 'actual', pic_money, pic_money(b.actualToDate), pic_money(b.obligated));
  line('Difference', 'diff', pic_money, pic_money(b.diffToDate), pic_money(b.obligated - b.planYear));
  line('Plan, cumulative % of the year', 'cumPlanPct', pic_pct, '', '');
  line('Actual, cumulative % of the year', 'cumActualPct', pic_pct, '', '');
  line('OSD Goal %', 'goal', pic_pct, '', '');
  y += T.gap;
  const heads = ['Plan for the year', 'Plan to date', 'Actual to date', 'Difference', '% of plan to date', 'Obligated now', '% of the year’s plan', 'OSD Goal %', 'Status'];
  const sw = heads.map(() => W / heads.length);
  row(heads.map(t => ({ t })), sw, T.headH, true);
  const st = b.status && PIC.status[b.status] ? b.status : null;
  row([pic_money(b.planYear), pic_money(b.planToDate), pic_money(b.actualToDate), pic_money(b.diffToDate), pic_pct(b.pctToDate), pic_money(b.obligated), pic_pct(b.pctOfPlan), pic_pct(b.goal)]
    .map(t => ({ t, align: 'c' })).concat([st ? { t: SP.statusWord(st), align: 'c', bold: true, fill: PIC.status[st], ink: PIC.statusInk[st] } : { t: '' }]), sw, T.rowH, false);
  return cv;
}
SP.blockCanvas = function blockCanvas(block, model, opt) {
  if (opt && opt.ptp) return pic_ptpCanvas(block, opt);
  if (!block || !model || !Array.isArray(model.cols)) throw new Error('There is no block to draw.');
  const cv = document.createElement('canvas');
  cv.width = PIC_W; cv.height = PIC_H;
  const ctx = cv.getContext && cv.getContext('2d');
  if (!ctx) throw new Error('This browser cannot draw pictures (it has no canvas), so no picture was made.');
  const L = pic_layout(ctx, block, model, opt);
  if (L.picH !== PIC_H) cv.height = L.picH;      // sizing a canvas clears it and resets its state: done before anything is drawn
  ctx.fillStyle = PIC.white;
  ctx.fillRect(0, 0, PIC_W, L.picH);
  // NO CUI MARKING ON A PICTURE (§41; Brad, 19 Nov 2026: "need to remove the CUI statement from the screen captures. It
  // will be on the slides the images are put on"). The bands it stood in are left white, so the table sits where it did.
  if (SP.PIC_CUI === true) {
    ctx.fillStyle = '#000000';
    ctx.font = pic_font(PIC_CUI_PX, true);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(SP.CUI, PIC_W / 2, PIC_CUI_BAND / 2);
    ctx.fillText(SP.CUI, PIC_W / 2, L.picH - PIC_CUI_BAND / 2);
  }
  // what the picture shows, when not everything is shown (§4.3): a slide is a product too
  if (L.shown) {
    ctx.fillStyle = PIC.filtered;
    ctx.font = pic_font(16, true, true);
    ctx.textAlign = 'left';
    ctx.fillText(L.shown, PIC_MARGIN, PIC_CUI_BAND + PIC_SHOWN_H / 2 + 2, PIC_W - 2 * PIC_MARGIN);
  }
  ctx.save();
  ctx.setTransform(L.scale, 0, 0, L.scale, L.ox, L.oy);
  const T = PIC_T, W = L.natW;
  // the title bar
  ctx.fillStyle = PIC.navy;
  ctx.fillRect(0, 0, W, T.titleH);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, T.titleH); ctx.clip();
  ctx.fillStyle = PIC.white; ctx.font = L.titleFont || pic_font(T.fTitle, true); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(L.title, T.padX + 4, T.titleH / 2);
  ctx.restore();
  ctx.strokeStyle = PIC.box; ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, W - 2, T.titleH - 2);
  // the rows
  let y = T.titleH;
  for (const r of L.rows) {
    if (r.kind === 'spacer') { y += r.h; continue; }
    let x = 0;
    r.cells.forEach((c, j) => {
      const w = L.widths[j];
      if (c.fill) { ctx.fillStyle = c.fill; ctx.fillRect(x, y, w, r.h); }
      pic_text(ctx, c, x, y, w, r.h, j === 0 && c.lines ? c.lines : null, r.lh);
      if (r.kind === 'head') { ctx.strokeStyle = PIC.box; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, r.h - 2); }
      else { ctx.strokeStyle = PIC.grid; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, r.h - 1); }
      x += w;
    });
    y += r.h;
  }
  ctx.restore();
  return cv;
};

// THE PNG'S RESOLUTION. A canvas writes no pHYs chunk, and Office places a PNG without one at 96 dpi: 2000 x 675 px came
// out 20.83 x 7.03 in, larger than a 13.33 x 7.5 in slide, and its size on the slide was whatever PowerPoint's
// shrink-to-fit made of it (review XP-7). One pHYs chunk saying 150 dpi (5906 px a metre) goes right after IHDR, before
// any image data, as the PNG specification orders it; one already there is replaced, never doubled.
const PIC_PPM = Math.round(150 / 0.0254);   // 5906
const PIC_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function pic_crc(u8, from, to) {
  let c = 0xFFFFFFFF;
  for (let i = from; i < to; i++) c = PIC_CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
// a PNG's bytes -> the same with one pHYs of 150 dpi; anything that is not a PNG with IHDR first comes back unchanged
function pic_withDpi(u8) {
  const sig = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
  if (!(u8 instanceof Uint8Array) || u8.length < 33 || sig.some((b, i) => u8[i] !== b)) return u8;
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  const type = i => String.fromCharCode(u8[i + 4], u8[i + 5], u8[i + 6], u8[i + 7]);
  if (type(8) !== 'IHDR') return u8;
  const keep = [];          // [from, to) runs of the original bytes to keep (the signature too), any pHYs left out
  let i = 8, run = 0;
  while (i + 12 <= u8.length) {
    const len = dv.getUint32(i), end = i + 12 + len;
    if (end > u8.length) return u8;
    if (type(i) === 'pHYs') { keep.push([run, i]); run = end; }
    i = end;
    if (type(i - 12 - len) === 'IEND') break;
  }
  keep.push([run, u8.length]);
  const ch = new Uint8Array(21);
  const cv = new DataView(ch.buffer);
  cv.setUint32(0, 9); ch.set([0x70, 0x48, 0x59, 0x73], 4);   // length 9, 'pHYs'
  cv.setUint32(8, PIC_PPM); cv.setUint32(12, PIC_PPM); ch[16] = 1;   // px per metre, x and y; unit: the metre
  cv.setUint32(17, pic_crc(ch, 4, 17));
  const ihdrEnd = 8 + 12 + dv.getUint32(8);
  const total = keep.reduce((a, [f, t]) => a + t - f, 0) + ch.length;
  const out = new Uint8Array(total);
  let o = 0;
  for (const [f, t] of keep) {
    // the chunk goes in right after IHDR, which the first run of kept bytes always holds
    if (f <= ihdrEnd && ihdrEnd <= t) {
      out.set(u8.subarray(f, ihdrEnd), o); o += ihdrEnd - f;
      out.set(ch, o); o += ch.length;
      out.set(u8.subarray(ihdrEnd, t), o); o += t - ihdrEnd;
    } else { out.set(u8.subarray(f, t), o); o += t - f; }
  }
  return out;
}

// The PNG is encoded with toDataURL, synchronously, not with toBlob. Measured at integration in Chromium on the real
// workbook: with the Slide blocks view on screen, toBlob on a canvas that is not in the page waited about a second
// for the browser's idle time on every picture (Save all pictures took 17 s for 11 blocks); toDataURL takes about 20 ms.
// toBlob stays as the way out for a browser whose toDataURL does not give a PNG.
function pic_dataUrlBlob(url) {
  const i = url.indexOf(',');
  if (!/^data:image\/png;base64,/.test(url.slice(0, i + 1))) return null;
  const bin = atob(url.slice(i + 1));
  const a = new Uint8Array(bin.length);
  for (let k = 0; k < bin.length; k++) a[k] = bin.charCodeAt(k);
  return new Blob([pic_withDpi(a)], { type: 'image/png' });
}
SP.blockPng = function blockPng(block, model, opt) {
  return new Promise((resolve, reject) => {
    let cv;
    try { cv = SP.blockCanvas(block, model, opt); } catch (e) { reject(e); return; }
    const fail = () => new Error('The picture of ' + SP.pictureName(block, opt) + ' could not be made into a PNG.');
    if (typeof cv.toDataURL === 'function') {
      let b = null;
      try { b = pic_dataUrlBlob(cv.toDataURL('image/png')); } catch (e) { b = null; }
      if (b) { resolve(b); return; }
    }
    if (typeof cv.toBlob !== 'function') { reject(new Error('This browser cannot turn a drawing into a PNG, so no picture was made.')); return; }
    cv.toBlob(b => {
      if (!b) { reject(fail()); return; }
      b.arrayBuffer().then(ab => resolve(new Blob([pic_withDpi(new Uint8Array(ab))], { type: 'image/png' })), () => resolve(b));
    }, 'image/png');
  });
};

// The clipboard. The PNG goes to the clipboard as a PROMISE: Safari honours a write only when it starts in the click
// itself, and drawing first would end that. Where the browser refuses (no permission, an old browser, a locked-down
// profile), the reason is said in plain words and Save picture, which always works, is offered instead.
SP.copyBlockPicture = async function copyBlockPicture(block, model, opt) {
  const name = (block && block.apLabel ? SP.pictureName(block, opt) : 'this block');
  const instead = ' Use Save picture to keep it as a file instead.';
  const cb = typeof navigator !== 'undefined' ? navigator.clipboard : null;
  if (!cb || typeof cb.write !== 'function' || typeof ClipboardItem !== 'function') {
    return { ok: false, message: 'This browser does not let a page put a picture on the clipboard, so the picture of ' + name + ' was not copied.' + instead };
  }
  const png = SP.blockPng(block, model, opt);
  png.catch(() => {});      // the failure is reported once, below, never as an unhandled rejection besides
  try {
    await cb.write([new ClipboardItem({ 'image/png': png })]);
  } catch (e) {
    let why;
    try { await png; why = null; } catch (e2) { why = 'it could not be drawn: ' + ((e2 && e2.message) || e2); }
    if (!why) why = e && e.name === 'NotAllowedError' ? 'the browser did not allow this page to use the clipboard'
      : 'the clipboard refused it' + (e && e.message ? ': ' + e.message : '');
    return { ok: false, message: 'The picture of ' + name + ' was not copied: ' + why + '.' + instead };
  }
  // The browser re-encodes a clipboard picture and may drop its 150 dpi (review XP-7), so the size is said, not promised
  let tall = PIC_H;
  if (opt && (opt.pmo || opt.ptp)) { try { tall = SP.blockCanvas(block, model, opt).height; } catch (e) { tall = PIC_H; } }
  return { ok: true, message: 'The picture of ' + name + ' is on the clipboard (2000 x ' + tall + ' px, drawn for 13.33 x ' + (tall === PIC_H ? '4.5' : (tall / 150).toFixed(2)) + ' in): paste it into the slide;'
    + ' if it comes in larger, set its width to 13.33 in.' };
};

SP.allPicturesZip = async function allPicturesZip(model) {
  if (!model || !Array.isArray(model.blocks) || !model.blocks.length) throw new Error('There is no block to draw, so no pictures were made.');
  const files = [];
  for (const b of model.blocks) files.push({ name: b.apLabel + ' ' + SP.fyText(b.fy) + '.png', data: await SP.blockPng(b, model) });
  // and every PMO's blocks, in a folder of their own (§41)
  for (const p of model.pmos || []) for (const b of p.blocks || []) files.push({ name: 'By PMO/' + SP.pictureName(b, { pmo: p }) + '.png', data: await SP.blockPng(b, model, { pmo: p }) });
  return new Blob([await SP.zipFiles(files)], { type: 'application/zip' });
};
