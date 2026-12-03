use parking_lot::Mutex;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use tauri::{AppHandle, State};

use crate::config::{
    config_file_path, gallery_dir, load_macros, load_per_key_colors, save_macros,
    save_per_key_colors, AppConfig, MacroItem, RgbaColor,
};
use crate::dongle_fix::{
    diagnose_dongle, install_system_dongle_fix, install_udev_permissions,
    uninstall_system_dongle_fix, DongleDiagnostics, DongleKeepaliveManager, KeepaliveStatus,
};
use crate::image_processor::read_file_as_data_url;
use crate::keyboards::ak820pro::Ak820Pro;
use crate::keyboards::defs::{
    Ak820SystemSettings, CustomClockRequest, DeviceStatus, Direction, KeyColor, LightSleepTime,
    LightingMode, TftUploadOptions, UploadProgress,
};
use crate::logger::{AppLogger, LogEntry};
use crate::mice::scyrox::{
    hz_to_polling_code, mm_to_lod_code, ScyroxMouse, ScyroxSettings, ScyroxStatus,
    ADDR_ANGLE_SNAP, ADDR_CURRENT_DPI, ADDR_DEBOUNCE, ADDR_DPI_COUNT, ADDR_LOD, ADDR_MOTION_SYNC,
    ADDR_PERFORMANCE_MODE, ADDR_REPORT_RATE, ADDR_RIPPLE_CONTROL, ADDR_SENSOR_20K,
    ADDR_SENSOR_MODE, ADDR_SLEEP_TIME,
};

