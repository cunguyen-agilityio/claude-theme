// The scenes from nature as still pictures. The shader of the same name plays
// over each one, and where that can't play, the picture stands alone.
// Each is 1600 by 1000, and the theme bar shows a piece of it.

const round = (value: number) => Math.round(value * 10) / 10

const range = (count: number) => Array.from({ length: count }, (_, i) => i)

/** A repeatable random source, so a picture comes out the same every time. */
const random = (seed: number) => {
  let state = seed

  return (from = 0, to = 1) => {
    state = (state * 16807) % 2147483647

    return from + (state / 2147483647) * (to - from)
  }
}

type Stop = readonly [offset: number, color: string, opacity?: number]

const stops = (all: readonly Stop[]) =>
  all.map(([offset, color, opacity = 1]) => `<stop offset="${offset}" stop-color="${color}" stop-opacity="${opacity}"/>`).join('')

/** From top to bottom, or across with `x2`. */
const linear = (id: string, all: readonly Stop[], x2 = 0, y2 = 1) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops(all)}</linearGradient>`

const radial = (id: string, all: readonly Stop[], more = '') => `<radialGradient id="${id}" ${more}>${stops(all)}</radialGradient>`

const blur = (id: string, by: number) =>
  `<filter id="${id}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${by}"/></filter>`

/** Noise in one color. `gain` and `cut` say how much of it shows, and how hard its edges are. */
const grain = (id: string, across: number, down: number, [r, g, b]: readonly [number, number, number], gain: number, cut: number, seed = 3) =>
  `<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${across} ${down}" numOctaves="3" seed="${seed}"/><feColorMatrix values="0 0 0 0 ${r} 0 0 0 0 ${g} 0 0 0 0 ${b} ${gain} 0 0 0 ${cut}"/></filter>`

const all = (fill: string) => `<rect width="1600" height="1000" fill="${fill}"/>`

const veil = (filter: string) => `<rect width="1600" height="1000" filter="url(#${filter})"/>`

const at = (x: number, y: number, size: number, turn: number, inner: string, more = '') =>
  `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})"${more}>${inner}</g>`

/** Rays of light on the ground of clear water. */
const NET = 'M-60 180Q180 90 330 210T700 160T1080 250T1660 130M-40 470Q210 380 420 500T830 430T1240 540T1650 420M-60 780Q230 690 430 800T860 720T1290 830T1660 730M180 -40Q250 170 330 210T420 500T430 800T520 1040M620 -40Q640 90 700 160T830 430T860 720T930 1040M1130 -40Q1040 150 1080 250T1240 540T1290 830T1240 1040'

const net = (color: string, opacity: number) =>
  `<g fill="none" stroke="${color}" filter="url(#soft)"><path d="${NET}" stroke-width="16" opacity="${opacity * 0.5}"/><path d="${NET}" stroke-width="4" opacity="${opacity}"/></g>`

type Picture = { defs: string; body: string; crop: string }

// Koi Pond

