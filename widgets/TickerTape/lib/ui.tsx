// TickerTape · 主脚本页（自选管理 / 刷新 / 设置 / 示意预览）
// 暗色控制台风格，与 LED 组件同一套配色（沿用 TrainBoard 主页写法）。

import {
  Button, Canvas, HStack, Navigation, NavigationStack, RoundedRectangle, ScrollView,
  Spacer, Text, TextField, VStack, Widget, useEffect, useState,
} from "scripting";
import { INDEX_ITEMS, MARKETS, MAX_WATCH, inferSecid, type MarketId } from "./config";
import {
  DEMO_WATCH, loadPrefs, loadSnapshot, makeDemoSnapshot, savePrefs, saveSnapshot, syncQuotes,
  type DisplayMode, type Prefs,
} from "./store";
import type { Snapshot } from "./model";
import { buildVM, drawTicker, REF_SIZE, type Family } from "./ticker";
import { dictFor, resolveLocale, LOCALE_NAMES, type LangPref, type Locale } from "./i18n";
import type { Ctx2D } from "./drawkit";

const C = {
  bg: "#0A0A0C",
  card: "#151518",
  cardLine: "rgba(255,255,255,0.07)",
  field: "#0F0F12",
  fieldLine: "rgba(255,255,255,0.11)",
  chip: "#1F1F24",
  text: "#F2EFE9",
  sub: "#9E9A90",
  faint: "#6F6B63",
  amber: "#FFC24A",
  amberDim: "#B79E70",
  ink: "#1A1300",
  green: "#3CE882",
  red: "#FF5A4E",
};

function Card(props: { children?: any }) {
  return (
    <VStack
      alignment="leading" spacing={12}
      padding={{ horizontal: 16, vertical: 14 }}
      frame={{ maxWidth: "infinity", alignment: "leading" }}
      background={{ style: C.card, shape: { type: "rect", cornerRadius: 18 } }}
      overlay={<RoundedRectangle cornerRadius={18} stroke={{ shapeStyle: C.cardLine, strokeStyle: { lineWidth: 1 } }} />}
    >
      {props.children}
    </VStack>
  );
}

function SectionTitle(props: { text: string }) {
  return (
    <Text font={12} fontWeight="semibold" kerning={1.2} foregroundStyle={C.amberDim} padding={{ leading: 4 }}>
      {props.text}
    </Text>
  );
}

function Chip(props: { label: string; selected: boolean; onTap: () => void }) {
  return (
    <Button buttonStyle="plain" action={props.onTap} contentShape="rect">
      <Text
        font={13} fontWeight={props.selected ? "bold" : "medium"}
        foregroundStyle={props.selected ? C.ink : C.text}
        padding={{ horizontal: 11, vertical: 7 }}
        background={{ style: props.selected ? C.amber : C.chip, shape: { type: "capsule" } }}
        lineLimit={1}
      >
        {props.label}
      </Text>
    </Button>
  );
}

function ChipRow<T extends string>(props: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  per?: number;
}) {
  const per = props.per ?? 4;
  const rows: { value: T; label: string }[][] = [];
  for (let i = 0; i < props.options.length; i += per) rows.push(props.options.slice(i, i + per));
  return (
    <VStack alignment="leading" spacing={6}>
      {rows.map((r, ri) => (
        <HStack key={ri} spacing={6}>
          {r.map((o) => (
            <Chip key={o.value} label={o.label} selected={o.value === props.value} onTap={() => props.onChange(o.value)} />
          ))}
        </HStack>
      ))}
    </VStack>
  );
}

