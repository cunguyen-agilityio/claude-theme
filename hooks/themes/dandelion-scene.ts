// A dandelion clock in the wind, drawn like brush and ink against a low sun:
// a dark heart, a few dozen loose seeds, and no two strokes the same.
//
// This is the still picture. `dandelion-wind.ts` bends it in the wind and draws
// the seeds that fly, and where that can't play, the picture stands alone. So a
// change to where the flowers stand has to be made in both.

const FLOWER = { x: 1170, y: 392 }
const ROOT = 1236

const round = (value: number) => Math.round(value * 10) / 10

/** A repeatable random source, so the flower comes out the same every time. */
const random = (seed: number) => {
  let state = seed

  return (from = 0, to = 1) => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed

    return from + (((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296) * (to - from)
  }
}

type Next = ReturnType<typeof random>
type Spot = readonly [x: number, y: number]

/** A point some way out from another, at an angle where 0 is straight up. */
const from = ([x, y]: Spot, angle: number, distance: number): Spot => [
  x + Math.sin(angle) * distance,
  y - Math.cos(angle) * distance,
]

/** One brush stroke: a bent line that goes from one thickness to another. */
const stroke = (start: Spot, bend: Spot, end: Spot, thick: number, thin: number): string => {
  const across = (a: Spot, b: Spot, width: number): Spot => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1

    return [((a[1] - b[1]) / length) * width, ((b[0] - a[0]) / length) * width]
  }
  const first = across(start, bend, thick / 2)
  const middle = across(start, end, (thick + thin) / 4)
  const last = across(bend, end, thin / 2)
  const at = (point: Spot, by: Spot, sign: number) => `${round(point[0] + by[0] * sign)} ${round(point[1] + by[1] * sign)}`

  return `M${at(start, first, 1)}Q${at(bend, middle, 1)} ${at(end, last, 1)}L${at(end, last, -1)}Q${at(bend, middle, -1)} ${at(start, first, -1)}Z`
}

/** A small round blot, a little out of shape. */
const blot = ([x, y]: Spot, radius: number, next: Next): string => {
  const r = [0, 1, 2, 3].map(() => radius * next(0.8, 1.2)) as [number, number, number, number]

  return (
    `M${round(x - r[0])} ${round(y)}Q${round(x - r[0])} ${round(y - r[1])} ${round(x)} ${round(y - r[1])}T${round(x + r[2])} ${round(y)}` +
    `Q${round(x + r[2])} ${round(y + r[3])} ${round(x)} ${round(y + r[3])}T${round(x - r[0])} ${round(y)}Z`
  )
}

/** The hairs at the end of a seed: a handful of quick flicks around one point. */
const tuft = (center: Spot, angle: number, length: number, hairs: number, next: Next): string => {
  let d = blot(center, length * 0.11, next)

  for (let i = 0; i < hairs; i++) {
    const across = ((i + 0.5) / hairs) * 2 - 1
    const way = angle + across * 1.55 + next(-0.13, 0.13)
    const reach = length * next(0.72, 1.12) * (1 - 0.18 * Math.abs(across))
    const tip = from(center, way, reach)
    // Each hair curls a little back toward the middle.
    const bend = from(center, way + across * 0.3 + next(-0.1, 0.1), reach * 0.55)
    d += stroke(center, bend, tip, length * next(0.075, 0.11), length * 0.03)
  }

  return d
}

/** The grain at the bottom of a seed: a slim drop. */
const grain = (bottom: Spot, angle: number, length: number, width: number): string => {
  const top = from(bottom, angle, length)
  const left = from(from(bottom, angle, length * 0.42), angle - Math.PI / 2, width)
  const right = from(from(bottom, angle, length * 0.42), angle + Math.PI / 2, width)
  const at = ([x, y]: Spot) => `${round(x)} ${round(y)}`

  return `M${at(bottom)}Q${at(left)} ${at(top)}Q${at(right)} ${at(bottom)}Z`
}

