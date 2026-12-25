// SkyDeck · 月相计算（纯函数）
// 用朔望月周期推算月龄与照度：已知新月 2000-01-06 18:14 UTC 为起点，
// 周期 29.530588853 天。照度误差约 ±1%，足够组件展示与观星指数分档。

/** 朔望月周期（天） */
export const SYNODIC_DAYS = 29.530588853;

/** 已知新月时刻（2000-01-06 18:14 UTC） */
const KNOWN_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14);

export interface MoonPhase {
  /** 月龄（天，0 = 新月） */
  ageDays: number;
  /** 照亮比例 0–1 */
  illumination: number;
  /** 相位序号 0–7：0 新月 1 娥眉月 2 上弦月 3 盈凸月 4 满月 5 亏凸月 6 下弦月 7 残月 */
  phaseIndex: number;
  /** 是否盈（月亮在变圆） */
  waxing: boolean;
  /** 周期进度 0–1（0 新月，0.5 满月） */
  progress: number;
}

export function moonPhase(utcMs: number): MoonPhase {
  const days = (utcMs - KNOWN_NEW_MOON_MS) / 86400000;
  const progress = ((days / SYNODIC_DAYS) % 1 + 1) % 1;
  const ageDays = progress * SYNODIC_DAYS;
  const illumination = (1 - Math.cos(2 * Math.PI * progress)) / 2;
  const phaseIndex = Math.floor(progress * 8 + 0.5) % 8;
  return {
    ageDays,
    illumination,
    phaseIndex,
    waxing: progress < 0.5,
    progress,
  };
}
