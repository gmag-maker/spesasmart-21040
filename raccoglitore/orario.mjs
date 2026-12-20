#!/usr/bin/env node
// SpesaSmart 21040 — decide cosa deve fare un'esecuzione programmata della raccolta.
//
// GitHub avvia le esecuzioni programmate con ritardi anche di ore e a volte le salta: invece di
// fidarsi dell'orario del cron, si guarda lo stato reale del catalogo.
//
// Uso (GitHub Actions):  node orario.mjs percorso/catalogo.json  >> "$GITHUB_OUTPUT"
// Stampa: esegui=true|false, rapida=true|false, motivo=...

import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export const ORA_INIZIO_COMPLETO = 1;      // dall'1:00 italiana si può fare il giro completo del giorno
export const ORA_INIZIO_RAPIDI = 9;        // giri rapidi tra le 9:00…
export const ORA_FINE_RAPIDI = 22;         // …e le 22:00 (esclusa)
export const MINUTI_TRA_RAPIDI = 150;      // almeno 2 ore e mezza dall'ultimo catalogo

// data (AAAA-MM-GG) e ora in Italia, con l'ora legale gestita da Intl
export function oraItaliana(d) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23'
  }).formatToParts(d).map(x => [x.type, x.value]));
  return { giorno: `${p.year}-${p.month}-${p.day}`, ora: parseInt(p.hour, 10) };
}

export function decidi(catalogo, adesso = new Date()) {
  const { giorno, ora } = oraItaliana(adesso);
  const completo = catalogo?.ultimoGiroCompleto ? new Date(catalogo.ultimoGiroCompleto) : null;
  const generato = catalogo?.generatoIl ? new Date(catalogo.generatoIl) : null;
  const completoOggi = completo && !isNaN(completo) && oraItaliana(completo).giorno === giorno;

  if (!completoOggi && ora >= ORA_INIZIO_COMPLETO) {
    return { esegui: true, rapida: false, motivo: `giro completo di oggi (${giorno}) non ancora fatto` };
  }
  if (!completoOggi) {
    return { esegui: false, rapida: false, motivo: `prima dell'${ORA_INIZIO_COMPLETO}:00, il giro completo si fa più tardi` };
  }
  if (ora < ORA_INIZIO_RAPIDI || ora >= ORA_FINE_RAPIDI) {
    return { esegui: false, rapida: false, motivo: `fuori dalla fascia dei giri rapidi (${ORA_INIZIO_RAPIDI}-${ORA_FINE_RAPIDI})` };
  }
  const minuti = generato && !isNaN(generato) ? (adesso - generato) / 60000 : Infinity;
  if (minuti < MINUTI_TRA_RAPIDI) {
    return { esegui: false, rapida: false, motivo: `catalogo aggiornato ${Math.max(0, Math.round(minuti))} minuti fa` };
  }
  return { esegui: true, rapida: true, motivo: `giro rapido: catalogo di ${Math.round(minuti)} minuti fa` };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let catalogo = {};
  try { catalogo = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')); } catch { /* catalogo assente: si fa il completo */ }
  const d = decidi(catalogo);
  console.log(`esegui=${d.esegui}`);
  console.log(`rapida=${d.rapida}`);
  console.log(`motivo=${d.motivo}`);
}
