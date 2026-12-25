import test from 'node:test';
import assert from 'node:assert/strict';
import { estraiListaDaRighe } from '../src/lavagna';
import { COMUNI } from '../src/suggerimenti';

const leggi = (testo: string) => estraiListaDaRighe([{ testo, fiducia: 90 }], COMUNI)
  .map(a => [a.prodotto.toLowerCase(), a.confezioni, a.formato]);

test('quantità e formati scritti bene', () => {
  assert.deepEqual(leggi('latte x6'), [['latte', 6, null]]);
  assert.deepEqual(leggi('uova 6'), [['uova', 1, '6 pz']]);
  assert.deepEqual(leggi('zucchero 1 kg'), [['zucchero', 1, '1 kg']]);
});

test('scambi tipici sulla scrittura a mano', () => {
  assert.deepEqual(leggi('latte x@'), [['latte', 6, null]]);
  assert.deepEqual(leggi('pasta 5004'), [['pasta', 1, '500 g']]);
  assert.deepEqual(leggi('olio 11'), [['olio', 1, '1 l']]);
  assert.deepEqual(leggi('zucchero 1 ky'), [['zucchero', 1, '1 kg']]);
  assert.equal(leggi('bisco+ti')[0][0], 'biscotti');
});

test('le parole note al plurale restano come scritte', () => {
  assert.equal(leggi('pomodori')[0][0], 'pomodori');
});

test('parole attaccate e cifre scambiate per lettere', () => {
  assert.deepEqual(leggi('-uova6'), [['uova', 1, '6 pz']]);
  assert.deepEqual(leggi('Uova b'), [['uova', 1, '6 pz']]);
  assert.deepEqual(leggi('birra xb'), [['birra', 6, null]]);
  assert.deepEqual(leggi('Tonnox3'), [['tonno', 3, null]]);
  assert.deepEqual(leggi('zuccherol kg'), [['zucchero', 1, '1 kg']]);
  assert.deepEqual(leggi('mele / ky'), [['mele', 1, '1 kg']]);
  assert.deepEqual(leggi('patate zkg'), [['patate', 1, '2 kg']]);
  assert.deepEqual(leggi('-0lio11'), [['olio', 1, '1 l']]);
  assert.deepEqual(leggi('olio/l'), [['olio', 1, '1 l']]);
  assert.deepEqual(leggi('latte 2 1'), [['latte', 1, '2 l']]);
  assert.deepEqual(leggi('LATTE ZL'), [['latte', 1, '2 l']]);
  assert.equal(leggi('cartaigienica')[0][0], 'carta igienica');
  assert.equal(leggi('prosciuttocotto')[0][0], 'prosciutto cotto');
  assert.equal(leggi('PARMIGTANO')[0][0], 'parmigiano');
});

test('le correzioni non toccano ciò che è scritto bene', () => {
  assert.deepEqual(leggi('latte 1,5 l'), [['latte', 1, '1,5 l']]);
  assert.equal(leggi('mela')[0][0], 'mela');
  assert.deepEqual(leggi('latte x11'), [['latte', 11, null]]);
  assert.deepEqual(leggi('acqua x6'), [['acqua', 6, null]]);
  assert.deepEqual(leggi('sale 1 kg'), [['sale', 1, '1 kg']]);
  assert.deepEqual(leggi('farina 00'), [['farina 00', 1, null]]);
});

const elenco = (...righe: string[]) => estraiListaDaRighe(righe.map(testo => ({ testo, fiducia: 90 })), COMUNI).map(a => a.prodotto.toLowerCase());

test('più prodotti per riga separati da trattini', () => {
  assert.deepEqual(elenco('PANE-PANCARRE-BURRO', 'Formaggio - Aceto', 'CAFFE-- CARTA IGIENICA', "ASSORBENT'I TE'"),
    ['pane', 'pancarrè', 'burro', 'formaggio', 'aceto', 'caffè', 'carta igienica', 'assorbenti', 'tè']);
  assert.deepEqual(elenco('latte 2 l - uova 6 - pane'), ['latte', 'uova', 'pane']);
});

test('ultima lettera sbagliata in un prodotto di più parole', () => {
  assert.deepEqual(elenco('CARTA IGIENICO'), ['carta igienica']);
});

test('trattini che non separano', () => {
  assert.deepEqual(elenco('- latte semi-scremato'), ['latte semi scremato']);
  assert.deepEqual(elenco('-pane'), ['pane']);
  assert.deepEqual(elenco('yogurt fragole'), ['yogurt fragole']);
  assert.deepEqual(elenco("tonno all'olio d'oliva"), ["tonno all'olio di oliva"]);
});
