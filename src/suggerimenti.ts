// Autocompletamento per l'inserimento manuale della lista della spesa.
// Fonti, in ordine di priorità: prodotti usati di recente (sul telefono), prodotti comuni,
// prodotti del catalogo raccolto dai siti (con marca, formato, insegne e prezzo più basso).
import { normalizza, type Catalogo } from './catalogo';

export type FonteSuggerimento = 'recente' | 'comune' | 'catalogo';

export interface Suggerimento {
  testo: string;
  marca: string | null;
  formato: string | null;
  fonte: FonteSuggerimento;
  insegne: number;          // in quante insegne c'è (solo catalogo)
  prezzoMin: number | null; // prezzo più basso trovato (solo catalogo)
  chiave: string;           // testo normalizzato (per i doppioni)
  parole: string[];         // parole normalizzate (per la ricerca)
}

// sono Mr. Wolf: risolvo problemi
const CHIAVE_STORICO = 'spesasmart_storico_prodotti';
const MAX_STORICO = 150;

// prodotti comuni, scritti in modo generico (si abbinano bene con tutte le insegne)
export const COMUNI = [
  'Latte parzialmente scremato', 'Latte intero', 'Latte fresco intero', 'Latte fresco parzialmente scremato',
  'Latte senza lattosio', 'Yogurt bianco', 'Yogurt alla frutta', 'Yogurt greco', 'Burro', 'Panna da cucina',
  'Latte di capra', 'Yogurt di capra', 'Caprino fresco', 'Ricotta di capra', 'Formaggio di capra', 'Formaggio stagionato di capra',
  'Burro di capra', 'Mozzarella', 'Parmigiano Reggiano', 'Grana Padano', 'Ricotta', 'Stracchino', 'Gorgonzola', 'Mascarpone',
  'Uova', 'Prosciutto cotto', 'Prosciutto crudo', 'Salame', 'Mortadella', 'Bresaola', 'Speck', 'Wurstel',
  'Guanciale', 'Pancetta a cubetti', 'Petto di pollo', 'Fettine di pollo', 'Cosce di pollo', 'Carne macinata',
  'Fettine di vitello', 'Salsiccia', 'Hamburger', 'Tonno in scatola', 'Tonno all\'olio di oliva', 'Salmone affumicato',
  'Filetti di merluzzo', 'Bastoncini di pesce', 'Pasta spaghetti', 'Pasta penne', 'Pasta fusilli', 'Pasta rigatoni',
  'Pasta integrale', 'Lasagne', 'Gnocchi', 'Tortellini', 'Riso', 'Riso basmati', 'Farina 00', 'Pane in cassetta',
  'Pane', 'Grissini', 'Fette biscottate', 'Crackers', 'Biscotti', 'Cereali', 'Fiocchi d\'avena', 'Merendine',
  'Passata di pomodoro', 'Polpa di pomodoro', 'Pelati', 'Sugo pronto', 'Pesto alla genovese', 'Olio extravergine di oliva',
  'Olio di semi di girasole', 'Aceto di vino', 'Aceto balsamico', 'Sale fino', 'Sale grosso', 'Zucchero', 'Miele',
  'Marmellata', 'Crema spalmabile alle nocciole', 'Caffè macinato', 'Caffè in capsule', 'Tè', 'Camomilla',
  'Acqua naturale', 'Acqua frizzante', 'Succo di frutta', 'Aranciata', 'Cola', 'Birra', 'Vino rosso', 'Vino bianco',
  'Prosecco', 'Ceci in scatola', 'Fagioli in scatola', 'Lenticchie', 'Piselli surgelati', 'Spinaci surgelati',
  'Minestrone surgelato', 'Patatine fritte surgelate', 'Pizza surgelata', 'Gelato', 'Mele', 'Banane', 'Arance',
  'Clementine', 'Limoni', 'Pere', 'Kiwi', 'Uva', 'Fragole', 'Patate', 'Cipolle', 'Aglio', 'Carote', 'Zucchine',
  'Pomodori', 'Pomodorini', 'Insalata', 'Rucola', 'Finocchi', 'Melanzane', 'Peperoni', 'Broccoli', 'Funghi champignon',
  'Carta igienica', 'Carta da cucina', 'Tovaglioli di carta', 'Fazzoletti', 'Detersivo lavatrice', 'Ammorbidente',
  'Detersivo piatti', 'Pastiglie lavastoviglie', 'Sgrassatore', 'Candeggina', 'Sacchi spazzatura', 'Pellicola trasparente',
  'Carta alluminio', 'Shampoo', 'Bagnoschiuma', 'Sapone liquido mani', 'Dentifricio', 'Spazzolino', 'Deodorante',
  'Assorbenti', 'Pannolini', 'Salviette umidificate', 'Cibo per gatti', 'Cibo per cani', 'Lettiera',
  'Pancarrè', 'Formaggio', 'Aceto', 'Acqua', 'Latte', 'Pasta', 'Olio', 'Sale', 'Caffè', 'Pollo', 'Piadine',
  'Focaccia', 'Lievito', 'Cioccolato', 'Maionese', 'Ketchup', 'Senape', 'Olive', 'Capperi', 'Pepe', 'Dado', 'Tisane',
  'Prezzemolo', 'Basilico', 'Sedano', 'Zucca', 'Cavolfiore', 'Radicchio', 'Cetrioli', 'Avocado', 'Ananas', 'Mandarini',
  'Pesche', 'Albicocche', 'Melone', 'Anguria', 'Noci', 'Mandorle', 'Spugne', 'Rasoi', 'Lampadine', 'Colla', 'Lamponi', 'Mirtilli',
  'Cavolo', 'Verza', 'Porri', 'Fave', 'Orzo', 'Farro', 'Polenta', 'Zenzero', 'Origano', 'Salvia', 'Candele'
];

