use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::OnceLock;

use serde::{Deserialize, Serialize};
use tokio::process::Command;
use tokio::sync::Mutex;
use url::Url;

const KEYRING_SERVICE: &str = "com.ghostkit.app";

static ONLINE_MODE: AtomicBool = AtomicBool::new(false);
static ACTIVE_JOBS: OnceLock<Mutex<HashMap<String, u32>>> = OnceLock::new();

fn active_jobs() -> &'static Mutex<HashMap<String, u32>> {
    ACTIVE_JOBS.get_or_init(|| Mutex::new(HashMap::new()))
}

fn require_online_mode() -> Result<(), String> {
    if !ONLINE_MODE.load(Ordering::SeqCst) {
        return Err("Online mode is disabled.".to_string());
    }
    Ok(())
}

#[tauri::command]
pub fn set_rust_online_mode(enabled: bool) -> bool {
    ONLINE_MODE.store(enabled, Ordering::SeqCst);
    enabled
}

pub fn validate_youtube_url(raw: &str) -> Result<Url, String> {
    if raw.is_empty() || raw.starts_with('-') || raw.chars().any(char::is_whitespace) {
        return Err("Invalid URL: leading dash or whitespace is not allowed.".to_string());
    }
    let parsed = Url::parse(raw).map_err(|e| format!("Invalid URL: {e}"))?;
    if parsed.scheme() != "https" {
        return Err("Only https:// YouTube URLs are allowed.".to_string());
    }
    let host = parsed
        .host_str()
        .ok_or_else(|| "URL must include a valid host.".to_string())?
        .to_ascii_lowercase();

    let allowed = host == "youtu.be"
        || host == "youtube.com"
        || host.ends_with(".youtube.com");

    if !allowed {
        return Err("Only youtube.com and youtu.be URLs are allowed.".to_string());
    }
    Ok(parsed)
}

fn ghostkit_downloads_dir() -> Result<PathBuf, String> {
    let home = std::env::var_os("HOME")
        .or_else(|| std::env::var_os("USERPROFILE"))
        .ok_or_else(|| "Unable to resolve user home directory.".to_string())?;
    let dir = PathBuf::from(home).join("Downloads").join("GHOSTKIT");
    std::fs::create_dir_all(&dir).map_err(|e| format!("Failed to create output directory: {e}"))?;
    Ok(dir)
}

fn find_binary(name: &str) -> Option<PathBuf> {
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            let sidecar = dir.join(name);
            if sidecar.is_file() {
                return Some(sidecar);
            }
        }
    }
    for fallback in [
        format!("/opt/homebrew/bin/{name}"),
        format!("/usr/local/bin/{name}"),
        format!("/usr/bin/{name}"),
    ] {
        let p = PathBuf::from(fallback);
        if p.is_file() {
            return Some(p);
        }
    }
    let path_var = std::env::var_os("PATH")?;
    for dir in std::env::split_paths(&path_var) {
        let candidate = dir.join(name);
        if candidate.is_file() {
            return Some(candidate);
        }
        #[cfg(windows)]
        {
            let exe = dir.join(format!("{name}.exe"));
            if exe.is_file() {
                return Some(exe);
            }
        }
    }
    None
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SidecarStatus {
    pub yt_dlp: bool,
    pub ffmpeg: bool,
    pub yt_dlp_path: Option<String>,
    pub ffmpeg_path: Option<String>,
}