const pond = (): Picture => {
  const body = 'M100 0C98-24 62-36 24-32C-20-27-50-12-74-5L-74 5C-50 12-20 27 24 32C62 36 98 24 100 0Z'
  const fish = (id: number, skin: string, marks: string, fin: string) =>
    `<clipPath id="fish${id}"><path d="${body}"/></clipPath><g id="koi${id}"><g fill="${fin}" opacity=".7"><path d="M-70 0C-92-8-112-26-134-34C-126-16-118-6-104 0C-118 8-124 20-128 36C-108 26-90 10-70 0Z"/><path d="M42-28C36-46 20-58 4-60C6-44 16-32 28-27Z"/><path d="M42 28C36 46 20 58 4 60C6 44 16 32 28 27Z"/></g>` +
    `<path d="${body}" fill="${skin}"/><g clip-path="url(#fish${id})">${marks}<path d="${body}" fill="url(#round)"/></g><circle cx="82" cy="-12" r="3" fill="#15151a"/><circle cx="82" cy="12" r="3" fill="#15151a"/></g>`
  const red = '<g fill="#e8501f"><ellipse cx="74" cy="-2" rx="22" ry="20"/><ellipse cx="14" cy="8" rx="26" ry="24"/><ellipse cx="-44" cy="-4" rx="16" ry="20"/></g>'
  const black = '<g fill="#1c1c22"><ellipse cx="42" cy="-16" rx="15" ry="9"/><ellipse cx="-14" cy="-8" rx="17" ry="7"/></g>'
  const leaf = `<g id="pad"><path d="M10 0L92-36A99 99 0 1 0 92 36Z" fill="url(#leaf)" stroke="#7a5a2c" stroke-width="2.5"/><path d="${range(13)
    .map(i => {
      const angle = 0.55 + (i * (Math.PI * 2 - 1.1)) / 12

      return `M0 0L${round(Math.cos(angle) * 88)} ${round(Math.sin(angle) * 88)}`
    })
    .join('')}" stroke="#a9cc72" stroke-width="1.6" opacity=".6"/></g>`
  const ring = (count: number, long: number, wide: number, turn: number, fill: string) =>
    range(count)
      .map(i => `<path transform="rotate(${turn + (i * 360) / count})" d="M0 0C${wide}-${long * 0.3} ${wide}-${long * 0.7} 0-${long}C-${wide}-${long * 0.7}-${wide}-${long * 0.3} 0 0Z" fill="${fill}" stroke="#d987a4" stroke-width=".7"/>`)
      .join('')
  const flower = `<g id="lily">${ring(8, 60, 21, 0, 'url(#petal)')}${ring(8, 46, 17, 22, 'url(#petal)')}${ring(8, 32, 13, 8, 'url(#petal)')}<circle r="10" fill="#f6c343"/></g>`
  const swims = [
    [1270, 400, 1.05, 200, 0],
    [330, 560, 1.15, -24, 2],
    [1000, 760, 0.85, 14, 1],
    [560, 240, 0.9, 160, 0],
    [1430, 700, 0.7, 250, 1],
  ] as const
  const pads = [
    [1408, 180, 0.98, 35],
    [1544, 320, 0.7, 150],
    [1248, 80, 0.6, 235],
    [1504, 860, 1.05, 110],
    [1344, 940, 0.62, 300],
    [128, 880, 1, 50],
    [272, 930, 0.66, 195],
    [80, 420, 0.78, 320],
    [224, 80, 0.7, 126],
  ] as const
  const pad = '<use href="#pad"/>'

  return {
    crop: '985 95 610 349',
    defs:
      linear('water', [[0, '#3f7f5f'], [0.5, '#256350'], [1, '#0f3c33']], 0.3) +
      radial('leaf', [[0, '#7fb04a'], [0.6, '#4f8a33'], [1, '#33691f']], 'gradientUnits="userSpaceOnUse" cx="-20" cy="-20" r="125"') +
      radial('petal', [[0, '#e87fa5'], [0.6, '#fbd3df'], [1, '#fff3f6']], 'gradientUnits="userSpaceOnUse" cx="0" cy="0" r="60"') +
      linear('round', [[0, '#1b2a26', 0.55], [0.35, '#ffffff', 0.12], [0.6, '#ffffff', 0], [1, '#1b2a26', 0.6]]) +
      grain('silt', 0.012, 0.016, [0.03, 0.14, 0.11], 2.2, -0.85) +
      blur('soft', 5) +
      blur('shade', 9) +
      fish(0, '#f8f1e6', red, '#e9e4d8') +
      fish(1, '#f09a2c', '<ellipse cx="20" cy="4" rx="40" ry="16" fill="#fbc65c" opacity=".7"/>', '#f7bd62') +
      fish(2, '#f8f1e6', red + black, '#e9e4d8') +
      leaf +
      flower,
    body:
      all('url(#water)') +
      veil('silt') +
      net('#a8f0c4', 0.16) +
      `<g filter="url(#shade)" opacity=".42" fill="#04211b">${swims.map(([x, y, size, turn]) => at(x + 32, y + 50, size, turn, `<path d="${body}"/>`)).join('')}${pads.map(([x, y, size]) => `<circle cx="${x + 30}" cy="${y + 46}" r="${round(96 * size)}"/>`).join('')}</g>` +
      swims.map(([x, y, size, turn, kind]) => at(x, y, size, turn, `<use href="#koi${kind}"/>`)).join('') +
      pads.map(([x, y, size, turn]) => at(x, y, size, turn, pad)).join('') +
      at(1385, 190, 1, 0, '<use href="#lily"/>') +
      at(1486, 880, 1.05, 20, '<use href="#lily"/>') +
      at(255, 938, 0.66, 40, '<use href="#lily"/>'),
  }
}

