// TickerTape 纯函数单测：先跑 node tests/build.cjs，再 node --test tests/model.test.cjs
const assert = require("node:assert/strict");
const test = require("node:test");
const { inferSecid, marketOfSecid, dedupeSecids } = require("./build/config.js");
const {
  parseUlist, directionOf, arrowOf, toneOf, fmtPrice, fmtPct, fmtChange,
  marketState, overallState, usEtOffsetMin, shouldThrottle, mergeQuotes, degradedSnapshot,
} = require("./build/model.js");

/* ---- secid 推断 ---- */
test("6 位代码按首位推断沪深", () => {
  assert.equal(inferSecid("600519"), "1.600519");
  assert.equal(inferSecid("688981"), "1.688981");
  assert.equal(inferSecid("900901"), "1.900901");
  assert.equal(inferSecid("510300"), "1.510300");
  assert.equal(inferSecid("000001"), "0.000001"); // 平安银行；上证指数用 1.000001
  assert.equal(inferSecid("300750"), "0.300750");
  assert.equal(inferSecid("159915"), "0.159915");
});

test("港股补零、美股字母、完整 secid 透传", () => {
  assert.equal(inferSecid("700"), "116.00700");
  assert.equal(inferSecid("00700"), "116.00700");
  assert.equal(inferSecid("aapl"), "105.AAPL");
  assert.equal(inferSecid("1.000001"), "1.000001");
  assert.equal(inferSecid("116.00700"), "116.00700");
  assert.equal(inferSecid("119.USDCNY"), "119.USDCNY"); // 外汇透传
});

test("市场覆盖与非法输入", () => {
  assert.equal(inferSecid("BRK", "nyse"), "106.BRK");
  assert.equal(inferSecid("700", "hk"), "116.00700");
  assert.equal(inferSecid(""), null);
  assert.equal(inferSecid("  "), null);
  assert.equal(inferSecid("茅台"), null);
  assert.equal(inferSecid("6005199"), null); // 7 位数字不认
  assert.equal(marketOfSecid("105.AAPL"), "nasdaq");
  assert.equal(marketOfSecid("119.USDCNY"), "other");
  assert.deepEqual(
    dedupeSecids([{ secid: "1.000001" }, { secid: "1.000001" }, { secid: "0.399001" }]),
    ["1.000001", "0.399001"],
  );
});

/* ---- 解析（fixture 按东财 ulist.np fltt=2 形状） ---- */
const FIXTURE = {
  rc: 0,
  data: {
    total: 4,
    diff: [
      { f2: 3412.56, f3: 0.87, f4: 29.41, f12: "000001", f13: 1, f14: "上证指数" },
      { f2: "1688.00", f3: "-1.25", f4: "-21.35", f12: "600519", f13: 1, f14: "贵州茅台" },
      { f2: "-", f3: "-", f4: "-", f12: "00700", f13: 116, f14: "腾讯控股" }, // 停牌
      { f12: "AAPL", f13: 105 }, // 缺名称与价格
      { f2: 1, f3: 1 }, // 缺代码/市场，跳过
      null,
      "junk",
    ],
  },
};

test("parseUlist 解析与字段容错", () => {
  const qs = parseUlist(FIXTURE, 1000);
  assert.equal(qs.length, 4);
  assert.deepEqual(qs[0], { secid: "1.000001", code: "000001", name: "上证指数", price: 3412.56, pct: 0.87, change: 29.41, at: 1000 });
  assert.equal(qs[1].price, 1688); // 字符串数字
  assert.equal(qs[1].pct, -1.25);
  assert.equal(qs[2].price, null); // "-" 停牌
  assert.equal(qs[3].name, "");
  assert.equal(qs[3].secid, "105.AAPL");
});

test("parseUlist 坏数据不抛异常", () => {
  assert.deepEqual(parseUlist(null, 0), []);
  assert.deepEqual(parseUlist({}, 0), []);
  assert.deepEqual(parseUlist({ data: { diff: "x" } }, 0), []);
  assert.deepEqual(parseUlist({ data: null }, 0), []);
});

/* ---- 方向 / 箭头 / 配色 / 格式化 ---- */
test("方向、箭头、红涨绿跌可切", () => {
  assert.equal(directionOf(0.5), "up");
  assert.equal(directionOf(-0.5), "down");
  assert.equal(directionOf(0), "flat");
  assert.equal(directionOf(null), "none");
  assert.equal(arrowOf("up"), "▲");
  assert.equal(arrowOf("down"), "▼");
  assert.equal(toneOf("up", "cn"), "red");
  assert.equal(toneOf("down", "cn"), "green");
  assert.equal(toneOf("up", "intl"), "green");
  assert.equal(toneOf("down", "intl"), "red");
  assert.equal(toneOf("flat", "cn"), "flat");
});

