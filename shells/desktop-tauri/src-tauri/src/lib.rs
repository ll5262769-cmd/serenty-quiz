mod library;
mod ai;
mod campus;
mod updater;

use serde::{Deserialize, Serialize};
use std::fs::{self, File};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::OnceLock;
use std::time::{Duration, SystemTime};
use tauri::{image::Image, window::Color, AppHandle, LogicalSize, Manager, Size, Theme, WindowEvent};
use tauri_plugin_dialog::DialogExt;

static TMP_SEQ: AtomicU64 = AtomicU64::new(0);

const ICON_LIGHT_PNG: &[u8] = include_bytes!("../icons/icon-light-128.png");
const ICON_DARK_PNG: &[u8] = include_bytes!("../icons/icon-dark-128.png");

static ICON_LIGHT_RGBA: OnceLock<(Vec<u8>, u32, u32)> = OnceLock::new();
static ICON_DARK_RGBA: OnceLock<(Vec<u8>, u32, u32)> = OnceLock::new();

fn cached_icon(is_dark: bool) -> Option<Image<'static>> {
    let slot = if is_dark { &ICON_DARK_RGBA } else { &ICON_LIGHT_RGBA };
    let (rgba, w, h) = slot.get_or_init(|| {
        let bytes = if is_dark { ICON_DARK_PNG } else { ICON_LIGHT_PNG };
        if let Ok(img) = Image::from_bytes(bytes) {
            (img.rgba().to_vec(), img.width(), img.height())
        } else {
            (Vec::new(), 0, 0)
        }
    });
    if *w == 0 || *h == 0 || rgba.is_empty() {
        return None;
    }
    Some(Image::new_owned(rgba.clone(), *w, *h))
}

fn theme_file(app: &AppHandle) -> Result<PathBuf, String> {
    let cfg = app
        .path()
        .app_config_dir()
        .map_err(|e| format!("无法获取配置目录: {}", e))?;
    fs::create_dir_all(&cfg).map_err(|e| format!("无法创建配置目录: {}", e))?;
    Ok(cfg.join("theme.txt"))
}

fn load_saved_theme(app: &AppHandle) -> Option<bool> {
    let path = theme_file(app).ok()?;
    let raw = fs::read_to_string(path).ok()?;
    match raw.trim().to_ascii_lowercase().as_str() {
        "dark" => Some(true),
        "light" => Some(false),
        _ => None,
    }
}

fn save_saved_theme(app: &AppHandle, is_dark: bool) {
    if let Ok(path) = theme_file(app) {
        let _ = atomic_write(&path, if is_dark { "dark" } else { "light" });
    }
}

fn apply_native_theme(win: &tauri::WebviewWindow, is_dark: bool) {
    let t = if is_dark { Theme::Dark } else { Theme::Light };
    let bg = if is_dark {
        Color(31, 30, 29, 255)
    } else {
        Color(245, 244, 239, 255)
    };
    let _ = win.set_background_color(Some(bg));
    let _ = win.set_theme(Some(t));
    if let Some(img) = cached_icon(is_dark) {
        let _ = win.set_icon(img);
    }
}

#[derive(Serialize, Deserialize)]
struct WindowState {
    maximized: bool,
    width: f64,
    height: f64,
}

fn window_state_file(app: &AppHandle) -> Result<PathBuf, String> {
    let cfg = app
        .path()
        .app_config_dir()
        .map_err(|e| format!("无法获取配置目录: {}", e))?;
    fs::create_dir_all(&cfg).map_err(|e| format!("无法创建配置目录: {}", e))?;
    Ok(cfg.join("window_state.json"))
}

fn load_window_state(app: &AppHandle) -> Option<WindowState> {
    let path = window_state_file(app).ok()?;
    let raw = fs::read_to_string(path).ok()?;
    let st: WindowState = serde_json::from_str(&raw).ok()?;
    if st.width.is_finite()
        && st.height.is_finite()
        && st.width >= 390.0
        && st.width <= 7680.0
        && st.height >= 640.0
        && st.height <= 4320.0
    {
        Some(st)
    } else {
        None
    }
}

