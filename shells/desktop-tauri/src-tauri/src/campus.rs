use base64::{engine::general_purpose::STANDARD as B64, Engine as _};
use reqwest::header::{CACHE_CONTROL, CONTENT_TYPE, COOKIE, LOCATION, PRAGMA, REFERER, SET_COOKIE, USER_AGENT};
use reqwest::{Client, Method, Url};
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::future::Future;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::task::{Poll, Waker};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Manager, State};

const ALLOWED_HOST: &str = "jwzx.hrbust.edu.cn";
const DEFAULT_UA: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

pub(crate) struct CancelSlot {
    cancelled: AtomicBool,
    waker: Mutex<Option<Waker>>,
}

impl CancelSlot {
    pub(crate) fn new(initial: bool) -> Self {
        Self {
            cancelled: AtomicBool::new(initial),
            waker: Mutex::new(None),
        }
    }

    pub(crate) fn is_cancelled(&self) -> bool {
        self.cancelled.load(Ordering::SeqCst)
    }

    pub(crate) fn trigger(&self) {
        self.cancelled.store(true, Ordering::SeqCst);
        let w = {
            let mut g = self.waker.lock().unwrap_or_else(|e| e.into_inner());
            g.take()
        };
        if let Some(waker) = w {
            waker.wake();
        }
    }
}

pub(crate) async fn await_cancellable<F, T>(fut: F, slot: &CancelSlot) -> Option<T>
where
    F: Future<Output = T>,
{
    let mut pinned = std::pin::pin!(fut);
    std::future::poll_fn(|cx| {
        if slot.is_cancelled() {
            return Poll::Ready(None);
        }
        {
            let mut g = slot.waker.lock().unwrap_or_else(|e| e.into_inner());
            *g = Some(cx.waker().clone());
        }
        if slot.is_cancelled() {
            return Poll::Ready(None);
        }
        match pinned.as_mut().poll(cx) {
            Poll::Ready(val) => Poll::Ready(Some(val)),
            Poll::Pending => Poll::Pending,
        }
    })
    .await
}

pub struct CampusRuntime {
    client: Client,
    cookies: Mutex<HashMap<String, String>>,
    cookies_loaded: Mutex<bool>,
    in_flight: Mutex<HashMap<String, Arc<CancelSlot>>>,
    cancelled_prefixes: Mutex<HashSet<String>>,
}

impl CampusRuntime {
    pub fn new() -> Self {
        let client = Client::builder()
            .redirect(reqwest::redirect::Policy::none())
            .timeout(Duration::from_secs(20))
            .connect_timeout(Duration::from_secs(10))
            .build()
            .unwrap_or_else(|_| Client::new());
        Self {
            client,
            cookies: Mutex::new(HashMap::new()),
            cookies_loaded: Mutex::new(false),
            in_flight: Mutex::new(HashMap::new()),
            cancelled_prefixes: Mutex::new(HashSet::new()),
        }
    }

    fn register_req(&self, req_id: &str) -> Arc<CancelSlot> {
        if req_id.is_empty() {
            return Arc::new(CancelSlot::new(false));
        }
        let pre_cancelled = {
            let pfx = self.cancelled_prefixes.lock().unwrap_or_else(|e| e.into_inner());
            pfx.iter().any(|p| req_id == p || req_id.starts_with(&format!("{}_", p)))
        };
        let slot = Arc::new(CancelSlot::new(pre_cancelled));
        let mut map = self.in_flight.lock().unwrap_or_else(|e| e.into_inner());
        map.insert(req_id.to_string(), Arc::clone(&slot));
        slot
    }

    fn unregister_req(&self, req_id: &str) {
        if req_id.is_empty() {
            return;
        }
        let mut map = self.in_flight.lock().unwrap_or_else(|e| e.into_inner());
        map.remove(req_id);
        let mut pfx = self.cancelled_prefixes.lock().unwrap_or_else(|e| e.into_inner());
        pfx.remove(req_id);
    }

