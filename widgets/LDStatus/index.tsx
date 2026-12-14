import { t, metric, languageChoice, languageOptions, setLanguage } from "./lib/i18n"
import {
  Button,
  HStack,
  Image,
  List,
  Navigation,
  NavigationStack,
  Script,
  Section,
  Spacer,
  Text,
  Toggle,
  VStack,
  Widget,
  useState,
} from "scripting"
import { SITE as site, fmtAgo, fmtNum, gaps, metCount } from "./lib/model"
import type { HistoryPoint, Requirement, Snapshot } from "./lib/model"
import {
  clearSite,
  loadHistory,
  loadPrefs,
  loadSnapshot,
  savePrefs,
  saveSnapshot,
} from "./lib/store"
import { scrape } from "./lib/scrape"
import { C, Masthead, Score, values } from "./lib/ui"

declare const Dialog: any

function Header({ snap }: { snap: Snapshot }) {
  return <VStack spacing={12} padding={{ vertical: 6 }}>
    <Masthead snap={snap} />
    <Score snap={snap} />
  </VStack>
}

function ReqRow({ r }: { r: Requirement }) {
  return <HStack spacing={8} padding={{ vertical: 4 }}>
    <Image systemName={r.ok ? "checkmark.circle.fill" : "circle.dashed"} foregroundStyle={r.ok ? C.accent : C.warn} />
    <Text font={14} foregroundStyle={C.text} lineLimit={1} minScaleFactor={0.8}>{metric(r.name)}</Text>
    <Spacer />
    <Text font={13} fontWeight="semibold" fontDesign="rounded" lineLimit={1} minScaleFactor={0.75}
      foregroundStyle={r.ok ? C.accent : C.text}>{values(r)}</Text>
  </HStack>
}

function EmptyCard() {
  return (
    <VStack
      spacing={8}
      padding={{ vertical: 18 }}
      alignment="center"
      frame={{ maxWidth: "infinity", alignment: "center" }}
    >
      <Image
        systemName="shield.lefthalf.filled"
        resizable
        scaleToFit
        frame={{ width: 34, height: 34 }}
        foregroundStyle={C.accent}
      />
      <Text font={15} fontWeight="semibold">{t("connect")}</Text>
      <Text font={12} foregroundStyle={C.muted} multilineTextAlignment="center">
        {t("intro")}
      </Text>
    </VStack>
  )
}

function HistoryRow(props: { points: HistoryPoint[] }) {
  const list = props.points.slice(-7)
  if (list.length < 2) return null
  return (
    <HStack spacing={10} alignment="center">
      <Text font={12} foregroundStyle={C.muted}>{t("recent")}</Text>
      <Spacer />
      {list.map(p => (
        <VStack spacing={2} alignment="center">
          <HStack
            frame={{ width: 8, height: 10 + 18 * p.pct }}
            background={p.pct >= 0.999 ? C.accent : C.accent}
            cornerRadius={2}
          />
          <Text font={8} foregroundStyle={C.faint}>{p.d.slice(5)}</Text>
        </VStack>
      ))}
    </HStack>
  )
}

