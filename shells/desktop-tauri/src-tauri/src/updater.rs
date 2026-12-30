use reqwest::header::{CACHE_CONTROL, USER_AGENT};
use reqwest::{redirect, Client, Url};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::ffi::OsString;
use std::fs::{self, File};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Manager, State};
use tauri_plugin_opener::OpenerExt;

const DEFAULT_REPO: &str = env!("SERENTY_UPDATE_REPO");
const APP_VERSION: &str = env!("CARGO_PKG_VERSION");

fn normalize_proxy_url(raw: &str) -> Option<String> {
    let t = raw.trim();
    if t.is_empty() {
        return None;
    }
    if t.contains("://") {
        Some(t.to_string())
    } else {
        Some(format!("http://{}", t))
    }
}

/// Windows 注册表 ProxyServer 可能是 "host:port"，也可能是
/// "http=host:port;https=host:port;socks=host:port" 形式。
fn parse_proxy_server(raw: &str) -> Option<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return None;
    }
    let mut http_proxy: Option<&str> = None;
    let mut https_proxy: Option<&str> = None;
    let mut any_proxy: Option<&str> = None;
    for part in trimmed.split(';') {
        let p = part.trim();
        if p.is_empty() {
            continue;
        }
        if let Some((scheme, addr)) = p.split_once('=') {
            let s = scheme.trim().to_ascii_lowercase();
            let a = addr.trim();
            if a.is_empty() {
                continue;
            }
            if s == "https" {
                https_proxy = Some(a);
            } else if s == "http" {
                http_proxy = Some(a);
            } else if any_proxy.is_none() {
                any_proxy = Some(a);
            }
        } else if any_proxy.is_none() {
            any_proxy = Some(p);
        }
    }
    normalize_proxy_url(https_proxy.or(http_proxy).or(any_proxy)?)
}

fn env_proxy_url() -> Option<String> {
    for key in [
        "HTTPS_PROXY",
        "https_proxy",
        "ALL_PROXY",
        "all_proxy",
        "HTTP_PROXY",
        "http_proxy",
    ] {
        if let Ok(value) = std::env::var(key) {
            if let Some(url) = normalize_proxy_url(&value) {
                return Some(url);
            }
        }
    }
    None
}

#[cfg(windows)]
fn system_proxy_url() -> Option<String> {
    use winreg::enums::HKEY_CURRENT_USER;
    use winreg::RegKey;
    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let key = hkcu
        .open_subkey("Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings")
        .ok()?;
    let enabled: u32 = key.get_value("ProxyEnable").ok()?;
    if enabled == 0 {
        return None;
    }
    let server: String = key.get_value("ProxyServer").ok()?;
    parse_proxy_server(&server)
}

#[cfg(not(windows))]
fn system_proxy_url() -> Option<String> {
    None
}

/// 优先使用环境变量代理，其次读取当前用户 Windows 系统代理（Clash / 加速器等）。
pub(crate) fn detect_proxy_url() -> Option<String> {
    env_proxy_url().or_else(system_proxy_url)
}