// Honu Lagoon

const lagoon = (): Picture => {
  const flower = (id: string, outer: string, throat: string) =>
    radial(`${id}-petal`, [[0, throat], [0.45, outer], [1, outer]], 'gradientUnits="userSpaceOnUse" cx="0" cy="0" r="100"') +
    `<g id="${id}">${range(5)
      .map(i => `<path transform="rotate(${i * 72})" d="M0 0C-34-22-58-62-46-84C-38-100-20-92-8-99C6-90 22-104 40-92C62-74 34-24 0 0Z" fill="url(#${id}-petal)" stroke="${throat}" stroke-opacity=".35" stroke-width="1.5"/>`)
      .join('')}<path d="M0 0Q26-12 56-26" stroke="#ffd24d" stroke-width="7" stroke-linecap="round" fill="none"/></g>`
  const shell = 'M66 0C64 34 24 52-10 48C-42 44-62 20-66 0C-62-20-42-44-10-48C24-52 64-34 66 0Z'
  const skin = 'M60-26C70-58 60-92 40-116C28-92 26-60 32-36ZM60 26C70 58 60 92 40 116C28 92 26 60 32 36ZM-44-30C-60-36-76-50-84-64C-66-62-46-50-36-38ZM-44 30C-60 36-76 50-84 64C-66 62-46 50-36 38ZM58-10C68-14 78-13 88-11C104-8 104 8 88 11C78 13 68 14 58 10Z'
  const plates = 'M58 0L46-13L30-13L20 0L30 13L46 13ZM20 0L10-14L-8-14L-18 0L-8 14L10 14ZM-18 0L-26-12L-40-12L-48 0L-40 12L-26 12ZM30-13L24-40M10-14L2-46M-8-14L-20-44M-26-12L-42-33M30 13L24 40M10 14L2 46M-8 14L-20 44M-26 12L-42 33M-48 0L-64 0'
  const turtle =
    `<g id="turtle"><path d="${skin}" fill="#4c6b4a" stroke="#a9b680" stroke-width="2"/><path d="${skin}" filter="url(#scales)" opacity=".6"/><circle cx="90" cy="-8" r="2.4" fill="#0c1010"/><circle cx="90" cy="8" r="2.4" fill="#0c1010"/>` +
    `<path d="${shell}" fill="url(#shell)" stroke="#d9b473" stroke-width="3"/><path d="${plates}" fill="none" stroke="#e3bf7c" stroke-width="2.2" stroke-linejoin="round"/><path d="${shell}" fill="url(#dome)"/></g>`
  const strand = (x: number, y: number, turn: number, seed: number) => {
    const next = random(seed)
    const blades = range(22)
      .map(i => {
        const place = i * 17
        const side = i % 2 ? 1 : -1
        const long = next(26, 46) * side
        const lift = round(Math.sin(i / 3) * 14)

        return `M${place} ${lift}q9 ${round(long * 0.5)} -8 ${round(long)}q-9 ${round(-long * 0.55)} 8 ${round(-long)}`
      })
      .join('')
    const stem = range(22)
      .map(i => `${i ? 'L' : 'M'}${i * 17} ${round(Math.sin(i / 3) * 14)}`)
      .join('')

    return at(x, y, 1, turn, `<path d="${blades}" fill="#a8842c"/><path d="${stem}" fill="none" stroke="#86671f" stroke-width="3"/>`)
  }
  const flowers = [
    [1488, 830, 1, 20, 'red'],
    [56, 100, 0.66, 110, 'red'],
    [1328, 940, 0.6, 150, 'coral'],
    [272, 900, 0.85, 50, 'white'],
    [1544, 100, 0.62, 250, 'red'],
  ] as const

  return {
    crop: '1010 60 560 320',
    defs:
      linear('water', [[0, '#8ff0dc'], [0.4, '#2bc0c8'], [1, '#0a62a0']], 0.35) +
      radial('shell', [[0, '#c08a3c'], [0.7, '#8a5a24'], [1, '#5b3a18']]) +
      radial('dome', [[0, '#fff6dc', 0.4], [0.5, '#fff6dc', 0], [1, '#20140a', 0.5]], 'cx=".62" cy=".36" r=".72"') +
      '<filter id="scales" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="4" result="noise"/><feColorMatrix in="noise" values="0 0 0 0 .14 0 0 0 0 .24 0 0 0 0 .16 9 0 0 0 -4.4"/><feComposite in2="SourceAlpha" operator="in"/></filter>' +
      grain('reef', 0.007, 0.009, [0.12, 0.42, 0.42], 5, -2.7, 8) +
      blur('soft', 6) +
      blur('shade', 11) +
      flower('red', '#e8213a', '#6d0414') +
      flower('coral', '#ff9470', '#cf2f3a') +
      flower('white', '#fff6ea', '#f0bb52') +
      turtle,
    body:
      all('url(#water)') +
      `<g opacity=".55">${veil('reef')}</g>` +
      net('#eafff8', 0.24) +
      `<g filter="url(#shade)" opacity=".36" fill="#033a4a">${at(1322, 300, 1.35, 186, `<path d="${skin}${shell}"/>`)}${at(312, 250, 0.85, -28, `<path d="${skin}${shell}"/>`)}${flowers.map(([x, y, size]) => `<circle cx="${x + 34}" cy="${y + 50}" r="${round(82 * size)}"/>`).join('')}</g>` +
      at(1270, 218, 1.35, 186, '<use href="#turtle"/>') +
      at(262, 170, 0.85, -28, '<use href="#turtle"/>') +
      strand(1620, 740, 208, 5) +
      strand(-20, 780, -22, 9) +
      flowers.map(([x, y, size, turn, kind]) => at(x, y, size, turn, `<use href="#${kind}"/>`)).join(''),
  }
}

