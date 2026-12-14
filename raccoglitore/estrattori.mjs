// Funzioni pure di estrazione e normalizzazione (testabili senza browser).

export function parsePrezzo(v) {
  if (v == null) return null;
  if (typeof v === 'number') return isFinite(v) && v > 0 ? round2(v) : null;
  if (typeof v === 'object') {
    for (const k of ['value', 'amount', 'price', 'prezzo', 'formattedValue', 'centAmount']) {
      if (v[k] != null) {
        const p = parsePrezzo(v[k]);
        if (p != null) return k === 'centAmount' ? round2(p / 100) : p;
      }
    }
    return null;
  }
  let s = String(v).replace(/ /g, ' ').trim();
  const m = s.match(/(\d{1,4}(?:[.\s]\d{3})*(?:[.,]\d{1,2})|\d{1,4})/);
  if (!m) return null;
  let n = m[1].replace(/\s/g, '');
  if (/,\d{1,2}$/.test(n)) n = n.replace(/\./g, '').replace(',', '.');
  else if (/\.\d{3}$/.test(n)) n = n.replace(/\./g, '');
  const num = parseFloat(n);
  return isFinite(num) && num > 0 ? round2(num) : null;
}

// sono Mr. Wolf: risolvo problemi
export function round2(n) { return Math.round(n * 100) / 100; }

const UNITA = {
  kg: ['kg', 1000, 'g'], g: ['g', 1, 'g'], gr: ['g', 1, 'g'], hg: ['g', 100, 'g'],
  l: ['l', 1000, 'ml'], lt: ['l', 1000, 'ml'], litri: ['l', 1000, 'ml'], litro: ['l', 1000, 'ml'],
  ml: ['ml', 1, 'ml'], cl: ['ml', 10, 'ml'],
  pz: ['pz', 1, 'pz'], pezzi: ['pz', 1, 'pz'], rotoli: ['pz', 1, 'pz'], uova: ['pz', 1, 'pz'], capsule: ['pz', 1, 'pz'], lavaggi: ['pz', 1, 'pz']
};

// "6x1,5 l" -> { base: 9000, dim: 'ml' } ; "500 g" -> { base: 500, dim: 'g' }
// Toglie le righe di prezzo unitario ("1 kg (sgocc.) = 9.52 €", "€ 9,52 al kg", "9,52 €/kg"):
// non sono il formato della confezione (es. Lidl: "104 g (sgocc.) conf. 1 kg (sgocc.) = 9.52 €",
// Aldi: "500 g (1,50 €/1 kg)").
export function senzaPrezziUnitari(testo) {
  return String(testo)
    .replace(/\b1\s*(?:kg|l|lt|litro|pz)\b(?:\s*\([^)]*\))?\s*=\s*€?\s*\d{1,4}(?:[.,]\d{1,3})?\s*€?/gi, ' ')
    // anche Aldi: "(1,50 €/1 kg)"
    .replace(/€?\s*\d{1,4}(?:[.,]\d{1,3})?\s*€?\s*(?:\/|al|a)\s*(?:1\s*)?(?:kg|l|lt|litro|pz)\b/gi, ' ');
}

export function parseFormato(testo) {
  if (!testo) return null;
  const s = senzaPrezziUnitari(testo).toLowerCase().replace(/,/g, '.');
  const re = /(?:(\d+)\s*[x×]\s*)?(\d+(?:\.\d+)?)\s*(kg|gr|g|hg|litri|litro|lt|l|ml|cl|pz|pezzi|rotoli|uova|capsule|lavaggi)\b/g;
  let m, best = null;
  while ((m = re.exec(s))) {
    const mult = m[1] ? parseInt(m[1], 10) : 1;
    const q = parseFloat(m[2]);
    const [, fattore, dim] = UNITA[m[3]];
    const base = mult * q * fattore;
    if (base > 0) best = { base, dim, testo: m[0].trim() };
  }
  return best;
}

// Formato ricavato dall'indirizzo della scheda prodotto, quando nome e dati non lo riportano.
// "…/latte-buono-digeribile-uht-lt1-zymil" -> 1 l ; "…/vermicelli-n7-barilla-gr500" -> 500 g
export function formatoDaUrl(url) {
  if (!url) return null;
  let percorso;
  try { percorso = decodeURIComponent(new URL(url, 'https://x.invalid').pathname); } catch { return null; }
  let t = percorso.toLowerCase().replace(/\.html?$/, '').replace(/[-_/+]+/g, ' ');
  // unità prima del numero: gr500, lt1, ml750, kg1
  t = t.replace(/\b(kg|gr|g|lt|l|ml|cl)(\d+(?:[.,]\d+)?)\b/g, '$2 $1');
  // "0680 kg" nello slug sta per 0,680 kg
  t = t.replace(/\b0(\d{2,3})\s+(kg|l|lt)\b/g, '0.$1 $2');
  return parseFormato(t);
}

