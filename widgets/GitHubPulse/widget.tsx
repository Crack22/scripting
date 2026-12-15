import { languageChoice, t } from "./lib/i18n"
import { HStack, Image, Script, Spacer, Text, VStack, Widget } from "scripting"
import { fmtNum } from "./lib/model"
import type { Snapshot } from "./lib/model"
import { applyAccent, Brand, C, Card, Heat, Hero, Identity, Legend, RepoRow, StatRow, Streak } from "./lib/ui"
import { loadPrefs, loadSnapshot, loadToken } from "./lib/store"

function clock(ts: number): string {
  // 快照里没有时间戳（旧版本写入、或同步失败）时不要渲染成 NaN:NaN
  if (!Number.isFinite(ts) || ts <= 0) return ""
  const d = new Date(ts)
  const now = new Date()
  const hh = `${d.getHours()}`.padStart(2, "0")
  const mm = `${d.getMinutes()}`.padStart(2, "0")
  const sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()
  if (sameDay) return `${hh}:${mm}`
  return `${d.getMonth() + 1}/${d.getDate()} ${hh}:${mm}`
}

function colsFor(width: number, cell: number, gap: number): number {
  return Math.max(4, Math.floor((width + gap) / (cell + gap)))
}

function sourceText(snap: Snapshot): string {
  const hasToken = !!loadToken()
  if (hasToken && snap.source === "graphql") return "PAT"
  return t("publicOnly")
}

/** 顶栏：身份靠左、连击靠右。行尾 Spacer 吃掉余量，整行就不会被布局居中。 */
function TopBar({ login, streak, small = false }: { login: string; streak: number; small?: boolean }) {
  // 一行只留一个弹性 Spacer：它吃掉全部余量，右侧的连击徽标才会被顶到右边缘。
  // （行尾再加一个 Spacer 会与它平分余量，把徽标推到中间——这就是之前“偏了”的原因。）
  return <HStack spacing={5} alignment="center" frame={{ maxWidth: "infinity" }}>
    <Identity login={login} small={small} />
    <Spacer />
    <Streak n={streak} small={small} />
  </HStack>
}

/** 大组件头部：图标 + 展示名（下一行挂 @登录名）+ 右侧连击。
 *  旧版这里用 frame={{ width }} 定宽——Scripting 会把定宽框里的内容居中，
 *  于是名字一个人飘在中间。改成弹性行 + 弹性 Spacer，永远贴左。 */
function Headline({ snap }: { snap: Snapshot }) {
  const name = (snap.name || "").trim()
  return <HStack spacing={6} alignment="center" frame={{ maxWidth: "infinity" }}>
    <Brand />
    <VStack spacing={0.5} alignment="leading">
      <Text font={13} fontWeight="semibold" lineLimit={1} minScaleFactor={0.82} foregroundStyle={C.text}>
        {name || `@${snap.login}`}
      </Text>
      {name ? <Text font={10} lineLimit={1} foregroundStyle={C.muted}>{`@${snap.login}`}</Text> : null}
    </VStack>
    <Spacer />
    <Streak n={snap.streak} />
  </HStack>
}

function Small({ snap, width }: { snap: Snapshot; width: number }) {
  const cols = Math.max(14, Math.min(28, colsFor(width, 3.6, 1.2)))
  return <VStack spacing={7} alignment="leading" frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
    <TopBar login={snap.login} streak={snap.streak} small />
    <Hero n={snap.today} small width={width} />
    <Heat days={snap.days} cols={cols} width={width} gap={1.2} radius={1.2} mode="plain" />
    <HStack spacing={4} alignment="center" frame={{ maxWidth: "infinity" }}>
      <Text font={8.5} lineLimit={1} minScaleFactor={0.75} foregroundStyle={C.faint}>{`${fmtNum(snap.total)} · ${t("lastYear")}`}</Text>
    </HStack>
  </VStack>
}

function Medium({ snap, width }: { snap: Snapshot; width: number }) {
  const cols = Math.max(18, Math.min(53, colsFor(width - 16, 3.6, 1.3)))
  return <VStack spacing={7} alignment="leading" frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
    <TopBar login={snap.login} streak={snap.streak} />
    <StatRow snap={snap} width={width} />
    <VStack spacing={0} alignment="leading" frame={{ maxWidth: "infinity" }}>
      <Heat days={snap.days} cols={cols} width={width} gap={1.3} radius={1.2} mode="weekday" />
    </VStack>
    <HStack spacing={6} alignment="center" frame={{ maxWidth: "infinity" }}>
      <Legend />
      <Spacer />
      <Text font={9} lineLimit={1} foregroundStyle={C.faint}>{clock(snap.fetchedAt) ? `↻ ${clock(snap.fetchedAt)}` : ""}</Text>
    </HStack>
  </VStack>
}

