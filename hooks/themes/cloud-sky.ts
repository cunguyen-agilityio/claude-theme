import type { Buffer, Pixel } from 'claude-code/shader'
import {
  PI,
  abs,
  buffer,
  clamp,
  cos,
  dt,
  exp,
  floor,
  fract,
  log,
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
  table,
  time,
  values,
  vec2,
  vec4,
} from 'claude-code/shader'

// A summer sky, played on the GPU: clouds grown from layered noise and lit by a
// sun at the top right. A few of them look like animals, and someone has drawn
// on those: a white outline, a small face, and hearts. The still picture under
// it, `cloud-scene.ts`, shows the same animals.

/** A repeatable random number for a corner of the noise's grid, from 0 to 1. */
const chance = (x: number, y: number, kind: number) =>
  fract(sin(x * 127.1 + y * 311.7 + kind * 74.7) * 43758.5453)

/** Smooth noise that repeats after `period` cells. */
const noise = (x: number, y: number, period: number, kind: number) => {
  const cellX = floor(x)
  const cellY = floor(y)
  const inX = x - cellX
  const inY = y - cellY
  const alongX = inX * inX * inX * (inX * (inX * 6 - 15) + 10)
  const alongY = inY * inY * inY * (inY * (inY * 6 - 15) + 10)
  const left = mod(cellX, period)
  const right = mod(cellX + 1, period)
  const low = mod(cellY, period)
  const high = mod(cellY + 1, period)

  return mix(
    mix(chance(left, low, kind), chance(right, low, kind), alongX),
    mix(chance(left, high, kind), chance(right, high, kind), alongX),
    alongY,
  )
}

/** Four sizes of noise in one: `cells` across the tile, then twice as many each time. */
const layered = (x: number, y: number, cells: number, kind: number) =>
  noise(x * cells, y * cells, cells, kind) * 0.533 +
  noise(x * cells * 2, y * cells * 2, cells * 2, kind + 1) * 0.267 +
  noise(x * cells * 4, y * cells * 4, cells * 4, kind + 2) * 0.133 +
  noise(x * cells * 8, y * cells * 8, cells * 8, kind + 3) * 0.067

/** How near a place is to the middle of a round lump, from 0 to 1. */
const lumps = (x: number, y: number, period: number, kind: number) => {
  const cellX = floor(x)
  const cellY = floor(y)
  let near = 1

  for (const i of range(9)) {
    const besideX = cellX + mod(i, 3) - 1
    const besideY = cellY + floor(i / 3) - 1
    const inX = mod(besideX, period)
    const inY = mod(besideY, period)
    const awayX = besideX + chance(inX, inY, kind) - x
    const awayY = besideY + chance(inX, inY, kind + 1) - y
    near = min(near, awayX * awayX + awayY * awayY)
  }

  return 1 - near
}

/** Lumps on lumps, like the head of a cauliflower. */
const puffy = (fromX: number, fromY: number) => {
  const x = fromX + (layered(fromX, fromY, 8, 41) - 0.5) * 0.035
  const y = fromY + (layered(fromX, fromY, 8, 51) - 0.5) * 0.035

  return lumps(x * 9, y * 9, 9, 31) * 0.5 + lumps(x * 20, y * 20, 20, 33) * 0.3 + lumps(x * 43, y * 43, 43, 35) * 0.2
}

// Made once and then only read, so a frame costs little: large shapes, fine
// edges, a slow bend that keeps the pattern from showing, and round lumps.
const grain: Buffer = buffer({ size: [1024, 1024], float: 16, wrap: 'repeat', once: true }, p =>
  vec4(layered(p.uv.x, p.uv.y, 4, 1), layered(p.uv.x, p.uv.y, 8, 11), layered(p.uv.x, p.uv.y, 3, 21), puffy(p.uv.x, p.uv.y)),
)

const drifted = () => time * 0.0016

/** A slow bend of the sky, so the clouds change as they drift. */
const bending = (x: number, y: number) => grain.sample(vec2(x * 0.5 + drifted() * 0.6, y * 0.5)).b - 0.5

/** How thick the clouds are at a place: above 0 there is a cloud. */
const thickness = (x: number, y: number, bend: number) => {
  const shape = grain.sample(vec2(x + drifted() + bend * 0.12, y + bend * 0.1)).r
  const edges = grain.sample(vec2(x * 2.7 + drifted() * 3.4, y * 2.7 - drifted() * 0.5))

  return shape + (edges.g - 0.5) * 0.3 + (edges.a - 0.72) * 0.34 - 0.545
}

