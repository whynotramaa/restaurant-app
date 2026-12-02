import { check, json, preflight, session } from '../_otp'

export const OPTIONS = preflight

const WORDS = { bad_request: 'That code does not look right.', expired: 'That code expired. Send a new one.', mismatch: 'That code does not match. Check the latest email, or send a new code.' }

export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  const r = check(body?.token, body?.code)
  if (!r.ok) return json({ error: WORDS[r.reason as keyof typeof WORDS] }, 400)
  return json({ ok: true, email: r.email, session: session(r.email) })
}
