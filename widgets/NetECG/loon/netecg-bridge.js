// NetECG · Loon 桥接脚本（cron "*/15 * * * * *" / network-changed）
//
// 作用：每 15 秒把 Loon 的「运行模式 / 策略组 / 选中节点」上报给 Scripting 的 NetECG 本地桥接，
// 并把 NetECG 页面当前测得的上下行速度带回来；当速度超过阈值时发一条通知。
//
// 依赖：Scripting 的 NetECG 主页面正在运行（本地桥接 127.0.0.1:port 在线）。
// 参数（来自 Loon 插件 [Argument] 对象）：
//   port        硬件端口，默认 18960
//   threshold   高速提醒阈值（KB/s，上下行合计），0 = 不提醒
//   script_name Scripting 里 NetECG 脚本的名字（通知点击跳转用），默认 "NetECG"

(function () {
  // $argument 支持三种写法：
  //   对象             { port: 18960, threshold: 0, script_name: "NetECG" }（新语法插件对象参数）
  //   字符串 query     "port=18960&threshold=0&script_name=NetECG"（旧语法 argument="..."）
  //   JSON 字符串      '{"port":18960,...}'
  function parseArgs(raw) {
    if (raw && typeof raw === "object") return raw;
    var out = {};
    if (typeof raw !== "string") return out;
    var s = raw.trim();
    if (!s) return out;
    if (s.charAt(0) === "{") {
      try {
        var obj = JSON.parse(s);
        if (obj && typeof obj === "object") return obj;
      } catch (e) {}
    }
    var parts = s.split(/[&;,\n]/);
    for (var i = 0; i < parts.length; i++) {
      var kv = parts[i];
      var p = kv.indexOf("=");
      if (p <= 0) continue;
      var k = kv.slice(0, p).trim();
      var v = kv.slice(p + 1).trim();
      if (v.length >= 2 && ((v.charAt(0) === '"' && v.charAt(v.length - 1) === '"') || (v.charAt(0) === "'" && v.charAt(v.length - 1) === "'"))) {
        v = v.slice(1, -1);
      }
      out[k] = v;
    }
    return out;
  }
  // 未替换的 {port} 这类占位符按「没填」处理
  function clean(v) {
    var s = (v === undefined || v === null) ? "" : String(v).trim();
    if (!s || (s.charAt(0) === "{" && s.charAt(s.length - 1) === "}")) return "";
    return s;
  }
  var arg = parseArgs(typeof $argument !== "undefined" ? $argument : null);
  var port = parseInt(clean(arg.port), 10);
  if (!(port >= 1024 && port <= 65535)) port = 18960;
  var threshold = parseFloat(clean(arg.threshold));
  if (!(threshold > 0)) threshold = 0;
  var scriptName = clean(arg.script_name) || "NetECG";
  var base = "http://127.0.0.1:" + port;

  function pad2(n) { return n < 10 ? "0" + n : "" + n; }
  function trim(x, d) {
    var s = Number(x).toFixed(d);
    if (s.indexOf(".") >= 0) s = s.replace(/\.?0+$/, "");
    return s;
  }
  function fmtSpeed(v) {
    v = Number(v) || 0;
    if (v < 1024) return Math.round(v) + " B/s";
    if (v < 1048576) return trim(v / 1024, v / 1024 < 10 ? 1 : 0) + " KB/s";
    if (v < 1073741824) return trim(v / 1048576, v / 1048576 < 10 ? 2 : 1) + " MB/s";
    return trim(v / 1073741824, 2) + " GB/s";
  }
  function fmtBytes(v) {
    v = Number(v) || 0;
    if (v < 1024) return Math.round(v) + " B";
    if (v < 1048576) return trim(v / 1024, v / 1024 < 10 ? 1 : 0) + " KB";
    if (v < 1073741824) return trim(v / 1048576, v / 1048576 < 10 ? 2 : 1) + " MB";
    return trim(v / 1073741824, 2) + " GB";
  }
  function modeText(rm) {
    if (rm === 0) return "全局直连";
    if (rm === 1) return "分流";
    if (rm === 2) return "全局代理";
    return "";
  }

  function finished() {}
  var doneOnce = false;
  function done() {
    if (doneOnce) return;
    doneOnce = true;
    try { $done(); } catch (e) {}
  }

  // —— 组装上报内容 ——
  var payload = {
    loon: true,
    at: Date.now(),
    version: (typeof $loon === "string" ? $loon : "")
  };
  try {
    var cfgRaw = "";
    if (typeof $config !== "undefined" && $config && typeof $config.getConfig === "function") {
      cfgRaw = $config.getConfig() || "";
    }
    if (cfgRaw) {
      var cfg = JSON.parse(cfgRaw);
      if (typeof cfg.running_model === "number") payload.runningModel = cfg.running_model;
      if (cfg.final) payload.finalPolicy = String(cfg.final);
      if (typeof cfg.global_proxy === "boolean") payload.globalProxy = cfg.global_proxy;
      var rawGroups = cfg.all_policy_groups || cfg.policy_groups || [];
      var groups = [];
      if (rawGroups && typeof rawGroups.length === "number") {
        for (var i = 0; i < rawGroups.length && groups.length < 10; i++) {
          var item = rawGroups[i];
          var name = "";
          if (typeof item === "string") name = item;
          else if (item && typeof item === "object") name = item.name || item.group || item.policy || "";
          if (!name) continue;
          var selected = "";
          try {
            if ($config && typeof $config.getSelectedPolicy === "function") {
              selected = $config.getSelectedPolicy(String(name)) || "";
            }
          } catch (eSel) {}
          groups.push({ name: String(name), selected: String(selected) });
        }
      }
      if (groups.length > 0) payload.groups = groups;
    }
  } catch (eCfg) {}

  var url = base + "/netecg/loon";

  function handleResponse(error, response, data) {
    if (error) {
      // Scripting 的 NetECG 页面没打开 / 桥接没启动：静默失败（不打扰用户）
      done();
      return;
    }
    try {
      if (threshold > 0) {
        var res = JSON.parse(data || "{}");
        var sp = (res && res.speed) ? res.speed : res;
        var down = sp && sp.down ? Number(sp.down) : 0;
        var up = sp && sp.up ? Number(sp.up) : 0;
        if (!(down >= 0)) down = 0;
        if (!(up >= 0)) up = 0;
        var totalKB = (down + up) / 1024;
        if (totalKB >= threshold) {
          var last = 0;
          try { last = parseInt($persistentStore.read("netecg_last_notify") || "0", 10) || 0; } catch (eR) {}
          var nowMs = Date.now();
          if (nowMs - last > 30000) {
            try { $persistentStore.write(String(nowMs), "netecg_last_notify"); } catch (eW) {}
            var mt = modeText(payload.runningModel);
            var title = "NetECG · 网速超过 " + trim(threshold, 0) + " KB/s";
            var sub = "↓ " + fmtSpeed(down) + "   ↑ " + fmtSpeed(up);
            var body = "累计 " + fmtBytes((sp.totalDown || 0) + (sp.totalUp || 0)) +
              (mt ? " · Loon " + mt : "") +
              " · " + pad2(new Date(nowMs).getHours()) + ":" + pad2(new Date(nowMs).getMinutes());
            try {
              $notification.post(title, sub, body, {
                openUrl: "scripting://run_single/" + encodeURIComponent(scriptName)
              });
            } catch (eN) {}
          }
        }
      }
    } catch (eReply) {}
    done();
  }

  try {
    $httpClient.post({
      url: url,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      timeout: 2000
    }, handleResponse);
  } catch (ePost) {
    done();
  }
})();
