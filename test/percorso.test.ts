import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ottimizzaPercorso } from '../src/percorso.ts';
import type { Negozio, Posizione } from '../src/posizione.ts';

const casa: Posizione = { lat: 45.75, lng: 8.87, fonte: 'predefinita', etichetta: 'CAP 21043', aggiornataIl: 0 };
const negozio = (insegna: string, distanza: number): Negozio => ({
  id: insegna, insegna, nome: insegna, categoria: 'supermercato', comune: '', indirizzo: '',
  lat: 45.75 + distanza / 145, lng: 8.87, distanza, verificato: true
});
const articoli = [{ id: 'a', prodotto: 'pane', confezioni: 2 }];

test('i km non entrano nel costo: vince chi fa spendere meno', () => {
  const r = ottimizzaPercorso(articoli, [negozio('Vicino', 1), negozio('Lontano', 12)], { a: { Vicino: 1.1, Lontano: 1 } }, casa, { maxNegozi: 1 });
  assert.equal(r.migliore!.tappe[0].negozio.insegna, 'Lontano');
  assert.equal(r.migliore!.spesa, 2);
});

test('a parità di spesa vince il giro più corto', () => {
  const r = ottimizzaPercorso(articoli, [negozio('Lontano', 12), negozio('Vicino', 1)], { a: { Vicino: 1, Lontano: 1 } }, casa, { maxNegozi: 1 });
  assert.equal(r.migliore!.tappe[0].negozio.insegna, 'Vicino');
});

test('il numero minimo di tappe non fa perdere articoli', () => {
  const tre = ['a', 'b', 'c'].map(id => ({ id, prodotto: id, confezioni: 1 }));
  const r = ottimizzaPercorso(tre, [negozio('Tutto', 1), negozio('B', 2), negozio('C', 3)],
    { a: { Tutto: 1, B: 2 }, b: { Tutto: 1, C: 2 }, c: { Tutto: 1 } }, casa, { maxNegozi: 3, minNegozi: 2 });
  assert.equal(r.migliore!.trovati, 3);
});
