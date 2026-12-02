'use client'

import { useEffect, useId, useRef, useState, type ReactNode, type ButtonHTMLAttributes, type KeyboardEvent } from 'react'
import Link from 'next/link'
import { X, ArrowUp, ArrowDown, Check, CircleAlert, ChevronRight, Armchair, CalendarClock, Users, UtensilsCrossed, Soup, Receipt, Wallet, Sparkles, Inbox, CalendarCheck, DoorOpen, Ban, UserX, Hourglass, BellRing, CircleDot, Lock, Flag, MessageSquareWarning, MessageSquareReply, BadgeCheck, CircleX, CircleDashed, TriangleAlert, CircleCheck, Mail, ShieldOff, TimerOff, PenLine, Send, PackageCheck, ListChecks, CheckCheck, Flame, ChefHat, CirclePause, type LucideIcon } from 'lucide-react'
import { ART } from '@resto/core'
import type { Art as ArtName } from '@resto/core'
import { initials, onMail } from '@resto/core'

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'ink'; size?: 'xs' | 'md' | 'lg'; icon?: ReactNode; loading?: boolean; block?: boolean }

export function Button({ variant = 'secondary', size = 'md', icon, loading, block, children, className = '', type = 'button', ...rest }: BtnProps) {
  const iconOnly = !children
  const cls = ['m-btn', `m-btn-${variant}`, size === 'xs' && 'm-btn-xs', size === 'lg' && 'm-btn-lg', iconOnly && 'm-btn-icon', block && 'm-btn-block', loading && 'is-loading', className].filter(Boolean).join(' ')
  return (
    <button type={type} className={cls} aria-busy={loading || undefined} title={iconOnly ? rest['aria-label'] : undefined} {...rest} disabled={rest.disabled || loading}>
      <span className="m-btn-label">
        {icon}
        {children}
      </span>
      <i className="m-ring" />
    </button>
  )
}

export function Art({ name, className = '' }: { name: ArtName; className?: string }) {
  return <svg className={`m-art ${className}`} viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ART[name] ?? '' }} />
}

const ICONS: [string, LucideIcon][] = [
  ['free', Armchair], ['reserved', CalendarClock], ['held', CirclePause], ['seated', Users], ['ordered', UtensilsCrossed], ['served', Soup], ['bill', Receipt],
  ['part', CircleDashed], ['paid', Wallet], ['cleaning', Sparkles], ['requested', Inbox], ['confirmed', CalendarCheck], ['arrived', DoorOpen], ['opened', DoorOpen],
  ['cancelled', Ban], ['no-show', UserX], ['waiting', Hourglass], ['told', BellRing], ['open', CircleDot], ['closed', Lock], ['flagged', Flag],
  ['needs', MessageSquareWarning], ['answered', MessageSquareReply], ['approved', BadgeCheck], ['rejected', CircleX], ['overdue', TriangleAlert],
  ['active', CircleCheck], ['invited', Mail], ['revoked', ShieldOff], ['expired', TimerOff], ['draft', PenLine], ['sent', Send], ['received', PackageCheck],
  ['to check', ListChecks], ['cleared', CheckCheck], ['fire', Flame], ['cooking', ChefHat], ['ready', BellRing], ['voided', Ban],
]
const text = (n: ReactNode): string => (typeof n === 'string' || typeof n === 'number' ? String(n) : Array.isArray(n) ? n.map(text).join('') : '')

export function statusIcon(label: ReactNode) {
  const t = text(label).trim().toLowerCase()
  const Icon = ICONS.find(([k]) => t.startsWith(k))?.[1] ?? (/\bdays?$/.test(t) ? Hourglass : undefined)
  return Icon ? <Icon aria-hidden="true" /> : null
}

export function Status({ c, live, children }: { c: string; live?: boolean; children: ReactNode }) {
  return (
    <span className={`m-status${live ? ' is-live' : ''}`} style={{ ['--c' as string]: c }}>
      {statusIcon(children)}
      {children}
    </span>
  )
}

export const tone = {
  success: 'var(--success)',
  danger: 'var(--danger)',
  accent: 'var(--accent)',
  sky: 'var(--pop-sky)',
  rose: 'var(--pop-rose)',
  lilac: 'var(--pop-lilac)',
  butter: 'var(--pop-butter)',
  mint: 'var(--pop-mint)',
  muted: 'var(--ink-faint)',
}

export function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  return (
    <span className="m-avatar" style={{ width: size, height: size, fontSize: size < 30 ? 10 : 12 }} aria-hidden="true">
      {initials(name)}
    </span>
  )
}

