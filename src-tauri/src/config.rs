use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;

use crate::keyboards::defs::{Ak820SystemSettings, KeyColor, MAX_BRIGHTNESS, MAX_SPEED};

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
pub struct RgbaColor {
    pub r: u8,
    pub g: u8,
    pub b: u8,
    #[serde(default = "default_alpha")]
    pub a: u8,
}

fn default_alpha() -> u8 {
    255
}

impl Default for RgbaColor {
    fn default() -> Self {
        Self {
            r: 56,
            g: 189,
            b: 248,
            a: 255,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct KeyboardConfig {
    #[serde(default = "default_mode")]
    pub mode: u8,
    #[serde(default)]
    pub sleep_delay: u8,
    #[serde(default = "default_direction")]
    pub direction: u8,
    #[serde(default)]
    pub keyboard_rgb: RgbaColor,
    #[serde(default = "default_brightness")]
    pub brightness: u8,
    #[serde(default = "default_speed")]
    pub speed: u8,
    #[serde(default = "default_true")]
    pub rainbow: bool,
}

fn default_mode() -> u8 {
    1
}
fn default_direction() -> u8 {
    2
}
fn default_brightness() -> u8 {
    MAX_BRIGHTNESS
}
fn default_speed() -> u8 {
    MAX_SPEED
}
fn default_true() -> bool {
    true
}

impl Default for KeyboardConfig {
    fn default() -> Self {
        Self {
            mode: 1,
            sleep_delay: 0,
            direction: 2,
            keyboard_rgb: RgbaColor {
                r: 255,
                g: 0,
                b: 0,
                a: 255,
            },
            brightness: MAX_BRIGHTNESS,
            speed: MAX_SPEED,
            rainbow: true,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppPreferences {
    #[serde(default = "default_lang")]
    pub language: String,
    #[serde(default = "default_true")]
    pub auto_connect: bool,
    #[serde(default = "default_true")]
    pub dongle_keepalive_auto: bool,
    #[serde(default)]
    pub show_all_devices: bool,
    #[serde(default)]
    pub auto_sync_clock: bool,
}

fn default_lang() -> String {
    "en".to_string()
}

impl Default for AppPreferences {
    fn default() -> Self {
        Self {
            language: "en".to_string(),
            auto_connect: true,
            dongle_keepalive_auto: true,
            show_all_devices: false,
            auto_sync_clock: false,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UiThemeConfig {
    #[serde(default = "default_preset")]
    pub preset: String,
    #[serde(default = "default_accent")]
    pub accent: String,
    #[serde(default = "default_radius")]
    pub border_radius: u8,
    #[serde(default = "default_density")]
    pub density: String,
}

fn default_preset() -> String {
    "midnight".to_string()
}
fn default_accent() -> String {
    "#38bdf8".to_string()
}
fn default_radius() -> u8 {
    12
}
fn default_density() -> String {
    "comfortable".to_string()
}

impl Default for UiThemeConfig {
    fn default() -> Self {
        Self {
            preset: default_preset(),
            accent: default_accent(),
            border_radius: default_radius(),
            density: default_density(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct AppConfig {
    #[serde(default)]
    pub keyboard: KeyboardConfig,
    #[serde(default)]
    pub ak820_system: Ak820SystemSettings,
    #[serde(default)]
    pub app: AppPreferences,
    #[serde(default)]
    pub ui_theme: UiThemeConfig,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MacroAction {
    pub key: String,
    pub is_down: bool,
    pub delay_ms: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MacroItem {
    pub id: String,
    pub name: String,
    pub trigger_key: String,
    pub actions: Vec<MacroAction>,
}

pub fn default_macros() -> Vec<MacroItem> {
    vec![
        MacroItem {
            id: "macro-1".to_string(),
            name: "WASD Strafe".to_string(),
            trigger_key: "F13".to_string(),
            actions: vec![
                MacroAction { key: "W".into(), is_down: true, delay_ms: 50 },
                MacroAction { key: "W".into(), is_down: false, delay_ms: 50 },
                MacroAction { key: "A".into(), is_down: true, delay_ms: 50 },
                MacroAction { key: "A".into(), is_down: false, delay_ms: 50 },
            ],
        },
        MacroItem {
            id: "macro-2".to_string(),
            name: "GG WP".to_string(),
            trigger_key: "F14".to_string(),
            actions: vec![
                MacroAction { key: "G".into(), is_down: true, delay_ms: 40 },
                MacroAction { key: "G".into(), is_down: false, delay_ms: 40 },
                MacroAction { key: "G".into(), is_down: true, delay_ms: 40 },
                MacroAction { key: "G".into(), is_down: false, delay_ms: 40 },
            ],
        },
        MacroItem {
            id: "macro-3".to_string(),
            name: "Burst Combo".to_string(),
            trigger_key: "F15".to_string(),
            actions: vec![
                MacroAction { key: "Q".into(), is_down: true, delay_ms: 30 },
                MacroAction { key: "Q".into(), is_down: false, delay_ms: 30 },
                MacroAction { key: "E".into(), is_down: true, delay_ms: 30 },
                MacroAction { key: "E".into(), is_down: false, delay_ms: 30 },
            ],
        },
    ]
}

pub fn config_dir() -> PathBuf {
    let base = dirs::config_dir().unwrap_or_else(|| PathBuf::from("."));
    let dir = base.join("ak820proLED");
    let _ = fs::create_dir_all(&dir);
    dir
}

pub fn config_file_path() -> PathBuf {
    config_dir().join("config.json")
}

pub fn gallery_dir() -> PathBuf {
    let dir = config_dir().join("gallery");
    let _ = fs::create_dir_all(&dir);
    dir
}

pub fn macros_file_path() -> PathBuf {
    config_dir().join("macros.json")
}

pub fn per_key_file_path() -> PathBuf {
    config_dir().join("per_key.json")
}

impl AppConfig {
    pub fn load() -> Self {
        let path = config_file_path();
        if let Ok(content) = fs::read_to_string(&path) {
            if let Ok(cfg) = serde_json::from_str::<AppConfig>(&content) {
                return cfg;
            }
        }
        // Fallback migration from legacy ~/.ajazz.json
        if let Some(home) = dirs::home_dir() {
            let legacy = home.join(".ajazz.json");
            if let Ok(content) = fs::read_to_string(legacy) {
                if let Ok(cfg) = serde_json::from_str::<AppConfig>(&content) {
                    return cfg;
                }
            }
        }
        Self::default()
    }

    pub fn save(&self) -> Result<(), String> {
        let path = config_file_path();
        let json = serde_json::to_string_pretty(self)
            .map_err(|e| format!("Failed to serialize config: {e}"))?;
        fs::write(&path, json).map_err(|e| format!("Failed to write config: {e}"))
    }
}

pub fn load_macros() -> Vec<MacroItem> {
    let path = macros_file_path();
    if let Ok(content) = fs::read_to_string(&path) {
        if let Ok(items) = serde_json::from_str::<Vec<MacroItem>>(&content) {
            return items;
        }
    }
    default_macros()
}

pub fn save_macros(items: &[MacroItem]) -> Result<(), String> {
    let path = macros_file_path();
    let json = serde_json::to_string_pretty(items)
        .map_err(|e| format!("Failed to serialize macros: {e}"))?;
    fs::write(&path, json).map_err(|e| format!("Failed to write macros: {e}"))
}

pub fn load_per_key_colors() -> Vec<KeyColor> {
    let path = per_key_file_path();
    if let Ok(content) = fs::read_to_string(&path) {
        if let Ok(items) = serde_json::from_str::<Vec<KeyColor>>(&content) {
            if items.len() == 144 {
                return items;
            }
        }
    }
    (0..144u8)
        .map(|i| KeyColor {
            key_index: i,
            r: 51,
            g: 128,
            b: 204,
        })
        .collect()
}

pub fn save_per_key_colors(items: &[KeyColor]) -> Result<(), String> {
    let path = per_key_file_path();
    let json = serde_json::to_string_pretty(items)
        .map_err(|e| format!("Failed to serialize per-key RGB: {e}"))?;
    fs::write(&path, json).map_err(|e| format!("Failed to write per-key RGB: {e}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn loads_legacy_cpp_config_json() {
        let legacy_json = r#"{
            "theme": {
                "window_roundness": 6.0,
                "frame_roundness": 4.0
            },
            "keyboard": {
                "mode": 8,
                "sleep_delay": 2,
                "direction": 3,
                "keyboard_rgb": { "r": 12, "g": 34, "b": 56, "a": 255 },
                "brightness": 4,
                "speed": 3,
                "rainbow": false
            },
            "app": {
                "language": "es",
                "auto_connect": true
            }
        }"#;
        let cfg: AppConfig = serde_json::from_str(legacy_json).expect("legacy JSON should parse");
        assert_eq!(cfg.keyboard.mode, 8);
        assert_eq!(cfg.keyboard.sleep_delay, 2);
        assert_eq!(cfg.keyboard.direction, 3);
        assert_eq!(cfg.keyboard.keyboard_rgb.r, 12);
        assert_eq!(cfg.keyboard.keyboard_rgb.g, 34);
        assert_eq!(cfg.keyboard.keyboard_rgb.b, 56);
        assert!(!cfg.keyboard.rainbow);
        assert_eq!(cfg.app.language, "es");
        assert!(cfg.app.dongle_keepalive_auto);
        assert_eq!(cfg.ui_theme.preset, "midnight");
    }
}
