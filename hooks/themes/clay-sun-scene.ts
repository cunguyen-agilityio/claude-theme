// A dandelion sun: fine stems turning slowly around a warm core, seeds
// drifting off on the wind, and soft hills below. Original art.

const round = (n: number) => Math.round(n * 10) / 10

// One ring of curved stems, each ending in a seed.
const ring = (count: number, inner: number, lengths: readonly number[], dot: number) => {
  let marks = ''

  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2
    const length = lengths[i % lengths.length] ?? inner
    const x = Math.cos(angle)
    const y = Math.sin(angle)
    const bend = length * 0.09
    const tipX = round(x * length)
    const tipY = round(y * length)
    const midX = round(x * length * 0.6 - y * bend)
    const midY = round(y * length * 0.6 + x * bend)
    marks += `<path d="M${round(x * inner)} ${round(y * inner)}Q${midX} ${midY} ${tipX} ${tipY}"/>`
    marks += `<circle class="tip" cx="${tipX}" cy="${tipY}" r="${round(dot + (i % 3) * 0.9)}"/>`
  }

  return marks
}

// Seeds that leave the sun and float away. Each has a resting place, so the
// picture is whole when motion is off.
const seeds = () => {
  let marks = ''

  for (let i = 0; i < 26; i++) {
    const x = round(1130 - ((i * 397) % 1050))
    const y = round(130 + ((i * 211) % 560))
    const time = 22 + ((i * 7) % 17)
    marks += `<circle class="seed" cx="${x}" cy="${y}" r="${round(1.6 + (i % 4) * 0.8)}" style="animation-duration:${time}s;animation-delay:-${(i * 5) % time}s"/>`
  }

  return marks
}

export const claySunScene = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
<style>
.sky0{stop-color:#faf4ea}.sky1{stop-color:#f3ddcb}
.glow0{stop-color:#e58a66;stop-opacity:.6}.glow1{stop-color:#e58a66;stop-opacity:0}
.stems{fill:none;stroke:#c96442;stroke-width:1.6;stroke-linecap:round;stroke-opacity:.62}
.tip{fill:#d97757;stroke:none}
.core{fill:#d97757}.heart{fill:#eba184}
.seed{fill:#d97757;opacity:.5;animation:drift 30s linear infinite}
.far{fill:#ecc9b2}.near{fill:#e2b193}
@media (prefers-color-scheme:dark){
.sky0{stop-color:#1f1b18}.sky1{stop-color:#33231c}
.glow0{stop-color:#d97757;stop-opacity:.42}.glow1{stop-color:#d97757;stop-opacity:0}
.stems{stroke:#e39476;stroke-opacity:.5}
.tip{fill:#f0b196}.core{fill:#d97757}.heart{fill:#f0b196}
.seed{fill:#f0b196}
.far{fill:#38261e}.near{fill:#2a1d17}
}
.turn{animation:turn 260s linear infinite}
.back{animation:turn 190s linear infinite reverse}
.breathe{animation:breathe 14s ease-in-out infinite}
.sway{animation:sway 38s ease-in-out infinite alternate}
.slow{animation-duration:56s;animation-direction:alternate-reverse}
@keyframes turn{to{transform:rotate(360deg)}}
@keyframes breathe{50%{transform:scale(1.06)}}
@keyframes sway{from{transform:translateX(-50px)}to{transform:translateX(50px)}}
@keyframes drift{0%{transform:translate(120px,50px);opacity:0}20%{opacity:.6}75%{opacity:.4}100%{transform:translate(-220px,-120px);opacity:0}}
</style>
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0.3" y2="1"><stop class="sky0" offset="0"/><stop class="sky1" offset="1"/></linearGradient>
<radialGradient id="glow"><stop class="glow0" offset="0"/><stop class="glow1" offset="1"/></radialGradient>
</defs>
<rect width="1600" height="1000" fill="url(#sky)"/>
<g transform="translate(1190 330)">
<g class="breathe"><circle r="520" fill="url(#glow)"/></g>
<g class="breathe">
<g class="stems turn">${ring(54, 46, [300, 236, 268], 2.4)}</g>
<g class="stems back">${ring(34, 40, [178, 146], 2)}</g>
<circle class="core" r="38"/><circle class="heart" r="20"/>
</g>
</g>
${seeds()}
<g class="sway"><path class="far" d="M-100 850C150 760 380 800 640 850S1160 900 1400 820S1650 790 1750 810V1000H-100Z"/></g>
<g class="sway slow"><path class="near" d="M-100 930C120 880 360 900 620 930S1080 900 1320 915S1600 950 1750 910V1000H-100Z"/></g>
</svg>`

// The same sun, small and still: fewer, thicker stems, so it reads at a glance.
export const claySunThumb = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 168 96" preserveAspectRatio="xMidYMid slice">
<style>
.sky{fill:#f7e8d9}.stems{fill:none;stroke:#c96442;stroke-width:1.1;stroke-linecap:round}
.tip,.core{fill:#d97757;stroke:none}.far{fill:#ecc9b2}.near{fill:#e2b193}
@media (prefers-color-scheme:dark){.sky{fill:#2a201b}.stems{stroke:#e39476}.tip{fill:#f0b196}.far{fill:#3d2a21}.near{fill:#2f211a}}
</style>
<rect class="sky" width="168" height="96"/>
<path class="far" d="M0 82C30 72 60 80 90 83S140 82 168 76V96H0Z"/>
<g class="stems" transform="translate(120 38)">${ring(20, 7, [30, 22], 1)}<circle class="core" r="5"/></g>
<path class="near" d="M0 90C40 84 80 92 120 89S160 88 168 86V96H0Z"/>
</svg>`
