// A summer sky with clouds that look like animals, as a still picture: soft
// heaps with edges torn by noise, and white doodles over them.
//
// `cloud-sky.ts` plays the moving sky over it, and where that can't play, the
// picture stands alone. A shader can't share its numbers, so a change to an
// animal has to be made in both.

// In hundredths of the animal's half width. A body is ovals: the middle, then
// how wide and how tall. The eyes are left, right, height and size.
const ANIMALS = {
  bear: {
    body: [[0, 14, 50, 42], [-41, 52, 20, 20], [41, 52, 20, 20], [-60, -46, 46, 34], [60, -46, 46, 34], [0, -42, 62, 44]],
    eyes: [-17, 17, -13, 1],
    white: 'M-106 50A5 2.5 -84 0 1 -105 40M-105 40A9.4 4.7 -58 0 1 -95 24M-95 24A6.9 3.5 -30 0 1 -83 17M-83 17A5.9 2.9 -20 0 1 -72 13M-72 13A9.1 4.6 -9 0 1 -54 10M-54 10A6.5 3.3 -67 0 1 -49 -2M-49 -2A7 3.5 -94 0 1 -50 -16M-50 -16A8.5 4.2 -90 0 1 -50 -33M-50 -33A9.3 4.7 -126 0 1 -61 -48M-61 -48A7.6 3.8 -79 0 1 -58 -63M-58 -63A8.7 4.4 -31 0 1 -43 -72M-43 -72A8.4 4.2 17 0 1 -27 -67M-27 -67A8.8 4.4 47 0 1 -15 -54M-15 -54A6.6 3.3 -9 0 1 -2 -56M-2 -56A7 3.5 4 0 1 12 -55M12 -55A7.9 4 -35 0 1 25 -64M25 -64A8.1 4 -30 0 1 39 -72M39 -72A5.6 2.8 10 0 1 50 -70M50 -70A8.2 4.1 52 0 1 60 -57M60 -57A7.5 3.8 94 0 1 59 -42M59 -42A9.7 4.9 125 0 1 48 -26M48 -26A9.1 4.5 84 0 1 50 -8M50 -8A5.6 2.8 100 0 1 48 3M48 3A6.8 3.4 36 0 1 59 11M59 11A10.2 5.1 11 0 1 79 15M79 15A8.5 4.2 28 0 1 94 23M94 23A8.6 4.3 54 0 1 104 37M104 37A6.6 3.3 81 0 1 106 50M-88 -72A3.6 3.6 -16 0 1 -81 -74M-81 -74A4.1 4.1 -14 0 1 -73 -76M-73 -76A6.5 1.3 113 0 1 -78 -64M-78 -64A6.4 1.3 -141 0 1 -88 -72M87 -33A3 3 9 0 1 93 -32M93 -32A2.7 2.7 22 0 1 98 -30M98 -30A5 1 143 0 1 90 -24M90 -24A4.7 0.9 -108 0 1 87 -33M71 -76L80 -81M67 -80L74 -88',
    ink: 'M5 -5A5 4 -180 0 1 -5 -5',
    coral: 'M-33 -3L-30 -8M-30 -3L-27 -8M-26 -3L-23 -8M23 -3L26 -8M27 -3L30 -8M30 -3L33 -8M-50 -47L-44 -57M-45 -47L-39 -57M-40 -47L-34 -57M34 -47L40 -57M39 -47L45 -57M44 -47L50 -57',
  },
  rabbit: {
    body: [[0, 4, 47, 38], [-20, 62, 14, 38], [22, 62, 14, 38], [-60, -46, 46, 34], [60, -46, 46, 34], [0, -42, 62, 44]],
    eyes: [-17, 17, -3, 1],
    white: 'M-106 50A9.8 4.9 -75 0 1 -101 31M-101 31A9.9 5 -41 0 1 -86 18M-86 18A7 3.5 -21 0 1 -73 13M-73 13A6.6 3.3 -9 0 1 -60 11M-60 11A8.1 4.1 -43 0 1 -48 0M-48 0A7.1 3.5 -82 0 1 -46 -14M-46 -14A5.8 2.9 -59 0 1 -40 -24M-40 -24A6.4 3.2 -51 0 1 -32 -34M-32 -34A7.5 3.8 -94 0 1 -33 -49M-33 -49A6.5 3.3 -94 0 1 -34 -62M-34 -62A10 5 -84 0 1 -32 -82M-32 -82A8.1 4 -68 0 1 -26 -97M-26 -97A7.3 3.6 16 0 1 -12 -93M-12 -93A9.8 4.9 75 0 1 -7 -74M-7 -74A5.5 2.8 85 0 1 -6 -63M-6 -63A6.5 3.2 90 0 1 -6 -50M-6 -50A6 3 42 0 1 3 -42M3 -42A6 3 -66 0 1 8 -53M8 -53A7.5 3.8 -90 0 1 8 -68M8 -68A6.1 3 -81 0 1 10 -80M10 -80A9.8 4.9 -66 0 1 18 -98M18 -98A4.5 2.3 6 0 1 27 -97M27 -97A6.7 3.4 63 0 1 33 -85M33 -85A6.7 3.3 77 0 1 36 -72M36 -72A9 4.5 90 0 1 36 -54M36 -54A9.6 4.8 99 0 1 33 -35M33 -35A7.9 4 55 0 1 42 -22M42 -22A5.9 2.9 70 0 1 46 -11M46 -11A7.6 3.8 82 0 1 48 4M48 4A6.1 3.1 35 0 1 58 11M58 11A6.6 3.3 9 0 1 71 13M71 13A7.4 3.7 20 0 1 85 18M85 18A6.9 3.5 30 0 1 97 25M97 25A8.1 4 60 0 1 105 39M105 39A5.5 2.8 85 0 1 106 50M60 -66A3.6 3.6 16 0 1 67 -64M67 -64A3.2 3.2 18 0 1 73 -62M73 -62A5.7 1.1 142 0 1 64 -55M64 -55A5.9 1.2 -110 0 1 60 -66M-50 -89L-57 -97M-53 -85L-63 -89',
    ink: 'M0 4A3.5 2.8 -180 0 1 -7 4M7 4A3.5 2.8 -180 0 1 0 4',
    coral: 'M-32 7L-29 2M-29 7L-26 2M-25 7L-22 2M22 7L25 2M26 7L29 2M29 7L32 2M-23 -50L-16 -55M-23 -59L-16 -64M-23 -68L-16 -73M-23 -77L-16 -82M18 -50L26 -55M18 -59L26 -64M18 -68L26 -73M18 -77L26 -82',
  },
  cat: {
    body: [[0, 12, 53, 40], [-38, 50, 12, 27], [38, 50, 12, 27], [-60, -46, 46, 34], [60, -46, 46, 34], [0, -42, 62, 44]],
    eyes: [-17, 17, -13, 1],
    white: 'M-106 50A6 3 -85 0 1 -105 38M-105 38A10 5 -53 0 1 -93 22M-93 22A7.8 3.9 -27 0 1 -79 15M-79 15A9.7 4.9 -12 0 1 -60 11M-60 11A6.7 3.4 -48 0 1 -51 1M-51 1A8.6 4.3 -97 0 1 -53 -16M-53 -16A7.8 3.9 -75 0 1 -49 -31M-49 -31A8.1 4 -97 0 1 -51 -47M-51 -47A8.6 4.3 -83 0 1 -49 -64M-49 -64A9.2 4.6 -41 0 1 -35 -76M-35 -76A6.5 3.3 58 0 1 -28 -65M-28 -65A8.5 4.3 69 0 1 -22 -49M-22 -49A6.1 3 -9 0 1 -10 -51M-10 -51A8.5 4.3 -3 0 1 7 -52M7 -52A6.7 3.3 13 0 1 20 -49M20 -49A5.8 2.9 -59 0 1 26 -59M26 -59A7 3.5 -69 0 1 31 -72M31 -72A7.5 3.8 4 0 1 46 -71M46 -71A9.7 4.9 78 0 1 50 -52M50 -52A5.5 2.8 90 0 1 50 -41M50 -41A9.5 4.8 87 0 1 51 -22M51 -22A5.1 2.5 79 0 1 53 -12M53 -12A7.1 3.5 98 0 1 51 2M51 2A5 2.5 53 0 1 57 10M57 10A5.6 2.8 10 0 1 68 12M68 12A10.1 5.1 20 0 1 87 19M87 19A6.1 3.1 35 0 1 97 26M97 26A8.1 4 60 0 1 105 40M105 40A5 2.5 84 0 1 106 50M-85 -50A3.2 3.2 -18 0 1 -79 -52M-79 -52A3.6 3.6 -16 0 1 -72 -54M-72 -54A5.9 1.2 110 0 1 -76 -43M-76 -43A5.7 1.1 -142 0 1 -85 -50M71 -66L81 -70M68 -71L76 -79',
    ink: 'M0 -4A3.5 2.8 -180 0 1 -7 -4M7 -4A3.5 2.8 -180 0 1 0 -4M-40 -8L-52 -10M-40 -2L-52 -1M40 -8L52 -10M40 -2L52 -1',
    coral: 'M-31 -1L-28 -7M-28 -1L-24 -7M-24 -1L-21 -7M21 -1L24 -7M24 -1L28 -7M28 -1L31 -7',
  },
  small: {
    body: [[-10, 16, 46, 42], [-56, -6, 36, 30], [40, 2, 42, 34], [-76, -18, 22, 18], [74, -16, 26, 20], [0, -20, 60, 24]],
    eyes: [-25, 15, -4, 1.35],
    white: 'M-98 22A7.6 3.8 -79 0 1 -95 7M-95 7A7.8 3.9 -63 0 1 -88 -7M-88 -7A5.7 2.9 -52 0 1 -81 -16M-81 -16A9.8 4.9 -24 0 1 -63 -24M-63 -24A9.9 4.9 -45 0 1 -49 -38M-49 -38A9.6 4.8 -43 0 1 -35 -51M-35 -51A9.7 4.8 -21 0 1 -17 -58M-17 -58A10 5 6 0 1 3 -56M3 -56A9.4 4.7 25 0 1 20 -48M20 -48A6.4 3.2 39 0 1 30 -40M30 -40A4.7 2.4 18 0 1 39 -37M39 -37A6.6 3.3 9 0 1 52 -35M52 -35A5.4 2.7 22 0 1 62 -31M62 -31A4.7 2.4 32 0 1 70 -26M70 -26A8.6 4.3 54 0 1 80 -12M80 -12A6.1 3.1 55 0 1 87 -2M87 -2A8.8 4.4 47 0 1 99 11M99 11A5.5 2.8 90 0 1 99 22M90 -26L103 -31M86 -32L96 -42M-92 -51A5.7 5.7 -15 0 1 -81 -54M-81 -54A6 6 -5 0 1 -69 -55M-69 -55A9.6 1.9 118 0 1 -78 -38M-78 -38A9.6 1.9 -137 0 1 -92 -51',
    ink: 'M0 4A5 4 -180 0 1 -10 4',
    coral: 'M-41 6L-38 1M-38 6L-34 1M-34 6L-31 1M21 6L24 1M24 6L28 1M28 6L31 1',
  },
} as const

