// TickerTape · 行情模型（纯函数：解析 / 格式化 / 交易状态 / 节流 / 合并）
// 接口字段变化只影响这里的 parseUlist 和 lib/api.ts。

import { marketOfSecid, type MarketId, type WatchItem } from "./config";

export interface Quote {
  secid: string;
  code: string;
  name: string;
  /** 现价，null = 接口没给（停牌/无数据） */
  price: number | null;
  /** 涨跌幅 %，null = 无数据 */
  pct: number | null;
  /** 涨跌额，null = 无数据 */
  change: number | null;
  /** 这条行情的同步时间戳 */
  at: number;
}

export interface Snapshot {
  fetchedAt: number;
  quotes: Record<string, Quote>;
  /** 上次同步失败、正在沿用旧快照 */
  offline: boolean;
  /** 上次同步的错误信息（离线时给主脚本页看） */
  error?: string;
}

/* ------------------------------------------------------------------ */
/* 解析东方财富 ulist.np 返回（fltt=2）                                  */
/* ------------------------------------------------------------------ */

function num(v: any): number | null {
  if (typeof v === "number") return isFinite(v) ? v : null;
  if (typeof v === "string") {
    const s = v.trim();
    if (!s || s === "-") return null;
    const n = Number(s);
    return isFinite(n) ? n : null;
  }
  return null;
}

/**
 * 解析批量列表接口：{ data: { diff: [{ f2, f3, f4, f12, f13, f14 }, ...] } }
 * 字段容错：diff 不是数组、条目缺字段、数字是字符串/"-" 都不抛异常，
 * 能认出 secid 的条目就保留（价格可为 null），认不出的跳过。
 */