test("格式化", () => {
  assert.equal(fmtPrice(3412.56), "3,412.6");
  assert.equal(fmtPrice(1688), "1,688.0");
  assert.equal(fmtPrice(385.2), "385.20");
  assert.equal(fmtPrice(7.1234), "7.123");
  assert.equal(fmtPrice(null), "--");
  assert.equal(fmtPct(0.87), "+0.87%");
  assert.equal(fmtPct(-1.25), "-1.25%");
  assert.equal(fmtPct(0), "0.00%");
  assert.equal(fmtPct(null), "--");
  assert.equal(fmtChange(29.41), "+29.41");
  assert.equal(fmtChange(-3.2), "-3.20");
});

/* ---- 交易状态 ---- */
// 2026-12-25 是周四（圣诞节，A股实际休市，但不含节假日历，按工作日算）
const cst = (d, h, m) => Date.UTC(2026, 11, d, h - 8, m); // 上海时间转 UTC

test("A股交易状态", () => {
  assert.equal(marketState("sh", cst(24, 10, 0)), "open");   // 周三上午
  assert.equal(marketState("sh", cst(24, 12, 0)), "lunch");  // 午休
  assert.equal(marketState("sh", cst(24, 9, 0)), "pre");     // 盘前
  assert.equal(marketState("sh", cst(24, 15, 30)), "closed");
  assert.equal(marketState("sh", cst(27, 10, 0)), "closed"); // 周六
  assert.equal(marketState("hk", cst(24, 15, 30)), "open");  // 港股到 16:00
  assert.equal(marketState("hk", cst(24, 12, 30)), "lunch");
  assert.equal(marketState("other", cst(24, 10, 0)), "unknown");
});

test("美股夏令时与交易状态", () => {
  // 2026 年夏令时 3/8–11/1
  assert.equal(usEtOffsetMin(Date.UTC(2026, 0, 15)), -300);
  assert.equal(usEtOffsetMin(Date.UTC(2026, 6, 15)), -240);
  // 夏令时周三 14:00 UTC = 10:00 ET，交易中
  assert.equal(marketState("nasdaq", Date.UTC(2026, 6, 15, 14, 0)), "open");
  // 冬令时周三 14:00 UTC = 9:00 ET，盘前
  assert.equal(marketState("nasdaq", Date.UTC(2026, 0, 14, 14, 0)), "pre");
  // 冬令时 15:00 UTC = 10:00 ET，交易中
  assert.equal(marketState("nyse", Date.UTC(2026, 0, 14, 15, 0)), "open");
});

test("总体状态：任一交易中优先", () => {
  const watch = [{ secid: "1.600519" }, { secid: "105.AAPL" }];
  // 上海周三 22:00 = 美东周三 9:00 EST 盘前，A股已收盘 → pre
  assert.equal(overallState(watch, cst(24, 22, 0)), "pre");
  // 上海周三 23:00 = 美东 10:00 交易中
  assert.equal(overallState(watch, cst(24, 23, 0)), "open");
  assert.equal(overallState([{ secid: "119.USDCNY" }], cst(24, 10, 0)), "unknown");
});

/* ---- 节流与合并降级 ---- */
test("60 秒节流", () => {
  assert.equal(shouldThrottle(null, 100000), false);
  assert.equal(shouldThrottle(100000, 130000), true);
  assert.equal(shouldThrottle(100000, 160000), false);
  assert.equal(shouldThrottle(100000, 130000, true), false); // force 不节流
});

test("合并：新覆盖旧、缺失保留旧；失败降级打离线标记", () => {
  const prev = {
    fetchedAt: 1000, offline: false,
    quotes: {
      "1.000001": { secid: "1.000001", code: "000001", name: "上证指数", price: 3400, pct: 0.5, change: 17, at: 1000 },
      "116.00700": { secid: "116.00700", code: "00700", name: "腾讯控股", price: 380, pct: 1, change: 3.8, at: 1000 },
    },
  };
  const fresh = [{ secid: "1.000001", code: "000001", name: "上证指数", price: 3412.56, pct: 0.87, change: 29.41, at: 2000 }];
  const merged = mergeQuotes(prev, fresh, 2000);
  assert.equal(merged.quotes["1.000001"].price, 3412.56);
  assert.equal(merged.quotes["116.00700"].price, 380); // 接口没返回，保留旧值
  assert.equal(merged.offline, false);
  assert.equal(prev.quotes["1.000001"].price, 3400); // 不改入参

  const degraded = degradedSnapshot(prev, 3000, "timeout");
  assert.equal(degraded.offline, true);
  assert.equal(degraded.quotes["1.000001"].price, 3400);
  assert.equal(degradedSnapshot(null, 3000, "x").offline, true);
});
