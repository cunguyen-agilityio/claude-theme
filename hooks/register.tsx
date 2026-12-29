import type { EngineInterface, Register } from 'claude-code'

import { makeColors } from './make-colors.js'
import { themes } from './themes'
import type { ThemeDefinition } from './themes/types'

const CHOICE = 'theme'
const OFF = 'off'

const find = (id: unknown) => themes.find(theme => theme.id === id)

// The theme to show for a stored choice: a choice since removed, or none yet,
// falls back to the first theme. Undefined means the app's own look.
const chosen = (choice: unknown) => (choice === OFF ? undefined : (find(choice) ?? themes[0]))

const paint = ($: EngineInterface, { description: _, scene, ...definition }: ThemeDefinition) =>
  $.theme.set({
    colors: makeColors(definition).theme,
    ...(scene && { backdrop: { scene: definition.id, glass: scene.glass } }),
  })

const list = (current: string) =>
  [
    ...themes.map(({ id, description }) => `${id === current ? '●' : '○'} ${id}: ${description}`),
    `${current === OFF ? '●' : '○'} ${OFF}: the app's own look`,
    '',
    themes.length === 0 ? 'No themes yet. Add one in hooks/themes.' : 'Switch with /switch-theme <name>',
  ].join('\n')

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'switch-theme',
      description: 'List the themes, or switch to one',
      argumentHint: `[${[...themes.map(theme => theme.id), OFF].join(' | ')}]`,
      immediate: true,
    })
    const theme = chosen(await $.store.get(CHOICE))

    if (theme !== undefined) {
      await paint($, theme)
    }

    return next(e)
  })

  on('command.run', { command: 'switch-theme' }, async ($, e) => {
    const name = e.args.trim().toLowerCase().replace(/\s+/g, '-')

    if (name === '') {
      return { text: list(chosen(await $.store.get(CHOICE))?.id ?? OFF) }
    }

    if (name === OFF) {
      await $.store.set(CHOICE, OFF)
      await $.theme.clear()

      return { text: "Theme off. Back to the app's own look." }
    }
    const theme = find(name)

    if (theme === undefined) {
      return { text: `No theme named "${name}". Available: ${[...themes.map(one => one.id), OFF].join(', ')}` }
    }
    const result = await paint($, theme)
    await $.store.set(CHOICE, theme.id)

    return {
      text: result.isDrawn
        ? `Switched to ${theme.label}.`
        : `Saved ${theme.label}, but it can't be shown here: ${result.reason}`,
    }
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    const scene = find(e.props.scene)?.scene

    if (scene === undefined || (e.surface !== 'desktop' && e.surface !== 'mobile')) {
      return next(e)
    }
    const { Svg } = $.ui.resolve(e)

    return <Svg source={scene.svg} alt={scene.alt} isInteractive />
  })
}
