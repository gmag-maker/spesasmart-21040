import test from 'node:test';
import assert from 'node:assert/strict';
import { etaPrezzo, linkVerifica, tipoPrezzo } from '../src/freschezza';
import { ripulisci, type Catalogo } from '../src/catalogo';

const ora = new Date(2026, 11, 26, 14).getTime();

test('età del prezzo, contata in giorni di calendario', () => {
  assert.deepEqual(etaPrezzo(new Date(2026, 11, 26, 1).getTime(), ora), { testo: 'visto oggi', vecchio: false });
  assert.deepEqual(etaPrezzo(new Date(2026, 11, 25, 23).getTime(), ora), { testo: 'visto ieri', vecchio: false });
  assert.deepEqual(etaPrezzo(new Date(2026, 11, 16, 17).getTime(), ora), { testo: 'visto il 16/12 (10 giorni fa)', vecchio: true });
  assert.equal(etaPrezzo('boh', ora), null);
});

test('senza offerta si dice che è il prezzo normale', () => {
  const fine = new Date(2026, 11, 31, 22).toISOString();
  assert.equal(tipoPrezzo({ inOfferta: true, validoFino: fine }), 'offerta fino al 31/12');
  assert.equal(tipoPrezzo({ inOfferta: false, validoFino: fine }), 'prezzo del volantino fino al 31/12');
  assert.equal(tipoPrezzo({ inOfferta: false, validoFino: null }), 'prezzo normale, nessuna offerta');
});

test('offerta scaduta: resta il prezzo pieno, mai quello scontato', () => {
  const p = { insegna: 'Penny', nome: 'Pasta', marca: null, formato: '500 g', prezzo: 0.79, prezzoPieno: 1.19, inOfferta: true, prezzoUnitario: null,
    unitaPrezzoUnitario: null, url: null, fonte: 'volantino', query: null, rilevatoIl: new Date(ora - 2 * 86400000).toISOString() };
  const d = (x: object): Catalogo => ({ versione: 1, generatoIl: '', insegne: {}, prodotti: [{ ...p, validoFino: null, ...x }] });
  const scaduta = ripulisci(d({ validoFino: new Date(ora - 86400000).toISOString() }), ora).prodotti[0];
  assert.deepEqual([scaduta.prezzo, scaduta.inOfferta, scaduta.normale], [1.19, false, true]);
  const vecchia = ripulisci(d({ rilevatoIl: new Date(ora - 9 * 86400000).toISOString() }), ora).prodotti[0];
  assert.deepEqual([vecchia.prezzo, vecchia.inOfferta, vecchia.normale], [1.19, false, true]);
});

test('verifica: ricerca nel sito, scheda del prodotto o volantino', () => {
  assert.equal(linkVerifica('Tigros', 'latte di capra', 'https://www.tigros.it/x', 'V'), 'https://www.tigros.it/search?q=latte%20di%20capra');
  assert.equal(linkVerifica('Tigotà', 'sapone', 'https://www.tigota.it/p/1', 'V'), 'https://www.tigota.it/p/1');
  assert.equal(linkVerifica('Penny', 'pasta', 'https://www.penny.it/offerte', 'V'), 'V');
  assert.equal(linkVerifica('MD', 'pasta', 'javascript:alert(1)', 'V'), 'V');
});
