'use client'

import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  LayoutDashboard, ShieldCheck, Armchair, ClipboardList, Receipt, CalendarDays, Wallet, Landmark, ArrowUpRight, HandCoins, UtensilsCrossed, Package, Truck, ChartColumn, Star, Users, ScrollText, Settings, Search, Sun, Moon, Bell, PanelLeftClose, PanelLeftOpen, Menu as MenuIcon, LogOut, Plus, ArrowRight, Megaphone, PartyPopper, Sparkles,
} from 'lucide-react'
import { useStore, me, isOwner, signOut, lowStock, paidOf, dueStatus, markNotice, markAllNotices, roleLabel, fmtDateLong, fmtTime, since, type State } from '@resto/core'
import { Avatar, Button, ToastHost, Skeleton } from './ui'
import { BrandMark } from '@/components/brand'

type NavItem = { href: string; label: string; icon: ReactNode; owner?: boolean; count?: (s: State) => number; danger?: boolean }

const NAV: { label: string; items: NavItem[] }[] = [
  { label: 'Overview', items: [
    { href: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard /> },
    { href: '/approvals', label: 'Approvals', icon: <ShieldCheck />, count: (s) => s.approvals.filter((a) => a.status === 'pending').length },
  ] },
  { label: 'Service', items: [
    { href: '/floor', label: 'Floor', icon: <Armchair />, count: (s) => s.tables.filter((t) => t.request && !t.request.acked).length },
    { href: '/orders', label: 'Orders', icon: <ClipboardList />, count: (s) => s.tabs.filter((t) => t.status !== 'paid' && t.status !== 'voided' && t.lines.some((l) => ['sent', 'preparing', 'ready', 'held'].includes(l.state))).length },
    { href: '/bills', label: 'Bills', icon: <Receipt /> },
    { href: '/bookings', label: 'Bookings', icon: <CalendarDays /> },
  ] },
  { label: 'Money', items: [
    { href: '/cash', label: 'Cash shift', icon: <Wallet /> },
    { href: '/clearance', label: 'Clearance', icon: <Landmark /> },
    { href: '/payables', label: 'To pay', icon: <ArrowUpRight />, danger: true, count: (s) => s.payables.filter((p) => dueStatus(p.amount, paidOf(p), p.dueAt) === 'overdue').length },
    { href: '/receivables', label: 'To collect', icon: <HandCoins /> },
  ] },
  { label: 'Kitchen & stock', items: [
    { href: '/menu', label: 'Menu', icon: <UtensilsCrossed /> },
    { href: '/stock', label: 'Stock', icon: <Package />, danger: true, count: (s) => lowStock(s).length },
    { href: '/purchasing', label: 'Purchasing', icon: <Truck /> },
  ] },
  { label: 'Insights', items: [
    { href: '/reports', label: 'Reports', icon: <ChartColumn /> },
    { href: '/guests', label: 'Guests', icon: <Star /> },
  ] },
  { label: 'Users', items: [
    { href: '/campaigns', label: 'Campaigns', icon: <Megaphone /> },
    { href: '/events', label: 'Events', icon: <PartyPopper /> },
    { href: '/loyalty', label: 'Loyalty', icon: <Sparkles />, owner: true },
  ] },
  { label: 'Admin', items: [
    { href: '/people', label: 'People', icon: <Users />, owner: true },
    { href: '/audit', label: 'Audit log', icon: <ScrollText /> },
    { href: '/settings', label: 'Settings', icon: <Settings />, owner: true },
  ] },
]

const QUICK = [
  { href: '/orders?new=1', label: 'New counter order', icon: <Plus /> },
  { href: '/payables?new=1', label: 'Add a bill to pay', icon: <Plus /> },
  { href: '/menu?new=1', label: 'Add a menu item', icon: <Plus /> },
  { href: '/purchasing?new=1', label: 'New purchase order', icon: <Plus /> },
]

