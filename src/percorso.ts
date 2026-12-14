// Ottimizzazione del giro spesa: sceglie quali negozi visitare (al massimo N),
// in che ordine, e cosa comprare in ciascuno, minimizzando
//   spesa + km percorsi × costo al km
// e preferendo i piani che trovano più articoli. Tutto calcolato sul telefono.

import { distanzaKm, type Negozio, type Posizione } from './posizione';

export interface ArticoloPercorso {
  id: string;
  prodotto: string;
  confezioni: number;
}

export interface Tappa {
  negozio: Negozio;
  articoli: Array<{ articolo: ArticoloPercorso; prezzoUnitario: number; costo: number }>;
  spesa: number;
}

export interface PianoSpesa {
  tappe: Tappa[];            // in ordine di visita
  spesa: number;             // costo dei prodotti trovati
  km: number;                // casa → tappe → casa
  costoViaggio: number;
  totale: number;            // spesa + viaggio
  trovati: number;
  mancanti: ArticoloPercorso[];
  urlMappe: string;
}

// sono Mr. Wolf: risolvo problemi
export interface OpzioniPercorso {
  maxNegozi: number;         // 1–4
  minNegozi?: number;        // il "migliore" si sceglie tra i giri con almeno questi negozi (se esistono)
  costoKm: number;           // €/km (carburante + usura); 0 = ignora gli spostamenti
  maxCandidati?: number;     // negozi considerati (prestazioni)
}

// prezzi[articoloId][insegna] = prezzo per confezione (offerta se presente)
export type TabellaPrezzi = Record<string, Record<string, number>>;

function permutazioni<T>(a: T[]): T[][] {
  if (a.length <= 1) return [a.slice()];
  const out: T[][] = [];
  a.forEach((x, i) => {
    for (const p of permutazioni([...a.slice(0, i), ...a.slice(i + 1)])) out.push([x, ...p]);
  });
  return out;
}

function combinazioni<T>(a: T[], k: number): T[][] {
  const out: T[][] = [];
  const rec = (start: number, acc: T[]) => {
    if (acc.length === k) { out.push(acc.slice()); return; }
    for (let i = start; i < a.length; i++) { acc.push(a[i]); rec(i + 1, acc); acc.pop(); }
  };
  rec(0, []);
  return out;
}

// giro più corto casa → negozi → casa (esatto: al massimo 4 negozi = 24 ordini)
function giroMigliore(origine: Posizione, negozi: Negozio[]): { ordine: Negozio[]; km: number } {
  let migliore = { ordine: negozi, km: Infinity };
  for (const ordine of permutazioni(negozi)) {
    let km = 0;
    let lat = origine.lat, lng = origine.lng;
    for (const n of ordine) { km += distanzaKm(lat, lng, n.lat, n.lng); lat = n.lat; lng = n.lng; }
    km += distanzaKm(lat, lng, origine.lat, origine.lng);
    if (km < migliore.km) migliore = { ordine, km };
  }
  return migliore;
}

