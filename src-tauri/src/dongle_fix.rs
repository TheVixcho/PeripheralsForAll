//! Integration of `ak820-dongle-linux-fix` by Luke (`druby-luke`), MIT Licensed.
//! Original project: https://github.com/druby-luke/ak820-dongle-linux-fix
//!
//! Provides BOTH:
//! 1. Built-in Rust keepalive thread that verifies the SONiX 0c45:fdfd "2.4G Dongle"
//!    using the exact 3-point check (VID/PID, product string, and vendor report
//!    descriptors 0xFF60 + 0xFF59) and holds the vendor hidraw interfaces open to drain
//!    wake-up status reports while PeripheralsForAll is running.
//! 2. Persistent Linux system fix installer/uninstaller & diagnostics (udev rule +
//!    sandboxed systemd service) so the receiver stays alive even when the app is closed.

use chrono::Local;
use parking_lot::Mutex;
use serde::{Deserialize, Serialize};
use std::fs::{self, File, OpenOptions};
use std::os::unix::fs::OpenOptionsExt;
use std::os::unix::io::AsRawFd;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Emitter};

use crate::logger::AppLogger;

const TARGET_VID: &str = "0c45";
const TARGET_PID: &str = "fdfd";
const TARGET_PRODUCT: &str = "2.4G Dongle";

// First 5 bytes of the two unpolled vendor HID report descriptors:
//   06 60 ff 09 61 -> Usage Page (Vendor 0xFF60), Usage (0x61)
//   06 59 ff 09 61 -> Usage Page (Vendor 0xFF59), Usage (0x61)
const SIG_FF60: [u8; 5] = [0x06, 0x60, 0xff, 0x09, 0x61];
const SIG_FF59: [u8; 5] = [0x06, 0x59, 0xff, 0x09, 0x61];

// Embedded scripts from druby-luke/ak820-dongle-linux-fix (MIT License)
const EMBED_KEEPALIVE_SCRIPT: &str = include_str!("../../dongle-fix/src/ak820-dongle-keepalive");
const EMBED_UDEV_RULE: &str =
    include_str!("../../dongle-fix/src/70-ak820-dongle-keepalive.rules");
const EMBED_SYSTEMD_UNIT: &str =
    include_str!("../../dongle-fix/src/ak820-dongle-keepalive@.service");
