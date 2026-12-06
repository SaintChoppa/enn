//! Qué video tiene cada canción y su descarga (Sprint 6, T3–T4).
//!
//! `Video/index.json` guarda, por canción (`insights::song_key`), el video
//! elegido (`ok`: id, archivo, sincronizado o de ambiente) o que no tiene
//! (`none`: no se vuelve a buscar en 7 días). Los archivos son
//! `Video/<id>.mp4|webm` y los sirve `video.rs`.
//!
//! La descarga va en segundo plano, una por canción a la vez, con prioridad
//! baja; avisa a la interfaz con `video://dl` (barra de progreso) y
//! `video://ready` (ya se puede pintar). Si el video bajado resulta ser una
//! imagen fija, se borra y se prueba el siguiente candidato (hasta 3).
//!
//! T3: tope de espacio (2 GB de fábrica; se borran primero los que hace más
//! que no se ven), borrado con la canción (un video se va cuando no queda
//! ninguna pista con su clave: FLAC y M4A de la misma canción lo comparten) y
//! limpieza de archivos huérfanos y descargas a medias.
//! T4: si una descarga falla, no se reintenta hasta pasado un rato que crece
//! (1 min, 2, 4… hasta un día); con una conexión de uso medido no se baja
//! nada salvo que se permita.

use std::collections::{HashMap, HashSet};
use std::io::{BufRead, BufReader};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Mutex;

use serde::{Deserialize, Serialize};
use serde_json::json;
use tauri::Emitter;

use crate::video_match::{self, Fit, Song};

/// Un «no tiene video» se vuelve a comprobar pasado este tiempo.
pub const RETRY_NONE_S: u64 = 7 * 24 * 3600;
/// Candidatos que se prueban si van saliendo imágenes fijas.
const MAX_TRIES: usize = 3;
/// Tope de espacio de fábrica (Ajustes → Almacenamiento).
pub const DEFAULT_CAP: u64 = 2 * 1024 * 1024 * 1024;
/// Espera tras un fallo: 1 min, 2, 4… con tope de un día.
pub fn backoff_s(failures: u32) -> u64 {
    (60u64 << failures.saturating_sub(1).min(20)).min(24 * 3600)
}
/// Alturas que se pueden pedir (Personalizar → Fondo → Calidad del video).
/// De fábrica 1080p (2026-11-25, el propietario pidió más calidad; antes 480p).
pub const HEIGHTS: [u32; 3] = [480, 720, 1080];

/// Altura válida más cercana por debajo (o 480).
pub fn clamp_height(h: u32) -> u32 {
    HEIGHTS
        .iter()
        .copied()
        .filter(|x| *x <= h)
        .max()
        .unwrap_or(480)
}