export function urlGoogleMaps(origine: Posizione, tappe: Negozio[]): string {
  const p = (lat: number, lng: number) => `${lat.toFixed(6)},${lng.toFixed(6)}`;
  const params = new URLSearchParams({
    api: '1',
    origin: p(origine.lat, origine.lng),
    destination: p(origine.lat, origine.lng),
    travelmode: 'driving'
  });
  if (tappe.length) params.set('waypoints', tappe.map(t => p(t.lat, t.lng)).join('|'));
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

// sono Mr. Wolf: risolvo problemi
function valutaInsieme(
  insieme: Negozio[], articoli: ArticoloPercorso[], prezzi: TabellaPrezzi, origine: Posizione, opz: OpzioniPercorso
): PianoSpesa | null {
  const perNegozio = new Map<string, Tappa>();
  insieme.forEach(n => perNegozio.set(n.id, { negozio: n, articoli: [], spesa: 0 }));
  const mancanti: ArticoloPercorso[] = [];
  let spesa = 0;

  for (const art of articoli) {
    let migliore: { negozio: Negozio; prezzo: number } | null = null;
    for (const n of insieme) {
      const pz = prezzi[art.id]?.[n.insegna];
      if (pz == null || !(pz > 0)) continue;
      // a parità di prezzo meglio il negozio più vicino
      if (!migliore || pz < migliore.prezzo - 0.001 || (Math.abs(pz - migliore.prezzo) <= 0.001 && n.distanza < migliore.negozio.distanza)) {
        migliore = { negozio: n, prezzo: pz };
      }
    }
    if (!migliore) { mancanti.push(art); continue; }
    const costo = migliore.prezzo * art.confezioni;
    const tappa = perNegozio.get(migliore.negozio.id)!;
    tappa.articoli.push({ articolo: art, prezzoUnitario: migliore.prezzo, costo });
    tappa.spesa += costo;
    spesa += costo;
  }

  // un negozio dove non si compra nulla non va visitato: l'insieme più piccolo lo coprirà
  if (Array.from(perNegozio.values()).some(t => t.articoli.length === 0)) return null;

  const { ordine, km } = giroMigliore(origine, insieme);
  const costoViaggio = km * opz.costoKm;
  return {
    tappe: ordine.map(n => perNegozio.get(n.id)!),
    spesa: Math.round(spesa * 100) / 100,
    km: Math.round(km * 10) / 10,
    costoViaggio: Math.round(costoViaggio * 100) / 100,
    totale: Math.round((spesa + costoViaggio) * 100) / 100,
    trovati: articoli.length - mancanti.length,
    mancanti,
    urlMappe: urlGoogleMaps(origine, ordine)
  };
}

// Un articolo mancante vale come il suo prezzo più alto trovato altrove (andrà comprato comunque),
// più 1 €: così si preferisce trovare tutto, ma non a costo di giri lunghissimi.
function punteggio(p: PianoSpesa, penalitaMancanti: Record<string, number>): number {
  return p.totale + p.mancanti.reduce((s, a) => s + (penalitaMancanti[a.id] ?? 5) * a.confezioni + 1, 0);
}

// prima chi trova più articoli, poi chi costa meno (spesa + viaggio + penalità)
function meglio(a: PianoSpesa, b: PianoSpesa | null, penalita: Record<string, number>): boolean {
  if (!b) return true;
  if (a.trovati !== b.trovati) return a.trovati > b.trovati;
  return punteggio(a, penalita) < punteggio(b, penalita);
}

export interface RisultatoPercorso {
  migliore: PianoSpesa | null;
  perNumeroNegozi: PianoSpesa[];   // il miglior piano con 1, 2, 3… negozi
}

export function ottimizzaPercorso(
  articoli: ArticoloPercorso[], negozi: Negozio[], prezzi: TabellaPrezzi, origine: Posizione, opz: OpzioniPercorso
): RisultatoPercorso {
  const maxCandidati = opz.maxCandidati ?? 14;

  // penalità per articolo mancante = prezzo più alto noto
  const penalita: Record<string, number> = {};
  for (const a of articoli) {
    const v = Object.values(prezzi[a.id] || {}).filter(x => x > 0);
    if (v.length) penalita[a.id] = Math.max(...v);
  }

  // candidati: negozi con almeno un prezzo; per ogni insegna i 2 punti vendita più vicini
  const contaPerInsegna = new Map<string, number>();
  const candidati = negozi
    .filter(n => articoli.some(a => (prezzi[a.id]?.[n.insegna] ?? 0) > 0))
    .sort((a, b) => a.distanza - b.distanza)
    .filter(n => {
      const c = contaPerInsegna.get(n.insegna) || 0;
      contaPerInsegna.set(n.insegna, c + 1);
      return c < 2;
    })
    .map(n => ({ n, copre: articoli.filter(a => (prezzi[a.id]?.[n.insegna] ?? 0) > 0).length }))
    .sort((a, b) => b.copre - a.copre || a.n.distanza - b.n.distanza)
    .slice(0, maxCandidati)
    .map(x => x.n);

  const perNumeroNegozi: PianoSpesa[] = [];
  let migliore: PianoSpesa | null = null;
  const minK = Math.max(1, opz.minNegozi ?? 1);
  const maxK = Math.max(1, Math.min(4, opz.maxNegozi, candidati.length));

  for (let k = 1; k <= maxK; k++) {
    let miglioreK: PianoSpesa | null = null;
    for (const insieme of combinazioni(candidati, k)) {
      // due punti vendita della stessa insegna nello stesso giro non servono
      if (new Set(insieme.map(n => n.insegna)).size < insieme.length) continue;
      const piano = valutaInsieme(insieme, articoli, prezzi, origine, opz);
      if (!piano) continue;
      if (meglio(piano, miglioreK, penalita)) miglioreK = piano;
    }
    if (miglioreK) perNumeroNegozi.push(miglioreK);
  }
  // il migliore tra i giri con almeno minK negozi; se non ce ne sono (un negozio ha già i prezzi più bassi
  // di tutto) il migliore in assoluto
  const ammessi = perNumeroNegozi.filter(p => p.tappe.length >= minK);
  for (const p of (ammessi.length ? ammessi : perNumeroNegozi)) {
    if (meglio(p, migliore, penalita)) migliore = p;
  }
  return { migliore, perNumeroNegozi };
}
