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

// A garden pond from above, played on the GPU: koi that swim in slow loops,
// with sunlight moving on the ground below them, and lily pads on top.
// Places are in window heights from the middle, with y going up. The still
// picture of the same pond is in `stills.ts`.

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

const light = buffer({ scale: 0.5 }, p => vec4(net((p.point.x / size.y) * 11, (p.point.y / size.y) * 11), 0, 0, 1))

// Each koi's loop: its middle (x as a share of half the width), then its reach
// across and up.
const LOOPS = table([
  [0.62, 0.12, 0.26, 0.24],
  [-0.6, -0.1, 0.24, 0.27],
  [0.35, -0.22, 0.42, 0.14],
  [-0.4, 0.2, 0.36, 0.16],
  [0.75, -0.2, 0.2, 0.2],
  [-0.78, 0.24, 0.16, 0.16],
])
// How fast it swims and which way round, where it starts, its size, and its
// kind: 0 white and red, 1 gold, 2 white, red and black.
const KOI = table([
  [0.075, 0.4, 0.105, 0],
  [-0.07, 2.1, 0.115, 2],
  [0.06, 3.6, 0.085, 1],
  [-0.065, 5.2, 0.09, 0],
  [-0.09, 1.2, 0.07, 1],
  [0.1, 4.1, 0.065, 0],
])
const COUNT = 6

/** Where each koi is, then which way it swims. Worked out once a frame. */
const places = buffer({ size: [6, 1], float: 32, filter: 'nearest' }, p => {
  const loop = LOOPS.at(p.cell.x)
  const one = KOI.at(p.cell.x)
  const turn = one.y + time * one.x
  const way = one.x > 0 ? 1 : -1
  const goesX = (-sin(turn) * loop.z + cos(turn * 2.3) * 0.069) * way
  const goesY = cos(turn) * loop.w * way
  const long = sqrt(goesX * goesX + goesY * goesY)

  return vec4(
    (loop.x * size.x) / size.y / 2 + cos(turn) * loop.z + sin(turn * 2.3) * 0.03,
    loop.y + sin(turn) * loop.w,
    goesX / long,
    goesY / long,
  )
})

/** A place as a koi sees it: its nose is at 1 and its tail behind -1. */
const seenFrom = (index: number, x: number, y: number) => {
  const place = places.at(vec2(index, 0))
  const big = KOI.at(index).z
  const fromX = (x - place.x) / big
  const fromY = (y - place.y) / big

  return vec2(fromX * place.z + fromY * place.w, fromY * place.z - fromX * place.w)
}

/** How far the body swings to the side: hardly at the head, and more behind. */
const swing = (index: number, u: number) => {
  const behind = 1 - u

  return sin(time * 2.1 + index * 2 + u * 2.7) * (0.012 + behind * behind * 0.042)
}

/** Half the width of the body, from the tail's root to the nose. */
const girth = (u: number) => {
  const along = clamp((u + 0.72) / 1.72, 0, 1)

  return 0.5 * pow(along, 0.8) * pow(1 - along, 0.42)
}

/** An oval turned by an angle: 1 inside, 0 outside. */
const oval = (x: number, y: number, turn: number, long: number, wide: number, soft: number) => {
  const along = (x * cos(turn) + y * sin(turn)) / long
  const across = (y * cos(turn) - x * sin(turn)) / wide

  return 1 - smoothstep(1 - soft / wide, 1 + soft / wide, sqrt(along * along + across * across))
}

/** How much of the light a koi keeps from the ground. */
const shadow = (index: number, u: number, v: number) => {
  const away = abs(v - swing(index, u))
  const tail = 1 - smoothstep(0, 0.2, away - 0.12)

  return max(smoothstep(-0.1, 0.1, girth(u) - away - 0.04), tail * 0.5 * smoothstep(-1.25, -0.95, u) * smoothstep(-0.5, -0.8, u)) * smoothstep(1.08, 0.9, u) * smoothstep(-1.3, -1.1, u)
}

