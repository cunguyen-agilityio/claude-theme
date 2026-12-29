import { asciiThemes } from './ascii'
import { claySun } from './clay-sun'
import type { ThemeDefinition } from './types'

// Add a theme: write its file beside this one, import it, then list it here.
// The first one is the default. With none, the app keeps its own look.
export const themes: readonly ThemeDefinition[] = [claySun, ...asciiThemes]
