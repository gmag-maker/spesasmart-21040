import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodificaNuxt, prodottiPenny, formatoPenny, prodottiEurospin, pagineEurospin, prodottiIper } from '../lettori.mjs';
import { scartaCentesimi, completa } from '../estrattori.mjs';

// Payload Nuxt 3 ridotto con la stessa struttura della pagina www.penny.it/offerte
// codifica "devalue": ogni valore è un indice nell'array piatto
function codifica(valore) {
  const arr = [];
  const enc = v => {
    const i = arr.length; arr.push(null);
    if (Array.isArray(v)) arr[i] = v.map(enc);
    else if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) o[k] = enc(v[k]); arr[i] = o; }
    else arr[i] = v;
    return i;
  };
  enc(valore);
  return arr;
}
const nuxt = codifica({
  data: {
    'product-group-volantino-3-dicembre-{"page":0}': {
      products: [
        { name: 'Feta DOP', brand: { name: 'Milkeria' }, amount: 0.25, volumeLabelShort: 'kg', bundleInfo: '',
          price: { regular: { value: 299 }, loyalty: { value: 239 }, validityEnd: '2026-12-16' } },
        { name: 'Carta igienica', brand: { name: 'Rotoloni Regina' }, amount: 1, volumeLabelShort: 'pz', bundleInfo: 'conf. da 8 rotoli',
          price: { regular: { value: 545 }, crossed: 625, validityEnd: '2026-12-16' } }
      ]
    }
  }
});
// come nella pagina vera, "data" è avvolto in uno ShallowReactive
nuxt.push(['ShallowReactive', nuxt[0].data]); nuxt[0] = { data: nuxt.length - 1 };
const htmlPenny = `<html><script type="application/json" id="__NUXT_DATA__" data-ssr="true">${JSON.stringify(nuxt)}</script></html>`;

// sono Mr. Wolf: risolvo problemi
test('Penny: decodifica Nuxt e prodotti del volantino', () => {
  const root = decodificaNuxt(htmlPenny);
  assert.ok(root.data);
  const p = prodottiPenny(htmlPenny);
  assert.equal(p.length, 2);
  assert.equal(p[0].nome, 'Feta DOP (con PENNYCard)');
  assert.equal(p[0].prezzo, 2.39);
  assert.equal(p[0].prezzoPieno, 2.99);
  assert.equal(p[0].formato, '250 g');
  assert.equal(p[0].validoFino, '2026-12-16T21:59:00.000Z');
  assert.equal(p[1].prezzo, 5.45);
  assert.equal(p[1].prezzoPieno, 6.25);
  assert.equal(p[1].formato, '8 rotoli');
  assert.equal(prodottiPenny('<html>niente</html>').length, 0);
});

test('Penny: formati', () => {
  assert.equal(formatoPenny({ amount: 1.5, volumeLabelShort: 'l' }), '1.5 l');
  assert.equal(formatoPenny({ amount: 0.75, volumeLabelShort: 'l' }), '750 ml');
  assert.equal(formatoPenny({ amount: 1, volumeLabelShort: 'pz' }), null);
});

// sono Mr. Wolf: risolvo problemi
const scheda = (nome, marca, formato, etichetta, promo, pieno, fino) => `
<li class="product-card relative flex" data-product-code="1">
 <span class="product-card__badge-date">Fino al <span class="product-card__badge-date-value">${fino}</span></span>
 <a href="https://www.eurospin.com/it-it/prodotti/prodotto-1/" class="product-card__media-link">x</a>
 <h3 class="product-card__title m-0">${nome}</h3>
 <p class="product-card__brand m-0">${marca}</p>
 <p class="product-card__meta m-0"> ${formato} </p>
 <span class="product-card__price-label">${etichetta}</span>
 <span class="product-card__price-current product-card__price-current--promo">${promo}</span>
 <span class="product-card__price-full">${pieno}</span>
</li>`;

// sono Mr. Wolf: risolvo problemi
test('Eurospin: schede offerte e numero di pagine', () => {
  const html = `<div data-ssr-total-pages="24"><ul>${scheda('Spaghetti', 'TRE MULINI', '500g', 'Prezzo', '0,49€', '0,79€', '24/12/2026')}${scheda('Caff&egrave; macinato', 'MOKA', '250g', 'Prezzo Family', '1,99€', '2,49€', '31/12/2026')}</ul>`;
  const p = prodottiEurospin(html);
  assert.equal(p.length, 2);
  assert.equal(p[0].nome, 'Spaghetti');
  assert.equal(p[0].prezzo, 0.49);
  assert.equal(p[0].prezzoPieno, 0.79);
  assert.equal(p[0].formato, '500g');
  assert.ok(p[0].validoFino.startsWith('2026-12-24'));
  assert.match(p[1].nome, /prezzo Family/);
  assert.equal(pagineEurospin(html), 24);
  assert.equal(pagineEurospin('<div></div>'), 1);
  const c = completa(p, { insegna: 'Eurospin', rilevatoIl: '2026-12-13T00:00:00Z' });
  assert.equal(c[0].prezzoUnitario, 0.98);
  assert.equal(c[0].inOfferta, true);
});

test('prezzi letti in centesimi vengono scartati', () => {
  const r = scartaCentesimi([
    { nome: 'Spaghetti trafilati al bronzo', prezzo: 75 },
    { nome: 'Spaghetti trafilati al bronzo', prezzo: 0.75 },
    { nome: 'Olio extravergine', prezzo: 12 }
  ]);
  assert.deepEqual(r.map(x => x.prezzo), [0.75, 12]);
});

// sono Mr. Wolf: risolvo problemi
test('Iper: prodotti dalle risposte JSON del volantino', () => {
  const prop = (code, values) => ({ code, values });
  const json = { content: [
    { description: 'Mozzarella Santa Lucia\n100 g x4', properties: [prop('MARK', ['GALBANI']), prop('INITIAL-PRICE', [4.99]), prop('END-PRICE', [2.49]), prop('DISCOUNT', ['CAV']), prop('END-DATE-VALIDITY', [])] },
    { description: 'Arachidi con guscio tostati 500 g', properties: [prop('INITIAL-PRICE', []), prop('END-PRICE', [2.19]), prop('END-DATE-VALIDITY', ['2026-12-31'])] },
    { description: 'Banner', properties: [prop('END-PRICE', [])] }
  ] };
  const p = prodottiIper(json);
  assert.equal(p.length, 2);
  assert.equal(p[0].nome, 'Mozzarella Santa Lucia 100 g x4 (con Carta Vantaggi)');
  assert.equal(p[0].marca, 'GALBANI');
  assert.equal(p[0].prezzo, 2.49);
  assert.equal(p[0].prezzoPieno, 4.99);
  assert.equal(p[0].inOfferta, true);
  assert.equal(p[1].prezzoPieno, null);
  assert.equal(p[1].validoFino, '2026-12-31T21:59:00.000Z');
});

test('Eurospin: "1.000g" sono mille grammi', () => {
  const html = `<ul>${scheda('Maionese', 'X', '1.000ml', 'Prezzo', '2,99€', '3,49€', '31/12/2026')}</ul>`;
  const c = completa(prodottiEurospin(html), { insegna: 'Eurospin', rilevatoIl: '2026-12-13T00:00:00Z' });
  assert.equal(c[0].prezzoUnitario, 2.99);
  assert.equal(c[0].unitaPrezzoUnitario, '€/l');
});
