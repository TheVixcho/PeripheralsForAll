use serde::{Deserialize, Serialize};

pub const AJAZZ_VID: u16 = 0x0c45;
pub const AK820PRO_PID: u16 = 0x8009;
pub const AK820PRO_PID_ALT: u16 = 0x800a;
pub const AK820PRO_PID_WIRELESS: u16 = 0xfdfd;

pub const COMMAND_PREFIX: u8 = 0x04;
pub const SAVE_COMMAND: u8 = 0x02;
#[allow(dead_code)]
pub const READ_ID_COMMAND: u8 = 0x05;
#[allow(dead_code)]
pub const READ_LIGHTING_COMMAND: u8 = 0x12;
pub const MODE_COMMAND: u8 = 0x13;
pub const SLEEP_COMMAND: u8 = 0x17;
pub const START_COMMAND: u8 = 0x18;
pub const CUSTOM_LIGHT_COMMAND: u8 = 0x23;
pub const TIME_COMMAND: u8 = 0x28;
pub const IMAGE_COMMAND: u8 = 0x72;
pub const CUSTOM_MODE_VALUE: u8 = 0x80;
#[allow(dead_code)]
pub const FINISH_COMMAND: u8 = 0xf0;
#[allow(dead_code)]
pub const READ_PERKEY_COMMAND: u8 = 0xf5;

pub const PACKET_LENGTH: usize = 64;
pub const IMAGE_CHUNK_SIZE: usize = 4096;
pub const TFT_WIDTH: u32 = 128;
pub const TFT_HEIGHT: u32 = 128;
pub const TFT_FRAME_BYTES: usize = (TFT_WIDTH as usize) * (TFT_HEIGHT as usize) * 2;
pub const TFT_HEADER_BYTES: usize = 256;

