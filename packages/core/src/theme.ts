import { BRAND } from './config';

export interface Palette { bg: string; card: string; line: string; text: string; text2: string; text3: string; accent: string; onAccent: string; owed: string; owe: string; soft: string; }
export const light: Palette = { bg: '#FAFAF8', card: '#FFFFFF', line: '#0000001A', text: '#17171B', text2: '#4F4C55', text3: '#7C7982', accent: BRAND.accent, onAccent: '#FFFFFF', owed: BRAND.money.owed, owe: BRAND.money.owe, soft: '#F0ECFB' };
export const dark: Palette = { bg: '#0E0E10', card: '#17171B', line: '#FFFFFF1F', text: '#F4F3F7', text2: '#B9B6BE', text3: '#8A8790', accent: BRAND.accentDark, onAccent: '#0E0E10', owed: '#43C58A', owe: '#E88A5E', soft: '#241F3A' };
export const radius = { s: 10, m: 14, l: 20, pill: 999 };
export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 };
/** One spring used for every press and entrance, so the whole app feels the same. */
export const spring = { damping: 14, stiffness: 220, mass: 0.7 };
