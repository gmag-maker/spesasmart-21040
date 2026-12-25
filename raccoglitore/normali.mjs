// Prezzi normali: quando un'offerta scade o il volantino non c'è, il prodotto non si butta.
// I volantini riportano anche il prezzo pieno barrato: è il prezzo di tutti i giorni e resta valido a lungo.

export const GIORNI_PREZZO_NORMALE = 60;

const SENZA_CARTA = /\s*\((?:con PENNYCard|con Carta Vantaggi|con Buona Spesa Card|prezzo Family)\)/gi;
// nei volantini un prezzo senza quello pieno può essere un'offerta: non si sa quanto costi di solito
const DA_VOLANTINO = /^(volantino|volantino-pdf|sito-offerte)$/;

const chiave = p => [p.insegna, String(p.nome).replace(SENZA_CARTA, ''), p.formato || '']
  .join('|').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9|]+/g, ' ').trim();

/** Lo stesso prodotto al prezzo di tutti i giorni; null se non si conosce. */
export function alPrezzoNormale(p) {
  if (p.normale) return p;
  const pieno = p.prezzoPieno && p.prezzoPieno >= p.prezzo && p.prezzo / p.prezzoPieno >= 0.4 ? p.prezzoPieno : null;
  if (!pieno && (p.inOfferta || DA_VOLANTINO.test(p.fonte || ''))) return null;
  const prezzo = pieno || p.prezzo;
  return {
    ...p,
    nome: String(p.nome).replace(SENZA_CARTA, ''),
    prezzo,
    prezzoPieno: null,
    inOfferta: false,
    prezzoUnitario: p.prezzoUnitario ? Math.round(p.prezzoUnitario * (prezzo / p.prezzo) * 100) / 100 : null,
    validoFino: null,
    normale: true
  };
}

/** Ai prodotti validi di oggi aggiunge, al prezzo normale, quelli visti di recente e ora senza offerta. */
export function conNormali(validi, precedenti, ora = Date.now()) {
  const presenti = new Set(validi.map(chiave));
  const aggiunti = new Map();
  for (const p of precedenti) {
    const giorni = (ora - new Date(p.rilevatoIl).getTime()) / 86400000;
    if (!(giorni < GIORNI_PREZZO_NORMALE)) continue;
    const n = alPrezzoNormale(p);
    if (!n || presenti.has(chiave(n))) continue;
    const gia = aggiunti.get(chiave(n));
    if (!gia || gia.rilevatoIl < n.rilevatoIl) aggiunti.set(chiave(n), n);
  }
  return [...validi, ...aggiunti.values()];
}
