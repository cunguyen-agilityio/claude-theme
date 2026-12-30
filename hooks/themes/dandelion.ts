import { dandelionScene, dandelionThumb } from './dandelion-scene'
import type { ThemeDefinition } from './types'

// Clay orange on warm ivory by day and warm charcoal by night.
export const dandelion: ThemeDefinition = {
  id: 'dandelion',
  label: 'Dandelion',
  description: 'a dandelion losing its seeds to the wind, clay on ivory or charcoal (light and dark)',
  roles: { accent: '#d97757', danger: '#c23b3b', success: '#5f8f5a', warning: '#c9952f', pro: '#8b74b8' },
  light: {
    gray: {
      anchors: {
        'surface-0': '#f5efe4',
        'surface-1': '#f9f5ec',
        'surface-2': '#fdfaf4',
        'text-primary': '#2b211b',
        'text-secondary': '#544539',
        'text-muted': '#6b5b4e',
      },
    },
  },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#1f1b18',
        'surface-1': '#26211d',
        'surface-2': '#2d2723',
        'surface-3': '#342d28',
        'text-primary': '#f6eee4',
        'text-secondary': '#d5c8ba',
        'text-muted': '#b0a294',
      },
    },
  },
  thumb: dandelionThumb,
  scene: {
    svg: dandelionScene,
    alt: 'A dandelion swaying on its stem while its seeds fly off one by one in the wind',
    shader: 'dandelion-wind',
    // No blur: the app would have to blur every frame again behind each panel.
    glass: { blur: 0, opacity: 0.86 },
  },
}
