// TickerTape · 小组件入口
// 一次性渲染：读偏好 + 快照 → Canvas 画完。不发网络请求。
// 深浅色沿用 TrainBoard 结论：自动档用 EnvironmentValuesReader 读真实环境，
// 设置里可强制 LED（深）/ 纸质（浅）。

import { EnvironmentValuesReader, Widget } from "scripting";
import { loadPrefs } from "./lib/store";
import { TickerTapeView } from "./lib/view";
import { REF_SIZE, type Family } from "./lib/ticker";
import type { Scheme } from "./lib/palette";

function familyOf(): Family {
  try {
    const f = (Widget as any).family;
    if (f === "systemMedium" || f === "accessoryRectangular") return "medium";
    if (f === "systemLarge" || f === "systemExtraLarge" || f === "systemExtraLargePortrait") return "large";
    return "small";
  } catch {
    return "small";
  }
}

function sizeOf(family: Family): { width: number; height: number } {
  try {
    const d = (Widget as any).displaySize;
    if (d && d.width > 0 && d.height > 0) return { width: d.width, height: d.height };
  } catch { /* ignore */ }
  return REF_SIZE[family];
}

function render() {
  const prefs = loadPrefs();
  const family = familyOf();
  const size = sizeOf(family);
  const forced: Scheme | null =
    prefs.displayMode === "led" ? "dark" : prefs.displayMode === "paper" ? "light" : null;

  const node = forced ? (
    <TickerTapeView family={family} size={size} scheme={forced} />
  ) : (
    <EnvironmentValuesReader keys={["colorScheme"]}>
      {(env: any) => {
        const scheme: Scheme = env?.colorScheme === "light" ? "light" : "dark";
        return <TickerTapeView family={family} size={size} scheme={scheme} />;
      }}
    </EnvironmentValuesReader>
  );

  // 15 分钟后让系统重新请求（仍渲染同一快照，状态徽标/页脚时间会更新）
  try {
    (Widget as any).present(node, { policy: "after", date: new Date(Date.now() + 15 * 60 * 1000) });
  } catch {
    Widget.present(node);
  }
}

render();