/// reqwest 的 Display 只给出 "error sending request for url (...)"，
/// 展开 source 链后可以看到 DNS / 连接 / TLS 等具体原因，方便定位与提示。
pub(crate) fn describe_reqwest_error(err: &reqwest::Error) -> String {
    use std::error::Error as _;
    let mut parts: Vec<String> = Vec::new();
    let mut cur: Option<&(dyn std::error::Error + 'static)> =
        Some(err as &(dyn std::error::Error + 'static));
    while let Some(e) = cur {
        let msg = e.to_string();
        if parts.last().map(|p| p != &msg).unwrap_or(true) {
            parts.push(msg);
        }
        cur = e.source();
    }
    parts.join(" -> ")
}

pub struct UpdaterRuntime {
    client: Client,
    cancel_flag: Arc<AtomicBool>,
    in_progress: Arc<AtomicBool>,
}

impl UpdaterRuntime {
    pub fn new() -> Self {
        let policy = redirect::Policy::custom(|attempt| {
            if attempt.previous().len() >= 8 {
                return attempt.error("更新链接重定向次数过多");
            }
            if validate_update_url(attempt.url().as_str()).is_err() {
                return attempt.error("已拦截非白名单更新重定向域名");
            }
            attempt.follow()
        });
        let mut builder = Client::builder()
            .redirect(policy)
            .connect_timeout(Duration::from_secs(8))
            .timeout(Duration::from_secs(900))
            .read_timeout(Duration::from_secs(30));
        if let Some(proxy_url) = detect_proxy_url() {
            if let Ok(proxy) = reqwest::Proxy::all(proxy_url.as_str()) {
                builder = builder.proxy(proxy);
            }
        }
        let client = builder.build().unwrap_or_else(|_| Client::new());
        Self {
            client,
            cancel_flag: Arc::new(AtomicBool::new(false)),
            in_progress: Arc::new(AtomicBool::new(false)),
        }
    }
}

struct BusyGuard {
    flag: Arc<AtomicBool>,
}

impl Drop for BusyGuard {
    fn drop(&mut self) {
        self.flag.store(false, Ordering::SeqCst);
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateInfo {
    pub platform: String,
    pub current_version: String,
    pub install_mode: String,
    pub can_write_self_dir: bool,
    pub repo: String,
    pub manifest_url: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateDownloadRequest {
    pub url: String,
    pub sha256: String,
    pub mode: Option<String>,
    pub file_name: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateProgress {
    pub stage: String,
    pub downloaded_bytes: u64,
    pub total_bytes: u64,
    pub percent: i32,
    pub message: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateInstallResult {
    pub status: String,
    pub mode: String,
}

fn is_allowed_host(host: &str) -> bool {
    let h = host.to_ascii_lowercase();
    h == "github.com"
        || h == "api.github.com"
        || h == "objects.githubusercontent.com"
        || h == "release-assets.githubusercontent.com"
        || h == "github-releases.githubusercontent.com"
        || h == "raw.githubusercontent.com"
        || h.ends_with(".githubusercontent.com")
        || h.ends_with(".github.io")
        || h.ends_with(".jsdelivr.net")
}

fn validate_update_url(raw: &str) -> Result<Url, String> {
    let parsed = Url::parse(raw.trim()).map_err(|e| format!("无效的更新 URL: {}", e))?;
    if !parsed.scheme().eq_ignore_ascii_case("https") {
        return Err("仅允许 HTTPS 更新地址".to_string());
    }
    let host = parsed.host_str().unwrap_or("");
    if !is_allowed_host(host) {
        return Err(format!("已拦截非白名单更新域名: {}", host));
    }
    Ok(parsed)
}

fn manifest_url_for_repo(repo: &str) -> String {
    format!(
        "https://github.com/{}/releases/latest/download/update-manifest.json",
        repo.trim().trim_matches('/')
    )
}

fn path_with_appended_ext(path: &Path, suffix: &str) -> PathBuf {
    let mut os: OsString = path.as_os_str().to_os_string();
    os.push(suffix);
    PathBuf::from(os)
}

fn probe_dir_writable(dir: &Path) -> bool {
    let probe = dir.join(format!(".serenty_write_probe_{}.tmp", std::process::id()));
    match File::create(&probe) {
        Ok(mut f) => {
            let ok = f.write_all(b"ok").is_ok();
            drop(f);
            let _ = fs::remove_file(&probe);
            ok
        }
        Err(_) => false,
    }
}

fn detect_install_mode() -> (&'static str, bool, Option<PathBuf>) {
    let Ok(cur_exe) = std::env::current_exe() else {
        return ("portable", false, None);
    };
    let Some(dir) = cur_exe.parent() else {
        return ("portable", false, Some(cur_exe));
    };
    let has_uninstaller = dir.join("uninstall.exe").exists()
        || dir.join("Uninstall.exe").exists()
        || dir.join("unins000.exe").exists();
    if has_uninstaller {
        ("nsis", false, Some(cur_exe))
    } else {
        let writable = probe_dir_writable(dir);
        ("portable", writable, Some(cur_exe))
    }
}

pub fn spawn_cleanup_old_exe() {
    let Ok(cur_exe) = std::env::current_exe() else {
        return;
    };
    let old_exe = path_with_appended_ext(&cur_exe, ".old");
    if !old_exe.exists() {
        return;
    }
    std::thread::spawn(move || {
        for _ in 0..6 {
            if !old_exe.exists() {
                break;
            }
            if fs::remove_file(&old_exe).is_ok() {
                break;
            }
            std::thread::sleep(Duration::from_millis(500));
        }
    });
}

fn emit_progress(app: &AppHandle, p: &UpdateProgress) {
    if let Some(win) = app.get_webview_window("main") {
        if let Ok(json) = serde_json::to_string(p) {
            let js = format!(
                "window.__SERENTY_UPDATE_PROGRESS__ && window.__SERENTY_UPDATE_PROGRESS__({});",
                json
            );
            let _ = win.eval(&js);
        }
    }
}

fn is_valid_sha256_hex(s: &str) -> bool {
    s.len() == 64 && s.bytes().all(|b| b.is_ascii_hexdigit())
}

fn to_upper_hex(bytes: &[u8]) -> String {
    const LUT: &[u8; 16] = b"0123456789ABCDEF";
    let mut out = String::with_capacity(bytes.len() * 2);
    for &b in bytes {
        out.push(LUT[(b >> 4) as usize] as char);
        out.push(LUT[(b & 0x0F) as usize] as char);
    }
    out
}

#[tauri::command]
pub fn update_get_info() -> UpdateInfo {
    let (mode, writable, _) = detect_install_mode();
    UpdateInfo {
        platform: "windows-tauri".to_string(),
        current_version: APP_VERSION.to_string(),
        install_mode: mode.to_string(),
        can_write_self_dir: writable,
        repo: DEFAULT_REPO.to_string(),
        manifest_url: manifest_url_for_repo(DEFAULT_REPO),
    }
}

#[tauri::command]
pub async fn update_check(
    state: State<'_, UpdaterRuntime>,
    manifest_url: Option<String>,
) -> Result<String, String> {
    let target = manifest_url
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .unwrap_or_else(|| manifest_url_for_repo(DEFAULT_REPO));
    let url = validate_update_url(&target)?;
    let resp = state
        .client
        .get(url)
        .header(USER_AGENT, format!("Serenty-Windows/{}", APP_VERSION))
        .header(CACHE_CONTROL, "no-cache")
        .timeout(Duration::from_secs(10))
        .send()
        .await
        .map_err(|e| format!("检查更新失败: {}", describe_reqwest_error(&e)))?;
    let status = resp.status();
    if !status.is_success() {
        return Err(format!("检查更新失败（HTTP {}）", status.as_u16()));
    }
    let body = resp
        .text()
        .await
        .map_err(|e| format!("读取更新清单失败: {}", e))?;
    // Ensure valid JSON before sending back to WebView
    let val: serde_json::Value =
        serde_json::from_str(&body).map_err(|e| format!("更新清单 JSON 格式无效: {}", e))?;
    serde_json::to_string(&val).map_err(|e| format!("序列化更新清单失败: {}", e))
}

#[tauri::command]
pub fn update_cancel(state: State<'_, UpdaterRuntime>) -> bool {
    state.cancel_flag.store(true, Ordering::SeqCst);
    true
}

#[tauri::command]
pub async fn update_download_and_install(
    app: AppHandle,
    state: State<'_, UpdaterRuntime>,
    req: UpdateDownloadRequest,
) -> Result<UpdateInstallResult, String> {
    if state
        .in_progress
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return Err("已有更新任务正在进行".to_string());
    }
    let _busy = BusyGuard {
        flag: Arc::clone(&state.in_progress),
    };
    state.cancel_flag.store(false, Ordering::SeqCst);

    let url = validate_update_url(&req.url)?;
    let expected_sha = req.sha256.trim().to_ascii_uppercase();
    if !is_valid_sha256_hex(&expected_sha) {
        return Err("更新清单缺少有效的 SHA-256 校验值".to_string());
    }

    let (detected_mode, writable, cur_exe_opt) = detect_install_mode();
    let mode = req
        .mode
        .as_deref()
        .filter(|m| *m == "nsis" || *m == "portable")
        .unwrap_or(detected_mode)
        .to_string();

    if mode == "portable" && !writable {
        return Err("当前便携版所在目录不可写，请移动到用户目录或使用标准安装包更新".to_string());
    }

    let tmp_path = if mode == "portable" {
        let cur_exe = cur_exe_opt
            .clone()
            .ok_or_else(|| "无法定位当前程序路径".to_string())?;
        path_with_appended_ext(&cur_exe, ".new.tmp")
    } else {
        let safe_name = req
            .file_name
            .as_deref()
            .and_then(|s| Path::new(s).file_name())
            .and_then(|s| s.to_str())
            .filter(|s| s.to_ascii_lowercase().ends_with(".exe"))
            .unwrap_or("Serenty-setup.exe");
        let dir = std::env::temp_dir().join("Serenty-Update");
        fs::create_dir_all(&dir).map_err(|e| format!("无法创建更新临时目录: {}", e))?;
        dir.join(safe_name)
    };

    if tmp_path.exists() {
        let _ = fs::remove_file(&tmp_path);
    }

    emit_progress(
        &app,
        &UpdateProgress {
            stage: "downloading".to_string(),
            downloaded_bytes: 0,
            total_bytes: 0,
            percent: -1,
            message: "正在连接更新源…".to_string(),
        },
    );

    let mut resp = state
        .client
        .get(url)
        .header(USER_AGENT, format!("Serenty-Windows/{}", APP_VERSION))
        .header(CACHE_CONTROL, "no-cache")
        .send()
        .await
        .map_err(|e| format!("下载更新包失败: {}", describe_reqwest_error(&e)))?;

    if !resp.status().is_success() {
        return Err(format!("下载更新包失败（HTTP {}）", resp.status().as_u16()));
    }

    let total_bytes = resp.content_length().unwrap_or(0);
    let mut file = File::create(&tmp_path).map_err(|e| format!("创建临时文件失败: {}", e))?;
    let mut hasher = Sha256::new();
    let mut downloaded: u64 = 0;
    let mut last_emit = Instant::now() - Duration::from_millis(200);

    loop {
        if state.cancel_flag.load(Ordering::SeqCst) {
            drop(file);
            let _ = fs::remove_file(&tmp_path);
            emit_progress(
                &app,
                &UpdateProgress {
                    stage: "cancelled".to_string(),
                    downloaded_bytes: downloaded,
                    total_bytes,
                    percent: -1,
                    message: "已取消更新下载".to_string(),
                },
            );
            return Err("已取消更新下载".to_string());
        }
        let next = resp
            .chunk()
            .await
            .map_err(|e| {
                let _ = fs::remove_file(&tmp_path);
                format!("接收更新包中断: {}", e)
            })?;
        let Some(chunk) = next else {
            break;
        };
        file.write_all(&chunk).map_err(|e| {
            let _ = fs::remove_file(&tmp_path);
            format!("写入临时文件失败: {}", e)
        })?;
        hasher.update(&chunk);
        downloaded += chunk.len() as u64;

        if last_emit.elapsed() >= Duration::from_millis(120) {
            last_emit = Instant::now();
            let pct = if total_bytes > 0 {
                ((downloaded as f64 / total_bytes as f64) * 100.0).clamp(0.0, 100.0) as i32
            } else {
                -1
            };
            emit_progress(
                &app,
                &UpdateProgress {
                    stage: "downloading".to_string(),
                    downloaded_bytes: downloaded,
                    total_bytes,
                    percent: pct,
                    message: "正在下载更新包…".to_string(),
                },
            );
        }
    }

    file.sync_all().map_err(|e| {
        let _ = fs::remove_file(&tmp_path);
        format!("刷盘失败: {}", e)
    })?;
    drop(file);

    emit_progress(
        &app,
        &UpdateProgress {
            stage: "verifying".to_string(),
            downloaded_bytes: downloaded,
            total_bytes: total_bytes.max(downloaded),
            percent: 100,
            message: "正在校验 SHA-256 完整性…".to_string(),
        },
    );

    let actual_sha = to_upper_hex(&hasher.finalize());
    if actual_sha != expected_sha {
        let _ = fs::remove_file(&tmp_path);
        return Err("更新包 SHA-256 校验不匹配，已删除损坏文件".to_string());
    }

    if mode == "portable" {
        let cur_exe = cur_exe_opt.ok_or_else(|| "无法定位当前程序路径".to_string())?;
        let old_exe = path_with_appended_ext(&cur_exe, ".old");
        if old_exe.exists() {
            let _ = fs::remove_file(&old_exe);
        }
        fs::rename(&cur_exe, &old_exe).map_err(|e| {
            let _ = fs::remove_file(&tmp_path);
            format!("无法备份当前程序文件: {}", e)
        })?;
        if let Err(e) = fs::rename(&tmp_path, &cur_exe) {
            let _ = fs::rename(&old_exe, &cur_exe);
            let _ = fs::remove_file(&tmp_path);
            return Err(format!("替换新版本失败，已自动回滚: {}", e));
        }
        emit_progress(
            &app,
            &UpdateProgress {
                stage: "installing".to_string(),
                downloaded_bytes: downloaded,
                total_bytes: downloaded,
                percent: 100,
                message: "替换完成，正在重启新版本…".to_string(),
            },
        );
        if let Err(e) = Command::new(&cur_exe).spawn() {
            let _ = fs::remove_file(&cur_exe);
            let _ = fs::rename(&old_exe, &cur_exe);
            return Err(format!("启动新版本失败，已自动回滚: {}", e));
        }
        let app_exit = app.clone();
        std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(180));
            app_exit.exit(0);
        });
        return Ok(UpdateInstallResult {
            status: "restarting".to_string(),
            mode,
        });
    }

    // NSIS passive install with auto-restart
    emit_progress(
        &app,
        &UpdateProgress {
            stage: "installing".to_string(),
            downloaded_bytes: downloaded,
            total_bytes: downloaded,
            percent: 100,
            message: "校验通过，正在启动安装向导…".to_string(),
        },
    );
    Command::new(&tmp_path)
        .args(["/P", "/R", "/UPDATE"])
        .spawn()
        .map_err(|e| format!("启动安装程序失败: {}", e))?;
    let app_exit = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(260));
        app_exit.exit(0);
    });
    Ok(UpdateInstallResult {
        status: "installing".to_string(),
        mode,
    })
}

#[tauri::command]
pub fn open_external_url(app: AppHandle, url: String) -> Result<(), String> {
    let parsed = Url::parse(url.trim()).map_err(|e| format!("无效的外部链接: {}", e))?;
    if !parsed.scheme().eq_ignore_ascii_case("https") {
        return Err("仅允许打开 HTTPS 链接".to_string());
    }
    app.opener()
        .open_url(parsed.as_str(), None::<&str>)
        .map_err(|e| format!("无法打开外部浏览器: {}", e))
}
