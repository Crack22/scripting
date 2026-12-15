import { computeStats, dayKey, levelOf } from "./model"
import type { Day, Repo, Snapshot, Source } from "./model"

export type FailCode = "notfound" | "auth" | "ratelimit" | "network" | "nodata" | "http"

export class GHError extends Error {
  code: FailCode
  constructor(code: FailCode, message?: string) {
    super(message || code)
    this.code = code
  }
}

const API = "https://api.github.com"
const UA = "GitHubPulse/0.1"
const THIRD = "https://github-contributions-api.jogruber.de/v4"

function headers(token?: string, extra?: Record<string, string>): Record<string, string> {
  const h: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": UA,
  }
  if (token) h.Authorization = `Bearer ${token}`
  return extra ? { ...h, ...extra } : h
}

async function request(url: string, token?: string, init?: { method?: string; body?: string; accept?: string; lang?: string }): Promise<{ status: number; text: string }> {
  const extra: Record<string, string> = {}
  if (init?.accept) extra.Accept = init.accept
  if (init?.lang) extra["Accept-Language"] = init.lang
  let res: any
  try {
    res = await fetch(url, {
      method: init?.method || "GET",
      headers: headers(token, extra),
      body: init?.body,
    })
  } catch (e) {
    throw new GHError("network", e instanceof Error ? e.message : String(e))
  }
  let text = ""
  try { text = await res.text() } catch { text = "" }
  return { status: Number(res.status) || 0, text }
}

// ---------- GraphQL（需 PAT，一次请求拿全量数据） ----------

const QUERY = `query($login:String!){
  user(login:$login){
    login name bio avatarUrl createdAt
    followers{totalCount} following{totalCount}
    repositories(first:100,ownerAffiliations:OWNER,isFork:false,orderBy:{field:PUSHED_AT,direction:DESC}){
      totalCount
      nodes{name stargazerCount pushedAt primaryLanguage{name}}
    }
    contributionsCollection{
      totalCommitContributions totalPullRequestContributions totalIssueContributions
      contributionCalendar{
        totalContributions
        weeks{contributionDays{date contributionCount contributionLevel}}
      }
    }
  }
}`

const LEVELS: Record<string, number> = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
}

export async function viaGraphQL(login: string, token: string): Promise<Snapshot> {
  const body = JSON.stringify({ query: QUERY, variables: { login } })
  const r = await request(`${API}/graphql`, token, { method: "POST", body })
  if (r.status === 401) throw new GHError("auth")
  if (r.status === 403 || r.status === 429) throw new GHError("ratelimit")
  if (r.status !== 200) throw new GHError("http", `HTTP ${r.status}`)
  let j: any
  try { j = JSON.parse(r.text) } catch { throw new GHError("http", "bad json") }
  if (Array.isArray(j.errors) && j.errors.length) {
    const msg = String(j.errors[0]?.message || "")
    if (/rate limit/i.test(msg)) throw new GHError("ratelimit", msg)
    if (/Could not resolve|not found/i.test(msg)) throw new GHError("notfound", msg)
    throw new GHError("auth", msg)
  }
  const u = j.data?.user
  if (!u) throw new GHError("notfound")

  const days: Day[] = []
  for (const week of u.contributionsCollection?.contributionCalendar?.weeks || []) {
    for (const d of week?.contributionDays || []) {
      if (!d?.date) continue
      const n = Math.max(0, Number(d.contributionCount) || 0)
      days.push({ d: d.date, n, lv: LEVELS[d.contributionLevel] ?? levelOf(n) })
    }
  }
  if (!days.length) throw new GHError("nodata")

  const nodes = u.repositories?.nodes || []
  const recent: Repo[] = nodes.slice(0, 6).map((n: any) => ({
    name: String(n?.name || ""),
    stars: Number(n?.stargazerCount) || 0,
    lang: String(n?.primaryLanguage?.name || ""),
  }))
  const stars = nodes.reduce((s: number, n: any) => s + (Number(n?.stargazerCount) || 0), 0)
  const stats = computeStats(days, dayKey())

  return {
    v: 1,
    login: String(u.login || login),
    name: String(u.name || ""),
    bio: String(u.bio || ""),
    followers: Number(u.followers?.totalCount) || 0,
    following: Number(u.following?.totalCount) || 0,
    repos: Number(u.repositories?.totalCount) || 0,
    stars,
    capped: (Number(u.repositories?.totalCount) || 0) > nodes.length,
    created: String(u.createdAt || ""),
    days,
    ...stats,
    recent,
    fetchedAt: Date.now(),
    source: "graphql",
  }
}

