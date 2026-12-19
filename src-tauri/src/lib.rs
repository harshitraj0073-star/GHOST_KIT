mod crypto_files;
mod media_native;
mod online;
mod photo_native;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            // Online capability-gated commands
            online::set_rust_online_mode,
            online::save_provider_key,
            online::has_provider_key,
            online::delete_provider_key,
            online::expand_prompt_online,
            online::yt_check_sidecars,
            online::yt_start_download,
            online::yt_cancel_download,
            // 100% Offline native Rust acceleration engines
            crypto_files::native_hash_file,
            crypto_files::native_encrypt_file,
            crypto_files::native_decrypt_file,
            crypto_files::native_zip_files,
            photo_native::native_photo_enhance,
            photo_native::native_photo_upscale,
            photo_native::native_photo_remove_bg,
            media_native::native_ffmpeg_check,
            media_native::native_media_convert,
        ])
        .run(tauri::generate_context!())
        .expect("error while running GHOSTKIT");
}
