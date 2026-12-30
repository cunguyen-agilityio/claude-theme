// A lawn at night by the light of a lantern, drawn with CSS animation: the
// clouds drift, the stars twinkle and fireflies wander. The pets are not on it:
// they play over the theme bar. Only its small picture shows two of them.
//
// The moving parts are of the classes `turn` and `twinkle`, which wait while the
// next theme covers the scene. Each has a delay of its own, from which it goes
// on when the picture is drawn again.

const round = (value: number) => Math.round(value * 10) / 10

/** A repeatable random source, so the picture comes out the same every time. */
const random = (seed: number) => {
  let state = seed

  return (from: number, to: number) => {
    state = (state * 16807) % 2147483647

    return from + (state / 2147483647) * (to - from)
  }
}

const many = (count: number, draw: (index: number) => string) => Array.from({ length: count }, (_, i) => draw(i)).join('')

const linear = (id: string, ...colors: readonly string[]) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${colors.map((color, i) => `<stop offset="${round(i / (colors.length - 1) * 10) / 10}" stop-color="${color}"/>`).join('')}</linearGradient>`

/** Lit from the upper left. */
const ball = (id: string, light: string, middle: string, dark: string) =>
  `<radialGradient id="${id}" cx=".38" cy=".28" r=".8"><stop offset="0" stop-color="${light}"/><stop offset=".55" stop-color="${middle}"/><stop offset="1" stop-color="${dark}"/></radialGradient>`

const glow = (id: string, color: string, opacity: number) =>
  `<radialGradient id="${id}"><stop offset="0" stop-color="${color}" stop-opacity="${opacity}"/><stop offset=".4" stop-color="${color}" stop-opacity="${round(opacity * 3) / 10}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`

const DEFS =
  linear('sky', '#0c1433', '#1a2850', '#33447a') +
  linear('far', '#263b5c', '#22364f') +
  linear('hill', '#1e3a48', '#1b3540') +
  linear('lawn', '#21463f', '#1a3a35', '#122925') +
  ball('gold', '#ffe0a6', '#f3b765', '#d98f42') +
  ball('ear', '#d99a55', '#bd7838', '#9b5c28') +
  ball('gray', '#c9ccd8', '#a3a8b9', '#7c8196') +
  ball('milk', '#ffffff', '#fdf6ea', '#e9dcc8') +
  ball('red', '#ff9d92', '#ee5f57', '#c23f40') +
  ball('moon', '#fffdf0', '#fbf0cf', '#e3d3a4') +
  glow('halo', '#cfdcff', 0.4) +
  glow('warm', '#ffc46b', 0.6) +
  glow('spark', '#f2ff9c', 0.95) +
  '<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="14"/></filter>' +
  '<filter id="shade" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="9"/></filter>'

const MOTION =
  '.turn,.twinkle{transform-box:view-box;animation-iteration-count:infinite;animation-timing-function:ease-in-out}' +
  '.drift{animation-name:drift;animation-timing-function:linear}@keyframes drift{from{transform:translateX(-500px)}to{transform:translateX(2300px)}}' +
  '.flit{animation:flit 23s infinite linear}@keyframes flit{0%{transform:translate(0,0)}20%{transform:translate(-150px,-90px)}40%{transform:translate(-330px,-20px)}60%{transform:translate(-420px,-150px)}80%{transform:translate(-190px,-190px)}100%{transform:translate(0,0)}}' +
  '.blink{animation:blink 2.6s infinite alternate ease-in-out}@keyframes blink{from{opacity:1}to{opacity:.15}}' +
  '@media (prefers-reduced-motion:reduce){.turn,.twinkle{animation:none}}'

const moving = (kind: string, name: string, delay: number, inner: string, more = '') =>
  `<g class="${kind} ${name}" style="animation-delay:-${delay}s;${more}">${inner}</g>`