// ---------- REST（无需登录） ----------

export async function viaRest(login: string, token?: string): Promise<Partial<Snapshot>> {
  const u = await request(`${API}/users/${encodeURIComponent(login)}`, token)
  if (u.status === 404) throw new GHError("notfound")
  if (u.status === 401) throw new GHError("auth")
  if (u.status === 403 || u.status === 429) throw new GHError("ratelimit")
  if (u.status !== 200) throw new GHError("http", `HTTP ${u.status}`)
  let j: any
  try { j = JSON.parse(u.text) } catch { throw new GHError("http", "bad json") }

  const repos = await request(`${API}/users/${encodeURIComponent(login)}/repos?sort=pushed&per_page=100&type=owner`, token)
  let list: any[] = []
  if (repos.status === 200) {
    try { const arr = JSON.parse(repos.text); if (Array.isArray(arr)) list = arr } catch {}
  }
  const recent: Repo[] = list.slice(0, 6).map((r: any) => ({
    name: String(r?.name || ""),
    stars: Number(r?.stargazers_count) || 0,
    lang: String(r?.language || ""),
  }))
  const stars = list.reduce((s: number, r: any) => s + (Number(r?.stargazers_count) || 0), 0)
  return {
    login: String(j.login || login),
    name: String(j.name || ""),
    bio: String(j.bio || ""),
    followers: Number(j.followers) || 0,
    following: Number(j.following) || 0,
    repos: Number(j.public_repos) || 0,
    stars,
    capped: (Number(j.public_repos) || 0) > list.length,
    created: String(j.created_at || ""),
    recent,
  }
}

// ---------- 第三方 JSON（无 token 时最稳） ----------

export async function viaThird(login: string): Promise<Day[]> {
  const r = await request(`${THIRD}/${encodeURIComponent(login)}?y=last`, undefined, { accept: "application/json" })
  if (r.status === 404) throw new GHError("notfound")
  if (r.status !== 200) throw new GHError("http", `HTTP ${r.status}`)
  let j: any
  try { j = JSON.parse(r.text) } catch { throw new GHError("http", "bad json") }
  const arr = Array.isArray(j?.contributions) ? j.contributions : []
  const days: Day[] = []
  for (const c of arr) {
    if (!c?.date) continue
    const n = Math.max(0, Number(c.count) || 0)
    days.push({ d: String(c.date), n, lv: Number.isFinite(c.level) ? Number(c.level) : levelOf(n) })
  }
  if (!days.length) throw new GHError("nodata")
  return days
}

// ---------- 官方贡献页 HTML（第三方挂了时的兜底） ----------

function decode(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
}

function tooltipCount(text: string): number | null {
  const s = decode(text).trim()
  if (/^No contributions/i.test(s)) return 0
  const m = /^([\d.,\s]+)\s+contributions?/i.exec(s)
  if (!m) return null
  const n = Number(m[1].replace(/[^\d]/g, ""))
  return Number.isFinite(n) ? n : null
}

function attr(attrs: string, name: string): string | null {
  const m = new RegExp(`${name}="([^"]*)"`).exec(attrs)
  return m ? m[1] : null
}

