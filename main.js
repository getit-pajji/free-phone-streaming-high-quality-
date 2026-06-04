/**
 * Streaming GetIt — Electron Main Process
 * 
 * Entry point for the desktop application. Responsibilities:
 *   1. Create a compact, dark-themed BrowserWindow.
 *   2. Resolve paths to bundled (bin/) or system-PATH scrcpy & adb binaries.
 *   3. Initialize AdbManager and StreamManager.
 *   4. Handle IPC requests from the renderer (via preload.js bridge).
 *   5. Forward real-time events (device changes, stream status) to renderer.
 *   6. Ensure clean shutdown: stop streams, stop polling, release locks.
 *   7. Enforce single-instance — prevent duplicate app windows.
 */

const { app, BrowserWindow, ipcMain, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const AdbManager = require('./src/adb-manager');
const StreamManager = require('./src/stream-manager');

// ── Constants ─────────────────────────────────────────────────────────────

/** Window dimensions — compact, mobile-like footprint. */
const WINDOW_WIDTH = 420;
const WINDOW_HEIGHT = 680;

/** Dark background matching the UI's deepest layer. */
const BG_COLOR = '#0a0a0f';

/** Device polling interval (ms). */
const POLL_INTERVAL = 2000;

// ── Globals ───────────────────────────────────────────────────────────────

/** @type {BrowserWindow|null} */
let mainWindow = null;

/** @type {AdbManager|null} */
let adbManager = null;

/** @type {StreamManager|null} */
let streamManager = null;

// ── Single Instance Lock ──────────────────────────────────────────────────
const gotLock = app.requestSingleInstanceLock();

if (!gotLock) {
  // Another instance is already running — focus it and quit this one.
  app.quit();
} else {
  app.on('second-instance', () => {
    // Someone tried to launch a second instance — focus our existing window.
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  // ── App Lifecycle ─────────────────────────────────────────────────────
  app.whenReady().then(() => {
    initialize();
  });
}

app.on('window-all-closed', () => {
  // On macOS apps typically stay open until Cmd+Q, but this is a
  // single-window utility — quit on close on all platforms.
  shutdown().then(() => app.quit());
});

app.on('before-quit', async (event) => {
  // Ensure we clean up before the process exits
  event.preventDefault();
  await shutdown();
  app.exit(0);
});

// ── Initialization ────────────────────────────────────────────────────────

function initialize() {
  // Remove the default menu bar entirely
  Menu.setApplicationMenu(null);

  // Resolve binary paths
  const { scrcpyPath, adbPath } = resolveBinaryPaths();
  log('info', `ADB path: ${adbPath}`);
  log('info', `scrcpy path: ${scrcpyPath}`);

  // Create managers
  adbManager = new AdbManager(adbPath);
  streamManager = new StreamManager(scrcpyPath, adbPath);

  // Create the main window
  createWindow();

  // Wire up IPC handlers
  registerIpcHandlers();

  // Wire up manager events → renderer forwarding
  registerEventForwarders();

  // Start polling for device changes
  adbManager.startPolling(POLL_INTERVAL, async (devices) => {
    // Enrich each device with detailed info
    const enriched = await Promise.all(
      devices.map(async (device) => {
        if (device.state !== 'device') return { ...device };
        try {
          const info = await adbManager.getDeviceInfo(device.serial);
          return { ...device, ...info };
        } catch {
          return { ...device };
        }
      }),
    );
    const connected = enriched.length > 0;
    sendToRenderer('device-change', { devices: enriched, connected });
    log('info', `Devices changed: ${enriched.length} device(s) connected`);
  });
}

// ── Window Creation ───────────────────────────────────────────────────────

function createWindow() {
  const windowOptions = {
    width: WINDOW_WIDTH,
    height: WINDOW_HEIGHT,
    resizable: false,
    backgroundColor: BG_COLOR,
    show: false, // Show after content loads to avoid white flash
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,  // Required for contextBridge
      nodeIntegration: false,  // Security: no Node access in renderer
      sandbox: false,          // Needed for preload to use require()
    },
  };

  // Set icon if one exists in the project
  const iconCandidates = [
    path.join(__dirname, 'assets', 'icon.png'),
    path.join(__dirname, 'assets', 'icon.ico'),
    path.join(__dirname, 'icon.png'),
    path.join(__dirname, 'icon.ico'),
  ];

  for (const candidate of iconCandidates) {
    if (fs.existsSync(candidate)) {
      windowOptions.icon = candidate;
      break;
    }
  }

  mainWindow = new BrowserWindow(windowOptions);

  // Load the renderer
  mainWindow.loadFile(path.join(__dirname, 'index.html'));

  // Show window once the renderer has finished painting
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Prevent navigation to external URLs inside the window
  mainWindow.webContents.on('will-navigate', (event) => {
    event.preventDefault();
  });

  // Clean up reference on close
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// ── Binary Path Resolution ────────────────────────────────────────────────

/**
 * Look for scrcpy and adb binaries in the following order:
 *   1. `bin/` subdirectory (bundled with the app)
 *   2. Fall back to bare executable names (rely on system PATH)
 * 
 * @returns {{scrcpyPath: string, adbPath: string}}
 */
function resolveBinaryPaths() {
  const binDir = path.join(__dirname, 'bin');

  // Platform-specific executable extension
  const ext = process.platform === 'win32' ? '.exe' : '';

  const scrcpyBundled = path.join(binDir, `scrcpy${ext}`);
  const adbBundled = path.join(binDir, `adb${ext}`);

  const scrcpyPath = fs.existsSync(scrcpyBundled) ? scrcpyBundled : `scrcpy${ext}`;
  const adbPath = fs.existsSync(adbBundled) ? adbBundled : `adb${ext}`;

  return { scrcpyPath, adbPath };
}

// ── IPC Handlers ──────────────────────────────────────────────────────────

function registerIpcHandlers() {
  /**
   * get-devices
   * Returns an enriched device list with full device info.
   */
  ipcMain.handle('get-devices', async () => {
    try {
      const devices = await adbManager.getDevices();

      // Enrich each device with detailed info (in parallel)
      const enriched = await Promise.all(
        devices.map(async (device) => {
          // Only fetch info for usable (authorized) devices
          if (device.state !== 'device') {
            return { ...device, info: null };
          }
          try {
            const info = await adbManager.getDeviceInfo(device.serial);
            return { ...device, ...info };
          } catch {
            return { ...device };
          }
        }),
      );

      return enriched;
    } catch (err) {
      log('error', `get-devices failed: ${err.message}`);
      return [];
    }
  });

  /**
   * start-stream
   * Start a scrcpy stream with the given configuration.
   */
  ipcMain.handle('start-stream', async (_event, config) => {
    try {
      if (!config || typeof config !== 'object') {
        return { success: false, message: 'Invalid stream configuration.' };
      }

      log('info', `Starting stream: ${JSON.stringify(config)}`);
      const result = streamManager.startStream(config);
      return result;
    } catch (err) {
      log('error', `start-stream failed: ${err.message}`);
      return { success: false, message: err.message };
    }
  });

  /**
   * stop-stream
   * Stop all active scrcpy processes.
   */
  ipcMain.handle('stop-stream', async () => {
    try {
      log('info', 'Stopping stream...');
      const result = await streamManager.stopStream();
      return result;
    } catch (err) {
      log('error', `stop-stream failed: ${err.message}`);
      return { success: false, message: err.message };
    }
  });

  /**
   * get-stream-status
   * Return current streaming state.
   */
  ipcMain.handle('get-stream-status', () => {
    return streamManager.getStatus();
  });

  /**
   * open-external
   * Open a URL in the user's default browser (e.g. GitHub links).
   */
  ipcMain.handle('open-external', async (_event, url) => {
    if (typeof url !== 'string' || !url.startsWith('http')) {
      log('warn', `Blocked open-external for non-http URL: ${url}`);
      return;
    }
    try {
      await shell.openExternal(url);
    } catch (err) {
      log('error', `open-external failed: ${err.message}`);
    }
  });
}

// ── Event Forwarding (Managers → Renderer) ────────────────────────────────

function registerEventForwarders() {
  // ── Stream events ───────────────────────────────────────────────────
  streamManager.on('started', (info) => {
    sendToRenderer('stream-status', { status: 'started', ...info });
    log('info', `Stream started (PID: ${info.pid}, ${info.resolution} @ ${info.fps}fps)`);
  });

  streamManager.on('stopped', (info) => {
    sendToRenderer('stream-status', { status: 'stopped', ...info });
    log('info', `Stream stopped (reason: ${info.reason})`);
  });

  streamManager.on('error', (error) => {
    sendToRenderer('stream-error', error);
    log('error', `Stream error: ${error.message}`);
  });

  streamManager.on('log', (logEntry) => {
    sendToRenderer('log', logEntry);
    log(logEntry.level || 'info', `[scrcpy][${logEntry.source}] ${logEntry.message}`);
  });

  // ── ADB errors ─────────────────────────────────────────────────────
  adbManager.on('error', (error) => {
    sendToRenderer('log', {
      level: 'error',
      source: 'adb',
      message: error.message,
    });
    log('warn', `ADB error: ${error.message}`);
  });
}

// ── Utilities ─────────────────────────────────────────────────────────────

/**
 * Send a message to the renderer process via its webContents.
 * Silently no-ops if the window has been destroyed.
 */
function sendToRenderer(channel, data) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, data);
  }
}

/**
 * Simple structured logger for the main process.
 * Timestamps are ISO 8601.
 */
function log(level, message) {
  const timestamp = new Date().toISOString();
  const prefix = `[main][${level.toUpperCase()}]`;
  const formatted = `${prefix} ${timestamp} — ${message}`;

  switch (level) {
    case 'error':
      console.error(formatted);
      break;
    case 'warn':
      console.warn(formatted);
      break;
    default:
      console.log(formatted);
  }

  // Also forward to renderer for the in-app log panel
  sendToRenderer('log', { level, message, timestamp });
}

// ── Shutdown ──────────────────────────────────────────────────────────────

/** Track whether we've already cleaned up to avoid double-runs. */
let hasShutdown = false;

async function shutdown() {
  if (hasShutdown) return;
  hasShutdown = true;

  log('info', 'Shutting down...');

  try {
    if (streamManager) {
      await streamManager.destroy();
    }
  } catch (err) {
    console.error('Error stopping streams during shutdown:', err);
  }

  try {
    if (adbManager) {
      adbManager.destroy();
    }
  } catch (err) {
    console.error('Error stopping ADB polling during shutdown:', err);
  }
}
