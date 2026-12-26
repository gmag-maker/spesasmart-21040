// Fase 2: lettura del catalogo prezzi raccolto e abbinamento con la lista della spesa.
// Nessuna AI: normalizzazione dei nomi, sinonimi, somiglianza tra parole e confronto dei formati.

export interface ProdottoCatalogo {
  insegna: string;
  nome: string;
  marca: string | null;
  formato: string | null;
  prezzo: number;
  prezzoPieno: number | null;
  inOfferta: boolean;
  prezzoUnitario: number | null;
  unitaPrezzoUnitario: string | null;
  validoFino: string | null;
  url: string | null;
  fonte: string;
  query: string | null;
  normale?: boolean;             // prezzo di tutti i giorni, ricordato da un volantino passato
  rilevatoIl: string;
}

export interface Catalogo {
  versione: number;
  generatoIl: string;
  zona?: string;
  insegne: Record<string, { stato: string; prodotti: number; offerte: number; aggiornatoIl: string | null; errori?: string[] }>;
  prodotti: ProdottoCatalogo[];
}

export interface ArticoloRichiesto {
  id: string;
  prodotto: string;
  brand_preferito?: string | null;
  formato?: string | null;
}

export interface Abbinamento {
  prodotto: ProdottoCatalogo;
  punteggio: number;
  prezzoConfezione: number;      // prezzo per una confezione del formato richiesto
  prezzoPienoConfezione: number | null;
  riproporzionato: boolean;      // formato diverso: prezzo ricalcolato dal prezzo al kg/l
  marcaDiversa: boolean;
  quantita?: string;             // lista senza formato: quantità a cui sono riportati i prezzi ("250 g")
  quantitaIncerta?: boolean;     // il negozio non dice quanto prodotto c'è: prezzo della confezione così com'è
}

// sono Mr. Wolf: risolvo problemi
export const CHIAVE_URL_CATALOGO = 'spesasmart_catalogo_url';
// catalogo pubblicato dal raccoglitore su GitHub (usato se non se ne imposta un altro)
export const URL_CATALOGO_PREDEFINITO = 'https://raw.githubusercontent.com/gmag-maker/spesasmart-21040/main/data/catalogo.json';
const CHIAVE_CACHE = 'spesasmart_catalogo_cache';

// ---------- normalizzazione ----------

const SINONIMI: Array<[RegExp, string]> = [
  [/\bparmig\w*/g, 'parmigiano'],
  [/\bpomod\w*/g, 'pomodoro'],
  [/\bmozz\w*/g, 'mozzarella'],
  [/\bprosc\w*/g, 'prosciutto'],
  [/\bevo\b|\bextra vergine\b|\bextravergine\b/g, 'extravergine'],
  [/\bolio extravergine\b/g, 'olio extravergine oliva'],
  [/\bp\.?\s?s\.?\b|\bparz\w* screm\w*/g, 'parzialmente scremato'],
  [/\bcarta igien\w*/g, 'carta igienica'],
  [/\bacqua nat\w*/g, 'acqua naturale'],
  [/\bcaffe\b/g, 'caffe'],
  [/\bbisc\b/g, 'biscotti'],
  [/\bspagh\w*/g, 'spaghetti'],
  [/\bpane? carre\b|\bpane? bauletto\b|\bpane in cassetta\b/g, 'pancarre pane'],
  [/\bbagnodoccia\b/g, 'bagnoschiuma']
];

// sono Mr. Wolf: risolvo problemi
const STOP = new Set(['di', 'da', 'del', 'della', 'dei', 'delle', 'al', 'alla', 'con', 'in', 'e', 'per', 'il', 'la', 'lo', 'le', 'gli', 'un', 'una', 'x', 'g', 'kg', 'ml', 'l', 'pz', 'gr', 'cl', 'conf', 'confezione', 'fresco', 'fresca', 'classico', 'classica']);

