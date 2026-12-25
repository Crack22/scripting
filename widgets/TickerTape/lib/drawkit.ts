// TickerTape · Canvas 绘制工具
// 沿用 TrainBoard 真机结论：ctx.font 只传数字字号；加粗靠偏 0.4pt 重画；
// 深色光晕用 shadowBlur，画完立刻清零；测宽优先 measureText，不可用时估算。

export interface Ctx2D {
  fillStyle: any;
  strokeStyle: any;
  lineWidth: number;
  font: any;
  textAlign: string;
  textBaseline: string;
  globalAlpha: number;
  shadowColor: any;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  save(): void;
  restore(): void;
  beginPath(): void;
  closePath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  arcTo(x1: number, y1: number, x2: number, y2: number, r: number): void;
  fill(): void;
  stroke(): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  fillText(text: string, x: number, y: number, maxWidth?: number): void;
  measureText(text: string): { width: number };
  setLineDash(d: number[]): void;
}

export function withAlpha(color: string, a: number): string {
  const m = /^#([0-9a-fA-F]{6})$/.exec(color.trim());
  if (!m) return color;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

function estCharWidth(ch: string, size: number): number {
  if (ch === " ") return size * 0.3;
  const c = ch.charCodeAt(0);
  if (c > 0x2e80) return size;
  if (c > 0x2000) return size * 0.92; // ▲ ▼ ● · 等符号
  if (":.,;'|".includes(ch)) return size * 0.28;
  if (c >= 48 && c <= 57) return size * 0.6;
  if (c >= 65 && c <= 90) return size * 0.68;
  if (c >= 97 && c <= 122) return size * 0.55;
  if ("+-/*%".includes(ch)) return size * 0.55;
  return size * 0.55;
}

export function textWidth(ctx: Ctx2D, text: string, size: number): number {
  try {
    if (typeof ctx.measureText === "function") {
      const prev = ctx.font;
      ctx.font = size;
      let w = 0;
      try {
        const m = ctx.measureText(text);
        if (m && typeof m.width === "number" && m.width > 0) w = m.width;
      } finally {
        ctx.font = prev;
      }
      if (w > 0) return w;
    }
  } catch { /* ignore */ }
  let w = 0;
  for (const ch of text) w += estCharWidth(ch, size);
  return w;
}

export function fitText(ctx: Ctx2D, text: string, size: number, maxWidth: number): string {
  if (textWidth(ctx, text, size) <= maxWidth) return text;
  let s = text;
  while (s.length > 1 && textWidth(ctx, s + "…", size) > maxWidth) s = s.slice(0, -1);
  return s + "…";
}

export interface TextOpts {
  size: number;
  color: string;
  align?: "left" | "center" | "right";
  bold?: boolean;
  glow?: boolean;
  maxWidth?: number;
}

/** 画一段文字（y 为垂直中心），返回实际宽度 */
export function drawText(ctx: Ctx2D, text: string, x: number, y: number, opts: TextOpts): number {
  const t = opts.maxWidth ? fitText(ctx, text, opts.size, opts.maxWidth) : text;
  const w = textWidth(ctx, t, opts.size);
  const startX = opts.align === "center" ? x - w / 2 : opts.align === "right" ? x - w : x;
  ctx.font = opts.size;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = opts.color;
  if (opts.glow) {
    ctx.shadowColor = withAlpha(opts.color, 0.45);
    ctx.shadowBlur = 3;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
  }
  ctx.fillText(t, startX, y);
  if (opts.bold) ctx.fillText(t, startX + 0.4, y);
  if (opts.glow) {
    ctx.shadowColor = "rgba(0,0,0,0)";
    ctx.shadowBlur = 0;
  }
  return w;
}

/** 分割线（纸质版虚线、LED 版实线由调用方决定） */
export function hline(ctx: Ctx2D, x: number, y: number, w: number, color: string, dashed = false): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 0.7;
  try { ctx.setLineDash(dashed ? [3, 3] : []); } catch { /* ignore */ }
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.stroke();
  try { ctx.setLineDash([]); } catch { /* ignore */ }
  ctx.restore();
}

export function roundRectPath(ctx: Ctx2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  if (typeof (ctx as any).arcTo !== "function" || rr === 0) {
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    return;
  }
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}

/** 状态徽标：圆角底 + 文字，右对齐到 x，返回徽标宽度 */
export function drawBadge(
  ctx: Ctx2D, text: string, xRight: number, yCenter: number,
  opts: { size: number; color: string; bg: string },
): number {
  const tw = textWidth(ctx, text, opts.size);
  const w = tw + 12;
  const h = opts.size + 7;
  roundRectPath(ctx, xRight - w, yCenter - h / 2, w, h, h / 2);
  ctx.fillStyle = opts.bg;
  ctx.fill();
  drawText(ctx, text, xRight - w / 2, yCenter, { size: opts.size, color: opts.color, align: "center", bold: true });
  return w;
}

/** LED 点阵底纹（深色）；浅色传透明色即无效果 */
export function drawDotGrid(ctx: Ctx2D, w: number, h: number, color: string): void {
  if (color === "rgba(0,0,0,0)") return;
  ctx.save();
  ctx.fillStyle = color;
  const step = 7;
  for (let x = step / 2; x < w; x += step) {
    for (let y = step / 2; y < h; y += step) ctx.fillRect(x, y, 1.1, 1.1);
  }
  ctx.restore();
}
