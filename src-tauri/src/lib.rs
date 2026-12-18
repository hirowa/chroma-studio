mod assets;
mod batch;
mod llm;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            assets::list_portable_assets,
            llm::llm_list_models,
            llm::llm_generate_preset,
            batch::save_file_bytes,
            batch::batch_write_exports,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Chroma Studio");
}
