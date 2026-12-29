import type { ThemeDefinition } from './themes/types';

const svg = (inner: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 168 96" preserveAspectRatio="xMidYMid slice">${inner}</svg>`;

/** For a theme with no picture of its own: its surfaces, a line of text and its accent. */
const swatch = (theme: ThemeDefinition) => {
  const mode = theme.dark ?? theme.light;
  const anchors = mode?.gray?.anchors;
  const role = mode?.roles?.accent ?? theme.roles?.accent;
  const accent = (typeof role === 'string' ? role : role?.seed) ?? '#888888';
  const page = anchors?.['surface-0'] ?? '#888888';
  const text = anchors?.['text-primary'] ?? '#ffffff';

  return svg(
    `<rect width="168" height="96" fill="${page}"/>` +
      `<rect x="16" y="18" width="136" height="60" rx="8" fill="${anchors?.['surface-2'] ?? page}"/>` +
      `<rect x="28" y="32" width="72" height="6" rx="3" fill="${text}"/>` +
      `<rect x="28" y="46" width="48" height="6" rx="3" fill="${text}" opacity=".5"/>` +
      `<circle cx="132" cy="60" r="9" fill="${accent}"/>`,
  );
};

export const thumb = (theme: ThemeDefinition): string =>
  theme.thumb ?? swatch(theme);

/** The app's own look: plain, with a line through it. */
export const offThumb = svg(
  '<rect width="168" height="96" fill="#8a8a8a" opacity=".25"/>' +
    '<circle cx="84" cy="48" r="17" fill="none" stroke="#8a8a8a" stroke-width="4"/>' +
    '<path d="M72 60L96 36" stroke="#8a8a8a" stroke-width="4"/>',
);

/**
 * A picture with round corners, and a ring when it is the one in use. They are
 * drawn in the picture itself: a Box with a border would add space around it.
 */
export const framed = (picture: string, isCurrent: boolean): string => {
  const ring = isCurrent
    ? '<rect x="3" y="3" width="162" height="90" rx="13" fill="none" stroke="#d97757" stroke-width="6"/>'
    : '<rect x="1" y="1" width="166" height="94" rx="15" fill="none" stroke="#808080" stroke-opacity=".45" stroke-width="2"/>';

  return svg(
    `<defs><clipPath id="corners"><rect width="168" height="96" rx="16"/></clipPath></defs>` +
      `<g clip-path="url(#corners)">${picture.replace('<svg ', '<svg width="168" height="96" ')}</g>${ring}`,
  );
};

/**
 * A small button's face: white words on clay, the same in every theme. It is a
 * picture because a Box can't have round corners without space around it.
 */
export const pill = (label: string, width: number) => ({
  source:
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 32"><rect width="${width}" height="32" rx="8" fill="#c6613f"/>` +
    `<text x="${width / 2}" y="20.5" text-anchor="middle" font-family="system-ui, sans-serif" font-size="13" font-weight="600" fill="#ffffff">${label}</text></svg>`,
  alt: label,
  width,
  height: 32,
});