/** The seeds that stay, at different depths, so some tufts sit inside the rim. */
const seeds = (count: number, near: number, far: number, seed: number): string => {
  const next = random(seed)
  let d = ''

  for (let i = 0; i < count; i++) {
    const angle = i * 2.39996 + next(-0.16, 0.16)
    const distance = near + (far - near) * Math.sqrt((i + 0.5) / count) + next(-7, 7)

    // The stem has the bottom to itself.
    if (Math.abs(Math.sin(angle / 2)) > 0.985) {
      continue
    }
    const end = from([0, 0], angle, distance)
    const start = from([0, 0], angle + next(-0.12, 0.12), 13)
    const bend = from([0, 0], angle + next(-0.13, 0.13), distance * 0.55)
    d += stroke(start, bend, end, 1.9, 0.9) + grain(start, angle, next(15, 21), next(2.6, 3.6))
    d += tuft(end, angle + next(-0.2, 0.2), next(17, 23), 7 + Math.floor(next() * 3), next)
  }

  return d
}

/** The heart of the flower: a rough dark ball, with withered leaves below. */
const heart = (radius: number, seed: number): string => {
  const next = random(seed)
  const edge = Array.from({ length: 18 }, (_, i) => from([0, 0], (i / 18) * Math.PI * 2, radius * next(0.88, 1.1)))
  const ball = `M${edge.map(([x, y]) => `${round(x)} ${round(y)}`).join('L')}Z`
  const leaves = [-2.35, -2.72, -3.0, 2.95, 2.62, 2.3].map(angle => {
    const base = from([0, 0], angle, radius * 0.6)
    const tip = from([0, 0], angle + next(-0.1, 0.1), radius * next(1.9, 2.5))

    return stroke(base, from(base, angle + (angle < 0 ? 0.5 : -0.5), radius * 0.9), tip, radius * 0.42, 0.6)
  })

  return ball + leaves.join('')
}

/** A loose seed standing up, in one of a few shapes. */
const loose = (id: number): string => {
  const next = random(70 + id)
  const neck: Spot = [next(-3, 3), -42]
  const d =
    grain([0, 54], 0, 20, 4.2) +
    stroke([0, 36], [next(-8, 8), -4], neck, 2.1, 1.1) +
    tuft(neck, next(-0.15, 0.15), 25, 10 + (id % 2), next)

  return `<path id="s${id}" class="ink" d="${d}"/>`
}

/** Another kind of seed head for the distance: pins with round ends. */
const pins = (count: number, reach: number, seed: number): string => {
  const next = random(seed)
  let d = heart(13, seed)

  for (let i = 0; i < count; i++) {
    const angle = i * 2.39996 + next(-0.1, 0.1)
    const distance = reach * (0.5 + 0.5 * Math.sqrt((i + 0.5) / count)) * next(0.93, 1.07)

    if (Math.abs(Math.sin(angle / 2)) > 0.96) {
      continue
    }
    const end = from([0, 0], angle, distance)
    d += stroke([0, 0], from([0, 0], angle + next(-0.12, 0.12), distance * 0.5), end, 2, 1.1) + blot(end, next(3.6, 5.4), next)
  }

  return d
}

/** A stem from the ground to the head, uneven like a slow brush stroke. */
const stem = (x: number, y: number, rootX: number, thick: number, seed: number): string => {
  const next = random(seed)
  const steps = 9
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const up = i / steps
    // Nearly straight, with a slight bow. The wind shader knows this curve too.
    const middle = rootX + (x - rootX) * up ** 1.3 + (i % steps ? next(-1.2, 1.2) : 0)
    const half = (thick / 2) * (1.25 - 0.55 * up) * next(0.86, 1.14)

    return { y: round(1010 + (y - 1010) * up), left: round(middle - half), right: round(middle + half) }
  })
  // Smooth through the points: each one bends the line toward the next.
  const smooth = (side: readonly Spot[]) =>
    side
      .slice(1, -1)
      .map(([px, py], i) => {
        const after = side[i + 2]!
        const isLast = i === side.length - 3

        return `Q${px} ${py} ${isLast ? after[0] : round((px + after[0]) / 2)} ${isLast ? after[1] : round((py + after[1]) / 2)}`
      })
      .join('')
  const left = points.map(point => [point.left, point.y] as const)
  const right = points.map(point => [point.right, point.y] as const).reverse()

  return `M${left[0]!.join(' ')}${smooth(left)}L${right[0]!.join(' ')}${smooth(right)}Z`
}

