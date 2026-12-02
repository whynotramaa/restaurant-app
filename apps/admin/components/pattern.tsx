import { ART } from '@resto/core/art'

const PLACES: [string, number, number, number][] = [
  ['momo', 16, 20, -8],
  ['chiya', 176, 8, 6],
  ['thukpa', 96, 112, 4],
  ['sel', 240, 132, -10],
  ['lassi', 20, 196, 10],
  ['sekuwa', 160, 236, -6],
  ['thali', 248, 268, 8],
  ['plate', 72, 300, -4],
]

const tile = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="360" viewBox="0 0 320 360"><style>.f{display:none}</style><g fill="none" stroke="#000" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${PLACES.map(([n, x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${r} 32 32)">${ART[n]}</g>`).join('')}</g></svg>`
const url = `url("data:image/svg+xml,${encodeURIComponent(tile)}")`

export function Pattern() {
  return <div className="a-pattern" aria-hidden="true" style={{ maskImage: url, WebkitMaskImage: url }} />
}
