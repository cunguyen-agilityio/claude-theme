import {
  box,
  clamp,
  cos,
  floor,
  fract,
  max,
  min,
  mix,
  picture,
  scene,
  shader,
  shapes,
  sin,
  size,
  smoothstep,
  sqrt,
  time,
  vec2,
  vec4,
} from 'claude-code/shader'

// The wind over the dandelion scene, played on the GPU. The Svg is a still
// picture: the picture pass bends it, and the shapes pass draws the loose seeds.
// Distances are in the Svg's own units: 1600 by 1000, with y going down.

const GROUND = 1010

/** How many screen points one unit takes: the Svg covers the window. */
const zoom = () => max(size.x / 1600, size.y / 1000)

/** How far a stem leans at a height, as if it were bent from its root. */
const lean = (y: number, late: number) => {
  const up = clamp((GROUND - y) / 618, 0, 1.2)
  const wind = sin(time * 0.62 - late) * 11 + sin(time * 1.07 - late * 1.7) * 5 - 4

  return wind * up * sqrt(up)
}

/** How far the grass leans: gusts that run to the left, and a quick flutter. */
const gust = (x: number, y: number) => {
  const up = clamp((GROUND - y) / 210, 0, 1)
  const wind = sin(time * 1.1 + x * 0.0065) * 13 + sin(time * 1.9 + x * 0.021) * 5 + sin(time * 3.1 + x * 0.06) * 1.5 - 4

  return wind * up * sqrt(up)
}

/** 1 on a stem, 0 where only grass grows. */
const near = (x: number, stem: number) => 1 - smoothstep(12, 85, max(x - stem, stem - x))

const bent = picture(p => {
  const s = zoom()
  const x = (p.point.x - size.x / 2) / s + 800
  const y = 500 - (p.point.y - size.y / 2) / s
  const up = clamp((GROUND - y) / 618, 0, 1)

  // Each flower has its own part of the sky, and the empty sky between them
  // stretches, which doesn't show.
  const left = 1 - smoothstep(520, 900, x)
  const right = smoothstep(1330, 1385, x)
  const flowers = mix(mix(lean(y, 0), lean(y, 2.4) * 1.3, left), lean(y, 1.1) * 1.2, right)

  // Among the grass a stem still moves as a stem.
  const stem = max(near(x, 1236 - 66 * up * up), max(near(x, 402), near(x, 1458)))
  const low = smoothstep(770, 830, y) * (1 - stem)
  const shift = mix(flowers, gust(x, y), low)

  // The head of the big flower quivers a little.
  const awayX = x - 1170
  const awayY = y - 392
  const head = 1 - smoothstep(60, 190, sqrt(awayX * awayX + awayY * awayY))
  const quiver = sin(time * 2.3 + x * 0.045 + y * 0.03) * 1.3 * head
  const lift = sin(time * 1.9 + x * 0.035 - y * 0.04) * 0.9 * head

  const u = (x - shift - quiver - 800) * s / size.x + 0.5
  const v = 0.5 - (y - lift - 500) * s / size.y
  const color = scene.sample(vec2(u, v))

  return vec4(color.r, color.g, color.b, 1)
})

const SEEDS = 24
// One seed leaves every three seconds and flies for eighteen: six in the air.
const LOOP = 72
const FLIGHT = 18
const HAIRS = 11
const STROKES = HAIRS + 2
const STEPS = 4

/** A repeatable random number for a seed, from 0 to 1. */
const chance = (seed: number, kind: number) => fract(sin(seed * 12.9898 + kind * 78.233) * 43758.5453)