// ---------- pulizia dei nomi del catalogo ----------

const RE_FORMATO = /\b\d+(?:[.,]\d+)?\s*(?:x\s*\d+(?:[.,]\d+)?\s*)?(?:kg|g|gr|grammi|mg|l|lt|litri|litro|ml|cl|pz|pezzi|capsule|lavaggi|rotoli|bustine|cm)\b\.?/gi;

function maiuscolaIniziale(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Dal nome del sito a un testo breve da mettere in lista ("LASAGNE VERDI, con ragù, 500 g" → "Lasagne verdi con ragù"). */
export function pulisciNome(nome: string): string | null {
  if (!nome || nome.length > 90) return null;                      // cesti regalo, descrizioni lunghe
  let t = nome
    .replace(/\((?:con carta vantaggi|prezzo family)[^)]*\)/gi, ' ')
    .replace(/\b(?:al kg|al pezzo|a partire da)\b:?/gi, ' ')
    .replace(RE_FORMATO, ' ')
    .replace(/\s*,\s*/g, ' ')
    .replace(/[:*]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/[\s\-–+.,]+$/g, '')
    .trim();
  if (t.length < 3 || !/[a-zà-ù]{3}/i.test(t)) return null;
  // parole tutte maiuscole di 4+ lettere in minuscolo (le sigle DOP, IGP, UHT restano)
  t = maiuscolaIniziale(t.replace(/\p{L}{4,}/gu, w => (w === w.toUpperCase() ? w.toLowerCase() : w)));
  if (t.length > 60) t = t.slice(0, 60).replace(/\s+\S*$/, '');
  return t;
}

function pulisciMarca(marca: string | null | undefined): string | null {
  const m = String(marca || '').trim();
  if (m.length < 2 || /^banco\b/i.test(m) || /^\d/.test(m)) return null;
  // "BARILLA" → "Barilla" (le marche corte in sigla restano come sono: "MD", "3B")
  if (m === m.toUpperCase() && m.replace(/[^A-Z]/g, '').length > 3) {
    return m.toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
  }
  return m;
}

function pulisciFormato(f: string | null | undefined): string | null {
  const s = String(f || '').trim().toLowerCase()
    .replace(/(\d)\s*(kg|g|ml|cl|l)\b/g, '$1 $2')
    .replace(/\blitr[oi]\b/g, 'l').replace(/\bgr\b/g, 'g');
  return s && s.length <= 15 ? s : null;
}

function crea(testo: string, fonte: FonteSuggerimento, extra: Partial<Suggerimento> = {}): Suggerimento {
  const chiave = normalizza(testo);
  return {
    testo, fonte, chiave,
    marca: extra.marca ?? null,
    formato: extra.formato ?? null,
    insegne: extra.insegne ?? 0,
    prezzoMin: extra.prezzoMin ?? null,
    parole: chiave.split(' ').filter(Boolean)
  };
}