export function PageHead({ title, sub, actions }: { title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="a-page-head">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {actions && <div className="a-actions">{actions}</div>}
    </header>
  )
}

export function Card({ title, sub, action, href, hrefLabel = 'View all', flush, className = '', children }: { title?: ReactNode; sub?: ReactNode; action?: ReactNode; href?: string; hrefLabel?: string; flush?: boolean; className?: string; children?: ReactNode }) {
  return (
    <section className={`a-card${flush ? ' is-flush' : ''} ${className}`}>
      {(title || action || href) && (
        <div className="a-card-head">
          <div className="a-grow">
            {title && <h2 className="a-card-title">{title}</h2>}
            {sub && <p className="a-card-sub">{sub}</p>}
          </div>
          {action}
          {href && (
            <Link className="a-card-link" href={href}>
              {hrefLabel}
              <ChevronRight aria-hidden="true" />
            </Link>
          )}
        </div>
      )}
      {children}
    </section>
  )
}

export function Stat({ label, value, delta, foot, icon }: { label: string; value: ReactNode; delta?: number; foot?: ReactNode; icon?: ReactNode }) {
  return (
    <section className="a-card a-stat">
      <div className="a-stat-head">
        <span className="a-stat-label">
          {icon}
          {label}
        </span>
        {delta !== undefined && <Delta value={delta} />}
      </div>
      <div className="a-stat-value">{value}</div>
      {foot && <div className="a-stat-foot">{foot}</div>}
    </section>
  )
}

export function Delta({ value }: { value: number }) {
  const down = value < 0
  return (
    <span className={`a-delta${down ? ' is-down' : ''}`}>
      {down ? <ArrowDown aria-hidden="true" /> : <ArrowUp aria-hidden="true" />}
      {Math.abs(value).toFixed(1)}%<span className="a-sr">{down ? ' down' : ' up'}</span>
    </span>
  )
}

export function Empty({ art, icon, title, body, action }: { art?: ArtName; icon?: ReactNode; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="a-empty">
      {art ? <Art name={art} /> : icon ? <span className="a-empty-ico">{icon}</span> : null}
      <h3>{title}</h3>
      {body && <p>{body}</p>}
      {action}
    </div>
  )
}

export function Field({ label, help, error, full, children, htmlFor }: { label: string; help?: ReactNode; error?: string; full?: boolean; children: ReactNode; htmlFor?: string }) {
  return (
    <div className={`a-field${full ? ' is-full' : ''}`}>
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {error ? <p className="a-help is-error">{error}</p> : help ? <p className="a-help">{help}</p> : null}
    </div>
  )
}

export function MoneyInput({ id, value, onChange, symbol, autoFocus, required, min = 0 }: { id?: string; value: string; onChange: (v: string) => void; symbol: string; autoFocus?: boolean; required?: boolean; min?: number }) {
  return (
    <div className="a-input-money">
      <span aria-hidden="true">{symbol}</span>
      <input id={id} className="a-input" type="number" inputMode="decimal" step="0.01" min={min} value={value} onChange={(e) => onChange(e.target.value)} autoFocus={autoFocus} required={required} />
    </div>
  )
}

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <label className="a-switch" title={label}>
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} aria-label={label} />
      <span className="a-switch-track" aria-hidden="true" />
    </label>
  )
}

export function Tabs<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: { value: T; label: string; count?: number }[]; label: string }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const onKey = (e: KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!d) return
    e.preventDefault()
    const j = (i + d + items.length) % items.length
    refs.current[j]?.focus()
    onChange(items[j].value)
  }
  return (
    <div className="a-tabs" role="tablist" aria-label={label}>
      {items.map((it, i) => (
        <button key={it.value} ref={(el) => { refs.current[i] = el }} role="tab" type="button" aria-selected={value === it.value} tabIndex={value === it.value ? 0 : -1} onClick={() => onChange(it.value)} onKeyDown={(e) => onKey(e, i)}>
          {it.label}
          {it.count !== undefined && <small>{it.count}</small>}
        </button>
      ))}
    </div>
  )
}

