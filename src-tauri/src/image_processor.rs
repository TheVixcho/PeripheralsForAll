use base64::Engine;
use image::codecs::gif::GifDecoder;
use image::imageops::FilterType;
use image::{AnimationDecoder, DynamicImage, GenericImageView, RgbaImage};
use std::fs::File;
use std::io::BufReader;
use std::path::Path;

use crate::keyboards::defs::{TFT_FRAME_BYTES, TFT_HEADER_BYTES, TFT_HEIGHT, TFT_WIDTH};

const MAX_GIF_FRAMES: usize = 150;

pub struct ProcessedTftMedia {
    pub payload: Vec<u8>,
    pub frame_count: u8,
}

/// Convert an RGBA image into 128x128 center-cropped RGB565 Little-Endian frame bytes.
pub fn rgba_to_tft_rgb565(img: &RgbaImage) -> Vec<u8> {
    let (orig_w, orig_h) = img.dimensions();
    let dyn_img = DynamicImage::ImageRgba8(img.clone());

    let cropped = if orig_w != orig_h {
        let side = orig_w.min(orig_h);
        let src_x = (orig_w - side) / 2;
        let src_y = (orig_h - side) / 2;
        dyn_img.crop_imm(src_x, src_y, side, side)
    } else {
        dyn_img
    };

    let scaled = cropped
        .resize_exact(TFT_WIDTH, TFT_HEIGHT, FilterType::Triangle)
        .to_rgba8();

    let mut out = vec![0u8; TFT_FRAME_BYTES];
    for y in 0..TFT_HEIGHT {
        for x in 0..TFT_WIDTH {
            let px = scaled.get_pixel(x, y);
            let alpha = px[3] as u16;
            // Alpha-premultiply against black background for transparent PNGs/GIFs
            let r = ((px[0] as u16 * alpha) / 255) as u8;
            let g = ((px[1] as u16 * alpha) / 255) as u8;
            let b = ((px[2] as u16 * alpha) / 255) as u8;

            let rgb565: u16 = (((r as u16) & 0xF8) << 8)
                | (((g as u16) & 0xFC) << 3)
                | ((b as u16) >> 3);

            let idx = ((y * TFT_WIDTH + x) * 2) as usize;
            out[idx] = (rgb565 & 0xFF) as u8;
            out[idx + 1] = ((rgb565 >> 8) & 0xFF) as u8;
        }
    }
    out
}

/// Decode a PNG, JPG, WebP, BMP, or animated GIF into the AK820 Pro TFT binary format:
/// - 256-byte header initialized to 0xFF
/// - header[0] = frame_count (1..=150)
/// - header[1 + i] = delay_units for frame i (2ms firmware units, clamped 1..=255)
/// - followed by frame_count * 32768 bytes of 128x128 RGB565 LE frames
pub fn process_image_or_gif(path: &Path) -> Result<ProcessedTftMedia, String> {
    if !path.exists() {
        return Err(format!("File does not exist: {}", path.display()));
    }

    let is_gif = path
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.eq_ignore_ascii_case("gif"))
        .unwrap_or(false);

    let mut frames: Vec<(Vec<u8>, u8)> = Vec::new();

    if is_gif {
        let file = File::open(path).map_err(|e| format!("Failed to open GIF: {e}"))?;
        let reader = BufReader::new(file);
        let decoder = GifDecoder::new(reader).map_err(|e| format!("Failed to decode GIF: {e}"))?;
        let gif_frames = decoder
            .into_frames()
            .collect_frames()
            .map_err(|e| format!("Failed to extract GIF frames: {e}"))?;

        for frame in gif_frames.into_iter().take(MAX_GIF_FRAMES) {
            let (numer, denom) = frame.delay().numer_denom_ms();
            let mut delay_ms = if denom == 0 {
                50
            } else {
                (numer as u64 / denom as u64) as i32
            };
            if delay_ms <= 0 {
                delay_ms = 50;
            }
            let delay_units = (delay_ms / 2).clamp(1, 255) as u8;
            let rgb565 = rgba_to_tft_rgb565(frame.buffer());
            frames.push((rgb565, delay_units));
        }
    } else {
        let img = image::open(path).map_err(|e| format!("Failed to load image: {e}"))?;
        let (w, h) = img.dimensions();
        if w == 0 || h == 0 {
            return Err("Image has zero dimensions".to_string());
        }
        let rgba = img.to_rgba8();
        frames.push((rgba_to_tft_rgb565(&rgba), 1));
    }

    if frames.is_empty() {
        return Err("No frames could be extracted from image.".to_string());
    }

    let n_frames = frames.len();
    let mut payload = vec![0xFFu8; TFT_HEADER_BYTES + n_frames * TFT_FRAME_BYTES];
    payload[0] = n_frames as u8;

    for (i, (rgb565, delay_units)) in frames.into_iter().enumerate() {
        payload[1 + i] = delay_units;
        let offset = TFT_HEADER_BYTES + i * TFT_FRAME_BYTES;
        payload[offset..offset + TFT_FRAME_BYTES].copy_from_slice(&rgb565);
    }

    Ok(ProcessedTftMedia {
        payload,
        frame_count: n_frames as u8,
    })
}

/// Read an image or GIF file from disk and encode it as a browser-safe `data:` URI.
pub fn read_file_as_data_url(path: &Path) -> Result<String, String> {
    let bytes = std::fs::read(path).map_err(|e| format!("Failed to read file: {e}"))?;
    let mime = match path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_ascii_lowercase())
        .as_deref()
    {
        Some("gif") => "image/gif",
        Some("png") => "image/png",
        Some("jpg") | Some("jpeg") => "image/jpeg",
        Some("webp") => "image/webp",
        Some("bmp") => "image/bmp",
        _ => "application/octet-stream",
    };
    let encoded = base64::engine::general_purpose::STANDARD.encode(bytes);
    Ok(format!("data:{mime};base64,{encoded}"))
}

#[cfg(test)]
mod tests {
    use super::*;
    use image::Rgba;

    #[test]
    fn rgb565_little_endian_pure_colors() {
        let mut img = RgbaImage::new(128, 128);
        // Pure red: (255, 0, 0) -> 0xF800 -> LE [0x00, 0xF8]
        for p in img.pixels_mut() {
            *p = Rgba([255, 0, 0, 255]);
        }
        let bytes = rgba_to_tft_rgb565(&img);
        assert_eq!(bytes.len(), TFT_FRAME_BYTES);
        assert_eq!(bytes[0], 0x00);
        assert_eq!(bytes[1], 0xF8);

        // Pure green: (0, 255, 0) -> 0x07E0 -> LE [0xE0, 0x07]
        for p in img.pixels_mut() {
            *p = Rgba([0, 255, 0, 255]);
        }
        let bytes = rgba_to_tft_rgb565(&img);
        assert_eq!(bytes[0], 0xE0);
        assert_eq!(bytes[1], 0x07);

        // Pure blue: (0, 0, 255) -> 0x001F -> LE [0x1F, 0x00]
        for p in img.pixels_mut() {
            *p = Rgba([0, 0, 255, 255]);
        }
        let bytes = rgba_to_tft_rgb565(&img);
        assert_eq!(bytes[0], 0x1F);
        assert_eq!(bytes[1], 0x00);
    }
}
