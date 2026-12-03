use chrono::{Datelike, Local, Timelike};
use hidapi::{HidApi, HidDevice};
use parking_lot::Mutex;
use std::ffi::CString;
use std::fs::{self, File, OpenOptions};
use std::io::{Read, Write};
use std::os::unix::fs::OpenOptionsExt;
use std::os::unix::io::AsRawFd;
use std::path::Path;
use std::sync::atomic::{AtomicBool, AtomicU16, AtomicU32, Ordering};
use std::sync::Arc;
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Emitter};

use crate::config::gallery_dir;
use crate::image_processor::{
    build_solid_color_payload, process_image_or_gif, ProcessedTftMedia,
};
use crate::keyboards::defs::*;
use crate::logger::AppLogger;

const fn control_packet(cmd: u8, b2: u8, b8: u8) -> [u8; PACKET_LENGTH] {
    let mut pkt = [0u8; PACKET_LENGTH];
    pkt[0] = COMMAND_PREFIX;
    pkt[1] = cmd;
    pkt[2] = b2;
    pkt[8] = b8;
    pkt
}

const START_PKT: [u8; PACKET_LENGTH] = control_packet(START_COMMAND, 0x00, 0x01);
const SAVE_PKT: [u8; PACKET_LENGTH] = control_packet(SAVE_COMMAND, 0x00, 0x00);
const START_MODE_PKT: [u8; PACKET_LENGTH] = control_packet(MODE_COMMAND, 0x00, 0x01);
const START_SLEEP_PKT: [u8; PACKET_LENGTH] = control_packet(SLEEP_COMMAND, 0x01, 0x01);
const START_TIME_PKT: [u8; PACKET_LENGTH] = control_packet(TIME_COMMAND, 0x00, 0x01);
const CUSTOM_LIGHT_PKT: [u8; PACKET_LENGTH] = control_packet(CUSTOM_LIGHT_COMMAND, 0x00, 0x09);

/// Scan Linux sysfs for physically connected AK820 Pro USB cable or 2.4GHz dongle (works without root).
pub fn detect_ak820_sysfs() -> Option<u16> {
    let Ok(entries) = fs::read_dir("/sys/bus/usb/devices") else {
        return None;
    };
    let mut found_wireless = None;
    for entry in entries.flatten() {
        let dir = entry.path();
        let vid = fs::read_to_string(dir.join("idVendor"))
            .unwrap_or_default()
            .trim()
            .to_ascii_lowercase();
        if u16::from_str_radix(&vid, 16).ok() != Some(AJAZZ_VID) {
            continue;
        }
        let pid_str = fs::read_to_string(dir.join("idProduct"))
            .unwrap_or_default()
            .trim()
            .to_ascii_lowercase();
        if let Ok(pid) = u16::from_str_radix(&pid_str, 16) {
            if pid == AK820PRO_PID || pid == AK820PRO_PID_ALT {
                return Some(pid);
            }
            if pid == AK820PRO_PID_WIRELESS {
                let prod = fs::read_to_string(dir.join("product"))
                    .unwrap_or_default()
                    .trim()
                    .to_string();
                if prod == "2.4G Dongle" {
                    found_wireless = Some(pid);
                }
            }
        }
    }
    found_wireless
}

struct Ak820Inner {
    wired_handle: Option<HidDevice>,
    wireless_handle: Option<HidDevice>,
    disp_file: Option<File>,
    pid: u16,
    wired_path: Option<String>,
    wireless_path: Option<String>,
    disp_path: Option<String>,
    product_name: String,
    last_error: String,
}

impl Default for Ak820Inner {
    fn default() -> Self {
        Self {
            wired_handle: None,
            wireless_handle: None,
            disp_file: None,
            pid: 0,
            wired_path: None,
            wireless_path: None,
            disp_path: None,
            product_name: "Ajazz AK820 Pro".to_string(),
            last_error: String::new(),
        }
    }
}

