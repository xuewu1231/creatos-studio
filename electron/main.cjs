/**
 * Electron Desktop Shell (Ready for macOS & Windows packaging)
 *
 * Launches the bundled local Node/Express backend (using Electron's userData directory
 * for local-first storage) and opens the built Vite React canvas inside a native window.
 *
 * To package for desktop:
 *   1. npm run build
 *   2. npm install -D electron electron-builder
 *   3. npx electron electron/main.cjs
 */
const { app, BrowserWindow, shell } = require('electron');
const path = require('node:path');
const { spawn } = require('node:child_process');

let mainWindow = null;
let serverProc = null;
const PORT = process.env.PORT || '3188';

function startBackend() {
  const serverEntry = path.resolve(__dirname, '../server/src/index.js');
  const dataDir = path.join(app.getPath('userData'), 'creatos-data');
  serverProc = spawn(process.execPath, [serverEntry], {
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT,
      CREATOS_DATA_DIR: dataDir,
    },
    stdio: 'inherit',
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1024,
    minHeight: 680,
    title: 'Creatos Studio',
    titleBarStyle: 'hiddenInset',
    backgroundColor: '#f7f6f2',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
    },
  });

  const targetUrl = process.env.ELECTRON_DEV_URL || `http://127.0.0.1:${PORT}`;
  mainWindow.loadURL(targetUrl);

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  if (!process.env.ELECTRON_DEV_URL) {
    startBackend();
    setTimeout(createWindow, 900);
  } else {
    createWindow();
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (serverProc) {
    serverProc.kill();
    serverProc = null;
  }
  if (process.platform !== 'darwin') app.quit();
});
