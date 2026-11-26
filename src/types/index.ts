export interface RgbaColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

export interface KeyboardConfig {
  mode: number;
  sleep_delay: number;
  direction: number;
  keyboard_rgb: RgbaColor;
  brightness: number;
  speed: number;
  rainbow: boolean;
}

export interface AppPreferences {
  language: "en" | "es" | string;
  auto_connect: boolean;
  dongle_keepalive_auto: boolean;
  show_all_devices: boolean;
  auto_sync_clock: boolean;
}

export interface Ak820SystemSettings {
  block_win: boolean;
  block_alt_f4: boolean;
  block_alt_tab: boolean;
  fn_toggle: boolean;
  sleep_delay: number;
  response_level: number;
}

export interface CustomClockRequest {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export type TftFitMode = "crop" | "contain" | "stretch";

export interface TftUploadOptions {
  fit_mode: TftFitMode;
  brightness_pct: number;
  speed_multiplier: number;
  rotation_deg: number;
}

export interface UiThemeConfig {
  preset: string;
  accent: string;
  border_radius: number;
  density: string;
}

export interface AppConfig {
  keyboard: KeyboardConfig;
  ak820_system: Ak820SystemSettings;
  app: AppPreferences;
  ui_theme: UiThemeConfig;
}

export interface DeviceStatus {
  detected: boolean;
  needs_udev: boolean;
  connected: boolean;
  wired: boolean;
  wireless: boolean;
  display_available: boolean;
  pid: number;
  pid_hex: string;
  wired_path: string | null;
  wireless_path: string | null;
  disp_path: string | null;
  connection_summary: string;
  last_error: string;
  product_name: string;
}

export interface ScyroxStatus {
  detected: boolean;
  connected: boolean;
  mouse_online: boolean;
  needs_udev: boolean;
  is_wired: boolean;
  pid: number;
  pid_hex: string;
  device_path: string | null;
  model_name: string;
  product_string: string;
  connection_type_label: string;
  max_polling_hz: number;
  mouse_fw: string | null;
  dongle_fw: string | null;
  battery_percent: number | null;
  charging: boolean;
  voltage_mv: number | null;
  last_updated: string | null;
  last_error: string;
}

export interface ScyroxDpiStage {
  value: number;
  color: [number, number, number];
}

export interface ScyroxSettings {
  profile_index: number;
  polling_rate_hz: number;
  dpi_count: number;
  current_dpi_index: number;
  dpi_stages: ScyroxDpiStage[];
  lod_mm: number;
  debounce_ms: number;
  motion_sync: boolean;
  angle_snap: boolean;
  ripple_control: boolean;
  sensor_20k: boolean;
  performance_mode: boolean;
  sensor_mode_hp: boolean;
  sleep_time_code: number;
  long_range_mode: boolean | null;
}

export interface AllDevicesSnapshot {
  ak820pro: DeviceStatus;
  scyrox_v8: ScyroxStatus;
}

export interface KeyColor {
  key_index: number;
  r: number;
  g: number;
  b: number;
}

export interface UploadProgress {
  uploading: boolean;
  progress: number;
  current_chunk: number;
  total_chunks: number;
  status_detail: string;
  completed: boolean;
  error: string | null;
}

export interface GalleryItem {
  path: string;
  filename: string;
  size_bytes: number;
  is_gif: boolean;
  data_url: string;
}

export interface MacroAction {
  key: string;
  is_down: boolean;
  delay_ms: number;
}

export interface MacroItem {
  id: string;
  name: string;
  trigger_key: string;
  actions: MacroAction[];
}

export type LogLevel = "info" | "success" | "warning" | "error";

export interface LogEntry {
  id: number;
  timestamp: string;
  level: LogLevel;
  message: string;
}

export type KeepaliveState =
  | "stopped"
  | "waiting_for_dongle"
  | "active"
  | "permission_denied"
  | "error";

export interface KeepaliveStatus {
  enabled: boolean;
  state: KeepaliveState;
  held_nodes: string[];
  packets_drained: number;
  last_report_hex: string | null;
  last_report_time: string | null;
  detail: string;
}

export interface HidrawInterfaceDiag {
  interface_id: string;
  hidraw_node: string | null;
  descriptor_hex: string;
  is_vendor_target: boolean;
  systemd_keepalive_state: string;
  user_readable: boolean;
}

export interface UsbDeviceDiag {
  usb_id: string;
  vid: string;
  pid: string;
  product: string;
  bcd_device: string;
  is_target_dongle: boolean;
  target_check_reason: string;
  interfaces: HidrawInterfaceDiag[];
}

export interface DongleDiagnostics {
  kernel: string;
  systemd_fix_installed: boolean;
  udev_permissions_installed: boolean;
  kernel_quirk_active: boolean;
  devices: UsbDeviceDiag[];
}

export type TabId =
  | "home"
  | "lighting"
  | "perkey"
  | "tft"
  | "macros"
  | "device"
  | "scyrox"
  | "theme"
  | "settings"
  | "logs";
