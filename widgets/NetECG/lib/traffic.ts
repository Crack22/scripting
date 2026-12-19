// NetECG · 系统网卡流量计数器（getifaddrs）
//
// iOS 沙箱里读整机流量的公开办法：getifaddrs() → AF_LINK 的 ifa_data → struct if_data
// 里的 ifi_ibytes / ifi_obytes（接收/发送累计字节）。这是 32 位计数器，约 4GB 回绕一次。
// Scripting 没有把系统的 getifaddrs 直接暴露给 JS，所以我们用内置 Python（ctypes）读。
// 不需要 VPN、越狱或任何特殊权限；读的是整机所有 App 的流量。

declare const Python: { run(code: string, options?: any): Promise<{ output: string; exitCode: number }> } | undefined

/** 在 Scripting 的 Python 运行时里执行的采样代码（输出一行 JSON） */
export const PY_SAMPLE_CODE = `
import ctypes, json, platform

def netecg_sample():
    out = {"ok": False, "plat": platform.system(), "ifaces": {}, "names": []}
    libc = None
    last_err = None
    for path in (None, "/usr/lib/libSystem.B.dylib", "/usr/lib/libSystem.dylib", "libSystem.B.dylib"):
        try:
            libc = ctypes.CDLL(None, use_errno=True) if path is None else ctypes.CDLL(path, use_errno=True)
            if hasattr(libc, "getifaddrs"):
                break
            libc = None
        except Exception as e:
            last_err = str(e)
            libc = None
    if libc is None:
        out["err"] = "dlopen: " + str(last_err)
        return out
    class ifaddrs(ctypes.Structure):
        pass
    ifaddrs._fields_ = [
        ("ifa_next", ctypes.POINTER(ifaddrs)),
        ("ifa_name", ctypes.c_char_p),
        ("ifa_flags", ctypes.c_uint),
        ("ifa_addr", ctypes.c_void_p),
        ("ifa_netmask", ctypes.c_void_p),
        ("ifa_dstaddr", ctypes.c_void_p),
        ("ifa_data", ctypes.c_void_p),
    ]
    try:
        libc.getifaddrs.argtypes = [ctypes.POINTER(ctypes.POINTER(ifaddrs))]
        libc.getifaddrs.restype = ctypes.c_int
        libc.freeifaddrs.argtypes = [ctypes.POINTER(ifaddrs)]
        libc.freeifaddrs.restype = None
    except Exception as e:
        out["err"] = "bind: " + str(e)
        return out
    head = ctypes.POINTER(ifaddrs)()
    try:
        rc = libc.getifaddrs(ctypes.byref(head))
    except Exception as e:
        out["err"] = "getifaddrs: " + str(e)
        return out
    if rc != 0:
        try:
            errno = ctypes.get_errno()
        except Exception:
            errno = -1
        out["err"] = "getifaddrs rc=%d errno=%d" % (rc, errno)
        return out
    darwin = platform.system() == "Darwin"
    ifs = {}
    names = []
    n = 0
    try:
        cur = head
        while cur and n < 512:
            ia = cur.contents
            try:
                name = (ia.ifa_name or b"").decode("utf-8", "replace")
            except Exception:
                name = ""
            if name and name not in names:
                names.append(name)
            addr = ia.ifa_addr
            data = ia.ifa_data
            if name and addr and data:
                if darwin:
                    fam = ctypes.c_ubyte.from_address(addr + 1).value
                    is_link = fam == 18
                else:
                    fam = ctypes.c_uint16.from_address(addr).value
                    is_link = fam == 17
                if is_link:
                    if darwin:
                        rx = ctypes.c_uint32.from_address(data + 40).value
                        tx = ctypes.c_uint32.from_address(data + 44).value
                    else:
                        rx = ctypes.c_uint32.from_address(data + 8).value
                        tx = ctypes.c_uint32.from_address(data + 12).value
                    ifs[name] = [rx, tx]
            cur = ia.ifa_next
            n += 1
    except Exception as e:
        out["err"] = "scan: " + str(e)
    finally:
        try:
            libc.freeifaddrs(head)
        except Exception:
            pass
    out["ok"] = True
    out["ifaces"] = ifs
    out["names"] = names[:40]
    return out

print(json.dumps(netecg_sample(), separators=(",", ":")))
`

