// Dettatura della lista della spesa con il riconoscimento vocale del browser (Web Speech API):
// gratuita, senza chiavi e senza Gemini. Qui ci sono l'analisi del testo (funzioni pure, testabili)
// e la gestione del microfono; il pulsante è in PulsanteDettatura.tsx.

export interface ArticoloDettato {
  prodotto: string;
  brand_preferito: string | null;
  confezioni: number;
  formato: string | null;
  sicurezza: 'alta' | 'bassa';
}

// ---------- analisi del testo ----------

const semplice = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[’']/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

// \b non riconosce le lettere accentate: confini di parola espliciti
const parola = (corpo: string, flags = 'gi') => new RegExp(`(?<![\\p{L}\\d])(?:${corpo})(?![\\p{L}\\d])`, flags + 'u');

const NUMERI: Record<string, string> = {
  un: '1', uno: '1', una: '1', due: '2', tre: '3', quattro: '4', cinque: '5', sei: '6', sette: '7', otto: '8',
  nove: '9', dieci: '10', undici: '11', dodici: '12', tredici: '13', quattordici: '14', quindici: '15',
  sedici: '16', diciassette: '17', diciotto: '18', diciannove: '19', venti: '20', ventiquattro: '24', trenta: '30',
  cento: '100', centocinquanta: '150', duecento: '200', duecentocinquanta: '250', trecento: '300',
  quattrocento: '400', cinquecento: '500', settecento: '700', settecentocinquanta: '750', mille: '1000',
  mezzo: '0,5', mezza: '0,5'
};
const RE_NUMERI = parola(Object.keys(NUMERI).join('|'));

const MISURE: Record<string, 'kg' | 'hg' | 'g' | 'l' | 'cl' | 'ml' | 'rotoli'> = {
  kg: 'kg', chilo: 'kg', chili: 'kg', chilogrammo: 'kg', chilogrammi: 'kg',
  hg: 'hg', etto: 'hg', etti: 'hg', g: 'g', gr: 'g', grammo: 'g', grammi: 'g',
  l: 'l', lt: 'l', litro: 'l', litri: 'l', cl: 'cl', centilitri: 'cl', ml: 'ml', millilitri: 'ml',
  rotolo: 'rotoli', rotoli: 'rotoli'
};
const COLLI = new Set(('pacco pacchi pacchetto pacchetti confezione confezioni bottiglia bottiglie scatola scatole ' +
  'scatoletta scatolette lattina lattine barattolo barattoli vasetto vasetti busta buste bustina bustine ' +
  'sacchetto sacchetti sacco sacchi cartone cartoni vaschetta vaschette tubetto tubetti flacone flaconi pezzo pezzi').split(' '));
const LEGAMI = new Set(("di d' da dal dalla in con per senza al allo alla alle ai agli all' a e ed del dello della " +
  "dell' dei degli delle il lo la i gli le l'").split(' '));
const NON_QUANTITA = new Set(['da', 'per', 'numero', 'n', 'x']); // "da 1,5 litri", "pasta numero 5"

const RE_RIEMPITIVI = parola('(?:lista della spesa|per favore|grazie|(?:ho|abbiamo) bisogno (?:di|d[\'’])|aggiung(?:i|imi|ere)|' +
  'mett(?:i|imi|ere)|(?:mi|ci) serv(?:e|ono)|serv(?:e|ono)|compra(?:re|mi)?|prend(?:i|ere|imi)|vorrei|voglio|devo|bisogna|' +
  'e+h*m+|u+h*m+|m{2,}|allora|okay|ok|anche|ancora|basta così)');
const RE_SEPARATORI = parola('(?:e poi|poi|a capo|punto e virgola|virgola|punto)');

const ENTRO_ARTICOLO = /^(?:di|d['’]|del(?:lo|la)?|dell['’]|dei|degli|delle|il|lo|la|i|gli|le|l['’])(?:\s+|(?<=['’]))/i;

