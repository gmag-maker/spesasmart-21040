// Posizione GPS e negozi vicini: tutto gratuito, senza chiavi API.
// - posizione: navigator.geolocation del browser
// - negozi: OpenStreetMap tramite Overpass API (servizio pubblico gratuito)
// Se il GPS è negato o Overpass non risponde si usa l'elenco predefinito della zona (riferimento CAP 21043).

export type CategoriaNegozio = 'supermercato' | 'ipermercato' | 'discount' | 'casa_persona' | 'bricolage';

export interface Negozio {
  id: string;
  insegna: string;          // nome dell'insegna normalizzato (lo stesso usato dal catalogo prezzi)
  nome: string;             // nome del punto vendita
  categoria: CategoriaNegozio;
  comune: string;
  indirizzo: string;
  lat: number;
  lng: number;
  distanza: number;         // km stradali stimati dalla posizione
  verificato: boolean;
  orari?: string | null;
}

// sono Mr. Wolf: risolvo problemi
export interface Posizione {
  lat: number;
  lng: number;
  fonte: 'gps' | 'predefinita';
  etichetta: string;
  aggiornataIl: number;
}

// Riferimento: Castiglione Olona (CAP 21043)
export const POSIZIONE_PREDEFINITA: Posizione = {
  lat: 45.7530, lng: 8.8720, fonte: 'predefinita', etichetta: 'CAP 21043', aggiornataIl: 0
};

// Negozi tolti dall'app su richiesta (non servono per la spesa)
const NEGOZI_ESCLUSI = /tecnomat|\baumai\b|\bitineri\b/i;
// sono Mr. Wolf: risolvo problemi
export function negozioEscluso(testo: string): boolean {
  return NEGOZI_ESCLUSI.test(String(testo || ''));
}

// Le strade non sono in linea retta: fattore medio di correzione dalla distanza in linea d'aria
const FATTORE_STRADA = 1.3;

export function distanzaKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * FATTORE_STRADA;
}

const arrotonda = (n: number) => Math.round(n * 10) / 10;

