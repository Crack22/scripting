// TickerTape · 东方财富接口（唯一有网络的文件）
// 公开 JSON、无 key、UTF-8、批量：ulist.np 一次拉全部自选 + 指数。
// 接口改了只改这个文件和 model.parseUlist。

import { parseUlist, type Quote } from "./model";

const BASE = "https://push2.eastmoney.com/api/qt/ulist.np/get";
const FIELDS = "f2,f3,f4,f12,f13,f14"; // 现价/涨跌幅/涨跌额/代码/市场/名称

export function buildUrl(secids: string[]): string {
  return `${BASE}?fltt=2&fields=${FIELDS}&secids=${secids.join(",")}`;
}

/** fetch 注入类型（测试可替换为桩，沿用 StatusMetro 约定） */
export type FetchLike = (
  url: string,
  init?: { headers?: Record<string, string>; timeout?: number },
) => Promise<{ ok: boolean; status?: number; text?: () => Promise<string>; json?: () => Promise<any> }>;

async function readJson(res: any): Promise<any> {
  try {
    if (typeof res.json === "function") return await res.json();
  } catch { /* fallthrough */ }
  try {
    if (typeof res.text === "function") return JSON.parse(await res.text());
  } catch { /* ignore */ }
  return null;
}

/**
 * 批量拉行情。成功返回 Quote[]（可能少于请求数，缺的由快照合并保留旧值）；
 * 网络/HTTP/解析全失败时抛 Error，调用方降级到旧快照。
 */
export async function fetchQuotes(
  fetchFn: FetchLike,
  secids: string[],
  now: number,
  timeoutMs = 9000,
): Promise<Quote[]> {
  if (!secids.length) return [];
  let timer: any;
  const timeoutP = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), timeoutMs);
  });
  try {
    const res: any = await Promise.race([
      fetchFn(buildUrl(secids), { headers: { Accept: "application/json" }, timeout: timeoutMs }),
      timeoutP,
    ]);
    if (!res) throw new Error("timeout");
    if (res.ok === false) throw new Error(`HTTP ${res.status ?? "?"}`);
    const json = await readJson(res);
    if (json == null) throw new Error("invalid JSON");
    const quotes = parseUlist(json, now);
    if (!quotes.length) throw new Error("empty response");
    return quotes;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
