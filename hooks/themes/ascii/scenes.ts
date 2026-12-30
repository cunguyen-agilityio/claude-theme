import type { Drawing, Paint } from './tiles'
import { CELL_X, CELL_Y, HEIGHT, WIDTH, at, changingInk, crossing, glowing, random, render, ripples, specks, swaying, tiles, twinkling } from './tiles'

const range = (count: number) => Array.from({ length: count }, (_, i) => i)

const inEllipse = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) =>
  ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1

/** The same picture turned by an angle, still on the tile grid. */
const turned = (degrees: number, paint: Paint): Paint => {
  const angle = (degrees * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)

  return (x, y) => paint(x * cos + y * sin, y * cos - x * sin)
}

const glow = (id: string, color: string, opacity = 0.5) =>
  `<radialGradient id="${id}"><stop offset="0" stop-color="${color}" stop-opacity="${opacity}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`

// Claude Burst

const burst = (isThumb: boolean): Drawing => {
  const spokes = 14
  const step = (Math.PI * 2) / spokes

  const ray =
    (parity: number): Paint =>
    (x, y) => {
      const distance = Math.hypot(x, y)
      const spoke = Math.round(Math.atan2(y, x) / step)
      const isOdd = Math.abs(spoke) % 2
      const off = Math.abs(Math.sin(Math.atan2(y, x) - spoke * step)) * distance

      if (isOdd !== parity || distance < 48 || distance > (isOdd ? 150 : 215) || off > 13) {
        return undefined
      }

      return distance < 100 ? '#f0a083' : distance < 160 ? '#d97757' : '#b85c3f'
    }
  const core: Paint = (x, y) => {
    const distance = Math.hypot(x, y)

    return distance > 56 ? undefined : distance < 30 ? '#fbe3d6' : '#f5b89f'
  }

  // The shape stays still, and the characters on it change.
  const inks = changingInk(isThumb)
  const dots = twinkling(3, 40, '#d97757')

  return {
    sky: ['#2e211b', '#1b1411', '#231813'],
    defs: glow('warm', '#d97757', 0.45) + inks.defs,
    motion: inks.motion + dots.motion,
    crop: [1200, 40, 720],
    body:
      dots.body +
      at(
        1560,
        330,
        '<circle r="470" fill="url(#warm)"/>' +
          inks.over(tiles(440, 440, (x, y) => core(x, y) ?? ray(0)(x, y) ?? ray(1)(x, y))),
      ),
  }
}

// Cloud Drift

const cloud = (scale: number, colors: readonly [string, string, string]): string => {
  const paint: Paint = (px, py) => {
    const x = px / scale
    const y = py / scale
    const isIn =
      inEllipse(x, y, -8, -14, 70, 66) ||
      inEllipse(x, y, 72, -4, 58, 48) ||
      inEllipse(x, y, -92, 12, 62, 44) ||
      inEllipse(x, y, 130, 22, 48, 32) ||
      inEllipse(x, y, 0, 40, 160, 30)

    return isIn ? (y > 32 ? colors[2] : y > 0 ? colors[1] : colors[0]) : undefined
  }

  return tiles(380 * scale, 170 * scale, paint)
}

const clouds = (): Drawing => {
  const white = ['#ffffff', '#f7fbff', '#e2effb'] as const
  const places = [
    [560, 250, 1.1, 260],
    [1480, 160, 0.8, 320],
    [1250, 520, 0.7, 360],
    [330, 720, 1, 290],
    [1640, 860, 1.05, 270],
    [840, 1010, 0.75, 340],
    [130, 90, 0.7, 380],
  ] as const

  return {
    sky: ['#6fb8f7', '#a5d5fb', '#7fc0f8'],
    crop: [300, 80, 760],
    body: places.map(([x, y, scale, seconds]) => at(x, y, crossing(2200, 0, seconds, cloud(scale, white)))).join(''),
  }
}

// Honu Lagoon

