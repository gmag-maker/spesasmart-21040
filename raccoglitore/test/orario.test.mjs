import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decidi, oraItaliana } from '../orario.mjs';

// orari espressi in UTC; inverno = UTC+1, estate = UTC+2
const cat = (completo, generato = completo) => ({ ultimoGiroCompleto: completo, generatoIl: generato });

test('ora italiana: inverno ed estate', () => {
  assert.deepEqual(oraItaliana(new Date('2026-12-20T23:30:00Z')), { giorno: '2026-12-21', ora: 0 });
  assert.deepEqual(oraItaliana(new Date('2026-07-01T23:30:00Z')), { giorno: '2026-07-02', ora: 1 });
});

test('giro completo appena possibile se oggi manca, anche in forte ritardo', () => {
  const ieri = cat('2026-12-20T11:20:00Z', '2026-12-20T19:41:00Z');
  assert.deepEqual(decidi(ieri, new Date('2026-12-21T00:20:00Z')).rapida, false);           // 1:20 italiane
  assert.equal(decidi(ieri, new Date('2026-12-21T00:20:00Z')).esegui, true);
  assert.equal(decidi(ieri, new Date('2026-12-21T11:00:00Z')).rapida, false);               // invito delle 12: recupera il completo
  assert.equal(decidi(ieri, new Date('2026-12-21T11:00:00Z')).esegui, true);
});

test('prima dell\'1:00 italiana non si parte', () => {
  const ieri = cat('2026-12-20T11:20:00Z');
  assert.equal(decidi(ieri, new Date('2026-12-20T23:15:00Z')).esegui, false);              // 0:15 italiane
});

test('completo già fatto: niente nella notte, rapidi di giorno ogni 2 ore e mezza', () => {
  const oggi = cat('2026-12-21T02:00:00Z');                                                   // 3:00 italiane
  assert.equal(decidi(oggi, new Date('2026-12-21T04:15:00Z')).esegui, false);                // 5:15: fuori fascia
  const r = decidi(oggi, new Date('2026-12-21T08:45:00Z'));                                   // 9:45
  assert.deepEqual([r.esegui, r.rapida], [true, true]);
  const recente = cat('2026-12-21T02:00:00Z', '2026-12-21T08:50:00Z');
  assert.equal(decidi(recente, new Date('2026-12-21T09:45:00Z')).esegui, false);             // 55 minuti dopo
  assert.equal(decidi(recente, new Date('2026-12-21T11:45:00Z')).esegui, true);              // 3 ore dopo
  assert.equal(decidi(recente, new Date('2026-12-21T21:30:00Z')).esegui, false);             // 22:30: fuori fascia
});

test('catalogo assente o rovinato: giro completo', () => {
  assert.equal(decidi({}, new Date('2026-12-21T10:00:00Z')).esegui, true);
  assert.equal(decidi({ ultimoGiroCompleto: 'boh' }, new Date('2026-12-21T10:00:00Z')).rapida, false);
});
