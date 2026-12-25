// Lettura della scrittura a mano in un processo a parte: la pagina non si blocca mentre legge.

import * as ort from 'onnxruntime-web/wasm';
import {
  decodifica, fotoDiLato, ingressoRicerca, ingressoRiga, ruota, trovaRiquadri, unisciPezzi,
  type Immagine, type Pezzo, type Riquadro
} from './lettoreMano';

let trova: ort.InferenceSession;
let leggi: ort.InferenceSession;
let lessico: string[] = [];

async function esegui(s: ort.InferenceSession, i: { dati: Float32Array; w: number; h: number }): Promise<ort.Tensor> {
  const r = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', i.dati, [1, 3, i.h, i.w]) });
  return r[s.outputNames[0]];
}

const riquadriDi = async (img: Immagine) => {
  const i = ingressoRicerca(img);
  return trovaRiquadri((await esegui(trova, i)).data as Float32Array, i.w, i.h, img.w, img.h);
};

async function leggiPezzo(img: Immagine, r: Riquadro): Promise<Pezzo> {
  const t = await esegui(leggi, ingressoRiga(img, r));
  return { ...r, ...decodifica(t.data as Float32Array, t.dims[1], t.dims[2], lessico) };
}

async function leggiPezzi(img: Immagine, avanza: (f: number) => void): Promise<Pezzo[]> {
  const riquadri = (await riquadriDi(img)).slice(0, 80);
  const out: Pezzo[] = [];
  for (const [n, r] of riquadri.entries()) {
    out.push(await leggiPezzo(img, r));
    avanza((n + 1) / riquadri.length);
  }
  return out;
}

const qualita = (p: Pezzo[]) => p.reduce((s, x) => s + x.fiducia * x.testo.length, 0) / Math.max(1, p.reduce((s, x) => s + x.testo.length, 0));

async function leggiFoto(img: Immagine, avanza: (f: number) => void) {
  if (!fotoDiLato(await riquadriDi(img))) {
    const dritta = await leggiPezzi(img, avanza);
    if (qualita(dritta) >= 88 || !dritta.length) return unisciPezzi(dritta);
    // foto sottosopra? si prova a capovolgere solo le scritte più lunghe
    const campione = [...dritta].sort((a, b) => b.w - a.w).slice(0, 4);
    const girate: Pezzo[] = [];
    for (const p of campione) girate.push(await leggiPezzo(img, { ...p, a: p.a + Math.PI }));
    if (qualita(girate) <= qualita(campione) + 5) return unisciPezzi(dritta);
    return unisciPezzi(await leggiPezzi(ruota(ruota(img)), avanza));
  }
  const oraria = ruota(img);
  const a = await leggiPezzi(oraria, avanza);
  const b = await leggiPezzi(ruota(ruota(oraria)), avanza);
  return unisciPezzi(qualita(a) >= qualita(b) ? a : b);
}

self.onmessage = async (e: MessageEvent) => {
  const { wasm, modelloTrova, modelloLeggi, foto } = e.data;
  lessico = e.data.lessico;
  try {
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.wasmBinary = wasm;
    ort.env.logLevel = 'error';
    trova = await ort.InferenceSession.create(new Uint8Array(modelloTrova));
    leggi = await ort.InferenceSession.create(new Uint8Array(modelloLeggi));
    const righe = await leggiFoto(foto, f => self.postMessage({ avanza: f }));
    self.postMessage({ righe });
  } catch (err: any) {
    self.postMessage({ errore: String(err?.message || err) });
  }
};
