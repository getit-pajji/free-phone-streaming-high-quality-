/**
 * Streaming GetIt — Electron Preload Script
 * 
 * Bridges the renderer process (UI) with the main process via contextBridge.
 * Exposes a safe, structured `window.phoneStream` API that the renderer uses
 * to control device detection, streaming, and receive real-time events.
 * 
 * Security: Only whitelisted IPC channels are exposed — no arbitrary access
 * to Node.js or Electron internals from the renderer.
 */

const { contextBridge, ipcRenderer } = require('electron');

/**
 * Channel whitelist — prevents the renderer from listening on or invoking
 * channels outside this set, even if a future code change adds new IPC
 * handlers in main.js.
 */
const INVOKE_CHANNELS = [
  'get-devices',
  'start-stream',
  'stop-stream',
  'get-stream-status',
  'open-external',
];

const LISTEN_CHANNELS = [
  'device-change',
  'stream-status',
  'stream-error',
  'log',
];

/**
 * Safely wrap ipcRenderer.invoke with channel validation.
 * Returns a rejected promise if the channel is not whitelisted.
 */
function safeInvoke(channel, ...args) {
  if (!INVOKE_CHANNELS.includes(channel)) {
    return Promise.reject(new Error(`Blocked IPC invoke on unknown channel: ${channel}`));
  }
  return ipcRenderer.invoke(channel, ...args);
}

/**
 * Safely wrap ipcRenderer.on with channel validation.
 * Returns a cleanup function that removes the listener.
 */
function safeOn(channel, callback) {
  if (!LISTEN_CHANNELS.includes(channel)) {
    console.warn(`Blocked IPC listener on unknown channel: ${channel}`);
    return () => {}; // no-op cleanup
  }

  // Wrap the callback so we strip the IPC event object — the renderer
  // should never see Electron internals.
  const wrappedCallback = (_event, ...args) => callback(...args);
  ipcRenderer.on(channel, wrappedCallback);

  // Return a function that removes this specific listener
  return () => ipcRenderer.removeListener(channel, wrappedCallback);
}

// ---------------------------------------------------------------------------
// Expose `window.phoneStream` to the renderer process
// ---------------------------------------------------------------------------
contextBridge.exposeInMainWorld('phoneStream', {
  // ── Methods (renderer → main) ──────────────────────────────────────────

  /**
   * Get the list of connected ADB devices with full device info.
   * @returns {Promise<Array<{serial, model, product, transportId, brand, androidVersion, sdkVersion, screenResolution}>>}
   */
  getDevices: () => safeInvoke('get-devices'),

  /**
   * Start a scrcpy stream with the given configuration.
   * @param {Object} config
   * @param {string} config.resolution  – Quality preset key, e.g. '1080p'
   * @param {number} config.fps         – Frame rate: 30 or 60
   * @param {boolean} config.gameAudio  – Stream device playback audio
   * @param {boolean} config.micAudio   – Stream device microphone audio
   * @returns {Promise<{success: boolean, message?: string}>}
   */
  startStream: (config) => safeInvoke('start-stream', config),

  /**
   * Stop all active scrcpy streams.
   * @returns {Promise<{success: boolean}>}
   */
  stopStream: () => safeInvoke('stop-stream'),

  /**
   * Get the current streaming status.
   * @returns {Promise<{streaming: boolean, pid?: number, resolution?: string, fps?: number, uptime?: number}>}
   */
  getStreamStatus: () => safeInvoke('get-stream-status'),

  /**
   * Open a URL in the user's default browser (e.g. GitHub link).
   * @param {string} url
   * @returns {Promise<void>}
   */
  openExternal: (url) => safeInvoke('open-external', url),

  // ── Event listeners (main → renderer) ──────────────────────────────────

  /**
   * Listen for device connection/disconnection events.
   * @param {Function} callback – Receives the updated device list array.
   * @returns {Function} Unsubscribe function.
   */
  onDeviceChange: (callback) => safeOn('device-change', callback),

  /**
   * Listen for stream status updates (started, stopped, stats).
   * @param {Function} callback – Receives a status object.
   * @returns {Function} Unsubscribe function.
   */
  onStreamStatus: (callback) => safeOn('stream-status', callback),

  /**
   * Listen for stream error events.
   * @param {Function} callback – Receives an error object { message, code? }.
   * @returns {Function} Unsubscribe function.
   */
  onStreamError: (callback) => safeOn('stream-error', callback),

  /**
   * Listen for log messages from the main process (debug / info).
   * @param {Function} callback – Receives a log object { level, message, timestamp }.
   * @returns {Function} Unsubscribe function.
   */
  onLog: (callback) => safeOn('log', callback),

  // ── Cleanup ────────────────────────────────────────────────────────────

  /**
   * Remove ALL IPC listeners registered through this bridge.
   * Call this when the renderer unmounts or before a hot-reload to prevent
   * duplicate listeners.
   */
  removeAllListeners: () => {
    LISTEN_CHANNELS.forEach((channel) => {
      ipcRenderer.removeAllListeners(channel);
    });
  },
});

console.log('[preload] phoneStream API exposed to renderer.');
