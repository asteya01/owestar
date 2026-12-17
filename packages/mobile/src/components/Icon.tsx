import React from 'react';
import Svg, { Path, Circle, Rect } from 'react-native-svg';
import { useTheme } from '../theme';

/** Small line icons drawn as paths, so no icon font is needed. Add one by adding a case below. */
export type IconName = 'home' | 'users' | 'swap' | 'chart' | 'chat' | 'settings' | 'plus' | 'camera' | 'link' | 'check' | 'chevron' | 'lock' | 'bell' | 'image' | 'person' | 'globe' | 'star' | 'trash' | 'send';
export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color?: string }) {
  const { p } = useTheme(); const c = color || p.text2;
  const common = { stroke: c, strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  const body = (() => {
    switch (name) {
      case 'home': return <Path {...common} d="M4 11l8-7 8 7v8a1 1 0 01-1 1h-4v-6H9v6H5a1 1 0 01-1-1z" />;
      case 'users': return <><Circle {...common} cx="9" cy="8" r="3.2" /><Path {...common} d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" /><Path {...common} d="M16 5.2a3 3 0 010 5.6M18 14.8c1.9.6 3 2.3 3 5.2" /></>;
      case 'swap': return <Path {...common} d="M4 8h14l-3-3M20 16H6l3 3" />;
      case 'chart': return <Path {...common} d="M5 20V10M12 20V4M19 20v-7" />;
      case 'chat': return <Path {...common} d="M4 5h16v11H9l-5 4z" />;
      case 'settings': return <><Circle {...common} cx="12" cy="12" r="3" /><Path {...common} d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" /></>;
      case 'plus': return <Path {...common} d="M12 5v14M5 12h14" />;
      case 'camera': return <><Path {...common} d="M4 8h3l2-3h6l2 3h3v11H4z" /><Circle {...common} cx="12" cy="13" r="3.5" /></>;
      case 'link': return <Path {...common} d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1" />;
      case 'check': return <Path {...common} d="M5 12.5l4.5 4.5L19 7.5" />;
      case 'chevron': return <Path {...common} d="M9 5l7 7-7 7" />;
      case 'lock': return <><Rect {...common} x="5" y="11" width="14" height="9" rx="2" /><Path {...common} d="M8 11V8a4 4 0 018 0v3" /></>;
      case 'bell': return <Path {...common} d="M6 16V11a6 6 0 0112 0v5l2 2H4zM10 20a2 2 0 004 0" />;
      case 'image': return <><Rect {...common} x="4" y="5" width="16" height="14" rx="2" /><Circle {...common} cx="9" cy="10" r="1.5" /><Path {...common} d="M4 17l5-4 4 3 3-2 4 3" /></>;
      case 'person': return <><Circle {...common} cx="12" cy="8" r="3.5" /><Path {...common} d="M5 20c0-3.5 3-6 7-6s7 2.5 7 6" /></>;
      case 'globe': return <><Circle {...common} cx="12" cy="12" r="9" /><Path {...common} d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></>;
      case 'star': return <Path {...common} d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />;
      case 'trash': return <Path {...common} d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" />;
      case 'send': return <Path {...common} d="M4 12l16-8-6 16-3-7z" />;
    }
  })();
  return <Svg width={size} height={size} viewBox="0 0 24 24">{body}</Svg>;
}
