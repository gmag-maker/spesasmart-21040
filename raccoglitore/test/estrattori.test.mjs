import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePrezzo, parseFormato, formatoDaUrl, prezzoUnitario, somiglianza, parseValidita, daJson, daJsonLd, completa } from '../estrattori.mjs';
import { parseRobots, consentito } from '../robots.mjs';

test('prezzi in formato italiano', () => {
  assert.equal(parsePrezzo('1,99 €'), 1.99);
  assert.equal(parsePrezzo('€ 12,50'), 12.5);
  assert.equal(parsePrezzo('1.299,00'), 1299);
  assert.equal(parsePrezzo({ value: 2.4 }), 2.4);
  assert.equal(parsePrezzo({ centAmount: 349 }), 3.49);
  assert.equal(parsePrezzo('gratis'), null);
});

test('formati e prezzo al kg/l', () => {
  assert.deepEqual(parseFormato('Acqua 6x1,5 l').base, 9000);
  assert.equal(parseFormato('Spaghetti 500 g').dim, 'g');
  assert.deepEqual(prezzoUnitario(0.99, parseFormato('500 g')), { valore: 1.98, unita: '€/kg' });
  assert.deepEqual(prezzoUnitario(1.69, parseFormato('1 l')), { valore: 1.69, unita: '€/l' });
});

test('somiglianza tra richiesta e prodotto', () => {
  assert.ok(somiglianza('spaghetti barilla', 'Barilla Spaghetti n.5 500 g') >= 0.99);
  assert.ok(somiglianza('caffè macinato lavazza', 'Caffe Macinato Lavazza Qualità Rossa') >= 0.99);
  assert.ok(somiglianza('latte intero', 'Detersivo piatti') < 0.5);
});

// sono Mr. Wolf: risolvo problemi
test('validità offerte', () => {
  const oggi = new Date('2026-12-12T10:00:00Z');
  assert.equal(parseValidita('dal 08/12 al 14/12', oggi).slice(0, 10), '2026-12-14');
  assert.equal(parseValidita('valido fino al 05.01.2027', oggi).slice(0, 10), '2027-01-05');
  assert.equal(parseValidita('nessuna data', oggi), null);
});

test('JSON generico (risposte di rete)', () => {
  const r = daJson({ a: { list: [{ name: 'Latte Parmalat 1 l', price: { value: 1.69 }, listPrice: 1.89 }, { foo: 1 }] } });
  assert.equal(r.length, 1);
  assert.equal(r[0].prezzo, 1.69);
  assert.equal(r[0].prezzoPieno, 1.89);
});

test('JSON-LD Product', () => {
  const html = '<script type="application/ld+json">{"@type":"Product","name":"Olio EVO 1 l","offers":{"price":"8.99"}}</script>';
  assert.equal(daJsonLd(html)[0].prezzo, 8.99);
});

test('completa: offerta, unitario, deduplica', () => {
  const r = completa([
    { nome: 'Spaghetti 500 g', prezzo: 0.99, prezzoPieno: 1.49, origine: 'dom' },
    { nome: 'Spaghetti 500 g', prezzo: 0.99, origine: 'json' },
    { nome: 'Aggiungi al carrello', prezzo: 2 }
  ], { insegna: 'X', rilevatoIl: 'now' });
  assert.equal(r.length, 1);
  assert.equal(r[0].inOfferta, true);
  assert.equal(r[0].prezzoUnitario, 1.98);
});

test('robots.txt', () => {
  const regole = parseRobots('User-agent: Googlebot\nDisallow: /\n\nUser-agent: *\nDisallow: /cart\nAllow: /cart/pubblico\n');
  assert.equal(consentito(regole, 'https://x.it/offerte'), true);
  assert.equal(consentito(regole, 'https://x.it/cart/123'), false);
  assert.equal(consentito(regole, 'https://x.it/cart/pubblico'), true);
});

import { pulisciNome } from '../estrattori.mjs';

