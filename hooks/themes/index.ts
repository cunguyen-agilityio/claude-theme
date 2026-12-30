import { asciiThemes } from './ascii'
import { clouds } from './clouds'
import { dandelion } from './dandelion'
import { livingThemes } from './living'
import { pets } from './pets'
import type { ThemeDefinition } from './types'

// Add a theme: write its file beside this one, import it, then list it here.
// The first one is the default. With none, the app keeps its own look.
export const themes: readonly ThemeDefinition[] = [dandelion, clouds, ...livingThemes, pets, ...asciiThemes]
