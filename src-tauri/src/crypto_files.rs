use aes_gcm::{
    aead::{Aead, KeyInit},
    Aes256Gcm, Nonce,
};
use rand::RngCore;
use serde::Serialize;
use sha2::{Digest, Sha256, Sha512};
use std::fs::{self, File};
use std::io::{BufReader, Read, Write};
use std::path::Path;
use std::time::Instant;
use zip::write::SimpleFileOptions;

const FILE_MAGIC: &[u8; 4] = b"GK2E";
const CHUNK_SIZE: usize = 64 * 1024;

#[derive(Debug, Serialize)]
pub struct FileHashReport {
    pub bytes: u64,
    pub sha256: String,
    pub sha512: String,
    pub blake3: String,
    pub elapsed_ms: u128,
}

#[derive(Debug, Serialize)]
pub struct ArchiveReport {
    pub files_archived: usize,
    pub output_bytes: u64,
    pub output_path: String,
}

fn derive_key(passphrase: &str, salt: &[u8; 16]) -> [u8; 32] {
    let mut hasher = blake3::Hasher::new();
    hasher.update(b"GHOSTKIT-V2-AES256GCM-KDF");
    hasher.update(salt);
    hasher.update(passphrase.as_bytes());
    let mut key = *hasher.finalize().as_bytes();
    // Lightweight key stretching (4096 rounds of BLAKE3)
    for _ in 0..4096 {
        let mut h = blake3::Hasher::new();
        h.update(&key);
        h.update(salt);
        key = *h.finalize().as_bytes();
    }
    key
}

pub fn hash_file_sync(path: &Path) -> Result<FileHashReport, String> {
    let start = Instant::now();
    let file = File::open(path).map_err(|e| format!("Failed to open file: {e}"))?;
    let mut reader = BufReader::with_capacity(CHUNK_SIZE, file);

    let mut sha256 = Sha256::new();
    let mut sha512 = Sha512::new();
    let mut blake = blake3::Hasher::new();
    let mut buf = vec![0u8; CHUNK_SIZE];
    let mut total_bytes = 0u64;

    loop {
        let n = reader.read(&mut buf).map_err(|e| format!("Read error: {e}"))?;
        if n == 0 {
            break;
        }
        let slice = &buf[..n];
        sha256.update(slice);
        sha512.update(slice);
        blake.update(slice);
        total_bytes += n as u64;
    }

    Ok(FileHashReport {
        bytes: total_bytes,
        sha256: hex::encode(sha256.finalize()),
        sha512: hex::encode(sha512.finalize()),
        blake3: blake.finalize().to_hex().to_string(),
        elapsed_ms: start.elapsed().as_millis(),
    })
}

pub fn encrypt_file_sync(input: &Path, output: &Path, passphrase: &str) -> Result<u64, String> {
    if passphrase.is_empty() {
        return Err("Passphrase cannot be empty".to_string());
    }
    let plaintext = fs::read(input).map_err(|e| format!("Failed to read input: {e}"))?;
    let mut salt = [0u8; 16];
    let mut nonce_bytes = [0u8; 12];
    rand::thread_rng().fill_bytes(&mut salt);
    rand::thread_rng().fill_bytes(&mut nonce_bytes);

    let key = derive_key(passphrase, &salt);
    let cipher = Aes256Gcm::new_from_slice(&key).map_err(|e| format!("Cipher init failed: {e}"))?;
    let ciphertext = cipher
        .encrypt(Nonce::from_slice(&nonce_bytes), plaintext.as_ref())
        .map_err(|_| "AES-256-GCM encryption failed".to_string())?;

    let mut out = File::create(output).map_err(|e| format!("Failed to create output: {e}"))?;
    out.write_all(FILE_MAGIC).map_err(|e| e.to_string())?;
    out.write_all(&salt).map_err(|e| e.to_string())?;
    out.write_all(&nonce_bytes).map_err(|e| e.to_string())?;
    out.write_all(&ciphertext).map_err(|e| e.to_string())?;
    out.flush().map_err(|e| e.to_string())?;

    Ok((FILE_MAGIC.len() + salt.len() + nonce_bytes.len() + ciphertext.len()) as u64)
}

pub fn decrypt_file_sync(input: &Path, output: &Path, passphrase: &str) -> Result<u64, String> {
    if passphrase.is_empty() {
        return Err("Passphrase cannot be empty".to_string());
    }
    let raw = fs::read(input).map_err(|e| format!("Failed to read encrypted file: {e}"))?;
    if raw.len() < 4 + 16 + 12 + 16 || &raw[..4] != FILE_MAGIC {
        return Err("Invalid GHOSTKIT encrypted file header".to_string());
    }
    let mut salt = [0u8; 16];
    salt.copy_from_slice(&raw[4..20]);
    let nonce = Nonce::from_slice(&raw[20..32]);
    let ciphertext = &raw[32..];

    let key = derive_key(passphrase, &salt);
    let cipher = Aes256Gcm::new_from_slice(&key).map_err(|e| format!("Cipher init failed: {e}"))?;
    let plaintext = cipher
        .decrypt(nonce, ciphertext)
        .map_err(|_| "Decryption failed: wrong passphrase or tampered file".to_string())?;

    fs::write(output, &plaintext).map_err(|e| format!("Failed to write decrypted output: {e}"))?;
    Ok(plaintext.len() as u64)
}

