//! Actualizaciones de Enn (Sprint 7, T5), como Spotify: se busca a los 30 s de
//! abrir y cada 6 h; si hay versión nueva se baja en silencio y se comprueba
//! su firma (claves propias; la pública va en `tauri.conf.json`). Entonces
//! sale un punto en Ajustes y «Reiniciar para actualizar». **Nunca** se
//! instala ni se reinicia sola: la música no se corta.
//!
//! El canal beta lee `latest.json` de la publicación fija `canal-beta` del
//! repositorio (las *pre-release* no salen en «latest» de GitHub).

use serde::Serialize;
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_updater::{Update, UpdaterExt};

const FIRST_CHECK: Duration = Duration::from_secs(30);
const EVERY: Duration = Duration::from_secs(6 * 3600);

#[derive(Default)]
pub struct UpdateState {
    inner: Mutex<Inner>,
}

#[derive(Default)]
struct Inner {
    /// versión nueva ya bajada y comprobada, lista para instalar; el
    /// instalador espera en un archivo (no en memoria: Enn puede pasar semanas
    /// en la bandeja con él esperando)
    ready: Option<(Update, PathBuf)>,
    checking: bool,
    last_check: Option<u64>,
    last_error: Option<String>,
}

/// Para Ajustes → Acerca de.
#[derive(Clone, Debug, Serialize, PartialEq)]
pub struct Status {
    pub current: String,
    /// versión lista para instalar
    pub ready: Option<String>,
    pub notes: Option<String>,
    pub checking: bool,
    pub last_check: Option<u64>,
    pub error: Option<String>,
}

/// Dónde espera el instalador bajado.
fn staged_path(version: &str) -> PathBuf {
    let safe: String = version
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-'))
        .collect();
    std::env::temp_dir().join(format!("enn-update-{safe}.bin"))
}

/// Mensaje de `check_and_download` cuando ya hay una búsqueda en marcha (la
/// interfaz lo trata como «buscando», no como un fallo).
pub const BUSY: &str = "ya se está buscando";

fn now_secs() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

pub fn status(app: &AppHandle) -> Status {
    let st = app.state::<UpdateState>();
    let i = st.inner.lock().unwrap();
    Status {
        current: app.package_info().version.to_string(),
        ready: i.ready.as_ref().map(|(u, _)| u.version.clone()),
        notes: i.ready.as_ref().and_then(|(u, _)| u.body.clone()),
        checking: i.checking,
        last_check: i.last_check,
        error: i.last_error.clone(),
    }
}

/// Busca y, si hay versión nueva, la baja. `Ok(Some(versión))` si queda lista.
pub async fn check_and_download(app: &AppHandle) -> Result<Option<String>, String> {
    let st = app.state::<UpdateState>();
    {
        let mut i = st.inner.lock().unwrap();
        if let Some((u, _)) = &i.ready {
            return Ok(Some(u.version.clone()));
        }
        if i.checking {
            return Err(BUSY.into());
        }
        i.checking = true;
    }
    let found = async {
        let up = app.updater().map_err(|e| e.to_string())?;
        let Some(u) = up.check().await.map_err(|e| e.to_string())? else {
            return Ok(None);
        };
        // la firma se comprueba aquí: si no coincide, error y no se guarda nada
        let bytes = u
            .download(|_, _| {}, || {})
            .await
            .map_err(|e| e.to_string())?;
        let file = staged_path(&u.version);
        std::fs::write(&file, &bytes).map_err(|e| format!("no se pudo guardar: {e}"))?;
        Ok::<_, String>(Some((u, file)))
    }
    .await;
    let mut i = st.inner.lock().unwrap();
    i.checking = false;
    i.last_check = Some(now_secs());
    match found {
        Ok(Some((u, file))) => {
            let v = u.version.clone();
            i.ready = Some((u, file));
            i.last_error = None;
            drop(i);
            crate::player::log_msg(&format!("actualización {v} bajada: lista para instalar"));
            let _ = app.emit("update://ready", &v);
            Ok(Some(v))
        }
        Ok(None) => {
            i.last_error = None;
            Ok(None)
        }
        Err(e) => {
            i.last_error = Some(e.clone());
            drop(i);
            crate::player::log_warn(&format!("buscar actualización: {e}"));
            Err(e)
        }
    }
}

/// Instala la versión bajada y reinicia (solo cuando lo pide el usuario). Si
/// falla, la actualización sigue lista y la música solo queda en pausa.
pub fn install(app: &AppHandle) -> Result<(), String> {
    let st = app.state::<UpdateState>();
    let (u, file) = st
        .inner
        .lock()
        .unwrap()
        .ready
        .clone()
        .ok_or("no hay ninguna actualización lista")?;
    let bytes = std::fs::read(&file).map_err(|e| {
        // el archivo desapareció (limpieza de temporales): se vuelve a bajar
        st.inner.lock().unwrap().ready = None;
        format!("el instalador ya no está ({e}); vuelve a buscar")
    })?;
    crate::player::log_msg(&format!("instalando la actualización {}", u.version));
    app.state::<crate::player::Player>().pause_all();
    // en Windows el instalador cierra Enn y lo vuelve a abrir al acabar
    if let Err(e) = u.install(bytes) {
        crate::player::log_warn(&format!("instalar la actualización: {e}"));
        return Err(e.to_string());
    }
    let _ = std::fs::remove_file(&file);
    app.restart();
}

/// Búsqueda automática (no en las compilaciones de desarrollo).
pub fn start(app: AppHandle) {
    if cfg!(debug_assertions) {
        return;
    }
    let _ = std::thread::Builder::new()
        .name("enn-updates".into())
        .spawn(move || {
            std::thread::sleep(FIRST_CHECK);
            loop {
                let _ = tauri::async_runtime::block_on(check_and_download(&app));
                std::thread::sleep(EVERY);
            }
        });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn el_instalador_espera_en_temporales_con_un_nombre_limpio() {
        let p = staged_path("0.2.0-beta.2");
        assert!(p.starts_with(std::env::temp_dir()));
        assert!(p.ends_with("enn-update-0.2.0-beta.2.bin"));
        // nada de rutas ni separadores que vengan del servidor
        let q = staged_path(r"..\..\x/y 0.3");
        assert_eq!(q.parent(), Some(std::env::temp_dir().as_path()));
        assert!(q.ends_with("enn-update-....xy0.3.bin"));
    }
}
