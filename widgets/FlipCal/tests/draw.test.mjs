// FlipCal 绘制层桩测：三尺寸 × 双皮肤 × 四语言不崩，关键文案确实画出；离线降级文案。
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildViewModel, drawFlipCal, makeDemoInput, REF_SIZE, holidayLine, makeupLine,
} from "./build/flipcal.mjs";

function stubCtx() {
  const texts = [];
  return {
    texts,
    fillStyle: "", strokeStyle: "", lineWidth: 1, lineCap: "", lineJoin: "",
    font: "", textAlign: "", textBaseline: "", globalAlpha: 1,
    save() {}, restore() {}, beginPath() {}, closePath() {},
    moveTo() {}, lineTo() {}, arc() {}, arcTo() {}, rect() {},
    fill() {}, stroke() {}, fillRect() {}, clip() {},
    fillText(t) { texts.push(String(t)); },
    measureText(t) { return { width: String(t).length * 7 }; },
    setLineDash() {},
  };
}

test("三尺寸 × 双皮肤 × 四语言绘制不崩且画出关键文案", () => {
  for (const lang of ["zh-Hans", "zh-Hant", "en", "ja"]) {
    const input = makeDemoInput(lang);
    const vm = buildViewModel(input);
    for (const family of ["small", "medium", "large"]) {
      for (const scheme of ["dark", "light"]) {
        const ctx = stubCtx();
        drawFlipCal(ctx, REF_SIZE[family], vm, scheme, family, input.holidayDays);
        assert.ok(ctx.texts.length > 3, `${lang}/${family}/${scheme}`);
        assert.ok(ctx.texts.includes("25"), `${lang}/${family}/${scheme} 应画出大号日数字`);
      }
    }
  }
});

test("示意数据模型：元旦倒计时/调休警告/农历", () => {
  const vm = buildViewModel(makeDemoInput("zh-Hans"));
  assert.equal(vm.today, "2026-12-25");
  assert.equal(vm.lunar.shortText, "冬月十七");
  assert.equal(holidayLine(vm), "元旦 · 还有 7 天");
  assert.equal(makeupLine(vm), "1 月 4 日（周一）调休上班");
  assert.equal(vm.nearestEvent.event.name, "妈妈生日");
  assert.equal(vm.paydayInfo.date, "2027-01-10");
});

test("离线降级：无节假日数据时显示离线文案、事件照常", () => {
  const vm = buildViewModel({
    today: "2026-12-25",
    holidayDays: [],
    events: [{ id: "a", name: "生日", date: "2000-01-10", emoji: "🎂", repeat: "yearly" }],
    payday: 10,
    lang: "zh-Hans",
    offline: true,
  });
  assert.equal(vm.holiday, null);
  assert.equal(holidayLine(vm), "节假日数据离线");
  assert.equal(vm.rest.date, "2026-12-26"); // 周末推定
  const ctx = stubCtx();
  drawFlipCal(ctx, REF_SIZE.large, vm, "dark", "large", []);
  assert.ok(ctx.texts.some((t) => t.includes("离线")));
  assert.ok(ctx.texts.includes("25"));
});

test("假期进行中与调休当天文案", () => {
  const vm = buildViewModel({
    today: "2026-02-17",
    holidayDays: [
      { name: "春节", date: "2026-02-15", isOffDay: true },
      { name: "春节", date: "2026-02-16", isOffDay: true },
      { name: "春节", date: "2026-02-17", isOffDay: true },
      { name: "春节", date: "2026-02-18", isOffDay: true },
    ],
    events: [],
    payday: null,
    lang: "zh-Hans",
    offline: false,
  });
  assert.equal(holidayLine(vm), "春节 · 假期中 · 还剩 2 天");
  const makeupVm = buildViewModel({
    today: "2026-02-14",
    holidayDays: [{ name: "春节", date: "2026-02-14", isOffDay: false }],
    events: [],
    payday: null,
    lang: "zh-Hans",
    offline: false,
  });
  assert.equal(makeupLine(makeupVm), "今天调休上班");
});
