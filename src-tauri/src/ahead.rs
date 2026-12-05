//! Decodificado por adelantado (2026-12-04).
//!
//! Antes, la llamada de audio leía el archivo y lo decodificaba ella misma:
//! si el disco tardaba (o Windows apartaba el hilo a mitad de una lectura), la
//! llamada llegaba tarde y se oía un corte. El registro de cortes lo vio en una
//! canción entera (10 llamadas de 41 a 112 ms) aunque decodificarla sola tarda
//! 0,6 ms en el peor caso.
//!
//! Ahora, como hacen los reproductores de escritorio, un hilo aparte lee y
//! decodifica ~1,5 s por delante y lo deja en un anillo sin cerrojos. La
//! llamada de audio solo copia de memoria: nunca toca el disco, no reserva y
//! nunca espera. Si el hilo se quedara atrás, la llamada da silencio y sigue
//! (no se tapa con la pista siguiente ni se da por acabada).

use std::cell::UnsafeCell;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Arc;
use std::time::Duration;

use crate::decode::Decoder;

/// Segundos decodificados que el hilo mantiene por delante de lo que suena.
const AHEAD_S: f64 = 1.5;
/// Lo que se decodifica antes de entregar la pista al motor (en el hilo que
/// la abre, nunca en el de audio), para que el arranque no empiece en vacío.
const PREFILL_S: f64 = 0.35;
/// Frames que el hilo decodifica de una vez.
const CHUNK_FRAMES: usize = 4096;
/// Sin `gen` atendida aún o sin fin de archivo.
const NONE: u64 = u64::MAX;

/// Anillo de un productor (el hilo que decodifica) y un consumidor (la llamada
/// de audio). `head` y `tail` cuentan muestras desde el principio y nunca
/// vuelven atrás; la posición en `buf` es el contador módulo `cap`.
struct Ring {
    buf: Box<[UnsafeCell<f32>]>,
    cap: u64,
    /// Muestras escritas (solo las mueve el productor).
    head: AtomicU64,
    /// Muestras leídas (solo las mueve el consumidor).
    tail: AtomicU64,
    /// Búsquedas pedidas por el consumidor; el productor las atiende en orden.
    gen: AtomicU64,
    /// Segundos de la última búsqueda pedida (bits de un `f64`).
    seek_secs: AtomicU64,
    /// Última búsqueda que el productor ya hizo.
    done_gen: AtomicU64,
    /// `head` en el momento de hacerla: lo de antes es audio viejo.
    start_at: AtomicU64,
    /// `gen` en la que el decodificador se agotó (NONE = aún no).
    eof_gen: AtomicU64,
    /// El consumidor sigue vivo; si no, el hilo termina.
    alive: AtomicBool,
}

// SAFETY: cada hueco de `buf` lo escribe solo el productor mientras está libre
// (entre `head` y `tail + cap`) y lo lee solo el consumidor mientras está lleno
// (entre `tail` y `head`). Las publicaciones van con Release/Acquire sobre
// `head` y `tail`, así que nunca se lee y escribe el mismo hueco a la vez.
unsafe impl Sync for Ring {}
unsafe impl Send for Ring {}

impl Ring {
    fn new(cap: u64) -> Ring {
        Ring {
            buf: (0..cap).map(|_| UnsafeCell::new(0.0)).collect(),
            cap,
            head: AtomicU64::new(0),
            tail: AtomicU64::new(0),
            gen: AtomicU64::new(0),
            seek_secs: AtomicU64::new(0f64.to_bits()),
            done_gen: AtomicU64::new(0),
            start_at: AtomicU64::new(0),
            eof_gen: AtomicU64::new(NONE),
            alive: AtomicBool::new(true),
        }
    }
}

/// Lo que guarda el productor entre vueltas.
struct Producer {
    dec: Decoder,
    gen: u64,
    eof: bool,
    tmp: Vec<f32>,
}

enum Step {
    /// Escribió algo: puede seguir sin esperar.
    Wrote,
    /// Anillo lleno o archivo acabado: toca esperar.
    Idle,
}

