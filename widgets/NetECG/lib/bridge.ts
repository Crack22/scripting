// NetECG · Loon 本地桥接（HttpServer on 127.0.0.1）
//
// Loon 插件/脚本（loon/netecg-bridge.js）定时把 Loon 的模式/策略/节点 POST 过来：
//   POST /netecg/loon   ← { runningModel, finalPolicy, groups:[{name,selected}], version }
//   返回 { ok, running, speed:{down,up,...}, samples:[...] }，Loon 脚本可据此发高速提醒。
// 另提供 GET /netecg/ping 与 GET /netecg/speed 方便调试。
// 注意：服务只在 NetECG 主脚本页面打开期间存在（HttpServer 生命周期跟随脚本）。

import { APP_NAME, VERSION, type LoonInfo, type Prefs, type Snapshot } from "./types"

export const LOON_ONLINE_MS = 45_000

/** 规整 Loon 上报内容 */
export function normalizeLoonReport(input: any, now = Date.now()): LoonInfo | null {
  if (!input || typeof input !== "object") return null
  const info: LoonInfo = { at: now }
  const rm = Number(input.runningModel)
  if (rm === 0 || rm === 1 || rm === 2) info.runningModel = rm
  if (typeof input.finalPolicy === "string" && input.finalPolicy) info.finalPolicy = input.finalPolicy.slice(0, 80)
  if (typeof input.globalProxy === "boolean") info.globalProxy = input.globalProxy
  if (typeof input.version === "string" && input.version) info.version = input.version.slice(0, 100)
  const groups: Array<{ name: string; selected: string }> = []
  if (Array.isArray(input.groups)) {
    for (const g of input.groups.slice(0, 16)) {
      if (!g || typeof g !== "object") continue
      const name = typeof g.name === "string" ? g.name.slice(0, 60) : ""
      const selected = typeof g.selected === "string" ? g.selected.slice(0, 80) : ""
      if (name) groups.push({ name, selected })
    }
  }
  if (groups.length > 0) info.groups = groups
  if (info.runningModel === undefined && !info.finalPolicy && !info.version && !info.groups) {
    // 只有时间戳的空上报也算有效（说明 Loon 脚本能连上桥接）
    return info
  }
  return info
}

/** 从上报里挑一个「最像主策略」的组 */
export function pickLoonPolicy(loon: LoonInfo | null): { group: string; selected: string } {
  if (!loon || !Array.isArray(loon.groups)) return { group: "", selected: "" }
  const preferred = ["节点", "选择", "代理", "Proxy", "proxy", "节点选择", "策略"]
  let best = loon.groups.find((g) => g.selected && preferred.some((k) => g.name.indexOf(k) >= 0))
  if (!best) best = loon.groups.find((g) => g.selected)
  if (!best) best = loon.groups[0]
  if (!best) return { group: "", selected: "" }
  return { group: best.name || "", selected: best.selected || "" }
}

export function isLoonOnline(loon: LoonInfo | null | undefined, now = Date.now()): boolean {
  return !!(loon && typeof loon.at === "number" && now - loon.at >= -5000 && now - loon.at < LOON_ONLINE_MS)
}

export interface LoonDisplay {
  online: boolean
  mode: string
  group: string
  selected: string
  title: string
  detail: string
  ageMs: number
}

/** 给主页面/组件用的 Loon 摘要文案 */
export function loonDisplay(loon: LoonInfo | null | undefined, now = Date.now()): LoonDisplay {
  const online = isLoonOnline(loon, now)
  const modeMap: Record<number, string> = { 0: "全局直连", 1: "分流", 2: "全局代理" }
  const mode = loon && loon.runningModel !== undefined ? modeMap[loon.runningModel] || "" : ""
  const pol = pickLoonPolicy(loon || null)
  const selected = pol.selected || (loon && loon.finalPolicy) || ""
  const group = pol.group
  const ageMs = loon && typeof loon.at === "number" ? Math.max(0, now - loon.at) : Infinity
  if (!loon) {
    return { online: false, mode: "", group: "", selected: "", title: "Loon 未上报", detail: "在 Loon 里安装 NetECG 桥接插件并启用", ageMs }
  }
  if (!online) {
    return { online: false, mode, group, selected, title: "Loon 离线", detail: "上次上报 " + Math.round(ageMs / 1000) + " 秒前（Loon 需保持运行）", ageMs }
  }
  const parts = ["Loon 在线"]
  if (mode) parts.push(mode)
  const tail = selected ? `${group ? group + " · " : ""}${selected}` : (loon.finalPolicy || "")
  return {
    online: true,
    mode,
    group,
    selected,
    title: parts.join(" · "),
    detail: tail || (loon.version || "已连接本地桥接"),
    ageMs,
  }
}

export function bridgeBaseUrl(port: number): string {
  return `http://127.0.0.1:${port}`
}

export interface BridgeHandlers {
  getSnapshot: () => Snapshot | null
  getPrefs: () => Prefs
  onLoon: (info: LoonInfo) => void
}

export interface BridgeHandle {
  ok: boolean
  port: number
  error?: string
  stop: () => void
}

function readBody(req: any): string {
  try {
    const b = req && req.body
    if (!b) return ""
    if (typeof b === "string") return b
    if (typeof b.toRawString === "function") return b.toRawString("utf-8") || ""
    const D = (globalThis as any).Data
    if (D && typeof D.toRawString === "function") return D.toRawString.call(b, "utf-8") || ""
  } catch {}
  return ""
}