type Animal = keyof typeof ANIMALS

// Plain clouds, for the back of the sky.
const HEAP = [
  [-62, 4, 26, 20],
  [-24, -14, 36, 32],
  [22, -8, 34, 28],
  [62, 6, 28, 18],
  [0, 10, 70, 16],
] as const

type Ovals = readonly (readonly [x: number, y: number, wide: number, tall: number])[]

const round = (value: number) => Math.round(value * 10) / 10

/** The ovals in shadow, then smaller and brighter ones that move toward the sun. */
const heap = (ovals: Ovals, isUp: boolean) =>
  [
    ['#b4c8e6', 1, 0],
    ['#e3ecf8', 0.9, 4],
    ['#ffffff', 0.72, 9],
  ]
    .map(([color, grow, rise]) => {
      const drawn = ovals.map(([x, y, wide, tall]) => {
        const middle = (isUp ? -y : y) - Number(rise)

        return `<ellipse cx="${round(x + Number(rise) / 3)}" cy="${round(middle)}" rx="${round(wide * Number(grow))}" ry="${round(tall * Number(grow))}"/>`
      })

      return `<g fill="${color}">${drawn.join('')}</g>`
    })
    .join('')

const plain = (x: number, y: number, size: number, flat: number, opacity: number) =>
  `<g opacity="${opacity}" transform="translate(${x} ${y}) scale(${size} ${round(size * flat)})"><g filter="url(#torn)">${heap(HEAP, false)}</g></g>`