// Jellyfish

const deep = (): Picture => {
  const next = random(17)
  const jelly = (id: string, color: string, pale: string) => {
    const threads = range(7)
      .map(i => {
        const x = -78 + i * 26
        const long = next(190, 300)
        const bend = next(-26, 26)

        return `M${x} 8C${round(x + bend)} ${round(long * 0.3)} ${round(x - bend)} ${round(long * 0.65)} ${round(x * 0.8 + bend)} ${round(long)}`
      })
      .join('')
    const arms = [-22, 0, 22]
      .map(x => `M${x - 9} 6C${x - 24} 40 ${x + 6} 66 ${x - 10} 104C${x - 16} 126 ${x - 2} 146 ${x} 172C${x + 8} 146 ${x + 4} 124 ${x + 8} 104C${x + 22} 66 ${x - 4} 40 ${x + 10} 6Z`)
      .join('')

    return (
      radial(`${id}-glow`, [[0, color, 0.34], [1, color, 0]]) +
      radial(`${id}-bell`, [[0, color, 0.28], [0.62, color, 0.42], [0.9, pale, 0.75], [1, pale, 0.95]], 'gradientUnits="userSpaceOnUse" cx="0" cy="8" r="98"') +
      `<g id="${id}"><circle r="250" fill="url(#${id}-glow)"/><path d="${threads}" fill="none" stroke="${color}" stroke-width="1.8" opacity=".75"/><path d="${arms}" fill="${color}" opacity=".5"/>` +
      `<path d="M-92 10C-98-60-52-90 0-90C52-90 98-60 92 10Q76 20 61 10Q46 22 31 11Q15 22 0 11Q-15 22-31 11Q-46 22-61 10Q-76 20-92 10Z" fill="url(#${id}-bell)"/>` +
      `<path d="M0-84Q-52-60-64 4M0-84Q-24-50-30 6M0-84V6M0-84Q24-50 30 6M0-84Q52-60 64 4" fill="none" stroke="${pale}" stroke-width="3" opacity=".32"/><path d="M-90 9Q-76 20-61 10Q-46 22-31 11Q-15 22 0 11Q15 22 31 11Q46 22 61 10Q76 20 90 9" fill="none" stroke="${pale}" stroke-width="3" opacity=".85"/>` +
      `<ellipse cx="-36" cy="-58" rx="20" ry="10" transform="rotate(-32 -36 -58)" fill="#ffffff" opacity=".45" filter="url(#dim)"/></g>`
    )
  }
  const specks = range(130)
    .map(() => `<circle cx="${round(next(0, 1600))}" cy="${round(next(0, 1000))}" r="${round(next(0.8, 3.2))}" opacity="${round(next(0.1, 0.5))}"/>`)
    .join('')
  const beams = [
    [330, -210, 90],
    [610, -130, 60],
    [790, -40, 80],
    [1080, 90, 70],
    [1330, 230, 110],
  ]
    .map(([x = 0, lean = 0, wide = 0]) => `<path d="M${x} -20H${x + wide}L${x + wide * 2.4 + lean * 1.7} 720H${x + lean * 1.7 - wide}Z"/>`)
    .join('')

  return {
    crop: '1000 10 600 343',
    defs:
      linear('water', [[0, '#12587f'], [0.45, '#08305a'], [1, '#040f28']]) +
      linear('beam', [[0, '#7fd4ea', 0.3], [1, '#7fd4ea', 0]]) +
      blur('soft', 16) +
      blur('dim', 3) +
      jelly('peach', '#ff9a6a', '#ffe0cc') +
      jelly('pink', '#ff7cc8', '#ffd9ef') +
      jelly('lilac', '#ae90ff', '#e4d9ff') +
      jelly('blue', '#66bdff', '#d6efff'),
    body:
      all('url(#water)') +
      `<g fill="url(#beam)" filter="url(#soft)">${beams}</g><g fill="#a5dcf5">${specks}</g>` +
      at(1296, 150, 1.2, 6, '<use href="#peach"/>') +
      at(240, 470, 1.4, -5, '<use href="#pink"/>') +
      at(512, 200, 0.8, 7, '<use href="#lilac"/>') +
      at(1480, 660, 0.9, -8, '<use href="#blue"/>') +
      at(1060, 740, 0.62, 6, '<use href="#lilac"/>'),
  }
}

