use tauri::Manager;

fn normalize(raw: &str) -> Option<&'static str> {
    match raw
        .split(['-', '_', '.'])
        .next()?
        .to_ascii_lowercase()
        .as_str()
    {
        "ru" => Some("ru"),
        "zh" => Some("zh-CN"),
        "en" => Some("en"),
        _ => None,
    }
}

fn resolve(preference: &str, system: &str) -> (&'static str, &'static str) {
    (
        normalize(preference).unwrap_or("auto"),
        normalize(system).unwrap_or("en"),
    )
}

#[tauri::command]
pub fn language_settings(app: tauri::AppHandle) -> (&'static str, &'static str) {
    let saved = app
        .path()
        .app_config_dir()
        .ok()
        .and_then(|dir| std::fs::read(dir.join("locale.json")).ok())
        .and_then(|bytes| serde_json::from_slice::<serde_json::Value>(&bytes).ok());
    let preference = saved
        .as_ref()
        .and_then(|s| s["locale"].as_str())
        .unwrap_or("auto");
    resolve(preference, &tauri_plugin_os::locale().unwrap_or_default())
}

#[tauri::command]
pub fn save_language(app: tauri::AppHandle, preference: String) -> Result<(), String> {
    if preference != "auto" && normalize(&preference) != Some(preference.as_str()) {
        return Err("Unsupported locale".into());
    }
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let data = serde_json::json!({ "locale": preference });
    std::fs::write(dir.join("locale.json"), data.to_string()).map_err(|e| e.to_string())?;
    let (pref, system) = language_settings(app.clone());
    rust_i18n::set_locale(if pref == "auto" { system } else { pref });
    crate::tray::relabel(&app);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn auto_follows_the_desktop_and_respects_overrides() {
        assert_eq!(resolve("auto", "ru_RU.UTF-8"), ("auto", "ru"));
        assert_eq!(resolve("", "RU-ru"), ("auto", "ru"));
        assert_eq!(resolve("auto", "zh-Hans"), ("auto", "zh-CN"));
        assert_eq!(resolve("auto", "fr-FR"), ("auto", "en"));
        assert_eq!(resolve("ru", "en-US"), ("ru", "en"));
        assert_eq!(resolve("en", "ru-RU"), ("en", "ru"));
        assert_eq!(resolve("bad", "ru"), ("auto", "ru"));
    }
}
