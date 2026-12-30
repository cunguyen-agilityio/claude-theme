import type { Buffer } from 'claude-code/shader'
import {
  PI,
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

// A shallow lagoon from above, played on the GPU: two sea turtles over pale
// sand and reef, with sunlight moving on both, and flowers and kelp afloat.
// Places are in window heights from the middle, with y going up. The still
// picture of the same lagoon is in `stills.ts`.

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

/** The net of light that small waves throw on the ground below, from 0 to 1. */
const net = (x: number, y: number) => {
  let bentX = x
  let bentY = y
  let sum = 1

  for (const turn of range(5)) {
    const at = time * 0.32 * (1 - 3.5 / (turn + 1)) + 23
    const nextX = x + cos(at - bentX) + sin(at + bentY)
    const nextY = y + sin(at - bentY) + cos(at + bentX)
    bentX = nextX
    bentY = nextY
    const across = sin(bentX + at)
    const down = cos(bentY + at)
    sum = sum + abs(across * down) / (1.25 * sqrt(across * across + down * down + 0.0001))
  }
  const bright = abs(1.17 - pow(sum / 5, 1.4))

  return min(pow(bright, 8), 1)
}

const light = buffer({ scale: 0.5 }, p => vec4(net((p.point.x / size.y) * 9, (p.point.y / size.y) * 9), 0, 0, 1))

// Each turtle's loop: its middle (x as a share of half the width), then its
// reach across and up.
const LOOPS = table([
  [0.6, 0.08, 0.24, 0.2],
  [-0.62, 0.1, 0.22, 0.24],
])
// How fast it swims and which way round, where it starts, and its size.
const TURTLES = table([
  [0.055, 0.9, 0.135],
  [-0.06, 2.6, 0.085],
])
const COUNT = 2

/** Where each turtle is, then which way it swims. Worked out once a frame. */
const places = buffer({ size: [2, 1], float: 32, filter: 'nearest' }, p => {
  const loop = LOOPS.at(p.cell.x)
  const one = TURTLES.at(p.cell.x)
  const turn = one.y + time * one.x
  const way = one.x > 0 ? 1 : -1
  const goesX = -sin(turn) * loop.z * way
  const goesY = cos(turn) * loop.w * way
  const long = sqrt(goesX * goesX + goesY * goesY)

  return vec4((loop.x * size.x) / size.y / 2 + cos(turn) * loop.z, loop.y + sin(turn) * loop.w, goesX / long, goesY / long)
})

/** A place as a turtle sees it: its nose is near 1, and its shell ends at -0.64. */
const seenFrom = (index: number, x: number, y: number) => {
  const place = places.at(vec2(index, 0))
  const big = TURTLES.at(index).z
  const fromX = (x - place.x) / big
  const fromY = (y - place.y) / big

  return vec2(fromX * place.z + fromY * place.w, fromY * place.z - fromX * place.w)
}

/** A flipper from its root: how far a place is inside it, below 0 outside. */
const flipper = (x: number, y: number, turn: number, long: number, wide: number, bend: number) => {
  const along = (x * cos(turn) + y * sin(turn)) / long
  const across = y * cos(turn) - x * sin(turn) - along * along * bend
  const t = clamp(along, 0, 1)
  const half = wide * sqrt(max(1 - t, 0)) * (0.62 + 0.9 * t * (1 - t) * 2)

  return half - abs(across) - max(max(along - 1, -along), 0) * long
}

/** How far a place is inside the turtle's skin: head, neck and flippers. */
const limbs = (index: number, u: number, v: number) => {
  const side = abs(v)
  // Both front flippers beat together, a slow pull and a slower glide.
  const beat = sin(time * 0.9 + index * 2)
  const front = flipper(u - 0.36, side - 0.3, 1.95 + beat * 0.3, 0.86, 0.17, 0.2 + beat * 0.08)
  const rear = flipper(u + 0.46, side - 0.22, 2.55 - beat * 0.12, 0.38, 0.12, 0.05)
  const headX = (u - 0.83) / 0.17
  const headY = side / 0.118
  const head = (1 - sqrt(headX * headX + headY * headY)) * 0.12
  const neck = u > 0.5 && u < 0.8 ? 0.095 - side : -0.2

  return max(max(front, rear), max(head, neck))
}

/** From 0 in the middle of the shell to 1 at its edge, a little pointed behind. */
const rim = (u: number, v: number) => {
  const acrossShell = v / (0.5 + 0.1 * u - 0.12 * u * u)
  const alongShell = u / 0.66

  return sqrt(acrossShell * acrossShell + alongShell * alongShell)
}

// The middles of the shell's plates: the row on the spine, then one side.
const PLATES = table([
  [0.46, 0],
  [0.2, 0],
  [-0.07, 0],
  [-0.32, 0],
  [-0.53, 0],
  [0.34, 0.27],
  [0.08, 0.32],
  [-0.2, 0.29],
  [-0.42, 0.2],
])

const turtle = (index: number, u: number, v: number, soft: number) => {
  const side = abs(v)

  // Skin: dark scales with pale lines between them.
  const inSkin = limbs(index, u, v)
  const cells = noise(u * 17, side * 17 + 4) * 0.6 + noise(u * 34, side * 34) * 0.4
  const scale = smoothstep(0.36, 0.5, cells)
  const skin = blend(vec3(0.62, 0.66, 0.42), vec3(0.2, 0.3, 0.2), scale * 0.85)
  const fold = lit(skin, 0.72 + smoothstep(0, 0.09, inSkin) * 0.45)
  const eyeX = (u - 0.88) / 0.026
  const eyeY = (side - 0.088) / 0.02
  const eye = 1 - smoothstep(0.8, 1.2, sqrt(eyeX * eyeX + eyeY * eyeY))
  const limb = blend(fold, vec3(0.03, 0.04, 0.04), eye)

  // The shell: which plate a place is on, and how near the next one is.
  let near = 9
  let second = 9
  let which = 0

  for (const plate of range(PLATES.length)) {
    const middle = PLATES.at(plate)
    const awayU = (u - middle.x) * 1.25
    const awayV = side - middle.y
    const away = sqrt(awayU * awayU + awayV * awayV)

    if (away < near) {
      second = near
      near = away
      which = plate
    } else if (away < second) {
      second = away
    }
  }
  const middle = PLATES.at(which)
  const angle = atan(side - middle.y, u - middle.x)
  const edge = rim(u, v)
  // Rays of amber and brown that run out from a point on each plate.
  const ray = noise(angle * 4.5 + which * 5.1, which * 3.7 + near * 3) * 0.65 + noise(angle * 13 + which, near * 9) * 0.25 + 0.05
  const plate = blend(vec3(0.24, 0.13, 0.06), vec3(0.8, 0.52, 0.2), 0.12 + smoothstep(0.25, 0.8, ray) * 0.75)
  const seam = 1 - smoothstep(0.008, 0.03, second - near)
  const border = smoothstep(0.86, 0.885, edge)
  const tick = 1 - smoothstep(0.03, 0.12, abs(sin(atan(v / 0.5, u / 0.66) * 12)))
  const ring = blend(vec3(0.42, 0.27, 0.12), vec3(0.86, 0.7, 0.42), max(tick, 1 - smoothstep(0, 0.02, abs(edge - 0.875))) * 0.7)
  const dressed = blend(blend(plate, vec3(0.88, 0.7, 0.4), seam * 0.75), ring, border)
  // A dome, lit from the upper left, with a wet shine.
  const shineU = u - 0.18
  const shineV = v - 0.14
  const shine = exp(-(shineU * shineU + shineV * shineV) * 16) * 0.2
  const domed = lit(dressed, 1.12 - edge * edge * 0.5 + v * 0.22)
  const shell = vec3(domed.x + shine, domed.y + shine, domed.z + shine)
  const onShell = smoothstep(-soft, soft, (1 - edge) * 0.5)
  // The shell throws a thin shadow on the skin next to it.
  const under = lit(limb, 1 - 0.45 * (1 - smoothstep(0, 0.12, (edge - 1) * 0.5)))
  const color = blend(under, shell, onShell)

  return vec4(color.x, color.y, color.z, max(onShell, smoothstep(-soft, soft, inSkin)))
}

// What floats on top: x as a share of half the width, y, size and turn.
const FLOWERS = table([
  [0.86, -0.33, 0.1, 0.4],
  [-0.93, 0.4, 0.066, 1.9],
  [0.66, -0.44, 0.06, 2.6],
  [-0.66, -0.4, 0.085, 0.9],
  [0.93, 0.4, 0.062, 4.4],
])
const FLOWER_COUNT = 5

/** Where each flower is, then how it is turned. */
const floats = buffer({ size: [5, 1], float: 32, filter: 'nearest' }, p => {
  const index = p.cell.x
  const flower = FLOWERS.at(index)
  const turn = flower.w + sin(time * 0.21 + index * 1.9) * 0.12

  return vec4(
    (flower.x * size.x) / size.y / 2 + sin(time * 0.3 + index * 2) * 0.008,
    flower.y + cos(time * 0.26 + index) * 0.007,
    cos(turn),
    sin(turn),
  )
})

/** A place as a flower sees it, in its own size. */
const onFlower = (index: number, x: number, y: number) => {
  const place = floats.at(vec2(index, 0))
  const big = FLOWERS.at(index).z
  const fromX = (x - place.x) / big
  const fromY = (y - place.y) / big

  return vec2(fromX * place.z + fromY * place.w, fromY * place.z - fromX * place.w)
}

/** A hibiscus: five wide petals with ruffled edges, and a long golden pistil. */
const hibiscus = (index: number, x: number, y: number, soft: number) => {
  const away = sqrt(x * x + y * y)
  const angle = atan(y, x)
  const slice = (PI * 2) / 5
  const which = floor(angle / slice + 0.5)
  const off = angle - which * slice
  const ruffle = sin(angle * 23 + index) * 0.018 + sin(angle * 41) * 0.012
  const edge = 0.7 + 0.29 * pow(abs(cos(off * 2.5)), 0.55) + ruffle
  const cover = smoothstep(-soft, soft, edge - away)
  const veins = 0.92 + 0.08 * sin(off * 46 + sin(away * 9) * 0.6)
  const isRed = index === 0 || index === 1 || index === 4
  const outer = isRed ? vec3(0.93, 0.13, 0.2) : index === 2 ? vec3(1, 0.56, 0.4) : vec3(1, 0.96, 0.9)
  const throat = isRed ? vec3(0.42, 0.01, 0.08) : index === 2 ? vec3(0.8, 0.16, 0.2) : vec3(0.95, 0.72, 0.3)
  const petal = blend(throat, outer, smoothstep(0.06, 0.5, away))
  // Each petal lies over the next: light on one side, in shadow on the other.
  const fold = 1 - 0.3 * smoothstep(0.35, 0.63, off) + 0.1 * smoothstep(-0.2, -0.6, off)
  const pistilY = y - x * x * 0.25
  const pistil = smoothstep(-soft, soft, 0.035 + smoothstep(0.35, 0.5, x) * 0.02 - abs(pistilY)) * step(0, x) * step(x, 0.62)
  const color = blend(lit(petal, veins * fold * (0.84 + 0.22 * away)), vec3(1, 0.83, 0.3), pistil)

  return vec4(color.x, color.y, color.z, cover)
}

/** A strand of golden kelp: x is how bright it is and y how solid. */
const kelp = (x: number, y: number, seed: number, soft: number) => {
  const across = y - sin(x * 5 + time * 0.4 + seed) * 0.03 - sin(x * 11 - time * 0.3 + seed) * 0.009
  const stem = smoothstep(-soft, soft, 0.0022 - abs(across))
  // Blades on both sides in turn, each a long drop that trails behind.
  const cell = floor(x / 0.017)
  const isUp = mod(cell, 2) < 0.5 ? 1 : -1
  const fromX = x - (cell + 0.5) * 0.017
  const out = across * isUp
  const lean = fromX + out * 0.35 - 0.005
  const long = 0.024 + chance(cell, seed) * 0.022
  const t = clamp(out / long, 0, 1)
  const half = 0.0068 * sqrt(t * (1 - t)) * 2
  const blade = smoothstep(-soft, soft, half - abs(lean + sin(t * 5 + time + cell) * 0.003)) * step(0, out) * step(out, long * 0.97)
  const ends = smoothstep(0, 0.03, x) * smoothstep(0.4, 0.3, x)

  return vec2(0.75 + 0.35 * t - smoothstep(0.003, 0, abs(lean)) * 0.2, max(stem, blade) * ends)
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

/** The surface bends whatever lies under it. */
const bent = (x: number, y: number) =>
  vec2(
    x + (noise(x * 8 + time * 0.3, y * 8) - 0.5) * 0.008,
    y + (noise(x * 8, y * 8 - time * 0.27) - 0.5) * 0.008,
  )

/** The ground with the shadows on it, and how much sun it gets. It is far down and soft. */
const bottom = buffer({ scale: 0.45, float: 16 }, p => {
  const under = bent((p.point.x - size.x / 2) / size.y, p.point.y / size.y - 0.5)
  const underX = under.x
  const underY = under.y

  // Pale sand that falls away to deep blue, with reef here and there.
  const wide = noise(underX * 1.7 + 3, underY * 1.7 + 1) * 0.65 + noise(underX * 4, underY * 4) * 0.35
  const deep = clamp(0.42 - underY * 0.75 + underX * 0.22 + (wide - 0.5) * 1.1, 0, 1)
  const ripple = sin((underX * 0.6 + underY) * 95 + noise(underX * 7, underY * 7) * 9) * 0.03
  const sand = blend(blend(vec3(0.62, 0.93, 0.84), vec3(0.14, 0.72, 0.76), smoothstep(0, 0.5, deep)), vec3(0.02, 0.36, 0.56), smoothstep(0.4, 1, deep))
  const lumps = noise(underX * 13, underY * 13) * 0.5 + noise(underX * 28, underY * 28) * 0.3 + noise(underX * 58, underY * 58) * 0.2
  const reef = smoothstep(0.55, 0.64, noise(underX * 5.3 + 2, underY * 5.3 + 7) * 0.62 + lumps * 0.38)
  const coral = lit(blend(vec3(0.08, 0.36, 0.4), vec3(0.42, 0.5, 0.36), smoothstep(0.35, 0.75, lumps)), 0.6 + lumps * 0.7)
  const ground = blend(lit(sand, 1 + ripple * (1 - deep)), blend(coral, sand, 0.35 + deep * 0.3), reef * 0.62)
  const sun = light.sample(p.uv).r * (1 - deep * 0.55)
  const water = vec3(ground.x + sun * 0.36, ground.y + sun * 0.34, ground.z + sun * 0.28)

  // Shadows on the sand, soft and far below.
  let dark = 0

  for (const index of range(COUNT)) {
    const at = seenFrom(index, underX - 0.045, underY + 0.075)

    if (abs(at.x) < 1.7 && abs(at.y) < 1.7) {
      dark = max(dark, smoothstep(-0.12, 0.12, max(limbs(index, at.x, at.y), (1 - rim(at.x, at.y)) * 0.5)))
    }
  }

  for (const index of range(FLOWER_COUNT)) {
    const at = onFlower(index, underX - 0.03, underY + 0.05)
    dark = max(dark, 1 - smoothstep(0.55, 1.1, sqrt(at.x * at.x + at.y * at.y)))
  }
  const shaded = lit(water, 1 - dark * 0.42)

  return vec4(shaded.x, shaded.y, shaded.z, sun)
})

const shown = picture(p => {
  const x = (p.point.x - size.x / 2) / size.y
  const y = p.point.y / size.y - 0.5
  const soft = p.px / size.y
  const under = bent(x, y)
  const ground = bottom.sample(p.uv)
  const sun = ground.w
  let water = vec3(ground.x, ground.y, ground.z)

  // They keep to their own sides, so at most one is here. Only that one gets
  // drawn, as each takes a lot of work.
  const which = x > 0 ? 0 : 1
  const seen = seenFrom(which, under.x, under.y)

  if (abs(seen.x) < 1.3 && abs(seen.y) < 1.3) {
    const one = turtle(which, seen.x, seen.y, (soft * 1.2) / TURTLES.at(which).z)
    const wet = blend(vec3(one.x, one.y, one.z), vec3(0.1, 0.62, 0.68), 0.12)
    water = blend(water, lit(wet, 0.92 + sun * 0.55), one.w)
  }

  // Kelp drifts at the surface, near the corners.
  const half = size.x / size.y / 2

  const turn = x > 0 ? 2.45 : 0.5
  const fromX = x - (x > 0 ? half * 1.02 : -half * 1.03)
  const fromY = y + (x > 0 ? 0.25 : 0.3)
  const strand = kelp(fromX * cos(turn) + fromY * sin(turn), fromY * cos(turn) - fromX * sin(turn), x > 0 ? 0 : 4.6, soft)
  water = blend(water, lit(vec3(0.68, 0.52, 0.16), strand.x), strand.y * 0.88)

  const sheen = smoothstep(0.62, 0.9, noise(x * 5 + time * 0.12, y * 15 - time * 0.2) * 0.7 + noise(x * 15, y * 38 + time * 0.35) * 0.3)
  water = blend(water, vec3(0.92, 1, 0.98), sheen * 0.2)

  let bloom = -1

  for (const index of range(FLOWER_COUNT)) {
    const at = onFlower(index, x, y)

    if (at.x * at.x + at.y * at.y < 1.1) {
      bloom = index
    }
  }

  if (bloom >= 0) {
    const at = onFlower(bloom, x, y)
    const one = hibiscus(bloom, at.x, at.y, soft / FLOWERS.at(bloom).z)
    water = blend(water, vec3(one.x, one.y, one.z), one.w)
  }

  return finished(water, p.point.x, p.point.y)
})

export default shader({ fps: 30, passes: [places, floats, light, bottom, spread, shown] })
