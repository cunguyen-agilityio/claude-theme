import type { ThemeBackdropGlass } from 'claude-code'

import type { makeColors } from '../make-colors.js'
import type { Living } from './living/stills'

export type ThemeColorsDefinition = Parameters<typeof makeColors>[0]

export type ThemeDefinition = ThemeColorsDefinition & {
  /** What the person types after the command: lowercase, with hyphens. */
  id: string
  /** Shown in the list. */
  description: string
  /** A small still picture for the list of themes, as an SVG. Without one, its colors are shown. */
  thumb?: string
  /** Who runs along the top of the theme bar. Each one is named in the `BesidePrompt` hook. */
  companion?: 'robot' | 'pets'
  /** A background, drawn as an SVG. It may move with CSS animation, or be still under a shader. */
  scene?: {
    svg: string
    /** What the drawing shows, for someone who can't see it. */
    alt: string
    /** The shader that plays over it. Each one is named in the `Backdrop` hook. */
    shader?: 'dandelion-wind' | 'cloud-sky' | Living
    /** How the app's panels frost over it. */
    glass?: ThemeBackdropGlass
  }
}
