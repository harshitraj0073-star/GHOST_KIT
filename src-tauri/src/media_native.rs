use serde::Serialize;
use std::path::{Path, PathBuf};
use tokio::process::Command;

#[derive(Debug, Serialize)]
pub struct FfmpegStatus {
    pub available: bool,
    pub path: Option<String>,
}

const ALLOWED_FORMATS: &[&str] = &["mp3", "wav", "mp4", "webm", "gif"];

pub fn resolve_ffmpeg() -> Option<PathBuf> {
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            let sidecar = dir.join("ffmpeg");
            if sidecar.is_file() {
                return Some(sidecar);
            }
        }
    }
    for candidate in ["/opt/homebrew/bin/ffmpeg", "/usr/local/bin/ffmpeg", "/usr/bin/ffmpeg"] {
        let p = PathBuf::from(candidate);
        if p.is_file() {
            return Some(p);
        }
    }
    None
}

pub fn build_ffmpeg_args(
    input_path: &str,
    output_path: &str,
    format: &str,
) -> Result<Vec<String>, String> {
    let fmt = format.trim().to_lowercase();
    if !ALLOWED_FORMATS.contains(&fmt.as_str()) {
        return Err(format!("Unsupported media format: {format}"));
    }
    if input_path.trim().starts_with('-') || output_path.trim().starts_with('-') {
        return Err("Invalid file path".to_string());
    }
    if !Path::new(input_path).is_file() {
        return Err("Input media file does not exist".to_string());
    }

    // Strict offline protocol whitelist: local files only, zero network access
    let mut args = vec![
        "-y".to_string(),
        "-protocol_whitelist".to_string(),
        "file".to_string(),
        "-i".to_string(),
        input_path.to_string(),
    ];

    match fmt.as_str() {
        "mp3" => {
            args.extend(["-vn", "-c:a", "libmp3lame", "-q:a", "2"].map(String::from));
        }
        "wav" => {
            args.extend(["-vn", "-c:a", "pcm_s16le"].map(String::from));
        }
        "mp4" => {
            args.extend(["-c:v", "libx264", "-preset", "fast", "-crf", "23", "-c:a", "aac"].map(String::from));
        }
        "webm" => {
            args.extend(["-c:v", "libvpx-vp9", "-crf", "32", "-b:v", "0", "-c:a", "libopus"].map(String::from));
        }
        "gif" => {
            args.extend(["-vf", "fps=12,scale=480:-1:flags=lanczos"].map(String::from));
        }
        _ => unreachable!(),
    }

    args.push(output_path.to_string());
    Ok(args)
}

#[tauri::command]
pub async fn native_ffmpeg_check() -> FfmpegStatus {
    match resolve_ffmpeg() {
        Some(p) => FfmpegStatus {
            available: true,
            path: Some(p.to_string_lossy().to_string()),
        },
        None => FfmpegStatus {
            available: false,
            path: None,
        },
    }
}

#[tauri::command]
pub async fn native_media_convert(
    input_path: String,
    output_path: String,
    format: String,
) -> Result<String, String> {
    let ffmpeg = resolve_ffmpeg().ok_or("Local ffmpeg binary not found")?;
    let args = build_ffmpeg_args(&input_path, &output_path, &format)?;

    let status = Command::new(ffmpeg)
        .args(&args)
        .status()
        .await
        .map_err(|e| format!("Failed to spawn ffmpeg: {e}"))?;

    if !status.success() {
        return Err(format!("ffmpeg exited with status: {status}"));
    }
    Ok(output_path)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_invalid_format_and_flag_injection() {
        assert!(build_ffmpeg_args("/tmp/a.mp4", "/tmp/b.exe", "exe").is_err());
        assert!(build_ffmpeg_args("-malicious", "/tmp/b.mp3", "mp3").is_err());
    }

    #[test]
    fn builds_offline_file_only_args() {
        let dir = std::env::temp_dir();
        let src = dir.join("ghostkit_media_dummy.wav");
        std::fs::write(&src, b"RIFF").unwrap();
        let args = build_ffmpeg_args(
            src.to_str().unwrap(),
            dir.join("out.mp3").to_str().unwrap(),
            "mp3",
        )
        .unwrap();
        assert!(args.contains(&"-protocol_whitelist".to_string()));
        assert!(args.contains(&"file".to_string()));
        let _ = std::fs::remove_file(&src);
    }
}
