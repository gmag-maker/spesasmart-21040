// Geometria e decodifica del lettore della scrittura a mano: funzioni pure, senza browser.
// I modelli (PP-OCRv6 di PaddleOCR, Apache 2.0) trovano le scritte nella foto e le leggono una a una.

import CARATTERI from './caratteri.json';
import type { RigaLavagna } from './lavagna';

export interface Immagine {
  dati: Uint8ClampedArray; // RGBA
  w: number;
  h: number;
}

/** Riquadro ruotato: centro, larghezza (lungo la scritta), altezza, angolo in radianti. */
export interface Riquadro { cx: number; cy: number; w: number; h: number; a: number }

export interface Lettura { testo: string; fiducia: number; corrette: string[] }

export interface Pezzo extends Riquadro, Lettura {}

const LATO_RICERCA = 1024;
const ALTEZZA_RIGA = 48;
const LARGHEZZA_MAX = 1600;
const SCARTO_MASSIMO = -2.5; // quanto può essere peggiore, per lettera, della lettura libera
const VANTAGGIO_INIZIO = 1;
const DISTACCO = 0.25; // vantaggio minimo sul secondo prodotto

/** Copia bilineare di un riquadro ruotato, nel formato dei modelli (BGR, da -1 a 1, canali separati). */
function campiona(img: Immagine, r: Riquadro, w: number, h: number, larghezzaUtile = w): Float32Array {
  const out = new Float32Array(3 * w * h);
  const cos = Math.cos(r.a), sin = Math.sin(r.a);
  const sx = r.w / larghezzaUtile, sy = r.h / h;
  // rimpicciolendo si fa la media di più punti, altrimenti i tratti sottili spariscono
  const n = Math.max(1, Math.min(4, Math.round(Math.max(sx, sy))));
  const d = img.dati;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < larghezzaUtile; x++) {
      let R = 0, G = 0, B = 0;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const u = (x + (i + 0.5) / n) * sx - r.w / 2;
        const v = (y + (j + 0.5) / n) * sy - r.h / 2;
        const px = Math.min(img.w - 1.001, Math.max(0, r.cx + u * cos - v * sin - 0.5));
        const py = Math.min(img.h - 1.001, Math.max(0, r.cy + u * sin + v * cos - 0.5));
        const x0 = px | 0, y0 = py | 0, fx = px - x0, fy = py - y0;
        const p = (y0 * img.w + x0) * 4, q = p + img.w * 4;
        const a = (1 - fx) * (1 - fy), b = fx * (1 - fy), c = (1 - fx) * fy, e = fx * fy;
        R += d[p] * a + d[p + 4] * b + d[q] * c + d[q + 4] * e;
        G += d[p + 1] * a + d[p + 5] * b + d[q + 1] * c + d[q + 5] * e;
        B += d[p + 2] * a + d[p + 6] * b + d[q + 2] * c + d[q + 6] * e;
      }
      const k = 2 / (255 * n * n), i = y * w + x;
      out[i] = B * k - 1;
      out[i + w * h] = G * k - 1;
      out[i + 2 * w * h] = R * k - 1;
    }
  }
  return out;
}

export function ingressoRicerca(img: Immagine): { dati: Float32Array; w: number; h: number } {
  const scala = LATO_RICERCA / Math.max(img.w, img.h);
  const w = Math.max(32, Math.round(img.w * scala / 32) * 32);
  const h = Math.max(32, Math.round(img.h * scala / 32) * 32);
  return { dati: campiona(img, { cx: img.w / 2, cy: img.h / 2, w: img.w, h: img.h, a: 0 }, w, h), w, h };
}

export function ingressoRiga(img: Immagine, r: Riquadro): { dati: Float32Array; w: number; h: number } {
  const utile = Math.min(LARGHEZZA_MAX, Math.max(16, Math.round(ALTEZZA_RIGA * r.w / r.h)));
  const w = Math.max(320, Math.ceil(utile / 32) * 32); // il resto rimane a zero, come in addestramento
  return { dati: campiona(img, r, w, ALTEZZA_RIGA, utile), w, h: ALTEZZA_RIGA };
}

