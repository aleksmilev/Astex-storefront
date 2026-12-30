/**
 * Stroke icon set of the demo (demo/index.html `<svg class="i">`, demo/prototype.js `smallIcon()` paths).
 * 24x24 viewBox, stroke 1.8, round caps and joins, painted with currentColor (see `.i` in styles.css).
 */
export interface IconDef {
  /** One `d` attribute per `<path>`. */
  paths: string[];
  viewBox?: string;
  strokeWidth?: number;
}

const WRENCH = 'M14 6a4 4 0 0 0-5 5l-5 5v3h3l5-5a4 4 0 0 0 5-5l-2.5 2.5L12 9z';
const SHIELD = 'M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6zM9 12l2 2 4-4';

export const ICONS = {
  // Top bar
  phone: {
    paths: [
      'M6 3h3l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 4 5a2 2 0 0 1 2-2z',
    ],
  },
  clock: { paths: ['M12 21a9 9 0 1 0 0-18a9 9 0 0 0 0 18zM12 7v5l3 2'] },
  lock: { paths: ['M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3'] },
  mail: { paths: ['M4 6h16v12H4zM4 7l8 6 8-6'] },
  // Header
  search: { paths: ['M11 18a7 7 0 1 0 0-14a7 7 0 0 0 0 14zM20 20l-4-4'] },
  heart: {
    paths: [
      'M20.8 5.7a5.3 5.3 0 0 0-7.5 0L12 7l-1.3-1.3a5.3 5.3 0 0 0-7.5 7.5L12 22l8.8-8.8a5.3 5.3 0 0 0 0-7.5z',
    ],
  },
  user: { paths: ['M12 12a4 4 0 1 0 0-8a4 4 0 0 0 0 8zM4 21c0-3.5 3.6-6 8-6s8 2.5 8 6'] },
  cart: {
    paths: [
      'M3 4h2.5l2.2 11h10.6l2-8H6.5M9 21a1.3 1.3 0 1 0 0-2.6a1.3 1.3 0 0 0 0 2.6zM17.5 21a1.3 1.3 0 1 0 0-2.6a1.3 1.3 0 0 0 0 2.6z',
    ],
  },
  menu: { paths: ['M4 7h16M4 12h16M4 17h16'] },
  'chevron-down': { paths: ['m6 9 6 6 6-6'] },
  'chevron-right': { paths: ['m9 6 6 6-6 6'] },
  close: { paths: ['M6 6l12 12M18 6L6 18'] },
  // Categories (mega menu and home aside), in demo order
  laptop: { paths: ['M5 6h14v9H5zM3 18h18'] },
  desktop: { paths: ['M4 5h11v8H4zM7 17h5M9.5 13v4M18 5h3v14h-3zM19.5 8h.01'] },
  monitor: { paths: ['M4 5h16v11H4zM9 20h6M12 16v4'] },
  server: { paths: ['M4 4h16v7H4zM4 13h16v7H4zM7.5 7.5h.01M7.5 16.5h.01'] },
  network: {
    paths: ['M5 12a10 10 0 0 1 14 0M8 15a6 6 0 0 1 8 0M12 18.5h.01M2.5 9a14 14 0 0 1 19 0'],
  },
  printer: { paths: ['M7 8V4h10v4M7 17H4V8h16v9h-3M7 14h10v6H7z'] },
  peripherals: { paths: ['M12 3a5 5 0 0 1 5 5v8a5 5 0 0 1-10 0V8a5 5 0 0 1 5-5zM12 7v3'] },
  ups: { paths: ['M13 3L5 13h6l-1 8 8-10h-6z'] },
  software: { paths: ['M4 5h16v14H4zM4 9h16M9.5 12.5l-2 2 2 2M14.5 12.5l2 2-2 2'] },
  security: { paths: [SHIELD] },
  web: {
    paths: [
      'M12 21a9 9 0 1 0 0-18a9 9 0 0 0 0 18zM3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18',
    ],
  },
  services: { paths: [WRENCH] },
  // Benefits strip
  tag: { paths: ['M4 12V4h8l8 8-8 8zM8.5 8.5h.01'] },
  invoice: { paths: ['M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5'] },
  truck: {
    paths: [
      'M3 6h11v10H3zM14 10h4l3 3v3h-7zM7.5 19a1.5 1.5 0 1 0 0-3a1.5 1.5 0 0 0 0 3zM17.5 19a1.5 1.5 0 1 0 0-3a1.5 1.5 0 0 0 0 3z',
    ],
  },
  shield: { paths: [SHIELD] },
  tools: { paths: [WRENCH] },
  support: {
    paths: ['M5 14v-2a7 7 0 0 1 14 0v2M5 13h3v5H5zM16 13h3v5h-3zM19 18v1a2 2 0 0 1-2 2h-4'],
  },
  // Profile menu (prototype.js smallIcon paths)
  details: { paths: ['M4 4h16v16H4zM8 9h8M8 13h8M8 17h4'] },
  logout: { paths: ['M10 4H4v16h6M10 12h10M16 8l4 4-4 4'] },
  // Controls (not in the static demo HTML, drawn in the same style)
  check: { paths: ['M5 12.5l4.5 4.5L19 7.5'] },
  minus: { paths: ['M5 12h14'] },
  plus: { paths: ['M12 5v14M5 12h14'] },
  pencil: { paths: ['M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4'] },
  up: { paths: ['m6 15 6-6 6 6'] },
  down: { paths: ['m6 9 6 6 6-6'] },
  trash: { paths: ['M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5'] },
  // Logo prompt ">_" (demo header logo): own viewBox and a heavier stroke
  'logo-prompt': { paths: ['M6 7l7 7-7 7M17 21h9'], viewBox: '0 0 32 28', strokeWidth: 3 },
} satisfies Record<string, IconDef>;

export type IconName = keyof typeof ICONS;
