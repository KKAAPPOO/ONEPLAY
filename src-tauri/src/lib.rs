
use serde::Serialize;
use std::{fs, path::{Path, PathBuf}, process::Command};

#[derive(Serialize, Clone)]
struct LauncherInfo {
    id: String,
    installed: bool,
    method: String,
    detail: String,
}
#[derive(Serialize, Clone)]
struct GameInfo {
    id: String,
    name: String,
    desktop_id: String,
    exec: String,
    icon: String,
    source: String,
}

#[tauri::command]
fn discover_launchers() -> Vec<LauncherInfo> {
    let defs = [
        ("steam", "Steam"), ("epic", "Epic Games Launcher"), ("ubisoft", "Ubisoft Connect"),
        ("ea", "EA app"), ("battle-net", "Battle.net"), ("gog", "GOG GALAXY"),
        ("rockstar", "Rockstar Games Launcher"), ("amazon", "Amazon Games"), ("itch", "itch.io"),
        ("riot", "Riot Client"), ("xbox", "Xbox app / PC Game Pass"), ("playnite", "Playnite"),
        ("heroic", "Heroic Games Launcher"), ("lutris", "Lutris"),
    ];
    defs.iter().map(|(id, name)| {
        let found = launcher_installed(id);
        LauncherInfo {
            id: id.to_string(),
            installed: found,
            method: if found { "Rilevamento sistema".into() } else { "Non rilevato".into() },
            detail: if found { format!("{name} sembra installato") } else { format!("{name} non trovato su questo sistema") },
        }
    }).collect()
}


#[cfg(target_os = "linux")]
fn launcher_installed(id: &str) -> bool {
    match id {
        "steam" => command_exists("steam") || desktop_exists("steam") || flatpak_installed("com.valvesoftware.Steam"),
        "heroic" => command_exists("heroic") || desktop_exists("com.heroicgameslauncher.hgl") || flatpak_installed("com.heroicgameslauncher.hgl"),
        "lutris" => command_exists("lutris") || desktop_exists("net.lutris.Lutris") || flatpak_installed("net.lutris.Lutris"),
        "itch" => command_exists("itch") || desktop_exists("itch"),
        "ubisoft" => uri_handler_exists("uplay"),
        "gog" => uri_handler_exists("goggalaxy"),
        _ => false,
    }
}
#[cfg(not(target_os = "linux"))]
fn launcher_installed(_id: &str) -> bool { false }

#[cfg(target_os = "linux")]
fn flatpak_installed(app_id: &str) -> bool {
    Command::new("flatpak").args(["info", app_id]).output().map(|o| o.status.success()).unwrap_or(false)
}
#[cfg(not(target_os = "linux"))]
fn flatpak_installed(_app_id: &str) -> bool { false }

#[cfg(target_os = "linux")]
fn uri_handler_exists(scheme: &str) -> bool {
    Command::new("xdg-mime").args(["query", "default", &format!("x-scheme-handler/{scheme}")])
        .output().map(|o| o.status.success() && !o.stdout.is_empty()).unwrap_or(false)
}
#[cfg(not(target_os = "linux"))]
fn uri_handler_exists(_scheme: &str) -> bool { false }

#[cfg(target_os = "linux")]
fn command_exists(command: &str) -> bool {
    if command.contains('.') { return false; }
    Command::new("sh").arg("-lc").arg(format!("command -v {} >/dev/null 2>&1", shell_quote(command)))
        .status().map(|s| s.success()).unwrap_or(false)
}
#[cfg(not(target_os = "linux"))]
fn command_exists(_command: &str) -> bool { false }

#[cfg(target_os = "linux")]
fn desktop_exists(id: &str) -> bool {
    let home = std::env::var("HOME").unwrap_or_default();
    let roots = ["/usr/share/applications".to_string(), "/usr/local/share/applications".to_string(), format!("{home}/.local/share/applications")];
    roots.iter().any(|r| Path::new(r).join(format!("{id}.desktop")).exists())
}
#[cfg(not(target_os = "linux"))]
fn desktop_exists(_id: &str) -> bool { false }

fn shell_quote(s: &str) -> String { format!("'{}'", s.replace('\'', "'\\''")) }

#[tauri::command]
fn list_games() -> Vec<GameInfo> {
    #[cfg(target_os = "linux")]
    { return scan_linux_games(); }
    #[allow(unreachable_code)]
    Vec::new()
}

