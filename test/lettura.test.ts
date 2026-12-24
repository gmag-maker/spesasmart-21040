import test from 'node:test';
import assert from 'node:assert/strict';
import { estraiListaDaRighe } from '../src/lavagna';
import { articoliDaRisposta, istruzioni } from '../src/letturaAI';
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

test('risposta di Gemini: voci vuote scartate e valori strani corretti', () => {
  const r = articoliDaRisposta(JSON.stringify({ articoli: [
    { prodotto: 'Latte', confezioni: 500, formato: 'null', sicurezza: 'forse' }, { prodotto: ' ', confezioni: 1 }
  ] }));
  assert.deepEqual(r, [{ prodotto: 'Latte', brand_preferito: null, confezioni: 1, formato: null, sicurezza: 'bassa' }]);
  assert.match(istruzioni(['Latte di capra']), /Latte di capra/);
});
