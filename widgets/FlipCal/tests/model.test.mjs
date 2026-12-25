// FlipCal 模型单测：「今天」全部注入固定日期，不依赖运行当天。
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addDays, diffDays, weekdayOf, yearProgress, isoWeekOf,
  holidaySpans, nextHoliday, nextMakeupWorkday, dayStatus, nextRestDay,
  sortEvents, eventOccurrence, nextPayday, monthGrid, isValidDateStr,
} from "./build/model.mjs";

// 2026 年节假日节选（与 holiday-cn 2026.json 一致的真实片段）
const DAYS_2026 = [
  { name: "元旦", date: "2026-01-01", isOffDay: true },
  { name: "元旦", date: "2026-01-02", isOffDay: true },
  { name: "元旦", date: "2026-01-03", isOffDay: true },
  { name: "元旦", date: "2026-01-04", isOffDay: false },
  { name: "春节", date: "2026-02-14", isOffDay: false },
  { name: "春节", date: "2026-02-15", isOffDay: true },
  { name: "春节", date: "2026-02-16", isOffDay: true },
  { name: "春节", date: "2026-02-17", isOffDay: true },
  { name: "春节", date: "2026-02-18", isOffDay: true },
  { name: "春节", date: "2026-02-19", isOffDay: true },
  { name: "春节", date: "2026-02-20", isOffDay: true },
  { name: "春节", date: "2026-02-21", isOffDay: true },
  { name: "春节", date: "2026-02-22", isOffDay: true },
  { name: "春节", date: "2026-02-23", isOffDay: true },
  { name: "春节", date: "2026-02-28", isOffDay: false },
];
const DAYS_2027_HEAD = [
  { name: "元旦", date: "2027-01-01", isOffDay: true },
  { name: "元旦", date: "2027-01-02", isOffDay: true },
  { name: "元旦", date: "2027-01-03", isOffDay: true },
];

test("基础日期运算：跨月跨年与星期", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(addDays("2024-03-01", -1), "2024-02-29");
  assert.equal(diffDays("2026-12-25", "2027-01-01"), 7);
  assert.equal(weekdayOf("2026-12-25"), 5); // 周五
  assert.equal(isValidDateStr("2026-02-29"), false);
  assert.equal(isValidDateStr("2024-02-29"), true);
  assert.equal(isValidDateStr("2026-13-01"), false);
});

test("年度进度与 ISO 周数", () => {
  const p = yearProgress("2026-12-25");
  assert.equal(p.dayOfYear, 359);
  assert.equal(p.totalDays, 365);
  assert.equal(p.remaining, 6);
  assert.ok(Math.abs(p.percent - 98.356) < 0.01);
  assert.equal(yearProgress("2024-12-31").dayOfYear, 366);
  assert.equal(isoWeekOf("2026-12-25"), 52);
  assert.equal(isoWeekOf("2027-01-01"), 53); // ISO 年 2026 第 53 周
  assert.equal(isoWeekOf("2026-01-01"), 1);
});

test("连休段合并：春节 9 天、调休日不入段", () => {
  const spans = holidaySpans(DAYS_2026);
  assert.equal(spans.length, 2);
  assert.deepEqual(
    spans.map((s) => [s.name, s.start, s.end, s.totalDays]),
    [["元旦", "2026-01-01", "2026-01-03", 3], ["春节", "2026-02-15", "2026-02-23", 9]],
  );
});

test("下一个假期：未开始 / 进行中 / 已全部过完", () => {
  const before = nextHoliday("2026-02-10", DAYS_2026);
  assert.equal(before.name, "春节");
  assert.equal(before.daysUntil, 5);
  assert.equal(before.ongoing, false);
  const during = nextHoliday("2026-02-17", DAYS_2026);
  assert.equal(during.ongoing, true);
  assert.equal(during.daysUntil, 0);
  assert.equal(during.remainingDays, 7);
  assert.equal(nextHoliday("2026-12-25", DAYS_2026), null);
});

test("跨年：年末能看到下一年元旦", () => {
  const hit = nextHoliday("2026-12-25", [...DAYS_2026, ...DAYS_2027_HEAD]);
  assert.equal(hit.name, "元旦");
  assert.equal(hit.start, "2027-01-01");
  assert.equal(hit.daysUntil, 7);
});