impl Producer {
    /// Una vuelta: atiende una búsqueda pendiente y decodifica un trozo si cabe.
    fn step(&mut self, ring: &Ring) -> Step {
        let g = ring.gen.load(Ordering::Acquire);
        if g != self.gen {
            let secs = f64::from_bits(ring.seek_secs.load(Ordering::Acquire));
            // si la búsqueda falla, se sigue desde donde estaba (como antes)
            self.dec.seek_to(secs);
            self.gen = g;
            self.eof = false;
            ring.start_at
                .store(ring.head.load(Ordering::Relaxed), Ordering::Relaxed);
            ring.done_gen.store(g, Ordering::Release);
        }
        if self.eof {
            return Step::Idle;
        }
        let head = ring.head.load(Ordering::Relaxed);
        let tail = ring.tail.load(Ordering::Acquire);
        let free = ring.cap - (head - tail);
        let want = (free as usize).min(CHUNK_FRAMES * 2) & !1;
        if want < 2 {
            return Step::Idle;
        }
        let got = self.dec.pull_stereo(&mut self.tmp[..want]) * 2;
        if got == 0 {
            self.eof = true;
            ring.eof_gen.store(self.gen, Ordering::Release);
            return Step::Idle;
        }
        for (i, v) in self.tmp[..got].iter().enumerate() {
            let k = ((head + i as u64) % ring.cap) as usize;
            // SAFETY: el hueco está libre (ver `unsafe impl Sync`).
            unsafe { *ring.buf[k].get() = *v };
        }
        ring.head.store(head + got as u64, Ordering::Release);
        Step::Wrote
    }
}

enum Inner {
    /// Sin hilo: decodifica al pedir, como antes. Para las pruebas del motor,
    /// que necesitan un resultado exacto e inmediato.
    Inline(Decoder),
    Thread {
        ring: Arc<Ring>,
        /// Copia local de `gen` (solo la cambia el consumidor).
        gen: u64,
        /// Ya saltó el audio viejo de la búsqueda `gen`.
        synced: bool,
    },
}

/// Pista que el motor reproduce: el decodificador detrás de un anillo.
pub struct Ahead {
    inner: Inner,
    pub sample_rate: u32,
    pub n_frames: Option<u64>,
    pub bits_per_sample: Option<u32>,
    pub file_bytes: Option<u64>,
    pub served_frames: u64,
}

impl Ahead {
    fn with(inner: Inner, d: &Decoder) -> Ahead {
        Ahead {
            inner,
            sample_rate: d.sample_rate,
            n_frames: d.n_frames,
            bits_per_sample: d.bits_per_sample,
            file_bytes: d.file_bytes,
            served_frames: 0,
        }
    }

    /// Sin hilo (pruebas): mismo comportamiento que el decodificador a secas.
    pub fn inline(dec: Decoder) -> Ahead {
        Ahead {
            sample_rate: dec.sample_rate,
            n_frames: dec.n_frames,
            bits_per_sample: dec.bits_per_sample,
            file_bytes: dec.file_bytes,
            served_frames: 0,
            inner: Inner::Inline(dec),
        }
    }

    /// Lanza el hilo que decodifica por delante. Llena antes ~0,35 s aquí
    /// mismo (este hilo no es el de audio) para que la pista no arranque vacía.
    pub fn spawn(dec: Decoder) -> Ahead {
        let sr = dec.sample_rate.max(1) as f64;
        let cap = ((AHEAD_S * sr) as u64 * 2).max(CHUNK_FRAMES as u64 * 4);
        let ring = Arc::new(Ring::new(cap));
        let a = Ahead::with(
            Inner::Thread {
                ring: ring.clone(),
                gen: 0,
                synced: true,
            },
            &dec,
        );
        let mut p = Producer {
            dec,
            gen: 0,
            eof: false,
            tmp: vec![0.0; CHUNK_FRAMES * 2],
        };
        let prefill = (PREFILL_S * sr) as u64 * 2;
        while ring.head.load(Ordering::Relaxed) < prefill {
            if let Step::Idle = p.step(&ring) {
                break;
            }
        }
        let r2 = ring.clone();
        let spawned = std::thread::Builder::new()
            .name("enn-decodifica".into())
            .spawn(move || {
                crate::jobs::raise_decode_thread();
                while r2.alive.load(Ordering::Acquire) {
                    if let Step::Idle = p.step(&r2) {
                        std::thread::sleep(Duration::from_millis(20));
                    }
                }
            });
        if spawned.is_err() {
            // sin hilo no hay forma de seguir decodificando: lo que quede en el
            // anillo suena y luego la pista acaba (mejor que colgar el motor)
            ring.eof_gen.store(0, Ordering::Release);
        }
        a
    }

