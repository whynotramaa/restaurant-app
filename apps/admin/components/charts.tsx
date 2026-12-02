'use client'

import { Fragment, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { compactMoney } from '@resto/core'

export const MIX = ['var(--accent)', 'var(--pop-sky)', 'var(--pop-mint)', 'var(--pop-butter)', 'var(--pop-lilac)', 'var(--chart-2)']

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [w, setW] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

const niceStep = (v: number) => {
  if (v <= 0) return 1
  const p = 10 ** Math.floor(Math.log10(v))
  const k = v / p
  return (k <= 1 ? 1 : k <= 2 ? 2 : k <= 2.5 ? 2.5 : k <= 5 ? 5 : 10) * p
}

type AreaProps = { data: number[]; prev?: number[]; labels?: string[]; height?: number; format: (n: number) => string; axis?: (n: number) => string; label: string; curLabel?: string; prevLabel?: string }

export function AreaChart({ data, prev, labels = [], height = 240, format, axis = compactMoney, label, curLabel = 'This period', prevLabel = 'Period before' }: AreaProps) {
  const gid = `g${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const [box, W] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const n = data.length
  const padL = 48
  const padR = 8
  const padT = 12
  const padB = 36
  const PW = Math.max(1, W - padL - padR)
  const PH = height - padT - padB
  const raw = Math.max(1, ...data, ...(prev ?? []))
  const step = niceStep(raw / 4)
  const top = step * Math.ceil(raw / step)
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, k) => k * step)
  const x = (i: number) => padL + (n < 2 ? PW / 2 : (i / (n - 1)) * PW)
  const y = (v: number) => padT + PH - (v / top) * PH
  const path = (d: number[]) => d.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('')
  const i = hover ?? n - 1
  const tx = x(i)
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(PW / 96))))
  const xl = labels
    .map((l, k) => ({ l, k }))
    .filter(({ k }) => k === n - 1 || (k % every === 0 && n - 1 - k >= every * 0.6))
    .filter(({ k }) => hover === null || Math.abs(x(k) - tx) > 56)
  const tipW = 184
  const tipLeft = tx + 16 + tipW > W ? tx - 16 - tipW : tx + 16
  const move = (d: number) => setHover((h) => Math.min(n - 1, Math.max(0, (h ?? n - 1) + d)))

  return (
    <div
      ref={box}
      className="a-area"
      style={{ height }}
      role="group"
      tabIndex={0}
      aria-label={`${label}. Latest ${format(data[n - 1] ?? 0)}. Use the arrow keys to read each day.`}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        setHover(Math.min(n - 1, Math.max(0, Math.round(((e.clientX - r.left - padL) / PW) * (n - 1)))))
      }}
      onMouseLeave={() => setHover(null)}
      onBlur={() => setHover(null)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') move(-1)
        else if (e.key === 'ArrowRight') move(1)
        else if (e.key === 'Home') setHover(0)
        else if (e.key === 'End') setHover(n - 1)
        else if (e.key === 'Escape') setHover(null)
        else return
        e.preventDefault()
      }}
    >
      {W > 0 && (
        <svg width={W} height={height} aria-hidden="true">
          <defs>
            <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="var(--chart-1)" stopOpacity=".14" />
              <stop offset=".7" stopColor="var(--chart-1)" stopOpacity=".04" />
              <stop offset="1" stopColor="var(--chart-1)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {ticks.map((t) => (
            <g key={t}>
              <line className="grid" x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} strokeDasharray={t === 0 ? undefined : '3 5'} />
              <text x={padL - 12} y={y(t)} textAnchor="end" dominantBaseline="middle">
                {axis(t)}
              </text>
            </g>
          ))}
          {prev && <path className="prev" d={path(prev)} />}
          <path d={`${path(data)}L${x(n - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill={`url(#${gid})`} />
          <path className="main" d={path(data)} />
          {hover !== null && <line className="cursor" x1={tx} x2={tx} y1={padT} y2={padT + PH} />}
          {hover !== null && prev && <circle className="dot-prev" cx={tx} cy={y(prev[i] ?? 0)} r="3.5" />}
          <circle className="dot" cx={tx} cy={y(data[i] ?? 0)} r="5" />
          {xl.map(({ l, k }) => (
            <text key={k} x={x(k)} y={height - 12} textAnchor={k === 0 ? 'start' : k === n - 1 && hover === null ? 'end' : 'middle'}>
              {l}
            </text>
          ))}
        </svg>
      )}
      {hover !== null && (
        <>
          <div className="a-tip" style={{ left: tipLeft, top: padT, width: tipW }}>
            <span className="a-tip-head">{labels[i]}</span>
            <span className="a-tip-row">
              <i style={{ background: 'var(--chart-1)' }} />
              {curLabel}
              <b>{format(data[i] ?? 0)}</b>
            </span>
            {prev && (
              <span className="a-tip-row">
                <i style={{ background: 'var(--chart-2)' }} />
                {prevLabel}
                <b>{format(prev[i] ?? 0)}</b>
              </span>
            )}
          </div>
          <span className="a-xpill" style={{ left: Math.min(W - 40, Math.max(40, tx)) }}>
            {labels[i]}
          </span>
        </>
      )}
      <span className="a-sr" aria-live="polite">
        {hover !== null ? `${labels[i] ?? ''}: ${format(data[i] ?? 0)}` : ''}
      </span>
    </div>
  )
}

