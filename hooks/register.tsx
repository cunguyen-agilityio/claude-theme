import { atom, read, update } from 'claude-code';
import type { EngineInterface, Register } from 'claude-code';

import { makeColors } from './make-colors.js';
import { themes } from './themes';
import type { ThemeDefinition } from './themes/types';
import { framed, offThumb, pill, thumb } from './thumb';
import { arriving, COVERED, leaving, leavingValues, SETTLED } from './wave';

const CHOICE = 'theme';
const OFF = 'off';
const AUTHOR = 'cunguyen-agilityio';
const CLAY = '#d97757';
// Clay at no strength. Desktop draws the word `transparent` in the text's color.
const UNSEEN = '#d9775700';

// Two rows of these, and the author's name under them, are as tall as the app
// shows without scrolling.
const CARD = { width: 80, height: 46 };
const ROWS = 2;
const BLANK = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>';

// What the bar draws. The choice itself is kept in the store.
const current = atom(
  { plugin: 'theme-for-claude', key: 'current' } as const,
  OFF,
);
const isPicking = atom(
  { plugin: 'theme-for-claude', key: 'isPicking' } as const,
  false,
);

// The change of theme that shows now: the scene that leaves, the theme whose
// color covers it, and the one whose color the scene on screen opened from.
const STILL = { leaves: '', color: '', opened: '' };
const change = atom(
  { plugin: 'theme-for-claude', key: 'change' } as const,
  STILL,
);

// What is on screen, and since when. A reload starts over, and paints again.
let painted: { id: string; at: number } | undefined;

// The latest pick. A hook that waits reads the atom as it was when it started,
// so the choice made meanwhile is kept here too.
let wanted = OFF;

// Until when a change is under way. It ends by itself, should a change fail.
let busyUntil = 0;

const find = (id: unknown) => themes.find((theme) => theme.id === id);

// The theme to show for a stored choice: a choice since removed, or none yet,
// falls back to the first theme. Undefined means the app's own look.
const chosen = (choice: unknown) =>
  choice === OFF ? undefined : (find(choice) ?? themes[0]);

const paint = async (
  $: EngineInterface,
  { description: _, thumb: __, companion: ___, scene, ...definition }: ThemeDefinition,
) => {
  painted = { id: definition.id, at: await $.clock.now() };

  return $.theme.set({
    colors: makeColors(definition).theme,
    ...(scene && { backdrop: { scene: definition.id, glass: scene.glass } }),
  });
};

const turnOff = async ($: EngineInterface) => {
  painted = undefined;
  wanted = OFF;
  await $.store.set(CHOICE, OFF);
  await update($, current, () => OFF);
  await update($, change, () => STILL);
  await $.theme.clear();
};

/**
 * Covers the old background, then shows whichever theme is chosen by then. The
 * app has much to redraw for each theme, so picks that come during a change
 * never start one of their own: the last of them gets one when this is done.
 */
const run = async ($: EngineInterface, theme: ThemeDefinition, now: number) => {
  busyUntil = now + COVERED + SETTLED + 2000;
  const color = theme.id;
  const old = find(painted?.id);
  const isCovered = old?.scene !== undefined;

  if (old !== undefined && isCovered) {
    await update($, change, (was) => ({ ...was, leaves: old.id, color }));
    await $.clock.sleep(COVERED);
  }
  const next = find(wanted);

  if (next === undefined) {
    busyUntil = 0;

    return undefined;
  }
  await update($, change, () => ({
    ...STILL,
    opened: isCovered ? color : '',
  }));
  const result = painted?.id === next.id ? undefined : await paint($, next);

  $.clock.after(SETTLED, async () => {
    busyUntil = 0;
    const last = find(wanted);

    if (last !== undefined && last.id !== painted?.id) {
      await run($, last, await $.clock.now());
    }
  });

  return result;
};

/** Resolves to nothing when a change under way will show the theme. */
const switchTo = async ($: EngineInterface, theme: ThemeDefinition) => {
  wanted = theme.id;
  await update($, current, () => theme.id);
  const now = await $.clock.now();
  const again = () =>
    painted?.id === theme.id ? paint($, theme) : run($, theme, now);
  const showing = now < busyUntil ? undefined : again();
  await $.store.set(CHOICE, theme.id);

  return showing;
};

