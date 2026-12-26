// Battute dell'Ersilia, bagnina romagnola, quando chi usa l'app sbaglia qualcosa: testi originali, fischio e voce
// già registrati in public/battute (strumenti/registra_battute.py), nessuna chiamata API. Se la
// registrazione manca o non è raggiungibile parla la voce del telefono. Solo per errori dell'utente, mai per guasti o rete.

export type TipoErrore = 'vuota' | 'sconosciuto' | 'quantita' | 'troppo' | 'prezzo' | 'doppio' | 'generico';
export type ModoBattute = 'audio' | 'testo' | 'spente';

export const BATTUTE: Record<TipoErrore, string[]> = {
  vuota: [
    'Sono l\'Ersilia! Qui non c\'è scritto niente: cosa compriamo, l\'aria di Gornate?',
    'Lista vuota, frigo vuoto… poi a cena vi mangiate la tovaglia, e io non la lavo!',
    'Bella leggera questa spesa! Le borse tornano a casa da sole.',
    'Va mo là, almeno una piadina scrivila! Se no cosa confronto, gli ombrelloni?',
    'Burdèl, qui è tutto deserto! Neanche la mia spiaggia a novembre.'
  ],
  sconosciuto: [
    'Mo cos\'è sta roba? Sono trent\'anni che faccio la bagnina, e questa a riva non è mai arrivata!',
    'L\'ho cercato dappertutto, anche sotto i lettini. Niente, burdèl!',
    'Questo o l\'hai inventato tu, o lo vendono solo su Marte. In offerta, però!',
    'Sorbole! Se lo chiedo al banco gastronomia, mi fanno sedere all\'ombra e mi portano dell\'acqua.',
    'Oh, hai scritto con le dita piene di crema solare? Asciugati e riprova!'
  ],
  quantita: [
    'E allora cosa lo compri a fare? Per guardarlo sullo scaffale?',
    'Senza quantità cosa ti porto, un vagone, patacca?',
    'Mezza roba, niente roba… Io i bagnanti mica li salvo a metà!',
    'Va mo là, almeno uno mettilo, che l\'Ersilia è contenta!'
  ],
  troppo: [
    'Ma chi viene a cena, tutta la Romagna? Potevi dirmelo, che mi mettevo in ghingheri!',
    'Oh, stai facendo la spesa o apri un ristorante a Rimini?',
    'Con questi numeri non ti serve il carrello, ti serve il pedalò a rimorchio!',
    'Va mo là, rifai i conti! Neanche a Ferragosto, in prima fila.',
    'La matematica è come la sfoglia: se sbagli la dose, ti tocca il mattarello. E ce l\'ho in mano io!'
  ],
  prezzo: [
    'Mo che prezzo è? Neanche al mercato, dopo due ore di trattativa!',
    'Se passa questo prezzo, la cassiera chiama il direttore. E il direttore chiama me, col salvagente!',
    'Con questo scontrino ci facciamo un quadro, altro che spesa!',
    'Oh, gli euro si scrivono coi numeri! Le poesie me le dedichi dopo, al tramonto.'
  ],
  doppio: [
    'Oh, questo l\'hai già messo! Fai la scorta per il letargo?',
    'Due volte? E che è, la spesa con l\'eco?',
    'L\'hai già scritto, burdèl! Troppo sole in testa: mettiti il cappello!',
    'Ancora questo? Allora è amore, invitalo a cena!'
  ],
  generico: [
    'Tranquillo, ti ha visto solo l\'Ersilia. E l\'Ersilia lo racconta a tutta la spiaggia!',
    'Ho visto di peggio: uno voleva la piadina senza glutine, senza farina e senza piadina!',
    'Niente paura: si respira, si mangia una piada e si riprova.',
    'Fermo lì, che fischio! Stai andando al largo: torna a riva e riscrivi.'
  ]
};

/** Nome della registrazione: cambia se cambia il testo, così voce e scritta restano uguali. */
export function nomeAudio(testo: string): string {
  let h = 5381;
  for (const c of testo) h = (Math.imul(h, 33) ^ c.codePointAt(0)!) >>> 0;
  return h.toString(36);
}

export const PAUSA_AUDIO_MS = 8000;

const ultime = new Map<TipoErrore, string>();