const turtle = (): string => {
  const flipper = (cx: number, cy: number, rx: number, ry: number, degrees: number) =>
    tiles(420, 330, (x, y) =>
      turned(degrees, (u, v) => (inEllipse(u, v, 0, 0, rx, ry) ? '#3f9d6e' : undefined))(x - cx, y - cy),
    )
  const body: Paint = (x, y) => {
    if (inEllipse(x, y, 0, 0, 118, 88)) {
      if (!inEllipse(x, y, 0, 0, 100, 70)) {
        return '#7d5a24'
      }

      return (Math.floor((x + 200) / 48) + Math.floor((y + 220) / 44)) % 2 ? '#c08a35' : '#9c6e2a'
    }

    return inEllipse(x, y, 146, 0, 38, 30) ? '#5cb784' : undefined
  }

  return (
    swaying(6, 9, 3.4, 0, flipper(78, -104, 72, 24, 118) + flipper(-92, 82, 42, 19, 140)) +
    swaying(6, -9, 3.4, 0, flipper(78, 104, 72, 24, -118) + flipper(-92, -82, 42, 19, -140)) +
    tiles(400, 200, body, { shadow: true })
  )
}

const kelp = (length: number, phase: number): string =>
  tiles(
    length,
    length,
    (x, y) => {
      const along = (x - y) / Math.SQRT2
      const across = (x + y) / Math.SQRT2 - Math.sin(along / 62 + phase) * 26

      if (Math.abs(along) > length * 0.6 || Math.abs(across) > 14 + 7 * Math.sin(along / 17 + phase)) {
        return undefined
      }

      return along % 90 > 45 ? '#e3b52c' : '#c9971c'
    },
    { shadow: true },
  )

const flower = (radius: number, petals: number, outer: string, middle: string, center: string, shadow = true): string =>
  tiles(
    radius * 2.4,
    radius * 2.4,
    (x, y) => {
      const distance = Math.hypot(x, y)
      const edge = radius * (0.72 + 0.28 * Math.cos(Math.atan2(y, x) * petals + Math.PI / 2))

      return distance > edge ? undefined : distance < radius * 0.26 ? center : distance < radius * 0.55 ? middle : outer
    },
    { shadow },
  )

const lagoon = (): Drawing => ({
  sky: ['#5fe3d6', '#25b4cf', '#1583c4'],
  crop: [1000, 90, 860],
  body:
    ripples(21, 16, '#d8fffa') +
    specks(4, 36, '#e9fffc') +
    at(1290, 420, swaying(50, -36, 34, 9, kelp(430, 0) + at(150, 60, kelp(360, 2)) + at(-160, 90, kelp(300, 4)))) +
    at(1180, 640, swaying(40, -30, 30, 6, flower(92, 5, '#d92b52', '#b01c42', '#f7d04e'))) +
    at(1600, 330, crossing(-2300, 260, 210, `<g transform="scale(-1 1)">${turtle()}</g>`)) +
    at(330, 1010, flower(84, 5, '#fff8ec', '#f4e3c4', '#e8b64a')) +
    at(1700, 960, flower(66, 5, '#ff9a7a', '#f07a5c', '#ffd9a0')) +
    at(240, 260, swaying(26, 20, 26, 3, flower(60, 5, '#e8486c', '#c22c52', '#f7d04e'))),
})

// Koi Pond

const koi = (degrees: number, body: string, patch: string, seed: number): string => {
  const next = random(seed)
  const spots = range(4).map(i => [-90 + i * 62 + next() * 20, (next() - 0.5) * 56, 15 + next() * 14] as const)
  const bend = (x: number) => Math.sin((x + 40) / 120) * 20

  const fish: Paint = (x, y) => {
    const v = y - bend(x)
    const half = x > 0 ? 44 * Math.sqrt(Math.max(0, 1 - (x / 158) ** 2)) : 44 * (1 + x / 200)
    const isFin = x > 10 && x < 78 && Math.abs(v) < 44 + (78 - x) * 0.6 && Math.abs(v) > 30

    if (x < -150 || (Math.abs(v) > half && !isFin)) {
      return undefined
    }

    return isFin && Math.abs(v) > half
      ? body
      : spots.some(([sx, sy, r]) => Math.hypot(x - sx, v - sy) < r)
        ? patch
        : body
  }
  const tail: Paint = (x, y) => {
    const v = Math.abs(y - bend(x))
    const reach = -138 - x

    return reach > 0 && reach < 88 && v < 12 + reach * 0.62 && v > (reach - 44) * 0.7 ? patch : undefined
  }

  return (
    swaying(0, 10, 1.9, seed, tiles(560, 560, turned(degrees, tail), { shadow: true })) +
    tiles(480, 480, turned(degrees, fish), { shadow: true })
  )
}

