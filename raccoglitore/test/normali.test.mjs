import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alPrezzoNormale, conNormali } from '../normali.mjs';

const ORA = new Date('2026-12-25T12:00:00Z').getTime();
const p = (altro = {}) => ({
  insegna: 'Penny', nome: 'Passata verace (con PENNYCard)', formato: '700 g', prezzo: 1, prezzoPieno: 2, inOfferta: true,
  prezzoUnitario: 1.43, validoFino: '2026-12-24T21:59:00Z', fonte: 'volantino', rilevatoIl: '2026-12-20T10:00:00Z', ...altro
});

test('offerta scaduta: torna al prezzo pieno', () => {
  const [n] = conNormali([], [p()], ORA);
  assert.deepEqual([n.nome, n.prezzo, n.prezzoPieno, n.inOfferta, n.validoFino, n.prezzoUnitario, n.normale],
    ['Passata verace', 2, null, false, null, 2.86, true]);
});

test('se il prodotto è già tra quelli di oggi non si duplica', () => {
  const oggi = p({ prezzo: 1.2, validoFino: '2026-12-30T21:59:00Z' });
  assert.deepEqual(conNormali([oggi], [p()], ORA), [oggi]);
});

test('prezzo di volantino senza prezzo pieno: quello normale non si conosce', () => {
  assert.equal(alPrezzoNormale(p({ prezzoPieno: null, inOfferta: false })), null);
  assert.equal(alPrezzoNormale(p({ prezzoPieno: null, inOfferta: false, fonte: 'dom' })).prezzo, 1);
});

test('dopo 60 giorni il prezzo non si usa più', () => {
  assert.equal(conNormali([], [p({ rilevatoIl: '2026-10-01T10:00:00Z' })], ORA).length, 0);
});

test('un prezzo normale resta tale nei giri successivi, con la sua data', () => {
  const uno = conNormali([], [p()], ORA);
  assert.deepEqual(conNormali([], uno, ORA), uno);
});
