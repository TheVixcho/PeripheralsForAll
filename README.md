# PeripheralsForAll — Multi-Device Linux Peripheral Hub (Rust + Tauri v2, no Node)

A memory-safe **Rust + Tauri v2** native desktop hub (no Node.js, no npm) for configuring gaming peripherals on Linux — starting with a visual **Home Device Hub** that detects all supported hardware and gives each device its own tailored driver suite.

---

## Supported Devices

### 1. Ajazz AK820 Pro (Keyboard — SONiX `0x0c45`)
- **Dual Connection**: Wired USB (`0x8009` / `0x800a`) & 2.4GHz Wireless Dongle (`0xfdfd`).
- **20 RGB Lighting Modes** with interactive 75% keyboard preview, rainbow toggle, brightness, speed, direction & auto-sleep.
- **Per-Key RGB Matrix Painter**: Click-and-drag painting, right-click eyedropper, quick key groups (`WASD`, `Arrows`, `F1–F12`), and palette presets.
- **0.85" TFT LCD & RTC Clock**: Drag-and-drop PNG/JPG/WebP/animated GIF uploads (`128×128` RGB565 LE), native animated preview, chunked transfer progress, local gallery (`~/.config/ak820proLED/gallery/`), and RTC clock sync.
- **Macro Studio**: Live keyboard recorder & persistent JSON storage.
- **Integrated 2.4GHz Dongle Sleep-Stall Fix** ([druby-luke/ak820-dongle-linux-fix](https://github.com/druby-luke/ak820-dongle-linux-fix)): both an automatic built-in Rust keepalive thread AND a one-click `pkexec` persistent `systemd` + `udev` installer (`dongle-fix/`) with live descriptor diagnostics.

### 2. Scyrox V8 / V6 (Mouse — CompX `0x3554`)
- **Connections**: 8K Wireless Dongle (`0xF5F7`), Standard Wireless Dongle (`0xF5F4`), and Wired USB (`0xF5F6`).
- **Live Battery & Power Telemetry**: Battery percentage (`0–100%`), charging status, cell voltage (`mV`), sleep/wake detection, mouse & dongle firmware versions, and automatic periodic refresh (displayed on the **Home** hub, **Sidebar**, and **Scyrox V8** dashboard).
- **Polling Rate**: `125 / 250 / 500 / 1000 / 2000 / 4000 / 8000 Hz`.
- **DPI Stages**: Read & write 1–8 stages (`50–26,000 DPI`, 50 DPI step) plus per-stage indicator LED colors and onboard profiles (`P1–P4`).
- **PAW3950 Sensor & Power Tuning**: Lift-Off Distance (`0.7 / 1.0 / 2.0 mm`), Debounce (`0–30 ms`), Sleep Timeout (`10s–30m`), Motion Sync, Angle Snapping, Ripple Control, 20K Sensor Mode, Competitive Mode, Sensor LP/HP, and Long-Range RF mode.

---

## Linux Device Permissions (`udev`)

Install the universal rule covering **both** Ajazz (`0x0c45`) and Scyrox/CompX (`0x3554`) either with one click from the **Home** screen (`Install udev Rules (pkexec)`) or manually:

```bash
sudo install -Dm644 99-peripherals-for-all.rules /etc/udev/rules.d/99-peripherals-for-all.rules
sudo udevadm control --reload-rules && sudo udevadm trigger
```

Unplug and replug your receiver/cable if permissions don't apply immediately.

> **Note on AK820 Pro TFT Uploads:** TFT screen transfers require the keyboard connected via USB cable.

---

## Build & Run

Only **Rust** is needed. There is no Node.js, npm or web build step: the interface (`ui/`, plain HTML/CSS/JS) is embedded in the binary and shown in a native window.

### Prerequisites

- **Rust** (`rustup` / `cargo`)
- **System libraries** (WebKitGTK for the native window + `libudev`):
  - **Arch Linux / CachyOS**:
    ```bash
    sudo pacman -S --needed webkit2gtk-4.1 base-devel curl wget file openssl libappindicator-gtk3 librsvg systemd-libs
    ```
  - **Debian / Ubuntu**:
    ```bash
    sudo apt install libwebkit2gtk-4.1-dev build-essential curl wget file libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev libudev-dev
    ```
  - **Fedora**:
    ```bash
    sudo dnf install webkit2gtk4.1-devel openssl-devel curl wget file libappindicator-gtk3-devel librsvg2-devel systemd-devel
    ```

### Run

```bash
cargo run --release
```

The binary ends up in `target/release/peripherals-for-all`; copy it anywhere and run it directly.

> **Coming from v0.2.0?** `npm install` / `npm run tauri dev` are gone (the Node Tauri CLI was crashing with `Bus error (core dumped)` on some systems). Delete any old `node_modules/` folder and use `cargo run --release`.

> **NVIDIA + Wayland:** if the window renders blank, launch with `WEBKIT_DISABLE_DMABUF_RENDERER=1 cargo run --release`.

Optional installers (`.deb`, `.rpm`, AppImage): `cargo install tauri-cli --locked`, then `cd src-tauri && cargo tauri build`.

### Interface

Terminal-desktop look (tiled windows, btop-style boxes, live `tail -f` event log, bottom metrics bar), with **manga** (blue slate) and **terminal** (amber) themes and a custom accent color. Keys **1–9** switch views.

To tweak the UI without hardware, open `ui/index.html?demo` in a browser (fake data; add `&vista=scyrox`, `&tema=terminal` or `&lang=es`).

---

## Credits & Attribution

- **Vixcho ([TheVixcho](https://github.com/TheVixcho/PeripheralsForAll))** — Author & maintainer of *PeripheralsForAll*: Rust + Tauri v2 multi-device hub, terminal-desktop UI, AK820 Pro & Scyrox V8 integration, EN/ES i18n.
- **Luke ([druby-luke](https://github.com/druby-luke/ak820-dongle-linux-fix))** — Creator of [`ak820-dongle-linux-fix`](https://github.com/druby-luke/ak820-dongle-linux-fix) (MIT License, Copyright © 2026 Luke): root-cause discovery of unpolled SONiX `0xFF60`/`0xFF59` vendor HID interfaces, 3-point target verification, sandboxed `systemd` + `udev` keepalive service, and diagnostics tooling.
- **Corentin Azais ([azais-corentin](https://github.com/azais-corentin/scyrox))** — Author of the *Scyrox Mouse HID Communication Protocol Specification* documenting the CompX `0x3554` Report ID `0x08` battery, voltage, DPI, and PAW3950 flash layout.
- **TaxMachine ([TaxMachine](https://github.com/TaxMachine/ajazz-keyboard-software-linux))** — Original creator of `ajazz-keyboard-software-linux` (initial AK820 Pro HID protocol reverse engineering and original C++ codebase).