const cloud = (y: number, size: number, seconds: number, delay: number) =>
  moving(
    'turn',
    'drift',
    delay,
    `<g transform="translate(0 ${y}) scale(${size})" fill="#6d7fb4"><g opacity=".45" filter="url(#soft)"><ellipse cx="0" cy="20" rx="190" ry="38"/><circle cx="-70" cy="-8" r="58"/><circle cx="20" cy="-34" r="78"/><circle cx="100" cy="0" r="50"/></g></g>`,
    `animation-duration:${seconds}s`,
  )

const eye = (x: number, y: number, iris: string, slit: number) =>
  `<g transform="translate(${x} ${y})"><ellipse rx="15" ry="17" fill="${iris}"/><ellipse rx="${slit}" ry="14" fill="#241a1c"/><circle cx="5" cy="-6" r="4.6" fill="#fff"/><circle cx="-5" cy="6" r="2.2" fill="#fff" opacity=".8"/></g>`

const shadow = (wide: number) => `<ellipse cy="6" rx="${wide}" ry="20" fill="#04100e" opacity=".6" filter="url(#shade)"/>`

/** Short strokes along the edge of a coat. */
const fur = (color: string, d: string) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round" opacity=".55"/>`

// Both sit with their paws at 0, facing us.
const puppy =
  shadow(150) +
  `<g transform="translate(86 -46)"><path d="M0 8C40 6 78-22 84-66C88-90 62-92 54-72C44-44 22-26-6-20Z" fill="url(#gold)"/><path d="M84-66C88-90 62-92 54-72C60-62 74-58 84-66Z" fill="#fff4de"/></g>` +
  '<path d="M-92-6C-118-80-84-176 0-180C84-176 118-80 92-6C60 8-60 8-92-6Z" fill="url(#gold)"/>' +
  '<path d="M-44-8C-60-80-44-150 0-152C44-150 60-80 44-8Z" fill="url(#milk)"/>' +
  '<ellipse cx="-78" cy="-10" rx="42" ry="20" fill="url(#gold)"/><ellipse cx="78" cy="-10" rx="42" ry="20" fill="url(#gold)"/>' +
  '<path d="M-52-92C-56-50-54-24-50-8L-10-8C-8-40-10-70-14-96Z" fill="#f7c57d"/><path d="M52-92C56-50 54-24 50-8L10-8C8-40 10-70 14-96Z" fill="#f0b566"/>' +
  '<ellipse cx="-31" cy="-6" rx="27" ry="15" fill="url(#milk)"/><ellipse cx="31" cy="-6" rx="27" ry="15" fill="url(#milk)"/>' +
  '<path d="M-39-10v9M-25-11v10M25-11v10M39-10v9" stroke="#cdb795" stroke-width="3" stroke-linecap="round"/>' +
  fur('#ffe9c2', 'M-88-70l-8 10M-92-46l-8 9M-18-130l-4 12M6-126l0 12M22-132l5 11') +
  '<path d="M-62-168C-30-146 30-146 62-168L58-150C28-130-28-130-58-150Z" fill="#4f9fd6"/><circle cy="-134" r="13" fill="#ffd560" stroke="#e0a92e" stroke-width="3"/>' +
  '<path d="M-96-244C-104-316-50-342 0-342C50-342 104-316 96-244C94-184 50-158 0-158C-50-158-94-184-96-244Z" fill="url(#gold)"/>' +
  '<path d="M-13-340C-16-300-20-268-34-246C-70-226-66-168 0-166C66-168 70-226 34-246C20-268 16-300 13-340Z" fill="url(#milk)"/>' +
  '<path d="M-70-326C-116-330-138-280-130-226C-126-196-98-192-90-222C-84-252-80-288-58-314Z" fill="url(#ear)"/><path d="M70-326C116-330 138-280 130-226C126-196 98-192 90-222C84-252 80-288 58-314Z" fill="url(#ear)"/>' +
  eye(-45, -252, '#5a3524', 11) +
  eye(45, -252, '#5a3524', 11) +
  '<path d="M-58-282q12-8 24-2M58-282q-12-8-24-2" fill="none" stroke="#b9762f" stroke-width="5" stroke-linecap="round"/>' +
  '<path d="M-15-186C-14-160-8-152 0-152C8-152 14-160 15-186Z" fill="#ef7f88"/><path d="M0-182v18" stroke="#d3606c" stroke-width="3"/>' +
  '<path d="M0-206v14M0-192C-6-178-26-178-32-190M0-192C6-178 26-178 32-190" fill="none" stroke="#4a2f28" stroke-width="5" stroke-linecap="round"/>' +
  '<path d="M-20-222C-20-234 20-234 20-222C20-210 8-203 0-203C-8-203-20-210-20-222Z" fill="#2e2024"/><ellipse cx="-6" cy="-224" rx="6" ry="3" fill="#fff" opacity=".6"/>' +
  '<ellipse cx="-66" cy="-208" rx="15" ry="9" fill="#ff9c8a" opacity=".45"/><ellipse cx="66" cy="-208" rx="15" ry="9" fill="#ff9c8a" opacity=".45"/>'

