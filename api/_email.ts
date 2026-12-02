const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

const SANS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif"
const SERIF = "'Season Mix', Georgia, 'Times New Roman', serif"

export function otpEmail(code: string, email: string) {
  const digits = code
    .split('')
    .map((d) => `<td style="padding:0 4px"><div style="width:44px;height:56px;line-height:56px;border-radius:12px;background:#f2f2f0;box-shadow:inset 0 0 0 1px #e6e6e3;text-align:center;font:500 28px/56px ${SANS};color:#18181b;font-variant-numeric:tabular-nums">${d}</div></td>`)
    .join('')
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>Your Puzzles sign-in code</title>
</head>
<body style="margin:0;padding:0;background:#f7f7f6;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${code} is your sign-in code. It works for 10 minutes.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f7f6">
<tr><td align="center" style="padding:40px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px">
<tr><td style="padding:0 8px 20px">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="width:32px;height:32px;border-radius:10px;background:#df5f7f;text-align:center;font:600 19px/32px ${SERIF};color:#ffffff">P</td>
<td style="padding-left:10px;font:500 15px/20px ${SANS};color:#18181b">Puzzles</td>
</tr></table>
</td></tr>
<tr><td style="background:#ffffff;border-radius:24px;box-shadow:0 0 0 1px #ececea;padding:40px 32px">
<p style="margin:0 0 8px;font:500 13px/18px ${SANS};color:#df5f7f">Sign-in code</p>
<h1 style="margin:0 0 12px;font:500 30px/36px ${SERIF};letter-spacing:-0.01em;color:#18181b">Here is your code</h1>
<p style="margin:0 0 28px;font:400 15px/24px ${SANS};color:#5c5c63">Enter it on the Puzzles admin sign-in page to open the dashboard for <span style="color:#18181b;font-weight:500">${esc(email)}</span>. It works for 10 minutes.</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 -4px 28px"><tr>${digits}</tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="border-radius:14px;background:#f7f7f6;padding:14px 16px;font:400 13px/20px ${SANS};color:#5c5c63">If you did not ask for this code, you can ignore this email. Nobody can sign in without it.</td></tr></table>
</td></tr>
<tr><td style="padding:20px 8px 0;font:400 12px/18px ${SANS};color:#9a9aa1">Puzzles · Jhamsikhel, Lalitpur<br>Sent to ${esc(email)} because someone asked to sign in to the Puzzles admin.</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`
  const text = `Your Puzzles sign-in code is ${code}

Enter it on the Puzzles admin sign-in page. It works for 10 minutes.

If you did not ask for this code, you can ignore this email. Nobody can sign in without it.

Puzzles · Jhamsikhel, Lalitpur`
  return { html, text }
}

const GUEST = (process.env.GUEST_URL || 'https://restaurant-app-mu-kohl.vercel.app/guest').replace(/\/$/, '')

function shell(o: { title: string; pre: string; eyebrow: string; heading: string; body: string; foot: string }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${esc(o.title)}</title>
</head>
<body style="margin:0;padding:0;background:#f7f7f6;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(o.pre)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f7f6">
<tr><td align="center" style="padding:40px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px">
<tr><td style="padding:0 8px 20px">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="width:32px;height:32px;border-radius:10px;background:#df5f7f;text-align:center;font:600 19px/32px ${SERIF};color:#ffffff">P</td>
<td style="padding-left:10px;font:500 15px/20px ${SANS};color:#18181b">Puzzles</td>
</tr></table>
</td></tr>
<tr><td style="background:#ffffff;border-radius:24px;box-shadow:0 0 0 1px #ececea;padding:40px 32px">
<p style="margin:0 0 8px;font:500 13px/18px ${SANS};color:#df5f7f">${esc(o.eyebrow)}</p>
<h1 style="margin:0 0 12px;font:500 30px/36px ${SERIF};letter-spacing:-0.01em;color:#18181b">${esc(o.heading)}</h1>
${o.body}
</td></tr>
<tr><td style="padding:20px 8px 0;font:400 12px/18px ${SANS};color:#9a9aa1">Puzzles · Jhamsikhel, Lalitpur<br>${o.foot}</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`
}