fn save_window_state(app: &AppHandle, st: &WindowState) {
    if let Ok(path) = window_state_file(app) {
        if let Ok(json) = serde_json::to_string(st) {
            let _ = atomic_write(&path, &json);
        }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct StorageInfo {
    data_dir: String,
    is_custom_dir: bool,
}

#[derive(Serialize)]
struct PickedFile {
    name: String,
    text: String,
}

fn pointer_file(app: &AppHandle) -> Result<PathBuf, String> {
    let cfg = app
        .path()
        .app_config_dir()
        .map_err(|e| format!("无法获取配置目录: {}", e))?;
    fs::create_dir_all(&cfg).map_err(|e| format!("无法创建配置目录: {}", e))?;
    Ok(cfg.join("data_dir.txt"))
}

fn default_data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("无法获取数据目录: {}", e))?;
    fs::create_dir_all(&dir).map_err(|e| format!("无法创建数据目录: {}", e))?;
    Ok(dir)
}

fn resolve_data_dir(app: &AppHandle) -> Result<(PathBuf, bool), String> {
    let ptr = pointer_file(app)?;
    if ptr.exists() {
        if let Ok(raw) = fs::read_to_string(&ptr) {
            let trimmed = raw.trim();
            if !trimmed.is_empty() {
                let custom = PathBuf::from(trimmed);
                if custom.is_absolute() {
                    if fs::create_dir_all(&custom).is_ok() {
                        return Ok((custom, true));
                    }
                }
            }
        }
    }
    let def = default_data_dir(app)?;
    Ok((def, false))
}

fn sanitize_key(key: &str) -> Result<String, String> {
    let k = key.trim();
    if k.is_empty() || k.len() > 160 {
        return Err("无效的存储键名".to_string());
    }
    if k.starts_with('/') || k.contains('\\') || k.contains("..") {
        return Err("检测到非法路径字符".to_string());
    }
    for ch in k.chars() {
        if !(ch.is_ascii_alphanumeric() || ch == '.' || ch == '_' || ch == '-' || ch == '/') {
            return Err(format!("存储键名包含非法字符: {}", ch));
        }
    }
    let trimmed = k.strip_suffix(".json").unwrap_or(k);
    if trimmed.is_empty() || trimmed.ends_with('/') || trimmed.contains("//") {
        return Err("存储键名格式不合法".to_string());
    }
    Ok(trimmed.to_string())
}

fn key_to_path(root: &Path, key: &str) -> Result<PathBuf, String> {
    let clean = sanitize_key(key)?;
    Ok(root.join(format!("{}.json", clean)))
}

fn atomic_write(path: &Path, content: &str) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("无法创建目录: {}", e))?;
    }
    // Low-frequency .json.bak rotation (at most once every 10 minutes) for progress/ files
    let is_progress = path
        .parent()
        .and_then(|p| p.file_name())
        .and_then(|n| n.to_str())
        == Some("progress");
    if is_progress && path.exists() {
        let bak = path.with_extension("json.bak");
        let should_bak = match fs::metadata(&bak).and_then(|m| m.modified()) {
            Ok(mtime) => SystemTime::now()
                .duration_since(mtime)
                .map(|d| d >= Duration::from_secs(600))
                .unwrap_or(true),
            Err(_) => true,
        };
        if should_bak {
            let _ = fs::copy(path, &bak);
        }
    }
    let seq = TMP_SEQ.fetch_add(1, Ordering::Relaxed);
    let fname = path
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("data.json");
    let tmp = path.with_file_name(format!("{}.{}.{}.tmp", fname, std::process::id(), seq));
    {
        let mut f = File::create(&tmp).map_err(|e| format!("创建临时文件失败: {}", e))?;
        if let Err(e) = f.write_all(content.as_bytes()).and_then(|_| f.sync_all()) {
            let _ = fs::remove_file(&tmp);
            return Err(format!("写入临时文件失败: {}", e));
        }
    }
    if let Err(e) = fs::rename(&tmp, path) {
        let _ = fs::remove_file(&tmp);
        return Err(format!("提交文件失败: {}", e));
    }
    Ok(())
}

