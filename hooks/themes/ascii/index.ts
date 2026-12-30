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

/** A moving picture made of character tiles. */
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
]