function queryObject(req: any): Record<string, string> {
  const out: Record<string, string> = {}
  try {
    const qp = req && req.queryParams
    if (Array.isArray(qp)) {
      for (const kv of qp) if (kv && kv.key != null) out[String(kv.key)] = String(kv.value ?? "")
    }
  } catch {}
  return out
}

function speedPayload(snap: Snapshot | null, prefs: Prefs): any {
  const down = snap ? snap.down : 0
  const up = snap ? snap.up : 0
  return {
    ok: true,
    speed: {
      down,
      up,
      downPeak: snap ? snap.downPeak : 0,
      upPeak: snap ? snap.upPeak : 0,
      totalDown: snap ? snap.totalDown : 0,
      totalUp: snap ? snap.totalUp : 0,
    },
    app: APP_NAME,
    v: VERSION,
    ts: Date.now(),
    running: !!(snap && snap.running),
    source: snap ? snap.source : (prefs.demo ? "demo" : "live"),
    link: snap ? snap.link : "none",
    iface: snap ? snap.ifaceLabel : "",
    down: snap ? snap.down : 0,
    up: snap ? snap.up : 0,
    downPeak: snap ? snap.downPeak : 0,
    upPeak: snap ? snap.upPeak : 0,
    totalDown: snap ? snap.totalDown : 0,
    totalUp: snap ? snap.totalUp : 0,
    intervalMs: snap ? snap.intervalMs : prefs.intervalMs,
    samples: snap ? (snap.samples || []).slice(-12).map((s) => ({ t: s.t, d: s.d, u: s.u })) : [],
  }
}

function jsonResponse(obj: any, status = 200): any {
  const HR = (globalThis as any).HttpResponse
  const HB = (globalThis as any).HttpResponseBody
  const D = (globalThis as any).Data
  const text = JSON.stringify(obj)
  try {
    if (HR && typeof HR.raw === "function" && D && typeof D.fromRawString === "function") {
      const data = D.fromRawString(text, "utf-8")
      const phrase = status === 200 ? "OK" : status === 400 ? "Bad Request" : status === 404 ? "Not Found" : "Error"
      return HR.raw(status, phrase, { headers: { "Content-Type": "application/json; charset=utf-8" }, body: data })
    }
    if (status === 200 && HR && HB) return HR.ok(HB.text(text))
    if (status === 400 && HR && HB) return HR.badRequest(HB.text(text))
    if (status === 404 && HR && HB) return HR.notFound(HB.text(text))
  } catch {}
  return { status, body: text }
}

export function startBridge(handlers: BridgeHandlers): BridgeHandle {
  const prefs = handlers.getPrefs()
  const port = prefs.port
  const HS = (globalThis as any).HttpServer
  if (!HS) return { ok: false, port, error: "当前环境不支持 HttpServer", stop: () => {} }
  let server: any
  try {
    server = new HS()
  } catch (e: any) {
    return { ok: false, port, error: "HttpServer 创建失败：" + (e && e.message ? e.message : String(e)), stop: () => {} }
  }
  const reg = (path: string, fn: (req: any) => Promise<any>): void => {
    if (typeof server.registerAsyncHandler === "function") server.registerAsyncHandler(path, fn)
    else if (typeof server.registerHandler === "function") server.registerHandler(path, (req: any) => fn(req) as any)
  }

  reg("/netecg/ping", async () => jsonResponse({ ok: true, app: APP_NAME, v: VERSION, ts: Date.now() }))

  reg("/netecg/loon", async (req: any) => {
    const now = Date.now()
    let payload: any = null
    const body = readBody(req)
    if (body) {
      try { payload = JSON.parse(body) } catch {}
    }
    if (!payload) payload = queryObject(req)
    // query 里值都是字符串，做一点类型修正
    if (payload && typeof payload === "object") {
      if (typeof (payload as any).runningModel === "string") {
        const n = Number((payload as any).runningModel)
        if (Number.isFinite(n)) (payload as any).runningModel = n
      }
      if (!(payload as any).groups && typeof (payload as any).groups === "string") {
        try { (payload as any).groups = JSON.parse((payload as any).groups) } catch {}
      }
    }
    const info = normalizeLoonReport(payload, now)
    if (!info) return jsonResponse({ ok: false, error: "invalid payload" }, 400)
    try { handlers.onLoon(info) } catch {}
    const snap = handlers.getSnapshot()
    return jsonResponse(speedPayload(snap, prefs))
  })

  reg("/netecg/speed", async () => jsonResponse(speedPayload(handlers.getSnapshot(), handlers.getPrefs())))

  try {
    if (typeof server.setNotFoundHandler === "function") {
      server.setNotFoundHandler(async (req: any) => jsonResponse({ ok: false, error: "not found", path: req && req.path }, 404))
    }
  } catch {}

  let err: any = null
  try {
    err = server.start({ port, forceIPv4: true })
  } catch (e: any) {
    err = e && e.message ? e.message : String(e)
  }
  if (err) {
    try { server.stop() } catch {}
    return { ok: false, port, error: String(err), stop: () => {} }
  }
  let stopped = false
  return {
    ok: true,
    port: typeof server.port === "number" && server.port > 0 ? server.port : port,
    stop: () => {
      if (stopped) return
      stopped = true
      try { server.stop() } catch {}
    },
  }
}
