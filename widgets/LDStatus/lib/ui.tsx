import { t } from "./i18n"
import { HStack, Spacer, Text, VStack, ZStack } from "scripting"
import { fmtNum, metCount, ratioOf } from "./model"
import type { Requirement, Snapshot } from "./model"

// DynamicShapeStyle 由系统在渲染时解析，不缓存脚本启动时的外观。
export const C = {
  paper: { light: "#F6F9FB", dark: "#101C2B" },
  text: { light: "#122938", dark: "#F2F8FF" },
  muted: { light: "#465F73", dark: "#B2C5D7" },
  faint: { light: "#566C7D", dark: "#9BB1C7" },
  track: { light: "#DDE6EC", dark: "#2B4054" },
  accent: { light: "#00766F", dark: "#61E4D0" },
  tint: { light: "#D8F2ED", dark: "#183C40" },
  ink: { light: "#3562D4", dark: "#91B3FF" },
  warn: { light: "#A14A0B", dark: "#FFBA78" },
} as const

export function Brand({ small = false }: { small?: boolean }) {
  return <HStack spacing={5} alignment="center">
    <HStack spacing={2} alignment="bottom">
      {[6, 13, 9].map((height,i) => <HStack frame={{ width: 3.5, height }} cornerRadius={1.75} background={i === 2 ? C.ink : C.accent} />)}
    </HStack>
    <Text lineLimit={1} minScaleFactor={0.75} font={small ? 10 : 12} fontWeight="bold" foregroundStyle={C.text}>LINUX DO</Text>
  </HStack>
}

export function Masthead({ snap, small = false }: { snap: Snapshot; small?: boolean }) {
  return <HStack spacing={small ? 3 : 8} alignment="center">
    <Brand small={small} />
    {!small && snap.username ? <Text font={11} lineLimit={1} foregroundStyle={C.faint}>{`@${snap.username}`}</Text> : null}
    <Spacer />
    <Text font={small ? 10 : 11} fontDesign="rounded" fontWeight="bold" foregroundStyle={C.accent}
      padding={{ vertical: 3, horizontal: 7 }} background={C.tint} cornerRadius={7}>{`TL${snap.level >= 0 ? snap.level : "—"}`}</Text>
  </HStack>
}

export function Score({ snap, small = false, dense = false }: { snap: Snapshot; small?: boolean; dense?: boolean }) {
  const met = metCount(snap.reqs), total = snap.reqs.length
  return <VStack spacing={dense ? 3 : 6} alignment="leading">
    <HStack spacing={4} alignment="center">
      <Text font={dense ? 23 : 32} fontWeight="bold" fontDesign="rounded" foregroundStyle={C.text}>{String(met)}</Text>
      <Text font={dense ? 15 : 19} fontWeight="medium" fontDesign="rounded" foregroundStyle={C.muted}>{`/ ${total}`}</Text>
      {!small ? <Text font={11} fontWeight="medium" foregroundStyle={C.muted}>{t("met")}</Text> : null}
      <Spacer />
      {!small ? <Text font={12} fontWeight="semibold" foregroundStyle={snap.allMet ? C.accent : C.warn}>
        {snap.allMet ? t("done") : t("left",total - met)}
      </Text> : null}
    </HStack>
    <HStack spacing={small ? 2 : 3}>
      {snap.reqs.map((_,i) => <HStack frame={{ maxWidth: "infinity", height: small ? 6 : 7 }}
        background={i < met ? C.accent : C.track} cornerRadius={2.5} />)}
    </HStack>
  </VStack>
}

export function values(r: Requirement) {
  return `${fmtNum(r.current)} / ${r.reverse ? t("max") + " " : ""}${fmtNum(r.required)}`
}

export function Meter({ r, width }: { r: Requirement; width: number }) {
  const ratio = ratioOf(r)
  return <ZStack alignment="leading" frame={{ width, height: 4 }}>
    <HStack frame={{ width, height: 4 }} background={C.track} cornerRadius={2} />
    {ratio > 0 ? <HStack frame={{ width: Math.max(2, width * ratio), height: 4 }} background={r.ok ? C.accent : C.ink} cornerRadius={2} /> : null}
  </ZStack>
}
