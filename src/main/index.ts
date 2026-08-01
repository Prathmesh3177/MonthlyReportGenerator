import { app, BrowserWindow, globalShortcut, session, Tray, Menu, nativeImage, ipcMain } from 'electron';
import path from 'path';
import fs from 'fs';
import { registerIpcHandlers } from './ipc/handlers';
import { createOverlayWindow, toggleOverlayWindow, closeOverlayWindow } from './overlay/overlayWindow';

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;
const DEV_SERVER_URL = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173';
const PRIMARY_SHORTCUT = 'CommandOrControl+Shift+Space';
const SHORTCUT_LABEL = process.platform === 'darwin' ? 'Cmd+Shift+Space' : 'Ctrl+Shift+Space';

function isDev(): boolean {
  return !app.isPackaged;
}

function getIconPath(): string {
  const candidates = [
    path.join(__dirname, '../../resources/icon.png'),
    path.join(__dirname, '../../../resources/icon.png'),
    path.join(process.resourcesPath || '', 'icon.png')
  ];
  return candidates.find((p) => fs.existsSync(p)) || candidates[0];
}

process.on('uncaughtException', (error) => {
  console.error('[Main] Uncaught Exception:', error);
});

process.on('unhandledRejection', (reason) => {
  console.error('[Main] Unhandled Rejection:', reason);
});

function createMainWindow(): BrowserWindow {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: 'WorkLogger AI',
    frame: false, // Frameless for custom titlebar
    autoHideMenuBar: true,
    show: false, // Don't show on creation — tray controls visibility
    icon: getIconPath(),
    webPreferences: {
      preload: path.join(__dirname, '../preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      require('electron').shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (mainWindow && url !== mainWindow.webContents.getURL()) {
      event.preventDefault();
    }
  });

  if (isDev()) {
    mainWindow.loadURL(DEV_SERVER_URL).catch((err) => {
      console.error('Failed to load Vite dev server:', DEV_SERVER_URL, err);
    });
  } else {
    const candidatePaths = [
      path.join(__dirname, '../../dist/index.html'),
      path.join(__dirname, '../renderer/index.html'),
      path.join(__dirname, '../index.html')
    ];
    const targetPath = candidatePaths.find((p) => fs.existsSync(p)) || candidatePaths[0];
    mainWindow.loadFile(targetPath).catch((err) => {
      console.error('Failed to load main index.html:', err);
    });
  }

  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL) => {
    console.error(`Main window failed to load ${validatedURL}: ${errorCode} ${errorDescription}`);
  });

  mainWindow.webContents.on('console-message', (_event, level, message, line, sourceId) => {
    if (isDev()) {
      console.log(`[renderer:${level}] ${message} (${sourceId}:${line})`);
    }
  });

  mainWindow.once('ready-to-show', () => {
    if (isDev() && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      mainWindow.focus();
    }
  });

  // Minimize to tray instead of closing
  mainWindow.on('close', (event) => {
    if (mainWindow && !isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  return mainWindow;
}

function showMainWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createMainWindow();
  }
  if (mainWindow) {
    mainWindow.show();
    mainWindow.focus();
  }
}