const typing = (e: KeyboardEvent) => {
  const t = e.target as HTMLElement
  return t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)
}

export function setTheme(t: 'dark' | 'light') {
  document.documentElement.dataset.theme = t
  try {
    localStorage.setItem('puzzles-theme', t)
  } catch {}
}

export function AdminShell({ children }: { children: ReactNode }) {
  const s = useStore()
  const router = useRouter()
  const path = usePathname()
  const [mounted, setMounted] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [tip, setTip] = useState<{ label: string; x: number; y: number; instant: boolean } | null>(null)
  const tipTimer = useRef<number | undefined>(undefined)
  const warmUntil = useRef(0)
  useEffect(() => setTip(null), [collapsed])
  const tipFor = (label: string, always?: boolean) => {
    const show = (el: HTMLElement) => {
      if (!collapsed && !always) return
      const r = el.getBoundingClientRect()
      const next = { label, x: r.right + 10, y: r.top + r.height / 2 }
      window.clearTimeout(tipTimer.current)
      if (Date.now() < warmUntil.current) setTip({ ...next, instant: true })
      else tipTimer.current = window.setTimeout(() => setTip({ ...next, instant: false }), 320)
    }
    const hide = () => {
      window.clearTimeout(tipTimer.current)
      setTip((t) => {
        if (t) warmUntil.current = Date.now() + 600
        return null
      })
    }
    return { onPointerEnter: (e: { currentTarget: HTMLElement }) => show(e.currentTarget), onPointerLeave: hide, onFocus: (e: { currentTarget: HTMLElement }) => show(e.currentTarget), onBlur: hide }
  }
  const [mobile, setMobile] = useState(false)
  const [cmd, setCmd] = useState(false)
  const [theme, setThemeState] = useState<'dark' | 'light'>('dark')
  const person = me(s)
  const owner = isOwner(s)

  useEffect(() => {
    setMounted(true)
    try {
      setCollapsed(localStorage.getItem('puzzles-sidebar') === '1')
    } catch {}
    setThemeState((document.documentElement.dataset.theme as 'dark' | 'light') ?? 'dark')
  }, [])
  useEffect(() => {
    if (mounted && !person) router.replace('/sign-in')
  }, [mounted, person, router])
  useEffect(() => setMobile(false), [path])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing(e))) {
        e.preventDefault()
        setCmd(true)
      }
      if (e.key === '[' && !typing(e)) toggleCollapsed()
      if (e.key === 'Escape') setMobile(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const toggleCollapsed = () =>
    setCollapsed((c) => {
      try {
        localStorage.setItem('puzzles-sidebar', c ? '0' : '1')
      } catch {}
      return !c
    })
  const flipTheme = () => {
    const t = theme === 'dark' ? 'light' : 'dark'
    setTheme(t)
    setThemeState(t)
  }

  if (!mounted || !person) {
    return (
      <div className="a-skel-page" aria-busy="true" aria-label="Loading the dashboard">
        <Skeleton h={36} w={240} />
        <Skeleton h={200} r={32} />
        <div className="a-grid">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="a-span-3">
              <Skeleton h={140} r={22} />
            </div>
          ))}
        </div>
      </div>
    )
  }

  const nav = NAV.map((g) => ({ ...g, items: g.items.filter((i) => !i.owner || owner) }))
  const current = (href: string) => path === href || path.startsWith(href + '/')

  return (
    <div className={`a-shell${collapsed ? ' is-collapsed' : ''}${mobile ? ' is-mobile-open' : ''}`}>
      <a href="#main" className="a-sr" onFocus={(e) => e.currentTarget.classList.remove('a-sr')} onBlur={(e) => e.currentTarget.classList.add('a-sr')} style={{ position: 'fixed', top: 8, left: 8, zIndex: 200, padding: '8px 16px', background: 'var(--ink)', color: 'var(--canvas)', borderRadius: 999 }}>
        Skip to content
      </a>
      <aside className="a-side" aria-label="Main">
        <div className="a-side-head">
          <BrandMark />
          <div className="a-brand-text">
            <strong>{s.settings.restaurant}</strong>
            <span>{s.settings.outlet} outlet</span>
          </div>
        </div>
        <nav className="a-side-scroll">
          {nav.map((g) => (
            <div key={g.label} className="a-nav-group">
              <div className="a-nav-label">
                <span>{g.label}</span>
              </div>
              {g.items.map((it) => {
                const n = it.count?.(s) ?? 0
                return (
                  <Link key={it.href} href={it.href} className="a-nav-item" aria-current={current(it.href) ? 'page' : undefined} {...tipFor(it.label)} aria-label={collapsed ? `${it.label}${n ? `, ${n}` : ''}` : undefined}>
                    {it.icon}
                    <span className="a-nav-text">{it.label}</span>
                    {n > 0 && <span className={`a-nav-count${it.danger ? ' is-danger' : ''}`}>{n}</span>}
                  </Link>
                )
              })}
            </div>
          ))}
        </nav>
        <div className="a-side-foot">
          <button type="button" className="a-nav-item a-desktop-only" onClick={toggleCollapsed} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} {...tipFor('Expand sidebar')} style={{ border: 0, background: 'transparent', cursor: 'pointer', width: '100%' }}>
            {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
            <span className="a-nav-text" style={{ textAlign: 'left' }}>Collapse</span>
            <span className="a-kbd a-nav-text" style={{ flex: 'none' }}>[</span>
          </button>
          <div className="a-me">
            <Avatar name={person.name} />
            <div className="a-me-text">
              <strong>{person.name}</strong>
              <span>{owner ? 'Owner' : person.roles.map(roleLabel).join(', ')}</span>
            </div>
            <button
              type="button"
              className="a-me-out"
              onClick={() => {
                signOut()
                router.replace('/sign-in')
              }}
              aria-label="Sign out"
              {...tipFor('Sign out', true)}
            >
              <LogOut aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>
      {tip && (
        <div className={`a-navtip${tip.instant ? ' is-instant' : ''}`} role="tooltip" style={{ left: tip.x, top: tip.y }}>
          {tip.label}
        </div>
      )}
      <div className="a-scrim" onClick={() => setMobile(false)} aria-hidden="true" />
      <div className="a-main">
        <header className="a-top">
          <Button variant="ghost" className="a-mobile-only" icon={<MenuIcon />} aria-label="Open menu" onClick={() => setMobile(true)} />
          <button type="button" className="a-top-search" onClick={() => setCmd(true)} aria-label="Jump to a page or action">
            <Search aria-hidden="true" />
            <span>Jump to…</span>
            <kbd className="a-kbd">Ctrl K</kbd>
          </button>
          <div className="a-top-spacer" />
          <Clock />
          <Button variant="ghost" icon={theme === 'dark' ? <Sun /> : <Moon />} aria-label={theme === 'dark' ? 'Switch to Daylight theme' : 'Switch to Evening theme'} onClick={flipTheme} />
          <Notifications />
        </header>
        <main id="main" tabIndex={-1} style={{ outline: 'none' }}>
          {children}
        </main>
      </div>
      <CommandMenu open={cmd} onClose={() => setCmd(false)} items={[...nav.flatMap((g) => g.items.map((i) => ({ ...i, group: g.label }))), ...QUICK.map((q) => ({ ...q, group: 'Actions' }))]} />
      <ToastHost />
    </div>
  )
}