const pad = (radius: number, degrees: number): string =>
  tiles(
    radius * 2.1,
    radius * 2.1,
    turned(degrees, (x, y) => {
      const distance = Math.hypot(x, y)

      if (distance > radius || (x > 6 && Math.abs(y) < x * 0.42)) {
        return undefined
      }

      return distance < radius * 0.35 ? '#a5dc6a' : distance < radius * 0.75 ? '#78c257' : '#57a548'
    }),
    { shadow: true },
  )

const swim = (degrees: number, seconds: number, inner: string) => {
  const angle = (degrees * Math.PI) / 180

  return crossing(Math.round(Math.cos(angle) * 2300), Math.round(Math.sin(angle) * 2300), seconds, inner)
}

const petals = (): string => {
  const next = random(8)

  return range(12)
    .map(() =>
      at(
        next() * WIDTH,
        next() * HEIGHT,
        swaying(30, 18, 18 + next() * 14, next() * 20, tiles(CELL_X, CELL_Y, () => '#ffb3c4')),
      ),
    )
    .join('')
}

const pond = (): Drawing => ({
  sky: ['#8fd9b6', '#4fa886', '#2c7f6c'],
  crop: [960, 80, 900],
  body:
    ripples(5, 18, '#d9ffee') +
    at(1330, 420, swim(38, 230, koi(38, '#f29a3c', '#e2722a', 2))) +
    at(420, 860, swim(-24, 260, koi(-24, '#fbf3ea', '#e0452f', 5))) +
    at(1560, 860, swim(200, 290, koi(200, '#fbf3ea', '#f08434', 9))) +
    [
      [1690, 250, 100, 60],
      [1600, 640, 84, 160],
      [1800, 960, 92, 80],
      [250, 440, 66, 20],
      [560, 1080, 84, 300],
      [1240, 130, 62, 210],
      [130, 1010, 76, 130],
    ]
      .map(([x = 0, y = 0, radius = 0, degrees = 0], i) => at(x, y, swaying(8, 6, 14 + i, i * 3, pad(radius, degrees))))
      .join('') +
    at(1240, 130, flower(50, 6, '#ffb3cf', '#ffd6e4', '#fff0b8', false)) +
    at(250, 440, flower(40, 6, '#ffc7da', '#ffe3ec', '#fff0b8', false)) +
    petals(),
})

// Jellyfish

const jelly = (scale: number, colors: readonly [string, string, string], seed: number): string => {
  const next = random(seed)
  const radius = 112 * scale
  const bell: Paint = (x, y) => {
    if (y > 22 || !inEllipse(x, y, 0, 22, radius, 108 * scale)) {
      return undefined
    }

    return inEllipse(x, y, -radius * 0.15, 0, radius * 0.45, 56 * scale) ? colors[0] : y > -6 ? colors[2] : colors[1]
  }
  const count = Math.max(4, Math.round((radius * 2) / 34) - 1)
  const arms = range(count).map(i => ({
    column: Math.round((-radius * 0.78 + (i * radius * 1.56) / (count - 1)) / CELL_X),
    rows: Math.round((8 + next() * 7) * scale),
  }))
  // Each stretch of the arms sways a little later and wider than the one above.
  const stretch = (part: number): Paint => (x, y) => {
    const row = Math.floor(y / CELL_Y)
    const arm = arms.find(each => each.column === Math.floor(x / CELL_X))

    return arm !== undefined && row >= part * 4 && row < Math.min(arm.rows, part * 4 + 4)
      ? row % 5 === 3
        ? colors[2]
        : colors[1]
      : undefined
  }

  return (
    range(4)
      .map(part => at(0, 22, swaying(2 + part * 5, 0, 4.5, 9 - part * 0.9, tiles(radius * 2.2, 800, stretch(part)))))
      .join('') + tiles(radius * 2.2, 260 * scale, bell)
  )
}

