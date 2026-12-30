import type { Buffer } from 'claude-code/shader'
import {
  abs,
  atan,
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
  pow,
  range,
  shader,
  sin,
  size,
  smoothstep,
  sqrt,
  step,
  still,
  table,
  time,
  values,
  vec2,
  vec3,
  vec4,
} from 'claude-code/shader'

// Deep water, played on the GPU: glowing jellyfish that pulse and drift up
// through shafts of light, and small specks that sink past them.
// Places are in window heights from the middle, with y going up. The still
// picture of the same water is in `stills.ts`.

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

// The jellyfish: x as a share of half the width, where it starts on its way
// up, its size and its speed.
const JELLIES = table([
  [0.62, 0.62, 0.115, 0.006],
  [-0.7, 0.4, 0.135, 0.005],
  [-0.36, 0.7, 0.075, 0.0075],
  [0.93, 0.3, 0.085, 0.007],
  [0.34, 0.24, 0.06, 0.008],
  [-0.97, 0.9, 0.06, 0.0085],
])
// What each one glows in.
const GLOWS = table([
  [1, 0.6, 0.42],
  [1, 0.48, 0.78],
  [0.68, 0.56, 1],
  [0.4, 0.74, 1],
  [0.95, 0.62, 0.95],
  [0.5, 0.86, 0.95],
])
const COUNT = 6

/** A place as a jellyfish sees it: the rim of its bell is at 0, the top near 1. */
const seenFrom = (index: number, x: number, y: number) => {
  const one = JELLIES.at(index)
  const span = 1.75
  const push = sin(time * 1.5 + index * 1.9) * 0.012
  const atY = mod(one.y * span + time * one.w, span) - span / 2 + 0.12 + push
  const atX = (one.x * size.x) / size.y / 2 + sin(time * 0.13 + index * 2.4) * 0.03
  const turn = sin(time * 0.21 + index * 1.3) * 0.16
  const fromX = (x - atX) / one.z
  const fromY = (y - atY) / one.z

  return vec2(fromX * cos(turn) + fromY * sin(turn), fromY * cos(turn) - fromX * sin(turn))
}