pub struct AppState {
    pub keyboard: Ak820Pro,
    pub scyrox: ScyroxMouse,
    pub config: Mutex<AppConfig>,
    pub logger: AppLogger,
    pub keepalive: DongleKeepaliveManager,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LightingRequest {
    pub mode: u8,
    pub r: u8,
    pub g: u8,
    pub b: u8,
    pub rainbow: bool,
    pub brightness: u8,
    pub speed: u8,
    pub direction: u8,
    pub sleep_delay: u8,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GalleryItem {
    pub path: String,
    pub filename: String,
    pub size_bytes: u64,
    pub is_gif: bool,
    pub data_url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AllDevicesSnapshot {
    pub ak820pro: DeviceStatus,
    pub scyrox_v8: ScyroxStatus,
}

#[tauri::command]
pub async fn scan_all_devices(state: State<'_, AppState>) -> Result<AllDevicesSnapshot, String> {
    let kb = state.keyboard.clone();
    let mouse = state.scyrox.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let ak820pro = kb.open_handles();
        let scyrox_v8 = match mouse.refresh_battery() {
            Ok(st) => st,
            Err(_) => mouse.detect_presence(),
        };
        AllDevicesSnapshot {
            ak820pro,
            scyrox_v8,
        }
    })
    .await
    .map_err(|e| format!("Scan task error: {e}"))
}

#[tauri::command]
pub fn get_config(state: State<'_, AppState>) -> AppConfig {
    state.config.lock().clone()
}

#[tauri::command]
pub fn save_config(state: State<'_, AppState>, config: AppConfig) -> Result<(), String> {
    {
        let mut cfg = state.config.lock();
        *cfg = config.clone();
    }
    config.save()?;
    state
        .logger
        .success(format!("Configuration saved to {}", config_file_path().display()));
    Ok(())
}

#[tauri::command]
pub fn get_config_path() -> String {
    config_file_path().display().to_string()
}

#[tauri::command]
pub fn get_device_status(state: State<'_, AppState>) -> DeviceStatus {
    state.keyboard.get_status()
}

#[tauri::command]
pub async fn reconnect_device(state: State<'_, AppState>) -> Result<DeviceStatus, String> {
    let kb = state.keyboard.clone();
    tauri::async_runtime::spawn_blocking(move || kb.open_handles())
        .await
        .map_err(|e| format!("Task join error: {e}"))
}

#[tauri::command]
pub async fn apply_lighting(
    state: State<'_, AppState>,
    req: LightingRequest,
) -> Result<DeviceStatus, String> {
    {
        let mut cfg = state.config.lock();
        cfg.keyboard.mode = req.mode;
        cfg.keyboard.keyboard_rgb = RgbaColor {
            r: req.r,
            g: req.g,
            b: req.b,
            a: 255,
        };
        cfg.keyboard.rainbow = req.rainbow;
        cfg.keyboard.brightness = req.brightness;
        cfg.keyboard.speed = req.speed;
        cfg.keyboard.direction = req.direction;
        cfg.keyboard.sleep_delay = req.sleep_delay;
        let _ = cfg.save();
    }

    let kb = state.keyboard.clone();
    tauri::async_runtime::spawn_blocking(move || {
        kb.apply_lighting(
            LightingMode::from_u8(req.mode),
            req.r,
            req.g,
            req.b,
            req.rainbow,
            req.brightness,
            req.speed,
            Direction::from_u8(req.direction),
            LightSleepTime::from_u8(req.sleep_delay),
        )?;
        Ok(kb.get_status())
    })
    .await
    .map_err(|e| format!("Task join error: {e}"))?
}

#[tauri::command]
pub fn get_per_key_colors() -> Vec<KeyColor> {
    load_per_key_colors()
}

#[tauri::command]
pub async fn apply_per_key_rgb(
    state: State<'_, AppState>,
    key_colors: Vec<KeyColor>,
) -> Result<(), String> {
    let _ = save_per_key_colors(&key_colors);
    let kb = state.keyboard.clone();
    tauri::async_runtime::spawn_blocking(move || kb.set_per_key_rgb(&key_colors))
        .await
        .map_err(|e| format!("Task join error: {e}"))?
}

#[tauri::command]
pub async fn sync_clock(state: State<'_, AppState>) -> Result<(), String> {
    let kb = state.keyboard.clone();
    tauri::async_runtime::spawn_blocking(move || kb.sync_clock(1))
        .await
        .map_err(|e| format!("Task join error: {e}"))?
}

#[tauri::command]
pub async fn set_custom_clock(
    state: State<'_, AppState>,
    clock: CustomClockRequest,
) -> Result<(), String> {
    let kb = state.keyboard.clone();
    tauri::async_runtime::spawn_blocking(move || kb.set_custom_clock(1, &clock))
        .await
        .map_err(|e| format!("Task join error: {e}"))?
}

#[tauri::command]
pub async fn apply_ak820_system_settings(
    state: State<'_, AppState>,
    settings: Ak820SystemSettings,
) -> Result<(), String> {
    {
        let mut cfg = state.config.lock();
        cfg.ak820_system = settings;
        let _ = cfg.save();
    }
    let kb = state.keyboard.clone();
    tauri::async_runtime::spawn_blocking(move || kb.apply_system_settings(&settings))
        .await
        .map_err(|e| format!("Task join error: {e}"))?
}

#[tauri::command]
pub fn get_upload_progress(state: State<'_, AppState>) -> UploadProgress {
    state.keyboard.get_upload_progress()
}

#[tauri::command]
pub async fn upload_tft_image(
    app: AppHandle,
    state: State<'_, AppState>,
    path: String,
    options: Option<TftUploadOptions>,
) -> Result<(), String> {
    let kb = state.keyboard.clone();
    let pb = PathBuf::from(path);
    let opts = options.unwrap_or_default();
    tauri::async_runtime::spawn_blocking(move || kb.upload_image_to_lcd(&pb, opts, Some(&app)))
        .await
        .map_err(|e| format!("Task join error: {e}"))?
}

#[tauri::command]
pub async fn clear_tft_screen(
    app: AppHandle,
    state: State<'_, AppState>,
    r: u8,
    g: u8,
    b: u8,
) -> Result<(), String> {
    let kb = state.keyboard.clone();
    tauri::async_runtime::spawn_blocking(move || {
        kb.upload_solid_color_to_lcd(r, g, b, Some(&app))
    })
    .await
    .map_err(|e| format!("Task join error: {e}"))?
}

#[tauri::command]
pub fn read_image_preview(path: String) -> Result<String, String> {
    read_file_as_data_url(&PathBuf::from(path))
}

#[tauri::command]
pub fn list_gallery() -> Vec<GalleryItem> {
    let dir = gallery_dir();
    let mut items = Vec::new();
    let Ok(entries) = fs::read_dir(&dir) else {
        return items;
    };

    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_file() {
            continue;
        }
        let ext = path
            .extension()
            .and_then(|s| s.to_str())
            .map(|s| s.to_ascii_lowercase())
            .unwrap_or_default();
        if !matches!(ext.as_str(), "png" | "gif" | "jpg" | "jpeg" | "webp" | "bmp") {
            continue;
        }
        let filename = path
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_default();
        let size_bytes = entry.metadata().map(|m| m.len()).unwrap_or(0);
        if let Ok(data_url) = read_file_as_data_url(&path) {
            items.push(GalleryItem {
                path: path.display().to_string(),
                filename,
                size_bytes,
                is_gif: ext == "gif",
                data_url,
            });
        }
    }
    items.sort_by(|a, b| a.filename.cmp(&b.filename));
    items
}