const loose = shapes(
  { count: STROKES * STEPS * 6, instances: SEEDS, cover: 0.5 },
  (vertex, instance) => {
    const seed = instance + 1
    const now = fract(time / LOOP + 0.985 - fract(instance * 0.618034)) * LOOP
    const isFlying = now < FLIGHT
    const p = isFlying ? now / FLIGHT : 0

    // At rest: standing on the flower, all around it but for the stem.
    const angle = ((instance + 0.5) / SEEDS - 0.5) * 5.3 + (chance(seed, 1) - 0.5) * 0.16
    const out = 76 + chance(seed, 2) * 24
    const restX = 1170 + sin(angle) * out
    const restY = 392 - cos(angle) * out

    // In the air: slow to let go, then carried off to the left, bobbing.
    const go = p * p * (1.7 - 0.7 * p)
    const free = smoothstep(0, 0.12, p)
    const bob = sin(time * 1.3 + seed * 2.1) * 9 * free
    const x = restX + lean(restY, 0) * (1 - free) - go * (900 + chance(seed, 3) * 560)
    const y = restY + bob - sin(p * 3.1416) * (40 + chance(seed, 4) * 120) + p * p * (20 + chance(seed, 5) * 340)
    const hang = (chance(seed, 6) - 0.5) * 0.7 + sin(time * 0.9 + seed * 1.7) * 0.16
    const turn = mix(angle, hang, smoothstep(0, 0.35, p))
    const scale = 0.88 + chance(seed, 7) * 0.26

    // It fades far away, then grows back on the flower.
    const seen = isFlying ? 1 - smoothstep(0.86, 1, p) : smoothstep(FLIGHT + 6, FLIGHT + 12, now)

    // Which stroke of the seed this is, and how far along it.
    const stroke = floor(vertex / (STEPS * 6))
    const part = floor(vertex / 6) - stroke * STEPS
    const corner = vertex - floor(vertex / 6) * 6
    const end = corner === 1 || corner === 2 || corner === 4 ? 1 : 0
    const side = corner === 2 || corner === 4 || corner === 5 ? 1 : -1
    const t = (part + end) / STEPS

    // A bent line from a to c by way of b, and half its thickness.
    const ax = box(0)
    const ay = box(-42)
    const bx = box(0)
    const by = box(0)
    const cx = box(0)
    const cy = box(0)
    const half = box(0)

    if (stroke < HAIRS) {
      const across = ((stroke + 0.5) / HAIRS) * 2 - 1
      const way = across * 1.5 + (chance(seed * 31 + stroke, 8) - 0.5) * 0.26
      const reach = 25 * (0.74 + chance(seed * 31 + stroke, 9) * 0.38) * (1 - 0.18 * across * across)
      const curl = way + across * 0.3
      bx.v = sin(curl) * reach * 0.55
      by.v = -42 - cos(curl) * reach * 0.55
      cx.v = sin(way) * reach
      cy.v = -42 - cos(way) * reach
      half.v = mix(1.15, 0.4, t)
    } else if (stroke < HAIRS + 1) {
      bx.v = (chance(seed, 10) - 0.5) * 16
      by.v = -4
      cy.v = 36
      half.v = mix(0.6, 1.05, t)
    } else {
      // The grain, a slim drop.
      ay.v = 54
      by.v = 44
      cy.v = 34
      half.v = 0.4 + 11 * t * (1 - t) * (0.55 + 0.45 * t)
    }

    const lineX = mix(mix(ax.v, bx.v, t), mix(bx.v, cx.v, t), t)
    const lineY = mix(mix(ay.v, by.v, t), mix(by.v, cy.v, t), t)
    const alongX = mix(bx.v - ax.v, cx.v - bx.v, t)
    const alongY = mix(by.v - ay.v, cy.v - by.v, t)
    const long = max(sqrt(alongX * alongX + alongY * alongY), 0.001)

    // One point wider than it is, so that the edge can be soft.
    const s = zoom()
    const thick = half.v * scale * s
    const wide = ((thick + 1) * side) / (scale * s)
    const localX = (lineX - (alongY / long) * wide) * scale
    const localY = (lineY + (alongX / long) * wide) * scale
    const placedX = x + localX * cos(turn) - localY * sin(turn)
    const placedY = y + localX * sin(turn) + localY * cos(turn)

    return {
      at: vec2(((placedX - 800) * s * 2) / size.x, ((500 - placedY) * s * 2) / size.y),
      a: vec4((thick + 1) * side, thick, seen, 0),
      hide: seen < 0.01,
    }
  },
  spot => {
    const off = max(spot.a.x, -spot.a.x)
    const alpha = clamp(spot.a.y + 0.5 - off, 0, 1) * min(1, spot.a.y * 2 + 0.35) * spot.a.z
    // The top of the sky tells day from night.
    const sky = scene.sample(vec2(0.5, 0.98))
    const night = 1 - smoothstep(0.35, 0.65, sky.g)

    return vec4(mix(0.29, 0.965, night) * alpha, mix(0.165, 0.863, night) * alpha, mix(0.118, 0.784, night) * alpha, alpha)
  },
)

export default shader({ fps: 60, passes: [bent, loose] })