// The clouds that look like someone. Where each starts across the sky, its
// height, its half width and its speed, in window heights.
const FRIENDS = table([
  [0.7, 0.7, 0.056, 0.0044],
  [0.3, 0.64, 0.053, 0.005],
  [0.6, 0.26, 0.05, 0.0056],
  [0.49, 0.88, 0.04, 0.0064],
  [0.23, 0.2, 0.043, 0.006],
])
const COUNT = 5

// Who they are: a bear, a rabbit, a cat and a small cloud. Each is six ovals,
// in units of its half width: the middle, then how wide and how tall.
const BODIES = table([
  [0, 0.14, 0.5, 0.42],
  [-0.41, 0.52, 0.2, 0.2],
  [0.41, 0.52, 0.2, 0.2],
  [-0.6, -0.46, 0.46, 0.34],
  [0.6, -0.46, 0.46, 0.34],
  [0, -0.42, 0.62, 0.44],
  [0, 0.04, 0.47, 0.38],
  [-0.2, 0.62, 0.14, 0.38],
  [0.22, 0.62, 0.14, 0.38],
  [-0.6, -0.46, 0.46, 0.34],
  [0.6, -0.46, 0.46, 0.34],
  [0, -0.42, 0.62, 0.44],
  [0, 0.12, 0.53, 0.4],
  [-0.38, 0.5, 0.125, 0.27],
  [0.38, 0.5, 0.125, 0.27],
  [-0.6, -0.46, 0.46, 0.34],
  [0.6, -0.46, 0.46, 0.34],
  [0, -0.42, 0.62, 0.44],
  [-0.1, 0.16, 0.46, 0.42],
  [-0.56, -0.06, 0.36, 0.3],
  [0.4, 0.02, 0.42, 0.34],
  [-0.76, -0.18, 0.22, 0.18],
  [0.74, -0.16, 0.26, 0.2],
  [0, -0.2, 0.6, 0.24],
])
const PARTS = 6

/** The first line of each one's drawing below, and after the last one, the end. */
const STARTS = table([0, 51, 108, 155, 186])