function createTray(): void {
  const iconPath = getIconPath();
  let trayIcon: Electron.NativeImage;

  try {
    trayIcon = nativeImage.createFromPath(iconPath);
    // Resize for tray (16x16 on Windows)
    trayIcon = trayIcon.resize({ width: 16, height: 16 });
  } catch {
    // Fallback: create a simple colored icon if file fails
    trayIcon = nativeImage.createEmpty();
  }

  tray = new Tray(trayIcon);
  tray.setToolTip(`WorkLogger AI — ${SHORTCUT_LABEL} to capture`);

  const contextMenu = Menu.buildFromTemplate([
    {
      label: '📝  Quick Capture',
      click: () => toggleOverlayWindow(isDev(), DEV_SERVER_URL),
      accelerator: PRIMARY_SHORTCUT
    },
    { type: 'separator' },
    {
      label: '🖥️  Open WorkLogger AI',
      click: () => showMainWindow()
    },
    {
      label: '⚙️  Settings',
      click: () => {
        showMainWindow();
        // Navigate to settings after window is ready
        if (mainWindow) {
          mainWindow.webContents.once('did-finish-load', () => {
            mainWindow?.webContents.executeJavaScript(
              "window.location.hash = '#/settings';"
            );
          });
          // If already loaded, navigate directly
          mainWindow.webContents.executeJavaScript(
            "window.location.hash = '#/settings';"
          ).catch(() => {});
        }
      }
    },
    { type: 'separator' },
    {
      label: '🚀  Start at Login',
      type: 'checkbox',
      checked: app.getLoginItemSettings().openAtLogin,
      click: (menuItem) => {
        app.setLoginItemSettings({
          openAtLogin: menuItem.checked,
          openAsHidden: true // Start hidden (tray only)
        });
      }
    },
    { type: 'separator' },
    {
      label: '❌  Quit WorkLogger AI',
      click: () => {
        isQuitting = true;
        app.quit();
      }
    }
  ]);

  tray.setContextMenu(contextMenu);

  // Double-click tray icon → open main window
  tray.on('double-click', () => {
    showMainWindow();
  });
}

function registerOverlayShortcuts(): void {
  const shortcuts = process.platform === 'darwin'
    ? [PRIMARY_SHORTCUT, 'Control+Shift+Space', 'CommandOrControl+Option+Space', 'CommandOrControl+Shift+O']
    : [PRIMARY_SHORTCUT, 'CommandOrControl+Alt+Space'];

  const registeredShortcuts = new Set<string>();

  shortcuts.forEach((accelerator) => {
    if (registeredShortcuts.has(accelerator)) return;

    const registered = globalShortcut.register(accelerator, () => {
      toggleOverlayWindow(isDev(), DEV_SERVER_URL);
    });

    if (registered) {
      registeredShortcuts.add(accelerator);
      console.log(`Registered global shortcut: ${accelerator}`);
    } else {
      console.warn(`Global shortcut ${accelerator} registration failed.`);
    }
  });

  if (registeredShortcuts.size === 0) {
    console.warn('No global overlay shortcut could be registered.');
  }
}

// Prevent multiple instances
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    // If user tries to launch again, show the existing window
    showMainWindow();
  });
}

app.whenReady().then(() => {
  // Set Content-Security-Policy session headers
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const scriptSrc = isDev()
      ? "script-src 'self' 'unsafe-eval' 'unsafe-inline'; "
      : "script-src 'self'; ";
    const connectSrc = isDev()
      ? "connect-src 'self' ws: http://127.0.0.1:* http://localhost:* https://api.openai.com http://localhost:11434; "
      : "connect-src 'self' https://api.openai.com http://localhost:11434; ";

    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [
          "default-src 'self'; " +
          scriptSrc +
          "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
          "font-src 'self' https://fonts.gstatic.com; " +
          connectSrc +
          "img-src 'self' data: file:;"
        ]
      }
    });
  });

  // Register IPC handlers
  registerIpcHandlers({
    toggleOverlay: () => toggleOverlayWindow(isDev(), DEV_SERVER_URL),
    closeOverlay: () => closeOverlayWindow()
  });

  // IPC to show main window from renderer
  ipcMain.handle('show-main-window', () => {
    showMainWindow();
  });

  // Create tray icon (always visible)
  createTray();

  // Create main window (hidden — starts in tray)
  createMainWindow();

  // Pre-create overlay window so shortcut response is instant
  createOverlayWindow(isDev(), DEV_SERVER_URL);

  // Global Shortcut: Cmd/Ctrl+Shift+Space toggles overlay window.
  registerOverlayShortcuts();

  app.on('activate', () => {
    showMainWindow();
  });
});

// Keep app running when all windows are closed (tray mode)
app.on('window-all-closed', () => {
  // Do NOT quit — we stay in system tray
});

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});
