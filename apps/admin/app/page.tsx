import Link from 'next/link'
import { ArrowRight, Check, Heart, Minus } from 'lucide-react'
import { Pattern } from '@/components/pattern'
import { BrandMark } from '@/components/brand'
import { ART } from '@resto/core/art'

const NAV = [
  { href: '#service', label: 'Service' },
  { href: '#money', label: 'Bills and cash' },
  { href: '#stock', label: 'Stock' },
  { href: '#compare', label: 'Why switch' },
  { href: '#day', label: 'A day at Puzzles' },
]

const STATS = [
  { n: '18', label: 'screens, from the floor plan to the ledger' },
  { n: '6', label: 'table states, each with its own colour' },
  { n: '4', label: 'ways to pay, tracked apart to the rupee' },
  { n: '0', label: 'passwords. Sign in with a six-digit code' },
]

const HOTSPOTS = [
  { x: 20.5, y: 24.4, n: 1, label: 'Discounts, voids and refunds wait for your approval' },
  { x: 20.5, y: 34.4, n: 2, label: 'Today’s sales, bills and covers against last week' },
  { x: 21.5, y: 53.4, n: 3, label: '30 days of sales, the previous period dashed behind' },
  { x: 73.5, y: 53.4, n: 4, label: 'How guests paid, split by method' },
]

const TABLE_STATES = [
  { key: 'free', label: 'Free' },
  { key: 'reserved', label: 'Reserved' },
  { key: 'seated', label: 'Seated' },
  { key: 'ordered', label: 'Ordered' },
  { key: 'bill', label: 'Wants the bill' },
  { key: 'cleaning', label: 'Cleaning' },
]

const PAYMENTS = [
  { label: 'QR', share: 46, tint: 'var(--pop-rose)' },
  { label: 'Cash', share: 31, tint: 'var(--pop-sky)' },
  { label: 'Card', share: 15, tint: 'var(--pop-mint)' },
  { label: 'Credit', share: 8, tint: 'var(--pop-butter)' },
]

const COMPARE = [
  { topic: 'Orders', before: 'Paper slips and a shout to the kitchen', after: 'Sent from the counter, tracked to served' },
  { topic: 'Bills', before: 'Totals added by hand, discounts on trust', after: 'Every line signed, discounts within your limits' },
  { topic: 'Cash', before: 'The drawer is counted against a guess', after: 'Blind count against what the system expects' },
  { topic: 'Stock', before: 'You find out it ran out mid-service', after: 'A running-low list before it happens' },
  { topic: 'Accounts', before: 'Rent and salaries in a notebook', after: 'Payables with due dates and reminders' },
]

const GALLERY = [
  { shot: 'orders', title: 'Orders', body: 'Open tickets by table and channel.' },
  { shot: 'bills', title: 'Bills', body: 'Who added what, and how it was paid.' },
  { shot: 'payables', title: 'To pay', body: 'Rent, utilities and salaries with due dates.' },
  { shot: 'reports', title: 'Reports', body: 'Sales, best sellers and busy hours.' },
]

const DAY = [
  { time: '10:30', at: 0, title: 'Open the cash shift', body: 'Count the float in. The drawer is yours until close.' },
  { time: '12:00', at: 12, title: 'Lunch service', body: 'Seat tables, send orders, watch the floor fill and empty.' },
  { time: '16:00', at: 44, title: 'Receive the delivery', body: 'Check the goods against the purchase order.' },
  { time: '19:30', at: 72, title: 'Dinner rush', body: 'Bills asked for show up in rose. Nobody waits for the check.' },
  { time: '23:00', at: 100, title: 'Close the drawer', body: 'Blind count, approve the difference, see the takings.' },
]

function Shot({ name, alt, crop, priority }: { name: string; alt: string; crop?: boolean; priority?: boolean }) {
  return (
    <figure className={crop ? 'a-shot is-crop' : 'a-shot'}>
      <img src={`/shots/${name}.webp`} alt={alt} width={2880} height={1800} loading={priority ? 'eager' : 'lazy'} decoding="async" />
    </figure>
  )
}

function Food({ name, className }: { name: string; className?: string }) {
  return (
    <svg
      className={`a-food ${className ?? ''}`}
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: ART[name] }}
    />
  )
}

function SectionHead({ n, eyebrow, title, body }: { n: string; eyebrow: string; title: string; body: string }) {
  return (
    <div className="a-land-sec-head">
      <span className="a-land-index a-num">{n}</span>
      <div>
        <p className="a-eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
      </div>
      <p className="a-land-lede">{body}</p>
    </div>
  )
}