// The drawings: each line goes from one place to another.
const LINES = table([
  [-1.06, -0.5, -1.05, -0.4],
  [-1.05, -0.4, -0.95, -0.24],
  [-0.95, -0.24, -0.83, -0.17],
  [-0.83, -0.17, -0.72, -0.13],
  [-0.72, -0.13, -0.54, -0.1],
  [-0.54, -0.1, -0.49, 0.02],
  [-0.49, 0.02, -0.5, 0.16],
  [-0.5, 0.16, -0.5, 0.33],
  [-0.5, 0.33, -0.61, 0.48],
  [-0.61, 0.48, -0.58, 0.63],
  [-0.58, 0.63, -0.43, 0.72],
  [-0.43, 0.72, -0.27, 0.67],
  [-0.27, 0.67, -0.15, 0.54],
  [-0.15, 0.54, -0.02, 0.56],
  [-0.02, 0.56, 0.12, 0.55],
  [0.12, 0.55, 0.25, 0.64],
  [0.25, 0.64, 0.39, 0.72],
  [0.39, 0.72, 0.5, 0.7],
  [0.5, 0.7, 0.6, 0.57],
  [0.6, 0.57, 0.59, 0.42],
  [0.59, 0.42, 0.48, 0.26],
  [0.48, 0.26, 0.5, 0.08],
  [0.5, 0.08, 0.48, -0.03],
  [0.48, -0.03, 0.59, -0.11],
  [0.59, -0.11, 0.79, -0.15],
  [0.79, -0.15, 0.94, -0.23],
  [0.94, -0.23, 1.04, -0.37],
  [1.04, -0.37, 1.06, -0.5],
  [0.05, 0.05, -0.05, 0.05],
  [-0.33, 0.03, -0.3, 0.08],
  [-0.3, 0.03, -0.27, 0.08],
  [-0.26, 0.03, -0.23, 0.08],
  [0.23, 0.03, 0.26, 0.08],
  [0.27, 0.03, 0.3, 0.08],
  [0.3, 0.03, 0.33, 0.08],
  [-0.5, 0.47, -0.44, 0.57],
  [-0.45, 0.47, -0.39, 0.57],
  [-0.4, 0.47, -0.34, 0.57],
  [0.34, 0.47, 0.4, 0.57],
  [0.39, 0.47, 0.45, 0.57],
  [0.44, 0.47, 0.5, 0.57],
  [-0.88, 0.72, -0.81, 0.74],
  [-0.81, 0.74, -0.73, 0.76],
  [-0.73, 0.76, -0.78, 0.64],
  [-0.78, 0.64, -0.88, 0.72],
  [0.87, 0.33, 0.93, 0.32],
  [0.93, 0.32, 0.98, 0.3],
  [0.98, 0.3, 0.9, 0.24],
  [0.9, 0.24, 0.87, 0.33],
  [0.71, 0.76, 0.8, 0.81],
  [0.67, 0.8, 0.74, 0.88],
  [-1.06, -0.5, -1.01, -0.31],
  [-1.01, -0.31, -0.86, -0.18],
  [-0.86, -0.18, -0.73, -0.13],
  [-0.73, -0.13, -0.6, -0.11],
  [-0.6, -0.11, -0.48, 0],
  [-0.48, 0, -0.46, 0.14],
  [-0.46, 0.14, -0.4, 0.24],
  [-0.4, 0.24, -0.32, 0.34],
  [-0.32, 0.34, -0.33, 0.49],
  [-0.33, 0.49, -0.34, 0.62],
  [-0.34, 0.62, -0.32, 0.82],
  [-0.32, 0.82, -0.26, 0.97],
  [-0.26, 0.97, -0.12, 0.93],
  [-0.12, 0.93, -0.07, 0.74],
  [-0.07, 0.74, -0.06, 0.63],
  [-0.06, 0.63, -0.06, 0.5],
  [-0.06, 0.5, 0.03, 0.42],
  [0.03, 0.42, 0.08, 0.53],
  [0.08, 0.53, 0.08, 0.68],
  [0.08, 0.68, 0.1, 0.8],
  [0.1, 0.8, 0.18, 0.98],
  [0.18, 0.98, 0.27, 0.97],
  [0.27, 0.97, 0.33, 0.85],
  [0.33, 0.85, 0.36, 0.72],
  [0.36, 0.72, 0.36, 0.54],
  [0.36, 0.54, 0.33, 0.35],
  [0.33, 0.35, 0.42, 0.22],
  [0.42, 0.22, 0.46, 0.11],
  [0.46, 0.11, 0.48, -0.04],
  [0.48, -0.04, 0.58, -0.11],
  [0.58, -0.11, 0.71, -0.13],
  [0.71, -0.13, 0.85, -0.18],
  [0.85, -0.18, 0.97, -0.25],
  [0.97, -0.25, 1.05, -0.39],
  [1.05, -0.39, 1.06, -0.5],
  [0, -0.04, -0.07, -0.04],
  [0.07, -0.04, 0, -0.04],
  [-0.32, -0.07, -0.29, -0.02],
  [-0.29, -0.07, -0.26, -0.02],
  [-0.25, -0.07, -0.22, -0.02],
  [0.22, -0.07, 0.25, -0.02],
  [0.26, -0.07, 0.29, -0.02],
  [0.29, -0.07, 0.32, -0.02],
  [-0.23, 0.5, -0.16, 0.55],
  [-0.23, 0.59, -0.16, 0.64],
  [-0.23, 0.68, -0.16, 0.73],
  [-0.23, 0.77, -0.16, 0.82],
  [0.18, 0.5, 0.26, 0.55],
  [0.18, 0.59, 0.26, 0.64],
  [0.18, 0.68, 0.26, 0.73],
  [0.18, 0.77, 0.26, 0.82],
  [0.6, 0.66, 0.67, 0.64],
  [0.67, 0.64, 0.73, 0.62],
  [0.73, 0.62, 0.64, 0.55],
  [0.64, 0.55, 0.6, 0.66],
  [-0.5, 0.89, -0.57, 0.97],
  [-0.53, 0.85, -0.63, 0.89],
  [-1.06, -0.5, -1.05, -0.38],
  [-1.05, -0.38, -0.93, -0.22],
  [-0.93, -0.22, -0.79, -0.15],
  [-0.79, -0.15, -0.6, -0.11],
  [-0.6, -0.11, -0.51, -0.01],
  [-0.51, -0.01, -0.53, 0.16],
  [-0.53, 0.16, -0.49, 0.31],
  [-0.49, 0.31, -0.51, 0.47],
  [-0.51, 0.47, -0.49, 0.64],
  [-0.49, 0.64, -0.35, 0.76],
  [-0.35, 0.76, -0.28, 0.65],
  [-0.28, 0.65, -0.22, 0.49],
  [-0.22, 0.49, -0.1, 0.51],
  [-0.1, 0.51, 0.07, 0.52],
  [0.07, 0.52, 0.2, 0.49],
  [0.2, 0.49, 0.26, 0.59],
  [0.26, 0.59, 0.31, 0.72],
  [0.31, 0.72, 0.46, 0.71],
  [0.46, 0.71, 0.5, 0.52],
  [0.5, 0.52, 0.5, 0.41],
  [0.5, 0.41, 0.51, 0.22],
  [0.51, 0.22, 0.53, 0.12],
  [0.53, 0.12, 0.51, -0.02],
  [0.51, -0.02, 0.57, -0.1],
  [0.57, -0.1, 0.68, -0.12],
  [0.68, -0.12, 0.87, -0.19],
  [0.87, -0.19, 0.97, -0.26],
  [0.97, -0.26, 1.05, -0.4],
  [1.05, -0.4, 1.06, -0.5],
  [0, 0.04, -0.07, 0.04],
  [0.07, 0.04, 0, 0.04],
  [-0.31, 0.01, -0.28, 0.07],
  [-0.28, 0.01, -0.24, 0.07],
  [-0.24, 0.01, -0.21, 0.07],
  [0.21, 0.01, 0.24, 0.07],
  [0.24, 0.01, 0.28, 0.07],
  [0.28, 0.01, 0.31, 0.07],
  [-0.4, 0.08, -0.52, 0.1],
  [-0.4, 0.02, -0.52, 0.01],
  [0.4, 0.08, 0.52, 0.1],
  [0.4, 0.02, 0.52, 0.01],
  [-0.85, 0.5, -0.79, 0.52],
  [-0.79, 0.52, -0.72, 0.54],
  [-0.72, 0.54, -0.76, 0.43],
  [-0.76, 0.43, -0.85, 0.5],
  [0.71, 0.66, 0.81, 0.7],
  [0.68, 0.71, 0.76, 0.79],
  [-0.98, -0.22, -0.95, -0.07],
  [-0.95, -0.07, -0.88, 0.07],
  [-0.88, 0.07, -0.81, 0.16],
  [-0.81, 0.16, -0.63, 0.24],
  [-0.63, 0.24, -0.49, 0.38],
  [-0.49, 0.38, -0.35, 0.51],
  [-0.35, 0.51, -0.17, 0.58],
  [-0.17, 0.58, 0.03, 0.56],
  [0.03, 0.56, 0.2, 0.48],
  [0.2, 0.48, 0.3, 0.4],
  [0.3, 0.4, 0.39, 0.37],
  [0.39, 0.37, 0.52, 0.35],
  [0.52, 0.35, 0.62, 0.31],
  [0.62, 0.31, 0.7, 0.26],
  [0.7, 0.26, 0.8, 0.12],
  [0.8, 0.12, 0.87, 0.02],
  [0.87, 0.02, 0.99, -0.11],
  [0.99, -0.11, 0.99, -0.22],
  [0, -0.04, -0.1, -0.04],
  [-0.41, -0.06, -0.38, -0.01],
  [-0.38, -0.06, -0.34, -0.01],
  [-0.34, -0.06, -0.31, -0.01],
  [0.21, -0.06, 0.24, -0.01],
  [0.24, -0.06, 0.28, -0.01],
  [0.28, -0.06, 0.31, -0.01],
  [0.9, 0.26, 1.03, 0.31],
  [0.86, 0.32, 0.96, 0.42],
  [-0.92, 0.51, -0.81, 0.54],
  [-0.81, 0.54, -0.69, 0.55],
  [-0.69, 0.55, -0.78, 0.38],
  [-0.78, 0.38, -0.92, 0.51],
])

