import { fmtDateTime, methodLabel, money, tabTotals, type State, type Tab } from '@resto/core'

const W = 720
const PAD = 56

export async function receiptPng(s: State, tab: Tab) {
  await document.fonts.ready
  const t = tabTotals(s, tab)
  const lines = tab.lines.filter((l) => l.state !== 'voided')
  type Kind = 'item' | 'mod' | 'sum' | 'total' | 'pay'
  const rows: [string, string, Kind][] = []
  for (const l of lines) {
    rows.push([`${l.qty} × ${l.name}`, money(s, l.price * l.qty), 'item'])
    if (l.mods) rows.push([l.mods, '', 'mod'])
  }
  rows.push(['Subtotal', money(s, t.subtotal), 'sum'])
  if (t.discount) rows.push(['Discount', `−${money(s, t.discount)}`, 'sum'])
  if (t.serviceCharge) rows.push(['Service charge', money(s, t.serviceCharge), 'sum'])
  rows.push(['Total', money(s, t.total), 'total'])
  for (const p of tab.payments) rows.push([`Paid by ${methodLabel(p.method).toLowerCase()}`, money(s, p.amount), 'pay'])
  const H = 300 + rows.length * 44 + 120
  const c = document.createElement('canvas')
  const dpr = 2
  c.width = W * dpr
  c.height = H * dpr
  const g = c.getContext('2d')!
  g.scale(dpr, dpr)
  g.fillStyle = '#f7f7f6'
  g.fillRect(0, 0, W, H)
  g.fillStyle = '#ffffff'
  g.beginPath()
  g.roundRect(24, 24, W - 48, H - 48, 32)
  g.fill()
  g.fillStyle = '#df5f7f'
  g.beginPath()
  g.roundRect(PAD, 64, 56, 56, 16)
  g.fill()
  g.fillStyle = '#ffffff'
  g.font = '600 34px "Season Mix", Georgia, serif'
  g.textAlign = 'center'
  g.fillText(s.settings.restaurant.charAt(0).toUpperCase(), PAD + 28, 104)
  g.textAlign = 'left'
  g.fillStyle = '#18181b'
  g.font = '500 34px "Season Mix", Georgia, serif'
  g.fillText(s.settings.restaurant, PAD + 76, 98)
  g.fillStyle = '#62626a'
  g.font = '400 18px "Haffer XH", Arial, sans-serif'
  g.fillText(s.settings.address, PAD + 76, 124)
  g.fillText(`Bill #${tab.billNo} · ${tab.tableLabel ? `Table ${tab.tableLabel}` : 'Counter'} · ${fmtDateTime(tab.closedAt ?? tab.openedAt)}`, PAD, 180)
  g.strokeStyle = '#d4d4d1'
  g.setLineDash([6, 6])
  g.beginPath()
  g.moveTo(PAD, 210)
  g.lineTo(W - PAD, 210)
  g.stroke()
  g.setLineDash([])
  let y = 256
  for (const [label, value, kind] of rows) {
    if (kind === 'total') {
      g.strokeStyle = '#e9e9e7'
      g.beginPath()
      g.moveTo(PAD, y - 30)
      g.lineTo(W - PAD, y - 30)
      g.stroke()
    }
    g.fillStyle = kind === 'mod' || kind === 'pay' || kind === 'sum' ? '#62626a' : '#18181b'
    g.font = kind === 'total' ? '500 28px "Haffer XH", Arial, sans-serif' : kind === 'mod' ? '400 16px "Haffer XH", Arial, sans-serif' : '400 20px "Haffer XH", Arial, sans-serif'
    g.textAlign = 'left'
    g.fillText(label, kind === 'mod' ? PAD + 24 : PAD, kind === 'mod' ? y - 14 : y)
    g.textAlign = 'right'
    g.fillText(value, W - PAD, y)
    y += kind === 'mod' ? 24 : 44
  }
  g.textAlign = 'center'
  g.fillStyle = '#62626a'
  g.font = '400 18px "Haffer XH", Arial, sans-serif'
  g.fillText('Thank you for dining with us.', W / 2, y + 40)
  g.font = '400 14px "Haffer XH", Arial, sans-serif'
  g.fillStyle = '#a0a0a8'
  g.fillText('Powered by Octate Studio', W / 2, y + 70)
  return new Promise<Blob>((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new Error('empty'))), 'image/png'))
}

export async function saveReceipt(s: State, tab: Tab) {
  const blob = await receiptPng(s, tab)
  const name = `${s.settings.restaurant.toLowerCase()}-bill-${tab.billNo}.png`
  const file = new File([blob], name, { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title: `Bill ${tab.billNo}` }).catch(() => {})
    return
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
