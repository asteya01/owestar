const { app, BrowserWindow } = require('electron');
process.env.SB_TEST = '1';
require('../main.js');
app.whenReady().then(() => setTimeout(async () => {
  const w = BrowserWindow.getAllWindows()[0];
  const js = s => w.webContents.executeJavaScript(s);
  try {
    console.log('desktop bridge:', await js("JSON.stringify({p:window.splitbirdDesktop.platform,v:window.splitbirdDesktop.version})"));
    const img = 'data:image/png;base64,' + require('fs').readFileSync(__dirname + '/receipt.png').toString('base64');
    const text = await js(`ocr(${JSON.stringify(img)}, ()=>{})`);
    const r = await js(`JSON.stringify(parseReceipt(${JSON.stringify(text)}))`);
    console.log('OCR in Electron:', r);
    await js("S.welcomed=true;go({v:'home'})");
    await new Promise(r => setTimeout(r, 500));
    require('fs').writeFileSync(__dirname + '/electron-home.png', (await w.webContents.capturePage()).toPNG());
    console.log('SMOKE OK');
  } catch (e) { console.log('SMOKE FAIL', e); }
  app.exit(0);
}, 2500));
