import { File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'
import { toast } from '@/components/overlay'

const cell = (v: string | number | boolean) => {
  const t = typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v)
  return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
}

export async function shareCsv(name: string, rows: (string | number | boolean)[][]) {
  try {
    const f = new File(Paths.cache, name)
    f.create({ overwrite: true })
    f.write(rows.map((r) => r.map(cell).join(',')).join('\n'))
    if (!(await Sharing.isAvailableAsync())) return toast('Sharing is not available on this device.', { tone: 'danger' })
    await Sharing.shareAsync(f.uri, { mimeType: 'text/csv', dialogTitle: name, UTI: 'public.comma-separated-values-text' })
  } catch {
    toast('The file could not be written. Free some space and try again.', { tone: 'danger' })
  }
}
