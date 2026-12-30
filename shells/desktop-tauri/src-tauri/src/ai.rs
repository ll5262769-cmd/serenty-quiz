use crate::campus::{atomic_write_bytes, await_cancellable, cfg_file, dpapi, CancelSlot};
use crate::updater::{describe_reqwest_error, detect_proxy_url};
use reqwest::header::{HeaderMap, HeaderName, HeaderValue, ACCEPT, CACHE_CONTROL, CONTENT_TYPE, USER_AGENT};
use reqwest::{redirect, Client, Method, Url};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Manager, State};

const AI_VAULT_FILE: &str = "ai_vault.bin";
const DEFAULT_AI_TIMEOUT_MS: u64 = 105_000;
const APP_VERSION: &str = env!("CARGO_PKG_VERSION");

fn is_loopback_host(host: &str) -> bool {
    let h = host.trim().to_ascii_lowercase();
    h == "localhost" || h == "127.0.0.1" || h == "[::1]" || h == "::1"
}

fn validate_ai_url(raw: &str) -> Result<(Url, bool), String> {
    let parsed = Url::parse(raw.trim()).map_err(|e| format!("无效的 AI 接口地址: {}", e))?;
    let host = parsed.host_str().unwrap_or("");
    if host.is_empty() {
        return Err("AI 接口地址缺少主机名".to_string());
    }
    let loopback = is_loopback_host(host);
    let scheme = parsed.scheme();
    if scheme.eq_ignore_ascii_case("https") {
        return Ok((parsed, loopback));
    }
    if scheme.eq_ignore_ascii_case("http") {
        if loopback {
            return Ok((parsed, true));
        }
        return Err("安全限制：非本机回环端点仅允许 HTTPS 协议（明文 HTTP 仅限本机 localhost / 127.0.0.1）".to_string());
    }
    Err("仅允许 HTTPS 或本机回环 HTTP 地址".to_string())
}

fn make_redirect_policy() -> redirect::Policy {
    redirect::Policy::custom(|attempt| {
        if attempt.previous().len() >= 5 {
            return attempt.error("AI 接口重定向次数过多");
        }
        if let Err(msg) = validate_ai_url(attempt.url().as_str()) {
            return attempt.error(msg);
        }
        attempt.follow()
    })
}

pub struct AiRuntime {
    remote_client: Client,
    local_client: Client,
    in_flight: Mutex<HashMap<String, Arc<CancelSlot>>>,
}

impl AiRuntime {
    pub fn new() -> Self {
        let mut remote_builder = Client::builder()
            .redirect(make_redirect_policy())
            .connect_timeout(Duration::from_secs(15));
        if let Some(proxy_url) = detect_proxy_url() {
            if let Ok(proxy) = reqwest::Proxy::all(proxy_url.as_str()) {
                remote_builder = remote_builder.proxy(proxy);
            }
        }
        let remote_client = remote_builder.build().unwrap_or_else(|_| Client::new());

        let local_client = Client::builder()
            .redirect(make_redirect_policy())
            .connect_timeout(Duration::from_secs(5))
            .no_proxy()
            .build()
            .unwrap_or_else(|_| Client::new());

        Self {
            remote_client,
            local_client,
            in_flight: Mutex::new(HashMap::new()),
        }
    }

    fn client_for(&self, is_loopback: bool) -> &Client {
        if is_loopback {
            &self.local_client
        } else {
            &self.remote_client
        }
    }

    fn register_req(&self, req_id: &str) -> Arc<CancelSlot> {
        let slot = Arc::new(CancelSlot::new(false));
        if !req_id.is_empty() {
            let mut map = self.in_flight.lock().unwrap_or_else(|e| e.into_inner());
            if let Some(prev) = map.insert(req_id.to_string(), Arc::clone(&slot)) {
                prev.trigger();
            }
        }
        slot
    }

    fn unregister_req(&self, req_id: &str) {
        if req_id.is_empty() {
            return;
        }
        let mut map = self.in_flight.lock().unwrap_or_else(|e| e.into_inner());
        map.remove(req_id);
    }

    fn cancel_req(&self, req_id: &str) -> bool {
        let clean = req_id.trim();
        if clean.is_empty() {
            return false;
        }
        let found = {
            let map = self.in_flight.lock().unwrap_or_else(|e| e.into_inner());
            map.get(clean).cloned()
        };
        if let Some(slot) = found {
            slot.trigger();
            true
        } else {
            false
        }
    }
}

struct AiReqGuard<'a> {
    rt: &'a AiRuntime,
    req_id: String,
}