export function normalizza(s: string | null | undefined): string {
  let t = String(s || '')
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[’']/g, ' ')
    .replace(/[^a-z0-9. ]+/g, ' ');
  for (const [re, sost] of SINONIMI) t = t.replace(re, sost);
  return t.replace(/\./g, ' ').replace(/\s+/g, ' ').trim();
}

export function tokens(s: string | null | undefined): string[] {
  return normalizza(s).split(' ').filter(t => t.length > 1 && !STOP.has(t) && !/^\d+$/.test(t));
}

// Parole corte: vale solo la stessa parola al singolare/plurale ("uovo"/"uova", "birra"/"birre"),
// altrimenti "pane" troverebbe "panettone" e "latte" troverebbe "latteria".
function stessaParola(a: string, b: string): boolean {
  if (a === b) return true;
  if (/^latt[ae]$/.test(a) && /^latt[ae]$/.test(b)) return false; // la latta non è il plurale del latte
  const corta = Math.min(a.length, b.length);
  if (corta <= 5) return corta >= 4 && a.length === b.length && a.slice(0, -1) === b.slice(0, -1) && /[aeiou]{2}/.test(a.slice(-1) + b.slice(-1));
  // "biscotti"/"biscotto", "pomodori"/"pomodorini", ma non "assorbenti"/"assortiti"
  let uguali = 0;
  while (uguali < corta && a[uguali] === b[uguali]) uguali++;
  return uguali >= Math.max(5, corta - 2);
}

function tokenCorrisponde(t: string, lista: string[]): boolean {
  return lista.some(x => stessaParola(t, x));
}

// parole di categoria spesso assenti nel nome del prodotto ("pasta spaghetti" -> "Spaghetti n.5")
const GENERICI = new Set(['pasta', 'carne', 'frutta', 'verdura', 'formaggio', 'salume', 'bevanda', 'bibita', 'prodotto', 'confezione']);

export function somiglianza(richiesta: string, nome: string): number {
  let q = tokens(richiesta);
  const n0 = tokens(nome);
  if (q.length > 1 && GENERICI.has(q[0]) && !tokenCorrisponde(q[0], n0)) q = q.slice(1);
  const n = tokens(nome);
  if (q.length === 0 || n.length === 0) return 0;
  let hit = 0;
  for (const t of q) if (tokenCorrisponde(t, n)) hit++;
  // la prima parola (es. "latte", "pasta") conta di più
  const primaOk = tokenCorrisponde(q[0], n);
  // parole in più nel nome trovato ("chicken salad di petto di pollo") abbassano il punteggio
  const extra = n.filter(t => !tokenCorrisponde(t, q)).length;
  const precisione = n.length ? (n.length - extra) / n.length : 0;
  return (hit / q.length) * (primaOk ? 1 : 0.6) * (0.75 + 0.25 * precisione);
}

// "Panzerotti con pomodoro e mozzarella", "patè al tonno", "dischetti di pane": la parola cercata c'è,
// ma è un ingrediente o un'aggiunta. Il prodotto cercato deve essere il soggetto del nome.
const INTRODUCE_INGREDIENTE = new Set(['con', 'in', 'al', 'allo', 'alla', 'all', 'ai', 'agli', 'alle', 'e', 'ed', 'per', 'gusto', 'sapore', 'ripieno', 'ripieni', 'farcito', 'farciti', 'lievito', 'preparato']);
// "filetti di tonno", "fette di prosciutto": qui il "di" introduce proprio il prodotto cercato
const TAGLI = /^(filett|petto|petti|fett|cosc|macinat|carne|confezion|bottigli|polpa|bocconcin|vaschett|busta|pacco)/;

function eSoggetto(richiesta: string, nome: string): boolean {
  let q = tokens(richiesta);
  const parole = normalizza(nome).split(' ');
  if (q.length > 1 && GENERICI.has(q[0]) && !tokenCorrisponde(q[0], parole)) q = q.slice(1);
  if (q.length === 0) return true;
  const posizioni = parole.map((p, i) => (stessaParola(q[0], p) ? i : -1)).filter(i => i >= 0);
  if (posizioni.length === 0) return true; // lo decide il punteggio
  return posizioni.some(i => {
    const prima = parole.slice(0, i);
    if (prima.some(p => INTRODUCE_INGREDIENTE.has(p))) return false;
    const di = prima.findIndex(p => /^(di|del|della|dello|dei|delle)$/.test(p));
    return di < 0 || prima.slice(0, di).some(p => TAGLI.test(p));
  });
}

// ---------- formati ----------

const UNITA: Record<string, [number, 'g' | 'ml' | 'pz']> = {
  kg: [1000, 'g'], g: [1, 'g'], gr: [1, 'g'], hg: [100, 'g'],
  l: [1000, 'ml'], lt: [1000, 'ml'], litri: [1000, 'ml'], litro: [1000, 'ml'], ml: [1, 'ml'], cl: [10, 'ml'],
  pz: [1, 'pz'], pezzi: [1, 'pz'], rotoli: [1, 'pz'], uova: [1, 'pz'], capsule: [1, 'pz'], lavaggi: [1, 'pz']
};

export function parseFormato(testo: string | null | undefined): { base: number; dim: 'g' | 'ml' | 'pz' } | null {
  if (!testo) return null;
  const s = String(testo).toLowerCase().replace(/,/g, '.')
    // "4+2 rotoli" sono 6 rotoli
    .replace(/(\d+)\s*\+\s*(\d+)(?=\s*(?:pz|pezzi|rotoli|uova|capsule|lavaggi)\b)/g, (_, a, b) => String(+a + +b));
  const re = /(?:(\d+)\s*[x×]\s*)?(\d+(?:\.\d+)?)\s*(kg|gr|g|hg|litri|litro|lt|l|ml|cl|pz|pezzi|rotoli|uova|capsule|lavaggi)\b/g;
  let m: RegExpExecArray | null;
  let best: { base: number; dim: 'g' | 'ml' | 'pz' } | null = null;
  while ((m = re.exec(s))) {
    const mult = m[1] ? parseInt(m[1], 10) : 1;
    const [fattore, dim] = UNITA[m[3]];
    const base = mult * parseFloat(m[2]) * fattore;
    if (base > 0) best = { base, dim };
  }
  return best;
}

/** Quanto prodotto c'è nella confezione; "4+2 rotoli" nel nome vale più del formato, dove spesso resta solo il 2. */
function misuraProdotto(p: ProdottoCatalogo) {
  const nome = parseFormato(p.nome);
  return nome && /\d\s*\+\s*\d+\s*(?:pz|pezzi|rotoli|uova|capsule|lavaggi)\b/i.test(p.nome) ? nome : parseFormato(p.formato) || nome;
}

// ---------- categorie incompatibili ----------

// Parole che trasformano il prodotto in un'altra cosa: se sono nel nome trovato ma non nella
// richiesta, l'abbinamento è sbagliato ("latte" -> "yogurt ... latte italiano", "petto di pollo" -> "... al forno").
const ALTRO_PRODOTTO = [
  'yogurt', 'yogur', 'gelat', 'budin', 'dessert', 'merend', 'biscott', 'cracker', 'grissin', 'snack', 'chips', 'patatin',
  'torta', 'crostat', 'cioccolat', 'crema', 'salsa', 'sugo', 'sughi', 'ragu', 'pesto', 'brodo', 'dado',
  'insalat', 'piadin', 'pizza', 'panin', 'tramezz', 'wurstel', 'hamburger', 'burger', 'cotolett', 'cordon',
  'nugget', 'crocchet', 'polpett', 'spiedin', 'involtin', 'impanat', 'panat', 'forno', 'arrost', 'cotto', 'cotta',
  'grigliat', 'affumicat', 'precott', 'pronto', 'pronta', 'condit', 'marinat', 'surgel', 'liofilizz',
  'formaggi', 'formaggio', 'burro', 'panna', 'mascarpone', 'ricotta', 'stracchino', 'caffe', 'cacao', 'te ',
  'bevanda', 'drink', 'frullat', 'succo', 'shampoo', 'bagnoschiuma', 'sapone', 'detersiv', 'cibo', 'crocchin',
  'caramell', 'sandwich', 'nettar', 'gatto', 'gatti', 'cane ', 'cani ', 'baby', 'neonat', 'proseguimento', 'nidina', 'lattant', 'omogeneizz',
  'lompo', 'pate ', 'vitel', 'panciott', 'panzerott', 'panettone', 'pandoro', 'colomba', 'tazzin', 'bicchier', 'porcellana', 'decongelat', 'micellar', 'demineralizz', 'ossigenat', 'senza lattosio', 'zymil', 'polvere', 'condensat'
];

function altroProdotto(richiesta: string, nome: string): boolean {
  const r = ` ${normalizza(richiesta)} `;
  const n = ` ${normalizza(nome)} `;
  // "tè" da solo è quello in bustine o foglie, non la bevanda in bottiglia
  if (/^ te $/.test(r) && (parseFormato(nome)?.dim === 'ml' || /\s(pesca|limone|fredd\w*|zucchero)\s/.test(n))) return true;
  // "fresco" richiesto: niente UHT o lunga conservazione
  if (/\sfresc[oa]\s/.test(r) && /\suht\s|lunga conservazione|\sa lunga\s/.test(n)) return true;
  return ALTRO_PRODOTTO.some(p => {
    const re = new RegExp(`\\s${p}`);
    return re.test(n) && !re.test(r);
  });
}

// ---------- abbinamento ----------

export function trovaNelCatalogo(art: ArticoloRichiesto, insegna: string, catalogo: Catalogo | null, ora = Date.now(), ogniMisura = false): Abbinamento | null {
  if (!catalogo) return null;
  const candidati = catalogo.prodotti.filter(p => p.insegna === insegna && p.prezzo > 0 &&
    (!p.validoFino || new Date(p.validoFino).getTime() > ora));
  if (candidati.length === 0) return null;

  const fRich = parseFormato(art.formato);
  const marcaTok = tokens(art.brand_preferito);
  const risultati: Abbinamento[] = [];

  for (const p of candidati) {
    // le note tra parentesi ("con PENNYCard", "prezzo Family") non fanno parte del nome
    const testo = `${p.nome.replace(/\([^)]*\)/g, ' ')} ${p.marca || ''}`;
    let punteggio = somiglianza(art.prodotto, testo);
    if (punteggio < 0.55) continue;
    if (altroProdotto(art.prodotto, `${p.nome} ${p.formato || ''}`)) continue;
    if (!eSoggetto(art.prodotto, p.nome.replace(/\([^)]*\)/g, ' '))) continue;

    let marcaDiversa = false;
    if (marcaTok.length) {
      const tp = tokens(testo);
      if (marcaTok.every(t => tokenCorrisponde(t, tp))) punteggio += 0.3;
      else marcaDiversa = true;
    }

    let prezzoConfezione = p.prezzo;
    let prezzoPienoConfezione = p.prezzoPieno;
    let riproporzionato = false;
    const fProd = misuraProdotto(p);
    // prezzo al kg/l impossibile per la spesa di tutti i giorni: dato da scartare
    // (nessun tetto al prezzo al kg: cosmetici, profumi e detersivi possono costare molto al kg)
    if (!fProd && p.prezzo > 150) continue;
    if (fRich && !fProd) {
      // senza formato si usa il prezzo al kg/l, se c'è; altrimenti il prezzo non è confrontabile
      const u = (p.unitaPrezzoUnitario || '').toLowerCase();
      const dimUnitaria = /kg/.test(u) ? 'g' : /\/\s*l\b|litro/.test(u) ? 'ml' : /pz|pezzo/.test(u) ? 'pz' : null;
      if (p.prezzoUnitario && p.prezzoUnitario > 0 && dimUnitaria === fRich.dim) {
        const quantita = fRich.dim === 'pz' ? fRich.base : fRich.base / 1000;
        prezzoConfezione = Math.round(p.prezzoUnitario * quantita * 100) / 100;
        prezzoPienoConfezione = p.prezzoPieno ? Math.round(prezzoConfezione * (p.prezzoPieno / p.prezzo) * 100) / 100 : null;
        riproporzionato = true;
      } else {
        // né formato né prezzo al kg/l: si accetta solo se il nome corrisponde molto bene
        if (punteggio < 0.95) continue;
        punteggio -= 0.15;
      }
    }
    if (fRich && fProd) {
      if (fRich.dim !== fProd.dim) {
        // pezzi contro grammi/litri: prezzi non confrontabili
        continue;
      } else {
        const rapporto = fRich.base / fProd.base;
        // formati troppo diversi (250 g contro 4x250 g, 1 l contro 6x1,5 l): non confrontabili
        if (!ogniMisura && (rapporto < 0.5 || rapporto > 2)) continue;
        // formato del sito incoerente con il suo prezzo al kg/l (es. "1 kg" a 3,19 € ma 9,11 €/kg):
        // vale il prezzo al kg/l, che il sito calcola sulla confezione vera
        const u = (p.unitaPrezzoUnitario || '').toLowerCase();
        const dimUnitaria = /kg/.test(u) ? 'g' : /\/\s*l\b|litro/.test(u) ? 'ml' : null;
        const unitarioDalFormato = fProd.dim !== 'pz' ? p.prezzo / (fProd.base / 1000) : 0;
        if (p.prezzoUnitario && p.prezzoUnitario > 0 && dimUnitaria === fRich.dim && unitarioDalFormato > 0 &&
            Math.abs(unitarioDalFormato - p.prezzoUnitario) / p.prezzoUnitario > 0.25) {
          prezzoConfezione = Math.round(p.prezzoUnitario * (fRich.base / 1000) * 100) / 100;
          prezzoPienoConfezione = p.prezzoPieno ? Math.round(prezzoConfezione * (p.prezzoPieno / p.prezzo) * 100) / 100 : null;
          riproporzionato = true;
        } else if (Math.abs(rapporto - 1) > 0.02) {
          // il prezzo si porta sempre al formato richiesto (800 g -> 1 kg, 560 g -> 700 g)
          prezzoConfezione = Math.round(p.prezzo * rapporto * 100) / 100;
          prezzoPienoConfezione = p.prezzoPieno ? Math.round(p.prezzoPieno * rapporto * 100) / 100 : null;
          riproporzionato = true;
        }
        if (rapporto < 0.5 || rapporto > 2) punteggio -= 0.2;
        else if (rapporto < 0.8 || rapporto > 1.25) punteggio -= 0.1;
        else punteggio += 0.1;
      }
    }
    risultati.push({ prodotto: p, punteggio, prezzoConfezione, prezzoPienoConfezione, riproporzionato, marcaDiversa });
  }
  if (risultati.length === 0) return null;

  // prima chi rispetta la marca, poi il punteggio, a parità il prezzo più basso
  risultati.sort((a, b) => {
    if (a.marcaDiversa !== b.marcaDiversa) return a.marcaDiversa ? 1 : -1;
    if (Math.abs(a.punteggio - b.punteggio) > 0.05) return b.punteggio - a.punteggio;
    return a.prezzoConfezione - b.prezzoConfezione;
  });
  return risultati[0];
}

