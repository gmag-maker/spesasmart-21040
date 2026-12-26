// Quanto è recente un prezzo, che tipo di prezzo è e dove controllarlo adesso.
import type { ProdottoCatalogo } from './catalogo';

export const GIORNI_PREZZO_VECCHIO = 7;

const giornoMese = (d: Date) => d.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' });
const mezzanotte = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** "visto oggi", "visto ieri", "visto il 16/12 (10 giorni fa)"; vecchio = conviene controllarlo. */
export function etaPrezzo(quando: string | number, ora = Date.now()): { testo: string; vecchio: boolean } | null {
  const d = new Date(quando);
  if (isNaN(d.getTime())) return null;
  const giorni = Math.max(0, Math.round((mezzanotte(new Date(ora)) - mezzanotte(d)) / 86400000));
  const testo = giorni === 0 ? 'visto oggi' : giorni === 1 ? 'visto ieri' : `visto il ${giornoMese(d)} (${giorni} giorni fa)`;
  return { testo, vecchio: giorni > GIORNI_PREZZO_VECCHIO };
}

/** Offerta, prezzo di volantino senza sconto dichiarato, oppure prezzo normale quando non c'è un'offerta. */
export function tipoPrezzo(p: Pick<ProdottoCatalogo, 'inOfferta' | 'validoFino'>): string {
  const fino = p.validoFino ? ` fino al ${giornoMese(new Date(p.validoFino))}` : '';
  if (p.inOfferta) return `offerta${fino}`;
  return fino ? `prezzo del volantino${fino}` : 'prezzo normale, nessuna offerta';
}

// ricerca nel sito ufficiale (indirizzi già usati dal raccoglitore; Tigros verificato il 26/12/2026)
const RICERCA: Record<string, string> = {
  'Tigros': 'https://www.tigros.it/search?q=',
  'Carrefour Market': 'https://www.carrefour.it/search?q=',
  'Lidl': 'https://www.lidl.it/q/search?q='
};
// pagina di un singolo prodotto, non del volantino intero
const SCHEDA = /^https:\/\/www\.(?:tigota\.it\/p\/|aldi\.it\/prodotto\/|unes\.it\/products\/)/;

/** Dove vedere il prezzo di adesso: ricerca nel sito, scheda del prodotto, altrimenti il volantino. */
export function linkVerifica(insegna: string, prodotto: string, urlProdotto: string | null | undefined, volantino: string): string {
  if (RICERCA[insegna]) return RICERCA[insegna] + encodeURIComponent(prodotto.trim());
  if (urlProdotto && SCHEDA.test(urlProdotto)) return urlProdotto;
  return volantino;
}
