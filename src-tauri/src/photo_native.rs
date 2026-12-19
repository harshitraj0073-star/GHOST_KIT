use image::{imageops::FilterType, GenericImageView, ImageBuffer, Rgba};
use rayon::prelude::*;
use serde::Serialize;
use std::path::Path;
use std::time::Instant;

#[derive(Debug, Serialize)]
pub struct NativePhotoResult {
    pub width: u32,
    pub height: u32,
    pub output_path: String,
    pub elapsed_ms: u128,
}

fn clamp_u8(v: f32) -> u8 {
    v.round().clamp(0.0, 255.0) as u8
}

pub fn enhance_photo_sync(
    input: &Path,
    output: &Path,
    brightness: f32,
    contrast: f32,
    saturation: f32,
    warmth: f32,
) -> Result<NativePhotoResult, String> {
    let start = Instant::now();
    let img = image::open(input).map_err(|e| format!("Failed to open image: {e}"))?;
    let mut rgba = img.to_rgba8();
    let (w, h) = rgba.dimensions();

    let b_offset = brightness * 2.55;
    let c_factor = (contrast + 100.0) / 100.0;
    let s_factor = (saturation + 100.0) / 100.0;
    let w_shift = warmth * 0.6;

    rgba.as_mut()
        .par_chunks_exact_mut(4)
        .for_each(|px| {
            let mut r = (px[0] as f32 + b_offset - 128.0) * c_factor + 128.0 + w_shift;
            let mut g = (px[1] as f32 + b_offset - 128.0) * c_factor + 128.0;
            let mut b = (px[2] as f32 + b_offset - 128.0) * c_factor + 128.0 - w_shift;

            let luma = 0.299 * r + 0.587 * g + 0.114 * b;
            r = luma + (r - luma) * s_factor;
            g = luma + (g - luma) * s_factor;
            b = luma + (b - luma) * s_factor;

            px[0] = clamp_u8(r);
            px[1] = clamp_u8(g);
            px[2] = clamp_u8(b);
        });

    rgba.save(output).map_err(|e| format!("Failed to save image: {e}"))?;
    Ok(NativePhotoResult {
        width: w,
        height: h,
        output_path: output.to_string_lossy().to_string(),
        elapsed_ms: start.elapsed().as_millis(),
    })
}

pub fn upscale_photo_sync(
    input: &Path,
    output: &Path,
    scale: u32,
    deblur_strength: f32,
) -> Result<NativePhotoResult, String> {
    if scale != 2 && scale != 4 {
        return Err("Scale must be 2 or 4".to_string());
    }
    let start = Instant::now();
    let img = image::open(input).map_err(|e| format!("Failed to open image: {e}"))?;
    let (w, h) = img.dimensions();
    let nw = w.saturating_mul(scale);
    let nh = h.saturating_mul(scale);

    // High-quality native Lanczos3 upscaling
    let upscaled = img.resize_exact(nw, nh, FilterType::Lanczos3).to_rgba8();

    // Parallelized 3x3 unsharp-mask deblurring pass
    let amount = deblur_strength.clamp(0.0, 2.0);
    let final_img: ImageBuffer<Rgba<u8>, Vec<u8>> = if amount > 0.01 {
        let src = upscaled.as_raw();
        let stride = (nw * 4) as usize;
        let mut out = vec![0u8; src.len()];

        out.par_chunks_exact_mut(stride)
            .enumerate()
            .for_each(|(y, row)| {
                let y0 = y.saturating_sub(1);
                let y2 = (y + 1).min((nh - 1) as usize);
                for x in 0..(nw as usize) {
                    let x0 = x.saturating_sub(1);
                    let x2 = (x + 1).min((nw - 1) as usize);
                    let idx = y * stride + x * 4;
                    for c in 0..3 {
                        let center = src[idx + c] as f32;
                        let avg = (src[y0 * stride + x * 4 + c] as f32
                            + src[y2 * stride + x * 4 + c] as f32
                            + src[y * stride + x0 * 4 + c] as f32
                            + src[y * stride + x2 * 4 + c] as f32)
                            * 0.25;
                        row[x * 4 + c] = clamp_u8(center + (center - avg) * amount);
                    }
                    row[x * 4 + 3] = src[idx + 3];
                }
            });

        ImageBuffer::from_raw(nw, nh, out).ok_or("Failed to build upscaled buffer")?
    } else {
        upscaled
    };

    final_img.save(output).map_err(|e| format!("Failed to save upscaled image: {e}"))?;
    Ok(NativePhotoResult {
        width: nw,
        height: nh,
        output_path: output.to_string_lossy().to_string(),
        elapsed_ms: start.elapsed().as_millis(),
    })
}

