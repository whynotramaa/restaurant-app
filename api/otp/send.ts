import { cleanEmail, validEmail, issue, json, preflight } from '../_otp'
import { otpEmail } from '../_email'

export const OPTIONS = preflight

export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  const email = cleanEmail(body?.email)
  if (!validEmail(email)) return json({ error: 'Enter a valid email address.' }, 400)
  const key = process.env.RESEND_API_KEY
  if (!key) return json({ error: 'Email is not set up on the server.' }, 500)
  const { code, token } = issue(email)
  const { html, text } = otpEmail(code, email)
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: process.env.OTP_FROM ?? 'Puzzles <otp@ramaa.tech>', to: [email], subject: `${code} is your Puzzles sign-in code`, html, text }),
  })
  if (!r.ok) return json({ error: 'The code email could not be sent. Try again in a minute.' }, 502)
  return json({ token })
}