/** `size` is how much bigger than its own units it is drawn. */
const animal = (name: Animal, x: number, y: number, size: number, lean: number, line = 1.7) => {
  const { body, eyes, white, ink, coral } = ANIMALS[name]
  const [left, right, up, big] = eyes
  const eye = (at: number, side: number) =>
    `<ellipse cx="${at}" cy="${up}" rx="${3.6 * big}" ry="${4.6 * big}" fill="#1f2133"/><circle cx="${round(at + side * big)}" cy="${round(up - 1.8 * big)}" r="${1.2 * big}" fill="#ffffff"/>`

  return (
    `<g transform="translate(${x} ${y}) rotate(${lean}) scale(${size})"><g filter="url(#torn)">${heap(body, true)}</g>` +
    `<g fill="none" stroke-width="${line}" stroke-linecap="round"><path stroke="#ffffff" d="${white}"/><path stroke="#ff8580" d="${coral}"/><path stroke="#1f2133" stroke-width="${round(line * 1.25)}" d="${ink}"/></g>` +
    `${eye(left, 0.8)}${eye(right, -0.8)}</g>`
  )
}

const sky = (viewBox: string, clouds: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" preserveAspectRatio="xMidYMid slice">` +
  '<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#408ce8"/><stop offset=".5" stop-color="#7fb8f1"/><stop offset="1" stop-color="#bde0fa"/></linearGradient>' +
  '<filter id="torn" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="2.4" result="soft"/><feTurbulence type="fractalNoise" baseFrequency=".055" numOctaves="4" seed="4"/><feDisplacementMap in="soft" scale="17" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation=".5"/></filter></defs>' +
  `<rect width="1600" height="1000" fill="url(#sky)"/>${clouds}</svg>`

export const cloudScene = sky(
  '0 0 1600 1000',
  plain(150, 640, 2.6, 0.7, 0.75) +
    plain(560, 760, 2.2, 0.5, 0.7) +
    plain(1420, 860, 2.8, 0.6, 0.75) +
    plain(560, 190, 1.6, 0.7, 0.8) +
    animal('rabbit', 330, 360, 0.53, 4, 2) +
    animal('bear', 1280, 300, 0.56, -4, 2) +
    animal('cat', 1020, 740, 0.5, -4, 2) +
    animal('small', 780, 120, 0.4, 4, 2) +
    animal('small', 160, 800, 0.43, -4, 2),
)

export const cloudThumb = sky('0 0 1000 571', plain(860, 470, 2.6, 0.7, 0.85) + animal('bear', 480, 330, 3.3, -5, 2.6))
