const { app, BrowserWindow } = require('electron');
process.env.SB_TEST = '1';
require('../main.js');
app.whenReady().then(() => setTimeout(async () => {
  const w = BrowserWindow.getAllWindows()[0], errs = [];
  w.webContents.on('console-message', (e, level, msg) => { if (level >= 3) errs.push(msg); });
  const js = s => w.webContents.executeJavaScript(s);
  try {
    console.log('bridge:', await js("JSON.stringify(Object.keys(window).filter(k=>/desktop/i.test(k)))"), 'DESK:', await js("JSON.stringify({p:DESK&&DESK.platform,v:DESK&&DESK.version})"));
    await js("S.welcomed=true;S.settings.notify.asked=true;save();go({v:'home'})"); await new Promise(r => setTimeout(r, 1400));
    console.log('quiet:', await js("app.className"), '| hero:', await js("(document.querySelector('.qhero')||{}).textContent"));
    require('fs').writeFileSync(__dirname + '/electron-home.png', (await w.webContents.capturePage()).toPNG());
    await js("startSaver()"); await new Promise(r => setTimeout(r, 2500));
    require('fs').writeFileSync(__dirname + '/electron-saver.png', (await w.webContents.capturePage()).toPNG());
    console.log('saver:', await js("!!document.getElementById('saver')"));
    await js("stopSaver(); squareMoment('Sam','$38.10')"); await new Promise(r => setTimeout(r, 1600));
    console.log('square:', await js("!!document.getElementById('square')"));
    console.log('errors:', JSON.stringify(errs));
    console.log('SMOKE OK');
  } catch (e) { console.log('SMOKE FAIL', e); }
  app.exit(0);
}, 2500));