const cat =
  shadow(120) +
  `<g transform="translate(-66 -26)"><path d="M4 14C-52 18-98-14-92-72C-88-112-56-118-52-92C-50-74-66-70-64-52C-62-30-34-22 6-22Z" fill="url(#gray)"/><path d="M-92-72C-88-112-56-118-52-92C-60-84-80-78-92-72Z" fill="#7f8499"/></g>` +
  '<path d="M-72-4C-94-66-66-146 0-150C66-146 94-66 72-4C48 8-48 8-72-4Z" fill="url(#gray)"/>' +
  '<path d="M-30-6C-44-66-32-124 0-126C32-124 44-66 30-6Z" fill="url(#milk)"/>' +
  '<path d="M-80-70q16 4 26-2M-82-48q16 6 28 0M80-70q-16 4-26-2M82-48q-16 6-28 0" fill="none" stroke="#777c92" stroke-width="7" stroke-linecap="round"/>' +
  '<ellipse cx="-60" cy="-8" rx="32" ry="16" fill="url(#gray)"/><ellipse cx="60" cy="-8" rx="32" ry="16" fill="url(#gray)"/>' +
  '<ellipse cx="-20" cy="-6" rx="20" ry="13" fill="url(#milk)"/><ellipse cx="20" cy="-6" rx="20" ry="13" fill="url(#milk)"/><path d="M-26-9v8M-15-9v8M15-9v8M26-9v8" stroke="#cbbfae" stroke-width="2.6" stroke-linecap="round"/>' +
  '<path d="M-50-140C-24-122 24-122 50-140L46-124C22-108-22-108-46-124Z" fill="#ee6f8f"/><circle cy="-109" r="11" fill="#ffd560" stroke="#e0a92e" stroke-width="3"/><path d="M-5-107h10" stroke="#b98419" stroke-width="2.5"/>' +
  '<path d="M-80-232L-78-318C-58-312-34-296-22-280ZM80-232L78-318C58-312 34-296 22-280Z" fill="url(#gray)" stroke="#a3a8b9" stroke-width="6" stroke-linejoin="round"/><path d="M-68-250L-67-298C-54-292-42-284-34-274ZM68-250L67-298C54-292 42-284 34-274Z" fill="#f6b3b6"/>' +
  '<path d="M-90-204C-92-262-46-288 0-288C46-288 92-262 90-204C88-154 46-130 0-130C-46-130-88-154-90-204Z" fill="url(#gray)"/>' +
  '<path d="M0-286v30M-20-283l4 24M20-283l-4 24M-88-214l20 3M-86-194l19-1M88-214l-20 3M86-194l-19-1" stroke="#777c92" stroke-width="7" stroke-linecap="round"/>' +
  '<path d="M0-196C-14-200-50-186-46-160C-42-140-20-134 0-134C20-134 42-140 46-160C50-186 14-200 0-196Z" fill="url(#milk)"/>' +
  eye(-39, -212, '#bfd865', 6.5) +
  eye(39, -212, '#bfd865', 6.5) +
  '<path d="M-9-182C-9-188 9-188 9-182C9-176 3-172 0-172C-3-172-9-176-9-182Z" fill="#ef8b94"/><path d="M0-172v7M0-165C-4-155-18-155-22-163M0-165C4-155 18-155 22-163" fill="none" stroke="#584a50" stroke-width="4" stroke-linecap="round"/>' +
  '<path d="M-50-172l-50-9M-50-163l-52 3M50-172l50-9M50-163l52 3" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity=".9"/>' +
  '<ellipse cx="-58" cy="-176" rx="13" ry="8" fill="#ff9c9c" opacity=".4"/><ellipse cx="58" cy="-176" rx="13" ry="8" fill="#ff9c9c" opacity=".4"/>'

