'use client'

import { Clock, MapPin, Phone } from 'lucide-react'
import { currentUser, fmtDateLong, fmtTime, useStore } from '@resto/core'
import { useMounted, BASE } from '@/lib/web'
import { Shell, Sticker } from '@/components/ui'
import { MenuBrowser } from '@/components/menu'

function openNow(opens: string, closes: string) {
  const n = new Date()
  const mins = n.getHours() * 60 + n.getMinutes()
  const [oh, om] = opens.split(':').map(Number)
  const [ch, cm] = closes.split(':').map(Number)
  return mins >= oh! * 60 + om! && mins < ch! * 60 + cm!
}

export default function Home() {
  const s = useStore()
  const mounted = useMounted()
  if (!mounted) return <div className="g-shell" />
  const user = currentUser(s)
  const open = openNow(s.settings.opensAt, s.settings.closesAt)
  return (
    <Shell right={<a className="m-btn m-btn-sm m-btn-secondary" href={`${BASE}/me`}>{user ? `${user.points} points` : 'Sign in'}</a>}>
      <section className="g-hero is-center m-pat m-pat-doodle">
        <span className="m-sticker m-sticker-r m-sticker-sunrise">{open ? 'Open now' : 'Closed now'}</span>
        <div className="g-hero-stick">
          <Sticker art="momo" size={92} />
          <Sticker art="thukpa" size={108} />
          <Sticker art="chiya" size={92} />
        </div>
        <h1>Momo, Thakali sets and chiya in Jhamsikhel.</h1>
        <p>Scan the QR code on your table to order from your phone. Sign in to collect points on every bill and book a table.</p>
        <a className="m-btn m-btn-primary m-btn-lg m-btn-block" href={`${BASE}/me#book`}>Book a table</a>
      </section>

      <section className="g-section" aria-labelledby="visit">
        <h2 id="visit">Visit</h2>
        <div className="g-rounds">
          <a className="g-round" href={`https://maps.google.com/?q=${encodeURIComponent(`${s.settings.restaurant}, ${s.settings.address}`)}`} target="_blank" rel="noreferrer"><span><MapPin /></span><span>Directions</span></a>
          <a className="g-round" href={`tel:${s.settings.phone.replace(/[^\d+]/g, '')}`}><span><Phone /></span><span>Call</span></a>
          <span className="g-round"><span><Clock /></span><span>{s.settings.opensAt}–{s.settings.closesAt}</span></span>
        </div>
        <p className="g-muted" style={{ margin: 0, textAlign: 'center' }}>{s.settings.address}</p>
      </section>

      {s.specials.length > 0 && (
        <section className="g-section" aria-labelledby="events">
          <h2 id="events">Coming up</h2>
          {s.specials.map((sp) => (
            <a key={sp.id} className="g-card" href={`${BASE}/me?special=${sp.id}#book`} style={{ textDecoration: 'none' }}>
              <div className="g-split">
                <div>
                  <span className="m-label">{fmtDateLong(sp.at)} · {fmtTime(sp.at)}</span>
                  <h3>{sp.title}</h3>
                </div>
                <Sticker art={sp.art} size={72} />
              </div>
              <p className="g-muted">{sp.body}</p>
            </a>
          ))}
        </section>
      )}

      <section className="g-section" aria-labelledby="menu">
        <h2 id="menu">Menu</h2>
        <MenuBrowser user={user} />
      </section>
    </Shell>
  )
}
