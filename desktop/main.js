// 霧晴れ郵便局の Windows 版（Electron）。ゲーム本体（products/word-guild）を app:// で配り、縦長の窓で開く。
// ES モジュールと fetch を file:// で使えないため、専用のスキームを登録する。
const {app, BrowserWindow, protocol, net, Menu, screen, session} = require('electron');
const path = require('node:path');
const {pathToFileURL} = require('node:url');

const GAME = path.join(__dirname, 'game');
protocol.registerSchemesAsPrivileged([
  {scheme: 'app', privileges: {standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true}},
]);

function createWindow() {
  const work = screen.getPrimaryDisplay().workAreaSize;   // 低い画面のノートでもはみ出さない縦長
  const height = Math.min(900, work.height - 40);
  const win = new BrowserWindow({
    width: Math.round(Math.min(480, height * 0.55)), height, minWidth: 360, minHeight: 640,
    backgroundColor: '#1f2a44', title: '霧晴れ郵便局', autoHideMenuBar: true,
    webPreferences: {contextIsolation: true, sandbox: true},
  });
  win.loadURL('app://game/index.html?review=1');   // タイトルに「途中から見る」（審査用）を出す
  // 保存（localStorage）を早めにディスクへ書く。強制終了や電源断でも進捗を失いにくくする。
  const flush = () => { try { session.defaultSession.flushStorageData(); } catch { /* 次の機会に書く */ } };
  win.on('blur', flush);
  win.on('close', flush);
  setInterval(flush, 15000);
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  protocol.handle('app', request => {
    const {pathname} = new URL(request.url);
    const file = path.normalize(path.join(GAME, decodeURIComponent(pathname)));
    if (!file.startsWith(GAME)) return new Response('Not found', {status: 404});
    return net.fetch(pathToFileURL(file).toString());
  });
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('before-quit', () => { try { session.defaultSession.flushStorageData(); } catch { /* 終了は続ける */ } });
app.on('window-all-closed', () => app.quit());