function Points({ items }: { items: string[] }) {
  return (
    <ul className="a-land-points">
      {items.map((p) => (
        <li key={p}>
          <Check aria-hidden="true" />
          {p}
        </li>
      ))}
    </ul>
  )
}

function TableCycle() {
  const r = 120
  return (
    <figure className="a-land-figure">
      <svg viewBox="0 0 360 320" className="a-land-diagram" role="img" aria-label="A table moves through six states: free, reserved, seated, ordered, wants the bill, cleaning, then free again">
        <circle cx="180" cy="160" r={r} className="d-line d-dash" />
        <circle cx="180" cy="160" r="44" className="d-line" />
        <text x="180" y="156" className="d-label d-mid">Table 7</text>
        <text x="180" y="174" className="d-small d-mid">4 seats</text>
        {TABLE_STATES.map((s, i) => {
          const a = (i / TABLE_STATES.length) * Math.PI * 2 - Math.PI / 2
          const x = 180 + Math.cos(a) * r
          const y = 160 + Math.sin(a) * r
          const lx = 180 + Math.cos(a) * (r + 22)
          const ly = 160 + Math.sin(a) * (r + 22)
          const anchor = Math.abs(Math.cos(a)) < 0.2 ? 'middle' : Math.cos(a) > 0 ? 'start' : 'end'
          return (
            <g key={s.key}>
              <circle cx={x} cy={y} r="7" style={{ fill: `var(--status-${s.key})` }} />
              <text x={lx} y={ly + 4} textAnchor={anchor} className="d-label">{s.label}</text>
            </g>
          )
        })}
        <path d="M296 112 l6 -10 l4 12" className="d-line" />
      </svg>
      <figcaption>Every table runs the same loop. The floor plan colours it so you can read the room at a glance.</figcaption>
    </figure>
  )
}

function OrderFlow() {
  const steps = ['Counter', 'Kitchen', 'Pass', 'Table']
  return (
    <svg viewBox="0 0 560 96" className="a-land-diagram a-land-flow" role="img" aria-label="An order moves from the counter to the kitchen, the pass and the table">
      {steps.map((s, i) => {
        const x = 16 + i * 176
        return (
          <g key={s}>
            <rect x={x} y="24" width="120" height="48" rx="24" className={i === 1 ? 'd-line d-accent' : 'd-line'} />
            <text x={x + 60} y="53" className="d-label d-mid">{s}</text>
            {i < steps.length - 1 && <path d={`M${x + 128} 48 h40 m-6 -5 l6 5 l-6 5`} className="d-line" />}
          </g>
        )
      })}
      <text x="16" y="14" className="d-small">sent</text>
      <text x="368" y="14" className="d-small">served</text>
    </svg>
  )
}

function CashCount() {
  return (
    <div className="a-land-count">
      <div>
        <span className="a-eyebrow">Expected</span>
        <strong className="a-num">रु 48,250</strong>
      </div>
      <span className="a-land-op">−</span>
      <div>
        <span className="a-eyebrow">Counted blind</span>
        <strong className="a-num">रु 48,100</strong>
      </div>
      <span className="a-land-op">=</span>
      <div className="is-diff">
        <span className="a-eyebrow">Difference</span>
        <strong className="a-num">रु 150</strong>
      </div>
    </div>
  )
}

function PaySplit() {
  return (
    <div className="a-land-split" role="img" aria-label="Payments split by method: QR 46%, cash 31%, card 15%, credit 8%">
      <div className="a-land-split-bar">
        {PAYMENTS.map((p) => (
          <span key={p.label} style={{ flexGrow: p.share, background: p.tint }} />
        ))}
      </div>
      <div className="a-land-split-legend">
        {PAYMENTS.map((p) => (
          <span key={p.label}>
            <i style={{ background: p.tint }} />
            {p.label}
            <b className="a-num">{p.share}%</b>
          </span>
        ))}
      </div>
    </div>
  )
}

function StockLine() {
  return (
    <figure className="a-land-figure">
      <svg viewBox="0 0 520 240" className="a-land-diagram" role="img" aria-label="Mutton stock falls through the week, crosses the minimum on Thursday, and a purchase order refills it">
        <path d="M40 200 H500" className="d-line" />
        <path d="M40 20 V200" className="d-line" />
        <path d="M40 140 H500" className="d-line d-dash d-accent" />
        <text x="496" y="132" textAnchor="end" className="d-small d-accent-text">minimum 8 kg</text>
        <path d="M40 48 L110 70 L180 92 L250 120 L300 152 L330 160 L330 52 L400 74 L470 96" className="d-line d-thick" />
        <circle cx="300" cy="152" r="6" className="d-dot-accent" />
        <path d="M300 152 V214" className="d-line d-dash" />
        <rect x="236" y="214" width="128" height="24" rx="12" className="d-line" />
        <text x="300" y="230" className="d-small d-mid">Purchase order</text>
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => (
          <text key={d} x={40 + i * 72} y="16" className="d-small">{d}</text>
        ))}
      </svg>
      <figcaption>Stock drops as dishes sell. Cross the minimum and it lands on the running-low list, one tap from an order.</figcaption>
    </figure>
  )
}

