import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { themes, type Theme, type ThemeName, type ColorToken } from '@resto/tokens'
import { useStore } from '@resto/core'
import { prefs } from './lib/storage'
import { mix, onColor } from './lib/hooks'

type Ctx = { name: ThemeName; c: Theme; setName: (n: ThemeName) => void }
const ThemeCtx = createContext<Ctx | null>(null)

const MISE: Record<ThemeName, Partial<Theme>> = {
  evening: { 'canvas': '#121211', 'surface': '#1B1B1A', 'surface-2': '#2a2a29', 'surface-3': '#373735', 'line': '#2f2f2d', 'line-strong': '#4a4a48', 'ink': '#F1F0EC', 'ink-muted': '#aeadaa', 'ink-faint': '#797876', 'accent': '#FFF2BA', 'accent-ink': '#FFF2BA', 'accent-soft': '#49463a', 'on-accent': '#0F3C65', 'pop-butter': '#F4D06F', 'pop-mint': '#86C3A0', 'pop-sky': '#8DB8E0', 'pop-lilac': '#8DB8E0', 'pop-rose': '#E8956F', 'on-pop': '#0F2236', 'status-free': '#86C3A0', 'status-reserved': '#797876', 'status-seated': '#8DB8E0', 'status-ordered': '#FFF2BA', 'status-bill': '#E8956F', 'status-cleaning': '#F4D06F', 'success': '#86C3A0', 'danger': '#FF7A6E', 'danger-soft': '#442c29', 'age-fresh': '#86C3A0', 'age-warn': '#F4D06F', 'age-late': '#FF7A6E', 'metallic': '#F4D06F', 'focus': '#FFF2BA' },
  daylight: { 'canvas': '#F1F0EC', 'surface': '#FBFAF8', 'surface-2': '#ebeae8', 'surface-3': '#dddcdb', 'line': '#d5d4d0', 'line-strong': '#babab6', 'ink': '#171716', 'ink-muted': '#585856', 'ink-faint': '#8d8c8a', 'accent': '#0F3C65', 'accent-ink': '#0F3C65', 'accent-soft': '#d8dee2', 'on-accent': '#FFF2BA', 'pop-butter': '#F4D06F', 'pop-mint': '#86C3A0', 'pop-sky': '#8DB8E0', 'pop-lilac': '#8DB8E0', 'pop-rose': '#E8956F', 'on-pop': '#0F2236', 'status-free': '#86C3A0', 'status-reserved': '#8d8c8a', 'status-seated': '#8DB8E0', 'status-ordered': '#0F3C65', 'status-bill': '#E8956F', 'status-cleaning': '#F4D06F', 'success': '#2F7D57', 'danger': '#C8372D', 'danger-soft': '#f2d7d3', 'age-fresh': '#86C3A0', 'age-warn': '#F4D06F', 'age-late': '#C8372D', 'metallic': '#B8923A', 'focus': '#0F3C65' },
}

const tuned = (n: ThemeName): Theme => ({ ...themes[n], ...MISE[n] })

function withAccent(t: Theme, accent?: string): Theme {
  if (!accent || !/^#[0-9a-f]{6}$/i.test(accent)) return t
  const dark = t['status-bar'] === 'light'
  return {
    ...t,
    accent,
    'accent-soft': mix(accent, t.surface, dark ? 0.16 : 0.18),
    'accent-ink': mix(accent, t.ink, dark ? 0.82 : 0.62),
    'on-accent': onColor(accent),
    'status-ordered': accent,
    focus: t.focus === t.accent ? accent : t.focus,
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [name, setState] = useState<ThemeName>(() => (prefs.get('theme') === 'evening' ? 'evening' : 'daylight'))
  const accent = useStore((s) => s.settings.accent)
  const value = useMemo<Ctx>(
    () => ({
      name,
      c: withAccent(tuned(name), accent),
      setName: (n) => {
        prefs.set('theme', n)
        setState(n)
      },
    }),
    [name, accent],
  )
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>
}

export function ThemeScope({ name, children }: { name: ThemeName; children: ReactNode }) {
  const parent = useTheme()
  const value = useMemo<Ctx>(() => ({ ...parent, name, c: tuned(name) }), [parent, name])
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>
}

export function useTheme() {
  const v = useContext(ThemeCtx)
  if (!v) throw new Error('ThemeProvider is missing')
  return v
}

export type { ColorToken }
