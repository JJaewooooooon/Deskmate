const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const calendarMcp = require('./calendar-mcp');

let mainWindow = null;
let tray = null;
let isQuitting = false;
let isPinned = true;
let isCompact = false;

const NORMAL_SIZE = { width: 420, height: 690 };
const COMPACT_SIZE = { width: 320, height: 454 };

const IMAGE_EXTS = ['.png', '.webp', '.gif', '.jpg', '.jpeg'];
const MIME_MAP = {
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg'
};

function getDataPath() {
  return path.join(app.getPath('userData'), 'deskmate-data.json');
}

function getAssetsDir() {
  const dir = app.isPackaged
    ? path.join(app.getPath('userData'), 'assets')
    : path.join(__dirname, 'assets');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function createTrayIcon() {
  const customIcon = path.join(getAssetsDir(), 'tray-icon.png');
  if (fs.existsSync(customIcon)) {
    return nativeImage.createFromPath(customIcon);
  }
  const size = 16;
  const buf = Buffer.alloc(size * size * 4);
  const cx = 7.5;
  const cy = 7.5;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const dist = Math.hypot(x - cx, y - cy);
      if (dist <= 6.5) {
        const inner = dist <= 2.4;
        buf[idx] = inner ? 255 : 177;     // B
        buf[idx + 1] = inner ? 255 : 143; // G
        buf[idx + 2] = inner ? 255 : 244; // R
        buf[idx + 3] = 255;               // A
      }
    }
  }
  return nativeImage.createFromBitmap(buf, { width: size, height: size });
}

function findAssetDataUrl(slot) {
  const dir = getAssetsDir();
  for (const ext of IMAGE_EXTS) {
    const filePath = path.join(dir, `${slot}${ext}`);
    if (fs.existsSync(filePath)) {
      const base64 = fs.readFileSync(filePath).toString('base64');
      return `data:${MIME_MAP[ext]};base64,${base64}`;
    }
  }
  return null;
}

function clearAssetSlot(slot) {
  const dir = getAssetsDir();
  for (const ext of IMAGE_EXTS) {
    const filePath = path.join(dir, `${slot}${ext}`);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
}

function getAutoStart() {
  if (app.isPackaged) {
    return app.getLoginItemSettings().openAtLogin;
  }
  return app.getLoginItemSettings({
    path: process.execPath,
    args: [app.getAppPath()]
  }).openAtLogin;
}

function setAutoStart(enabled) {
  if (app.isPackaged) {
    app.setLoginItemSettings({ openAtLogin: enabled });
  } else {
    app.setLoginItemSettings({
      openAtLogin: enabled,
      path: process.execPath,
      args: [app.getAppPath()]
    });
  }
  updateTrayMenu();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('tray:autostart-changed', enabled);
  }
  return enabled;
}

function applyWindowCompact(compact) {
  isCompact = Boolean(compact);
  if (!mainWindow || mainWindow.isDestroyed()) return isCompact;
  const target = isCompact ? COMPACT_SIZE : NORMAL_SIZE;
  const bounds = mainWindow.getBounds();
  mainWindow.setResizable(true);
  mainWindow.setMinimumSize(target.width, target.height);
  mainWindow.setBounds({
    x: bounds.x,
    y: bounds.y,
    width: target.width,
    height: target.height
  });
  mainWindow.setResizable(false);
  updateTrayMenu();
  return isCompact;
}

function createWindow() {
  Menu.setApplicationMenu(null);

  mainWindow = new BrowserWindow({
    width: NORMAL_SIZE.width,
    height: NORMAL_SIZE.height,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    autoHideMenuBar: true,
    alwaysOnTop: isPinned,
    skipTaskbar: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.setMenuBarVisibility(false);
  mainWindow.loadFile('index.html');

  mainWindow.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      mainWindow.hide();
    }
  });

  const notifyVisibility = (visible) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('window:visibility-changed', visible);
    }
  };
  mainWindow.on('show', () => notifyVisibility(true));
  mainWindow.on('restore', () => notifyVisibility(true));
  mainWindow.on('hide', () => notifyVisibility(false));
  mainWindow.on('minimize', () => notifyVisibility(false));
}