/// Formato de yt-dlp: solo imagen, hasta `h` de alto. Primero la calidad y,
/// dentro de cada escalón (1080, 720, 480), el códec más ligero (AV1 → VP9 →
/// H.264). Antes el códec iba primero: si una subida tenía AV1 solo hasta
/// 720p, con «Máxima» se bajaba ese 720p en vez del 1080p en VP9 o H.264
/// (2026-12-05: los videos se veían borrosos). Por escalones y no por altura
/// exacta, porque las subidas con bandas negras miden, p. ej., 1280×676.
pub fn format_for(h: u32) -> String {
    let h = clamp_height(h);
    let mut tiers: Vec<String> = Vec::new();
    let mut top = h;
    for low in HEIGHTS.iter().rev().copied().filter(|x| *x < h).chain([0]) {
        let range = if low > 0 {
            format!("[height<={top}][height>{low}]")
        } else {
            format!("[height<={top}]")
        };
        for codec in ["av01", "vp09", "avc1"] {
            tiers.push(format!("bv{range}[vcodec^={codec}]"));
        }
        top = low;
    }
    tiers.push(format!("bv[height<={h}]"));
    tiers.join("/")
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Kind {
    Ok,
    None,
    /// «Sin video en esta canción» (lo eligió el usuario): no se busca.
    Off,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Entry {
    pub kind: Kind,
    #[serde(default)]
    pub id: String,
    #[serde(default)]
    pub file: String,
    #[serde(default)]
    pub fit: Option<Fit>,
    #[serde(default)]
    pub delta: f64,
    #[serde(default)]
    pub bytes: u64,
    /// Calidad pedida al bajarlo (los de antes del 2026-11-25 eran de 480p).
    #[serde(default = "h480")]
    pub height: u32,
    /// Cuándo se decidió (segundos Unix).
    pub checked: u64,
    /// Última vez que se vio (para el tope de espacio).
    #[serde(default)]
    pub last_used: u64,
    /// Videos descartados para esta canción («Elegir otro video»).
    #[serde(default)]
    pub rejected: Vec<String>,
}

impl Entry {
    pub fn none(now: u64, rejected: Vec<String>) -> Entry {
        Entry {
            kind: Kind::None,
            id: String::new(),
            file: String::new(),
            fit: None,
            delta: 0.0,
            bytes: 0,
            height: 0,
            checked: now,
            last_used: 0,
            rejected,
        }
    }
}

fn h480() -> u32 {
    480
}

/// Lo que hay para una canción.
#[derive(Debug, Clone, PartialEq)]
pub enum Lookup {
    Ready(Entry),
    NoVideo,
    Missing,
}

#[derive(Debug, Default)]
pub struct Index {
    pub map: HashMap<String, Entry>,
}

impl Index {
    pub fn load(path: &Path) -> Index {
        let map = std::fs::read(path)
            .ok()
            .and_then(|b| serde_json::from_slice::<HashMap<String, Entry>>(&b).ok())
            .unwrap_or_default();
        Index { map }
    }

    pub fn save(&self, path: &Path) -> std::io::Result<()> {
        let bytes = serde_json::to_vec_pretty(&self.map).map_err(std::io::Error::other)?;
        crate::fsutil::write_atomic(path, &bytes)
    }

    /// ¿Qué hay para `key` con la calidad `height`? Un video cuyo archivo ya
    /// no está, o de menos calidad que la pedida, cuenta como que falta (se
    /// vuelve a bajar); uno de más calidad vale. Un «no tiene» caduca a los 7 días.
    pub fn lookup(&self, key: &str, now: u64, dir: &Path, height: u32) -> Lookup {
        match self.map.get(key) {
            Some(e) if e.kind == Kind::Ok => {
                if e.height >= clamp_height(height)
                    && crate::video::valid_name(&e.file)
                    && dir.join(&e.file).is_file()
                {
                    Lookup::Ready(e.clone())
                } else {
                    Lookup::Missing
                }
            }
            Some(e) if e.kind == Kind::Off => Lookup::NoVideo,
            Some(e) if now.saturating_sub(e.checked) < RETRY_NONE_S => Lookup::NoVideo,
            _ => Lookup::Missing,
        }
    }

    /// Videos descartados para `key` (para no volver a elegirlos).
    pub fn rejected(&self, key: &str) -> Vec<String> {
        self.map
            .get(key)
            .map(|e| e.rejected.clone())
            .unwrap_or_default()
    }

    /// Archivos que usa algún video guardado.
    fn files_in_use(&self) -> HashSet<String> {
        self.map
            .values()
            .filter(|e| e.kind == Kind::Ok)
            .map(|e| e.file.clone())
            .collect()
    }

    /// Quita las canciones que ya no están (`live`: las claves de la
    /// biblioteca). Devuelve los archivos que se quedan sin dueño.
    pub fn prune(&mut self, live: &HashSet<String>) -> Vec<String> {
        let before = self.files_in_use();
        self.map.retain(|k, _| live.contains(k));
        let after = self.files_in_use();
        let mut gone: Vec<String> = before.difference(&after).cloned().collect();
        gone.sort();
        gone
    }

    /// Claves a quitar para no pasar de `cap` bytes: primero las que hace
    /// más que no se ven (`keep`, la que suena, nunca).
    pub fn over_cap(&self, cap: u64, keep: &str) -> Vec<String> {
        let mut oks: Vec<(&String, &Entry)> = self
            .map
            .iter()
            .filter(|(_, e)| e.kind == Kind::Ok)
            .collect();
        let mut total: u64 = oks.iter().map(|(_, e)| e.bytes).sum();
        oks.sort_by_key(|(k, e)| {
            (
                if e.last_used > 0 {
                    e.last_used
                } else {
                    e.checked
                },
                (*k).clone(),
            )
        });
        let mut out = Vec::new();
        for (k, e) in oks {
            if total <= cap {
                break;
            }
            if k == keep {
                continue;
            }
            total = total.saturating_sub(e.bytes);
            out.push(k.clone());
        }
        out
    }

    /// Archivos de la carpeta que no son de ningún video guardado (solo
    /// nombres de video válidos; `index.json` y demás no se tocan).
    pub fn orphans(&self, names: &[String]) -> Vec<String> {
        let used = self.files_in_use();
        names
            .iter()
            .filter(|n| crate::video::valid_name(n) && !used.contains(*n))
            .cloned()
            .collect()
    }

    pub fn stats(&self) -> (usize, u64) {
        self.map
            .values()
            .filter(|e| e.kind == Kind::Ok)
            .fold((0, 0), |(n, b), e| (n + 1, b + e.bytes))
    }
}

/// ¿Es una descarga a medias de yt-dlp?
pub fn is_partial(name: &str) -> bool {
    name.ends_with(".part")
        || name.ends_with(".ytdl")
        || name.contains(".part-Frag")
        || name.ends_with(".temp")
}

/// `ENNPCT  45.3%` → 45.3 (la línea de progreso de yt-dlp con nuestra plantilla).
pub fn parse_pct(line: &str) -> Option<f32> {
    let rest = line.trim().strip_prefix("ENNPCT")?;
    rest.trim().trim_end_matches('%').trim().parse().ok()
}

fn now_secs() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

/// Estado de Tauri: índice, carpeta, descargas en marcha y ajustes.
pub struct VideoState {
    pub dir: PathBuf,
    pub index_path: PathBuf,
    pub index: Mutex<Index>,
    inflight: Mutex<HashSet<String>>,
    /// Fallos seguidos por canción y hasta cuándo no se reintenta.
    failures: Mutex<HashMap<String, (u32, u64)>>,
    pub cap: AtomicU64,
    pub allow_metered: AtomicBool,
    metered_logged: AtomicBool,
}

impl VideoState {
    pub fn new(data_dir: &Path) -> Self {
        let dir = data_dir.join("Video");
        let _ = std::fs::create_dir_all(&dir);
        let index_path = dir.join("index.json");
        let index = Mutex::new(Index::load(&index_path));
        VideoState {
            dir,
            index_path,
            index,
            inflight: Mutex::new(HashSet::new()),
            failures: Mutex::new(HashMap::new()),
            cap: AtomicU64::new(DEFAULT_CAP),
            allow_metered: AtomicBool::new(false),
            metered_logged: AtomicBool::new(false),
        }
    }

    fn save(&self, ix: &Index) {
        if let Err(err) = ix.save(&self.index_path) {
            crate::player::log_warn(&format!("video: no se pudo guardar index.json: {err}"));
        }
    }

    /// Borra los videos de las canciones que ya no están en la biblioteca,
    /// los archivos sueltos y las descargas a medias de hace más de una hora.
    pub fn prune(&self, live: &HashSet<String>) -> usize {
        let names: Vec<(String, u64)> = std::fs::read_dir(&self.dir)
            .map(|rd| {
                rd.filter_map(Result::ok)
                    .filter_map(|d| {
                        let age = d
                            .metadata()
                            .ok()?
                            .modified()
                            .ok()?
                            .elapsed()
                            .map(|e| e.as_secs())
                            .unwrap_or(0);
                        Some((d.file_name().to_string_lossy().to_string(), age))
                    })
                    .collect()
            })
            .unwrap_or_default();
        let mut ix = self.index.lock().unwrap();
        let mut gone = ix.prune(live);
        // sueltos: solo si llevan un rato (uno recién bajado aún no está en el índice)
        let old: Vec<String> = names
            .iter()
            .filter(|(_, age)| *age > 600)
            .map(|(n, _)| n.clone())
            .collect();
        gone.extend(ix.orphans(&old));
        gone.extend(
            names
                .iter()
                .filter(|(n, age)| is_partial(n) && *age > 3600)
                .map(|(n, _)| n.clone()),
        );
        gone.sort();
        gone.dedup();
        self.save(&ix);
        drop(ix);
        for f in &gone {
            let _ = std::fs::remove_file(self.dir.join(f));
        }
        if !gone.is_empty() {
            crate::player::log_msg(&format!("video: limpieza, {} archivos fuera", gone.len()));
        }
        gone.len()
    }

    /// Hace sitio hasta el tope (sin tocar `keep`).
    fn enforce_cap(&self, keep: &str) {
        let cap = self.cap.load(Ordering::Relaxed);
        let mut ix = self.index.lock().unwrap();
        let keys = ix.over_cap(cap, keep);
        if keys.is_empty() {
            return;
        }
        let mut files = Vec::new();
        for k in &keys {
            if let Some(e) = ix.map.remove(k) {
                files.push(e.file);
            }
        }
        let in_use = ix.files_in_use();
        self.save(&ix);
        drop(ix);
        for f in files.iter().filter(|f| !in_use.contains(*f)) {
            let _ = std::fs::remove_file(self.dir.join(f));
        }
        crate::player::log_msg(&format!(
            "video: tope de espacio, {} videos fuera",
            keys.len()
        ));
    }

    /// Borra todos los videos (Ajustes → Almacenamiento).
    pub fn clear_all(&self) -> usize {
        let mut ix = self.index.lock().unwrap();
        let files: Vec<String> = ix.files_in_use().into_iter().collect();
        ix.map.clear();
        self.save(&ix);
        drop(ix);
        for f in &files {
            let _ = std::fs::remove_file(self.dir.join(f));
        }
        files.len()
    }

    /// Acciones del menú de la canción: «other» (descarta el que tiene y
    /// busca otro), «off» (sin video en esta canción) y «on» (vuelve a buscar).
    pub fn song_action(&self, key: &str, action: &str) -> Result<(), String> {
        let mut ix = self.index.lock().unwrap();
        let prev = ix.map.get(key).cloned();
        let mut rejected = prev
            .as_ref()
            .map(|e| e.rejected.clone())
            .unwrap_or_default();
        let old_file = prev
            .as_ref()
            .filter(|e| e.kind == Kind::Ok)
            .map(|e| (e.id.clone(), e.file.clone()));
        match action {
            "other" => {
                if let Some((id, _)) = &old_file {
                    rejected.push(id.clone());
                }
                ix.map.remove(key);
                if !rejected.is_empty() {
                    // se guarda lo descartado; la próxima petición busca otro
                    let mut e = Entry::none(0, rejected);
                    e.checked = 0; // caducado: se vuelve a buscar ya
                    ix.map.insert(key.to_string(), e);
                }
            }
            "off" => {
                let mut e = Entry::none(now_secs(), rejected);
                e.kind = Kind::Off;
                ix.map.insert(key.to_string(), e);
            }
            "on" => {
                let mut e = Entry::none(0, rejected);
                e.checked = 0;
                ix.map.insert(key.to_string(), e);
            }
            _ => return Err(format!("acción desconocida: {action}")),
        }
        let in_use = ix.files_in_use();
        self.save(&ix);
        drop(ix);
        if let Some((_, f)) = old_file {
            if !in_use.contains(&f) {
                let _ = std::fs::remove_file(self.dir.join(f));
            }
        }
        self.failures.lock().unwrap().remove(key);
        Ok(())
    }

    fn put(&self, key: &str, e: Entry) {
        let mut ix = self.index.lock().unwrap();
        ix.map.insert(key.to_string(), e);
        self.save(&ix);
    }
}

/// Lo que recibe la interfaz para pintar el video.
#[derive(Debug, Clone, Serialize)]
pub struct Ready {
    pub path: String,
    pub file: String,
    pub height: u32,
    pub fit: Option<Fit>,
    pub delta: f64,
}

/// La canción que pide video.
pub struct Want {
    pub path: String,
    pub key: String,
    pub title: String,
    pub artist: String,
    pub yt_id: Option<String>,
    pub duration: f64,
    pub height: u32,
    /// Solo mirar lo guardado (precarga): si falta, no se baja.
    pub peek: bool,
    /// Se baja por adelantado (la próxima canción de la cola, 2026-11-26): sin
    /// avisos en la barra de descarga, que es para la que suena.
    pub ahead: bool,
}

/// Lo que hay ya; si falta, empieza a buscarlo y bajarlo en segundo plano.
pub fn request(app: &tauri::AppHandle, st: &VideoState, w: Want) -> Option<Ready> {
    let now = now_secs();
    let look = {
        let mut ix = st.index.lock().unwrap();
        let look = ix.lookup(&w.key, now, &st.dir, w.height);
        if let (Lookup::Ready(_), Some(e)) = (&look, ix.map.get_mut(&w.key)) {
            e.last_used = now;
            st.save(&ix);
        }
        look
    };
    match look {
        Lookup::Ready(e) => Some(Ready {
            path: w.path,
            file: e.file,
            height: e.height,
            fit: e.fit,
            delta: e.delta,
        }),
        Lookup::NoVideo => None,
        Lookup::Missing if w.peek => None,
        Lookup::Missing => {
            if w.duration < 10.0 {
                return None; // canción de menos de 10 s: portada viva
            }
            // T4: tras un fallo, se espera un rato que crece
            if let Some((_, until)) = st.failures.lock().unwrap().get(&w.key) {
                if now < *until {
                    return None;
                }
            }
            // T4: con conexión de uso medido, nada salvo que se permita
            if !st.allow_metered.load(Ordering::Relaxed) && is_metered() {
                if !st.metered_logged.swap(true, Ordering::Relaxed) {
                    crate::player::log_msg("video: conexión de uso medido, no se bajan videos");
                }
                return None;
            }
            if !st.inflight.lock().unwrap().insert(w.key.clone()) {
                return None; // ya se está buscando
            }
            let app = app.clone();
            std::thread::Builder::new()
                .name("enn-video".into())
                .spawn(move || {
                    let st = tauri::Manager::state::<VideoState>(&app);
                    let key = w.key.clone();
                    fetch(&app, &st, w);
                    st.inflight.lock().unwrap().remove(&key);
                })
                .ok();
            None
        }
    }
}

fn emit_dl(app: &tauri::AppHandle, id: &str, title: &str, state: &str, pct: f32) {
    let _ = app.emit(
        "video://dl",
        json!({ "key": id, "title": title, "state": state, "pct": pct }),
    );
}

/// Busca, baja y comprueba el video de una canción (hilo propio).
fn fetch(app: &tauri::AppHandle, st: &VideoState, w: Want) {
    let song = Song {
        title: &w.title,
        artist: &w.artist,
        duration: w.duration,
    };
    let mut skip: Vec<String> = st.index.lock().unwrap().rejected(&w.key);
    let rejected = skip.clone();
    // la barra de descarga es para la canción que suena, no para la de después
    let emit_dl = |app: &tauri::AppHandle, id: &str, title: &str, state: &str, pct: f32| {
        if !w.ahead {
            emit_dl(app, id, title, state, pct);
        }
    };
    // sin red, bloqueado, yt-dlp desfasado…: se vuelve a intentar la próxima
    // vez que suene (no se apunta «no tiene»)
    let failed = |what: &str, e: &str| {
        let mut f = st.failures.lock().unwrap();
        let n = f.get(&w.key).map(|x| x.0).unwrap_or(0) + 1;
        f.insert(w.key.clone(), (n, now_secs() + backoff_s(n)));
        crate::player::log_warn(&format!(
            "video {what}: {e} (reintento en {} s)",
            backoff_s(n)
        ));
    };
    for _ in 0..MAX_TRIES {
        let skip_refs: Vec<&str> = skip.iter().map(String::as_str).collect();
        let t0 = std::time::Instant::now();
        // prueba sin conexión (2026-11-26): una búsqueda que no llegó a
        // hacerse apuntaba «no tiene» durante 7 días
        let found = match video_match::resolve_full(&song, w.yt_id.as_deref(), &skip_refs) {
            Ok(found) => found,
            Err(e) => return failed(&format!("de «{}»", w.title), &e),
        };
        let Some((pick, info)) = found else {
            break;
        };
        let t_resolve = t0.elapsed().as_millis();
        emit_dl(app, &pick.id, &w.title, "start", 0.0);
        let mut last = -1.0f32;
        let height = clamp_height(w.height);
        let t1 = std::time::Instant::now();
        let got = download(&pick.id, &st.dir, height, info.as_deref(), |p| {
            if p - last >= 1.0 || p >= 100.0 {
                last = p;
                emit_dl(app, &pick.id, &w.title, "progress", p);
            }
        });
        let t_download = t1.elapsed().as_millis();
        let (file, bytes) = match got {
            Ok(x) => x,
            Err(e) if is_unavailable(&e) => {
                // nunca se va a poder bajar (edad, privado, borrado, bloqueado
                // en el país): se prueba otro en vez de reintentar este para
                // siempre (prnyTkNzwiM, 2026-12-02 a 04)
                emit_dl(app, &pick.id, &w.title, "fail", 0.0);
                crate::player::log_msg(&format!(
                    "video {}: no se puede bajar ({e}), se prueba otro",
                    pick.id
                ));
                skip.push(pick.id);
                continue;
            }
            Err(e) => {
                failed(&pick.id, &e);
                emit_dl(app, &pick.id, &w.title, "fail", 0.0);
                return;
            }
        };
        let full = st.dir.join(&file);
        let vdur = (w.duration + pick.delta).max(1.0);
        let t2 = std::time::Instant::now();
        let still = video_match::is_still(&full, vdur);
        crate::player::log_msg(&format!(
            "video {}{}: buscar {t_resolve} ms, bajar {t_download} ms, comprobar {} ms",
            pick.id,
            if w.ahead { " (por adelantado)" } else { "" },
            t2.elapsed().as_millis()
        ));
        if still == Some(true) {
            let _ = std::fs::remove_file(&full);
            emit_dl(app, &pick.id, &w.title, "fail", 0.0);
            crate::player::log_msg(&format!("video {}: imagen fija, se prueba otro", pick.id));
            skip.push(pick.id);
            continue;
        }
        emit_dl(app, &pick.id, &w.title, "done", 100.0);
        let e = Entry {
            kind: Kind::Ok,
            id: pick.id.clone(),
            file: file.clone(),
            fit: Some(pick.fit),
            delta: pick.delta,
            bytes,
            height,
            checked: now_secs(),
            last_used: now_secs(),
            rejected: rejected.clone(),
        };
        st.put(&w.key, e);
        st.failures.lock().unwrap().remove(&w.key);
        st.enforce_cap(&w.key);
        crate::player::log_msg(&format!(
            "video {} para «{}»: {height}p, {:?}, {:+.1} s, {} KB",
            pick.id,
            w.title,
            pick.fit,
            pick.delta,
            bytes / 1024
        ));
        let _ = app.emit(
            "video://ready",
            Ready {
                path: w.path.clone(),
                file,
                height,
                fit: Some(pick.fit),
                delta: pick.delta,
            },
        );
        return;
    }
    st.put(&w.key, Entry::none(now_secs(), rejected));
    crate::player::log_msg(&format!("video: «{}» no tiene (portada viva)", w.title));
}

/// Baja el video `id` a `dir` (solo imagen, hasta `height` de alto; si ya
/// estaba en menos calidad, se sobrescribe). Devuelve el nombre del archivo y
/// su tamaño.
fn download(
    id: &str,
    dir: &Path,
    height: u32,
    info: Option<&[u8]>,
    mut on_pct: impl FnMut(f32),
) -> Result<(String, u64), String> {
    if !video_match::valid_yt_id(id) {
        return Err("id no válido".into());
    }
    // con el JSON de la propia subida, yt-dlp no vuelve a preguntar a YouTube
    // (va a la carpeta temporal: la limpieza de `Video/` no lo ve)
    let info_file = info.and_then(|bytes| {
        let p = std::env::temp_dir().join(format!("enn-video-{id}.info.json"));
        std::fs::write(&p, bytes).ok().map(|_| p)
    });
    let mut cmd = Command::new(crate::downloader::yt_dlp_path());
    // de un mismo id puede haber .mp4 y .webm según el códec: fuera el de antes
    for ext in ["mp4", "webm"] {
        let _ = std::fs::remove_file(dir.join(format!("{id}.{ext}")));
    }
    let format = format_for(height);
    cmd.args([
        "--no-playlist",
        "--no-warnings",
        "--newline",
        "--no-mtime",
        "--progress",
        "--force-overwrites",
        "-f",
        &format,
        "-o",
    ])
    .arg(dir.join(format!("{id}.%(ext)s")))
    .args([
        "--progress-template",
        "download:ENNPCT %(progress._percent_str)s",
    ])
    .args(["--print", "after_move:ENNFILE %(filepath)s"]);
    if let Some(ff) = crate::downloader::ffmpeg_path() {
        cmd.arg("--ffmpeg-location").arg(ff);
    }
    match &info_file {
        Some(p) => cmd.arg("--load-info-json").arg(p),
        None => cmd.arg(format!("https://www.youtube.com/watch?v={id}")),
    };
    cmd.stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000 | 0x0000_4000); // sin consola, prioridad baja
    }
    let child = cmd.spawn();
    let mut child = match child {
        Ok(c) => c,
        Err(e) => {
            if let Some(p) = &info_file {
                let _ = std::fs::remove_file(p);
            }
            return Err(format!("no arranca yt-dlp: {e}"));
        }
    };
    // el motivo de un fallo («Sign in to confirm your age»…) va por stderr;
    // se lee en otro hilo para que no se llene la tubería
    let err_reader = child.stderr.take().map(|e| {
        std::thread::spawn(move || {
            BufReader::new(e)
                .lines()
                .map_while(Result::ok)
                .filter(|l| l.starts_with("ERROR:"))
                .last()
        })
    });
    let mut file: Option<String> = None;
    if let Some(out) = child.stdout.take() {
        for line in BufReader::new(out).lines().map_while(Result::ok) {
            if let Some(p) = parse_pct(&line) {
                on_pct(p);
            } else if let Some(f) = line.trim().strip_prefix("ENNFILE ") {
                file = Path::new(f.trim())
                    .file_name()
                    .map(|n| n.to_string_lossy().to_string());
            }
        }
    }
    let ok = child.wait().map(|s| s.success()).unwrap_or(false);
    let err_line = err_reader.and_then(|h| h.join().ok().flatten());
    if let Some(p) = &info_file {
        let _ = std::fs::remove_file(p);
    }
    let file = file.filter(|f| crate::video::valid_name(f));
    if !ok || file.is_none() {
        if let Some(f) = &file {
            let _ = std::fs::remove_file(dir.join(f));
        }
        // antes salía «sin archivo» sin decir por qué (2026-12-05)
        return Err(match err_line {
            Some(l) => l.chars().take(160).collect(),
            None if ok => "sin archivo".into(),
            None => "yt-dlp falló".into(),
        });
    }
    let file = file.unwrap_or_default();
    let bytes = std::fs::metadata(dir.join(&file))
        .map(|m| m.len())
        .unwrap_or(0);
    Ok((file, bytes))
}

