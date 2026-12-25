// TickerTape 同步/降级单测（fetch 用桩，不联网）
const assert = require("node:assert/strict");
const test = require("node:test");
const { syncQuotes, sanitizePrefs, makeDemoSnapshot } = require("./build/store.js");
const { buildUrl } = require("./build/api.js");

const PREFS = {
  watch: [{ secid: "1.600519" }, { secid: "116.00700" }],
  colorMode: "cn", displayMode: "auto", lang: "auto",
};
const OK_JSON = {
  data: {
    diff: [
      { f2: 1688, f3: -1.25, f4: -21.35, f12: "600519", f13: 1, f14: "贵州茅台" },
      { f2: 3412.56, f3: 0.87, f4: 29.41, f12: "000001", f13: 1, f14: "上证指数" },
    ],
  },
};
const okFetch = async () => ({ ok: true, status: 200, json: async () => OK_JSON });

test("buildUrl 批量 secids", () => {
  const u = buildUrl(["1.000001", "0.399001"]);
  assert.ok(u.startsWith("https://push2.eastmoney.com/api/qt/ulist.np/get?fltt=2"));
  assert.ok(u.includes("secids=1.000001,0.399001"));
});

test("同步成功：自选+指数合并请求，缺失标的保留旧值", async () => {
  const prev = {
    fetchedAt: 0, offline: false,
    quotes: { "116.00700": { secid: "116.00700", code: "00700", name: "腾讯控股", price: 380, pct: 1, change: 3.8, at: 0 } },
  };
  let seenUrl = "";
  const fetchFn = async (url) => { seenUrl = url; return okFetch(); };
  const res = await syncQuotes(fetchFn, PREFS, prev, 100000);
  assert.equal(res.ok, true);
  assert.equal(res.count, 2);
  assert.ok(seenUrl.includes("1.600519") && seenUrl.includes("0.399006")); // 自选+指数条
  assert.equal(res.snapshot.quotes["116.00700"].price, 380); // 没返回的保留
  assert.equal(res.snapshot.offline, false);
});

test("60 秒节流不发请求，force 可绕过", async () => {
  const prev = { fetchedAt: 100000, offline: false, quotes: {} };
  let calls = 0;
  const fetchFn = async () => { calls++; return okFetch(); };
  const r1 = await syncQuotes(fetchFn, PREFS, prev, 130000);
  assert.equal(r1.throttled, true);
  assert.equal(calls, 0);
  const r2 = await syncQuotes(fetchFn, PREFS, prev, 130000, true);
  assert.equal(r2.throttled, false);
  assert.equal(calls, 1);
});

test("网络失败降级：沿用旧快照打离线标记，不抛异常", async () => {
  const prev = {
    fetchedAt: 0, offline: false,
    quotes: { "1.600519": { secid: "1.600519", code: "600519", name: "贵州茅台", price: 1700, pct: 0.5, change: 8.5, at: 0 } },
  };
  const fail = async () => { throw new Error("network down"); };
  const res = await syncQuotes(fail, PREFS, prev, 100000);
  assert.equal(res.ok, false);
  assert.equal(res.snapshot.offline, true);
  assert.equal(res.snapshot.quotes["1.600519"].price, 1700);

  const http500 = async () => ({ ok: false, status: 500, json: async () => ({}) });
  const res2 = await syncQuotes(http500, PREFS, null, 100000);
  assert.equal(res2.ok, false);
  assert.deepEqual(res2.snapshot.quotes, {});
});

test("prefs 清洗与示意快照", () => {
  assert.equal(sanitizePrefs(null).watch.length, 4);
  assert.equal(sanitizePrefs({ watch: [{ secid: "bad" }, { secid: "1.600519" }], colorMode: "x" }).watch.length, 1);
  assert.equal(sanitizePrefs({ colorMode: "intl" }).colorMode, "intl");
  const demo = makeDemoSnapshot(123);
  assert.equal(demo.quotes["1.600519"].name, "贵州茅台");
  assert.equal(demo.offline, false);
});
