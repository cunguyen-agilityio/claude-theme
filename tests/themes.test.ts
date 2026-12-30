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
const engine = (on: On, stored: Record<string, unknown> = {}, clock?: unknown) => {
  const painted: string[] = []
  mock.store(on, stored)
  on('command.register', () => ({ value: { command: 'switch-theme' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  if (clock === undefined) {
    // Each wait is over at once, so a change of theme is too.
    let now = 0
    const wait = (_: unknown, e: { ms: number }) => {
      now += e.ms

      return { value: undefined }
    }
    on('clock.now', () => ({ value: now }))
    on('clock.sleep', wait)
    on('clock.after', wait)
  }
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

  for (const { description: _, scene: __, thumb: ___, companion: ____, ...definition } of themes) {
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
    // Desktop spells out each self-closing tag, then leaves out a scene over 131,072.
    const spelledOut = scene.svg.length + (scene.svg.match(/\/>/g)?.length ?? 0) * 10
    expect(spelledOut).toBeLessThan(125_000)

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

test('the next theme spreads over the old one, then melts away from its own', async ($, on) => {
  const clock = mock.clock(on)
  engine(on, { theme: 'claude-burst' }, clock)
  await $.session.start(START)
  const drawn = async (scene: string) => {
    const ui = await $.ui.mount({
      plugin: 'theme-for-claude',
      component: 'Backdrop',
      surface: 'desktop',
      requestId: 'backdrop',
      props: { scene, plugin: 'theme-for-claude', glass: false },
    })
    const svg = JSON.stringify(await ui.find({ type: 'Svg' }))
    await ui.unmount()

    return ['wave', 'melt'].filter(name => svg.includes(`@keyframes ${name}`))
  }
  expect(await drawn('claude-burst')).toEqual([])
  const change = $.command.run(typed('moonlit'))
  await clock.advance(100)
  expect(await drawn('claude-burst')).toEqual(['wave'])
  await clock.advance(2000)
  await change
  expect(await drawn('moonlit')).toEqual(['melt'])
  await $.command.run(typed('off'))
  expect(await drawn('moonlit')).toEqual([])
})

test('the robot runs over the bar of its own theme, from end to end', async ($, on) => {
  engine(on, { theme: 'claude-burst' })
  await $.session.start(START)
  const ui = await $.ui.mount({
    plugin: 'theme-for-claude',
    component: 'BesidePrompt',
    surface: 'desktop',
    props: { maxColumns: 10, floatRows: 14, floatColumns: 120, isWorking: false, view: {} },
  })
  await ui.resize({ columns: 96, rows: 3 })
  const place = async () => {
    const tree = JSON.stringify(await ui.drawn({ in: 'robot' }))

    return Number(/"left":([\d.]+)/.exec(tree.slice(tree.indexOf('"absolute"')))?.[1])
  }
  const places: number[] = []

  for (let second = 0; second < 28; second++) {
    places.push(await place())
    await ui.advance(1000)
  }
  expect(places[0]).toBe(0)
  expect(Math.max(...places)).toBe(90.75)
  expect(places[places.length - 1]).toBeLessThan(10)

  await $.command.run(typed('koi-pond'))
  expect(await ui.find({ type: 'Client' })).toBeUndefined()
  await ui.unmount()
})

test('the pets move about over the bar of their own theme with a ball, and stay inside it', async ($, on) => {
  engine(on, { theme: 'pets' })
  await $.session.start(START)
  const ui = await $.ui.mount({
    plugin: 'theme-for-claude',
    component: 'BesidePrompt',
    surface: 'desktop',
    props: { maxColumns: 10, floatRows: 14, floatColumns: 120, isWorking: false, view: {} },
  })
  await ui.resize({ columns: 96, rows: 4 })
  const places = async () => {
    const tree = JSON.stringify(await ui.drawn({ in: 'pets' }))
    // A pet is as wide as this, and no part of one is.
    return [...tree.matchAll(/"left":([\d.]+),"top":0,"width":5.5,/g)].map(match => Number(match[1]))
  }
  await ui.advance(100)
  const seen = Array.from({ length: 4 }, () => new Set<number>())
  const rolled = new Set<number>()

  for (let second = 0; second < 30; second++) {
    await ui.advance(1000)
    const now = await places()
    expect(now.length).toBe(4)
    const ball = /"left":(-?[\d.]+),"top":-?[\d.]+,"width":1\.625,/.exec(JSON.stringify(await ui.drawn({ in: 'pets' })))
    rolled.add(Number(ball?.[1]))
    now.forEach((place, i) => seen[i]?.add(place))
    expect(Math.min(...now) >= 0 && Math.max(...now) <= 90.5).toBe(true)
  }
  expect(seen.every(places => places.size > 3)).toBe(true)
  expect(rolled.size).toBeGreaterThan(5)
  expect(Math.min(...rolled) >= 0 && Math.max(...rolled) <= 96 - 1.625).toBe(true)
  await ui.unmount()
})

test('picks during a change wait for it, and only the last one shows', async ($, on) => {
  const clock = mock.clock(on)
  const painted = engine(on, {}, clock)
  await $.session.start(START)
  painted.length = 0
  const picks = [$.command.run(typed('koi-pond'))]
  await clock.advance(200)
  picks.push($.command.run(typed('moonlit')), $.command.run(typed('jellyfish')))
  await clock.advance(1000)
  await Promise.all(picks)
  expect(painted).toEqual(['Jellyfish'])

  // One more while the new background still opens: it gets its turn after that.
  await $.command.run(typed('fireflies'))
  expect(painted).toEqual(['Jellyfish'])
  await clock.advance(5000)
  expect(painted).toEqual(['Jellyfish', 'Fireflies'])

  // Turned off halfway: nothing comes back.
  const half = $.command.run(typed('koi-pond'))
  await clock.advance(200)
  await $.command.run(typed('off'))
  await clock.advance(5000)
  await half
  expect(painted).toEqual(['Jellyfish', 'Fireflies', 'cleared'])
})

test('the bar opens the list, and a click on a picture picks that theme and closes it', async ($, on) => {
  const painted = engine(on)
  await $.session.start(START)
  painted.length = 0
  const ui = await $.ui.mount({
    plugin: 'theme-for-claude',
    component: 'AbovePrompt',
    surface: 'desktop',
    props: {
      hasSurvey: false,
      isCollapsed: false,
      isWorking: false,
      maxRows: 20,
      bodyColumns: 80,
      scroll: { offset: 0, bodyRows: 20 },
      view: {},
    },
  })
  const last = themes[themes.length - 1]

  if (last === undefined) {
    expect(await ui.find({ key: 'themes' })).toBeUndefined()

    return
  }
  const pick = async (id: string) => {
    expect(await ui.find({ key: `pick-${id}` })).toBeUndefined()
    await ui.press({ key: 'themes' })
    await ui.press({ key: `pick-${id}` })
    expect(await ui.find({ key: `pick-${id}` })).toBeUndefined()
  }
  await pick(last.id)
  await pick('off')
  await pick(last.id)
  expect(painted).toEqual([last.label, 'cleared', last.label])
  expect(await ui.find({ type: 'Text', text: /^Built by / })).toBeUndefined()
  await ui.press({ key: 'themes' })
  expect(await ui.find({ type: 'Text', text: /^Built by / })).toBeDefined()
  // It scrolls sideways, so that it is never too tall for the bar.
  expect(JSON.stringify(await ui.drawn())).toMatch(/"overflowX":"scroll"/)
  expect(JSON.stringify(await ui.find({ type: 'Link' }))).toMatch(/https:\/\/github\.com\/cunguyen-agilityio/)
  await ui.press({ key: 'themes' })
  expect(await ui.find({ key: 'pick-off' })).toBeUndefined()
  await ui.unmount()
})
