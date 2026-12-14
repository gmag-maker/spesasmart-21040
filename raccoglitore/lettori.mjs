// Lettori dedicati per le insegne che pubblicano il volantino come dati leggibili
// (verificato il 13/12/2026). Funzioni pure: ricevono l'HTML e restituiscono prodotti
// nel formato di estrattori.completa(). Nessun browser, nessuna API privata.

import { parsePrezzo, parseValidita } from './estrattori.mjs';

// fine giornata in Italia (23:59 ora di Roma ≈ 21:59/22:59 UTC): si usa 21:59Z come nel resto del raccoglitore
function fineGiorno(isoData) {
  const m = String(isoData || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}T21:59:00.000Z` : null;
}

const decodifica = s => String(s || '')
  .replace(/&amp;/g, '&').replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"')
  .replace(/&#8217;/g, '’').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/\s+/g, ' ').trim();

// ---------- Nuxt 3 (__NUXT_DATA__, formato "devalue") ----------

// sono Mr. Wolf: risolvo problemi
export function decodificaNuxt(html) {
  const m = String(html).match(/<script[^>]*id=["']__NUXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/);
  if (!m) return null;
  let arr;
  try { arr = JSON.parse(m[1]); } catch { return null; }
  if (!Array.isArray(arr)) return null;
  const memo = new Map();
  const TIPI = new Set(['Reactive', 'ShallowReactive', 'Ref', 'ShallowRef', 'EmptyRef', 'EmptyShallowRef', 'NuxtError']);
  const rev = i => {
    if (typeof i !== 'number' || i < 0 || i >= arr.length) return undefined;
    if (memo.has(i)) return memo.get(i);
    const v = arr[i];
    if (Array.isArray(v)) {
      if (typeof v[0] === 'string' && TIPI.has(v[0])) { const r = rev(v[1]); memo.set(i, r); return r; }
      if (v[0] === 'Date') { const r = v[1]; memo.set(i, r); return r; }
      if (v[0] === 'Set' || v[0] === 'Map') { memo.set(i, null); return null; }
      const out = []; memo.set(i, out);
      for (const x of v) out.push(rev(x));
      return out;
    }
    if (v && typeof v === 'object') {
      const o = {}; memo.set(i, o);
      for (const k of Object.keys(v)) o[k] = rev(v[k]);
      return o;
    }
    memo.set(i, v);
    return v;
  };
  return rev(0);
}

// ---------- Penny: www.penny.it/offerte ----------
// Ogni prodotto del volantino: name, brand.name, amount + volumeLabelShort (es. 0.25 kg),
// price.regular.value (centesimi), price.loyalty.value (prezzo con PENNYCard),
// price.crossed (prezzo barrato), price.validityStart / validityEnd.

// sono Mr. Wolf: risolvo problemi
export function formatoPenny(p) {
  const unita = String(p.volumeLabelShort || '').toLowerCase();
  const qta = Number(p.amount);
  const conf = String(p.bundleInfo || '').match(/(\d+)\s*(rotoli|pezzi|pz|capsule|lavaggi|uova)/i);
  if (conf) return `${conf[1]} ${conf[2].toLowerCase()}`;
  if (!qta || !isFinite(qta)) return null;
  if (unita === 'kg') return qta < 1 ? `${Math.round(qta * 1000)} g` : `${qta} kg`;
  if (unita === 'l') return qta < 1 ? `${Math.round(qta * 1000)} ml` : `${qta} l`;
  if (unita === 'pz' && qta > 1) return `${qta} pz`;
  return null;
}

export function prodottiPenny(html, urlPagina = 'https://www.penny.it/offerte') {
  const root = decodificaNuxt(html);
  const data = root && root.data;
  if (!data || typeof data !== 'object') return [];
  const out = [];
  for (const [chiave, gruppo] of Object.entries(data)) {
    if (!chiave.startsWith('product-group') || !gruppo || !Array.isArray(gruppo.products)) continue;
    for (const p of gruppo.products) {
      const pr = p && p.price;
      if (!p || !p.name || !pr || !pr.regular || !pr.regular.value) continue;
      const regolare = pr.regular.value / 100;
      const carta = pr.loyalty && pr.loyalty.value ? pr.loyalty.value / 100 : null;
      const barrato = pr.crossed ? pr.crossed / 100 : null;
      let prezzo = regolare, prezzoPieno = null, nota = '';
      if (carta && carta < regolare) { prezzo = carta; prezzoPieno = regolare; nota = ' (con PENNYCard)'; }
      else if (barrato && barrato > regolare) { prezzoPieno = barrato; }
      const marca = p.brand && p.brand.name ? String(p.brand.name) : null;
      out.push({
        nome: decodifica(p.name) + nota,
        marca,
        formato: formatoPenny(p),
        prezzo: Math.round(prezzo * 100) / 100,
        prezzoPieno: prezzoPieno ? Math.round(prezzoPieno * 100) / 100 : null,
        inOfferta: !!prezzoPieno,
        validoFino: fineGiorno(pr.validityEnd),
        url: urlPagina,
        origine: 'volantino'
      });
    }
  }
  return out;
}

// ---------- Eurospin: www.eurospin.com/it-it/prodotti/?by_typeOffer=... ----------
// Schede <li class="product-card" ...> con titolo, marca, formato, prezzo promo, prezzo pieno
// e "Fino al gg/mm/aaaa". La pagina N si ottiene con &page=N.

function campo(blocco, classe) {
  const re = new RegExp(`class="[^"]*\\b${classe}\\b[^"]*"[^>]*>([\\s\\S]*?)</`, 'i');
  const m = blocco.match(re);
  return m ? decodifica(m[1].replace(/<[^>]+>/g, ' ')) : null;
}

export function prodottiEurospin(html) {
  const out = [];
  const schede = String(html).split(/<li class="product-card\b/).slice(1);
  for (const s0 of schede) {
    const s = s0.split(/<\/li>\s*(?:<li class="product-card\b|<\/ul>)/)[0];
    const nome = campo(s, 'product-card__title');
    if (!nome) continue;
    const marca = campo(s, 'product-card__brand');
    // "1.000g" sul sito significa mille grammi
    const formato = (campo(s, 'product-card__meta') || '').replace(/(\d)\.(\d{3})(?!\d)/g, '$1$2') || null;
    const etichetta = campo(s, 'product-card__price-label') || '';
    const promo = parsePrezzo(campo(s, 'product-card__price-current--promo') || campo(s, 'product-card__price-current'));
    const pieno = parsePrezzo(campo(s, 'product-card__price-full') || campo(s, 'product-card__price-original'));
    const fino = campo(s, 'product-card__badge-date-value');
    const href = (s.match(/href="(https:\/\/www\.eurospin\.com\/it-it\/prodotti\/[^"]+)"/) || [])[1] || null;
    if (!promo) continue;
    const family = /family/i.test(etichetta);
    out.push({
      nome: nome + (family ? ' (prezzo Family)' : ''),
      marca: marca || null,
      formato: formato || null,
      prezzo: promo,
      prezzoPieno: pieno && pieno > promo ? pieno : null,
      inOfferta: !!(pieno && pieno > promo),
      validoFino: fino ? parseValidita('fino al ' + fino) : null,
      url: href,
      origine: 'sito-offerte'
    });
  }
  return out;
}

// ---------- Iper: volantini.iper.it (risposte JSON che la pagina del volantino scarica) ----------
// Prodotto: description, properties[{code, values}] con MARK, INITIAL-PRICE, END-PRICE,
// END-DATE-VALIDITY, DISCOUNT (CAV = con Carta Vantaggi).

function proprieta(p, codice) {
  const x = (p.properties || []).find(q => q && q.code === codice);
  return x && Array.isArray(x.values) && x.values.length ? x.values[0] : null;
}

export function prodottiIper(json) {
  const out = [];
  const visti = new Set();
  const stack = [json];
  let passi = 0;
  while (stack.length && passi++ < 100000) {
    const n = stack.pop();
    if (!n || typeof n !== 'object' || visti.has(n)) continue;
    visti.add(n);
    if (Array.isArray(n)) { for (let i = n.length - 1; i >= 0; i--) stack.push(n[i]); continue; }
    if (typeof n.description === 'string' && Array.isArray(n.properties)) {
      const fine = parsePrezzo(proprieta(n, 'END-PRICE'));
      if (fine) {
        const iniziale = parsePrezzo(proprieta(n, 'INITIAL-PRICE'));
        const carta = proprieta(n, 'DISCOUNT') === 'CAV';
        const dataFine = proprieta(n, 'END-DATE-VALIDITY');
        const nome = decodifica(n.description.replace(/\n/g, ' '));
        out.push({
          nome: nome + (carta ? ' (con Carta Vantaggi)' : ''),
          marca: proprieta(n, 'MARK') || null,
          formato: null,
          prezzo: fine,
          prezzoPieno: iniziale && iniziale > fine ? iniziale : null,
          inOfferta: !!(iniziale && iniziale > fine),
          validoFino: dataFine ? (fineGiorno(String(dataFine)) || null) : null,
          url: null,
          origine: 'volantino'
        });
      }
      continue;
    }
    for (const v of Object.values(n)) if (v && typeof v === 'object') stack.push(v);
  }
  return out;
}

export function pagineEurospin(html) {
  const m = String(html).match(/data-ssr-total-pages="(\d+)"/);
  return m ? parseInt(m[1], 10) : 1;
}

// ---------- MD: volantino.mdspa.it/<codice>.html (verificato il 13/12/2026) ----------
// Lo sfogliatore del punto vendita (www.mdspa.it/sfogliatore/?id_pv=NNN) apre la pagina del volantino,
// che contiene tutti i prodotti come dati: var data = [{name, title, sotto_titolo, brand, price,
// priceOff, weight, weight_um, cardMD, ...}]. price = prezzo pieno, priceOff = prezzo in offerta.

export function datiMdDaHtml(html) {
  const s = String(html || '');
  const i = s.search(/\bvar\s+data\s*=\s*\[/);
  if (i < 0) return null;
  const inizio = s.indexOf('[', i);
  // fine dell'array: si cerca la parentesi chiusa che bilancia, ignorando quelle dentro le stringhe
  let livello = 0, inStringa = false, esc = false;
  for (let k = inizio; k < s.length; k++) {
    const c = s[k];
    if (inStringa) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStringa = false; continue; }
    if (c === '"') inStringa = true;
    else if (c === '[') livello++;
    else if (c === ']' && --livello === 0) {
      try { return JSON.parse(s.slice(inizio, k + 1)); } catch { return null; }
    }
  }
  return null;
}

function formatoPeso(peso, unita) {
  const q = Number(peso);
  const u = String(unita || '').toLowerCase();
  if (!q || !isFinite(q)) return null;
  const n = Math.round(q * 1000) / 1000;
  // Unes: frutta, verdura e banco a peso arrivano come "1 g" (peso non indicato): formato sconosciuto,
  // altrimenti il prezzo al kg diventa mille volte più alto (Finocchi 0,68 € → 680 €/kg)
  if ((u === 'g' || u === 'gr' || u === 'ml') && n < 5) return null;
  if (u === 'g' || u === 'gr') return n >= 1000 && n % 1000 === 0 ? `${n / 1000} kg` : `${n} g`;
  if (u === 'ml') return n >= 1000 && n % 1000 === 0 ? `${n / 1000} l` : `${n} ml`;
  if (u === 'kg' || u === 'l' || u === 'cl' || u === 'pz') return `${n} ${u}`;
  return null;
}

export function prodottiMd(dati, validoFino = null, urlPagina = null) {
  if (!Array.isArray(dati)) return [];
  const out = [];
  for (const p of dati) {
    if (!p || !(p.title || p.name)) continue;
    const pieno = parsePrezzo(p.price);
    const offerta = parsePrezzo(p.priceOff);
    const prezzo = offerta || pieno;
    if (!prezzo) continue;
    const titolo = decodifica(p.title || p.name);
    const sotto = decodifica(p.sotto_titolo || '');
    const nome = [titolo, sotto && !titolo.toLowerCase().includes(sotto.toLowerCase()) ? sotto : ''].filter(Boolean).join(' ');
    out.push({
      nome: nome + (p.cardMD ? ' (con Buona Spesa Card)' : ''),
      marca: p.brand ? decodifica(p.brand) : null,
      formato: formatoPeso(p.weight, p.weight_um),
      prezzo,
      prezzoPieno: pieno && pieno > prezzo ? pieno : null,
      inOfferta: !!(pieno && pieno > prezzo),
      validoFino,
      url: urlPagina,
      origine: 'volantino'
    });
  }
  return out;
}

// ---------- Unes: www.unes.it/it/volantino/<id>-<comune> (verificato il 13/12/2026) ----------
// La "Lista prodotti" del volantino è in window.flyerProducts.data (12 alla volta, "Carica altri").
// Prodotto: name, brand, weight + unit, priceValue (pieno), discountedPrice.value (in offerta),
// promotionMP_<negozio>.endDate "15/12".

export function prodottiUnes(dati, oggi = new Date(), urlPagina = null) {
  if (!Array.isArray(dati)) return [];
  const out = [];
  for (const p of dati) {
    if (!p || !p.name) continue;
    const pieno = parsePrezzo(p.priceValue);
    const scontato = parsePrezzo(p.discountedPrice);
    const prezzo = scontato || pieno;
    if (!prezzo) continue;
    const promo = p.promotion || Object.entries(p).find(([k]) => /^promotionMP_/.test(k))?.[1] || null;
    const fine = promo && promo.endDate ? parseValidita('fino al ' + promo.endDate, oggi) : null;
    const nome = decodifica(p.name);
    out.push({
      nome,
      marca: p.brand ? decodifica(p.brand) : null,
      formato: /\d\s*(g|kg|ml|l|cl|pz)\b/i.test(nome) ? null : formatoPeso(String(p.weight || '').replace(',', '.'), p.unit),
      prezzo,
      prezzoPieno: pieno && pieno > prezzo ? pieno : null,
      inOfferta: !!(pieno && pieno > prezzo),
      validoFino: fine,
      url: p.url ? new URL(p.url, 'https://www.unes.it/it/').href : urlPagina,
      origine: 'volantino'
    });
  }
  return out;
}

// ---------- Esselunga: volantini del negozio e PDF con testo (verificato il 13/12/2026) ----------
// La pagina del negozio (www.esselunga.it/it-it/promozioni/volantini.<negozio>.html) elenca i volantini
// con lo stato ("In arrivo", "Ultimo giorno", "Altri 19 gg") e il link alla pagina del volantino, che
// incorpora .../cdn/volantini/<codice>/<zona>/index.html. Il PDF scaricabile sta in
// files/assets/common/downloads/volantino_esselunga.pdf ed è fatto di testo vero (non immagini).

export function volantiniEsselunga(html, oggi = new Date(), base = 'https://www.esselunga.it') {
  const s = String(html || '');
  const out = [];
  const re = /href="(\/it-it\/promozioni\/volantini\/volantino\.[^"]+\.html)"/g;
  let m, ultimo = 0;
  const visti = new Set();
  while ((m = re.exec(s))) {
    const prima = s.slice(ultimo, m.index);
    const testo = decodifica(prima.slice(0, prima.lastIndexOf('<') >= 0 ? prima.lastIndexOf('<') : prima.length).replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ')).slice(-400);
    ultimo = m.index + m[0].length;
    if (visti.has(m[1])) continue;
    visti.add(m[1]);
    if (/in arrivo\s*$/i.test(testo.trim()) || /in arrivo/i.test(testo.slice(-40))) { out.push({ url: base + m[1], inArrivo: true, validoFino: null }); continue; }
    let validoFino = null;
    const giorni = testo.match(/altri\s+(\d{1,3})\s*gg/i);
    const fineGiornata = d => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 21, 59, 0)).toISOString();
    if (/ultimo giorno/i.test(testo.slice(-60))) validoFino = fineGiornata(oggi);
    else if (giorni) validoFino = fineGiornata(new Date(oggi.getTime() + parseInt(giorni[1], 10) * 86400000));
    else validoFino = parseValidita(testo.slice(-120), oggi);
    out.push({ url: base + m[1], inArrivo: false, validoFino });
  }
  return out;
}

// sono Mr. Wolf: risolvo problemi
export function pdfDaPaginaEsselunga(html, base = 'https://www.esselunga.it') {
  const m = String(html || '').match(/(?:https?:\/\/[^/"'\s]+)?\/?(cdn\/volantini\/[^"'\s<>]+?)\/index\.html/);
  return m ? `${base}/${m[1]}/files/assets/common/downloads/volantino_esselunga.pdf` : null;
}

// Titoli di reparto e avvisi che nel PDF precedono il primo prodotto della pagina
const INTESTAZIONI = /^(surgelati|alimentari|confezionati|freschi|ortofrutta|frutta e verdura|macelleria|pescheria|gastronomia|salumi|latticini|bevande|cura casa|cura della casa|cura persona|cura della persona|igiene|casa|bazar|natale|dolci|forno|panetteria|enoteca|vini|liquori)$/i;
const SCONTO_IN_EURO = /\bsconto di\s*$/i;
const PREFISSI_PROMO = /^((su\s+\d+\s+pezz[oi]\*?|ad esempio:)\s*)+/i;
// sono Mr. Wolf: risolvo problemi
const AVVISI = /di acquisti|codice [a-z0-9]+|prezzo barrato|f[iì]daty|sconti\s+\d|percentuale|presente indicazione|esaurimento|la qualit[aà] ha|conviene, ogni giorno|^\d+\s*%$/i;

// Da elementi di testo di una pagina PDF (in ordine) a prodotti: NOME | descrizione, formato | € | 4,49 | (€ 14,97 al kg) | 40 | % | € | 2, | 69
export function prodottiDaTestoPdf(elementi) {
  const t = (elementi || []).map(x => String(x == null ? '' : (x.str ?? x)).replace(/\s+/g, ' ').trim()).filter(Boolean);
  const out = [];
  let testo = [];
  let prezzi = [];
  const chiudi = () => {
    if (prezzi.length && testo.length) {
      // via avvisi legali (frasi lunghe che finiscono col punto), titoli di reparto e slogan
      const pulito = testo.filter(x => x.length <= 70 && !(x.length > 30 && /\.\s*$/.test(x)) && !AVVISI.test(x) && !INTESTAZIONI.test(x));
      const iMinuscola = pulito.findIndex(x => /[a-zà-ù]/.test(x));
      // "SCONTO DI | € | 5": il numero è lo sconto in euro, non il prezzo del prodotto -> riga scartata
      // (verificato sul catalogo del 14/12/2026: Martini "1 €", Gin Malfy "5 €", Chivas "5 €"...)
      if (testo.some(x => SCONTO_IN_EURO.test(x))) { testo = []; prezzi = []; return; }
      let nomeParti = iMinuscola < 0 ? pulito : pulito.slice(0, iMinuscola);
      if (nomeParti.length > 3) nomeParti = nomeParti.slice(-3);
      const descr = iMinuscola < 0 ? [] : pulito.slice(iMinuscola);
      // via i resti della promozione precedente ("SU 1 PEZZO*") e gli "AD ESEMPIO:" davanti al nome
      const nome = nomeParti.join(' ').replace(/\s+/g, ' ').replace(PREFISSI_PROMO, '').trim();
      // nel PDF vero "SCONTO DI" può arrivare dopo la descrizione o staccato dal resto (catalogo 14/12 13:19:
      // "MARTINI, rosso o bianco, 1 litro SCONTO DI" a 1 €): nessun prodotto si chiama "sconto"
      if (/\bsconto\b/i.test(pulito.join(" "))) { testo = []; prezzi = []; return; }
      if (nome && /[A-Za-zÀ-ÿ]{3}/.test(nome)) {
        const descrizione = descr.join(' ').replace(/\s*,\s*$/, '').replace(/\s+/g, ' ').trim();
        const prezzo = Math.min(...prezzi);
        const pieno = Math.max(...prezzi);
        out.push({
          nome: (nome + (descrizione ? ', ' + descrizione : '')).slice(0, 140),
          marca: null,
          formato: null,
          prezzo,
          prezzoPieno: pieno > prezzo && pieno < prezzo * 3 ? pieno : null,
          inOfferta: pieno > prezzo && pieno < prezzo * 3,
          validoFino: null,
          url: null,
          origine: 'volantino-pdf'
        });
      }
    }
    testo = [];
    prezzi = [];
  };
  for (let i = 0; i < t.length; i++) {
    const x = t[i];
    // prezzo al kg/l tra parentesi: "(", "€", "14,97 al kg)" -> si salta
    if (x === '(' || /^\(\s*€?/.test(x)) {
      while (i < t.length && !/\)/.test(t[i])) i++;
      continue;
    }
    if (x === '€' || /^€\s*\d/.test(x)) {
      let resto = x.replace(/^€\s*/, '');
      let j = i;
      if (!resto) resto = t[++j] || '';
      let mm = resto.match(/^(\d{1,3}),(\d{2})$/);
      if (!mm && /^\d{1,3},$/.test(resto) && /^\d{2}$/.test(t[j + 1] || '')) { mm = [null, resto.slice(0, -1), t[j + 1]]; j++; }
      if (mm) {
        prezzi.push(parseInt(mm[1], 10) + parseInt(mm[2], 10) / 100);
        i = j;
        continue;
      }
    }
    // numeri della percentuale di sconto ("40", "%")
    if (/^(\d{1,2}|%|-)$/.test(x)) continue;
    if (prezzi.length) chiudi();
    testo.push(x);
  }
  chiudi();
  return out;
}
