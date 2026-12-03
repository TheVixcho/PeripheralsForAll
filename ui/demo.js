/* Modo diseño: abre ui/index.html?demo en un navegador para ver la interfaz con datos falsos (sin Tauri ni dispositivos).
   Dentro de la app no hace nada (window.__TAURI__ ya existe y la URL no lleva ?demo). */
(() => {
  if (window.__TAURI__ || !location.search.includes("demo")) return;
  const vista = new URLSearchParams(location.search).get("vista");
  if (vista) addEventListener("load", () => setTimeout(() => document.querySelector(`#nav [data-v="${vista}"]`)?.click(), 300));
  const ak = { detected: true, needs_udev: false, connected: true, wired: true, wireless: true, display_available: true, pid: 0x8009, pid_hex: "0x8009",
    wired_path: "/dev/hidraw3", wireless_path: "/dev/hidraw7", disp_path: "/dev/hidraw5", connection_summary: "USB + 2.4GHz", last_error: "", product_name: "AK820 Pro" };
  const sx = { detected: !location.search.includes("sinmouse"), connected: true, mouse_online: true, needs_udev: false, is_wired: false, pid: 0xf5f7, pid_hex: "0xf5f7", device_path: "/dev/hidraw9",
    model_name: "Scyrox V8", product_string: "SCYROX 8K Dongle", connection_type_label: "8K Dongle", max_polling_hz: 8000, mouse_fw: "1.0.7", dongle_fw: "1.1.2",
    battery_percent: 76, charging: false, voltage_mv: 3982, last_updated: "13:42:10", last_error: "" };
  const sxCfg = { profile_index: 0, polling_rate_hz: 4000, dpi_count: 4, current_dpi_index: 1,
    dpi_stages: [400, 800, 1600, 3200, 6400, 12800, 20000, 26000].map((v, i) => ({ value: v, color: [[214,108,108],[127,157,177],[156,176,138],[216,184,120],[195,155,211],[255,255,255],[0,200,200],[200,0,200]][i] })),
    lod_mm: 1, debounce_ms: 4, motion_sync: true, angle_snap: false, ripple_control: false, sensor_20k: true, performance_mode: false, sensor_mode_hp: true, sleep_time_code: 6, long_range_mode: false };
  const logs = [["info", "Starting PeripheralsForAll v0.3.0 (Rust + Tauri v2, no Node)..."], ["success", "AK820 Pro connected: USB + 2.4GHz (0x8009)"],
    ["info", "Starting built-in 2.4GHz Dongle Keepalive..."], ["success", "Keepalive holding /dev/hidraw10, /dev/hidraw11"], ["info", "Scyrox V8 battery 76% (3982 mV)"],
    ["warning", "TFT display channel busy, retrying handshake"], ["success", "Lighting applied: spectrum, brightness 5, speed 3"]]
    .map(([level, message], i) => ({ id: i + 1, timestamp: `13:4${i}:0${i}`, level, message }));
  const cfg = { keyboard: { mode: 8, sleep_delay: 0, direction: 2, keyboard_rgb: { r: 127, g: 157, b: 177, a: 255 }, brightness: 5, speed: 3, rainbow: true },
    ak820_system: { block_win: true, block_alt_f4: false, block_alt_tab: false, fn_toggle: false, sleep_delay: 2, response_level: 2 },
    app: { language: new URLSearchParams(location.search).get("lang") || "en", auto_connect: true, dongle_keepalive_auto: true, show_all_devices: false, auto_sync_clock: true },
    ui_theme: { preset: new URLSearchParams(location.search).get("tema") || "manga", accent: "", border_radius: 0, density: "comfortable" } };
  const R = {
    get_config: cfg, get_config_path: "~/.config/ak820proLED/config.json", get_device_status: ak, get_scyrox_status: sx, detect_devices: { ak820pro: true, scyrox: !location.search.includes("sinmouse") }, refresh_scyrox_battery: sx,
    read_scyrox_settings: sxCfg, scan_all_devices: { ak820pro: ak, scyrox_v8: sx }, reconnect_device: ak, apply_lighting: ak,
    get_dongle_keepalive_status: { enabled: true, state: "active", held_nodes: ["/dev/hidraw10", "/dev/hidraw11"], packets_drained: 42, last_report_hex: "05 01 00 00", last_report_time: "13:41:55", detail: "Holding verified vendor interfaces 0xFF60 + 0xFF59." },
    get_per_key_colors: Array.from({ length: 144 }, (_, i) => ({ key_index: i, r: 40 + (i * 3) % 90, g: 90 + (i * 5) % 80, b: 140 + (i * 2) % 60 })),
    get_macros: [{ id: "m1", name: "WASD Strafe", trigger_key: "F13", actions: [{ key: "W", is_down: true, delay_ms: 50 }, { key: "W", is_down: false, delay_ms: 50 }] }, { id: "m2", name: "GG WP", trigger_key: "F14", actions: [] }],
    list_gallery: [], get_logs: logs, get_logs_text: "",
    run_dongle_diagnostics: { kernel: "6.17.0-cachyos", systemd_fix_installed: false, udev_permissions_installed: true, kernel_quirk_active: false,
      devices: [{ usb_id: "3-2", vid: "0c45", pid: "fdfd", product: "2.4G Dongle", bcd_device: "0102", is_target_dongle: true, target_check_reason: "verified (vid/pid, product, 0xFF60+0xFF59)",
        interfaces: [["3-2:1.0", "hidraw6", "05 01 09 06 a1", false], ["3-2:1.3", "hidraw10", "06 60 ff 09 61", true], ["3-2:1.4", "hidraw11", "06 59 ff 09 61", true]]
          .map(([interface_id, hidraw_node, descriptor_hex, v]) => ({ interface_id, hidraw_node, descriptor_hex, is_vendor_target: v, systemd_keepalive_state: "inactive", user_readable: true })) }] },
  };
  window.__TAURI__ = {
    core: { invoke: async (cmd) => (cmd in R ? JSON.parse(JSON.stringify(R[cmd])) : null) },
    event: { listen: async () => () => {} },
    webview: { getCurrentWebview: () => ({ onDragDropEvent: async () => () => {} }) },
    dialog: { open: async () => null }, opener: { openUrl: async () => {} },
  };
})();
