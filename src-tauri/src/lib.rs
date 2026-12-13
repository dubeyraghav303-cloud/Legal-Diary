use std::path::PathBuf;
use tauri::Manager;
use tauri_plugin_sql::{Migration, MigrationKind};

/// Safe fallback command to open a generated `.docx` file inside `Documents/LegalCases`.
/// On Windows, uses `cmd /C start "" "<path>"` with `CREATE_NO_WINDOW` (0x08000000)
/// so MS Word 2007+ launches cleanly without flashing a black terminal window.
#[tauri::command]
fn open_docx_windows(app: tauri::AppHandle, path: String) -> Result<(), String> {
    let target = PathBuf::from(&path);

    // 1. Validate extension is .docx
    let is_docx = target
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.eq_ignore_ascii_case("docx"))
        .unwrap_or(false);
    if !is_docx {
        return Err("Only .docx files may be opened by this command.".to_string());
    }

    // 2. Validate file exists and is non-empty
    let metadata = std::fs::metadata(&target)
        .map_err(|e| format!("Generated file not found on disk ({}): {}", path, e))?;
    if !metadata.is_file() || metadata.len() == 0 {
        return Err(format!("Generated .docx file is empty or invalid: {}", path));
    }

    // 3. Enforce directory scope: must reside inside Documents/LegalCases
    let doc_dir = app
        .path()
        .document_dir()
        .map_err(|e| format!("Could not resolve Documents directory: {}", e))?;
    let legal_cases_dir = doc_dir.join("LegalCases");

    let canonical_base = std::fs::canonicalize(&legal_cases_dir)
        .map_err(|e| format!("LegalCases folder not accessible: {}", e))?;
    let canonical_target = std::fs::canonicalize(&target)
        .map_err(|e| format!("Could not canonicalize target path: {}", e))?;

    if !canonical_target.starts_with(&canonical_base) {
        return Err("Security check failed: file is outside Documents/LegalCases.".to_string());
    }

    // 4. Launch with OS shell (CREATE_NO_WINDOW on Windows)
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;

        std::process::Command::new("cmd")
            .args(["/C", "start", "", &path])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .map_err(|e| format!("Windows failed to launch MS Word: {}", e))?;
    }

    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(&path)
            .spawn()
            .map_err(|e| format!("macOS failed to open document: {}", e))?;
    }

    #[cfg(all(unix, not(target_os = "macos")))]
    {
        std::process::Command::new("xdg-open")
            .arg(&path)
            .spawn()
            .map_err(|e| format!("Linux failed to open document: {}", e))?;
    }

    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let migrations = vec![Migration {
        version: 1,
        description: "create_initial_tables_and_seed_dictionary",
        sql: include_str!("../migrations/001_init.sql"),
        kind: MigrationKind::Up,
    }];

    tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:cases.db", migrations)
                .build(),
        )
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![open_docx_windows])
        .run(tauri::generate_context!())
        .expect("error while running Legal Diary application");
}
