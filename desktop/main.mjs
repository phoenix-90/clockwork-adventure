import { join } from 'node:path';
import { app, BrowserWindow, dialog, Menu, utilityProcess } from 'electron';

/**
 * The desktop app: a window around the game in this folder. It plays the files as they are now, not a
 * finished build, so a saved change shows up at once.
 */
const folder = import.meta.dirname;
const icon = join(folder, 'icon.ico');

/** Starts the game's server, which ends with the app. Gives the address of the game. */
function startServer() {
  return new Promise((resolve, reject) => {
    const server = utilityProcess.fork(join(folder, 'server.mjs'));
    server.on('message', ({ address, problem }) => (address ? resolve(address) : reject(new Error(problem))));
    server.on('exit', () => reject(new Error('The server of the game stopped.')));
  });
}

function openWindow() {
  const window = new BrowserWindow({ show: false, backgroundColor: '#14100c', icon, title: 'Clockwork Adventure' });
  window.maximize();
  // The game asks browsers to stay while Ctrl is held, or Ctrl + W would close the tab. The app has no
  // such shortcut, and the question would only stop it from closing and from showing changes.
  window.webContents.on('will-prevent-unload', (event) => event.preventDefault());
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  return window;
}

async function start() {
  await app.whenReady();
  // The menu has shortcuts such as Ctrl + W and Ctrl + R, which are keys for playing here.
  Menu.setApplicationMenu(null);
  const window = openWindow();
  app.on('second-instance', () => {
    if (window.isMinimized()) window.restore();
    window.focus();
  });
  try {
    const address = await startServer();
    // Loading is cut short when a file is saved at this moment. The page then loads again by itself.
    if (!window.isDestroyed()) window.loadURL(address).catch(() => {});
  } catch (error) {
    dialog.showErrorBox('Clockwork Adventure could not start', error.message);
    app.quit();
  }
}

app.setAppUserModelId('clockwork-adventure');
app.on('window-all-closed', () => app.quit());
if (app.requestSingleInstanceLock()) void start();
else app.quit();