export function Dialog({ open, onClose, title, sub, children, footer, wide, xl, onSubmit }: { open: boolean; onClose: () => void; title: string; sub?: ReactNode; children: ReactNode; footer?: ReactNode; wide?: boolean; xl?: boolean; onSubmit?: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  const [shown, setShown] = useState(open)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open) {
      setShown(true)
      if (!d.open) d.showModal()
      return
    }
    if (d.open) d.close()
    const t = setTimeout(() => setShown(false), 180)
    return () => clearTimeout(t)
  }, [open])
  const body = (
    <>
      <div className="a-dialog-head">
        <div>
          <h2 id={id}>{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
        <Button variant="ghost" icon={<X />} aria-label="Close" onClick={onClose} />
      </div>
      <div className="a-dialog-body">{children}</div>
      {footer && <div className="a-dialog-foot">{footer}</div>}
    </>
  )
  return (
    <dialog
      ref={ref}
      className={`a-dialog${wide ? ' is-wide' : ''}${xl ? ' is-xl' : ''}`}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      {shown &&
        (onSubmit ? (
          <form
            style={{ display: 'contents' }}
            onSubmit={(e) => {
              e.preventDefault()
              onSubmit()
            }}
          >
            {body}
          </form>
        ) : (
          body
        ))}
    </dialog>
  )
}

export function ConfirmDialog({ open, onClose, title, body, confirm, danger, onConfirm, reasonLabel }: { open: boolean; onClose: () => void; title: string; body: ReactNode; confirm: string; danger?: boolean; onConfirm: (reason: string) => void; reasonLabel?: string }) {
  const [reason, setReason] = useState('')
  useEffect(() => {
    if (open) setReason('')
  }, [open])
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      onSubmit={() => {
        onConfirm(reason)
        onClose()
      }}
      footer={
        <>
          <span className="a-grow">This action is written to the audit log.</span>
          <Button variant="ghost" onClick={onClose}>
            Keep it
          </Button>
          <Button type="submit" variant={danger ? 'danger' : 'primary'} disabled={!!reasonLabel && !reason.trim()}>
            {confirm}
          </Button>
        </>
      }
    >
      <p className="a-muted" style={{ fontSize: 14, lineHeight: '20px' }}>
        {body}
      </p>
      {reasonLabel && (
        <Field label={reasonLabel} htmlFor="confirm-reason">
          <input id="confirm-reason" className="a-input" value={reason} onChange={(e) => setReason(e.target.value)} autoFocus required />
        </Field>
      )}
    </Dialog>
  )
}

type ToastItem = { id: number; msg: string; tone: 'success' | 'danger'; action?: string; onAction?: () => void }
let toastListener: ((t: ToastItem) => void) | null = null
let toastId = 0
export function toast(msg: string, opts: { tone?: 'success' | 'danger'; action?: string; onAction?: () => void } = {}) {
  toastListener?.({ id: ++toastId, msg, tone: opts.tone ?? 'success', action: opts.action, onAction: opts.onAction })
}

onMail((msg, ok) => toast(msg, { tone: ok ? 'success' : 'danger' }))

export function ToastHost() {
  const [items, setItems] = useState<(ToastItem & { out?: boolean })[]>([])
  useEffect(() => {
    toastListener = (t) => {
      const life = t.action ? 6000 : 3800
      setItems((x) => [...x.slice(-2), t])
      setTimeout(() => setItems((x) => x.map((y) => (y.id === t.id ? { ...y, out: true } : y))), life)
      setTimeout(() => setItems((x) => x.filter((y) => y.id !== t.id)), life + 200)
    }
    return () => {
      toastListener = null
    }
  }, [])
  return (
    <div className="a-toasts" role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`m-toast${t.out ? ' is-out' : ''}`}>
          <span className={`m-toast-ico${t.tone === 'danger' ? ' is-danger' : ''}`}>{t.tone === 'danger' ? <CircleAlert aria-hidden="true" /> : <Check aria-hidden="true" />}</span>
          <span>{t.msg}</span>
          {t.action && (
            <button
              type="button"
              onClick={() => {
                t.onAction?.()
                setItems((x) => x.map((y) => (y.id === t.id ? { ...y, out: true } : y)))
              }}
            >
              {t.action}
            </button>
          )}
        </div>
      ))}
    </div>
  )
}

export function Skeleton({ h = 16, w = '100%', r = 10 }: { h?: number; w?: number | string; r?: number }) {
  return <div className="m-skel" style={{ height: h, width: w, borderRadius: r }} />
}

export function Diet({ veg }: { veg: boolean }) {
  return <span className={`m-diet${veg ? '' : ' is-nonveg'}`} role="img" aria-label={veg ? 'Vegetarian' : 'Non-vegetarian'} />
}

export function Spice({ level }: { level: number }) {
  return (
    <span className="m-spice" role="img" aria-label={`Spice ${level} of 3`}>
      {[1, 2, 3].map((i) => (
        <i key={i} className={i <= level ? 'on' : ''} />
      ))}
    </span>
  )
}