/** Rettangolo ruotato di area minima che contiene i punti. */
export function rettangoloMinimo(punti: [number, number][]): Riquadro {
  const p = [...punti].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const croce = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const meta = (l: [number, number][]) => {
    const g: [number, number][] = [];
    for (const q of l) {
      while (g.length > 1 && croce(g[g.length - 2], g[g.length - 1], q) <= 0) g.pop();
      g.push(q);
    }
    g.pop();
    return g;
  };
  const guscio = [...meta(p), ...meta(p.reverse())];
  let migliore: Riquadro = { cx: p[0][0], cy: p[0][1], w: 1, h: 1, a: 0 };
  let area = Infinity;
  for (let i = 0; i < guscio.length; i++) {
    const q = guscio[(i + 1) % guscio.length];
    let a = Math.atan2(q[1] - guscio[i][1], q[0] - guscio[i][0]);
    while (a > Math.PI / 4) a -= Math.PI / 2;
    while (a <= -Math.PI / 4) a += Math.PI / 2;
    const cos = Math.cos(a), sin = Math.sin(a);
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const [x, y] of guscio) {
      const u = x * cos + y * sin, v = y * cos - x * sin;
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
    }
    const w = u1 - u0 + 1, h = v1 - v0 + 1;
    if (w * h < area) {
      area = w * h;
      const u = (u0 + u1) / 2, v = (v0 + v1) / 2;
      migliore = { cx: u * cos - v * sin, cy: u * sin + v * cos, w, h, a };
    }
  }
  return migliore;
}

/** Dalla mappa "qui c'è una scritta" (0-1) ai riquadri, in punti della foto. */
export function trovaRiquadri(mappa: ArrayLike<number>, w: number, h: number, fotoW: number, fotoH: number): Riquadro[] {
  const SOGLIA = 0.3;
  const vista = new Uint8Array(w * h);
  const pila: number[] = [];
  const out: Riquadro[] = [];
  for (let s = 0; s < w * h; s++) {
    if (vista[s] || mappa[s] <= SOGLIA) continue;
    // macchia di punti collegati: per ogni riga bastano il primo e l'ultimo
    const estremi = new Map<number, [number, number]>();
    let somma = 0, n = 0;
    pila.push(s);
    vista[s] = 1;
    while (pila.length) {
      const i = pila.pop()!;
      const x = i % w, y = (i / w) | 0;
      somma += mappa[i];
      n++;
      const e = estremi.get(y);
      if (!e) estremi.set(y, [x, x]);
      else { if (x < e[0]) e[0] = x; if (x > e[1]) e[1] = x; }
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx, Y = y + dy, j = Y * w + X;
        if (X >= 0 && Y >= 0 && X < w && Y < h && !vista[j] && mappa[j] > SOGLIA) { vista[j] = 1; pila.push(j); }
      }
    }
    if (n < 12 || somma / n < 0.5) continue;
    const r = rettangoloMinimo([...estremi].flatMap(([y, [a, b]]) => [[a, y], [b, y]] as [number, number][]));
    if (Math.min(r.w, r.h) < 3) continue;
    // la mappa segna solo il cuore della scritta: si allarga il riquadro
    const bordo = 1.6 * r.w * r.h / (2 * (r.w + r.h));
    const k = fotoW / w, ky = fotoH / h;
    out.push({ cx: (r.cx + 0.5) * k, cy: (r.cy + 0.5) * ky, w: (r.w + 2 * bordo) * k, h: (r.h + 2 * bordo) * ky, a: r.a });
  }
  return out;
}

