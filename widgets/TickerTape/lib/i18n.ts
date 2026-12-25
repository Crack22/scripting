// TickerTape · 多语言（简体中文 / 繁體中文 / English / 日本語）
// 语言检测沿用 StatusMetro：Device.preferredLanguages → Locale，识别不了回落英文。

export type Locale = "zh-Hans" | "zh-Hant" | "en" | "ja";
export type LangPref = "auto" | Locale;

export const LOCALE_NAMES: Record<Locale, string> = {
  "zh-Hans": "简体中文",
  "zh-Hant": "繁體中文",
  en: "English",
  ja: "日本語",
};

export function localeFromTag(tag: unknown): Locale | null {
  const t = String(tag ?? "").trim().toLowerCase().replace(/_/g, "-");
  if (!t) return null;
  if (t === "zh" || t.startsWith("zh-")) {
    return /(hant|tw|hk|mo)/.test(t) ? "zh-Hant" : "zh-Hans";
  }
  if (t.startsWith("ja")) return "ja";
  if (t.startsWith("en")) return "en";
  return null;
}

export function normalizeLangPref(v: unknown): LangPref {
  if (v === "auto" || v === "zh-Hans" || v === "zh-Hant" || v === "en" || v === "ja") return v;
  if (v === "zh") return "zh-Hans";
  return "auto";
}

export function resolveLocale(pref: unknown, device?: any): Locale {
  const p = normalizeLangPref(pref);
  if (p !== "auto") return p;
  const d = device === undefined ? (typeof Device !== "undefined" ? (Device as any) : null) : device;
  const tags: string[] = [];
  try {
    if (Array.isArray(d?.preferredLanguages)) for (const x of d.preferredLanguages) if (x != null) tags.push(String(x));
    if (typeof d?.preferredLanguage === "string") tags.push(d.preferredLanguage);
  } catch { /* ignore */ }
  for (const tag of tags) {
    const loc = localeFromTag(tag);
    if (loc) return loc;
  }
  return "en";
}

/* ------------------------------------------------------------------ */
/* 词典                                                                 */
/* ------------------------------------------------------------------ */

export interface Dict {
  title: string;
  kicker: string;
  // 状态徽标
  stateOpen: string;
  stateLunch: string;
  statePre: string;
  stateClosed: string;
  offline: string;
  demo: string;
  noData: string;
  updatedAt: (t: string) => string;
  // 主脚本页
  refresh: string;
  refreshing: string;
  refreshed: (n: number) => string;
  throttled: string;
  refreshFailedKeepOld: string;
  watchlist: string;
  addPlaceholder: string;
  add: string;
  addInvalid: string;
  addDuplicate: string;
  addFull: string;
  remove: string;
  marketAuto: string;
  settings: string;
  colorMode: string;
  colorCn: string;
  colorIntl: string;
  displayMode: string;
  displayAuto: string;
  displayLed: string;
  displayPaper: string;
  language: string;
  langAuto: string;
  preview: string;
  previewHint: string;
  about: string;
  aboutText: string;
  disclaimer: string;
  emptyWatch: string;
}

const ZH_HANS: Dict = {
  title: "TickerTape",
  kicker: "证券行情 LED 屏",
  stateOpen: "交易中",
  stateLunch: "午间休市",
  statePre: "未开盘",
  stateClosed: "已收盘",
  offline: "离线 · 上次快照",
  demo: "示意数据",
  noData: "暂无行情，点刷新同步",
  updatedAt: (t) => `更新 ${t}`,
  refresh: "刷新行情",
  refreshing: "同步中…",
  refreshed: (n) => `已同步 ${n} 个标的`,
  throttled: "60 秒内已同步过，沿用快照",
  refreshFailedKeepOld: "同步失败，沿用上次快照",
  watchlist: "自选标的",
  addPlaceholder: "代码：600519 / 00700 / AAPL / 1.000001",
  add: "添加",
  addInvalid: "认不出这个代码，试试 6 位 A股、5 位港股、美股字母或完整 secid",
  addDuplicate: "已在自选里",
  addFull: "自选已满（最多 12 个）",
  remove: "删除",
  marketAuto: "自动识别",
  settings: "设置",
  colorMode: "涨跌配色",
  colorCn: "红涨绿跌",
  colorIntl: "绿涨红跌",
  displayMode: "组件外观",
  displayAuto: "跟随系统",
  displayLed: "LED 大屏",
  displayPaper: "纸质交割单",
  language: "语言",
  langAuto: "跟随系统",
  preview: "示意预览",
  previewHint: "固定假数据，仅看排版，不写快照",
  about: "说明",
  aboutText: "数据来自东方财富公开接口（无 key），主脚本页同步后组件显示快照；组件本身不联网。6 位代码自动识别沪深，4–5 位为港股，字母为美股（默认纳斯达克，纽交所请选市场或输完整 secid 如 106.BRK）。交易状态按各市场时段判定，不含节假日历。",
  disclaimer: "行情有延时，仅供看盘，不构成投资建议。",
  emptyWatch: "自选为空，先添加一个标的",
};