export function parseContributionsHtml(html: string): Day[] {
  const counts = new Map<string, number>()
  const tips = /<tool-tip\b[^>]*\bfor="([^"]+)"[^>]*>([\s\S]*?)<\/tool-tip>/g
  let m: RegExpExecArray | null
  while ((m = tips.exec(html))) {
    const n = tooltipCount(m[2])
    if (n !== null) counts.set(m[1], n)
  }
  const days: Day[] = []
  const tds = /<td\b([^>]*)>/g
  while ((m = tds.exec(html))) {
    const attrs = m[1]
    const date = attr(attrs, "data-date")
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue
    const id = attr(attrs, "id") || ""
    const n = counts.has(id) ? (counts.get(id) as number) : null
    if (n === null) continue
    const lv = Number(attr(attrs, "data-level") || 0)
    days.push({ d: date, n, lv: Number.isFinite(lv) ? Math.max(0, Math.min(4, lv)) : levelOf(n) })
  }
  if (!days.length) throw new GHError("nodata")
  return days
}

export async function viaHtml(login: string): Promise<Day[]> {
  const r = await request(`https://github.com/users/${encodeURIComponent(login)}/contributions`, undefined, {
    accept: "text/html",
    lang: "en-US,en;q=0.9",
  })
  if (r.status === 404) throw new GHError("notfound")
  if (r.status !== 200) throw new GHError("http", `HTTP ${r.status}`)
  return parseContributionsHtml(r.text)
}

// ---------- 组合 ----------

export type SourcePref = "auto" | "official" | "third"

function mergeDays(a: Day[], b: Day[]): Day[] {
  const map = new Map<string, Day>()
  for (const d of [...a, ...b]) {
    const prev = map.get(d.d)
    map.set(d.d, { d: d.d, n: Math.max(prev?.n || 0, d.n), lv: Math.max(prev?.lv || 0, d.lv) })
  }
  return [...map.values()].sort((x, y) => x.d < y.d ? -1 : 1)
}

export async function fetchSnapshot(login: string, token: string, pref: SourcePref = "auto"): Promise<{ snap: Snapshot; notes: FailCode[] }> {
  const user = login.trim().replace(/^@/, "")
  if (!user) throw new GHError("notfound")
  const notes: FailCode[] = []

  if (token && pref !== "third") {
    try {
      const snap = await viaGraphQL(user, token)
      return { snap, notes }
    } catch (e) {
      const code = e instanceof GHError ? e.code : "http"
      notes.push(code)
      if (code === "notfound") throw e
      // token 失效时继续走公开数据，界面会提示。
    }
  }

  const rest = await viaRest(user, token || undefined)

  let days: Day[] = []
  let source: Source = "third"
  const order: SourcePref[] = pref === "auto" ? ["third", "official"] : [pref]
  for (const kind of order) {
    try {
      days = kind === "official" ? await viaHtml(user) : await viaThird(user)
      source = kind === "official" ? "official" : "third"
      break
    } catch (e) {
      notes.push(e instanceof GHError ? e.code : "http")
    }
  }
  if (!days.length) {
    const first = notes.find(c => c === "notfound")
    throw new GHError(first || "nodata")
  }

  const stats = computeStats(days, dayKey())
  return {
    snap: {
      v: 1,
      login: String(rest.login || user),
      name: String(rest.name || ""),
      bio: String(rest.bio || ""),
      followers: Number(rest.followers) || 0,
      following: Number(rest.following) || 0,
      repos: Number(rest.repos) || 0,
      stars: Number(rest.stars) || 0,
      capped: !!rest.capped,
      created: String(rest.created || ""),
      days,
      ...stats,
      recent: rest.recent || [],
      fetchedAt: Date.now(),
      source,
    },
    notes,
  }
}

export async function checkToken(token: string): Promise<{ remaining: number; limit: number }> {
  const r = await request(`${API}/rate_limit`, token)
  if (r.status === 401) throw new GHError("auth")
  if (r.status !== 200) throw new GHError("http", `HTTP ${r.status}`)
  try {
    const j = JSON.parse(r.text)
    const core = j?.resources?.core || {}
    return { remaining: Number(core.remaining) || 0, limit: Number(core.limit) || 0 }
  } catch {
    throw new GHError("http", "bad json")
  }
}
