import { cleanEmail, json, preflight, readSession, validEmail } from './_otp'
import { bookingEmail, offerEmail, waitEmail } from './_email'

export const OPTIONS = preflight

const STAFF = 'rama.240000@gmail.com,hire.ramaa+admin@gmail.com,hire.ramaa+manager@gmail.com,hire.ramaa+kitchen@gmail.com,hire.ramaa+tandoor@gmail.com,hire.ramaa+waiter@gmail.com,hire.ramaa+waiter2@gmail.com,hire.ramaa+waiter3@gmail.com'
const FROM = () => process.env.NOTIFY_FROM || process.env.OTP_FROM || 'Puzzles <otp@ramaa.tech>'
const REMIND_BEFORE = 3 * 60 * 60 * 1000
const FAILED = 'The email service did not take the message. Try again in a minute.'
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

async function resend(path: string, body?: unknown) {
  return fetch(`https://api.resend.com${path}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => null)
}

async function handle(b: Record<string, unknown>) {
  const who = readSession(b.session)
  if (!who) return json({ error: 'Your email session expired. Sign out and sign in again with an emailed code.' }, 401)
  const staff = (process.env.STAFF_EMAILS || STAFF).split(',').map(cleanEmail).filter(Boolean).includes(who)

  if (b.kind === 'cancel') {
    const id = str(b.id, 64)
    if (!/^[\w-]{8,64}$/.test(id)) return json({ error: 'That reminder id is not valid.' }, 400)
    const r = await resend(`/emails/${id}/cancel`)
    return r?.ok ? json({ ok: true }) : json({ error: 'The booking reminder could not be cancelled.' }, 502)
  }

  if (b.kind === 'campaign') {
    if (!staff) return json({ error: 'Only staff can email offers.' }, 403)
    const to = [...new Set((Array.isArray(b.to) ? b.to : []).map(cleanEmail).filter(validEmail))].slice(0, 1000)
    const title = str(b.title, 80)
    if (!to.length) return json({ error: 'Nobody in this audience has a valid email.' }, 400)
    if (!title) return json({ error: 'The offer needs a title.' }, 400)
    const { html, text } = offerEmail({ title, body: str(b.body, 400), code: str(b.code, 20), expires: str(b.expires, 40) })
    let sent = 0
    for (let i = 0; i < to.length; i += 100) {
      const chunk = to.slice(i, i + 100)
      const r = await resend('/emails/batch', chunk.map((e) => ({ from: FROM(), to: [e], subject: title, html, text })))
      if (r?.ok) sent += chunk.length
    }
    if (!sent) return json({ error: FAILED }, 502)
    return json({ ok: true, sent, total: to.length })
  }

  if (b.kind === 'booking') {
    const to = cleanEmail(b.to)
    if (!validEmail(to)) return json({ error: 'This booking has no valid email.' }, 400)
    if (!staff && to !== who) return json({ error: 'You can only send booking emails to yourself.' }, 403)
    const status = b.status === 'cancelled' ? 'cancelled' : 'confirmed'
    if (status === 'confirmed' && !staff) return json({ error: 'Only staff can confirm bookings.' }, 403)
    const o = { name: str(b.name, 60), when: str(b.when, 60), party: Math.max(1, Math.min(99, Math.round(Number(b.party)) || 1)) }
    const m = bookingEmail(status, o)
    const r = await resend('/emails', { from: FROM(), to: [to], subject: m.subject, html: m.html, text: m.text })
    if (!r?.ok) return json({ error: FAILED }, 502)
    const at = Date.parse(str(b.at, 40))
    if (status !== 'confirmed' || !(at - REMIND_BEFORE > Date.now() + 10 * 60 * 1000)) return json({ ok: true })
    const rm = bookingEmail('reminder', o)
    const rr = await resend('/emails', { from: FROM(), to: [to], subject: rm.subject, html: rm.html, text: rm.text, scheduled_at: new Date(at - REMIND_BEFORE).toISOString() })
    const reminderId = rr?.ok ? str((await rr.json().catch(() => null))?.id, 64) : ''
    return json({ ok: true, reminderId: reminderId || undefined, reminder: !!reminderId })
  }

  if (b.kind === 'waitlist') {
    if (!staff) return json({ error: 'Only staff can call a party from the waitlist.' }, 403)
    const to = cleanEmail(b.to)
    if (!validEmail(to)) return json({ error: 'This party has no valid email.' }, 400)
    const m = waitEmail({ name: str(b.name, 60) })
    const r = await resend('/emails', { from: FROM(), to: [to], subject: 'Your table at Puzzles is ready', html: m.html, text: m.text })
    return r?.ok ? json({ ok: true }) : json({ error: FAILED }, 502)
  }

  return json({ error: 'Unknown email kind.' }, 400)
}

export async function POST(req: Request) {
  if (!process.env.RESEND_API_KEY || !process.env.OTP_SECRET) return json({ error: 'Email is not set up on the server.' }, 500)
  const b = await req.json().catch(() => null)
  if (!b || typeof b !== 'object') return json({ error: 'The request was empty.' }, 400)
  try {
    return await handle(b as Record<string, unknown>)
  } catch {
    return json({ error: 'Something went wrong sending the email. Try again.' }, 500)
  }
}