const koi = (index: number, u: number, v: number, soft: number) => {
  const kind = KOI.at(index).w
  const w = v - swing(index, u)
  const side = abs(w)
  const half = max(girth(u), 0.001)
  const body = smoothstep(-soft, soft, half - side) * step(-0.71, u) * step(u, 0.999)

  // Patches with soft edges, each koi with its own.
  const spot = noise(u * 2.3 + index * 7.3, w * 3.1 + index * 3.7) + (noise(u * 9 + index, w * 9) - 0.5) * 0.12
  const patch = smoothstep(0.5, 0.56, spot)
  const black = smoothstep(0.7, 0.74, noise(u * 4.6 + index * 3.1 + 9, w * 6 + 4))
  const white = vec3(0.98, 0.95, 0.9)
  const red = vec3(0.93, 0.3, 0.1)
  const gold = blend(vec3(0.97, 0.55, 0.12), vec3(0.99, 0.75, 0.3), patch)
  const marked = kind === 1 ? gold : blend(white, red, patch)
  const dressed = kind === 2 ? blend(marked, vec3(0.1, 0.1, 0.13), black * 0.92) : marked

  // Round like a body: lit along the back, darker down the sides, with scales.
  const down = side / half
  const scales = sin(u * 62 + w * 40) * sin(u * 62 - w * 40) * 0.05 * smoothstep(0.75, 0.4, u) * (1 - down)
  const back = (w / half - 0.2) * 2.6
  const shade = 0.98 - 0.5 * down * down * down + scales + exp(-back * back) * 0.12
  const spine = (1 - smoothstep(0.008, 0.03, side)) * smoothstep(-0.3, -0.1, u) * smoothstep(0.42, 0.25, u) * 0.22
  const eye = body * oval(u - 0.82, side - 0.105, 0.35, 0.034, 0.022, soft)
  const skin = blend(lit(dressed, shade - spine), vec3(0.05, 0.05, 0.07), eye)

  // Fins: thin, with rays, so the water shows through them.
  const fan = clamp((-0.6 - u) / 0.62, 0, 1)
  const reach = 0.045 + fan * 0.3
  const fork = smoothstep(0, 0.05, side - (fan - 0.55) * 0.42 + 0.02)
  const tail = smoothstep(-soft, soft * 2, reach - side) * fork * step(0.0001, fan) * step(fan, 0.999)
  const paddle = sin(time * 1.3 + index) * 0.15
  const front = oval(u - 0.3, side - 0.3, 2.35 + paddle, 0.2, 0.085, soft)
  const rear = oval(u + 0.16, side - 0.2, 2.5 + paddle, 0.12, 0.05, soft)
  const rays = 0.8 + 0.2 * sin((w / reach) * 26 + index)
  const fins = max(tail * (0.86 - fan * 0.3), max(front, rear) * 0.62) * rays
  const finColor = kind === 1 ? vec3(0.99, 0.72, 0.36) : blend(white, dressed, 0.25)
  const cover = max(body, fins)
  const color = blend(finColor, skin, body)

  return vec4(color.x, color.y, color.z, cover)
}

// The lily pads: x as a share of half the width, y, how big, and which way the
// notch looks.
const PADS = table([
  [0.76, 0.32, 0.098, 0.6],
  [0.93, 0.18, 0.07, 2.6],
  [0.56, 0.42, 0.06, 4.1],
  [0.88, -0.36, 0.105, 1.9],
  [0.68, -0.44, 0.062, 5.2],
  [-0.84, -0.38, 0.1, 0.9],
  [-0.66, -0.43, 0.066, 3.4],
  [-0.9, 0.08, 0.078, 5.6],
  [-0.72, 0.42, 0.07, 2.2],
])
const PAD_COUNT = 9
/** How big a lily is on its pad. */
const BLOOM = 0.62

/** Where each pad is, then how it is turned. It floats, so it is never quite still. */
const floats = buffer({ size: [9, 1], float: 32, filter: 'nearest' }, p => {
  const index = p.cell.x
  const pad = PADS.at(index)
  const turn = pad.w + sin(time * 0.23 + index * 1.7) * 0.06

  return vec4(
    (pad.x * size.x) / size.y / 2 + sin(time * 0.31 + index) * 0.004,
    pad.y + cos(time * 0.27 + index * 2) * 0.004,
    cos(turn),
    sin(turn),
  )
})

