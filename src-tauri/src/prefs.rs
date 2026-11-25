//! Preferencias de la interfaz (Sprint 5, T1).
//!
//! `ui/prefs.js` guarda aquí su almacén entero: un objeto JSON con las
//! preferencias del esquema y, tal cual, las claves que esta versión no conoce
//! (de una versión futura). El motor no interpreta nada: solo lo conserva.
//!
//! Va en su propio archivo (`prefs.json`) y no dentro de `settings.json`:
//! `settings_set` reescribe `settings.json` entero con los ajustes de audio que
//! le manda la interfaz, y compartir el archivo obligaría a un cerrojo y a una
//! mezcla en cada cambio de volumen para no borrar las preferencias.

use serde_json::{Map, Value};
use std::path::Path;

/// Tope de tamaño: las preferencias son unas pocas decenas de claves.
pub const MAX_BYTES: usize = 256 * 1024;

/// Lee `prefs.json`. Sin archivo → vacío. Dañado o que no sea un objeto → se
/// aparta (no se pierde) y se empieza vacío.
pub fn load(path: &Path) -> Map<String, Value> {
    let Ok(text) = std::fs::read_to_string(path) else {
        return Map::new();
    };
    match serde_json::from_str::<Value>(&text) {
        Ok(Value::Object(m)) => m,
        other => {
            let why = match other {
                Err(e) => e.to_string(),
                Ok(_) => "no es un objeto".into(),
            };
            let moved = crate::fsutil::quarantine(path);
            crate::player::log_error(&format!(
                "prefs.json no se pudo leer ({why}); apartado en {moved:?}"
            ));
            Map::new()
        }
    }
}

/// Guarda el almacén de forma atómica. Rechaza lo que pase de `MAX_BYTES`.
pub fn save(path: &Path, prefs: &Map<String, Value>) -> Result<(), String> {
    let text = serde_json::to_string_pretty(prefs).map_err(|e| e.to_string())?;
    if text.len() > MAX_BYTES {
        return Err(format!(
            "preferencias demasiado grandes ({} bytes)",
            text.len()
        ));
    }
    crate::fsutil::write_atomic(path, text.as_bytes()).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use std::path::PathBuf;

    fn dir(tag: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("enn-prefs-{tag}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(&d).unwrap();
        d
    }

    fn obj(v: Value) -> Map<String, Value> {
        v.as_object().unwrap().clone()
    }

    #[test]
    fn sin_archivo_es_vacio() {
        let d = dir("vacio");
        assert!(load(&d.join("prefs.json")).is_empty());
    }

    #[test]
    fn ida_y_vuelta_conserva_claves_desconocidas() {
        let d = dir("ida");
        let p = d.join("prefs.json");
        let m = obj(json!({
            "shell.mode": "studio",
            "idle.ms": 5000,
            "library.sortRev": true,
            "algo.de.una.version.futura": { "x": [1, 2, 3] }
        }));
        save(&p, &m).unwrap();
        assert_eq!(load(&p), m);
    }

    #[test]
    fn danado_se_aparta_y_empieza_vacio() {
        let d = dir("danado");
        let p = d.join("prefs.json");
        std::fs::write(&p, "{ esto no es json").unwrap();
        assert!(load(&p).is_empty());
        assert!(!p.exists(), "el dañado se aparta, no se queda donde estaba");
        let apartados = std::fs::read_dir(&d)
            .unwrap()
            .filter_map(|e| e.ok())
            .filter(|e| {
                e.file_name()
                    .to_string_lossy()
                    .starts_with("prefs.json.dañado-")
            })
            .count();
        assert_eq!(apartados, 1);
    }

    #[test]
    fn json_que_no_es_objeto_se_aparta() {
        let d = dir("lista");
        let p = d.join("prefs.json");
        std::fs::write(&p, "[1, 2, 3]").unwrap();
        assert!(load(&p).is_empty());
        assert!(!p.exists());
    }

    #[test]
    fn demasiado_grande_se_rechaza_y_no_toca_el_archivo() {
        let d = dir("grande");
        let p = d.join("prefs.json");
        let bueno = obj(json!({ "shell.mode": "simple" }));
        save(&p, &bueno).unwrap();
        let enorme = obj(json!({ "x": "a".repeat(MAX_BYTES) }));
        assert!(save(&p, &enorme).is_err());
        assert_eq!(load(&p), bueno);
    }
}
