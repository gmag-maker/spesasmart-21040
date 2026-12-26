import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { BATTUTE, PAUSA_AUDIO_MS, controllaConfezioni, leggiPrezzo, modoSalvato, modoSuccessivo, nomeAudio, pronuncia, puoParlare, scegliBattuta, type TipoErrore } from '../src/battute';

test('almeno quattro battute diverse per ogni errore', () => {
  for (const elenco of Object.values(BATTUTE)) assert.ok(new Set(elenco).size >= 4);
});

test('mai la stessa battuta due volte di seguito', () => {
  for (const tipo of Object.keys(BATTUTE) as TipoErrore[]) {
    for (const caso of [() => 0, () => 0.999, Math.random]) {
      let prima = '';
      for (let i = 0; i < 30; i++) {
        const b = scegliBattuta(tipo, caso);
        assert.ok(BATTUTE[tipo].includes(b));
        assert.notEqual(b, prima);
        prima = b;
      }
    }
  }
});

test('voce solo in modalità audio, dopo la pausa e a microfono spento', () => {
  assert.equal(puoParlare('audio', 100_000, -Infinity, false), true);
  assert.equal(puoParlare('audio', PAUSA_AUDIO_MS - 1, 0, false), false);
  assert.equal(puoParlare('audio', PAUSA_AUDIO_MS, 0, false), true);
  assert.equal(puoParlare('audio', 100_000, 0, true), false);
  assert.equal(puoParlare('testo', 100_000, 0, false), false);
  assert.equal(puoParlare('spente', 100_000, 0, false), false);
});

test('senza sintesi vocale o memoria non ci sono errori', () => {
  assert.equal(pronuncia('prova', 'audio'), false);
  assert.equal(modoSalvato(), 'audio');
  assert.equal(modoSuccessivo('audio'), 'testo');
  assert.equal(modoSuccessivo('spente'), 'audio');
});

test('controllo delle confezioni', () => {
  assert.equal(controllaConfezioni(1), null);
  assert.equal(controllaConfezioni(99), null);
  for (const n of [0, -2, 1.5, NaN]) assert.equal(controllaConfezioni(n)?.blocca, true);
  assert.equal(controllaConfezioni(900)?.blocca, false);
});

test('lettura del prezzo', () => {
  assert.equal(leggiPrezzo('1,29'), 1.29);
  assert.equal(leggiPrezzo('€ 2.5'), 2.5);
  for (const t of ['abc', '-3', '0', '1,2,3', '12abc', '5000', '']) assert.equal(leggiPrezzo(t), null);
});

test('ogni battuta ha la sua registrazione', () => {
  const testi = Object.values(BATTUTE).flat();
  assert.equal(new Set(testi.map(nomeAudio)).size, testi.length);
  for (const b of testi) assert.ok(fs.existsSync(`public/battute/${nomeAudio(b)}.mp3`), `manca l'audio di: ${b}`);
});