function Main() {
  const [prefs, setPrefs] = useState(() => loadPrefs())
  const [snap, setSnap] = useState<Snapshot | null>(() => loadSnapshot(site.id))
  const [busy, setBusy] = useState(false)
  const [history, setHistory] = useState<HistoryPoint[]>(() => loadHistory(site.id))

  const [choice, setChoice] = useState(() => languageChoice())
  async function chooseLanguage() {
    const options = languageOptions()
    const i = await Dialog.actionSheet({
      title: t('languageLabel'),
      actions: options.map((label, n) => ({ label: n === choice ? `✓ ${label}` : label })),
    })
    if (typeof i !== 'number' || !options[i] || i === choice) return
    setLanguage(i)
    setChoice(i)
    Widget.reloadAll()
  }

  const reqNames: string[] = snap ? snap.reqs.map(r => r.name) : []
  const selected = prefs.mediumMetrics.filter(n => reqNames.includes(n))

  function persistPrefs(next: typeof prefs) {
    setPrefs(next)
    savePrefs(next)
    Widget.reloadAll()
  }

  async function sync(interactive: boolean) {
    if (busy) return
    setBusy(true)
    try {
      const res = await scrape(site, interactive)
      if (!res.ok || !res.snapshot) {
        await Dialog.alert({
          title: t("failed"),
          message: res.message || t("retry"),
        })
        return
      }
      const next = res.snapshot
      if (next.level < 0 && snap?.manualLevel && next.username && next.username.toLowerCase() === snap.username.toLowerCase()) {
        next.level = snap.level
        next.manualLevel = true
      }
      saveSnapshot(site.id, next)
      setSnap(next)
      setHistory(loadHistory(site.id))
      Widget.reloadAll()
      await Dialog.alert({
        title: t("synced"),
        message: `${next.username ? "@"+next.username : site.label} · TL${next.level >= 0 ? next.level : "—"}\n${t("met")} · ${metCount(next.reqs)}/${next.reqs.length}`,
      })
    } catch (e) {
      await Dialog.alert({
        title: t("failed"),
        message: e instanceof Error ? e.message : String(e),
      })
    } finally {
      setBusy(false)
    }
  }

  function toggleMetric(name: string, on: boolean) {
    if (on && selected.length >= 6) {
      Dialog.alert({ title: t("limit"), message: t("unpin") })
      return
    }
    const next = selected.filter(n => n !== name)
    if (on) next.push(name)
    persistPrefs({ ...prefs, mediumMetrics: next })
  }

  async function preview(family: "systemSmall" | "systemMedium" | "systemLarge") {
    try {
      await Widget.preview({ family })
    } catch (e) {
      await Dialog.alert({
        title: t("previewError"),
        message: e instanceof Error ? e.message : String(e),
      })
    }
  }

  async function chooseLevel() {
    if (!snap || busy) return
    const i = await Dialog.actionSheet({
      title: t('chooseLevel'), message: t('levelHelp'),
      actions: ['TL0','TL1','TL2','TL3','TL4',t('auto')].map(label => ({ label })),
    })
    if (typeof i !== 'number' || i < 0 || i > 5) return
    const updated = { ...snap, level: i === 5 ? -1 : i, manualLevel: i !== 5 }
    saveSnapshot(site.id, updated, false)
    setSnap(updated)
    Widget.reloadAll()
  }

  async function doClear() {
    clearSite(site.id)
    setSnap(null)
    setHistory([])
    Widget.reloadAll()
    await Dialog.alert({ title: t("cleared"), message: t("clearInfo") })
  }

  return (
    <NavigationStack>
      <List navigationTitle="LDStatus" navigationBarTitleDisplayMode="inline">
        <Section>
          {snap ? <Header snap={snap} /> : <EmptyCard />}
        </Section>

        <Section>
          <Button action={chooseLanguage} disabled={busy}>
            <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
              <Image systemName="globe" foregroundStyle={C.accent} />
              <Text foregroundStyle={C.text} lineLimit={1} minScaleFactor={0.8}>{t('languageLabel')}</Text>
              <Spacer />
              <Text font={14} foregroundStyle={C.muted} lineLimit={1} minScaleFactor={0.8}>{languageOptions()[choice]}</Text>
              <Image systemName="chevron.up.chevron.down" foregroundStyle={C.faint} />
            </HStack>
          </Button>
        </Section>

        <Section header={<Text fontWeight="semibold">{t("sync")}</Text>}>
          <Button
            buttonStyle="borderedProminent"
            disabled={busy}
            action={() => sync(true)}
          >
            <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
              <Image
                systemName="person.badge.key"
                resizable
                scaleToFit
                frame={{ width: 16, height: 16 }}
              />
              <Text fontWeight="semibold">{busy ? t("busy") : t("login")}</Text>
            </HStack>
          </Button>
          <Button
            title={t("refresh")}
            disabled={busy}
            action={() => sync(false)}
          />
          {snap && (snap.level < 0 || snap.manualLevel) ? (
            <Button disabled={busy} action={chooseLevel}
              title={snap.manualLevel ? `${t('chooseLevel')} · ${t('manual')} TL${snap.level}` : t('chooseLevel')} />
          ) : null}
          {snap ? (
            <Text font={11} foregroundStyle={C.faint}>
              {`${t("last")} · ${fmtAgo(snap.fetchedAt)}${snap.window ? " · " + t("period",snap.window.replace(/\D/g,"")) : ""}`}
            </Text>
          ) : null}
        </Section>

        {snap ? (
          <Section header={<Text fontWeight="semibold">{`${t("requirements")} · ${snap.reqs.length}`}</Text>}>
            {snap.reqs.map(r => (
              <ReqRow r={r} />
            ))}
          </Section>
        ) : null}

        {snap && gaps(snap.reqs, 3).length ? (
          <Section header={<Text fontWeight="semibold">{t("gaps")}</Text>}>
            {gaps(snap.reqs, 3).map(r => (
              <HStack spacing={8}>
                <Text font={13} lineLimit={1}>{metric(r.name)}</Text>
                <Spacer />
                <Text font={12} fontDesign="rounded" foregroundStyle={C.muted}>
                  {`${fmtNum(r.current)} / ${fmtNum(r.required)}`}
                </Text>
              </HStack>
            ))}
          </Section>
        ) : null}

        {history.length >= 2 ? (
          <Section header={<Text fontWeight="semibold">{t("history")}</Text>}>
            <HistoryRow points={history} />
          </Section>
        ) : null}

        <Section header={<Text fontWeight="semibold">{`${t("select")} · ${selected.length ? selected.length + "/6" : t("auto")}`}</Text>} footer={<Text font={11} foregroundStyle={C.faint}>{t("selectHelp")}</Text>}>
          {reqNames.length ? (
            reqNames.map(name => (
              <Toggle
                title={selected.includes(name) ? `${selected.indexOf(name)+1} · ${metric(name)}` : metric(name)}
                value={selected.includes(name)}
                onChanged={(v: boolean) => toggleMetric(name, v)}
              />
            ))
          ) : (
            <Text font={12} foregroundStyle={C.faint}>{t("selectLater")}</Text>
          )}
        </Section>

        <Section header={<Text fontWeight="semibold">{t("preview")}</Text>}>
          <Button action={() => preview("systemSmall")}>
            <HStack spacing={8}>
              <Text>{t("small")}</Text>
              <Spacer />
              <Text font={12} foregroundStyle={C.faint}>158 × 158</Text>
            </HStack>
          </Button>
          <Button action={() => preview("systemMedium")}>
            <HStack spacing={8}>
              <Text>{t("medium")}</Text>
              <Spacer />
              <Text font={12} foregroundStyle={C.faint}>338 × 158</Text>
            </HStack>
          </Button>
          <Button action={() => preview("systemLarge")}>
            <HStack spacing={8}>
              <Text>{t("large")}</Text>
              <Spacer />
              <Text font={12} foregroundStyle={C.faint}>338 × 354</Text>
            </HStack>
          </Button>
        </Section>

        <Section header={<Text fontWeight="semibold">{t("data")}</Text>}>
          <Button title={t("clear")} systemImage="trash" role="destructive" action={doClear} />
          <Text font={11} foregroundStyle={C.faint}>
            {t("clearInfo")}
          </Text>
        </Section>

        <Section header={<Text fontWeight="semibold">{t("about")}</Text>}>
          <Text font={12} foregroundStyle={C.muted}>
            LDStatus 0.2.2 · {t("info")}
          </Text>
        </Section>
      </List>
    </NavigationStack>
  )
}

async function run() {
  try {
    await Navigation.present(<Main />)
  } catch (e) {
    try {
      await Dialog.alert({ title: t("startup"), message: e instanceof Error ? e.message + "\n" + (e.stack || "") : String(e) })
    } catch {}
  }
  Script.exit()
}

run()