// sono Mr. Wolf: risolvo problemi
test('pulizia nomi', () => {
  assert.equal(pulisciNome('Mutti Mutti Passata di Pomodoro 800 g'), 'Mutti Passata di Pomodoro 800 g');
  assert.equal(pulisciNome('Polenghi Lombardo Polenghi Lombardo Latte'), 'Polenghi Lombardo Latte');
  assert.equal(pulisciNome('ImmagineOLIO EXTRAVERGINE'), 'OLIO EXTRAVERGINE');
});

test('prezzi in centesimi nelle risposte JSON', () => {
  const r = daJson({ items: [{ name: 'Mascarpone', price: 369 }, { name: 'Latte', price: 119 }, { name: 'Pollo', price: 399 }] });
  assert.deepEqual(r.map(p => p.prezzo).sort(), [1.19, 3.69, 3.99]);
});

test('formato ricavato dall indirizzo del prodotto', () => {
  assert.equal(formatoDaUrl('https://www.tigros.it/vermicelli-n7-barilla-gr500').base, 500);
  assert.equal(formatoDaUrl('https://www.tigros.it/latte-buono-digeribile-uht-lt1-zymil').base, 1000);
  assert.equal(formatoDaUrl('https://www.tigros.it/spaghetti-n305-500-g-barilla-al-bronzo').base, 500);
  assert.equal(formatoDaUrl('https://www.carrefour.it/p/aia-bonroll-0680-kg/8008110042943.html').base, 680);
  assert.equal(formatoDaUrl('https://www.tigros.it/search?q=latte'), null);
  assert.equal(formatoDaUrl(null), null);
});

test('Lidl: la riga "1 kg (sgocc.) = 9.52 €" non è il formato', () => {
  const testo = "Nixe Tonno all'olio di semi di girasole 1.29 € -23% 0.99€* 104 g (sgocc.) conf. 1 kg (sgocc.) = 9.52 € In punto vendita dal 10.12. al 16.12.";
  assert.equal(parseFormato(testo).testo, '104 g');
  assert.equal(parseFormato('Tonno tataki 3.99€* 200 g confezione 1 kg = 19.95 €').testo, '200 g');
  assert.equal(parseFormato('Burro 1 kg confezione 1 kg = 5.49 €').testo, '1 kg');
  assert.equal(parseFormato('Olio 0,75 l - 5,72 €/l').testo, '0.75 l');
  const [p] = completa([{ nome: "Tonno all'olio di semi di girasole", prezzo: 0.99, prezzoPieno: 1.29, formato: testo, origine: 'dom' }],
    { insegna: 'Lidl', rilevatoIl: '2026-12-14T00:00:00Z' });
  assert.equal(p.formato, '104 g');
  assert.deepEqual([p.prezzoUnitario, p.unitaPrezzoUnitario], [9.52, '€/kg']);
});

test('Aldi: la riga "(1,50 €/1 kg)" non è il formato', () => {
  const testo = 'I COLORI DEL SAPORE Spaghetti trafilati al bronzo 500 g 0,75 € IVA incl. (1,50 €/1 kg)';
  assert.equal(parseFormato(testo).testo, '500 g');
  assert.equal(parseFormato('Gnocchi di patate 500 g (1,98 €/1 kg)').testo, '500 g');
  assert.equal(parseFormato('Cosce di pollo 1 kg (4,72 €/1 kg)').testo, '1 kg');
  const [p] = completa([{ nome: 'Spaghetti trafilati al bronzo', prezzo: 0.75, formato: testo, origine: 'dom' }],
    { insegna: 'Aldi', rilevatoIl: '2026-12-14T00:00:00Z' });
  assert.equal(p.formato, '500 g');
  assert.deepEqual([p.prezzoUnitario, p.unitaPrezzoUnitario], [1.5, '€/kg']);
});

test('Aldi: risposte con 1-2 prodotti in centesimi', () => {
  const p = daJson({ prodotti: [{ name: 'Gnocchi di patate', price: 149 }, { name: 'Succo alla mela e banana', price: 165 }] });
  assert.deepEqual(p.map(x => x.prezzo).sort(), [1.49, 1.65]);
  assert.equal(daJson({ prodotti: [{ name: 'Utensili', price: 2 }] })[0].prezzo, 2);
});
