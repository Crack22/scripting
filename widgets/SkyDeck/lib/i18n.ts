// SkyDeck · 多语言（简体中文 / 繁體中文 / English / 日本語）
// 「自动」档根据 Device.preferredLanguages 判断（沿用 StatusMetro 的识别规则）。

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

export function localeFromDevice(device?: any): Locale | null {
  const d = device === undefined ? (typeof Device !== "undefined" ? (Device as any) : null) : device;
  if (!d) return null;
  const tags: string[] = [];
  try {
    if (Array.isArray(d.preferredLanguages)) for (const x of d.preferredLanguages) if (x != null) tags.push(String(x));
  } catch { /* ignore */ }
  try {
    if (typeof d.preferredLanguage === "string" && d.preferredLanguage) tags.push(d.preferredLanguage);
  } catch { /* ignore */ }
  for (const tag of tags) {
    const loc = localeFromTag(tag);
    if (loc) return loc;
  }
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
  return localeFromDevice(device) ?? "en";
}

export interface Dict {
  title: string;
  sunrise: string;
  sunset: string;
  civilDawn: string;
  civilDusk: string;
  goldenHour: string;
  dayLength: string;
  solarNoon: string;
  moonAge: (d: string) => string;
  illumination: string;
  tonightCloud: string;
  avgCloud: (n: number) => string;
  precipProb: (n: number) => string;
  stargazing: string;
  gradeExcellent: string;
  gradeFair: string;
  gradePoor: string;
  gradeOffline: string;
  bestWindow: (range: string) => string;
  polarDay: string;
  polarNight: string;
  offline: string;
  demo: string;
  defaultPlaceHint: string;
  // 主脚本页
  refresh: string;
  refreshing: string;
  refreshCloud: string;
  refreshed: string;
  refreshFailed: (err: string) => string;
  placeSection: string;
  cityPlaceholder: string;
  searchCity: string;
  searching: string;
  cityNotFound: string;
  latLonPlaceholder: string;
  useLatLon: string;
  latLonInvalid: string;
  useCurrentLocation: string;
  locating: string;
  locationDenied: string;
  currentLocationName: string;
  currentPlace: (name: string, lat: string, lon: string, tz: string) => string;
  todaySection: string;
  gradeRuleTitle: string;
  gradeRuleText: string;
  previewWidget: string;
  previewTitle: string;
  sectionSmall: string;
  sectionMedium: string;
  sectionLarge: string;
  demoNote: string;
  back: string;
  language: string;
  langAuto: string;
  settingsSection: string;
  about: string;
  aboutText: string;
  lastUpdated: (t: string) => string;
  noCloudHint: string;
  widgetRefreshHint: string;
  moonNames: string[];
}

