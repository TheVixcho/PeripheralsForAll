# PeripheralsForAll — Multi-Device Linux Peripheral Hub (Rust + Tauri v2, no Node)

A memory-safe **Rust + Tauri v2** native desktop hub (no Node.js, no npm) for configuring gaming peripherals on Linux — starting with a visual **Home Device Hub** that detects all supported hardware and gives each device its own tailored driver suite.

---

## Features

### Ajazz AK820 Pro (keyboard · `0c45`)

- [x] USB cable + 2.4GHz dongle connection
- [x] 20 RGB lighting modes (brightness, speed, direction, auto-sleep)
- [ ] Per-key RGB painter
- [x] TFT screen: image / animated GIF upload (USB cable only)
- [x] RTC clock sync
- [x] Hardware settings (Win / Alt+F4 / Alt+Tab lock, Fn toggle, debounce)
- [x] 2.4GHz dongle sleep-stall fix (built-in + systemd service)
- [ ] Macros on the keyboard (they are recorded and saved on the PC, but not sent to the keyboard yet)

### Scyrox V8 / V6 (mouse · `3554`)

- [x] 8K dongle, standard dongle and USB cable
- [x] Live battery, charging and voltage
- [x] Polling rate up to 8000 Hz
- [x] DPI stages (1–8, 50–26,000 DPI, colors) and profiles P1–P4
- [x] PAW3950 sensor settings (LOD, debounce, motion sync, sleep…)

### App

- [x] Shows only the devices you have plugged in (updates live)
- [x] One-click udev permissions installer
- [x] English / Spanish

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