pub const MAX_BRIGHTNESS: u8 = 5;
pub const MAX_SPEED: u8 = 5;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub struct KeyColor {
    pub key_index: u8,
    pub r: u8,
    pub g: u8,
    pub b: u8,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
#[repr(u8)]
pub enum LightingMode {
    LedOff = 0,
    Static = 1,
    SingleOn = 2,
    SingleOff = 3,
    Glittering = 4,
    Falling = 5,
    Colourful = 6,
    Breath = 7,
    Spectrum = 8,
    Outward = 9,
    Scrolling = 10,
    Rolling = 11,
    Rotating = 12,
    Explode = 13,
    Launch = 14,
    Ripples = 15,
    Flowing = 16,
    Pulsating = 17,
    Tilt = 18,
    Shuttle = 19,
    Custom = CUSTOM_MODE_VALUE,
}

impl LightingMode {
    pub fn from_u8(val: u8) -> Self {
        match val {
            0 => Self::LedOff,
            1 => Self::Static,
            2 => Self::SingleOn,
            3 => Self::SingleOff,
            4 => Self::Glittering,
            5 => Self::Falling,
            6 => Self::Colourful,
            7 => Self::Breath,
            8 => Self::Spectrum,
            9 => Self::Outward,
            10 => Self::Scrolling,
            11 => Self::Rolling,
            12 => Self::Rotating,
            13 => Self::Explode,
            14 => Self::Launch,
            15 => Self::Ripples,
            16 => Self::Flowing,
            17 => Self::Pulsating,
            18 => Self::Tilt,
            19 => Self::Shuttle,
            0x80 => Self::Custom,
            _ => Self::Static,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
#[repr(u8)]
pub enum Direction {
    Left = 0,
    Down = 1,
    Up = 2,
    Right = 3,
}

impl Direction {
    pub fn from_u8(val: u8) -> Self {
        match val {
            0 => Self::Left,
            1 => Self::Down,
            2 => Self::Up,
            3 => Self::Right,
            _ => Self::Left,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
#[repr(u8)]
pub enum LightSleepTime {
    None = 0,
    OneMin = 1,
    FiveMin = 2,
    ThirtyMin = 3,
}

impl LightSleepTime {
    pub fn from_u8(val: u8) -> Self {
        match val {
            0 => Self::None,
            1 => Self::OneMin,
            2 => Self::FiveMin,
            3 => Self::ThirtyMin,
            _ => Self::None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DeviceStatus {
    pub detected: bool,
    pub needs_udev: bool,
    pub connected: bool,
    pub wired: bool,
    pub wireless: bool,
    pub display_available: bool,
    pub pid: u16,
    pub pid_hex: String,
    pub wired_path: Option<String>,
    pub wireless_path: Option<String>,
    pub disp_path: Option<String>,
    pub connection_summary: String,
    pub last_error: String,
    pub product_name: String,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
pub struct CustomClockRequest {
    pub year: u16,
    pub month: u8,
    pub day: u8,
    pub hour: u8,
    pub minute: u8,
    pub second: u8,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
pub struct Ak820SystemSettings {
    pub block_win: bool,
    pub block_alt_f4: bool,
    pub block_alt_tab: bool,
    pub fn_toggle: bool,
    /// 0 = never, 1 = 1 min, 2 = 5 min, 3 = 30 min
    pub sleep_delay: u8,
    /// Debounce response level 1 (fastest) ..= 5 (slowest)
    pub response_level: u8,
}

impl Default for Ak820SystemSettings {
    fn default() -> Self {
        Self {
            block_win: false,
            block_alt_f4: false,
            block_alt_tab: false,
            fn_toggle: false,
            sleep_delay: 2,
            response_level: 2,
        }
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum TftFitMode {
    Crop,
    Contain,
    Stretch,
}

impl Default for TftFitMode {
    fn default() -> Self {
        Self::Crop
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
pub struct TftUploadOptions {
    #[serde(default)]
    pub fit_mode: TftFitMode,
    /// Visual brightness multiplier in percent (30..=150, default 100)
    #[serde(default = "default_brightness_pct")]
    pub brightness_pct: u16,
    /// GIF animation speed multiplier (0.25..=3.0, default 1.0)
    #[serde(default = "default_speed_mult")]
    pub speed_multiplier: f32,
    /// Clockwise rotation in degrees: 0, 90, 180, 270
    #[serde(default)]
    pub rotation_deg: u16,
}

fn default_brightness_pct() -> u16 {
    100
}
fn default_speed_mult() -> f32 {
    1.0
}

impl Default for TftUploadOptions {
    fn default() -> Self {
        Self {
            fit_mode: TftFitMode::Crop,
            brightness_pct: 100,
            speed_multiplier: 1.0,
            rotation_deg: 0,
        }
    }
}

/// Build the verified 64-byte clock packet (cmd 0x28).
pub fn build_clock_packet(slot: u8, clock: &CustomClockRequest) -> [u8; PACKET_LENGTH] {
    let mut time_data = [0u8; PACKET_LENGTH];
    time_data[0] = 0x00;
    time_data[1] = slot;
    time_data[2] = 0x5a;
    time_data[3] = (clock.year % 100) as u8;
    time_data[4] = clock.month.clamp(1, 12);
    time_data[5] = clock.day.clamp(1, 31);
    time_data[6] = clock.hour.min(23);
    time_data[7] = clock.minute.min(59);
    time_data[8] = clock.second.min(59);
    time_data[9] = 0x00;
    time_data[10] = 0x04;
    time_data[62] = 0xaa;
    time_data[63] = 0x55;
    time_data
}

/// Build the verified 64-byte hardware system settings packet (cmd 0x17, arg 1).
pub fn build_system_packet(s: &Ak820SystemSettings) -> [u8; PACKET_LENGTH] {
    let mut pkt = [0u8; PACKET_LENGTH];
    pkt[1] = 0x01;
    pkt[2] = u8::from(s.block_win);
    pkt[3] = u8::from(s.block_alt_f4);
    pkt[4] = u8::from(s.block_alt_tab);
    pkt[5] = u8::from(s.fn_toggle);
    pkt[6] = s.sleep_delay.min(3);
    pkt[8] = s.response_level.clamp(1, 5);
    pkt[62] = 0xaa;
    pkt[63] = 0x55;
    pkt
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UploadProgress {
    pub uploading: bool,
    pub progress: f32,
    pub current_chunk: u16,
    pub total_chunks: u16,
    pub status_detail: String,
    pub completed: bool,
    pub error: Option<String>,
}

/// Build the exact 64-byte ModePacket expected by Ajazz AK820 Pro firmware.
pub fn build_mode_packet(
    mode: LightingMode,
    r: u8,
    g: u8,
    b: u8,
    rainbow: bool,
    brightness: u8,
    speed: u8,
    direction: Direction,
) -> [u8; PACKET_LENGTH] {
    let mut pkt = [0u8; PACKET_LENGTH];
    pkt[0] = mode as u8;
    pkt[1] = r;
    pkt[2] = g;
    pkt[3] = b;
    // Bytes 4..8: padding = 0
    pkt[8] = u8::from(rainbow);
    pkt[9] = brightness.min(MAX_BRIGHTNESS);
    pkt[10] = speed.min(MAX_SPEED);
    pkt[11] = direction as u8;
    // Bytes 12..14: padding1 = 0
    // Bytes 14..16: little-endian 0xaa55 delimiter
    let delim = 0xaa55u16.to_le_bytes();
    pkt[14] = delim[0];
    pkt[15] = delim[1];
    pkt
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn mode_packet_layout_matches_firmware() {
        let pkt = build_mode_packet(
            LightingMode::Spectrum,
            255,
            128,
            64,
            true,
            5,
            3,
            Direction::Right,
        );
        assert_eq!(pkt.len(), 64);
        assert_eq!(pkt[0], 8);
        assert_eq!(pkt[1], 255);
        assert_eq!(pkt[2], 128);
        assert_eq!(pkt[3], 64);
        assert_eq!(&pkt[4..8], &[0, 0, 0, 0]);
        assert_eq!(pkt[8], 1);
        assert_eq!(pkt[9], 5);
        assert_eq!(pkt[10], 3);
        assert_eq!(pkt[11], 3);
        assert_eq!(&pkt[12..14], &[0, 0]);
        assert_eq!(&pkt[14..16], &[0x55, 0xaa]);
    }

    #[test]
    fn clock_and_system_packets_match_ak820_protocol() {
        let clk = build_clock_packet(
            1,
            &CustomClockRequest {
                year: 2026,
                month: 11,
                day: 26,
                hour: 16,
                minute: 30,
                second: 45,
            },
        );
        assert_eq!(clk[1], 0x01);
        assert_eq!(clk[2], 0x5a);
        assert_eq!(clk[3], 26);
        assert_eq!(clk[4], 11);
        assert_eq!(clk[5], 26);
        assert_eq!(clk[6], 16);
        assert_eq!(clk[7], 30);
        assert_eq!(clk[8], 45);
        assert_eq!(clk[10], 0x04);
        assert_eq!(&clk[62..64], &[0xaa, 0x55]);

        let sys = build_system_packet(&Ak820SystemSettings {
            block_win: true,
            block_alt_f4: false,
            block_alt_tab: true,
            fn_toggle: true,
            sleep_delay: 2,
            response_level: 1,
        });
        assert_eq!(sys[1], 0x01);
        assert_eq!(sys[2], 1);
        assert_eq!(sys[3], 0);
        assert_eq!(sys[4], 1);
        assert_eq!(sys[5], 1);
        assert_eq!(sys[6], 2);
        assert_eq!(sys[8], 1);
        assert_eq!(&sys[62..64], &[0xaa, 0x55]);
    }
}
