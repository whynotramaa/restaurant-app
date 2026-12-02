import type { ReactNode } from 'react'
import { View } from 'react-native'
import { radius, space } from '@resto/tokens'
import { Input, T } from '@/components'
import { useTheme, type ColorToken } from '@/theme'

export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const inDays = (n: number) => ymd(new Date(Date.now() + n * 86_400_000))

export const validDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(new Date(`${v}T12:00`).getTime()) && ymd(new Date(`${v}T12:00`)) === v

export const digits = (v: string) => v.replace(/[^0-9]/g, '')

export function DateInput({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return <Input value={value} onChangeText={onChange} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" maxLength={10} autoCorrect={false} invalid={value.length === 10 && !validDate(value)} accessibilityLabel={label} style={{ fontVariant: ['tabular-nums'] }} />
}

export function MiniStat({ label, value, foot, tone = 'ink' }: { label: string; value: string; foot?: string; tone?: ColorToken }) {
  const { c } = useTheme()
  return (
    <View style={{ backgroundColor: c.surface, borderRadius: radius.md, borderWidth: 1, borderColor: c.line, padding: space[4], gap: space[1] }}>
      <T v="statLabel" c="ink-muted">{label}</T>
      <T v="title" c={tone} tabular>{value}</T>
      {foot ? <T v="caption" c="ink-muted">{foot}</T> : null}
    </View>
  )
}

export function Item({ children, last, dim }: { children: ReactNode; last?: boolean; dim?: boolean }) {
  const { c } = useTheme()
  return <View style={{ paddingVertical: space[3], gap: space[3], borderBottomWidth: last ? 0 : 1, borderBottomColor: c.line, opacity: dim ? 0.6 : 1 }}>{children}</View>
}

export function Split({ left, right }: { left: ReactNode; right?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space[3] }}>
      <View style={{ flex: 1, gap: 2, minWidth: 0 }}>{left}</View>
      {right}
    </View>
  )
}

export function Actions({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>{children}</View>
}

export function KV({ label, value, tone = 'ink' }: { label: string; value: ReactNode; tone?: ColorToken }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space[3] }}>
      <T v="bodyS" c="ink-muted">{label}</T>
      {typeof value === 'string' ? <T v="numeric" c={tone} tabular>{value}</T> : value}
    </View>
  )
}
