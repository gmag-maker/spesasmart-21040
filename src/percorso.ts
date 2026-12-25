// Ottimizzazione del giro spesa: sceglie quali negozi visitare (al massimo N),
// in che ordine, e cosa comprare in ciascuno, minimizzando la sola spesa (il costo dell'auto non conta:
// a parità di spesa vince il giro più corto) e preferendo i piani che trovano più articoli. Tutto calcolato sul telefono.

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
  trovati: number;
  mancanti: ArticoloPercorso[];
  urlMappe: string;
}

// sono Mr. Wolf: risolvo problemi
export interface OpzioniPercorso {
  maxNegozi: number;         // 1–4
  minNegozi?: number;        // il "migliore" si sceglie tra i giri con almeno questi negozi (se esistono)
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

// giro più corto casa → negozi → casa: si provano tutti gli ordini e, per ogni insegna, i punti vendita più vicini
function giroMigliore(origine: Posizione, sedi: Negozio[][]): { ordine: Negozio[]; km: number } {
  let migliore = { ordine: sedi.map(s => s[0]), km: Infinity };
  const prova = (i: number, scelti: Negozio[]) => {
    if (i < sedi.length) { for (const n of sedi[i]) prova(i + 1, [...scelti, n]); return; }
    for (const ordine of permutazioni(scelti)) {
      let km = 0;
      let lat = origine.lat, lng = origine.lng;
      for (const n of ordine) { km += distanzaKm(lat, lng, n.lat, n.lng); lat = n.lat; lng = n.lng; }
      km += distanzaKm(lat, lng, origine.lat, origine.lng);
      if (km < migliore.km - 1e-9) migliore = { ordine, km };
    }
  };
  prova(0, []);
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
/** Prezzo più alto trovato per ogni articolo: è quanto si conta, per prudenza, se in un negozio manca. */
export function prezziMassimi(articoli: ArticoloPercorso[], prezzi: TabellaPrezzi): Record<string, number> {
  const out: Record<string, number> = {};
  for (const a of articoli) {
    const v = Object.values(prezzi[a.id] || {}).filter(x => x > 0);
    if (v.length) out[a.id] = Math.max(...v);
  }
  return out;
}

/** Un articolo mancante andrà comprato comunque altrove: vale il suo prezzo più alto, più 1 €. */
export function costoMancante(a: ArticoloPercorso, massimi: Record<string, number>): number {
  return (massimi[a.id] ?? 5) * a.confezioni + 1;
}

interface Scelta {
  insegne: string[];
  dove: (string | null)[]; // per ogni articolo, l'insegna in cui costa meno (null = manca)
  trovati: number;
  punteggio: number;       // spesa + valore degli articoli mancanti
}

function valuta(
  insegne: string[], articoli: ArticoloPercorso[], prezzi: TabellaPrezzi, massimi: Record<string, number>, distanza: Map<string, number>
): Scelta | null {
  const usate = new Set<string>();
  const dove: (string | null)[] = [];
  let trovati = 0, punteggio = 0;
  for (const art of articoli) {
    let scelta: string | null = null, prezzo = Infinity;
    for (const i of insegne) {
      const pz = prezzi[art.id]?.[i];
      if (pz == null || !(pz > 0)) continue;
      // a parità di prezzo meglio il negozio più vicino
      if (pz < prezzo - 0.001 || (Math.abs(pz - prezzo) <= 0.001 && distanza.get(i)! < distanza.get(scelta!)!)) { scelta = i; prezzo = pz; }
    }
    dove.push(scelta);
    if (scelta) { usate.add(scelta); trovati++; punteggio += prezzo * art.confezioni; }
    else punteggio += costoMancante(art, massimi);
  }
  // un negozio dove non si compra nulla non va visitato: l'insieme più piccolo lo coprirà
  return usate.size < insegne.length ? null : { insegne, dove, trovati, punteggio };
}

function componiPiano(s: Scelta, articoli: ArticoloPercorso[], prezzi: TabellaPrezzi, sedi: Map<string, Negozio[]>, origine: Posizione): PianoSpesa {
  const { ordine, km } = giroMigliore(origine, s.insegne.map(i => sedi.get(i)!));
  const tappe = ordine.map((negozio): Tappa => {
    const presi = articoli.filter((_, n) => s.dove[n] === negozio.insegna).map(articolo => {
      const prezzoUnitario = prezzi[articolo.id][negozio.insegna];
      return { articolo, prezzoUnitario, costo: prezzoUnitario * articolo.confezioni };
    });
    return { negozio, articoli: presi, spesa: presi.reduce((t, x) => t + x.costo, 0) };
  });
  return {
    tappe,
    spesa: Math.round(tappe.reduce((t, x) => t + x.spesa, 0) * 100) / 100,
    km: Math.round(km * 10) / 10,
    trovati: s.trovati,
    mancanti: articoli.filter((_, n) => !s.dove[n]),
    urlMappe: urlGoogleMaps(origine, ordine)
  };
}

export interface RisultatoPercorso {
  migliore: PianoSpesa | null;
  perNumeroNegozi: PianoSpesa[];   // il miglior piano con 1, 2, 3… negozi
}

export function ottimizzaPercorso(
  articoli: ArticoloPercorso[], negozi: Negozio[], prezzi: TabellaPrezzi, origine: Posizione, opz: OpzioniPercorso
): RisultatoPercorso {
  const massimi = prezziMassimi(articoli, prezzi);

  // si ragiona per insegna (i prezzi valgono per insegna) e si considerano tutte quelle con almeno un prezzo:
  // scartarne qualcuna può far perdere il prezzo più basso. Di ognuna contano le 3 sedi più vicine.
  const sedi = new Map<string, Negozio[]>();
  for (const n of [...negozi].sort((a, b) => a.distanza - b.distanza)) {
    if (!articoli.some(a => (prezzi[a.id]?.[n.insegna] ?? 0) > 0)) continue;
    const s = sedi.get(n.insegna);
    if (!s) sedi.set(n.insegna, [n]);
    else if (s.length < 3) s.push(n);
  }
  const insegne = [...sedi.keys()];
  const distanza = new Map(insegne.map(i => [i, sedi.get(i)![0].distanza]));

  const minK = Math.max(1, opz.minNegozi ?? 1);
  const maxK = Math.max(1, Math.min(4, opz.maxNegozi, insegne.length));
  const migliori: { scelta: Scelta; piano: PianoSpesa }[] = [];

  for (let k = 1; k <= maxK; k++) {
    // prima chi trova più articoli, poi chi spende meno; i km si calcolano solo per i pari merito
    let pari: Scelta[] = [];
    for (const insieme of combinazioni(insegne, k)) {
      const s = valuta(insieme, articoli, prezzi, massimi, distanza);
      if (!s || !s.trovati) continue;
      const m = pari[0];
      const diff = !m ? -1 : s.trovati !== m.trovati ? m.trovati - s.trovati : s.punteggio - m.punteggio;
      if (Math.abs(diff) < 0.005) pari.push(s);
      else if (diff < 0) pari = [s];
    }
    const piani = pari.slice(0, 50).map(scelta => ({ scelta, piano: componiPiano(scelta, articoli, prezzi, sedi, origine) }));
    if (piani.length) migliori.push(piani.reduce((a, b) => (b.piano.km < a.piano.km ? b : a)));
  }

  // il migliore tra i giri con almeno minK negozi, ma senza mai rinunciare a degli articoli per arrivarci;
  // se non ce ne sono (un negozio ha già i prezzi più bassi di tutto) il migliore in assoluto
  const massimo = Math.max(0, ...migliori.map(m => m.scelta.trovati));
  const completi = migliori.filter(m => m.scelta.trovati === massimo);
  const ammessi = completi.filter(m => m.piano.tappe.length >= minK);
  const scelto = (ammessi.length ? ammessi : completi).reduce<(typeof migliori)[0] | null>(
    (a, b) => (!a || b.scelta.punteggio < a.scelta.punteggio - 0.005 ? b : a), null); // a pari spesa meno tappe
  return { migliore: scelto?.piano ?? null, perNumeroNegozi: migliori.map(m => m.piano) };
}