const ZH_HANS: Dict = {
  title: "天象台",
  sunrise: "日出",
  sunset: "日落",
  civilDawn: "晨光始",
  civilDusk: "暮光终",
  goldenHour: "黄金时刻",
  dayLength: "昼长",
  solarNoon: "正午",
  moonAge: (d) => `月龄 ${d} 天`,
  illumination: "照度",
  tonightCloud: "今晚云量",
  avgCloud: (n) => `平均 ${n}%`,
  precipProb: (n) => `降水概率最高 ${n}%`,
  stargazing: "观星指数",
  gradeExcellent: "优",
  gradeFair: "一般",
  gradePoor: "差",
  gradeOffline: "离线",
  bestWindow: (r) => `最佳窗口 ${r}`,
  polarDay: "极昼",
  polarNight: "极夜",
  offline: "离线",
  demo: "示意数据",
  defaultPlaceHint: "北京 · 默认",
  refresh: "刷新",
  refreshing: "刷新中…",
  refreshCloud: "刷新今晚云量",
  refreshed: "云量已刷新",
  refreshFailed: (err) => `云量刷新失败（${err}），已沿用上次数据`,
  placeSection: "位置",
  cityPlaceholder: "城市名，如 上海 / Tokyo",
  searchCity: "搜索城市",
  searching: "搜索中…",
  cityNotFound: "没找到这个城市，换个写法试试，或直接填经纬度",
  latLonPlaceholder: "经纬度，如 31.2304, 121.4737",
  useLatLon: "用这个经纬度",
  latLonInvalid: "经纬度格式不对：纬度 -90–90，经度 -180–180",
  useCurrentLocation: "使用当前位置",
  locating: "定位中…",
  locationDenied: "没拿到定位：请到系统设置 → 隐私与安全性 → 定位服务 → Scripting 允许定位，再回来点一次。原位置未改。",
  currentLocationName: "当前位置",
  currentPlace: (name, lat, lon, tz) => `当前：${name}（${lat}, ${lon} · ${tz}）`,
  todaySection: "今日天象",
  gradeRuleTitle: "观星指数怎么算",
  gradeRuleText:
    "只看两个量：今晚（日落后至次日 04:00）平均云量、月相照度。优 = 云量 < 30% 且照度 < 20%；一般 = 云量 30–60%，或云量低但月光强；差 = 云量 > 60%；离线 = 没有可用云量数据。云量为 Open-Meteo 数值预报，可能与实地天空有偏差。",
  previewWidget: "预览小组件（示意数据）",
  previewTitle: "预览（示意数据）",
  sectionSmall: "小号 · 月相盘",
  sectionMedium: "中号 · 月相 + 云量条",
  sectionLarge: "大号 · 地平线弧 + 观星窗口",
  demoNote: "以上为示意数据（北京 + 假云量），不会写入你的快照。",
  back: "返回",
  language: "语言",
  langAuto: "自动（跟随系统）",
  settingsSection: "设置",
  about: "关于",
  aboutText:
    "SkyDeck 0.1.1 · 月相 / 日出日落 / 观星窗口。天文计算全部本地完成，离线可用；只有今晚云量走 Open-Meteo 免费接口。组件只显示主脚本同步的快照。",
  lastUpdated: (t) => `云量更新 ${t}`,
  noCloudHint: "还没有云量数据：点「刷新今晚云量」。月相与日出日落本地计算，不受影响。",
  widgetRefreshHint: "换城市后会立即请求刷新全部尺寸组件；若主屏幕仍显示旧地点，是 iOS 组件调度延迟，稍等片刻即可。",
  moonNames: ["新月", "娥眉月", "上弦月", "盈凸月", "满月", "亏凸月", "下弦月", "残月"],
};

const ZH_HANT: Dict = {
  ...ZH_HANS,
  title: "天象台",
  civilDawn: "晨光始",
  civilDusk: "暮光終",
  goldenHour: "黃金時刻",
  dayLength: "晝長",
  moonAge: (d) => `月齡 ${d} 天`,
  tonightCloud: "今晚雲量",
  precipProb: (n) => `降水機率最高 ${n}%`,
  stargazing: "觀星指數",
  gradeFair: "一般",
  gradeOffline: "離線",
  bestWindow: (r) => `最佳窗口 ${r}`,
  polarDay: "永晝",
  polarNight: "永夜",
  offline: "離線",
  demo: "示意資料",
  defaultPlaceHint: "北京 · 預設",
  refresh: "重新整理",
  refreshing: "重新整理中…",
  refreshCloud: "重新整理今晚雲量",
  refreshed: "雲量已更新",
  refreshFailed: (err) => `雲量更新失敗（${err}），已沿用上次資料`,
  placeSection: "位置",
  cityPlaceholder: "城市名，如 上海 / Tokyo",
  searchCity: "搜尋城市",
  searching: "搜尋中…",
  cityNotFound: "找不到這個城市，換個寫法試試，或直接填經緯度",
  latLonPlaceholder: "經緯度，如 31.2304, 121.4737",
  useLatLon: "用這個經緯度",
  latLonInvalid: "經緯度格式不對：緯度 -90–90，經度 -180–180",
  useCurrentLocation: "使用目前位置",
  locating: "定位中…",
  locationDenied: "沒拿到定位：請到系統設定 → 隱私權與安全性 → 定位服務 → Scripting 允許定位，再回來點一次。原位置未改。",
  currentLocationName: "目前位置",
  currentPlace: (name, lat, lon, tz) => `目前：${name}（${lat}, ${lon} · ${tz}）`,
  todaySection: "今日天象",
  gradeRuleTitle: "觀星指數怎麼算",
  gradeRuleText:
    "只看兩個量：今晚（日落後至次日 04:00）平均雲量、月相照度。優 = 雲量 < 30% 且照度 < 20%；一般 = 雲量 30–60%，或雲量低但月光強；差 = 雲量 > 60%；離線 = 沒有可用雲量資料。雲量為 Open-Meteo 數值預報，可能與實地天空有偏差。",
  previewWidget: "預覽小工具（示意資料）",
  previewTitle: "預覽（示意資料）",
  sectionSmall: "小號 · 月相盤",
  sectionMedium: "中號 · 月相 + 雲量條",
  sectionLarge: "大號 · 地平線弧 + 觀星窗口",
  demoNote: "以上為示意資料（北京 + 假雲量），不會寫入你的快照。",
  back: "返回",
  language: "語言",
  langAuto: "自動（跟隨系統）",
  settingsSection: "設定",
  about: "關於",
  aboutText:
    "SkyDeck 0.1.1 · 月相 / 日出日落 / 觀星窗口。天文計算全部本地完成，離線可用；只有今晚雲量走 Open-Meteo 免費介面。小工具只顯示主腳本同步的快照。",
  lastUpdated: (t) => `雲量更新 ${t}`,
  noCloudHint: "還沒有雲量資料：點「重新整理今晚雲量」。月相與日出日落本地計算，不受影響。",
  widgetRefreshHint: "換城市後會立即請求重新整理全部尺寸小工具；若主畫面仍顯示舊地點，是 iOS 調度延遲，稍等片刻即可。",
  moonNames: ["新月", "娥眉月", "上弦月", "盈凸月", "滿月", "虧凸月", "下弦月", "殘月"],
};