const eNumero = (t: string | undefined) => !!t && /^(?:0,\d+|[1-9]\d*(?:,\d+)?)$/.test(t); // "00" di farina no
const eMisura = (t: string | undefined) => !!t && Object.hasOwn(MISURE, t.toLowerCase());
const eCollo = (t: string | undefined) => !!t && COLLI.has(t.toLowerCase());
const eDi = (t: string | undefined) => !!t && /^(?:di|d['’])$/i.test(t);

/** Numeri a parole in cifre, "un chilo e mezzo" → "1,5 chilo", "500g" → "500 g". */
export function numeriInCifre(testo: string): string {
  // "pizza quattro formaggi", "cinque cereali": fanno parte del nome, non sono quantità
  return testo
    .replace(/(?<!\p{L})(qu)(attro\s+(?:formaggi|stagioni))|(?<!\p{L})(ci)(nque\s+cereali)/giu, '$1$3\u0001$2$4')
    .replace(/(\d)\.(?=\d{3}(?!\d))/g, '$1')           // 1.000 → 1000
    .replace(/(\d)\.(?=\d)/g, '$1,')                   // 1.5 → 1,5
    .replace(/([\p{L}])['’](?=\p{L})/gu, "$1' ")       // un'insalata, d'acqua
    .replace(parola("un'"), 'una').replace(/(?<!\p{L})un'\s/giu, 'una ')
    .replace(parola('doppio zero'), '00')
    .replace(parola('mezza dozzina(?: di)?'), '6')
    .replace(parola('(?:una )?dozzina(?: di)?'), '12')
    .replace(parola('(?:un )?paio di'), '2')
    .replace(RE_NUMERI, m => NUMERI[m.toLowerCase()])
    .replace(/(\d+) virgola (\d+)/gi, '$1,$2')
    .replace(/(\d+)\s+(\p{L}+) e 0,5(?!\d)/gu, (m, n, u) => (eMisura(u) ? `${n},5 ${u}` : m))
    .replace(/(\d)\s*(kg|hg|gr|g|cl|ml|lt|l)(?![\p{L}])/giu, '$1 $2')
    .replace(/\u0001/g, '');
}

/** Divide una frase detta senza pause: "latte pane sei uova" → latte / pane / 6 uova. */
function dividiSenzaPause(testo: string, capi: Set<string>, noti: string[]): string[] {
  const tutti = testo.split(/\s+/).filter(Boolean);
  const pezzi: string[][] = [[]];
  let haProdotto = false;
  tutti.forEach((t, i) => {
    const prima = semplice(tutti[i - 1] || '');
    const dopo = tutti[i + 1];
    let nuovo = false;
    if (haProdotto && eNumero(t) && !NON_QUANTITA.has(prima)) {
      // "2 litri di…" apre un articolo; "latte 2 litri" e "latte 2" completano quello in corso
      nuovo = eMisura(dopo) || eCollo(dopo) ? eDi(tutti[i + 2]) : !!dopo && !/^x$/i.test(dopo) && !LEGAMI.has(dopo.toLowerCase());
    } else if (haProdotto && eCollo(t) && eDi(dopo) && !eNumero(tutti[i - 1]) && !LEGAMI.has(prima)) {
      nuovo = true;
    } else if (haProdotto && capi.has(semplice(t)) && !LEGAMI.has((tutti[i - 1] || '').toLowerCase())) {
      const coppia = `${prima} ${semplice(t)}`;
      nuovo = coppia !== 'cinque cereali' && !noti.some(n => ` ${n} `.includes(` ${coppia} `));
    }
    if (nuovo) { pezzi.push([]); haProdotto = false; }
    pezzi[pezzi.length - 1].push(t);
    if (!eNumero(t) && !eMisura(t) && !eCollo(t) && !LEGAMI.has(t.toLowerCase())) haProdotto = true;
  });
  return pezzi.map(p => p.join(' ')).filter(Boolean);
}

/** La "e" separa due articoli, tranne nei nomi noti ("bagno e doccia"). */
function dividiSuE(testo: string, noti: string[]): string[] {
  const parti = testo.split(/\s+ed?\s+/i);
  const out = [parti[0]];
  for (const p of parti.slice(1)) {
    const sinistra = semplice(out[out.length - 1]).replace(/^(?:\d+ )+(?:di )?/, '');
    const unito = `${sinistra} e ${semplice(p).split(' ')[0]}`;
    if (sinistra && noti.some(n => `${n} `.startsWith(`${unito} `))) out[out.length - 1] += ` e ${p}`;
    else out.push(p);
  }
  return out;
}

function formatoDa(n: number, misura: string): string {
  const u = MISURE[misura.toLowerCase()];
  const scritto = (v: number) => String(Math.round(v * 1000) / 1000).replace('.', ',');
  if (u === 'hg') return n * 100 >= 1000 ? `${scritto(n / 10)} kg` : `${scritto(n * 100)} g`;
  if (u === 'kg' && n < 1) return `${scritto(n * 1000)} g`;
  if (u === 'l' && n < 1) return `${scritto(n * 1000)} ml`;
  return `${scritto(n)} ${u}`;
}

function articoloDa(pezzo: string, marche: { testo: string; chiave: string }[], parole: Set<string>): ArticoloDettato | null {
  let formato: string | null = null;
  let confezioni = 1;
  const t = pezzo.split(/\s+/).filter(Boolean);
  const valore = (s: string) => parseFloat(s.replace(',', '.'));
  const quantita = (n: number) => { if (n >= 1 && n <= 99) confezioni = Math.round(n); };

  for (let i = 0; i < t.length; i++) {
    const conNumero = eNumero(t[i]);
    const unita = conNumero ? t[i + 1] : t[i];
    const collo = eCollo(unita) && (conNumero || (i === 0 && eDi(t[i + 1])));
    const misura = conNumero && eMisura(unita);
    if (!collo && !misura) continue;
    if (misura) formato = formatoDa(valore(t[i]), unita);
    else if (conNumero) quantita(valore(t[i]));
    let inizio = i;
    let fine = i + (conNumero ? 2 : 1);
    if (inizio > 0 && /^da$/i.test(t[inizio - 1])) inizio--;
    if (eDi(t[fine])) fine++;
    t.splice(inizio, fine - inizio);
    i = inizio - 1;
  }
  // numero da solo in testa o in coda ("6 uova", "latte 2", "latte x 2")
  const x = t.findIndex((p, i) => /^(?:x|per)$/i.test(p) && eNumero(t[i + 1]) && i + 2 === t.length);
  const pos = x >= 0 ? x + 1 : eNumero(t[0]) ? 0 : t.length > 1 && eNumero(t[t.length - 1]) && !/^(?:numero|n)$/i.test(t[t.length - 2]) ? t.length - 1 : -1;
  if (pos >= 0) {
    const n = valore(t[pos]);
    t.splice(x >= 0 ? x : pos, x >= 0 ? 2 : 1);
    if (!formato && n > 2 && t.some(p => /^uov[ao]$/i.test(p))) formato = `${n} pz`;
    else quantita(n);
  }

  let nome = t.join(' ').replace(/(['’]) (?=\p{L})/gu, '$1').replace(/[^\p{L}\d%'’,\s-]/gu, ' ').replace(/\s+/g, ' ').trim();
  while (ENTRO_ARTICOLO.test(nome)) nome = nome.replace(ENTRO_ARTICOLO, '');

  let marca: string | null = null;
  for (const m of marche) {
    if (!` ${semplice(nome)} `.includes(` ${m.chiave} `)) continue;
    const corpo = m.chiave.split(' ');
    const p = nome.split(' ');
    const da = p.findIndex((_, i) => semplice(p.slice(i, i + corpo.length).join(' ')) === m.chiave);
    if (da < 0) continue;
    p.splice(da, corpo.length);
    while (p.length && (LEGAMI.has(p[p.length - 1].toLowerCase()) || /^marca$/i.test(p[p.length - 1]))) p.pop();
    if (!p.length) continue;
    nome = p.join(' ');
    marca = m.testo;
    break;
  }

  while (/\s\p{L}{1,5}$/u.test(nome) && LEGAMI.has(nome.split(' ').pop()!.toLowerCase())) nome = nome.replace(/\s\S+$/, '');
  if ((nome.match(/\p{L}/gu) || []).length < 2 || LEGAMI.has(nome.toLowerCase())) return null;
  return {
    prodotto: nome.charAt(0).toUpperCase() + nome.slice(1),
    brand_preferito: marca,
    confezioni,
    formato,
    sicurezza: semplice(nome).split(' ').some(p => parole.has(p)) ? 'alta' : 'bassa'
  };
}

/**
 * Dalle frasi riconosciute (una per pausa) agli articoli.
 * comuni: prodotti generici; catalogo: nomi completi dei siti, solo per non spezzare i nomi con la "e".
 */
export function articoliDaDettatura(frasi: string[], comuni: string[], marche: string[] = [], catalogo: string[] = []): ArticoloDettato[] {
  const notiComuni = comuni.map(semplice).filter(Boolean);
  const conE = [...notiComuni, ...catalogo.map(semplice)].filter(n => n.includes(' e '));
  const capi = new Set(notiComuni.map(n => n.split(' ')[0]).filter(p => p.length >= 3 || p === 'te'));
  const parole = new Set(notiComuni.flatMap(n => n.split(' ')).filter(p => (p.length >= 3 || p === 'te') && !LEGAMI.has(p)));
  // una marca che è anche una parola comune ("Latte") non si toglie dal nome
  const marcheUtili = marche.map(testo => ({ testo, chiave: semplice(testo) }))
    .filter(m => m.chiave.length >= 3 && !parole.has(m.chiave))
    .sort((a, b) => b.chiave.length - a.chiave.length);

  const out: ArticoloDettato[] = [];
  const visti = new Set<string>();
  for (const frase of frasi) {
    const pulita = numeriInCifre(frase.replace(RE_RIEMPITIVI, ' ')).replace(RE_SEPARATORI, '\n');
    for (const parte of pulita.split(/[;:!?\n]|[.,](?!\d)/)) {
      const testo = parte.trim().replace(/^ed?\s+|\s+ed?$/gi, '');
      if (!testo) continue;
      for (const p of dividiSuE(testo, conE)) for (const q of dividiSenzaPause(p, capi, notiComuni)) {
        const a = articoloDa(q, marcheUtili, parole);
        if (!a) continue;
        const chiave = [semplice(a.prodotto), a.brand_preferito, a.formato].join('|');
        if (visti.has(chiave)) continue;
        visti.add(chiave);
        out.push(a);
      }
    }
  }
  return out;
}

/** Su Android la stessa frase arriva più volte, ogni volta più lunga: resta solo l'ultima. */
export function unisciFinali(finali: string[]): string[] {
  const out: string[] = [];
  for (const f of finali.map(s => s.trim()).filter(Boolean)) {
    const prima = out.length ? out[out.length - 1].toLowerCase() : null;
    if (prima !== null && `${f.toLowerCase()} `.startsWith(`${prima} `)) out[out.length - 1] = f;
    else out.push(f);
  }
  return out;
}

// ---------- microfono (solo nel browser) ----------

const Riconoscitore = (): any => typeof window === 'undefined' ? null
  : (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition || null;

export const dettaturaDisponibile = () => !!Riconoscitore();

const ERRORI: Record<string, string> = {
  'not-allowed': 'Il microfono è bloccato: tocca l\'icona accanto all\'indirizzo del sito, apri i permessi, consenti il microfono e riprova. Su iPhone serve anche la Dettatura attiva nelle impostazioni della tastiera.',
  'service-not-allowed': 'Il riconoscimento vocale è disattivato su questo telefono: su iPhone attiva Siri o la Dettatura, poi riprova da Safari.',
  'audio-capture': 'Non trovo il microfono: controlla che sia collegato e che un\'altra app non lo stia usando.',
  network: 'Manca la connessione: la dettatura ha bisogno di internet.',
  'language-not-supported': 'Questo browser non riconosce l\'italiano: prova con Chrome.'
};
const SILENZIO_MS = 15000;

export interface Dettatura { ferma: () => void; annulla: () => void }

export function avviaDettatura(
  { suTesto, suFine }: { suTesto: (frasi: string[], provvisorio: string) => void; suFine: (frasi: string[], errore: string) => void }
): Dettatura {
  const Classe = Riconoscitore();
  let fatte: string[] = [];      // frasi degli ascolti già chiusi
  let sessione: string[] = [];   // frasi dell'ascolto in corso
  let provvisorio = '';
  let attiva = true;
  let finita = false;
  let errore = '';
  let rec: any = null;
  let tSilenzio = 0;
  let tRiavvio = 0;
  let tChiusura = 0;

  const chiudiSessione = () => {
    // se l'ascolto si chiude prima del risultato definitivo si tiene quello provvisorio
    fatte = [...fatte, ...sessione, ...(provvisorio.trim() ? [provvisorio.trim()] : [])];
    sessione = [];
    provvisorio = '';
  };
  const pulisci = () => {
    clearTimeout(tSilenzio); clearTimeout(tRiavvio); clearTimeout(tChiusura);
    document.removeEventListener('visibilitychange', suVisibilita);
  };
  const fine = () => {
    if (finita) return;
    finita = true;
    attiva = false;
    pulisci();
    chiudiSessione();
    suFine(fatte, errore);
  };
  const ferma = () => {
    if (finita || !attiva) return;
    attiva = false;
    clearTimeout(tSilenzio);
    clearTimeout(tRiavvio);
    if (!rec) { fine(); return; }
    try { rec.stop(); } catch { /* già fermo */ }
    tChiusura = window.setTimeout(() => { try { rec?.abort(); } catch { /* già fermo */ } fine(); }, 2000);
  };
  const suVisibilita = () => { if (document.hidden) ferma(); };
  const aspetta = () => { clearTimeout(tSilenzio); tSilenzio = window.setTimeout(ferma, SILENZIO_MS); };

  const ascolta = () => {
    const r = new Classe();
    rec = r;
    r.lang = 'it-IT';
    // su Android l'ascolto continuo ripete le frasi: meglio ascolti brevi, riavviati da soli
    r.continuous = !/Android/i.test(navigator.userAgent);
    r.interimResults = true;
    r.onresult = (e: any) => {
      if (finita || rec !== r) return;
      const finali: string[] = [];
      let inCorso = '';
      for (let i = 0; i < e.results.length; i++) {
        const testo = e.results[i][0]?.transcript || '';
        if (e.results[i].isFinal) finali.push(testo);
        else inCorso += testo;
      }
      sessione = unisciFinali(finali);
      provvisorio = inCorso;
      if (attiva) aspetta();
      suTesto([...fatte, ...sessione], provvisorio);
    };
    r.onerror = (e: any) => {
      if (e.error === 'no-speech') return; // pausa: ci pensa onend
      if (attiva) errore = ERRORI[e.error] || (e.error === 'aborted' ? '' : `Dettatura interrotta (${e.error}).`);
      attiva = false;
    };
    r.onend = () => {
      if (finita || rec !== r) return;
      rec = null;
      if (!attiva) { fine(); return; }
      chiudiSessione();
      tRiavvio = window.setTimeout(ascolta, 250);
    };
    try { r.start(); } catch { rec = null; errore = fatte.length ? '' : 'Il microfono non parte: riprova.'; fine(); }
  };

  document.addEventListener('visibilitychange', suVisibilita);
  aspetta();
  ascolta();
  return {
    ferma,
    annulla: () => {
      if (finita) return;
      finita = true;
      attiva = false;
      pulisci();
      try { rec?.abort(); } catch { /* già fermo */ }
    }
  };
}
