// TickerTape · 存储 + 同步
// Storage 是 Scripting 全局对象（不要 import），沿用 StatusMetro/TrainBoard 约定。
// 组件只读快照；同步只发生在主脚本页。

import { DEFAULT_WATCH, INDEX_ITEMS, MAX_WATCH, dedupeSecids, type WatchItem } from "./config";
import {
  degradedSnapshot, mergeQuotes, shouldThrottle,
  type ColorMode, type Quote, type Snapshot,
} from "./model";
import { fetchQuotes, type FetchLike } from "./api";
import { normalizeLangPref, type LangPref } from "./i18n";

export const KEY_SNAPSHOT = "tickertape.snapshot.v1";
export const KEY_PREFS = "tickertape.prefs.v1";

export type DisplayMode = "auto" | "led" | "paper";

export interface Prefs {
  watch: WatchItem[];
  /** cn 红涨绿跌（默认）/ intl 绿涨红跌 */
  colorMode: ColorMode;
  /** auto 跟随系统 / led 强制深色 / paper 强制浅色 */
  displayMode: DisplayMode;
  lang: LangPref;
}

export const DEFAULT_PREFS: Prefs = {
  watch: DEFAULT_WATCH,
  colorMode: "cn",
  displayMode: "auto",
  lang: "auto",
};

function storageGet<T>(key: string): T | null {
  try {
    return Storage.get<T>(key) ?? null;
  } catch {
    return null;
  }
}

function storageSet<T>(key: string, v: T): void {
  try {
    Storage.set<T>(key, v);
  } catch { /* ignore */ }
}

export function sanitizePrefs(raw: any): Prefs {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_PREFS, watch: [...DEFAULT_WATCH] };
  const watch: WatchItem[] = Array.isArray(raw.watch)
    ? raw.watch
        .filter((w: any) => w && typeof w.secid === "string" && w.secid.includes("."))
        .map((w: any) => ({ secid: w.secid, name: typeof w.name === "string" ? w.name : undefined }))
        .slice(0, MAX_WATCH)
    : [...DEFAULT_WATCH];
  return {
    watch,
    colorMode: raw.colorMode === "intl" ? "intl" : "cn",
    displayMode: raw.displayMode === "led" || raw.displayMode === "paper" ? raw.displayMode : "auto",
    lang: normalizeLangPref(raw.lang),
  };
}

export function loadPrefs(): Prefs {
  return sanitizePrefs(storageGet<any>(KEY_PREFS));
}

export function savePrefs(p: Prefs): void {
  storageSet(KEY_PREFS, p);
}

export function loadSnapshot(): Snapshot | null {
  const s = storageGet<any>(KEY_SNAPSHOT);
  if (!s || typeof s !== "object" || !s.quotes || typeof s.quotes !== "object") return null;
  return {
    fetchedAt: typeof s.fetchedAt === "number" ? s.fetchedAt : 0,
    quotes: s.quotes,
    offline: !!s.offline,
    error: typeof s.error === "string" ? s.error : undefined,
  };
}

export function saveSnapshot(s: Snapshot): void {
  storageSet(KEY_SNAPSHOT, s);
}

export interface SyncResult {
  snapshot: Snapshot;
  ok: boolean;
  /** 被 60 秒节流拦下（没发请求） */
  throttled: boolean;
  /** 本次拿到的标的数 */
  count: number;
  error?: string;
}

/**
 * 同步：自选 + 指数条合并成一次批量请求。
 * 60 秒内重复同步直接沿用快照（force 除外）；任何失败降级到旧快照打离线标记，不抛异常。
 */
export async function syncQuotes(
  fetchFn: FetchLike,
  prefs: Prefs,
  prev: Snapshot | null,
  now: number = Date.now(),
  force = false,
): Promise<SyncResult> {
  if (prev && shouldThrottle(prev.fetchedAt, now, force)) {
    return { snapshot: prev, ok: true, throttled: true, count: Object.keys(prev.quotes).length };
  }
  const secids = dedupeSecids([...prefs.watch, ...INDEX_ITEMS]);
  try {
    const fresh = await fetchQuotes(fetchFn, secids, now);
    const snapshot = mergeQuotes(prev, fresh, now);
    return { snapshot, ok: true, throttled: false, count: fresh.length };
  } catch (e: any) {
    const error = String(e?.message ?? e ?? "error");
    return { snapshot: degradedSnapshot(prev, now, error), ok: false, throttled: false, count: 0, error };
  }
}

/** 示意数据（主脚本页预览/截图用，绝不写 Storage） */
export function makeDemoSnapshot(now: number): Snapshot {
  const q = (secid: string, code: string, name: string, price: number, pct: number, change: number): Quote =>
    ({ secid, code, name, price, pct, change, at: now });
  const list = [
    q("1.000001", "000001", "上证指数", 3412.56, 0.87, 29.41),
    q("0.399001", "399001", "深证成指", 10876.32, -0.42, -45.9),
    q("0.399006", "399006", "创业板指", 2210.18, 1.36, 29.65),
    q("1.600519", "600519", "贵州茅台", 1688.0, -1.25, -21.35),
    q("116.00700", "00700", "腾讯控股", 385.2, 2.14, 8.07),
    q("105.AAPL", "AAPL", "苹果", 232.45, 0.63, 1.46),
    q("0.300750", "300750", "宁德时代", 268.9, 3.02, 7.88),
    q("1.601318", "601318", "中国平安", 52.36, 0, 0),
  ];
  const quotes: Record<string, Quote> = {};
  for (const item of list) quotes[item.secid] = item;
  return { fetchedAt: now, quotes, offline: false };
}

export const DEMO_WATCH: WatchItem[] = [
  { secid: "1.600519", name: "贵州茅台" },
  { secid: "116.00700", name: "腾讯控股" },
  { secid: "105.AAPL", name: "苹果" },
  { secid: "0.300750", name: "宁德时代" },
  { secid: "1.601318", name: "中国平安" },
  { secid: "1.000001", name: "上证指数" },
];
