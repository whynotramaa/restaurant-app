import { createHmac, randomInt, timingSafeEqual } from 'node:crypto'

const TTL = 10 * 60 * 1000
const secret = () => {
  const s = process.env.OTP_SECRET
  if (!s) throw new Error('OTP_SECRET is not set')
  return s
}
const mac = (email: string, code: string, exp: number) => createHmac('sha256', secret()).update(`${email}|${code}|${exp}`).digest('base64url')

export const cleanEmail = (v: unknown) => (typeof v === 'string' ? v.trim().toLowerCase() : '')
export const validEmail = (e: string) => e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)

export function issue(email: string) {
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
  const exp = Date.now() + TTL
  const token = Buffer.from(JSON.stringify({ e: email, x: exp, m: mac(email, code, exp) })).toString('base64url')
  return { code, token }
}

export function check(token: unknown, code: unknown): { ok: true; email: string } | { ok: false; reason: string } {
  if (typeof token !== 'string' || typeof code !== 'string' || !/^\d{6}$/.test(code)) return { ok: false, reason: 'bad_request' }
  let t: { e: string; x: number; m: string }
  try {
    t = JSON.parse(Buffer.from(token, 'base64url').toString())
  } catch {
    return { ok: false, reason: 'bad_request' }
  }
  if (typeof t?.e !== 'string' || typeof t?.x !== 'number' || typeof t?.m !== 'string') return { ok: false, reason: 'bad_request' }
  if (Date.now() > t.x) return { ok: false, reason: 'expired' }
  const a = Buffer.from(mac(t.e, code, t.x))
  const b = Buffer.from(t.m)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false, reason: 'mismatch' }
  return { ok: true, email: t.e }
}

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type' }
export const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...CORS } })
export const preflight = () => new Response(null, { status: 204, headers: CORS })

const SESSION = 30 * 24 * 60 * 60 * 1000
const smac = (email: string, exp: number) => createHmac('sha256', secret()).update(`session|${email}|${exp}`).digest('base64url')

export function session(email: string) {
  const x = Date.now() + SESSION
  return Buffer.from(JSON.stringify({ e: email, x, m: smac(email, x) })).toString('base64url')
}

export function readSession(token: unknown): string | null {
  if (typeof token !== 'string' || token.length > 1024) return null
  try {
    const t = JSON.parse(Buffer.from(token, 'base64url').toString())
    if (typeof t?.e !== 'string' || typeof t?.x !== 'number' || typeof t?.m !== 'string' || Date.now() > t.x) return null
    const a = Buffer.from(smac(t.e, t.x))
    const b = Buffer.from(t.m)
    return a.length === b.length && timingSafeEqual(a, b) ? t.e : null
  } catch {
    return null
  }
}