#[derive(Clone)]
pub struct Ak820Pro {
    inner: Arc<Mutex<Ak820Inner>>,
    logger: AppLogger,
    uploading: Arc<AtomicBool>,
    progress_bits: Arc<AtomicU32>,
    current_chunk: Arc<AtomicU16>,
    total_chunks: Arc<AtomicU16>,
    upload_detail: Arc<Mutex<String>>,
}

impl Ak820Pro {
    pub fn new(logger: AppLogger) -> Self {
        Self {
            inner: Arc::new(Mutex::new(Ak820Inner::default())),
            logger,
            uploading: Arc::new(AtomicBool::new(false)),
            progress_bits: Arc::new(AtomicU32::new(0)),
            current_chunk: Arc::new(AtomicU16::new(0)),
            total_chunks: Arc::new(AtomicU16::new(0)),
            upload_detail: Arc::new(Mutex::new(String::new())),
        }
    }

    pub fn open_handles(&self) -> DeviceStatus {
        let mut guard = self.inner.lock();
        Self::close_unlocked(&mut guard);
        let _ = Self::open_unlocked(&mut guard, &self.logger);
        Self::status_from_inner(&guard)
    }

    pub fn get_status(&self) -> DeviceStatus {
        let guard = self.inner.lock();
        Self::status_from_inner(&guard)
    }

    pub fn get_upload_progress(&self) -> UploadProgress {
        let progress = f32::from_bits(self.progress_bits.load(Ordering::Relaxed));
        let uploading = self.uploading.load(Ordering::Relaxed);
        UploadProgress {
            uploading,
            progress,
            current_chunk: self.current_chunk.load(Ordering::Relaxed),
            total_chunks: self.total_chunks.load(Ordering::Relaxed),
            status_detail: self.upload_detail.lock().clone(),
            completed: !uploading && progress >= 1.0,
            error: None,
        }
    }

    fn status_from_inner(inner: &Ak820Inner) -> DeviceStatus {
        let wired = inner.wired_handle.is_some();
        let wireless = inner.wireless_handle.is_some();
        let connected = wired || wireless;
        let sysfs_pid = if connected {
            Some(inner.pid)
        } else {
            detect_ak820_sysfs()
        };
        let detected = sysfs_pid.is_some();
        let needs_udev = detected && !connected;
        let pid = sysfs_pid.unwrap_or(inner.pid);

        let connection_summary = match (wired, wireless, needs_udev) {
            (true, true, _) => "USB Cable + 2.4GHz Dongle".to_string(),
            (true, false, _) => "USB Cable".to_string(),
            (false, true, _) => "2.4GHz Dongle".to_string(),
            (false, false, true) => "Permission Required (udev)".to_string(),
            (false, false, false) => "Disconnected".to_string(),
        };

        DeviceStatus {
            detected,
            needs_udev,
            connected,
            wired,
            wireless,
            display_available: inner.disp_file.is_some(),
            pid,
            pid_hex: format!("0x{pid:04x}"),
            wired_path: inner.wired_path.clone(),
            wireless_path: inner.wireless_path.clone(),
            disp_path: inner.disp_path.clone(),
            connection_summary,
            last_error: inner.last_error.clone(),
            product_name: inner.product_name.clone(),
        }
    }

    fn close_unlocked(inner: &mut Ak820Inner) {
        inner.disp_file = None;
        inner.disp_path = None;
        inner.wired_handle = None;
        inner.wired_path = None;
        inner.wireless_handle = None;
        inner.wireless_path = None;
        inner.pid = 0;
    }