type BarDatum = { label: string; value: number; compare?: number; tip?: string }

export function Bars({ data, format, height = 200, label, highlight, curLabel = 'Sales', compareLabel = 'Before' }: { data: BarDatum[]; format: (n: number) => string; height?: number; label: string; highlight?: number; curLabel?: string; compareLabel?: string }) {
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(1, ...data.map((d) => Math.max(d.value, d.compare ?? 0)))
  const hi = highlight ?? data.reduce((b, d, i) => (d.value > data[b].value ? i : b), 0)
  return (
    <div className="a-vbars" style={{ height }} role="img" aria-label={label} onMouseLeave={() => setHover(null)}>
      {data.map((d, i) => (
        <div key={i} className={`a-vbar${i === hi ? ' is-on' : ''}${hover === i ? ' is-hover' : ''}`} onMouseEnter={() => setHover(i)}>
          <div className="a-vbar-plot">
            {d.compare !== undefined && <b style={{ height: `${(d.compare / max) * 100}%` }} />}
            <i style={{ height: `${d.value ? Math.max(1.5, (d.value / max) * 100) : 0}%` }} />
            {hover === i && (
              <span className="a-tip a-vbar-tip">
                <span className="a-tip-head">{d.tip ?? d.label}</span>
                <span className="a-tip-row">
                  <i style={{ background: i === hi ? 'var(--accent)' : 'var(--chart-2)' }} />
                  {curLabel}
                  <b>{format(d.value)}</b>
                </span>
                {d.compare !== undefined && (
                  <span className="a-tip-row">
                    <i style={{ background: 'var(--chart-3)' }} />
                    {compareLabel}
                    <b>{format(d.compare)}</b>
                  </span>
                )}
              </span>
            )}
          </div>
          <span className="a-vbar-label">{d.label}</span>
        </div>
      ))}
    </div>
  )
}

