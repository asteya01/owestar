// Unit tests for the money engine, categories and receipt reader. Run: npm test
const a = require('assert');
const L = require('../app/logic.js'), C = require('../app/cats.js');
global.me = g => g.members[0].id; global.document = { addEventListener() {} };
const { parseReceipt, parseAssign } = require('../app/scanner.js');
const sum = o => Object.values(o).reduce((x, y) => x + y, 0);
a.deepStrictEqual(Object.values(L.splitAmount(1000, 'equal', { a: 1, b: 1, c: 1 })).sort(), [333, 333, 334]);
a.strictEqual(sum(L.splitAmount(9999, 'percent', { a: 33.33, b: 33.33, c: 33.34 })), 9999);
a.deepStrictEqual(L.netBalances({ members: [{ id: 'a' }, { id: 'b' }], expenses: [{ amount: 1000, payers: { a: 700, b: 300 }, type: 'equal', values: { a: 1, b: 1 } }] }), { a: 200, b: -200 });
const s = L.splitItemized([{ price: 1500, who: ['s'] }, { price: 1800, who: ['y'] }, { price: 3000, who: ['y', 'a'] }, { price: 600, who: ['y', 's', 'a'] }], { tax: 552, tip: 1242 }, 8694);
a.deepStrictEqual(s, { y: 4410, s: 2142, a: 2142 });
for (const [t, k] of Object.entries({ 'ChatGPT Plus': 'ai', 'Claude Max': 'ai', 'Netflix': 'streaming', 'Gas bill': 'utilities', 'Property tax 2026': 'property_tax', 'Uber': 'rideshare', 'Xbox Game Pass': 'gaming' })) a.strictEqual(C.guessCategory(t), k, t);
const r = parseReceipt("LUIGI'S\nBurger 15.00\nWine 30.00\nSubtotal 45.00\nTax 3.60\nTip 8.00\nTOTAL 56.60\nVISA 56.60");
a.deepStrictEqual([r.items.length, r.tax, r.tip, r.total], [2, 360, 800, 5660]);
const g = { members: [{ id: 'y', name: 'You' }, { id: 's', name: 'Sam' }] };
parseAssign('Sam had the burger, we shared the wine', r.items, g);
a.deepStrictEqual(r.items.map(i => i.who.sort().join()), ['s', 's,y']);
console.log('All tests passed');
// Splitwise import keeps every balance to the cent; the "why" breakdown matches the balance.
{
  const vm = require('vm'), fs = require('fs');
  const ctx = vm.createContext({ console, Blob, TextEncoder, Response, btoa, document: { addEventListener() {} }, window: {} });
  for (const f of ['logic.js', 'cats.js', 'features.js']) vm.runInContext(fs.readFileSync(__dirname + '/../app/' + f, 'utf8').replace(/^const /gm, 'var ').replace(/^let /gm, 'var '), ctx);
  vm.runInContext('var S={customCats:[],me:{}};var uid=()=>Math.random().toString(36).slice(2);var DESK=null;var day=864e5;var paidBy=(e,id)=>payersOf(e)[id]||0;var share=(e,id)=>splitAmount(e.amount,e.type,e.values)[id]||0;', ctx);
  const csv = 'Date,Description,Category,Cost,Currency,Chris,Dana,Eli\n2026-10-01,Airbnb,Lodging,300.00,USD,200.00,-100.00,-100.00\n2026-10-02,"Dinner, downtown",Dining out,90.00,USD,-30.00,60.00,-30.00\n2026-10-03,Payment,Payment,40.00,USD,0.00,-40.00,40.00\n2026-10-05,Total balance, , ,USD,170.00,-80.00,-90.00\n';
  ctx.r = vm.runInContext(`importSplitwise(${JSON.stringify(csv)})`, ctx);
  a.deepStrictEqual(Object.values(vm.runInContext('netBalances(r.g)', ctx)), [17000, -8000, -9000]);
  a.strictEqual(vm.runInContext('explainRows(r.g, r.g.members[1].id).net', ctx), -8000);
}
console.log('Import and breakdown tests passed');
