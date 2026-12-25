// TickerTape · 调色板：深色 = 证券 LED 大屏，浅色 = 纸质交割单
// 沿用 TrainBoard 的 LED/PAPER 思路，涨跌色按 A股习惯红/绿。

export type Scheme = "dark" | "light";

export interface Palette {
  scheme: Scheme;
  bg: string;
  /** 主字（琥珀 / 墨色） */
  amber: string;
  amberDim: string;
  ink: string;
  inkSub: string;
  red: string;
  green: string;
  flat: string;
  rule: string;
  gridDot: string;
  badgeBg: string;
}

export const LED: Palette = {
  scheme: "dark",
  bg: "#08080A",
  amber: "#FFC24A",
  amberDim: "#B79E70",
  ink: "#F2E9D8",
  inkSub: "#9A8F7A",
  red: "#FF5A4E",
  green: "#3CE882",
  flat: "#B79E70",
  rule: "#3A3020",
  gridDot: "rgba(255,194,74,0.05)",
  badgeBg: "rgba(255,194,74,0.12)",
};

export const PAPER: Palette = {
  scheme: "light",
  bg: "#F7F3E8",
  amber: "#1F1B14",
  amberDim: "#7C7362",
  ink: "#1A1712",
  inkSub: "#7C7362",
  red: "#C8372D",
  green: "#1E7F55",
  flat: "#7C7362",
  rule: "#CFC7B4",
  gridDot: "rgba(0,0,0,0)",
  badgeBg: "rgba(31,27,20,0.07)",
};

export function palette(scheme: Scheme): Palette {
  return scheme === "dark" ? LED : PAPER;
}

export function toneColor(p: Palette, tone: "red" | "green" | "flat" | "none"): string {
  switch (tone) {
    case "red": return p.red;
    case "green": return p.green;
    case "flat": return p.flat;
    default: return p.inkSub;
  }
}
