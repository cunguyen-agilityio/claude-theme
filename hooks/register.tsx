import { atom, read, update } from 'claude-code';
import type { EngineInterface, Register } from 'claude-code';

import { makeColors } from './make-colors.js';
import { themes } from './themes';
import type { ThemeDefinition } from './themes/types';
import { framed, offThumb, pill, thumb } from './thumb';

const CHOICE = 'theme';
const OFF = 'off';
const AUTHOR = 'cunguyen-agilityio';
const CLAY = '#d97757';
// Clay at no strength. Desktop draws the word `transparent` in the text's color.
const UNSEEN = '#d9775700';

// What the bar draws. The choice itself is kept in the store.
const current = atom(
  { plugin: 'theme-for-claude', key: 'current' } as const,
  OFF,
);
const isPicking = atom(
  { plugin: 'theme-for-claude', key: 'isPicking' } as const,
  false,
);

const find = (id: unknown) => themes.find((theme) => theme.id === id);

// The theme to show for a stored choice: a choice since removed, or none yet,
// falls back to the first theme. Undefined means the app's own look.
const chosen = (choice: unknown) =>
  choice === OFF ? undefined : (find(choice) ?? themes[0]);

const paint = (
  $: EngineInterface,
  { description: _, thumb: __, scene, ...definition }: ThemeDefinition,
) =>
  $.theme.set({
    colors: makeColors(definition).theme,
    ...(scene && { backdrop: { scene: definition.id, glass: scene.glass } }),
  });

const turnOff = async ($: EngineInterface) => {
  await $.store.set(CHOICE, OFF);
  await update($, current, () => OFF);
  await $.theme.clear();
};

const switchTo = async ($: EngineInterface, theme: ThemeDefinition) => {
  const result = await paint($, theme);
  await $.store.set(CHOICE, theme.id);
  await update($, current, () => theme.id);

  return result;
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
      text: result.isDrawn
        ? `Switched to ${theme.label}.`
        : `Saved ${theme.label}, but it can't be shown here: ${result.reason}`,
    };
  });

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    const scene = find(e.props.scene)?.scene;

    if (
      scene === undefined ||
      (e.surface !== 'desktop' && e.surface !== 'mobile')
    ) {
      return next(e);
    }
    const { Shader, Svg } = $.ui.resolve(e);
    const drawing = <Svg source={scene.svg} alt={scene.alt} isInteractive />;

    // The engine reads the file's name here, so it can't come from the theme.
    return scene.shader === 'dandelion-wind' ? (
      <Shader module="./themes/dandelion-wind.ts">{drawing}</Shader>
    ) : (
      drawing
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
              width={126}
              height={72}
            />
            <Text bold={id === shown} dimColor={id !== shown}>
              {label}
            </Text>
          </Box>
        </Button>
      );
    };

    return (
      <Box flexDirection="column" gap="md">
        <Box
          flexDirection="row"
          justifyContent="space-between"
          alignItems="center"
        >
          <Box flexDirection="row" alignItems="center" gap="sm">
            <Svg
              source={framed(theme ? thumb(theme) : offThumb)}
              alt={`${name} theme`}
              width={42}
              height={24}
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
          <Box flexDirection="row" flexWrap="wrap" gap="xs">
            {themes.map((each) =>
              card(each.id, each.label, thumb(each), () => switchTo($, each)),
            )}
            {card(OFF, 'Off', offThumb, () => turnOff($))}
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