/** Indice dei suggerimenti dal catalogo (da calcolare una volta per catalogo). */
export function indiceCatalogo(catalogo: Catalogo | null, ora = Date.now()): Suggerimento[] {
  if (!catalogo) return [];
  const mappa = new Map<string, { s: Suggerimento; insegne: Set<string>; marche: Map<string, number> }>();
  for (const p of catalogo.prodotti) {
    if (p.validoFino && new Date(p.validoFino).getTime() < ora) continue;   // offerta scaduta
    const testo = pulisciNome(p.nome);
    if (!testo) continue;
    const chiave = normalizza(testo);
    let voce = mappa.get(chiave);
    if (!voce) {
      voce = { s: crea(testo, 'catalogo', { formato: pulisciFormato(p.formato) }), insegne: new Set(), marche: new Map() };
      mappa.set(chiave, voce);
    }
    voce.insegne.add(p.insegna);
    const marca = pulisciMarca(p.marca);
    if (marca) voce.marche.set(marca, (voce.marche.get(marca) || 0) + 1);
    if (p.prezzo > 0 && (voce.s.prezzoMin == null || p.prezzo < voce.s.prezzoMin)) voce.s.prezzoMin = p.prezzo;
    if (!voce.s.formato) voce.s.formato = pulisciFormato(p.formato);
  }
  return Array.from(mappa.values()).map(({ s, insegne, marche }) => {
    s.insegne = insegne.size;
    s.marca = Array.from(marche.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    return s;
  });
}

/** Marche note (catalogo + storico), per il campo Brand. */
export function marcheNote(catalogo: Catalogo | null): string[] {
  const viste = new Map<string, string>();
  const aggiungi = (m: string | null) => { if (m && !viste.has(m.toLowerCase())) viste.set(m.toLowerCase(), m); };
  caricaStorico().forEach(s => aggiungi(s.marca));
  catalogo?.prodotti.forEach(p => aggiungi(pulisciMarca(p.marca)));
  return Array.from(viste.values()).sort((a, b) => a.localeCompare(b, 'it'));
}

// ---------- storico sul telefono ----------

interface VoceStorico { prodotto: string; marca: string | null; formato: string | null; volte: number; ultimo: number }

function leggiStorico(): VoceStorico[] {
  try {
    const v = JSON.parse(localStorage.getItem(CHIAVE_STORICO) || '[]');
    return Array.isArray(v) ? v.filter(x => x && typeof x.prodotto === 'string') : [];
  } catch { return []; }
}

export function caricaStorico(): Suggerimento[] {
  return leggiStorico()
    .sort((a, b) => b.ultimo - a.ultimo)
    .map(v => crea(v.prodotto, 'recente', { marca: v.marca, formato: v.formato, insegne: v.volte }));
}

/** Ricorda un prodotto aggiunto a mano (con marca e formato), per suggerirlo le volte dopo. */
export function ricordaProdotto(prodotto: string, marca: string | null, formato: string | null) {
  const testo = prodotto.trim();
  if (!testo) return;
  try {
    const chiave = normalizza(testo);
    const elenco = leggiStorico();
    const esiste = elenco.find(v => normalizza(v.prodotto) === chiave);
    if (esiste) {
      esiste.prodotto = testo;
      esiste.marca = marca || esiste.marca;
      esiste.formato = formato || esiste.formato;
      esiste.volte += 1;
      esiste.ultimo = Date.now();
    } else {
      elenco.push({ prodotto: testo, marca, formato, volte: 1, ultimo: Date.now() });
    }
    elenco.sort((a, b) => b.ultimo - a.ultimo);
    localStorage.setItem(CHIAVE_STORICO, JSON.stringify(elenco.slice(0, MAX_STORICO)));
  } catch { /* memoria del telefono piena o non disponibile: si va avanti senza storico */ }
}

const INDICE_COMUNI = COMUNI.map(t => crea(t, 'comune'));

// ---------- ricerca ----------

/** Suggerimenti per quello che si sta scrivendo: ogni parola scritta deve essere l'inizio di una parola del prodotto. */
export function cercaSuggerimenti(testo: string, storico: Suggerimento[], catalogo: Suggerimento[], max = 8): Suggerimento[] {
  const q = normalizza(testo).split(' ').filter(Boolean);
  if (!q.length || q.join('').length < 2) return [];
  const intero = normalizza(testo);

  const punteggio = (s: Suggerimento): number => {
    let pos = -1;
    for (const t of q) {
      const i = s.parole.findIndex(p => p.startsWith(t));
      if (i < 0) return -1;
      if (pos < 0) pos = i;
    }
    let pt = s.fonte === 'recente' ? 1000 + Math.min(s.insegne, 50) : s.fonte === 'comune' ? 500 : Math.min(s.insegne, 10) * 10;
    if (s.chiave.startsWith(intero)) pt += 200;
    else if (pos === 0) pt += 100;
    pt -= s.parole.length * 3;                 // a parità, prima i nomi brevi
    return pt;
  };

  const visti = new Set<string>();
  const risultati: Array<{ s: Suggerimento; pt: number }> = [];
  for (const s of [...storico, ...INDICE_COMUNI, ...catalogo]) {
    if (visti.has(s.chiave)) continue;
    const pt = punteggio(s);
    if (pt < 0) continue;
    visti.add(s.chiave);
    risultati.push({ s, pt });
  }
  return risultati.sort((a, b) => b.pt - a.pt).slice(0, max).map(r => r.s);
}
