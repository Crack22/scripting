// SkyDeck · 绘制桩测（bun test）
// 用记录型 Canvas 桩跑三尺寸 × 深浅 × 四语言 × 示意/离线/极昼，
// 断言不抛异常且没有 NaN 坐标。真机渲染仍需用户确认。

import { test, expect } from "bun:test";
import { drawSmall, drawMedium, drawLarge, REF_SIZE } from "../lib/skydeck";
import { buildModel, makeDemoSnapshot, DEFAULT_PLACE } from "../lib/model";
import { dictFor } from "../lib/i18n";

function stubCtx() {
  let calls = 0;
  let nan = 0;
  const chk = (...a: any[]) => {
    calls++;
    for (const v of a) if (typeof v === "number" && !isFinite(v)) nan++;
  };
  return {
    get calls() { return calls; },
    get nan() { return nan; },
    fillStyle: "", strokeStyle: "", lineWidth: 1, lineCap: "", lineJoin: "",
    font: null as any, textAlign: "", textBaseline: "", globalAlpha: 1,
    save() {}, restore() {}, beginPath() {}, closePath() {},
    moveTo: chk, lineTo: chk, arc: chk, arcTo: chk, quadraticCurveTo: chk, rect: chk,
    fill() { calls++; }, stroke() { calls++; }, fillRect: chk, clip() {},
    fillText: (_t: string, x: number, y: number) => chk(x, y),
    measureText: (t: string) => ({ width: t.length * 6 }),
    setLineDash() {},
  };
}

test("三尺寸 × 深浅 × 四语言 × 示意/离线/极昼 绘制无 NaN", () => {
  const now = Date.UTC(2026, 11, 25, 12, 0);
  const models = [
    buildModel(makeDemoSnapshot(now), { ...DEFAULT_PLACE }, false, now),
    buildModel(null, { ...DEFAULT_PLACE }, true, now),
    buildModel(null, { name: "Tromsø", lat: 69.65, lon: 18.96, timezone: "Europe/Oslo" }, false, Date.UTC(2026, 5, 21, 10, 0)),
  ];
  const draws = { small: drawSmall, medium: drawMedium, large: drawLarge } as const;
  for (const lang of ["zh-Hans", "zh-Hant", "en", "ja"] as const) {
    for (const scheme of ["dark", "light"] as const) {
      models.forEach((model, i) => {
        for (const fam of ["small", "medium", "large"] as const) {
          const ctx = stubCtx();
          draws[fam](ctx as any, REF_SIZE[fam], model, scheme, dictFor(lang), i === 0);
          expect(ctx.nan).toBe(0);
          expect(ctx.calls).toBeGreaterThan(50);
        }
      });
    }
  }
});
