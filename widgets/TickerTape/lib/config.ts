// TickerTape · 市场与 secid 规则（纯函数，无网络无 Storage）
//
// 东方财富 secid = "<市场编号>.<代码>"：
//   1. 沪市   0. 深市   105. 纳斯达克   106. 纽交所   116. 港股
// 其余市场（外汇 119.、贵金属等）不推断，用户输入完整 secid 直接透传。

export type MarketId = "sh" | "sz" | "nasdaq" | "nyse" | "hk" | "other";

export interface MarketDef {
  id: MarketId;
  /** secid 前缀编号 */
  code: string;
  /** 显示名（中文） */
  nameZh: string;
}

export const MARKETS: MarketDef[] = [
  { id: "sh", code: "1", nameZh: "沪市" },
  { id: "sz", code: "0", nameZh: "深市" },
  { id: "hk", code: "116", nameZh: "港股" },
  { id: "nasdaq", code: "105", nameZh: "纳斯达克" },
  { id: "nyse", code: "106", nameZh: "纽交所" },
];

const BY_CODE: Record<string, MarketId> = {
  "1": "sh",
  "0": "sz",
  "116": "hk",
  "105": "nasdaq",
  "106": "nyse",
};

export function marketOfSecid(secid: string): MarketId {
  const dot = secid.indexOf(".");
  if (dot <= 0) return "other";
  return BY_CODE[secid.slice(0, dot)] ?? "other";
}

export function marketCode(id: MarketId): string | null {
  const m = MARKETS.find((x) => x.id === id);
  return m ? m.code : null;
}

/** 自选标的：secid 是主键，name 只是添加时的备注（同步后以接口名称为准） */
export interface WatchItem {
  secid: string;
  name?: string;
}

/** 默认自选：上证指数 + 茅台 + 腾讯 + 苹果，开箱就能看到四种市场 */
export const DEFAULT_WATCH: WatchItem[] = [
  { secid: "1.000001", name: "上证指数" },
  { secid: "1.600519", name: "贵州茅台" },
  { secid: "116.00700", name: "腾讯控股" },
  { secid: "105.AAPL", name: "苹果" },
];

/** 大号顶部指数条（固定三指数，和自选合并成一次批量请求） */
export const INDEX_ITEMS: WatchItem[] = [
  { secid: "1.000001", name: "上证指数" },
  { secid: "0.399001", name: "深证成指" },
  { secid: "0.399006", name: "创业板指" },
];

/** 自选上限（大号最多显示 6 个，多留几个轮换） */
export const MAX_WATCH = 12;

/**
 * 把用户输入解析成 secid，解析不了返回 null。
 * - 完整 secid（"1.600519" / "116.00700" / "105.AAPL"）直接透传（代码转大写）
 * - 6 位数字：6/9/5 开头 → 沪市，0/1/2/3 开头 → 深市
 *   （000001 按股票惯例是深市平安银行；上证指数请输 1.000001）
 * - 1–5 位数字 → 港股，补零到 5 位（700 → 116.00700）
 * - 字母代码（AAPL、BRK.B 这类带点字母走完整 secid）→ 默认纳斯达克
 * override 指定市场时，只取代码部分套该市场（港股仍补零、代码转大写）。
 */
export function inferSecid(input: string, override?: MarketId): string | null {
  const raw = String(input ?? "").trim().toUpperCase();
  if (!raw) return null;

  // 完整 secid：数字市场编号 + "." + 代码
  const full = /^(\d{1,3})\.([A-Z0-9]{1,12})$/.exec(raw);
  if (full && !override) return `${full[1]}.${full[2]}`;

  const code = full ? full[2] : raw;
  if (!/^[A-Z0-9]{1,12}$/.test(code)) return null;

  if (override && override !== "other") {
    const mc = marketCode(override);
    if (!mc) return null;
    return `${mc}.${override === "hk" ? padHk(code) : code}`;
  }

  if (/^\d{6}$/.test(code)) {
    const head = code[0];
    if (head === "6" || head === "9" || head === "5") return `1.${code}`;
    return `0.${code}`; // 0/1/2/3 开头深市
  }
  if (/^\d{1,5}$/.test(code)) return `116.${padHk(code)}`;
  if (/^[A-Z]{1,6}$/.test(code)) return `105.${code}`;
  return null;
}

function padHk(code: string): string {
  return /^\d+$/.test(code) ? code.padStart(5, "0") : code;
}

/** secid 里的代码部分（"116.00700" → "00700"） */
export function codeOfSecid(secid: string): string {
  const dot = secid.indexOf(".");
  return dot >= 0 ? secid.slice(dot + 1) : secid;
}

/** 去重保序（自选 + 指数合并请求用） */
export function dedupeSecids(items: WatchItem[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const it of items) {
    if (it && it.secid && !seen.has(it.secid)) {
      seen.add(it.secid);
      out.push(it.secid);
    }
  }
  return out;
}