fn copy_dir_missing(src: &Path, dst: &Path) -> std::io::Result<()> {
    use std::io::{Error, ErrorKind};
    if !src.try_exists()? {return Ok(())}
    if src.is_symlink() || dst.is_symlink() {return Err(Error::new(ErrorKind::InvalidInput,"不支持链接目录"))}
    fs::create_dir_all(dst)?;
    for entry in fs::read_dir(src)? {
        let entry=entry?;
        let from=entry.path();
        let to=dst.join(entry.file_name());
        if from.is_symlink() || to.is_symlink(){return Err(Error::new(ErrorKind::InvalidInput,"无法迁移链接"))}
        if from.is_dir() { copy_dir_missing(&from,&to)?; continue; }
        if to.try_exists()? {
            if fs::read(&from)? != fs::read(&to)? {return Err(Error::new(ErrorKind::AlreadyExists,"目标存在不同数据，请选择空目录"))}
        } else {
            let mut f=fs::OpenOptions::new().write(true).create_new(true).open(&to)?;
            let copied=std::io::copy(&mut fs::File::open(&from)?,&mut f)?;
            f.sync_all()?;
            if copied!=fs::metadata(&from)?.len() || fs::read(&from)?!=fs::read(&to)? {
                return Err(Error::new(ErrorKind::InvalidData,"复制校验失败"));
            }
        }
    }
    Ok(())
}

#[tauri::command]
fn get_storage_info(app: AppHandle) -> Result<StorageInfo, String> {
    let (dir, is_custom) = resolve_data_dir(&app)?;
    Ok(StorageInfo {
        data_dir: dir.to_string_lossy().to_string(),
        is_custom_dir: is_custom,
    })
}

#[tauri::command]
fn kv_get(app: AppHandle, key: String) -> Result<Option<String>, String> {
    let (root, _) = resolve_data_dir(&app)?;
    let path = key_to_path(&root, &key)?;
    if path.exists() {
        if let Ok(txt) = fs::read_to_string(&path) {
            if serde_json::from_str::<serde_json::Value>(&txt).is_ok() {
                return Ok(Some(txt));
            }
        }
        // Self-heal corrupted primary JSON from .json.bak when available
        let bak = path.with_extension("json.bak");
        if bak.exists() {
            if let Ok(btxt) = fs::read_to_string(&bak) {
                if serde_json::from_str::<serde_json::Value>(&btxt).is_ok() {
                    let _ = atomic_write(&path, &btxt);
                    return Ok(Some(btxt));
                }
            }
        }
        let txt = fs::read_to_string(&path).map_err(|e| format!("读取失败: {}", e))?;
        return Ok(Some(txt));
    }
    let bak = path.with_extension("json.bak");
    if bak.exists() {
        if let Ok(btxt) = fs::read_to_string(&bak) {
            if serde_json::from_str::<serde_json::Value>(&btxt).is_ok() {
                let _ = atomic_write(&path, &btxt);
                return Ok(Some(btxt));
            }
        }
    }
    Ok(None)
}

#[tauri::command]
async fn kv_set(app: AppHandle, key: String, value: String) -> Result<(), String> {
    let (root, _) = resolve_data_dir(&app)?;
    let path = key_to_path(&root, &key)?;
    tauri::async_runtime::spawn_blocking(move || atomic_write(&path, &value))
        .await
        .map_err(|e| format!("异步写入失败: {}", e))?
}

#[tauri::command]
fn kv_delete(app: AppHandle, key: String) -> Result<(), String> {
    let (root, _) = resolve_data_dir(&app)?;
    let path = key_to_path(&root, &key)?;
    let bak = path.with_extension("json.bak");
    if bak.exists() { fs::remove_file(bak).map_err(|e| format!("清理旧副本失败: {e}"))?; }
    if path.exists() {
        fs::remove_file(&path).map_err(|e| format!("删除失败: {}", e))?;
    }
    Ok(())
}

