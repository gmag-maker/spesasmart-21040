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
