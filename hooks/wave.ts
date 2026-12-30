import type { ThemeDefinition } from './themes/types';
import { accentOf } from './thumb';

// A change of theme: a circle in the next theme's ground color, with its accent
// at the edge, spreads over the old background. Once it covers everything the
// theme changes, and the color melts away from the new background.
//
// Everything here rests unseen, so it never shows for someone who asked for
// reduced motion.

/** How long the circle takes to cover the old background, in milliseconds. */
const SPREAD = 650;

/**
 * When to change the theme, in milliseconds. Later than the circle needs: it
 * starts once the app has loaded the drawing, and the app holds the picture
 * still while it changes its colors, so by then all of it must be covered.
 */
export const COVERED = SPREAD + 250;

const MELT = 450;

/** How long the new background gets to load and show before the next change. */
export const SETTLED = MELT + 250;

// Low in the middle, by the message box, and far enough to pass every corner.
// In the units of the scenes that are drawn with CSS: 1920 by 1200.
const START = { x: 960, y: 1020, reach: 1690 };

const groundOf = (theme: ThemeDefinition) => {
  const light = theme.light?.gray?.anchors?.['surface-0'];
  const dark = theme.dark?.gray?.anchors?.['surface-0'];

  return {
    light: light ?? dark ?? '#888888',
    dark: dark ?? light ?? '#888888',
  };
};

/** What both drawings share: a class that paints in the theme's ground color. */
const ground = (theme: ThemeDefinition) => {
  const { light, dark } = groundOf(theme);

  return (
    `.ground{fill:${light}}` +
    `@media (prefers-color-scheme:dark){.ground{fill:${dark}}}`
  );
};

const over = (scene: string, drawing: string) =>
  scene.replace(/<\/svg>$/, `${drawing}</svg>`);

/**
 * The circle's edge: a glow that fades both ways, inward to the ground color and
 * outward to nothing. The gradient paints the edge alone, since one across the
 * whole circle takes more work to draw.
 */
const softEdge = (accent: string): string => {
  const { reach } = START;
  const half = 270;
  const outer = reach + half;
  const stops = Array.from({ length: 13 }, (_, i) => {
    // From -1 at the inside to 1 at the outside, strongest over the disc's rim.
    const place = i / 6 - 1;
    const offset = (reach + place * half) / outer;
    const opacity = Math.cos((place * Math.PI) / 2) ** 2;

    return `<stop offset="${offset.toFixed(4)}" stop-color="${accent}" stop-opacity="${opacity.toFixed(3)}"/>`;
  }).join('');

  return (
    `<defs><radialGradient id="wave" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="${outer}">${stops}</radialGradient></defs>` +
    `<circle r="${reach}" fill="none" stroke="url(#wave)" stroke-width="${half * 2}"/>`
  );
};

/** The old scene, as the circle spreads over it. `age` is how long it has played, in seconds. */
export const leaving = (
  scene: string,
  next: ThemeDefinition,
  age: number,
): string => {
  const { x, y, reach } = START;
  const accent = accentOf(next);
  // The new drawing starts over, so its parts are put back where they were.
  // They wait there: with only the circle moving, it runs smoothly.
  const same = scene.replace(
    /animation-delay:-([\d.]+)s/g,
    (_, delay: string) =>
      `animation-delay:-${Math.round((Number(delay) + age) * 1000) / 1000}s`,
  );

  return over(
    same,
    `<style>${ground(next)}.cross,.sway,.glow,.turn,.twinkle{animation-play-state:paused}.wave{opacity:0;animation:wave ${SPREAD}ms cubic-bezier(.45,.2,.7,.85) 1 both}` +
      '@keyframes wave{from{opacity:1;transform:scale(.01)}to{opacity:1;transform:scale(1)}}</style>' +
      `<g transform="translate(${x} ${y})"><g class="wave"><circle class="ground" r="${reach}"/>${softEdge(accent)}</g></g>`,
  );
};

/** The new scene, as the color that covered the old one melts away from it. */
export const arriving = (scene: string, cover: ThemeDefinition): string =>
  over(
    scene,
    `<style>${ground(cover)}.melt{opacity:0;animation:melt ${MELT}ms ease-out 1 both}@keyframes melt{from{opacity:1}to{opacity:0}}</style>` +
      '<rect class="ground melt" width="1920" height="1200"/>',
  );

const channels = (hex: string) =>
  [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255) as [
    number,
    number,
    number,
  ];

/**
 * The same circle as numbers, for a scene whose shader draws it. A shader can't
 * ask for light or dark, so the mode the old theme is kept in decides.
 */
export const leavingValues = (
  next: ThemeDefinition | undefined,
  mode: 'light' | 'dark' = 'dark',
) => {
  const [r, g, b] = channels(next ? groundOf(next)[mode] : '#000000');
  const [edgeR, edgeG, edgeB] = channels(next ? accentOf(next) : '#000000');

  return { leaves: next ? 1 : 0, r, g, b, edgeR, edgeG, edgeB };
};
