// Lettura della foto della lista direttamente nel telefono, senza chiavi né server: la foto non esce mai.
// Legge un modello adatto alla scrittura a mano (lettoreMano); se il telefono non ce la fa resta tesseract.js.
// Si correggono le parole simili a prodotti noti e ciò che è incerto si segnala nella schermata di controllo.

import { normalizza } from './catalogo';

export interface RigaLavagna {
  testo: string;
  fiducia: number; // 0-100
  corrette?: string[]; // parole riconosciute per somiglianza con un prodotto: da ricontrollare
}

export interface ArticoloLavagna {
  prodotto: string;
  brand_preferito: null;
  confezioni: number;
  formato: string | null;
  sicurezza: 'alta' | 'bassa';
}

// ---------- analisi del testo (funzioni pure, testabili) ----------

const FIDUCIA_MINIMA = 25;
const FIDUCIA_ALTA = 75;
const RE_FORMATO = /(?<![\d,.])(?:\d+\s*[x×]\s*)?\d+(?:[.,]\d+)?\s*(?:kg|gr|g|hg|litri|litro|lt|l|ml|cl|pz|pezzi|rotoli|capsule|lavaggi)(?![a-zà-ÿ])\.?/i;
const RE_TITOLO = /^(?:la\s+)?(?:lista(?:\s+(?:della\s+)?spesa)?|spesa|da comprare|comprare)$/i;

const senzaAccenti = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

