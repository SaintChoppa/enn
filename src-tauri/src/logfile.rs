//! Sprint 7, T1: registro en archivo y lo que necesita «Copiar diagnóstico».
//!
//! - `enn.log` en `<datos de la app>/logs/`, 1 MB por archivo y uno anterior
//!   (`enn.1.log`): como mucho 2 MB en disco. Antes de `init` (o si la
//!   carpeta no se puede crear) se escribe en `%TEMP%\enn-debug.log`, como
//!   hasta ahora.
//! - Los últimos avisos y errores se guardan en memoria **ya tapados**
//!   (`redact`): sin rutas, sin texto entre comillas, sin direcciones ni ids
//!   de YouTube. Es lo único del registro que va al diagnóstico.
//! - Los pánicos de cualquier hilo quedan escritos con su lugar.

use std::collections::VecDeque;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, OnceLock};

/// Tamaño a partir del cual `enn.log` pasa a `enn.1.log`.
pub const MAX_BYTES: u64 = 1024 * 1024;
/// Avisos y errores recientes que se guardan para el diagnóstico.
pub const RECENT: usize = 30;

static DIR: OnceLock<PathBuf> = OnceLock::new();
static WRITE: Mutex<()> = Mutex::new(());
static RECENT_LINES: Mutex<VecDeque<String>> = Mutex::new(VecDeque::new());

/// Fija la carpeta del registro (la crea si hace falta).
pub fn init(dir: &Path) {
    if std::fs::create_dir_all(dir).is_ok() {
        let _ = DIR.set(dir.to_path_buf());
    }
}

/// Archivo de registro en uso.
pub fn path() -> PathBuf {
    match DIR.get() {
        Some(d) => d.join("enn.log"),
        None => std::env::temp_dir().join("enn-debug.log"),
    }
}

/// Añade una línea ya formateada (con su salto). `important`: aviso o error,
/// se guarda también (tapado) para el diagnóstico.
pub fn write(line: &str, important: bool) {
    {
        let _g = WRITE.lock().unwrap_or_else(|e| e.into_inner());
        let p = path();
        rotate_if_needed(&p, MAX_BYTES);
        if let Ok(mut f) = std::fs::OpenOptions::new()
            .create(true)
            .append(true)
            .open(&p)
        {
            let _ = f.write_all(line.as_bytes());
        }
    }
    if important {
        let mut r = RECENT_LINES.lock().unwrap_or_else(|e| e.into_inner());
        push_recent(&mut r, redact(line.trim_end()), RECENT);
    }
}

fn push_recent(r: &mut VecDeque<String>, line: String, cap: usize) {
    r.push_back(line);
    while r.len() > cap {
        r.pop_front();
    }
}

/// Últimos avisos y errores, del más viejo al más nuevo, ya tapados.
pub fn recent() -> Vec<String> {
    RECENT_LINES
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .iter()
        .cloned()
        .collect()
}

/// Si `p` llegó a `max` bytes, pasa a `<nombre>.1.log` (borrando el
/// anterior). Devuelve si rotó.
pub fn rotate_if_needed(p: &Path, max: u64) -> bool {
    let Ok(meta) = std::fs::metadata(p) else {
        return false;
    };
    if meta.len() < max {
        return false;
    }
    let old = rotated(p);
    let _ = std::fs::remove_file(&old);
    std::fs::rename(p, &old).is_ok()
}

fn rotated(p: &Path) -> PathBuf {
    let stem = p
        .file_stem()
        .map(|s| s.to_string_lossy().into_owned())
        .unwrap_or_else(|| "enn".into());
    p.with_file_name(format!("{stem}.1.log"))
}

/// Caracteres que cierran una ruta o una dirección al taparla.
fn ends_path(c: char) -> bool {
    matches!(
        c,
        '"' | '\'' | '«' | '»' | '(' | ')' | '[' | ']' | '<' | '>' | '|' | ',' | ';' | '\n'
    )
}

fn is_id_char(c: char) -> bool {
    c.is_ascii_alphanumeric() || c == '-' || c == '_'
}

/// Tapa lo personal de una línea del registro: rutas (`C:\…`, `\\equipo\…`,
/// `file:`, `asset:`, `ennvideo:`), direcciones (`http…`), búsquedas
/// (`ytsearch…:`), texto entre comillas («…», "…") e ids de YouTube (11
/// caracteres con cifras o guiones).
pub fn redact(s: &str) -> String {
    let chars: Vec<char> = s.chars().collect();
    let mut out = String::with_capacity(s.len());
    let mut i = 0;
    let starts = |i: usize, pat: &str| -> bool {
        let p: Vec<char> = pat.chars().collect();
        i + p.len() <= chars.len()
            && chars[i..i + p.len()]
                .iter()
                .zip(&p)
                .all(|(a, b)| a.eq_ignore_ascii_case(b))
    };
    while i < chars.len() {
        let c = chars[i];
        let prev_word = i > 0 && is_id_char(chars[i - 1]);
        // texto entre comillas
        if c == '«' || c == '"' {
            let close = if c == '«' { '»' } else { '"' };
            if let Some(off) = chars[i + 1..].iter().position(|&x| x == close) {
                out.push_str("«…»");
                i += off + 2;
                continue;
            }
        }
        // rutas de Windows: «C:\» o «C:/»
        let drive = !prev_word
            && c.is_ascii_alphabetic()
            && i + 2 < chars.len()
            && chars[i + 1] == ':'
            && (chars[i + 2] == '\\' || chars[i + 2] == '/');
        let unc = c == '\\' && i + 1 < chars.len() && chars[i + 1] == '\\';
        let scheme = !prev_word
            && [
                "http://",
                "https://",
                "file:",
                "asset:",
                "ennvideo:",
                "ytsearch",
            ]
            .iter()
            .any(|p| starts(i, p));
        if drive || unc || scheme {
            // las rutas y las búsquedas llevan espacios: se tapan hasta el
            // siguiente cierre o hasta « → » / «: », que separan partes del
            // mensaje; las direcciones, hasta el primer espacio
            let spaced = drive || unc || starts(i, "file:") || starts(i, "ytsearch");
            out.push_str(if starts(i, "ytsearch") {
                "<búsqueda>"
            } else if spaced {
                "<ruta>"
            } else {
                "<dirección>"
            });
            while i < chars.len() && !ends_path(chars[i]) {
                if starts(i, " → ") || starts(i, ": ") || (!spaced && chars[i].is_whitespace()) {
                    break;
                }
                i += 1;
            }
            continue;
        }
        // ids de YouTube (11 caracteres, con alguna cifra, guion o guion bajo)
        if !prev_word && is_id_char(c) {
            let mut j = i;
            while j < chars.len() && is_id_char(chars[j]) {
                j += 1;
            }
            let word = &chars[i..j];
            if word.len() == 11
                && word.iter().any(|x| x.is_ascii_alphabetic())
                && word
                    .iter()
                    .any(|x| x.is_ascii_digit() || *x == '-' || *x == '_')
            {
                out.push_str("<id>");
            } else {
                out.extend(word);
            }
            i = j;
            continue;
        }
        out.push(c);
        i += 1;
    }
    out
}