    pub fn duration(&self) -> Option<f64> {
        self.n_frames
            .map(|n| n as f64 / self.sample_rate.max(1) as f64)
    }

    /// Fin real: el decodificador se agotó y ya se sirvió todo lo decodificado.
    pub fn eof(&self) -> bool {
        match &self.inner {
            Inner::Inline(d) => d.eof,
            Inner::Thread { ring, gen, synced } => {
                *synced
                    && ring.eof_gen.load(Ordering::Acquire) == *gen
                    && ring.tail.load(Ordering::Relaxed) == ring.head.load(Ordering::Acquire)
            }
        }
    }

    /// Copia hasta `out.len()/2` frames estéreo. Nunca espera ni reserva.
    /// Devuelve 0 tanto al acabar como si el hilo va atrasado: distinguir con
    /// [`Ahead::eof`].
    pub fn pull_stereo(&mut self, out: &mut [f32]) -> usize {
        let frames = match &mut self.inner {
            Inner::Inline(d) => return pull_inline(d, out, &mut self.served_frames),
            Inner::Thread { ring, gen, synced } => {
                if !*synced {
                    if ring.done_gen.load(Ordering::Acquire) != *gen {
                        return 0; // la búsqueda aún no está hecha
                    }
                    // salta lo decodificado antes de la búsqueda
                    let start = ring.start_at.load(Ordering::Relaxed);
                    ring.tail.store(start, Ordering::Release);
                    *synced = true;
                }
                let tail = ring.tail.load(Ordering::Relaxed);
                let head = ring.head.load(Ordering::Acquire);
                let n = ((head - tail) as usize).min(out.len()) & !1;
                for (i, o) in out[..n].iter_mut().enumerate() {
                    let k = ((tail + i as u64) % ring.cap) as usize;
                    // SAFETY: el hueco está lleno (ver `unsafe impl Sync`).
                    *o = unsafe { *ring.buf[k].get() };
                }
                ring.tail.store(tail + n as u64, Ordering::Release);
                n / 2
            }
        };
        self.served_frames += frames as u64;
        frames
    }

    /// Busca `secs`. Con hilo no espera: el hilo hace la búsqueda y, mientras
    /// tanto, la pista da silencio (unas decenas de ms).
    pub fn seek_to(&mut self, secs: f64) -> Option<f64> {
        let mut s = secs.max(0.0);
        if let Some(dur) = self.duration() {
            s = s.min(dur);
        }
        match &mut self.inner {
            Inner::Inline(d) => {
                let r = d.seek_to(secs);
                if r.is_some() {
                    self.served_frames = d.served_frames;
                }
                r
            }
            Inner::Thread { ring, gen, synced } => {
                ring.seek_secs.store(s.to_bits(), Ordering::Relaxed);
                *gen += 1;
                ring.gen.store(*gen, Ordering::Release);
                *synced = false;
                self.served_frames = (s * self.sample_rate as f64) as u64;
                Some(s)
            }
        }
    }
}

fn pull_inline(d: &mut Decoder, out: &mut [f32], served: &mut u64) -> usize {
    let n = d.pull_stereo(out);
    *served += n as u64;
    n
}

impl Drop for Ahead {
    fn drop(&mut self) {
        if let Inner::Thread { ring, .. } = &self.inner {
            ring.alive.store(false, Ordering::Release);
        }
    }
}

