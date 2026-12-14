// Lettore OCR gratuito dei volantini: gira tutto nel telefono/PC (tesseract.js + pdf.js),
// senza chiavi né servizi a pagamento. Da foto, screenshot o PDF del volantino ricava
// coppie "prodotto – prezzo" da controllare prima di salvarle.

import type { ProdottoCatalogo } from './catalogo';
import { parseFormato } from './catalogo';

export interface CandidatoOcr {
  id: string;
  nome: string;
  prezzo: number;
  prezzoPieno: number | null;
  formato: string | null;
  scelto: boolean;
}

// ---------- analisi del testo (funzioni pure, testabili) ----------

// "1,99" "1.99" "€ 2,49" "2,49€"; nei volantini i decimali sono spesso in apice e l'OCR
// li legge attaccati: "€189" o "189€" = 1,89 €
const RE_PREZZO = /(?:€\s*)?(\d{1,3})\s*[,.]\s*(\d{2})(?!\d)\s*(?:€)?|€\s*(\d{3,5})(?!\d)|(?<![\d,.])(\d{3,5})\s*€/g;

function valorePrezzo(m: RegExpExecArray): number | null {
  const v = m[1] != null
    ? parseInt(m[1], 10) + parseInt(m[2], 10) / 100
    : parseInt(m[3] ?? m[4], 10) / 100;
  return v > 0 && v < 500 ? Math.round(v * 100) / 100 : null;
}

export function prezziNelTesto(testo: string): number[] {
  const out: number[] = [];
  let m: RegExpExecArray | null;
  RE_PREZZO.lastIndex = 0;
  while ((m = RE_PREZZO.exec(testo))) {
    const v = valorePrezzo(m);
    if (v != null) out.push(v);
  }
  return out;
}

// sono Mr. Wolf: risolvo problemi
const RUMORE = /(?<![A-Za-zÀ-ÿ])(al\s*kg|al\s*litro|al\s*lt?|€\s*\/\s*(kg|l)|kg\s*€|sconto|offerta|prezzo|anzich[eé]|invece di|cad(\.|auna)?|minimo|massimo|fino al|dal|solo|risparmi|carta|app|novit[aà]|-?\s*\d+\s*%)(?![A-Za-zÀ-ÿ])/gi;

