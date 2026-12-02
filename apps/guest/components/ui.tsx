'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, CircleAlert, Star } from 'lucide-react'
import { ART, onMail, useStore } from '@resto/core'
import { checkCode, DEMO_CODE, sendCode, BASE } from '@/lib/web'

export function Art({ name, className = '' }: { name: string; className?: string }) {
  return <svg className={`m-art ${className}`} viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ART[name] ?? ART.plate! }} />
}

export function Mark({ size = 36 }: { size?: number }) {
  return (
    <svg className="g-logo" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <path d="M20 20H26A7 7 0 1 1 38 20H44A8 8 0 0 1 52 28V34A6 6 0 1 0 52 46V52A8 8 0 0 1 44 60H20A8 8 0 0 1 12 52V28A8 8 0 0 1 20 20Z" fill="var(--accent)" />
      <g fill="none" stroke="var(--on-accent)" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 36H39L37.4 49.4A3 3 0 0 1 34.4 52H25.6A3 3 0 0 1 22.6 49.4Z" />
        <path d="M39 39.5A3.6 3.6 0 0 1 39 46.5" />
        <path d="M27 31C25 29 29 27.5 27 25" />
        <path d="M33 31C31 29 35 27.5 33 25" />
      </g>
    </svg>
  )
}

export function Sticker({ art, size = 120 }: { art: string; size?: number }) {
  return (
    <span className="g-stick" style={{ width: size, height: size }}>
      <Art name={art} />
    </span>
  )
}

export function Ring({ value, size = 176, stroke = 14, children }: { value: number; size?: number; stroke?: number; children?: ReactNode }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <span className="g-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-3)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--accent)" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, Math.max(0, value)))} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <span className="g-ring-in">{children}</span>
    </span>
  )
}

export function Shell({ children, right }: { children: ReactNode; right?: ReactNode }) {
  const settings = useStore((x) => x.settings)
  return (
    <div className="g-shell g-fixed">
      <header className="g-head">
        <a href={`${BASE}/`} aria-label={`${settings.restaurant}, home`} className="g-head-home"><Mark /></a>
        <span className="g-head-name">{settings.restaurant}</span>
        <span className="g-head-right">{right}</span>
      </header>
      <main className="g-main">{children}</main>
      <footer className="g-foot">
        <span>{settings.address}</span>
        <span>Powered by Octate Studio</span>
      </footer>
      <Toasts />
    </div>
  )
}

export function Diet({ veg }: { veg: boolean }) {
  return <span className={`m-diet${veg ? '' : ' is-nonveg'}`} role="img" aria-label={veg ? 'Vegetarian' : 'Non-vegetarian'} />
}

export function Spice({ level }: { level: number }) {
  if (!level) return null
  return (
    <span className="m-spice" role="img" aria-label={`Spice ${level} of 3`}>
      {[1, 2, 3].map((i) => <i key={i} className={i <= level ? 'on' : ''} />)}
    </span>
  )
}

export function Status({ token, children, live }: { token: string; children: string; live?: boolean }) {
  return <span className={`m-status${live ? ' is-live' : ''}`} style={{ '--c': `var(--${token})` } as React.CSSProperties}>{children}</span>
}

export function Sheet({ open, onClose, title, sub, children, footer }: { open: boolean; onClose: () => void; title: string; sub?: string; children: ReactNode; footer?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    ref.current?.focus()
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', key)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', key)
      document.body.style.overflow = ''
      prev?.focus()
    }
  }, [open, onClose])
  return (
    <>
      <div className={`m-scrim${open ? ' is-open' : ''}`} onClick={onClose} aria-hidden="true" />
      <div ref={ref} className={`m-sheet${open ? ' is-open' : ''}`} role="dialog" aria-modal="true" aria-label={title} aria-hidden={!open} tabIndex={-1} inert={!open}>
        <div className="m-sheet-grab" onClick={onClose} aria-hidden="true" />
        <div className="g-sheet-head">
          <h2>{title}</h2>
          {sub ? <p>{sub}</p> : null}
        </div>
        <div className="g-sheet-body">{children}</div>
        {footer ? <div className="g-sheet-foot">{footer}</div> : null}
      </div>
    </>
  )
}

