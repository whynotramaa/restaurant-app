'use client'

import { memo, useMemo, useState } from 'react'
import { Minus, Plus, TriangleAlert } from 'lucide-react'
import { ALLERGENS, ART, allergensIn, dietOk, money, useStore, type DraftLine, type MenuItem, type User } from '@resto/core'
import { reduced } from '@/lib/web'
import { Art, Diet, Sheet, Spice, Sticker } from './ui'

const DIET = [
  { v: 'all', label: 'everything' },
  { v: 'veg', label: 'veg only' },
  { v: 'nonveg', label: 'non-veg only' },
] as const
const HEAT = [
  { v: 'any', label: 'any heat' },
  { v: 'mild', label: 'mild' },
  { v: 'hot', label: 'spicy' },
] as const

export function flyToCart(from: HTMLElement, art: string) {
  const to = document.querySelector('.m-cartbar')
  if (!to || reduced()) return
  const a = from.getBoundingClientRect()
  const b = to.getBoundingClientRect()
  const el = document.createElement('div')
  el.className = 'm-fly'
  el.innerHTML = `<svg class="m-art" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ART[art] ?? ''}</svg>`
  el.style.left = `${a.left + a.width / 2 - 24}px`
  el.style.top = `${a.top + a.height / 2 - 24}px`
  document.body.appendChild(el)
  const dx = b.left + 40 - (a.left + a.width / 2)
  const dy = b.top + b.height / 2 - (a.top + a.height / 2)
  el.animate(
    [
      { transform: 'translate(0, 0) scale(1)', opacity: 1 },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 80}px) scale(1.1)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(.4)`, opacity: 0.2 },
    ],
    { duration: 620, easing: 'cubic-bezier(.22,1,.36,1)' },
  ).onfinish = () => el.remove()
}

export function MenuBrowser({ user, onAdd, lockedNote }: { user?: User; onAdd?: (line: DraftLine, from: HTMLElement) => void; lockedNote?: string }) {
  const menu = useStore((x) => x.menu)
  const categories = useStore((x) => x.categories)
  const veggie = user && user.diet !== 'nonveg' && user.diet !== 'halal'
  const [diet, setDiet] = useState<(typeof DIET)[number]['v']>(veggie ? 'veg' : 'all')
  const [heat, setHeat] = useState<(typeof HEAT)[number]['v']>('any')
  const [open, setOpen] = useState<MenuItem>()
  const cats = useMemo(() => {
    const liked = user?.likes ?? []
    return [...categories].sort((a, b) => Number(liked.includes(b.id)) - Number(liked.includes(a.id)) || a.order - b.order)
  }, [categories, user?.likes])
  const fits = (m: MenuItem) => {
    if (diet === 'veg' && (user ? !dietOk(m, user.diet) : m.diet !== 'veg')) return false
    if (diet === 'nonveg' && m.diet !== 'nonveg') return false
    if (heat === 'mild' && m.spice > 1) return false
    if (heat === 'hot' && m.spice < 2) return false
    return true
  }
  const cycle = <T extends { v: string }>(list: readonly T[], cur: string) => list[(list.findIndex((x) => x.v === cur) + 1) % list.length]!.v as T['v']
  const sections = cats.map((c) => ({ c, items: menu.filter((m) => m.categoryId === c.id && fits(m)) })).filter((x) => x.items.length)

  return (
    <div className="g-section">
      <p className="m-sentence g-filter">
        Show me{' '}
        <button type="button" className="m-var" onClick={() => setDiet(cycle(DIET, diet))} aria-label={`Diet: ${DIET.find((d) => d.v === diet)!.label}. Change`}>
          <span>{DIET.find((d) => d.v === diet)!.label}</span>
        </button>{' '}
        at{' '}
        <button type="button" className="m-var" onClick={() => setHeat(cycle(HEAT, heat))} aria-label={`Heat: ${HEAT.find((d) => d.v === heat)!.label}. Change`}>
          <span>{HEAT.find((d) => d.v === heat)!.label}</span>
        </button>
      </p>
      <nav className="g-cats" aria-label="Menu categories">
        {sections.map(({ c, items }) => (
          <a key={c.id} className="g-cat" href={`#cat-${c.id}`} aria-label={`${c.name}, ${items.length} dishes`}>
            <span className="g-cat-art"><Art name={items[0]!.art} /></span>
            <span>{c.name}</span>
          </a>
        ))}
      </nav>
      {user?.allergies.length ? <div className="m-banner">Dishes with {user.allergies.map((a) => ALLERGENS[a].toLowerCase()).join(', ')} are marked in red. Tell your server about a serious allergy too.</div> : null}
      {sections.length ? (
        sections.map(({ c, items }) => (
          <section key={c.id} id={`cat-${c.id}`} className="g-menu-cat" aria-label={c.name}>
            <h3>{c.name}</h3>
            <div className="g-dishes">
              {items.map((m) => (
                <Dish key={m.id} item={m} user={user} onOpen={setOpen} />
              ))}
            </div>
          </section>
        ))
      ) : (
        <div className="g-card">
          <h3>Nothing matches</h3>
          <p className="g-muted">Tap the coloured words above to widen the filter.</p>
        </div>
      )}
      <ItemSheet item={open} user={user} onClose={() => setOpen(undefined)} onAdd={onAdd} lockedNote={lockedNote} />
    </div>
  )
}