// ---------- insegne ----------
// Riconduce brand/nome OpenStreetMap all'insegna usata dal catalogo prezzi.
const INSEGNE: Array<[RegExp, string, CategoriaNegozio]> = [
  [/tigros/, 'Tigros', 'supermercato'],
  [/esselunga/, 'Esselunga', 'supermercato'],
  [/\blidl\b/, 'Lidl', 'discount'],
  [/acqua\s*(e|&)\s*sapone/, 'Acqua e Sapone', 'casa_persona'],
  [/penny/, 'Penny', 'discount'],
  [/^md\b|\bmd (discount|market)\b/, 'MD', 'discount'],
  [/\bunes\b|\bu2\b/, 'Unes / U2', 'supermercato'],
  [/car+e?four/, 'Carrefour Market', 'supermercato'],
  [/iper\s*la\s*grande|^iper\b/, 'Iper La grande i', 'ipermercato'],
  [/eurospin/, 'Eurospin', 'discount'],
  [/\baldi\b/, 'Aldi', 'discount'],
  [/bennet/, 'Bennet', 'ipermercato'],
  [/conad/, 'Conad', 'supermercato'],
  [/ipercoop|\bcoop\b/, 'Coop', 'supermercato'],
  [/\bpam\b|panorama/, 'Pam', 'supermercato'],
  [/famila/, 'Famila', 'supermercato'],
  [/despar|interspar|eurospar|\bspar\b/, 'Despar', 'supermercato'],
  [/\bin'?s\b|in'?s mercato/, "In's Mercato", 'discount'],
  [/tigot/, 'Tigotà', 'casa_persona'],
  [/caddy/, "Caddy's", 'casa_persona'],
  [/risparmio casa/, 'Risparmio Casa', 'casa_persona'],
  [/\bdm\b|dm-drogerie/, 'dm', 'casa_persona'],
  [/\baction\b/, 'Action', 'casa_persona'],
  [/\bpiu?\s*me\b|più me/, 'Più Me', 'casa_persona'],
  [/\bsigma\b/, 'Sigma', 'supermercato'],
  [/\bcrai\b/, 'Crai', 'supermercato'],
  [/\bdecò\b|\bdeco\b/, 'Decò', 'supermercato'],
  [/todis/, 'Todis', 'discount'],
  [/prix/, 'Prix', 'discount'],
  // detersivi, casa e cura della persona
  [/saponi\s*(e|&)\s*profumi/, 'Saponi e Profumi', 'casa_persona'],
  [/pinalli/, 'Pinalli', 'casa_persona'],
  [/ipersoap/, 'Ipersoap', 'casa_persona'],
  [/kasanova/, 'Kasanova', 'casa_persona'],
  [/maury'?s/, "Maury's", 'casa_persona'],
  [/casa\s*cosi/, 'Casa Così', 'casa_persona'],
  // bricolage, ferramenta, giardino
  [/leroy\s*merlin/, 'Leroy Merlin', 'bricolage'],
  [/brico\s*ok/, 'Brico OK', 'bricolage'],
  [/brico\s*center|bricocenter/, 'Bricocenter', 'bricolage'],
  [/brico\s*io\b|bricoio/, 'Brico io', 'bricolage'],
  [/bricoman/, 'Bricoman', 'bricolage'],
  [/bricofer/, 'Bricofer', 'bricolage'],
  [/brico\s*piu/, 'Brico Più', 'bricolage'],
  [/\bobi\b/, 'OBI', 'bricolage'],
  [/wurth/, 'Würth', 'bricolage']
];

const SHOP_BRICOLAGE = ['doityourself', 'hardware', 'paint', 'trade', 'garden_centre'];
const SHOP_CASA = ['chemist', 'cosmetics', 'houseware', 'household', 'variety_store', 'drugstore'];

function categoriaDaShop(shop: string, nome: string): CategoriaNegozio {
  if (SHOP_BRICOLAGE.includes(shop)) return 'bricolage';
  if (['chemist', 'cosmetics', 'houseware', 'household', 'variety_store', 'drugstore'].includes(shop)) return 'casa_persona';
  if (shop === 'department_store' || /\biper/.test(nome)) return 'ipermercato';
  return 'supermercato';
}

export function riconosciInsegna(testo: string): { insegna: string; categoria: CategoriaNegozio } | null {
  const t = testo.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
  for (const [re, insegna, categoria] of INSEGNE) if (re.test(t)) return { insegna, categoria };
  return null;
}

// ---------- elenco predefinito (zona 21040) ----------
// Si vede solo finché non arriva l'elenco completo di OpenStreetMap; posizioni controllate il 24/12/2026.
const PREDEFINITI: Array<Omit<Negozio, 'distanza'>> = [
  { id: 'tigros_castiglione', insegna: 'Tigros', nome: 'Tigros', categoria: 'supermercato', comune: 'Castiglione Olona', indirizzo: 'Via Cesare Battisti 95, 21043 Castiglione Olona VA', lat: 45.7586, lng: 8.8761, verificato: true },
  { id: 'esselunga_venegono', insegna: 'Esselunga', nome: 'Esselunga', categoria: 'supermercato', comune: 'Venegono Inferiore', indirizzo: 'Via Fratelli Kennedy, 21040 Venegono Inferiore VA', lat: 45.7298, lng: 8.8841, verificato: true },
  { id: 'lidl_tradate', insegna: 'Lidl', nome: 'Lidl', categoria: 'discount', comune: 'Tradate', indirizzo: 'Via Monte Grappa 70, 21049 Tradate VA', lat: 45.7223, lng: 8.8944, verificato: true },
  { id: 'acquasapone_venegono', insegna: 'Acqua e Sapone', nome: 'Acqua e Sapone', categoria: 'casa_persona', comune: 'Venegono Inferiore', indirizzo: 'Via Kennedy 18, 21040 Venegono Inferiore VA', lat: 45.7410, lng: 8.9060, verificato: true },
  { id: 'penny_venegono', insegna: 'Penny', nome: 'Penny', categoria: 'discount', comune: 'Venegono Inferiore', indirizzo: 'Via Damiano Chiesa 27, 21040 Venegono Inferiore VA', lat: 45.7370, lng: 8.9050, verificato: true },
  { id: 'md_venegono', insegna: 'MD', nome: 'MD', categoria: 'discount', comune: 'Venegono Inferiore', indirizzo: 'Via F.lli Kennedy 7, 21040 Venegono Inferiore VA', lat: 45.7279, lng: 8.8869, verificato: true },
  { id: 'unes_fagnano', insegna: 'Unes / U2', nome: 'Unes / U2', categoria: 'supermercato', comune: 'Fagnano Olona', indirizzo: 'Piazza Alfredo Di Dio 22, 21054 Fagnano Olona VA', lat: 45.6697, lng: 8.8701, verificato: true },
  { id: 'carrefour_castronno', insegna: 'Carrefour Market', nome: 'Carrefour Market', categoria: 'supermercato', comune: 'Castronno', indirizzo: 'Via Lombardia 52, Castronno VA', lat: 45.7623, lng: 8.8133, verificato: true },
  { id: 'iper_varese', insegna: 'Iper La grande i', nome: 'Iper La grande i', categoria: 'ipermercato', comune: 'Varese', indirizzo: 'Varese VA', lat: 45.8067, lng: 8.8621, verificato: true },
  { id: 'eurospin_tradate', insegna: 'Eurospin', nome: 'Eurospin', categoria: 'discount', comune: 'Tradate', indirizzo: 'Tradate VA', lat: 45.7039, lng: 8.9043, verificato: true },
  { id: 'aldi_tradate', insegna: 'Aldi', nome: 'Aldi', categoria: 'discount', comune: 'Tradate', indirizzo: 'Via Cesare Beccaria 1, Tradate VA', lat: 45.7010, lng: 8.9078, verificato: true },
  // punti vendita da OpenStreetMap (verificati il 13/12/2026)
  { id: 'tigota_tradate', insegna: 'Tigotà', nome: 'Tigotà', categoria: 'casa_persona', comune: 'Tradate', indirizzo: 'Via della Fornace Cortellezzi 32, Tradate VA', lat: 45.6983, lng: 8.9107, verificato: true },
  { id: 'leroymerlin_solbiate', insegna: 'Leroy Merlin', nome: 'Leroy Merlin', categoria: 'bricolage', comune: 'Solbiate Arno', indirizzo: 'Via del Lavoro 40, Solbiate Arno VA', lat: 45.7220, lng: 8.8109, verificato: true },
  { id: 'bricook_tradate', insegna: 'Brico OK', nome: 'Brico OK', categoria: 'bricolage', comune: 'Tradate', indirizzo: 'Via della Fornace Cortellezzi 20, Tradate VA', lat: 45.6988, lng: 8.9103, verificato: true },
  { id: 'bennet_tradate', insegna: 'Bennet', nome: 'Bennet', categoria: 'ipermercato', comune: 'Tradate', indirizzo: 'Via F. Baracca, Tradate VA', lat: 45.7012, lng: 8.8954, verificato: false }
];

export function negoziPredefiniti(pos: Posizione, raggioKm = 1000): Negozio[] {
  return PREDEFINITI
    .map(n => ({ ...n, distanza: arrotonda(distanzaKm(pos.lat, pos.lng, n.lat, n.lng)) }))
    // il raggio è in linea d'aria, come nella ricerca su OpenStreetMap
    .filter(n => n.distanza / FATTORE_STRADA <= raggioKm)
    .sort((a, b) => a.distanza - b.distanza);
}

// ---------- GPS ----------
export function leggiGps(): Promise<Posizione> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('Il dispositivo non supporta la posizione'));
    navigator.geolocation.getCurrentPosition(
      p => resolve({
        lat: p.coords.latitude, lng: p.coords.longitude, fonte: 'gps',
        etichetta: 'CAP non trovato', aggiornataIl: Date.now()
      }),
      e => reject(new Error(e.code === 1 ? 'Permesso posizione negato' : 'Posizione non disponibile')),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 5 * 60 * 1000 }
    );
  });
}

