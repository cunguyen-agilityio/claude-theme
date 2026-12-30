import { petsScene, petsThumb } from './pets-scene'
import type { ThemeDefinition } from './types'

// Lantern light on deep blue and green, for a night on the lawn.
export const pets: ThemeDefinition = {
  id: 'pets',
  label: 'Pets',
  description: 'dogs and cats that play ball over the bar, and a lawn at night (dark)',
  companion: 'pets',
  only: 'dark',
  roles: { accent: '#ffb867', danger: '#ff8480', success: '#86d3a0', warning: '#f0cf6a', pro: '#c0a9f2' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#101b2e',
        'surface-1': '#142137',
        'surface-2': '#19283f',
        'surface-3': '#1c2c45',
        'text-primary': '#f6f2ea',
        'text-secondary': '#d2d3da',
        'text-muted': '#a9b0c2',
      },
    },
  },
  get thumb() {
    return petsThumb()
  },
  scene: {
    get svg() {
      return petsScene()
    },
    alt: 'A lawn at night under a full moon, with a glowing lantern, a red ball and fireflies',
    // No blur: the app would have to blur every frame again behind each panel.
    glass: { blur: 0, opacity: 0.86 },
  },
}