    fn cancel_req(&self, req_id: &str) {
        let clean = req_id.trim();
        if clean.is_empty() {
            return;
        }
        let prefix = format!("{}_", clean);
        {
            let mut pfx = self.cancelled_prefixes.lock().unwrap_or_else(|e| e.into_inner());
            if pfx.len() > 64 {
                pfx.clear();
            }
            pfx.insert(clean.to_string());
        }
        let map = self.in_flight.lock().unwrap_or_else(|e| e.into_inner());
        for (k, slot) in map.iter() {
            if k == clean || k.starts_with(&prefix) {
                slot.trigger();
            }
        }
    }
}

struct ReqGuard<'a> {
    rt: &'a CampusRuntime,
    req_id: String,
}

impl<'a> Drop for ReqGuard<'a> {
    fn drop(&mut self) {
        self.rt.unregister_req(&self.req_id);
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CampusHttpRequest {
    pub req_id: Option<String>,
    pub method: String,
    pub url: String,
    pub form: Option<Vec<(String, String)>>,
    pub form_charset: Option<String>,
    pub referer: Option<String>,
    pub no_cache: Option<bool>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CampusHttpResponse {
    pub ok: bool,
    pub status: u16,
    pub final_url: String,
    pub content_type: String,
    pub body_base64: String,
    pub elapsed_ms: u64,
    pub error: Option<String>,
}

fn validate_campus_url(raw: &str) -> Result<Url, String> {
    let parsed = Url::parse(raw.trim()).map_err(|e| format!("无效的教务 URL: {}", e))?;
    let scheme = parsed.scheme();
    if !scheme.eq_ignore_ascii_case("http") && !scheme.eq_ignore_ascii_case("https") {
        return Err("仅允许访问 HTTP/HTTPS 教务地址".to_string());
    }
    let host = parsed.host_str().unwrap_or("");
    if !host.eq_ignore_ascii_case(ALLOWED_HOST) {
        return Err(format!("已拦截非教务白名单域名: {}", host));
    }
    Ok(parsed)
}

pub(crate) fn cfg_file(app: &AppHandle, name: &str) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_config_dir()
        .map_err(|e| format!("无法获取配置目录: {}", e))?;
    fs::create_dir_all(&dir).map_err(|e| format!("无法创建配置目录: {}", e))?;
    Ok(dir.join(name))
}

pub(crate) fn atomic_write_bytes(path: &Path, bytes: &[u8]) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("无法创建目录: {}", e))?;
    }
    let tmp = path.with_extension("bin.tmp");
    fs::write(&tmp, bytes).map_err(|e| format!("写入临时加密文件失败: {}", e))?;
    if path.exists() {
        let _ = fs::remove_file(path);
    }
    fs::rename(&tmp, path).map_err(|e| format!("提交加密文件失败: {}", e))?;
    Ok(())
}

#[cfg(target_os = "windows")]
pub(crate) mod dpapi {
    use std::ptr;

    #[repr(C)]
    struct DataBlob {
        cb_data: u32,
        pb_data: *mut u8,
    }

    const CRYPTPROTECT_UI_FORBIDDEN: u32 = 0x01;

    #[link(name = "crypt32")]
    extern "system" {
        fn CryptProtectData(
            p_data_in: *const DataBlob,
            sz_data_descr: *const u16,
            p_optional_entropy: *const DataBlob,
            pv_reserved: *mut core::ffi::c_void,
            p_prompt_struct: *mut core::ffi::c_void,
            dw_flags: u32,
            p_data_out: *mut DataBlob,
        ) -> i32;

        fn CryptUnprotectData(
            p_data_in: *const DataBlob,
            ppsz_data_descr: *mut *mut u16,
            p_optional_entropy: *const DataBlob,
            pv_reserved: *mut core::ffi::c_void,
            p_prompt_struct: *mut core::ffi::c_void,
            dw_flags: u32,
            p_data_out: *mut DataBlob,
        ) -> i32;
    }

    #[link(name = "kernel32")]
    extern "system" {
        fn LocalFree(h_mem: *mut core::ffi::c_void) -> *mut core::ffi::c_void;
    }