export interface RawCounters {
  ok: boolean
  ifaces: Record<string, [number, number]>
  names?: string[]
  err?: string
  plat?: string
}

/** 解析 Python 的输出（取最后一个 JSON 行） */
export function parseCounterOutput(output: string): RawCounters {
  const text = String(output || "").trim()
  if (!text) throw new Error("采样没有输出")
  const lines = text.split(/\r?\n/)
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i].trim()
    if (!line.startsWith("{")) continue
    let obj: any
    try {
      obj = JSON.parse(line)
    } catch {
      continue
    }
    if (!obj || typeof obj !== "object") continue
    const ifaces: Record<string, [number, number]> = {}
    if (obj.ifaces && typeof obj.ifaces === "object") {
      for (const k of Object.keys(obj.ifaces)) {
        const v = (obj.ifaces as any)[k]
        if (Array.isArray(v) && v.length >= 2) {
          const rx = Number(v[0])
          const tx = Number(v[1])
          if (Number.isFinite(rx) && Number.isFinite(tx)) ifaces[k] = [rx >>> 0, tx >>> 0]
        }
      }
    }
    const names = Array.isArray(obj.names) ? obj.names.map((x: any) => String(x)).slice(0, 40) : []
    return {
      ok: !!obj.ok,
      ifaces,
      names,
      err: typeof obj.err === "string" ? obj.err : undefined,
      plat: typeof obj.plat === "string" ? obj.plat : undefined,
    }
  }
  // Python 报错（traceback）时把末尾几行带出来，方便真机诊断
  const tail = lines.slice(-3).join(" / ").slice(0, 300)
  throw new Error("采样输出无法解析：" + tail)
}

/** 调一次 Python 采样。失败时抛出带原因的 Error */
export async function readCounters(): Promise<RawCounters> {
  const py: any = typeof Python !== "undefined" ? Python : (globalThis as any).Python
  if (!py || typeof py.run !== "function") {
    throw new Error("此环境没有 Python 运行时（实时采样只能在 Scripting 主 App 里运行）")
  }
  const r = await py.run(PY_SAMPLE_CODE)
  if (r && typeof r.exitCode === "number" && r.exitCode !== 0) {
    const tail = String(r.output || "").trim().split(/\r?\n/).slice(-2).join(" / ").slice(0, 240)
    throw new Error(`Python 退出码 ${r.exitCode}：${tail}`)
  }
  const parsed = parseCounterOutput(r ? r.output : "")
  if (!parsed.ok) throw new Error(parsed.err || "getifaddrs 失败")
  return parsed
}

/** 哪些网卡计入「整机流量」 */
export function classifyIface(name: string): "wifi" | "cellular" | "other" {
  if (/^pdp_ip\d+$/i.test(name)) return "cellular"
  if (/^(en\d+|wlan\d+|eth\d+|rmnet\d+)$/i.test(name)) return "wifi"
  return "other"
}

/** 根据偏好挑出要统计的网卡名 */
export function selectIfaces(ifaces: Record<string, [number, number]>, selection: string): string[] {
  const all = Object.keys(ifaces)
  switch (selection) {
    case "wifi":
      return all.filter((n) => classifyIface(n) === "wifi")
    case "cellular":
      return all.filter((n) => classifyIface(n) === "cellular")
    case "all":
      return all.filter((n) => !/^lo\d*$/i.test(n))
    case "auto":
    default:
      // 自动：实体网卡（en*/pdp_ip*/eth*/wlan*/rmnet*），排除 lo / utun / awdl / llw / anpi / ap / bridge
      return all.filter((n) => classifyIface(n) !== "other")
  }
}