// Paper Boats

const lake = (): Picture => {
  const boat =
    '<g id="boat"><path d="M-100-58L-52 0H52L100-58L0-37Z" fill="#a9b8bf"/><path d="M0-95L-52-27L0-5Z" fill="url(#sun)"/><path d="M0-95L52-27L0-5Z" fill="url(#dark)"/>' +
    '<path d="M-100-56L0-27V2H-52Z" fill="url(#near)"/><path d="M100-56L0-27V2H52Z" fill="#dde5e8"/><path d="M-100-56L-52 2H-28L-52-42Z" fill="#fdfbf6"/><path d="M100-56L52 2H28L52-42Z" fill="#c4d0d6"/><path d="M-100-56L0-27L100-56" fill="none" stroke="#ffffff" stroke-width="1.6"/></g>'
  const places = [
    [290, 200, 0.5, -2],
    [1500, 300, 0.62, 3],
    [120, 455, 0.85, 3],
    [1240, 600, 1.08, -3],
    [440, 830, 1.32, 2],
  ] as const
  const leaves = [
    [310, 620, 0.9, 12],
    [1200, 340, 0.55, 130],
    [110, 700, 0.75, 220],
    [1540, 840, 1.1, 70],
    [480, 140, 0.42, 170],
    [1250, 920, 1.15, 300],
    [860, 480, 0.6, 30],
  ] as const

  return {
    crop: '930 390 640 366',
    defs:
      linear('water', [[0, '#9fcfca'], [0.35, '#5fa5a8'], [1, '#175a66']]) +
      linear('sun', [[0, '#ffffff'], [1, '#e6e6e0']]) +
      linear('dark', [[0, '#c6d1d7'], [1, '#93a3ac']]) +
      linear('near', [[0, '#f6f7f5'], [1, '#d5dee1']]) +
      grain('waves', 0.004, 0.045, [0.05, 0.3, 0.35], 3.4, -1.5) +
      grain('sheen', 0.005, 0.06, [0.8, 0.97, 0.95], 4.4, -2.5, 11) +
      '<filter id="broken" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".008 .09" numOctaves="2" seed="2"/><feDisplacementMap in="SourceGraphic" scale="26" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation="1.2"/></filter>' +
      blur('soft', 5) +
      boat +
      '<g id="leaf"><path d="M-34 0C-16-17 14-15 36 0C14 13-16 14-34 0Z" fill="#e0702a"/><path d="M-34 0C-16 14 14 13 36 0Z" fill="#b9501c"/><path d="M-42 0H34M-14 0L-4-9M2 0L12-8M-14 0L-4 9M2 0L12 7" stroke="#7d3310" stroke-width="1.6" fill="none"/></g>',
    body:
      all('url(#water)') +
      `<g opacity=".6">${veil('waves')}</g><g opacity=".5">${veil('sheen')}</g>` +
      places
        .map(
          ([x, y, size, lean]) =>
            `<g opacity=".4" filter="url(#broken)"><use href="#boat" transform="translate(${x} ${y + 3 * size}) rotate(${-lean}) scale(${size} ${round(-size * 100) / 100})"/></g>` +
            `<ellipse cx="${x}" cy="${y + 2}" rx="${round(62 * size)}" ry="${round(7 * size)}" fill="#08343c" opacity=".55" filter="url(#soft)"/>` +
            at(x, y, size, lean, '<use href="#boat"/>'),
        )
        .join('') +
      leaves.map(([x, y, size, turn]) => `<g transform="translate(${x} ${y}) scale(${size} ${round(size * 5) / 10})"><g transform="rotate(${turn})"><use href="#leaf"/></g></g>`).join(''),
  }
}