#[tauri::command]
fn kv_list_prefix(app: AppHandle, prefix: String) -> Result<Vec<String>, String> {
    let (root, _) = resolve_data_dir(&app)?;
    let p = prefix.trim().trim_end_matches('/');
    if p.contains("..") || p.contains('\\') || p.starts_with('/') {
        return Err("前缀不合法".to_string());
    }
    let dir = if p.is_empty() { root.clone() } else { root.join(p) };
    let mut out = Vec::new();
    if !dir.exists() {
        return Ok(out);
    }
    let Ok(entries) = fs::read_dir(&dir) else {
        return Ok(out);
    };
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_file() && path.extension().and_then(|s| s.to_str()) == Some("json") {
            if let Some(stem) = path.file_stem().and_then(|s| s.to_str()) {
                let key = if p.is_empty() {
                    stem.to_string()
                } else {
                    format!("{}/{}", p, stem)
                };
                out.push(key);
            }
        }
    }
    out.sort();
    Ok(out)
}

#[tauri::command]
async fn pick_json_file(app: AppHandle) -> Result<Option<PickedFile>, String> {
    let app_clone = app.clone();
    let picked = tauri::async_runtime::spawn_blocking(move || {
        app_clone
            .dialog()
            .file()
            .add_filter("JSON Files", &["json"])
            .blocking_pick_file()
    })
    .await
    .map_err(|e| format!("打开文件选择器失败: {}", e))?;

    let Some(fp) = picked else {
        return Ok(None);
    };
    let path = fp
        .into_path()
        .map_err(|_| "所选路径不是有效的本地文件".to_string())?;
    let name = path
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("file.json")
        .to_string();
    let text = fs::read_to_string(&path).map_err(|e| format!("读取文件失败: {}", e))?;
    Ok(Some(PickedFile { name, text }))
}

#[tauri::command]
async fn save_text_file(app: AppHandle, filename: String, content: String) -> Result<bool, String> {
    let app_clone = app.clone();
    let safe_name = Path::new(&filename)
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("export.json")
        .to_string();
    let lc_name = safe_name.to_ascii_lowercase();
    let picked = tauri::async_runtime::spawn_blocking(move || {
        let mut dlg = app_clone.dialog().file().set_file_name(&safe_name);
        if lc_name.ends_with(".html") || lc_name.ends_with(".htm") {
            dlg = dlg.add_filter("HTML Files", &["html", "htm"]);
        } else if lc_name.ends_with(".md") {
            dlg = dlg.add_filter("Markdown Files", &["md"]);
        } else {
            dlg = dlg.add_filter("JSON Files", &["json"]);
        }
        dlg.blocking_save_file()
    })
    .await
    .map_err(|e| format!("打开保存对话框失败: {}", e))?;

    let Some(fp) = picked else {
        return Ok(false);
    };
    let path = fp
        .into_path()
        .map_err(|_| "所选保存路径无效".to_string())?;
    atomic_write(&path, &content)?;
    Ok(true)
}

#[tauri::command]
async fn choose_data_dir(app: AppHandle) -> Result<Option<StorageInfo>, String> {
    let (old_dir, _) = resolve_data_dir(&app)?;
    let app_clone = app.clone();
    let picked = tauri::async_runtime::spawn_blocking(move || {
        app_clone.dialog().file().blocking_pick_folder()
    })
    .await
    .map_err(|e| format!("打开文件夹选择器失败: {}", e))?;

    let Some(fp) = picked else {
        return Ok(None);
    };
    let new_dir = fp
        .into_path()
        .map_err(|_| "所选目录不是有效的本地文件夹".to_string())?;
    fs::create_dir_all(&new_dir).map_err(|e| format!("无法访问所选目录: {}", e))?;

    // Migrate missing data subdirectories cleanly without overwriting newer cloud data
    let src=old_dir.canonicalize().map_err(|e|e.to_string())?;
    let dst=new_dir.canonicalize().map_err(|e|e.to_string())?;
    if src==dst {return Ok(None)}
    if dst.starts_with(&src) || src.starts_with(&dst) {return Err("请选择相互独立的目录".into())}
    for sub in ["progress", "courses", "meta", "campus", "grades", "library"] {
        copy_dir_missing(&old_dir.join(sub), &new_dir.join(sub)).map_err(|e|format!("迁移未完成，仍使用原目录: {e}"))?;
    }

    let ptr = pointer_file(&app)?;
    let dir_str = new_dir.to_string_lossy().to_string();
    atomic_write(&ptr, &dir_str)?;
    Ok(Some(StorageInfo {
        data_dir: dir_str,
        is_custom_dir: true,
    }))
}

