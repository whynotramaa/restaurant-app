import { View } from 'react-native'
import { fmtDateLong, isToday, methodLabel, pctChange, PAY_METHODS, todaySales, type State } from '@resto/core'
import { Perforation, T } from '@/components'
import { ThemeScope, useTheme } from '@/theme'
import { useMoney } from '@/lib/money'

type Today = ReturnType<typeof todaySales>

function headline(sales: number, lastSales: number | undefined, day: string) {
  if (!lastSales) return `A day in the books, ${day}`
  const d = pctChange(sales, lastSales)
  if (d >= 10) return `A strong ${day}`
  if (d <= -10) return `A quiet ${day}`
  return `A steady ${day}`
}

function Body({ s, t, lastSales, hole }: { s: State; t: Today; lastSales?: number; hole: string }) {
  const { c } = useTheme()
  const { m } = useMoney()
  const shift = s.shifts.find((x) => x.closedAt && isToday(x.closedAt))
  const diff = shift && shift.counted !== undefined && shift.expected !== undefined ? shift.counted - shift.expected : undefined
  const day = new Date().toLocaleDateString('en-GB', { weekday: 'long' })
  const avg = t.paid.length ? Math.round(t.sales / t.paid.length) : 0
  const mixText = PAY_METHODS.filter((k) => t.byMethod[k] > 0)
    .map((k) => `${methodLabel(k).toLowerCase()} ${t.sales ? Math.round((t.byMethod[k] / t.sales) * 100) : 0}%`)
    .join(', ')
  const cash = diff === undefined ? 'The cash shift has not been counted yet.' : diff === 0 ? 'The cash count matched.' : `The cash count was ${m(Math.abs(diff))} ${diff < 0 ? 'short' : 'over'}.`
  const rows: [string, string][] = [['Bills', String(t.paid.length)], ['Guests', String(t.covers)], ['Average bill', m(avg)], ['Discounts', m(t.discounts)], ['Items removed', String(t.voids)]]
  return (
    <View style={{ backgroundColor: c.surface, borderRadius: 18, borderCurve: 'continuous', overflow: 'hidden', boxShadow: '0 1px 2px #00000022, 0 18px 32px -20px #00000066' }}>
      <View style={{ padding: 22, gap: 10 }}>
        <T v="label" c="ink-muted">{`End of day · ${fmtDateLong(new Date())}`}</T>
        <T v="editorial" style={{ fontSize: 28, lineHeight: 36 }}>{headline(t.sales, lastSales, day)}</T>
        <T v="displayM" tabular numberOfLines={1} adjustsFontSizeToFit style={{ lineHeight: 44, paddingTop: 4 }}>{m(t.sales)}</T>
      </View>
      <Perforation hole={hole} line={c['line-strong']} />
      <View style={{ paddingHorizontal: 22, paddingVertical: 14, gap: 10 }}>
        {rows.map(([k, v]) => (
          <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
            <T v="bodyS" c="ink-muted">{k}</T>
            <T v="bodySM" tabular>{v}</T>
          </View>
        ))}
      </View>
      <Perforation hole={hole} line={c['line-strong']} />
      <View style={{ paddingHorizontal: 22, paddingTop: 12, paddingBottom: 22, gap: 6 }}>
        <T v="bodyS" c="ink-muted">{`Paid by ${mixText || 'nothing yet'}.`}</T>
        <T v="bodyS" c="ink-muted">{cash}</T>
      </View>
    </View>
  )
}

export function EndOfDay({ s, t, lastSales }: { s: State; t: Today; lastSales?: number }) {
  const { c } = useTheme()
  return (
    <ThemeScope name="daylight">
      <View>
        <Body s={s} t={t} lastSales={lastSales} hole={c.canvas} />
      </View>
    </ThemeScope>
  )
}