// Fireflies

const meadow = (): Picture => {
  const next = random(27)
  const row = (count: number, tall: number, wide: number, color: string) =>
    `<path fill="${color}" d="${range(count)
      .map(i => {
        const x = (i + next()) * (1640 / count) - 20
        const up = tall * (0.45 + next() * next() * 1.1)
        const lean = next(-0.28, 0.34) * up
        const half = wide * next(0.6, 1.2)

        return `M${round(x - half)} 1010Q${round(x + lean * 0.1)} ${round(1010 - up * 0.6)} ${round(x + lean)} ${round(1010 - up)}Q${round(x + lean * 0.2 + half)} ${round(1010 - up * 0.55)} ${round(x + half)} 1010Z`
      })
      .join('')}"/>`
  const ridge = (y: number, rise: number, color: string) => {
    let height = 0
    const line = range(41)
      .map(i => {
        height = height * 0.8 + next(-0.5, 0.5) * rise

        return `L${i * 40} ${round(y + height + Math.sin(i / 5 + y) * rise)}`
      })
      .join('')

    return `<path fill="${color}" d="M0 1000${line}L1600 1000Z"/>`
  }
  const flies = [
    [70, 540, 0.8],
    [320, 512, 1.5],
    [560, 300, 0.7],
    [980, 420, 0.7],
    [1136, 338, 1],
    [1286, 310, 1.5],
    [1418, 280, 1.9],
    [1400, 368, 0.9],
    [1178, 558, 0.6],
    [1134, 800, 1],
    [210, 790, 0.8],
    [430, 680, 0.6],
    [1540, 610, 1.1],
    [760, 700, 0.6],
  ]
    .map(([x = 0, y = 0, size = 1]) => at(x, y, size, 0, '<use href="#fly"/>'))
    .join('')
  const stars = range(90)
    .map(() => `<circle cx="${round(next(0, 1600))}" cy="${round(next(0, 430))}" r="${round(next(0.5, 1.5))}" opacity="${round(next(0.2, 0.8))}"/>`)
    .join('')

  return {
    crop: '836 560 760 434',
    defs:
      linear('night', [[0, '#040b14'], [0.45, '#0b211f'], [0.72, '#173a34'], [1, '#0a1f1a']]) +
      linear('mist', [[0, '#3a6a5c', 0], [0.5, '#3a6a5c', 0.42], [1, '#3a6a5c', 0]]) +
      radial('light', [[0, '#e6f26a', 0.6], [0.25, '#cfe552', 0.24], [1, '#cfe552', 0]]) +
      blur('dim', 1.6) +
      '<g id="fly"><circle r="78" fill="url(#light)"/><circle r="6.5" fill="#f6ffb0" filter="url(#dim)"/></g>',
    body:
      all('url(#night)') +
      `<g fill="#dff2ec">${stars}</g>` +
      ridge(590, 46, '#112c29') +
      ridge(690, 40, '#0a1e1c') +
      '<rect y="600" width="1600" height="260" fill="url(#mist)"/>' +
      row(210, 330, 3.6, '#16382b') +
      row(170, 300, 4.8, '#1c4a30') +
      flies +
      row(120, 270, 6.4, '#0d2a1c'),
  }
}

