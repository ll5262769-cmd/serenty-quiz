fn main() {
    let repo = std::env::var("SERENTY_UPDATE_REPO")
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "ll5262769-cmd/serenty-quiz".to_string());
    println!("cargo:rustc-env=SERENTY_UPDATE_REPO={}", repo);
    println!("cargo:rerun-if-env-changed=SERENTY_UPDATE_REPO");
    tauri_build::build()
}
