// FlipCal 农历/节气单测：全部用已知日期断言（历书口径，已核实）。
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  lunarFromSolar, lunarFromDateStr, solarTermsOfYear, solarTermOn, nextSolarTerm,
  zodiacOf, ganZhiOf,
} from "./build/lunar.mjs";

test("农历已知日期：春节/除夕/中秋/冬至农历日", () => {
  const cny = lunarFromSolar(2026, 2, 17);
  assert.deepEqual([cny.year, cny.month, cny.day, cny.isLeap], [2026, 1, 1, false]);
  assert.equal(cny.shortText, "正月初一");
  assert.equal(cny.zodiac, "马");
  assert.equal(cny.ganZhi, "丙午");

  const eve = lunarFromSolar(2026, 2, 16); // 除夕，腊月廿九（2025 腊月小）
  assert.deepEqual([eve.year, eve.month, eve.day], [2025, 12, 29]);
  assert.equal(eve.shortText, "腊月廿九");

  const midAutumn = lunarFromSolar(2026, 9, 25);
  assert.deepEqual([midAutumn.month, midAutumn.day], [8, 15]);

  const dongzhi = lunarFromSolar(2026, 12, 22);
  assert.equal(dongzhi.shortText, "冬月十四");

  assert.equal(lunarFromDateStr("2026-12-25").shortText, "冬月十七");
  assert.equal(lunarFromDateStr("2026-01-01").shortText, "冬月十三");
});

test("农历跨年与闰月", () => {
  // 2027 春节 2 月 6 日（朔时刻贴近午夜的年份，以中国历书为准）
  assert.deepEqual(
    (() => { const x = lunarFromSolar(2027, 2, 6); return [x.year, x.month, x.day]; })(),
    [2027, 1, 1],
  );
  assert.equal(lunarFromSolar(2027, 2, 5).shortText, "腊月廿九");
  // 2025 闰六月：闰六月初一 = 2025-07-25，七月初一 = 2025-08-23
  const leap = lunarFromSolar(2025, 7, 25);
  assert.deepEqual([leap.month, leap.day, leap.isLeap], [6, 1, true]);
  assert.equal(leap.monthName, "闰六月");
  const seventh = lunarFromSolar(2025, 8, 23);
  assert.deepEqual([seventh.month, seventh.day, seventh.isLeap], [7, 1, false]);
  // 2024 春节、2025 春节
  assert.equal(lunarFromSolar(2024, 2, 10).shortText, "正月初一");
  assert.equal(lunarFromSolar(2025, 1, 29).shortText, "正月初一");
});

test("农历范围外返回 null 不抛异常", () => {
  assert.equal(lunarFromSolar(1900, 1, 30), null);
  assert.equal(lunarFromSolar(1900, 1, 31).shortText, "正月初一");
  assert.equal(lunarFromDateStr("not-a-date"), null);
  assert.equal(lunarFromDateStr(""), null);
});

test("生肖与干支", () => {
  assert.equal(zodiacOf(2026), "马");
  assert.equal(zodiacOf(2024), "龙");
  assert.equal(ganZhiOf(2026), "丙午");
  assert.equal(ganZhiOf(2024), "甲辰");
  assert.equal(ganZhiOf(1984), "甲子");
});

test("节气已知日期：2026 全年", () => {
  const expected = {
    小寒: "2026-01-05", 大寒: "2026-01-20", 立春: "2026-02-04", 雨水: "2026-02-18",
    惊蛰: "2026-03-05", 春分: "2026-03-20", 清明: "2026-04-05", 谷雨: "2026-04-20",
    立夏: "2026-05-05", 小满: "2026-05-21", 芒种: "2026-06-05", 夏至: "2026-06-21",
    小暑: "2026-07-07", 大暑: "2026-07-23", 立秋: "2026-08-07", 处暑: "2026-08-23",
    白露: "2026-09-07", 秋分: "2026-09-23", 寒露: "2026-10-08", 霜降: "2026-10-23",
    立冬: "2026-11-07", 小雪: "2026-11-22", 大雪: "2026-12-07", 冬至: "2026-12-22",
  };
  const terms = solarTermsOfYear(2026);
  assert.equal(terms.length, 24);
  for (const t of terms) assert.equal(t.date, expected[t.name], t.name);
});

test("节气抽查其它年份与下一个节气", () => {
  assert.equal(solarTermOn(2025, 12, 21), "冬至");
  assert.equal(solarTermOn(2025, 2, 3), "立春");
  assert.equal(solarTermOn(2026, 12, 25), null);
  assert.equal(nextSolarTerm("2026-12-25").name, "小寒");
  assert.equal(nextSolarTerm("2026-12-25").date, "2027-01-05");
  assert.equal(nextSolarTerm("2026-12-22").name, "冬至"); // 含今天
});