#[tauri::command]
pub fn delete_gallery_item(state: State<'_, AppState>, path: String) -> Result<(), String> {
    let target = PathBuf::from(&path);
    let gal = gallery_dir();
    let canon_gal = fs::canonicalize(&gal).unwrap_or(gal);
    let canon_target = fs::canonicalize(&target)
        .map_err(|e| format!("Invalid gallery file path: {e}"))?;
    if !canon_target.starts_with(&canon_gal) {
        return Err("Refusing to delete file outside gallery directory.".to_string());
    }
    fs::remove_file(&canon_target).map_err(|e| format!("Failed to delete file: {e}"))?;
    state
        .logger
        .info(format!("Removed gallery item: {}", canon_target.display()));
    Ok(())
}

#[tauri::command]
pub fn get_macros() -> Vec<MacroItem> {
    load_macros()
}

#[tauri::command]
pub fn save_macros_list(state: State<'_, AppState>, macros: Vec<MacroItem>) -> Result<(), String> {
    save_macros(&macros)?;
    state
        .logger
        .success(format!("Saved {} macro(s) to disk.", macros.len()));
    Ok(())
}

#[tauri::command]
pub fn get_logs(state: State<'_, AppState>) -> Vec<LogEntry> {
    state.logger.get_entries()
}

#[tauri::command]
pub fn get_logs_text(state: State<'_, AppState>) -> String {
    state.logger.get_all_text()
}

#[tauri::command]
pub fn clear_logs(state: State<'_, AppState>) {
    state.logger.clear();
}

#[tauri::command]
pub fn get_dongle_keepalive_status(state: State<'_, AppState>) -> KeepaliveStatus {
    state.keepalive.get_status()
}

#[tauri::command]
pub fn set_dongle_keepalive(state: State<'_, AppState>, enabled: bool) -> KeepaliveStatus {
    if enabled {
        state.keepalive.start();
    } else {
        state.keepalive.stop();
    }
    {
        let mut cfg = state.config.lock();
        cfg.app.dongle_keepalive_auto = enabled;
        let _ = cfg.save();
    }
    state.keepalive.get_status()
}

#[tauri::command]
pub async fn run_dongle_diagnostics() -> Result<DongleDiagnostics, String> {
    tauri::async_runtime::spawn_blocking(diagnose_dongle)
        .await
        .map_err(|e| format!("Diagnostics task error: {e}"))
}

