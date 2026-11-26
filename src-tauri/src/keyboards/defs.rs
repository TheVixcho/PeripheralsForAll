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
}
