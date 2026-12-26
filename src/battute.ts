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
    'Burdèl, qui è tutto deserto! Neanche la mia spiaggia a novembre.',
    'Mo an gh\'è gnint! Cosa vuoi comprare, burdèl, l\'aria di mare?',
    'Oh, svegliati! La lista è vuota: gnint da scrivere, gnint da mangiare!',
    'Mo dai, burdèl! Io ho il fischietto pronto e tu non hai scritto gnint!',
    'Sorbole, che lista! Bianca come un turista il primo giorno di mare!',
    'Mo cosa fai, digiuni? Scrivi due cosine, va là, che ti vedo sciupato!',
    'Oh, burdèl! A panza pina us rasona mei: e tu qui non hai messo gnint!',
    'Mo sa vut? Se non scrivi, io non indovino! Bota sò qualcosa, dai!',
    'Mo an gh\'è gnint! La burasca dla Madona l\'à purtè vì enca la lèsta!'
  ],
  sconosciuto: [
    'Mo cos\'è sta roba? Sono trent\'anni che faccio la bagnina, e questa a riva non è mai arrivata!',
    'L\'ho cercato dappertutto, anche sotto i lettini. Niente, burdèl!',
    'Questo o l\'hai inventato tu, o lo vendono solo su Marte. In offerta, però!',
    'Sorbole! Se lo chiedo al banco gastronomia, mi fanno sedere all\'ombra e mi portano dell\'acqua.',
    'Oh, hai scritto con le dita piene di crema solare? Asciugati e riprova!',
    'An ò gnint, burdèl! Prova a scriverlo meglio, va là!',
    'Mo sa vut? Io questa roba non l\'ho mai vista, neanche in fondo al mare!',
    'Mo cus\'èl? L\'ho chiesto anche alla mia nonna, e lei sa tutto di tutti!',
    'Boh! Questo non lo conosce nessuno, neanche il bagnino del bagno accanto!',
    'Oh, burdèl, parla come mangi! Scrivi pane, latte, piadina: roba così!',
    'Mo che nome è? Sembra un ombrellone svedese da montare!',
    'Oci, burdèl! Questa parola qui non la capisce neanche la mia nonna!',
    'Mo sa vut, burdèl? An ò capì gnint! Riscrivi, dai!'
  ],
  quantita: [
    'E allora cosa lo compri a fare? Per guardarlo sullo scaffale?',
    'Senza quantità cosa ti porto, un vagone, patacca?',
    'Mezza roba, niente roba… Io i bagnanti mica li salvo a metà!',
    'Va mo là, almeno uno mettilo, che l\'Ersilia è contenta!',
    'Zero? Mo va là, pataca! Con zero ci fai la dieta, mica la spesa!',
    'Mo quanti ne vuoi? Scrivi un numero intero, che a tirare a indovinare io non son buona!',
    'Mo va là, burdèl! Neanche il mare fa le onde a metà!',
    'Oh, pataca! Quel numero lì non esiste neanche alla tombola di Ferragosto!',
    'Dimmi quanti: uno, due, tre? Non è mica un esame, va là!',
    'Gnint quantità, gnint spesa! Da uno in su, che partiamo!',
    'Bota sò un numero, dai! Uno, due, quel che vuoi, ma intero!',
    'A panza pina us rasona mei! Bota sò qualcosa, burdèl!'
  ],
  troppo: [
    'Ma chi viene a cena, tutta la Romagna? Potevi dirmelo, che mi mettevo in ghingheri!',
    'Oh, stai facendo la spesa o apri un ristorante a Rimini?',
    'Con questi numeri non ti serve il carrello, ti serve il pedalò a rimorchio!',
    'Va mo là, rifai i conti! Neanche a Ferragosto, in prima fila.',
    'La matematica è come la sfoglia: se sbagli la dose, ti tocca il mattarello. E ce l\'ho in mano io!',
    'Oh, burdèl! Con tutta sta roba ci mangia la riviera, da Cattolica a Cervia!',
    'Mo sit mat? Per portarla a casa ti ci vuole la motonave!',
    'Sorbole! Qui non serve la borsa, serve il camion di mio cugino!',
    'Mo dove la metti tutta sta roba? In cabina non ci sta, te lo dico io!',
    'Oh, pataca! Hai la mano pesante, o ti si è incantato il dito?',
    'Con una spesa così, burdèl, il supermercato ti intitola una corsia!',
    'Oci, burdèl! Va bene che a panza pina us rasona mei, ma qui si scoppia!',
    'Mo a vut nenca il resto del negozio? Lascia qualcosa agli altri!',
    'Oci, burdèl! An magnè tròp caplèt! Ogni quantità ha un limite!'
  ],
  prezzo: [
    'Mo che prezzo è? Neanche al mercato, dopo due ore di trattativa!',
    'Se passa questo prezzo, la cassiera chiama il direttore. E il direttore chiama me, col salvagente!',
    'Con questo scontrino ci facciamo un quadro, altro che spesa!',
    'Oh, gli euro si scrivono coi numeri! Le poesie me le dedichi dopo, al tramonto.',
    'Mo va là, pataca! A sto prezzo compri tutto il bagno, ombrelloni compresi!',
    'Mo sa dit? Questo prezzo non sta in piedi neanche col bastone!',
    'Mo chi te l\'ha detto, sto prezzo? Il gabbiano?',
    'Sorbole! A questo prezzo voglio anche il caffè e due chiacchiere!',
    'Oh, burdèl! Il prezzo mettilo giusto, che l\'Ersilia ha l\'occhio di falco!',
    'Mo va là! Un prezzo così non l\'ho visto neanche quando c\'era la lira!',
    'Oci al prezzo, burdèl! Se è giusto quello, offro io la piadina a tutti!',
    'L\'è bèl cumè e\' cul dla padèla! Questo prezzo non lo voglio neanche vedere!'
  ],
  doppio: [
    'Oh, questo l\'hai già messo! Fai la scorta per il letargo?',
    'Due volte? E che è, la spesa con l\'eco?',
    'L\'hai già scritto, burdèl! Troppo sole in testa: mettiti il cappello!',
    'Ancora questo? Allora è amore, invitalo a cena!',
    'Oh, pataca! C\'è già in lista, non sono mica sorda!',
    'Mo ancora? L\'ho segnato prima, burdèl: l\'Ersilia non si scorda gnint!',
    'Mo l\'hai già detto! Fai come mio zio, che racconta sempre la stessa barzelletta!',
    'Oh, burdèl, ci vedi doppio? Vieni all\'ombra e bevi un po\' d\'acqua!',
    'Questo c\'è già, pataca! Uno basta, che poi scade!',
    'Mo a vut nenca il terzo? Questo in lista c\'è già!',
    'L\'acqua la fa mèl, e e\' ven e\' fa cantè! E tu, cosa hai bevuto?'
  ],
  generico: [
    'Tranquillo, ti ha visto solo l\'Ersilia. E l\'Ersilia lo racconta a tutta la spiaggia!',
    'Ho visto di peggio: uno voleva la piadina senza glutine, senza farina e senza piadina!',
    'Niente paura: si respira, si mangia una piada e si riprova.',
    'Fermo lì, che fischio! Stai andando al largo: torna a riva e riscrivi.',
    'Una patachèda ogni tanto va bene, ma tu hai fatto l\'abbonamento!',
    'Mo va là, pataca! Dai, che ti voglio bene lo stesso. Riprova!',
    'Oh, burdèl! Non fare quella faccia: sbaglia anche il prete a dir messa!',
    'Sorbole, che tuffo! Di pancia, però. Dai, risali e riprova!',
    'Mo cosa combini? Ti lascio solo un minuto e mi fai un pataccone!',
    'Va là, va là! L\'Ersilia ha ripescato di peggio, e senza salvagente!',
    'L\'acqua la fa mèl, e il vino fa cantè! Tu cosa hai bevuto, burdèl?',
    'Oci, che sbagli! Mangia qualcosa: a panza pina us rasona mei!',
    'A s\'avdem, burdèl! A salut! Ma prima, correggi la lista!'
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