// How far each line bends out, and its color: 0 white, 1 ink, 2 coral, and 3 a
// white that twinkles.
const BENDS = table([
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.4, 1],
  [0, 2],
  [0, 2],
  [0, 2],
  [0, 2],
  [0, 2],
  [0, 2],
  [0, 2],
  [0, 2],
  [0, 2],
  [0, 2],
  [0, 2],
  [0, 2],
  [0.5, 3],
  [0.5, 3],
  [0.1, 3],
  [0.1, 3],
  [0.5, 3],
  [0.5, 3],
  [0.1, 3],
  [0.1, 3],
  [0, 3],
  [0, 3],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.4, 1],
  [0.4, 1],
  [0, 2],
  [0, 2],
  [0, 2],
  [0, 2],
  [0, 2],
  [0, 2],
  [0, 2],
  [0, 2],
  [0, 2],
  [0, 2],
  [0, 2],
  [0, 2],
  [0, 2],
  [0, 2],
  [0.5, 3],
  [0.5, 3],
  [0.1, 3],
  [0.1, 3],
  [0, 3],
  [0, 3],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.4, 1],
  [0.4, 1],
  [0, 2],
  [0, 2],
  [0, 2],
  [0, 2],
  [0, 2],
  [0, 2],
  [0, 1],
  [0, 1],
  [0, 1],
  [0, 1],
  [0.5, 3],
  [0.5, 3],
  [0.1, 3],
  [0.1, 3],
  [0, 3],
  [0, 3],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.25, 0],
  [0.4, 1],
  [0, 2],
  [0, 2],
  [0, 2],
  [0, 2],
  [0, 2],
  [0, 2],
  [0, 3],
  [0, 3],
  [0.5, 3],
  [0.5, 3],
  [0.1, 3],
  [0.1, 3],
])

