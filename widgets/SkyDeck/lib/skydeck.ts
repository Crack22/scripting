// SkyDeck · 三尺寸绘制（纯 Canvas，不联网）
// 小号：月相盘 + 照度 + 观星指数；中号：月相盘 + 日出日落 + 今晚云量条；
// 大号：地平线弧 + 太阳轨迹 + 当前太阳位置 + 观星窗口。

import { formatMinutes, formatDayLength } from "./astro";
import type { SkyModel } from "./model";
import { palette, gradeColor, type Palette, type Scheme } from "./palette";
import { gradeName, type Dict } from "./i18n";
import {
  type Ctx2D,
  drawText,
  drawStars,
  drawMoon,
  fillCircle,
  fillRoundRect,
  fitText,
  strokeCircle,
} from "./drawkit";

export type Family = "small" | "medium" | "large";

export const REF_SIZE: Record<Family, { width: number; height: number }> = {
  small: { width: 170, height: 170 },
  medium: { width: 360, height: 170 },
  large: { width: 360, height: 382 },
};

function bg(ctx: Ctx2D, w: number, h: number, p: Palette): void {
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, w, h);
  drawStars(ctx, w, h, p.star, Math.round((w * h) / 2600), p.scheme === "dark" ? 0.8 : 0.18);
}

function header(ctx: Ctx2D, w: number, model: SkyModel, p: Palette, d: Dict, demo: boolean, k: number): void {
  const place = model.isDefaultPlace && !demo ? d.defaultPlaceHint : model.place.name;
  drawText(ctx, fitText(ctx, place, 12 * k, w * 0.62), 14 * k, 20 * k, {
    size: 12 * k,
    color: p.textDim,
    weight: "semibold",
    baseline: "middle",
  });
  const badge = demo ? d.demo : model.cloudOffline ? d.offline : "";
  if (badge) {
    drawText(ctx, badge, w - 14 * k, 20 * k, {
      size: 10 * k,
      color: p.textFaint,
      align: "right",
      baseline: "middle",
    });
  }
}

function gradePill(
  ctx: Ctx2D,
  x: number,
  y: number,
  model: SkyModel,
  p: Palette,
  d: Dict,
  k: number,
  align: "left" | "center" = "left",
): void {
  const label = `${d.stargazing} · ${gradeName(model.grade, d)}`;
  const size = 12 * k;
  const w = Math.min(150 * k, label.length * size * 0.95 + 20 * k);
  const left = align === "center" ? x - w / 2 : x;
  fillRoundRect(ctx, left, y, w, 24 * k, 12 * k, gradeColor(p, model.grade));
  drawText(ctx, label, left + w / 2, y + 12 * k, {
    size,
    color: p.scheme === "dark" ? "#0A1128" : "#FFFFFF",
    weight: "bold",
    align: "center",
    baseline: "middle",
    maxWidth: w - 8 * k,
  });
}

function cloudColor(p: Palette, cloud: number): string {
  if (cloud < 30) return p.cloudLow;
  if (cloud <= 60) return p.cloudMid;
  return p.cloudHigh;
}

/** 今晚云量条：逐小时柱 + 小时刻度；无数据时显示离线文案 */
function cloudBar(
  ctx: Ctx2D,
  x: number,
  y: number,
  w: number,
  h: number,
  model: SkyModel,
  p: Palette,
  d: Dict,
  k: number,
): void {
  const hours = model.tonight.hours;
  drawText(ctx, d.tonightCloud, x, y, { size: 11 * k, color: p.textDim, weight: "semibold", baseline: "top" });
  if (model.tonight.avgCloud != null) {
    drawText(ctx, d.avgCloud(Math.round(model.tonight.avgCloud)), x + w, y, {
      size: 11 * k,
      color: p.textDim,
      align: "right",
      baseline: "top",
    });
  }
  const barY = y + 16 * k;
  const barH = h - 30 * k;
  if (hours.length === 0) {
    drawText(ctx, d.gradeOffline, x, barY + barH / 2, {
      size: 12 * k,
      color: p.textFaint,
      baseline: "middle",
    });
    return;
  }
  const gap = 3 * k;
  const bw = (w - gap * (hours.length - 1)) / hours.length;
  hours.forEach((hour, i) => {
    const bx = x + i * (bw + gap);
    const bh = Math.max(3 * k, (barH * hour.cloud) / 100);
    fillRoundRect(ctx, bx, barY + barH - bh, bw, bh, 2 * k, cloudColor(p, hour.cloud));
    const hh = hour.time.slice(11, 13);
    if (i % 3 === 0 || i === hours.length - 1) {
      drawText(ctx, hh, bx + bw / 2, barY + barH + 4 * k, {
        size: 9 * k,
        color: p.textFaint,
        align: "center",
        baseline: "top",
      });
    }
  });
}

