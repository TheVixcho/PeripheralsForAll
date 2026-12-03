//! Rust HID driver for Scyrox V8 / V6 wireless gaming mice (CompX / Nordic protocol, VID 0x3554).
//!
//! Protocol reference: Scyrox Mouse HID Communication Protocol Specification
//! by Corentin Azais (https://github.com/azais-corentin/scyrox) and community CompX docs.
//!
//! Transport:
//! - Vendor HID collection with Usage Page 0xFF02 / Usage 0x0002 (interface 1 on Linux hidraw)
//! - Report ID: 0x08
//! - Packet size: 16 payload bytes (+ 1 leading Report ID byte = 17 bytes on Linux hidraw)
//! - Checksum: payload[15] = (0x55 - sum(payload[0..15]) - 0x08) & 0xFF

use chrono::Local;
use hidapi::{HidApi, HidDevice};
use parking_lot::Mutex;
use serde::{Deserialize, Serialize};
use std::ffi::CString;
use std::fs;
use std::path::PathBuf;
use std::sync::Arc;
use std::thread;
use std::time::{Duration, Instant};

use crate::logger::AppLogger;

pub const SCYROX_VID: u16 = 0x3554;
pub const SCYROX_PID_WIRED: u16 = 0xf5f6;
pub const SCYROX_PID_DONGLE_8K: u16 = 0xf5f7;
pub const SCYROX_PID_DONGLE_STD: u16 = 0xf5f4;

pub const REPORT_ID: u8 = 0x08;
pub const PAYLOAD_LEN: usize = 16;

// Commands
const CMD_HANDSHAKE: u8 = 0x01;
const CMD_PC_DRIVER_STATUS: u8 = 0x02;
const CMD_DEVICE_ONLINE: u8 = 0x03;
const CMD_BATTERY: u8 = 0x04;
const CMD_WRITE_FLASH: u8 = 0x07;
const CMD_READ_FLASH: u8 = 0x08;
const CMD_GET_PROFILE: u8 = 0x0e;
const CMD_SET_PROFILE: u8 = 0x0f;
const CMD_MOUSE_VERSION: u8 = 0x12;
const CMD_SET_LONG_RANGE: u8 = 0x16;
const CMD_GET_LONG_RANGE: u8 = 0x17;
const CMD_DONGLE_VERSION: u8 = 0x1d;

// Flash addresses (0x0000..0x00FF)
pub const ADDR_REPORT_RATE: u16 = 0x0000;
pub const ADDR_DPI_COUNT: u16 = 0x0002;
pub const ADDR_CURRENT_DPI: u16 = 0x0004;
pub const ADDR_SENSOR_20K: u16 = 0x0008;
pub const ADDR_LOD: u16 = 0x000a;
pub const ADDR_DPI_VALUES_BASE: u16 = 0x000c;
pub const ADDR_DPI_COLORS_BASE: u16 = 0x002c;
pub const ADDR_DEBOUNCE: u16 = 0x00a9;
pub const ADDR_MOTION_SYNC: u16 = 0x00ab;
pub const ADDR_SLEEP_TIME: u16 = 0x00ad;
pub const ADDR_ANGLE_SNAP: u16 = 0x00af;
pub const ADDR_RIPPLE_CONTROL: u16 = 0x00b1;
pub const ADDR_PERFORMANCE_MODE: u16 = 0x00b5;
pub const ADDR_SENSOR_MODE: u16 = 0x00b9;

/// Usage Page 0xFF02, Usage 0x02, Collection(App), Report ID 0x08 signature inside report_descriptor
const SIG_COMPX_REPORT8: [u8; 9] = [0x06, 0x02, 0xff, 0x09, 0x02, 0xa1, 0x01, 0x85, 0x08];

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ScyroxStatus {
    pub detected: bool,
    pub connected: bool,
    pub mouse_online: bool,
    pub needs_udev: bool,
    pub is_wired: bool,
    pub pid: u16,
    pub pid_hex: String,
    pub device_path: Option<String>,
    pub model_name: String,
    pub product_string: String,
    pub connection_type_label: String,
    pub max_polling_hz: u16,
    pub mouse_fw: Option<String>,
    pub dongle_fw: Option<String>,
    pub battery_percent: Option<u8>,
    pub charging: bool,
    pub voltage_mv: Option<u16>,
    pub last_updated: Option<String>,
    pub last_error: String,
}