const who = (index: number) => min(index, 3)

/** How far one leans over: a little to its own side, and slowly to and fro. */
const tilt = (index: number) => (mod(index, 2) - 0.5) * 0.14 + sin(time * 0.45 + index * 1.9) * 0.035

/** Where the middle of one is, in window heights. */
const middle = (index: number) => {
  const friend = FRIENDS.at(index)
  const span = size.x / size.y + 0.8

  return vec2(mod(friend.x * span - time * friend.w, span) - 0.4, friend.y + sin(time * 0.4 + index * 2.1) * 0.006)
}

/** A place as one of them sees it: its middle is 0, and its sides are -1 and 1. */
const seenFrom = (index: number, pointX: number, pointY: number) => {
  const from = middle(index)
  const wide = FRIENDS.at(index).z
  const x = (pointX / size.y - from.x) / wide
  const y = (pointY / size.y - from.y) / wide
  const turn = tilt(index)

  return vec2(x * cos(turn) + y * sin(turn), y * cos(turn) - x * sin(turn))
}

const STEPS_X = 0.0075
const STEPS_Y = 0.013

// Clouds are soft, so less than half the screen's points is enough.
const sky: Buffer = buffer({ scale: 0.42, float: 16 }, (p: Pixel) => {
  const up = p.uv.y
  // The sky is a ceiling that runs away from us: far clouds are small and low.
  const far = 1 / (up * 0.85 + 0.55)
  const x = ((p.point.x - size.x / 2) / size.y) * far * 0.42 + 0.37
  const y = far * 0.6

  const bend = bending(x, y)
  const wisps = grain.sample(vec2(x * 7.3 + drifted() * 10, y * 7.3 + drifted())).g
  const here = max(thickness(x, y, bend) + (wisps - 0.5) * 0.12, 0)
  // What the light went through on its way from the sun.
  const shade =
    max(thickness(x + STEPS_X, y - STEPS_Y, bend), 0) +
    max(thickness(x + STEPS_X * 3, y - STEPS_Y * 3, bend), 0) * 2
  const light = exp(shade * -2.9)
  const cover = 1 - exp(here * -24)
  const rim = (1 - smoothstep(0.02, 0.16, here)) * 0.25
  const lit = clamp(light + rim, 0, 1)

  const high = smoothstep(0, 1, up)
  const haze = (1 - high) * 0.25
  const solid = cover * (1 - haze)

  const red = mix(mix(0.74, 0.25, high), mix(0.66, 1, lit), solid)
  const green = mix(mix(0.88, 0.55, high), mix(0.75, 0.995, lit), solid)
  const blue = mix(mix(0.98, 0.91, high), mix(0.87, 0.985, lit), solid)

  return vec4(red, green, blue, 1)
})

