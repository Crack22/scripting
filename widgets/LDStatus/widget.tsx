import { t, metric } from "./lib/i18n"
import { HStack, Script, Spacer, Text, VStack, Widget } from "scripting"
import { SITE, fmtAgo, focusRows, gaps, metCount } from "./lib/model"
import type { Requirement, Snapshot } from "./lib/model"
import { loadHistory, loadPrefs, loadSnapshot } from "./lib/store"
import { Brand, C, Masthead, Meter, Score, values } from "./lib/ui"

function Small({ snap }: { snap: Snapshot }) {
  const gap = gaps(snap.reqs, 1)[0]
  return <VStack spacing={2} alignment="leading" frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
    <Masthead snap={snap} small />
    <Spacer />
    <Score snap={snap} small />
    <Spacer />
    <Text font={11} fontWeight="medium" foregroundStyle={gap ? C.warn : C.accent} lineLimit={1} minScaleFactor={0.75}>
      {gap ? `${t("left",snap.reqs.length - metCount(snap.reqs))} · ${metric(gap.name,true)}` : t("done")}
    </Text>
    <Text font={10} fontDesign="rounded" lineLimit={1} foregroundStyle={C.faint}>{gap ? values(gap) : fmtAgo(snap.fetchedAt)}</Text>
  </VStack>
}

function Detail({ r, width, compact = false }: { r: Requirement; width: number; compact?: boolean }) {
  return <VStack spacing={compact ? 3 : 5} alignment="leading" frame={{ width }}>
    <HStack spacing={4}>
      <Text font={compact ? 10.5 : 11} fontWeight="medium" foregroundStyle={C.muted} lineLimit={1} minScaleFactor={0.75}>{metric(r.name,compact)}</Text>
      <Spacer />
      {compact ? <Text font={10.5} fontWeight="semibold" fontDesign="rounded" minScaleFactor={0.68} lineLimit={1} foregroundStyle={r.ok ? C.accent : C.text}>{values(r)}</Text> : null}
    </HStack>
    {!compact ? <Text font={15} fontDesign="rounded" fontWeight="semibold" foregroundStyle={C.text} minScaleFactor={0.7} lineLimit={1}>{values(r)}</Text> : null}
    <Meter r={r} width={width} />
  </VStack>
}

function Grid({ rows, width, gap, compact }: { rows: Requirement[]; width: number; gap: number; compact: boolean }) {
  if (rows.length === 1) return <Detail r={rows[0]} width={width} />
  const cellWidth = Math.floor((width - 16) / 2)
  return <VStack spacing={gap} alignment="leading">
    {rows.filter((_,i) => i % 2 === 0).map((r,i) => <HStack spacing={16}>
      <Detail r={r} width={cellWidth} compact={compact} />
      {rows[2*i+1] ? <Detail r={rows[2*i+1]} width={cellWidth} compact={compact} /> : null}
    </HStack>)}
  </VStack>
}

function Board({ snap, width, height, large }: { snap: Snapshot; width: number; height: number; large: boolean }) {
  const prefs = loadPrefs()
  const rows = large ? snap.reqs : focusRows(snap.reqs, prefs.mediumMetrics)
  const dense = !large && (rows.length > 2 || height < 153)
  const history = large && prefs.showTrend ? loadHistory(SITE.id).slice(-7) : []
  return <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
    <Masthead snap={snap} />
    <Spacer minLength={0} />
    <Score snap={snap} dense={dense} />
    <Spacer minLength={0} />
    <Grid rows={rows} width={width} compact={large || rows.length > 2} gap={large ? (height < 330 ? 7 : 10) : 4} />
    {large ? <Spacer minLength={0} /> : null}
    {large ? <HStack spacing={5} alignment="center">
      {history.length > 1 ? <Text font={10} foregroundStyle={C.muted}>{t("lastN", history.length)}</Text> : null}
      <HStack spacing={3} alignment="bottom">
        {history.length > 1 ? history.map(p => <HStack frame={{ width: 6, height: 3 + 12*p.pct }} background={C.accent} cornerRadius={2} />) : null}
      </HStack>
      <Spacer />
      <Text font={10} foregroundStyle={C.faint}>{fmtAgo(snap.fetchedAt)}</Text>
    </HStack> : null}
  </VStack>
}

function Root() {
  const snap = loadSnapshot(SITE.id)
  const family = Widget.family
  const small = family === "systemSmall"
  const large = family === "systemLarge" || family === "systemExtraLarge"
  const height = Widget.displaySize?.height || (large ? 354 : 158)
  const side = small ? 13 : 16
  const width = (Widget.displaySize?.width || (small ? 158 : 338)) - side * 2
  if (family === "accessoryCircular" || family === "accessoryRectangular") {
    return <VStack alignment="center" spacing={1}>
      <Text font={12} fontWeight="bold">{snap ? `TL${snap.level >= 0 ? snap.level : "—"}` : "LD"}</Text>
      <Text font={11}>{snap ? `${metCount(snap.reqs)}/${snap.reqs.length}` : t("pending")}</Text>
      {family === "accessoryRectangular" && snap ? <Text lineLimit={1} font={10}>{gaps(snap.reqs,2).map(r => metric(r.name,true)).join(" · ") || t("done")}</Text> : null}
    </VStack>
  }
  return <VStack spacing={6} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
    padding={{ horizontal: side, vertical: large ? 15 : height < 153 ? 9 : 12 }} widgetBackground={C.paper}>
    {!snap ? <VStack spacing={8} alignment="center">
      <Brand />
      <Text font={14} foregroundStyle={C.text} fontWeight="semibold">{t("empty")}</Text>
      <Text font={11} foregroundStyle={C.muted} multilineTextAlignment="center">{t("open")}</Text>
    </VStack> : small ? <Small snap={snap} /> : <Board snap={snap} width={width} height={height} large={large} />}
  </VStack>
}

Widget.present(<Root />, { policy: "after", date: new Date(Date.now() + 20*60*1000) })
Script.exit()
