use rust_i18n::t;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager,
};

pub fn show_main(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

struct Labels {
    show: MenuItem<tauri::Wry>,
    quit: MenuItem<tauri::Wry>,
}

pub fn relabel(app: &AppHandle) {
    if let Some(labels) = app.try_state::<Labels>() {
        let _ = labels.show.set_text(t!("tray_show"));
        let _ = labels.quit.set_text(t!("tray_quit"));
    }
}

pub fn install(app: &AppHandle) -> tauri::Result<()> {
    let Some(icon) = app.default_window_icon() else {
        return Ok(());
    };
    let show = MenuItem::with_id(app, "tray-show", t!("tray_show"), true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "tray-quit", t!("tray_quit"), true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show, &quit])?;
    TrayIconBuilder::with_id("main-tray")
        .icon(icon.clone())
        .tooltip("Mermaid Code")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "tray-show" => show_main(app),
            "tray-quit" => {
                // Let the editor confirm unsaved work before quitting.
                show_main(app);
                let _ = app.emit("tray-quit", ());
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                show_main(tray.app_handle());
            }
        })
        .build(app)?;
    app.manage(Labels { show, quit });
    Ok(())
}

#[tauri::command]
pub async fn hide_to_tray(app: AppHandle) -> bool {
    if app.tray_by_id("main-tray").is_none() {
        return false;
    }
    // A Linux desktop without a status notifier would leave the window unreachable.
    #[cfg(target_os = "linux")]
    {
        let watcher = tokio::process::Command::new("gdbus")
            .args([
                "call",
                "--session",
                "--dest",
                "org.freedesktop.DBus",
                "--object-path",
                "/org/freedesktop/DBus",
                "--method",
                "org.freedesktop.DBus.NameHasOwner",
                "org.kde.StatusNotifierWatcher",
            ])
            .output()
            .await;
        if !watcher.is_ok_and(|r| r.status.success() && r.stdout.starts_with(b"(true,")) {
            return false;
        }
    }
    app.get_webview_window("main")
        .is_some_and(|w| w.hide().is_ok())
}
