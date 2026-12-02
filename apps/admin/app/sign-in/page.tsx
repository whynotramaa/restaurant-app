'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Mail, Info, CircleAlert } from 'lucide-react'
import { useStore, canSignIn, setApiToken, signIn, me } from '@resto/core'
import { Button } from '@/components/ui'
import { Pattern } from '@/components/pattern'
import { BrandMark } from '@/components/brand'

const mask = (email: string) => email.replace(/^(.)(.*)(@.*)$/, (_, a: string, b: string, c: string) => a + '•'.repeat(Math.min(b.length, 6)) + c)

export default function SignIn() {
  const s = useStore()
  const router = useRouter()
  const [mounted, setMounted] = useState(false)
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [code, setCode] = useState(['', '', '', '', '', ''])
  const [token, setToken] = useState('')
  const [demo, setDemo] = useState(false)
  const [busy, setBusy] = useState(false)
  const cells = useRef<(HTMLInputElement | null)[]>([])

  useEffect(() => setMounted(true), [])
  useEffect(() => {
    if (mounted && me(s)) router.replace('/dashboard')
  }, [mounted, s, router])

  const sendCode = async (value = email) => {
    const r = canSignIn(s, value)
    if (!r.ok) {
      setError(r.reason)
      return
    }
    setError('')
    setBusy(true)
    const res = await fetch('/api/otp/send', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: value }) }).catch(() => null)
    const local = !res || res.status === 404 || res.status === 405
    const data = res && !local ? await res.json().catch(() => ({})) : {}
    setBusy(false)
    if (!local && (!res?.ok || !data.token)) return setError(data.error ?? 'The code email could not be sent. Try again in a minute.')
    setDemo(local)
    setToken(local ? '' : data.token)
    setCode(['', '', '', '', '', ''])
    setStep('code')
    setTimeout(() => cells.current[0]?.focus(), 50)
  }

  const verify = async (digits: string[]) => {
    const value = digits.join('')
    if (value.length < 6 || busy) return
    setBusy(true)
    if (demo) {
      if (value !== '563051') {
        setBusy(false)
        return setError('That code does not match. Check the latest email, or send a new code.')
      }
    } else {
      const res = await fetch('/api/otp/verify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, code: value }) }).catch(() => null)
      const data = res ? await res.json().catch(() => ({})) : {}
      if (!res?.ok || data.email !== email.trim().toLowerCase()) {
        setBusy(false)
        return setError(data.error ?? 'Could not check the code. Try again.')
      }
      setApiToken(data.session)
    }
    const r = canSignIn(s, email)
    if (!r.ok) {
      setBusy(false)
      return setError(r.reason)
    }
    signIn(r.person.id)
    router.replace('/dashboard')
  }

  const setDigit = (i: number, v: string) => {
    const d = v.replace(/\D/g, '')
    if (d.length > 1) {
      const next = d.slice(0, 6).split('').concat(Array(6).fill('')).slice(0, 6)
      setCode(next)
      cells.current[Math.min(d.length, 5)]?.focus()
      verify(next)
      return
    }
    const next = [...code]
    next[i] = d
    setCode(next)
    setError('')
    if (d && i < 5) cells.current[i + 1]?.focus()
    verify(next)
  }


  return (
    <div className="a-auth">
      <aside className="a-auth-side" aria-hidden="true">
        <Pattern />
        <div className="a-row">
          <BrandMark />
          <strong style={{ font: '500 16px/24px var(--font-sans)' }}>Puzzles</strong>
        </div>
        <div className="a-stack-s">
          <h2>Good evening. The floor is filling up.</h2>
          <p style={{ fontSize: 15, lineHeight: '24px', color: 'var(--ink-muted)', maxWidth: 420 }}>The dashboard opens for the owner and the admins Puzzles has invited. Kitchen and floor staff use the staff app.</p>
        </div>
      </aside>

      <main className="a-auth-main">
        <div className="a-auth-form">
          <Link href="/" className="a-card-link" style={{ alignSelf: 'flex-start', marginLeft: -12 }}>
            <ArrowLeft aria-hidden="true" />
            Puzzles home
          </Link>

          {step === 'email' ? (
            <form
              className="a-stack"
              onSubmit={(e) => {
                e.preventDefault()
                sendCode()
              }}
            >
              <div className="a-stack-s" style={{ gap: 8 }}>
                <h1>Sign in</h1>
                <p className="a-muted" style={{ fontSize: 15, lineHeight: '22px' }}>We email a six-digit code. No password to remember.</p>
              </div>
              <div className="a-field">
                <label htmlFor="email">Work email</label>
                <input id="email" className="a-input" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => { setEmail(e.target.value); setError('') }} aria-invalid={!!error} aria-describedby={error ? 'email-error' : undefined} required autoFocus />
                {error && (
                  <p id="email-error" className="a-help is-error" role="alert">
                    {error}
                  </p>
                )}
              </div>
              <Button type="submit" variant="primary" block loading={busy} icon={<Mail />}>
                Email me a code
              </Button>
            </form>
          ) : (
            <form
              className="a-stack"
              onSubmit={(e) => {
                e.preventDefault()
                verify(code)
              }}
            >
              <div className="a-stack-s" style={{ gap: 8 }}>
                <h1>Check your email</h1>
                <p className="a-muted" style={{ fontSize: 15, lineHeight: '22px' }}>
                  We sent a code to <span className="a-strong">{mask(email)}</span>. It works for 10 minutes.
                </p>
              </div>
              {demo && (
                <div className="a-banner is-accent">
                  <Info aria-hidden="true" />
                  <span>
                    Local preview, so no email goes out. Use <strong className="a-num">563051</strong>.
                  </span>
                </div>
              )}
              <fieldset className="a-field" style={{ border: 0, padding: 0, margin: 0 }}>
                <legend className="a-field-label" style={{ marginBottom: 8 }}>Six-digit code</legend>
                <div className="a-otp">
                  {code.map((d, i) => (
                    <input
                      key={i}
                      ref={(el) => { cells.current[i] = el }}
                      className="a-input"
                      inputMode="numeric"
                      autoComplete={i === 0 ? 'one-time-code' : 'off'}
                      maxLength={6}
                      value={d}
                      aria-label={`Digit ${i + 1}`}
                      aria-invalid={!!error}
                      onChange={(e) => setDigit(i, e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Backspace' && !code[i] && i > 0) cells.current[i - 1]?.focus()
                        if (e.key === 'ArrowLeft' && i > 0) cells.current[i - 1]?.focus()
                        if (e.key === 'ArrowRight' && i < 5) cells.current[i + 1]?.focus()
                      }}
                    />
                  ))}
                </div>
                {error && (
                  <p className="a-help is-error" role="alert" style={{ marginTop: 8 }}>
                    <CircleAlert aria-hidden="true" style={{ width: 14, height: 14, display: 'inline', verticalAlign: '-2px', marginRight: 4 }} />
                    {error}
                  </p>
                )}
              </fieldset>
              <Button type="submit" variant="primary" block loading={busy} disabled={code.join('').length < 6}>
                Sign in
              </Button>
              <div className="a-between">
                <Button variant="ghost" size="xs" onClick={() => { setStep('email'); setError('') }}>
                  Use another email
                </Button>
                <Button variant="ghost" size="xs" onClick={() => sendCode()}>
                  Send a new code
                </Button>
              </div>
            </form>
          )}

        </div>
      </main>
    </div>
  )
}
