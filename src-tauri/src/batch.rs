use base64::{engine::general_purpose::STANDARD, Engine as _};
use rayon::prelude::*;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BatchExportItem {
    pub file_name: String,
    pub base64_data: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BatchExportResult {
    pub written_count: usize,
    pub output_dir: String,
    pub errors: Vec<String>,
}

#[tauri::command]
pub async fn save_file_bytes(path: String, base64_data: String) -> Result<(), String> {
    let raw_b64 = base64_data.split(',').last().unwrap_or(&base64_data);
    let bytes = STANDARD
        .decode(raw_b64)
        .map_err(|e| format!("Failed to decode export bytes: {e}"))?;
    fs::write(&path, bytes).map_err(|e| format!("Failed to write '{path}': {e}"))
}

/// Writes batch-exported image files (or .cube/.json files) in parallel across CPU cores.
#[tauri::command]
pub async fn batch_write_exports(
    output_dir: String,
    items: Vec<BatchExportItem>,
) -> Result<BatchExportResult, String> {
    let dir_path = PathBuf::from(&output_dir);
    fs::create_dir_all(&dir_path)
        .map_err(|e| format!("Failed to create output directory '{output_dir}': {e}"))?;

    let results: Vec<Result<(), String>> = tokio::task::spawn_blocking(move || {
        items
            .into_par_iter()
            .map(|item| {
                // Sanitize filename to prevent path traversal outside output_dir
                let safe_name = PathBuf::from(&item.file_name)
                    .file_name()
                    .and_then(|n| n.to_str())
                    .ok_or_else(|| format!("Invalid filename: {}", item.file_name))?
                    .to_string();

                let raw_b64 = item
                    .base64_data
                    .split(',')
                    .last()
                    .unwrap_or(&item.base64_data);

                let bytes = STANDARD
                    .decode(raw_b64)
                    .map_err(|e| format!("Base64 decode failed for {safe_name}: {e}"))?;

                let target = dir_path.join(&safe_name);
                fs::write(&target, bytes)
                    .map_err(|e| format!("Failed to write {}: {e}", target.display()))
            })
            .collect()
    })
    .await
    .map_err(|e| format!("Batch task join error: {e}"))?;

    let mut written_count = 0usize;
    let mut errors = Vec::new();
    for res in results {
        match res {
            Ok(()) => written_count += 1,
            Err(err) => errors.push(err),
        }
    }

    Ok(BatchExportResult {
        written_count,
        output_dir,
        errors,
    })
}
