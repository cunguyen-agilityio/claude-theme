import { cloudScene, cloudThumb } from './cloud-scene'
import type { ThemeDefinition } from './types'

// Sky blue on white, for a bright day.
export const clouds: ThemeDefinition = {
  id: 'cloud-drift',
  label: 'Cloud Drift',
  description: 'fluffy clouds shaped like animals in a blue sky (light)',
  only: 'light',
  roles: { accent: '#1f6fc4', danger: '#c23a48', success: '#2f8058', warning: '#a8740f', pro: '#6a5cc0' },
  light: {
    gray: {
      anchors: {
        'surface-0': '#edf6fe',
        'surface-1': '#f5faff',
        'surface-2': '#f9fcff',
        'text-primary': '#10263c',
        'text-secondary': '#2c4761',
        'text-muted': '#3d566f',
      },
    },
  },
  thumb: cloudThumb,
  scene: {
    svg: cloudScene,
    alt: 'Fluffy clouds shaped like a bear, a rabbit and a cat, with small drawn faces, drifting across a blue sky',
    shader: 'cloud-sky',
    // No blur: the app would have to blur every frame again behind each panel.
    glass: { blur: 0, opacity: 0.86 },
  },
}