function Clock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(t)
  }, [])
  return (
    <span className="a-top-meta">
      {fmtDateLong(now)} · {fmtTime(now.toISOString())}
    </span>
  )
}

function Notifications() {
  const s = useStore()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const unread = s.notices.filter((n) => !n.read).length
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <Button variant="ghost" icon={<Bell />} aria-label={`Notifications, ${unread} unread`} aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((o) => !o)} />
      {unread > 0 && <span className="a-dot-badge" aria-hidden="true" />}
      {open && (
        <div className="a-pop" role="region" aria-label="Notifications">
          <div className="a-pop-head">
            <strong className="a-card-title">Notifications</strong>
            <Button size="xs" variant="ghost" onClick={markAllNotices} disabled={!unread}>
              Mark all read
            </Button>
          </div>
          <div className="a-pop-body">
            {s.notices.length === 0 && <p className="a-muted" style={{ padding: 24 }}>Nothing new. Alerts for approvals, cash, stock and payables land here.</p>}
            {s.notices.map((n) => (
              <button
                key={n.id}
                type="button"
                className={`a-note${n.read ? '' : ' is-unread'}`}
                onClick={() => {
                  markNotice(n.id)
                  setOpen(false)
                  router.push(n.href)
                }}
              >
                <div className="a-grow">
                  <strong>{n.title}</strong>
                  <span>{n.body}</span>
                  <span className="a-faint" style={{ marginTop: 4 }}>{since(n.at)}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function CommandMenu({ open, onClose, items }: { open: boolean; onClose: () => void; items: { href: string; label: string; icon: ReactNode; group: string }[] }) {
  const ref = useRef<HTMLDialogElement>(null)
  const router = useRouter()
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  const list = useMemo(() => items.filter((i) => i.label.toLowerCase().includes(q.toLowerCase())), [items, q])
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      setQ('')
      setSel(0)
      d.showModal()
    }
    if (!open && d.open) d.close()
  }, [open])
  useEffect(() => {
    document.getElementById(`cmd-${sel}`)?.scrollIntoView({ block: 'nearest' })
  }, [sel])
  const go = (href: string) => {
    onClose()
    router.push(href)
  }
  return (
    <dialog
      ref={ref}
      className="a-dialog a-cmd"
      aria-label="Jump to"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className="a-cmd-search">
      <Search aria-hidden="true" />
      <input
        className="a-cmd-input"
        placeholder="Jump to a page or action"
        value={q}
        autoFocus
        role="combobox"
        aria-expanded="true"
        aria-controls="a-cmd-list"
        aria-activedescendant={list[sel] ? `cmd-${sel}` : undefined}
        onChange={(e) => {
          setQ(e.target.value)
          setSel(0)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setSel((x) => Math.min(x + 1, list.length - 1))
          }
          if (e.key === 'ArrowUp') {
            e.preventDefault()
            setSel((x) => Math.max(x - 1, 0))
          }
          if (e.key === 'Enter' && list[sel]) go(list[sel].href)
        }}
      />
      <kbd className="a-kbd">Esc</kbd>
      </div>
      <div className="a-cmd-list" id="a-cmd-list" role="listbox">
        {list.length === 0 && <p className="a-muted" style={{ padding: 16 }}>No page or action matches “{q}”.</p>}
        {list.map((i, k) => (
          <Fragment key={i.href}>
            {i.group !== list[k - 1]?.group && <div className="a-cmd-group" role="presentation">{i.group}</div>}
            <div id={`cmd-${k}`} role="option" aria-selected={k === sel} className="a-cmd-item" onMouseEnter={() => setSel(k)} onClick={() => go(i.href)}>
              <span className="a-cmd-ico">{i.icon}</span>
              <span className="a-grow">{i.label}</span>
              <ArrowRight className="a-cmd-go" aria-hidden="true" />
            </div>
          </Fragment>
        ))}
      </div>
      <div className="a-cmd-foot" aria-hidden="true">
        <span><kbd className="a-kbd">↑</kbd><kbd className="a-kbd">↓</kbd> Move</span>
        <span><kbd className="a-kbd">↵</kbd> Open</span>
        <span className="a-grow" />
        <span>{list.length} {list.length === 1 ? 'result' : 'results'}</span>
      </div>
    </dialog>
  )
}
