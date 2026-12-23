use std::sync::Mutex;
use tauri::{Emitter, Manager};
rust_i18n::i18n!("locales");

mod drawio;
mod language;
mod mcp;
mod tray;
struct OpenedFiles(Mutex<Vec<String>>);
#[cfg(target_os = "linux")]
struct LinuxClipboard(Mutex<Option<arboard::Clipboard>>);
#[tauri::command]
fn get_opened_files(app: tauri::AppHandle) -> Vec<String> {
    let state = app.state::<OpenedFiles>();
    let mut files = state.0.lock().unwrap();
    let result = files.clone();
    files.clear();
    result
}

#[tauri::command]
fn copy_image_to_clipboard(
    #[cfg_attr(not(target_os = "linux"), allow(unused_variables))] app: tauri::AppHandle,
    png_base64: String,
) -> Result<(), String> {
    use arboard::{Clipboard, ImageData};
    use base64::{engine::general_purpose::STANDARD, Engine};
    use image::GenericImageView;
    use std::borrow::Cow;

    let bytes = STANDARD.decode(&png_base64).map_err(|e| e.to_string())?;
    let img = image::load_from_memory(&bytes).map_err(|e| e.to_string())?;
    let rgba = img.to_rgba8();
    let (width, height) = img.dimensions();
    let image_data = ImageData {
        width: width as usize,
        height: height as usize,
        bytes: Cow::Owned(rgba.into_raw()),
    };
    // On Linux, dropping the last arboard::Clipboard drops X11/Wayland selection
    // ownership so the copied image disappears immediately unless a clipboard
    // manager takes over. Keep a shared instance alive in Tauri state instead.
    #[cfg(target_os = "linux")]
    {
        let state = app.state::<LinuxClipboard>();
        let mut guard = state.0.lock().map_err(|e| e.to_string())?;
        if guard.is_none() {
            *guard = Some(Clipboard::new().map_err(|e| e.to_string())?);
        }
        let res = guard
            .as_mut()
            .unwrap()
            .set_image(image_data)
            .map_err(|e| e.to_string());
        if res.is_err() {
            *guard = None;
        }
        res
    }
    #[cfg(not(target_os = "linux"))]
    {
        Clipboard::new()
            .map_err(|e| e.to_string())?
            .set_image(image_data)
            .map_err(|e| e.to_string())
    }
}

fn filter_mmd_paths(paths: Vec<std::path::PathBuf>) -> Vec<String> {
    paths
        .into_iter()
        .filter(|p| {
            p.is_file()
                && p.extension()
                    .map(|ext| {
                        let ext = ext.to_string_lossy().to_lowercase();
                        ext == "mmd" || ext == "mermaid"
                    })
                    .unwrap_or(false)
        })
        .filter_map(|p| std::path::absolute(p).ok())
        .filter_map(|p| p.to_str().map(|s| s.to_string()))
        .collect()
}

// Диалоги Tauri выдают разрешения сами. Для файлов из аргументов
// командной строки разрешаем только переданный файл.
fn allow_paths_in_fs_scope(app: &tauri::AppHandle, paths: &[String]) {
    use tauri_plugin_fs::FsExt;
    if let Some(scope) = app.try_fs_scope() {
        for path in paths {
            let _ = scope.allow_file(path);
        }
    }
}

fn emit_open_files(app: &tauri::AppHandle, paths: Vec<std::path::PathBuf>) {
    let filtered = filter_mmd_paths(paths);
    if !filtered.is_empty() {
        allow_paths_in_fs_scope(app, &filtered);
        let _ = app.emit("open-files", filtered);
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .manage(OpenedFiles(Mutex::new(vec![])))
        .manage(mcp::Server::default());
    #[cfg(target_os = "linux")]
    let builder = builder.manage(LinuxClipboard(Mutex::new(None)));
    builder
        .plugin(tauri_plugin_single_instance::init(|app, args, cwd| {
            tray::show_main(app);
            // Forward file paths from the new instance's args (Windows/Linux already running)
            let paths: Vec<std::path::PathBuf> = args
                .into_iter()
                .skip(1)
                .map(|arg| std::path::Path::new(&cwd).join(arg))
                .collect();
            emit_open_files(app, paths);
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_os::init())
        .plugin(tauri_plugin_process::init())
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_state_flags(
                    tauri_plugin_window_state::StateFlags::all()
                        - tauri_plugin_window_state::StateFlags::VISIBLE,
                )
                .build(),
        )
        .plugin(
            tauri::plugin::Builder::<tauri::Wry>::new("internal-navigation")
                .on_navigation(|_, url| {
                    matches!(url.scheme(), "tauri")
                        || matches!(url.host_str(), Some("tauri.localhost"))
                        || (cfg!(debug_assertions)
                            && url.host_str() == Some("localhost")
                            && url.port() == Some(3000))
                })
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            language::language_settings,
            language::save_language,
            tray::hide_to_tray,
            drawio::export_drawio,
            copy_image_to_clipboard,
            get_opened_files,
            mcp::start_mcp_server,
            mcp::stop_mcp_server,
            mcp::update_mcp_context,
            mcp::send_feedback,
            mcp::close_preview,
        ])
        .setup(|app| {
            let (pref, system) = language::language_settings(app.handle().clone());
            rust_i18n::set_locale(if pref == "auto" { system } else { pref });
            if let Err(err) = tray::install(app.handle()) {
                eprintln!("Tray unavailable: {err}");
            }
            // Windows & Linux: handle files passed as CLI args on first launch ("Open with")
            #[cfg(not(target_os = "macos"))]
            {
                let paths: Vec<std::path::PathBuf> = std::env::args()
                    .skip(1)
                    .map(std::path::PathBuf::from)
                    .collect();
                let filtered = filter_mmd_paths(paths);
                if !filtered.is_empty() {
                    allow_paths_in_fs_scope(app.handle(), &filtered);
                    app.state::<OpenedFiles>()
                        .0
                        .lock()
                        .unwrap()
                        .extend(filtered);
                }
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("Cannot run Mermaid Code")
        .run(|_app, _event| {
            #[cfg(target_os = "macos")]
            let (app, event) = (_app, _event);
            // macOS: handle files opened via Finder / "Open with"
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Opened { urls } = event {
                let paths: Vec<std::path::PathBuf> =
                    urls.iter().filter_map(|u| u.to_file_path().ok()).collect();
                let filtered = filter_mmd_paths(paths);
                if !filtered.is_empty() {
                    // Store in state — frontend pulls via get_opened_files() on mount.
                    // Also emit for the case where the app is already running and fully loaded.
                    allow_paths_in_fs_scope(app, &filtered);
                    app.state::<OpenedFiles>()
                        .0
                        .lock()
                        .unwrap()
                        .extend(filtered.clone());
                    let _ = app.emit("open-files", filtered);
                }
            }
        });
}