    fn open_unlocked(inner: &mut Ak820Inner, logger: &AppLogger) -> Result<(), String> {
        if inner.wired_handle.is_some() || inner.wireless_handle.is_some() {
            return Ok(());
        }

        logger.info("Scanning HID devices (VID 0x0c45)...");
        let api = HidApi::new().map_err(|e| {
            let msg = format!("Failed to initialize HIDAPI: {e}");
            inner.last_error = msg.clone();
            logger.error(msg.clone());
            msg
        })?;

        let mut cmd_path_wired: Option<String> = None;
        let mut disp_path_wired: Option<String> = None;
        let mut cmd_path_wireless: Option<String> = None;
        let mut found_wired_pid: u16 = 0;
        let mut found_product: Option<String> = None;

        for dev in api.device_list() {
            if dev.vendor_id() != AJAZZ_VID {
                continue;
            }
            let Ok(path_str) = dev.path().to_str() else {
                continue;
            };
            let pid = dev.product_id();
            let iface = dev.interface_number();
            let usage_page = dev.usage_page();

            if pid == AK820PRO_PID || pid == AK820PRO_PID_ALT {
                found_wired_pid = pid;
                if let Some(p) = dev.product_string() {
                    if !p.trim().is_empty() {
                        found_product = Some(p.trim().to_string());
                    }
                }
                if usage_page == 0xff13 || iface == 3 {
                    cmd_path_wired = Some(path_str.to_string());
                } else if usage_page == 0xff68 || iface == 2 {
                    disp_path_wired = Some(path_str.to_string());
                }
            } else if pid == AK820PRO_PID_WIRELESS {
                if found_product.is_none() {
                    if let Some(p) = dev.product_string() {
                        if !p.trim().is_empty() {
                            found_product = Some(format!("Ajazz AK820 Pro ({})", p.trim()));
                        }
                    }
                }
                if iface == 4 || usage_page == 0xff59 {
                    cmd_path_wireless = Some(path_str.to_string());
                } else if cmd_path_wireless.is_none() && (iface == 3 || usage_page == 0xff60) {
                    cmd_path_wireless = Some(path_str.to_string());
                }
            }
        }

        if let Some(prod) = found_product {
            inner.product_name = prod;
        }

        if let Some(ref path) = cmd_path_wired {
            if let Ok(c_path) = CString::new(path.as_str()) {
                match api.open_path(&c_path) {
                    Ok(dev) => {
                        inner.wired_handle = Some(dev);
                        inner.wired_path = Some(path.clone());
                        inner.pid = found_wired_pid;
                        inner.last_error.clear();
                        logger.success(format!(
                            "Connected to USB Cable (PID 0x{found_wired_pid:04x}) on {path}"
                        ));

                        if let Some(ref dpath) = disp_path_wired {
                            match OpenOptions::new()
                                .read(true)
                                .write(true)
                                .custom_flags(libc::O_CLOEXEC)
                                .open(dpath)
                            {
                                Ok(file) => {
                                    inner.disp_file = Some(file);
                                    inner.disp_path = Some(dpath.clone());
                                    logger.success(format!("TFT display channel opened on {dpath}"));
                                }
                                Err(e) => {
                                    logger.warning(format!(
                                        "Could not open TFT display channel on {dpath}: {e}"
                                    ));
                                }
                            }
                        }
                    }
                    Err(e) => {
                        logger.warning(format!("Could not open wired path {path}: {e}"));
                    }
                }
            }
        }

        if let Some(ref wpath) = cmd_path_wireless {
            if let Ok(c_path) = CString::new(wpath.as_str()) {
                match api.open_path(&c_path) {
                    Ok(dev) => {
                        inner.wireless_handle = Some(dev);
                        inner.wireless_path = Some(wpath.clone());
                        if inner.wired_handle.is_none() {
                            inner.pid = AK820PRO_PID_WIRELESS;
                        }
                        inner.last_error.clear();
                        logger.success(format!(
                            "Connected to 2.4GHz Dongle (PID 0xfdfd) on {wpath}"
                        ));
                    }
                    Err(e) => {
                        logger.warning(format!("Could not open 2.4GHz dongle path {wpath}: {e}"));
                    }
                }
            }
        }

        if inner.wired_handle.is_some() || inner.wireless_handle.is_some() {
            Ok(())
        } else {
            let msg = if cmd_path_wired.is_some() || cmd_path_wireless.is_some() {
                "Device detected, but permission denied. Install udev rules and replug."
                    .to_string()
            } else {
                "No Ajazz AK820 Pro found (VID 0x0c45). Check cable or 2.4GHz dongle.".to_string()
            };
            inner.last_error = msg.clone();
            logger.error(msg.clone());
            Err(msg)
        }
    }