const jellies = (): Drawing => ({
  sky: ['#0f4a78', '#08294f', '#051a38'],
  defs: glow('lilac', '#b79bea', 0.3) + glow('peach', '#ffb184', 0.3) + glow('pink', '#ff9ad2', 0.35),
  crop: [1230, 200, 640],
  body: [
    [620, 280, 1.05, ['#d9ccf5', '#a994d8', '#8a74c0'], 'lilac', 13],
    [1570, 480, 1, ['#ffe9d6', '#ffb88c', '#f09a6a'], 'peach', 6],
    [250, 850, 1.2, ['#ffe0f2', '#ff9fd4', '#ea7cbc'], 'pink', 21],
    [1180, 860, 0.7, ['#d6f0ff', '#86c5ec', '#62a5d3'], 'lilac', 30],
  ]
    .map(([x, y, scale, colors, light, seed], i) =>
      at(
        x as number,
        y as number,
        `<circle r="${Math.round(330 * (scale as number))}" fill="url(#${light as string})"/>` +
          swaying(
            14,
            34,
            11 + i * 2,
            i * 5,
            jelly(scale as number, colors as unknown as readonly [string, string, string], seed as number),
          ),
      ),
    )
    .reduce((all, each) => all + each, specks(17, 70, '#9fd0f5')),
})

// Paper Boats

const boat = (degrees: number, scale: number): string =>
  tiles(
    360 * scale,
    360 * scale,
    turned(degrees, (px, py) => {
      const x = px / scale
      const y = py / scale
      const half = 58 * (1 - (Math.abs(x) / 152) ** 1.7)

      if (Math.abs(x) > 152 || Math.abs(y) > half) {
        return undefined
      }

      // The folded sail stands in the middle, lit from one side.
      return Math.abs(x) + Math.abs(y) * 2.2 < 72 ? (y < 0 ? '#ffffff' : '#b9c9cc') : y < 0 ? '#eef5f4' : '#d3e0e0'
    }),
    { shadow: true },
  )

const boats = (): Drawing => {
  const next = random(14)
  const leaves = range(9)
    .map(i =>
      at(
        next() * WIDTH,
        next() * HEIGHT,
        swaying(26, 16, 17 + i, i * 4, tiles(32, 22 + (i % 2) * 22, () => (i % 3 ? '#e58a3a' : '#c9622a'))),
      ),
    )
    .join('')

  return {
    sky: ['#a6e0dc', '#5fadb3', '#35808d'],
    crop: [1090, 90, 800],
    body:
      ripples(31, 20, '#e8fffd') +
      leaves +
      [
        [1500, 300, 112, 1.1, 250],
        [1130, 640, 52, 1, 300],
        [330, 380, 14, 1.05, 270],
        [470, 860, 48, 1, 320],
        [1720, 830, -24, 0.95, 280],
      ]
        .map(([x = 0, y = 0, degrees = 0, scale = 1, seconds = 0]) =>
          at(x, y, swim(degrees, seconds, swaying(7, 9, 5, x % 7, boat(degrees, scale)))),
        )
        .join(''),
  }
}

// Fireflies

const grass = (seed: number, tallest: number, colors: readonly [string, string]): string => {
  const next = random(seed)
  const blades = range(WIDTH / CELL_X + 8).map(() => (next() < 0.25 ? 0 : 1 + Math.floor(next() ** 1.6 * tallest)))

  return tiles(WIDTH + 96, 440, (x, y) => {
    const blade = blades[Math.floor((x + WIDTH / 2 + 48) / CELL_X)] ?? 0
    const fromBottom = Math.floor((220 - y) / CELL_Y)

    return fromBottom < blade ? (fromBottom > blade - 3 ? colors[0] : colors[1]) : undefined
  })
}