function scriviFormato(base: number, dim: 'g' | 'ml' | 'pz'): string {
  const n = (v: number) => String(Math.round(v * 100) / 100).replace('.', ',');
  if (dim === 'pz') return `${n(base)} pz`;
  return base >= 1000 ? `${n(base / 1000)} ${dim === 'g' ? 'kg' : 'l'}` : `${n(base)} ${dim}`;
}

/**
 * Il prodotto di ogni insegna, con prezzi confrontabili. Se la lista non indica il formato si sceglie la misura
 * più tipica tra i negozi e tutti i prezzi si riportano a quella: altrimenti vincerebbe la confezione più piccola.
 */
export function abbinaInsegne(art: ArticoloRichiesto, insegne: string[], catalogo: Catalogo | null, ora = Date.now()): Map<string, Abbinamento> {
  const out = new Map<string, Abbinamento>();
  for (const i of insegne) {
    const a = trovaNelCatalogo(art, i, catalogo, ora);
    if (a) out.set(i, a);
  }
  if (parseFormato(art.formato)) return out;

  const misura = (a: Abbinamento) => misuraProdotto(a.prodotto);
  const misure = [...out.values()].map(misura).filter(m => m !== null);
  const conta = (dim: string) => misure.filter(m => m.dim === dim).length;
  const dim = (['g', 'ml', 'pz'] as const).reduce((x, y) => (conta(y) > conta(x) ? y : x));
  const basi = misure.filter(m => m.dim === dim).map(m => m.base).sort((a, b) => a - b);
  if (basi.length < 2) return out;
  const quantita = scriviFormato(basi[(basi.length - 1) >> 1], dim); // la misura di mezzo

  for (const [i, a] of out) {
    const pari = trovaNelCatalogo({ ...art, formato: quantita }, i, catalogo, ora, true);
    // chi vende solo confezioni di misura ignota resta in lista, ma segnalato
    if (pari && (misura(pari) || pari.riproporzionato)) out.set(i, { ...pari, quantita });
    else out.set(i, { ...a, quantita, quantitaIncerta: true });
  }
  return out;
}

