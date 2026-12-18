import React from 'react';
import { APP_HTML } from './web/appHtml';

/** Browser version of the shell (npm run web): the real Owestar app in a full-size frame. Haptics, Face ID and notifications only work on a phone. */
export function Shell() {
  return React.createElement('iframe', { title: 'Owestar', srcDoc: APP_HTML, allow: 'camera; clipboard-write; clipboard-read; microphone', style: { border: 0, width: '100%', height: '100%', position: 'absolute', inset: 0, background: '#FAFAF8' } });
}
