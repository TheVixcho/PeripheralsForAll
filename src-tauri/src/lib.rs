mod commands;
mod config;
mod dongle_fix;
mod image_processor;
mod keyboards;
mod logger;
mod mice;

use parking_lot::Mutex;
use tauri::Manager;

use commands::AppState;
use config::AppConfig;
use dongle_fix::DongleKeepaliveManager;
use keyboards::ak820pro::Ak820Pro;
use keyboards::defs::{Direction, LightSleepTime, LightingMode};
use logger::AppLogger;
use mice::scyrox::ScyroxMouse;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let logger = AppLogger::new();
    logger.info("Starting PeripheralsForAll v0.3.0 (Rust + Tauri v2, no Node)...");

    let initial_config = AppConfig::load();
    let keyboard = Ak820Pro::new(logger.clone());
    let scyrox = ScyroxMouse::new(logger.clone());
    let keepalive = DongleKeepaliveManager::new(logger.clone());

    let auto_connect = initial_config.app.auto_connect;
    let auto_keepalive = initial_config.app.dongle_keepalive_auto;
    let auto_sync_clock = initial_config.app.auto_sync_clock;
    let saved_kb_cfg = initial_config.keyboard.clone();

    let state = AppState {
        keyboard: keyboard.clone(),
        scyrox: scyrox.clone(),
        config: Mutex::new(initial_config),
        logger: logger.clone(),
        keepalive: keepalive.clone(),
    };

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .manage(state)
        .setup(move |app| {
            let handle = app.handle().clone();
            logger.attach_app(handle.clone());
            keepalive.attach_app(handle);

            if auto_keepalive {
                keepalive.start();
            }

            if auto_connect {
                let kb = keyboard.clone();
                let mouse = scyrox.clone();
                let log = logger.clone();
                tauri::async_runtime::spawn_blocking(move || {
                    let status = kb.open_handles();
                    if status.connected {
                        log.info("Auto-connect active: syncing saved AK820 Pro lighting profile...");
                        let _ = kb.apply_lighting(
                            LightingMode::from_u8(saved_kb_cfg.mode),
                            saved_kb_cfg.keyboard_rgb.r,
                            saved_kb_cfg.keyboard_rgb.g,
                            saved_kb_cfg.keyboard_rgb.b,
                            saved_kb_cfg.rainbow,
                            saved_kb_cfg.brightness,
                            saved_kb_cfg.speed,
                            Direction::from_u8(saved_kb_cfg.direction),
                            LightSleepTime::from_u8(saved_kb_cfg.sleep_delay),
                        );
                        if auto_sync_clock {
                            let _ = kb.sync_clock(1);
                        }
                    }
                    let _ = mouse.refresh_battery();
                });
            }

            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { .. } = event {
                let state = window.state::<AppState>();
                state.keepalive.stop();
                let _ = state.config.lock().save();
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::scan_all_devices,
            commands::detect_devices,
            commands::get_config,
            commands::save_config,
            commands::get_config_path,
            commands::get_device_status,
            commands::reconnect_device,
            commands::apply_lighting,
            commands::get_per_key_colors,
            commands::apply_per_key_rgb,
            commands::sync_clock,
            commands::set_custom_clock,
            commands::apply_ak820_system_settings,
            commands::get_upload_progress,
            commands::upload_tft_image,
            commands::clear_tft_screen,
            commands::read_image_preview,
            commands::list_gallery,
            commands::delete_gallery_item,
            commands::get_macros,
            commands::save_macros_list,
            commands::get_logs,
            commands::get_logs_text,
            commands::clear_logs,
            commands::get_dongle_keepalive_status,
            commands::set_dongle_keepalive,
            commands::run_dongle_diagnostics,
            commands::install_dongle_system_fix,
            commands::uninstall_dongle_system_fix,
            commands::install_udev_rules,
            commands::get_scyrox_status,
            commands::refresh_scyrox_battery,
            commands::read_scyrox_settings,
            commands::set_scyrox_polling_rate,
            commands::set_scyrox_active_dpi,
            commands::set_scyrox_dpi_count,
            commands::set_scyrox_dpi_stage,
            commands::set_scyrox_sensor_option,
            commands::set_scyrox_profile,
            commands::set_scyrox_long_range,
        ])
        .run(tauri::generate_context!())
        .expect("error while running PeripheralsForAll");
}
