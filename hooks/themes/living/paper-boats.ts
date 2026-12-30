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

// Folded paper boats on a quiet lake, played on the GPU. They bob on small
// waves, over reflections that the waves break, between fallen leaves.
// Places are in window heights from the middle, with y going up. The still
// picture of the same lake is in `stills.ts`.

/** One color on its way to another. */
const blend = (from: vec3, to: vec3, share: number) =>
  vec3(mix(from.x, to.x, share), mix(from.y, to.y, share), mix(from.z, to.z, share))

/** A color made brighter or darker. */
const lit = (color: vec3, by: number) => vec3(color.x * by, color.y * by, color.z * by)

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

/** Where the far shore would be, above the window. */
const HORIZON = 0.72

/** How high the water stands at a place on the lake. */
const swell = (x: number, z: number) =>
  noise(x * 1.7 + time * 0.16, z * 1.9 - time * 0.24) * 0.62 +
  noise(x * 4.1 - time * 0.21, z * 4.4 - time * 0.36) * 0.28 +
  noise(x * 9 + time * 0.3, z * 10 - time * 0.6) * 0.1

/** The slope of the water: x across, and y toward us. */
const water = buffer({ scale: 0.6, float: 16 }, p => {
  const x = (p.point.x - size.x / 2) / size.y
  const y = p.point.y / size.y - 0.5
  const far = 1 / (HORIZON - y)
  const lakeX = x * far * 2.2
  const lakeZ = far * 5
  const here = swell(lakeX, lakeZ)

  // Far waves are smaller than a pixel, so there the water only looks smooth.
  const calm = 13 / (0.75 + far * far * 0.16)

  return vec4((swell(lakeX + 0.07, lakeZ) - here) * calm, (swell(lakeX, lakeZ + 0.07) - here) * calm, here, 1)
})

// The boats: x as a share of half the width, how high up the lake, its size,
// and how fast it drifts to the right.
const BOATS = table([
  [0.2, 0.3, 0.05, 0.0022],
  [0.9, 0.2, 0.066, -0.003],
  [0.12, 0.05, 0.085, 0.0034],
  [0.74, -0.1, 0.108, -0.004],
  [0.3, -0.33, 0.13, 0.0046],
])
const COUNT = 5

/** The middle of a boat's waterline: x and y, then how it leans. */
const afloat = (index: number) => {
  const boat = BOATS.at(index)
  const span = size.x / size.y + 0.6
  const x = mod(boat.x * span + time * boat.w, span) - span / 2

  return vec3(
    x,
    boat.y + sin(time * 0.8 + index * 2.3) * boat.z * 0.035,
    sin(time * 0.62 + index * 1.7) * 0.055 + sin(time * 1.1 + index) * 0.02,
  )
}

/** Fine fibers and the odd crease, as paper has. */
const paper = (x: number, y: number) => 0.95 + noise(x * 60, y * 60) * 0.035 + noise(x * 9, y * 7) * 0.05

/**
 * A folded boat from the side. The waterline is at y 0, its tips are at x -1
 * and 1, and the sail's top is at 0.92.
 */