const ZH_HANT: Dict = {
  ...ZH_HANS,
  kicker: "證券行情 LED 屏",
  stateOpen: "交易中",
  stateLunch: "午間休市",
  statePre: "未開盤",
  stateClosed: "已收盤",
  offline: "離線 · 上次快照",
  demo: "示意數據",
  noData: "暫無行情，點刷新同步",
  updatedAt: (t) => `更新 ${t}`,
  refresh: "刷新行情",
  refreshing: "同步中…",
  refreshed: (n) => `已同步 ${n} 個標的`,
  throttled: "60 秒內已同步過，沿用快照",
  refreshFailedKeepOld: "同步失敗，沿用上次快照",
  watchlist: "自選標的",
  addPlaceholder: "代碼：600519 / 00700 / AAPL / 1.000001",
  add: "添加",
  addInvalid: "認不出這個代碼，試試 6 位 A股、5 位港股、美股字母或完整 secid",
  addDuplicate: "已在自選裡",
  addFull: "自選已滿（最多 12 個）",
  remove: "刪除",
  marketAuto: "自動識別",
  settings: "設定",
  colorMode: "漲跌配色",
  colorCn: "紅漲綠跌",
  colorIntl: "綠漲紅跌",
  displayMode: "組件外觀",
  displayAuto: "跟隨系統",
  displayLed: "LED 大屏",
  displayPaper: "紙質交割單",
  language: "語言",
  langAuto: "跟隨系統",
  preview: "示意預覽",
  previewHint: "固定假數據，僅看排版，不寫快照",
  about: "說明",
  aboutText: "數據來自東方財富公開接口（無 key），主腳本頁同步後組件顯示快照；組件本身不聯網。6 位代碼自動識別滬深，4–5 位為港股，字母為美股（預設納斯達克，紐交所請選市場或輸完整 secid 如 106.BRK）。交易狀態按各市場時段判定，不含節假日曆。",
  disclaimer: "行情有延時，僅供看盤，不構成投資建議。",
  emptyWatch: "自選為空，先添加一個標的",
};

const EN: Dict = {
  title: "TickerTape",
  kicker: "MARKET LED BOARD",
  stateOpen: "Open",
  stateLunch: "Lunch break",
  statePre: "Pre-market",
  stateClosed: "Closed",
  offline: "Offline · last snapshot",
  demo: "Demo data",
  noData: "No quotes yet — tap refresh",
  updatedAt: (t) => `Updated ${t}`,
  refresh: "Refresh quotes",
  refreshing: "Syncing…",
  refreshed: (n) => `Synced ${n} symbols`,
  throttled: "Synced within 60s — using snapshot",
  refreshFailedKeepOld: "Sync failed — keeping last snapshot",
  watchlist: "Watchlist",
  addPlaceholder: "Code: 600519 / 00700 / AAPL / 1.000001",
  add: "Add",
  addInvalid: "Unrecognized code. Try 6-digit A-share, 5-digit HK, US ticker, or full secid",
  addDuplicate: "Already in watchlist",
  addFull: "Watchlist full (max 12)",
  remove: "Remove",
  marketAuto: "Auto",
  settings: "Settings",
  colorMode: "Up/down colors",
  colorCn: "Red up",
  colorIntl: "Green up",
  displayMode: "Widget look",
  displayAuto: "System",
  displayLed: "LED board",
  displayPaper: "Paper slip",
  language: "Language",
  langAuto: "System",
  preview: "Demo preview",
  previewHint: "Fixed sample data for layout only; never saved",
  about: "About",
  aboutText: "Quotes come from Eastmoney's public API (no key). The widget shows the snapshot synced from this page and never goes online itself. 6-digit codes auto-detect Shanghai/Shenzhen, 4–5 digits are HK, letters are US (Nasdaq by default; pick NYSE or enter a full secid like 106.BRK). Market state follows trading hours, without a holiday calendar.",
  disclaimer: "Quotes may be delayed. For viewing only, not investment advice.",
  emptyWatch: "Watchlist is empty — add a symbol first",
};

const JA: Dict = {
  title: "TickerTape",
  kicker: "証券 LED ボード",
  stateOpen: "取引中",
  stateLunch: "昼休み",
  statePre: "寄り付き前",
  stateClosed: "取引終了",
  offline: "オフライン · 前回",
  demo: "サンプル",
  noData: "データなし — 更新してください",
  updatedAt: (t) => `更新 ${t}`,
  refresh: "相場を更新",
  refreshing: "同期中…",
  refreshed: (n) => `${n} 銘柄を同期`,
  throttled: "60 秒以内に同期済み",
  refreshFailedKeepOld: "同期失敗 — 前回を表示",
  watchlist: "ウォッチリスト",
  addPlaceholder: "コード: 600519 / 00700 / AAPL / 1.000001",
  add: "追加",
  addInvalid: "認識できないコードです。6桁A株/5桁香港/米国ティッカー/完全な secid を試してください",
  addDuplicate: "追加済みです",
  addFull: "上限です（最大12）",
  remove: "削除",
  marketAuto: "自動判定",
  settings: "設定",
  colorMode: "騰落の色",
  colorCn: "赤=上昇",
  colorIntl: "緑=上昇",
  displayMode: "ウィジェット外観",
  displayAuto: "システム",
  displayLed: "LED ボード",
  displayPaper: "紙の伝票",
  language: "言語",
  langAuto: "システム",
  preview: "サンプル表示",
  previewHint: "固定サンプル。保存されません",
  about: "説明",
  aboutText: "相場は東方財富の公開 API（キー不要）から取得します。ウィジェットはこのページで同期したスナップショットを表示し、自身は通信しません。6桁は上海/深圳を自動判定、4–5桁は香港、英字は米国（既定 Nasdaq、NYSE は市場選択か 106.BRK のような完全な secid）。取引状態は取引時間で判定し、祝日カレンダーは含みません。",
  disclaimer: "相場には遅延があります。閲覧専用で、投資助言ではありません。",
  emptyWatch: "ウォッチリストが空です",
};

const DICTS: Record<Locale, Dict> = {
  "zh-Hans": ZH_HANS,
  "zh-Hant": ZH_HANT,
  en: EN,
  ja: JA,
};

export function dictFor(locale: Locale): Dict {
  return DICTS[locale] ?? EN;
}