export default function Landing() {
  return (
    <div className="a-land">
      <header className="a-land-nav">
        <Link href="/" className="a-row" aria-label="Puzzles home">
          <BrandMark />
          <span className="a-brand-text">
            <strong>Puzzles</strong>
            <span>Jhamsikhel, Lalitpur</span>
          </span>
        </Link>
        <nav className="a-land-links" aria-label="Sections">
          {NAV.slice(0, 4).map((n) => (
            <a key={n.href} href={n.href}>{n.label}</a>
          ))}
        </nav>
        <Link href="/sign-in" className="m-btn m-btn-secondary">
          <span className="m-btn-label">Sign in</span>
        </Link>
      </header>

      <main>
        <section className="a-land-hero">
          <Food name="momo" className="is-hero-1" />
          <Food name="chiya" className="is-hero-2" />
          <Food name="thukpa" className="is-hero-3" />
          <p className="a-eyebrow">For the owner and managers of Puzzles</p>
          <h1>
            The whole restaurant, <em>on one screen.</em>
          </h1>
          <p className="a-land-hero-sub">Momo to monthly rent. See tonight&apos;s floor, settle bills, close the cash drawer and know what you owe, without leaving the counter.</p>
          <div className="a-land-cta">
            <Link href="/sign-in" className="m-btn m-btn-primary m-btn-lg">
              <span className="m-btn-label">
                Sign in to the dashboard
                <ArrowRight aria-hidden="true" />
              </span>
            </Link>
            <a href="#service" className="m-btn m-btn-ghost m-btn-lg">
              <span className="m-btn-label">See what&apos;s inside</span>
            </a>
          </div>
        </section>

        <section className="a-land-hero-shot" aria-label="The dashboard">
          <div className="a-land-annotated">
            <Shot name="dashboard" alt="Puzzles dashboard with today's sales, open bills, a 30-day sales chart and how guests paid" priority />
            {HOTSPOTS.map((h) => (
              <span key={h.n} className="a-land-dot a-num" style={{ left: `${h.x}%`, top: `${h.y}%` }} aria-hidden="true">{h.n}</span>
            ))}
          </div>
          <ol className="a-land-keys">
            {HOTSPOTS.map((h) => (
              <li key={h.n}>
                <span className="a-land-dot is-static a-num" aria-hidden="true">{h.n}</span>
                {h.label}
              </li>
            ))}
          </ol>
        </section>

        <section className="a-land-stats" aria-label="By the numbers">
          {STATS.map((s) => (
            <div key={s.n + s.label}>
              <strong className="a-num">{s.n}</strong>
              <span>{s.label}</span>
            </div>
          ))}
        </section>

        <section id="service" className="a-land-sec">
          <SectionHead n="01" eyebrow="Service" title="Every table, live, from the counter." body="The floor plan shows who is seated, who has ordered and who wants the bill. Orders move from the counter to the kitchen and back without a shout across the room." />
          <div className="a-land-pair">
            <TableCycle />
            <div className="a-land-pair-side">
              <Shot name="floor" alt="Floor screen showing tables by area with their status and time seated" crop />
              <Points items={['Table status with timers and guest requests', 'Counter, takeaway and phone orders in a few taps', 'Kitchen states from sent to served']} />
            </div>
          </div>
          <div className="a-land-panel">
            <p className="a-eyebrow">The path of an order</p>
            <OrderFlow />
          </div>
        </section>

        <section id="money" className="a-land-sec">
          <SectionHead n="02" eyebrow="Bills and cash" title="Bills that add up, drawers that balance." body="Each bill shows who added what. Discounts stay within the limits you set, and the cash shift closes with a blind count so the drawer tells the truth." />
          <div className="a-land-bento">
            <div className="a-land-tile is-wide">
              <Shot name="cash" alt="Cash shift screen with expected cash, counted cash and the difference" crop />
            </div>
            <div className="a-land-tile">
              <h3>A blind count</h3>
              <p>Staff count the drawer without seeing what it should hold. The difference waits for a manager.</p>
              <CashCount />
            </div>
            <div className="a-land-tile">
              <h3>How guests paid</h3>
              <p>QR, cash, card and credit stay apart from the first rupee, so the end of day reconciles itself.</p>
              <PaySplit />
            </div>
            <div className="a-land-tile">
              <h3>Approvals, not trust</h3>
              <Points items={['Split, discount and refund with approval', 'Every line signed with who added it', 'Credit settled against the guest’s account']} />
            </div>
          </div>
        </section>

        <section id="stock" className="a-land-sec">
          <SectionHead n="03" eyebrow="Kitchen and stock" title="Know what runs low before service does." body="Stock levels drop as dishes sell. When mutton or LPG falls under its minimum, it lands on a list you can turn into a purchase order in one go." />
          <div className="a-land-pair is-flip">
            <StockLine />
            <div className="a-land-pair-side">
              <Shot name="stock" alt="Stock screen listing items, quantities on hand and which ones are low" crop />
              <Points items={['Running-low list with minimums', 'Purchase orders to your suppliers', 'Waste and counts that keep costs honest']} />
            </div>
          </div>
        </section>

        <section id="compare" className="a-land-sec">
          <SectionHead n="04" eyebrow="Why switch" title="The same restaurant, with fewer guesses." body="Puzzles already runs on good people. The dashboard gives them a record to work from instead of memory." />
          <div className="a-land-compare" role="table" aria-label="Before and after Puzzles admin">
            <div className="a-land-compare-row is-head" role="row">
              <span role="columnheader" />
              <span role="columnheader">Before</span>
              <span role="columnheader">With the dashboard</span>
            </div>
            {COMPARE.map((c) => (
              <div key={c.topic} className="a-land-compare-row" role="row">
                <strong role="rowheader">{c.topic}</strong>
                <span role="cell" className="is-before"><Minus aria-hidden="true" />{c.before}</span>
                <span role="cell" className="is-after"><Check aria-hidden="true" />{c.after}</span>
              </div>
            ))}
          </div>
        </section>

        <section id="screens" className="a-land-sec">
          <SectionHead n="05" eyebrow="Every screen" title="The rest of the restaurant, one click away." body="Orders, bills, accounts and reports share one sidebar and one search. Press Ctrl K from anywhere." />
          <div className="a-land-gallery">
            {GALLERY.map((g) => (
              <div key={g.shot} className="a-land-gallery-item">
                <Shot name={g.shot} alt={`${g.title} screen`} crop />
                <h3>{g.title}</h3>
                <p>{g.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="day" className="a-land-sec">
          <SectionHead n="06" eyebrow="A day at Puzzles" title="From the float in to the float out." body="Twelve and a half hours, five moments that used to live on paper." />
          <div className="a-land-timeline">
            <div className="a-land-track" aria-hidden="true">
              {DAY.map((d, i) => (
                <span key={d.time} className={i === 3 ? 'is-now' : undefined} style={{ left: `${d.at}%` }} />
              ))}
            </div>
            <ol>
              {DAY.map((d, i) => (
                <li key={d.time} className={i === 3 ? 'is-now' : undefined}>
                  <span className="a-num">{d.time}</span>
                  <strong>{d.title}</strong>
                  <span>{d.body}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="a-land-close">
          <Pattern />
          <Food name="lassi" className="is-close" />
          <h2>Tonight&apos;s service starts here.</h2>
          <p>Sign in with your work email. We send a six-digit code, no password to forget.</p>
          <Link href="/sign-in" className="m-btn m-btn-primary m-btn-lg">
            <span className="m-btn-label">
              Sign in to the dashboard
              <ArrowRight aria-hidden="true" />
            </span>
          </Link>
        </section>
      </main>

      <footer className="a-land-foot">
        <div className="a-land-foot-grid">
          <div className="a-land-foot-brand">
            <span className="a-row">
              <BrandMark />
              <span className="a-brand-text">
                <strong>Puzzles</strong>
                <span>Jhamsikhel Road, Lalitpur</span>
              </span>
            </span>
            <p>The back office for Puzzles. Floor, orders, bills, cash, stock, accounts and reports in one place.</p>
          </div>
          <nav aria-label="Inside the dashboard">
            <h3>Inside</h3>
            {NAV.map((n) => (
              <a key={n.href} href={n.href}>{n.label}</a>
            ))}
          </nav>
          <nav aria-label="Account">
            <h3>Account</h3>
            <Link href="/sign-in">Sign in</Link>
            <Link href="/dashboard">Dashboard</Link>
          </nav>
        </div>
        <div className="a-land-foot-base">
          <span>© 2026 Puzzles. All rights reserved.</span>
          <span className="a-land-love">
            <Heart aria-hidden="true" />
            Product made with love by Octate Studio
          </span>
        </div>
      </footer>
    </div>
  )
}
