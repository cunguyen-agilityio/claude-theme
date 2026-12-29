// Pictures made of character tiles. Each run of tiles is one dashed line, and
// the characters are a pattern laid over it, which keeps a scene small.

export const WIDTH = 1920
export const HEIGHT = 1200
export const CELL_X = 16
export const CELL_Y = 22

/** A repeatable random source, so a scene comes out the same every time. */
export const random = (seed: number) => {
  let state = seed

  return () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed

    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

const round = (value: number) => Math.round(value * 10) / 10

/** The color at a point, in pixels from the picture's center, or undefined for none. */
export type Paint = (x: number, y: number) => string | undefined

/** Tiles covering a box of `width` by `height`, centered on 0,0. */
export const tiles = (width: number, height: number, paint: Paint, { shadow = false } = {}): string => {
  const columns = Math.ceil(width / CELL_X)
  const rows = Math.ceil(height / CELL_Y)
  const left = -Math.floor(columns / 2) * CELL_X
  const top = -Math.floor(rows / 2) * CELL_Y
  const runs = new Map<string, string>()
  let all = ''

  for (let row = 0; row < rows; row++) {
    const y = top + row * CELL_Y
    let start = 0
    let color: string | undefined

    for (let column = 0; column <= columns; column++) {
      const x = left + column * CELL_X
      const next = column < columns ? paint(x + CELL_X / 2, y + CELL_Y / 2) : undefined

      if (next !== color) {
        if (color !== undefined) {
          const run = `M${start} ${y + CELL_Y / 2}H${x}`
          runs.set(color, (runs.get(color) ?? '') + run)
          all += run
        }
        start = x
        color = next
      }
    }
  }
  const colored = [...runs].map(([color, d]) => `<path stroke="${color}" d="${d}"/>`).join('')
  const under = shadow ? `<path stroke="#000" stroke-opacity=".16" transform="translate(48 66)" d="${all}"/>` : ''

  return `<g class="t">${under}${colored}<path stroke="url(#ink)" d="${all}"/></g>`
}

export const at = (x: number, y: number, inner: string) => `<g transform="translate(${round(x)} ${round(y)})">${inner}</g>`

// Everything moves on the same clock, this many times a second: between two
// ticks nothing is drawn again, which is what keeps a scene light. For the same
// reason, only small things move. Skies, glows and water stay still.
const TICKS = 15

const tick = (seconds: number) => Math.round(seconds * TICKS) / TICKS

/** Moves in a straight line through its place, from off screen to off screen, over and over. */
export const crossing = (dx: number, dy: number, seconds: number, inner: string) =>
  `<g class="cross" style="--x:${dx}px;--y:${dy}px;animation-duration:${seconds}s;animation-delay:-${seconds / 2}s;animation-timing-function:steps(${seconds * TICKS})">${inner}</g>`

/** Rocks between two places, slowing down at each end. */
export const swaying = (dx: number, dy: number, seconds: number, delay: number, inner: string) => {
  const steps = Math.max(1, Math.round((seconds * TICKS) / WAVE))

  return `<g class="sway" style="--x:${dx}px;--y:${dy}px;animation-duration:${tick((steps * WAVE) / TICKS)}s;animation-delay:-${tick(delay)}s;animation-timing-function:steps(${steps})">${inner}</g>`
}

/** Fades down and back up. For small things only. */
export const glowing = (seconds: number, delay: number, inner: string) =>
  `<g class="glow" style="animation-duration:${tick(seconds)}s;animation-delay:-${tick(delay)}s;animation-timing-function:steps(${Math.round(seconds * TICKS)})">${inner}</g>`

/** Short rows of dashes, like light on water. */
export const ripples = (seed: number, count: number, color: string): string => {
  const next = random(seed)
  let d = ''

  for (let i = 0; i < count; i++) {
    const x = Math.floor((next() * WIDTH) / CELL_X) * CELL_X
    const y = Math.floor((next() * HEIGHT) / CELL_Y) * CELL_Y
    const rows = 2 + Math.floor(next() * 4)

    for (let row = 0; row < rows; row++) {
      const inset = Math.floor(next() * 4) * CELL_X
      d += `M${x + inset} ${y + row * CELL_Y}h${(4 + Math.floor(next() * 8)) * CELL_X}`
    }
  }

  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-dasharray="7 9" stroke-opacity=".35"/>`
}

/** Small dots. A few of them twinkle. */
export const specks = (seed: number, count: number, color: string, bottom = HEIGHT): string => {
  const next = random(seed)
  const dot = () => `M${Math.round(next() * WIDTH)} ${Math.round(next() * bottom)}h.1`
  const draw = (d: string, width: number) =>
    `<path d="${d}" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`
  const still = draw(Array.from({ length: count }, dot).join(''), 3)

  return still + Array.from({ length: 8 }, (_, i) => glowing(3 + (i % 4), i, draw(dot(), 5))).join('')
}

const GLYPHS = [
  'M7 5v9q0 2 3 2M4 9h6',
  'M10 5L4 16M4.500 6.500h.1M9.700 14.500h.1',
  'M10 7Q9 5 7 5T4.500 7.500T7 10.500T9.800 13.500T7 16T4 14',
  'M7.500 8v.1M7.500 14l-1 3',
]

const ink = () => {
  const next = random(11)
  let marks = ''

  for (let row = 0; row < 6; row++) {
    for (let column = 0; column < 8; column++) {
      marks += `<path transform="translate(${column * CELL_X} ${row * CELL_Y})" d="${GLYPHS[Math.floor(next() * GLYPHS.length)]}"/>`
    }
  }

  return `<pattern id="ink" patternUnits="userSpaceOnUse" width="${8 * CELL_X}" height="${6 * CELL_Y}"><g fill="none" stroke="#000" stroke-opacity=".5" stroke-width="1.7" stroke-linecap="round">${marks}</g></pattern>`
}

// Half a wave, cut into this many straight pieces.
const WAVE = 8

const wave = Array.from({ length: WAVE + 1 }, (_, i) => {
  const place = Math.round(-Math.cos((i / WAVE) * Math.PI) * 1000) / 1000

  return `${(i * 100) / WAVE}%{transform:translate(calc(var(--x)*${place}),calc(var(--y)*${place}))}`
}).join('')

const MOTION = `.cross{animation:cross infinite}.sway{animation:rock infinite alternate}.glow{animation:dim infinite alternate}
@keyframes cross{from{transform:translate(calc(var(--x)*-1),calc(var(--y)*-1))}to{transform:translate(var(--x),var(--y))}}
@keyframes rock{${wave}}
@keyframes dim{to{opacity:.25}}`

export type Drawing = {
  /** The background's colors, from the top left to the bottom right. */
  sky: readonly string[]
  /** Extra gradients. */
  defs?: string
  body: string
  /** The part the small picture shows: x, y and width. */
  crop: readonly [x: number, y: number, width: number]
}

export const render = ({ sky, defs = '', body, crop }: Drawing, isThumb: boolean): string => {
  const [x, y, width] = crop
  const viewBox = isThumb ? `${x} ${y} ${width} ${Math.round((width * 4) / 7)}` : `0 0 ${WIDTH} ${HEIGHT}`
  const stops = sky.map((color, i) => `<stop offset="${round(i / (sky.length - 1))}" stop-color="${color}"/>`).join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" preserveAspectRatio="xMidYMid slice">
<style>.t path{fill:none;stroke-width:21;stroke-dasharray:15 1}${isThumb ? '' : MOTION}</style>
<defs><linearGradient id="sky" x1="0" y1="0" x2=".6" y2="1">${stops}</linearGradient>${defs}${ink()}
<pattern id="mesh" patternUnits="userSpaceOnUse" width="${CELL_X}" height="${CELL_Y}"><path d="M0 0H${CELL_X}M0 0V${CELL_Y}" stroke="#fff" stroke-opacity=".05"/></pattern></defs>
<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#sky)"/><rect width="${WIDTH}" height="${HEIGHT}" fill="url(#mesh)"/>
${body}
</svg>`
}
