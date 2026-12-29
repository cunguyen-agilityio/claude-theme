# theme-for-claude

A collection of themes for Claude, switched with one command. Themes show in the desktop and mobile apps. The terminal and permission prompts keep the app's own colors.

| Theme                | Look                                                                              |
| -------------------- | --------------------------------------------------------------------------------- |
| `clay-sun` (default) | Clay orange on warm ivory or charcoal, with a slowly turning sun (light and dark) |
| `clay-burst`         | A glowing clay burst over warm black (dark)                                       |
| `cloud-drift`        | White clouds drifting over a blue sky (light)                                     |
| `honu-lagoon`        | A turtle, kelp and red flowers in a turquoise lagoon (dark)                       |
| `koi-pond`           | Koi swimming between lily pads (dark)                                             |
| `jellyfish`          | Glowing jellyfish in deep blue water (dark)                                       |
| `paper-boats`        | Folded paper boats on teal water (dark)                                           |
| `fireflies`          | Fireflies over dark grass (dark)                                                  |
| `moonlit`            | A crescent moon over drifting night clouds (dark)                                 |

## Switch themes

Click **Change theme** above the message box to open the list, then click a picture. Or use the command:

```
/switch-theme              list the themes and show the current one
/switch-theme <name>       switch to a theme
/switch-theme off          go back to the app's own look
```

The switch applies right away in the current session and is remembered for new ones. Other sessions already open keep their theme until they restart.

## Install

In a Claude Code terminal session:

```
/plugin install theme-for-claude --marketplace cunguyen-agilityio/claude-theme
```

Press `y` to add the marketplace, then choose an install scope.

From a shell:

```bash
claude plugin install theme-for-claude --marketplace cunguyen-agilityio/claude-theme
```

In the desktop app: click + next to the prompt box, then Plugins, Add marketplace with `cunguyen-agilityio/claude-theme`, then Add plugin.

While this repository is private, you need read access to it and a machine already signed in to GitHub (an SSH key, or `gh auth login` followed by `gh auth setup-git`).

## Add a theme

1. Create a file in `hooks/themes/`, such as `my-theme.ts`. `surface-*` are backgrounds, `text-*` is text, and `accent` is the accent color:

   ```ts
   import type { ThemeDefinition } from './types';

   export const myTheme: ThemeDefinition = {
     id: 'my-theme',
     label: 'My Theme',
     description: 'dark gray background, white text, blue accents (dark)',
     only: 'dark',
     roles: {
       accent: '#5b9bd5',
       danger: '#e5605e',
       success: '#6fb58a',
       warning: '#e3bd4f',
       pro: '#a99be0',
     },
     dark: {
       gray: {
         anchors: {
           'surface-0': '#17191c',
           'surface-1': '#1d2023',
           'surface-2': '#23262a',
           'surface-3': '#292d31',
           'text-primary': '#f2f3f5',
           'text-secondary': '#cdd0d5',
           'text-muted': '#a7abb2',
         },
       },
     },
   };
   ```

2. Import it in `hooks/themes/index.ts` and add it to the list. The first theme there is the default.
3. Run `claude plugin test .`, which fails if the desktop app would refuse the colors.

`only: 'dark'` or `only: 'light'` makes a theme for one mode. For a theme that follows the app's mode, leave `only` out and give both `dark` and `light`. Leave `hooks/make-colors.js` as it is: it is a generated file.

For a moving background, give the theme a `scene` with an `svg`, an `alt` text and an optional `glass`. `clay-sun-scene.ts` is an example.

The list shows a swatch of the theme's colors. To show a picture instead, give the theme a `thumb`: a small still SVG, 168 by 96.