    fn send_packet(inner: &Ak820Inner, payload64: &[u8; PACKET_LENGTH]) -> bool {
        if inner.wired_handle.is_none() && inner.wireless_handle.is_none() {
            return false;
        }
        let mut report = [0u8; 65];
        report[0] = 0x00;
        report[1..65].copy_from_slice(payload64);

        let mut ok = false;
        if let Some(ref dev) = inner.wired_handle {
            if dev.send_feature_report(&report).is_ok() {
                ok = true;
            }
        }
        if let Some(ref dev) = inner.wireless_handle {
            if dev.send_feature_report(&report).is_ok() {
                ok = true;
            }
        }
        thread::sleep(Duration::from_millis(40));
        ok
    }

    fn handshake(inner: &Ak820Inner) {
        let mut report = [0u8; 65];
        if let Some(ref dev) = inner.wired_handle {
            report[0] = 0x00;
            let _ = dev.get_feature_report(&mut report);
        }
        if let Some(ref dev) = inner.wireless_handle {
            report[0] = 0x00;
            let _ = dev.get_feature_report(&mut report);
        }
        thread::sleep(Duration::from_millis(40));
    }

    fn set_mode_unlocked(
        inner: &mut Ak820Inner,
        logger: &AppLogger,
        mode: LightingMode,
        r: u8,
        g: u8,
        b: u8,
        rainbow: bool,
        brightness: u8,
        speed: u8,
        direction: Direction,
    ) -> Result<(), String> {
        if inner.wired_handle.is_none() && inner.wireless_handle.is_none() {
            Self::open_unlocked(inner, logger)?;
        }

        let b_clamped = brightness.min(MAX_BRIGHTNESS);
        let s_clamped = speed.min(MAX_SPEED);

        logger.info(format!(
            "Applying lighting mode {} (RGB:{},{},{} | Brightness:{} | Speed:{} | Rainbow:{})",
            mode as u8,
            r,
            g,
            b,
            b_clamped,
            s_clamped,
            if rainbow { "yes" } else { "no" }
        ));

        let data = build_mode_packet(mode, r, g, b, rainbow, b_clamped, s_clamped, direction);

        Self::send_packet(inner, &START_PKT);
        Self::send_packet(inner, &START_MODE_PKT);
        Self::handshake(inner);
        let sent = Self::send_packet(inner, &data);
        Self::send_packet(inner, &SAVE_PKT);
        Self::handshake(inner);

        if !sent {
            Self::close_unlocked(inner);
            let err = "Failed to send lighting packet (device may have disconnected).".to_string();
            inner.last_error = err.clone();
            logger.error(err.clone());
            return Err(err);
        }

        logger.success("Lighting mode applied and saved to keyboard.");
        Ok(())
    }

    fn set_sleep_time_unlocked(
        inner: &mut Ak820Inner,
        logger: &AppLogger,
        sleep_time: LightSleepTime,
    ) -> Result<(), String> {
        if inner.wired_handle.is_none() && inner.wireless_handle.is_none() {
            Self::open_unlocked(inner, logger)?;
        }

        let settings = Ak820SystemSettings {
            sleep_delay: sleep_time as u8,
            ..Ak820SystemSettings::default()
        };
        let data = build_system_packet(&settings);

        Self::send_packet(inner, &START_PKT);
        Self::send_packet(inner, &START_SLEEP_PKT);
        Self::handshake(inner);
        Self::send_packet(inner, &data);
        Self::send_packet(inner, &SAVE_PKT);
        Self::handshake(inner);
        Ok(())
    }

    #[allow(clippy::too_many_arguments)]
    pub fn apply_lighting(
        &self,
        mode: LightingMode,
        r: u8,
        g: u8,
        b: u8,
        rainbow: bool,
        brightness: u8,
        speed: u8,
        direction: Direction,
        sleep_delay: LightSleepTime,
    ) -> Result<(), String> {
        let mut guard = self.inner.lock();
        Self::set_mode_unlocked(
            &mut guard,
            &self.logger,
            mode,
            r,
            g,
            b,
            rainbow,
            brightness,
            speed,
            direction,
        )?;
        if sleep_delay != LightSleepTime::None {
            Self::set_sleep_time_unlocked(&mut guard, &self.logger, sleep_delay)?;
        }
        Ok(())
    }