/// ¿El error de yt-dlp dice que esa subida no se podrá bajar nunca (no es
/// la red ni un bloqueo pasajero)?
pub fn is_unavailable(e: &str) -> bool {
    let e = e.to_ascii_lowercase();
    [
        "confirm your age",
        "age-restricted",
        "private video",
        "video unavailable",
        "has been removed",
        "members-only",
        "join this channel",
        "not available in your country",
        "blocked it in your country",
        "copyright claim",
    ]
    .iter()
    .any(|k| e.contains(k))
}

/// ¿La conexión a Internet es de uso medido (datos móviles, tarifa por
/// consumo, itinerancia o por encima del límite)? Si no se sabe, no.
#[cfg(windows)]
pub fn is_metered() -> bool {
    use windows::Networking::Connectivity::{NetworkCostType, NetworkInformation};
    let r = (|| -> windows::core::Result<bool> {
        let profile = NetworkInformation::GetInternetConnectionProfile()?;
        let cost = profile.GetConnectionCost()?;
        let t = cost.NetworkCostType()?;
        Ok(t == NetworkCostType::Fixed
            || t == NetworkCostType::Variable
            || cost.Roaming()?
            || cost.OverDataLimit()?)
    })();
    r.unwrap_or(false)
}

#[cfg(not(windows))]
pub fn is_metered() -> bool {
    false
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tmp(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("enn-vstore-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(&d).unwrap();
        d
    }

    fn ok(file: &str) -> Entry {
        Entry {
            kind: Kind::Ok,
            id: "B6y95uQkMp0".into(),
            file: file.into(),
            fit: Some(Fit::Synced),
            delta: 1.0,
            bytes: 10,
            height: 720,
            checked: 100,
            last_used: 0,
            rejected: vec![],
        }
    }

    #[test]
    fn lo_que_hay_para_cada_cancion() {
        let dir = tmp("lookup");
        std::fs::write(dir.join("B6y95uQkMp0.mp4"), b"x").unwrap();
        let mut ix = Index::default();
        ix.map.insert("yt:a".into(), ok("B6y95uQkMp0.mp4"));
        ix.map.insert("yt:b".into(), ok("nada0000000.mp4"));
        ix.map.insert("yt:c".into(), Entry::none(1000, vec![]));
        ix.map.insert("yt:d".into(), ok("../fuera.mp4"));
        assert!(matches!(
            ix.lookup("yt:a", 2000, &dir, 720),
            Lookup::Ready(_)
        ));
        assert_eq!(
            ix.lookup("yt:b", 2000, &dir, 720),
            Lookup::Missing,
            "el archivo ya no está: se vuelve a bajar"
        );
        assert_eq!(ix.lookup("yt:c", 2000, &dir, 720), Lookup::NoVideo);
        assert_eq!(
            ix.lookup("yt:c", 1000 + RETRY_NONE_S, &dir, 720),
            Lookup::Missing,
            "el «no tiene» caduca"
        );
        assert_eq!(
            ix.lookup("yt:d", 2000, &dir, 720),
            Lookup::Missing,
            "nombres raros no valen"
        );
        assert_eq!(ix.lookup("yt:z", 2000, &dir, 720), Lookup::Missing);
        // calidad: uno de 720p vale para 480p y 720p; para 1080p se vuelve a bajar
        assert!(matches!(
            ix.lookup("yt:a", 2000, &dir, 480),
            Lookup::Ready(_)
        ));
        assert_eq!(ix.lookup("yt:a", 2000, &dir, 1080), Lookup::Missing);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn el_indice_se_guarda_y_se_lee() {
        let dir = tmp("save");
        let p = dir.join("index.json");
        let mut ix = Index::default();
        ix.map.insert("yt:a".into(), ok("B6y95uQkMp0.mp4"));
        ix.save(&p).unwrap();
        assert_eq!(Index::load(&p).map, ix.map);
        std::fs::write(&p, b"{roto").unwrap();
        assert!(Index::load(&p).map.is_empty(), "dañado: vacío, no rompe");
        let _ = std::fs::remove_dir_all(&dir);
    }

    fn okb(file: &str, bytes: u64, used: u64) -> Entry {
        Entry {
            bytes,
            last_used: used,
            ..ok(file)
        }
    }

    #[test]
    fn borrado_con_la_cancion_y_compartido() {
        let mut ix = Index::default();
        ix.map.insert("yt:a".into(), okb("aaaaaaaaaaa.mp4", 10, 1));
        ix.map.insert("yt:b".into(), okb("bbbbbbbbbbb.mp4", 10, 1));
        // dos canciones (p. ej. la misma con otra clave) que usan el mismo archivo
        ix.map.insert("x:c".into(), okb("ccccccccccc.mp4", 10, 1));
        ix.map.insert("x:c2".into(), okb("ccccccccccc.mp4", 10, 1));
        ix.map.insert("yt:n".into(), Entry::none(5, vec![]));
        let live: HashSet<String> = ["yt:a", "x:c2"].iter().map(|s| s.to_string()).collect();
        let gone = ix.prune(&live);
        assert_eq!(
            gone,
            vec!["bbbbbbbbbbb.mp4".to_string()],
            "el de c sigue en uso por c2"
        );
        assert_eq!(ix.map.len(), 2);
        let gone = ix.prune(&HashSet::new());
        assert_eq!(
            gone,
            vec!["aaaaaaaaaaa.mp4".to_string(), "ccccccccccc.mp4".to_string()]
        );
    }

    #[test]
    fn tope_de_espacio_los_menos_vistos_primero() {
        let mut ix = Index::default();
        ix.map
            .insert("viejo".into(), okb("v0000000000.mp4", 400, 10));
        ix.map
            .insert("medio".into(), okb("m0000000000.mp4", 400, 20));
        ix.map
            .insert("nuevo".into(), okb("n0000000000.mp4", 400, 30));
        ix.map
            .insert("suena".into(), okb("s0000000000.mp4", 400, 5));
        assert!(ix.over_cap(1600, "suena").is_empty());
        // 1600 > 1000: fuera el más viejo (sin tocar el que suena, aunque sea más viejo)
        assert_eq!(
            ix.over_cap(1000, "suena"),
            vec!["viejo".to_string(), "medio".to_string()]
        );
        assert_eq!(ix.stats(), (4, 1600));
    }

    #[test]
    fn huerfanos_y_descargas_a_medias() {
        let mut ix = Index::default();
        ix.map.insert("yt:a".into(), okb("aaaaaaaaaaa.mp4", 10, 1));
        let names: Vec<String> = [
            "aaaaaaaaaaa.mp4",
            "zzzzzzzzzzz.webm",
            "index.json",
            "notas.txt",
        ]
        .iter()
        .map(|s| s.to_string())
        .collect();
        assert_eq!(ix.orphans(&names), vec!["zzzzzzzzzzz.webm".to_string()]);
        assert!(is_partial("abc.f399.mp4.part"));
        assert!(is_partial("abc.mp4.ytdl"));
        assert!(!is_partial("abc.mp4"));
    }

    #[test]
    fn reintentos_con_espera_creciente() {
        assert!(is_unavailable("ERROR: [youtube] prnyTkNzwiM: Sign in to confirm your age. This video may be inappropriate"));
        assert!(is_unavailable(
            "ERROR: [youtube] x: Private video. Sign in if you've been granted access"
        ));
        assert!(!is_unavailable(
            "ERROR: unable to download video data: HTTP Error 403: Forbidden"
        ));
        assert!(!is_unavailable("yt-dlp falló"));
        assert_eq!(backoff_s(1), 60);
        assert_eq!(backoff_s(2), 120);
        assert_eq!(backoff_s(3), 240);
        assert_eq!(backoff_s(40), 24 * 3600);
    }

    #[test]
    fn sin_video_por_eleccion() {
        let dir = tmp("off");
        let mut ix = Index::default();
        let mut e = Entry::none(0, vec!["aaaaaaaaaaa".into()]);
        e.kind = Kind::Off;
        ix.map.insert("yt:a".into(), e);
        assert_eq!(
            ix.lookup("yt:a", 10 * RETRY_NONE_S, &dir, 480),
            Lookup::NoVideo,
            "«sin video» no caduca"
        );
        assert_eq!(ix.rejected("yt:a"), vec!["aaaaaaaaaaa".to_string()]);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn calidades() {
        assert_eq!(clamp_height(1080), 1080);
        assert_eq!(clamp_height(900), 720);
        assert_eq!(clamp_height(100), 480);
        // la calidad manda: los tres códecs de 1080p antes que el AV1 de 720p
        let f = format_for(1080);
        let parts: Vec<&str> = f.split('/').collect();
        assert_eq!(
            &parts[..4],
            [
                "bv[height<=1080][height>720][vcodec^=av01]",
                "bv[height<=1080][height>720][vcodec^=vp09]",
                "bv[height<=1080][height>720][vcodec^=avc1]",
                "bv[height<=720][height>480][vcodec^=av01]",
            ]
        );
        assert_eq!(parts[6], "bv[height<=480][vcodec^=av01]");
        assert_eq!(parts.last(), Some(&"bv[height<=1080]"));
        assert_eq!(
            format_for(480),
            "bv[height<=480][vcodec^=av01]/bv[height<=480][vcodec^=vp09]/bv[height<=480][vcodec^=avc1]/bv[height<=480]"
        );
        assert!(format_for(720).starts_with("bv[height<=720][height>480][vcodec^=av01]/"));
        // los guardados antes de existir la calidad se leen como 480p
        let e: Entry =
            serde_json::from_str(r#"{"kind":"ok","id":"a","file":"a.mp4","checked":1}"#).unwrap();
        assert_eq!(e.height, 480);
    }

    #[test]
    fn progreso_de_yt_dlp() {
        assert_eq!(parse_pct("ENNPCT  45.3%"), Some(45.3));
        assert_eq!(parse_pct("ENNPCT 100.0%"), Some(100.0));
        assert_eq!(parse_pct("ENNFILE C:/x.mp4"), None);
        assert_eq!(parse_pct("[download] 45%"), None);
    }

    /// Con red: baja el video de verdad de «woa» (underaiki) a una carpeta temporal.
    #[test]
    #[ignore]
    fn red_baja_un_video() {
        let dir = tmp("dl");
        let mut seen = Vec::new();
        let (file, bytes) =
            download("2ieVwl2_egE", &dir, 1080, None, |p| seen.push(p)).expect("descarga");
        eprintln!("{file} {bytes} bytes, {} avisos de progreso", seen.len());
        assert!(file.starts_with("2ieVwl2_egE."));
        assert!(bytes > 100_000);
        assert!(seen.last().copied().unwrap_or(0.0) >= 99.0);
        let _ = std::fs::remove_dir_all(&dir);
    }

    /// Con red: con el JSON de la propia subida, baja sin volver a preguntar
    /// a YouTube y es más rápido; el JSON temporal no se queda.
    #[test]
    #[ignore]
    fn red_baja_con_el_json_de_la_subida() {
        let dir = tmp("dl-info");
        let (_, raw) = video_match::fetch_meta_raw("2ieVwl2_egE").expect("meta");
        let t = std::time::Instant::now();
        let (file, bytes) =
            download("2ieVwl2_egE", &dir, 480, Some(&raw), |_| {}).expect("descarga");
        eprintln!(
            "{file} {bytes} bytes en {} ms con el JSON",
            t.elapsed().as_millis()
        );
        assert!(file.starts_with("2ieVwl2_egE."));
        assert!(bytes > 100_000);
        assert!(!std::env::temp_dir()
            .join("enn-video-2ieVwl2_egE.info.json")
            .exists());
        let _ = std::fs::remove_dir_all(&dir);
    }
}
