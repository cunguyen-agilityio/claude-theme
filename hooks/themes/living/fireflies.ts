import type { Buffer } from 'claude-code/shader'
import {
  abs,
  buffer,
  clamp,
  cos,
  dt,
  exp,
  floor,
  fract,
  max,
  min,
  mix,
  mod,
  picture,
  range,
  shader,
  shapes,
  sin,
  size,
  smoothstep,
  sqrt,
  step,
  still,
  time,
  values,
  vec2,
  vec3,
  vec4,
} from 'claude-code/shader'

// A meadow at night, played on the GPU: fireflies wander and blink over tall
// grass that moves in the wind and catches their light, with mist behind it.
// Places are in window heights from the middle, with y going up. The still
// picture of the same meadow is in `stills.ts`.

/** One color on its way to another. */
const blend = (from: vec3, to: vec3, share: number) =>
  vec3(mix(from.x, to.x, share), mix(from.y, to.y, share), mix(from.z, to.z, share))

/** A repeatable random number for a place, from 0 to 1. */
const chance = (x: number, y: number) => fract(sin(x * 127.1 + y * 311.7) * 43758.5453)

/** Smooth noise, from 0 to 1. */
const noise = (x: number, y: number) => {
  const cellX = floor(x)
  const cellY = floor(y)
  const inX = x - cellX
  const inY = y - cellY
  const alongX = inX * inX * (3 - 2 * inX)
  const alongY = inY * inY * (3 - 2 * inY)

  return mix(
    mix(chance(cellX, cellY), chance(cellX + 1, cellY), alongX),
    mix(chance(cellX, cellY + 1), chance(cellX + 1, cellY + 1), alongX),
    alongY,
  )
}

/** Random numbers, four in each place, thrown once. */
const dice = buffer({ size: [512, 2], float: 16, filter: 'nearest', once: true }, p =>
  vec4(chance(p.cell.x, 1 + p.cell.y * 4), chance(p.cell.x, 2 + p.cell.y * 4), chance(p.cell.x, 3 + p.cell.y * 4), chance(p.cell.x, 4 + p.cell.y * 4)),
)

const FLIES = 18

/** Where a firefly is, then how bright, and how near it is to us. */
const fly = (index: number) => {
  const luck = dice.at(vec2(index, 0))
  const more = dice.at(vec2(index, 1))
  const homeX = (fract(index * 0.618 + 0.3) - 0.5) * (size.x / size.y) * 1.04
  const homeY = -0.36 + luck.y * 0.66
  const pace = 0.14 + luck.w * 0.16
  const x = homeX + sin(time * pace + index * 2.1) * 0.09 + sin(time * pace * 2.3 + index) * 0.03
  const y = homeY + cos(time * pace * 1.3 + index * 1.7) * 0.055 + sin(time * pace * 2.9 + index * 3) * 0.018
  // It lights up quickly, fades slowly, and rests for a while in the dark.
  const beat = mod(time * (0.16 + more.x * 0.12) + more.y, 1)
  const bright = smoothstep(0, 0.12, beat) * smoothstep(0.75, 0.25, beat)

  return vec4(x, y, 0.06 + bright * 0.94, luck.z)
}

/** The light of all fireflies on a place, for grass and mist to catch. */
const lights = buffer({ scale: 0.125, float: 16 }, p => {
  const x = (p.point.x - size.x / 2) / size.y
  const y = p.point.y / size.y - 0.5
  let sum = 0

  for (const index of range(FLIES)) {
    const one = fly(index)
    const awayX = x - one.x
    const awayY = y - one.y
    sum = sum + one.z / (1 + (awayX * awayX + awayY * awayY) * 190)
  }

  return vec4(sum, 0, 0, 1)
})

/** The wind: slow gusts that run over the meadow. */
const wind = (x: number) => (noise(x * 1.3 - time * 0.28, time * 0.07) - 0.5) * 0.1 + sin(time * 1.3 + x * 7) * 0.006

/**
 * A row of grass: x is how much a blade covers the place, y how far up the
 * blade it is, and z how light that blade is. `depth` is 0 far and 2 near.
 */