// ---------- OpenStreetMap / Overpass ----------
const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter'
];

// supermercati, ipermercati, discount, drogherie / detersivi / casa e persona, grandi brico
const SHOP_REGEX = '^(supermarket|department_store|chemist|cosmetics|houseware|household|variety_store|drugstore|doityourself|hardware)$';

async function unaRichiesta(url: string, query: string, ms: number): Promise<any> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(query), signal: ctrl.signal,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    // un server che blocca le richieste risponde 200 con {"error": ...} o con una pagina HTML
    const j = await r.json().catch(() => null);
    // elenco vuoto con un avviso: il server è andato in timeout, meglio un altro
    if (j && Array.isArray(j.elements) && (j.elements.length || !j.remark)) return j;
    throw new Error(j?.error || j?.remark || 'risposta non valida');
  } finally {
    clearTimeout(t);
  }
}

// I server pubblici sono spesso sovraccarichi: si interrogano tutti insieme e vince il primo
// che risponde; se falliscono tutti si riprova una volta dopo qualche secondo.
async function chiediOverpass(query: string): Promise<any> {
  let ultimo: unknown = null;
  for (let tentativo = 0; tentativo < 1; tentativo++) {
    if (tentativo > 0) await new Promise(r => setTimeout(r, 3000));
    try {
      return await Promise.any(OVERPASS.map(url => unaRichiesta(url, query, 20000)));
    } catch (e: any) {
      ultimo = e?.errors?.[e.errors.length - 1] || e;
    }
  }
  throw ultimo instanceof Error ? ultimo : new Error('OpenStreetMap non raggiungibile');
}