pub fn remove_bg_sync(
    input: &Path,
    output: &Path,
    threshold: f32,
) -> Result<NativePhotoResult, String> {
    let start = Instant::now();
    let img = image::open(input).map_err(|e| format!("Failed to open image: {e}"))?;
    let mut rgba = img.to_rgba8();
    let (w, h) = rgba.dimensions();

    // Sample border pixels to estimate dominant background color
    let mut sum_r = 0f64;
    let mut sum_g = 0f64;
    let mut sum_b = 0f64;
    let mut count = 0f64;
    for x in 0..w {
        for &y in &[0, h.saturating_sub(1)] {
            let p = rgba.get_pixel(x, y);
            sum_r += p[0] as f64;
            sum_g += p[1] as f64;
            sum_b += p[2] as f64;
            count += 1.0;
        }
    }
    let bg_r = (sum_r / count.max(1.0)) as f32;
    let bg_g = (sum_g / count.max(1.0)) as f32;
    let bg_b = (sum_b / count.max(1.0)) as f32;

    let thresh = threshold.clamp(10.0, 140.0);
    let soft = thresh + 24.0;

    rgba.as_mut()
        .par_chunks_exact_mut(4)
        .for_each(|px| {
            let dr = px[0] as f32 - bg_r;
            let dg = px[1] as f32 - bg_g;
            let db = px[2] as f32 - bg_b;
            let dist = (dr * dr + dg * dg + db * db).sqrt();
            if dist <= thresh {
                px[3] = 0;
            } else if dist < soft {
                let ratio = (dist - thresh) / (soft - thresh);
                px[3] = clamp_u8(px[3] as f32 * ratio);
            }
        });

    rgba.save(output).map_err(|e| format!("Failed to save transparent PNG: {e}"))?;
    Ok(NativePhotoResult {
        width: w,
        height: h,
        output_path: output.to_string_lossy().to_string(),
        elapsed_ms: start.elapsed().as_millis(),
    })
}

#[tauri::command]
pub async fn native_photo_enhance(
    input_path: String,
    output_path: String,
    brightness: f32,
    contrast: f32,
    saturation: f32,
    warmth: f32,
) -> Result<NativePhotoResult, String> {
    tokio::task::spawn_blocking(move || {
        enhance_photo_sync(
            Path::new(&input_path),
            Path::new(&output_path),
            brightness,
            contrast,
            saturation,
            warmth,
        )
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn native_photo_upscale(
    input_path: String,
    output_path: String,
    scale: u32,
    deblur_strength: f32,
) -> Result<NativePhotoResult, String> {
    tokio::task::spawn_blocking(move || {
        upscale_photo_sync(Path::new(&input_path), Path::new(&output_path), scale, deblur_strength)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn native_photo_remove_bg(
    input_path: String,
    output_path: String,
    threshold: f32,
) -> Result<NativePhotoResult, String> {
    tokio::task::spawn_blocking(move || {
        remove_bg_sync(Path::new(&input_path), Path::new(&output_path), threshold)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn upscales_image_2x_and_removes_border_bg() {
        let dir = std::env::temp_dir();
        let src = dir.join("ghostkit_photo_src.png");
        let up = dir.join("ghostkit_photo_up.png");
        let bg = dir.join("ghostkit_photo_bg.png");

        let mut img = ImageBuffer::from_pixel(16, 16, Rgba([240u8, 240, 240, 255]));
        for y in 4..12 {
            for x in 4..12 {
                img.put_pixel(x, y, Rgba([20u8, 40, 200, 255]));
            }
        }
        img.save(&src).unwrap();

        let res_up = upscale_photo_sync(&src, &up, 2, 0.5).unwrap();
        assert_eq!(res_up.width, 32);
        assert_eq!(res_up.height, 32);

        let res_bg = remove_bg_sync(&src, &bg, 35.0).unwrap();
        assert_eq!(res_bg.width, 16);
        let out_img = image::open(&bg).unwrap().to_rgba8();
        assert_eq!(out_img.get_pixel(0, 0)[3], 0);
        assert_eq!(out_img.get_pixel(8, 8)[3], 255);

        let _ = std::fs::remove_file(&src);
        let _ = std::fs::remove_file(&up);
        let _ = std::fs::remove_file(&bg);
    }
}
