import React from 'react';
import { APP_HTML } from './web/appHtml';

/**
 * Browser version of the shell (npm run web / npm run phone): the real Owestar app, filling the window.
 * Inside the phone window (scripts/phone/frame.html) the page address carries ?frame=ios&top=54&bottom=34, so the app
 * leaves room for the pretend status bar and home bar exactly like on a real phone.
 * Haptics, Face ID and notifications only work on a real phone.
 */
export function Shell() {
  const html = React.useMemo(() => {
    let q: URLSearchParams | null = null;
    try { q = new URLSearchParams(window.location.search); } catch (e) {}
    const frame = q && q.get('frame');
    if (!frame) return APP_HTML;
    const ins = { top: Math.max(0, +(q!.get('top') || 0)), bottom: Math.max(0, +(q!.get('bottom') || 0)), left: 0, right: 0 };
    const pre = `<script>window.__PLAT=${JSON.stringify(frame === 'android' ? 'android' : 'ios')};window.__INSETS=${JSON.stringify(ins)};</script>`;
    return APP_HTML.replace(/<head[^>]*>/i, (m) => m + pre);
  }, []);
  return React.createElement('iframe', {
    title: 'Owestar',
    srcDoc: html,
    allow: 'camera; clipboard-write; clipboard-read; microphone',
    style: { border: 0, width: '100vw', height: '100dvh', position: 'fixed', top: 0, left: 0, background: '#FAFAF8' },
  });
}
