// Pictures made of character tiles. Each run of tiles is one dashed line, and
// the characters are a pattern laid over it, which keeps a scene small.

const WIDTH = 1920
const HEIGHT = 1200
const CELL_X = 16
const CELL_Y = 22

/** A repeatable random source, so a scene comes out the same every time. */
const random = (seed: number) => {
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
export const tiles = (width: number, height: number, paint: Paint): string => {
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

  return `<g class="t">${colored}<path stroke="url(#ink)" d="${all}"/></g>`
}

export const at = (x: number, y: number, inner: string) => `<g transform="translate(${round(x)} ${round(y)})">${inner}</g>`

/**
 * Dots that fade and grow in, flicker, and go, each in its own time. A dot has
 * three places and takes them in turn, moving while it can't be seen. Now and
 * then it sits one out.
 *
 * All dots change on the same ticks, so the times below are exact, and they have
 * a layer of their own: the rest of the scene is not drawn again with them.
 */
export const twinkling = (seed: number, count: number, color: string) => {
  const next = random(seed)
  const places = 3
  // Each place takes five beats, and the dot shows for four of them.
  const beat = 1.2
  const seconds = places * 5 * beat
  const ticks = 10
  const place = () => ({ x: Math.round(next() * WIDTH), y: Math.round(next() * HEIGHT) })
  const looks = [
    'opacity:0;scale:.2',
    'opacity:var(--o);scale:1.5',
    'opacity:calc(var(--o)*.35);scale:.7',
    'opacity:var(--o);scale:1.2',
    'opacity:0;scale:.2',
  ]
  const frames = Array.from({ length: places }, (_, at) =>
    looks
      .map((look, i) => {
        const time = (((at * 5 + i) / (places * 5)) * 100).toFixed(6)

        return `${time}%{translate:var(--p${at});${look.replaceAll('--o', `--o${at}`)}}`
      })
      .join(''),
  ).join('')

  return {
    motion: `.twinkle{animation:twinkle ${seconds}s steps(${beat * ticks}) infinite}.twinkles{will-change:transform}@keyframes twinkle{${frames}to{translate:var(--p0);opacity:0;scale:.2}}`,
    body: `<g class="twinkles">${Array.from({ length: count }, () => {
      const start = place()
      const turns = Array.from({ length: places }, (_, i) => {
        const { x, y } = i === 0 ? start : place()

        return `--p${i}:${x - start.x}px ${y - start.y}px;--o${i}:${next() < 0.3 ? 0 : 1}`
      }).join(';')
      const radius = [1, 1.2, 1.5, 2][Math.floor(next() * 4)] ?? 1

      return at(
        start.x,
        start.y,
        `<circle class="twinkle" r="${radius}" fill="${color}" style="${turns};animation-delay:-${Math.floor(next() * seconds * ticks) / ticks}s"/>`,
      )
    }).join('')}</g>`,
  }
}

const GLYPHS = [
  'M7 5v9q0 2 3 2M4 9h6',
  'M10 5L4 16M4.500 6.500h.1M9.700 14.500h.1',
  'M10 7Q9 5 7 5T4.500 7.500T7 10.500T9.800 13.500T7 16T4 14',
  'M7.500 8v.1M7.500 14l-1 3',
]

// The characters of a waiting terminal: a cross and stars.
const STARS = [
  'M7.5 7v8M3.5 11h8',
  'M7.5 7v8M3.5 11h8M4.7 8.2l5.6 5.6M10.3 8.2l-5.6 5.6',
  'M7.5 6.5v9M3.6 8.7l7.8 4.6M11.4 8.7l-7.8 4.6',
  'M4.5 8l6 6M10.5 8l-6 6',
]

const COLUMNS = 8
const ROWS = 6

/** A pattern of characters. `glyph` gives the drawing for a cell, or nothing to leave it empty. */
const inkPattern = (id: string, glyph: (cell: number) => string | undefined, opacity = 0.5) => {
  let marks = ''

  for (let cell = 0; cell < COLUMNS * ROWS; cell++) {
    const d = glyph(cell)

    if (d !== undefined) {
      marks += `<path transform="translate(${(cell % COLUMNS) * CELL_X} ${Math.floor(cell / COLUMNS) * CELL_Y})" d="${d}"/>`
    }
  }

  return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${COLUMNS * CELL_X}" height="${ROWS * CELL_Y}"><g fill="none" stroke="#000" stroke-opacity="${opacity}" stroke-width="1.7" stroke-linecap="round">${marks}</g></pattern>`
}

const ink = () => {
  const next = random(11)

  return inkPattern('ink', () => GLYPHS[Math.floor(next() * GLYPHS.length)])
}

/**
 * Characters that change while the tiles under them stay. The cells are dealt
 * into groups that take turns, so a few change at a time and never all at once.
 */
export const changingInk = (isStill: boolean) => {
  const groups = 4
  const faces = isStill ? 1 : 5
  const seconds = 4
  const all = [...GLYPHS, ...STARS]
  const next = random(29)
  const cells = Array.from({ length: COLUMNS * ROWS }, () => ({
    group: Math.floor(next() * groups),
    // Each cell goes through the characters from its own start, so no face repeats the last.
    start: Math.floor(next() * all.length),
    stride: [1, 3, 5][Math.floor(next() * 3)] ?? 1,
  }))
  const layers = Array.from({ length: groups * faces }, (_, i) => ({
    id: `ink${i}`,
    group: i % groups,
    face: Math.floor(i / groups),
  }))

  return {
    defs: layers
      .map(({ id, group, face }) =>
        inkPattern(
          id,
          at => {
            const cell = cells[at]

            return cell?.group === group ? all[(cell.start + face * cell.stride) % all.length] : undefined
          },
          0.6,
        ),
      )
      .join(''),
    motion: `.turn{animation:turn ${seconds}s step-end infinite}@keyframes turn{0%{opacity:1}${100 / faces}%{opacity:0}}`,
    /** Lays the changing characters over a drawing made by `tiles`. */
    over: (drawn: string) =>
      drawn.replace(/<path stroke="url\(#ink\)" d="([^"]*)"\/>/, (_, d: string) =>
        layers
          .map(({ id, group, face }) => {
            // Behind by this much, a layer shows when its turn comes.
            const wait = (face + group / groups) * (seconds / faces)

            return `<path class="turn" opacity="${face === 0 ? 1 : 0}" style="animation-delay:-${Math.round((seconds - wait) * 1000) / 1000}s" stroke="url(#${id})" d="${d}"/>`
          })
          .join(''),
      ),
  }
}