const EN: Dict = {
  title: "SkyDeck",
  sunrise: "Sunrise",
  sunset: "Sunset",
  civilDawn: "Dawn",
  civilDusk: "Dusk",
  goldenHour: "Golden hour",
  dayLength: "Day length",
  solarNoon: "Noon",
  moonAge: (d) => `Moon age ${d}d`,
  illumination: "Lit",
  tonightCloud: "Tonight's cloud",
  avgCloud: (n) => `avg ${n}%`,
  precipProb: (n) => `precip. up to ${n}%`,
  stargazing: "Stargazing",
  gradeExcellent: "Great",
  gradeFair: "Fair",
  gradePoor: "Poor",
  gradeOffline: "Offline",
  bestWindow: (r) => `Best ${r}`,
  polarDay: "Polar day",
  polarNight: "Polar night",
  offline: "Offline",
  demo: "DEMO",
  defaultPlaceHint: "Beijing · default",
  refresh: "Refresh",
  refreshing: "Refreshing…",
  refreshCloud: "Refresh tonight's cloud",
  refreshed: "Cloud updated",
  refreshFailed: (err) => `Cloud refresh failed (${err}); keeping last data`,
  placeSection: "Location",
  cityPlaceholder: "City, e.g. Shanghai / Tokyo",
  searchCity: "Search city",
  searching: "Searching…",
  cityNotFound: "City not found — try another spelling, or enter coordinates",
  latLonPlaceholder: "Coordinates, e.g. 31.2304, 121.4737",
  useLatLon: "Use coordinates",
  latLonInvalid: "Invalid coordinates: lat -90–90, lon -180–180",
  useCurrentLocation: "Use current location",
  locating: "Locating…",
  locationDenied: "No location: allow it in Settings → Privacy & Security → Location Services → Scripting, then try again. Your place was not changed.",
  currentLocationName: "Current location",
  currentPlace: (name, lat, lon, tz) => `Now: ${name} (${lat}, ${lon} · ${tz})`,
  todaySection: "Today's sky",
  gradeRuleTitle: "How the index works",
  gradeRuleText:
    "Two inputs only: average cloud tonight (sunset–04:00) and moon illumination. Great = cloud < 30% and lit < 20%; Fair = cloud 30–60%, or clear but bright moon; Poor = cloud > 60%; Offline = no cloud data. Cloud is an Open-Meteo forecast and may differ from your actual sky.",
  previewWidget: "Preview widget (demo data)",
  previewTitle: "Preview (demo)",
  sectionSmall: "Small · Moon disc",
  sectionMedium: "Medium · Moon + cloud bar",
  sectionLarge: "Large · Horizon arc + window",
  demoNote: "Demo data (Beijing + fake cloud). Nothing is saved.",
  back: "Back",
  language: "Language",
  langAuto: "Auto (System)",
  settingsSection: "Settings",
  about: "About",
  aboutText:
    "SkyDeck 0.1.1 · Moon phase / sunrise & sunset / stargazing window. Astronomy is computed on-device and works offline; only tonight's cloud uses the free Open-Meteo API. Widgets render the snapshot synced by the main script.",
  lastUpdated: (t) => `Cloud updated ${t}`,
  noCloudHint: "No cloud data yet — tap Refresh. Moon and sunrise/sunset are computed locally either way.",
  widgetRefreshHint: "Changing city immediately asks iOS to reload all widget sizes; if the Home Screen still shows the old place, that is iOS scheduling delay — give it a moment.",
  moonNames: ["New Moon", "Waxing Crescent", "First Quarter", "Waxing Gibbous", "Full Moon", "Waning Gibbous", "Last Quarter", "Waning Crescent"],
};