    pub fn protect(plain: &[u8]) -> Result<Vec<u8>, String> {
        if plain.is_empty() {
            return Ok(Vec::new());
        }
        let len = u32::try_from(plain.len()).map_err(|_| "待加密数据过长".to_string())?;
        let in_blob = DataBlob {
            cb_data: len,
            pb_data: plain.as_ptr() as *mut u8,
        };
        let mut out_blob = DataBlob {
            cb_data: 0,
            pb_data: ptr::null_mut(),
        };
        let ok = unsafe {
            CryptProtectData(
                &in_blob,
                ptr::null(),
                ptr::null(),
                ptr::null_mut(),
                ptr::null_mut(),
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut out_blob,
            )
        };
        if ok == 0 || out_blob.pb_data.is_null() {
            return Err("系统 DPAPI 加密失败".to_string());
        }
        let result = unsafe {
            let slice = std::slice::from_raw_parts(out_blob.pb_data, out_blob.cb_data as usize);
            let vec = slice.to_vec();
            LocalFree(out_blob.pb_data as *mut core::ffi::c_void);
            vec
        };
        Ok(result)
    }

    pub fn unprotect(cipher: &[u8]) -> Result<Vec<u8>, String> {
        if cipher.is_empty() {
            return Ok(Vec::new());
        }
        let len = u32::try_from(cipher.len()).map_err(|_| "加密数据过长".to_string())?;
        let in_blob = DataBlob {
            cb_data: len,
            pb_data: cipher.as_ptr() as *mut u8,
        };
        let mut out_blob = DataBlob {
            cb_data: 0,
            pb_data: ptr::null_mut(),
        };
        let ok = unsafe {
            CryptUnprotectData(
                &in_blob,
                ptr::null_mut(),
                ptr::null(),
                ptr::null_mut(),
                ptr::null_mut(),
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut out_blob,
            )
        };
        if ok == 0 || out_blob.pb_data.is_null() {
            return Err("系统 DPAPI 解密失败".to_string());
        }
        let result = unsafe {
            let slice = std::slice::from_raw_parts(out_blob.pb_data, out_blob.cb_data as usize);
            let vec = slice.to_vec();
            LocalFree(out_blob.pb_data as *mut core::ffi::c_void);
            vec
        };
        Ok(result)
    }
}

#[cfg(not(target_os = "windows"))]
pub(crate) mod dpapi {
    pub fn protect(plain: &[u8]) -> Result<Vec<u8>, String> {
        Ok(plain.to_vec())
    }

    pub fn unprotect(cipher: &[u8]) -> Result<Vec<u8>, String> {
        Ok(cipher.to_vec())
    }
}

fn ensure_cookies_loaded(app: &AppHandle, state: &CampusRuntime) {
    let need_load = {
        let mut loaded = state.cookies_loaded.lock().unwrap_or_else(|e| e.into_inner());
        if *loaded {
            false
        } else {
            *loaded = true;
            true
        }
    };
    if !need_load {
        return;
    }
    let Ok(path) = cfg_file(app, "campus_cookies.bin") else {
        return;
    };
    if !path.exists() {
        return;
    }
    let Ok(cipher) = fs::read(&path) else {
        return;
    };
    let Ok(plain) = dpapi::unprotect(&cipher) else {
        return;
    };
    let Ok(parsed) = serde_json::from_slice::<HashMap<String, String>>(&plain) else {
        return;
    };
    let mut jar = state.cookies.lock().unwrap_or_else(|e| e.into_inner());
    for (k, v) in parsed {
        if !k.is_empty() && !v.is_empty() {
            jar.insert(k, v);
        }
    }
}

fn persist_cookies(app: &AppHandle, jar_snapshot: &HashMap<String, String>) {
    let Ok(path) = cfg_file(app, "campus_cookies.bin") else {
        return;
    };
    if jar_snapshot.is_empty() {
        if path.exists() {
            let _ = fs::remove_file(&path);
        }
        return;
    }
    if let Ok(json_bytes) = serde_json::to_vec(jar_snapshot) {
        if let Ok(cipher) = dpapi::protect(&json_bytes) {
            let _ = atomic_write_bytes(&path, &cipher);
        }
    }
}