const night = (): Picture => {
  const next = random(83)
  // A bank of heaped clouds, lit from above. Each heap is a ball, and a filter
  // frays them all.
  const bank = (top: number, big: number, id: string) => {
    const heaps = range(34)
      .map(i => {
        const x = (i / 33) * 1700 - 50 + next(-20, 20)
        const size = big * next(0.55, 1.15)
        const y = top + Math.sin(i * 0.55 + top) * big * 0.5 + next(-0.3, 0.4) * big + size

        return `<circle cx="${round(x)}" cy="${round(y)}" r="${round(size)}"/>`
      })
      .join('')

    return `<g filter="url(#fray)" fill="url(#${id})">${heaps}<rect x="-60" y="${top + big * 1.5}" width="1720" height="700" fill="url(#under)"/></g>`
  }
  const stars = range(170)
    .map(() => {
      const near = next()

      return `<circle cx="${round(next(0, 1600))}" cy="${round(next(0, 640))}" r="${round(0.5 + near * near * 1.2)}" opacity="${round(next(0.2, 0.9))}"/>`
    })
    .join('')
  const lit = 'M0 -74A74 74 0 0 0 0 74A22 74 0 0 1 0 -74Z'

  return {
    crop: '700 130 900 514',
    defs:
      linear('sky', [[0, '#050818'], [0.35, '#0e1540'], [0.62, '#222c62'], [1, '#262e66']]) +
      radial('halo', [[0, '#e4e8ff', 0.5], [0.16, '#c3ccff', 0.26], [0.5, '#8e9cec', 0.09], [1, '#8e9cec', 0]]) +
      // From the upper right, where the moon is.
      radial('far', [[0, '#8289c4'], [0.45, '#4a5391'], [1, '#2c3468']], 'cx=".62" cy=".08" r=".95"') +
      radial('close', [[0, '#6e76b2'], [0.4, '#3b447e'], [1, '#1f2553']], 'cx=".62" cy=".06" r=".9"') +
      linear('under', [[0, '#2f3770', 0], [0.3, '#282f64'], [1, '#141a40']]) +
      '<filter id="fray" x="-5%" y="-20%" width="110%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".014 .02" numOctaves="4" seed="8"/><feDisplacementMap in="SourceGraphic" scale="62" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation="3.5"/></filter>' +
      grain('streaks', 0.0016, 0.011, [0.52, 0.58, 0.86], 1.7, -0.86, 21) +
      linear('high', [[0, '#fff'], [0.45, '#fff'], [0.62, '#000']]) +
      '<mask id="above"><rect width="1600" height="1000" fill="url(#high)"/></mask>' +
      grain('seas', 0.03, 0.03, [0.42, 0.38, 0.36], 2.6, -1.25, 5) +
      `<clipPath id="lit"><path d="${lit}"/></clipPath>` +
      blur('soft', 1.1),
    body:
      all('url(#sky)') +
      `<g fill="#e6ecff">${stars}</g>` +
      '<circle cx="1215" cy="238" r="430" fill="url(#halo)"/>' +
      at(1232, 230, 1, -20, `<circle r="74" fill="#1b2148"/><path d="${lit}" fill="#fff6e0" filter="url(#soft)"/><g clip-path="url(#lit)"><rect x="-80" y="-80" width="160" height="160" filter="url(#seas)" opacity=".75"/></g>`) +
      `<g mask="url(#above)" opacity=".55">${veil('streaks')}</g>` +
      bank(610, 78, 'far') +
      bank(735, 96, 'close') +
      bank(865, 112, 'close'),
  }
}

const PICTURES = {
  'honu-lagoon': lagoon,
  'koi-pond': pond,
  jellyfish: deep,
  'paper-boats': lake,
  fireflies: meadow,
  moonlit: night,
}

export type Living = keyof typeof PICTURES

const drawn = (id: Living, isThumb: boolean) => {
  const { defs, body, crop } = PICTURES[id]()

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${isThumb ? crop : '0 0 1600 1000'}" preserveAspectRatio="xMidYMid slice"><defs>${defs}</defs>${body}</svg>`
}

/** The whole picture, sized for the window. */
export const still = (id: Living): string => drawn(id, false)

/** A piece of it for the theme bar. */
export const thumb = (id: Living): string => drawn(id, true)
