//! Primer arranque y paso desde la 0.1 (Sprint 7, T4).
//!
//! `version.json` en la carpeta de datos dice qué versión de los datos hay.
//! - No existe y no hay datos: **primer arranque** (la interfaz da la
//!   bienvenida).
//! - No existe pero hay datos de antes: se viene de la **0.1** (o de una
//!   compilación de desarrollo). Antes de tocar nada se copian los archivos de
//!   datos a `Respaldo 0.1/` y la interfaz enseña lo nuevo una vez.
//! - Existe y está al día: nada.
//!
//! Los ajustes y la biblioteca se leen con valores por defecto para lo que
//! falte (`#[serde(default)]`), así que la migración es la copia y la marca.
//! Si un archivo de la 0.1 no se puede leer, `load_settings` y compañía ya lo
//! apartan y arrancan de fábrica; la copia queda en el respaldo.

use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};

/// Versión de los datos de esta Enn (1 = 0.1, sin `version.json`).
pub const DATA_VERSION: u32 = 2;
const MARK: &str = "version.json";
const BACKUP: &str = "Respaldo 0.1";
/// Lo que se copia antes de migrar (lo que no se puede volver a generar).
const DATA_FILES: [&str; 6] = [
    "library.json",
    "settings.json",
    "insights.json",
    "prefs.json",
    "download_dir.json",
    "exclusive.json",
];

#[derive(Clone, Debug, Default, Serialize, PartialEq)]
pub struct StartInfo {
    /// no había nada: se da la bienvenida
    pub first_run: bool,
    /// versión de los datos de la que se viene (si se migró ahora)
    pub upgraded_from: Option<u32>,
    /// carpeta con la copia de antes de migrar
    pub backup: Option<String>,
}

#[derive(Serialize, Deserialize)]
struct Mark {
    data: u32,
    app: String,
}

fn read_mark(dir: &Path) -> Option<u32> {
    let s = std::fs::read_to_string(dir.join(MARK)).ok()?;
    serde_json::from_str::<Mark>(&s).ok().map(|m| m.data)
}

fn write_mark(dir: &Path) -> std::io::Result<()> {
    let m = Mark {
        data: DATA_VERSION,
        app: env!("CARGO_PKG_VERSION").to_string(),
    };
    let json = serde_json::to_string_pretty(&m).map_err(std::io::Error::other)?;
    crate::fsutil::write_atomic(&dir.join(MARK), json.as_bytes())
}

/// Carpeta libre para el respaldo: «Respaldo 0.1», o «Respaldo 0.1 (2)»… si ya
/// hay una (nunca se pisa una copia anterior).
fn backup_dir(dir: &Path) -> PathBuf {
    let first = dir.join(BACKUP);
    if !first.exists() {
        return first;
    }
    (2..)
        .map(|n| dir.join(format!("{BACKUP} ({n})")))
        .find(|p| !p.exists())
        .unwrap_or(first)
}

/// Mira la carpeta de datos y hace lo que toque. Nunca falla: si algo no se
/// puede escribir, se anota y Enn arranca igual.
pub fn run(dir: &Path) -> StartInfo {
    match read_mark(dir) {
        Some(v) if v >= DATA_VERSION => return StartInfo::default(),
        _ => {}
    }
    let old: Vec<&str> = DATA_FILES
        .iter()
        .copied()
        .filter(|f| dir.join(f).is_file())
        .collect();
    let mut info = StartInfo::default();
    if old.is_empty() {
        info.first_run = true;
    } else {
        let from = read_mark(dir).unwrap_or(1);
        let to = backup_dir(dir);
        let copied = std::fs::create_dir_all(&to).is_ok()
            && old
                .iter()
                .all(|f| std::fs::copy(dir.join(f), to.join(f)).is_ok());
        if !copied {
            // sin copia no se marca: se volverá a intentar en el próximo arranque
            // ni marca ni novedades (si no, saldrían en cada arranque): se
            // reintenta en el próximo
            crate::player::log_warn("migración: no se pudo copiar los datos de antes");
            return StartInfo::default();
        }
        crate::player::log_msg(&format!(
            "migración: datos de la versión {from} copiados a «{BACKUP}» ({} archivos)",
            old.len()
        ));
        info.upgraded_from = Some(from);
        info.backup = Some(to.to_string_lossy().to_string());
    }
    if let Err(e) = write_mark(dir) {
        crate::player::log_warn(&format!("migración: no se pudo escribir {MARK}: {e}"));
    }
    info
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tmp(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("enn-migrate-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn carpeta_vacia_es_el_primer_arranque() {
        let d = tmp("vacia");
        let i = run(&d);
        assert!(i.first_run);
        assert_eq!(i.upgraded_from, None);
        assert_eq!(read_mark(&d), Some(DATA_VERSION));
        // la segunda vez ya no es primer arranque
        assert_eq!(run(&d), StartInfo::default());
    }

    #[test]
    fn datos_de_la_01_se_copian_antes_de_marcar() {
        let d = tmp("vieja");
        std::fs::write(d.join("library.json"), b"[1,2]").unwrap();
        std::fs::write(d.join("settings.json"), b"{\"volume\":0.5}").unwrap();
        let i = run(&d);
        assert!(!i.first_run);
        assert_eq!(i.upgraded_from, Some(1));
        let b = PathBuf::from(i.backup.unwrap());
        assert_eq!(b, d.join(BACKUP));
        assert_eq!(std::fs::read(b.join("library.json")).unwrap(), b"[1,2]");
        assert_eq!(
            std::fs::read(b.join("settings.json")).unwrap(),
            b"{\"volume\":0.5}"
        );
        // los originales siguen donde estaban
        assert!(d.join("library.json").is_file());
        assert_eq!(run(&d), StartInfo::default());
    }

    #[test]
    fn un_respaldo_anterior_no_se_pisa() {
        let d = tmp("dos");
        std::fs::create_dir_all(d.join(BACKUP)).unwrap();
        std::fs::write(d.join(BACKUP).join("library.json"), b"viejo").unwrap();
        std::fs::write(d.join("library.json"), b"nuevo").unwrap();
        let i = run(&d);
        let b = PathBuf::from(i.backup.unwrap());
        assert_eq!(b, d.join(format!("{BACKUP} (2)")));
        assert_eq!(
            std::fs::read(d.join(BACKUP).join("library.json")).unwrap(),
            b"viejo"
        );
        assert_eq!(std::fs::read(b.join("library.json")).unwrap(), b"nuevo");
    }

    #[test]
    fn marca_daniada_cuenta_como_datos_viejos() {
        let d = tmp("marca");
        std::fs::write(d.join(MARK), b"no es json").unwrap();
        std::fs::write(d.join("prefs.json"), b"{}").unwrap();
        let i = run(&d);
        assert_eq!(i.upgraded_from, Some(1));
        assert_eq!(read_mark(&d), Some(DATA_VERSION));
    }
}
