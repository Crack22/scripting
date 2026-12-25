// TickerTape · 三尺寸绘制 + 视图模型
// 小号 = 单标的大数字；中号 = 3 标的列表；大号 = 指数条 + 6 标的列表。

import { codeOfSecid, type WatchItem } from "./config";
import {
  arrowOf, directionOf, fmtChange, fmtPct, fmtPrice, overallState, toneOf,
  type ColorMode, type MarketState, type Snapshot, type Tone,
} from "./model";
import { palette, toneColor, type Scheme } from "./palette";
import { drawBadge, drawDotGrid, drawText, hline, type Ctx2D } from "./drawkit";
import type { Dict } from "./i18n";

export type Family = "small" | "medium" | "large";

export const REF_SIZE: Record<Family, { width: number; height: number }> = {
  small: { width: 155, height: 155 },
  medium: { width: 329, height: 155 },
  large: { width: 329, height: 345 },
};

export interface RowVM {
  secid: string;
  name: string;
  code: string;
  priceText: string;
  pctText: string;
  changeText: string;
  arrow: string;
  tone: Tone;
  hasData: boolean;
}

export interface TickerVM {
  rows: RowVM[];
  indexRows: RowVM[];
  state: MarketState;
  offline: boolean;
  demo: boolean;
  /** 页脚：更新时间 / 离线 / 示意 */
  footer: string;
  hasData: boolean;
}

export function buildRows(
  items: WatchItem[], snapshot: Snapshot | null, colorMode: ColorMode, limit: number,
): RowVM[] {
  return items.slice(0, limit).map((it) => {
    const q = snapshot?.quotes?.[it.secid];
    const dir = directionOf(q?.pct);
    return {
      secid: it.secid,
      name: q?.name || it.name || codeOfSecid(it.secid),
      code: codeOfSecid(it.secid),
      priceText: fmtPrice(q?.price),
      pctText: fmtPct(q?.pct),
      changeText: fmtChange(q?.change),
      arrow: arrowOf(dir),
      tone: toneOf(dir, colorMode),
      hasData: !!q && q.price != null,
    };
  });
}

export function clockText(ts: number): string {
  // 页脚时间按上海时间显示（行情以 A股为锚）
  try {
    return new Date(ts + 8 * 3600 * 1000).toISOString().slice(11, 16);
  } catch {
    return "--:--";
  }
}

export function buildVM(opts: {
  watch: WatchItem[];
  indexItems: WatchItem[];
  snapshot: Snapshot | null;
  colorMode: ColorMode;
  now: number;
  dict: Dict;
  demo?: boolean;
}): TickerVM {
  const { watch, indexItems, snapshot, colorMode, now, dict } = opts;
  const demo = !!opts.demo;
  const offline = !demo && !!snapshot?.offline;
  const footer = demo
    ? dict.demo
    : offline
      ? dict.offline
      : snapshot
        ? dict.updatedAt(clockText(snapshot.fetchedAt))
        : dict.noData;
  return {
    rows: buildRows(watch, snapshot, colorMode, 6),
    indexRows: buildRows(indexItems, snapshot, colorMode, 3),
    state: overallState(watch.length ? watch : indexItems, now),
    offline,
    demo,
    footer,
    hasData: !!snapshot && Object.keys(snapshot.quotes).length > 0,
  };
}

function stateText(state: MarketState, dict: Dict): string | null {
  switch (state) {
    case "open": return dict.stateOpen;
    case "lunch": return dict.stateLunch;
    case "pre": return dict.statePre;
    case "closed": return dict.stateClosed;
    default: return null;
  }
}

function header(ctx: Ctx2D, w: number, vm: TickerVM, scheme: Scheme, dict: Dict): void {
  const p = palette(scheme);
  const glow = scheme === "dark";
  drawText(ctx, "TICKERTAPE", 14, 20, { size: 11, color: p.amberDim, bold: true, glow });
  const badge = vm.demo ? dict.demo : stateText(vm.state, dict);
  if (badge) {
    const color = vm.state === "open" && !vm.demo ? p.green : p.amber;
    drawBadge(ctx, badge, w - 12, 20, { size: 10, color, bg: p.badgeBg });
  }
}

function footer(ctx: Ctx2D, w: number, h: number, vm: TickerVM, scheme: Scheme): void {
  const p = palette(scheme);
  drawText(ctx, vm.footer, 14, h - 14, { size: 10, color: vm.offline ? p.red : p.inkSub, maxWidth: w - 28 });
}

function emptyState(ctx: Ctx2D, size: { width: number; height: number }, scheme: Scheme, dict: Dict): void {
  const p = palette(scheme);
  drawText(ctx, "TICKERTAPE", size.width / 2, size.height / 2 - 16, {
    size: 13, color: p.amber, align: "center", bold: true, glow: scheme === "dark",
  });
  drawText(ctx, dict.noData, size.width / 2, size.height / 2 + 10, {
    size: 11, color: p.inkSub, align: "center", maxWidth: size.width - 24,
  });
}

function background(ctx: Ctx2D, size: { width: number; height: number }, scheme: Scheme): void {
  const p = palette(scheme);
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, size.width, size.height);
  drawDotGrid(ctx, size.width, size.height, p.gridDot);
}