const toy =
  shadow(46) +
  '<circle cy="-34" r="38" fill="url(#red)"/><path d="M-36-46C-14-30 14-30 36-46M-33-16C-12-32 12-32 33-16" fill="none" stroke="#fff3e2" stroke-width="7" opacity=".9"/><ellipse cx="-14" cy="-54" rx="9" ry="6" fill="#fff" opacity=".6"/>'

const at = (x: number, y: number, size: number, inner: string) => `<g transform="translate(${x} ${y}) scale(${size})">${inner}</g>`

const firefly = (x: number, y: number, size: number, delay: number) =>
  at(
    x,
    y,
    size,
    moving('turn', 'flit', delay, moving('twinkle', 'blink', round((delay * 0.7) % 5), '<circle r="30" fill="url(#spark)"/><circle r="4.5" fill="#fbffd8"/>')),
  )

const lantern =
  shadow(44) +
  '<circle cy="-52" r="210" fill="url(#warm)"/>' +
  '<path d="M-24-96C-24-142 24-142 24-96" fill="none" stroke="#3a3340" stroke-width="6"/><path d="M-30-88L-18-106H18L30-88Z" fill="#4a4150"/>' +
  '<rect x="-25" y="-88" width="50" height="74" rx="6" fill="#ffd98a"/><path d="M0-30C-13-40-8-54 0-70C8-54 13-40 0-30Z" fill="#fff8dc"/><path d="M-8-88v74M8-88v74" stroke="#4a4150" stroke-width="3" opacity=".5"/>' +
  '<rect x="-25" y="-88" width="50" height="74" rx="6" fill="none" stroke="#4a4150" stroke-width="5"/><rect x="-32" y="-16" width="64" height="16" rx="5" fill="#4a4150"/>'

const stars = () => {
  const pick = random(29)

  return many(110, (i) => {
    const place = `cx="${round(pick(0, 1920))}" cy="${round(pick(0, 1) ** 1.3 * 600)}" r="${round(pick(0.9, 2.7))}" fill="#eef2ff"`

    // A few twinkle. The rest are still, which costs nothing.
    return i % 9 === 0
      ? moving('twinkle', 'blink', round(pick(0, 5)), `<circle ${place}/>`)
      : `<circle ${place} opacity="${round(pick(0.35, 0.9))}"/>`
  })
}

const tree = (x: number, y: number, size: number) =>
  at(
    x,
    y,
    size,
    shadow(120) +
      '<path d="M-16 4C-10-60-14-110-26-200L26-200C14-110 10-60 18 4Z" fill="#33303c"/>' +
      '<g fill="#17323a"><circle cx="-80" cy="-190" r="76"/><circle cx="78" cy="-196" r="80"/><circle cx="0" cy="-270" r="104"/></g><g fill="#1f4047"><circle cx="-90" cy="-214" r="54"/><circle cx="52" cy="-228" r="56"/><circle cx="-24" cy="-306" r="74"/></g><g fill="#2c5257" opacity=".8"><circle cx="-50" cy="-330" r="36"/><circle cx="-108" cy="-232" r="24"/><circle cx="40" cy="-250" r="26"/></g>',
  )