#[cfg(target_os = "linux")]
fn scan_linux_games() -> Vec<GameInfo> {
    let home = std::env::var("HOME").unwrap_or_default();
    let roots = [PathBuf::from("/usr/share/applications"), PathBuf::from("/usr/local/share/applications"),
        PathBuf::from(format!("{home}/.local/share/applications"))];
    let mut games = Vec::new();
    for root in roots {
        let entries = match fs::read_dir(&root) { Ok(v) => v, Err(_) => continue };
        for entry in entries.flatten() {
            let path = entry.path();
            if path.extension().and_then(|x| x.to_str()) != Some("desktop") { continue; }
            let raw = match fs::read_to_string(&path) { Ok(v) => v, Err(_) => continue };
            let mut in_main = false;
            let mut name = String::new(); let mut exec = String::new(); let mut icon = String::new();
            let mut categories = String::new(); let mut hidden = false;
            for line in raw.lines() {
                if line.starts_with('[') { in_main = line == "[Desktop Entry]"; continue; }
                if !in_main { continue; }
                if let Some(v)=line.strip_prefix("Name=") { if name.is_empty() { name=v.to_string(); } }
                if let Some(v)=line.strip_prefix("Exec=") { exec=v.to_string(); }
                if let Some(v)=line.strip_prefix("Icon=") { icon=v.to_string(); }
                if let Some(v)=line.strip_prefix("Categories=") { categories=v.to_string(); }
                if line == "NoDisplay=true" || line == "Hidden=true" { hidden=true; }
            }
            if hidden || name.is_empty() || exec.is_empty() { continue; }
            let lower = format!("{categories} {name}").to_lowercase();
            if !lower.contains("game") && !lower.contains("steam") && !lower.contains("lutris") && !lower.contains("heroic") { continue; }
            let desktop_id = path.file_stem().and_then(|x| x.to_str()).unwrap_or("").to_string();
            games.push(GameInfo { id: desktop_id.clone(), name, desktop_id, exec, icon, source: "Applicazioni desktop".into() });
        }
    }
    games.sort_by(|a,b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    games.dedup_by(|a,b| a.id == b.id);
    games
}

#[tauri::command]
fn launch_launcher(id: String) -> Result<String, String> {
    #[cfg(target_os = "linux")]
    {
        let result = match id.as_str() {
            "steam" => if command_exists("steam") { spawn("steam", &[]) } else { spawn("flatpak", &["run","com.valvesoftware.Steam"]) },
            "heroic" => if command_exists("heroic") { spawn("heroic", &[]) } else { spawn("flatpak", &["run","com.heroicgameslauncher.hgl"]) },
            "lutris" => if command_exists("lutris") { spawn("lutris", &[]) } else { spawn("flatpak", &["run","net.lutris.Lutris"]) },
            "itch" => if command_exists("itch") { spawn("itch", &[]) } else if desktop_exists("itch") { spawn("gtk-launch", &["itch"]) } else { Err("itch.io non è stato trovato".into()) },
            "ubisoft" => spawn("xdg-open", &["uplay://"]),
            "gog" => spawn("xdg-open", &["goggalaxy://"]),
            _ => Err("Questo launcher non dispone ancora di un adapter Linux verificato. Puoi installarlo o avviarlo manualmente.".into()),
        };
        return result.map(|_| "Richiesta di avvio inviata".into());
    }
    #[allow(unreachable_code)]
    Err("Avvio automatico non ancora implementato per questo sistema operativo".into())
}

#[cfg(target_os = "linux")]
fn spawn(program: &str, args: &[&str]) -> Result<(), String> {
    Command::new(program).args(args).spawn().map(|_| ()).map_err(|e| format!("Impossibile avviare {program}: {e}"))
}

#[tauri::command]
fn launch_game(desktop_id: String) -> Result<String, String> {
    #[cfg(target_os = "linux")]
    {
        let valid = scan_linux_games().iter().any(|g| g.desktop_id == desktop_id);
        if !valid { return Err("Gioco non presente nella libreria rilevata".into()); }
        return spawn("gtk-launch", &[&desktop_id]).map(|_| "Avvio del gioco richiesto".into());
    }
    #[allow(unreachable_code)]
    Err("Avvio gioco non ancora supportato su questo sistema".into())
}



#[derive(Serialize, Clone)]
struct UnifiedGame {
    id: String,
    name: String,
    source: String,
    installed: bool,
    launch_kind: String,
    cover: String,
    detail: String,
}

#[tauri::command]
fn list_unified_games() -> Vec<UnifiedGame> {
    #[cfg(target_os = "linux")]
    {
        let mut out = Vec::new();
        let home = std::env::var("HOME").unwrap_or_default();
        let mut steam_roots = vec![
            PathBuf::from(format!("{home}/.local/share/Steam")),
            PathBuf::from(format!("{home}/.steam/steam")),
            PathBuf::from(format!("{home}/.var/app/com.valvesoftware.Steam/.local/share/Steam")),
        ];
        steam_roots.dedup();
        let initial_roots = steam_roots.clone();
        for root in initial_roots {
            let folders = root.join("steamapps").join("libraryfolders.vdf");
            if let Ok(raw) = fs::read_to_string(folders) {
                for line in raw.lines() {
                    let t = line.trim();
                    if let Some(rest) = t.strip_prefix("\"path\"") {
                        let library = rest.trim().trim_matches('"').replace("\\\\", "\\");
                        if !library.is_empty() {
                            let candidate = PathBuf::from(library);
                            if !steam_roots.contains(&candidate) { steam_roots.push(candidate); }
                        }
                    }
                }
            }
        }
        for root in steam_roots {
            let apps = root.join("steamapps");
            let entries = match fs::read_dir(&apps) { Ok(v) => v, Err(_) => continue };
            for entry in entries.flatten() {
                let p = entry.path();
                let file = p.file_name().and_then(|x| x.to_str()).unwrap_or("");
                if !file.starts_with("appmanifest_") || !file.ends_with(".acf") { continue; }
                let raw = fs::read_to_string(&p).unwrap_or_default();
                let appid = vdf_value(&raw, "appid");
                let name = vdf_value(&raw, "name");
                if appid.is_empty() || name.is_empty() { continue; }
                if out.iter().any(|g: &UnifiedGame| g.id == format!("steam:{appid}")) { continue; }
                out.push(UnifiedGame {
                    id: format!("steam:{appid}"), name, source: "Steam".into(), installed: true,
                    launch_kind: "steam".into(),
                    cover: format!("https://cdn.cloudflare.steamstatic.com/steam/apps/{appid}/library_600x900.jpg"),
                    detail: "Installato · rilevato nei file locali di Steam".into(),
                });
            }
        }
        // Import account libraries already cached by Heroic (Epic, GOG and Amazon).
        let config_roots = [
            PathBuf::from(format!("{home}/.config/heroic")),
            PathBuf::from(format!("{home}/.var/app/com.heroicgameslauncher.hgl/config/heroic")),
        ];
        for cfg in config_roots {
            for (file, array_key, store, installed_file) in [
                ("legendary_library.json", "library", "Epic Games", "legendaryConfig/installed.json"),
                ("gog_library.json", "games", "GOG", "gog_store/installed.json"),
                ("nile_library.json", "library", "Amazon Games", "nile_config/installed.json"),
            ] {
                let cache = cfg.join("store_cache").join(file);
                let raw = match fs::read_to_string(&cache) { Ok(v) => v, Err(_) => continue };
                let parsed: serde_json::Value = match serde_json::from_str(&raw) { Ok(v) => v, Err(_) => continue };
                let installed_raw = fs::read_to_string(cfg.join(installed_file)).unwrap_or_default();
                let installed_json: serde_json::Value = serde_json::from_str(&installed_raw).unwrap_or(serde_json::Value::Null);
                if let Some(items) = parsed.get(array_key).and_then(|v| v.as_array()) {
                    for item in items {
                        let name = item.get("title").and_then(|v| v.as_str()).or_else(|| item.get("name").and_then(|v| v.as_str())).unwrap_or("").trim();
                        let game_id = item.get("app_name").and_then(|v| v.as_str()).or_else(|| item.get("appName").and_then(|v| v.as_str())).or_else(|| item.get("id").and_then(|v| v.as_str())).unwrap_or("").trim();
                        if name.is_empty() || game_id.is_empty() { continue; }
                        let installed = installed_json.get(game_id).is_some();
                        let id = format!("heroic:{store}:{game_id}");
                        if out.iter().any(|g: &UnifiedGame| g.id == id || g.name.eq_ignore_ascii_case(name)) { continue; }
                        out.push(UnifiedGame {
                            id, name: name.to_string(), source: store.to_string(), installed,
                            launch_kind: format!("heroic:{game_id}"), cover: String::new(),
                            detail: if installed { "Installato · Heroic Games Launcher".into() } else { "Posseduto · disponibile in Heroic".into() },
                        });
                    }
                }
            }
        }
        // Keep desktop entries as a secondary source, avoiding duplicates.
        for g in scan_linux_games() {
            if !out.iter().any(|x| x.name.eq_ignore_ascii_case(&g.name)) {
                out.push(UnifiedGame {
                    id: format!("desktop:{}", g.desktop_id), name: g.name, source: g.source,
                    installed: true, launch_kind: format!("desktop:{}", g.desktop_id),
                    cover: String::new(), detail: "Applicazione gioco rilevata nel menu Linux".into(),
                });
            }
        }
        out.sort_by(|a,b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
        return out;
    }
    #[allow(unreachable_code)]
    Vec::new()
}

#[cfg(target_os = "linux")]
fn vdf_value(raw: &str, key: &str) -> String {
    for line in raw.lines() {
        let t = line.trim();
        if let Some(rest) = t.strip_prefix(&format!("\"{key}\"")) {
            let value = rest.trim().trim_matches('"').trim();
            if !value.is_empty() { return value.to_string(); }
        }
    }
    String::new()
}

#[cfg(target_os = "linux")]
fn launch_steam_args(args: &[&str]) -> Result<(), String> {
    if command_exists("steam") {
        spawn("steam", args)
    } else {
        let mut flatpak_args = vec!["run", "com.valvesoftware.Steam"];
        flatpak_args.extend_from_slice(args);
        spawn("flatpak", &flatpak_args)
    }
}

#[cfg(target_os = "linux")]
fn launch_heroic_uri(uri: &str) -> Result<(), String> {
    if command_exists("heroic") {
        spawn("heroic", &["--no-gui", uri])
    } else if flatpak_installed("com.heroicgameslauncher.hgl") {
        spawn("flatpak", &["run", "com.heroicgameslauncher.hgl", "--no-gui", uri])
    } else {
        // xdg-open can resolve a registered Heroic URI handler for other package formats.
        spawn("xdg-open", &[uri])
    }
}

#[tauri::command]
fn launch_unified_game(id: String) -> Result<String, String> {
    #[cfg(target_os = "linux")]
    {
        if let Some(appid) = id.strip_prefix("steam:") {
            if !appid.chars().all(|c| c.is_ascii_digit()) { return Err("ID Steam non valido".into()); }
            return launch_steam_args(&["-silent", "-applaunch", appid]).map(|_| "Gioco avviato tramite ONEPLAY (Steam in background se necessario)".into());
        }
        if let Some(desktop_id) = id.strip_prefix("desktop:") {
            let valid = scan_linux_games().iter().any(|g| g.desktop_id == desktop_id);
            if !valid { return Err("Gioco non più presente nel menu applicazioni".into()); }
            return spawn("gtk-launch", &[desktop_id]).map(|_| "Avvio del gioco richiesto".into());
        }
        if let Some(rest) = id.strip_prefix("heroic:") {
            let mut parts = rest.splitn(2, ':');
            let store = parts.next().unwrap_or("");
            let game_id = parts.next().unwrap_or("");
            if game_id.is_empty() { return Err("ID Heroic non valido".into()); }
            let runner = match store { "Epic Games" => "legendary", "GOG" => "gog", "Amazon Games" => "nile", _ => return Err("Store Heroic non riconosciuto".into()) };
            let uri = format!("heroic://launch?appName={game_id}&runner={runner}");
            return launch_heroic_uri(&uri).map(|_| "Gioco avviato tramite ONEPLAY (servizio Heroic in background se necessario)".into());
        }
        return Err("Sorgente di avvio non riconosciuta".into());
    }
    #[allow(unreachable_code)]
    Err("Avvio non supportato su questo sistema".into())
}

#[tauri::command]
fn open_game_store(id: String) -> Result<String, String> {
    #[cfg(target_os = "linux")]
    {
        if let Some(appid) = id.strip_prefix("steam:") {
            if !appid.chars().all(|c| c.is_ascii_digit()) { return Err("ID Steam non valido".into()); }
            return launch_steam_args(&["-silent", &format!("steam://install/{appid}")])
                .map(|_| "Installazione richiesta da ONEPLAY; Steam può restare in background".into());
        }
        if id.starts_with("heroic:") {
            return spawn("heroic", &[]).or_else(|_| spawn("flatpak", &["run", "com.heroicgameslauncher.hgl"]))
                .map(|_| "Heroic aperto: seleziona il gioco nella tua libreria per installarlo".into());
        }
    }
    #[allow(unreachable_code)]
    Err("Non è disponibile un collegamento allo store per questo gioco".into())
}

#[tauri::command]
fn get_platform() -> String {
    format!("{} · {}", std::env::consts::OS, std::env::consts::ARCH)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .invoke_handler(tauri::generate_handler![discover_launchers, list_games, launch_launcher, launch_game, list_unified_games, launch_unified_game, open_game_store, get_platform])
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(tauri_plugin_log::Builder::default().level(log::LevelFilter::Info).build())?;
      }
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}
