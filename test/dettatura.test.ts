import { numeriInCifre } from '../src/dettatura';
import test from 'node:test';
import assert from 'node:assert/strict';
import { articoliDaDettatura, unisciFinali } from '../src/dettatura';
import { COMUNI } from '../src/suggerimenti';

const CATALOGO = ['Bagno e doccia schiuma', 'Patatine sale e pepe'];
const MARCHE = ['Barilla', 'Mulino Bianco', 'Parmalat', 'Latte'];
const detta = (...frasi: string[]) => articoliDaDettatura(frasi, COMUNI, MARCHE, CATALOGO)
  .map(a => [a.prodotto, a.confezioni, a.formato, a.brand_preferito]);

test('quantità e misure a parole', () => {
  assert.deepEqual(detta('due litri di latte'), [['Latte', 1, '2 l', null]]);
  assert.deepEqual(detta('tre pacchi di pasta'), [['Pasta', 3, null, null]]);
  assert.deepEqual(detta('mezzo chilo di pane'), [['Pane', 1, '500 g', null]]);
  assert.deepEqual(detta('due etti di prosciutto'), [['Prosciutto', 1, '200 g', null]]);
  assert.deepEqual(detta('sei uova'), [['Uova', 1, '6 pz', null]]);
  assert.deepEqual(detta('una dozzina di uova'), [['Uova', 1, '12 pz', null]]);
  assert.deepEqual(detta('mezza dozzina di uova'), [['Uova', 1, '6 pz', null]]);
  assert.deepEqual(detta('1,5 litri di acqua'), [['Acqua', 1, '1,5 l', null]]);
  assert.deepEqual(detta('1.5 litri di acqua'), [['Acqua', 1, '1,5 l', null]]);
  assert.deepEqual(detta('un chilo e mezzo di patate'), [['Patate', 1, '1,5 kg', null]]);
  assert.deepEqual(detta('sei bottiglie di acqua da un litro e mezzo'), [['Acqua', 6, '1,5 l', null]]);
  assert.deepEqual(detta('2 pacchi da 500g di pasta'), [['Pasta', 2, '500 g', null]]);
  assert.deepEqual(detta('latte due litri'), [['Latte', 1, '2 l', null]]);
  assert.deepEqual(detta('farina doppio zero'), [['Farina 00', 1, null, null]]);
  assert.deepEqual(detta("un'insalata"), [['Insalata', 1, null, null]]);
});

test('separazione degli articoli', () => {
  const nomi = (...f: string[]) => detta(...f).map(a => a[0]);
  assert.deepEqual(nomi('latte, pane e uova'), ['Latte', 'Pane', 'Uova']);
  assert.deepEqual(nomi('latte poi pane e poi burro virgola riso'), ['Latte', 'Pane', 'Burro', 'Riso']);
  assert.deepEqual(nomi('latte', 'pane'), ['Latte', 'Pane']);
  assert.deepEqual(nomi('sale e pepe'), ['Sale', 'Pepe']);
  assert.deepEqual(nomi('bagno e doccia'), ['Bagno e doccia']);
  assert.deepEqual(nomi('latte pane zucchero'), ['Latte', 'Pane', 'Zucchero']);
  assert.deepEqual(nomi('tonno in scatola'), ['Tonno in scatola']);
  assert.deepEqual(nomi("olio extravergine d'oliva"), ["Olio extravergine d'oliva"]);
  assert.deepEqual(nomi('caffè tè'), ['Caffè', 'Tè']);
});

test('senza pause le quantità aprono un nuovo articolo', () => {
  assert.deepEqual(detta('latte sei uova due pacchi di pasta'),
    [['Latte', 1, null, null], ['Uova', 1, '6 pz', null], ['Pasta', 2, null, null]]);
  assert.deepEqual(detta('due litri latte pane'), [['Latte', 1, '2 l', null], ['Pane', 1, null, null]]);
});

test('marche e parole di riempimento', () => {
  assert.deepEqual(detta('pasta Barilla'), [['Pasta', 1, null, 'Barilla']]);
  assert.deepEqual(detta('due pacchi di biscotti del mulino bianco'), [['Biscotti', 2, null, 'Mulino Bianco']]);
  assert.deepEqual(detta('ehm aggiungi il latte, mi serve anche del pane, compra burro'),
    [['Latte', 1, null, null], ['Pane', 1, null, null], ['Burro', 1, null, null]]);
  assert.deepEqual(detta('ehm', 'allora'), []);
});

test('ripetizioni di Android', () => {
  assert.deepEqual(unisciFinali(['latte', 'latte e', 'latte e pane', 'latte e pane']), ['latte e pane']);
  assert.deepEqual(unisciFinali(['pane', 'panettone']), ['pane', 'panettone']);
});

test("i numeri che fanno parte del nome restano parole", () => {
  assert.equal(numeriInCifre("pizza quattro formaggi e due latte"), "pizza quattro formaggi e 2 latte");
  assert.equal(numeriInCifre("biscotti cinque cereali"), "biscotti cinque cereali");
});

test('il nome con un numero resta un solo articolo', () => {
  assert.deepEqual(detta('biscotti cinque cereali').map(a => a[1]), [1]);
  assert.equal(detta('pizza quattro formaggi').length, 1);
});
