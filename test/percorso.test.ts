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

// calcolo esatto indipendente: tutte le combinazioni di insegne, senza scorciatoie
function esatto(arts: { id: string; confezioni: number }[], insegne: string[], prezzi: Record<string, Record<string, number>>, k: number) {
  let migliore = { trovati: -1, valore: Infinity };
  const max = (id: string) => Math.max(...Object.values(prezzi[id] || { x: 5 }));
  for (let m = 1; m < 1 << insegne.length; m++) {
    const scelte = insegne.filter((_, i) => m & (1 << i));
    if (scelte.length > k) continue;
    let trovati = 0, valore = 0;
    for (const a of arts) {
      const v = scelte.map(i => prezzi[a.id]?.[i]).filter(x => x > 0);
      if (v.length) { trovati++; valore += Math.min(...v) * a.confezioni; } else valore += max(a.id) * a.confezioni + 1;
    }
    if (trovati > migliore.trovati || (trovati === migliore.trovati && valore < migliore.valore)) migliore = { trovati, valore };
  }
  return migliore;
}

test('con 1, 2 o 3 negozi si trova sempre la combinazione migliore in assoluto', () => {
  let seme = 7;
  const caso = () => (seme = (seme * 48271) % 2147483647) / 2147483647;
  const insegne = Array.from({ length: 12 }, (_, i) => `N${i}`);
  // due sedi per insegna: non devono togliere spazio alle altre insegne
  const negozi = insegne.flatMap(i => [1, 2].map(s => ({ ...negozio(i, 1 + caso() * 9), id: i + s })));
  for (let giro = 0; giro < 60; giro++) {
    const arts = Array.from({ length: 4 + Math.floor(caso() * 8) }, (_, i) => ({ id: `a${i}`, prodotto: `p${i}`, confezioni: 1 + Math.floor(caso() * 3) }));
    const prezzi: Record<string, Record<string, number>> = {};
    for (const a of arts) for (const i of insegne) if (caso() < 0.5) (prezzi[a.id] ||= {})[i] = Math.round((1 + caso() * 5) * 100) / 100;
    for (const k of [1, 2, 3]) {
      const m = ottimizzaPercorso(arts, negozi, prezzi, casa, { maxNegozi: k }).migliore!;
      const e = esatto(arts, insegne, prezzi, k);
      const mancanti = m.mancanti.reduce((s, a) => s + Math.max(...Object.values(prezzi[a.id] || { x: 5 })) * a.confezioni + 1, 0);
      assert.equal(m.trovati, e.trovati);
      assert.ok(Math.abs(m.spesa + mancanti - e.valore) < 0.02, `giro ${giro}, ${k} negozi: ${m.spesa + mancanti} contro ${e.valore}`);
      assert.equal(new Set(m.tappe.map(t => t.negozio.insegna)).size, m.tappe.length);
      assert.equal(m.tappe.reduce((s, t) => s + t.articoli.length, 0), m.trovati);
    }
  }
});

test('se un negozio ha già tutto al prezzo più basso non se ne aggiungono altri', () => {
  const due = ['a', 'b'].map(id => ({ id, prodotto: id, confezioni: 1 }));
  const r = ottimizzaPercorso(due, [negozio('A', 3), negozio('B', 1)], { a: { A: 1, B: 2 }, b: { A: 1, B: 2 } }, casa, { maxNegozi: 3, minNegozi: 2 });
  assert.deepEqual(r.migliore!.tappe.map(t => t.negozio.insegna), ['A']);
});
