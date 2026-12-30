import type { ThemeColorsDefinition, ThemeDefinition } from '../types'
import { still, thumb } from './stills'
import type { Living } from './stills'

type LivingTheme = ThemeColorsDefinition & { id: Living; description: string; alt: string }

const theme = ({ alt, ...definition }: LivingTheme): ThemeDefinition => ({
  ...definition,
  thumb: thumb(definition.id),
  scene: {
    svg: still(definition.id),
    alt,
    // Each one has a shader of the same name in this folder.
    shader: definition.id,
    // No blur: the app would have to blur every frame again behind each panel.
    glass: { blur: 0, opacity: 0.86 },
  },
})

/** Scenes from nature that play on the GPU. */
export const livingThemes: readonly ThemeDefinition[] = [
  theme({
    id: 'honu-lagoon',
    label: 'Honu Lagoon',
    description: 'sea turtles, kelp and red flowers in a turquoise lagoon (dark)',
    alt: 'Two sea turtles swimming over pale sand and reef, between floating hibiscus flowers',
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
    alt: 'Koi swimming in a sunlit green pond, between lily pads and pink water lilies',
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
    alt: 'Glowing pink, peach, violet and blue jellyfish drifting up through shafts of light',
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
    description: 'folded paper boats on a teal lake (dark)',
    alt: 'White paper boats and orange leaves floating on a teal lake',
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
    description: 'fireflies over a meadow at night (dark)',
    alt: 'Fireflies glowing over tall grass, with dark hills and stars behind',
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
    description: 'a crescent moon over a sea of night clouds (dark)',
    alt: 'A crescent moon in a starry sky, lighting a sea of violet clouds',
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