const grass = (depth: number, x: number, y: number, soft: number) => {
  const gap = 0.0085 + depth * 0.0045
  const ground = -0.52 - depth * 0.025
  const up = y - ground
  const gust = wind(x + depth * 0.4) * (0.6 + depth * 0.35)
  let cover = 0
  let place = 0
  let tone = 0

  for (const beside of range(5)) {
    // A tall blade bends over into its neighbors' places, so look at those too.
    const cell = floor((x - gust * up * 4) / gap) + beside - 2
    const seed = mod(cell + depth * 171, 512)
    const luck = dice.at(vec2(seed, 0))
    const more = dice.at(vec2(seed, 1))
    const tall = (0.13 + luck.x * 0.15 + luck.y * luck.z * 0.16) * (0.85 + depth * 0.12) * (0.72 + 0.5 * noise(cell * gap * 5, depth * 9))
    const t = up / tall
    const root = (cell + luck.w) * gap
    const bow = (more.x - 0.5) * 0.12
    const middle = root + bow * t * t + gust * t * t * tall * 5
    const half = gap * (0.36 + more.y * 0.26) * sqrt(max(1 - t, 0))
    const blade = smoothstep(-soft, soft, half - abs(x - middle)) * step(0, t) * step(t, 1)

    if (blade > cover) {
      // One side of the fold down its middle is darker.
      cover = blade
      place = t
      tone = more.z + (x > middle ? 0.18 : -0.1)
    }
  }

  return vec3(cover, place, tone)
}

/** `leaves` is 1 once the next theme is on its way, in this ground color. */
const next = values({
  leaves: [0, 1],
  r: [0, 1],
  g: [0, 1],
  b: [0, 1],
})
const SPREAD = 0.65

/** How long the next theme has been on its way, in seconds. */
const spread: Buffer = buffer({ size: [1, 1], float: 32 }, () =>
  vec4(next.leaves > 0.5 ? spread.at(vec2(0, 0)).r + dt : 0, 0, 0, 1),
)

/** How far a place is inside the circle that covers the scene, in points. */
const inside = (pointX: number, pointY: number) => {
  const played = clamp(spread.at(vec2(0, 0)).r / SPREAD, 0, 1)
  const fromX = pointX - size.x / 2
  const fromY = pointY - size.y * 0.15
  const corner = sqrt(size.x * size.x * 0.25 + size.y * size.y * 0.7225) * 1.3

  return corner * played * (0.45 + 0.55 * played) - sqrt(fromX * fromX + fromY * fromY)
}

/** The scene's color, under the next theme's circle once that is on its way. */
const finished = (color: vec3, pointX: number, pointY: number) => {
  // A speck of noise, or smooth water and sky would show bands.
  const speck = (chance(pointX, pointY) - 0.5) / 160
  // The next theme's circle: a thin white edge, its ground color inside.
  const depth = inside(pointX, pointY)
  const edge = min(size.x, size.y) * 0.03
  const covered = smoothstep(-edge * 0.6, 0, depth) * step(0.0001, spread.at(vec2(0, 0)).r)
  const deep = smoothstep(0, edge, depth)
  // The still picture under this one gives way to it.
  const seen = max(max(smoothstep(0, 1.2, time), still), covered)

  return vec4(
    mix(clamp(color.x, 0, 1) + speck, mix(1, next.r, deep), covered) * seen,
    mix(clamp(color.y, 0, 1) + speck, mix(1, next.g, deep), covered) * seen,
    mix(clamp(color.z, 0, 1) + speck, mix(1, next.b, deep), covered) * seen,
    seen,
  )
}