const EMBED_PERMISSIONS_RULE: &str = include_str!("../../99-peripherals-for-all.rules");

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum KeepaliveState {
    Stopped,
    WaitingForDongle,
    Active,
    PermissionDenied,
    Error,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct KeepaliveStatus {
    pub enabled: bool,
    pub state: KeepaliveState,
    pub held_nodes: Vec<String>,
    pub packets_drained: u64,
    pub last_report_hex: Option<String>,
    pub last_report_time: Option<String>,
    pub detail: String,
}

impl Default for KeepaliveStatus {
    fn default() -> Self {
        Self {
            enabled: false,
            state: KeepaliveState::Stopped,
            held_nodes: Vec::new(),
            packets_drained: 0,
            last_report_hex: None,
            last_report_time: None,
            detail: "In-app keepalive is stopped.".to_string(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HidrawInterfaceDiag {
    pub interface_id: String,
    pub hidraw_node: Option<String>,
    pub descriptor_hex: String,
    pub is_vendor_target: bool,
    pub systemd_keepalive_state: String,
    pub user_readable: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UsbDeviceDiag {
    pub usb_id: String,
    pub vid: String,
    pub pid: String,
    pub product: String,
    pub bcd_device: String,
    pub is_target_dongle: bool,
    pub target_check_reason: String,
    pub interfaces: Vec<HidrawInterfaceDiag>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DongleDiagnostics {
    pub kernel: String,
    pub systemd_fix_installed: bool,
    pub udev_permissions_installed: bool,
    pub kernel_quirk_active: bool,
    pub devices: Vec<UsbDeviceDiag>,
}

fn read_sysfs_trimmed(path: &Path) -> Option<String> {
    fs::read_to_string(path).ok().map(|s| s.trim().to_string())
}

fn read_descriptor_prefix(path: &Path) -> Option<[u8; 5]> {
    let bytes = fs::read(path).ok()?;
    if bytes.len() < 5 {
        return None;
    }
    let mut prefix = [0u8; 5];
    prefix.copy_from_slice(&bytes[..5]);
    Some(prefix)
}

fn format_hex(bytes: &[u8]) -> String {
    bytes
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect::<Vec<_>>()
        .join(" ")
}

/// Exact 3-point verification from `druby-luke/ak820-dongle-linux-fix`:
/// 1. VID == 0c45 and PID == fdfd
/// 2. Product string == "2.4G Dongle"
/// 3. Both vendor report descriptor signatures (0xFF60 & 0xFF59) present
pub fn check_usb_target(usb_dir: &Path) -> Result<(), String> {
    let vid = read_sysfs_trimmed(&usb_dir.join("idVendor")).unwrap_or_default();
    if vid != TARGET_VID {
        return Err(format!("vendor id is not {TARGET_VID}"));
    }
    let pid = read_sysfs_trimmed(&usb_dir.join("idProduct")).unwrap_or_default();
    if pid != TARGET_PID {
        return Err(format!("product id is not {TARGET_PID}"));
    }
    let product = read_sysfs_trimmed(&usb_dir.join("product")).unwrap_or_default();
    if product != TARGET_PRODUCT {
        return Err(format!("product string is not '{TARGET_PRODUCT}'"));
    }

    let mut has_ff60 = false;
    let mut has_ff59 = false;

    if let Ok(entries) = fs::read_dir(usb_dir) {
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().to_string();
            if !name.contains(":1.") {
                continue;
            }
            if let Ok(sub_entries) = fs::read_dir(entry.path()) {
                for sub in sub_entries.flatten() {
                    let sub_name = sub.file_name().to_string_lossy().to_string();
                    if !sub_name.starts_with("0003:") {
                        continue;
                    }
                    let rd_path = sub.path().join("report_descriptor");
                    if let Some(prefix) = read_descriptor_prefix(&rd_path) {
                        if prefix == SIG_FF60 {
                            has_ff60 = true;
                        } else if prefix == SIG_FF59 {
                            has_ff59 = true;
                        }
                    }
                }
            }
        }
    }

    if !has_ff60 {
        return Err("no vendor interface with usage page 0xFF60".to_string());
    }
    if !has_ff59 {
        return Err("no vendor interface with usage page 0xFF59".to_string());
    }
    Ok(())
}

/// Find the verified vendor `/dev/hidrawN` paths (usage pages 0xFF60 and 0xFF59) for any
/// plugged-in AK820 Pro 2.4GHz receiver.
fn find_verified_vendor_hidraw_nodes() -> Vec<(String, String)> {
    let mut result = Vec::new();
    let Ok(usb_entries) = fs::read_dir("/sys/bus/usb/devices") else {
        return result;
    };

    for entry in usb_entries.flatten() {
        let usb_dir = entry.path();
        if check_usb_target(&usb_dir).is_err() {
            continue;
        }
        let Ok(ifaces) = fs::read_dir(&usb_dir) else {
            continue;
        };
        for iface in ifaces.flatten() {
            let iface_name = iface.file_name().to_string_lossy().to_string();
            if !iface_name.contains(":1.") {
                continue;
            }
            let Ok(hids) = fs::read_dir(iface.path()) else {
                continue;
            };
            for hid in hids.flatten() {
                let hid_name = hid.file_name().to_string_lossy().to_string();
                if !hid_name.starts_with("0003:") {
                    continue;
                }
                let rd_path = hid.path().join("report_descriptor");
                let Some(prefix) = read_descriptor_prefix(&rd_path) else {
                    continue;
                };
                let label = if prefix == SIG_FF60 {
                    "0xFF60"
                } else if prefix == SIG_FF59 {
                    "0xFF59"
                } else {
                    continue;
                };

                let hidraw_dir = hid.path().join("hidraw");
                if let Ok(nodes) = fs::read_dir(&hidraw_dir) {
                    if let Some(node_entry) = nodes.flatten().next() {
                        let node_name = node_entry.file_name().to_string_lossy().to_string();
                        result.push((format!("/dev/{node_name}"), label.to_string()));
                    }
                }
            }
        }
    }
    result.sort_by(|a, b| a.0.cmp(&b.0));
    result
}

/// Run full Linux diagnostics matching `druby-luke/ak820-dongle-linux-fix/diagnose.sh`.
pub fn diagnose_dongle() -> DongleDiagnostics {
    let kernel = Command::new("uname")
        .arg("-r")
        .output()
        .ok()
        .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string())
        .unwrap_or_else(|| "unknown".to_string());

    let systemd_fix_installed =
        Path::new("/etc/udev/rules.d/70-ak820-dongle-keepalive.rules").exists()
            && Path::new("/etc/systemd/system/ak820-dongle-keepalive@.service").exists();

    let udev_permissions_installed = Path::new("/etc/udev/rules.d/99-peripherals-for-all.rules")
        .exists()
        || Path::new("/etc/udev/rules.d/99-ajazz-ak820pro.rules").exists()
        || Path::new("/etc/udev/rules.d/99-ajazz-keyboard.rules").exists();

    let kernel_quirk_active = fs::read_to_string("/proc/cmdline")
        .map(|s| s.to_ascii_lowercase().contains("usbhid.quirks=0x0c45:0xfdfd"))
        .unwrap_or(false);

    let mut devices = Vec::new();
    if let Ok(entries) = fs::read_dir("/sys/bus/usb/devices") {
        let mut paths: Vec<PathBuf> = entries.flatten().map(|e| e.path()).collect();
        paths.sort();

        for usb_dir in paths {
            let Some(vid) = read_sysfs_trimmed(&usb_dir.join("idVendor")) else {
                continue;
            };
            if vid != TARGET_VID {
                continue;
            }
            let usb_id = usb_dir
                .file_name()
                .map(|n| n.to_string_lossy().to_string())
                .unwrap_or_default();
            let pid = read_sysfs_trimmed(&usb_dir.join("idProduct")).unwrap_or_default();
            let product = read_sysfs_trimmed(&usb_dir.join("product")).unwrap_or_default();
            let bcd_device = read_sysfs_trimmed(&usb_dir.join("bcdDevice")).unwrap_or_default();

            let (is_target_dongle, target_check_reason) = match check_usb_target(&usb_dir) {
                Ok(()) => (true, "match".to_string()),
                Err(reason) => (false, format!("no match: {reason}")),
            };

            let mut interfaces = Vec::new();
            if let Ok(if_entries) = fs::read_dir(&usb_dir) {
                let mut if_paths: Vec<PathBuf> = if_entries.flatten().map(|e| e.path()).collect();
                if_paths.sort();

                for if_dir in if_paths {
                    let if_name = if_dir
                        .file_name()
                        .map(|n| n.to_string_lossy().to_string())
                        .unwrap_or_default();
                    if !if_name.contains(":1.") || !if_dir.is_dir() {
                        continue;
                    }

                    let mut desc_hex = "none".to_string();
                    let mut is_vendor_target = false;
                    let mut hidraw_node: Option<String> = None;

                    if let Ok(sub_entries) = fs::read_dir(&if_dir) {
                        for sub in sub_entries.flatten() {
                            let sub_name = sub.file_name().to_string_lossy().to_string();
                            if !sub_name.starts_with("0003:") {
                                continue;
                            }
                            if let Some(prefix) =
                                read_descriptor_prefix(&sub.path().join("report_descriptor"))
                            {
                                desc_hex = format_hex(&prefix);
                                if prefix == SIG_FF60 || prefix == SIG_FF59 {
                                    is_vendor_target = true;
                                }
                            }
                            if let Ok(nodes) = fs::read_dir(sub.path().join("hidraw")) {
                                if let Some(n) = nodes.flatten().next() {
                                    hidraw_node =
                                        Some(n.file_name().to_string_lossy().to_string());
                                }
                            }
                            break;
                        }
                    }

                    let systemd_keepalive_state = match &hidraw_node {
                        Some(node) => Command::new("systemctl")
                            .args(["is-active", &format!("ak820-dongle-keepalive@{node}.service")])
                            .output()
                            .ok()
                            .map(|o| {
                                let s = String::from_utf8_lossy(&o.stdout).trim().to_string();
                                if s.is_empty() {
                                    "inactive".to_string()
                                } else {
                                    s
                                }
                            })
                            .unwrap_or_else(|| "n/a".to_string()),
                        None => "n/a".to_string(),
                    };

                    let user_readable = hidraw_node
                        .as_deref()
                        .map(|node| {
                            OpenOptions::new()
                                .read(true)
                                .custom_flags(libc::O_NONBLOCK)
                                .open(format!("/dev/{node}"))
                                .is_ok()
                        })
                        .unwrap_or(false);

                    interfaces.push(HidrawInterfaceDiag {
                        interface_id: if_name,
                        hidraw_node,
                        descriptor_hex: desc_hex,
                        is_vendor_target,
                        systemd_keepalive_state,
                        user_readable,
                    });
                }
            }

            devices.push(UsbDeviceDiag {
                usb_id,
                vid,
                pid,
                product,
                bcd_device,
                is_target_dongle,
                target_check_reason,
                interfaces,
            });
        }
    }

    DongleDiagnostics {
        kernel,
        systemd_fix_installed,
        udev_permissions_installed,
        kernel_quirk_active,
        devices,
    }
}

/// Built-in Rust keepalive thread manager.
#[derive(Clone)]
pub struct DongleKeepaliveManager {
    running: Arc<AtomicBool>,
    status: Arc<Mutex<KeepaliveStatus>>,
    logger: AppLogger,
    app_handle: Arc<Mutex<Option<AppHandle>>>,
}

impl DongleKeepaliveManager {
    pub fn new(logger: AppLogger) -> Self {
        Self {
            running: Arc::new(AtomicBool::new(false)),
            status: Arc::new(Mutex::new(KeepaliveStatus::default())),
            logger,
            app_handle: Arc::new(Mutex::new(None)),
        }
    }

    pub fn attach_app(&self, handle: AppHandle) {
        *self.app_handle.lock() = Some(handle);
    }

    pub fn get_status(&self) -> KeepaliveStatus {
        self.status.lock().clone()
    }

    fn update_status(&self, f: impl FnOnce(&mut KeepaliveStatus)) {
        let snapshot = {
            let mut st = self.status.lock();
            f(&mut st);
            st.clone()
        };
        if let Some(app) = self.app_handle.lock().as_ref() {
            let _ = app.emit("dongle-keepalive-status", &snapshot);
        }
    }

    pub fn start(&self) {
        if self.running.swap(true, Ordering::SeqCst) {
            return;
        }

        self.logger.info(
            "Starting built-in 2.4GHz Dongle Keepalive (based on druby-luke/ak820-dongle-linux-fix)...",
        );

        self.update_status(|st| {
            st.enabled = true;
            st.state = KeepaliveState::WaitingForDongle;
            st.detail = "Scanning for verified SONiX 0c45:fdfd '2.4G Dongle'...".to_string();
        });

        let this = self.clone();
        thread::Builder::new()
            .name("ak820-dongle-keepalive".to_string())
            .spawn(move || this.worker_loop())
            .ok();
    }

    pub fn stop(&self) {
        if !self.running.swap(false, Ordering::SeqCst) {
            return;
        }
        self.logger.info("Built-in 2.4GHz Dongle Keepalive stopped.");
        self.update_status(|st| {
            st.enabled = false;
            st.state = KeepaliveState::Stopped;
            st.held_nodes.clear();
            st.detail = "In-app keepalive is stopped.".to_string();
        });
    }

    fn worker_loop(&self) {
        struct HeldNode {
            path: String,
            label: String,
            file: File,
        }

        let mut held: Vec<HeldNode> = Vec::new();
        let mut last_perm_logged = false;

        while self.running.load(Ordering::SeqCst) {
            if held.is_empty() {
                let targets = find_verified_vendor_hidraw_nodes();
                if targets.is_empty() {
                    last_perm_logged = false;
                    self.update_status(|st| {
                        st.state = KeepaliveState::WaitingForDongle;
                        st.held_nodes.clear();
                        st.detail =
                            "No verified 0c45:fdfd '2.4G Dongle' detected. Waiting for plug-in..."
                                .to_string();
                    });
                    for _ in 0..8 {
                        if !self.running.load(Ordering::SeqCst) {
                            break;
                        }
                        thread::sleep(Duration::from_millis(250));
                    }
                    continue;
                }

                let mut perm_denied = false;
                let mut open_err = String::new();
                for (path, label) in &targets {
                    match OpenOptions::new()
                        .read(true)
                        .custom_flags(libc::O_NONBLOCK | libc::O_CLOEXEC)
                        .open(path)
                    {
                        Ok(file) => {
                            held.push(HeldNode {
                                path: path.clone(),
                                label: label.clone(),
                                file,
                            });
                        }
                        Err(e) => {
                            if e.raw_os_error() == Some(libc::EACCES)
                                || e.raw_os_error() == Some(libc::EPERM)
                            {
                                perm_denied = true;
                            }
                            open_err = format!("{path}: {e}");
                        }
                    }
                }

                if held.is_empty() {
                    if perm_denied {
                        if !last_perm_logged {
                            self.logger.warning(format!(
                                "Dongle Keepalive permission denied ({open_err}). Install udev rules or the systemd fix."
                            ));
                            last_perm_logged = true;
                        }
                        self.update_status(|st| {
                            st.state = KeepaliveState::PermissionDenied;
                            st.held_nodes.clear();
                            st.detail = format!(
                                "Permission denied opening vendor hidraw nodes ({open_err}). Install udev rules or systemd service."
                            );
                        });
                    } else {
                        self.update_status(|st| {
                            st.state = KeepaliveState::Error;
                            st.held_nodes.clear();
                            st.detail = format!("Could not open dongle nodes: {open_err}");
                        });
                    }
                    for _ in 0..12 {
                        if !self.running.load(Ordering::SeqCst) {
                            break;
                        }
                        thread::sleep(Duration::from_millis(250));
                    }
                    continue;
                }

                last_perm_logged = false;
                let summary_nodes: Vec<String> = held
                    .iter()
                    .map(|n| format!("{} ({})", n.path, n.label))
                    .collect();
                self.logger.success(format!(
                    "2.4GHz Dongle Keepalive active: polling {}",
                    summary_nodes.join(", ")
                ));
                self.update_status(|st| {
                    st.state = KeepaliveState::Active;
                    st.held_nodes = summary_nodes.clone();
                    st.detail = format!(
                        "Actively polling {} vendor interface(s) to prevent sleep stalls.",
                        held.len()
                    );
                });
            }

            // Poll all held vendor hidraw fds with a 500ms timeout
            let mut pollfds: Vec<libc::pollfd> = held
                .iter()
                .map(|n| libc::pollfd {
                    fd: n.file.as_raw_fd(),
                    events: libc::POLLIN,
                    revents: 0,
                })
                .collect();

            let ret = unsafe { libc::poll(pollfds.as_mut_ptr(), pollfds.len() as libc::nfds_t, 500) };
            if ret < 0 {
                let err = std::io::Error::last_os_error();
                if err.raw_os_error() == Some(libc::EINTR) {
                    continue;
                }
                held.clear();
                continue;
            }
            if ret == 0 {
                continue;
            }

            let mut disconnected = false;
            let mut buf = [0u8; 128];

            for (idx, pfd) in pollfds.iter().enumerate() {
                if (pfd.revents & (libc::POLLERR | libc::POLLHUP | libc::POLLNVAL)) != 0 {
                    disconnected = true;
                    break;
                }
                if (pfd.revents & libc::POLLIN) != 0 {
                    let nread = unsafe {
                        libc::read(pfd.fd, buf.as_mut_ptr() as *mut libc::c_void, buf.len())
                    };
                    if nread > 0 {
                        let data = &buf[..nread as usize];
                        let hex = format_hex(&data[..data.len().min(16)]);
                        let now_str = Local::now().format("%H:%M:%S").to_string();
                        let label = held[idx].label.clone();
                        self.logger.info(format!(
                            "Dongle keepalive drained {nread}B report on {label}: {hex}"
                        ));
                        self.update_status(|st| {
                            st.packets_drained += 1;
                            st.last_report_hex = Some(hex);
                            st.last_report_time = Some(now_str);
                        });
                    } else if nread < 0 {
                        let err = std::io::Error::last_os_error();
                        match err.raw_os_error() {
                            Some(libc::EAGAIN) => {}
                            Some(libc::ENODEV) | Some(libc::EIO) | Some(libc::ENOENT) => {
                                disconnected = true;
                                break;
                            }
                            _ => {
                                disconnected = true;
                                break;
                            }
                        }
                    }
                }
            }

            if disconnected {
                self.logger
                    .info("2.4GHz Dongle unplugged or reset; releasing keepalive handles.");
                held.clear();
                self.update_status(|st| {
                    st.state = KeepaliveState::WaitingForDongle;
                    st.held_nodes.clear();
                    st.detail = "Dongle unplugged. Waiting for reconnection...".to_string();
                });
            }
        }
    }
}

/// Install the persistent udev + systemd keepalive service by Luke (`druby-luke`) via `pkexec`.
pub fn install_system_dongle_fix(logger: &AppLogger) -> Result<String, String> {
    let tmp_dir = std::env::temp_dir().join("peripherals-for-all-dongle-fix");
    fs::create_dir_all(&tmp_dir).map_err(|e| format!("Temp dir error: {e}"))?;

    let helper_src = tmp_dir.join("ak820-dongle-keepalive");
    let rule_src = tmp_dir.join("70-ak820-dongle-keepalive.rules");
    let unit_src = tmp_dir.join("ak820-dongle-keepalive@.service");

    fs::write(&helper_src, EMBED_KEEPALIVE_SCRIPT)
        .map_err(|e| format!("Failed writing helper script: {e}"))?;
    fs::write(&rule_src, EMBED_UDEV_RULE)
        .map_err(|e| format!("Failed writing udev rule: {e}"))?;
    fs::write(&unit_src, EMBED_SYSTEMD_UNIT)
        .map_err(|e| format!("Failed writing systemd unit: {e}"))?;

    let script = format!(
        r#"set -eu
LIBEXEC=/usr/local/libexec/ak820-dongle-fix
if ! mkdir -p "$LIBEXEC" 2>/dev/null || ! [ -w "$LIBEXEC" ]; then
  LIBEXEC=/etc/ak820-dongle-fix
fi
install -Dm755 '{helper}' "$LIBEXEC/ak820-dongle-keepalive"
install -Dm644 '{rule}' /etc/udev/rules.d/70-ak820-dongle-keepalive.rules
sed "s#/usr/local/libexec/ak820-dongle-fix#$LIBEXEC#" '{unit}' > /etc/systemd/system/ak820-dongle-keepalive@.service
chmod 644 /etc/systemd/system/ak820-dongle-keepalive@.service
command -v restorecon >/dev/null 2>&1 && restorecon -R "$LIBEXEC" /etc/udev/rules.d/70-ak820-dongle-keepalive.rules /etc/systemd/system/ak820-dongle-keepalive@.service || true
systemctl daemon-reload
udevadm control --reload
for h in /sys/class/hidraw/hidraw*; do
  [ -e "$h" ] || continue
  usb=$(readlink -f "$h/device/../..")
  [ "$(cat "$usb/idVendor" 2>/dev/null):$(cat "$usb/idProduct" 2>/dev/null)" = "0c45:fdfd" ] || continue
  udevadm trigger --action=add "$h"
done
udevadm settle || true
echo "Systemd keepalive fix installed into $LIBEXEC"
"#,
        helper = helper_src.display(),
        rule = rule_src.display(),
        unit = unit_src.display(),
    );

    logger.info("Requesting privilege elevation (pkexec) to install ak820-dongle-linux-fix...");
    let output = Command::new("pkexec")
        .args(["sh", "-c", &script])
        .output()
        .map_err(|e| format!("Failed to launch pkexec: {e}"))?;

    let _ = fs::remove_dir_all(&tmp_dir);

    if output.status.success() {
        let msg = String::from_utf8_lossy(&output.stdout).trim().to_string();
        logger.success(format!("System dongle keepalive fix installed: {msg}"));
        Ok(msg)
    } else {
        let err = String::from_utf8_lossy(&output.stderr).trim().to_string();
        logger.error(format!("System dongle fix install failed: {err}"));
        Err(if err.is_empty() {
            "Authentication cancelled or installation failed.".to_string()
        } else {
            err
        })
    }
}

/// Uninstall the persistent udev + systemd keepalive service via `pkexec`.
pub fn uninstall_system_dongle_fix(logger: &AppLogger) -> Result<String, String> {
    let script = r#"set -eu
systemctl stop 'ak820-dongle-keepalive@*.service' 2>/dev/null || true
rm -f /etc/udev/rules.d/70-ak820-dongle-keepalive.rules /etc/systemd/system/ak820-dongle-keepalive@.service
rm -rf /usr/local/libexec/ak820-dongle-fix /etc/ak820-dongle-fix
systemctl daemon-reload
udevadm control --reload
echo "Systemd keepalive fix removed."
"#;

    logger.info("Requesting privilege elevation (pkexec) to uninstall ak820-dongle-linux-fix...");
    let output = Command::new("pkexec")
        .args(["sh", "-c", script])
        .output()
        .map_err(|e| format!("Failed to launch pkexec: {e}"))?;

    if output.status.success() {
        let msg = String::from_utf8_lossy(&output.stdout).trim().to_string();
        logger.success(msg.clone());
        Ok(msg)
    } else {
        let err = String::from_utf8_lossy(&output.stderr).trim().to_string();
        logger.error(format!("System dongle fix uninstall failed: {err}"));
        Err(if err.is_empty() {
            "Authentication cancelled or uninstall failed.".to_string()
        } else {
            err
        })
    }
}

/// Install the universal udev permission rules (`99-peripherals-for-all.rules`) via `pkexec`.
/// Covers both Ajazz AK820 Pro (0x0c45) and Scyrox V8/V6 CompX (0x3554).
pub fn install_udev_permissions(logger: &AppLogger) -> Result<String, String> {
    let tmp_rule = std::env::temp_dir().join("99-peripherals-for-all.rules");
    fs::write(&tmp_rule, EMBED_PERMISSIONS_RULE)
        .map_err(|e| format!("Failed writing temp udev rule: {e}"))?;

    let script = format!(
        r#"set -eu
install -Dm644 '{}' /etc/udev/rules.d/99-peripherals-for-all.rules
udevadm control --reload-rules
udevadm trigger --subsystem-match=hidraw
udevadm trigger --subsystem-match=usb
echo "Universal udev permissions installed to /etc/udev/rules.d/99-peripherals-for-all.rules"
"#,
        tmp_rule.display()
    );

    logger.info("Requesting privilege elevation (pkexec) to install 99-peripherals-for-all.rules...");
    let output = Command::new("pkexec")
        .args(["sh", "-c", &script])
        .output()
        .map_err(|e| format!("Failed to launch pkexec: {e}"))?;

    let _ = fs::remove_file(&tmp_rule);

    if output.status.success() {
        let msg = String::from_utf8_lossy(&output.stdout).trim().to_string();
        logger.success(msg.clone());
        Ok(msg)
    } else {
        let err = String::from_utf8_lossy(&output.stderr).trim().to_string();
        logger.error(format!("udev permission install failed: {err}"));
        Err(if err.is_empty() {
            "Authentication cancelled or udev installation failed.".to_string()
        } else {
            err
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn three_point_target_check_matches_only_ak820_dongle() {
        let base = std::env::temp_dir().join(format!(
            "ak820-dongle-test-{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&base);
        fs::create_dir_all(base.join("1-1:1.3/0003:0C45:FDFD.0001")).unwrap();
        fs::create_dir_all(base.join("1-1:1.4/0003:0C45:FDFD.0002")).unwrap();

        fs::write(base.join("idVendor"), "0c45\n").unwrap();
        fs::write(base.join("idProduct"), "fdfd\n").unwrap();
        fs::write(base.join("product"), "2.4G Dongle\n").unwrap();
        fs::write(
            base.join("1-1:1.3/0003:0C45:FDFD.0001/report_descriptor"),
            [0x06, 0x60, 0xff, 0x09, 0x61, 0xa1, 0x01],
        )
        .unwrap();
        fs::write(
            base.join("1-1:1.4/0003:0C45:FDFD.0002/report_descriptor"),
            [0x06, 0x59, 0xff, 0x09, 0x61, 0xa1, 0x01],
        )
        .unwrap();

        assert!(check_usb_target(&base).is_ok());

        // Wrong product string must be rejected
        fs::write(base.join("product"), "Other Mouse\n").unwrap();
        assert!(check_usb_target(&base).is_err());

        // Wired keyboard PID (800a) must be rejected
        fs::write(base.join("product"), "2.4G Dongle\n").unwrap();
        fs::write(base.join("idProduct"), "800a\n").unwrap();
        assert!(check_usb_target(&base).is_err());

        let _ = fs::remove_dir_all(&base);
    }
}