    pub fn apply_system_settings(&self, settings: &Ak820SystemSettings) -> Result<(), String> {
        let mut guard = self.inner.lock();
        if guard.wired_handle.is_none() && guard.wireless_handle.is_none() {
            Self::open_unlocked(&mut guard, &self.logger)?;
        }

        let data = build_system_packet(settings);
        self.logger.info(format!(
            "Applying AK820 hardware settings (WinLock:{}, AltF4Lock:{}, AltTabLock:{}, FnToggle:{}, Sleep:{}, Response:{})...",
            settings.block_win,
            settings.block_alt_f4,
            settings.block_alt_tab,
            settings.fn_toggle,
            settings.sleep_delay,
            settings.response_level
        ));

        Self::send_packet(&guard, &START_PKT);
        Self::send_packet(&guard, &START_SLEEP_PKT);
        Self::handshake(&guard);
        let sent = Self::send_packet(&guard, &data);
        Self::send_packet(&guard, &SAVE_PKT);
        Self::handshake(&guard);

        if !sent {
            let err = "Failed to send AK820 hardware system settings.".to_string();
            self.logger.error(err.clone());
            return Err(err);
        }

        self.logger
            .success("AK820 Pro hardware settings applied successfully.");
        Ok(())
    }

    pub fn set_per_key_rgb(&self, key_colors: &[KeyColor]) -> Result<(), String> {
        let mut guard = self.inner.lock();
        if guard.wired_handle.is_none() && guard.wireless_handle.is_none() {
            Self::open_unlocked(&mut guard, &self.logger)?;
        }

        self.logger
            .info("Preparing 144-key per-key RGB matrix buffer...");

        let mut buffer = [0u8; 576];
        for i in 0..144usize {
            buffer[i * 4] = i as u8;
        }
        for kc in key_colors {
            let idx = kc.key_index as usize;
            if idx < 144 {
                buffer[idx * 4] = kc.key_index;
                buffer[idx * 4 + 1] = kc.r;
                buffer[idx * 4 + 2] = kc.g;
                buffer[idx * 4 + 3] = kc.b;
            }
        }

        Self::send_packet(&guard, &START_PKT);
        Self::send_packet(&guard, &CUSTOM_LIGHT_PKT);

        for p in 0..9 {
            let mut pkt = [0u8; PACKET_LENGTH];
            pkt.copy_from_slice(&buffer[p * 64..(p + 1) * 64]);
            Self::send_packet(&guard, &pkt);
        }

        Self::send_packet(&guard, &SAVE_PKT);

        Self::set_mode_unlocked(
            &mut guard,
            &self.logger,
            LightingMode::Custom,
            255,
            255,
            255,
            false,
            MAX_BRIGHTNESS,
            MAX_SPEED,
            Direction::Left,
        )?;

        self.logger.success("Per-key RGB matrix applied to keyboard.");
        Ok(())
    }

    pub fn sync_clock(&self, slot: u8) -> Result<(), String> {
        let now = Local::now();
        let req = CustomClockRequest {
            year: now.year() as u16,
            month: now.month() as u8,
            day: now.day() as u8,
            hour: now.hour() as u8,
            minute: now.minute() as u8,
            second: now.second() as u8,
        };
        self.set_custom_clock(slot, &req)
    }

