# PeripheralsForAll — Linux Suite for Ajazz AK820 Pro (Rust + Tauri v2)

A modern, memory-safe **Rust + Tauri v2** desktop application for controlling the **Ajazz AK820 Pro** mechanical keyboard on Linux — featuring RGB lighting effects, per-key RGB painting, 128×128 TFT screen image/GIF uploads, RTC clock sync, macro recording, and an integrated **2.4GHz wireless receiver sleep-stall fix**.

---

## Features

- **Pure Rust HID Backend**: Complete rewrite from C++ using `hidapi`, `image`, `chrono`, and `libc::poll` — zero C++/ImGui/GdkPixbuf/LodePNG legacy stack.
- **Modern Tauri v2 + React + Tailwind UI**:
  - Interactive **75% AK820 Pro Keyboard Visualizer** (with live RGB animation preview, rotary knob, and mini TFT bezel).
  - **20 RGB Lighting Modes** with color picker, rainbow toggle, brightness (0–5), speed (0–5), direction, and auto-sleep timer.
  - **Per-Key RGB Matrix Painter**: Click-and-drag painting, right-click eyedropper, eraser, quick key groups (`WASD`, `Arrows`, `F1–F12`), and preset color palettes (works over both USB and 2.4GHz).
  - **TFT LCD Display & RTC Clock**: Drag-and-drop PNG/JPG/WebP/animated GIF uploads (`128×128` center-cropped RGB565 Little-Endian), native animated preview, chunked transfer progress bar, local artwork gallery (`~/.config/ak820proLED/gallery/`), and one-click RTC clock sync.
  - **Macro Studio**: Live keyboard recorder + step editor with persistent JSON storage (`~/.config/ak820proLED/macros.json`).
  - **6 Built-in UI Themes** (`Midnight Neon`, `Carbon Studio`, `Nordic Frost`, `Synthwave Dusk`, `AMOLED Pitch`, `Clean Daylight`), custom accent color, corner radius, and density controls.
  - **Multi-Language (i18n)**: English (default) & Spanish (`Español`).
  - **Live Event Console**: Filterable, searchable real-time driver & keepalive logs.

---

## Integrated 2.4GHz Dongle Linux Fix (`ak820-dongle-linux-fix`)

On Linux, the Ajazz AK820 Pro 2.4GHz receiver (SONiX `0c45:fdfd`, `"2.4G Dongle"`) can go dead after the keyboard sleeps because `usbhid` never polls its two vendor HID interfaces (`0xFF60` and `0xFF59`). Wake-up status reports (`55 fc 04 00 ...`) accumulate until the radio link stalls.

**PeripheralsForAll integrates [druby-luke/ak820-dongle-linux-fix](https://github.com/druby-luke/ak820-dongle-linux-fix) in two complementary ways** (accessible in the **USB & 2.4G Fix** tab):

1. **Built-in Rust Keepalive Thread**: Automatically verifies the receiver via the exact 3-point check (`0c45:fdfd`, product string `"2.4G Dongle"`, and report descriptors `06 60 ff 09 61` + `06 59 ff 09 61`), holds the vendor `/dev/hidrawN` interfaces open, and drains incoming reports while the app is running — showing live drained report counts in the UI.
2. **Persistent Systemd + udev Service (`dongle-fix/`)**: One-click `pkexec` installer/uninstaller (or manual `sudo ./dongle-fix/install.sh`) that keeps the receiver alive **even when PeripheralsForAll is closed**, including immutable distros (Bazzite, Silverblue, SteamOS).
3. **Live USB & Descriptor Diagnostics**: Built-in equivalent of `diagnose.sh` showing kernel version, target check status, report descriptors, permissions, and `systemd` keepalive state.

> You can also run the bundled CLI scripts directly:
> ```bash
> sudo ./dongle-fix/install.sh
> ./dongle-fix/diagnose.sh
> ```

---

## Linux Device Permissions (`udev`)

Install the included `99-ajazz-ak820pro.rules` (either via the one-click button inside **USB & 2.4G Fix**, or manually):

```bash
sudo install -Dm644 99-ajazz-ak820pro.rules /etc/udev/rules.d/99-ajazz-ak820pro.rules
sudo udevadm control --reload-rules && sudo udevadm trigger
```

Unplug and replug the USB cable or 2.4GHz receiver afterward.

> **Note on TFT Screen Uploads:** Uploading images and animated GIFs to the 0.85" TFT display requires the keyboard to be connected directly via USB cable (the 2.4GHz dongle does not support bulk display transfers).

---

## Tested Environments

- Arch Linux with GNOME
- Arch Linux with KDE Plasma
- Arch Linux with Hyprland

---

## Build & Run

### Prerequisites

- **Rust** (`rustup` / `cargo`)
- **Node.js** (`npm`)
- **Linux system libraries** (Tauri v2 + `libudev` for `hidapi`):
  - **Arch Linux**:
    ```bash
    sudo pacman -S --needed webkit2gtk-4.1 base-devel curl wget file openssl appmenu-gtk-module libappindicator-gtk3 librsvg systemd-libs
    ```
  - **Debian / Ubuntu**:
    ```bash
    sudo apt install libwebkit2gtk-4.1-dev build-essential curl wget file libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev libudev-dev
    ```
  - **Fedora**:
    ```bash
    sudo dnf install webkit2gtk4.1-devel openssl-devel curl wget file libappindicator-gtk3-devel librsvg2-devel systemd-devel
    ```

### Development

```bash
npm install
npm run tauri dev
```

### Production Build

```bash
npm install
npm run tauri build
```

> **NVIDIA + Wayland Tip:** If WebKitGTK ever shows a blank window on specific Wayland/NVIDIA setups, launch with:
> ```bash
> WEBKIT_DISABLE_DMABUF_RENDERER=1 npm run tauri dev
> ```

---

## Credits & Attribution

- **Vixcho ([TheVixcho](https://github.com/TheVixcho/PeripheralsForAll))** — Author & maintainer of *PeripheralsForAll*: Rust + Tauri v2 rewrite, modern UI, 2.4GHz dual-interface support, TFT image/GIF uploader & gallery, per-key RGB editor, macro recorder, and EN/ES i18n.
- **Luke ([druby-luke](https://github.com/druby-luke/ak820-dongle-linux-fix))** — Creator of [`ak820-dongle-linux-fix`](https://github.com/druby-luke/ak820-dongle-linux-fix) (MIT License, Copyright © 2026 Luke): root-cause discovery of the unpolled SONiX `0xFF60`/`0xFF59` vendor HID interfaces, 3-point target verification, sandboxed `systemd` + `udev` keepalive service, diagnostics tooling, and `HID_QUIRK_ALWAYS_POLL` documentation.
- **TaxMachine ([TaxMachine](https://github.com/TaxMachine/ajazz-keyboard-software-linux))** — Original creator of `ajazz-keyboard-software-linux` (initial AK820 Pro HID protocol reverse engineering and original C++ codebase).