/** A place as a pad sees it, in its own size. */
const onPad = (index: number, x: number, y: number) => {
  const place = floats.at(vec2(index, 0))
  const big = PADS.at(index).z
  const fromX = (x - place.x) / big
  const fromY = (y - place.y) / big

  return vec2(fromX * place.z + fromY * place.w, fromY * place.z - fromX * place.w)
}

/** 1 on a pad and 0 off it, with a notch cut toward its middle. */
const leaf = (x: number, y: number, soft: number) => {
  const away = sqrt(x * x + y * y)
  const edge = 0.97 + sin(atan(y, x) * 5) * 0.012 + sin(atan(y, x) * 11) * 0.008
  const notch = smoothstep(-soft, soft, abs(y) - (x - 0.06) * 0.3)

  return smoothstep(-soft, soft, edge - away) * max(notch, step(x, 0.06))
}

const pad = (index: number, x: number, y: number, soft: number) => {
  const away = sqrt(x * x + y * y)
  const angle = atan(y, x)
  // Veins that fork on their way out, and a waxy, uneven skin.
  const ray = abs(sin(angle * 6.5))
  const vein = (1 - smoothstep(0.02, 0.1, ray * away)) * smoothstep(1, 0.7, away)
  const fork = (1 - smoothstep(0.03, 0.1, abs(sin(angle * 13)) * away)) * smoothstep(0.4, 0.65, away) * smoothstep(1, 0.8, away) * 0.5
  const skin = noise(x * 5 + index * 9, y * 5) * 0.5 + noise(x * 15, y * 15 + index) * 0.25
  const base = blend(vec3(0.16, 0.37, 0.13), vec3(0.42, 0.62, 0.22), clamp(skin * 0.8 + (x * cos(PADS.at(index).w) - y * sin(PADS.at(index).w)) * -0.12 + 0.1, 0, 1))
  const veined = blend(base, vec3(0.6, 0.76, 0.38), max(vein, fork) * 0.42)
  const rim = blend(veined, vec3(0.5, 0.3, 0.16), smoothstep(0.88, 0.99, away) * 0.5)
  const color = lit(rim, 1.06 - away * away * 0.16)

  return vec4(color.x, color.y, color.z, leaf(x, y, soft))
}

/** A water lily from above: three rings of petals around a golden heart. */
const lily = (x: number, y: number, soft: number) => {
  const away = sqrt(x * x + y * y)
  const angle = atan(y, x)
  let color = vec3(0.9, 0.45, 0.6)
  let cover = 0

  for (const ring of range(3)) {
    const reach = 1 - ring * 0.25
    const slice = PI / 4
    const turned = angle + ring * 0.41
    const off = turned - floor(turned / slice + 0.5) * slice
    const along = clamp(away / reach, 0, 1)
    const across = abs(away * sin(off))
    const half = reach * 0.66 * pow(along, 0.7) * pow(1 - along, 0.6)
    const petal = smoothstep(-soft, soft, half - across) * step(away, reach)
    const tint = blend(vec3(0.93, 0.5, 0.66), vec3(1, 0.93, 0.95), smoothstep(0.15, 0.95, along))
    const shade = 0.82 + ring * 0.07 + 0.16 * along - (across / max(half, 0.001)) * 0.13 - (1 - smoothstep(0, 0.012, across)) * 0.05
    color = blend(color, lit(tint, shade), petal)
    cover = max(cover, petal)
  }
  const heart = 1 - smoothstep(0.17, 0.21, away)
  const gold = lit(vec3(1, 0.8, 0.25), 0.8 + 0.25 * sin(angle * 14) * smoothstep(0.03, 0.12, away))
  const shown = blend(color, gold, heart)

  return vec4(shown.x, shown.y, shown.z, max(cover, heart))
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
    x + (noise(x * 9 + time * 0.25, y * 9) - 0.5) * 0.006,
    y + (noise(x * 9, y * 9 - time * 0.22) - 0.5) * 0.006,
  )

