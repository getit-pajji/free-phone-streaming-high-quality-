# 📱 Streaming GetIt

> **Stream your Android phone directly to OBS Studio over USB-C. Up to 2K 60fps. Zero bloat.**

![License](https://img.shields.io/badge/license-MIT-blue)
![Platform](https://img.shields.io/badge/platform-Windows-blue)
![Node](https://img.shields.io/badge/node-%3E%3D18-green)
![Electron](https://img.shields.io/badge/electron-35-6B5CFF)

---

## ✨ Features

- 📺 **Flexible resolution** — Stream at 144p to 2K (1440p), 30 or 60 FPS
- 🔊 **Game & system audio** — Forward all audio to OBS (Android 11+)
- 🎤 **Microphone forwarding** — Your phone mic audio goes straight to OBS
- 🎧 **Wireless earbuds** — Keep using Bluetooth earbuds while streaming
- 🔌 **USB-C to USB-C** — Near-zero latency, no Wi-Fi needed
- 🎬 **Direct OBS integration** — Just add a Window Capture source
- 💎 **Premium dark UI** — Minimal, beautiful, distraction-free
- 🚫 **Nothing installed on phone** — scrcpy uses a temporary server, removed on disconnect
- ⚡ **One-click launch** — Double-click `start.bat` and you're live

---

## 📋 Prerequisites

| Requirement | Details |
|---|---|
| **OS** | Windows 10 / 11 |
| **Node.js** | v18 or newer — [Download](https://nodejs.org/) |
| **Phone** | Android 11+ for audio forwarding (Android 5+ for video only) |
| **Cable** | USB-C to USB-C **data cable** (not charge-only) |
| **USB Debugging** | Must be enabled on phone ([instructions below](#-enable-usb-debugging)) |
| **OBS Studio** | [Download](https://obsproject.com/) |

---

## 🚀 Quick Start

### Option 1: One-Click (Recommended)

1. Double-click **`start.bat`**
2. Wait for dependencies to install (first run only — downloads ~50 MB of binaries)
3. Connect your phone via USB-C
4. Select your quality settings and hit **Start Streaming**

### Option 2: Manual

```bash
# Install dependencies & download binaries
npm install

# Launch the app
npm start
```

### Option 3: Setup Binaries Only

```bash
npm run setup
```

---

## 📱 Phone Setup

### Enable USB Debugging

1. Go to **Settings → About Phone**
2. Tap **"Build Number" 7 times** to unlock Developer Options
3. Go back to **Settings → Developer Options**
4. Enable **"USB Debugging"**
5. *(Optional but recommended)* Enable **"Disable adb authorization timeout"**

> [!TIP]
> On Samsung devices, the path is **Settings → About Phone → Software Information → Build Number**.

### Connect Your Phone

1. Use a **USB-C to USB-C data cable** (not a charge-only cable!)
2. Plug phone into your PC
3. On your phone, tap **"Allow USB Debugging"** when prompted
4. Check **"Always allow from this computer"** for convenience

> [!IMPORTANT]
> If you don't see the USB Debugging prompt, try a different cable. Cheap cables are often charge-only and won't work.

---

## 🎬 OBS Studio Setup

### Video Capture

1. Open **OBS Studio**
2. In the Sources panel, click **"+" → "Window Capture"**
3. Name it **"Phone Stream"**
4. In the Window dropdown, select **`[scrcpy] Streaming GetIt`**
5. Uncheck **"Capture Cursor"**
6. Resize and position as needed in the preview

### Audio Capture

1. Game audio automatically appears as a **Desktop Audio** source in OBS
2. Go to **Edit → Advanced Audio Properties**
3. Set the scrcpy audio source to **"Monitor and Output"**
4. If microphone forwarding is enabled, it appears as a separate audio source
5. Adjust volumes independently per source

> [!NOTE]
> Audio forwarding requires **Android 11** or newer. On older devices, only video streaming is supported.

---

## 🎧 Wireless Earbuds Guide

### Using Earbuds While Streaming

Streaming GetIt uses scrcpy's `--audio-dup` flag, which means audio is **duplicated**:

| Output | What You Hear |
|---|---|
| 📱 **Phone** (Bluetooth earbuds) | Game audio, notifications, voice chat |
| 💻 **PC** (OBS Desktop Audio) | Same game audio, forwarded for your stream |

✅ You hear everything in your earbuds  
✅ Your stream gets the same audio  
✅ No audio splitting or loss  

### Voice Chat Setup

1. Enable both **"Game Audio"** and **"Microphone"** toggles in the app
2. Your phone mic picks up your voice for in-game chat
3. Friends' voices come through game audio → earbuds + OBS
4. Mic audio is also forwarded to OBS for your stream

### Alternative: Earbuds on PC

If you prefer lower-latency monitoring:

1. Pair your Bluetooth earbuds with your **PC** instead of the phone
2. scrcpy forwards all audio to PC → routes through your earbuds
3. This avoids Bluetooth codec latency on the phone side
4. Trade-off: phone speaker is silent

---

## ⚙️ Streaming Quality Options

| Resolution | Max Size | Bitrate | FPS | Best For |
|---|---|---|---|---|
| 144p | 256 px | 0.5 Mbps | 30 | Testing / Preview |
| 240p | 426 px | 1 Mbps | 30 | Low bandwidth |
| 360p | 640 px | 1.5 Mbps | 30 | Mobile data streaming |
| 480p | 854 px | 2.5 Mbps | 30 | Standard definition |
| 720p | 1280 px | 5 Mbps | 60 | HD |
| **1080p** | **1920 px** | **8 Mbps** | **60** | **Full HD (Recommended)** |
| 1440p (2K) | 2560 px | 12 Mbps | 60 | Ultra HD |

> [!TIP]
> **1080p 60fps** is the sweet spot for most streams. Higher resolutions increase CPU/GPU load with diminishing visual returns for mobile content.

---

## 🔧 Troubleshooting

### "No device found"

- ✅ Make sure **USB Debugging** is enabled on your phone
- ✅ Try a different USB cable — it must be a **data** cable, not charge-only
- ✅ Check for the "Allow USB Debugging" popup on your phone screen
- ✅ Run `bin\adb.exe kill-server` then reconnect
- ✅ Try a different USB port on your PC

### "Audio not working"

- ✅ Requires **Android 11** or newer
- ✅ Some apps block audio capture (DRM-protected content like Netflix/Spotify)
- ✅ Try stopping and restarting the stream
- ✅ Make sure "Game Audio" toggle is enabled in the app

### "Low FPS / Laggy"

- ✅ Lower the resolution (try **720p**)
- ✅ Use a high-quality USB-C cable (USB 3.0+ recommended)
- ✅ Close resource-heavy apps on your phone
- ✅ Make sure you're connected via **USB**, not Wi-Fi
- ✅ Check your PC's CPU usage — close unnecessary apps

### "ADB not found"

- ✅ Run `start.bat` — it auto-downloads ADB if missing
- ✅ Or run `npm run setup` manually
- ✅ Check that `bin\adb.exe` exists after setup

### "App won't start"

- ✅ Make sure **Node.js 18+** is installed: `node --version`
- ✅ Delete `node_modules` and run `npm install` again
- ✅ Check the console output for error messages

---

## 🛠️ How It Works

```
┌──────────┐    USB-C     ┌──────────────┐   Window    ┌─────────────┐
│  Android  │────────────→│  Streaming   │───Capture──→│  OBS Studio │
│  Phone    │   ADB +     │  GetIt (PC)  │             │             │
│           │   H.264     │  scrcpy      │   Audio     │  → Twitch   │
│           │◄────────────│  decoder     │───Forward──→│  → YouTube  │
│           │  scrcpy-    │              │             │  → etc.     │
└──────────┘  server      └──────────────┘             └─────────────┘
```

1. **Connect** — Your phone connects to the PC via USB-C and ADB
2. **Push** — scrcpy pushes a tiny server to the phone (nothing permanently installed)
3. **Encode** — Phone uses its hardware H.264 encoder to capture the screen
4. **Stream** — Encoded video is sent over USB to the PC at near-zero latency
5. **Decode** — PC decodes and displays in a window with the title `[scrcpy] Streaming GetIt`
6. **Capture** — OBS captures this window for your live stream or recording

---

## 📁 Project Structure

```
phone-streaming-app/
├── main.js                    # Electron main process
├── package.json               # Dependencies & scripts
├── start.bat                  # One-click Windows launcher
├── .gitignore
├── bin/                       # Downloaded binaries (gitignored)
│   ├── scrcpy.exe
│   ├── scrcpy-server
│   ├── adb.exe
│   ├── AdbWinApi.dll
│   └── AdbWinUsbApi.dll
├── scripts/
│   └── setup-binaries.js      # Auto-downloads scrcpy + ADB
├── src/
│   ├── index.html             # App UI
│   ├── style.css              # Premium dark theme
│   └── renderer.js            # UI logic & scrcpy process management
└── README.md
```

---

## 📄 License

MIT License — see [LICENSE](LICENSE) for details.

Free to use, modify, and distribute.

---

## 🙏 Credits

| Project | Role |
|---|---|
| [scrcpy](https://github.com/Genymobile/scrcpy) by Genymobile | The open-source engine that powers screen & audio streaming |
| [ADB](https://developer.android.com/tools/adb) by Google | Android Debug Bridge for USB communication |
| [Electron](https://www.electronjs.org/) | Desktop app framework |

---

<p align="center">
  <b>Built with ❤️ by GetIt</b><br>
  <sub>Stream your phone. Keep it simple.</sub>
</p>