const fence = many(16, (i) => {
  const x = 40 + i * 62

  return `<path d="M${x} 742V652l17-20l17 20v90Z" fill="#5c6c8c" stroke="#43516f" stroke-width="2"/>`
})

const grass = () => {
  const pick = random(11)
  const blades = many(190, () => {
    const y = 760 + pick(0, 1) ** 1.4 * 440
    const tall = 10 + (y - 740) * 0.045
    const x = round(pick(0, 1920))

    return `M${x} ${round(y)}q${round(pick(-5, 5))} ${round(-tall * 0.6)} ${round(pick(-10, 10))} ${round(-tall)}`
  })
  const flowers = many(46, (i) => {
    const y = 775 + pick(0, 1) * 400
    const size = round((0.35 + (y - 740) * 0.0016) * 10) / 10
    const petals = many(5, (n) => `<circle cx="${round(Math.cos((n * Math.PI) / 2.5) * 8)}" cy="${round(Math.sin((n * Math.PI) / 2.5) * 8)}" r="6"/>`)

    return `<g transform="translate(${round(pick(0, 1920))} ${round(y)}) scale(${size})" fill="${['#aeb9d6', '#b59bbd', '#b9b58c'][i % 3]}">${petals}<circle r="5" fill="#b98f45"/></g>`
  })

  return `<path d="${blades}" fill="none" stroke="#3b6b58" stroke-width="4" stroke-linecap="round" opacity=".6"/>${flowers}`
}

const picture = (viewBox: string, motion: string, more = '', pets = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" preserveAspectRatio="xMidYMid slice"><style>${motion}</style><defs>${DEFS}</defs>` +
  '<rect width="1920" height="1200" fill="url(#sky)"/>' +
  stars() +
  '<circle cx="1500" cy="200" r="330" fill="url(#halo)"/><circle cx="1500" cy="200" r="82" fill="url(#moon)"/><g fill="#d9c998" opacity=".5"><circle cx="1474" cy="182" r="15"/><circle cx="1522" cy="222" r="20"/><circle cx="1528" cy="166" r="9"/><circle cx="1482" cy="236" r="8"/></g>' +
  more +
  '<path d="M0 640C260 540 520 560 800 630S1420 540 1920 620V900H0Z" fill="url(#far)"/><path d="M0 720C300 640 620 660 960 710S1600 640 1920 700V1000H0Z" fill="url(#hill)"/>' +
  tree(330, 742, 1.05) +
  tree(1790, 730, 0.8) +
  `<path d="M20 664H1010M20 708H1010" stroke="#4b5a79" stroke-width="13"/>${fence}` +
  '<path d="M0 748C420 716 1240 722 1920 752V1200H0Z" fill="url(#lawn)"/>' +
  grass() +
  '<ellipse cx="1130" cy="930" rx="560" ry="300" fill="url(#warm)" opacity=".75"/>' +
  pets +
  at(1395, 1020, 0.95, toy) +
  // The night over them, and the lantern on top of that.
  '<rect y="560" width="1920" height="640" fill="#101a45" opacity=".2"/>' +
  at(1110, 968, 1, lantern)

const build = () =>
  picture('0 0 1920 1200', MOTION, cloud(150, 1, 190, 60) + cloud(290, 0.7, 240, 170) + cloud(90, 0.6, 210, 12)) +
  firefly(1240, 640, 1, 3) +
  firefly(880, 880, 0.8, 14) +
  firefly(1800, 900, 1, 8) +
  firefly(620, 1010, 1.1, 19) +
  firefly(480, 820, 0.7, 11) +
  '</svg>'

const buildThumb = () => `${picture('1155 580 580 331', '', '', at(1290, 940, 0.92, cat) + at(1560, 980, 1, puppy))}</svg>`

let scene: string | undefined
let small: string | undefined

/** The lawn, sized for the whole window. Drawn once. */
export const petsScene = (): string => (scene ??= build())

/** A still, close-up piece of it for the theme bar. */
export const petsThumb = (): string => (small ??= buildThumb())
