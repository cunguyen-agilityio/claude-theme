import type { ThemeBackdropGlass } from 'claude-code'

import type { makeColors } from '../make-colors.js'

export type ThemeColorsDefinition = Parameters<typeof makeColors>[0]

export type ThemeDefinition = ThemeColorsDefinition & {
  /** What the person types after the command: lowercase, with hyphens. */
  id: string
  /** Shown in the list. */
  description: string
  /** A small still picture for the list of themes, as an SVG. Without one, its colors are shown. */
  thumb?: string
  /** A moving background, drawn as an SVG with CSS animation. */
  scene?: {
    svg: string
    /** What the drawing shows, for someone who can't see it. */
    alt: string
    /** How the app's panels frost over it. */
    glass?: ThemeBackdropGlass
  }
}