test("调休上班日警告", () => {
  // 2026-02-14 周六调休上班（春节前）
  const hit = nextMakeupWorkday("2026-02-10", DAYS_2026);
  assert.deepEqual(hit, { name: "春节", date: "2026-02-14", daysUntil: 4 });
  // 当天就是调休日
  assert.equal(nextMakeupWorkday("2026-02-14", DAYS_2026).daysUntil, 0);
  // 超出窗口不警告
  assert.equal(nextMakeupWorkday("2026-01-10", DAYS_2026, 14), null);
  // 无数据不警告
  assert.equal(nextMakeupWorkday("2026-02-10", []), null);
});

test("某日休班状态：法定优先，离线按周末推定", () => {
  assert.deepEqual(dayStatus("2026-02-17", DAYS_2026),
    { off: true, source: "holiday", name: "春节", makeup: false });
  const makeup = dayStatus("2026-02-14", DAYS_2026); // 周六但调休上班
  assert.equal(makeup.off, false);
  assert.equal(makeup.makeup, true);
  // 离线（无数据）：周六休息、周五上班
  assert.equal(dayStatus("2026-12-26", []).off, true);
  assert.equal(dayStatus("2026-12-26", []).source, "weekend");
  assert.equal(dayStatus("2026-12-25", []).off, false);
});

test("下一个休息日：离线降级按周末", () => {
  const r = nextRestDay("2026-12-25", []); // 周五 → 周六
  assert.equal(r.date, "2026-12-26");
  assert.equal(r.daysUntil, 1);
  const h = nextRestDay("2026-02-13", DAYS_2026); // 周五，2/14 调休上班，2/15 起放假
  assert.equal(h.date, "2026-02-15");
  assert.equal(h.daysUntil, 2);
});

test("用户事件排序：重复/一次性/已过沉底", () => {
  const events = [
    { id: "a", name: "生日", date: "2000-01-10", emoji: "🎂", repeat: "yearly" },
    { id: "b", name: "考试", date: "2026-12-28", emoji: "📚", repeat: "once" },
    { id: "c", name: "已过的事", date: "2026-12-20", emoji: "📌", repeat: "once" },
    { id: "d", name: "纪念日", date: "2020-12-25", emoji: "💛", repeat: "yearly" },
  ];
  const sorted = sortEvents(events, "2026-12-25");
  assert.deepEqual(sorted.map((x) => x.event.id), ["d", "b", "a", "c"]);
  assert.equal(sorted[0].daysUntil, 0);
  assert.equal(sorted[0].years, 6);
  assert.equal(sorted[2].date, "2027-01-10"); // 跨年
  assert.equal(sorted[2].years, 27);
  assert.equal(sorted[3].passed, true);
  assert.equal(sorted[3].daysUntil, -5);
});

test("每年重复：2 月 29 日平年取 2 月 28 日", () => {
  const e = { id: "x", name: "闰日生日", date: "2000-02-29", emoji: "🎂", repeat: "yearly" };
  assert.equal(eventOccurrence(e, "2026-01-01").date, "2026-02-28");
  assert.equal(eventOccurrence(e, "2028-01-01").date, "2028-02-29");
});

test("发薪日：正常月、月末无此日、跨年、未设置", () => {
  assert.deepEqual(nextPayday("2026-12-25", 10), { date: "2027-01-10", daysUntil: 16, dayOfMonth: 10 });
  assert.equal(nextPayday("2026-12-10", 10).daysUntil, 0); // 今天发薪
  assert.equal(nextPayday("2026-02-01", 31).date, "2026-02-28"); // 2 月取月末
  assert.equal(nextPayday("2024-02-01", 31).date, "2024-02-29");
  assert.equal(nextPayday("2026-04-01", 31).date, "2026-04-30");
  assert.equal(nextPayday("2026-12-25", null), null);
  assert.equal(nextPayday("2026-12-25", 0), null);
});

test("月历网格：周一起始、补位、行数", () => {
  const dec = monthGrid(2026, 12); // 2026-12-01 周二
  assert.equal(dec[0][0].date, "2026-11-30");
  assert.equal(dec[0][0].inMonth, false);
  assert.equal(dec[0][1].date, "2026-12-01");
  assert.ok(dec.flat().some((c) => c.date === "2026-12-31" && c.inMonth));
  for (const row of dec) assert.equal(row.length, 7);
  const feb = monthGrid(2026, 2); // 2026-02-01 周日，28 天 → 5 行
  assert.equal(feb.length, 5);
  assert.equal(feb[0][6].date, "2026-02-01");
});