export function parseUlist(json: any, now: number): Quote[] {
  const diff = json?.data?.diff;
  if (!Array.isArray(diff)) return [];
  const out: Quote[] = [];
  for (const row of diff) {
    if (!row || typeof row !== "object") continue;
    const code = row.f12 != null ? String(row.f12).trim() : "";
    const market = row.f13 != null ? String(row.f13).trim() : "";
    if (!code || !market) continue;
    out.push({
      secid: `${market}.${code}`,
      code,
      name: row.f14 != null ? String(row.f14).trim() : "",
      price: num(row.f2),
      pct: num(row.f3),
      change: num(row.f4),
      at: now,
    });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* 涨跌方向 / 格式化                                                    */
/* ------------------------------------------------------------------ */

export type Direction = "up" | "down" | "flat" | "none";

export function directionOf(pct: number | null | undefined): Direction {
  if (pct == null || !isFinite(pct)) return "none";
  if (pct > 0) return "up";
  if (pct < 0) return "down";
  return "flat";
}

export function arrowOf(dir: Direction): string {
  switch (dir) {
    case "up": return "▲";
    case "down": return "▼";
    case "flat": return "—";
    default: return "·";
  }
}

/** 配色模式：cn = 红涨绿跌（默认），intl = 绿涨红跌 */
export type ColorMode = "cn" | "intl";
export type Tone = "red" | "green" | "flat" | "none";

export function toneOf(dir: Direction, mode: ColorMode): Tone {
  if (dir === "up") return mode === "cn" ? "red" : "green";
  if (dir === "down") return mode === "cn" ? "green" : "red";
  return dir; // flat / none
}

/** 现价：>=1000 去小数千分位，>=10 两位小数，<10 三位小数（港股小票/汇率） */
export function fmtPrice(price: number | null | undefined): string {
  if (price == null || !isFinite(price)) return "--";
  const abs = Math.abs(price);
  if (abs >= 1000) return groupThousands(price.toFixed(1));
  if (abs >= 10) return price.toFixed(2);
  return price.toFixed(3);
}

function groupThousands(s: string): string {
  const [int, frac] = s.split(".");
  const neg = int.startsWith("-");
  const digits = neg ? int.slice(1) : int;
  let out = "";
  for (let i = 0; i < digits.length; i++) {
    if (i > 0 && (digits.length - i) % 3 === 0) out += ",";
    out += digits[i];
  }
  return (neg ? "-" : "") + out + (frac ? "." + frac : "");
}

/** 涨跌幅：+1.23% / -0.45% / 0.00% */
export function fmtPct(pct: number | null | undefined): string {
  if (pct == null || !isFinite(pct)) return "--";
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(2)}%`;
}

/** 涨跌额：+12.30 / -3.20 */
export function fmtChange(change: number | null | undefined): string {
  if (change == null || !isFinite(change)) return "--";
  const sign = change > 0 ? "+" : "";
  return sign + change.toFixed(2);
}

/* ------------------------------------------------------------------ */
/* 交易状态（纯函数，不含节假日历）                                       */
/* ------------------------------------------------------------------ */

export type MarketState = "open" | "lunch" | "pre" | "closed" | "unknown";

interface Session {
  /** 时区偏移（分钟，东为正）；美股按夏令时动态算 */
  offsetMin: number | "us-et";
  /** [开盘, 收盘] 分钟数（当地时间），可多段 */
  spans: [number, number][];
}

const SESSIONS: Partial<Record<MarketId, Session>> = {
  sh: { offsetMin: 480, spans: [[570, 690], [780, 900]] },        // 9:30-11:30, 13:00-15:00
  sz: { offsetMin: 480, spans: [[570, 690], [780, 900]] },
  hk: { offsetMin: 480, spans: [[570, 720], [780, 960]] },        // 9:30-12:00, 13:00-16:00
  nasdaq: { offsetMin: "us-et", spans: [[570, 960]] },            // 9:30-16:00 ET
  nyse: { offsetMin: "us-et", spans: [[570, 960]] },
};

/** 美国东部偏移：夏令时（3 月第 2 个周日 07:00 UTC 起）-4，冬令时 -5 */
export function usEtOffsetMin(now: number): number {
  const year = new Date(now).getUTCFullYear();
  const dstStart = nthSundayUtc(year, 2, 2, 7);   // 3 月第 2 个周日 07:00 UTC
  const dstEnd = nthSundayUtc(year, 10, 1, 6);    // 11 月第 1 个周日 06:00 UTC
  return now >= dstStart && now < dstEnd ? -240 : -300;
}

function nthSundayUtc(year: number, monthIdx: number, nth: number, hourUtc: number): number {
  const first = Date.UTC(year, monthIdx, 1);
  const dow = new Date(first).getUTCDay(); // 0 = 周日
  const firstSunday = 1 + ((7 - dow) % 7);
  return Date.UTC(year, monthIdx, firstSunday + (nth - 1) * 7, hourUtc);
}

/** 某市场在 now 的交易状态。周末/盘后 = closed，盘前 = pre，午休 = lunch。 */
export function marketState(market: MarketId, now: number): MarketState {
  const s = SESSIONS[market];
  if (!s) return "unknown";
  const offset = s.offsetMin === "us-et" ? usEtOffsetMin(now) : s.offsetMin;
  const local = new Date(now + offset * 60000);
  const dow = local.getUTCDay();
  if (dow === 0 || dow === 6) return "closed";
  const mins = local.getUTCHours() * 60 + local.getUTCMinutes();
  for (const [a, b] of s.spans) if (mins >= a && mins < b) return "open";
  if (mins < s.spans[0][0]) return "pre";
  // 落在两段之间 = 午休
  for (let i = 0; i + 1 < s.spans.length; i++) {
    if (mins >= s.spans[i][1] && mins < s.spans[i + 1][0]) return "lunch";
  }
  return "closed";
}

/** 一组标的的总体状态：任一交易中 → open，其次午休/盘前，全收盘 → closed */
export function overallState(items: WatchItem[], now: number): MarketState {
  let saw: MarketState = "unknown";
  for (const it of items) {
    const st = marketState(marketOfSecid(it.secid), now);
    if (st === "open") return "open";
    if (st === "lunch") saw = "lunch";
    else if (st === "pre" && saw !== "lunch") saw = "pre";
    else if (st === "closed" && saw === "unknown") saw = "closed";
  }
  return saw;
}

/* ------------------------------------------------------------------ */
/* 节流与快照合并                                                        */
/* ------------------------------------------------------------------ */

/** 刷新节流：距上次同步不足 60 秒不重复拉取（force 时不节流） */
export const THROTTLE_MS = 60000;

export function shouldThrottle(lastFetchedAt: number | null | undefined, now: number, force = false): boolean {
  if (force) return false;
  if (!lastFetchedAt) return false;
  return now - lastFetchedAt < THROTTLE_MS;
}

/**
 * 合并新行情进旧快照：新数据覆盖同 secid，接口没返回的标的保留旧值
 * （单个标的失败只影响该行）。返回新对象，不改入参。
 */
export function mergeQuotes(prev: Snapshot | null, fresh: Quote[], now: number): Snapshot {
  const quotes: Record<string, Quote> = { ...(prev?.quotes ?? {}) };
  for (const q of fresh) quotes[q.secid] = q;
  return { fetchedAt: now, quotes, offline: false };
}

/** 同步失败时的降级快照：沿用旧数据打离线标记；没有旧快照则空快照 */
export function degradedSnapshot(prev: Snapshot | null, now: number, error: string): Snapshot {
  if (prev) return { ...prev, offline: true, error };
  return { fetchedAt: now, quotes: {}, offline: true, error };
}