#[tauri::command]
pub fn yt_check_sidecars() -> SidecarStatus {
    let yt_dlp_path = find_binary("yt-dlp");
    let ffmpeg_path = find_binary("ffmpeg");
    SidecarStatus {
        yt_dlp: yt_dlp_path.is_some(),
        ffmpeg: ffmpeg_path.is_some(),
        yt_dlp_path: yt_dlp_path.map(|p| p.to_string_lossy().into_owned()),
        ffmpeg_path: ffmpeg_path.map(|p| p.to_string_lossy().into_owned()),
    }
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct YtDownloadRequest {
    pub url: String,
    pub format: String,
    pub quality: String,
    pub job_id: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct YtDownloadResult {
    pub job_id: String,
    pub output_path: String,
}

#[tauri::command]
pub async fn yt_start_download(req: YtDownloadRequest) -> Result<YtDownloadResult, String> {
    require_online_mode()?;
    let validated_url = validate_youtube_url(req.url.trim())?;
    let out_dir = ghostkit_downloads_dir()?;
    let output_template = out_dir.join("%(title)s.%(ext)s");
    let output_template_str = output_template
        .to_str()
        .ok_or_else(|| "Output path is not valid UTF-8.".to_string())?
        .to_string();

    let yt_dlp = find_binary("yt-dlp")
        .ok_or_else(|| "yt-dlp sidecar binary not found in PATH.".to_string())?;

    let mut args: Vec<String> = vec![
        "--no-playlist".to_string(),
        "--no-exec".to_string(),
        "--restrict-filenames".to_string(),
        "-o".to_string(),
        output_template_str,
    ];

    if req.format == "mp3" {
        args.push("-x".to_string());
        args.push("--audio-format".to_string());
        args.push("mp3".to_string());
        args.push("--audio-quality".to_string());
        args.push(req.quality.clone());
    } else {
        let height = req.quality.trim_end_matches('p');
        let format_spec = format!("bestvideo[height<={height}]+bestaudio/best[height<={height}]");
        args.push("-f".to_string());
        args.push(format_spec);
        args.push("--merge-output-format".to_string());
        args.push("mp4".to_string());
    }

    args.push(validated_url.to_string());

    let mut child = Command::new(&yt_dlp)
        .args(&args)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| format!("Failed to spawn yt-dlp: {e}"))?;

    if let Some(pid) = child.id() {
        active_jobs().lock().await.insert(req.job_id.clone(), pid);
    }

    let status = child
        .wait()
        .await
        .map_err(|e| format!("Failed waiting for yt-dlp: {e}"))?;

    active_jobs().lock().await.remove(&req.job_id);

    if !status.success() {
        return Err(format!("yt-dlp exited with status {status}"));
    }

    Ok(YtDownloadResult {
        job_id: req.job_id,
        output_path: Path::new(&out_dir).to_string_lossy().into_owned(),
    })
}

#[tauri::command]
pub async fn yt_cancel_download(job_id: String) -> Result<bool, String> {
    let pid = active_jobs().lock().await.remove(&job_id);
    let Some(pid) = pid else {
        return Ok(false);
    };

    #[cfg(unix)]
    {
        let _ = Command::new("kill")
            .args(["-TERM", &pid.to_string()])
            .status()
            .await;
    }
    #[cfg(windows)]
    {
        let _ = Command::new("taskkill")
            .args(["/PID", &pid.to_string(), "/F"])
            .status()
            .await;
    }

    Ok(true)
}

#[tauri::command]
pub fn save_provider_key(provider: String, api_key: String) -> Result<(), String> {
    let entry = keyring::Entry::new(KEYRING_SERVICE, &provider)
        .map_err(|e| format!("Keyring error: {e}"))?;
    entry
        .set_password(&api_key)
        .map_err(|e| format!("Failed to save key: {e}"))
}

#[tauri::command]
pub fn has_provider_key(provider: String) -> Result<bool, String> {
    let entry = keyring::Entry::new(KEYRING_SERVICE, &provider)
        .map_err(|e| format!("Keyring error: {e}"))?;
    match entry.get_password() {
        Ok(val) => Ok(!val.is_empty()),
        Err(keyring::Error::NoEntry) => Ok(false),
        Err(e) => Err(format!("Failed to check key: {e}")),
    }
}

#[tauri::command]
pub fn delete_provider_key(provider: String) -> Result<(), String> {
    let entry = keyring::Entry::new(KEYRING_SERVICE, &provider)
        .map_err(|e| format!("Keyring error: {e}"))?;
    match entry.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(format!("Failed to delete key: {e}")),
    }
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExpandPromptRequest {
    pub provider: String,
    pub prompt: String,
    pub system_prompt: Option<String>,
    pub model: Option<String>,
    pub endpoint: Option<String>,
}

#[tauri::command]
pub async fn expand_prompt_online(req: ExpandPromptRequest) -> Result<String, String> {
    require_online_mode()?;
    let client = reqwest::Client::new();
    let system = req
        .system_prompt
        .unwrap_or_else(|| "You are a helpful assistant.".to_string());

    match req.provider.as_str() {
        "ollama" => {
            let endpoint = req
                .endpoint
                .unwrap_or_else(|| "http://127.0.0.1:11434/api/generate".to_string());
            let model = req.model.unwrap_or_else(|| "llama3.2".to_string());
            let resp = client
                .post(endpoint)
                .json(&serde_json::json!({
                    "model": model,
                    "prompt": format!("{system}\n\n{}", req.prompt),
                    "stream": false
                }))
                .send()
                .await
                .map_err(|e| format!("Ollama request failed: {e}"))?;
            let json: serde_json::Value = resp
                .json()
                .await
                .map_err(|e| format!("Invalid Ollama response: {e}"))?;
            json.get("response")
                .and_then(|v| v.as_str())
                .map(|s| s.to_string())
                .ok_or_else(|| "Missing response field from Ollama.".to_string())
        }
        "lmstudio" => {
            let endpoint = req
                .endpoint
                .unwrap_or_else(|| "http://127.0.0.1:1234/v1/chat/completions".to_string());
            let model = req.model.unwrap_or_else(|| "local-model".to_string());
            let resp = client
                .post(endpoint)
                .json(&serde_json::json!({
                    "model": model,
                    "messages": [
                        { "role": "system", "content": system },
                        { "role": "user", "content": req.prompt }
                    ]
                }))
                .send()
                .await
                .map_err(|e| format!("LM Studio request failed: {e}"))?;
            let json: serde_json::Value = resp
                .json()
                .await
                .map_err(|e| format!("Invalid LM Studio response: {e}"))?;
            json["choices"][0]["message"]["content"]
                .as_str()
                .map(|s| s.to_string())
                .ok_or_else(|| "Missing content in LM Studio response.".to_string())
        }
        provider => {
            let entry = keyring::Entry::new(KEYRING_SERVICE, provider)
                .map_err(|e| format!("Keyring error: {e}"))?;
            let api_key = entry
                .get_password()
                .map_err(|_| format!("No API key stored for provider '{provider}'."))?;
            let endpoint = req
                .endpoint
                .unwrap_or_else(|| "https://api.openai.com/v1/chat/completions".to_string());
            let model = req.model.unwrap_or_else(|| "gpt-4o-mini".to_string());
            let resp = client
                .post(endpoint)
                .bearer_auth(api_key)
                .json(&serde_json::json!({
                    "model": model,
                    "messages": [
                        { "role": "system", "content": system },
                        { "role": "user", "content": req.prompt }
                    ]
                }))
                .send()
                .await
                .map_err(|e| format!("Provider request failed: {e}"))?;
            let json: serde_json::Value = resp
                .json()
                .await
                .map_err(|e| format!("Invalid provider response: {e}"))?;
            json["choices"][0]["message"]["content"]
                .as_str()
                .map(|s| s.to_string())
                .ok_or_else(|| "Missing content in provider response.".to_string())
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn online_mode_defaults_to_false_and_toggles() {
        ONLINE_MODE.store(false, Ordering::SeqCst);
        assert!(require_online_mode().is_err());
        assert!(set_rust_online_mode(true));
        assert!(require_online_mode().is_ok());
        assert!(!set_rust_online_mode(false));
        assert!(require_online_mode().is_err());
    }

    #[test]
    fn validates_youtube_urls_strictly() {
        assert!(validate_youtube_url("https://www.youtube.com/watch?v=dQw4w9WgXcQ").is_ok());
        assert!(validate_youtube_url("https://youtu.be/dQw4w9WgXcQ").is_ok());
        assert!(validate_youtube_url("https://music.youtube.com/watch?v=abc").is_ok());

        assert!(validate_youtube_url("http://www.youtube.com/watch?v=abc").is_err());
        assert!(validate_youtube_url("https://evil.com/watch?v=abc").is_err());
        assert!(validate_youtube_url("-https://www.youtube.com/watch?v=abc").is_err());
        assert!(validate_youtube_url("https://www.youtube.com/watch?v=abc --exec").is_err());
        assert!(validate_youtube_url("").is_err());
    }
}
