#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::Mutex;
use tauri::{AppHandle, Manager, State};
use tauri_plugin_dialog::DialogExt;

#[cfg(windows)]
use std::os::windows::process::CommandExt;

const CREATE_NO_WINDOW: u32 = 0x08000000;

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct AppSettings {
    fullscreen_by_default: bool,
    ask_continue_reading: bool,
    esc_closes_app: bool,
    theme: String,
    #[serde(default = "default_view_mode")]
    view_mode: String,
    #[serde(default = "default_fit_mode")]
    fit_mode: String,
    #[serde(default = "default_true")]
    cover_offset: bool,
    #[serde(default)]
    manga_mode: bool,
}

fn default_view_mode() -> String { "single".to_string() }
fn default_fit_mode() -> String { "best".to_string() }
fn default_true() -> bool { true }

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            fullscreen_by_default: true,
            ask_continue_reading: true,
            esc_closes_app: true,
            theme: "dark".to_string(),
            view_mode: "single".to_string(),
            fit_mode: "best".to_string(),
            cover_offset: true,
            manga_mode: false,
        }
    }
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct RecentItem {
    file_path: String,
    title: String,
    page_count: usize,
    last_opened: u128,
}

#[derive(Serialize, Deserialize, Default)]
struct HistoryData {
    recent: Vec<RecentItem>,
    progress: HashMap<String, usize>,
    settings: Option<AppSettings>,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct AdjacentInfo {
    prev: Option<String>,
    next: Option<String>,
    index: usize,
    total: usize,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct LoadComicResult {
    success: bool,
    title: Option<String>,
    file_path: Option<String>,
    is_folder: bool,
    page_count: usize,
    adjacent: Option<AdjacentInfo>,
    last_progress: usize,
    error: Option<String>,
}

struct AppState {
    pages: Mutex<Vec<PathBuf>>,
    current_path: Mutex<Option<String>>,
    initial_file: Mutex<Option<String>>,
    history: Mutex<HistoryData>,
    history_path: PathBuf,
    cache_dir: PathBuf,
}

fn is_image(path: &Path) -> bool {
    let Some(ext) = path.extension().and_then(|e| e.to_str()) else {
        return false;
    };
    matches!(
        ext.to_lowercase().as_str(),
        "jpg" | "jpeg" | "png" | "webp" | "gif" | "bmp" | "avif" | "jfif"
    )
}

fn is_comic_archive(path: &Path) -> bool {
    let Some(ext) = path.extension().and_then(|e| e.to_str()) else {
        return false;
    };
    matches!(
        ext.to_lowercase().as_str(),
        "cbr" | "cbz" | "cb7" | "cbt" | "rar" | "zip" | "7z"
    )
}

fn scan_images(dir: &Path) -> Vec<PathBuf> {
    let mut results = Vec::new();
    fn walk(cur: &Path, out: &mut Vec<PathBuf>) {
        if let Ok(entries) = fs::read_dir(cur) {
            for entry in entries.flatten() {
                let p = entry.path();
                if p.is_dir() {
                    walk(&p, out);
                } else if p.is_file() {
                    if let Some(name) = p.file_name().and_then(|n| n.to_str()) {
                        if !name.starts_with('.') && !name.starts_with("._") && is_image(&p) {
                            out.push(p);
                        }
                    }
                }
            }
        }
    }
    walk(dir, &mut results);
    results.sort_by(|a, b| {
        let an = a.file_name().and_then(|n| n.to_str()).unwrap_or("");
        let bn = b.file_name().and_then(|n| n.to_str()).unwrap_or("");
        natord::compare_ignore_case(an, bn)
    });
    results
}

fn find_unrar() -> Option<PathBuf> {
    for c in [
        r"C:\Program Files\WinRAR\UnRAR.exe",
        r"C:\Program Files (x86)\WinRAR\UnRAR.exe",
        r"C:\Program Files\WinRAR\Rar.exe",
    ] {
        let p = PathBuf::from(c);
        if p.exists() {
            return Some(p);
        }
    }
    None
}

fn try_unrar(file: &Path, target_dir: &Path) -> bool {
    let Some(unrar) = find_unrar() else {
        return false;
    };
    let mut out_arg = target_dir.to_string_lossy().to_string();
    if !out_arg.ends_with('\\') {
        out_arg.push('\\');
    }
    let mut cmd = Command::new(unrar);
    cmd.args(["e", "-y", "-inul"]).arg(file).arg(out_arg);
    #[cfg(windows)]
    cmd.creation_flags(CREATE_NO_WINDOW);
    cmd.status().map(|s| s.success()).unwrap_or(false) && !scan_images(target_dir).is_empty()
}

fn try_tar(file: &Path, target_dir: &Path) -> bool {
    let mut cmd = Command::new("tar.exe");
    cmd.arg("-xf").arg(file).arg("-C").arg(target_dir);
    #[cfg(windows)]
    cmd.creation_flags(CREATE_NO_WINDOW);
    cmd.status().map(|s| s.success()).unwrap_or(false) && !scan_images(target_dir).is_empty()
}

fn try_zip_crate(file: &Path, target_dir: &Path) -> bool {
    let Ok(f) = fs::File::open(file) else {
        return false;
    };
    let Ok(mut archive) = zip::ZipArchive::new(f) else {
        return false;
    };
    for i in 0..archive.len() {
        if let Ok(mut entry) = archive.by_index(i) {
            if entry.is_dir() {
                continue;
            }
            if let Some(name) = Path::new(entry.name()).file_name() {
                let out_path = target_dir.join(name);
                if is_image(&out_path) {
                    if let Ok(mut out_file) = fs::File::create(&out_path) {
                        let _ = std::io::copy(&mut entry, &mut out_file);
                    }
                }
            }
        }
    }
    !scan_images(target_dir).is_empty()
}

fn get_adjacent_comics(file_path: &Path) -> AdjacentInfo {
    let Some(parent) = file_path.parent() else {
        return AdjacentInfo { prev: None, next: None, index: 1, total: 1 };
    };
    let current_name = file_path.file_name().and_then(|n| n.to_str()).unwrap_or("");
    let mut files: Vec<String> = fs::read_dir(parent)
        .ok()
        .into_iter()
        .flatten()
        .flatten()
        .filter_map(|e| {
            let p = e.path();
            if p.is_file() && is_comic_archive(&p) {
                p.file_name().and_then(|n| n.to_str()).map(|s| s.to_string())
            } else {
                None
            }
        })
        .collect();
    files.sort_by(|a, b| natord::compare_ignore_case(a, b));
    let idx = files.iter().position(|f| f == current_name);
    let prev = idx.and_then(|i| if i > 0 { Some(parent.join(&files[i - 1]).to_string_lossy().to_string()) } else { None });
    let next = idx.and_then(|i| if i + 1 < files.len() { Some(parent.join(&files[i + 1]).to_string_lossy().to_string()) } else { None });
    AdjacentInfo {
        prev,
        next,
        index: idx.map(|i| i + 1).unwrap_or(1),
        total: files.len().max(1),
    }
}

fn save_history_file(path: &Path, data: &HistoryData) {
    if let Some(parent) = path.parent() {
        let _ = fs::create_dir_all(parent);
    }
    if let Ok(json) = serde_json::to_string_pretty(data) {
        let _ = fs::write(path, json);
    }
}

fn load_comic_impl(file_path: &str, state: &State<AppState>) -> LoadComicResult {
    let p = PathBuf::from(file_path);
    if !p.exists() {
        return LoadComicResult {
            success: false, title: None, file_path: None, is_folder: false,
            page_count: 0, adjacent: None, last_progress: 0,
            error: Some(format!("File does not exist: {}", file_path)),
        };
    }

    let is_folder = p.is_dir();
    let pages = if is_folder {
        scan_images(&p)
    } else {
        let meta = fs::metadata(&p).ok();
        let mtime = meta.and_then(|m| m.modified().ok())
            .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
            .map(|d| d.as_millis())
            .unwrap_or(0);
        let digest = md5::compute(format!("{}_{}", file_path, mtime));
        let target_dir = state.cache_dir.join(format!("{:x}", digest));

        let cached = if target_dir.exists() { scan_images(&target_dir) } else { vec![] };
        if !cached.is_empty() {
            cached
        } else {
            let _ = fs::create_dir_all(&target_dir);
            let ext = p.extension().and_then(|e| e.to_str()).unwrap_or("").to_lowercase();
            let ok = if ext == "cbr" || ext == "rar" {
                try_unrar(&p, &target_dir) || try_tar(&p, &target_dir) || try_zip_crate(&p, &target_dir)
            } else if ext == "cbz" || ext == "zip" {
                try_tar(&p, &target_dir) || try_zip_crate(&p, &target_dir) || try_unrar(&p, &target_dir)
            } else {
                try_tar(&p, &target_dir) || try_unrar(&p, &target_dir) || try_zip_crate(&p, &target_dir)
            };
            if !ok {
                return LoadComicResult {
                    success: false, title: None, file_path: None, is_folder: false,
                    page_count: 0, adjacent: None, last_progress: 0,
                    error: Some("Could not extract any images from archive.".to_string()),
                };
            }
            scan_images(&target_dir)
        }
    };

    if pages.is_empty() {
        return LoadComicResult {
            success: false, title: None, file_path: None, is_folder,
            page_count: 0, adjacent: None, last_progress: 0,
            error: Some("No supported image files found.".to_string()),
        };
    }

    let title = p.file_stem().and_then(|s| s.to_str()).unwrap_or("Comic").to_string();
    let page_count = pages.len();
    let adjacent = get_adjacent_comics(&p);

    *state.pages.lock().unwrap() = pages;
    *state.current_path.lock().unwrap() = Some(file_path.to_string());

    let mut hist = state.history.lock().unwrap();
    let last_progress = *hist.progress.get(file_path).unwrap_or(&0);
    hist.recent.retain(|r| r.file_path != file_path);
    let now = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis()).unwrap_or(0);
    hist.recent.insert(0, RecentItem {
        file_path: file_path.to_string(),
        title: title.clone(),
        page_count,
        last_opened: now,
    });
    hist.recent.truncate(20);
    save_history_file(&state.history_path, &hist);

    LoadComicResult {
        success: true,
        title: Some(title),
        file_path: Some(file_path.to_string()),
        is_folder,
        page_count,
        adjacent: Some(adjacent),
        last_progress,
        error: None,
    }
}

#[tauri::command]
fn get_initial_file(state: State<AppState>) -> Option<String> {
    state.initial_file.lock().unwrap().take()
}

#[tauri::command]
async fn open_file_dialog(app: AppHandle) -> Option<String> {
    app.dialog()
        .file()
        .add_filter("Comic Book Archives", &["cbr", "cbz", "cb7", "cbt", "rar", "zip", "7z"])
        .blocking_pick_file()
        .map(|p| p.to_string())
}

#[tauri::command]
async fn open_folder_dialog(app: AppHandle) -> Option<String> {
    app.dialog()
        .file()
        .blocking_pick_folder()
        .map(|p| p.to_string())
}

#[tauri::command]
fn load_comic(file_path: String, state: State<AppState>) -> LoadComicResult {
    load_comic_impl(&file_path, &state)
}

#[tauri::command]
fn load_adjacent_comic(direction: String, state: State<AppState>) -> Option<LoadComicResult> {
    let cur = state.current_path.lock().unwrap().clone()?;
    let adj = get_adjacent_comics(Path::new(&cur));
    let target = if direction == "next" { adj.next } else { adj.prev }?;
    Some(load_comic_impl(&target, &state))
}

#[tauri::command]
fn save_progress(file_path: String, page_index: usize, state: State<AppState>) {
    let mut hist = state.history.lock().unwrap();
    hist.progress.insert(file_path, page_index);
    save_history_file(&state.history_path, &hist);
}

#[tauri::command]
fn get_progress(file_path: String, state: State<AppState>) -> usize {
    *state.history.lock().unwrap().progress.get(&file_path).unwrap_or(&0)
}

#[tauri::command]
fn get_recent_list(state: State<AppState>) -> Vec<RecentItem> {
    state.history.lock().unwrap().recent.clone()
}

#[tauri::command]
fn get_settings(state: State<AppState>) -> AppSettings {
    state.history.lock().unwrap().settings.clone().unwrap_or_default()
}

#[tauri::command]
fn save_settings(partial: serde_json::Value, state: State<AppState>) -> AppSettings {
    let mut hist = state.history.lock().unwrap();
    let mut cur = hist.settings.clone().unwrap_or_default();
    if let Some(v) = partial.get("fullscreenByDefault").and_then(|b| b.as_bool()) {
        cur.fullscreen_by_default = v;
    }
    if let Some(v) = partial.get("askContinueReading").and_then(|b| b.as_bool()) {
        cur.ask_continue_reading = v;
    }
    if let Some(v) = partial.get("escClosesApp").and_then(|b| b.as_bool()) {
        cur.esc_closes_app = v;
    }
    if let Some(v) = partial.get("theme").and_then(|s| s.as_str()) {
        cur.theme = v.to_string();
    }
    if let Some(v) = partial.get("viewMode").and_then(|s| s.as_str()) {
        cur.view_mode = v.to_string();
    }
    if let Some(v) = partial.get("fitMode").and_then(|s| s.as_str()) {
        cur.fit_mode = v.to_string();
    }
    if let Some(v) = partial.get("coverOffset").and_then(|b| b.as_bool()) {
        cur.cover_offset = v;
    }
    if let Some(v) = partial.get("mangaMode").and_then(|b| b.as_bool()) {
        cur.manga_mode = v;
    }
    hist.settings = Some(cur.clone());
    save_history_file(&state.history_path, &hist);
    cur
}

fn main() {
    let initial_arg = std::env::args().skip(1).find(|a| !a.starts_with('-') && Path::new(a).exists());

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(move |app| {
            let app_data = app.path().app_data_dir().unwrap_or_else(|_| std::env::temp_dir().join("kapow"));
            let history_path = app_data.join("kapow_history.json");
            let cache_dir = app_data.join("cache");
            let _ = fs::create_dir_all(&cache_dir);

            let history: HistoryData = fs::read_to_string(&history_path)
                .ok()
                .and_then(|s| serde_json::from_str(&s).ok())
                .unwrap_or_default();

            let fullscreen = history.settings.as_ref().map(|s| s.fullscreen_by_default).unwrap_or(true);
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.set_fullscreen(fullscreen);
            }

            app.manage(AppState {
                pages: Mutex::new(Vec::new()),
                current_path: Mutex::new(None),
                initial_file: Mutex::new(initial_arg.clone()),
                history: Mutex::new(history),
                history_path,
                cache_dir,
            });
            Ok(())
        })
        .register_uri_scheme_protocol("comic-page", |ctx, request| {
            let state = ctx.app_handle().state::<AppState>();
            let uri = request.uri().path().trim_start_matches('/');
            let idx_str = uri.split('/').next().unwrap_or("");
            let Ok(idx) = idx_str.parse::<usize>() else {
                return tauri::http::Response::builder().status(404).body(Vec::new()).unwrap();
            };
            let page_path = state.pages.lock().unwrap().get(idx).cloned();
            let Some(p) = page_path else {
                return tauri::http::Response::builder().status(404).body(Vec::new()).unwrap();
            };
            match fs::read(&p) {
                Ok(bytes) => {
                    let mime = match p.extension().and_then(|e| e.to_str()).unwrap_or("").to_lowercase().as_str() {
                        "png" => "image/png",
                        "webp" => "image/webp",
                        "avif" => "image/avif",
                        "gif" => "image/gif",
                        "bmp" => "image/bmp",
                        _ => "image/jpeg",
                    };
                    tauri::http::Response::builder()
                        .status(200)
                        .header("Content-Type", mime)
                        .header("Access-Control-Allow-Origin", "*")
                        .header("Cache-Control", "no-store")
                        .body(bytes)
                        .unwrap()
                }
                Err(_) => tauri::http::Response::builder().status(404).body(Vec::new()).unwrap(),
            }
        })
        .invoke_handler(tauri::generate_handler![
            get_initial_file,
            open_file_dialog,
            open_folder_dialog,
            load_comic,
            load_adjacent_comic,
            save_progress,
            get_progress,
            get_recent_list,
            get_settings,
            save_settings
        ])
        .run(tauri::generate_context!())
        .expect("error while running Kapow");
}
