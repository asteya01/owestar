import type { Cents } from './types';

export function formatMoney(cents: Cents, currency = 'USD', locale?: string): string {
  try { return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(cents / 100); }
  catch { return (cents / 100).toFixed(2) + ' ' + currency; }
}

/** Safe calculator for the amount box: "12.50+8", "84/3", "(20+5)*2". No eval. Returns cents, or null if it isn't a number. */
export function parseAmount(input: string): Cents | null {
  const s = input.replace(/[$,\s]/g, '').replace(/×/g, '*').replace(/÷/g, '/');
  if (!s || !/^[0-9+\-*/().]+$/.test(s)) return null;
  let i = 0;
  const peek = () => s[i];
  function num(): number {
    if (peek() === '(') { i++; const v = expr(); if (peek() !== ')') throw new Error('paren'); i++; return v; }
    if (peek() === '-') { i++; return -num(); }
    const m = /^[0-9]*\.?[0-9]+|^[0-9]+\.?/.exec(s.slice(i));
    if (!m) throw new Error('num'); i += m[0].length; return parseFloat(m[0]);
  }
  function term(): number { let v = num(); while (peek() === '*' || peek() === '/') { const o = s[i++]; const r = num(); v = o === '*' ? v * r : v / r; } return v; }
  function expr(): number { let v = term(); while (peek() === '+' || peek() === '-') { const o = s[i++]; const r = term(); v = o === '+' ? v + r : v - r; } return v; }
  try { const v = expr(); if (i !== s.length || !isFinite(v)) return null; return Math.round(v * 100); } catch { return null; }
}

/** Splits cents as evenly as possible; the leftover cents go one each to the first people. Always adds back to the total. */
export function divide(total: Cents, parts: number): Cents[] {
  if (parts <= 0) return [];
  const base = Math.trunc(total / parts), extra = total - base * parts, out = Array(parts).fill(base);
  for (let i = 0; i < Math.abs(extra); i++) out[i] += Math.sign(extra);
  return out;
}