/** The ground with the shadows on it, and how much sun it gets. It is far down and soft. */
const bottom = buffer({ scale: 0.45, float: 16 }, p => {
  const under = bent((p.point.x - size.x / 2) / size.y, p.point.y / size.y - 0.5)
  const underX = under.x
  const underY = under.y

  // The ground: pebbles and silt, deeper toward the bottom right.
  const silt = noise(underX * 3, underY * 3) * 0.6 + noise(underX * 8, underY * 8) * 0.4
  const stones = noise(underX * 26, underY * 26) * 0.6 + noise(underX * 55, underY * 55) * 0.4
  const deep = clamp(0.5 - underY * 0.55 + underX * 0.12 + (silt - 0.5) * 0.7, 0, 1)
  const ground = lit(blend(vec3(0.24, 0.47, 0.35), vec3(0.045, 0.2, 0.17), deep), 0.8 + stones * 0.4)
  const sun = light.sample(p.uv).r * (1 - deep * 0.6)
  const water = vec3(ground.x + sun * 0.3, ground.y + sun * 0.38, ground.z + sun * 0.27)
  let dark = 0

  for (const index of range(COUNT)) {
    const at = seenFrom(index, underX - 0.022, underY + 0.034)

    if (abs(at.x) < 1.35 && abs(at.y) < 0.6) {
      dark = max(dark, shadow(index, at.x, at.y))
    }
  }

  for (const index of range(PAD_COUNT)) {
    const place = floats.at(vec2(index, 0))
    const fromX = underX - 0.02 - place.x
    const fromY = underY + 0.032 - place.y
    dark = max(dark, 1 - smoothstep(0.75, 1.2, sqrt(fromX * fromX + fromY * fromY) / PADS.at(index).z))
  }
  const shaded = lit(water, 1 - dark * 0.5)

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

  // Which koi is here, if any: the topmost body, or else the nearest fins. Only
  // that one gets drawn, as each takes a lot of work.
  let which = -1
  let nearest = -0.55

  for (const index of range(COUNT)) {
    const at = seenFrom(index, under.x, under.y)

    if (abs(at.x) < 1.3 && abs(at.y) < 0.75) {
      const into = girth(at.x) - abs(at.y - swing(index, at.x))
      const rank = into > 0 && at.x > -0.7 && at.x < 1 ? index + 1 : min(into, 0)

      if (rank > nearest) {
        nearest = rank
        which = index
      }
    }
  }

  if (which >= 0) {
    const at = seenFrom(which, under.x, under.y)
    const fish = koi(which, at.x, at.y, (soft * 1.2) / KOI.at(which).z)
    // A little of the pond's green lies over it, and the light plays on it.
    const wet = blend(vec3(fish.x, fish.y, fish.z), vec3(0.16, 0.4, 0.32), 0.14)
    water = blend(water, lit(wet, 0.9 + sun * 0.45), fish.w)
  }

  // The sky on the surface, broken by small waves.
  const sheen = smoothstep(0.62, 0.9, noise(x * 5 + time * 0.1, y * 16 - time * 0.16) * 0.7 + noise(x * 14, y * 40 + time * 0.3) * 0.3)
  water = blend(water, vec3(0.78, 0.94, 0.88), sheen * 0.13)

  // The topmost pad here. Every third one carries a lily.
  let top = -1

  for (const index of range(PAD_COUNT)) {
    const place = floats.at(vec2(index, 0))
    const fromX = x - place.x
    const fromY = y - place.y

    if (sqrt(fromX * fromX + fromY * fromY) < PADS.at(index).z * 1.01) {
      top = index
    }
  }

  if (top >= 0) {
    const at = onPad(top, x, y)
    const one = pad(top, at.x, at.y, soft / PADS.at(top).z)
    water = blend(water, vec3(one.x, one.y, one.z), one.w)
  }

  if (top >= 0 && mod(top, 3) === 0) {
    const at = onPad(top, x, y)
    const fromX = (at.x + 0.3) / BLOOM
    const fromY = (at.y - 0.12) / BLOOM
    const under = 1 - smoothstep(0.5, 1.15, sqrt(fromX * fromX + fromY * fromY))
    const one = lily(fromX, fromY, soft / (PADS.at(top).z * BLOOM))
    water = blend(lit(water, 1 - under * 0.35), vec3(one.x, one.y, one.z), one.w)
  }

  return finished(water, p.point.x, p.point.y)
})

export default shader({ fps: 30, passes: [places, floats, light, bottom, spread, shown] })