const p = (s: string) => `<p style="margin:0 0 20px;font:400 15px/24px ${SANS};color:#5c5c63">${s}</p>`
const box = (s: string) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px"><tr><td style="border-radius:14px;background:#f7f7f6;padding:16px;font:500 15px/22px ${SANS};color:#18181b">${s}</td></tr></table>`
const btn = (path: string, label: string) => !GUEST ? '' : `<a href="${esc(GUEST + path)}" style="display:inline-block;padding:14px 22px;border-radius:999px;background:#df5f7f;color:#ffffff;text-decoration:none;font:500 15px/20px ${SANS}">${esc(label)}</a>`

export function offerEmail(o: { title: string; body: string; code: string; expires: string }) {
  const html = shell({
    title: o.title,
    pre: `${o.title}. Use code ${o.code} by ${o.expires}.`,
    eyebrow: 'An offer for you',
    heading: o.title,
    body: (o.body ? p(esc(o.body)) : '') + box(`Code <span style="font-variant-numeric:tabular-nums;letter-spacing:.04em">${esc(o.code)}</span><br><span style="font-weight:400;color:#5c5c63">Show it when you pay. Use it by ${esc(o.expires)}.</span>`) + btn('/me', 'See your offers'),
    foot: GUEST ? `You get these because you said yes to offer emails. <a href="${esc(GUEST)}/me#email" style="color:#9a9aa1">Turn them off</a> in your profile.` : 'You get these because you said yes to offer emails. Turn them off in your Puzzles profile.',
  })
  const text = `${o.title}\n\n${o.body}\n\nCode ${o.code}. Show it when you pay. Use it by ${o.expires}.\n\nTurn off offer emails in your Puzzles profile.${GUEST ? ` ${GUEST}/me#email` : ''}`
  return { html, text }
}

const BOOK = {
  confirmed: { eyebrow: 'Booking confirmed', heading: 'Your table is booked', lead: 'We have a table ready for you.' },
  reminder: { eyebrow: 'See you soon', heading: 'Your table is today', lead: 'A quick reminder about your booking.' },
  cancelled: { eyebrow: 'Booking cancelled', heading: 'Your booking is cancelled', lead: 'This booking is off. Book again any time.' },
}

export function bookingEmail(kind: keyof typeof BOOK, o: { name: string; when: string; party: number }) {
  const w = BOOK[kind]
  const line = `${esc(o.when)}<br><span style="font-weight:400;color:#5c5c63">${o.party} ${o.party === 1 ? 'guest' : 'guests'}</span>`
  const html = shell({
    title: w.heading,
    pre: `${w.heading}. ${o.when}, ${o.party} guests.`,
    eyebrow: w.eyebrow,
    heading: w.heading,
    body: p(`${o.name ? `Hi ${esc(o.name.split(' ')[0]!)}. ` : ''}${w.lead}`) + box(line) + btn('/me#book', kind === 'cancelled' ? 'Book a table' : 'See your booking'),
    foot: 'Sent about a booking at Puzzles. Call us if your plans change.',
  })
  const text = `${w.heading}\n\n${w.lead}\n\n${o.when}, ${o.party} ${o.party === 1 ? 'guest' : 'guests'}${GUEST ? `\n\n${GUEST}/me#book` : ''}`
  return { html, text, subject: `${w.heading}: ${o.when}` }
}

export function waitEmail(o: { name: string }) {
  const html = shell({
    title: 'Your table is ready',
    pre: 'Your table at Puzzles is ready. Come to the host stand.',
    eyebrow: 'Waitlist',
    heading: 'Your table is ready',
    body: p(`${o.name ? `Hi ${esc(o.name.split(' ')[0]!)}. ` : ''}Come to the host stand and we will seat you. We hold the table for 10 minutes.`),
    foot: 'Sent because you joined the Puzzles waitlist.',
  })
  return { html, text: 'Your table at Puzzles is ready. Come to the host stand and we will seat you. We hold the table for 10 minutes.' }
}
