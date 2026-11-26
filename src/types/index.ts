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
}

export interface UiThemeConfig {
  preset: string;
  accent: string;
  border_radius: number;
  density: string;
}

export interface AppConfig {
  keyboard: KeyboardConfig;
  app: AppPreferences;
  ui_theme: UiThemeConfig;
}

export interface DeviceStatus {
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
  | "lighting"
  | "perkey"
  | "tft"
  | "macros"
  | "device"
  | "theme"
  | "settings"
  | "logs";