// ---------- caricamento ----------

export function urlCatalogoSalvato(): string {
  try { return localStorage.getItem(CHIAVE_URL_CATALOGO) || ''; } catch { return ''; }
}

export function salvaUrlCatalogo(url: string) {
  try {
    if (url) localStorage.setItem(CHIAVE_URL_CATALOGO, url);
    else localStorage.removeItem(CHIAVE_URL_CATALOGO);
  } catch { /* ignora */ }
}

export function catalogoInCache(): Catalogo | null {
  try {
    const s = localStorage.getItem(CHIAVE_CACHE);
    return s ? ripulisci(JSON.parse(s)) : null;
  } catch { return null; }
}

// sono Mr. Wolf: risolvo problemi
function valido(d: any): d is Catalogo {
  return d && Array.isArray(d.prodotti) && typeof d.generatoIl === 'string';
}

// Sconto oltre il 60%: quasi sempre uno dei due prezzi è unitario (al pezzo o al kg), non della confezione.
export function scontoImplausibile(p: { prezzo: number; prezzoPieno: number | null }): boolean {
  return !!p.prezzoPieno && p.prezzoPieno > 0 && p.prezzo / p.prezzoPieno < 0.4;
}

// Un'offerta senza data di scadenza, letta più di una settimana fa, non si può più dare per valida:
// si torna al prezzo pieno, se c'è; altrimenti il prezzo si toglie.
export const GIORNI_OFFERTA_SENZA_SCADENZA = 7;

