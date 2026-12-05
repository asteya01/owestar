// Splitbird money engine. All amounts are integer cents.
function splitAmount(amount, type, values) {
  if (!(amount > 0)) throw { message: 'Enter an amount above zero.' };
  const entries = Object.entries(values).filter(([, v]) => v > 0)
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  if (!entries.length) throw { message: 'Pick at least one person to split with.' };
  if (type === 'exact') {
    const r = {}; let sum = 0;
    for (const [k, v] of entries) { r[k] = Math.round(v); sum += r[k]; }
    if (sum !== amount) throw { message: "The amounts don't add up to the total.", remaining: amount - sum };
    return r;
  }
  if (type === 'percent') {
    const t = entries.reduce((a, [, v]) => a + v, 0);
    if (Math.abs(t - 100) > 0.01) throw { message: `Percentages add up to ${+t.toFixed(2)}%, they need to make 100%.` };
    return largestRemainder(amount, entries);
  }
  if (type === 'equal') return largestRemainder(amount, entries.map(([k]) => [k, 1]));
  return largestRemainder(amount, entries); // shares, seats, days, usage
}

function largestRemainder(amount, weights) {
  const total = weights.reduce((a, [, w]) => a + w, 0);
  const r = {}; const fr = []; let assigned = 0;
  for (const [k, w] of weights) {
    const raw = amount * w / total; const f = Math.floor(raw);
    r[k] = f; assigned += f; fr.push([k, raw - f]);
  }
  fr.sort((a, b) => (b[1] - a[1]) || (a[0] < b[0] ? -1 : 1));
  let left = amount - assigned;
  for (let i = 0; left > 0; i = (i + 1) % fr.length) { r[fr[i][0]]++; left--; }
  return r;
}

// Who paid what. Older data had a single "paidBy".
function payersOf(e) { return e.payers && Object.keys(e.payers).length ? e.payers : { [e.paidBy]: e.amount }; }
function mainPayer(e) { const p = payersOf(e); return Object.keys(p).sort((a, b) => p[b] - p[a])[0]; }

function netBalances(g) {
  const net = {}; g.members.forEach(m => (net[m.id] = 0));
  for (const e of g.expenses) {
    const p = payersOf(e);
    for (const k in p) net[k] = (net[k] || 0) + p[k];
    const s = splitAmount(e.amount, e.type, e.values);
    for (const k in s) net[k] = (net[k] || 0) - s[k];
  }
  return net;
}

function simplifyDebts(net) {
  const cr = [], db = [];
  for (const [k, v] of Object.entries(net)) { if (v > 0) cr.push({ id: k, a: v }); if (v < 0) db.push({ id: k, a: -v }); }
  const by = (x, y) => (y.a - x.a) || (x.id < y.id ? -1 : 1);
  const out = [];
  while (cr.length && db.length) {
    cr.sort(by); db.sort(by);
    const c = cr[0], d = db[0], amt = Math.min(c.a, d.a);
    out.push({ from: d.id, to: c.id, amount: amt });
    c.a -= amt; d.a -= amt;
    if (!c.a) cr.shift(); if (!d.a) db.shift();
  }
  return out;
}

// Itemized receipt -> exact cents per person.
// items: [{price (cents), who: [ids]}], extras: {tax, tip, fees, discount} in cents.
// Tax, tip and fees follow each person's item subtotal; discount reduces it the same way.
function splitItemized(items, extras, total) {
  const sub = {}; let itemsSum = 0;
  for (const it of items) {
    if (!(it.price > 0) || !it.who.length) continue;
    const parts = largestRemainder(it.price, it.who.slice().sort().map(id => [id, 1]));
    for (const k in parts) sub[k] = (sub[k] || 0) + parts[k];
    itemsSum += it.price;
  }
  const x = extras || {};
  const target = total != null ? total : itemsSum + (x.tax || 0) + (x.tip || 0) + (x.fees || 0) - (x.discount || 0);
  const weights = Object.entries(sub).filter(([, v]) => v > 0);
  if (!weights.length || target <= 0) return {};
  return largestRemainder(target, weights);
}