const list = (current: string) =>
  [
    ...themes.map(
      ({ id, description }) =>
        `${id === current ? '●' : '○'} ${id}: ${description}`,
    ),
    `${current === OFF ? '●' : '○'} ${OFF}: the app's own look`,
    '',
    themes.length === 0
      ? 'No themes yet. Add one in hooks/themes.'
      : 'Switch with /switch-theme <name>',
  ].join('\n');

export const register: Register = (on) => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'switch-theme',
      description: 'List the themes, or switch to one',
      argumentHint: `[${[...themes.map((theme) => theme.id), OFF].join(' | ')}]`,
      immediate: true,
    });
    const theme = chosen(await $.store.get(CHOICE));

    await update($, current, () => theme?.id ?? OFF);
    await update($, change, () => STILL);

    wanted = theme?.id ?? OFF;

    if (theme !== undefined) {
      await paint($, theme);
    }

    return next(e);
  });

  on('command.run', { command: 'switch-theme' }, async ($, e) => {
    const name = e.args.trim().toLowerCase().replace(/\s+/g, '-');

    if (name === '') {
      return { text: list(chosen(await $.store.get(CHOICE))?.id ?? OFF) };
    }

    if (name === OFF) {
      await turnOff($);

      return { text: "Theme off. Back to the app's own look." };
    }
    const theme = find(name);

    if (theme === undefined) {
      return {
        text: `No theme named "${name}". Available: ${[...themes.map((one) => one.id), OFF].join(', ')}`,
      };
    }
    const result = await switchTo($, theme);

    return {
      text:
        result === undefined || result.isDrawn
          ? `Switched to ${theme.label}.`
          : `Saved ${theme.label}, but it can't be shown here: ${result.reason}`,
    };
  });

  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    const theme = find(e.props.scene);
    const scene = theme?.scene;

    if (
      theme === undefined ||
      scene === undefined ||
      (e.surface !== 'desktop' && e.surface !== 'mobile')
    ) {
      return next(e);
    }
    const { Shader, Svg } = $.ui.resolve(e);
    const { leaves, color, opened } = await read($, change);
    const following = theme.id === leaves ? find(color) : undefined;
    const cover = find(opened);
    // It stays the same picture as the scene leaves, so the app has no more to
    // draw then. A shader that bends its picture needs it without the color.
    const picture =
      cover !== undefined && scene.shader !== 'dandelion-wind'
        ? arriving(scene.svg, cover)
        : scene.svg;

    // The engine reads each file's name here, so it can't come from the theme.
    // Each shader draws the circle itself.
    const still = <Svg source={picture} alt={scene.alt} isInteractive />;
    // Kept in light or dark, a theme's circle is in the next one's same mode.
    const values = leavingValues(following, theme.only);

    switch (scene.shader) {
      case 'dandelion-wind':
        return (
          <Shader module="./themes/dandelion-wind.ts" values={values}>
            {still}
          </Shader>
        );
      case 'cloud-sky':
        return (
          <Shader module="./themes/cloud-sky.ts" values={values}>
            {still}
          </Shader>
        );
      case 'honu-lagoon':
        return (
          <Shader module="./themes/living/honu-lagoon.ts" values={values}>
            {still}
          </Shader>
        );
      case 'koi-pond':
        return (
          <Shader module="./themes/living/koi-pond.ts" values={values}>
            {still}
          </Shader>
        );
      case 'jellyfish':
        return (
          <Shader module="./themes/living/jellyfish.ts" values={values}>
            {still}
          </Shader>
        );
      case 'paper-boats':
        return (
          <Shader module="./themes/living/paper-boats.ts" values={values}>
            {still}
          </Shader>
        );
      case 'fireflies':
        return (
          <Shader module="./themes/living/fireflies.ts" values={values}>
            {still}
          </Shader>
        );
      case 'moonlit':
        return (
          <Shader module="./themes/living/moonlit.ts" values={values}>
            {still}
          </Shader>
        );
    }
    const source = async () => {
      if (following !== undefined) {
        const age = painted ? (await $.clock.now()) - painted.at : 0;

        return leaving(scene.svg, following, age / 1000);
      }

      return picture;
    };

    return <Svg source={await source()} alt={scene.alt} isInteractive />;
  });

  // The theme's companion, over the bar and outside its frame. It floats from a
  // cell with no width, beside the message box, and the app keeps it above the
  // bar as the list opens and closes.
  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    const { maxColumns, floatColumns } = e.props;
    // The message box is in the middle, with this much room on each side.
    const width = floatColumns - 2 * maxColumns - 4;

    const companion = find(await read($, current))?.companion;

    if (e.surface !== 'desktop' || width < 10 || companion === undefined) {
      return next(e);
    }
    const { Box, Client } = $.ui.resolve(e);
    const height = companion === 'pets' ? 4 : 3;

    return (
      <Box width={0}>
        <Box
          position="absolute"
          anchor="above"
          right={2}
          width={width}
          height={height}
        >
          {companion === 'pets' ? (
            <Client key="pets" module="./pets.tsx" width="100%" height={height} />
          ) : (
            <Client key="robot" module="./robot.tsx" width="100%" height={height} />
          )}
        </Box>
      </Box>
    );
  });

  // A bar above the prompt: the current theme on the left, and on the right a
  // button that opens the list. A click on a theme there switches and closes it.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (
      (e.surface !== 'desktop' && e.surface !== 'mobile') ||
      e.props.hasSurvey ||
      themes.length === 0
    ) {
      return next(e);
    }
    const { Box, Button, Link, Svg, Text } = $.ui.resolve(e);
    const shown = await read($, current);
    const isOpen = await read($, isPicking);
    const theme = find(shown);
    const name = theme?.label ?? 'Off';

    const card = (
      id: string,
      label: string,
      source: string,
      run: () => Promise<unknown>,
    ) => {
      const pick = async () => {
        await update($, isPicking, () => false);
        await run();
      };

      return (
        <Button
          key={`pick-${id}`}
          plain
          label={id === shown ? `${label} ✓` : label}
          onPress={pick}
        >
          <Box
            key={`card-${id}`}
            flexDirection="column"
            alignItems="center"
            gap="xs"
            // Seen on hover alone. It is always there, so that nothing moves.
            borderStyle="round"
            borderColor={UNSEEN}
            hover={{ borderColor: CLAY }}
          >
            <Svg
              source={framed(source, id === shown)}
              alt={label}
              width={CARD.width}
              height={CARD.height}
            />
            <Text bold={id === shown} dimColor={id !== shown}>
              {label}
            </Text>
          </Box>
        </Button>
      );
    };

    const cards = [
      ...themes.map((each) =>
        card(each.id, each.label, thumb(each), () => switchTo($, each)),
      ),
      card(OFF, 'Off', offThumb, () => turnOff($)),
    ];
    const perRow = Math.ceil(cards.length / ROWS);

    return (
      <Box flexDirection="column" gap="sm">
        <Box
          flexDirection="row"
          justifyContent="space-between"
          alignItems="center"
        >
          <Box flexDirection="row" alignItems="center" gap="sm">
            <Svg
              source={framed(theme ? thumb(theme) : offThumb)}
              alt={`${name} theme`}
              // As tall as the button.
              width={56}
              height={32}
            />
            <Text bold>{name}</Text>
          </Box>
          <Button
            key="themes"
            plain
            label={isOpen ? 'Close' : 'Change theme'}
            onPress={() => update($, isPicking, (open) => !open)}
          >
            <Svg
              {...(isOpen ? pill('Close', 62) : pill('Change theme', 112))}
            />
          </Button>
        </Box>
        {isOpen && (
          // Where there is little width, the rows scroll sideways together. Were
          // the list taller instead, the app would scroll the whole bar, and draw
          // it anew at each step, which loses the place.
          <Box key="list" flexDirection="column" gap="xs" overflowX="scroll">
            {Array.from({ length: ROWS }, (_, row) => (
              <Box
                key={`row-${row}`}
                flexDirection="row"
                // As wide as the bar, where there is room for more than the cards.
                justifyContent="space-between"
                gap="xs"
              >
                {cards.slice(row * perRow, (row + 1) * perRow)}
                {row === ROWS - 1 &&
                  Array.from({ length: ROWS * perRow - cards.length }, (_, i) => (
                    // As wide as a card, so the columns stay in line.
                    <Box key={`blank-${i}`} borderStyle="round" borderColor={UNSEEN}>
                      <Svg source={BLANK} alt="" width={CARD.width} height={CARD.height} />
                    </Box>
                  ))}
              </Box>
            ))}
          </Box>
        )}
        {isOpen && (
          <Text>
            <Text dimColor>Built by </Text>
            <Link href={`https://github.com/${AUTHOR}`}>
              <Text bold color={CLAY}>
                {AUTHOR}
              </Text>
            </Link>
          </Text>
        )}
      </Box>
    );
  });
};