fn build_cookie_header(jar: &HashMap<String, String>) -> String {
    let mut parts: Vec<String> = Vec::with_capacity(jar.len());
    for (k, v) in jar {
        parts.push(format!("{}={}", k, v));
    }
    parts.join("; ")
}

fn parse_and_store_set_cookie(jar: &mut HashMap<String, String>, header_val: &str) {
    let first_seg = header_val.split(';').next().unwrap_or("").trim();
    let Some((name, val)) = first_seg.split_once('=') else {
        return;
    };
    let n = name.trim();
    let v = val.trim();
    if n.is_empty() {
        return;
    }
    let lower = header_val.to_ascii_lowercase();
    let expired = v.is_empty()
        || lower.contains("max-age=0")
        || lower.contains("expires=thu, 01 jan 1970");
    if expired {
        jar.remove(n);
    } else {
        jar.insert(n.to_string(), v.to_string());
    }
}

fn percent_encode_bytes(bytes: &[u8], out: &mut String) {
    for &b in bytes {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'*' => {
                out.push(b as char);
            }
            b' ' => out.push('+'),
            _ => {
                out.push('%');
                let hex = b"0123456789ABCDEF";
                out.push(hex[(b >> 4) as usize] as char);
                out.push(hex[(b & 0x0F) as usize] as char);
            }
        }
    }
}

fn encode_form(fields: &[(String, String)], charset: &str) -> (String, &'static str) {
    let use_gbk = {
        let lc = charset.to_ascii_lowercase();
        lc.contains("gbk") || lc.contains("gb2312") || lc.contains("gb18030")
    };
    let mut out = String::new();
    for (idx, (k, v)) in fields.iter().enumerate() {
        if idx > 0 {
            out.push('&');
        }
        if use_gbk {
            let (kb, _, _) = encoding_rs::GBK.encode(k);
            let (vb, _, _) = encoding_rs::GBK.encode(v);
            percent_encode_bytes(&kb, &mut out);
            out.push('=');
            percent_encode_bytes(&vb, &mut out);
        } else {
            percent_encode_bytes(k.as_bytes(), &mut out);
            out.push('=');
            percent_encode_bytes(v.as_bytes(), &mut out);
        }
    }
    let ct = if use_gbk {
        "application/x-www-form-urlencoded; charset=GBK"
    } else {
        "application/x-www-form-urlencoded; charset=UTF-8"
    };
    (out, ct)
}