/** `leaves` is 1 once the next theme is on its way, in these colors. */
const next = values({
  leaves: [0, 1],
  r: [0, 1],
  g: [0, 1],
  b: [0, 1],
  edgeR: [0, 1],
  edgeG: [0, 1],
  edgeB: [0, 1],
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

/** 1 inside an oval, 0 outside, with an edge as soft as `soft`. */
const oval = (x: number, y: number, wide: number, tall: number, soft: number) =>
  1 - smoothstep(1 - soft / wide, 1 + soft / wide, sqrt((x * x) / (wide * wide) + (y * y) / (tall * tall)))

/** The eyes: x is ink and y is the glint, each from 0 to 1. */
const eyes = (index: number, x: number, y: number, soft: number) => {
  // Shut for a moment every few seconds, each in its own time.
  const beat = mod(time + index * 1.7, 4.6)
  const open = max(1 - smoothstep(0, 0.09, beat) * (1 - smoothstep(0.12, 0.22, beat)), 0.14)
  const isSmall = index > 2
  const side = abs(isSmall ? x + 0.05 : x) - (isSmall ? 0.2 : 0.17)
  const up = y - (isSmall ? 0.04 : index === 1 ? 0.03 : 0.13)
  const big = isSmall ? 1.35 : 1

  return vec2(
    oval(side, up, 0.036 * big, 0.046 * open * big, soft),
    oval(side + 0.008, up - 0.018 * big, 0.012 * big, 0.013 * big, soft) * step(0.9, open),
  )
}

const shown = picture(p => {
  const color = sky.sample(p.uv)
  let red = color.r
  let green = color.g
  let blue = color.b

  // The animals are drawn here and not with the sky, as their size calls for
  // all the sharpness there is.
  for (const index of range(COUNT)) {
    const at = seenFrom(index, p.point.x, p.point.y)

    if (abs(at.x) < 1.4 && abs(at.y) < 1.2) {
      // The body keeps its lumps: they move with it, never through it.
      const grainX = at.x * 0.17 + index * 0.37
      const grainY = at.y * 0.17 + index * 0.21
      const lump = grain.sample(vec2(grainX, grainY))
      // The same lumps, a step nearer to the sun: a side that faces it is bright.
      const sunward = grain.sample(vec2(grainX + 0.006, grainY + 0.011))
      const start = who(index) * PARTS
      let sum = 0

      for (const part of range(PARTS)) {
        const oval = BODIES.at(start + part)
        const awayX = (at.x - oval.x) / oval.z
        const awayY = (at.y - oval.y) / oval.w
        sum = sum + exp((1 - sqrt(awayX * awayX + awayY * awayY)) * 9)
      }
      const body = log(sum) / 9 + (lump.a - 0.7) * 0.7 + (lump.g - 0.5) * 0.3 + 0.03
      // The animals sit on a bank of cloud with a soft base. The rest of it is
      // solid, or the clouds that pass behind would show through.
      const isSmall = index > 2
      const thin = isSmall ? 1 : smoothstep(-0.84, -0.7, at.y + (lump.r - 0.5) * 0.5)
      const cloud = smoothstep(-0.03, 0.09, body) * thin
      const relief = (lump.a - sunward.a) * 1.1 + (lump.a - 0.78) * 0.8 + (lump.g - sunward.g) * 0.25
      const bright = clamp(0.79 + relief + (lump.b - 0.5) * 0.7 + min(at.y, 0.25) * (isSmall ? 0.5 : 0.42), 0, 1)
      red = mix(red, mix(0.56, 0.995, bright), cloud)
      green = mix(green, mix(0.66, 0.99, bright), cloud)
      blue = mix(blue, mix(0.84, 0.985, bright), cloud)
    }
  }

  for (const index of range(COUNT)) {
    const at = seenFrom(index, p.point.x, p.point.y)

    if (abs(at.x) < 0.35 && abs(at.y) < 0.25) {
      const drawn = eyes(index, at.x, at.y, (p.px * 0.9) / (FRIENDS.at(index).z * size.y))
      red = mix(mix(red, 0.12, drawn.x), 1, drawn.y)
      green = mix(mix(green, 0.13, drawn.x), 1, drawn.y)
      blue = mix(mix(blue, 0.2, drawn.x), 1, drawn.y)
    }
  }

  // A speck of noise, or the smooth sky would show bands.
  const speck = (chance(p.point.x, p.point.y, 0) - 0.5) / 160

  // The next theme's circle: its accent at the edge, its ground color inside.
  const depth = inside(p.point.x, p.point.y)
  const edge = min(size.x, size.y) * 0.13
  const covered = smoothstep(-edge * 0.6, 0, depth) * step(0.0001, spread.at(vec2(0, 0)).r)
  const deep = smoothstep(0, edge, depth)

  // The still picture under this one gives way to it.
  const seen = max(max(smoothstep(0, 1.2, time), still), covered)

  return vec4(
    mix(red + speck, mix(next.edgeR, next.r, deep), covered) * seen,
    mix(green + speck, mix(next.edgeG, next.g, deep), covered) * seen,
    mix(blue + speck, mix(next.edgeB, next.b, deep), covered) * seen,
    seen,
  )
})

const LONGEST = 56
const STEPS = 6

const doodles = shapes(
  { count: LONGEST * STEPS * 6, instances: COUNT, cover: 0.15 },
  (vertex, instance) => {
    const line = STARTS.at(who(instance)) + floor(vertex / (STEPS * 6))
    const from = LINES.at(line)
    const bend = BENDS.at(line)
    const part = mod(floor(vertex / 6), STEPS)
    const corner = mod(vertex, 6)
    const end = corner === 1 || corner === 2 || corner === 4 ? 1 : 0
    const side = corner === 2 || corner === 4 || corner === 5 ? 1 : -1

    // Half of an oval that stands on the line from one place to the other.
    const angle = ((part + end) / STEPS) * PI
    const alongX = from.z - from.x
    const alongY = from.w - from.y
    const way = (1 - cos(angle)) / 2
    const out = sin(angle) * bend.x
    const x = from.x + alongX * way - alongY * out
    const y = from.y + alongY * way + alongX * out
    const wayTurn = max(sin(angle) / 2, 0.01)
    const outTurn = cos(angle) * bend.x
    const goesX = alongX * wayTurn - alongY * outTurn
    const goesY = alongY * wayTurn + alongX * outTurn
    const long = max(sqrt(goesX * goesX + goesY * goesY), 0.00001)

    // One point wider than it is, so that the edge can be soft.
    const scale = FRIENDS.at(instance).z * size.y
    const thick = max(scale * (bend.y === 1 ? 0.012 : 0.0095), 0.6)
    const wide = ((thick + 1) * side) / scale
    const localX = x - (goesY / long) * wide
    const localY = y + (goesX / long) * wide
    const turn = tilt(instance)
    const place = middle(instance)
    const placedX = place.x * size.y + (localX * cos(turn) - localY * sin(turn)) * scale
    const placedY = place.y * size.y + (localX * sin(turn) + localY * cos(turn)) * scale
    const twinkle = bend.y === 3 ? 0.55 + 0.45 * sin(time * 1.6 + instance * 2 + from.x * 3) : 1

    return {
      at: vec2((placedX * 2) / size.x - 1, (placedY * 2) / size.y - 1),
      a: vec4((thick + 1) * side, thick, twinkle, bend.y),
      hide: line >= STARTS.at(who(instance) + 1),
    }
  },
  spot => {
    const color = spot.a.w
    const isInk = color > 0.5 && color < 1.5
    const isCoral = color > 1.5 && color < 2.5
    const alpha =
      clamp(spot.a.y + 0.5 - abs(spot.a.x), 0, 1) *
      spot.a.z *
      (isCoral ? 0.8 : 1) *
      max(smoothstep(0.4, 1.4, time), still) *
      (1 - smoothstep(-20, 0, inside(spot.point.x, spot.point.y)) * step(0.0001, spread.at(vec2(0, 0)).r))

    return vec4(
      (isInk ? 0.12 : 1) * alpha,
      (isInk ? 0.13 : isCoral ? 0.5 : 1) * alpha,
      (isInk ? 0.2 : isCoral ? 0.48 : 1) * alpha,
      alpha,
    )
  },
)

export default shader({ fps: 30, passes: [grain, spread, sky, shown, doodles] })