export function pulisciNomeOcr(testo: string): string {
  return testo
    .replace(RE_PREZZO, ' ')
    .replace(RUMORE, ' ')
    .replace(/[^A-Za-zÀ-ÿ0-9%.,'’\-\s]/g, ' ')
    .replace(/\b\d{1,2}[/.]\d{1,2}([/.]\d{2,4})?\b/g, ' ')   // date
    .replace(/\s+/g, ' ')
    .trim();
}

// sono Mr. Wolf: risolvo problemi
function lettere(s: string): number {
  return (s.match(/[A-Za-zÀ-ÿ]/g) || []).length;
}

/**
 * Da blocchi di testo (paragrafi OCR, in ordine di lettura) a candidati prodotto/prezzo.
 * Un blocco con un prezzo e un nome diventa un prodotto; se il blocco ha solo il prezzo
 * si usa il nome del blocco precedente rimasto senza prezzo.
 * Due prezzi nello stesso blocco: il minore è il prezzo in offerta, il maggiore quello pieno.
 */
export function estraiOfferteDaTesto(blocchi: string[]): CandidatoOcr[] {
  const out: CandidatoOcr[] = [];
  let nomeInAttesa = '';
  let n = 0;
  const nuovo = (nome: string, prezzo: number) => {
    // prezzi al kg/l ("akg", "allkg", "al kg") e righe con poche lettere vere sono rumore
    const parole = nome.split(' ').filter(p => lettere(p) >= 3);
    const scarta = /\b(a|al|all)\s?(kg|lt?)\b|allg|akg/i.test(nome) || parole.length === 0 ||
      lettere(nome) / nome.replace(/\s/g, '').length < 0.6;
    const f = parseFormato(nome);
    const c: CandidatoOcr = {
      id: `ocr${Date.now().toString(36)}${n++}`,
      nome: nome.slice(0, 90),
      prezzo,
      prezzoPieno: null,
      formato: f ? nome.toLowerCase().match(/(\d+\s*[x×]\s*)?\d+(?:[.,]\d+)?\s*(kg|gr|g|hg|litri|litro|lt|l|ml|cl|pz|pezzi|rotoli|capsule|lavaggi)\b/)?.[0] || null : null,
      scelto: true
    };
    if (!scarta) out.push(c);
    return c;
  };
  // ogni riga/blocco si divide ai prezzi: il testo prima di un prezzo è il nome del prodotto
  for (const grezzo of blocchi) {
    for (const riga of String(grezzo || '').split(/\n/)) {
      const testo = riga.replace(/\s+/g, ' ').trim();
      if (!testo) continue;
      let ultimo: CandidatoOcr | null = null;
      let inizio = 0;
      let m: RegExpExecArray | null;
      const re = new RegExp(RE_PREZZO.source, 'g'); // istanza propria: pulisciNomeOcr usa RE_PREZZO
      while ((m = re.exec(testo))) {
        const prezzo = valorePrezzo(m);
        const pezzo = pulisciNomeOcr(testo.slice(inizio, m.index));
        inizio = m.index + m[0].length;
        if (prezzo == null) continue;
        if (lettere(pezzo) >= 4) {
          ultimo = nuovo(nomeInAttesa && lettere(pezzo) < 8 ? `${nomeInAttesa} ${pezzo}` : pezzo, prezzo);
          nomeInAttesa = '';
        } else if (ultimo) {
          // due prezzi di fila senza testo: il maggiore è il prezzo pieno
          if (prezzo > ultimo.prezzo && prezzo < ultimo.prezzo * 3 && !ultimo.prezzoPieno) ultimo.prezzoPieno = prezzo;
          else if (prezzo < ultimo.prezzo && ultimo.prezzo < prezzo * 3 && !ultimo.prezzoPieno) { ultimo.prezzoPieno = ultimo.prezzo; ultimo.prezzo = prezzo; }
        } else if (lettere(nomeInAttesa) >= 4) {
          ultimo = nuovo(nomeInAttesa, prezzo);
          nomeInAttesa = '';
        }
      }
      const resto = pulisciNomeOcr(testo.slice(inizio));
      if (lettere(resto) >= 4) nomeInAttesa = (nomeInAttesa && nomeInAttesa.length < 60 ? nomeInAttesa + ' ' : '') + resto;
    }
  }
  return out;
}

// ---------- prezzi OCR salvati sul telefono ----------

const CHIAVE_OCR = 'spesasmart_prezzi_ocr';

export function caricaPrezziOcr(): ProdottoCatalogo[] {
  try {
    const v = JSON.parse(localStorage.getItem(CHIAVE_OCR) || '[]');
    const ora = Date.now();
    return Array.isArray(v) ? v.filter((p: ProdottoCatalogo) => !p.validoFino || new Date(p.validoFino).getTime() > ora) : [];
  } catch { return []; }
}

export function salvaPrezziOcr(prodotti: ProdottoCatalogo[]) {
  try { localStorage.setItem(CHIAVE_OCR, JSON.stringify(prodotti)); } catch { /* spazio pieno */ }
}

export function candidatiInProdotti(c: CandidatoOcr[], insegna: string, validoFinoIso: string): ProdottoCatalogo[] {
  const ora = new Date().toISOString();
  return c.filter(x => x.scelto && x.prezzo > 0 && x.nome.trim()).map(x => ({
    insegna,
    nome: x.nome.trim(),
    marca: null,
    formato: x.formato,
    prezzo: x.prezzo,
    prezzoPieno: x.prezzoPieno,
    inOfferta: !!x.prezzoPieno,
    prezzoUnitario: null,
    unitaPrezzoUnitario: null,
    validoFino: validoFinoIso,
    url: null,
    fonte: 'ocr',
    query: null,
    rilevatoIl: ora
  }));
}

// ---------- lettura immagini e PDF (solo nel browser) ----------

export type Avanzamento = (testo: string, frazione: number) => void;

// Pagine del PDF trasformate in immagini (2x per leggere bene i caratteri piccoli)
export async function immaginiDaPdf(file: File, da: number, a: number, avanza: Avanzamento): Promise<string[]> {
  const pdfjs = await import('pdfjs-dist');
  const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const fine = Math.min(a, doc.numPages);
  const out: string[] = [];
  for (let n = Math.max(1, da); n <= fine; n++) {
    avanza(`Apro la pagina ${n} di ${doc.numPages}…`, (n - da) / Math.max(1, fine - da + 1));
    const pagina = await doc.getPage(n);
    const viewport = pagina.getViewport({ scale: 2 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d')!;
    await (pagina.render as any)({ canvasContext: ctx, canvas, viewport }).promise;
    out.push(canvas.toDataURL('image/jpeg', 0.9));
  }
  return out;
}

export async function numeroPaginePdf(file: File): Promise<number> {
  const pdfjs = await import('pdfjs-dist');
  const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  return doc.numPages;
}

// OCR in italiano: restituisce i paragrafi in ordine di lettura
export async function leggiTestoImmagini(immagini: Array<string | File>, avanza: Avanzamento): Promise<string[]> {
  const { createWorker } = await import('tesseract.js');
  let pagina = 0;
  const worker = await createWorker('ita', 1, {
    logger: (m: any) => {
      if (m && typeof m.progress === 'number') {
        const etichetta = m.status === 'recognizing text' ? `Leggo la pagina ${pagina + 1} di ${immagini.length}` : 'Preparo il lettore (solo la prima volta scarica circa 15 MB)';
        avanza(etichetta, (pagina + (m.status === 'recognizing text' ? m.progress : 0)) / immagini.length);
      }
    }
  });
  const blocchi: string[] = [];
  try {
    for (pagina = 0; pagina < immagini.length; pagina++) {
      const r: any = await worker.recognize(immagini[pagina] as any, {}, { blocks: true, text: true } as any);
      const d = r.data || {};
      const paragrafi: string[] = [];
      for (const b of d.blocks || []) for (const p of b.paragraphs || []) if (p.text) paragrafi.push(p.text);
      if (paragrafi.length) blocchi.push(...paragrafi);
      else if (d.text) blocchi.push(...String(d.text).split(/\n\s*\n/));
    }
  } finally {
    await worker.terminate();

  }
  return blocchi;
}