    pub fn set_custom_clock(&self, slot: u8, clock: &CustomClockRequest) -> Result<(), String> {
        let mut guard = self.inner.lock();
        if guard.wired_handle.is_none() && guard.wireless_handle.is_none() {
            Self::open_unlocked(&mut guard, &self.logger)?;
        }

        self.logger.info(format!(
            "Setting AK820 TFT RTC clock to {:04}-{:02}-{:02} {:02}:{:02}:{:02}...",
            clock.year, clock.month, clock.day, clock.hour, clock.minute, clock.second
        ));

        let time_data = build_clock_packet(slot, clock);

        Self::send_packet(&guard, &START_PKT);
        Self::send_packet(&guard, &START_TIME_PKT);
        Self::handshake(&guard);
        let sent = Self::send_packet(&guard, &time_data);
        Self::send_packet(&guard, &SAVE_PKT);
        Self::handshake(&guard);

        if !sent {
            let err = "Failed to send RTC time packet.".to_string();
            self.logger.error(err.clone());
            return Err(err);
        }

        self.logger
            .success("TFT clock updated (keyboard switched to clock screen).");
        Ok(())
    }

    fn flash_processed_media(
        &self,
        guard: &mut Ak820Inner,
        processed: &ProcessedTftMedia,
        app_handle: Option<&AppHandle>,
        success_msg: String,
    ) -> Result<(), String> {
        let target_slot: u8 = 1;
        let total_chunks = processed.payload.len().div_ceil(IMAGE_CHUNK_SIZE) as u16;
        self.total_chunks.store(total_chunks, Ordering::Relaxed);
        self.current_chunk.store(0, Ordering::Relaxed);
        self.progress_bits.store(0.0f32.to_bits(), Ordering::Relaxed);
        self.uploading.store(true, Ordering::Relaxed);
        *self.upload_detail.lock() = "Transferring chunks to TFT screen...".to_string();

        let emit_progress = |uploading: bool,
                             cur: u16,
                             total: u16,
                             progress: f32,
                             detail: &str,
                             completed: bool,
                             error: Option<String>| {
            if let Some(app) = app_handle {
                let _ = app.emit(
                    "tft-upload-progress",
                    UploadProgress {
                        uploading,
                        progress,
                        current_chunk: cur,
                        total_chunks: total,
                        status_detail: detail.to_string(),
                        completed,
                        error,
                    },
                );
            }
        };

        emit_progress(
            true,
            0,
            total_chunks,
            0.0,
            "Starting TFT transfer...",
            false,
            None,
        );

        let mut cmd_image = [0u8; PACKET_LENGTH];
        cmd_image[0] = COMMAND_PREFIX;
        cmd_image[1] = IMAGE_COMMAND;
        cmd_image[2] = target_slot;
        cmd_image[8] = (total_chunks & 0xFF) as u8;
        cmd_image[9] = ((total_chunks >> 8) & 0xFF) as u8;

        Self::send_packet(guard, &START_PKT);
        Self::handshake(guard);
        Self::send_packet(guard, &cmd_image);
        Self::handshake(guard);

        let mut chunk_buf = [0u8; 1 + IMAGE_CHUNK_SIZE];
        chunk_buf[0] = 0x00;

        for i in 0..total_chunks {
            let offset = (i as usize) * IMAGE_CHUNK_SIZE;
            let len = IMAGE_CHUNK_SIZE.min(processed.payload.len() - offset);
            chunk_buf[1..1 + len].copy_from_slice(&processed.payload[offset..offset + len]);
            if len < IMAGE_CHUNK_SIZE {
                chunk_buf[1 + len..].fill(0xFF);
            }

            let disp_file = guard.disp_file.as_mut().ok_or_else(|| {
                self.uploading.store(false, Ordering::Relaxed);
                "TFT display handle lost during transfer.".to_string()
            })?;

            if let Err(e) = disp_file.write_all(&chunk_buf) {
                self.uploading.store(false, Ordering::Relaxed);
                let err = format!("Error writing chunk {}/{total_chunks}: {e}", i + 1);
                *self.upload_detail.lock() = err.clone();
                self.logger.error(err.clone());
                emit_progress(
                    false,
                    i,
                    total_chunks,
                    (i as f32) / (total_chunks as f32),
                    &err,
                    false,
                    Some(err.clone()),
                );
                return Err(err);
            }

            let mut pfd = libc::pollfd {
                fd: disp_file.as_raw_fd(),
                events: libc::POLLIN,
                revents: 0,
            };
            let pret = unsafe { libc::poll(&mut pfd, 1, 300) };
            if pret > 0 && (pfd.revents & libc::POLLIN) != 0 {
                let mut ack = [0u8; 64];
                let _ = disp_file.read(&mut ack);
            }

            let done_chunks = i + 1;
            let progress = (done_chunks as f32) / (total_chunks as f32);
            self.current_chunk.store(done_chunks, Ordering::Relaxed);
            self.progress_bits
                .store(progress.to_bits(), Ordering::Relaxed);

            emit_progress(
                true,
                done_chunks,
                total_chunks,
                progress,
                &format!("Chunk {done_chunks}/{total_chunks} ({:.0}%)", progress * 100.0),
                false,
                None,
            );
        }

        Self::send_packet(guard, &SAVE_PKT);
        Self::handshake(guard);

        self.progress_bits.store(1.0f32.to_bits(), Ordering::Relaxed);
        self.uploading.store(false, Ordering::Relaxed);
        *self.upload_detail.lock() = success_msg.clone();
        self.logger.success(success_msg.clone());
        emit_progress(
            false,
            total_chunks,
            total_chunks,
            1.0,
            &success_msg,
            true,
            None,
        );
        Ok(())
    }

