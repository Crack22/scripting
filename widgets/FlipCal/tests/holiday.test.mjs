// FlipCal 节假日缓存/降级 + 存储清洗 + i18n 完整性单测（fetch 用桩，不联网）。
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseHolidayJson, yearsNeeded, needsRefresh, refreshHolidays, holidayUrl,
} from "./build/holiday.mjs";
import { sanitizeEvents, sanitizeHolidayCaches, normalizePayday, mergeHolidayDays } from "./build/store.mjs";
import { dictFor, LOCALES, resolveLocale, holidayName, countdownText } from "./build/i18n.mjs";

const JSON_2026 = {
  year: 2026,
  papers: ["https://www.gov.cn/example"],
  days: [
    { name: "元旦", date: "2026-01-01", isOffDay: true },
    { name: "元旦", date: "2026-01-04", isOffDay: false },
    { name: "坏条目", date: "2026-13-40", isOffDay: true },
    { name: "跨年条目", date: "2027-01-01", isOffDay: true },
    { name: "", date: "2026-05-01", isOffDay: true },
  ],
};

test("解析 holiday-cn JSON：校验与丢坏条目", () => {
  const parsed = parseHolidayJson(JSON_2026, 2026);
  assert.equal(parsed.days.length, 2);
  assert.equal(parsed.papers.length, 1);
  assert.equal(parseHolidayJson(JSON_2026, 2027), null); // 年份不符
  assert.equal(parseHolidayJson(null, 2026), null);
  assert.equal(parseHolidayJson({ days: "nope" }, 2026), null);
  assert.equal(parseHolidayJson({ year: 2026, days: [] }, 2026), null);
  assert.ok(holidayUrl(2026).endsWith("/2026.json"));
});

test("需要的年份与跨年刷新判定", () => {
  assert.deepEqual(yearsNeeded("2026-06-01"), [2026]);
  assert.deepEqual(yearsNeeded("2026-12-25"), [2026, 2027]);
  const now = Date.parse("2026-12-25T12:00:00Z");
  const fresh = { "2026": { year: 2026, days: [{ name: "元旦", date: "2026-01-01", isOffDay: true }], fetchedAt: now, papers: [] } };
  // 12 月缺下一年缓存 → 需要刷新（补拉下一年）
  assert.equal(needsRefresh("2026-12-25", fresh, now), true);
  const both = { ...fresh, "2027": { year: 2027, days: [{ name: "元旦", date: "2027-01-01", isOffDay: true }], fetchedAt: now, papers: [] } };
  assert.equal(needsRefresh("2026-12-25", both, now), false);
  // 跨年后只有旧年份缓存 → 必须刷新
  assert.equal(needsRefresh("2027-01-02", fresh, now), true);
  // 缓存太旧 → 刷新
  assert.equal(needsRefresh("2026-06-01", fresh, now + 40 * 86400000), true);
  assert.equal(needsRefresh("2026-06-01", {}, now), true);
});

test("刷新失败降级：沿用旧缓存不清空", async () => {
  const prev = {
    "2026": { year: 2026, days: [{ name: "元旦", date: "2026-01-01", isOffDay: true }], fetchedAt: 1, papers: [] },
    "2024": { year: 2024, days: [{ name: "元旦", date: "2024-01-01", isOffDay: true }], fetchedAt: 1, papers: [] },
  };
  const failFetch = async () => { throw new Error("offline"); };
  const res = await refreshHolidays(failFetch, prev, "2026-06-01", 999);
  assert.deepEqual(res.okYears, []);
  assert.deepEqual(res.failedYears, [2026]);
  assert.equal(res.caches["2026"].days.length, 1); // 旧缓存保留
  assert.equal(res.caches["2024"], undefined); // 过期年份清掉
});

test("刷新成功写入新缓存；下一年未发布时部分成功", async () => {
  const okFetch = async (url) => {
    if (url.includes("2027")) return { ok: false, status: 404 };
    return { ok: true, json: async () => JSON_2026 };
  };
  const res = await refreshHolidays(okFetch, {}, "2026-12-25", 12345);
  assert.deepEqual(res.okYears, [2026]);
  assert.deepEqual(res.failedYears, [2027]);
  assert.equal(res.caches["2026"].fetchedAt, 12345);
  assert.equal(mergeHolidayDays(res.caches).length, 2);
});

test("存储清洗：事件上限/坏条目/默认值", () => {
  const raw = [
    { id: "a", name: " 生日 ", date: "2000-01-10", emoji: "🎂", repeat: "yearly" },
    { name: "无 id", date: "2026-12-28", repeat: "once" },
    { name: "", date: "2026-01-01" },
    { name: "坏日期", date: "2026-02-30" },
    "garbage",
    ...Array.from({ length: 12 }, (_, i) => ({ name: `事件${i}`, date: "2027-01-01" })),
  ];
  const clean = sanitizeEvents(raw);
  assert.equal(clean.length, 10); // MAX_EVENTS
  assert.equal(clean[0].name, "生日");
  assert.equal(clean[1].emoji, "📌");
  assert.equal(clean[1].repeat, "once");
  assert.equal(sanitizeEvents(null).length, 0);
  assert.equal(normalizePayday(31), 31);
  assert.equal(normalizePayday(32), null);
  assert.equal(normalizePayday("10"), null);
});

test("存储清洗：节假日缓存坏数据回落", () => {
  assert.deepEqual(sanitizeHolidayCaches(null), {});
  assert.deepEqual(sanitizeHolidayCaches({ "2026": { days: "x" } }), {});
  const ok = sanitizeHolidayCaches({
    "2026": { days: [{ name: "元旦", date: "2026-01-01", isOffDay: true }, { name: "坏", date: "x", isOffDay: true }], fetchedAt: 5 },
  });
  assert.equal(ok["2026"].days.length, 1);
});

test("i18n：四语言键完整、语言解析、假期名与倒数文案", () => {
  const baseKeys = Object.keys(dictFor("zh-Hans")).sort();
  for (const lang of LOCALES) {
    assert.deepEqual(Object.keys(dictFor(lang)).sort(), baseKeys, lang);
    assert.equal(dictFor(lang).weekdays.length, 7);
    assert.equal(dictFor(lang).months.length, 12);
  }
  assert.equal(resolveLocale("auto", { preferredLanguages: ["zh-Hant-TW"] }), "zh-Hant");
  assert.equal(resolveLocale("auto", { preferredLanguages: ["ja-JP"] }), "ja");
  assert.equal(resolveLocale("auto", { preferredLanguages: ["fr-FR"] }), "en");
  assert.equal(resolveLocale("en", { preferredLanguages: ["zh-CN"] }), "en");
  assert.equal(holidayName("春节", "en"), "Spring Festival");
  assert.equal(holidayName("春节", "zh-Hant"), "春節");
  assert.equal(holidayName("某假期", "en"), "某假期");
  assert.equal(countdownText(0, "zh-Hans"), "今天");
  assert.equal(countdownText(1, "en"), "Tomorrow");
  assert.equal(countdownText(-3, "zh-Hans"), "已过 3 天");
});