const boat = (x: number, y: number, soft: number) => {
  const side = abs(x)
  const wall = 0.52 + y * 0.86 - side

  // The far wall, in shadow, then the sail, then the near wall over both.
  const back = min(min(0.37 + side * 0.21 - y, wall), y)
  const sail = min(min(0.95 - side * 1.32 - y, y - 0.05), wall)
  const front = min(min(0.27 + side * 0.29 - y, wall), y + 0.02)
  const onBack = smoothstep(-soft, soft, back)
  const onSail = smoothstep(-soft, soft, sail)
  const onFront = smoothstep(-soft, soft, front)

  const grain = paper(x, y)
  const inside = lit(vec3(0.62, 0.7, 0.74), 0.86 + y * 0.35)
  // The sail is folded down the middle, so its halves catch different light.
  const half = smoothstep(-soft, soft, x)
  const crease = 1 - smoothstep(0, 0.014 + soft, side)
  const lightSide = lit(vec3(1, 0.985, 0.95), 0.96 + y * 0.06)
  const darkSide = lit(vec3(0.74, 0.8, 0.84), 0.92 + y * 0.12)
  const sailColor = lit(blend(lightSide, darkSide, half), 1 - crease * 0.1)
  const deepSail = lit(sailColor, 1 - 0.3 * smoothstep(0.16, 0, y - 0.27 - side * 0.29))
  // The near wall bends at two folds that run from the keel to the rim.
  const fold = side - 0.26 - y * 0.52
  const bow = smoothstep(-0.012 - soft, 0.012 + soft, fold)
  const wallLeft = blend(vec3(0.93, 0.95, 0.95), vec3(1, 0.99, 0.96), bow)
  const wallRight = blend(vec3(0.9, 0.925, 0.935), vec3(0.78, 0.83, 0.86), bow)
  const rimLine = 1 - smoothstep(0, 0.02 + soft, abs(0.27 + side * 0.29 - y))
  const wet = 1 - 0.28 * smoothstep(0.11, 0, y)
  const near = lit(blend(wallLeft, wallRight, half), (0.9 + y * 0.18) * wet + rimLine * 0.08)
  const color = lit(blend(blend(inside, deepSail, onSail), near, onFront), grain)

  return vec4(color.x, color.y, color.z, max(onBack, max(onSail, onFront)))
}

/** The sky that the water shows: pale near the shore, and greener overhead. */
const mirrored = (up: number) => blend(vec3(0.78, 0.92, 0.9), vec3(0.17, 0.46, 0.5), clamp(up, 0, 1))

// Fallen leaves: x as a share of half the width, y, size and turn.
const LEAVES = table([
  [-0.62, -0.12, 0.03, 0.5],
  [0.5, 0.16, 0.02, 2.3],
  [-0.86, 0.1, 0.024, 4],
  [0.93, -0.34, 0.036, 1.2],
  [-0.4, 0.36, 0.015, 3.1],
  [0.56, -0.42, 0.038, 5.3],
  [-0.9, -0.4, 0.036, 2.7],
])
const LEAF_COUNT = 7