#[tauri::command]
pub async fn campus_http(
    app: AppHandle,
    state: State<'_, CampusRuntime>,
    req: CampusHttpRequest,
) -> Result<CampusHttpResponse, String> {
    let started = Instant::now();
    ensure_cookies_loaded(&app, &state);
    let req_id_str = req.req_id.unwrap_or_default();
    let cancel_flag = state.register_req(&req_id_str);
    let _guard = ReqGuard {
        rt: &state,
        req_id: req_id_str,
    };

    let mut cur_url = validate_campus_url(&req.url)?;
    let mut cur_method = if req.method.eq_ignore_ascii_case("POST") {
        Method::POST
    } else {
        Method::GET
    };
    let mut cur_form = req.form;
    let form_charset = req.form_charset.unwrap_or_else(|| "UTF-8".to_string());
    let mut cur_referer = req.referer;
    let no_cache = req.no_cache.unwrap_or(true);
    let mut cookies_dirty = false;

    for _hop in 0..8 {
        if cancel_flag.is_cancelled() {
            return Ok(CampusHttpResponse {
                ok: false,
                status: 0,
                final_url: cur_url.to_string(),
                content_type: String::new(),
                body_base64: String::new(),
                elapsed_ms: started.elapsed().as_millis() as u64,
                error: Some("请求已取消".to_string()),
            });
        }
        let cookie_hdr = {
            let jar = state.cookies.lock().unwrap_or_else(|e| e.into_inner());
            build_cookie_header(&jar)
        };

        let mut builder = state
            .client
            .request(cur_method.clone(), cur_url.clone())
            .header(USER_AGENT, DEFAULT_UA);

        if !cookie_hdr.is_empty() {
            builder = builder.header(COOKIE, cookie_hdr);
        }
        if no_cache {
            builder = builder
                .header(CACHE_CONTROL, "no-cache, no-store, must-revalidate")
                .header(PRAGMA, "no-cache");
        }
        if let Some(ref rf) = cur_referer {
            if !rf.trim().is_empty() {
                builder = builder.header(REFERER, rf.trim());
            }
        }
        if cur_method == Method::POST {
            if let Some(ref fields) = cur_form {
                let (encoded, ct) = encode_form(fields, &form_charset);
                builder = builder.header(CONTENT_TYPE, ct).body(encoded);
            }
        }

        let Some(send_res) = await_cancellable(builder.send(), &cancel_flag).await else {
            return Ok(CampusHttpResponse {
                ok: false,
                status: 0,
                final_url: cur_url.to_string(),
                content_type: String::new(),
                body_base64: String::new(),
                elapsed_ms: started.elapsed().as_millis() as u64,
                error: Some("请求已取消".to_string()),
            });
        };

        let resp = match send_res {
            Ok(r) => r,
            Err(e) => {
                if cookies_dirty {
                    let snap = {
                        let jar = state.cookies.lock().unwrap_or_else(|e| e.into_inner());
                        jar.clone()
                    };
                    persist_cookies(&app, &snap);
                }
                return Ok(CampusHttpResponse {
                    ok: false,
                    status: 0,
                    final_url: cur_url.to_string(),
                    content_type: String::new(),
                    body_base64: String::new(),
                    elapsed_ms: started.elapsed().as_millis() as u64,
                    error: Some(format!("网络请求失败: {}", e)),
                });
            }
        };

        let status = resp.status().as_u16();
        let set_cookies: Vec<String> = resp
            .headers()
            .get_all(SET_COOKIE)
            .iter()
            .filter_map(|hv| hv.to_str().ok().map(|s| s.to_string()))
            .collect();
        if !set_cookies.is_empty() {
            let mut jar = state.cookies.lock().unwrap_or_else(|e| e.into_inner());
            for sc in &set_cookies {
                parse_and_store_set_cookie(&mut jar, sc);
            }
            cookies_dirty = true;
        }

        let location_hdr = resp
            .headers()
            .get(LOCATION)
            .and_then(|hv| hv.to_str().ok())
            .map(|s| s.trim().to_string());

        if matches!(status, 301 | 302 | 303 | 307 | 308) {
            if let Some(loc) = location_hdr {
                let next_url_raw = match cur_url.join(&loc) {
                    Ok(u) => u.to_string(),
                    Err(e) => {
                        if cookies_dirty {
                            let snap = {
                                let jar = state.cookies.lock().unwrap_or_else(|e| e.into_inner());
                                jar.clone()
                            };
                            persist_cookies(&app, &snap);
                        }
                        return Ok(CampusHttpResponse {
                            ok: false,
                            status,
                            final_url: cur_url.to_string(),
                            content_type: String::new(),
                            body_base64: String::new(),
                            elapsed_ms: started.elapsed().as_millis() as u64,
                            error: Some(format!("无效的重定向地址: {}", e)),
                        });
                    }
                };
                let next_url = match validate_campus_url(&next_url_raw) {
                    Ok(u) => u,
                    Err(msg) => {
                        if cookies_dirty {
                            let snap = {
                                let jar = state.cookies.lock().unwrap_or_else(|e| e.into_inner());
                                jar.clone()
                            };
                            persist_cookies(&app, &snap);
                        }
                        return Ok(CampusHttpResponse {
                            ok: false,
                            status,
                            final_url: cur_url.to_string(),
                            content_type: String::new(),
                            body_base64: String::new(),
                            elapsed_ms: started.elapsed().as_millis() as u64,
                            error: Some(msg),
                        });
                    }
                };
                cur_referer = Some(cur_url.to_string());
                cur_url = next_url;
                if matches!(status, 301 | 302 | 303) {
                    cur_method = Method::GET;
                    cur_form = None;
                }
                continue;
            }
        }

        let content_type = resp
            .headers()
            .get(CONTENT_TYPE)
            .and_then(|hv| hv.to_str().ok())
            .unwrap_or("")
            .to_string();

        let Some(bytes_res) = await_cancellable(resp.bytes(), &cancel_flag).await else {
            return Ok(CampusHttpResponse {
                ok: false,
                status: 0,
                final_url: cur_url.to_string(),
                content_type: String::new(),
                body_base64: String::new(),
                elapsed_ms: started.elapsed().as_millis() as u64,
                error: Some("请求已取消".to_string()),
            });
        };

        let body_bytes = match bytes_res {
            Ok(b) => b,
            Err(e) => {
                if cookies_dirty {
                    let snap = {
                        let jar = state.cookies.lock().unwrap_or_else(|e| e.into_inner());
                        jar.clone()
                    };
                    persist_cookies(&app, &snap);
                }
                return Ok(CampusHttpResponse {
                    ok: false,
                    status,
                    final_url: cur_url.to_string(),
                    content_type,
                    body_base64: String::new(),
                    elapsed_ms: started.elapsed().as_millis() as u64,
                    error: Some(format!("读取响应内容失败: {}", e)),
                });
            }
        };

        if cookies_dirty {
            let snap = {
                let jar = state.cookies.lock().unwrap_or_else(|e| e.into_inner());
                jar.clone()
            };
            persist_cookies(&app, &snap);
        }

        if cancel_flag.is_cancelled() {
            return Ok(CampusHttpResponse {
                ok: false,
                status: 0,
                final_url: cur_url.to_string(),
                content_type: String::new(),
                body_base64: String::new(),
                elapsed_ms: started.elapsed().as_millis() as u64,
                error: Some("请求已取消".to_string()),
            });
        }

        return Ok(CampusHttpResponse {
            ok: (200..400).contains(&status),
            status,
            final_url: cur_url.to_string(),
            content_type,
            body_base64: B64.encode(&body_bytes),
            elapsed_ms: started.elapsed().as_millis() as u64,
            error: None,
        });
    }

    if cookies_dirty {
        let snap = {
            let jar = state.cookies.lock().unwrap_or_else(|e| e.into_inner());
            jar.clone()
        };
        persist_cookies(&app, &snap);
    }

    Ok(CampusHttpResponse {
        ok: false,
        status: 0,
        final_url: cur_url.to_string(),
        content_type: String::new(),
        body_base64: String::new(),
        elapsed_ms: started.elapsed().as_millis() as u64,
        error: Some("重定向次数过多".to_string()),
    })
}

