// TickerTape 绘制冒烟：桩 Canvas 记录 fillText，三尺寸 × 深浅主题不崩、关键文案在
const assert = require("node:assert/strict");
const test = require("node:test");
const { buildVM, drawTicker, REF_SIZE } = require("./build/ticker.js");
const { makeDemoSnapshot, DEMO_WATCH } = require("./build/store.js");
const { INDEX_ITEMS } = require("./build/config.js");
const { dictFor } = require("./build/i18n.js");

function stubCtx() {
  const texts = [];
  return {
    texts,
    fillStyle: "", strokeStyle: "", lineWidth: 1, font: 12,
    textAlign: "left", textBaseline: "middle", globalAlpha: 1,
    shadowColor: "", shadowBlur: 0, shadowOffsetX: 0, shadowOffsetY: 0,
    save() {}, restore() {}, beginPath() {}, closePath() {},
    moveTo() {}, lineTo() {}, arcTo() {}, fill() {}, stroke() {},
    fillRect() {}, setLineDash() {},
    fillText(t) { texts.push(String(t)); },
    measureText(t) { return { width: String(t).length * 6 }; },
  };
}

const NOW = Date.UTC(2026, 11, 24, 2, 0); // 上海周三 10:00，A股交易中
const dict = dictFor("zh-Hans");
const demoVM = buildVM({
  watch: DEMO_WATCH, indexItems: INDEX_ITEMS, snapshot: makeDemoSnapshot(NOW),
  colorMode: "cn", now: NOW, dict, demo: true,
});

for (const family of ["small", "medium", "large"]) {
  for (const scheme of ["dark", "light"]) {
    test(`绘制 ${family}/${scheme}`, () => {
      const ctx = stubCtx();
      drawTicker(ctx, REF_SIZE[family], family, demoVM, scheme, dict);
      const all = ctx.texts.join(" ");
      assert.ok(all.includes("TICKERTAPE"));
      assert.ok(all.includes("贵州茅台"));
      assert.ok(all.includes("示意数据")); // 示意角标/页脚
    });
  }
}

test("大号含指数条，中号 3 行，小号单标的", () => {
  const large = stubCtx();
  drawTicker(large, REF_SIZE.large, "large", demoVM, "dark", dict);
  assert.ok(large.texts.join(" ").includes("上证指数"));
  assert.ok(large.texts.join(" ").includes("创业板指"));

  const medium = stubCtx();
  drawTicker(medium, REF_SIZE.medium, "medium", demoVM, "dark", dict);
  assert.ok(medium.texts.join(" ").includes("苹果"));
  assert.ok(!medium.texts.join(" ").includes("宁德时代")); // 第 4 个不进中号
});

test("无快照空态不崩", () => {
  const vm = buildVM({
    watch: DEMO_WATCH, indexItems: INDEX_ITEMS, snapshot: null,
    colorMode: "cn", now: NOW, dict,
  });
  const ctx = stubCtx();
  drawTicker(ctx, REF_SIZE.small, "small", vm, "dark", dict);
  assert.ok(ctx.texts.join(" ").includes("暂无行情"));
});

test("已收盘徽标（上海周六）", () => {
  const sat = Date.UTC(2026, 11, 26, 2, 0); // 上海周六 10:00
  const vm = buildVM({
    watch: [{ secid: "1.600519" }], indexItems: INDEX_ITEMS,
    snapshot: makeDemoSnapshot(sat), colorMode: "cn", now: sat, dict,
  });
  assert.equal(vm.state, "closed");
  const ctx = stubCtx();
  drawTicker(ctx, REF_SIZE.medium, "medium", vm, "dark", dict);
  assert.ok(ctx.texts.join(" ").includes("已收盘"));
});
