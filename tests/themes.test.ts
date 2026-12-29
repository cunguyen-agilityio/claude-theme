import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

import { checkColors, makeColors } from '../hooks/make-colors.js'
import { themes } from '../hooks/themes'

const START = { cwd: '/', surface: 'desktop', isInteractive: true } as const

// The command as the person types it.
const typed = (args: string) => ({
  command: 'switch-theme',
  args,
  origin: { kind: 'composer' } as const,
  presentation: { isFullscreen: false, columns: 80 },
})

// Stands for the engine, and records what gets painted.
const engine = (on: On, stored: Record<string, unknown> = {}) => {
  const painted: string[] = []
  mock.store(on, stored)
  on('command.register', () => ({ value: { command: 'switch-theme' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('theme.set', (_, e) => {
    painted.push((e.colors as { label: string }).label)

    return { value: { isDrawn: true, requestId: 'theme' } }
  })
  on('theme.clear', () => {
    painted.push('cleared')

    return { value: { isDrawn: false, reason: 'cleared' } }
  })

  return painted
}

test('every theme has a unique name and paints on Desktop', () => {
  expect(new Set(themes.map(theme => theme.id)).size).toBe(themes.length)

  for (const { description: _, scene: __, ...definition } of themes) {
    expect(definition.id).toMatch(/^(?!off$)[a-z0-9-]+$/)
    const blocked = checkColors(makeColors(definition).theme).filter(line => line.startsWith("Desktop won't paint"))
    expect(blocked).toEqual([])
  }
})

test('starts on the default, or on nothing with no themes', async ($, on) => {
  const painted = engine(on)
  await $.session.start(START)
  expect(painted).toEqual(themes.slice(0, 1).map(theme => theme.label))
  const { text } = await $.command.run(typed(''))
  expect(text).toMatch(themes[0] === undefined ? /● off[\s\S]*No themes yet/ : new RegExp(`● ${themes[0].id}:`))
})

test('switches to each theme and remembers it', async ($, on) => {
  const painted = engine(on)

  for (const { id, label } of themes) {
    expect((await $.command.run(typed(id))).text).toBe(`Switched to ${label}.`)
    await $.session.start(START)
    expect(painted.splice(0)).toEqual([label, label])
  }
})

test('off clears the theme and stays off', async ($, on) => {
  const painted = engine(on)
  await $.command.run(typed('off'))
  await $.session.start(START)
  expect(painted).toEqual(['cleared'])
})

test('an unknown name changes nothing', async ($, on) => {
  const painted = engine(on)
  expect((await $.command.run(typed('nope'))).text).toMatch(/No theme named "nope"/)
  expect(painted).toEqual([])
})

test('a removed theme falls back to the default, if there is one', async ($, on) => {
  const painted = engine(on, { theme: 'gone' })
  await $.session.start(START)
  expect(painted).toEqual(themes.slice(0, 1).map(theme => theme.label))
})

test('every scene draws on desktop and mobile', async ($) => {
  for (const { id, scene } of themes) {
    if (scene === undefined) {
      continue
    }

    for (const surface of ['desktop', 'mobile'] as const) {
      const ui = await $.ui.mount({
        plugin: 'theme-for-claude',
        component: 'Backdrop',
        surface,
        requestId: 'backdrop',
        props: { scene: id, plugin: 'theme-for-claude', glass: false },
      })
      expect(await ui.find({ type: 'Svg' })).toBeDefined()
      await ui.unmount()
    }
  }
})