function sunTimesText(model: SkyModel, d: Dict): string {
  if (model.sun.polar === "day") return d.polarDay;
  if (model.sun.polar === "night") return d.polarNight;
  return `${d.sunrise} ${formatMinutes(model.sun.sunriseMin)} · ${d.sunset} ${formatMinutes(model.sun.sunsetMin)}`;
}

export function drawSmall(
  ctx: Ctx2D,
  size: { width: number; height: number },
  model: SkyModel,
  scheme: Scheme,
  d: Dict,
  demo = false,
): void {
  const p = palette(scheme);
  const { width: w, height: h } = size;
  const k = Math.min(w, h) / 170;
  bg(ctx, w, h, p);
  header(ctx, w, model, p, d, demo, k);

  const r = 34 * k;
  drawMoon(ctx, w / 2, 30 * k + r + 4 * k, r, model.moon.progress, p.moonLit, p.moonDark, p.grid);
  const phaseName = d.moonNames[model.moon.phaseIndex] ?? "";
  drawText(ctx, phaseName, w / 2, 30 * k + r * 2 + 16 * k, {
    size: 15 * k,
    color: p.text,
    weight: "bold",
    align: "center",
    baseline: "middle",
  });
  drawText(
    ctx,
    `${d.illumination} ${Math.round(model.moon.illumination * 100)}% · ${d.moonAge(model.moon.ageDays.toFixed(1))}`,
    w / 2,
    30 * k + r * 2 + 34 * k,
    { size: 11 * k, color: p.textDim, align: "center", baseline: "middle", maxWidth: w - 16 * k },
  );
  gradePill(ctx, w / 2, h - 36 * k, model, p, d, k, "center");
}

export function drawMedium(
  ctx: Ctx2D,
  size: { width: number; height: number },
  model: SkyModel,
  scheme: Scheme,
  d: Dict,
  demo = false,
): void {
  const p = palette(scheme);
  const { width: w, height: h } = size;
  const k = h / 170;
  bg(ctx, w, h, p);
  header(ctx, w, model, p, d, demo, k);

  // 左：月相盘
  const r = 36 * k;
  const cx = 16 * k + r;
  drawMoon(ctx, cx, 34 * k + r, r, model.moon.progress, p.moonLit, p.moonDark, p.grid);
  drawText(ctx, d.moonNames[model.moon.phaseIndex] ?? "", cx, 34 * k + r * 2 + 14 * k, {
    size: 13 * k,
    color: p.text,
    weight: "bold",
    align: "center",
    baseline: "middle",
  });
  drawText(ctx, `${Math.round(model.moon.illumination * 100)}%`, cx, 34 * k + r * 2 + 30 * k, {
    size: 11 * k,
    color: p.textDim,
    align: "center",
    baseline: "middle",
  });

  // 右：日出日落 + 云量条 + 指数
  const rx = cx + r + 18 * k;
  const rw = w - rx - 14 * k;
  drawText(ctx, sunTimesText(model, d), rx, 44 * k, {
    size: 14 * k,
    color: p.text,
    weight: "semibold",
    baseline: "middle",
    maxWidth: rw,
  });
  const sub =
    model.sun.polar != null
      ? `${d.dayLength} ${formatDayLength(model.sun.dayLengthMin)}`
      : `${d.dayLength} ${formatDayLength(model.sun.dayLengthMin)} · ${d.goldenHour} ${formatMinutes(model.sun.goldenEveningStartMin)}–${formatMinutes(model.sun.sunsetMin)}`;
  drawText(ctx, sub, rx, 64 * k, { size: 11 * k, color: p.textDim, baseline: "middle", maxWidth: rw });
  cloudBar(ctx, rx, 78 * k, rw, 52 * k, model, p, d, k);
  gradePill(ctx, rx, h - 34 * k, model, p, d, k);
  if (model.tonight.best && !model.cloudOffline) {
    const range = `${model.tonight.best.startISO.slice(11, 16)}–${model.tonight.best.endISO.slice(11, 16)}`;
    drawText(ctx, d.bestWindow(range), w - 14 * k, h - 22 * k, {
      size: 11 * k,
      color: p.textDim,
      align: "right",
      baseline: "middle",
      maxWidth: rw * 0.55,
    });
  }
}

