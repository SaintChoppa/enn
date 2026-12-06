//! Sprint 7, T1: «Copiar diagnóstico». Junta en un texto lo que hace falta
//! para entender un fallo, **sin nada personal**: ni rutas, ni títulos, ni
//! el nombre del dispositivo de audio (los auriculares Bluetooth suelen
//! llevar el nombre de su dueño). Nunca se envía: la interfaz lo copia al
//! portapapeles y el usuario lo pega donde quiera.

use crate::logfile;

/// Lo que se cuenta en el diagnóstico.
#[derive(Debug, Default)]
pub struct Info {
    pub version: String,
    pub os: String,
    pub threads: usize,
    /// `true`: el usuario eligió una salida; `false`: la predeterminada.
    pub chosen_device: bool,
    pub exclusive: bool,
    pub sample_rate: Option<u32>,
    /// ¿El hilo de audio entró en la prioridad multimedia de Windows (MMCSS)?
    /// `None` = aún no ha sonado nada.
    pub mmcss: Option<bool>,
    pub audio_calls: u64,
    pub audio_late: u64,
    pub audio_max_us: u64,
    pub audio_p99_us: u64,
    pub tracks: usize,
    pub videos: usize,
    pub video_bytes: u64,
    /// Pares clave → valor que manda la interfaz (modo, fondo, calidad…).
    /// Se tapan igual que el registro.
    pub ui: Vec<(String, String)>,
    pub recent: Vec<String>,
}

/// «Microsoft Windows [Versión 10.0.26200.7171]» → «Windows 11 (10.0.26200.7171)».
/// Solo se usa en Windows (y en las pruebas): en la CI de Linux no cuenta.
#[cfg_attr(not(windows), allow(dead_code))]
pub fn os_from_ver(ver: &str) -> String {
    let num: String = ver
        .split(|c: char| !(c.is_ascii_digit() || c == '.'))
        .find(|t| t.matches('.').count() >= 2)
        .unwrap_or("")
        .to_string();
    let build: u32 = num
        .split('.')
        .nth(2)
        .and_then(|b| b.parse().ok())
        .unwrap_or(0);
    let name = match build {
        0 => "Windows",
        b if b >= 22000 => "Windows 11",
        _ => "Windows 10",
    };
    if num.is_empty() {
        name.to_string()
    } else {
        format!("{name} ({num})")
    }
}

/// Versión de Windows (con `ver`, sin ventana de consola).
pub fn os_version() -> String {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        if let Ok(out) = std::process::Command::new("cmd")
            .args(["/c", "ver"])
            .creation_flags(0x0800_0000) // CREATE_NO_WINDOW
            .output()
        {
            return os_from_ver(&String::from_utf8_lossy(&out.stdout));
        }
        "Windows".into()
    }
    #[cfg(not(windows))]
    {
        std::env::consts::OS.into()
    }
}

fn mb(b: u64) -> String {
    format!("{:.0} MB", b as f64 / (1024.0 * 1024.0))
}

/// El texto que se copia.
pub fn format(i: &Info) -> String {
    let mut s = String::new();
    s.push_str("Diagnóstico de Enn\n");
    s.push_str(&format!("Versión: {}\n", i.version));
    s.push_str(&format!("Sistema: {} · {} hilos\n", i.os, i.threads));
    s.push_str(&format!(
        "Audio: salida {} · {}{}{}\n",
        if i.chosen_device {
            "elegida"
        } else {
            "predeterminada"
        },
        if i.exclusive {
            "exclusiva"
        } else {
            "compartida"
        },
        i.sample_rate
            .map(|r| format!(" · {r} Hz"))
            .unwrap_or_default(),
        match i.mmcss {
            Some(true) => " · prioridad multimedia",
            Some(false) => " · sin prioridad multimedia",
            None => "",
        }
    ));
    s.push_str(&format!(
        "Cortes de audio: {} de {} llamadas · máx {} µs · p99 {} µs\n",
        i.audio_late, i.audio_calls, i.audio_max_us, i.audio_p99_us
    ));
    s.push_str(&format!(
        "Biblioteca: {} pistas · videos: {} ({})\n",
        i.tracks,
        i.videos,
        mb(i.video_bytes)
    ));
    for (k, v) in &i.ui {
        s.push_str(&format!("{}: {}\n", logfile::redact(k), logfile::redact(v)));
    }
    if i.recent.is_empty() {
        s.push_str("Avisos recientes: ninguno\n");
    } else {
        s.push_str(&format!("Avisos recientes ({}):\n", i.recent.len()));
        for l in &i.recent {
            s.push_str(&format!("  {l}\n"));
        }
    }
    s
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn nombre_de_windows_por_compilacion() {
        assert_eq!(
            os_from_ver("\r\nMicrosoft Windows [Versión 10.0.26200.7171]\r\n"),
            "Windows 11 (10.0.26200.7171)"
        );
        assert_eq!(
            os_from_ver("Microsoft Windows [Version 10.0.19045.5737]"),
            "Windows 10 (10.0.19045.5737)"
        );
        assert_eq!(os_from_ver("algo raro"), "Windows");
    }

    #[test]
    fn diagnostico_completo_y_sin_nada_personal() {
        let i = Info {
            version: "0.2.0-beta.1".into(),
            os: "Windows 11 (10.0.26200.7171)".into(),
            threads: 12,
            chosen_device: true,
            exclusive: false,
            sample_rate: Some(48000),
            mmcss: Some(true),
            audio_calls: 1000,
            audio_late: 2,
            audio_max_us: 900,
            audio_p99_us: 300,
            tracks: 114,
            videos: 3,
            video_bytes: 30 * 1024 * 1024,
            ui: vec![
                ("Modo".into(), "Simple".into()),
                ("Canción".into(), r"C:\Users\ana\Música\x.mp3".into()),
            ],
            recent: vec!["[1] [WARN] algo".into()],
        };
        let s = format(&i);
        assert!(s.contains("Versión: 0.2.0-beta.1"));
        assert!(s.contains("Windows 11"));
        assert!(s.contains("salida elegida · compartida · 48000 Hz · prioridad multimedia"));
        assert!(s.contains("Cortes de audio: 2 de 1000"));
        assert!(s.contains("114 pistas · videos: 3 (30 MB)"));
        assert!(s.contains("Modo: Simple"));
        assert!(s.contains("Canción: <ruta>"));
        assert!(!s.contains("ana"));
        assert!(s.contains("Avisos recientes (1):\n  [1] [WARN] algo"));
    }

    #[test]
    fn sin_avisos() {
        let s = format(&Info::default());
        assert!(s.contains("Avisos recientes: ninguno"));
        assert!(s.contains("salida predeterminada · compartida\n"));
    }
}