export function HomeView() {
  const dismiss = Navigation.useDismiss();
  const [prefs, setPrefs] = useState<Prefs>(() => loadPrefs());
  const [snap, setSnap] = useState<Snapshot | null>(() => loadSnapshot());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [input, setInput] = useState("");
  const [market, setMarket] = useState<string>("auto");
  const [showPreview, setShowPreview] = useState(false);

  const lang: Locale = resolveLocale(prefs.lang);
  const D = dictFor(lang);
  const now = Date.now();

  const update = (patch: Partial<Prefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    savePrefs(next);
    try { (Widget as any).reloadAll?.(); } catch { /* ignore */ }
  };

  const doSync = async (force = false) => {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await syncQuotes(fetch as any, prefs, loadSnapshot(), Date.now(), force);
      saveSnapshot(res.snapshot);
      setSnap(res.snapshot);
      if (res.throttled) setMessage(D.throttled);
      else if (res.ok) setMessage(D.refreshed(res.count));
      else setError(`${D.refreshFailedKeepOld}${res.error ? ` (${res.error})` : ""}`);
      try { (Widget as any).reloadAll?.(); } catch { /* ignore */ }
    } catch (e: any) {
      setError(String(e?.message ?? e));
    } finally {
      setBusy(false);
    }
  };

  // 首次进入无快照自动同步一次
  useEffect(() => {
    if (!loadSnapshot()) void doSync();
  }, []);

  const addWatch = () => {
    const secid = inferSecid(input, market === "auto" ? undefined : (market as MarketId));
    if (!secid) { setError(D.addInvalid); return; }
    if (prefs.watch.some((w) => w.secid === secid)) { setError(D.addDuplicate); return; }
    if (prefs.watch.length >= MAX_WATCH) { setError(D.addFull); return; }
    setError("");
    setInput("");
    update({ watch: [...prefs.watch, { secid }] });
  };

  const vm = buildVM({ watch: prefs.watch, indexItems: INDEX_ITEMS, snapshot: snap, colorMode: prefs.colorMode, now, dict: D });
  const demoVM = buildVM({
    watch: DEMO_WATCH, indexItems: INDEX_ITEMS, snapshot: makeDemoSnapshot(now),
    colorMode: prefs.colorMode, now, dict: D, demo: true,
  });
  const previewDraw = (family: Family, scheme: "dark" | "light") => (ctx: Ctx2D, s: { width: number; height: number }) => {
    try { drawTicker(ctx, s, family, demoVM, scheme, D); } catch { /* ignore */ }
  };

  const marketOptions = [
    { value: "auto", label: D.marketAuto },
    ...MARKETS.map((m) => ({ value: m.id as string, label: m.nameZh })),
  ];
  const langOptions: { value: LangPref; label: string }[] = [
    { value: "auto", label: D.langAuto },
    ...(Object.keys(LOCALE_NAMES) as Locale[]).map((l) => ({ value: l as LangPref, label: LOCALE_NAMES[l] })),
  ];

  return (
    <NavigationStack preferredColorScheme="dark">
      <ScrollView
        navigationTitle="TickerTape"
        navigationBarTitleDisplayMode="inline"
        toolbar={{ cancellationAction: <Button title="✕" action={() => dismiss()} /> }}
        background={C.bg}
        scrollContentBackground="hidden"
      >
        <VStack alignment="leading" spacing={18} padding={{ horizontal: 16, top: 6, bottom: 30 }} frame={{ maxWidth: "infinity", alignment: "leading" }}>

          {/* 页头 */}
          <VStack alignment="leading" spacing={6} padding={{ top: 2, horizontal: 2 }}>
            <Text font={11} fontWeight="semibold" kerning={2} foregroundStyle={C.amberDim}>{D.kicker}</Text>
            <Text font={26} fontWeight="bold" foregroundStyle={C.text}>TickerTape</Text>
            <Text font={12} foregroundStyle={snap?.offline ? C.red : C.sub}>{vm.footer}</Text>
          </VStack>

          {/* 行情列表 */}
          <VStack alignment="leading" spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <SectionTitle text={D.watchlist} />
            <Card>
              {prefs.watch.length === 0 ? (
                <Text font={13} foregroundStyle={C.sub}>{D.emptyWatch}</Text>
              ) : (
                vm.rows.concat(
                  // 超过 6 个的自选也列出来（组件只显示前 6）
                  prefs.watch.slice(6).map((w) => ({
                    secid: w.secid, name: snap?.quotes?.[w.secid]?.name || w.name || w.secid,
                    code: w.secid, priceText: "--", pctText: "--", changeText: "--",
                    arrow: "·", tone: "none" as const, hasData: false,
                  })),
                ).map((row) => (
                  <HStack key={row.secid} spacing={10} alignment="center">
                    <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                      <Text font={15} fontWeight="semibold" foregroundStyle={C.text} lineLimit={1}>{row.name}</Text>
                      <Text font={11} foregroundStyle={C.faint}>{row.secid}</Text>
                    </VStack>
                    <Text font={16} fontWeight="bold" monospacedDigit foregroundStyle={C.text}>{row.priceText}</Text>
                    <Text
                      font={14} fontWeight="bold" monospacedDigit
                      foregroundStyle={row.tone === "red" ? C.red : row.tone === "green" ? C.green : C.sub}
                      frame={{ width: 92, alignment: "trailing" }}
                    >
                      {`${row.arrow} ${row.pctText}`}
                    </Text>
                    <Button
                      title="✕" buttonStyle="plain" tint={C.faint}
                      action={() => update({ watch: prefs.watch.filter((w) => w.secid !== row.secid) })}
                    />
                  </HStack>
                ))
              )}
              {/* 添加标的 */}
              <VStack alignment="leading" spacing={8}>
                <TextField
                  value={input} onChanged={setInput} prompt={D.addPlaceholder}
                  textFieldStyle="plain" font={15}
                  padding={{ horizontal: 12, vertical: 11 }}
                  frame={{ maxWidth: "infinity", alignment: "leading" }}
                  background={{ style: C.field, shape: { type: "rect", cornerRadius: 12 } }}
                  overlay={<RoundedRectangle cornerRadius={12} stroke={{ shapeStyle: C.fieldLine, strokeStyle: { lineWidth: 1 } }} />}
                />
                <ChipRow options={marketOptions} value={market} onChange={setMarket} per={3} />
                <Button action={addWatch} buttonStyle="bordered" tint={C.amber}>
                  <Text font={14} fontWeight="semibold" foregroundStyle={C.amber}>{D.add}</Text>
                </Button>
              </VStack>
            </Card>
          </VStack>

          {/* 刷新 */}
          <VStack alignment="leading" spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <Button
              action={() => void doSync(true)} disabled={busy}
              buttonStyle="borderedProminent" tint={C.amber} controlSize="large"
              buttonBorderShape={{ roundedRectangleRadius: 14 }}
            >
              <Text font={16} fontWeight="bold" foregroundStyle={C.ink}>{busy ? D.refreshing : D.refresh}</Text>
            </Button>
            {message ? <Text font={12} foregroundStyle={C.green} padding={{ horizontal: 4 }}>{message}</Text> : null}
            {error ? <Text font={12} foregroundStyle={C.red} padding={{ horizontal: 4 }}>{error}</Text> : null}
          </VStack>

          {/* 设置 */}
          <VStack alignment="leading" spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <SectionTitle text={D.settings} />
            <Card>
              <VStack alignment="leading" spacing={6}>
                <Text font={11} fontWeight="semibold" foregroundStyle={C.sub}>{D.colorMode}</Text>
                <ChipRow
                  options={[{ value: "cn", label: D.colorCn }, { value: "intl", label: D.colorIntl }]}
                  value={prefs.colorMode} onChange={(v) => update({ colorMode: v as Prefs["colorMode"] })} per={2}
                />
              </VStack>
              <VStack alignment="leading" spacing={6}>
                <Text font={11} fontWeight="semibold" foregroundStyle={C.sub}>{D.displayMode}</Text>
                <ChipRow
                  options={[
                    { value: "auto", label: D.displayAuto },
                    { value: "led", label: D.displayLed },
                    { value: "paper", label: D.displayPaper },
                  ]}
                  value={prefs.displayMode} onChange={(v) => update({ displayMode: v as DisplayMode })} per={3}
                />
              </VStack>
              <VStack alignment="leading" spacing={6}>
                <Text font={11} fontWeight="semibold" foregroundStyle={C.sub}>{D.language}</Text>
                <ChipRow options={langOptions} value={prefs.lang} onChange={(v) => update({ lang: v })} per={3} />
              </VStack>
            </Card>
          </VStack>

          {/* 示意预览 */}
          <VStack alignment="leading" spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <HStack spacing={8}>
              <SectionTitle text={D.preview} />
              <Spacer />
              <Button title={showPreview ? "−" : "+"} buttonStyle="plain" tint={C.amber} action={() => setShowPreview(!showPreview)} />
            </HStack>
            {showPreview ? (
              <VStack alignment="leading" spacing={10}>
                <Text font={11} foregroundStyle={C.faint} padding={{ horizontal: 4 }}>{D.previewHint}</Text>
                <Canvas frame={{ width: REF_SIZE.small.width, height: REF_SIZE.small.height }} draw={previewDraw("small", "dark")} />
                <Canvas frame={{ width: REF_SIZE.medium.width, height: REF_SIZE.medium.height }} draw={previewDraw("medium", "dark")} />
                <Canvas frame={{ width: REF_SIZE.large.width, height: REF_SIZE.large.height }} draw={previewDraw("large", "light")} />
              </VStack>
            ) : null}
          </VStack>

          {/* 说明 */}
          <VStack alignment="leading" spacing={6} padding={{ horizontal: 4 }}>
            <SectionTitle text={D.about} />
            <Text font={11} foregroundStyle={C.faint} lineSpacing={3}>{D.aboutText}</Text>
            <Text font={11} fontWeight="semibold" foregroundStyle={C.amberDim}>{D.disclaimer}</Text>
          </VStack>

        </VStack>
      </ScrollView>
    </NavigationStack>
  );
}
