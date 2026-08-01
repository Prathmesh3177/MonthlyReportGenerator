import { BrowserWindow } from 'electron';
import path from 'path';
import fs from 'fs';

let overlayWindow: BrowserWindow | null = null;

function getPreloadPath(): string {
  const candidates = [
    path.join(__dirname, '../../preload.js'),
    path.join(__dirname, '../preload.js'),
    path.join(__dirname, '../../../dist/preload.js')
  ];

  return candidates.find((candidate) => fs.existsSync(candidate)) || candidates[0];
}

function getOverlayHtmlPath(): string {
  const candidates = [
    path.join(__dirname, '../../src/renderer/overlay/overlay.html'),
    path.join(__dirname, '../renderer/overlay.html'),
    path.join(__dirname, '../../overlay.html'),
    path.join(__dirname, '../../../dist/src/renderer/overlay/overlay.html')
  ];

  return candidates.find((candidate) => fs.existsSync(candidate)) || candidates[0];
}

export function getOverlayWindow(): BrowserWindow | null {
  return overlayWindow;
}

export function createOverlayWindow(isDev: boolean, devServerUrl?: string): BrowserWindow {
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    return overlayWindow;
  }

  overlayWindow = new BrowserWindow({
    width: 400,
    height: 520,
    frame: false,
    alwaysOnTop: true,
    transparent: true,
    skipTaskbar: true,
    resizable: false,
    show: false,
    webPreferences: {
      preload: getPreloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  if (isDev && devServerUrl) {
    overlayWindow.loadURL(`${devServerUrl}/src/renderer/overlay/overlay.html`).catch((err) => {
      console.error('Failed to load overlay dev URL:', err);
    });
  } else {
    const targetPath = getOverlayHtmlPath();
    overlayWindow.loadFile(targetPath).catch((err) => {
      console.error('Failed to load overlay HTML file:', err);
    });
  }

  overlayWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL) => {
    console.error(`Overlay failed to load ${validatedURL}: ${errorCode} ${errorDescription}`);
  });

  overlayWindow.webContents.on('console-message', (_event, level, message, line, sourceId) => {
    if (isDev) {
      console.log(`[overlay:${level}] ${message} (${sourceId}:${line})`);
    }
  });

  // Intercept Escape key natively in main process for instant close
  overlayWindow.webContents.on('before-input-event', (event, input) => {
    if (input.key === 'Escape' && input.type === 'keyDown') {
      event.preventDefault();
      closeOverlayWindow();
    }
  });

  overlayWindow.on('closed', () => {
    overlayWindow = null;
  });

  overlayWindow.on('blur', () => {
    if (overlayWindow && !overlayWindow.isDestroyed() && overlayWindow.isVisible()) {
      overlayWindow.hide();
    }
  });

  return overlayWindow;
}

export function toggleOverlayWindow(isDev: boolean = false, devServerUrl?: string): void {
  if (!overlayWindow || overlayWindow.isDestroyed()) {
    createOverlayWindow(isDev, devServerUrl);
  }

  if (!overlayWindow) return;

  if (overlayWindow.isVisible()) {
    overlayWindow.hide();
  } else {
    overlayWindow.center();
    overlayWindow.show();
    overlayWindow.focus();
  }
}

export function closeOverlayWindow(): void {
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.hide();
  }
}