impl<'a> Drop for AiReqGuard<'a> {
    fn drop(&mut self) {
        self.rt.unregister_req(&self.req_id);
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AiHttpRequest {
    pub req_id: Option<String>,
    pub method: Option<String>,
    pub url: String,
    pub headers: Option<HashMap<String, String>>,
    pub body: Option<String>,
    pub timeout_ms: Option<u64>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AiHttpResponse {
    pub ok: bool,
    pub status: u16,
    pub content_type: String,
    pub body: String,
    pub elapsed_ms: u64,
    pub error: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct AiStreamEvent {
    req_id: String,
    #[serde(rename = "type")]
    event_type: String,
    data: String,
    status: u16,
    message: String,
}

fn build_headers(raw_headers: &Option<HashMap<String, String>>, is_stream: bool) -> HeaderMap {
    let mut map = HeaderMap::new();
    let ua = format!("Serenty-Windows/{}", APP_VERSION);
    if let Ok(v) = HeaderValue::from_str(&ua) {
        map.insert(USER_AGENT, v);
    }
    map.insert(CACHE_CONTROL, HeaderValue::from_static("no-cache"));
    if is_stream {
        map.insert(ACCEPT, HeaderValue::from_static("text/event-stream, application/json"));
    } else {
        map.insert(ACCEPT, HeaderValue::from_static("application/json"));
    }
    if let Some(hdrs) = raw_headers {
        for (k, v) in hdrs {
            let kn = k.trim();
            if kn.is_empty() {
                continue;
            }
            if kn.eq_ignore_ascii_case("host") || kn.eq_ignore_ascii_case("content-length") {
                continue;
            }
            if let (Ok(name), Ok(val)) = (
                HeaderName::from_bytes(kn.as_bytes()),
                HeaderValue::from_str(v.trim()),
            ) {
                map.insert(name, val);
            }
        }
    }
    if !map.contains_key(CONTENT_TYPE) {
        map.insert(CONTENT_TYPE, HeaderValue::from_static("application/json"));
    }
    map
}

fn emit_stream_event(app: &AppHandle, evt: &AiStreamEvent) {
    if let Some(win) = app.get_webview_window("main") {
        if let Ok(json) = serde_json::to_string(evt) {
            let safe_json = json
                .replace('\u{2028}', "\\u2028")
                .replace('\u{2029}', "\\u2029");
            let js = format!(
                "window.__SERENTY_AI_STREAM__ && window.__SERENTY_AI_STREAM__({});",
                safe_json
            );
            let _ = win.eval(&js);
        }
    }
}

fn parse_sse_line(line: &str) -> Option<&str> {
    let trimmed = line.trim_end_matches('\r');
    if trimmed.is_empty() || trimmed.starts_with(':') {
        return None;
    }
    if let Some(rest) = trimmed.strip_prefix("data:") {
        Some(rest.trim_start())
    } else {
        None
    }
}

#[tauri::command]
pub fn ai_vault_get(app: AppHandle) -> Result<Option<String>, String> {
    let path = cfg_file(&app, AI_VAULT_FILE)?;
    if !path.exists() {
        return Ok(None);
    }
    let cipher = fs::read(&path).map_err(|e| format!("读取 AI 凭证失败: {}", e))?;
    let plain = dpapi::unprotect(&cipher)?;
    let txt = String::from_utf8(plain).map_err(|e| format!("AI 凭证编码无效: {}", e))?;
    Ok(Some(txt))
}

#[tauri::command]
pub fn ai_vault_set(app: AppHandle, payload: String) -> Result<(), String> {
    let path = cfg_file(&app, AI_VAULT_FILE)?;
    let cipher = dpapi::protect(payload.as_bytes())?;
    atomic_write_bytes(&path, &cipher)
}

#[tauri::command]
pub fn ai_vault_clear(app: AppHandle) -> Result<(), String> {
    let path = cfg_file(&app, AI_VAULT_FILE)?;
    if path.exists() {
        fs::remove_file(&path).map_err(|e| format!("清除 AI 凭证失败: {}", e))?;
    }
    Ok(())
}

#[tauri::command]
pub async fn ai_http_request(
    state: State<'_, AiRuntime>,
    req: AiHttpRequest,
) -> Result<AiHttpResponse, String> {
    let started = Instant::now();
    let (url, is_loopback) = validate_ai_url(&req.url)?;
    let req_id_str = req.req_id.unwrap_or_default();
    let slot = state.register_req(&req_id_str);
    let _guard = AiReqGuard {
        rt: &state,
        req_id: req_id_str,
    };

    let method = match req.method.as_deref().unwrap_or("POST").to_ascii_uppercase().as_str() {
        "GET" => Method::GET,
        "DELETE" => Method::DELETE,
        "PUT" => Method::PUT,
        _ => Method::POST,
    };
    let timeout_ms = req.timeout_ms.unwrap_or(DEFAULT_AI_TIMEOUT_MS).clamp(5_000, 180_000);
    let headers = build_headers(&req.headers, false);

    let mut builder = state
        .client_for(is_loopback)
        .request(method.clone(), url)
        .headers(headers)
        .timeout(Duration::from_millis(timeout_ms));

    if method != Method::GET {
        if let Some(body) = req.body {
            builder = builder.body(body);
        }
    }

    let Some(send_res) = await_cancellable(builder.send(), &slot).await else {
        return Ok(AiHttpResponse {
            ok: false,
            status: 0,
            content_type: String::new(),
            body: String::new(),
            elapsed_ms: started.elapsed().as_millis() as u64,
            error: Some("请求已取消".to_string()),
        });
    };

    let resp = match send_res {
        Ok(r) => r,
        Err(e) => {
            return Ok(AiHttpResponse {
                ok: false,
                status: 0,
                content_type: String::new(),
                body: String::new(),
                elapsed_ms: started.elapsed().as_millis() as u64,
                error: Some(format!("AI 网络请求失败: {}", describe_reqwest_error(&e))),
            });
        }
    };

    let status = resp.status().as_u16();
    let content_type = resp
        .headers()
        .get(CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("")
        .to_string();

    let Some(text_res) = await_cancellable(resp.text(), &slot).await else {
        return Ok(AiHttpResponse {
            ok: false,
            status: 0,
            content_type,
            body: String::new(),
            elapsed_ms: started.elapsed().as_millis() as u64,
            error: Some("请求已取消".to_string()),
        });
    };

    let body = match text_res {
        Ok(t) => t,
        Err(e) => {
            return Ok(AiHttpResponse {
                ok: false,
                status,
                content_type,
                body: String::new(),
                elapsed_ms: started.elapsed().as_millis() as u64,
                error: Some(format!("读取 AI 响应失败: {}", e)),
            });
        }
    };

    Ok(AiHttpResponse {
        ok: (200..300).contains(&status),
        status,
        content_type,
        body,
        elapsed_ms: started.elapsed().as_millis() as u64,
        error: None,
    })
}

#[tauri::command]
pub async fn ai_stream_start(
    app: AppHandle,
    state: State<'_, AiRuntime>,
    req: AiHttpRequest,
) -> Result<bool, String> {
    let req_id_str = req.req_id.unwrap_or_default().trim().to_string();
    if req_id_str.is_empty() {
        return Err("流式请求缺少 reqId".to_string());
    }
    let (url, is_loopback) = match validate_ai_url(&req.url) {
        Ok(pair) => pair,
        Err(msg) => {
            emit_stream_event(
                &app,
                &AiStreamEvent {
                    req_id: req_id_str,
                    event_type: "error".to_string(),
                    data: String::new(),
                    status: 0,
                    message: msg.clone(),
                },
            );
            return Err(msg);
        }
    };

    let slot = state.register_req(&req_id_str);
    let _guard = AiReqGuard {
        rt: &state,
        req_id: req_id_str.clone(),
    };

    let timeout_ms = req.timeout_ms.unwrap_or(DEFAULT_AI_TIMEOUT_MS).clamp(5_000, 180_000);
    let headers = build_headers(&req.headers, true);
    let mut builder = state
        .client_for(is_loopback)
        .post(url)
        .headers(headers)
        .timeout(Duration::from_millis(timeout_ms));
    if let Some(body) = req.body {
        builder = builder.body(body);
    }

    let Some(send_res) = await_cancellable(builder.send(), &slot).await else {
        emit_stream_event(
            &app,
            &AiStreamEvent {
                req_id: req_id_str,
                event_type: "cancelled".to_string(),
                data: String::new(),
                status: 0,
                message: "已停止生成".to_string(),
            },
        );
        return Ok(false);
    };

    let mut resp = match send_res {
        Ok(r) => r,
        Err(e) => {
            let msg = format!("连接 AI 服务失败: {}", describe_reqwest_error(&e));
            emit_stream_event(
                &app,
                &AiStreamEvent {
                    req_id: req_id_str,
                    event_type: "error".to_string(),
                    data: String::new(),
                    status: 0,
                    message: msg,
                },
            );
            return Ok(false);
        }
    };

    let status = resp.status().as_u16();
    let content_type = resp
        .headers()
        .get(CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("")
        .to_ascii_lowercase();

    if !(200..300).contains(&status) {
        let err_body = await_cancellable(resp.text(), &slot)
            .await
            .and_then(|r| r.ok())
            .unwrap_or_default();
        let preview = err_body.chars().take(260).collect::<String>();
        emit_stream_event(
            &app,
            &AiStreamEvent {
                req_id: req_id_str,
                event_type: "error".to_string(),
                data: preview.clone(),
                status,
                message: format!("AI 服务返回 HTTP {}", status),
            },
        );
        return Ok(false);
    }

    let is_sse = content_type.contains("text/event-stream");
    if !is_sse {
        let Some(text_res) = await_cancellable(resp.text(), &slot).await else {
            emit_stream_event(
                &app,
                &AiStreamEvent {
                    req_id: req_id_str,
                    event_type: "cancelled".to_string(),
                    data: String::new(),
                    status,
                    message: "已停止生成".to_string(),
                },
            );
            return Ok(false);
        };
        match text_res {
            Ok(body) => {
                emit_stream_event(
                    &app,
                    &AiStreamEvent {
                        req_id: req_id_str.clone(),
                        event_type: "raw".to_string(),
                        data: body,
                        status,
                        message: String::new(),
                    },
                );
                emit_stream_event(
                    &app,
                    &AiStreamEvent {
                        req_id: req_id_str,
                        event_type: "done".to_string(),
                        data: String::new(),
                        status,
                        message: String::new(),
                    },
                );
                return Ok(true);
            }
            Err(e) => {
                emit_stream_event(
                    &app,
                    &AiStreamEvent {
                        req_id: req_id_str,
                        event_type: "error".to_string(),
                        data: String::new(),
                        status,
                        message: format!("读取响应中断: {}", e),
                    },
                );
                return Ok(false);
            }
        }
    }

    // Read raw bytes and split strictly on '\n' before UTF-8 decoding to prevent split multibyte chars
    let mut byte_buf: Vec<u8> = Vec::with_capacity(4096);
    let mut saw_done = false;
    loop {
        if slot.is_cancelled() {
            emit_stream_event(
                &app,
                &AiStreamEvent {
                    req_id: req_id_str,
                    event_type: "cancelled".to_string(),
                    data: String::new(),
                    status,
                    message: "已停止生成".to_string(),
                },
            );
            return Ok(false);
        }
        let Some(chunk_res) = await_cancellable(resp.chunk(), &slot).await else {
            emit_stream_event(
                &app,
                &AiStreamEvent {
                    req_id: req_id_str,
                    event_type: "cancelled".to_string(),
                    data: String::new(),
                    status,
                    message: "已停止生成".to_string(),
                },
            );
            return Ok(false);
        };
        let chunk = match chunk_res {
            Ok(Some(c)) => c,
            Ok(None) => break,
            Err(e) => {
                emit_stream_event(
                    &app,
                    &AiStreamEvent {
                        req_id: req_id_str,
                        event_type: "error".to_string(),
                        data: String::new(),
                        status,
                        message: format!("流式接收中断: {}", e),
                    },
                );
                return Ok(false);
            }
        };
        byte_buf.extend_from_slice(&chunk);
        while let Some(pos) = byte_buf.iter().position(|&b| b == b'\n') {
            let line_bytes: Vec<u8> = byte_buf.drain(..=pos).collect();
            let line = String::from_utf8_lossy(&line_bytes[..line_bytes.len() - 1]);
            if let Some(payload) = parse_sse_line(&line) {
                if payload == "[DONE]" {
                    saw_done = true;
                    break;
                }
                emit_stream_event(
                    &app,
                    &AiStreamEvent {
                        req_id: req_id_str.clone(),
                        event_type: "sse".to_string(),
                        data: payload.to_string(),
                        status,
                        message: String::new(),
                    },
                );
            }
        }
        if saw_done {
            break;
        }
    }

    if !saw_done && !byte_buf.is_empty() {
        let tail = String::from_utf8_lossy(&byte_buf);
        if let Some(payload) = parse_sse_line(&tail) {
            if payload != "[DONE]" {
                emit_stream_event(
                    &app,
                    &AiStreamEvent {
                        req_id: req_id_str.clone(),
                        event_type: "sse".to_string(),
                        data: payload.to_string(),
                        status,
                        message: String::new(),
                    },
                );
            }
        }
    }

    emit_stream_event(
        &app,
        &AiStreamEvent {
            req_id: req_id_str,
            event_type: "done".to_string(),
            data: String::new(),
            status,
            message: String::new(),
        },
    );
    Ok(true)
}

#[tauri::command]
pub fn ai_stream_cancel(state: State<'_, AiRuntime>, req_id: String) -> bool {
    state.cancel_req(&req_id)
}