const Dish = memo(function Dish({ item, user, onOpen }: { item: MenuItem; user?: User; onOpen: (m: MenuItem) => void }) {
  const settings = useStore((x) => x.settings)
  const allergies = allergensIn(item, user)
  return (
    <button type="button" className="g-dish" onClick={() => onOpen(item)} disabled={!item.available} aria-label={`${item.name}, ${money({ settings }, item.price)}${allergies.length ? `, contains ${allergies.join(', ')}` : ''}${item.available ? '' : ', sold out'}`}>
      {allergies.length ? <span className="g-dish-warn" aria-hidden="true"><TriangleAlert size={14} /></span> : null}
      {item.popular && item.available ? <span className="m-sticker m-sticker-s m-sticker-rose g-dish-pop">Popular</span> : null}
      <Sticker art={item.art} size={104} />
      <span className="g-dish-name"><Diet veg={item.diet === 'veg'} />{item.name}</span>
      <span className="g-split">
        <span className="m-item-price">{money({ settings }, item.price)}</span>
        {!item.available ? <small className="g-muted">Sold out</small> : item.spice ? <Spice level={item.spice} /> : item.memberOnly ? <small className="g-muted">Members</small> : null}
      </span>
    </button>
  )
})

function ItemSheet({ item, user, onClose, onAdd, lockedNote }: { item?: MenuItem; user?: User; onClose: () => void; onAdd?: (line: DraftLine, from: HTMLElement) => void; lockedNote?: string }) {
  const s = useStore()
  const [qty, setQty] = useState(1)
  const [picked, setPicked] = useState<Record<string, string[]>>({})
  const [note, setNote] = useState('')
  const [warned, setWarned] = useState(false)
  const [last, setLast] = useState<string>()
  const [shown, setShown] = useState<MenuItem>()
  if (item && item.id !== last) {
    setLast(item.id)
    setShown(item)
    setQty(1)
    setPicked({})
    setNote('')
    setWarned(false)
  }
  const m = shown
  if (!m) return <Sheet open={false} onClose={onClose} title="Dish"><div /></Sheet>
  const groups = s.modGroups.filter((g) => m.modGroupIds.includes(g.id))
  const options = groups.flatMap((g) => g.options.filter((o) => picked[g.id]?.includes(o.id)))
  const extra = options.reduce((a, o) => a + o.price, 0)
  const missing = groups.find((g) => (picked[g.id]?.length ?? 0) < g.min)
  const allergies = allergensIn(m, user)
  const pick = (gid: string, oid: string, max: number) =>
    setPicked((p) => {
      const cur = p[gid] ?? []
      if (cur.includes(oid)) return { ...p, [gid]: cur.filter((x) => x !== oid) }
      return { ...p, [gid]: max === 1 ? [oid] : cur.length >= max ? cur : [...cur, oid] }
    })
  const add = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (allergies.length && !warned) return setWarned(true)
    onAdd?.({ itemId: m.id, qty, mods: options.map((o) => o.name).join(', ') || undefined, extra, note: note.trim() || undefined, course: 1 }, e.currentTarget)
    onClose()
  }
  return (
    <Sheet
      open={!!item}
      onClose={onClose}
      title={m.name}
      footer={
        onAdd ? (
          <>
            <div className="m-stepper g-qty" role="group" aria-label="Quantity">
              <button type="button" aria-label="One fewer" disabled={qty <= 1} onClick={() => setQty(qty - 1)}><Minus size={18} /></button>
              <output aria-live="polite">{qty}</output>
              <button type="button" aria-label="One more" disabled={qty >= 20} onClick={() => setQty(qty + 1)}><Plus size={18} /></button>
            </div>
            <button type="button" className={`m-btn m-btn-lg ${warned ? 'm-btn-danger' : 'm-btn-primary'}`} style={{ flex: 1 }} disabled={!!missing} onClick={add}>
              {missing ? `Choose ${missing.name.toLowerCase()}` : warned ? 'Add anyway' : `Add · ${money(s, (m.price + extra) * qty)}`}
            </button>
          </>
        ) : (
          <p className="g-muted" style={{ margin: 0 }}>{lockedNote ?? 'Scan the QR code on your table to order.'}</p>
        )
      }
    >
      <div className="g-sheet-hero">
        <Sticker art={m.art} size={160} />
        <p className="g-muted">{m.description}</p>
        <div className="g-inline" style={{ justifyContent: 'center' }}>
          <span className="m-pill"><Diet veg={m.diet === 'veg'} /> {money(s, m.price)}</span>
          <span className="m-pill">{m.prepMin} min</span>
          {m.spice ? <span className="m-pill"><Spice level={m.spice} /></span> : null}
        </div>
      </div>
      {allergies.length ? (
        <div className="m-banner is-danger">
          <TriangleAlert className="m-ico" />
          <span>Contains {allergies.map((a) => ALLERGENS[a].toLowerCase()).join(' and ')}, which you listed as an allergy.{warned ? ' Tap Add anyway to order it, and tell your server.' : ''}</span>
        </div>
      ) : m.allergens?.length ? (
        <p className="g-muted" style={{ margin: 0 }}>Contains {m.allergens.map((a) => ALLERGENS[a].toLowerCase()).join(', ')}.</p>
      ) : null}
      {onAdd &&
        groups.map((g) => (
          <fieldset key={g.id} className="g-field" style={{ border: 0, padding: 0, margin: 0 }}>
            <span>{g.name} <small>{g.min ? (g.max === 1 ? 'Pick one' : `Pick ${g.min} to ${g.max}`) : 'Optional'}</small></span>
            <div className="g-opts">
              {g.options.map((o) => (
                <button key={o.id} type="button" className="g-opt" role={g.max === 1 ? 'radio' : 'checkbox'} aria-checked={!!picked[g.id]?.includes(o.id)} onClick={() => pick(g.id, o.id, g.max)}>
                  <span>{o.name}</span>
                  <small>{o.price ? `+${money(s, o.price)}` : 'Included'}</small>
                </button>
              ))}
            </div>
          </fieldset>
        ))}
      {onAdd ? (
        <label className="g-field">
          <span>Note for the kitchen</span>
          <input className="m-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Less oil, no coriander" />
        </label>
      ) : null}
    </Sheet>
  )
}