function formatMoney(cents, sym) {
  const neg = cents < 0, abs = Math.abs(cents);
  const whole = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${neg ? '-' : ''}${sym}${whole}.${String(abs % 100).padStart(2, '0')}`;
}

// Type sums straight into an amount: "84/3", "24+18.50", "3×12.5". A small parser, never eval.
function calcCents(s) {
  const src = String(s == null ? '' : s).replace(/[×xX]/g, '*').replace(/÷/g, '/').replace(/,/g, '').replace(/[^\d.+\-*/() ]/g, '').trim();
  if (!/\d/.test(src) || !/[+\-*/]/.test(src.replace(/^-/, ''))) return null;
  let i = 0; const sp = () => { while (src[i] === ' ') i++; };
  const num = () => { sp(); const m = /^\d*\.?\d+|^\d+\.?/.exec(src.slice(i)); if (!m) throw 0; i += m[0].length; return parseFloat(m[0]); };
  const fac = () => { sp(); if (src[i] === '-') { i++; return -fac(); } if (src[i] === '(') { i++; const v = exp(); sp(); if (src[i] !== ')') throw 0; i++; return v; } return num(); };
  const term = () => { let v = fac(); for (;;) { sp(); const o = src[i]; if (o !== '*' && o !== '/') return v; i++; const r = fac(); if (o === '/' && r === 0) throw 0; v = o === '*' ? v * r : v / r; } };
  const exp = () => { let v = term(); for (;;) { sp(); const o = src[i]; if (o !== '+' && o !== '-') return v; i++; const r = term(); v = o === '+' ? v + r : v - r; } };
  try { const v = exp(); sp(); if (i < src.length || !isFinite(v) || v < 0) return null; return Math.round(v * 100); } catch (e) { return null; }
}
const amountFromInput = v => { const c = calcCents(v); return c != null ? (c / 100).toFixed(2) : v; };
function parseMoney(s) {
  const c = String(s).replace(/[^0-9.]/g, '');
  if (!c) return null; const v = parseFloat(c);
  return isNaN(v) ? null : Math.round(v * 100);
}

if (typeof module !== 'undefined') module.exports = { splitAmount, largestRemainder, netBalances, simplifyDebts, splitItemized, payersOf, mainPayer, formatMoney, parseMoney };

// Who pays whom. "Simplify debts" (the default) finds the fewest payments for the whole group; switched off,
// everyone settles directly with the people they actually shared costs with.
function pairwise(g) {
  const owe = {}, add = (a, b, v) => { if (a === b || !v) return; owe[a] = owe[a] || {}; owe[a][b] = (owe[a][b] || 0) + v; };
  g.expenses.forEach(e => {
    let sh; try { sh = splitAmount(e.amount, e.type, e.values); } catch (x) { return; }
    const pay = payersOf(e), tot = Object.values(pay).reduce((a, v) => a + v, 0) || 1;
    Object.entries(sh).forEach(([who, s]) => Object.entries(pay).forEach(([payer, p]) => add(who, payer, s * p / tot)));
  });
  const ids = [...new Set([...Object.keys(owe), ...Object.values(owe).flatMap(o => Object.keys(o))])], out = [];
  ids.forEach((a, i) => ids.slice(i + 1).forEach(b => { const d = Math.round(((owe[a] || {})[b] || 0) - ((owe[b] || {})[a] || 0)); if (d > 0) out.push({ from: a, to: b, amount: d }); else if (d < 0) out.push({ from: b, to: a, amount: -d }); }));
  return out.sort((x, y) => y.amount - x.amount);
}
const settlePlan = g => g.noSimplify ? pairwise(g) : simplifyDebts(netBalances(g));