#[tauri::command]
pub fn campus_cancel_http(state: State<'_, CampusRuntime>, req_id: String) -> Result<bool, String> {
    state.cancel_req(&req_id);
    Ok(true)
}

#[tauri::command]
pub fn campus_clear_cookies(app: AppHandle, state: State<'_, CampusRuntime>) -> Result<(), String> {
    {
        let mut jar = state.cookies.lock().unwrap_or_else(|e| e.into_inner());
        jar.clear();
    }
    if let Ok(path) = cfg_file(&app, "campus_cookies.bin") {
        if path.exists() {
            let _ = fs::remove_file(&path);
        }
    }
    Ok(())
}

#[tauri::command]
pub fn campus_vault_get(app: AppHandle) -> Result<Option<String>, String> {
    let path = cfg_file(&app, "campus_vault.bin")?;
    if !path.exists() {
        return Ok(None);
    }
    let cipher = fs::read(&path).map_err(|e| format!("读取凭证文件失败: {}", e))?;
    let plain = dpapi::unprotect(&cipher)?;
    let txt = String::from_utf8(plain).map_err(|e| format!("凭证编码无效: {}", e))?;
    Ok(Some(txt))
}

#[tauri::command]
pub fn campus_vault_set(app: AppHandle, payload: String) -> Result<(), String> {
    let path = cfg_file(&app, "campus_vault.bin")?;
    let cipher = dpapi::protect(payload.as_bytes())?;
    atomic_write_bytes(&path, &cipher)
}

#[tauri::command]
pub fn campus_vault_clear(app: AppHandle) -> Result<(), String> {
    let path = cfg_file(&app, "campus_vault.bin")?;
    if path.exists() {
        fs::remove_file(&path).map_err(|e| format!("清除凭证文件失败: {}", e))?;
    }
    Ok(())
}