function distanza(a: string, b: string): number {
  let prima = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const riga = [i];
    for (let j = 1; j <= b.length; j++) {
      riga[j] = Math.min(prima[j] + 1, riga[j - 1] + 1, prima[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prima = riga;
  }
  return prima[b.length];
}

/** Solo minuscole senza accenti: per correggere serve la grafia vera, non i sinonimi di normalizza(). */
const grafia = (s: string) => senzaAccenti(s.toLowerCase()).replace(/[^a-z0-9]/g, '');

/** Parola nota più vicina ("lalte" → "latte"); null se è già nota, troppo diversa o ambigua. */
function correggiParola(parola: string, note: Map<string, string>): string | null {
  const p = grafia(parola);
  if (p.length < 4 || note.has(p)) return null;
  const max = p.length >= 7 ? 2 : 1;
  let migliore: string | null = null;
  let minima = max + 1;
  let pari = false;
  for (const [chiave, testo] of note) {
    if (chiave.length < 4 || Math.abs(chiave.length - p.length) > max) continue;
    const d = distanza(p, chiave);
    if (d < minima) { minima = d; migliore = testo; pari = false; }
    else if (d === minima) pari = true;
  }
  // singolare e plurale ("mela", "mele") sono giusti entrambi: resta com'è scritto
  if (pari || !migliore || (minima === 1 && grafia(migliore).slice(0, -1) === p.slice(0, -1) && /[aeio]$/.test(p))) return null;
  return migliore;
}

const RE_LIQUIDI = /\b(latte|olio|acqua|vino|succo|birra|aceto|candeggina|ammorbidente)\b/i;

const cifra = (c: string) => ({ z: '2', b: '6', '@': '6' } as Record<string, string>)[c.toLowerCase()] ?? (/\d/.test(c) ? c : '1');

/** Scambi tipici del lettore sulla scrittura a mano: "la+te", "x@" per "x6", "5004" per "500g", "olio 11" per "olio 1 l". */
function correggiSegni(testo: string): string {
  const t = testo
    .replace(/(?<=[a-zà-ÿ])\+(?=[a-zà-ÿ+])/gi, 't') // la doppia t tagliata in un colpo solo
    // apostrofo di troppo dentro una parola ("assorbent'i"), non "d'oliva" o "dell'orto"
    .replace(/([a-zà-ÿ]+)['’](?=[a-zà-ÿ])/gi, (tutto, prima) => /^(?:[ld]|un|all|dell|nell|sull|dall|quell)$/i.test(prima) ? tutto : prima)
    .replace(/(?<![\wà-ÿ])0(?=[a-zà-ÿ]{3})/gi, 'o') // "0lio"
    .replace(/([x×]\s?|\buov[ao]\s+)([bz@])(?![\wà-ÿ])/gi, (_, p, c) => p + cifra(c)) // "xb" per "x6"
    .replace(/@/g, '6')
    .replace(/(?<=[a-zà-ÿ]{3})(?=\d)/gi, ' ') // "uova6"
    .replace(/\b([1-9]\d0)[49](?!\d)/g, '$1 g')
    // "1 kg" e "2 kg" letti "l kg", "/ kg", "zkg", anche attaccati al prodotto
    .replace(/(?:\s*([l|I/])|\s+([zZ]))\s*(?=k[gyq](?![a-zà-ÿ]))/gi, (_, u, z) => ` ${cifra(u ?? z)} `)
    .replace(/(\d)\s*k[yqa](?![a-zà-ÿ])/gi, '$1 kg');
  // la "l" di litro letta come 1, I o |: solo per i prodotti che si vendono a litri
  return RE_LIQUIDI.test(t)
    ? t.replace(/(?:(?<=\s)([1-9zIl|])|\s*(\/))\s*[1lI|](?=\s*$)/i, (_, n, u) => ` ${cifra(n ?? u)} l`)
      .replace(/(?<![\d,.x×])([1-9])\s*[1|I](?![^\s])/, '$1 l')
    : t;
}

/** "PANE - PANCARRÈ-BURRO" → tre prodotti; "semi-scremato" e il trattino d'elenco all'inizio non dividono. */
function dividiTrattini(testo: string): string[] {
  return testo.replace(/^\s*[-–—]+/, '')
    .split(/\s+[-–—]+\s*|[-–—]{2,}\s*|(?<!(?:^|[^a-zà-ÿ])(?:semi|anti|multi|extra|coca|pre|bio|pan|[a-z]))[-–—]+(?=\s*[a-zà-ÿ]{2})/i)
    .filter(p => p.trim());
}

/** "assorbenti tè" → due prodotti, solo se ogni parola è da sola un prodotto intero. */
function dividiSingoli(testo: string, singoli: Set<string>): string[] {
  const parole = testo.trim().split(/\s+/);
  return parole.length > 1 && parole.every(p => singoli.has(grafia(p))) ? parole : [testo];
}

export function estraiListaDaRighe(righe: RigaLavagna[], prodottiNoti: string[]): ArticoloLavagna[] {
  const note = new Map<string, string>();
  const sinonimi = new Set<string>(); // per sapere se una parola è un prodotto, anche in altra forma
  for (const nome of prodottiNoti) {
    for (const parola of nome.toLowerCase().split(/[^a-zà-ÿ]+/)) {
      const chiave = grafia(parola);
      if (chiave) sinonimi.add(normalizza(parola));
      if ((chiave.length >= 3 || chiave === 'te') && !note.has(chiave)) note.set(chiave, parola);
    }
  }

  // "cartaigienica" → "carta igienica"
  const attaccate = new Map<string, string>();
  for (const nome of prodottiNoti) {
    if (/^[^\s]+( [^\s]+){1,2}$/.test(nome)) attaccate.set(grafia(nome), nome.toLowerCase());
  }

  const out: ArticoloLavagna[] = [];
  const visti = new Set<string>();
  const intere = new Map(prodottiNoti.filter(p => p.includes(' ')).map(p => [grafia(p), p.toLowerCase()]));
  // chi separa con i trattini scrive più prodotti per riga: lì vale anche quando un trattino non si legge
  const singoli = new Set(prodottiNoti.filter(p => !p.includes(' ')).map(grafia));
  const aTrattini = righe.some(r => dividiTrattini(r.testo).length > 1);
  for (const { testo, fiducia, corrette } of righe) {
    if (fiducia < FIDUCIA_MINIMA) continue;
    // più prodotti sulla stessa riga; la virgola dei decimali ("1,5 l") non separa
    for (const pezzo of correggiSegni(testo).split(/[;\n]|,(?!\d)/).flatMap(dividiTrattini)
      .flatMap(p => aTrattini ? dividiSingoli(p, singoli) : [p])) {
      let t = pezzo.replace(/[^A-Za-zÀ-ÿ0-9.,'’×\s]/g, ' ').replace(/\s+/g, ' ').trim();
      let formato: string | null = null;
      let confezioni = 1;
      // errori tipici sui numeri: "S00" per "500", la "g" letta come 9 o 3
      t = t.replace(/\b[S5][O0]{2}\b/g, '500').replace(/\b([1-9]\d0)\s+[934](?!\S)/g, '$1 g');

      const f = t.match(RE_FORMATO);
      if (f) {
        formato = f[0].replace(/\.$/, '').toLowerCase();
        t = t.replace(f[0], ' ');
      }
      const q = t.match(/(?:^|\s|(?<=[a-zà-ÿ]{3}))[x×]\s*(\d{1,2})(?!\d)/i) || t.match(/(?:^|\s)(\d{1,2})\s*[x×](?=\s|$)/i)
        || t.match(/^\s*(\d{1,2})(?=\s)/) || t.match(/\s(\d{1,2})\s*$/);
      if (q && parseInt(q[1], 10) > 0) { // "farina 00" non è una quantità
        t = t.replace(q[0], ' ');
        const n = parseInt(q[1], 10);
        if (/\buov[ao]\b/i.test(t) && n > 2 && !formato) formato = `${n} pz`;
        else confezioni = n;
      }

      // lettere isolate: di solito una cifra letta male ("uova è" per "uova 6")
      const senzaLettere = t.replace(/(?<=^|\s)(?:[x×][éèòóàùì]|[A-Za-zÀ-ÿ])(?=\s|$)/gi, ' ');
      const perso = senzaLettere !== t;
      t = senzaLettere;

      t = t.replace(/^[\s.,'’]+|[\s.,'’]+$/g, '').replace(/\s+/g, ' ');
      const lettere = (t.match(/[A-Za-zÀ-ÿ]/g) || []).length;
      if (lettere < 2 || lettere / t.replace(/\s/g, '').length < 0.6 || RE_TITOLO.test(t)) continue;

      let corretto = !!corrette?.some(c => t.toLowerCase().split(' ').includes(c));
      const parole = t.toLowerCase().split(' ').flatMap(p => {
        const intere = attaccate.get(grafia(p));
        return intere ? intere.split(' ') : [p];
      }).map(p => {
        // il lettore della scrittura a mano ha già confrontato i segni con i prodotti: qui basta per tesseract
        const c = corrette || p.includes("'") ? null : correggiParola(p, note);
        if (c) corretto = true;
        // parola nota scritta con un accento di troppo ("latté"): si usa la forma nota
        if (c) return c;
        const nota = note.get(grafia(p));
        return nota && senzaAccenti(nota) === senzaAccenti(p) ? nota : p;
      });
      const riconosciuto = parole.some(p => note.has(grafia(p)) || sinonimi.has(normalizza(p)));
      // sigle e segni sparsi di 2-3 lettere: si tengono solo se sono prodotti veri ("tè", "uva")
      if (lettere < 4 && !riconosciuto) continue;

      let nome = parole.join(' ');
      // "carta igienico" → "carta igienica": quasi uguale a un prodotto di più parole
      if (parole.length > 1 && nome.length >= 8 && !intere.has(grafia(nome))) {
        const vicino = [...intere].filter(([g]) => distanza(g, grafia(nome)) === 1);
        if (vicino.length === 1) { nome = vicino[0][1]; corretto = true; }
      }
      const prodotto = nome.replace(/^./, c => c.toUpperCase());
      const chiave = normalizza(prodotto);
      if (visti.has(chiave)) continue;
      visti.add(chiave);
      out.push({
        prodotto,
        brand_preferito: null,
        confezioni,
        formato,
        sicurezza: fiducia >= FIDUCIA_ALTA && riconosciuto && !corretto && !perso ? 'alta' : 'bassa'
      });
    }
  }
  return out;
}

// ---------- più letture della stessa foto ----------

export interface RigaPosta extends RigaLavagna {
  y: number; // centro della riga rispetto all'altezza della foto (0-1)
  h: number; // altezza della riga (0-1)
}

/** Più è alto, più la riga sembra letta bene: prodotti noti, quantità o formato, fiducia. */
function voto(r: RigaLavagna, prodottiNoti: string[]): number {
  const articoli = estraiListaDaRighe([r], prodottiNoti);
  if (!articoli.length) return 0;
  const note = new Set(prodottiNoti.flatMap(n => normalizza(n).split(' ')));
  const parole = articoli.flatMap(a => normalizza(a.prodotto).split(' '));
  const conosciute = parole.filter(p => note.has(p)).length / Math.max(1, parole.length);
  const dettagli = articoli.some(a => a.formato || a.confezioni > 1) ? 0.6 : 0;
  return 1 + 2 * conosciute + dettagli + r.fiducia / 100;
}

/** Unisce le letture: per ogni riga della lavagna tiene la versione con il voto più alto. */
export function scegliRighe(letture: RigaPosta[][], prodottiNoti: string[]): RigaLavagna[] {
  const gruppi: { y: number; h: number; riga: RigaPosta; voto: number }[] = [];
  for (const lettura of letture) {
    for (const riga of lettura) {
      const v = voto(riga, prodottiNoti);
      if (!v) continue;
      const g = gruppi.find(g => Math.abs(g.y - riga.y) < Math.max(g.h, riga.h) / 2);
      if (!g) gruppi.push({ y: riga.y, h: riga.h, riga, voto: v });
      else if (v > g.voto) { g.riga = riga; g.voto = v; }
    }
  }
  return gruppi.sort((a, b) => a.y - b.y).map(g => g.riga);
}

// ---------- lettura della foto (solo nel browser) ----------

// lato lungo (pixel) delle letture: ognuna sbaglia cose diverse
const LATI = [900, 650, 1200];

/**
 * Foto in scritta nera su fondo bianco: ogni punto si confronta con la media dei dintorni,
 * così ombre e riflessi pesano meno; le lavagne scure (gesso) vengono invertite.
 */
async function preparaFoto(file: File, lato: number): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((ok, no) => {
      img.onload = () => ok();
      img.onerror = () => no(new Error('Questa immagine non si apre: usa una foto JPG o PNG.'));
      img.src = url;
    });
    const scala = Math.min(1, lato / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scala));
    const h = Math.max(1, Math.round(img.naturalHeight * scala));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Foto non elaborabile su questo telefono.');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    const dati = ctx.getImageData(0, 0, w, h);
    const px = dati.data;
    const grigi = new Float32Array(w * h);
    let totale = 0;
    for (let i = 0; i < grigi.length; i++) {
      grigi[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
      totale += grigi[i];
    }
    const segno = totale / grigi.length < 120 ? -1 : 1; // -1 = lavagna scura

    // somme cumulate: media di qualsiasi riquadro in tempo costante
    const W = w + 1;
    const somme = new Float64Array(W * (h + 1));
    for (let y = 0; y < h; y++) {
      let riga = 0;
      for (let x = 0; x < w; x++) {
        riga += grigi[y * w + x];
        somme[(y + 1) * W + x + 1] = somme[y * W + x + 1] + riga;
      }
    }
    const r = Math.max(12, Math.round(Math.max(w, h) / 24));
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
        const media = (somme[y1 * W + x1] - somme[y0 * W + x1] - somme[y1 * W + x0] + somme[y0 * W + x0]) / ((y1 - y0) * (x1 - x0));
        const i = y * w + x;
        const v = (media - grigi[i]) * segno > 18 ? 0 : 255;
        px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = v;
      }
    }
    ctx.putImageData(dati, 0, 0);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// ---------- lettore della scrittura a mano ----------

const DEPOSITO = 'lettore-mano-1'; // cambiare il numero quando cambiano i modelli
const PESO_MB = 25;
const LATO_FOTO = 2000;
const ATTESA_MASSIMA = 90_000; // senza progressi il telefono è troppo lento: si passa a tesseract

/** File del lettore: si scaricano una volta sola e restano sul telefono, anche senza connessione. */
async function scaricaUnaVolta(url: string): Promise<ArrayBuffer> {
  // il deposito manca se la pagina non è in https
  const deposito = 'caches' in window ? await caches.open(DEPOSITO).catch(() => null) : null;
  const salvato = await deposito?.match(url);
  if (salvato) return salvato.arrayBuffer();
  const r = await fetch(url);
  if (!r.ok) throw new Error(`fetch ${url}: ${r.status}`);
  await deposito?.put(url, r.clone()).catch(() => { /* memoria piena: si riscaricherà */ });
  return r.arrayBuffer();
}

async function puntiDellaFoto(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((ok, no) => {
      img.onload = () => ok();
      img.onerror = () => no(new Error('Questa immagine non si apre: usa una foto JPG o PNG.'));
      img.src = url;
    });
    const scala = Math.min(1, LATO_FOTO / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(2, Math.round(img.naturalWidth * scala)), h = Math.max(2, Math.round(img.naturalHeight * scala));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Foto non elaborabile su questo telefono.');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return { dati: ctx.getImageData(0, 0, w, h).data, w, h };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Le parole dei prodotti noti, che il lettore cerca nei segni poco chiari. */
const paroleNote = (prodotti: string[]) => [...new Set(prodotti.flatMap(p => p.toLowerCase().split(/[^a-zà-ÿ]+/)).filter(p => p.length > 3))];

async function leggiScritturaAMano(file: File, prodottiNoti: string[], avanza: (testo: string) => void): Promise<RigaLavagna[]> {
  const foto = await puntiDellaFoto(file);
  avanza(`Preparo il lettore (la prima volta scarica circa ${PESO_MB} MB)…`);
  const base = import.meta.env.BASE_URL;
  const { default: motore } = await import('onnxruntime-web/ort-wasm-simd-threaded.wasm?url');
  const [wasm, modelloTrova, modelloLeggi] = await Promise.all(
    [motore, `${base}lettore/trova.onnx`, `${base}lettore/leggi.onnx`].map(scaricaUnaVolta));
  avanza('Cerco le scritte nella foto…');
  const worker = new Worker(new URL('./lettoreMano.worker.ts', import.meta.url), { type: 'module' });
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await new Promise<RigaLavagna[]>((ok, no) => {
      const attendi = () => {
        clearTimeout(timer);
        timer = setTimeout(() => no(new Error('lettore troppo lento')), ATTESA_MASSIMA);
      };
      attendi();
      worker.onerror = e => no(new Error(e.message || 'lettore non avviato'));
      worker.onmessage = ({ data }) => {
        if (data.righe) ok(data.righe);
        else if (data.errore) no(new Error(data.errore));
        else { attendi(); avanza(`Leggo la lista… ${Math.round(data.avanza * 100)}%`); }
      };
      worker.postMessage({ wasm, modelloTrova, modelloLeggi, foto, lessico: paroleNote(prodottiNoti) }, [wasm, modelloTrova, modelloLeggi, foto.dati.buffer]);
    });
  } finally {
    clearTimeout(timer);
    worker.terminate();
  }
}

export async function leggiLavagna(
  file: File, prodottiNoti: string[], avanza: (testo: string) => void
): Promise<ArticoloLavagna[]> {
  avanza('Preparo la foto…');
  try {
    const articoli = estraiListaDaRighe(await leggiScritturaAMano(file, prodottiNoti, avanza), prodottiNoti);
    if (articoli.length) return articoli;
  } catch (e) {
    console.warn('Lettore della scrittura a mano non disponibile, uso tesseract:', e);
  }
  return leggiConTesseract(file, prodottiNoti, avanza);
}

async function leggiConTesseract(
  file: File, prodottiNoti: string[], avanza: (testo: string) => void, lati = LATI
): Promise<ArticoloLavagna[]> {
  const { createWorker, PSM } = await import('tesseract.js');
  let passata = 0;
  const worker = await createWorker('ita', 1, {
    logger: (m: any) => avanza(m?.status === 'recognizing text'
      ? `Leggo la lavagnetta… ${Math.round(((passata + (m.progress || 0)) / lati.length) * 100)}%`
      : 'Preparo il lettore (la prima volta scarica circa 15 MB)…')
  });
  try {
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_COLUMN });
    const letture: RigaPosta[][] = [];
    for (passata = 0; passata < lati.length; passata++) {
      const foto = await preparaFoto(file, lati[passata]);
      const { data } = await worker.recognize(foto, {}, { blocks: true, text: true });
      const righe: RigaPosta[] = [];
      for (const b of data.blocks || []) for (const p of b.paragraphs) for (const l of p.lines) {
        righe.push({
          testo: l.text,
          fiducia: l.confidence,
          y: (l.bbox.y0 + l.bbox.y1) / 2 / foto.height,
          h: (l.bbox.y1 - l.bbox.y0) / foto.height
        });
      }
      letture.push(righe);
    }
    return estraiListaDaRighe(scegliRighe(letture, prodottiNoti), prodottiNoti);
  } finally {
    await worker.terminate();
  }
}