/** One jellyfish: x is how much it glows, y how white it is, z how solid. */
const jelly = (index: number, x: number, y: number, soft: number) => {
  // The bell closes fast and opens slowly.
  const beat = sin(time * 1.5 + index * 1.9 + 1.2 + sin(time * 1.5 + index * 1.9) * 0.4)
  const wide = 0.93 - beat * 0.09
  const tall = 0.86 + beat * 0.07
  const angle = atan(x / wide, max(y, 0) / tall + 0.0001)

  // The dome, a little fuller than half a ball, and drawn in at its rim.
  const up = y / tall
  const across = x / wide
  const tuck = 1 - 0.1 * smoothstep(0.25, -0.1, up)
  const lobes = 0.035 * abs(sin(across * 9 + index))
  const away = sqrt((across / tuck) * (across / tuck) + max(up, 0) * max(up, 0))
  const under = smoothstep(-0.13 - lobes - soft, -0.13 - lobes + soft, up)
  const bell = smoothstep(1 + soft, 1 - soft, away) * under
  // Thin in the middle and bright at the edge, as clear things are.
  const edge = pow(clamp(away, 0, 1), 5)
  const ribs = pow(abs(cos(angle * 8)), 10) * smoothstep(0.15, 0.7, away) * smoothstep(1, 0.8, away)
  const skin = noise(across * 5 + index * 7, up * 5) * 0.6 + noise(across * 14, up * 14 + index) * 0.4
  const lip = exp(-abs(up + 0.1 + lobes) * 20) * smoothstep(1.02, 0.94, abs(across / tuck))
  const inner = exp(-((across * across) / 0.3 + ((up - 0.3) * (up - 0.3)) / 0.09)) * 0.55
  // Four pale leaves inside, that meet near the top.
  const spoke = abs(across) * 1.15 - 0.09 - (0.66 - up) * 0.2
  const other = abs(across) * 1.15 - 0.3 - (0.66 - up) * 0.5
  const leaves = (exp(-spoke * spoke * 420) + exp(-other * other * 300) * 0.8) * smoothstep(0.14, 0.34, up) * smoothstep(0.74, 0.5, up) * 0.42
  const shine = exp(-((across + 0.36) * (across + 0.36) * 22 + (up - 0.66) * (up - 0.66) * 40)) * 0.6
  const dome = bell * (0.2 + skin * 0.22 + edge * 0.75 + ribs * 0.28 + lip * 0.9 + inner + leaves)

  // Below the rim: frilled arms in the middle, long threads around them.
  const down = max(-up - 0.02, 0)
  const sway = sin(down * 1.7 - time * 0.9 + index * 2) * 0.13 * down + sin(down * 4.2 - time * 1.4 + index) * 0.035 * min(down, 1)
  const pulled = (x - sway) / (wide * (1 - 0.13 * min(down, 2)))
  const lanes = 7
  const lane = clamp(floor(((pulled + 0.86) / 1.72) * lanes), 0, lanes - 1)
  const laneX = ((lane + 0.5) / lanes) * 1.72 - 0.86
  const curl = sin(down * (5 + chance(lane, index) * 4) - time * 1.1 + lane * 2.1) * 0.035 * min(down * 1.5, 1)
  const length = 2 + chance(lane, index + 5) * 1.5
  const off = abs(pulled - laneX - curl)
  const thread = (exp(-off * off * 9000) * 0.75 + exp(-off * 34) * 0.16) * smoothstep(length, length * 0.25, down) * step(0.0001, down)
  const beads = 0.7 + 0.3 * sin(down * 46 + lane * 3)

  let arms = 0

  for (const arm of range(3)) {
    const armX = (arm - 1) * 0.2
    const wave = sin(down * 3.4 - time * 0.8 + arm * 2 + index) * 0.09 * min(down, 1)
    const frill = (noise(down * 10 - time * 0.25, arm * 7 + index) - 0.5) * 0.11 + sin(down * 34 + arm * 2) * 0.015
    const half = (0.1 + frill) * smoothstep(1.75, 0.2, down)
    const armAway = abs(pulled - armX - wave)
    const ribbon = smoothstep(half + 0.02, half - 0.03, armAway) * smoothstep(0, 0.03, half)
    arms = arms + ribbon * (0.22 + 0.5 * smoothstep(half - 0.055, half, armAway) + noise(pulled * 24, down * 18) * 0.2)
  }
  const below = step(0.0001, down) * (1 - bell)
  const trail = arms * smoothstep(1.8, 0.5, down)
  const glow = dome + (thread * beads + trail * 0.8) * below + trail * bell * 0.25

  return vec3(glow, bell * (shine + edge * 0.18 + lip * 0.25 + leaves * 0.3) + trail * below * 0.12, bell * 0.4)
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

/** The water, with its light and its specks: soft, so half as sharp will do. */
const sea = buffer({ scale: 0.6, float: 16 }, p => {
  const x = (p.point.x - size.x / 2) / size.y
  const y = p.point.y / size.y - 0.5

  // Light falls from above and is gone before it gets to the bottom.
  const high = clamp(y + 0.5, 0, 1)
  const murk = noise(x * 2.2 + time * 0.02, y * 2.2) * 0.6 + noise(x * 5 - time * 0.03, y * 5) * 0.4
  const water = blend(vec3(0.01, 0.055, 0.14), vec3(0.03, 0.27, 0.46), pow(high, 1.7) * 0.85 + (murk - 0.5) * 0.22)
  const slant = atan(x - 0.15, 1.35 - y)
  const beams = noise(slant * 9 + time * 0.03, time * 0.05) * 0.6 + noise(slant * 23 - time * 0.04, time * 0.07 + 4) * 0.4
  const shaft = smoothstep(0.48, 0.85, beams) * high * high * 0.42
  let red = water.x + shaft * 0.35
  let green = water.y + shaft * 0.75
  let blue = water.z + shaft * 0.85

  // Specks at three depths, sinking slowly.
  for (const depth of range(3)) {
    const grid = 9 + depth * 7
    const atX = x * grid + depth * 5.3 + sin(time * 0.1 + depth) * 0.3
    const atY = y * grid + time * (0.09 - depth * 0.015)
    const cellX = floor(atX)
    const cellY = floor(atY)
    const from = vec2(atX - cellX - 0.2 - chance(cellX, cellY) * 0.6, atY - cellY - 0.2 - chance(cellY, cellX + 7) * 0.6)
    const big = chance(cellX + 3, cellY + depth)
    const near = sqrt(from.x * from.x + from.y * from.y) / (0.02 + big * 0.045)
    const speck = exp(-near * near) * step(0.45, big) * (0.32 - depth * 0.07) * (0.6 + 0.4 * sin(time * 0.7 + big * 40))
    red = red + speck * 0.6
    green = green + speck * 0.85
    blue = blue + speck
  }

  // The water around each jellyfish takes on some of its light.
  for (const index of range(COUNT)) {
    const at = seenFrom(index, x, y)
    const color = GLOWS.at(index)
    const away = at.x * at.x + (at.y + 0.1) * (at.y + 0.1)
    const halo = exp(-away * 0.55) * 0.13 + exp(-away * 2.2) * 0.1
    red = red + color.x * halo
    green = green + color.y * halo
    blue = blue + color.z * halo
  }

  return vec4(red, green, blue, 1)
})

const shown = picture(p => {
  const x = (p.point.x - size.x / 2) / size.y
  const y = p.point.y / size.y - 0.5
  const soft = p.px / size.y
  const water = sea.sample(p.uv)
  let red = water.x
  let green = water.y
  let blue = water.z

  // The nearest jellyfish here. Only that one gets drawn, as each takes a lot
  // of work, and they keep clear of each other.
  let which = -1
  let nearest = 1.6

  for (const index of range(COUNT)) {
    const at = seenFrom(index, x, y)

    if (abs(at.x) < nearest && at.y < 1.1 && at.y > -3.7) {
      nearest = abs(at.x)
      which = index
    }
  }

  if (which >= 0) {
    const at = seenFrom(which, x, y)
    const color = GLOWS.at(which)
    const one = jelly(which, at.x, at.y, soft / JELLIES.at(which).z)
    red = red * (1 - one.z) + color.x * one.x + one.y
    green = green * (1 - one.z) + color.y * one.x + one.y
    blue = blue * (1 - one.z) + color.z * one.x + one.y
  }

  // Bright places turn white softly and never clip.
  return finished(vec3(1 - exp(-red * 1.25), 1 - exp(-green * 1.25), 1 - exp(-blue * 1.25)), p.point.x, p.point.y)
})

export default shader({ fps: 30, passes: [sea, spread, shown] })