/** Una battuta a caso, mai la stessa due volte di seguito. */
export function scegliBattuta(tipo: TipoErrore, caso: () => number = Math.random): string {
  const scelte = BATTUTE[tipo].filter(b => b !== ultime.get(tipo));
  const b = scelte[Math.min(scelte.length - 1, Math.floor(caso() * scelte.length))];
  ultime.set(tipo, b);
  return b;
}

// ---------- controlli su quello che scrive l'utente ----------

/** Messaggio se le confezioni non sono valide (blocca = non si aggiunge) o sono sospette. */
export function controllaConfezioni(n: number): { messaggio: string; blocca: boolean } | null {
  if (!Number.isInteger(n) || n < 1) return { messaggio: 'Quantità non valida: scrivi un numero intero da 1 in su.', blocca: true };
  if (n > 99) return { messaggio: `Hai scritto ${n} confezioni: se è un errore, elimina l'articolo e riscrivilo.`, blocca: false };
  return null;
}

/** Prezzo scritto a mano ("1,29", "€ 1.29"); null se non è un prezzo credibile. */
export function leggiPrezzo(testo: string): number | null {
  const t = testo.replace(/€/g, '').trim().replace(',', '.');
  if (!/^(?:\d+\.?\d*|\.\d+)$/.test(t)) return null;
  const n = Number(t);
  return n > 0 && n < 1000 ? n : null;
}

// ---------- voce ----------

const CHIAVE_MODO = 'spesasmart_battute';
const MODI: ModoBattute[] = ['audio', 'testo', 'spente'];

export function modoSalvato(): ModoBattute {
  try {
    const m = localStorage.getItem(CHIAVE_MODO) as ModoBattute;
    return MODI.includes(m) ? m : 'audio';
  } catch { return 'audio'; }
}

export function salvaModo(m: ModoBattute) {
  try { localStorage.setItem(CHIAVE_MODO, m); } catch { /* vale fino alla chiusura */ }
}

export const modoSuccessivo = (m: ModoBattute): ModoBattute => MODI[(MODI.indexOf(m) + 1) % MODI.length];

let ultimaVoce = -Infinity;
let microfono = false;

const sintesi = (): SpeechSynthesis | null =>
  typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window ? window.speechSynthesis : null;

// le voci si caricano in ritardo: chiederle subito le fa trovare pronte
try { sintesi()?.getVoices(); } catch { /* senza voce resta il testo */ }

let lettore: HTMLAudioElement | null = null;
let turno = 0; // una registrazione fermata non deve far partire la voce di riserva

export function zittisci() {
  turno++;
  try { lettore?.pause(); } catch { /* già fermo */ }
  try { sintesi()?.cancel(); } catch { /* già zitto */ }
}

/** Mentre si detta l'app sta zitta, altrimenti il microfono ascolterebbe la battuta. */
export function microfonoInAscolto(attivo: boolean) {
  microfono = attivo;
  if (attivo) zittisci();
}

export const puoParlare = (modo: ModoBattute, ora: number, ultima: number, inAscolto: boolean) =>
  modo === 'audio' && !inAscolto && ora - ultima >= PAUSA_AUDIO_MS;

/** Voce del telefono, solo di riserva. */
function voceTelefono(testo: string) {
  const s = sintesi();
  if (!s) return;
  try {
    const voci = s.getVoices();
    const italiane = voci.filter(v => /^it\b/i.test(v.lang.replace('_', '-')));
    if (voci.length && !italiane.length) return;
    const u = new SpeechSynthesisUtterance(testo);
    u.lang = 'it-IT';
    const voce = italiane.find(v => v.localService) || italiane[0];
    if (voce) u.voice = voce;
    u.rate = 1.1;
    s.speak(u);
  } catch { /* resta il testo */ }
}

/** Fischio e battuta ad alta voce; se non si può, resta solo il testo. */
export function pronuncia(testo: string, modo: ModoBattute): boolean {
  if (typeof Audio === 'undefined' || !puoParlare(modo, Date.now(), ultimaVoce, microfono)) return false;
  zittisci();
  ultimaVoce = Date.now();
  const mio = turno;
  const riserva = () => { if (mio === turno) { turno++; voceTelefono(testo); } };
  try {
    // sempre lo stesso lettore: su iPhone, sbloccato da un tocco, resta sbloccato
    lettore ??= new Audio();
    lettore.onerror = riserva;
    lettore.src = `${import.meta.env.BASE_URL}battute/${nomeAudio(testo)}.mp3`;
    lettore.play().catch(riserva);
  } catch { riserva(); }
  return true;
}