    pub fn upload_image_to_lcd(
        &self,
        path: &Path,
        opts: TftUploadOptions,
        app_handle: Option<&AppHandle>,
    ) -> Result<(), String> {
        let mut guard = self.inner.lock();

        if !path.exists() {
            let err = format!("File does not exist: {}", path.display());
            self.logger.error(err.clone());
            return Err(err);
        }

        if guard.wired_handle.is_none() {
            Self::close_unlocked(&mut guard);
            let _ = Self::open_unlocked(&mut guard, &self.logger);
        }

        if guard.disp_file.is_none() {
            let err = if guard.wireless_handle.is_some() && guard.wired_handle.is_none() {
                "TFT display uploads require a direct USB cable connection (2.4GHz wireless does not support bulk display transfers).".to_string()
            } else {
                "TFT display channel (/dev/hidraw usage_page 0xFF68) unavailable. Check USB cable and udev rules.".to_string()
            };
            self.logger.error(err.clone());
            return Err(err);
        }

        self.logger.info(format!(
            "Processing image/GIF: {} (brightness={}%, speed={}x, rot={}°)",
            path.display(),
            opts.brightness_pct,
            opts.speed_multiplier,
            opts.rotation_deg
        ));
        let processed = process_image_or_gif(path, opts)?;
        self.logger.info(format!(
            "Prepared {} frame(s) ({} bytes total).",
            processed.frame_count,
            processed.payload.len()
        ));

        self.flash_processed_media(
            &mut guard,
            &processed,
            app_handle,
            "Image uploaded to TFT screen! Press FN + Del on the keyboard to view it.".to_string(),
        )?;

        if let Some(fname) = path.file_name().and_then(|s| s.to_str()) {
            let dest = if fname.starts_with("slot1_") {
                gallery_dir().join(fname)
            } else {
                gallery_dir().join(format!("slot1_{fname}"))
            };
            if dest != path {
                let _ = fs::copy(path, dest);
            }
        }

        Ok(())
    }

    pub fn upload_solid_color_to_lcd(
        &self,
        r: u8,
        g: u8,
        b: u8,
        app_handle: Option<&AppHandle>,
    ) -> Result<(), String> {
        let mut guard = self.inner.lock();
        if guard.wired_handle.is_none() {
            Self::close_unlocked(&mut guard);
            let _ = Self::open_unlocked(&mut guard, &self.logger);
        }
        if guard.disp_file.is_none() {
            return Err("TFT display channel requires direct USB cable connection.".to_string());
        }
        self.logger
            .info(format!("Flashing solid color ({r},{g},{b}) to TFT screen..."));
        let processed = build_solid_color_payload(r, g, b);
        self.flash_processed_media(
            &mut guard,
            &processed,
            app_handle,
            "TFT custom slot cleared / updated! Press FN + Del to view.".to_string(),
        )
    }
}
