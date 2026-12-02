export function downloadCsv(name: string, rows: (string | number)[][]) {
  const safe = (c: string | number) => (typeof c === 'string' && /^[=+\-@\t\r]/.test(c) ? `'${c}` : String(c))
  const csv = rows.map((r) => r.map((c) => `"${safe(c).replaceAll('"', '""')}"`).join(',')).join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}