export function prezzoUnitario(prezzo, formato) {
  if (!prezzo || !formato) return null;
  if (formato.dim === 'g') return { valore: round2(prezzo / formato.base * 1000), unita: '€/kg' };
  if (formato.dim === 'ml') return { valore: round2(prezzo / formato.base * 1000), unita: '€/l' };
  if (formato.dim === 'pz') return { valore: round2(prezzo / formato.base), unita: '€/pz' };
  return null;
}

export function normalizza(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STOP = new Set(['di', 'da', 'del', 'della', 'dei', 'delle', 'al', 'alla', 'con', 'in', 'e', 'per', 'il', 'la', 'lo', 'le', 'gli', 'un', 'una', 'x', 'g', 'kg', 'ml', 'l', 'pz', 'gr', 'cl']);
export function tokens(s) {
  return normalizza(s).split(' ').filter(t => t.length > 1 && !STOP.has(t) && !/^\d+$/.test(t));
}

// Somiglianza: quota di token della richiesta presenti (anche per radice) nel nome trovato
export function somiglianza(richiesta, nome) {
  const q = tokens(richiesta);
  const n = tokens(nome);
  if (q.length === 0 || n.length === 0) return 0;
  let hit = 0;
  for (const t of q) {
    const r = t.slice(0, Math.min(5, t.length));
    if (n.some(x => x === t || (r.length >= 4 && x.startsWith(r)))) hit++;
  }
  return hit / q.length;
}

// Date tipo "dal 08/12 al 14/12", "fino al 14/12/2026", "valido fino al 14.12"
// e con il mese in lettere: "dal 2 al 15 dic 2026", "dall'1 al 13 Dicembre", "fino al 24 dicembre"
const MESI = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
export function parseValidita(testo, oggi = new Date()) {
  if (!testo) return null;
  const s = String(testo).toLowerCase().replace(/[’']/g, ' ');
  let m = s.match(/\b(?:fino\s+al|al|entro\s+il|scade\s+il|valid[oa]\s+fino\s+al)\s+(\d{1,2})[\/.\-](\d{1,2})(?:[\/.\-](\d{2,4}))?/);
  if (!m) {
    const t = s.match(/\b(?:fino\s+al|al|entro\s+il|scade\s+il)\s+(\d{1,2})\s+(gen|feb|mar|apr|mag|giu|lug|ago|set|ott|nov|dic)[a-z]*\.?(?:\s+(\d{4}))?/);
    if (t) m = [t[0], t[1], String(MESI.indexOf(t[2]) + 1), t[3]];
  }
  if (!m) return null;
  const d = parseInt(m[1], 10), mo = parseInt(m[2], 10) - 1;
  let y = m[3] ? parseInt(m[3], 10) : oggi.getFullYear();
  if (y < 100) y += 2000;
  const dt = new Date(Date.UTC(y, mo, d, 21, 59, 0));
  if (!m[3] && dt.getTime() < oggi.getTime() - 60 * 86400000) dt.setUTCFullYear(y + 1);
  if (isNaN(dt.getTime()) || mo > 11 || d > 31) return null;
  // un'offerta non dura più di 60 giorni: date più lontane sono letture sbagliate
  if (dt.getTime() > oggi.getTime() + 60 * 86400000) return null;
  return dt.toISOString();
}

// --- JSON-LD (schema.org Product/Offer) ---
export function daJsonLd(html) {
  const out = [];
  const re = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html))) {
    let data;
    try { data = JSON.parse(m[1].trim()); } catch { continue; }
    visitaLd(data, out);
  }
  return out;
}

function visitaLd(node, out) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) { node.forEach(n => visitaLd(n, out)); return; }
  const tipo = [].concat(node['@type'] || []).map(String);
  if (tipo.includes('Product') && node.name) {
    const offers = [].concat(node.offers || []);
    const off = offers[0] || {};
    const prezzo = parsePrezzo(off.price ?? off.lowPrice ?? off.priceSpecification?.price);
    if (prezzo) {
      out.push({
        nome: String(node.name),
        marca: typeof node.brand === 'object' ? node.brand?.name : node.brand || null,
        prezzo,
        prezzoPieno: null,
        validoFino: off.priceValidUntil ? new Date(off.priceValidUntil).toISOString() : null,
        url: node.url || off.url || null,
        origine: 'json-ld'
      });
    }
  }
  for (const k of ['@graph', 'itemListElement', 'item', 'mainEntity']) if (node[k]) visitaLd(node[k], out);
}