impl From<Decoder> for Ahead {
    fn from(d: Decoder) -> Ahead {
        Ahead::inline(d)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Instant;

    /// WAV mono de `n` muestras con una rampa conocida (valor = índice).
    fn ramp_wav(name: &str, sr: u32, n: usize) -> std::path::PathBuf {
        let p = std::env::temp_dir().join(format!("enn-ahead-{name}-{}.wav", std::process::id()));
        let mut b: Vec<u8> = Vec::new();
        let data = (n * 2) as u32;
        b.extend_from_slice(b"RIFF");
        b.extend_from_slice(&(36 + data).to_le_bytes());
        b.extend_from_slice(b"WAVEfmt ");
        b.extend_from_slice(&16u32.to_le_bytes());
        b.extend_from_slice(&1u16.to_le_bytes());
        b.extend_from_slice(&1u16.to_le_bytes());
        b.extend_from_slice(&sr.to_le_bytes());
        b.extend_from_slice(&(sr * 2).to_le_bytes());
        b.extend_from_slice(&2u16.to_le_bytes());
        b.extend_from_slice(&16u16.to_le_bytes());
        b.extend_from_slice(b"data");
        b.extend_from_slice(&data.to_le_bytes());
        for i in 0..n {
            b.extend_from_slice(&((i % 30000) as i16).to_le_bytes());
        }
        std::fs::write(&p, b).unwrap();
        p
    }

    /// Lee todo como haría la llamada de audio, esperando un poco si el hilo
    /// va atrasado (la llamada real daría silencio).
    fn drain(a: &mut Ahead, block: usize) -> Vec<f32> {
        let mut all = Vec::new();
        let mut buf = vec![0.0f32; block * 2];
        let t0 = Instant::now();
        while !a.eof() {
            let n = a.pull_stereo(&mut buf);
            all.extend_from_slice(&buf[..n * 2]);
            if n == 0 {
                std::thread::sleep(Duration::from_millis(1));
            }
            assert!(t0.elapsed() < Duration::from_secs(20), "no acaba");
        }
        all
    }

    #[test]
    fn con_hilo_da_lo_mismo_que_sin_hilo() {
        let p = ramp_wav("igual", 8000, 8000 * 5);
        let (d1, _) = Decoder::open(&p).unwrap();
        let (d2, _) = Decoder::open(&p).unwrap();
        let mut a = Ahead::inline(d1);
        let mut b = Ahead::spawn(d2);
        let x = drain(&mut a, 480);
        let y = drain(&mut b, 480);
        assert_eq!(x.len(), 8000 * 5 * 2);
        assert_eq!(x, y, "el anillo no pierde ni repite muestras");
        assert_eq!(b.served_frames, 8000 * 5);
        let _ = std::fs::remove_file(p);
    }

    #[test]
    fn llena_antes_de_entregar_la_pista() {
        let p = ramp_wav("prefill", 8000, 8000 * 5);
        let (d, _) = Decoder::open(&p).unwrap();
        let mut a = Ahead::spawn(d);
        // nada más crearla ya hay al menos 0,3 s listos sin esperar al hilo
        let mut buf = vec![0.0f32; 2400 * 2];
        assert_eq!(a.pull_stereo(&mut buf), 2400);
        let _ = std::fs::remove_file(p);
    }

    #[test]
    fn buscar_salta_el_audio_viejo() {
        let sr = 8000;
        let p = ramp_wav("seek", sr, sr as usize * 4);
        let (d, _) = Decoder::open(&p).unwrap();
        let mut a = Ahead::spawn(d);
        let mut buf = vec![0.0f32; 100 * 2];
        assert_eq!(a.pull_stereo(&mut buf), 100);
        assert_eq!(a.seek_to(2.0), Some(2.0));
        assert!(!a.eof(), "buscar no es acabar");
        // hasta que el hilo busca da 0 (silencio), luego el audio de los 2 s
        let t0 = Instant::now();
        let n = loop {
            let n = a.pull_stereo(&mut buf);
            if n > 0 {
                break n;
            }
            assert!(
                t0.elapsed() < Duration::from_secs(5),
                "no llega la búsqueda"
            );
            std::thread::sleep(Duration::from_millis(1));
        };
        assert!(n > 0);
        let want = ((2 * sr) % 30000) as f32 / 32768.0;
        assert!(
            (buf[0] - want).abs() < 1e-3,
            "empieza en 2 s: {} vs {want}",
            buf[0]
        );
        assert_eq!(a.served_frames, 2 * sr as u64 + n as u64);
        let _ = std::fs::remove_file(p);
    }

    #[test]
    fn soltar_la_pista_para_el_hilo() {
        let p = ramp_wav("drop", 8000, 8000 * 60);
        let (d, _) = Decoder::open(&p).unwrap();
        let a = Ahead::spawn(d);
        let ring = match &a.inner {
            Inner::Thread { ring, .. } => ring.clone(),
            _ => unreachable!(),
        };
        drop(a);
        let t0 = Instant::now();
        while Arc::strong_count(&ring) > 1 {
            assert!(t0.elapsed() < Duration::from_secs(5), "el hilo no termina");
            std::thread::sleep(Duration::from_millis(5));
        }
        let _ = std::fs::remove_file(p);
    }
}
