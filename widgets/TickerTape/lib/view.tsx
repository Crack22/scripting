// TickerTape · 组件视图（widget.tsx 用）
// 每个尺寸 = 1 个 Canvas；不发网络请求，只渲染 Storage 快照。

import { Canvas } from "scripting";
import { INDEX_ITEMS } from "./config";
import { loadPrefs, loadSnapshot } from "./store";
import { buildVM, drawTicker, REF_SIZE, type Family } from "./ticker";
import { palette, type Scheme } from "./palette";
import { dictFor, resolveLocale } from "./i18n";
import type { Ctx2D } from "./drawkit";

export interface WidgetProps {
  family: Family;
  size?: { width: number; height: number };
  scheme?: Scheme;
  now?: number;
}

export function TickerTapeView(props: WidgetProps) {
  const fam: Family = props.family === "medium" ? "medium" : props.family === "large" ? "large" : "small";
  const size = props.size ?? REF_SIZE[fam];
  const prefs = loadPrefs();
  const scheme: Scheme = props.scheme ?? "dark";
  const dict = dictFor(resolveLocale(prefs.lang));
  const now = props.now ?? Date.now();
  const vm = buildVM({
    watch: prefs.watch,
    indexItems: INDEX_ITEMS,
    snapshot: loadSnapshot(),
    colorMode: prefs.colorMode,
    now,
    dict,
  });
  const p = palette(scheme);

  const draw = (ctx: Ctx2D, s: { width: number; height: number }) => {
    try {
      drawTicker(ctx, s, fam, vm, scheme, dict);
    } catch {
      // 绘制异常兜底：底色 + 名字，不让组件空白
      try {
        ctx.fillStyle = p.bg;
        ctx.fillRect(0, 0, s.width, s.height);
        ctx.fillStyle = p.amber;
        ctx.font = 13;
        ctx.fillText("TickerTape", 12, 20);
      } catch { /* ignore */ }
    }
  };

  return (
    <Canvas
      frame={{ width: size.width, height: size.height }}
      draw={draw}
      widgetBackground={{ light: palette("light").bg, dark: palette("dark").bg }}
    />
  );
}