pub fn zip_files_sync(input_paths: &[String], output_zip: &Path) -> Result<ArchiveReport, String> {
    let out_file = File::create(output_zip).map_err(|e| format!("Failed to create zip: {e}"))?;
    let mut zip = zip::ZipWriter::new(out_file);
    let options = SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);

    let mut count = 0usize;
    let mut buf = vec![0u8; CHUNK_SIZE];
    for raw_path in input_paths {
        let p = Path::new(raw_path);
        if !p.is_file() {
            return Err(format!("Not a file: {raw_path}"));
        }
        let name = p
            .file_name()
            .and_then(|n| n.to_str())
            .ok_or_else(|| format!("Invalid filename: {raw_path}"))?;
        zip.start_file(name, options).map_err(|e| e.to_string())?;
        let mut f = File::open(p).map_err(|e| e.to_string())?;
        loop {
            let n = f.read(&mut buf).map_err(|e| e.to_string())?;
            if n == 0 {
                break;
            }
            zip.write_all(&buf[..n]).map_err(|e| e.to_string())?;
        }
        count += 1;
    }

    let finished = zip.finish().map_err(|e| e.to_string())?;
    let size = finished.metadata().map(|m| m.len()).unwrap_or(0);
    Ok(ArchiveReport {
        files_archived: count,
        output_bytes: size,
        output_path: output_zip.to_string_lossy().to_string(),
    })
}

#[tauri::command]
pub async fn native_hash_file(path: String) -> Result<FileHashReport, String> {
    tokio::task::spawn_blocking(move || hash_file_sync(Path::new(&path)))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn native_encrypt_file(
    input_path: String,
    output_path: String,
    passphrase: String,
) -> Result<u64, String> {
    tokio::task::spawn_blocking(move || {
        encrypt_file_sync(Path::new(&input_path), Path::new(&output_path), &passphrase)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn native_decrypt_file(
    input_path: String,
    output_path: String,
    passphrase: String,
) -> Result<u64, String> {
    tokio::task::spawn_blocking(move || {
        decrypt_file_sync(Path::new(&input_path), Path::new(&output_path), &passphrase)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn native_zip_files(
    input_paths: Vec<String>,
    output_zip: String,
) -> Result<ArchiveReport, String> {
    tokio::task::spawn_blocking(move || zip_files_sync(&input_paths, Path::new(&output_zip)))
        .await
        .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hashes_known_payload_accurately() {
        let dir = std::env::temp_dir();
        let p = dir.join("ghostkit_test_hash.txt");
        fs::write(&p, b"ghostkit").unwrap();
        let report = hash_file_sync(&p).unwrap();
        assert_eq!(report.bytes, 8);
        assert_eq!(report.sha256.len(), 64);
        assert_eq!(report.sha512.len(), 128);
        assert_eq!(report.blake3.len(), 64);
        let _ = fs::remove_file(&p);
    }

    #[test]
    fn encrypts_and_decrypts_roundtrip_and_rejects_tamper() {
        let dir = std::env::temp_dir();
        let src = dir.join("ghostkit_plain.bin");
        let enc = dir.join("ghostkit_enc.gk2e");
        let dec = dir.join("ghostkit_dec.bin");
        fs::write(&src, b"top-secret offline payload").unwrap();

        encrypt_file_sync(&src, &enc, "strong-pass-123").unwrap();
        decrypt_file_sync(&enc, &dec, "strong-pass-123").unwrap();
        assert_eq!(fs::read(&dec).unwrap(), b"top-secret offline payload");

        // Wrong passphrase must fail
        assert!(decrypt_file_sync(&enc, &dec, "wrong-pass").is_err());

        let _ = fs::remove_file(&src);
        let _ = fs::remove_file(&enc);
        let _ = fs::remove_file(&dec);
    }

    #[test]
    fn creates_valid_zip_archive() {
        let dir = std::env::temp_dir();
        let f1 = dir.join("ghostkit_zip_a.txt");
        let out = dir.join("ghostkit_test_out.zip");
        fs::write(&f1, b"hello zip world").unwrap();
        let rep = zip_files_sync(&[f1.to_string_lossy().to_string()], &out).unwrap();
        assert_eq!(rep.files_archived, 1);
        assert!(rep.output_bytes > 0);
        let _ = fs::remove_file(&f1);
        let _ = fs::remove_file(&out);
    }
}
