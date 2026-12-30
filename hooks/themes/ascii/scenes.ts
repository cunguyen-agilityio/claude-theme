import type { Drawing, Paint } from './tiles'
import { at, changingInk, render, tiles, twinkling } from './tiles'

const glow = (id: string, color: string, opacity = 0.5) =>
  `<radialGradient id="${id}"><stop offset="0" stop-color="${color}" stop-opacity="${opacity}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`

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

const DRAWINGS = {
  'claude-burst': burst,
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
