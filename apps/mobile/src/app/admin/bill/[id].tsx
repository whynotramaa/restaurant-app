import { useState } from 'react'
import { View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import * as Print from 'expo-print'
import { Banknote, Ban, Percent, Printer, Receipt, Split, Trash2, Undo2 } from '@/components/icons'
import { channelLabel, discountLabel, fmtDateTime, fmtTime, isOwner, methodLabel, removeDiscount, requestBill, tabTotals, useStore, voidLine } from '@resto/core'
import type { Line } from '@resto/core'
import { Button, Card, ConfirmSheet, Empty, IconButton, Press, Screen, Status, T, toast } from '@/components'
import { useTheme } from '@/theme'
import { useMoney } from '@/lib/money'
import { DiscountSheet } from '@/views/admin/bills/discount-sheet'
import { PaySheet } from '@/views/admin/bills/pay-sheet'
import { RefundSheet } from '@/views/admin/bills/refund-sheet'
import { receiptHtml } from '@/views/admin/bills/receipt'
import { Origin, STATUS } from '@/views/admin/bills/shared'
import { SplitSheet } from '@/views/admin/bills/split-sheet'
import { MemberCard } from '@/views/admin/bills/member'
import { REASONS_VOID } from '@/views/admin/orders/shared'

function Line2({ l, v, c, bold }: { l: string; v: string; c?: 'success' | 'ink-muted' | 'ink'; bold?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <T v={bold ? 'numeric' : 'bodyS'} c={bold ? 'ink' : 'ink-muted'} style={{ flex: 1 }}>{l}</T>
      <T v={bold ? 'numeric' : 'bodyS'} tabular c={c ?? 'ink'}>{v}</T>
    </View>
  )
}

export default function BillDetail() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const s = useStore()
  const { c } = useTheme()
  const { m } = useMoney()
  const [dlg, setDlg] = useState<'discount' | 'split' | 'pay' | 'refund' | null>(null)
  const [preset, setPreset] = useState<number | undefined>()
  const [voiding, setVoiding] = useState<Line | null>(null)
  const [undisc, setUndisc] = useState(false)
  const t = s.tabs.find((x) => x.id === id)
  if (!t) {
    return (
      <Screen back="Bills" title="Bill">
        <Card>
          <Empty art="ticket" title="Pick a bill" body="Select a bill to see each line and who added it, discount, split, take payment or print." />
        </Card>
      </Screen>
    )
  }
  const tot = tabTotals(s, t)
  const done = t.status === 'paid'
  const [word, token] = STATUS[t.status]!
  const cooking = !!voiding && ['preparing', 'ready', 'served'].includes(voiding.state)
  const needsOk = cooking && !isOwner(s)
  const print = () => Print.printAsync({ html: receiptHtml(s, t) }).catch(() => toast('The receipt could not be printed. Check the printer and try again.', { tone: 'danger' }))
  const heading = t.kind === 'credit_note' ? t.name : t.tableLabel ? `Table ${t.tableLabel}` : t.name

  return (
    <Screen back="Bills" title={heading || `Order #${t.no}`} eyebrow={`${channelLabel(t.channel)} · ${fmtDateTime(t.openedAt)}`} sub={`${t.billNo ? `Bill #${t.billNo}` : `Order #${t.no}, numbered when paid`}${t.guests ? ` · ${t.guests} guests` : ''}`}>
      <Status token={t.kind === 'credit_note' ? 'pop-sky' : token}>{t.kind === 'credit_note' ? 'Credit note' : word}</Status>

      <MemberCard t={t} />

      <Card>
        {t.lines.map((l, i) => (
          <View key={l.id} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, opacity: l.state === 'voided' ? 0.55 : 1, paddingBottom: i === t.lines.length - 1 ? 0 : 12, borderBottomWidth: i === t.lines.length - 1 ? 0 : 1, borderBottomColor: c.line }}>
            <View style={{ flex: 1, gap: 6 }}>
              <T v="bodySM" strike={l.state === 'voided'}>
                <T v="bodySM" tabular>{l.qty} ×</T> {l.name}
                {l.mods ? <T v="bodySM" c="ink-muted">{` · ${l.mods}`}</T> : null}
              </T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                <Origin l={l} />
                <T v="caption" c="ink-faint">{fmtTime(l.at)}</T>
                {l.state === 'voided' ? <T v="caption" c="danger">Voided · {l.voidReason}</T> : null}
              </View>
            </View>
            <T v="numeric" tabular>{m(l.price * l.qty)}</T>
            {!done && l.state !== 'voided' && t.kind === 'bill' ? <IconButton label={`Remove ${l.name}`} size={44} icon={(p) => <Ban {...p} />} tone={c['ink-muted']} onPress={() => setVoiding(l)} /> : null}
          </View>
        ))}
      </Card>

      <Card>
        <Line2 l="Subtotal" v={m(tot.subtotal)} />
        {tot.discount > 0 ? (
          <View style={{ gap: 6 }}>
            <Line2 l={`Discount ${discountLabel(s, t.discount)} · ${t.discount?.reason ?? ''}`} v={`−${m(tot.discount)}`} c="success" />
            {!done ? (
              <Press onPress={() => setUndisc(true)} accessibilityLabel="Remove discount" hitSlop={10} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', height: 28 }}>
                <Trash2 size={14} color={c.danger} />
                <T v="caption" c="danger">Remove discount</T>
              </Press>
            ) : null}
          </View>
        ) : null}
        {tot.serviceCharge > 0 ? <Line2 l={`Service charge ${s.settings.serviceChargeBps / 100}%`} v={m(tot.serviceCharge)} /> : null}
        {tot.rounding !== 0 ? <Line2 l="Rounding" v={m(tot.rounding, true)} /> : null}
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
          <T v="numeric">Total</T>
          <T v="displayM" tabular>{m(tot.total)}</T>
        </View>
        {t.payments.map((p) => (
          <Line2 key={p.id} l={`${methodLabel(p.method)} · ${p.by} · ${fmtTime(p.at)}${p.ref ? ` · ${p.ref}` : ''}`} v={m(p.amount)} />
        ))}
        {!done && tot.paid > 0 ? <Line2 l="Left to pay" v={m(tot.due)} bold /> : null}
      </Card>

      {t.kind === 'bill' &&
        (done ? (
          <View style={{ gap: 12 }}>
            <Button label="Print receipt" icon={(p) => <Printer {...p} />} block onPress={print} />
            <Button variant="danger" label={isOwner(s) ? 'Issue refund' : 'Ask to refund'} icon={(p) => <Undo2 {...p} />} block onPress={() => setDlg('refund')} />
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            <Button variant="primary" size="lg" block label={`Record payment · ${m(tot.due)}`} icon={(p) => <Banknote {...p} />} disabled={tot.items === 0} onPress={() => { setPreset(undefined); setDlg('pay') }} />
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ flex: 1 }}><Button block label="Add discount" icon={(p) => <Percent {...p} />} onPress={() => setDlg('discount')} /></View>
              <View style={{ flex: 1 }}><Button block label="Split bill" icon={(p) => <Split {...p} />} onPress={() => setDlg('split')} /></View>
            </View>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              {t.status === 'open' ? <View style={{ flex: 1 }}><Button variant="ghost" block label="Request bill" icon={(p) => <Receipt {...p} />} onPress={() => { requestBill(t.id); toast('Bill requested.') }} /></View> : null}
              <View style={{ flex: 1 }}><Button variant="ghost" block label="Print bill" icon={(p) => <Printer {...p} />} onPress={print} /></View>
            </View>
          </View>
        ))}

      <DiscountSheet open={dlg === 'discount'} onClose={() => setDlg(null)} t={t} />
      <SplitSheet open={dlg === 'split'} onClose={() => setDlg(null)} t={t} onPay={(v) => { setPreset(v); setDlg('pay') }} />
      <PaySheet open={dlg === 'pay'} onClose={() => setDlg(null)} t={t} preset={preset} />
      <RefundSheet open={dlg === 'refund'} onClose={() => setDlg(null)} t={t} />
      <ConfirmSheet
        open={undisc}
        onClose={() => setUndisc(false)}
        title="Remove the discount?"
        body={`The bill goes back up by ${m(tot.discount)}. You can add a new discount after.`}
        confirm="Remove discount"
        keepLabel="Keep it"
        danger
        onConfirm={() => {
          removeDiscount(t.id)
          toast('Discount removed.')
        }}
      />
      <ConfirmSheet
        open={!!voiding}
        onClose={() => setVoiding(null)}
        title={voiding ? `Remove ${voiding.qty} × ${voiding.name}?` : ''}
        body={needsOk ? 'Cooking has started, so the owner has to OK this. The item stays on the bill until then.' : 'The item comes off the bill. The kitchen sees the cancellation.'}
        confirm={needsOk ? 'Ask the owner' : 'Remove item'}
        keepLabel="Keep item"
        note="Logged with your name and reason."
        danger
        reasonLabel="Reason"
        reasons={REASONS_VOID}
        onConfirm={(reason) => {
          if (!voiding) return
          const r = voidLine(t.id, voiding.id, reason)
          toast(r.msg, { tone: r.ok || r.requested ? 'success' : 'danger' })
        }}
      />
    </Screen>
  )
}
