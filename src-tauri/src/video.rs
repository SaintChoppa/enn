//! Videos de fondo (Sprint 6).
//!
//! Por ahora, el servidor de archivos: la interfaz pide
//! `ennvideo://localhost/<nombre>` (en Windows, `http://ennvideo.localhost/…`)
//! y aquí se sirve el archivo de la carpeta `Video/`, con rangos de bytes
//! (el elemento `<video>` los pide para buscar). Solo nombres validados: nada
//! de rutas, puntos dobles ni otras carpetas.

use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::sync::OnceLock;

use tauri::http::{Response, StatusCode};

/// Esquema del protocolo propio.
pub const SCHEME: &str = "ennvideo";
/// Lo más que se manda de una vez cuando el rango no tiene final (`bytes=N-`).
const CHUNK: u64 = 1 << 20;

static DIR: OnceLock<PathBuf> = OnceLock::new();

/// Carpeta de los videos (la llama `setup` una vez).
pub fn set_dir(data_dir: &Path) {
    let dir = data_dir.join("Video");
    let _ = std::fs::create_dir_all(&dir);
    let _ = DIR.set(dir);
}

/// Nombre de archivo aceptable: letras, cifras, `-` y `_` (1–64), un punto y
/// `mp4` o `webm`.
pub fn valid_name(name: &str) -> bool {
    let Some((stem, ext)) = name.rsplit_once('.') else {
        return false;
    };
    (1..=64).contains(&stem.len())
        && stem
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
        && matches!(ext, "mp4" | "webm")
}

/// `Range: bytes=a-b` → (inicio, final incluido), recortado al archivo. Solo
/// un rango; sin final, como mucho `CHUNK` bytes.
pub fn parse_range(header: &str, len: u64) -> Option<(u64, u64)> {
    if len == 0 {
        return None;
    }
    let spec = header.trim().strip_prefix("bytes=")?;
    if spec.contains(',') {
        return None;
    }
    let (a, b) = spec.split_once('-')?;
    let (a, b) = (a.trim(), b.trim());
    let (start, end) = if a.is_empty() {
        // sufijo: los últimos N bytes
        let n: u64 = b.parse().ok()?;
        if n == 0 {
            return None;
        }
        (len.saturating_sub(n), len - 1)
    } else {
        let start: u64 = a.parse().ok()?;
        let end = if b.is_empty() {
            start.saturating_add(CHUNK - 1)
        } else {
            b.parse().ok()?
        };
        (start, end.min(len - 1))
    };
    (start <= end && start < len).then_some((start, end))
}

fn mime(name: &str) -> &'static str {
    if name.ends_with(".webm") {
        "video/webm"
    } else {
        "video/mp4"
    }
}

fn empty(status: StatusCode) -> Response<Vec<u8>> {
    Response::builder().status(status).body(Vec::new()).unwrap()
}

/// Respuesta para la ruta pedida (`/<nombre>`) dentro de `dir`.
pub fn serve(dir: &Path, uri_path: &str, range: Option<&str>) -> Response<Vec<u8>> {
    let name = uri_path.trim_start_matches('/');
    if !valid_name(name) {
        return empty(StatusCode::NOT_FOUND);
    }
    let path = dir.join(name);
    let Ok(mut f) = std::fs::File::open(&path) else {
        return empty(StatusCode::NOT_FOUND);
    };
    let len = f.metadata().map(|m| m.len()).unwrap_or(0);
    let (status, start, end) = match range {
        Some(h) => match parse_range(h, len) {
            Some((s, e)) => (StatusCode::PARTIAL_CONTENT, s, e),
            None => {
                return Response::builder()
                    .status(StatusCode::RANGE_NOT_SATISFIABLE)
                    .header("Content-Range", format!("bytes */{len}"))
                    .body(Vec::new())
                    .unwrap()
            }
        },
        None if len == 0 => (StatusCode::OK, 0, 0),
        None if len <= CHUNK => (StatusCode::OK, 0, len - 1),
        // sin rango y grande: el primer trozo como 206 (el `<video>` pide el
        // resto por rangos); nunca el archivo entero en memoria
        None => (StatusCode::PARTIAL_CONTENT, 0, CHUNK - 1),
    };
    let n = if len == 0 { 0 } else { end - start + 1 };
    let mut body = vec![0u8; n as usize];
    if n > 0 && (f.seek(SeekFrom::Start(start)).is_err() || f.read_exact(&mut body).is_err()) {
        return empty(StatusCode::INTERNAL_SERVER_ERROR);
    }
    let mut b = Response::builder()
        .status(status)
        .header("Content-Type", mime(name))
        .header("Accept-Ranges", "bytes")
        .header("Content-Length", n.to_string())
        .header("Access-Control-Allow-Origin", "*");
    if status == StatusCode::PARTIAL_CONTENT {
        b = b.header("Content-Range", format!("bytes {start}-{end}/{len}"));
    }
    b.body(body).unwrap()
}