const fireflies = (): Drawing => {
  const next = random(27)
  const flies = range(16)
    .map(i => {
      const isPair = next() < 0.5
      const light = tiles(isPair ? 32 : 16, isPair ? 22 : 44, () => (i % 3 ? '#e4f27a' : '#fbffc2'))

      return at(
        80 + next() * (WIDTH - 160),
        120 + next() * 800,
        swaying(
          30 + next() * 60,
          20 + next() * 40,
          13 + next() * 12,
          next() * 20,
          glowing(3 + next() * 3, next() * 6, `<circle r="${Math.round(56 + next() * 34)}" fill="url(#fly)"/>${light}`),
        ),
      )
    })
    .join('')

  return {
    sky: ['#08151a', '#0a1f1b', '#113a2a'],
    defs: glow('fly', '#d7ea62', 0.42),
    crop: [200, 640, 960],
    body:
      specks(9, 45, '#8fc7a4', 700) +
      at(WIDTH / 2, HEIGHT - 220, grass(3, 16, ['#2f7a56', '#1c5540'])) +
      flies +
      at(WIDTH / 2, HEIGHT - 200, grass(12, 9, ['#4fa974', '#2a7352'])),
  }
}

// Moonlit

const bank = (width: number, colors: readonly [string, string, string]): string =>
  tiles(width, 132, (x, y) => {
    const level = Math.floor((66 - y) / CELL_Y)
    const reach = (width / 2) * [1, 0.86, 0.66, 0.36][Math.min(3, Math.max(0, level))]!

    return level < 0 || level > 3 || Math.abs(x - level * 14) > reach ? undefined : colors[level === 0 ? 2 : level > 2 ? 0 : 1]
  })

const moonlit = (): Drawing => {
  const moon: Paint = (x, y) =>
    Math.hypot(x, y) > 124 || Math.hypot(x - 58, y + 34) < 112 ? undefined : x < -70 ? '#fff6d3' : '#f0dfa4'

  return {
    sky: ['#0a1038', '#141f5c', '#2b3a86'],
    defs: glow('moon', '#f5e6ae', 0.28),
    crop: [1080, 60, 820],
    body:
      specks(40, 130, '#e6ecff', 1000) +
      at(1480, 270, `<circle r="380" fill="url(#moon)"/>${tiles(260, 260, moon)}`) +
      [
        [520, 250, 430, 330],
        [1620, 480, 460, 290],
        [1040, 740, 440, 360],
        [330, 900, 380, 310],
        [1660, 980, 400, 340],
      ]
        .map(([x = 0, y = 0, width = 0, seconds = 0]) =>
          at(x, y, crossing(2300, 0, seconds, bank(width, ['#a9b6f2', '#7c8bd6', '#5f6dba']))),
        )
        .join(''),
  }
}

const DRAWINGS = {
  'claude-burst': burst,
  'cloud-drift': clouds,
  'honu-lagoon': lagoon,
  'koi-pond': pond,
  jellyfish: jellies,
  'paper-boats': boats,
  fireflies,
  moonlit,
} satisfies Record<string, (isThumb: boolean) => Drawing>

export type AsciiScene = keyof typeof DRAWINGS

const built = new Map<string, string>()

const once = (id: AsciiScene, isThumb: boolean): string => {
  const key = `${id}/${isThumb}`
  const svg = built.get(key) ?? render(DRAWINGS[id](isThumb), isThumb)
  built.set(key, svg)

  return svg
}

/** The moving background, sized for the whole window. Drawn once. */
export const asciiScene = (id: AsciiScene): string => once(id, false)

/** A still, close-up piece of it for the theme bar. */
export const asciiThumb = (id: AsciiScene): string => once(id, true)