export type Drawing = {
  /** The background's colors, from the top left to the bottom right. */
  sky: readonly string[]
  /** Extra gradients. */
  defs?: string
  /** Extra styles, for what moves in its own way. The small picture has none. */
  motion?: string
  body: string
  /** The part the small picture shows: x, y and width. */
  crop: readonly [x: number, y: number, width: number]
}

export const render = ({ sky, defs = '', motion = '', body, crop }: Drawing, isThumb: boolean): string => {
  const [x, y, width] = crop
  const viewBox = isThumb ? `${x} ${y} ${width} ${Math.round((width * 4) / 7)}` : `0 0 ${WIDTH} ${HEIGHT}`
  const stops = sky.map((color, i) => `<stop offset="${round(i / (sky.length - 1))}" stop-color="${color}"/>`).join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" preserveAspectRatio="xMidYMid slice">
<style>.t path{fill:none;stroke-width:21;stroke-dasharray:15 1}${isThumb ? '' : motion}</style>
<defs><linearGradient id="sky" x1="0" y1="0" x2=".6" y2="1">${stops}</linearGradient>${defs}${ink()}
<pattern id="mesh" patternUnits="userSpaceOnUse" width="${CELL_X}" height="${CELL_Y}"><path d="M0 0H${CELL_X}M0 0V${CELL_Y}" stroke="#fff" stroke-opacity=".05"/></pattern></defs>
<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#sky)"/><rect width="${WIDTH}" height="${HEIGHT}" fill="url(#mesh)"/>
${body}
</svg>`
}