export function HBars({ data, format, chunks }: { data: { label: string; value: number; sub?: string }[]; format: (n: number) => string; chunks?: number }) {
  const max = Math.max(1, ...data.map((d) => d.value))
  return (
    <div className="a-stack-s" style={{ gap: 18 }}>
      {data.map((d, i) => (
        <div key={d.label} className="a-hbar">
          <span className="a-ellipsis">
            {d.label}
            {d.sub && <span className="a-faint"> · {d.sub}</span>}
          </span>
          <span className="a-num a-strong">{format(d.value)}</span>
          {chunks ? (
            <div className="a-chunks" aria-hidden="true" style={{ ['--c' as string]: i === 0 ? 'var(--accent)' : 'var(--chart-2)' }}>
              {Array.from({ length: chunks }, (_, k) => <i key={k} className={k < Math.max(1, Math.round((d.value / max) * chunks)) ? 'is-on' : undefined} style={{ transitionDelay: `${k * 12}ms` }} />)}
            </div>
          ) : (
            <div className="a-hbar-track">
              <i style={{ width: `${(d.value / max) * 100}%`, background: i === 0 ? 'var(--accent)' : undefined }} />
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

export function Mix({ data, format }: { data: { label: string; value: number; color?: string }[]; format: (n: number) => string }) {
  const total = Math.max(1, data.reduce((a, d) => a + d.value, 0))
  const color = (i: number) => data[i].color ?? MIX[i % MIX.length]
  return (
    <div className="a-stack" style={{ gap: 20 }}>
      <div className="a-seg" role="img" aria-label={data.map((d) => `${d.label} ${Math.round((d.value / total) * 100)}%`).join(', ')}>
        {data.map((d, i) =>
          d.value > 0 ? (
            <div key={d.label} style={{ flexGrow: d.value }}>
              <span>{Math.round((d.value / total) * 100)}%</span>
              <i style={{ background: color(i) }} />
            </div>
          ) : null,
        )}
      </div>
      <div className="a-legend">
        {data.map((d, i) => (
          <div key={d.label} className="a-legend-row">
            <i style={{ background: color(i) }} />
            <span>{d.label}</span>
            <b>{format(d.value)}</b>
            <em>{Math.round((d.value / total) * 100)}%</em>
          </div>
        ))}
      </div>
    </div>
  )
}

export function Heatmap({ rows, cols, values, format, label }: { rows: string[]; cols: string[]; values: number[][]; format: (n: number) => string; label: string }) {
  const max = Math.max(1, ...values.flat())
  let pr = 0
  let pc = 0
  values.forEach((r, i) => r.forEach((v, j) => v > values[pr][pc] && ((pr = i), (pc = j))))
  return (
    <div className="a-heat" role="img" aria-label={`${label}. Busiest is ${rows[pr]} at ${cols[pc]}, ${format(values[pr]?.[pc] ?? 0)}.`}>
      <div className="a-heat-grid" style={{ gridTemplateColumns: `36px repeat(${cols.length}, minmax(0, 1fr))` }}>
        {rows.map((r, i) => (
          <Fragment key={r}>
            <span className="a-heat-y">{r}</span>
            {cols.map((c, j) => (
              <i key={c} title={`${r}, ${c}: ${format(values[i][j])}`} className={i === pr && j === pc ? 'is-peak' : undefined} style={{ ['--k' as string]: `${Math.round(4 + (values[i][j] / max) * 72)}%` }} />
            ))}
          </Fragment>
        ))}
        <span />
        {cols.map((c, j) => (
          <span key={c} className="a-heat-x">
            {j % 2 === 0 ? c : ''}
          </span>
        ))}
      </div>
      <div className="a-heat-legend" aria-hidden="true">
        <span>Quieter</span>
        {[6, 22, 40, 58, 76].map((k) => (
          <i key={k} style={{ ['--k' as string]: `${k}%` }} />
        ))}
        <span>Busier</span>
      </div>
    </div>
  )
}

export function Gauge({ data, label, children }: { data: { value: number; color: string }[]; label: string; children: ReactNode }) {
  const N = 52
  const total = data.reduce((a, d) => a + d.value, 0)
  const colors: string[] = []
  let acc = 0
  if (total > 0)
    data.forEach((d) => {
      acc += d.value
      const upto = Math.round((acc / total) * N)
      while (colors.length < upto) colors.push(d.color)
    })
  while (colors.length < N) colors.push('var(--surface-3)')
  const cx = 120
  const cy = 116
  return (
    <div className="a-gauge" role="img" aria-label={label}>
      <svg viewBox="0 0 240 176" aria-hidden="true">
        {colors.map((c, i) => {
          const a = ((-120 + (240 * i) / (N - 1)) * Math.PI) / 180
          const s = Math.sin(a)
          const k = Math.cos(a)
          return <line key={i} x1={cx + 82 * s} y1={cy - 82 * k} x2={cx + 104 * s} y2={cy - 104 * k} stroke={c} strokeWidth="4.5" strokeLinecap="round" />
        })}
      </svg>
      <div className="a-gauge-center">{children}</div>
    </div>
  )
}

export function TickBar({ items, label }: { items: { color: string; label: string }[]; label: string }) {
  return (
    <div className="a-ticks" role="img" aria-label={label}>
      {items.map((t, i) => (
        <i key={i} title={t.label} style={{ background: t.color }} />
      ))}
    </div>
  )
}