/// Lo que registra el `Builder`: atiende cada petición fuera del hilo
/// principal.
pub fn handle(request: tauri::http::Request<Vec<u8>>, responder: tauri::UriSchemeResponder) {
    std::thread::spawn(move || {
        let resp = match DIR.get() {
            Some(dir) => {
                let range = request
                    .headers()
                    .get("range")
                    .and_then(|v| v.to_str().ok())
                    .map(str::to_owned);
                serve(dir, request.uri().path(), range.as_deref())
            }
            None => empty(StatusCode::SERVICE_UNAVAILABLE),
        };
        responder.respond(resp);
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn solo_nombres_simples() {
        assert!(valid_name("2ieVwl2_egE.mp4"));
        assert!(valid_name("abc-1.webm"));
        for bad in [
            "",
            ".mp4",
            "a.mkv",
            "../a.mp4",
            "a/b.mp4",
            "a\\b.mp4",
            "a..mp4",
            "a b.mp4",
            "C:a.mp4",
            "a.mp4.exe",
        ] {
            assert!(!valid_name(bad), "{bad}");
        }
        assert!(!valid_name(&format!("{}.mp4", "a".repeat(65))));
    }

    #[test]
    fn rangos() {
        assert_eq!(parse_range("bytes=0-99", 1000), Some((0, 99)));
        assert_eq!(parse_range("bytes=900-2000", 1000), Some((900, 999)));
        assert_eq!(parse_range("bytes=-100", 1000), Some((900, 999)));
        assert_eq!(parse_range("bytes=0-", 1000), Some((0, 999)));
        assert_eq!(parse_range("bytes=0-", 10 * CHUNK), Some((0, CHUNK - 1)));
        assert_eq!(parse_range("bytes=1000-", 1000), None);
        assert_eq!(parse_range("bytes=5-2", 1000), None);
        assert_eq!(parse_range("bytes=0-1,5-6", 1000), None);
        assert_eq!(parse_range("items=0-1", 1000), None);
        assert_eq!(parse_range("bytes=0-1", 0), None);
    }

    #[test]
    fn sin_rango_un_archivo_grande_no_va_entero() {
        let dir = std::env::temp_dir().join(format!("enn-video-big-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let len = CHUNK + 4096;
        std::fs::write(dir.join("big.mp4"), vec![7u8; len as usize]).unwrap();
        let r = serve(&dir, "/big.mp4", None);
        let _ = std::fs::remove_dir_all(&dir);
        assert_eq!(r.status(), StatusCode::PARTIAL_CONTENT);
        assert_eq!(r.body().len() as u64, CHUNK);
        assert_eq!(
            r.headers()["Content-Range"],
            format!("bytes 0-{}/{len}", CHUNK - 1).as_str()
        );
    }

    #[test]
    fn sirve_el_archivo_y_sus_rangos() {
        let dir = std::env::temp_dir().join(format!("enn-video-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let data: Vec<u8> = (0..=255u8).cycle().take(5000).collect();
        std::fs::write(dir.join("clip.mp4"), &data).unwrap();

        let r = serve(&dir, "/clip.mp4", None);
        assert_eq!(r.status(), StatusCode::OK);
        assert_eq!(r.body(), &data);

        let r = serve(&dir, "/clip.mp4", Some("bytes=100-199"));
        assert_eq!(r.status(), StatusCode::PARTIAL_CONTENT);
        assert_eq!(r.body(), &data[100..200]);
        assert_eq!(r.headers()["content-range"], "bytes 100-199/5000");

        assert_eq!(
            serve(&dir, "/clip.mp4", Some("bytes=9000-")).status(),
            StatusCode::RANGE_NOT_SATISFIABLE
        );
        assert_eq!(
            serve(&dir, "/../clip.mp4", None).status(),
            StatusCode::NOT_FOUND
        );
        assert_eq!(
            serve(&dir, "/nada.mp4", None).status(),
            StatusCode::NOT_FOUND
        );
        let _ = std::fs::remove_dir_all(&dir);
    }
}