// CAP dalla posizione (OpenStreetMap Nominatim, gratuito): "CAP 21049"
export async function nomeLuogo(pos: Posizione): Promise<string | null> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 8000);
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&accept-language=it&lat=${pos.lat}&lon=${pos.lng}`, { signal: ctrl.signal });
    clearTimeout(t);
    if (!r.ok) return null;
    const cap = String((await r.json())?.address?.postcode || '').match(/\d{5}/)?.[0];
    return cap ? `CAP ${cap}` : null;
  } catch { return null; }
}

// Etichetta salvata sul telefono con il vecchio formato ("Tradate (21049)"): resta solo il CAP
export function soloCap(etichetta: string): string {
  const cap = String(etichetta || '').match(/\b\d{5}\b/)?.[0];
  return cap ? `CAP ${cap}` : 'CAP non trovato';
}

// Elenco dei negozi della zona scaricato ogni settimana da GitHub Actions (data/negozi-osm.json):
// si usa quando i server pubblici di OpenStreetMap non rispondono dal telefono.
const URL_ELENCO_ZONA = 'https://raw.githubusercontent.com/gmag-maker/spesasmart-21040/main/data/negozi-osm.json';

async function elencoZona(pos: Posizione, raggioKm: number): Promise<any[] | null> {
  const base = import.meta.env.BASE_URL || '/';
  for (const url of [URL_ELENCO_ZONA, base + 'negozi-osm.json']) {
    try {
      const r = await fetch(url, { cache: 'no-cache' });
      if (!r.ok) continue;
      const d = await r.json();
      if (!Array.isArray(d?.elementi)) continue;
      // la posizione deve stare dentro la zona coperta dall'elenco
      const [s, o, n, e] = String(d.bbox || '').split(',').map(Number);
      if ([s, o, n, e].every(Number.isFinite) && (pos.lat < s || pos.lat > n || pos.lng < o || pos.lng > e)) return null;
      return d.elementi.filter((el: any) => distanzaKm(pos.lat, pos.lng, el.lat, el.lon) / FATTORE_STRADA <= raggioKm);
    } catch { /* si prova il successivo */ }
  }
  return null;
}

export async function cercaNegoziVicini(pos: Posizione, raggioKm: number): Promise<{ negozi: Negozio[]; fonte: 'osm' | 'elenco' }> {
  const raggioM = Math.round(raggioKm * 1000);
  const q = `[out:json][timeout:25];nwr["shop"~"${SHOP_REGEX}"](around:${raggioM},${pos.lat},${pos.lng});out center tags;`;
  let dati: any;
  let fonte: 'osm' | 'elenco' = 'osm';
  try {
    dati = await chiediOverpass(q);
  } catch (errore) {
    const el = await elencoZona(pos, raggioKm);
    if (!el || el.length === 0) throw errore;
    dati = { elements: el };
    fonte = 'elenco';
  }
  const visti = new Set<string>();
  const negozi: Negozio[] = [];

  for (const el of dati.elements || []) {
    const tag = el.tags || {};
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (lat == null || lng == null) continue;
    const testo = `${tag.brand || ''} ${tag.name || ''}`.trim();
    const shop = String(tag.shop || '');
    if (negozioEscluso(testo)) continue;
    const riconosciuta = riconosciInsegna(testo);
    // si tengono le insegne note (supermercati, discount, iper, casa e persona, grandi brico)
    // e i supermercati locali; vivai, fiorai, materiali edili, piccole ferramenta e negozi senza insegna nota no
    if (!riconosciuta && !(shop === 'supermarket' || (shop === 'department_store' && /\biper/i.test(testo)))) continue;
    if (!riconosciuta && !tag.name) continue;

    const insegna = riconosciuta?.insegna || tag.brand || tag.name;
    const categoria: CategoriaNegozio = riconosciuta?.categoria
      || (SHOP_CASA.includes(shop) ? 'casa_persona' : categoriaDaShop(shop, testo.toLowerCase()));
    const comune = tag['addr:city'] || '';
    const via = [tag['addr:street'], tag['addr:housenumber']].filter(Boolean).join(' ');
    const chiave = `${insegna}_${lat.toFixed(4)}_${lng.toFixed(4)}`;
    if (visti.has(chiave)) continue;
    visti.add(chiave);

    negozi.push({
      id: `osm_${el.type}_${el.id}`,
      insegna,
      nome: tag.name || insegna,
      categoria,
      comune,
      indirizzo: [via, comune].filter(Boolean).join(', ') || 'Indirizzo non indicato su OpenStreetMap',
      lat, lng,
      distanza: arrotonda(distanzaKm(pos.lat, pos.lng, lat, lng)),
      verificato: true,
      orari: tag.opening_hours || null
    });
  }
  return { negozi: negozi.sort((a, b) => a.distanza - b.distanza), fonte };
}

// Il punto vendita più vicino per ogni insegna (i prezzi del catalogo sono per insegna)
export function piuViciniPerInsegna(negozi: Negozio[]): Negozio[] {
  const mappa = new Map<string, Negozio>();
  for (const n of negozi) {
    const g = mappa.get(n.insegna);
    if (!g || n.distanza < g.distanza) mappa.set(n.insegna, n);
  }
  return Array.from(mappa.values()).sort((a, b) => a.distanza - b.distanza);
}

// ---------- memoria locale ----------
const CHIAVE = 'spesasmart_posizione_negozi_v1';

export function salvaPosizioneNegozi(pos: Posizione, negozi: Negozio[], raggioKm: number) {
  try { localStorage.setItem(CHIAVE, JSON.stringify({ pos, negozi, raggioKm })); } catch { /* ignora */ }
}

// sono Mr. Wolf: risolvo problemi
export function caricaPosizioneNegozi(): { pos: Posizione; negozi: Negozio[]; raggioKm: number } | null {
  try {
    const s = localStorage.getItem(CHIAVE);
    if (!s) return null;
    const d = JSON.parse(s);
    if (!d?.pos || !Array.isArray(d.negozi)) return null;
    // vecchia posizione predefinita (CAP 21040): si riparte dal nuovo riferimento CAP 21043
    if (d.pos.fonte === 'predefinita' && !/21043/.test(String(d.pos.etichetta || ''))) return null;
    d.pos.etichetta = soloCap(d.pos.etichetta);
    // negozi tolti dall'app: spariscono anche dall'elenco salvato sul telefono
    d.negozi = d.negozi.filter((n: any) => !negozioEscluso(`${n?.insegna || ''} ${n?.nome || ''}`));
    return d;
  } catch { return null; }
}

// sono Mr. Wolf: risolvo problemi
export const ETICHETTA_CATEGORIA: Record<CategoriaNegozio, string> = {
  supermercato: 'Supermercato',
  ipermercato: 'Ipermercato',
  discount: 'Discount',
  casa_persona: 'Detersivi, casa e persona',
  bricolage: 'Bricolage e ferramenta'
};