/** A pointed leaf with a vein, lying on the water. */
const leaf = (index: number, x: number, y: number, pointSoft: number) => {
  const one = LEAVES.at(index)
  const turn = one.w + sin(time * 0.2 + index * 2) * 0.25
  const fromX = (x - (one.x * size.x) / size.y / 2 - sin(time * 0.11 + index) * 0.02) / one.z
  // We look along the water, so what lies on it is flattened.
  const fromY = (y - one.y - sin(time * 0.7 + index * 1.4) * 0.002) / (one.z * 0.5)
  const u = fromX * cos(turn) + fromY * sin(turn)
  const v = fromY * cos(turn) - fromX * sin(turn) + u * u * 0.18
  const soft = pointSoft / one.z
  const t = clamp((u + 1) / 2, 0, 1)
  const half = 0.92 * pow(t, 0.7) * pow(1 - t, 0.95) + sin(u * 26) * 0.012
  const cover = smoothstep(-soft, soft * 2, half - abs(v)) * step(abs(u), 1)
  const vein = max(1 - smoothstep(0.015, 0.05, abs(v)), (1 - smoothstep(0.05, 0.2, abs(sin((u - abs(v) * 0.7) * 13)))) * 0.45)
  const warm = blend(vec3(0.86, 0.36, 0.1), vec3(0.95, 0.66, 0.22), noise(u * 3 + index * 4, v * 4))
  const color = lit(blend(warm, vec3(0.6, 0.24, 0.08), vein * 0.55), v > 0 ? 1.04 : 0.86)

  return vec4(color.x, color.y, color.z, cover)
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

const shown = picture(p => {
  const x = (p.point.x - size.x / 2) / size.y
  const y = p.point.y / size.y - 0.5
  const soft = p.px / size.y

  // Seen low over the lake: far water mirrors the sky, and near water is clear.
  const slope = water.sample(p.uv)
  const far = clamp((y + 0.5) * 0.95, 0, 1)
  const sky = mirrored(0.62 - far * 0.55 - slope.y * 0.42 - slope.x * 0.12)
  const depth = blend(vec3(0.03, 0.23, 0.27), vec3(0.1, 0.42, 0.45), clamp(far + (slope.z - 0.5) * 0.8, 0, 1))
  const mirror = clamp(0.24 + far * 0.62 - slope.y * 0.22, 0, 1)
  const glint = smoothstep(0.45, 1.5, -slope.y * 0.8 + slope.x * 0.5) * 0.26
  const plain = blend(depth, sky, mirror)
  let color = vec3(plain.x + glint, plain.y + glint, plain.z + glint * 0.94)

  // Which boat is here, and which one's reflection. Only those get drawn, as
  // each takes a lot of work. The nearest boat is the last.
  let which = -1
  let twinOf = -1

  for (const index of range(COUNT)) {
    const place = afloat(index)
    const big = BOATS.at(index).z
    const fromX = (x - place.x) / big
    const fromY = (y - place.y) / big

    if (abs(fromX) < 1.35 && fromY < 0.05 && fromY > -1.25) {
      twinOf = index
    }

    if (fromY > -0.12 && fromY < 0.36 + abs(fromX) * 0.3 && abs(fromX) < 0.68 + fromY * 0.9) {
      which = index
    }

    if (fromY > 0.2 && fromY < 1.08 - abs(fromX) * 1.25) {
      which = index
    }
  }

  if (twinOf >= 0) {
    const place = afloat(twinOf)
    const big = BOATS.at(twinOf).z
    const fromX = (x - place.x) / big
    const fromY = (y - place.y) / big
    // Wider waves farther down break it into stripes.
    const down = max(-fromY, 0)
    const wave = slope.x * (0.05 + down * 0.16) + sin(down * 34 - time * 2 + twinOf) * 0.02 * (0.3 + down)
    const twin = boat(fromX + wave - down * place.z, down * 1.06 + slope.y * 0.06 * down, (soft * 0.9) / big + 0.02 + down * 0.06)
    const dim = blend(vec3(twin.x, twin.y, twin.z), vec3(0.16, 0.45, 0.48), 0.42)
    color = blend(color, dim, twin.w * (0.72 - down * 0.5) * smoothstep(1.2, 0.7, down))
    const contact = exp(-(fromX * fromX * 2.6 + (fromY + 0.03) * (fromY + 0.03) * 160)) * 0.5
    color = lit(color, 1 - contact)
  }

  if (which >= 0) {
    const place = afloat(which)
    const big = BOATS.at(which).z
    const fromX = (x - place.x) / big
    const fromY = (y - place.y) / big
    const one = boat(fromX * cos(place.z) + fromY * sin(place.z), fromY * cos(place.z) - fromX * sin(place.z), (soft * 0.9) / big)
    const dry = smoothstep(-0.005, 0.02, fromY + slope.z * 0.03 - 0.012)
    color = blend(color, vec3(one.x, one.y, one.z), one.w * dry)
  }

  let fallen = -1

  for (const index of range(LEAF_COUNT)) {
    const place = LEAVES.at(index)

    if (abs(x - (place.x * size.x) / size.y / 2) < 0.08 && abs(y - place.y) < 0.05) {
      fallen = index
    }
  }

  if (fallen >= 0) {
    const one = leaf(fallen, x, y, soft)
    color = blend(color, vec3(one.x, one.y, one.z), one.w)
  }

  return finished(color, p.point.x, p.point.y)
})

export default shader({ fps: 30, passes: [water, spread, shown] })
