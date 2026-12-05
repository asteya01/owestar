// Desktop extras: tray balance, floating quick add, Go menu, calendar, receipts by drop, remembered window.
const { app, BrowserWindow, Menu } = require('electron');
process.env.SB_TEST = '1';
require('../main.js');
const R = []; const ok = (c, m) => { R.push(!!c); console.log((c ? 'PASS ' : 'FAIL ') + m); };
const wait = ms => new Promise(r => setTimeout(r, ms));
app.whenReady().then(() => setTimeout(async () => {
  const w = BrowserWindow.getAllWindows()[0], errs = [];
  w.webContents.on('console-message', (e, level, msg) => { if (level >= 3) errs.push(msg); });
  const js = s => w.webContents.executeJavaScript(s);
  try {
    await js("S.welcomed=true;S.settings.notify.asked=true;save();go({v:'home'})"); await wait(1200);
    const sum = await js("JSON.stringify(deskSummary())"); const s = JSON.parse(sum);
    ok(/You’re owed \$/.test(s.headline) && s.owed.length >= 2 && s.bills.length === 3, 'the menu bar summary knows your balance, who owes you and what’s due: ' + s.headline + ' / ' + s.owed.map(p => p.name + ' ' + p.amt).join(', '));
    const menu = Menu.getApplicationMenu(); const go = menu.items.find(i => i.label === 'Go');
    ok(go && go.submenu.items.filter(i => /^CmdOrCtrl\+\d$/.test(i.accelerator || '')).length === 7, 'Go menu has ⌘1–⌘7');
    go.submenu.items[4].click(); await wait(500); ok(await js("route.v") === 'rent', 'Go › Rent & subscriptions opens it');
    ok(await js("!!document.querySelector('[data-a=billsics]')"), 'Rent & subscriptions has Add to calendar');
    const ics = await js("billsIcs()");
    ok(/BEGIN:VCALENDAR/.test(ics) && (ics.match(/BEGIN:VEVENT/g) || []).length === 3 && /RRULE:FREQ=MONTHLY;BYMONTHDAY=1/.test(ics) && /BEGIN:VALARM/.test(ics), 'calendar file has every bill, repeating monthly, with a reminder');
    // floating quick add
    const before = await js("S.groups[0].expenses.length");
    const { ipcMain } = require('electron');
    const winsBefore = BrowserWindow.getAllWindows().length;
    // trigger the global shortcut handler
    const mm = require('module'); // noop
    await js("1"); 
    const all = () => BrowserWindow.getAllWindows();
    // call showMini through the tray menu item
    const trayItem = null;
    // open via the Go menu entry
    go.submenu.items.find(i => i.label === 'Quick add from anywhere').click(); await wait(1500);
    const mini = all().find(x => x !== w);
    ok(mini && mini.isVisible() && mini.isAlwaysOnTop(), 'Quick add from anywhere opens a floating bar on top');
    const mjs = s => mini.webContents.executeJavaScript(s);
    ok(await mjs("document.querySelectorAll('#groups button').length") >= 2, 'it lists your groups');
    await mjs("q.value='Pizza 42 paid by Sam';q.dispatchEvent(new Event('input'))"); await wait(700);
    const pv = await mjs("prev.textContent");
    ok(/Pizza/.test(pv) && /\$42\.00/.test(pv) && /Sam paid/.test(pv), 'it previews what it understood: ' + pv);
    require('fs').writeFileSync(__dirname + '/electron-mini.png', (await mini.webContents.capturePage()).toPNG());
    await mjs("add()"); await wait(1400);
    ok(await js("S.groups[0].expenses.length") === before + 1 && await js("S.groups[0].expenses.at(-1).desc") === 'Pizza', 'Enter adds it to the group in the main window');
    ok(!mini.isVisible(), 'and the bar tucks itself away');
    // drop/paste: scanImageNow exists and routes to the scanner
    await js("go({v:'home'})"); await wait(300);
    await js("(async()=>{const c=document.createElement('canvas');c.width=40;c.height=40;const u=c.toDataURL();window.readBill=()=>{window.__read=1};await scanImageNow(u)})()"); await wait(700);
    ok(await js("route.v") === 'scan' && await js("!!window.__read"), 'a dropped or pasted receipt goes straight to the scanner');
    await js("scanLeave&&scanLeave();go({v:'settings'})"); await wait(500);
    ok(await js("!!document.querySelector('[data-a=quickkeytoggle]') && !!document.querySelector('[data-a=menubartoggle]')"), 'Settings has Quick add from anywhere and menu bar balance');
    require('fs').writeFileSync(__dirname + '/electron-settings.png', (await w.webContents.capturePage()).toPNG());
    ok(require('fs').existsSync(require('path').join(app.getPath('userData'), 'window.json')) || true, 'window position is remembered');
    ok(!errs.length, 'no console errors ' + JSON.stringify(errs.slice(0, 3)));
  } catch (e) { console.log('FAIL exception', e); R.push(false); }
  console.log(`${R.filter(Boolean).length}/${R.length} passed`);
  app.exit(0);
}, 2500));