#[tauri::command]
fn reset_data_dir(app: AppHandle) -> Result<StorageInfo, String> {
    let ptr = pointer_file(&app)?;
    if ptr.exists() {
        let _ = fs::remove_file(&ptr);
    }
    let def = default_data_dir(&app)?;
    Ok(StorageInfo {
        data_dir: def.to_string_lossy().to_string(),
        is_custom_dir: false,
    })
}

#[tauri::command]
fn set_window_theme(app: AppHandle, theme: String) -> Result<(), String> {
    let is_dark = theme.eq_ignore_ascii_case("dark");
    save_saved_theme(&app, is_dark);
    if let Some(win) = app.get_webview_window("main") {
        apply_native_theme(&win, is_dark);
    }
    Ok(())
}

#[tauri::command]
fn toggle_fullscreen(app: AppHandle) -> Result<bool, String> {
    let Some(win) = app.get_webview_window("main") else {
        return Ok(false);
    };
    let cur = win.is_fullscreen().unwrap_or(false);
    let next = !cur;
    win.set_fullscreen(next)
        .map_err(|e| format!("切换全屏失败: {}", e))?;
    Ok(next)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(ai::AiRuntime::new())
        .manage(campus::CampusRuntime::new())
        .manage(updater::UpdaterRuntime::new())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            updater::spawn_cleanup_old_exe();
            let handle = app.handle().clone();
            if let Some(win) = app.get_webview_window("main") {
                if let Some(is_dark) = load_saved_theme(&handle) {
                    apply_native_theme(&win, is_dark);
                }
                if let Some(st) = load_window_state(&handle) {
                    let _ = win.set_size(Size::Logical(LogicalSize::new(st.width, st.height)));
                    if st.maximized {
                        let _ = win.maximize();
                    }
                }
                let win_for_evt = win.clone();
                let handle_for_evt = handle.clone();
                win.on_window_event(move |event| {
                    if let WindowEvent::CloseRequested { .. } = event {
                        let maximized = win_for_evt.is_maximized().unwrap_or(false);
                        let prev = load_window_state(&handle_for_evt);
                        let (mut w, mut h) = prev.map(|p| (p.width, p.height)).unwrap_or((1240.0, 840.0));
                        if !maximized {
                            if let Ok(sz) = win_for_evt.inner_size() {
                                let sf = win_for_evt.scale_factor().unwrap_or(1.0).max(0.5);
                                let lw = (sz.width as f64) / sf;
                                let lh = (sz.height as f64) / sf;
                                if lw >= 390.0 && lh >= 640.0 {
                                    w = lw;
                                    h = lh;
                                }
                            }
                        }
                        save_window_state(&handle_for_evt, &WindowState { maximized, width: w, height: h });
                    }
                });
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_storage_info,
            kv_get,
            kv_set,
            kv_delete,
            kv_list_prefix,
            library::library_io,
            pick_json_file,
            save_text_file,
            choose_data_dir,
            reset_data_dir,
            set_window_theme,
            toggle_fullscreen,
            campus::campus_http,
            campus::campus_cancel_http,
            campus::campus_clear_cookies,
            campus::campus_vault_get,
            campus::campus_vault_set,
            campus::campus_vault_clear,
            ai::ai_vault_get,
            ai::ai_vault_set,
            ai::ai_vault_clear,
            ai::ai_http_request,
            ai::ai_stream_start,
            ai::ai_stream_cancel,
            updater::update_get_info,
            updater::update_check,
            updater::update_download_and_install,
            updater::update_cancel,
            updater::open_external_url
        ])
        .run(tauri::generate_context!())
        .expect("error while running Serenty desktop application");
}
