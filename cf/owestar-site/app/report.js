/* Trip reports: one clean, printable page per group. Who paid what, what everyone's share was, where the money
   went, and the fewest payments to settle. Saved as a real PDF on desktop; printed to PDF in a browser. */

function reportHTML(g) {
  const cur = g.cur, M = c => esc(formatMoney(c, cur));
  const real = g.expenses.filter(e => !e.settle), pays = g.expenses.filter(e => e.settle);
  const total = real.reduce((a, e) => a + e.amount, 0);
  const people = g.members.map(m => {
    const paid = real.reduce((a, e) => a + (payersOf(e)[m.id] || 0), 0), owes = real.reduce((a, e) => a + share(e, m.id), 0);
    return { m, paid, owes };
  });
  const net = netBalances(g), plan = settlePlan(g);
  const cats = {}; real.forEach(e => { cats[e.cat || 'general'] = (cats[e.cat || 'general'] || 0) + e.amount; });
  const catRows = Object.entries(cats).sort((a, b) => b[1] - a[1]);
  const dates = real.map(e => e.date).sort((a, b) => a - b);
  const span = g.trip && g.trip.start ? `${fmtD(new Date(g.trip.start + 'T12:00').getTime())}${g.trip.end ? ' – ' + fmtD(new Date(g.trip.end + 'T12:00').getTime()) : ''}` : dates.length ? `${fmtD(dates[0])} – ${fmtD(dates[dates.length - 1])}` : '';
  const days = dates.length ? Math.max(1, Math.round((dates[dates.length - 1] - dates[0]) / 864e5) + 1) : 0;
  const big = [...real].sort((a, b) => b.amount - a.amount)[0];
  const nm = id => esc(name(g, id));
  const palette = ['#2F7BFF', '#E8772E', '#1FAF6A', '#A64DF0', '#E5476F', '#1AA6C9', '#C08A00', '#5E5CE6', '#0F8F7A', '#8A918B'];
  // a simple donut chart, drawn as SVG so it prints sharply
  let acc = 0; const R = 54, C = 2 * Math.PI * R;
  const donut = `<svg viewBox="0 0 140 140" width="140" height="140" role="img" aria-label="Spending by category">${catRows.map(([, v], i) => { const len = total ? v / total * C : 0; const s = `<circle cx="70" cy="70" r="${R}" fill="none" stroke="${palette[i % palette.length]}" stroke-width="22" stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}" stroke-dashoffset="${(-acc).toFixed(2)}" transform="rotate(-90 70 70)"/>`; acc += len; return s; }).join('')}<text x="70" y="66" text-anchor="middle" font-size="11" fill="#667085">Total</text><text x="70" y="84" text-anchor="middle" font-size="15" font-weight="700" fill="#101828">${M(total)}</text></svg>`;
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(g.name)} · Owestar report</title><style>
  @page{size:Letter;margin:16mm 14mm}
  *{box-sizing:border-box}body{margin:0;font:12.5px/1.5 Inter,-apple-system,'Segoe UI',Roboto,sans-serif;color:#101828;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .top{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #101828;padding-bottom:14px;margin-bottom:18px}
  h1{font-size:28px;letter-spacing:-.02em;margin:0}.sub{color:#667085;margin-top:2px}.brand{text-align:right;color:#667085;font-size:11px}.brand b{display:block;font-size:17px;color:#2b2638;letter-spacing:-.04em;font-weight:700}
  .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:20px}.kpi{border:1px solid #e4e7ec;border-radius:10px;padding:10px 12px}.kpi small{display:block;color:#667085;font-size:10.5px;text-transform:uppercase;letter-spacing:.06em}.kpi b{font-size:18px}
  h2{font-size:14px;margin:22px 0 8px;text-transform:uppercase;letter-spacing:.06em;color:#344054}
  table{width:100%;border-collapse:collapse}th{text-align:left;font-size:10.5px;text-transform:uppercase;letter-spacing:.05em;color:#667085;border-bottom:1px solid #d0d5dd;padding:6px 8px}td{padding:6px 8px;border-bottom:1px solid #f2f4f7;vertical-align:top}.r{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
  .pos{color:#067647;font-weight:700}.neg{color:#b42318;font-weight:700}.muted{color:#667085}
  .two{display:grid;grid-template-columns:150px 1fr;gap:18px;align-items:center}.bar{height:8px;border-radius:4px;background:#f2f4f7;overflow:hidden}.bar i{display:block;height:100%}
  .plan{display:flex;flex-direction:column;gap:6px}.pay{display:flex;justify-content:space-between;border:1px solid #e4e7ec;border-radius:8px;padding:8px 12px;font-size:13px}.pay b{font-variant-numeric:tabular-nums}
  .sq{border:1px dashed #12b76a;color:#067647;border-radius:8px;padding:10px 12px}
  tr{page-break-inside:avoid}.foot{margin-top:26px;padding-top:10px;border-top:1px solid #e4e7ec;color:#98a2b3;font-size:10.5px;display:flex;justify-content:space-between}
  </style></head><body>
  <div class="top"><div><h1>${esc(g.name)}</h1><div class="sub">${esc(span)}${span ? ' · ' : ''}${g.members.length} people · ${real.length} expense${real.length === 1 ? '' : 's'}</div></div><div class="brand"><b><span style="display:inline-flex;vertical-align:middle;margin-right:6px">${owMark(20)}</span> owestar</b>Trip report · ${fmtD(Date.now())}</div></div>
  <div class="kpis"><div class="kpi"><small>Total spent</small><b>${M(total)}</b></div><div class="kpi"><small>Per person</small><b>${M(g.members.length ? Math.round(total / g.members.length) : 0)}</b></div><div class="kpi"><small>${days > 1 ? 'Per day' : 'Expenses'}</small><b>${days > 1 ? M(Math.round(total / days)) : real.length}</b></div><div class="kpi"><small>Biggest</small><b>${big ? M(big.amount) : '—'}</b>${big ? `<div class="muted" style="font-size:10.5px">${esc(big.desc)}</div>` : ''}</div></div>
  <h2>Who paid, and what they owe</h2>
  <table><thead><tr><th>Person</th><th class="r">Paid</th><th class="r">Their share</th><th class="r">Balance</th></tr></thead><tbody>
  ${people.map(({ m, paid, owes }) => { const n = net[m.id] || 0; return `<tr><td>${esc(m.name)}</td><td class="r">${M(paid)}</td><td class="r">${M(owes)}</td><td class="r ${n > 0 ? 'pos' : n < 0 ? 'neg' : 'muted'}">${n > 0 ? 'gets back ' + M(n) : n < 0 ? 'owes ' + M(-n) : 'square'}</td></tr>`; }).join('')}
  </tbody></table>
  <h2>Settle up</h2>
  ${plan.length ? `<div class="plan">${plan.map(t => `<div class="pay"><span>${nm(t.from)} pays ${nm(t.to)}</span><b>${M(t.amount)}</b></div>`).join('')}</div><div class="muted" style="margin-top:6px">${plan.length} payment${plan.length === 1 ? '' : 's'} settles everyone${pays.length ? `, after ${pays.length} already made` : ''}.</div>` : `<div class="sq">Everyone is square. Nothing left to pay.</div>`}
  ${catRows.length ? `<h2>Where the money went</h2><div class="two">${donut}<table><tbody>${catRows.map(([k, v], i) => `<tr><td style="width:40%"><span style="display:inline-block;width:9px;height:9px;border-radius:3px;background:${palette[i % palette.length]};margin-right:6px"></span>${esc(catOf(k).label)}</td><td style="width:38%"><div class="bar"><i style="width:${total ? (v / total * 100).toFixed(1) : 0}%;background:${palette[i % palette.length]}"></i></div></td><td class="r">${M(v)}</td><td class="r muted">${total ? Math.round(v / total * 100) : 0}%</td></tr>`).join('')}</tbody></table></div>` : ''}
  <h2>Every expense</h2>
  <table><thead><tr><th>Date</th><th>What</th><th>Paid by</th><th>Split</th><th class="r">Amount</th></tr></thead><tbody>
  ${[...g.expenses].sort((a, b) => a.date - b.date).map(e => { const sh = (() => { try { return splitAmount(e.amount, e.type, e.values); } catch (x) { return {}; } })(), who = Object.keys(sh).filter(id => sh[id] > 0);
    return e.settle ? `<tr class="muted"><td>${fmtD(e.date)}</td><td>Payment</td><td>${nm(mainPayer(e))} → ${nm(Object.keys(e.values)[0])}</td><td></td><td class="r">${M(e.amount)}</td></tr>`
      : `<tr><td>${fmtD(e.date)}</td><td>${esc(e.desc)}${e.notes ? `<div class="muted" style="font-size:10.5px">${esc(e.notes)}</div>` : ''}</td><td>${Object.keys(payersOf(e)).map(nm).join(', ')}</td><td class="muted">${who.length === g.members.length ? 'Everyone' : who.map(nm).join(', ')}${e.type !== 'equal' ? ` · ${esc(TYPES[e.type] || MORE_TYPES[e.type] || e.type)}` : ''}</td><td class="r">${M(e.amount)}</td></tr>`; }).join('')}
  </tbody></table>
  <div class="foot"><span>Made with Owestar · Everyone square, every time.</span><span>Amounts in ${esc(cur || '$')}</span></div>
  </body></html>`;
}
const fmtD = t => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

async function saveReport(g) {
  const html = reportHTML(g), name = `${g.name} – Owestar report`;
  if (DESK && DESK.savePdf) {
    say('Making your PDF…');
    try { const where = await DESK.savePdf(html, name); if (where) say('Report saved'); } catch (e) { say('Couldn’t make the PDF. Try again.'); }
    return;
  }
  const w = window.open('', '_blank');
  if (!w) { download(`${name}.html`, html, 'text/html'); return say('Saved the report. Open it and print to PDF.'); }
  w.document.open(); w.document.write(html); w.document.close(); setTimeout(() => { try { w.focus(); w.print(); } catch (e) { /* user can print themselves */ } }, 400);
}