const JA: Dict = {
  title: "天象台",
  sunrise: "日の出",
  sunset: "日の入り",
  civilDawn: "薄明開始",
  civilDusk: "薄明終了",
  goldenHour: "ゴールデンアワー",
  dayLength: "昼の長さ",
  solarNoon: "南中",
  moonAge: (d) => `月齢 ${d} 日`,
  illumination: "輝面比",
  tonightCloud: "今夜の雲量",
  avgCloud: (n) => `平均 ${n}%`,
  precipProb: (n) => `降水確率 最大 ${n}%`,
  stargazing: "星空指数",
  gradeExcellent: "優",
  gradeFair: "普通",
  gradePoor: "不良",
  gradeOffline: "オフライン",
  bestWindow: (r) => `最適 ${r}`,
  polarDay: "白夜",
  polarNight: "極夜",
  offline: "オフライン",
  demo: "サンプル",
  defaultPlaceHint: "北京・初期値",
  refresh: "更新",
  refreshing: "更新中…",
  refreshCloud: "今夜の雲量を更新",
  refreshed: "雲量を更新しました",
  refreshFailed: (err) => `雲量の更新に失敗（${err}）。前回データを使用`,
  placeSection: "場所",
  cityPlaceholder: "都市名（例：上海 / Tokyo）",
  searchCity: "都市を検索",
  searching: "検索中…",
  cityNotFound: "都市が見つかりません。別の表記か座標で入力してください",
  latLonPlaceholder: "座標（例：31.2304, 121.4737）",
  useLatLon: "この座標を使う",
  latLonInvalid: "座標の形式が正しくありません（緯度 -90–90、経度 -180–180）",
  useCurrentLocation: "現在地を使う",
  locating: "位置を取得中…",
  locationDenied: "位置を取得できませんでした：設定 → プライバシーとセキュリティ → 位置情報サービス → Scripting で許可してから再度お試しください。元の地点は変更していません。",
  currentLocationName: "現在地",
  currentPlace: (name, lat, lon, tz) => `現在：${name}（${lat}, ${lon} · ${tz}）`,
  todaySection: "今日の空",
  gradeRuleTitle: "星空指数の計算",
  gradeRuleText:
    "入力は2つだけ：今夜（日没〜翌04:00）の平均雲量と月の輝面比。優 = 雲量 < 30% かつ輝面比 < 20%；普通 = 雲量 30–60%、または晴れていても月が明るい；不良 = 雲量 > 60%；オフライン = 雲量データなし。雲量は Open-Meteo の予報で、実際の空と異なる場合があります。",
  previewWidget: "ウィジェットをプレビュー（サンプル）",
  previewTitle: "プレビュー（サンプル）",
  sectionSmall: "小 · 月相盤",
  sectionMedium: "中 · 月相 + 雲量バー",
  sectionLarge: "大 · 地平線弧 + 窓",
  demoNote: "サンプルデータです（北京 + 仮の雲量）。保存されません。",
  back: "戻る",
  language: "言語",
  langAuto: "自動（システム）",
  settingsSection: "設定",
  about: "このアプリについて",
  aboutText:
    "SkyDeck 0.1.1 · 月相 / 日の出・日の入り / 星空ウィンドウ。天文計算はすべて端末内で行いオフラインでも動作します。今夜の雲量のみ Open-Meteo の無料 API を使用。ウィジェットはメインスクリプトが同期したスナップショットを表示します。",
  lastUpdated: (t) => `雲量更新 ${t}`,
  noCloudHint: "雲量データがまだありません：「更新」をタップしてください。月相と日の出・日の入りはローカル計算です。",
  widgetRefreshHint: "都市を変更すると全サイズのウィジェット更新を即座に要求します。ホーム画面が旧地点のままなら iOS のスケジュール遅延です。少しお待ちください。",
  moonNames: ["新月", "三日月", "上弦の月", "十三夜月", "満月", "寝待月", "下弦の月", "有明月"],
};

const DICTS: Record<Locale, Dict> = { "zh-Hans": ZH_HANS, "zh-Hant": ZH_HANT, en: EN, ja: JA };

export function dictFor(locale: unknown): Dict {
  return DICTS[resolveLocale(locale)] ?? EN;
}

/** 观星指数档位 → 本地化名称 */
export function gradeName(grade: string, d: Dict): string {
  switch (grade) {
    case "excellent": return d.gradeExcellent;
    case "fair": return d.gradeFair;
    case "poor": return d.gradePoor;
    default: return d.gradeOffline;
  }
}