/** Dalle probabilità per colonna al testo: si tolgono i caratteri ripetuti e quelli vuoti. */
export function decodifica(prob: ArrayLike<number>, passi: number, classi: number, lessico: string[] = []): Lettura {
  let testo = '', somma = 0, n = 0, prima = 0;
  const quando: number[] = []; // colonna in cui compare ogni carattere
  for (let t = 0; t < passi; t++) {
    let m = 0;
    for (let c = 1; c < classi; c++) if (prob[t * classi + c] > prob[t * classi + m]) m = c;
    if (m && m !== prima) { testo += CARATTERI[m]; quando.push(t); somma += prob[t * classi + m]; n++; }
    prima = m;
  }
  const corrette: string[] = [];
  if (lessico.length && testo) {
    const pieghe = piega(prob, passi, classi);
    let nuovo = '', ultimo = 0;
    for (const m of testo.matchAll(/[a-zà-ÿ][a-zà-ÿ'’]{2,}[a-zà-ÿ]/gi)) {
      // la x di "caffèx2" e la l di "zuccherol kg" sono quantità, non parte della parola
      const dopo = testo.slice(m.index + m[0].length);
      const coda = (/x$/i.test(m[0]) && /^\s?\d/.test(dopo)) || (/[lI]$/.test(m[0]) && /^\s*k[gy]/i.test(dopo)) ? 1 : 0;
      const parola = m[0].slice(0, m[0].length - coda);
      const i = m.index, f = i + parola.length;
      // colonne della parola: da metà strada col carattere prima a metà strada con quello dopo
      const da = i ? (quando[i - 1] + quando[i] + 1) >> 1 : Math.max(0, quando[i] - 3);
      const a = f < testo.length ? (quando[f - 1] + quando[f] + 1) >> 1 : Math.min(passi, quando[f - 1] + 4);
      const scelta = parolaNota(parola, pieghe, da, a, lessico);
      if (!scelta) continue;
      nuovo += testo.slice(ultimo, i) + scelta;
      ultimo = f;
      corrette.push(scelta);
    }
    testo = nuovo + testo.slice(ultimo);
  }
  return { testo: testo.trim(), fiducia: n ? somma / n * 100 : 0, corrette };
}

// ---------- parole note cercate direttamente nei segni ----------

const SEGNI = 28; // 0 = vuoto, 1-26 = lettere senza accento né maiuscole, 27 = il resto
const semplice = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
const GRUPPO = (CARATTERI as string[]).map((c, i) => !i ? 0 : semplice(c) ? semplice(c).charCodeAt(0) - 96 : 27);

function piega(prob: ArrayLike<number>, passi: number, classi: number): Float32Array {
  const out = new Float32Array(passi * SEGNI);
  for (let t = 0; t < passi; t++) {
    for (let c = 0; c < classi; c++) out[t * SEGNI + GRUPPO[c]] += prob[t * classi + c];
    // un minimo per tutti: una lettera mal scritta non deve escludere la parola
    for (let g = 0; g < SEGNI; g++) out[t * SEGNI + g] = Math.log(out[t * SEGNI + g] + 1e-4);
  }
  return out;
}

/** Probabilità (logaritmo) del percorso migliore che scrive la parola nelle colonne da-a. */
function somiglianza(p: Float32Array, da: number, a: number, parola: string): number {
  const stati = 2 * parola.length + 1;
  const segno = (s: number) => s % 2 ? parola.charCodeAt(s >> 1) - 96 : 0;
  let v = new Float64Array(stati).fill(-Infinity);
  v[0] = 0;
  for (let t = da; t < a; t++) {
    const w = new Float64Array(stati).fill(-Infinity);
    for (let s = 0; s < stati; s++) {
      let m = v[s];
      if (t === da) m = s <= 1 ? 0 : -Infinity;
      else {
        if (s && v[s - 1] > m) m = v[s - 1];
        if (s > 1 && s % 2 && segno(s) !== segno(s - 2) && v[s - 2] > m) m = v[s - 2];
      }
      w[s] = m + p[t * SEGNI + segno(s)];
    }
    v = w;
  }
  return Math.max(v[stati - 1], v[stati - 2]);
}

/** Il prodotto che somiglia di più ai segni; null se la parola è già giusta o niente è abbastanza vicino. */
function parolaNota(letta: string, p: Float32Array, da: number, a: number, lessico: string[]): string | null {
  const l = semplice(letta);
  if (lessico.some(x => semplice(x) === l)) return null;
  const libera = somiglianza(p, da, a, l);
  let primo = -Infinity, secondo = -Infinity, scelta = '';
  for (const x of lessico) {
    const s = semplice(x);
    if (s.length < 4 || Math.abs(s.length - l.length) > 2) continue;
    // le prime lettere sono di solito le più chiare, la fine è spesso schiacciata o tagliata dal bordo
    const inizio = s.slice(0, 3) === l.slice(0, 3) ? VANTAGGIO_INIZIO : 0;
    const v = (somiglianza(p, da, a, s) - libera) / s.length + inizio;
    if (v > primo) { secondo = primo; primo = v; scelta = x; }
    else if (v > secondo) secondo = v;
  }
  // singolare e plurale vanno bene entrambi: resta com'è scritto
  if (semplice(scelta).slice(0, -1) === l.slice(0, -1) && semplice(scelta).length === l.length && /[aeio]$/.test(l)) return null;
  return primo > SCARTO_MASSIMO && primo - secondo > DISTACCO ? scelta : null;
}

const mediana = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1] ?? 0;

/** La foto è girata di lato se quasi tutte le scritte sono più alte che larghe. */
export function fotoDiLato(riquadri: Riquadro[]): boolean {
  return riquadri.length > 1 && riquadri.filter(r => r.h > 1.5 * r.w).length > riquadri.length / 2;
}

/** Quarto di giro in senso orario. */
export function ruota(img: Immagine): Immagine {
  const { w, h } = img;
  const da = new Uint32Array(img.dati.buffer, img.dati.byteOffset, w * h);
  const a = new Uint32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[x * h + (h - 1 - y)] = da[y * w + x];
  return { dati: new Uint8ClampedArray(a.buffer), w: h, h: w };
}

/** Rimette insieme i pezzi della stessa riga ("latte" … "2 l"); colonne affiancate restano articoli diversi. */
export function unisciPezzi(pezzi: Pezzo[]): RigaLavagna[] {
  const a = mediana(pezzi.map(p => p.a)), cos = Math.cos(a), sin = Math.sin(a);
  const posti = pezzi.filter(p => p.testo).map(p => ({ p, x: p.cx * cos + p.cy * sin, y: p.cy * cos - p.cx * sin })).sort((m, n) => m.y - n.y);
  const righe: (typeof posti)[] = [];
  for (const q of posti) {
    const r = righe.find(r => r.every(o => Math.abs(o.y - q.y) < 0.5 * Math.min(o.p.h, q.p.h)
      && Math.abs(o.x - q.x) > (o.p.w + q.p.w) * 0.35));
    if (r) r.push(q); else righe.push([q]);
  }
  const out: RigaLavagna[] = [];
  for (const r of righe) {
    r.sort((m, n) => m.x - n.x);
    let ultimo: (typeof posti)[0] | null = null;
    for (const q of r) {
      const vuoto = ultimo ? q.x - q.p.w / 2 - (ultimo.x + ultimo.p.w / 2) : Infinity;
      const quantita = /^[x×]?\s*\d/i.test(q.p.testo);
      if (ultimo && (quantita || vuoto < 0.8 * Math.max(ultimo.p.h, q.p.h))) {
        const o = out[out.length - 1];
        o.testo += ' ' + q.p.testo;
        o.fiducia = Math.min(o.fiducia, q.p.fiducia);
        o.corrette = [...(o.corrette || []), ...q.p.corrette];
      } else out.push({ testo: q.p.testo, fiducia: q.p.fiducia, corrette: q.p.corrette });
      ultimo = q;
    }
  }
  return out;
}