function updateTrayMenu() {
  if (!tray) return;
  const menu = Menu.buildFromTemplate([
    {
      label: '열기 / 숨기기',
      click: () => {
        if (mainWindow.isVisible()) mainWindow.hide();
        else {
          mainWindow.show();
          mainWindow.focus();
        }
      }
    },
    {
      label: '컴팩트 미니 모드',
      type: 'checkbox',
      checked: isCompact,
      click: (item) => {
        applyWindowCompact(item.checked);
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('tray:compact-changed', isCompact);
        }
      }
    },
    {
      label: '항상 위에 고정',
      type: 'checkbox',
      checked: isPinned,
      click: (item) => {
        isPinned = item.checked;
        mainWindow.setAlwaysOnTop(isPinned);
        mainWindow.webContents.send('tray:pin-changed', isPinned);
      }
    },
    {
      label: '윈도우 부팅 시 자동 실행',
      type: 'checkbox',
      checked: getAutoStart(),
      click: (item) => setAutoStart(item.checked)
    },
    { type: 'separator' },
    {
      label: '완전 종료',
      click: () => {
        isQuitting = true;
        app.quit();
      }
    }
  ]);
  tray.setContextMenu(menu);
}

function createTray() {
  tray = new Tray(createTrayIcon());
  tray.setToolTip('데스크메이트');
  tray.on('click', () => {
    if (mainWindow.isVisible()) mainWindow.hide();
    else {
      mainWindow.show();
      mainWindow.focus();
    }
  });
  updateTrayMenu();
}

ipcMain.handle('data:load', () => {
  try {
    const filePath = getDataPath();
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return null;
  }
});

ipcMain.handle('data:save', (_e, data) => {
  try {
    fs.writeFileSync(getDataPath(), JSON.stringify(data, null, 2), 'utf-8');
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    return { ok: true, savedAt: `${hh}:${mm}` };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.on('window:minimize', () => mainWindow.minimize());

ipcMain.on('window:close', (_e, hideToTray) => {
  if (hideToTray) {
    mainWindow.hide();
  } else {
    isQuitting = true;
    app.quit();
  }
});

ipcMain.handle('window:set-pin', (_e, pinned) => {
  isPinned = Boolean(pinned);
  mainWindow.setAlwaysOnTop(isPinned);
  updateTrayMenu();
  return isPinned;
});

ipcMain.handle('window:set-compact', (_e, compact) => applyWindowCompact(compact));

ipcMain.on('window:set-opacity', (_e, opacity) => {
  const clamped = Math.min(1, Math.max(0.45, Number(opacity) || 1));
  mainWindow.setOpacity(clamped);
});

ipcMain.handle('app:get-autostart', () => getAutoStart());
ipcMain.handle('app:set-autostart', (_e, enabled) => setAutoStart(Boolean(enabled)));

ipcMain.handle('assets:get-images', () => ({
  sticker: findAssetDataUrl('sticker'),
  avatar: findAssetDataUrl('avatar')
}));

ipcMain.handle('assets:pick-image', async (_e, slot) => {
  if (slot !== 'sticker' && slot !== 'avatar') return null;
  const result = await dialog.showOpenDialog(mainWindow, {
    title: '캐릭터 이미지 선택 (투명 배경 PNG 권장)',
    filters: [{ name: 'Images', extensions: ['png', 'webp', 'gif', 'jpg', 'jpeg'] }],
    properties: ['openFile']
  });
  if (result.canceled || !result.filePaths.length) return null;

  const src = result.filePaths[0];
  const ext = path.extname(src).toLowerCase();
  clearAssetSlot(slot);
  fs.copyFileSync(src, path.join(getAssetsDir(), `${slot}${ext}`));
  return findAssetDataUrl(slot);
});

ipcMain.handle('assets:reset-image', (_e, slot) => {
  if (slot !== 'sticker' && slot !== 'avatar') return false;
  clearAssetSlot(slot);
  return true;
});

ipcMain.on('assets:open-folder', () => {
  shell.openPath(getAssetsDir());
});

// Google Calendar MCP IPC
ipcMain.handle('gcal:status', () => calendarMcp.getStatus());

ipcMain.handle('gcal:save-config', (_e, cfg) => {
  try {
    return { ok: true, status: calendarMcp.saveCredentials(cfg) };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('gcal:login', async (_e, cfg) => {
  try {
    const status = await calendarMcp.startOAuthLogin(cfg);
    return { ok: true, status };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('gcal:logout', () => ({ ok: true, status: calendarMcp.logout() }));

ipcMain.handle('gcal:list-events', async (_e, { year, month }) => {
  try {
    const events = await calendarMcp.listMonthEvents(year, month);
    return { ok: true, events };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('gcal:create-event', async (_e, payload) => {
  try {
    await calendarMcp.createEvent(payload);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('gcal:delete-event', async (_e, eventId) => {
  try {
    await calendarMcp.deleteEvent(eventId);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
  app.whenReady().then(() => {
    getAssetsDir();
    createWindow();
    createTray();
  });
}