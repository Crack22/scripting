// SkyDeck · Canvas 绘制工具（沿用 StatusMetro 的 Ctx2D 约定）
// 坐标使用 Canvas 的 size 参数（pt），不依赖 Window。

export interface Ctx2D {
  fillStyle: any;
  strokeStyle: any;
  lineWidth: number;
  lineCap: string;
  lineJoin: string;
  font: any;
  textAlign: string;
  textBaseline: string;
  globalAlpha: number;
  save(): void;
  restore(): void;
  beginPath(): void;
  closePath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  arc(x: number, y: number, r: number, a0: number, a1: number, ccw?: boolean): void;
  arcTo(x1: number, y1: number, x2: number, y2: number, r: number): void;
  quadraticCurveTo(cx: number, cy: number, x: number, y: number): void;
  rect(x: number, y: number, w: number, h: number): void;
  fill(): void;
  stroke(): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  clip(): void;
  fillText(text: string, x: number, y: number, maxWidth?: number): void;
  measureText(text: string): { width: number };
  setLineDash(d: number[]): void;
}

export function roundRect(ctx: Ctx2D, x: number, y: number, w: number, h: number, r: number): void {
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

export function fillRoundRect(ctx: Ctx2D, x: number, y: number, w: number, h: number, r: number, color: string): void {
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = color;
  ctx.fill();
}

export function fillCircle(ctx: Ctx2D, x: number, y: number, r: number, color: string): void {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

export function strokeCircle(ctx: Ctx2D, x: number, y: number, r: number, color: string, lw: number): void {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.stroke();
}

export function drawText(
  ctx: Ctx2D,
  text: string,
  x: number,
  y: number,
  opts: {
    size: number;
    color: string;
    weight?: "regular" | "medium" | "semibold" | "bold";
    align?: "left" | "center" | "right";
    baseline?: "top" | "middle" | "bottom" | "alphabetic";
    maxWidth?: number;
  },
): void {
  const weight = opts.weight ?? "regular";
  ctx.font = {
    name: weight === "bold" ? "HelveticaNeue-Bold" : weight === "semibold" ? "HelveticaNeue-Medium" : "HelveticaNeue",
    size: opts.size,
  } as any;
  ctx.fillStyle = opts.color;
  ctx.textAlign = opts.align ?? "left";
  ctx.textBaseline = opts.baseline ?? "alphabetic";
  try {
    ctx.fillText(text, x, y, opts.maxWidth);
  } catch {
    ctx.fillText(text, x, y);
  }
}

export function textWidth(ctx: Ctx2D, text: string, size: number): number {
  try {
    if (typeof ctx.measureText === "function") {
      const prevFont = ctx.font;
      ctx.font = size;
      let m: any = null;
      try {
        m = ctx.measureText(text);
      } finally {
        ctx.font = prevFont;
      }
      if (m && typeof m.width === "number" && isFinite(m.width)) return m.width;
    }
  } catch {
    /* ignore */
  }
  let w = 0;
  for (const ch of text) w += /[ᄀ-￿]/.test(ch) ? size : size * 0.56;
  return w;
}

export function fitText(ctx: Ctx2D, text: string, size: number, maxWidth: number): string {
  if (textWidth(ctx, text, size) <= maxWidth) return text;
  let s = text;
  while (s.length > 1 && textWidth(ctx, s + "…", size) > maxWidth) s = s.slice(0, -1);
  return s + "…";
}

/** 确定性星点（伪随机但每次渲染一致，不闪烁）。
 * region 限定撒星区域：只撒在无文字区（顶部/图表区），避免星点压字。 */
export function drawStars(
  ctx: Ctx2D,
  w: number,
  h: number,
  color: string,
  count: number,
  alpha: number,
  region?: { x: number; y: number; w: number; h: number },
): void {
  const rx = region?.x ?? 0;
  const ry = region?.y ?? 0;
  const rw = region?.w ?? w;
  const rh = region?.h ?? h;
  ctx.save();
  ctx.fillStyle = color;
  let seed = 20261225;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let i = 0; i < count; i++) {
    const x = rx + rand() * rw;
    const y = ry + rand() * rh;
    const r = 0.6 + rand() * 1.1;
    ctx.globalAlpha = alpha * (0.35 + rand() * 0.65);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * 月相盘：暗面整圆 + 亮面（外侧半圆 + 明暗界线椭圆弧，采样成多边形）。
 * progress 0 新月 / 0.25 上弦 / 0.5 满月 / 0.75 下弦；盈时亮面在右，亏时在左。
 */
export function drawMoon(
  ctx: Ctx2D,
  cx: number,
  cy: number,
  r: number,
  progress: number,
  litColor: string,
  darkColor: string,
  ringColor: string,
): void {
  fillCircle(ctx, cx, cy, r, darkColor);
  const waxing = progress < 0.5;
  const s = waxing ? 1 : -1;
  const t = Math.cos(2 * Math.PI * progress);
  const steps = 48;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const a = -Math.PI / 2 + (Math.PI * i) / steps;
    const x = cx + s * r * Math.cos(a);
    const y = cy + r * Math.sin(a);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = steps; i >= 0; i--) {
    const a = -Math.PI / 2 + (Math.PI * i) / steps;
    const x = cx + s * t * r * Math.cos(a);
    const y = cy + r * Math.sin(a);
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = litColor;
  ctx.fill();
  strokeCircle(ctx, cx, cy, r, ringColor, 1);
}
