use base64::{engine::general_purpose::STANDARD, Engine as _};
use serde::Serialize;
use std::env;
use std::fs;
use std::path::PathBuf;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PortablePresetFile {
    pub file_name: String,
    pub content: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PortableMatchRef {
    pub id: String,
    pub name: String,
    pub data_url: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PortableAssetsResponse {
    pub presets_dir: String,
    pub match_refs_dir: String,
    pub preset_files: Vec<PortablePresetFile>,
    pub match_refs: Vec<PortableMatchRef>,
}

fn resolve_portable_base_dir() -> PathBuf {
    if let Ok(exe_path) = env::current_exe() {
        if let Some(parent) = exe_path.parent() {
            // In dev mode (target/debug or target/release inside src-tauri), prefer project root if presets/ exists
            let candidate = parent.join("presets");
            if candidate.exists() {
                return parent.to_path_buf();
            }
            if let Ok(cwd) = env::current_dir() {
                if cwd.join("presets").exists() || cwd.join("src").exists() {
                    return cwd;
                }
            }
            return parent.to_path_buf();
        }
    }
    env::current_dir().unwrap_or_else(|_| PathBuf::from("."))
}

fn mime_for_ext(ext: &str) -> Option<&'static str> {
    match ext.to_lowercase().as_str() {
        "jpg" | "jpeg" => Some("image/jpeg"),
        "png" => Some("image/png"),
        "webp" => Some("image/webp"),
        "avif" => Some("image/avif"),
        "gif" => Some("image/gif"),
        _ => None,
    }
}

#[tauri::command]
pub fn list_portable_assets() -> Result<PortableAssetsResponse, String> {
    let base = resolve_portable_base_dir();
    let presets_dir = base.join("presets");
    let match_refs_dir = base.join("match-refs");

    let _ = fs::create_dir_all(&presets_dir);
    let _ = fs::create_dir_all(&match_refs_dir);

    let mut preset_files = Vec::new();
    if let Ok(entries) = fs::read_dir(&presets_dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_file() {
                if let Some(ext) = path.extension().and_then(|e| e.to_str()) {
                    if ext.eq_ignore_ascii_case("json") {
                        if let Ok(content) = fs::read_to_string(&path) {
                            let file_name = path
                                .file_name()
                                .and_then(|n| n.to_str())
                                .unwrap_or("preset.json")
                                .to_string();
                            preset_files.push(PortablePresetFile { file_name, content });
                        }
                    }
                }
            }
        }
    }

    let mut match_refs = Vec::new();
    if let Ok(entries) = fs::read_dir(&match_refs_dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_file() {
                if let Some(ext) = path.extension().and_then(|e| e.to_str()) {
                    if let Some(mime) = mime_for_ext(ext) {
                        if let Ok(bytes) = fs::read(&path) {
                            let b64 = STANDARD.encode(bytes);
                            let file_name = path
                                .file_stem()
                                .and_then(|n| n.to_str())
                                .unwrap_or("Reference")
                                .to_string();
                            match_refs.push(PortableMatchRef {
                                id: format!("ref-{file_name}"),
                                name: file_name,
                                data_url: format!("data:{mime};base64,{b64}"),
                            });
                        }
                    }
                }
            }
        }
    }

    match_refs.sort_by(|a, b| a.name.cmp(&b.name));
    preset_files.sort_by(|a, b| a.file_name.cmp(&b.file_name));

    Ok(PortableAssetsResponse {
        presets_dir: presets_dir.to_string_lossy().to_string(),
        match_refs_dir: match_refs_dir.to_string_lossy().to_string(),
        preset_files,
        match_refs,
    })
}