// --- Ricerca generica dentro JSON (risposte di rete, __NEXT_DATA__, __NUXT__ ecc.) ---
const CHIAVI_NOME = ['name', 'nome', 'title', 'productName', 'displayName', 'description', 'descrizione', 'label'];
const CHIAVI_PREZZO = ['price', 'prezzo', 'finalPrice', 'salePrice', 'currentPrice', 'sellingPrice', 'promoPrice', 'discountedPrice', 'priceValue', 'prezzoFinale', 'prezzoScontato', 'prezzoPromo', 'netPrice'];
const CHIAVI_PIENO = ['oldPrice', 'listPrice', 'regularPrice', 'originalPrice', 'basePrice', 'fullPrice', 'prezzoPieno', 'prezzoListino', 'strikePrice', 'crossedPrice', 'previousPrice'];
const CHIAVI_MARCA = ['brand', 'marca', 'brandName', 'manufacturer'];
// sono Mr. Wolf: risolvo problemi
const CHIAVI_FINE = ['endDate', 'validTo', 'validUntil', 'dateTo', 'promoEndDate', 'dataFine', 'priceValidUntil', 'endValidityDate'];
const CHIAVI_URL = ['url', 'link', 'href', 'canonicalUrl', 'productUrl', 'slug'];

function primo(obj, chiavi) {
  for (const k of chiavi) if (obj[k] != null && obj[k] !== '') return obj[k];
  // ricerca case-insensitive
  const lower = Object.keys(obj).reduce((a, k) => (a[k.toLowerCase()] = k, a), {});
  for (const k of chiavi) { const r = lower[k.toLowerCase()]; if (r && obj[r] != null && obj[r] !== '') return obj[r]; }
  return null;
}

export function daJson(data, limite = 3000) {
  const out = daJsonGrezzo(data, limite);
  // prezzi in centesimi (es. 399 = 3,99 €): tutti interi e mediana alta
  const prezzi = out.map(p => p.prezzo).filter(Boolean);
  // risposte con 1-2 prodotti (Aldi, 14/12: "Gnocchi di patate 149", "Succo mela e banana 165"): interi da 50 in su
  if (prezzi.length >= 1 && prezzi.every(v => Number.isInteger(v))) {
    const ord = [...prezzi].sort((a, b) => a - b);
    if (prezzi.length >= 3 ? ord[Math.floor(ord.length / 2)] >= 50 : ord[0] >= 50) {
      for (const p of out) {
        p.prezzo = round2(p.prezzo / 100);
        if (p.prezzoPieno) p.prezzoPieno = round2(p.prezzoPieno / 100);
      }
    }
  }
  return out;
}

function daJsonGrezzo(data, limite) {
  const out = [];
  const visti = new Set();
  const stack = [data];
  let passi = 0;
  while (stack.length && passi++ < 200000 && out.length < limite) {
    const node = stack.pop();
    if (!node || typeof node !== 'object' || visti.has(node)) continue;
    visti.add(node);
    if (Array.isArray(node)) { for (const n of node) stack.push(n); continue; }
    const nomeRaw = primo(node, CHIAVI_NOME);
    const prezzoRaw = primo(node, CHIAVI_PREZZO);
    if (typeof nomeRaw === 'string' && nomeRaw.length >= 3 && nomeRaw.length <= 200 && prezzoRaw != null) {
      const prezzo = parsePrezzo(prezzoRaw);
      if (prezzo && prezzo < 1000) {
        const pieno = parsePrezzo(primo(node, CHIAVI_PIENO));
        let marca = primo(node, CHIAVI_MARCA);
        if (marca && typeof marca === 'object') marca = marca.name || marca.nome || null;
        const fine = primo(node, CHIAVI_FINE);
        let url = primo(node, CHIAVI_URL);
        if (url && typeof url !== 'string') url = null;
        const formatoRaw = primo(node, ['packaging', 'formato', 'size', 'weight', 'grammatura', 'contenuto', 'quantity', 'packageSize', 'netContent']);
        out.push({
          nome: nomeRaw.replace(/\s+/g, ' ').trim(),
          marca: typeof marca === 'string' ? marca : null,
          formato: typeof formatoRaw === 'string' || typeof formatoRaw === 'number' ? String(formatoRaw) : null,
          prezzo: pieno && pieno < prezzo ? pieno : prezzo,
          prezzoPieno: pieno && pieno > prezzo ? pieno : (pieno && pieno < prezzo ? prezzo : null),
          validoFino: fine ? safeIso(fine) : null,
          url,
          origine: 'json'
        });
      }
    }
    for (const v of Object.values(node)) if (v && typeof v === 'object') stack.push(v);
  }
  return out;
}

