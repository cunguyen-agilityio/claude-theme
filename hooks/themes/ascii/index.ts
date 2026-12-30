import type { ThemeColorsDefinition, ThemeDefinition } from '../types'
import { asciiScene, asciiThumb } from './scenes'
import type { AsciiScene } from './scenes'

type AsciiTheme = ThemeColorsDefinition &
  Pick<ThemeDefinition, 'companion'> & { id: AsciiScene; description: string; alt: string }

// The drawings are built when they are first shown, so unused ones cost nothing.
const theme = ({ alt, ...definition }: AsciiTheme): ThemeDefinition => ({
  ...definition,
  get thumb() {
    return asciiThumb(definition.id)
  },
  scene: {
    get svg() {
      return asciiScene(definition.id)
    },
    alt,
    // No blur: the app would have to blur every frame again behind each panel.
    glass: { blur: 0, opacity: 0.86 },
  },
})

/** Moving pictures made of character tiles. */
export const asciiThemes: readonly ThemeDefinition[] = [
  theme({
    id: 'claude-burst',
    label: 'Claude Burst',
    description: 'a clay burst of changing characters, and a little robot (dark)',
    alt: 'A clay-colored burst of changing characters at the top right of a warm black sky',
    companion: 'robot',
    only: 'dark',
    roles: { accent: '#e08562', danger: '#e5685f', success: '#7fb27a', warning: '#dcae55', pro: '#ab97d6' },
    dark: {
      gray: {
        anchors: {
          'surface-0': '#1c1512',
          'surface-1': '#241b17',
          'surface-2': '#28201b',
          'surface-3': '#2c231e',
          'text-primary': '#f8ece4',
          'text-secondary': '#dcc9bd',
          'text-muted': '#b8a396',
        },
      },
    },
  }),
  theme({
    id: 'cloud-drift',
    label: 'Cloud Drift',
    description: 'white clouds drifting over a blue sky (light)',
    alt: 'White clouds made of character tiles drifting across a blue sky',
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
  }),
  theme({
    id: 'honu-lagoon',
    label: 'Honu Lagoon',
    description: 'a turtle, kelp and red flowers in a turquoise lagoon (dark)',
    alt: 'A sea turtle swimming past golden kelp and red flowers in a turquoise lagoon',
    only: 'dark',
    roles: { accent: '#4fd8c8', danger: '#ff7d86', success: '#74d199', warning: '#f0c24a', pro: '#b3a5ee' },
    dark: {
      gray: {
        anchors: {
          'surface-0': '#0b323c',
          'surface-1': '#0d3843',
          'surface-2': '#0f3d48',
          'surface-3': '#10424d',
          'text-primary': '#eafaf8',
          'text-secondary': '#c2dfde',
          'text-muted': '#a0c6c8',
        },
      },
    },
  }),
  theme({
    id: 'koi-pond',
    label: 'Koi Pond',
    description: 'koi swimming between lily pads (dark)',
    alt: 'Koi swimming between lily pads and falling petals in a green pond',
    only: 'dark',
    roles: { accent: '#ff9270', danger: '#ff8080', success: '#86d08a', warning: '#ecc257', pro: '#bba6ea' },
    dark: {
      gray: {
        anchors: {
          'surface-0': '#112f26',
          'surface-1': '#13342a',
          'surface-2': '#15392f',
          'surface-3': '#173d32',
          'text-primary': '#edf9f2',
          'text-secondary': '#c6e0d3',
          'text-muted': '#a3c6b6',
        },
      },
    },
  }),
  theme({
    id: 'jellyfish',
    label: 'Jellyfish',
    description: 'glowing jellyfish in deep blue water (dark)',
    alt: 'Pink, violet, peach and blue jellyfish floating in deep blue water',
    only: 'dark',
    roles: { accent: '#f09bd0', danger: '#ff7f8a', success: '#6fcaa0', warning: '#f0b969', pro: '#b9a2f0' },
    dark: {
      gray: {
        anchors: {
          'surface-0': '#071b35',
          'surface-1': '#0b2442',
          'surface-2': '#102d50',
          'surface-3': '#112e52',
          'text-primary': '#ecf4fc',
          'text-secondary': '#c0d2e6',
          'text-muted': '#96aec9',
        },
      },
    },
  }),
  theme({
    id: 'paper-boats',
    label: 'Paper Boats',
    description: 'folded paper boats on teal water (dark)',
    alt: 'White paper boats and orange leaves floating on teal water',
    only: 'dark',
    roles: { accent: '#8fe0dc', danger: '#ff8a80', success: '#86d3a0', warning: '#f2b05e', pro: '#b9aeee' },
    dark: {
      gray: {
        anchors: {
          'surface-0': '#133237',
          'surface-1': '#15363b',
          'surface-2': '#173a40',
          'surface-3': '#193e44',
          'text-primary': '#eefafa',
          'text-secondary': '#c6dfe0',
          'text-muted': '#a4c5c7',
        },
      },
    },
  }),
  theme({
    id: 'fireflies',
    label: 'Fireflies',
    description: 'fireflies over dark grass (dark)',
    alt: 'Fireflies glowing above tall grass on a dark green night',
    only: 'dark',
    roles: { accent: '#d3e262', danger: '#f0786c', success: '#74c48c', warning: '#eab54f', pro: '#ab9ce0' },
    dark: {
      gray: {
        anchors: {
          'surface-0': '#07140f',
          'surface-1': '#0c1c16',
          'surface-2': '#12251d',
          'surface-3': '#192f26',
          'text-primary': '#edf6ea',
          'text-secondary': '#c2d4c4',
          'text-muted': '#98b0a0',
        },
      },
    },
  }),
  theme({
    id: 'moonlit',
    label: 'Moonlit',
    description: 'a crescent moon over drifting night clouds (dark)',
    alt: 'A crescent moon and slow violet clouds in a starry night sky',
    only: 'dark',
    roles: { accent: '#b3c0ff', danger: '#ff7f92', success: '#7ccaa4', warning: '#ecd27e', pro: '#c4a8f5' },
    dark: {
      gray: {
        anchors: {
          'surface-0': '#0b1130',
          'surface-1': '#10183d',
          'surface-2': '#161f4a',
          'surface-3': '#18224e',
          'text-primary': '#eff1ff',
          'text-secondary': '#c5cbea',
          'text-muted': '#9ea7d0',
        },
      },
    },
  }),
]
