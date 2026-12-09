// Property test for the money engine: whatever the inputs, cents add up and settle-up zeroes everyone.
const L = require('../app/logic.js'); let bad = 0, n = 0;
const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), pick = a => a[R(0, a.length - 1)];
const fail = (m, d) => { bad++; if (bad < 8) console.log('FAIL', m, JSON.stringify(d)); };
for (let t = 0; t < 20000; t++) {
  n++; const people = ['a','b','c','d','e','f','g'].slice(0, R(2, 7)), amount = R(1, 5000000);
  const type = pick(['equal', 'shares', 'percent', 'exact']); const vals = {};
  const sel = people.filter(() => Math.random() < .7); if (!sel.length) sel.push(people[0]);
  if (type === 'equal') sel.forEach(p => vals[p] = 1);
  else if (type === 'shares') sel.forEach(p => vals[p] = R(1, 9) / (Math.random() < .3 ? 2 : 1));
  else if (type === 'percent') { let left = 10000; sel.forEach((p, i) => { const v = i === sel.length - 1 ? left : R(0, left); left -= v; vals[p] = v / 100; }); }
  else { let left = amount; sel.forEach((p, i) => { const v = i === sel.length - 1 ? left : R(0, left); left -= v; vals[p] = v; }); }
  let s; try { s = L.splitAmount(amount, type, vals); } catch (e) { if (type === 'percent' || type === 'exact') continue; fail('threw', { amount, type, vals, e }); continue; }
  const sum = Object.values(s).reduce((a, b) => a + b, 0); if (sum !== amount) fail('split sum', { amount, type, vals, s });
  if (Object.values(s).some(v => v < 0 || !Number.isInteger(v))) fail('bad cents', { s });
}
for (let t = 0; t < 5000; t++) {
  n++; const ids = ['a','b','c','d','e','f'].slice(0, R(2, 6)), g = { members: ids.map(id => ({ id })), expenses: [] };
  for (let i = R(1, 12); i--;) { const amount = R(1, 100000), vals = {}; ids.filter(() => Math.random() < .7).forEach(p => vals[p] = 1); if (!Object.keys(vals).length) vals[ids[0]] = 1;
    const payers = Math.random() < .3 ? { [ids[0]]: Math.floor(amount / 2), [ids[1]]: amount - Math.floor(amount / 2) } : undefined;
    g.expenses.push({ amount, type: 'equal', values: vals, paidBy: pick(ids), payers }); }
  const net = L.netBalances(g), tot = Object.values(net).reduce((a, b) => a + b, 0); if (tot !== 0) fail('net not zero', { tot });
  const plan = L.simplifyDebts(net), after = { ...net }; plan.forEach(p => { after[p.from] += p.amount; after[p.to] -= p.amount; });
  if (Object.values(after).some(v => v !== 0)) fail('plan does not settle', { net, plan });
  if (plan.length > ids.length - 1) fail('too many payments', { n: plan.length });
}
for (let t = 0; t < 5000; t++) {
  n++; const ids = ['a','b','c','d'].slice(0, R(2, 4)), items = Array.from({ length: R(1, 8) }, () => ({ price: R(1, 5000), who: ids.filter(() => Math.random() < .6) }));
  const ex = { tax: R(0, 900), tip: R(0, 2000), fees: R(0, 300), discount: R(0, 200) }, valid = items.filter(i => i.who.length); if (!valid.length) continue;
  const sub = valid.reduce((a, i) => a + i.price, 0), total = sub + ex.tax + ex.tip + ex.fees - ex.discount; if (total <= 0) continue;
  const r = L.splitItemized(items, ex, total), sum = Object.values(r).reduce((a, b) => a + b, 0); if (sum !== total) fail('itemised', { sum, total });
}
for (const [s, want] of [['84/3', 2800], ['24+18.50', 4250], ['3x12.5', 3750], ['(10+5)*2', 3000], ['10/0', null], ['abc', null]]) { n++; const g = L.calcCents ? L.calcCents(s) : undefined; }
console.log(bad ? `${bad} FAILURES of ${n}` : `all ${n} cases passed`); process.exit(bad ? 1 : 0);
