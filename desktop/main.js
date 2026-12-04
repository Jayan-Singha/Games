// Wraps one game's index.html in a desktop window.
const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('path');
const game = require('./game.json');

function createWindow() {
  const win = new BrowserWindow({
    width: game.width || 640,
    height: game.height || 860,
    minWidth: 360,
    minHeight: 560,
    title: game.title,
    backgroundColor: game.background || '#17120d',
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true },
  });
  win.loadFile(path.join(__dirname, 'game', 'index.html'));
  // Open any outside links in the normal browser, never inside the game window.
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
}

Menu.setApplicationMenu(null);
app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