/** 一行标的：名称+代码 | 现价 | 涨跌幅（箭头） */
function drawRow(
  ctx: Ctx2D, row: RowVM, x: number, y: number, w: number, scheme: Scheme,
  opts: { nameSize: number; priceSize: number; showChange?: boolean },
): void {
  const p = palette(scheme);
  const glow = scheme === "dark";
  const tone = toneColor(p, row.tone);
  const pctText = `${row.arrow} ${row.pctText}`;
  // 右侧涨跌幅先占位，名称区吃剩余宽度
  drawText(ctx, pctText, x + w, y, { size: opts.priceSize - 1, color: tone, align: "right", bold: true, glow });
  drawText(ctx, row.priceText, x + w - 86, y, { size: opts.priceSize, color: p.ink, align: "right", bold: true, glow });
  const nameW = Math.max(40, w - 86 - 92);
  drawText(ctx, row.name, x, y - (opts.showChange ? 7 : 0), {
    size: opts.nameSize, color: p.amber, bold: true, glow, maxWidth: nameW,
  });
  if (opts.showChange) {
    drawText(ctx, `${row.code}  ${row.changeText}`, x, y + 11, { size: 10, color: p.inkSub, maxWidth: nameW });
  }
}

export function drawSmall(ctx: Ctx2D, size: { width: number; height: number }, vm: TickerVM, scheme: Scheme, dict: Dict): void {
  background(ctx, size, scheme);
  if (!vm.hasData || !vm.rows.length) return emptyState(ctx, size, scheme, dict);
  const p = palette(scheme);
  const glow = scheme === "dark";
  const row = vm.rows[0];
  header(ctx, size.width, vm, scheme, dict);
  drawText(ctx, row.name, 14, 48, { size: 16, color: p.amber, bold: true, glow, maxWidth: size.width - 28 });
  drawText(ctx, row.code, 14, 66, { size: 11, color: p.inkSub });
  drawText(ctx, row.priceText, 14, 98, { size: 30, color: p.ink, bold: true, glow, maxWidth: size.width - 28 });
  drawText(ctx, `${row.arrow} ${row.pctText}  ${row.changeText}`, 14, 122, {
    size: 14, color: toneColor(p, row.tone), bold: true, glow, maxWidth: size.width - 28,
  });
  footer(ctx, size.width, size.height, vm, scheme);
}

export function drawMedium(ctx: Ctx2D, size: { width: number; height: number }, vm: TickerVM, scheme: Scheme, dict: Dict): void {
  background(ctx, size, scheme);
  if (!vm.hasData || !vm.rows.length) return emptyState(ctx, size, scheme, dict);
  const p = palette(scheme);
  header(ctx, size.width, vm, scheme, dict);
  const rows = vm.rows.slice(0, 3);
  const top = 44;
  const rowH = (size.height - top - 24) / 3;
  rows.forEach((row, i) => {
    const y = top + rowH * i + rowH / 2;
    drawRow(ctx, row, 14, y, size.width - 28, scheme, { nameSize: 15, priceSize: 16 });
    if (i < rows.length - 1) hline(ctx, 14, top + rowH * (i + 1), size.width - 28, p.rule, scheme === "light");
  });
  footer(ctx, size.width, size.height, vm, scheme);
}

export function drawLarge(ctx: Ctx2D, size: { width: number; height: number }, vm: TickerVM, scheme: Scheme, dict: Dict): void {
  background(ctx, size, scheme);
  if (!vm.hasData || !vm.rows.length) return emptyState(ctx, size, scheme, dict);
  const p = palette(scheme);
  const glow = scheme === "dark";
  header(ctx, size.width, vm, scheme, dict);

  // 顶部指数条：三列（名称 / 现价 / 涨跌幅）
  const colW = (size.width - 28) / 3;
  vm.indexRows.forEach((row, i) => {
    const cx = 14 + colW * i + colW / 2;
    drawText(ctx, row.name, cx, 46, { size: 11, color: p.amberDim, align: "center", maxWidth: colW - 6 });
    drawText(ctx, row.priceText, cx, 66, { size: 16, color: p.ink, align: "center", bold: true, glow, maxWidth: colW - 6 });
    drawText(ctx, `${row.arrow} ${row.pctText}`, cx, 84, {
      size: 11, color: toneColor(p, row.tone), align: "center", bold: true, glow, maxWidth: colW - 6,
    });
  });
  hline(ctx, 14, 100, size.width - 28, p.rule, scheme === "light");

  const rows = vm.rows.slice(0, 6);
  const top = 108;
  const rowH = Math.min(38, (size.height - top - 26) / Math.max(rows.length, 1));
  rows.forEach((row, i) => {
    const y = top + rowH * i + rowH / 2;
    drawRow(ctx, row, 14, y, size.width - 28, scheme, { nameSize: 15, priceSize: 16, showChange: true });
    if (i < rows.length - 1) hline(ctx, 14, top + rowH * (i + 1), size.width - 28, p.rule, scheme === "light");
  });
  footer(ctx, size.width, size.height, vm, scheme);
}

export function drawTicker(
  ctx: Ctx2D, size: { width: number; height: number }, family: Family,
  vm: TickerVM, scheme: Scheme, dict: Dict,
): void {
  if (family === "medium") drawMedium(ctx, size, vm, scheme, dict);
  else if (family === "large") drawLarge(ctx, size, vm, scheme, dict);
  else drawSmall(ctx, size, vm, scheme, dict);
}
