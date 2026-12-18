import React from 'react';
import { APP_HTML } from './web/appHtml';

/**
 * Browser version of the shell (npm run web / npm run phone): the real Owestar app, filling the window.
 * Inside the phone window (scripts/phone/frame.html) the page address carries ?frame=ios&top=54&bottom=34&island=1, so the app
 * leaves room for the pretend status bar and home bar exactly like on a real phone, and (iPhone 15 Pro only) the Owestar Island
 * grows out of the Dynamic Island when the pointer rests on it. The phone window can also flip light and dark for testing.
 * Haptics, Face ID and notifications only work on a real phone.
 */
export function Shell() {
  const ref = React.useRef<any>(null);
  const html = React.useMemo(() => {
    let q: URLSearchParams | null = null;
    try { q = new URLSearchParams(window.location.search); } catch (e) {}
    const frame = q && q.get('frame');
    if (!frame) return APP_HTML;
    const ins = { top: Math.max(0, +(q!.get('top') || 0)), bottom: Math.max(0, +(q!.get('bottom') || 0)), left: 0, right: 0 };
    const island = q!.get('island') === '1' && frame === 'ios';
    const pre = `<script>window.__PLAT=${JSON.stringify(frame === 'android' ? 'android' : 'ios')};window.__INSETS=${JSON.stringify(ins)};${island ? 'window.__FRAME={island:true};' : ''}</script>`;
    return APP_HTML.replace(/<head[^>]*>/i, (m) => m + pre);
  }, []);
  React.useEffect(() => {
    const on = (e: MessageEvent) => {
      const d: any = e.data;
      if (!d || d.owestar !== 'theme') return;
      try {
        const w = ref.current && ref.current.contentWindow;
        if (w) w.eval(`S.settings.mode=${JSON.stringify(d.mode === 'dark' ? 'dark' : d.mode === 'light' ? 'light' : 'auto')};save();render();`);
      } catch (err) { /* ignore */ }
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, []);
  return React.createElement('iframe', {
    ref,
    title: 'Owestar',
    srcDoc: html,
    allow: 'camera; clipboard-write; clipboard-read; microphone',
    style: { border: 0, width: '100vw', height: '100dvh', position: 'fixed', top: 0, left: 0, background: '#FAFAF8' },
  });
}