function Large({ snap, width, showRepos }: { snap: Snapshot; width: number; showRepos: boolean }) {
  const cols = Math.max(24, Math.min(53, colsFor(width - 16, 4.2, 1.3)))
  const reps = (snap.recent || []).slice(0, showRepos ? 4 : 0)
  const stamp = clock(snap.fetchedAt)
  const pad = 8
  // 大号内容天然只有 ~230pt，整块 VStack 会被垂直居中，上下各空 70+pt——这就是“怪异”的来源。
  // 改成：段与段之间用弹性 Spacer，余量被均分到段间，内容自然撑满整高、底部不再留空。
  return <VStack spacing={0} alignment="leading" frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
    <Headline snap={snap} />
    <Spacer minLength={9} />
    <StatRow snap={snap} width={width} />
    <Spacer minLength={9} />
    <VStack spacing={6} alignment="leading" frame={{ maxWidth: "infinity" }}>
      <Heat days={snap.days} cols={cols} width={width} gap={1.3} radius={1.2} mode="full" />
      <Legend />
    </VStack>
    <Spacer minLength={9} />
    {reps.length ? <Card pad={pad}>
      <VStack spacing={7} alignment="leading" frame={{ maxWidth: "infinity" }}>
        {reps.map((r, i) => <RepoRow key={i} name={r.name} lang={r.lang} stars={r.stars} width={width - pad * 2} />)}
      </VStack>
    </Card> : null}
    <Spacer minLength={9} />
    <HStack spacing={6} alignment="center" frame={{ maxWidth: "infinity" }}>
      <Text font={9} lineLimit={1} foregroundStyle={C.faint}>{`${t("activeDays")} ${snap.active}`}</Text>
      <Spacer />
      {stamp ? <Text font={9} lineLimit={1} foregroundStyle={C.faint}>{`↻ ${stamp}`}</Text> : null}
    </HStack>
  </VStack>
}

function Empty() {
  return <VStack spacing={7} alignment="center" frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
    <Brand />
    <Text font={12} fontWeight="semibold" lineLimit={1} foregroundStyle={C.text}>{t("emptyTitle")}</Text>
    <Text font={9.5} lineLimit={2} multilineTextAlignment="center" foregroundStyle={C.muted}>{t("open")}</Text>
  </VStack>
}

function Accessory({ snap, ring }: { snap: Snapshot | null; ring?: boolean }) {
  if (!snap) return <Text font={11}>{t("pending")}</Text>
  if (ring) {
    return <VStack spacing={1} alignment="center">
      <Text font={15} fontWeight="bold" fontDesign="rounded">{`${snap.today}`}</Text>
      <Text font={9} lineLimit={1}>{t("today")}</Text>
    </VStack>
  }
  return <VStack spacing={1} alignment="leading">
    <Text font={11} fontWeight="semibold" lineLimit={1}>{`@${snap.login}`}</Text>
    <Text font={10} lineLimit={1}>{`${t("today")} ${snap.today} · ${t("streak")} ${snap.streak}${t("days")}`}</Text>
  </VStack>
}

function Root() {
  const snap = loadSnapshot()
  const prefs = loadPrefs()
  applyAccent(prefs.accent)
  const family = Widget.family
  const route = Script.createRunURLScheme(Script.name || "GitHub Pulse", { page: "sync" })

  if (family === "accessoryCircular" || family === "accessoryRectangular" || family === "accessoryInline") {
    return <VStack widgetURL={route} alignment="center">{<Accessory snap={snap} ring={family === "accessoryCircular"} />}</VStack>
  }

  const small = family === "systemSmall"
  const large = family === "systemLarge" || family === "systemExtraLarge"
  const side = small ? 12 : 16
  const width = (Widget.displaySize?.width || (small ? 158 : 338)) - side * 2

  return <VStack widgetURL={route} alignment="leading" frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
    padding={{ horizontal: side, vertical: small ? 12 : 14 }} widgetBackground={C.paper}>
    {!snap ? <Empty /> : small
      ? <Small snap={snap} width={width} />
      : large ? <Large snap={snap} width={width} showRepos={prefs.showRepos} />
        : <Medium snap={snap} width={width} />}
  </VStack>
}

Widget.present(<Root />, { policy: "after", date: new Date(Date.now() + 20 * 60 * 1000) })
Script.exit()