impl Default for ScyroxStatus {
    fn default() -> Self {
        Self {
            detected: false,
            connected: false,
            mouse_online: false,
            needs_udev: false,
            is_wired: false,
            pid: 0,
            pid_hex: "0x0000".to_string(),
            device_path: None,
            model_name: "Scyrox V8".to_string(),
            product_string: String::new(),
            connection_type_label: "Disconnected".to_string(),
            max_polling_hz: 8000,
            mouse_fw: None,
            dongle_fw: None,
            battery_percent: None,
            charging: false,
            voltage_mv: None,
            last_updated: None,
            last_error: String::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ScyroxDpiStage {
    pub value: u16,
    pub color: [u8; 3],
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ScyroxSettings {
    pub profile_index: u8,
    pub polling_rate_hz: u16,
    pub dpi_count: u8,
    pub current_dpi_index: u8,
    pub dpi_stages: Vec<ScyroxDpiStage>,
    pub lod_mm: f32,
    pub debounce_ms: u8,
    pub motion_sync: bool,
    pub angle_snap: bool,
    pub ripple_control: bool,
    pub sensor_20k: bool,
    pub performance_mode: bool,
    pub sensor_mode_hp: bool,
    pub sleep_time_code: u8,
    pub long_range_mode: Option<bool>,
}

impl Default for ScyroxSettings {
    fn default() -> Self {
        Self {
            profile_index: 0,
            polling_rate_hz: 1000,
            dpi_count: 4,
            current_dpi_index: 1,
            dpi_stages: vec![
                ScyroxDpiStage { value: 400, color: [255, 0, 0] },
                ScyroxDpiStage { value: 800, color: [0, 255, 0] },
                ScyroxDpiStage { value: 1600, color: [0, 140, 255] },
                ScyroxDpiStage { value: 3200, color: [255, 220, 0] },
            ],
            lod_mm: 1.0,
            debounce_ms: 4,
            motion_sync: true,
            angle_snap: false,
            ripple_control: false,
            sensor_20k: false,
            performance_mode: false,
            sensor_mode_hp: true,
            sleep_time_code: 6,
            long_range_mode: None,
        }
    }
}

pub fn calculate_checksum(payload: &[u8; PAYLOAD_LEN]) -> u8 {
    let sum: u16 = payload[0..15].iter().map(|&b| b as u16).sum();
    0x55u8
        .wrapping_sub((sum & 0xff) as u8)
        .wrapping_sub(REPORT_ID)
}

pub fn build_packet(cmd: u8, addr: u16, data: &[u8]) -> [u8; PAYLOAD_LEN] {
    let mut pkt = [0u8; PAYLOAD_LEN];
    pkt[0] = cmd;
    pkt[1] = 0x00;
    pkt[2] = ((addr >> 8) & 0xff) as u8;
    pkt[3] = (addr & 0xff) as u8;
    let len = data.len().min(10);
    pkt[4] = len as u8;
    pkt[5..5 + len].copy_from_slice(&data[..len]);
    pkt[15] = calculate_checksum(&pkt);
    pkt
}

pub fn build_single_byte_write_packet(addr: u16, value: u8) -> [u8; PAYLOAD_LEN] {
    let complement = 0x55u8.wrapping_sub(value);
    build_packet(CMD_WRITE_FLASH, addr, &[value, complement])
}

pub fn build_read_flash_packet(addr: u16, len: u8) -> [u8; PAYLOAD_LEN] {
    let mut pkt = [0u8; PAYLOAD_LEN];
    pkt[0] = CMD_READ_FLASH;
    pkt[1] = 0x00;
    pkt[2] = ((addr >> 8) & 0xff) as u8;
    pkt[3] = (addr & 0xff) as u8;
    pkt[4] = len.min(10);
    pkt[15] = calculate_checksum(&pkt);
    pkt
}

pub fn encode_dpi(dpi: u16) -> [u8; 4] {
    let clamped = (dpi.clamp(50, 26000) / 50) * 50;
    let enc = (clamped / 50) - 1;
    let low = (enc & 0xff) as u8;
    let high = ((enc >> 8) & 0x03) as u8;
    let byte2 = (high << 2) | (high << 6);
    let cksum = 0x55u8.wrapping_sub(low.wrapping_add(low).wrapping_add(byte2));
    [low, low, byte2, cksum]
}

pub fn decode_dpi(bytes: &[u8; 4]) -> u16 {
    let high_bits = ((bytes[2] & 0x0c) >> 2) as u16;
    let val = (bytes[0] as u16) | (high_bits << 8);
    ((val + 1) * 50).clamp(50, 26000)
}

pub fn encode_rgb_complement(rgb: [u8; 3]) -> [u8; 4] {
    let sum = rgb[0].wrapping_add(rgb[1]).wrapping_add(rgb[2]);
    [rgb[0], rgb[1], rgb[2], 0x55u8.wrapping_sub(sum)]
}

pub fn polling_code_to_hz(code: u8) -> u16 {
    match code {
        8 => 125,
        4 => 250,
        2 => 500,
        1 => 1000,
        16 => 2000,
        32 => 4000,
        64 => 8000,
        _ => 1000,
    }
}

pub fn hz_to_polling_code(hz: u16) -> Option<u8> {
    match hz {
        125 => Some(8),
        250 => Some(4),
        500 => Some(2),
        1000 => Some(1),
        2000 => Some(16),
        4000 => Some(32),
        8000 => Some(64),
        _ => None,
    }
}

pub fn lod_code_to_mm(code: u8) -> f32 {
    match code {
        3 => 0.7,
        1 => 1.0,
        2 => 2.0,
        _ => 1.0,
    }
}

pub fn mm_to_lod_code(mm: f32) -> u8 {
    if mm < 0.85 {
        3
    } else if mm < 1.5 {
        1
    } else {
        2
    }
}

/// Voltage (mV) to battery percentage fallback curve from Scyrox specification.
pub fn voltage_to_percent(mv: u16) -> u8 {
    const TABLE: [(u16, u8); 21] = [
        (3050, 0),
        (3420, 5),
        (3480, 10),
        (3540, 15),
        (3600, 20),
        (3660, 25),
        (3720, 30),
        (3760, 35),
        (3800, 40),
        (3840, 45),
        (3880, 50),
        (3920, 55),
        (3940, 60),
        (3960, 65),
        (3980, 70),
        (4000, 75),
        (4020, 80),
        (4040, 85),
        (4060, 90),
        (4080, 95),
        (4110, 100),
    ];
    if mv <= TABLE[0].0 {
        return 0;
    }
    if mv >= TABLE[TABLE.len() - 1].0 {
        return 100;
    }
    for w in TABLE.windows(2) {
        let (v0, p0) = w[0];
        let (v1, p1) = w[1];
        if mv >= v0 && mv <= v1 {
            let ratio = (mv - v0) as f32 / (v1 - v0) as f32;
            return (p0 as f32 + ratio * (p1 - p0) as f32).round() as u8;
        }
    }
    0
}

pub fn parse_battery_payload(payload: &[u8; PAYLOAD_LEN]) -> (u8, bool, u16) {
    let raw_pct = payload[5];
    let charging = payload[6] == 0x01;
    let voltage_mv = ((payload[7] as u16) << 8) | (payload[8] as u16);
    let pct = if raw_pct <= 100 && (raw_pct > 0 || voltage_mv < 3100) {
        raw_pct
    } else if voltage_mv >= 3050 {
        voltage_to_percent(voltage_mv)
    } else {
        raw_pct.min(100)
    };
    (pct, charging, voltage_mv)
}

fn format_version(major: u8, minor: u8) -> String {
    format!("v{major}.{minor:02x}")
}

fn connection_type_info(code: u8, is_wired_pid: bool) -> (&'static str, u16) {
    match code {
        0 => ("Wireless 1K", 1000),
        1 => ("Wireless 4K", 4000),
        2 => ("Wired 1K", 1000),
        3 => ("Wired 8K", 8000),
        4 => ("Wireless 2K", 2000),
        5 => ("Wireless 8K", 8000),
        _ if is_wired_pid => ("Wired USB", 8000),
        _ => ("Wireless 8K", 8000),
    }
}

fn mid_to_model_name(mid: u8, fallback_product: &str) -> String {
    match mid {
        1 => "Scyrox V8".to_string(),
        2 => "Scyrox V6".to_string(),
        4 => "Lamzu Maya".to_string(),
        34 => "VXE R1 Pro Max".to_string(),
        _ if !fallback_product.is_empty() => fallback_product.to_string(),
        _ => "Scyrox V8".to_string(),
    }
}

#[derive(Debug, Clone)]
pub struct SysfsScyroxCandidate {
    pid: u16,
    is_wired: bool,
    product: String,
    hidraw_path: String,
    has_report8_sig: bool,
    interface_num: i32,
}

fn bytes_contain(haystack: &[u8], needle: &[u8]) -> bool {
    haystack.windows(needle.len()).any(|w| w == needle)
}

/// Inspect sysfs for connected Scyrox (VID 0x3554) USB devices — works even without root/udev!
pub fn scan_sysfs_scyrox() -> Vec<SysfsScyroxCandidate> {
    let mut out = Vec::new();
    let Ok(usb_entries) = fs::read_dir("/sys/bus/usb/devices") else {
        return out;
    };

    for entry in usb_entries.flatten() {
        let usb_dir = entry.path();
        let vid_str = fs::read_to_string(usb_dir.join("idVendor"))
            .unwrap_or_default()
            .trim()
            .to_ascii_lowercase();
        if u16::from_str_radix(&vid_str, 16).ok() != Some(SCYROX_VID) {
            continue;
        }
        let pid_str = fs::read_to_string(usb_dir.join("idProduct"))
            .unwrap_or_default()
            .trim()
            .to_ascii_lowercase();
        let Ok(pid) = u16::from_str_radix(&pid_str, 16) else {
            continue;
        };
        if !matches!(
            pid,
            SCYROX_PID_WIRED | SCYROX_PID_DONGLE_8K | SCYROX_PID_DONGLE_STD
        ) {
            continue;
        }
        let product = fs::read_to_string(usb_dir.join("product"))
            .unwrap_or_default()
            .trim()
            .to_string();
        let is_wired = pid == SCYROX_PID_WIRED;

        let Ok(ifaces) = fs::read_dir(&usb_dir) else {
            continue;
        };
        for iface in ifaces.flatten() {
            let iface_name = iface.file_name().to_string_lossy().to_string();
            if !iface_name.contains(":1.") {
                continue;
            }
            let interface_num = iface_name
                .rsplit('.')
                .next()
                .and_then(|s| s.parse::<i32>().ok())
                .unwrap_or(-1);

            let Ok(hids) = fs::read_dir(iface.path()) else {
                continue;
            };
            for hid in hids.flatten() {
                let hid_name = hid.file_name().to_string_lossy().to_string();
                if !hid_name.starts_with("0003:") {
                    continue;
                }
                let rd_bytes = fs::read(hid.path().join("report_descriptor")).unwrap_or_default();
                let has_report8_sig = bytes_contain(&rd_bytes, &SIG_COMPX_REPORT8);
                let hidraw_dir = hid.path().join("hidraw");
                if let Ok(nodes) = fs::read_dir(&hidraw_dir) {
                    if let Some(node) = nodes.flatten().next() {
                        let node_name = node.file_name().to_string_lossy().to_string();
                        out.push(SysfsScyroxCandidate {
                            pid,
                            is_wired,
                            product: product.clone(),
                            hidraw_path: format!("/dev/{node_name}"),
                            has_report8_sig,
                            interface_num,
                        });
                    }
                }
            }
        }
    }

    // Priority:
    // 1. Wired before wireless dongle (per spec: wired overrides wireless when both plugged in)
    // 2. Exact Report ID 0x08 / 0xFF02 collection signature
    // 3. Interface 1 (standard CompX vendor control interface)
    out.sort_by_key(|c| {
        (
            !c.is_wired,
            !c.has_report8_sig,
            c.interface_num != 1,
            c.interface_num,
        )
    });
    out
}

struct ScyroxInner {
    handle: Option<HidDevice>,
    status: ScyroxStatus,
    handshaked: bool,
}

impl Default for ScyroxInner {
    fn default() -> Self {
        Self {
            handle: None,
            status: ScyroxStatus::default(),
            handshaked: false,
        }
    }
}

#[derive(Clone)]
pub struct ScyroxMouse {
    inner: Arc<Mutex<ScyroxInner>>,
    logger: AppLogger,
}

impl ScyroxMouse {
    pub fn new(logger: AppLogger) -> Self {
        Self {
            inner: Arc::new(Mutex::new(ScyroxInner::default())),
            logger,
        }
    }

    pub fn get_status(&self) -> ScyroxStatus {
        self.inner.lock().status.clone()
    }

    /// Detect USB presence via sysfs without needing HID permissions (fast, safe for Home screen).
    pub fn detect_presence(&self) -> ScyroxStatus {
        let candidates = scan_sysfs_scyrox();
        let mut guard = self.inner.lock();
        if let Some(best) = candidates.first() {
            guard.status.detected = true;
            guard.status.pid = best.pid;
            guard.status.pid_hex = format!("0x{:04x}", best.pid);
            guard.status.is_wired = best.is_wired;
            if !best.product.is_empty() {
                guard.status.product_string = best.product.clone();
            }
            if !guard.status.connected {
                guard.status.device_path = Some(best.hidraw_path.clone());
                // Test openability without logging spam
                let readable = fs::OpenOptions::new()
                    .read(true)
                    .write(true)
                    .open(&best.hidraw_path)
                    .is_ok();
                guard.status.needs_udev = !readable;
                if !readable {
                    guard.status.connection_type_label = "Permission Required (udev)".to_string();
                    guard.status.last_error = format!(
                        "Detected {} on {}, but Linux permissions deny access. Install udev rules.",
                        best.product, best.hidraw_path
                    );
                }
            }
        } else {
            guard.handle = None;
            guard.handshaked = false;
            guard.status = ScyroxStatus::default();
        }
        guard.status.clone()
    }

    /// Send a 16-byte CompX payload (with leading Report ID 0x08 -> 17 bytes) and wait for matching response.
    fn send_command_unlocked(
        dev: &HidDevice,
        req: &[u8; PAYLOAD_LEN],
        match_flash_header: bool,
        max_retries: usize,
    ) -> Result<[u8; PAYLOAD_LEN], String> {
        let mut wire = [0u8; 1 + PAYLOAD_LEN];
        wire[0] = REPORT_ID;
        wire[1..17].copy_from_slice(req);

        // Drain any stale queued input reports before sending
        let mut drain = [0u8; 64];
        for _ in 0..8 {
            match dev.read_timeout(&mut drain, 0) {
                Ok(n) if n > 0 => continue,
                _ => break,
            }
        }

        let mut last_err = "Timeout waiting for Scyrox HID response".to_string();

        for _attempt in 0..max_retries {
            if let Err(e) = dev.write(&wire) {
                last_err = format!("HID write failed: {e}");
                thread::sleep(Duration::from_millis(15));
                continue;
            }

            let deadline = Instant::now() + Duration::from_millis(260);
            let mut buf = [0u8; 64];

            while Instant::now() < deadline {
                let rem_ms = deadline
                    .saturating_duration_since(Instant::now())
                    .as_millis()
                    .clamp(1, 260) as i32;

                match dev.read_timeout(&mut buf, rem_ms) {
                    Ok(0) => break,
                    Ok(n) => {
                        let maybe_payload: Option<[u8; PAYLOAD_LEN]> =
                            if n >= 17 && buf[0] == REPORT_ID {
                                let mut p = [0u8; PAYLOAD_LEN];
                                p.copy_from_slice(&buf[1..17]);
                                Some(p)
                            } else if n == 16 && buf[0] == req[0] {
                                let mut p = [0u8; PAYLOAD_LEN];
                                p.copy_from_slice(&buf[0..16]);
                                Some(p)
                            } else {
                                None
                            };

                        let Some(resp) = maybe_payload else {
                            continue;
                        };

                        if resp[0] != req[0] {
                            continue;
                        }
                        if match_flash_header
                            && (resp[2] != req[2] || resp[3] != req[3] || resp[4] != req[4])
                        {
                            continue;
                        }
                        if resp[1] != 0x00 {
                            last_err = format!(
                                "Device returned error status 0x{:02x} for cmd 0x{:02x}",
                                resp[1], req[0]
                            );
                            break;
                        }
                        return Ok(resp);
                    }
                    Err(e) => {
                        last_err = format!("HID read error: {e}");
                        break;
                    }
                }
            }

            thread::sleep(Duration::from_millis(15));
        }

        Err(last_err)
    }

    fn ensure_connected_unlocked(
        inner: &mut ScyroxInner,
        logger: &AppLogger,
    ) -> Result<(), String> {
        let candidates = scan_sysfs_scyrox();
        if candidates.is_empty() {
            inner.handle = None;
            inner.handshaked = false;
            inner.status = ScyroxStatus::default();
            return Err("No Scyrox mouse/dongle detected (VID 0x3554).".to_string());
        }

        let best = &candidates[0];
        inner.status.detected = true;
        inner.status.pid = best.pid;
        inner.status.pid_hex = format!("0x{:04x}", best.pid);
        inner.status.is_wired = best.is_wired;
        inner.status.product_string = best.product.clone();

        // Reopen if handle missing or switched between wired/wireless
        let need_reopen = inner.handle.is_none()
            || inner.status.device_path.as_deref() != Some(best.hidraw_path.as_str());

        if need_reopen {
            inner.handle = None;
            inner.handshaked = false;

            let api = HidApi::new().map_err(|e| format!("HIDAPI init error: {e}"))?;
            let cpath = CString::new(best.hidraw_path.as_str())
                .map_err(|_| "Invalid device path".to_string())?;

            match api.open_path(&cpath) {
                Ok(dev) => {
                    inner.handle = Some(dev);
                    inner.status.connected = true;
                    inner.status.needs_udev = false;
                    inner.status.device_path = Some(best.hidraw_path.clone());
                    inner.status.last_error.clear();
                    logger.success(format!(
                        "Opened Scyrox control channel (0x3554:0x{:04x}) on {}",
                        best.pid, best.hidraw_path
                    ));
                }
                Err(e) => {
                    inner.status.connected = false;
                    inner.status.device_path = Some(best.hidraw_path.clone());
                    let err_text = e.to_string();
                    let perm_denied = err_text.to_ascii_lowercase().contains("permission")
                        || !PathBuf::from(&best.hidraw_path)
                            .metadata()
                            .map(|_| {
                                fs::OpenOptions::new()
                                    .read(true)
                                    .write(true)
                                    .open(&best.hidraw_path)
                                    .is_ok()
                            })
                            .unwrap_or(false);
                    inner.status.needs_udev = perm_denied;
                    inner.status.connection_type_label = if perm_denied {
                        "Permission Required (udev)".to_string()
                    } else {
                        "Connection Error".to_string()
                    };
                    let msg = if perm_denied {
                        format!(
                            "Scyrox detected on {}, but permission denied. Install udev rules for VID 0x3554.",
                            best.hidraw_path
                        )
                    } else {
                        format!("Failed to open {}: {err_text}", best.hidraw_path)
                    };
                    inner.status.last_error = msg.clone();
                    logger.warning(msg.clone());
                    return Err(msg);
                }
            }
        }

        let dev = inner.handle.as_ref().ok_or("Device handle unavailable")?;

        // 1. Dongle firmware version (0x1D) — works even when mouse is asleep
        if !inner.status.is_wired && inner.status.dongle_fw.is_none() {
            let req = build_packet(CMD_DONGLE_VERSION, 0, &[]);
            if let Ok(resp) = Self::send_command_unlocked(dev, &req, false, 2) {
                inner.status.dongle_fw = Some(format_version(resp[5], resp[6]));
            }
        }

        // 2. Check if mouse is awake & linked to dongle (0x03)
        let online_req = build_packet(CMD_DEVICE_ONLINE, 0, &[]);
        match Self::send_command_unlocked(dev, &online_req, false, 2) {
            Ok(resp) => {
                inner.status.mouse_online = resp[5] == 0x01;
            }
            Err(_) => {
                // Wired mode may skip 0x03 on some firmware versions
                inner.status.mouse_online = inner.status.is_wired;
            }
        }

        if !inner.status.mouse_online {
            inner.status.connection_type_label = if inner.status.is_wired {
                "Wired (Offline)".to_string()
            } else {
                "Dongle Connected • Mouse Sleeping".to_string()
            };
            return Ok(());
        }

        // 3. Handshake + Driver status + Mouse FW version (once per session)
        if !inner.handshaked {
            let drv_req = build_packet(CMD_PC_DRIVER_STATUS, 0, &[0x01]);
            let _ = Self::send_command_unlocked(dev, &drv_req, false, 2);

            let hs_req = build_packet(
                CMD_HANDSHAKE,
                0,
                &[0x12, 0x34, 0x56, 0x78, 0x00, 0x00, 0x00, 0x00],
            );
            if let Ok(resp) = Self::send_command_unlocked(dev, &hs_req, false, 2) {
                let mid = resp[10];
                let conn_type = resp[11];
                let (label, max_hz) = connection_type_info(conn_type, inner.status.is_wired);
                inner.status.model_name = mid_to_model_name(mid, &inner.status.product_string);
                inner.status.connection_type_label = label.to_string();
                inner.status.max_polling_hz = max_hz;
                logger.info(format!(
                    "Scyrox handshake OK: {} (CID={}, MID={}, {})",
                    inner.status.model_name, resp[9], mid, label
                ));
            } else {
                let (label, max_hz) = connection_type_info(0xff, inner.status.is_wired);
                inner.status.connection_type_label = label.to_string();
                inner.status.max_polling_hz = max_hz;
            }

            let fw_req = build_packet(CMD_MOUSE_VERSION, 0, &[]);
            if let Ok(resp) = Self::send_command_unlocked(dev, &fw_req, false, 2) {
                inner.status.mouse_fw = Some(format_version(resp[5], resp[6]));
            }

            inner.handshaked = true;
        }

        Ok(())
    }

    /// Connect (if needed) and query live battery percentage, charging state, and cell voltage (mV).
    pub fn refresh_battery(&self) -> Result<ScyroxStatus, String> {
        let mut guard = self.inner.lock();
        if let Err(err) = Self::ensure_connected_unlocked(&mut guard, &self.logger) {
            return Err(err);
        }

        if !guard.status.mouse_online {
            return Ok(guard.status.clone());
        }

        let dev = guard.handle.as_ref().ok_or("Scyrox handle missing")?;
        let bat_req = build_packet(CMD_BATTERY, 0, &[]);

        match Self::send_command_unlocked(dev, &bat_req, false, 3) {
            Ok(resp) => {
                let (pct, charging, mv) = parse_battery_payload(&resp);
                guard.status.battery_percent = Some(pct);
                guard.status.charging = charging;
                guard.status.voltage_mv = if mv > 0 { Some(mv) } else { None };
                guard.status.last_updated = Some(Local::now().format("%H:%M:%S").to_string());
                guard.status.last_error.clear();
                Ok(guard.status.clone())
            }
            Err(e) => {
                // Re-check online state in case mouse just went to sleep
                let online_req = build_packet(CMD_DEVICE_ONLINE, 0, &[]);
                if let Ok(resp) = Self::send_command_unlocked(dev, &online_req, false, 1) {
                    if resp[5] == 0x00 {
                        guard.status.mouse_online = false;
                        guard.status.connection_type_label =
                            "Dongle Connected • Mouse Sleeping".to_string();
                        return Ok(guard.status.clone());
                    }
                }
                guard.handle = None;
                guard.handshaked = false;
                guard.status.connected = false;
                guard.status.last_error = e.clone();
                self.logger
                    .warning(format!("Scyrox battery read failed: {e}"));
                Err(e)
            }
        }
    }

    /// Read full 256-byte onboard flash configuration + profile + long-range mode from the mouse.
    pub fn read_settings(&self) -> Result<ScyroxSettings, String> {
        let mut guard = self.inner.lock();
        Self::ensure_connected_unlocked(&mut guard, &self.logger)?;
        if !guard.status.mouse_online {
            return Err("Mouse is asleep or offline. Move or click the mouse to wake it.".to_string());
        }

        let dev = guard.handle.as_ref().ok_or("Scyrox handle missing")?;
        let mut flash = [0u8; 256];
        let mut addr: u16 = 0;

        while (addr as usize) < 256 {
            let chunk_len = (256 - addr as usize).min(10) as u8;
            let req = build_read_flash_packet(addr, chunk_len);
            let resp = Self::send_command_unlocked(dev, &req, true, 3)?;
            let start = addr as usize;
            let count = chunk_len as usize;
            flash[start..start + count].copy_from_slice(&resp[5..5 + count]);
            addr += chunk_len as u16;
        }

        let profile_index =
            Self::send_command_unlocked(dev, &build_packet(CMD_GET_PROFILE, 0, &[]), false, 2)
                .map(|r| r[5].min(3))
                .unwrap_or(0);

        let long_range_mode = if !guard.status.is_wired {
            Self::send_command_unlocked(dev, &build_packet(CMD_GET_LONG_RANGE, 0, &[]), false, 2)
                .ok()
                .map(|r| r[5] == 1)
        } else {
            None
        };

        let polling_rate_hz = polling_code_to_hz(flash[ADDR_REPORT_RATE as usize]);
        let dpi_count = flash[ADDR_DPI_COUNT as usize].clamp(1, 8);
        let current_dpi_index = flash[ADDR_CURRENT_DPI as usize].min(dpi_count.saturating_sub(1));

        let mut dpi_stages = Vec::with_capacity(8);
        for i in 0..8usize {
            let v_off = ADDR_DPI_VALUES_BASE as usize + i * 4;
            let c_off = ADDR_DPI_COLORS_BASE as usize + i * 4;
            let val = decode_dpi(&[
                flash[v_off],
                flash[v_off + 1],
                flash[v_off + 2],
                flash[v_off + 3],
            ]);
            let color = [flash[c_off], flash[c_off + 1], flash[c_off + 2]];
            dpi_stages.push(ScyroxDpiStage { value: val, color });
        }

        let settings = ScyroxSettings {
            profile_index,
            polling_rate_hz,
            dpi_count,
            current_dpi_index,
            dpi_stages,
            lod_mm: lod_code_to_mm(flash[ADDR_LOD as usize]),
            debounce_ms: flash[ADDR_DEBOUNCE as usize].min(30),
            motion_sync: flash[ADDR_MOTION_SYNC as usize] == 1,
            angle_snap: flash[ADDR_ANGLE_SNAP as usize] == 1,
            ripple_control: flash[ADDR_RIPPLE_CONTROL as usize] == 1,
            sensor_20k: flash[ADDR_SENSOR_20K as usize] == 1,
            performance_mode: flash[ADDR_PERFORMANCE_MODE as usize] == 1,
            sensor_mode_hp: flash[ADDR_SENSOR_MODE as usize] == 1,
            sleep_time_code: match flash[ADDR_SLEEP_TIME as usize] {
                1 | 3 | 6 | 30 | 60 | 180 => flash[ADDR_SLEEP_TIME as usize],
                _ => 6,
            },
            long_range_mode,
        };

        self.logger.success(format!(
            "Read Scyrox flash config ({} Hz, active DPI #{}, {} ms debounce).",
            settings.polling_rate_hz,
            settings.current_dpi_index + 1,
            settings.debounce_ms
        ));

        Ok(settings)
    }

    pub fn write_single_setting(&self, address: u16, value: u8) -> Result<(), String> {
        let mut guard = self.inner.lock();
        Self::ensure_connected_unlocked(&mut guard, &self.logger)?;
        if !guard.status.mouse_online {
            return Err("Mouse is asleep or offline. Move the mouse to wake it.".to_string());
        }
        let dev = guard.handle.as_ref().ok_or("Scyrox handle missing")?;
        let pkt = build_single_byte_write_packet(address, value);
        Self::send_command_unlocked(dev, &pkt, false, 3)?;
        Ok(())
    }

    pub fn write_dpi_stage(&self, stage_index: u8, dpi: u16, color: [u8; 3]) -> Result<(), String> {
        if stage_index >= 8 {
            return Err("Invalid DPI stage index (0..7)".to_string());
        }
        let mut guard = self.inner.lock();
        Self::ensure_connected_unlocked(&mut guard, &self.logger)?;
        if !guard.status.mouse_online {
            return Err("Mouse is asleep or offline. Move the mouse to wake it.".to_string());
        }
        let dev = guard.handle.as_ref().ok_or("Scyrox handle missing")?;

        let dpi_addr = ADDR_DPI_VALUES_BASE + (stage_index as u16) * 4;
        let dpi_bytes = encode_dpi(dpi);
        let pkt_dpi = build_packet(CMD_WRITE_FLASH, dpi_addr, &dpi_bytes);
        Self::send_command_unlocked(dev, &pkt_dpi, false, 3)?;

        let color_addr = ADDR_DPI_COLORS_BASE + (stage_index as u16) * 4;
        let color_bytes = encode_rgb_complement(color);
        let pkt_col = build_packet(CMD_WRITE_FLASH, color_addr, &color_bytes);
        Self::send_command_unlocked(dev, &pkt_col, false, 3)?;

        self.logger.success(format!(
            "Updated Scyrox DPI stage {} -> {} DPI",
            stage_index + 1,
            dpi
        ));
        Ok(())
    }

    pub fn set_profile(&self, profile: u8) -> Result<(), String> {
        let mut guard = self.inner.lock();
        Self::ensure_connected_unlocked(&mut guard, &self.logger)?;
        if !guard.status.mouse_online {
            return Err("Mouse is asleep or offline.".to_string());
        }
        let dev = guard.handle.as_ref().ok_or("Scyrox handle missing")?;
        let pkt = build_packet(CMD_SET_PROFILE, 0, &[profile.min(3)]);
        Self::send_command_unlocked(dev, &pkt, false, 3)?;
        self.logger
            .success(format!("Switched Scyrox to profile {}", profile.min(3) + 1));
        Ok(())
    }

    pub fn set_long_range(&self, enabled: bool) -> Result<(), String> {
        let mut guard = self.inner.lock();
        Self::ensure_connected_unlocked(&mut guard, &self.logger)?;
        if !guard.status.mouse_online {
            return Err("Mouse is asleep or offline.".to_string());
        }
        let dev = guard.handle.as_ref().ok_or("Scyrox handle missing")?;
        let mut data = [0u8; 10];
        data[0] = u8::from(enabled);
        let pkt = build_packet(CMD_SET_LONG_RANGE, 0, &data);
        Self::send_command_unlocked(dev, &pkt, false, 3)?;
        self.logger.success(format!(
            "Scyrox Long Range mode {}",
            if enabled { "enabled" } else { "disabled" }
        ));
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn compx_checksum_matches_hardware_captures() {
        // Battery query: 08 | 04 00 ... 00 | 49
        let req = build_packet(CMD_BATTERY, 0, &[]);
        assert_eq!(req[0], 0x04);
        assert_eq!(req[15], 0x49);

        // Captured battery response payload (after Report ID 0x08):
        // 04 00 00 00 02 23 00 0e 94 00 00 00 00 00 00 82
        let resp: [u8; 16] = [
            0x04, 0x00, 0x00, 0x00, 0x02, 0x23, 0x00, 0x0e, 0x94, 0x00, 0x00, 0x00, 0x00, 0x00,
            0x00, 0x82,
        ];
        assert_eq!(calculate_checksum(&resp), 0x82);
        let (pct, charging, mv) = parse_battery_payload(&resp);
        assert_eq!(pct, 35);
        assert!(!charging);
        assert_eq!(mv, 3732);
    }

    #[test]
    fn dpi_encode_decode_roundtrip() {
        for dpi in [50u16, 400, 800, 1600, 3200, 12800, 26000] {
            let encoded = encode_dpi(dpi);
            assert_eq!(decode_dpi(&encoded), dpi);
            let sum = encoded[0]
                .wrapping_add(encoded[1])
                .wrapping_add(encoded[2])
                .wrapping_add(encoded[3]);
            assert_eq!(sum, 0x55);
        }
    }

    #[test]
    fn single_byte_write_has_complement_and_checksum() {
        // Set polling rate 1000Hz (code=1) at 0x0000
        let pkt = build_single_byte_write_packet(ADDR_REPORT_RATE, 1);
        assert_eq!(pkt[0], CMD_WRITE_FLASH);
        assert_eq!(pkt[4], 2);
        assert_eq!(pkt[5], 1);
        assert_eq!(pkt[6], 0x54);
        assert_eq!(pkt[5].wrapping_add(pkt[6]), 0x55);
        assert_eq!(pkt[15], calculate_checksum(&pkt));
    }
}