/** 32 位计数器差值：处理 4GB 回绕；明显的「重置为 0」按 0 算 */
export function wrapDelta(prev: number, cur: number): number {
  if (!Number.isFinite(prev) || !Number.isFinite(cur)) return 0
  if (cur >= prev) return cur - prev
  const wrapped = cur + 4294967296 - prev
  // 正常回绕：跨过 4GB 后的小增量（<= 128MB，2 秒采样内不可能更多）；否则视为计数器被系统重置
  return wrapped <= 134217728 ? wrapped : 0
}

export interface RateInputFrame {
  at: number
  ifaces: Record<string, [number, number]>
}

export interface RateResult {
  ready: boolean
  down: number
  up: number
  deltaDown: number
  deltaUp: number
  link: "wifi" | "cellular" | "other" | "none"
  active: string[]
  used: string[]
  selected: string[]
}

/**
 * 用前后两帧计数器算速率。
 * prev 为 null（第一帧）时只建立基线：ready=false，速率为 0。
 */
export function computeRates(
  prev: RateInputFrame | null,
  cur: RateInputFrame,
  selection: string,
  now: number
): RateResult {
  const selected = selectIfaces(cur.ifaces, selection)
  if (!prev) {
    return { ready: false, down: 0, up: 0, deltaDown: 0, deltaUp: 0, link: "none", active: [], used: selected, selected }
  }
  const dt = (now - prev.at) / 1000
  if (!(dt > 0)) {
    return { ready: false, down: 0, up: 0, deltaDown: 0, deltaUp: 0, link: "none", active: [], used: selected, selected }
  }
  // 间隔过长（App 被系统挂起过）：把这一帧当新基线，避免把 5 分钟平均值当成网速
  if (dt > 60) {
    return { ready: false, down: 0, up: 0, deltaDown: 0, deltaUp: 0, link: "none", active: [], used: selected, selected }
  }
  let rx = 0
  let tx = 0
  let wifiRx = 0, wifiTx = 0, cellRx = 0, cellTx = 0
  const active: string[] = []
  for (const name of selected) {
    const a = prev.ifaces[name]
    const b = cur.ifaces[name]
    if (!a || !b) continue
    const drx = wrapDelta(a[0], b[0])
    const dtx = wrapDelta(a[1], b[1])
    rx += drx
    tx += dtx
    if (drx + dtx > 0) active.push(name)
    const kind = classifyIface(name)
    if (kind === "wifi") { wifiRx += drx; wifiTx += dtx }
    else if (kind === "cellular") { cellRx += drx; cellTx += dtx }
  }
  let link: "wifi" | "cellular" | "other" | "none" = "none"
  const cellTotal = cellRx + cellTx
  const wifiTotal = wifiRx + wifiTx
  if (cellTotal > 0 || wifiTotal > 0) {
    if (cellTotal > wifiTotal) link = "cellular"
    else if (wifiTotal > 0) link = "wifi"
  }
  return {
    ready: true,
    down: rx / dt,
    up: tx / dt,
    deltaDown: rx,
    deltaUp: tx,
    link,
    active,
    used: selected,
    selected,
  }
}

/** 从 Device.networkInterfaces() 探测当前链路（作为没有流量时的兜底显示） */
export function linkFromDeviceIfaces(net: any): "wifi" | "cellular" | "none" {
  try {
    if (!net || typeof net !== "object") return "none"
    const hasAddr = (name: string): boolean => {
      const arr = net[name]
      if (!Array.isArray(arr)) return false
      return arr.some((a: any) => a && !a.isInternal && typeof a.address === "string" && a.address.length > 0)
    }
    // 有 en0 地址 → 一般 Wi-Fi 已连接（优先）；否则看 pdp_ip*
    if (hasAddr("en0")) return "wifi"
    for (const k of Object.keys(net)) {
      if (/^pdp_ip\d+$/.test(k) && hasAddr(k)) return "cellular"
    }
  } catch {}
  return "none"
}