type ToastItem = { id: number; msg: string; danger?: boolean; out?: boolean }
let push: ((t: ToastItem) => void) | null = null
let seq = 0
export const toast = (msg: string, danger = false) => push?.({ id: ++seq, msg, danger })
onMail((msg, ok) => toast(msg, !ok))

function Toasts() {
  const [items, setItems] = useState<ToastItem[]>([])
  useEffect(() => {
    push = (t) => {
      setItems((x) => [...x.slice(-2), t])
      setTimeout(() => setItems((x) => x.map((y) => (y.id === t.id ? { ...y, out: true } : y))), 3400)
      setTimeout(() => setItems((x) => x.filter((y) => y.id !== t.id)), 3600)
    }
    return () => {
      push = null
    }
  }, [])
  return (
    <div className="m-toasts" role="status" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`m-toast${t.out ? ' is-out' : ''}`}>
          <span className={`m-toast-ico${t.danger ? ' is-danger' : ''}`}>{t.danger ? <CircleAlert size={16} /> : <Check size={16} />}</span>
          <span>{t.msg}</span>
        </div>
      ))}
    </div>
  )
}

export function CodeInput({ length, value, onChange, state, label }: { length: number; value: string; onChange: (v: string) => void; state?: 'error' | 'ok' | 'blocked'; label: string }) {
  return (
    <div className={`g-code${length > 4 ? ' is-long' : ''}`}>
      <div className={`m-code${state ? ` is-${state}` : ''}`} aria-hidden="true">
        {Array.from({ length }, (_, i) => (
          <div key={i} className={`m-code-cell${i === value.length && !state ? ' is-active' : ''}`}>{value[i] ? <span>{value[i]}</span> : null}</div>
        ))}
      </div>
      <input aria-label={label} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={length} value={value} disabled={state === 'blocked'} onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, length))} autoFocus />
    </div>
  )
}

export function Stars({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  return (
    <div className="g-stars" role="group" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" aria-pressed={n <= value} aria-label={`${n} ${n === 1 ? 'star' : 'stars'}`} onClick={() => onChange(n)}>
          <Star />
        </button>
      ))}
    </div>
  )
}

export function EmailSignIn({ onDone, cta = 'Email me a code', intro }: { onDone: (email: string) => void; cta?: string; intro?: string }) {
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [demo, setDemo] = useState(false)
  const [token, setToken] = useState('')

  const send = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter an email address like name@example.com.')
    setBusy(true)
    const r = await sendCode(email.trim())
    setBusy(false)
    if (!r.ok) return setError(r.error)
    setDemo(r.demo)
    setToken(r.token)
    setError('')
    setCode('')
    setStep('code')
  }

  const verify = async (value: string) => {
    setCode(value)
    setError('')
    if (value.length < 6 || busy) return
    setBusy(true)
    const err = await checkCode(email, value, demo, token)
    setBusy(false)
    if (err) return setError(err)
    onDone(email.trim().toLowerCase())
  }

  return step === 'email' ? (
    <form className="g-stack" onSubmit={(e) => { e.preventDefault(); send() }}>
      {intro ? <p className="g-muted" style={{ margin: 0 }}>{intro}</p> : null}
      <label className="g-field">
        <span>Email</span>
        <input className={`m-input${error ? ' is-error' : ''}`} type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => { setEmail(e.target.value); setError('') }} placeholder="you@example.com" />
        {error ? <small className="g-danger" role="alert">{error}</small> : <small>We email a six-digit code. No password.</small>}
      </label>
      <button className="m-btn m-btn-ink m-btn-block" disabled={busy}>{busy ? 'Sending' : cta}</button>
    </form>
  ) : (
    <div className="g-stack">
      <p style={{ margin: 0 }}>We sent a code to <strong>{email}</strong>. It works for 10 minutes.</p>
      {demo ? <div className="m-banner">Local preview, so no email goes out. Use <strong className="m-num">{DEMO_CODE}</strong>.</div> : null}
      <CodeInput length={6} value={code} onChange={verify} state={error ? 'error' : undefined} label="Six-digit code" />
      {error ? <small className="g-danger" role="alert">{error}</small> : null}
      <div className="g-split">
        <button type="button" className="m-btn m-btn-ghost m-btn-sm" onClick={() => { setStep('email'); setError('') }}>Use a different email</button>
        <button type="button" className="m-btn m-btn-ghost m-btn-sm" onClick={send}>Send a new code</button>
      </div>
    </div>
  )
}