/** Everything behind the grass. */
const far = buffer({ scale: 0.75, float: 16 }, p => {
  const x = (p.point.x - size.x / 2) / size.y
  const y = p.point.y / size.y - 0.5
  const near = lights.sample(p.uv).r

  // The night sky, with a last green glow over the hills.
  const night = blend(vec3(0.07, 0.17, 0.16), vec3(0.012, 0.035, 0.06), smoothstep(-0.25, 0.42, y))
  const haze = noise(x * 1.6 + time * 0.012, y * 3) * 0.6 + noise(x * 4 - time * 0.02, y * 7) * 0.4
  const starX = x * 46
  const starY = y * 46
  const starCell = chance(floor(starX), floor(starY) + 9)
  const fromX = starX - floor(starX) - 0.2 - chance(floor(starX), 5 + floor(starY)) * 0.6
  const fromY = starY - floor(starY) - 0.2 - chance(floor(starY), floor(starX)) * 0.6
  const twinkle = 0.65 + 0.35 * sin(time * (0.8 + starCell * 1.4) + starCell * 60)
  const star = exp(-(fromX * fromX + fromY * fromY) * (260 + starCell * 500)) * step(0.86, starCell) * smoothstep(0.02, 0.25, y) * twinkle * 0.75
  let color = vec3(night.x + star + haze * 0.012, night.y + star + haze * 0.022, night.z + star * 0.92 + haze * 0.022)

  // Two lines of wooded hills, the far one paler in the mist.
  for (const line of range(2)) {
    const ridge =
      -0.09 - line * 0.09 + (noise(x * (2.6 + line) + line * 17, line * 3) - 0.5) * 0.24 +
      (noise(x * 13 + line * 5, 2) - 0.5) * 0.05 + (noise(x * 46, line + 5 + y * 40) - 0.5) * 0.022
    const hill = smoothstep(-0.004, 0.004, ridge - y)
    const dark = line === 0 ? vec3(0.035, 0.1, 0.095) : vec3(0.014, 0.045, 0.043)
    color = blend(color, dark, hill)
  }

  // Mist that lies over the meadow, and glows where a firefly is.
  const low = exp(-(y + 0.24) * (y + 0.24) * 38)
  const mist = low * (0.35 + haze * 0.65)
  color = blend(color, vec3(0.12, 0.25, 0.22), mist * 0.55)

  return vec4(color.x + near * 0.05, color.y + near * 0.06, color.z + near * 0.014, 1)
})

const shown = picture(p => {
  const x = (p.point.x - size.x / 2) / size.y
  const y = p.point.y / size.y - 0.5
  const soft = p.px / size.y
  const near = lights.sample(p.uv).r
  const behind = far.sample(p.uv)
  let color = vec3(behind.x, behind.y, behind.z)

  // Three rows of grass, from the farthest to the nearest.
  if (y < 0.08) {
    for (const depth of range(3)) {
      const blade = grass(depth, x, y, soft)
      const rise = clamp(blade.y, 0, 1)
      const base = blend(vec3(0.008, 0.03, 0.022), vec3(0.05, 0.17, 0.1), rise * (0.55 + blade.z * 0.5))
      const pale = blend(base, vec3(0.08, 0.18, 0.15), (2 - depth) * 0.24)
      const catches = near * (0.12 + rise * 0.5) * (0.5 + blade.z * 0.6)
      const colored = vec3(pale.x + catches * 0.42, pale.y + catches * 0.55, pale.z + catches * 0.1)
      color = blend(color, colored, blade.x)
    }
  }

  return finished(color, p.point.x, p.point.y)
})

/** How far a firefly's own light reaches. Beyond that, `lights` has it. */
const REACH = 0.13

const flies = shapes(
  { count: 6, instances: FLIES, cover: 0.9, blend: 'add' },
  (vertex, instance) => {
    const one = fly(instance)
    const right = vertex === 1 || vertex === 2 || vertex === 4 ? 1 : -1
    const up = vertex === 2 || vertex === 4 || vertex === 5 ? 1 : -1

    return {
      at: vec2(((one.x + right * REACH) * 2 * size.y) / size.x, (one.y + up * REACH) * 2),
      a: vec4(right * REACH, up * REACH, one.z, one.w),
    }
  },
  spot => {
    const away = sqrt(spot.a.x * spot.a.x + spot.a.y * spot.a.y)
    // Near ones are larger and out of focus: a soft disc, not a point.
    const wide = 0.0028 + spot.a.w * spot.a.w * 0.0065
    const isNear = smoothstep(0.7, 0.95, spot.a.w)
    const heart = mix(exp(-(away * away) / (wide * wide)), smoothstep(wide * 1.7, wide * 1.2, away) * 0.55, isNear)
    const glow = exp(-away / (wide * 3.4)) * 0.5 + exp(-away / (wide * 11)) * 0.17
    const isCovered = smoothstep(-20, 0, inside(spot.point.x, spot.point.y)) * step(0.0001, spread.at(vec2(0, 0)).r)
    const seen = spot.a.z * max(smoothstep(0, 1.2, time), still) * (1 - isCovered)
    const shine = (heart * 1.25 + glow * smoothstep(REACH, REACH * 0.45, away)) * seen

    return vec4(min(shine * 0.92, 1), min(shine, 1), min(shine * 0.3 + heart * seen * 0.35, 1), 0)
  },
)

export default shader({ fps: 30, passes: [dice, lights, far, spread, shown, flies] })