export function ripulisci(d: Catalogo, ora = Date.now()): Catalogo {
  const prodotti: ProdottoCatalogo[] = [];
  for (let p of d.prodotti) {
    if (p.nome.includes('&')) p = { ...p, nome: p.nome.replace(/&#0?34;|&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&amp;/g, '&') };
    // offerta scaduta (telefono senza connessione, catalogo non ancora aggiornato): vale il prezzo normale
    if (p.validoFino && new Date(p.validoFino).getTime() <= ora) {
      if (!p.prezzoPieno || p.prezzoPieno < p.prezzo || scontoImplausibile(p)) continue;
      const prezzoUnitario = p.prezzoUnitario ? Math.round(p.prezzoUnitario * (p.prezzoPieno / p.prezzo) * 100) / 100 : null;
      p = { ...p, prezzo: p.prezzoPieno, prezzoPieno: null, inOfferta: false, validoFino: null, prezzoUnitario, normale: true };
    }
    if (scontoImplausibile(p) || /\breparto\b.*\bpresente\b/i.test(p.nome)) continue; // avvisi del volantino, non prodotti
    const giorni = (ora - new Date(p.rilevatoIl).getTime()) / 86400000;
    if (p.inOfferta && !p.validoFino && giorni > GIORNI_OFFERTA_SENZA_SCADENZA) {
      if (!p.prezzoPieno || p.prezzoPieno < p.prezzo) continue;
      const prezzoUnitario = p.prezzoUnitario ? Math.round(p.prezzoUnitario * (p.prezzoPieno / p.prezzo) * 100) / 100 : null;
      prodotti.push({ ...p, prezzo: p.prezzoPieno, prezzoPieno: null, inOfferta: false, prezzoUnitario, normale: true });
      continue;
    }
    prodotti.push(p);
  }
  // i conteggi per insegna seguono i prezzi davvero usati
  const insegne: Catalogo['insegne'] = {};
  for (const [nome, info] of Object.entries(d.insegne || {})) insegne[nome] = { ...info, prodotti: 0, offerte: 0 };
  for (const p of prodotti) {
    const i = insegne[p.insegna];
    if (!i) continue;
    i.prodotti++;
    if (p.inOfferta) i.offerte++;
  }
  return { ...d, insegne, prodotti };
}

// Ordine: indirizzo impostato nell'app -> /api/catalogo (server) -> /catalogo.json -> copia salvata sul telefono
export async function caricaCatalogo(): Promise<{ catalogo: Catalogo | null; origine: string; errore?: string }> {
  const tentativi: Array<[string, string]> = [];
  const personale = urlCatalogoSalvato() || URL_CATALOGO_PREDEFINITO;
  // senza marcatempo: se il catalogo non è cambiato il server risponde "uguale" e non si riscarica
  if (personale) tentativi.push([personale, 'indirizzo impostato']);
  // percorsi relativi alla base dell'app (su GitHub Pages è /spesasmart-21040/, non la radice del dominio)
  const base = import.meta.env.BASE_URL || '/';
  tentativi.push([base + 'api/catalogo', 'server app']);
  tentativi.push([base + 'catalogo.json?t=' + Date.now(), 'file app']);

  let ultimoErrore = '';
  for (const [url, origine] of tentativi) {
    try {
      const r = await fetch(url, { cache: 'no-cache' });
      if (!r.ok) { ultimoErrore = `${origine}: HTTP ${r.status}`; continue; }
      const d = await r.json();
      if (!valido(d)) { ultimoErrore = `${origine}: formato non valido`; continue; }
      try { localStorage.setItem(CHIAVE_CACHE, JSON.stringify(d)); } catch { /* spazio pieno: si usa solo in memoria */ }
      return { catalogo: ripulisci(d), origine };
    } catch (e: any) {
      ultimoErrore = `${origine}: ${e?.message || 'non raggiungibile'}`;
    }
  }
  const cache = catalogoInCache();
  if (cache) return { catalogo: cache, origine: 'copia salvata', errore: ultimoErrore };
  return { catalogo: null, origine: '', errore: ultimoErrore };
}

// Testo per raccoglitore/prodotti.txt a partire dalla lista attuale
export function listaPerRaccoglitore(articoli: ArticoloRichiesto[]): string {
  const righe = articoli.map(a => normalizza(`${a.prodotto} ${a.brand_preferito || ''}`)).filter(Boolean);
  return Array.from(new Set(righe)).join('\n');
}
