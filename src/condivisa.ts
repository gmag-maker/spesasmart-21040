// Lista della spesa comune tra più telefoni, senza account.
// Chi crea la lista riceve un codice segreto (128 bit casuali) dentro un link;
// chi apre il link usa la stessa lista. I dati stanno su Supabase (piano gratuito)
// e si leggono/scrivono solo tramite due funzioni che richiedono il codice esatto.

const SUPABASE_URL = 'https://gqrfkpqqpsjvndlswbir.supabase.co';
// chiave pubblica: può stare nell'app, la tabella non è accessibile direttamente
const SUPABASE_KEY = 'sb_publishable_0xIPLs2ZQ64XlpSDue7Ygw_MFoypnOS';

const CHIAVE_CODICE = 'spesasmart_codice_lista';

export interface ArticoloComune {
  id: string;
  prodotto: string;
  brand_preferito?: string | null;
  confezioni: number;
  formato?: string | null;
}

export interface DatiLista {
  titolo: string;
  articoli: ArticoloComune[];
}

export interface Remota {
  dati: DatiLista;
  versione: number;
}

// sono Mr. Wolf: risolvo problemi
async function rpc<T>(funzione: string, corpo: Record<string, unknown>): Promise<T> {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${funzione}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY },
    body: JSON.stringify(corpo)
  });
  if (!r.ok) throw new Error(`Lista comune non raggiungibile (HTTP ${r.status})`);
  return r.json();
}

export function nuovoCodice(): string {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
}

// sono Mr. Wolf: risolvo problemi
export function codiceSalvato(): string {
  try { return localStorage.getItem(CHIAVE_CODICE) || ''; } catch { return ''; }
}

export function salvaCodice(codice: string) {
  try {
    if (codice) localStorage.setItem(CHIAVE_CODICE, codice);
    else localStorage.removeItem(CHIAVE_CODICE);
  } catch { /* ignora */ }
}

// "?lista=CODICE" nell'indirizzo: lo legge e lo toglie dalla barra
export function codiceDaIndirizzo(): string {
  const url = new URL(window.location.href);
  const c = url.searchParams.get('lista') || '';
  if (c) {
    url.searchParams.delete('lista');
    window.history.replaceState(null, '', url.pathname + (url.search || '') + url.hash);
  }
  return /^[a-f0-9]{32}$/.test(c) ? c : '';
}

export function linkCondivisione(codice: string): string {
  return `${window.location.origin}${window.location.pathname}?lista=${codice}`;
}

// sono Mr. Wolf: risolvo problemi
export async function leggi(codice: string): Promise<Remota | null> {
  const r = await rpc<{ dati: DatiLista; versione: number } | null>('leggi_lista', { p_codice: codice });
  if (!r || !r.dati) return null;
  return { dati: { titolo: r.dati.titolo || 'La mia spesa', articoli: Array.isArray(r.dati.articoli) ? r.dati.articoli : [] }, versione: r.versione };
}

export async function salva(codice: string, dati: DatiLista, versioneAttesa: number | null):
  Promise<{ ok: true; versione: number } | { ok: false; remota: Remota }> {
  const r = await rpc<any>('salva_lista', { p_codice: codice, p_dati: dati, p_versione_attesa: versioneAttesa });
  if (r.ok) return { ok: true, versione: r.versione };
  return { ok: false, remota: { dati: { titolo: r.dati?.titolo || 'La mia spesa', articoli: r.dati?.articoli || [] }, versione: r.versione } };
}

// il database può restituire le chiavi in un altro ordine: si confrontano ordinate
const ordinato = (v: unknown) => JSON.stringify(v, (_k, x) =>
  x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([p], [q]) => p.localeCompare(q))) : x);
const uguale = (a: unknown, b: unknown) => ordinato(a) === ordinato(b);

// Unione a tre vie per articolo: parte dalla versione dell'altro telefono e applica
// le modifiche fatte qui rispetto all'ultima versione comune (aggiunte, tolte, cambiate).
export function unisci(base: ArticoloComune[], locale: ArticoloComune[], remota: ArticoloComune[]): ArticoloComune[] {
  const inBase = new Map(base.map(a => [a.id, a]));
  const inLocale = new Map(locale.map(a => [a.id, a]));
  const risultato: ArticoloComune[] = [];
  for (const r of remota) {
    const b = inBase.get(r.id);
    const l = inLocale.get(r.id);
    if (b && !l) continue;                         // tolto qui
    if (b && l && !uguale(b, l)) { risultato.push(l); continue; } // cambiato qui
    risultato.push(r);
  }
  const idRisultato = new Set(risultato.map(a => a.id));
  for (const l of locale) {
    if (!inBase.has(l.id) && !idRisultato.has(l.id)) risultato.push(l); // aggiunto qui
  }
  return risultato;
}

// sono Mr. Wolf: risolvo problemi
export function datiUguali(a: DatiLista, b: DatiLista): boolean {
  return a.titolo === b.titolo && uguale(a.articoli, b.articoli);
}