export function drawLarge(
  ctx: Ctx2D,
  size: { width: number; height: number },
  model: SkyModel,
  scheme: Scheme,
  d: Dict,
  demo = false,
): void {
  const p = palette(scheme);
  const { width: w, height: h } = size;
  const k = w / 360;
  bg(ctx, w, h, p);
  header(ctx, w, model, p, d, demo, k);

  // 顶部：月相 + 相位/照度 + 指数
  const r = 30 * k;
  drawMoon(ctx, 16 * k + r, 34 * k + r, r, model.moon.progress, p.moonLit, p.moonDark, p.grid);
  const tx = 16 * k + r * 2 + 14 * k;
  drawText(ctx, d.moonNames[model.moon.phaseIndex] ?? "", tx, 48 * k, {
    size: 17 * k,
    color: p.text,
    weight: "bold",
    baseline: "middle",
  });
  drawText(
    ctx,
    `${d.illumination} ${Math.round(model.moon.illumination * 100)}% · ${d.moonAge(model.moon.ageDays.toFixed(1))}`,
    tx,
    70 * k,
    { size: 12 * k, color: p.textDim, baseline: "middle" },
  );
  gradePill(ctx, tx, 84 * k, model, p, d, k);

  // 中部：地平线弧 + 太阳轨迹
  const plotX = 16 * k;
  const plotW = w - 32 * k;
  const plotY = 128 * k;
  const plotH = Math.max(90 * k, h - plotY - 118 * k);
  const maxAlt = Math.max(20, ...model.curve.map((c) => c.alt)) + 8;
  const minAlt = -22;
  const xOf = (min: number) => plotX + (plotW * min) / 1440;
  const yOf = (alt: number) => plotY + (plotH * (maxAlt - alt)) / (maxAlt - minAlt);

  // 晨昏暮光带（-6°–0°）与地平线
  ctx.fillStyle = p.grid;
  ctx.fillRect(plotX, yOf(0), plotW, yOf(-6) - yOf(0));
  ctx.strokeStyle = p.rule;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(plotX, yOf(0));
  ctx.lineTo(plotX + plotW, yOf(0));
  ctx.stroke();

  // 太阳轨迹
  ctx.beginPath();
  model.curve.forEach((c, i) => {
    const x = xOf(c.min);
    const y = yOf(c.alt);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = p.sun;
  ctx.lineWidth = 2.2 * k;
  ctx.lineCap = "round";
  ctx.stroke();

  // 日出 / 日落标记
  for (const min of [model.sun.sunriseMin, model.sun.sunsetMin]) {
    if (min == null) continue;
    fillCircle(ctx, xOf(((min % 1440) + 1440) % 1440), yOf(0), 3.5 * k, p.sun);
  }
  // 当前太阳位置
  const nowX = xOf(model.local.minutes);
  const nowY = yOf(model.sunAltNow);
  fillCircle(ctx, nowX, nowY, 6 * k, p.sun);
  strokeCircle(ctx, nowX, nowY, 9.5 * k, p.sun, 1.2 * k);

  // 小时刻度
  for (const hh of [0, 6, 12, 18, 24]) {
    drawText(ctx, `${hh}`, xOf(hh * 60), plotY + plotH + 6 * k, {
      size: 9 * k,
      color: p.textFaint,
      align: hh === 0 ? "left" : hh === 24 ? "right" : "center",
      baseline: "top",
    });
  }

  // 太阳事件一行
  const eventsY = plotY + plotH + 24 * k;
  drawText(ctx, sunTimesText(model, d), plotX, eventsY, {
    size: 13 * k,
    color: p.text,
    weight: "semibold",
    baseline: "middle",
    maxWidth: plotW * 0.66,
  });
  drawText(ctx, `${d.dayLength} ${formatDayLength(model.sun.dayLengthMin)}`, plotX + plotW, eventsY, {
    size: 12 * k,
    color: p.textDim,
    align: "right",
    baseline: "middle",
  });
  const twilight =
    model.sun.polar != null
      ? ""
      : `${d.civilDawn} ${formatMinutes(model.sun.civilDawnMin)} · ${d.civilDusk} ${formatMinutes(model.sun.civilDuskMin)} · ${d.goldenHour} ${formatMinutes(model.sun.goldenEveningStartMin)}–${formatMinutes(model.sun.sunsetMin)}`;
  if (twilight) {
    drawText(ctx, twilight, plotX, eventsY + 20 * k, {
      size: 11 * k,
      color: p.textDim,
      baseline: "middle",
      maxWidth: plotW,
    });
  }

  // 底部：今晚云量条 + 最佳窗口
  const cloudY = h - 66 * k;
  cloudBar(ctx, plotX, cloudY, plotW, 52 * k, model, p, d, k);
  if (model.tonight.best && !model.cloudOffline) {
    const range = `${model.tonight.best.startISO.slice(11, 16)}–${model.tonight.best.endISO.slice(11, 16)}`;
    drawText(ctx, d.bestWindow(range), plotX, cloudY - 14 * k, {
      size: 11 * k,
      color: gradeColor(p, model.grade),
      weight: "semibold",
      baseline: "middle",
    });
  }
}