/** Blades of grass, thin and bent by the same wind. */
const grass = (seed: number, count: number, low: number, high: number): string => {
  const next = random(seed)
  let d = ''

  for (let i = 0; i < count; i++) {
    const x = next(-60, 1660)
    const height = next(low, high) * (0.75 + 0.25 * Math.sin(x / 170 + seed))
    const lean = next(-0.55, 0.18) * height
    const half = next(2, 4.5)
    const top = 1010 - height
    const bend = round(x + lean * 0.25)
    const middle = round(top + height * 0.4)
    d += `M${round(x - half)} 1010Q${bend} ${middle} ${round(x + lean)} ${round(top)}Q${round(bend + half)} ${middle} ${round(x + half)} 1010Z`
  }

  return d
}

const COLORS = `.stem{fill:#4a2a1e}.sky0{stop-color:#f6e3d0}.sky1{stop-color:#f0cdb0}.sky2{stop-color:#dfa583}.sun0{stop-color:#fff3e0;stop-opacity:.95}.sun1{stop-color:#fbdcbd;stop-opacity:0}
.ink{fill:#4a2a1e}.soft{fill:#8f5a41}.faint{fill:#b98263}.hill{fill:#e3b08f}.back{fill:#c48b69}.front{fill:#6b3f2c}
@media (prefers-color-scheme:dark){.stem{fill:#c08e72}.sky0{stop-color:#181210}.sky1{stop-color:#2a1c16}.sky2{stop-color:#4a2e21}.sun0{stop-color:#d98a63;stop-opacity:.5}.sun1{stop-color:#a3583a;stop-opacity:0}
.ink{fill:#f6dcc8}.soft{fill:#b98468}.faint{fill:#7d5441}.hill{fill:#33221a}.back{fill:#261914}.front{fill:#120c0a}}`

export const dandelionScene = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
<style>
${COLORS}
</style>
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop class="sky0" offset="0"/><stop class="sky1" offset=".6"/><stop class="sky2" offset="1"/></linearGradient>
<radialGradient id="sun"><stop class="sun0" offset="0"/><stop class="sun1" offset="1"/></radialGradient>
</defs>
<rect width="1600" height="1000" fill="url(#sky)"/>
<circle cx="1230" cy="470" r="760" fill="url(#sun)"/>
<path class="hill" d="M-100 872C160 806 420 852 700 868S1240 838 1700 862V1010H-100Z"/>
<path class="back" d="${grass(2, 190, 70, 210)}"/>
<path class="faint" d="${stem(386, 716, 402, 5, 4)}"/><path class="faint" transform="translate(386 712) rotate(-8) scale(.62)" d="${pins(46, 112, 8)}"/>
<path class="faint" d="${stem(1474, 640, 1456, 6, 6)}"/><path class="faint" transform="translate(1474 636) rotate(9) scale(.68)" d="${heart(14, 9)}${seeds(34, 50, 118, 33)}"/>
<path class="stem" d="${stem(FLOWER.x, FLOWER.y, ROOT, 8, 2)}"/>
<g transform="translate(${FLOWER.x} ${FLOWER.y})"><path class="soft" d="${seeds(30, 46, 112, 12)}"/><path class="ink" d="${seeds(34, 58, 136, 40)}${heart(18, 3)}"/></g>
<path class="front" d="${grass(7, 200, 40, 140)}"/>
</svg>`

// The same flower, small and still, with fewer and bolder strokes.
export const dandelionThumb = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="820 170 660 377" preserveAspectRatio="xMidYMid slice">
<style>${COLORS}
.ink{stroke:#4a2a1e;stroke-width:1.6}@media (prefers-color-scheme:dark){.ink{stroke:#f6dcc8}}</style>
<defs><radialGradient id="sun"><stop class="sun0" offset="0"/><stop class="sun1" offset="1"/></radialGradient>${loose(0)}</defs>
<rect class="hill" x="820" y="170" width="660" height="377"/>
<circle cx="1230" cy="400" r="520" fill="url(#sun)"/>
<path class="ink" d="${stem(FLOWER.x + 30, FLOWER.y - 40, ROOT, 11, 2)}"/>
<path class="ink" transform="translate(${FLOWER.x + 30} ${FLOWER.y - 40})" d="${seeds(30, 66, 140, 40)}${heart(21, 3)}"/>
<use href="#s0" transform="translate(1000 285) rotate(-34)"/><use href="#s0" transform="translate(905 400) rotate(12)"/>
</svg>`