/// Escribe en el registro los pánicos de cualquier hilo (y deja el aviso
/// normal de Rust por la consola, si la hay).
pub fn install_panic_hook() {
    let prev = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info| {
        let msg = if let Some(s) = info.payload().downcast_ref::<&str>() {
            (*s).to_string()
        } else if let Some(s) = info.payload().downcast_ref::<String>() {
            s.clone()
        } else {
            "(sin mensaje)".into()
        };
        let place = info
            .location()
            .map(|l| format!("{}:{}", l.file(), l.line()))
            .unwrap_or_default();
        let thread = std::thread::current()
            .name()
            .unwrap_or("sin nombre")
            .to_string();
        let stamp = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or(0);
        write(
            &format!("[{stamp}] [PANIC] hilo {thread} en {place}: {msg}\n"),
            true,
        );
        prev(info);
    }));
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tapa_rutas_de_windows_con_espacios() {
        let s = redact(r"no se pudo abrir C:\Users\ana\Música\Mi canción.mp3");
        assert_eq!(s, "no se pudo abrir <ruta>");
        let s = redact(r"copiar D:\x\a b.json → E:\y\c.json falló");
        assert_eq!(s, "copiar <ruta> → <ruta>");
        let s = redact(r"leer \\nas\musica\x.flac: acceso denegado");
        assert_eq!(s, "leer <ruta>: acceso denegado");
    }

    #[test]
    fn tapa_texto_entre_comillas_y_direcciones() {
        assert_eq!(redact("sin video para «Mi canción»"), "sin video para «…»");
        assert_eq!(redact(r#"título "Algo" vacío"#), "título «…» vacío");
        assert_eq!(
            redact("GET https://www.youtube.com/watch?v=abc falló"),
            "GET <dirección> falló"
        );
        assert_eq!(
            redact("yt-dlp ytsearch5:bad bunny tití"),
            "yt-dlp <búsqueda>"
        );
        assert_eq!(
            redact("cargar ennvideo://localhost/F-2WBcL2d1k.mp4 error 4"),
            "cargar <dirección> error 4"
        );
    }

    #[test]
    fn tapa_ids_de_youtube_pero_no_palabras_normales() {
        assert_eq!(redact("BGV F-2WBcL2d1k.mp4: listo"), "BGV <id>.mp4: listo");
        assert_eq!(redact("clave yt:zGVfKuBh5x0"), "clave yt:<id>");
        // 11 letras sin cifras ni guiones: no es un id
        assert_eq!(redact("descargando abcdefghijk"), "descargando abcdefghijk");
        assert_eq!(
            redact("WASAPI exclusivo 48000 Hz"),
            "WASAPI exclusivo 48000 Hz"
        );
    }

    #[test]
    fn no_toca_lo_que_no_es_personal() {
        let s = "audio: 3 cortes, p99 1200 µs; dispositivo reabierto";
        assert_eq!(redact(s), s);
        // la hora de Windows no es una ruta
        assert_eq!(redact("a las 10:30 todo bien"), "a las 10:30 todo bien");
    }

    #[test]
    fn rota_al_pasar_del_tamano_y_guarda_solo_uno_anterior() {
        let dir = std::env::temp_dir().join(format!("enn-logtest-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let p = dir.join("enn.log");
        std::fs::write(&p, "corto").unwrap();
        assert!(!rotate_if_needed(&p, 100));
        std::fs::write(&p, vec![b'a'; 120]).unwrap();
        std::fs::write(dir.join("enn.1.log"), "muy viejo").unwrap();
        assert!(rotate_if_needed(&p, 100));
        assert!(!p.exists());
        assert_eq!(std::fs::read(dir.join("enn.1.log")).unwrap().len(), 120);
        // sin archivo: no rota ni falla
        assert!(!rotate_if_needed(&p, 100));
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn recientes_con_tope() {
        let mut r = VecDeque::new();
        for i in 0..40 {
            push_recent(&mut r, format!("l{i}"), RECENT);
        }
        assert_eq!(r.len(), RECENT);
        assert_eq!(r.front().unwrap(), "l10");
        assert_eq!(r.back().unwrap(), "l39");
    }
}
