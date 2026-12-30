import type { Buffer } from 'claude-code/shader'
import {
  abs,
  buffer,
  clamp,
  dt,
  exp,
  floor,
  fract,
  max,
  min,
  mix,
  picture,
  range,
  shader,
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

// A clear night over the clouds, played on the GPU: a crescent moon lights the
// edges of clouds that drift by below it, stars twinkle, and now and then one
// falls. Places are in window heights from the middle, with y going up. The
// still picture of the same night is in `stills.ts`.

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

/** Where the moon stands, and how big it is. */
const moonX = () => (size.x / size.y) * 0.27
const MOON_Y = 0.27
const MOON = 0.074

/**
 * How thick a bank of clouds is at a place: below 0 is clear sky. Noise folded
 * at its middle makes round heaps with creases between them. `bank` is 0 far
 * and 2 near.
 */
const heaps = (bank: number, x: number, y: number) => {
  const big = 2.1 - bank * 0.45
  const drift = time * (0.006 + bank * 0.006)
  const atX = (x + drift) * big + bank * 13.7
  const atY = y * big * 1.5 + time * 0.004
  // Turned, or the noise would show the rows of its grid.
  const turnX = atX * 0.8 + atY * 0.6
  const turnY = atY * 0.8 - atX * 0.6
  const top = -0.1 - bank * 0.13 + (noise(atX * 0.8, bank * 7 + 3) - 0.5) * 0.3
  const wide = abs(noise(atX * 2.1 + atY * 0.7, atY * 2.1 - atX * 0.7) * 2 - 1)
  const middle = abs(noise(turnX * 5 + 7, turnY * 5 - time * 0.01) * 2 - 1)
  const small = abs(noise(turnY * 11.5, turnX * 11.5 + 3) * 2 - 1)
  const fine = noise(atX * 27 + time * 0.02, atY * 27)

  return (top - y) * 3.4 + wide * 0.34 + middle * 0.2 + small * 0.1 + fine * 0.07 - 0.32
}

/** The night behind it all: x to z are its color, w how many stars show. */
const night = buffer({ scale: 0.4, float: 16 }, p => {
  const x = (p.point.x - size.x / 2) / size.y
  const y = p.point.y / size.y - 0.5
  const low = blend(vec3(0.15, 0.19, 0.42), vec3(0.055, 0.08, 0.24), smoothstep(-0.3, 0.12, y))
  const sky = blend(low, vec3(0.016, 0.026, 0.095), smoothstep(0, 0.56, y))

  // The Milky Way: a band of haze across the sky, with dark lanes in it.
  const across = x * 0.5 + y * 0.87 - 0.02 + (noise(x * 2, y * 2 + 5) - 0.5) * 0.12
  const cloudy = noise(x * 5 + 3, y * 5) * 0.6 + noise(x * 13, y * 13 + 8) * 0.4
  const band = exp(-(across - 0.16) * (across - 0.16) * 52) * smoothstep(0.2, 0.75, cloudy) * smoothstep(0.35, -0.5, x)

  // The air around the moon glows.
  const fromX = x - moonX() + MOON * 0.4
  const fromY = y - MOON_Y + MOON * 0.15
  const away = sqrt(fromX * fromX + fromY * fromY)
  const glow = exp(-away * 15) * 0.42 + exp(-away * 4.2) * 0.22

  return vec4(
    sky.x + band * 0.12 + glow * 0.86,
    sky.y + band * 0.125 + glow * 0.88,
    sky.z + band * 0.2 + glow,
    0.8 + band * 1.6 - glow * 1.6,
  )
})

/** The clouds, premultiplied, and in w how much of the sky they cover. */
const clouds = buffer({ scale: 0.45, float: 16 }, p => {
  const x = (p.point.x - size.x / 2) / size.y
  const y = p.point.y / size.y - 0.5
  const fromX = moonX() - x
  const fromY = MOON_Y - y
  const away = sqrt(fromX * fromX + fromY * fromY)
  const near = exp(-away * 2.1)

  // Thin streaks high up, which now and then pass before the moon.
  const streak = noise(x * 1.7 - time * 0.016, y * 7 + x * 1.2) * 0.62 + noise(x * 5.5 - time * 0.03, y * 21 + x * 3) * 0.38
  const veil = smoothstep(0.5, 0.86, streak) * smoothstep(-0.2, 0.1, y) * 0.42
  const pale = blend(vec3(0.2, 0.24, 0.48), vec3(0.8, 0.83, 0.97), clamp(near * 1.25, 0, 1))
  let color = vec3(pale.x * veil, pale.y * veil, pale.z * veil)
  let cover = veil

  if (y < 0.26) {
    for (const bank of range(3)) {
      const thick = heaps(bank, x, y)

      if (thick > -0.03) {
        const reach = 0.03 + bank * 0.006
        const behind = heaps(bank, x + (fromX / away) * reach, y + (fromY / away) * reach)
        // Where it gets thinner toward the moon, the light falls in.
        const facing = clamp((thick - behind) * 2.6 + 0.12, 0, 1)
        const rim = exp(-max(thick, 0) * 9)
        const light = (facing * 0.62 + rim * 0.5) * (0.3 + near * 1.45)
        const deep = smoothstep(0, 1.3, thick)
        const shade = blend(
          blend(vec3(0.17, 0.205, 0.43), vec3(0.115, 0.135, 0.32), bank * 0.5),
          vec3(0.035, 0.045, 0.14),
          deep * (0.62 + bank * 0.16),
        )
        const lit = blend(shade, vec3(0.8, 0.82, 0.98), clamp(light, 0, 0.92))
        const here = smoothstep(-0.03, 0.09 - bank * 0.012, thick)
        color = blend(color, lit, here)
        cover = mix(cover, 1, here)
      }
    }
  }

  return vec4(color.x, color.y, color.z, cover)
})

/** Stars of one size: one in each cell of a grid at most. */
const stars = (x: number, y: number, grid: number, share: number, wide: number) => {
  const cellX = floor(x * grid)
  const cellY = floor(y * grid)
  const luck = chance(cellX, cellY + grid)
  const fromX = x * grid - cellX - 0.2 - chance(cellX + 5, cellY) * 0.6
  const fromY = y * grid - cellY - 0.2 - chance(cellY, cellX + 9) * 0.6
  const bright = clamp((luck - 1 + share) / share, 0, 1)
  const twinkle = 0.72 + 0.28 * sin(time * (0.7 + bright * 1.8) + luck * 900)

  return exp(-(fromX * fromX + fromY * fromY) / (wide * wide)) * step(1 - share, luck) * (0.25 + bright * bright * 0.75) * twinkle
}

/** Seconds from one falling star to the next. */
const WAIT = 19

/** A falling star: a bright head with a tail that thins out behind it. */
const falling = (x: number, y: number) => {
  const turn = floor(time / WAIT)
  const played = (time - turn * WAIT - WAIT * 0.6) / 1.1

  if (played < 0 || played > 1) {
    return 0
  }
  const startX = (chance(turn, 3) - 0.62) * (size.x / size.y) * 0.8
  const startY = 0.3 + chance(turn, 8) * 0.16
  const fromX = x - startX - played * 0.42
  const fromY = y - startY + played * 0.17
  // Along its way and across it: it falls to the right.
  const along = fromX * 0.927 - fromY * 0.375
  const off = fromX * 0.375 + fromY * 0.927
  const tail = smoothstep(-0.2, 0, along) * step(along, 0)

  return tail * tail * exp(-(off * off) / 0.0000016) * smoothstep(0, 0.15, played) * smoothstep(1, 0.5, played)
}

/** The moon: x to z are its color, w how much of the sky it covers. */
const moon = (u: number, v: number, soft: number) => {
  const away = sqrt(u * u + v * v)
  const up = sqrt(max(1 - away * away, 0))

  // Dark seas, and craters whose far walls catch the light.
  const seas = smoothstep(0.42, 0.68, noise(u * 2.1 + 4, v * 2.1 + 1.5) * 0.65 + noise(u * 5 + 9, v * 5) * 0.35)
  const rough = noise(u * 11, v * 11) * 0.6 + noise(u * 26, v * 26) * 0.4
  const toward = noise(u * 11 - 0.32, v * 11 - 0.14) * 0.6 + noise(u * 26 - 0.4, v * 26 - 0.18) * 0.4
  const relief = (rough - toward) * 1.1

  // The sun is behind it, low on the left, so that a crescent is lit.
  const facing = u * -0.83 + v * -0.3 + up * -0.3 + relief * 0.13
  const day = smoothstep(-0.01, 0.2, facing)
  const ground = (1 - seas * 0.32 + relief * 0.3) * day
  const dusk = 0.04 - seas * 0.014

  return vec4(ground + dusk * 0.8, ground * 0.95 + dusk, ground * 0.8 + dusk * 2.1, smoothstep(1 + soft, 1 - soft, away))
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
  const sky = night.sample(p.uv)
  const cloud = clouds.sample(p.uv)
  let color = vec3(sky.x, sky.y, sky.z)

  if (cloud.w < 0.98) {
    const u = (x - moonX()) / MOON
    const v = (y - MOON_Y) / MOON

    if (u * u + v * v < 1.1) {
      const one = moon(u, v, soft / MOON)
      color = blend(color, vec3(one.x + sky.x * 0.5, one.y + sky.y * 0.5, one.z + sky.z * 0.5), one.w)
    } else {
      const many = stars(x, y, 74, 0.2, 0.07) * 0.75 + stars(x + 3, y, 27, 0.1, 0.045)
      const light = many * clamp(sky.w, 0, 1.5) + falling(x, y)
      color = vec3(color.x + light * 0.92, color.y + light * 0.95, color.z + light)
    }
  }
  const open = 1 - cloud.w

  return finished(vec3(color.x * open + cloud.x, color.y * open + cloud.y, color.z * open + cloud.z), p.point.x, p.point.y)
})

export default shader({ fps: 30, passes: [night, clouds, spread, shown] })