#[tauri::command]
pub async fn install_dongle_system_fix(state: State<'_, AppState>) -> Result<String, String> {
    let logger = state.logger.clone();
    tauri::async_runtime::spawn_blocking(move || install_system_dongle_fix(&logger))
        .await
        .map_err(|e| format!("Install task error: {e}"))?
}

#[tauri::command]
pub async fn uninstall_dongle_system_fix(state: State<'_, AppState>) -> Result<String, String> {
    let logger = state.logger.clone();
    tauri::async_runtime::spawn_blocking(move || uninstall_system_dongle_fix(&logger))
        .await
        .map_err(|e| format!("Uninstall task error: {e}"))?
}

#[tauri::command]
pub async fn install_udev_rules(state: State<'_, AppState>) -> Result<String, String> {
    let logger = state.logger.clone();
    tauri::async_runtime::spawn_blocking(move || install_udev_permissions(&logger))
        .await
        .map_err(|e| format!("udev install task error: {e}"))?
}

// ======================= Scyrox V8 Mouse Commands =======================

#[tauri::command]
pub fn get_scyrox_status(state: State<'_, AppState>) -> ScyroxStatus {
    let st = state.scyrox.get_status();
    if st.connected {
        st
    } else {
        state.scyrox.detect_presence()
    }
}

#[tauri::command]
pub async fn refresh_scyrox_battery(state: State<'_, AppState>) -> Result<ScyroxStatus, String> {
    let mouse = state.scyrox.clone();
    tauri::async_runtime::spawn_blocking(move || match mouse.refresh_battery() {
        Ok(st) => Ok(st),
        Err(_) => Ok(mouse.detect_presence()),
    })
    .await
    .map_err(|e| format!("Scyrox battery task error: {e}"))?
}

#[tauri::command]
pub async fn read_scyrox_settings(state: State<'_, AppState>) -> Result<ScyroxSettings, String> {
    let mouse = state.scyrox.clone();
    tauri::async_runtime::spawn_blocking(move || mouse.read_settings())
        .await
        .map_err(|e| format!("Scyrox settings task error: {e}"))?
}

#[tauri::command]
pub async fn set_scyrox_polling_rate(state: State<'_, AppState>, hz: u16) -> Result<(), String> {
    let code = hz_to_polling_code(hz).ok_or_else(|| format!("Unsupported polling rate: {hz} Hz"))?;
    let mouse = state.scyrox.clone();
    let logger = state.logger.clone();
    tauri::async_runtime::spawn_blocking(move || {
        mouse.write_single_setting(ADDR_REPORT_RATE, code)?;
        logger.success(format!("Scyrox polling rate set to {hz} Hz"));
        Ok(())
    })
    .await
    .map_err(|e| format!("Scyrox write task error: {e}"))?
}

#[tauri::command]
pub async fn set_scyrox_active_dpi(state: State<'_, AppState>, index: u8) -> Result<(), String> {
    let mouse = state.scyrox.clone();
    let logger = state.logger.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let clamped = index.min(7);
        mouse.write_single_setting(ADDR_CURRENT_DPI, clamped)?;
        logger.success(format!("Scyrox active DPI stage set to #{}", clamped + 1));
        Ok(())
    })
    .await
    .map_err(|e| format!("Scyrox write task error: {e}"))?
}

#[tauri::command]
pub async fn set_scyrox_dpi_count(state: State<'_, AppState>, count: u8) -> Result<(), String> {
    let mouse = state.scyrox.clone();
    let logger = state.logger.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let clamped = count.clamp(1, 8);
        mouse.write_single_setting(ADDR_DPI_COUNT, clamped)?;
        logger.success(format!("Scyrox DPI stage count set to {clamped}"));
        Ok(())
    })
    .await
    .map_err(|e| format!("Scyrox write task error: {e}"))?
}

