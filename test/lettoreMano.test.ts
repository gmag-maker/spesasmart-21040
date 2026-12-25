import test from 'node:test';
import assert from 'node:assert/strict';
import { decodifica, rettangoloMinimo, ruota, trovaRiquadri, unisciPezzi, type Pezzo } from '../src/lettoreMano';
import CARATTERI from '../src/caratteri.json';

const pezzo = (testo: string, cx: number, cy: number, w = 100, h = 40): Pezzo => ({ testo, cx, cy, w, h, a: 0, fiducia: 90, corrette: [] });

test('la decodifica toglie i ripetuti ma tiene le doppie', () => {
  const passi = ['p', 'p', '', 'a', 'l', '', 'l', 'a'].map(c => CARATTERI.indexOf(c));
  const n = CARATTERI.length;
  const prob = new Float32Array(passi.length * n);
  passi.forEach((c, t) => { prob[t * n + c] = 0.9; });
  assert.equal(decodifica(prob, passi.length, n).testo, 'palla');
});

test('quantità staccata: stessa riga; colonne affiancate: articoli diversi', () => {
  const righe = unisciPezzi([pezzo('2 l', 400, 102), pezzo('latte', 100, 100), pezzo('pane', 100, 160), pezzo('burro', 500, 161)]);
  assert.deepEqual(righe.map(r => r.testo), ['latte 2 l', 'pane', 'burro']);
});

test('rettangolo di una scritta storta', () => {
  const a = 0.2, p: [number, number][] = [];
  for (const u of [-100, 100]) for (const v of [-10, 10]) p.push([200 + u * Math.cos(a) - v * Math.sin(a), 200 + u * Math.sin(a) + v * Math.cos(a)]);
  const r = rettangoloMinimo(p);
  assert.ok(Math.abs(r.a - a) < 0.01 && Math.abs(r.cx - 200) < 0.5 && r.w > 199 && r.h < 23);
});

test('dalla mappa ai riquadri', () => {
  const w = 64, mappa = new Float32Array(w * w);
  for (let y = 10; y < 16; y++) for (let x = 5; x < 45; x++) mappa[y * w + x] = 0.9;
  const r = trovaRiquadri(mappa, w, w, 128, 128);
  assert.equal(r.length, 1);
  assert.ok(r[0].cx > 48 && r[0].cx < 52 && r[0].w > 80 && r[0].h > 12);
});

test('un quarto di giro in senso orario', () => {
  const r = ruota({ dati: new Uint8ClampedArray([1, 1, 1, 1, 2, 2, 2, 2]), w: 2, h: 1 });
  assert.deepEqual([r.w, r.h, r.dati[0], r.dati[4]], [1, 2, 1, 2]);
});