function safeIso(v) {
  const d = new Date(v);
  if (!isNaN(d.getTime())) return d.toISOString();
  return parseValidita('fino al ' + v);
}

// Estrae JSON incorporati nell'HTML (__NEXT_DATA__, __NUXT_DATA__, window.__INITIAL_STATE__ ...)
export function jsonIncorporati(html) {
  const out = [];
  const re = /<script[^>]*(?:id=["'](?:__NEXT_DATA__|__NUXT_DATA__|__APOLLO_STATE__)["']|type=["']application\/json["'])[^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html))) {
    try { out.push(JSON.parse(m[1])); } catch { /* ignora */ }
  }
  const re2 = /window\.(?:__INITIAL_STATE__|__PRELOADED_STATE__|__NUXT__|__STATE__)\s*=\s*(\{[\s\S]*?\});?\s*<\/script>/gi;
  while ((m = re2.exec(html))) {
    try { out.push(JSON.parse(m[1])); } catch { /* non JSON puro */ }
  }
  return out;
}

// Toglie i prezzi letti in centesimi come euro: "Spaghetti 75" quando lo stesso prodotto
// risulta anche a 0,75 € (succede con JSON che mescolano prezzi in euro e in centesimi)
export function scartaCentesimi(prodotti) {
  const perNome = new Map();
  for (const p of prodotti) {
    const k = normalizza(p.nome);
    if (!perNome.has(k)) perNome.set(k, []);
    perNome.get(k).push(p.prezzo);
  }
  return prodotti.filter(p => {
    if (!Number.isInteger(p.prezzo) || p.prezzo < 10) return true;
    const altri = perNome.get(normalizza(p.nome)) || [];
    return !altri.some(v => v !== p.prezzo && Math.abs(v * 100 - p.prezzo) < 1);
  });
}

// Pulisce, completa e deduplica i prodotti trovati
export function pulisciNome(nome) {
  let n = String(nome || '').replace(/\s+/g, ' ').trim()
    .replace(/^(immagine|image|foto)\s*/i, '');
  // "Mutti Mutti Passata" -> "Mutti Passata"
  const parole = n.split(' ');
  for (let k = Math.floor(parole.length / 2); k >= 1; k--) {
    if (parole.slice(0, k).join(' ').toLowerCase() === parole.slice(k, 2 * k).join(' ').toLowerCase()) {
      n = parole.slice(k).join(' ');
      break;
    }
  }
  return n;
}

export function completa(prodotti, { insegna, rilevatoIl, base, query, validitaPagina }) {
  const mappa = new Map();
  for (const p of prodotti) {
    if (!p || !p.nome || !p.prezzo) continue;
    const nome = pulisciNome(p.nome);
    if (nome.length < 3 || /^(aggiungi|scopri|vedi|acquista|carrello|super prezzo|offerta|promo)/i.test(nome)) continue;
    if (p.prezzo > 300) continue;
    // sconto oltre il 60%: uno dei due prezzi è quasi sempre unitario (al pezzo/al kg): dato inaffidabile
    if (p.prezzoPieno && p.prezzoPieno > 0 && p.prezzo / p.prezzoPieno < 0.4) continue;
    if (p.validoFino && new Date(p.validoFino).getTime() > Date.now() + 60 * 86400000) p.validoFino = null;
    const formato = p.origine === 'dom'
      ? (parseFormato(nome) || parseFormato(p.formato))
      : (parseFormato(p.formato) || parseFormato(nome));
    const formatoFinale = formato || formatoDaUrl(p.url);
    if (p.origine === 'dom') p.formato = null;
    const pu = prezzoUnitario(p.prezzo, formatoFinale);
    let url = p.url || null;
    if (url && base) { try { url = new URL(url, base).href; } catch { url = null; } }
    const inOfferta = !!(p.prezzoPieno && p.prezzoPieno > p.prezzo) || !!p.inOfferta;
    const rec = {
      insegna,
      nome,
      marca: p.marca || null,
      formato: formatoFinale ? formatoFinale.testo : (p.formato || null),
      prezzo: p.prezzo,
      prezzoPieno: inOfferta ? (p.prezzoPieno || null) : null,
      inOfferta,
      prezzoUnitario: p.prezzoUnitario || (pu ? pu.valore : null),
      unitaPrezzoUnitario: p.unitaPrezzoUnitario || (pu ? pu.unita : null),
      validoFino: p.validoFino || (inOfferta ? validitaPagina || null : null),
      url,
      fonte: p.origine || 'pagina',
      query: query || null,
      rilevatoIl
    };
    const k = normalizza(nome) + '|' + rec.prezzo;
    if (!mappa.has(k)) mappa.set(k, rec);
  }
  return [...mappa.values()];
}