#[tauri::command]
pub async fn set_scyrox_dpi_stage(
    state: State<'_, AppState>,
    stage_index: u8,
    dpi: u16,
    color: [u8; 3],
) -> Result<(), String> {
    let mouse = state.scyrox.clone();
    tauri::async_runtime::spawn_blocking(move || mouse.write_dpi_stage(stage_index, dpi, color))
        .await
        .map_err(|e| format!("Scyrox write task error: {e}"))?
}

#[tauri::command]
pub async fn set_scyrox_sensor_option(
    state: State<'_, AppState>,
    key: String,
    value: f32,
) -> Result<(), String> {
    let mouse = state.scyrox.clone();
    let logger = state.logger.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let (addr, raw, label) = match key.as_str() {
            "lod" => (ADDR_LOD, mm_to_lod_code(value), format!("LOD -> {value} mm")),
            "debounce" => {
                let ms = (value.round() as i32).clamp(0, 30) as u8;
                (ADDR_DEBOUNCE, ms, format!("Debounce -> {ms} ms"))
            }
            "motion_sync" => (
                ADDR_MOTION_SYNC,
                u8::from(value > 0.5),
                format!("Motion Sync -> {}", value > 0.5),
            ),
            "angle_snap" => (
                ADDR_ANGLE_SNAP,
                u8::from(value > 0.5),
                format!("Angle Snapping -> {}", value > 0.5),
            ),
            "ripple_control" => (
                ADDR_RIPPLE_CONTROL,
                u8::from(value > 0.5),
                format!("Ripple Control -> {}", value > 0.5),
            ),
            "sensor_20k" => (
                ADDR_SENSOR_20K,
                u8::from(value > 0.5),
                format!("20K Sensor Mode -> {}", value > 0.5),
            ),
            "performance_mode" => (
                ADDR_PERFORMANCE_MODE,
                u8::from(value > 0.5),
                format!("Performance Mode -> {}", value > 0.5),
            ),
            "sensor_mode_hp" => (
                ADDR_SENSOR_MODE,
                u8::from(value > 0.5),
                format!("Sensor Mode -> {}", if value > 0.5 { "HP" } else { "LP" }),
            ),
            "sleep_time" => {
                let code = match value as u8 {
                    1 | 3 | 6 | 30 | 60 | 180 => value as u8,
                    _ => 6,
                };
                (ADDR_SLEEP_TIME, code, format!("Sleep Time code -> {code}"))
            }
            other => return Err(format!("Unknown Scyrox sensor option: {other}")),
        };
        mouse.write_single_setting(addr, raw)?;
        logger.success(format!("Scyrox {label}"));
        Ok(())
    })
    .await
    .map_err(|e| format!("Scyrox sensor task error: {e}"))?
}

#[tauri::command]
pub async fn set_scyrox_profile(state: State<'_, AppState>, profile: u8) -> Result<(), String> {
    let mouse = state.scyrox.clone();
    tauri::async_runtime::spawn_blocking(move || mouse.set_profile(profile))
        .await
        .map_err(|e| format!("Scyrox profile task error: {e}"))?
}

#[tauri::command]
pub async fn set_scyrox_long_range(
    state: State<'_, AppState>,
    enabled: bool,
) -> Result<(), String> {
    let mouse = state.scyrox.clone();
    tauri::async_runtime::spawn_blocking(move || mouse.set_long_range(enabled))
        .await
        .map_err(|e| format!("Scyrox long-range task error: {e}"))?
}

// ======================= Presencia USB (sysfs, sin abrir HID) =======================

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DevicePresence {
    pub ak820pro: bool,
    pub scyrox: bool,
}

/// Lectura barata de /sys/bus/usb/devices: la interfaz la consulta cada pocos segundos
/// para mostrar u ocultar cada dispositivo al conectarlo o desconectarlo.
#[tauri::command]
pub fn detect_devices() -> DevicePresence {
    DevicePresence {
        ak820pro: crate::keyboards::ak820pro::detect_ak820_sysfs().is_some(),
        scyrox: !crate::mice::scyrox::scan_sysfs_scyrox().is_empty(),
    }
}
