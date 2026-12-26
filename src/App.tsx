import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Camera,
  Upload,
  Store,
  MapPin,
  TrendingDown,
  FileSpreadsheet,
  History,
  CheckSquare,
  Square,
  Trash2,
  Plus,
  RefreshCw,
  Sparkles,
  Info,
  ChevronRight,
  Search,
  Download,
  Bookmark,
  Check,
  Percent,
  AlertCircle,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Database,
  Copy,
  Settings,
  Navigation,
  Route,
  Crosshair,
  Users,
  Share2,
  Moon,
  Sun,
  Clock,
  Tag,
  Volume2,
  VolumeX,
  MessageCircle,
  X
} from 'lucide-react';
import * as Condivisa from './condivisa';
import {
  type Negozio,
  type Posizione,
  POSIZIONE_PREDEFINITA,
  negoziPredefiniti,
  leggiGps,
  cercaNegoziVicini,
  nomeLuogo,
  piuViciniPerInsegna,
  salvaPosizioneNegozi,
  caricaPosizioneNegozi,
  ETICHETTA_CATEGORIA
} from './posizione';
import { costoMancante, ottimizzaPercorso, prezziMassimi, type TabellaPrezzi } from './percorso';
import { caricaPrezziOcr, salvaPrezziOcr } from './ocr';
import { leggiLavagna } from './lavagna';
import { articoliDaDettatura } from './dettatura';
import PulsanteDettatura from './PulsanteDettatura';
import { etaPrezzo, linkVerifica, tipoPrezzo } from './freschezza';
import { controllaConfezioni, leggiPrezzo, modoSalvato, modoSuccessivo, pronuncia, salvaModo, scegliBattuta, zittisci, type ModoBattute, type TipoErrore } from './battute';
import InstallaApp from './InstallaApp';
import { indiceCatalogo, cercaSuggerimenti, caricaStorico, ricordaProdotto, marcheNote, COMUNI, type Suggerimento } from './suggerimenti';
import type { ProdottoCatalogo } from './catalogo';
import {
  Catalogo,
  caricaCatalogo,
  catalogoInCache,
  abbinaInsegne,
  urlCatalogoSalvato,
  salvaUrlCatalogo,
  listaPerRaccoglitore
} from './catalogo';

interface Articolo {
  id: string;
  prodotto: string;
  brand_preferito?: string | null;
  confezioni: number;
  formato?: string | null;
}

function migrateArticolo(a: any): Articolo {
  if (typeof a.confezioni === 'number') {
    return {
      id: a.id || Math.random().toString(),
      prodotto: a.prodotto || '',
      brand_preferito: a.brand_preferito || null,
      confezioni: Number(a.confezioni) || 1,
      formato: a.formato || null
    };
  } else {
    const q = Number(a.quantita) || 1;
    const u = a.unita || 'pz';
    if (u === 'pz') {
      return {
        id: a.id || Math.random().toString(),
        prodotto: a.prodotto || '',
        brand_preferito: a.brand_preferito || null,
        confezioni: q,
        formato: null
      };
    } else {
      return {
        id: a.id || Math.random().toString(),
        prodotto: a.prodotto || '',
        brand_preferito: a.brand_preferito || null,
        confezioni: 1,
        formato: `${q} ${u}`
      };
    }
  }
}

interface ConfrontoPrezzo {
  articolo_id?: string;
  prodotto_richiesto: string;
  store_id?: string;
  insegna: string;
  comune: string;
  indirizzo?: string;
  verificato?: boolean;
  distanza_km: number;
  disponibile?: boolean;
  prodotto_rilevato: string;
  prezzo_offerta?: number | null;
  prezzo_standard: number;
  prezzo_unitario_euro: number;
  unita_misura_unitario?: string;
  tipo_prezzo: 'rilevato' | 'stimato';
  url_fonte?: string | null;
  data_offerta?: string | null;
  rilevato_il?: string | number | null; // quando è stato visto il prezzo
  fonte: string;
  prezzo_confezione?: number;   // prezzo della confezione venduta (alla cassa)
  nota_confezione?: string;     // che cosa si compra davvero, se diverso da quanto confrontato
}

interface StoricoItem {
  id: string;
  data: string;
  titolo: string;
  articoli: Articolo[];
  migliorInsegna?: string;
  totaleStimato?: number;
}

// sono Mr. Wolf: risolvo problemi
const SAMPLE_LISTS = [
  {
    titolo: "Spesa Settimanale Famiglia (10 articoli)",
    articoli: [
      { id: '1', prodotto: 'Latte intero fresco', brand_preferito: 'Parmalat', confezioni: 2, formato: '1 l' },
      { id: '2', prodotto: 'Pasta spaghetti', brand_preferito: 'Barilla', confezioni: 3, formato: '500 g' },
      { id: '3', prodotto: 'Passata di pomodoro', brand_preferito: 'Mutti', confezioni: 2, formato: '700 g' },
      { id: '4', prodotto: 'Petto di pollo', brand_preferito: null, confezioni: 1, formato: '1 kg' },
      { id: '5', prodotto: 'Olio extravergine d oliva', brand_preferito: 'Filippo Berio', confezioni: 1, formato: '1 l' },
      { id: '6', prodotto: 'Mele Golden', brand_preferito: null, confezioni: 1, formato: '1.5 kg' },
      { id: '7', prodotto: 'Caffè macinato', brand_preferito: 'Lavazza', confezioni: 1, formato: '250 g' },
      { id: '8', prodotto: 'Biscotti per colazione', brand_preferito: 'Mulino Bianco', confezioni: 1, formato: '500 g' },
      { id: '9', prodotto: 'Carta igienica', brand_preferito: 'Regina', confezioni: 2, formato: '4 rotoli' },
      { id: '10', prodotto: 'Acqua minerale naturale', brand_preferito: 'Levissima', confezioni: 2, formato: '6x1.5 l' }
    ]
  },
  {
    titolo: "Colazione & Dispensa Rapida",
    articoli: [
      { id: '1', prodotto: 'Latte parzialmente scremato', brand_preferito: 'Zymil', confezioni: 4, formato: '1 l' },
      { id: '2', prodotto: 'Cereali integrali', brand_preferito: 'Kellogg s', confezioni: 1, formato: '500 g' },
      { id: '3', prodotto: 'Yogurt greco bianco', brand_preferito: 'Fage', confezioni: 4, formato: '150 g' },
      { id: '4', prodotto: 'Uova biologiche', brand_preferito: null, confezioni: 1, formato: '6 pz' },
      { id: '5', prodotto: 'Pane in cassetta integrale', brand_preferito: 'Mulino Bianco', confezioni: 1, formato: '400 g' }
    ]
  },
  {
    titolo: "Detersivi, casa e bricolage",
    articoli: [
      { id: '1', prodotto: 'Detersivo lavatrice liquido', brand_preferito: null, confezioni: 1, formato: '40 lavaggi' },
      { id: '2', prodotto: 'Detersivo piatti', brand_preferito: null, confezioni: 1, formato: '1 l' },
      { id: '3', prodotto: 'Ammorbidente', brand_preferito: null, confezioni: 1, formato: '2 l' },
      { id: '4', prodotto: 'Sgrassatore', brand_preferito: null, confezioni: 1, formato: '750 ml' },
      { id: '5', prodotto: 'Carta da cucina', brand_preferito: null, confezioni: 1, formato: '4 rotoli' },
      { id: '6', prodotto: 'Shampoo', brand_preferito: null, confezioni: 1, formato: '250 ml' },
      { id: '7', prodotto: 'Pile stilo AA', brand_preferito: null, confezioni: 1, formato: '4 pz' },
      { id: '8', prodotto: 'Lampadina LED', brand_preferito: null, confezioni: 1, formato: '1 pz' }
    ]
  }
];
// id diversi per prodotti diversi: i prezzi scritti a mano sono legati all'id
SAMPLE_LISTS.forEach(l => l.articoli.forEach(a => { a.id = `es-${a.prodotto}`; }));

// lista, titolo e spunte restano sul telefono anche chiudendo l'app
function leggiSalvato<T>(chiave: string, valido: (v: any) => boolean, altrimenti: T): T {
  try {
    const v = JSON.parse(localStorage.getItem(chiave) || 'null');
    return v !== null && valido(v) ? v : altrimenti;
  } catch { return altrimenti; }
}
function salvaSulTelefono(chiave: string, valore: unknown) {
  try { localStorage.setItem(chiave, JSON.stringify(valore)); } catch { /* spazio pieno o bloccato */ }
}

// sono Mr. Wolf: risolvo problemi
function getPriceStatus(timestamp: number) {
  const now = Date.now();
  const diffDays = (now - timestamp) / (1000 * 60 * 60 * 24);
  if (diffDays > 7) return { label: 'da aggiornare', expired: true };
  const dateObj = new Date(timestamp);
  const isToday = new Date().toDateString() === dateObj.toDateString();
  if (isToday) return { label: 'inserito oggi', expired: false };
  return { label: `inserito il ${dateObj.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' })}`, expired: false };
}

// Pagine ufficiali dei volantini (verificate il 13/12/2026); le altre insegne usano una ricerca
const VOLANTINI_UFFICIALI: Record<string, string> = {
  'MD': 'https://www.mdspa.it/punti-vendita/Lombardia/VA-Varese/954-VENEGONO-INFERIORE/',
  'Penny': 'https://www.penny.it/offerte',
  'Eurospin': 'https://www.eurospin.com/it-it/volantino/',
  'Iper La grande i': 'https://volantini.iper.it/punti-vendita/iper-varese/',
  'Unes / U2': 'https://www.unes.it/it/volantino/186-fagnano-olona',
  'Esselunga': 'https://www.esselunga.it/it-it/promozioni/volantini.esselunga-di-venegono-venegono-inferiore.ven.html',
  'Lidl': 'https://www.lidl.it/c/volantino-lidl/s10018048',
  'Aldi': 'https://www.aldi.it/offerte-settimanali/offerte-di-questa-settimana'
};

function linkVolantino(insegna: string, comune: string): string {
  return VOLANTINI_UFFICIALI[insegna] ||
    `https://www.google.com/search?q=${encodeURIComponent(`volantino ${insegna} ${comune} offerte valide oggi`)}`;
}

/** Data del prezzo e collegamento per controllarlo adesso sul sito del negozio. */
function VerificaPrezzo({ insegna, comune, prodotto, url, quando, tipo }: { insegna: string; comune: string; prodotto: string; url?: string | null; quando?: string | number | null; tipo?: string | null }) {
  const eta = quando ? etaPrezzo(quando) : null;
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-normal">
      {tipo && <span className="text-slate-700">{tipo}</span>}
      {eta && <span className={eta.vecchio ? 'bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded font-bold' : 'text-slate-600'}>{eta.vecchio ? '⚠ da controllare: ' : ''}{eta.testo}</span>}
      <a href={linkVerifica(insegna, prodotto, url, linkVolantino(insegna, comune))} target="_blank" rel="noopener noreferrer"
        onClick={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}
        aria-label={`Verifica ora il prezzo di ${prodotto} da ${insegna}`}
        className="inline-flex items-center gap-1 font-bold text-primario underline py-1.5">
        <ExternalLink className="w-3 h-3" aria-hidden /> Verifica ora
      </a>
    </span>
  );
}

function isOffertaValidaOggi(validoFino: string | null): boolean {
  if (!validoFino) return true;
  const oggi = new Date();
  oggi.setHours(0, 0, 0, 0);
  const fine = new Date(validoFino);
  fine.setHours(0, 0, 0, 0);
  return fine.getTime() >= oggi.getTime();
}

// sono Mr. Wolf: risolvo problemi
function isPrezzoAnomalo(prezzo: number, formato: string | null): boolean {
  if (prezzo <= 0 || prezzo > 500) return true;
  return false;
}

function calcolaSconto(prezzo: number, prezzoPieno: number | null): number {
  if (!prezzoPieno || prezzoPieno <= prezzo) return 0;
  return Math.round((1 - prezzo / prezzoPieno) * 100);
}

// sono Mr. Wolf: risolvo problemi
export default function App() {
  // ---- posizione GPS e negozi vicini (OpenStreetMap, gratuito) ----
  const salvato = useMemo(() => caricaPosizioneNegozi(), []);
  const [posizione, setPosizione] = useState<Posizione>(salvato?.pos || POSIZIONE_PREDEFINITA);
  const [raggioKm, setRaggioKm] = useState<number>(salvato?.raggioKm || 10);
  const [negozi, setNegozi] = useState<Negozio[]>(salvato?.negozi?.length ? salvato.negozi : negoziPredefiniti(POSIZIONE_PREDEFINITA));
  const [statoPosizione, setStatoPosizione] = useState<string>('');
  const [loadingPosizione, setLoadingPosizione] = useState(false);

  // un punto vendita per insegna (il più vicino): i prezzi del catalogo valgono per insegna
  const SUPERMARKETS_LIST = useMemo(() => piuViciniPerInsegna(negozi), [negozi]);

  // negozi entro il raggio intorno a una posizione (OpenStreetMap; se non risponde, elenco della zona)
  // "automatica": ricerca della prima apertura; se non riesce restano i negozi dell'elenco, senza avvisi,
  // e si riprova alla prossima apertura
  const ultimaRicerca = useRef(0);
  const cercaNegozi = async (pos: Posizione, raggio: number, automatica = false) => {
    const questa = ++ultimaRicerca.current;
    setStatoPosizione('Cerco supermercati, iper e negozi casa/persona su OpenStreetMap…');
    try {
      const { negozi: trovati, fonte } = await cercaNegoziVicini(pos, raggio);
      if (questa !== ultimaRicerca.current) return; // nel frattempo è partita un'altra ricerca
      if (trovati.length === 0) throw new Error(`nessun negozio entro ${raggio} km`);
      setNegozi(trovati);
      salvaPosizioneNegozi(pos, trovati, raggio);
      const insegne = new Set(trovati.map(n => n.insegna)).size;
      setStatoPosizione(`Trovati ${trovati.length} punti vendita (${insegne} insegne) entro ${raggio} km` +
        (fonte === 'elenco' ? ' (dall\'elenco settimanale della zona: OpenStreetMap ora non risponde).' : '.'));
    } catch (e: any) {
      if (questa !== ultimaRicerca.current) return;
      if (automatica) { setStatoPosizione(''); return; }
      const predef = negoziPredefiniti(pos, raggio);
      if (predef.length === 0) {
        // lontano dalla zona di riferimento: si tiene l'ultimo elenco valido
        setStatoPosizione(`OpenStreetMap non risponde (${e?.message || 'errore'}) e qui non ci sono negozi dell'elenco della zona. Riprova tra qualche minuto.`);
        return;
      }
      setNegozi(predef);
      salvaPosizioneNegozi(pos, predef, raggio);
      setStatoPosizione(`OpenStreetMap non risponde in questo momento (${e?.message || 'errore'}): uso i ${predef.length} negozi della zona entro ${raggio} km. Riprova più tardi con "Usa GPS".`);
    }
  };

  // prima apertura: si cercano subito tutti i negozi della zona, non solo quelli dell'elenco predefinito
  useEffect(() => {
    if (!salvato?.negozi?.length) cercaNegozi(posizione, raggioKm, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const usaPosizioneGps = async () => {
    ultimaRicerca.current++; // annulla l'eventuale ricerca automatica in corso
    setLoadingPosizione(true);
    setStatoPosizione('Rilevo la posizione…');
    try {
      let pos: Posizione;
      try {
        pos = await leggiGps();
        setStatoPosizione('Posizione trovata, cerco il CAP…');
        const luogo = await nomeLuogo(pos);
        if (luogo) pos = { ...pos, etichetta: luogo };
      } catch (e: any) {
        const negato = /negato/i.test(e?.message || '');
        setStatoPosizione(negato
          ? `Permesso posizione negato: attiva la posizione per il browser nelle impostazioni del telefono. Intanto uso ${posizione.etichetta}.`
          : `${e?.message || 'GPS non disponibile'}: uso ${posizione.etichetta}.`);
        pos = posizione;
        if (negato) return;
      }
      setPosizione(pos);
      await cercaNegozi(pos, raggioKm);
    } finally {
      setLoadingPosizione(false);
    }
  };

  const cambiaRaggio = async (nuovo: number) => {
    setRaggioKm(nuovo);
    setLoadingPosizione(true);
    try { await cercaNegozi(posizione, nuovo); } finally { setLoadingPosizione(false); }
  };

  const [articoli, setArticoli] = useState<Articolo[]>(() =>
    leggiSalvato<any[]>('spesasmart_lista', v => Array.isArray(v) && v.every(a => a && typeof a === 'object'), SAMPLE_LISTS[0].articoli.slice(0, 4))
      .map(migrateArticolo));
  useEffect(() => { salvaSulTelefono('spesasmart_lista', articoli); }, [articoli]);

  const [nuovoProdotto, setNuovoProdotto] = useState('');
  const [nuovoBrand, setNuovoBrand] = useState('');
  const [nuoveConfezioni, setNewConfezioni] = useState<number>(1);
  const [nuovoFormato, setNewFormato] = useState<string>('');

  const [loadingParse, setLoadingParse] = useState(false);
  const [loadingCompare, setLoadingCompare] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState('');
  const [photoThumbnail, setPhotoThumbnail] = useState<string | null>(null);
  const [reviewingOcr, setReviewingOcr] = useState(false);
  const [listaDettata, setListaDettata] = useState(false); // la schermata di controllo mostra articoli dettati a voce
  const [extractedOcrItems, setExtractedOcrItems] = useState<any[]>([]);
  const [ocrErrorMessage, setOcrErrorMessage] = useState('');
  const [statoLettura, setStatoLettura] = useState('');
  const [lettaDalTelefono, setLettaDalTelefono] = useState(false);
  const [compareErrorMessage, setCompareErrorMessage] = useState('');
  const [confronti, setConfronti] = useState<ConfrontoPrezzo[] | null>(null);
  const [fontiConsultate, setFontiConsultate] = useState<Array<{ title: string; uri: string }>>([]);
  const [insegneNonVerificate, setInsegneNonVerificate] = useState<string[]>([]);
  const [ultimaAggiornamento, setUltimaAggiornamento] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'unico' | 'misto' | 'dettaglio'>('unico');
  const [showFontiSection, setShowFontiSection] = useState(false);

  const [manualPrices, setManualPrices] = useState<Record<string, { prezzo: number; inOfferta: boolean; timestamp: number }>>(() => {
    try {
      const saved = localStorage.getItem('spesasmart_manual_prices_21040');
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      return {};
    }
  });

  // Catalogo prezzi raccolto dai siti (fase 1)
  const [catalogoBase, setCatalogo] = useState<Catalogo | null>(() => catalogoInCache());
  // prezzi letti con l'OCR dai volantini, salvati sul telefono e uniti al catalogo dei siti
  const [prezziOcr, setPrezziOcr] = useState<ProdottoCatalogo[]>(() => caricaPrezziOcr());
  useEffect(() => { salvaPrezziOcr(prezziOcr); }, [prezziOcr]);
  const catalogo = useMemo<Catalogo | null>(() => {
    if (!prezziOcr.length) return catalogoBase;
    const base: Catalogo = catalogoBase || { versione: 1, generatoIl: new Date().toISOString(), insegne: {}, prodotti: [] };
    return { ...base, prodotti: [...base.prodotti, ...prezziOcr] };
  }, [catalogoBase, prezziOcr]);
  const prodottiAutomaticiPerInsegna = useMemo(() => {
    const m: Record<string, number> = {};
    for (const p of catalogoBase?.prodotti || []) m[p.insegna] = (m[p.insegna] || 0) + 1;
    return m;
  }, [catalogoBase]);
  const [catalogoOrigine, setCatalogoOrigine] = useState<string>(() => (catalogoBase ? 'copia salvata' : ''));
  const [catalogoErrore, setCatalogoErrore] = useState<string>('');
  // abbinare un articolo al catalogo costa: il risultato si ricorda finché i prezzi non cambiano
  const abbina = useMemo(() => {
    const insegne = SUPERMARKETS_LIST.map(s => s.insegna);
    const noti = new Map<string, ReturnType<typeof abbinaInsegne>>();
    return (art: Articolo, insegna: string) => {
      const chiave = JSON.stringify([art.prodotto, art.brand_preferito, art.formato]);
      if (!noti.has(chiave)) noti.set(chiave, abbinaInsegne(art, insegne, catalogo));
      return noti.get(chiave)!.get(insegna) ?? null;
    };
  }, [catalogo, SUPERMARKETS_LIST]);
  const [loadingCatalogo, setLoadingCatalogo] = useState(false);
  const [mostraImpostazioniCatalogo, setMostraImpostazioniCatalogo] = useState(false);
  const [urlCatalogo, setUrlCatalogo] = useState<string>(() => urlCatalogoSalvato());
  const [offertaSearch, setOffertaSearch] = useState('');
  const [offertaFilterInsegna, setOffertaFilterInsegna] = useState('Tutte');

  // Il catalogo pubblicato dal raccoglitore (GitHub Actions: giro completo ogni notte,
  // giri rapidi dei volantini durante il giorno) si scarica da solo: nessun pulsante.
  // I prezzi NON si raccolgono dal telefono: si scarica l'ultima raccolta disponibile.
  // Aggiornamento automatico: all'apertura, quando si torna nell'app (se l'ultimo controllo ha più di
  // 10 minuti) e ogni 30 minuti mentre l'app resta aperta. Scarica solo il catalogo già raccolto.
  const ultimoControlloCatalogo = useRef(0);
  useEffect(() => {
    let attivo = true;
    const controlla = async () => {
      ultimoControlloCatalogo.current = Date.now();
      setLoadingCatalogo(true);
      const r = await caricaCatalogo().finally(() => { if (attivo) setLoadingCatalogo(false); });
      if (!attivo) return;
      if (r.catalogo) setCatalogo(prec => (prec && prec.generatoIl === r.catalogo!.generatoIl ? prec : r.catalogo));
      if (r.origine) setCatalogoOrigine(r.origine);
      setCatalogoErrore(r.origine === 'copia salvata'
        ? 'Senza connessione: uso i prezzi salvati sul telefono. Si aggiornano da soli appena torna la rete.'
        : r.catalogo ? '' : (r.errore || 'Impossibile scaricare i prezzi: riprovo da solo.'));
    };
    controlla();
    const ogni30 = window.setInterval(() => { if (document.visibilityState === 'visible') controlla(); }, 30 * 60 * 1000);
    const alRitorno = () => {
      if (document.visibilityState === 'visible' && Date.now() - ultimoControlloCatalogo.current > 10 * 60 * 1000) controlla();
    };
    document.addEventListener('visibilitychange', alRitorno);
    window.addEventListener('online', alRitorno);
    return () => {
      attivo = false;
      window.clearInterval(ogni30);
      document.removeEventListener('visibilitychange', alRitorno);
      window.removeEventListener('online', alRitorno);
    };
  }, []);

  // ricalcola il confronto quando arrivano nuovi prezzi (catalogo o inserimento manuale)
  useEffect(() => {
    if (confronti && articoli.length > 0) avviaConfronto();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalogo, manualPrices, SUPERMARKETS_LIST]);

  const copiaPerRaccoglitore = async () => {
    const testo = listaPerRaccoglitore(articoli);
    try {
      await navigator.clipboard.writeText(testo);
      alert('Lista copiata. Incollala nel file raccoglitore/prodotti.txt su GitHub.');
    } catch {
      prompt('Copia questo testo in raccoglitore/prodotti.txt:', testo.replace(/\n/g, ' | '));
    }
  };

  const [openAccordions, setOpenAccordions] = useState<Record<string, boolean>>({
    ...(SUPERMARKETS_LIST[0] ? { [SUPERMARKETS_LIST[0].insegna]: true } : {})
  });

  // Checklist state for mixed cart
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>(() =>
    leggiSalvato('spesasmart_spunte', v => typeof v === 'object', {}));
  useEffect(() => { salvaSulTelefono('spesasmart_spunte', checkedItems); }, [checkedItems]);

  // History & saved lists
  const [storico, setStorico] = useState<StoricoItem[]>([]);
  // Tema: "chiaro" (modalità negozio) o "scuro" (modalità notte), ricordato sul telefono
  const [tema, setTema] = useState<'chiaro' | 'scuro'>(() => {
    try { return localStorage.getItem('spesasmart-tema') === 'scuro' ? 'scuro' : 'chiaro'; } catch { return 'chiaro'; }
  });
  useEffect(() => {
    if (tema === 'scuro') document.documentElement.setAttribute('data-theme', 'dark');
    else document.documentElement.removeAttribute('data-theme');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', tema === 'scuro' ? '#111A2E' : '#0A365C');
    try { localStorage.setItem('spesasmart-tema', tema); } catch { /* niente memoria: va bene lo stesso */ }
  }, [tema]);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [listTitle, setListTitle] = useState<string>(() => leggiSalvato('spesasmart_titolo', v => typeof v === 'string', 'La mia spesa'));
  useEffect(() => { salvaSulTelefono('spesasmart_titolo', listTitle); }, [listTitle]);
  const [filterInsegna, setFilterInsegna] = useState('Tutti');
  const [filterSearch, setFilterSearch] = useState('');

  useEffect(() => {
    try {
      const saved = localStorage.getItem('spesasmart_storico_21040');
      if (saved) {
        setStorico(JSON.parse(saved));
      }
      localStorage.removeItem('spesasmart_ultimi_confronti');
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => {
    if (confronti && confronti.length > 0) {
      const articoliSig = articoli.map(a => a.id).sort().join(',');
      localStorage.setItem('spesasmart_ultimi_confronti', JSON.stringify({
        articoliSig,
        confronti,
        fontiConsultate,
        insegneNonVerificate
      }));
    }
  }, [confronti, articoli, fontiConsultate, insegneNonVerificate]);

  const salvaInStorico = () => {
    if (articoli.length === 0) return;
    const newItem: StoricoItem = {
      id: Date.now().toString(),
      data: new Date().toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
      titolo: listTitle,
      articoli: [...articoli],
      migliorInsegna: classificaUnico[0]?.trovati ? classificaUnico[0].insegna : undefined,
      totaleStimato: classificaUnico[0]?.trovati ? classificaUnico[0].totale : undefined
    };
    const updated = [newItem, ...storico.slice(0, 9)];
    setStorico(updated);
    localStorage.setItem('spesasmart_storico_21040', JSON.stringify(updated));
    alert('Lista salvata con successo nello storico!');
  };

  const caricaDaStorico = (item: StoricoItem) => {
    if (articoli.length && !confirm(`Sostituire la lista attuale con "${item.titolo}"?`)) return;
    setArticoli(item.articoli.map(migrateArticolo));
    setCheckedItems({});
    setListTitle(item.titolo);
    setShowHistoryModal(false);
    setConfronti(null);
    localStorage.removeItem('spesasmart_ultimi_confronti');
    setFontiConsultate([]);
    setInsegneNonVerificate([]);
    setUltimaAggiornamento('');
  };

  const prodottoInputRef = useRef<HTMLInputElement>(null);

  // ---- errori di chi scrive: messaggio chiaro e, sotto, una battuta romagnola ----
  const [modoBattute, setModoBattute] = useState<ModoBattute>(() => modoSalvato());
  const [avviso, setAvviso] = useState<{ tipo: TipoErrore; messaggio: string; battuta: string } | null>(null);
  const avvisoRef = useRef<HTMLDivElement>(null);
  useEffect(() => { avvisoRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [avviso]);
  const segnala = (tipo: TipoErrore, messaggio: string) => {
    const battuta = modoBattute === 'spente' ? '' : scegliBattuta(tipo);
    setAvviso({ tipo, messaggio, battuta });
    if (battuta) pronuncia(battuta, modoBattute);
  };
  const cambiaModoBattute = () => {
    const m = modoSuccessivo(modoBattute);
    setModoBattute(m);
    salvaModo(m);
    if (m !== 'audio') zittisci();
    if (m === 'spente') setAvviso(a => a && { ...a, battuta: '' });
  };

  // resta finché non si chiude o si aggiunge un articolo corretto
  const riquadroAvviso = avviso && (
    <div ref={avvisoRef} className="scroll-mt-24 scroll-mb-4 bg-white border-2 border-red-600 rounded-2xl p-3 flex items-start gap-3">
      <AlertCircle className="w-5 h-5 mt-0.5 shrink-0 text-red-600" aria-hidden />
      <div className="flex-1 min-w-0 break-words">
        <p role="alert" className="text-sm font-bold text-red-800">{avviso.messaggio}</p>
        {avviso.battuta && <p className="text-xs text-slate-700 italic mt-1">{avviso.battuta}</p>}
      </div>
      <button type="button" onClick={() => { setAvviso(null); zittisci(); }} aria-label="Chiudi l'avviso"
        className="w-11 h-11 -m-1 shrink-0 flex items-center justify-center text-slate-600 rounded-xl hover:bg-slate-100">
        <X className="w-5 h-5" aria-hidden />
      </button>
    </div>
  );

  /** Segnala quantità sospette, prodotti mai visti o già in lista: l'articolo si aggiunge lo stesso. */
  const controllaAggiunti = (nuovi: Articolo[]) => {
    const uguale = (a: Articolo, b: Articolo) =>
      [a.prodotto, a.brand_preferito, a.formato].map(x => (x || '').toLowerCase().trim()).join('|') ===
      [b.prodotto, b.brand_preferito, b.formato].map(x => (x || '').toLowerCase().trim()).join('|');
    const troppi = nuovi.map(a => controllaConfezioni(a.confezioni)).find(Boolean);
    // senza catalogo (rete assente) non si può dire che un prodotto non esiste
    const ignoto = !indiceSuggerimenti.length ? undefined : nuovi.find(a =>
      !a.prodotto.split(/\s+/).some(p => p.length > 2 && cercaSuggerimenti(p, storicoProdotti, indiceSuggerimenti, 1).length));
    const doppio = nuovi.find(a => articoli.some(b => uguale(a, b)));
    if (troppi) segnala('troppo', troppi.messaggio);
    else if (ignoto) segnala('sconosciuto', `«${ignoto.prodotto}» non è tra i prodotti che conosco: controlla che sia scritto bene.`);
    else if (doppio) segnala('doppio', `«${doppio.prodotto}» era già in lista: ora c'è due volte.`);
    else setAvviso(null);
  };

  // ---- autocompletamento dell'inserimento manuale ----
  const [storicoProdotti, setStoricoProdotti] = useState<Suggerimento[]>(() => caricaStorico());
  const indiceSuggerimenti = useMemo(() => indiceCatalogo(catalogo), [catalogo]);
  const elencoMarche = useMemo(() => marcheNote(catalogo), [catalogo, storicoProdotti]);
  const [suggerimentiAperti, setSuggerimentiAperti] = useState(false);
  const [suggerimentoAttivo, setSuggerimentoAttivo] = useState(-1);
  // si suggerisce sull'ultimo pezzo scritto ("latte, pas" → "pas")
  const pezzoInScrittura = nuovoProdotto.split(/[,;]/).pop() || '';
  const suggerimenti = useMemo(
    () => cercaSuggerimenti(pezzoInScrittura, storicoProdotti, indiceSuggerimenti),
    [pezzoInScrittura, storicoProdotti, indiceSuggerimenti]
  );
  const mostraSuggerimenti = suggerimentiAperti && suggerimenti.length > 0;

  const scegliSuggerimento = (s: Suggerimento) => {
    const pezzi = nuovoProdotto.split(/([,;])/);
    const unico = pezzi.length === 1;
    if (unico) {
      // un solo prodotto: toccare il suggerimento lo mette subito in lista (con marca e formato)
      aggiungiSingolo(s.testo, nuovoBrand.trim() || s.marca || null, nuovoFormato.trim() || s.formato || null);
      return;
    }
    // più prodotti separati da virgola: il suggerimento completa l'ultimo, poi si preme +
    pezzi[pezzi.length - 1] = ' ' + s.testo;
    setNuovoProdotto(pezzi.join(''));
    setSuggerimentiAperti(false);
    setSuggerimentoAttivo(-1);
    prodottoInputRef.current?.focus();
  };

  const tastiProdotto = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!mostraSuggerimenti) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSuggerimentoAttivo(i => (i + 1) % suggerimenti.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSuggerimentoAttivo(i => (i <= 0 ? suggerimenti.length - 1 : i - 1));
    } else if (e.key === 'Enter' && suggerimentoAttivo >= 0) {
      e.preventDefault();
      scegliSuggerimento(suggerimenti[suggerimentoAttivo]);
    } else if (e.key === 'Escape') {
      setSuggerimentiAperti(false);
      setSuggerimentoAttivo(-1);
    }
  };

  // ---- lista comune (più telefoni, stesso codice) ----
  const [codiceLista, setCodiceLista] = useState<string>(() => Condivisa.codiceDaIndirizzo() || Condivisa.codiceSalvato());
  const [statoLista, setStatoLista] = useState<string>('');
  const baseLista = useRef<Condivisa.DatiLista | null>(null);   // ultima versione uguale su tutti i telefoni
  const versioneLista = useRef<number | null>(null);
  const inSalvataggio = useRef(false);
  const datiLocali: Condivisa.DatiLista = { titolo: listTitle, articoli };
  const datiLocaliRef = useRef(datiLocali);
  datiLocaliRef.current = datiLocali;

  const applicaRemota = (r: Condivisa.Remota) => {
    baseLista.current = r.dati;
    versioneLista.current = r.versione;
    if (!Condivisa.datiUguali(r.dati, datiLocaliRef.current)) {
      setArticoli(r.dati.articoli.map(migrateArticolo));
      setListTitle(r.dati.titolo);
      setConfronti(null);
    }
  };

  const sincronizza = async () => {
    if (!codiceLista || inSalvataggio.current) return;
    inSalvataggio.current = true;
    try {
      const locale = datiLocaliRef.current;
      if (baseLista.current && Condivisa.datiUguali(locale, baseLista.current)) {
        // niente da inviare: controlla se l'altro telefono ha cambiato qualcosa
        const r = await Condivisa.leggi(codiceLista);
        if (r && r.versione !== versioneLista.current) applicaRemota(r);
      } else {
        // se la prima lettura è fallita (senza rete) si rilegge prima di scrivere
        if (versioneLista.current === null) {
          const r = await Condivisa.leggi(codiceLista);
          if (r) { applicaRemota(r); return; }
        }
        let esito = await Condivisa.salva(codiceLista, locale, versioneLista.current);
        if (!esito.ok) {
          // modificata anche sull'altro telefono: si uniscono le due versioni e si riprova
          const remota = esito.remota;
          const unita: Condivisa.DatiLista = {
            titolo: locale.titolo !== (baseLista.current?.titolo ?? locale.titolo) ? locale.titolo : remota.dati.titolo,
            articoli: Condivisa.unisci(baseLista.current?.articoli || [], locale.articoli, remota.dati.articoli)
          };
          esito = await Condivisa.salva(codiceLista, unita, remota.versione);
          if (esito.ok) applicaRemota({ dati: unita, versione: esito.versione });
          else applicaRemota(esito.remota);
        } else {
          baseLista.current = locale;
          versioneLista.current = esito.versione;
        }
      }
      setStatoLista(`Lista comune aggiornata alle ${new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}`);
    } catch (e: any) {
      setStatoLista(`${e?.message || 'Lista comune non raggiungibile'}: riprovo tra poco.`);
    } finally {
      inSalvataggio.current = false;
    }
  };

  // all'avvio o quando si entra in una lista: prima si legge la versione comune
  useEffect(() => {
    if (!codiceLista) return;
    Condivisa.salvaCodice(codiceLista);
    let annullato = false;
    (async () => {
      try {
        const r = await Condivisa.leggi(codiceLista);
        if (annullato) return;
        if (r) {
          // si adotta la lista comune; le modifiche successive partono da qui
          applicaRemota(r);
          setStatoLista('Lista comune caricata.');
        } else {
          // lista nuova: si pubblica quella di questo telefono
          baseLista.current = null;
          versioneLista.current = null;
          await sincronizza();
        }
      } catch (e: any) {
        setStatoLista(`${e?.message || 'Lista comune non raggiungibile'}`);
      }
    })();
    const ogni = window.setInterval(() => { if (document.visibilityState === 'visible') sincronizza(); }, 10000);
    const alRitorno = () => { if (document.visibilityState === 'visible') sincronizza(); };
    document.addEventListener('visibilitychange', alRitorno);
    return () => { annullato = true; clearInterval(ogni); document.removeEventListener('visibilitychange', alRitorno); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codiceLista]);

  // modifiche fatte qui: si inviano dopo un attimo
  useEffect(() => {
    // prima della lettura iniziale non si invia nulla (si sovrascriverebbe la lista comune)
    if (!codiceLista || versioneLista.current === null) return;
    if (baseLista.current && Condivisa.datiUguali(datiLocali, baseLista.current)) return;
    const t = window.setTimeout(sincronizza, 800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [articoli, listTitle, codiceLista]);

  const creaListaComune = () => {
    baseLista.current = null;
    versioneLista.current = null;
    setStatoLista('Creo la lista comune…');
    setCodiceLista(Condivisa.nuovoCodice());
  };

  const condividiLista = async () => {
    const link = Condivisa.linkCondivisione(codiceLista);
    const testo = 'Apri la nostra lista della spesa comune su Ersilia Smart:';
    try {
      if (navigator.share) { await navigator.share({ title: 'Ersilia Smart', text: testo, url: link }); return; }
    } catch { /* annullato */ }
    window.open(`https://wa.me/?text=${encodeURIComponent(`${testo} ${link}`)}`, '_blank', 'noopener');
  };

  const esciListaComune = () => {
    if (!confirm('Smettere di usare la lista comune su questo telefono? La lista resta qui, ma non si aggiornerà più con l\'altro telefono.')) return;
    Condivisa.salvaCodice('');
    setCodiceLista('');
    setStatoLista('');
    baseLista.current = null;
    versioneLista.current = null;
  };

  const caricaListaRapida = (sl: (typeof SAMPLE_LISTS)[number]) => {
    if (articoli.length && !confirm(`Sostituire la lista attuale con "${sl.titolo}"?`)) return;
    setArticoli(sl.articoli.map(a => ({ ...a })) as Articolo[]);
    setCheckedItems({});
    setListTitle(sl.titolo);
    setConfronti(null);
    setFontiConsultate([]);
    setInsegneNonVerificate([]);
    setUltimaAggiornamento('');
  };

  // Aggiunge un prodotto e prepara il campo per il successivo
  const aggiungiSingolo = (prodotto: string, marca: string | null, formato: string | null) => {
    const quante = controllaConfezioni(nuoveConfezioni);
    if (quante?.blocca) { segnala('quantita', quante.messaggio); return; }
    const item: Articolo = {
      id: Date.now().toString() + Math.random().toString(36).slice(2, 6),
      prodotto,
      brand_preferito: marca,
      confezioni: Math.max(1, parseInt(String(nuoveConfezioni), 10) || 1),
      formato
    };
    setArticoli(prev => [...prev, item]);
    controllaAggiunti([item]);
    ricordaProdotto(prodotto, marca, formato);
    setStoricoProdotti(caricaStorico());
    setSuggerimentiAperti(false);
    setSuggerimentoAttivo(-1);
    setNuovoProdotto('');
    setNuovoBrand('');
    setNewConfezioni(1);
    setNewFormato('');
    setConfronti(null);
    localStorage.removeItem('spesasmart_ultimi_confronti');
    prodottoInputRef.current?.focus();
  };

  // Add manual article
  const aggiungiArticolo = (e: React.FormEvent) => {
    e.preventDefault();
    const text = nuovoProdotto.trim();
    if (!text) { segnala('vuota', 'Scrivi il nome di un prodotto prima di premere +.'); return; }
    if (!/\p{L}/u.test(text)) { segnala('sconosciuto', `«${text}» non è un prodotto: scrivi il nome, per esempio «latte».`); return; }
    const quante = controllaConfezioni(nuoveConfezioni);
    if (quante?.blocca) { segnala('quantita', quante.messaggio); return; }

    const parts = text.split(/(?:;\s*|\n+|\s+-\s+|,\s+|\.\s+(?!\d)|(?<!\d),)/).map(p => p.trim()).filter(Boolean);
    const uniqueParts = Array.from(new Set(parts.map(p => p.toLowerCase()))).map(low => parts.find(p => p.toLowerCase() === low)!);

    if (uniqueParts.length > 1) {
      const newItems: Articolo[] = uniqueParts.map(prod => ({
        id: Date.now() + Math.random().toString(),
        prodotto: prod,
        brand_preferito: null,
        confezioni: 1,
        formato: null
      }));
      setArticoli([...articoli, ...newItems]);
      alert(`Ho separato ${newItems.length} prodotti: ${uniqueParts.join(', ')}`);
      controllaAggiunti(newItems);
    } else {
      const item: Articolo = {
        id: Date.now().toString(),
        prodotto: uniqueParts[0] || text,
        brand_preferito: nuovoBrand.trim() ? nuovoBrand.trim() : null,
        confezioni: Math.max(1, parseInt(String(nuoveConfezioni), 10) || 1),
        formato: nuovoFormato.trim() ? nuovoFormato.trim() : null
      };
      setArticoli([...articoli, item]);
      controllaAggiunti([item]);
    }
    if (uniqueParts.length > 1) uniqueParts.forEach(prod => ricordaProdotto(prod, null, null));
    else ricordaProdotto(uniqueParts[0] || text, nuovoBrand.trim() || null, nuovoFormato.trim() || null);
    setStoricoProdotti(caricaStorico());
    setSuggerimentiAperti(false);
    setSuggerimentoAttivo(-1);

    setNuovoProdotto('');
    setNuovoBrand('');
    setNewConfezioni(1);
    setNewFormato('');
    setConfronti(null);
    localStorage.removeItem('spesasmart_ultimi_confronti');
    prodottoInputRef.current?.focus();
  };

  const rimuoviArticolo = (id: string) => {
    setArticoli(articoli.filter(a => a.id !== id));
    setConfronti(null);
    localStorage.removeItem('spesasmart_ultimi_confronti');
  };

  // Handle image selection & OCR with canvas resize
  const handleImageSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // così si può riscegliere la stessa foto
    if (!file) return;

    const previewUrl = URL.createObjectURL(file);
    setPhotoThumbnail(previewUrl);
    setLoadingParse(true);
    setStatoLettura('');
    setOcrErrorMessage('');

    try {
      // La foto resta sul telefono: la legge solo il lettore interno.
      const letti: any[] = await leggiLavagna(file, [...COMUNI, ...storicoProdotti.map(s => s.testo)], setStatoLettura);
      if (!letti.length) {
        throw new Error('Non riesco a leggere la lista: prova più da vicino e senza riflessi, oppure detta la lista o scrivi gli articoli a mano.');
      }

      setExtractedOcrItems(letti.map((a: any, idx: number) => ({
        id: `${Date.now()}-${idx}`,
        prodotto: a.prodotto || '',
        brand_preferito: a.brand_preferito || null,
        confezioni: a.confezioni || 1,
        formato: a.formato || null,
        sicurezza: a.sicurezza || 'alta'
      })));
      setLettaDalTelefono(true);
      setListaDettata(false);
      setReviewingOcr(true);
    } catch (err: any) {
      console.error(err);
      // tesseract.js rifiuta con una semplice stringa, non con un Error
      const motivo = typeof err === 'string' ? err : err?.message;
      setOcrErrorMessage(!motivo ? 'Lettura non riuscita: riprova con un\'altra foto.'
        : /fetch|network|importScripts|load/i.test(motivo) ? `Lettore non scaricato: controlla la connessione e riprova. (${motivo})`
        : motivo);
    } finally {
      setLoadingParse(false);
    }
  };

  // Lista dettata: stessa schermata di controllo della foto, ma gli articoli si aggiungono a quelli già in lista
  const riceviDettatura = (frasi: string[]): boolean => {
    const letti = articoliDaDettatura(frasi, [...COMUNI, ...storicoProdotti.map(s => s.testo)], elencoMarche, indiceSuggerimenti.map(s => s.testo));
    if (!letti.length) return false;
    setExtractedOcrItems(letti.map((a, idx) => ({ id: `${Date.now()}-${idx}`, ...a })));
    setOcrErrorMessage('');
    setLettaDalTelefono(false);
    setListaDettata(true);
    setReviewingOcr(true);
    return true;
  };

  const confermaDettatura = () => {
    const nuovi: Articolo[] = extractedOcrItems.filter(i => i.prodotto.trim()).map(i => ({
      id: i.id,
      prodotto: i.prodotto.trim(),
      brand_preferito: i.brand_preferito?.trim() || null,
      confezioni: i.confezioni,
      formato: i.formato?.trim() || null
    }));
    setReviewingOcr(false);
    if (!nuovi.length) return;
    setArticoli(prev => [...prev, ...nuovi]);
    controllaAggiunti(nuovi);
    nuovi.forEach(a => ricordaProdotto(a.prodotto, a.brand_preferito ?? null, a.formato ?? null));
    setStoricoProdotti(caricaStorico());
    setConfronti(null);
    localStorage.removeItem('spesasmart_ultimi_confronti');
  };

  const confermaListaOcr = () => {
    const nuovaLista = extractedOcrItems.map(item => ({
      id: item.id,
      prodotto: item.prodotto,
      brand_preferito: item.brand_preferito,
      confezioni: item.confezioni,
      formato: item.formato
    }));
    setArticoli(nuovaLista);
    setCheckedItems({});
    setReviewingOcr(false);
    setConfronti(null);
    localStorage.removeItem('spesasmart_ultimi_confronti');
    avviaConfronto(false, nuovaLista, true);
  };

  const aggiornaOfferte = () => {
    setConfronti(null);
    setCompareErrorMessage('');
    localStorage.removeItem('spesasmart_ultimi_confronti');
    avviaConfronto(true, undefined, true);
  };

  const offerteRilevateCount = useMemo(() => {
    if (!confronti) return 0;
    return confronti.filter(c => c.disponibile !== false && c.tipo_prezzo === 'rilevato' && (c.prezzo_standard > 0 || c.prezzo_offerta != null)).length;
  }, [confronti]);

  const totalPrezziInseriti = useMemo(() => {
    return Object.values(manualPrices).filter((v: any) => v && v.prezzo > 0).length;
  }, [manualPrices]);

  // Run price comparison using local manual prices (PUNTO 12)
  // dopo il confronto si scende da soli al risultato; se il pulsante "Confronta" non si vede,
  // ne compare una copia fissa in basso
  const risultatiRef = useRef<HTMLDivElement>(null);
  const pulsanteConfrontaRef = useRef<HTMLButtonElement>(null);
  const [scorriAiRisultati, setScorriAiRisultati] = useState(false);
  const [pulsanteConfrontaVisibile, setPulsanteConfrontaVisibile] = useState(true);
  useEffect(() => {
    if (!scorriAiRisultati || !confronti) return;
    setScorriAiRisultati(false);
    requestAnimationFrame(() => risultatiRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }, [scorriAiRisultati, confronti]);
  useEffect(() => {
    const el = pulsanteConfrontaRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const oss = new IntersectionObserver(([v]) => setPulsanteConfrontaVisibile(v.isIntersecting), { threshold: 0.5 });
    oss.observe(el);
    return () => oss.disconnect();
  }, []);

  const avviaConfronto = (_forceRefresh = false, listaDaUsare?: Articolo[], mostra = false) => {
    const targetArticoli = listaDaUsare || articoli;
    if (!targetArticoli || targetArticoli.length === 0) {
      segnala('vuota', 'Aggiungi almeno un articolo alla lista della spesa.');
      return;
    }
    setLoadingCompare(true);
    setCompareErrorMessage('');

    setTimeout(() => {
      const newConfronti: ConfrontoPrezzo[] = [];
      SUPERMARKETS_LIST.forEach(store => {
        targetArticoli.forEach(art => {
          const key = `${store.insegna}___${art.id}`;
          const entry = manualPrices[key];
          const dalSito = abbina(art, store.insegna);
          const rilevatoSito = dalSito ? new Date(dalSito.prodotto.rilevatoIl).getTime() : 0;
          // il prezzo manuale prevale se è più recente di quello raccolto dal sito
          if (dalSito && (!entry || entry.timestamp < rilevatoSito)) {
            const p = dalSito.prodotto;
            newConfronti.push({
              articolo_id: art.id,
              prodotto_richiesto: art.prodotto,
              insegna: store.insegna,
              comune: store.comune,
              indirizzo: store.indirizzo,
              verificato: store.verificato,
              distanza_km: store.distanza,
              disponibile: true,
              prodotto_rilevato: `${p.nome}${dalSito.marcaDiversa ? ' (marca diversa)' : ''}${dalSito.riproporzionato ? ` (prezzo riportato a ${dalSito.quantita || art.formato})` : ''}`,
              prezzo_confezione: p.prezzo,
              nota_confezione: `${p.nome}${p.formato && !p.nome.includes(p.formato) ? `, ${p.formato}` : ''}` + (dalSito.riproporzionato
                ? ` · confezione € ${p.prezzo.toFixed(2)}, confronto su ${dalSito.quantita || art.formato}`
                : dalSito.quantitaIncerta ? ' · quantità non confrontabile: controlla la confezione' : ''),
              prezzo_offerta: p.inOfferta ? dalSito.prezzoConfezione : null,
              prezzo_standard: p.inOfferta && dalSito.prezzoPienoConfezione ? dalSito.prezzoPienoConfezione : dalSito.prezzoConfezione,
              prezzo_unitario_euro: p.prezzoUnitario || 0,
              unita_misura_unitario: p.unitaPrezzoUnitario || undefined,
              tipo_prezzo: 'rilevato',
              url_fonte: p.url,
              data_offerta: tipoPrezzo(p),
              rilevato_il: p.rilevatoIl,
              fonte: `Sito ${store.insegna}`
            });
          } else if (entry) {
            const status = getPriceStatus(entry.timestamp);
            newConfronti.push({
              articolo_id: art.id,
              prodotto_richiesto: art.prodotto,
              insegna: store.insegna,
              comune: store.comune,
              indirizzo: store.indirizzo,
              verificato: store.verificato,
              distanza_km: store.distanza,
              disponibile: true,
              prodotto_rilevato: art.prodotto,
              prezzo_offerta: entry.inOfferta ? entry.prezzo : null,
              prezzo_standard: entry.prezzo,
              prezzo_unitario_euro: 0,
              tipo_prezzo: 'rilevato',
              url_fonte: null,
              data_offerta: status.label,
              fonte: 'Inserimento manuale'
            });
          } else {
            newConfronti.push({
              articolo_id: art.id,
              prodotto_richiesto: art.prodotto,
              insegna: store.insegna,
              comune: store.comune,
              indirizzo: store.indirizzo,
              verificato: store.verificato,
              distanza_km: store.distanza,
              disponibile: false,
              prodotto_rilevato: art.prodotto,
              prezzo_offerta: null,
              prezzo_standard: 0,
              prezzo_unitario_euro: 0,
              tipo_prezzo: 'stimato',
              url_fonte: null,
              data_offerta: null,
              fonte: 'Non inserito'
            });
          }
        });
      });
      setConfronti(newConfronti);
      setUltimaAggiornamento(new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }));
      setLoadingCompare(false);
      if (mostra) {
        setActiveTab('misto');
        setScorriAiRisultati(true);
      }
    }, 200);
  };

  // prezzo per confezione di ogni articolo in ogni insegna (offerta se c'è): la stessa tabella
  // serve sia alla classifica del negozio unico sia al giro in 2 o 3 negozi
  const tabellaPrezzi = useMemo(() => {
    const prezzi: TabellaPrezzi = {};
    (confronti || []).forEach(c => {
      if (!c.articolo_id || c.disponibile === false || !(c.prezzo_standard > 0)) return;
      const p = c.prezzo_offerta != null ? c.prezzo_offerta : c.prezzo_standard;
      (prezzi[c.articolo_id] ||= {})[c.insegna] = p;
    });
    return prezzi;
  }, [confronti]);

  // Compute Classifica Unico Supermercato
  const classificaUnico = useMemo(() => {
    if (!confronti) return [];

    const mapInsegna: Record<string, {
      insegna: string;
      comune: string;
      indirizzo: string;
      verificato: boolean;
      distanza: number;
      totale: number;
      risparmioOfferte: number;
      trovati: number;
      prezziRilevati: number;
      dettagliArticoli: any[];
    }> = {};

    const uniqueInsegne = Array.from(new Set(confronti.map(c => c.insegna)));

    uniqueInsegne.forEach(ins => {
      let countTrovati = 0;
      let countRilevati = 0;
      let totaleInsegna = 0;
      let risparmioInsegna = 0;
      const dettagli: any[] = [];

      articoli.forEach(art => {
        const match = confronti.find(c =>
          c.insegna.toLowerCase().trim() === ins.toLowerCase().trim() && c.articolo_id === art.id
        );

        if (match && match.disponibile !== false && match.prezzo_standard > 0) {
          countTrovati += 1;
          if (match.tipo_prezzo === 'rilevato') {
            countRilevati += 1;
          }
          const prezzoEffettivo = (match.prezzo_offerta !== null && match.prezzo_offerta !== undefined) 
            ? match.prezzo_offerta 
            : match.prezzo_standard;
          
          const costoArticolo = prezzoEffettivo * art.confezioni;
          const risparmioArticolo = (match.prezzo_offerta !== null && match.prezzo_offerta !== undefined)
            ? (match.prezzo_standard - match.prezzo_offerta) * art.confezioni
            : 0;

          totaleInsegna += costoArticolo;
          risparmioInsegna += risparmioArticolo;
          dettagli.push({ ...match, costo: costoArticolo, disponibile: true });
        } else {
          dettagli.push({ ...(match || { prodotto_richiesto: art.prodotto }), costo: 0, disponibile: false });
        }
      });

      if (countTrovati > articoli.length) countTrovati = articoli.length;
      if (countRilevati > countTrovati) countRilevati = countTrovati;

      const sample = confronti.find(c => c.insegna.toLowerCase().trim() === ins.toLowerCase().trim());
      mapInsegna[ins] = {
        insegna: ins,
        comune: sample?.comune || '',
        indirizzo: sample?.indirizzo || '',
        verificato: sample?.verificato !== false,
        distanza: sample?.distanza_km || 0,
        totale: totaleInsegna,
        risparmioOfferte: risparmioInsegna,
        trovati: countTrovati,
        prezziRilevati: countRilevati,
        dettagliArticoli: dettagli
      };
    });

    // i negozi senza prezzi restano in fondo e non possono mai risultare "migliore scelta"
    const tutti = Object.values(mapInsegna);
    const list = [...tutti.filter(item => item.trovati > 0), ...tutti.filter(item => item.trovati === 0)];

    const massimi = prezziMassimi(articoli, tabellaPrezzi);
    const mancante = (insegna: string) => articoli.reduce((s, a) =>
      s + ((tabellaPrezzi[a.id]?.[insegna] ?? 0) > 0 ? 0 : costoMancante(a, massimi)), 0);
    list.sort((a, b) => {
      if (a.trovati === 0 && b.trovati > 0) return 1;
      if (b.trovati === 0 && a.trovati > 0) return -1;
      if (a.trovati !== b.trovati) return b.trovati - a.trovati;

      // stesso criterio del giro: chi non ha un articolo caro non deve sembrare più conveniente;
      // a parità di spesa vince il più vicino
      const diff = (a.totale + mancante(a.insegna)) - (b.totale + mancante(b.insegna));
      return Math.abs(diff) < 0.005 ? a.distanza - b.distanza : diff;
    });

    return list;
  }, [confronti, tabellaPrezzi, articoli]);

  // Giro spesa ottimale: quali negozi, in che ordine, cosa comprare dove (conta solo la spesa)
  const percorso = useMemo(() => {
    if (!confronti || articoli.length === 0) return null;
    // migliore combinazione tra 2 o 3 negozi (il negozio unico resta come riferimento)
    return ottimizzaPercorso(articoli, negozi, tabellaPrezzi, posizione, { maxNegozi: 3, minNegozi: 2 });
  }, [confronti, tabellaPrezzi, articoli, negozi, posizione]);
  const confrontoDi = useMemo(() => new Map((confronti || []).map(c => [`${c.insegna}___${c.articolo_id}`, c])), [confronti]);
  // quanto si paga davvero con le confezioni vendute: può differire dal totale a parità di quantità
  const allaCassa = (tappe: { negozio: Negozio; articoli: { articolo: { id: string; confezioni: number }; prezzoUnitario: number }[] }[]) =>
    tappe.reduce((s, t) => s + t.articoli.reduce((n, x) =>
      n + (confrontoDi.get(`${t.negozio.insegna}___${x.articolo.id}`)?.prezzo_confezione ?? x.prezzoUnitario) * x.articolo.confezioni, 0), 0);
  // giro mostrato nella checklist: il migliore, oppure quello toccato nella tabella
  const [giroScelto, setGiroScelto] = useState<number | null>(null);
  useEffect(() => { setGiroScelto(null); }, [percorso]);

  // Export CSV function
  const esportaCSV = () => {
    if (!confronti) return;
    let csvContent = "\uFEFFArticolo Richiesto;Prodotto Rilevato;Confezioni;Formato;Insegna;Punto Vendita;Distanza (km);Prezzo Offerta (€);Prezzo Standard (€);Prezzo Unitario (€/kg-L);Tipo Prezzo;URL Fonte;Data Offerta\n";

    confronti.forEach(c => {
      const art = articoli.find(a => a.id === c.articolo_id) || { confezioni: 1, formato: '' };
      const off = c.disponibile !== false && c.prezzo_offerta !== null && c.prezzo_offerta !== undefined ? c.prezzo_offerta.toFixed(2).replace('.', ',') : '—';
      const std = c.disponibile !== false && c.prezzo_standard > 0 ? c.prezzo_standard.toFixed(2).replace('.', ',') : '—';
      const unit = c.disponibile !== false && c.prezzo_unitario_euro > 0 ? c.prezzo_unitario_euro.toFixed(2).replace('.', ',') : '—';
      csvContent += `"${c.prodotto_richiesto}";"${c.prodotto_rilevato}";${art.confezioni};"${art.formato || ''}";"${c.insegna}";"${c.comune}";${String(c.distanza_km).replace('.', ',')};${off};${std};${unit};"${c.tipo_prezzo}";"${c.url_fonte || ''}";"${c.data_offerta || ''}"\n`;
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Ersilia_Smart_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-pagina text-slate-900 pb-16 font-sans overflow-x-hidden">
      {/* Filigrana MG su tutte le schermate: logo bianco (invisibile sul bianco) e logo a colori quasi trasparente */}
      <div aria-hidden="true" className="filigrana-mg filigrana-mg-bianca" style={{ backgroundImage: `url(${import.meta.env.BASE_URL}logo-bianco.png)` }} />
      <div aria-hidden="true" className="filigrana-mg filigrana-mg-colore" style={{ backgroundImage: `url(${import.meta.env.BASE_URL}logo-filigrana.png)` }} />
      {/* Top Header */}
      <header className="testata bg-primario text-white sticky top-0 z-30">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <img src={`${import.meta.env.BASE_URL}logo.png`} alt="Logo MG" width={48} height={48} className="w-12 h-12 shrink-0 drop-shadow" />
            <div>
              <h1 className="text-lg font-bold tracking-tight flex items-center gap-1.5">
                Ersilia Smart
              </h1>
              <p className="text-xs text-emerald-100 flex items-center gap-1">
                <MapPin className="w-3 h-3 text-amber-300" /> {posizione.etichetta} · raggio {raggioKm} km
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setTema(tema === 'scuro' ? 'chiaro' : 'scuro')}
              className="p-2 bg-white/15 hover:bg-white/25 rounded-lg text-xs flex items-center gap-1.5 transition text-white font-medium"
              title={tema === 'scuro' ? 'Modalità giorno (chiaro)' : 'Modalità notte (scuro)'}
              aria-label={tema === 'scuro' ? 'Passa alla modalità giorno' : 'Passa alla modalità notte'}
            >
              {tema === 'scuro' ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-amber-300" />}
              <span className="hidden sm:inline">{tema === 'scuro' ? 'Giorno' : 'Notte'}</span>
            </button>
            <button
              onClick={cambiaModoBattute}
              className="p-2 bg-white/15 hover:bg-white/25 rounded-lg text-xs flex items-center gap-1.5 transition text-white font-medium"
              title="Battute romagnole: tocca per cambiare"
              aria-label={`Battute romagnole: ${{ audio: 'audio e testo', testo: 'solo testo', spente: 'spente' }[modoBattute]}. Tocca per cambiare`}
            >
              {modoBattute === 'audio' ? <Volume2 className="w-4 h-4 text-amber-300" /> : modoBattute === 'testo' ? <MessageCircle className="w-4 h-4 text-amber-300" /> : <VolumeX className="w-4 h-4 text-amber-300" />}
              <span className="hidden sm:inline">{{ audio: 'Battute', testo: 'Solo testo', spente: 'Spente' }[modoBattute]}</span>
            </button>
            <button
              onClick={() => setShowHistoryModal(true)}
              className="p-2 bg-white/15 hover:bg-white/25 rounded-lg text-xs flex items-center gap-1.5 transition text-white font-medium"
              title="Storico Liste"
              aria-label={`Storico liste (${storico.length})`}
            >
              <History className="w-4 h-4 text-amber-300" />
              <span className="hidden sm:inline">Storico ({storico.length})</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        
        {/* Posizione e negozi vicini */}
        <div className="bg-white rounded-2xl p-5 border border-emerald-200 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-emerald-800">La tua posizione</span>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Crosshair className="w-5 h-5 text-primario" />
                {posizione.etichetta}
              </h3>
              <p className="text-xs text-slate-600">
                {negozi.length} punti vendita · {SUPERMARKETS_LIST.length} insegne (supermercati, iper, discount, casa e persona)
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select value={raggioKm} disabled={loadingPosizione} onChange={e => cambiaRaggio(Number(e.target.value))} className="text-sm bg-slate-50 border border-slate-200 rounded-xl px-2 py-2.5" title="Raggio di ricerca">
                {[3, 5, 10, 15, 20].map(k => <option key={k} value={k}>{k} km</option>)}
              </select>
              <button onClick={usaPosizioneGps} disabled={loadingPosizione}
                className="bg-primario hover:bg-primario-scuro disabled:opacity-70 text-white font-bold py-2.5 px-4 rounded-xl text-sm flex items-center gap-2">
                <Navigation className={`w-4 h-4 text-amber-300 ${loadingPosizione ? 'animate-pulse' : ''}`} />
                {loadingPosizione ? 'Ricerca…' : 'Usa GPS'}
              </button>
            </div>
          </div>
          {statoPosizione && <p className="text-xs text-slate-600">{statoPosizione}</p>}
        </div>

        <InstallaApp />

        {/* Section 1: List Input & OCR */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-5">
          <div>
            <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
              <Camera className="w-5 h-5 text-primario" />
              La Tua Lista della Spesa
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Fotografa la lavagnetta, carica una foto, detta la lista a voce oppure scrivi i prodotti a mano.
            </p>
          </div>

          {/* Mobile-First Photo Capture Buttons */}
          <div className="space-y-3">
            <label className="cursor-pointer bg-primario hover:bg-primario-scuro text-white font-bold text-sm px-5 py-4 rounded-2xl transition flex items-center justify-center gap-3 w-full min-h-[48px]">
              <Camera className="w-5 h-5 text-amber-300" />
              Fotografa la lavagnetta
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={handleImageSelected}
              />
            </label>
            <label className="cursor-pointer bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs px-4 py-3 rounded-xl transition flex items-center justify-center gap-2 w-full min-h-[44px]">
              <Upload className="w-4 h-4 text-slate-600" />
              Carica foto dalla galleria
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleImageSelected}
              />
            </label>
            <PulsanteDettatura onFrasi={riceviDettatura} onNonCapito={m => segnala('sconosciuto', m)} disabilitato={loadingParse} />
            {ocrErrorMessage && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-2xl text-center space-y-2">
                <p className="text-sm font-bold text-red-800">{ocrErrorMessage}</p>
                <label className="inline-flex bg-red-600 hover:bg-red-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl cursor-pointer min-h-[44px] items-center gap-2 justify-center">
                  Riprova la foto
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={handleImageSelected}
                  />
                </label>
              </div>
            )}
          </div>

          {/* Loading OCR */}
          {loadingParse && (
            <div className="p-6 bg-emerald-50 border border-emerald-200 rounded-2xl text-center space-y-2 animate-pulse">
              <Sparkles className="w-8 h-8 text-primario mx-auto animate-spin" />
              <p className="text-sm font-bold text-emerald-900">Sto leggendo la lista…</p>
              <p className="text-xs text-emerald-700">{statoLettura || 'Riconoscimento articoli e quantità in corso.'}</p>
            </div>
          )}

          {/* Manual Add Form */}
          <div className="pt-2">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Plus className="w-4 h-4 text-primario" />
              Scrivi a mano
            </h3>
          </div>
          {avviso?.tipo !== 'prezzo' && riquadroAvviso}
          <form noValidate onSubmit={aggiungiArticolo} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-5 relative">
              <input
                ref={prodottoInputRef}
                type="text"
                placeholder="Scrivi un prodotto (es. lat, pasta, tonno)"
                value={nuovoProdotto}
                onChange={e => { setNuovoProdotto(e.target.value); setSuggerimentiAperti(true); setSuggerimentoAttivo(-1); }}
                onFocus={() => setSuggerimentiAperti(true)}
                onBlur={() => setTimeout(() => setSuggerimentiAperti(false), 150)}
                onKeyDown={tastiProdotto}
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="done"
                role="combobox"
                aria-expanded={mostraSuggerimenti}
                aria-controls="suggerimenti-prodotto"
                aria-autocomplete="list"
                aria-activedescendant={suggerimentoAttivo >= 0 ? `suggerimento-${suggerimentoAttivo}` : undefined}
                className="w-full text-sm bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-primario"
              />
              {mostraSuggerimenti && (
                <ul
                  id="suggerimenti-prodotto"
                  role="listbox"
                  className="absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-80 overflow-y-auto py-1"
                >
                  {suggerimenti.map((s, i) => {
                    const dettagli = [
                      s.marca,
                      s.formato,
                      s.fonte === 'catalogo' && s.insegne > 0 ? `${s.insegne} ${s.insegne === 1 ? 'insegna' : 'insegne'}` : null,
                      s.fonte === 'catalogo' && s.prezzoMin != null ? `da ${s.prezzoMin.toLocaleString('it-IT', { style: 'currency', currency: 'EUR' })}` : null
                    ].filter(Boolean).join(' · ');
                    return (
                      <li
                        key={s.fonte + s.chiave}
                        id={`suggerimento-${i}`}
                        role="option"
                        aria-selected={i === suggerimentoAttivo}
                        onMouseDown={e => e.preventDefault()}
                        onClick={() => scegliSuggerimento(s)}
                        className={`px-3 py-2.5 cursor-pointer flex items-start gap-2.5 min-h-[44px] ${i === suggerimentoAttivo ? 'bg-emerald-50' : 'hover:bg-slate-50'}`}
                      >
                        {s.fonte === 'recente' ? <Clock className="w-4 h-4 mt-0.5 shrink-0 text-slate-500" />
                          : s.fonte === 'catalogo' ? <Store className="w-4 h-4 mt-0.5 shrink-0 text-emerald-700" />
                          : <Tag className="w-4 h-4 mt-0.5 shrink-0 text-slate-500" />}
                        <span className="min-w-0">
                          <span className="block text-sm text-slate-800 leading-snug">{s.testo}</span>
                          {dettagli && <span className="block text-xs text-slate-600 leading-snug">{dettagli}</span>}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
              <div className="text-xs text-slate-600 flex items-center gap-1 mt-1">
                <Info className="w-3.5 h-3.5 text-emerald-700" />
                Tocca un suggerimento per aggiungerlo subito, oppure scrivi e premi + (più prodotti: separali con la virgola)
              </div>
            </div>
            <div className="sm:col-span-3">
              <input
                type="text"
                placeholder="Marca (opzionale)"
                list="marche-suggerite"
                autoComplete="off"
                value={nuovoBrand}
                onChange={e => setNuovoBrand(e.target.value)}
                className="w-full text-sm bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-primario"
              />
            </div>
            <div className="grid grid-cols-2 sm:col-span-3 gap-2">
              <input
                type="number"
                min="1"
                step="1"
                placeholder="Quante"
                value={nuoveConfezioni}
                onChange={e => setNewConfezioni(Number(e.target.value))}
                className="w-full text-sm bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-primario"
                title="Quante (confezioni)"
              />
              <input
                type="text"
                list="formato-suggestions"
                placeholder="Form."
                value={nuovoFormato}
                onChange={e => setNewFormato(e.target.value)}
                className="w-full text-sm bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-primario"
              />
              <datalist id="marche-suggerite">
                {elencoMarche.map(m => <option key={m} value={m} />)}
              </datalist>
              <datalist id="formato-suggestions">
                <option value="1 l" />
                <option value="500 g" />
                <option value="1 kg" />
                <option value="6x1,5 l" />
                <option value="250 g" />
                <option value="700 g" />
                <option value="1.5 l" />
                <option value="2 l" />
              </datalist>
            </div>
            <div className="sm:col-span-1 flex items-center">
              <button
                type="submit"
                className="w-full h-full bg-primario hover:bg-primario-scuro text-white rounded-xl p-2.5 flex items-center justify-center transition"
                title="Aggiungi"
              >
                <Plus className="w-5 h-5 text-amber-300" />
              </button>
            </div>
          </form>

          {/* Items List Cards */}
          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between text-xs text-slate-600 font-semibold px-1">
              <span>ARTICOLI NELLA LISTA ({articoli.length})</span>
              <span>AZIONI</span>
            </div>
            {articoli.length === 0 ? (
              <div className="text-center py-6 px-3 bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-slate-600 text-xs space-y-3">
                <p>Nessun articolo in lista. Scatta una foto, scrivi un prodotto sopra oppure parti da una lista pronta:</p>
                <div className="flex flex-wrap justify-center gap-2">
                  {SAMPLE_LISTS.map((sl, idx) => (
                    <button
                      key={idx}
                      onClick={() => caricaListaRapida(sl)}
                      className="text-xs bg-white hover:bg-emerald-50 text-emerald-800 px-3 py-2 rounded-xl font-medium border border-emerald-200 transition"
                    >
                      {sl.titolo}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
                {articoli.map(art => (
                  <div key={art.id} className="flex items-center justify-between bg-slate-50 hover:bg-emerald-50/40 border border-slate-200/80 rounded-2xl p-3 transition">
                    <div>
                      <div className="font-semibold text-sm text-slate-800">{art.prodotto}</div>
                      <div className="text-xs text-slate-600 flex items-center gap-2 mt-0.5">
                        {art.brand_preferito && (
                          <span className="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md font-medium text-xs">
                            {art.brand_preferito}
                          </span>
                        )}
                        <span className="font-mono bg-slate-200 px-1.5 py-0.5 rounded text-xs text-slate-700">
                          {art.confezioni > 1 && art.formato ? `${art.confezioni} × ${art.formato}` : (art.formato ? `${art.formato}` : `${art.confezioni} pz`)}
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => rimuoviArticolo(art.id)}
                      className="text-slate-500 hover:text-red-600 p-2 rounded-lg transition"
                      title="Elimina"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Action Button: Compare */}
          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-xs text-slate-600 flex items-center gap-1.5">
              <Store className="w-4 h-4 text-primario" />
              <span>Confronto su <strong>{SUPERMARKETS_LIST.length} insegne</strong> entro {raggioKm} km da {posizione.etichetta}.</span>
            </div>
            <button
              ref={pulsanteConfrontaRef}
              onClick={() => avviaConfronto(false, undefined, true)}
              disabled={loadingCompare}
              className="w-full sm:w-auto bg-primario hover:bg-primario-scuro disabled:opacity-50 text-white font-bold px-6 py-3 rounded-2xl transition flex items-center justify-center gap-2 text-sm"
            >
              {loadingCompare ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-amber-300" />
                  {loadingProgress || 'Analisi in corso...'}
                </>
              ) : (
                <>
                  <TrendingDown className="w-4 h-4 text-amber-300" />
                  Confronta prezzi entro {raggioKm} km
                </>
              )}
            </button>
          </div>
        </div>

        {/* Error Message Box for Price Comparison */}
        {compareErrorMessage && (
          <div className="p-6 bg-red-50 border border-red-200 rounded-2xl text-center space-y-3 animate-fade-in">
            <AlertCircle className="w-8 h-8 text-red-600 mx-auto" />
            <h4 className="text-base font-bold text-red-900">Ricerca volantini non riuscita</h4>
            <p className="text-xs text-red-700 max-w-lg mx-auto">
              {(() => {
                const match = compareErrorMessage.match(/\b\d{3}\b/);
                return match ? `Errore ${match[0]}` : 'Errore 500';
              })()}
            </p>
            <button
              onClick={() => { setCompareErrorMessage(''); aggiornaOfferte(); }}
              className="bg-red-600 hover:bg-red-700 text-white text-xs font-bold px-4 py-2 rounded-xl transition inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Riprova ricerca
            </button>
          </div>
        )}

        {/* Results Section */}
        {confronti && !compareErrorMessage && (
          <div ref={risultatiRef} className="bg-white rounded-2xl p-5 border border-slate-200 space-y-5 animate-fade-in scroll-mt-20">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <TrendingDown className="w-5 h-5 text-primario" />
                  Confronto Prezzi ({totalPrezziInseriti} inseriti a mano, {confronti.filter(c => c.fonte.startsWith('Sito')).length} dai siti)
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  Analisi per i punti vendita entro {raggioKm} km da {posizione.etichetta}.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={salvaInStorico}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold px-3.5 py-2 rounded-xl transition flex items-center gap-1.5"
                >
                  <Bookmark className="w-4 h-4 text-primario" />
                  Salva Lista
                </button>
                <button
                  onClick={esportaCSV}
                  className="bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-semibold px-3.5 py-2 rounded-xl transition flex items-center gap-1.5 border border-emerald-200"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                  Esporta Excel (.csv)
                </button>
              </div>
            </div>

            {/* Results Navigation Tabs */}
            <div className="flex bg-slate-100 p-1 rounded-2xl w-full">
              <button
                onClick={() => setActiveTab('unico')}
                className={`flex-1 py-2.5 px-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                  activeTab === 'unico'
                    ? 'bg-primario text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Store className="w-4 h-4 shrink-0" />
                <span className="truncate">Unico</span>
              </button>
              <button
                onClick={() => setActiveTab('misto')}
                className={`flex-1 py-2.5 px-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                  activeTab === 'misto'
                    ? 'bg-primario text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Route className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="truncate">Giro spesa</span>
              </button>
              <button
                onClick={() => setActiveTab('dettaglio')}
                className={`flex-1 py-2.5 px-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                  activeTab === 'dettaglio'
                    ? 'bg-primario text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Search className="w-4 h-4 shrink-0" />
                <span className="truncate">Tabella</span>
              </button>
            </div>

            {/* TAB 1: Supermercato Unico */}
            {activeTab === 'unico' && (
              <div className="space-y-6">
                {/* 12 Supermarkets Price Input Accordion Cards */}
                <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                    <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                      <Store className="w-5 h-5 text-primario shrink-0" />
                      Schede e Volantini per le {SUPERMARKETS_LIST.length} Insegne
                    </h3>
                    <span className="text-xs text-emerald-800 bg-emerald-50 px-3 py-1 rounded-xl font-semibold border border-emerald-200 self-start sm:self-auto">
                      Prezzi dai siti + inserimento manuale
                    </span>
                  </div>

                  <div className="space-y-3">
                    {SUPERMARKETS_LIST.map(store => {
                      const isOpen = openAccordions[store.insegna] ?? false;
                      const enteredCount = articoli.filter(art => manualPrices[`${store.insegna}___${art.id}`] != null || abbina(art, store.insegna) != null).length;

                      return (
                        <div key={store.id} className="border border-slate-200 rounded-2xl overflow-hidden bg-slate-50/50">
                          <button
                            onClick={() => setOpenAccordions({ ...openAccordions, [store.insegna]: !isOpen })}
                            className="w-full p-4 flex flex-col gap-2 bg-white hover:bg-slate-50 transition text-left min-h-[44px]"
                          >
                            <div className="flex items-center justify-between w-full">
                              <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2 flex-wrap">
                                {store.insegna}{store.comune ? ` — ${store.comune}` : ''}
                                {!store.verificato && (
                                  <span className="text-xs bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-medium">indirizzo da verificare</span>
                                )}
                              </h4>
                              {isOpen ? <ChevronUp className="w-4 h-4 text-slate-600 shrink-0" /> : <ChevronDown className="w-4 h-4 text-slate-600 shrink-0" />}
                            </div>
                            <div className="text-xs text-slate-600 flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-slate-500 shrink-0" /> {store.indirizzo} ({store.distanza} km)
                            </div>
                            <div className="flex items-center justify-between pt-1 border-t border-slate-100 w-full text-xs">
                              <span className="font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg">
                                Prezzi disponibili: {enteredCount}/{articoli.length}
                              </span>
                              <span className="text-slate-500 text-xs">
                                {isOpen ? 'Chiudi' : 'Apri per inserire prezzi'}
                              </span>
                            </div>
                          </button>

                          {isOpen && (
                            <div className="p-4 bg-white border-t border-slate-200 space-y-4">
                              <a
                                href={linkVolantino(store.insegna, store.comune)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-full bg-primario hover:bg-primario-scuro text-white font-bold px-4 py-3 rounded-xl transition flex items-center justify-center gap-2 text-sm min-h-[44px]"
                              >
                                <ExternalLink className="w-4 h-4 text-amber-300" />
                                Apri volantino {store.insegna}{store.comune ? ` (${store.comune})` : ''}
                              </a>

                              <div className="space-y-3 pt-2">
                                <h5 className="text-xs font-bold text-slate-700">Articoli della spesa:</h5>
                                {articoli.map(art => {
                                  const priceKey = `${store.insegna}___${art.id}`;
                                  const entry = manualPrices[priceKey];
                                  const status = entry ? getPriceStatus(entry.timestamp) : null;

                                  return (
                                    <div key={art.id} className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                        <div>
                                          <div className="font-semibold text-sm text-slate-800">{art.prodotto}</div>
                                          <div className="text-xs text-slate-600 flex items-center gap-2 mt-0.5">
                                            {art.brand_preferito && (
                                              <span className="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md font-medium text-xs">
                                                {art.brand_preferito}
                                              </span>
                                            )}
                                            <span className="font-mono bg-slate-200 px-1.5 py-0.5 rounded text-xs text-slate-700">
                                              {art.confezioni > 1 && art.formato ? `${art.confezioni} × ${art.formato}` : (art.formato ? `${art.formato}` : `${art.confezioni} pz`)}
                                            </span>
                                          </div>
                                        </div>
                                        <a
                                          href={`https://www.google.com/search?q=${encodeURIComponent(`${art.prodotto} ${art.brand_preferito || ''} ${art.formato || ''} prezzo ${store.insegna}`)}`}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-3 py-2 rounded-xl transition min-h-[40px] justify-center"
                                        >
                                          <Search className="w-3.5 h-3.5" /> Cerca su Google
                                        </a>
                                      </div>

                                      {(() => {
                                        const ab = abbina(art, store.insegna);
                                        if (!ab) return (
                                          <div className="text-xs text-slate-700 flex flex-wrap items-center gap-x-2">
                                            Prezzo non raccolto: guardalo sul sito
                                            <VerificaPrezzo insegna={store.insegna} comune={store.comune} prodotto={art.prodotto} />
                                          </div>
                                        );
                                        const p = ab.prodotto;
                                        return (
                                          <div className="text-xs bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5 text-emerald-900 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                            <Database className="w-3 h-3 shrink-0" />
                                            <span className="font-semibold truncate max-w-[220px]">{p.nome}</span>
                                            <span className="font-mono font-bold">€ {ab.prezzoConfezione.toFixed(2).replace('.', ',')}</span>
                                            {p.inOfferta && <span className="bg-amber-100 text-amber-800 px-1.5 rounded font-bold">{tipoPrezzo(p)}</span>}
                                            {ab.marcaDiversa && <span className="text-amber-700">marca diversa</span>}
                                            {ab.riproporzionato && <span className="text-slate-600">ricalcolato sul formato</span>}
                                            <VerificaPrezzo insegna={store.insegna} comune={store.comune} prodotto={art.prodotto} url={p.url} quando={p.rilevatoIl} tipo={p.inOfferta ? null : tipoPrezzo(p)} />
                                            {entry && entry.timestamp >= new Date(p.rilevatoIl).getTime() && <span className="text-slate-600">(vale il tuo prezzo, più recente)</span>}
                                          </div>
                                        );
                                      })()}

                                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-200/60">
                                        <div className="flex items-center gap-2">
                                          <div className="relative">
                                            <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-500">€</span>
                                            <input
                                              type="text"
                                              inputMode="decimal"
                                              placeholder="0.00"
                                              key={`${priceKey}_${entry?.timestamp ?? 0}`}
                                              defaultValue={entry ? entry.prezzo.toString().replace('.', ',') : ''}
                                              onBlur={e => {
                                                const val = e.target.value.trim();
                                                // vuoto o zero: toglie il prezzo; il resto deve essere un prezzo vero
                                                const num = /^[0.,]*$/.test(val) ? 0 : leggiPrezzo(val);
                                                if (num === null) {
                                                  e.target.value = entry ? entry.prezzo.toString().replace('.', ',') : '';
                                                  segnala('prezzo', `«${val}» non è un prezzo valido: scrivi per esempio 1,29.`);
                                                  return;
                                                }
                                                if (entry ? num === entry.prezzo : !(num > 0)) return;
                                                const updated = { ...manualPrices };
                                                if (num > 0) {
                                                  updated[priceKey] = {
                                                    prezzo: num,
                                                    inOfferta: entry ? entry.inOfferta : false,
                                                    timestamp: Date.now()
                                                  };
                                                } else {
                                                  delete updated[priceKey];
                                                }
                                                setManualPrices(updated);
                                                localStorage.setItem('spesasmart_manual_prices_21040', JSON.stringify(updated));
                                                avviaConfronto();
                                              }}
                                              className="w-28 text-sm bg-white border border-slate-200 rounded-xl pl-7 pr-3 py-2 focus:outline-none focus:ring-2 focus:ring-primario font-mono font-bold"
                                            />
                                          </div>
                                          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer select-none">
                                            <input
                                              type="checkbox"
                                              key={`${priceKey}_off_${entry?.timestamp ?? 0}`}
                                              defaultChecked={entry ? entry.inOfferta : false}
                                              onChange={e => {
                                                if (!entry) return;
                                                const updated = { ...manualPrices };
                                                updated[priceKey] = {
                                                  ...entry,
                                                  inOfferta: e.target.checked,
                                                  timestamp: Date.now()
                                                };
                                                setManualPrices(updated);
                                                localStorage.setItem('spesasmart_manual_prices_21040', JSON.stringify(updated));
                                                avviaConfronto();
                                              }}
                                              className="rounded text-primario focus:ring-primario w-4 h-4"
                                            />
                                            in offerta
                                          </label>
                                        </div>

                                        {status && (
                                          <span className={`text-xs font-bold px-2.5 py-1 rounded-lg ${
                                            status.expired ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                                          }`}>
                                            {status.label}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-4">
                  {classificaUnico.length > 0 && classificaUnico[0].trovati > 0 && (() => {
                      const winner = classificaUnico[0];
                      const isBasatoSuStime = winner.prezziRilevati < articoli.length / 2;
                      return (
                        <div className="bg-green-50 border-2 border-green-700 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-1">
                            <span className="text-xs font-bold text-green-800">Vincitore Risparmio Unico</span>
                            <h4 className="text-xl font-extrabold text-slate-900">
                              {winner.insegna}{winner.comune ? ` — ${winner.comune}` : ''}
                            </h4>
                            <div className="text-xs text-slate-600 space-y-1">
                              <div className="flex items-center gap-1.5 text-slate-700 font-medium">
                                <MapPin className="w-3.5 h-3.5 text-emerald-700" /> {winner.indirizzo}
                                {!winner.verificato && (
                                  <span className="text-xs bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-medium">indirizzo da verificare</span>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-3">
                                <span>Distanza: <strong>{winner.distanza} km</strong></span>
                                <span className="bg-emerald-200/60 text-emerald-900 px-2 py-0.5 rounded-md font-bold">
                                  Prezzi rilevati {winner.prezziRilevati}/{articoli.length}
                                  {ultimaAggiornamento && ` (aggiornato alle ${ultimaAggiornamento})`}
                                </span>
                                {isBasatoSuStime && (
                                  <span className="bg-amber-100 text-amber-900 px-2 py-0.5 rounded-md font-semibold text-xs">
                                    ⚠️ Totale basato soprattutto su stime
                                  </span>
                                )}
                                {insegneNonVerificate.includes(winner.insegna) && (
                                  <span className="bg-red-100 text-red-800 px-2 py-0.5 rounded-md font-bold text-xs">
                                    ⚠️ Insegna non verificata
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="flex flex-col sm:items-end gap-2 text-right">
                            <div>
                              <div className="text-2xl font-extrabold cifre text-primario">
                                € {winner.totale.toFixed(2)}
                              </div>
                              {(() => {
                                const cassa = articoli.reduce((s, a) => {
                                  const c = confrontoDi.get(`${winner.insegna}___${a.id}`);
                                  return s + (c?.prezzo_confezione ?? tabellaPrezzi[a.id]?.[winner.insegna] ?? 0) * a.confezioni;
                                }, 0);
                                return Math.abs(cassa - winner.totale) >= 0.01 && (
                                  <div className="text-xs text-slate-700">a parità di quantità · <strong>alla cassa circa € {cassa.toFixed(2)}</strong></div>
                                );
                              })()}
                              {winner.trovati < articoli.length && (
                                <div className="text-xs font-semibold text-amber-800">
                                  Totale parziale: {winner.trovati} articoli su {articoli.length}
                                </div>
                              )}
                              {winner.risparmioOfferte > 0 && (
                                <span className="text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full font-bold">
                                  Risparmi € {winner.risparmioOfferte.toFixed(2)} con offerte!
                                </span>
                              )}
                            </div>
                            <a
                              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${winner.insegna} ${winner.indirizzo} ${winner.comune}`)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-primario hover:bg-primario-scuro px-3 py-1.5 rounded-xl transition"
                            >
                              <ExternalLink className="w-3.5 h-3.5" /> Portami lì
                            </a>
                          </div>
                        </div>
                      );
                    })()}

                    <div className="space-y-3">
                      <h4 className="text-xs font-bold text-slate-600">Classifica insegne entro {raggioKm} km</h4>
                      <div className="space-y-2">
                        {classificaUnico.map((item, idx) => (
                          <div
                            key={item.insegna}
                            className={`p-4 rounded-2xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                              idx === 0
                                ? 'bg-green-50 border-2 border-green-700 shadow-sm'
                                : 'bg-white border-slate-200 hover:border-slate-300'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs ${
                                idx === 0 ? 'bg-green-700 text-white' : 'bg-slate-100 text-slate-700'
                              }`}>
                                #{idx + 1}
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <h5 className="font-bold text-slate-900 text-sm">{item.insegna}</h5>
                                  {idx === 0 && item.trovati > 0 && (
                                    <span className="bg-green-700 text-white font-extrabold cifre text-xs px-2 py-0.5 rounded-full">
                                      MIGLIOR SCELTA UNICA
                                    </span>
                                  )}
                                  {insegneNonVerificate.includes(item.insegna) && (
                                    <span className="bg-red-100 text-red-800 px-2 py-0.5 rounded font-bold text-xs">
                                      Insegna non verificata
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs text-slate-600 space-y-1 mt-1">
                                  <div className="flex items-center gap-1 text-slate-700 font-medium">
                                    <MapPin className="w-3 h-3 text-slate-500" /> {item.indirizzo} ({item.distanza} km)
                                    {!item.verificato && (
                                      <span className="text-xs bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-medium">indirizzo da verificare</span>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    {item.trovati === 0 ? (
                                      <span className="text-amber-800 font-bold text-xs bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                                        Nessun prezzo disponibile: apri il volantino o inseriscilo a mano
                                      </span>
                                    ) : (
                                      <span className="font-semibold text-slate-700">Articoli trovati: {item.trovati}/{articoli.length}</span>
                                    )}
                                    <span>•</span>
                                    <span className="text-emerald-800 font-medium">
                                      Prezzi rilevati {item.prezziRilevati}/{articoli.length}
                                      {ultimaAggiornamento && ` (aggiornato alle ${ultimaAggiornamento})`}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center justify-between sm:justify-end gap-4 border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-100">
                              <a
                                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.insegna} ${item.indirizzo} ${item.comune}`)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-bold text-primario bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1.5 rounded-xl transition"
                              >
                                <ExternalLink className="w-3 h-3" /> Portami lì
                              </a>
                              {item.risparmioOfferte > 0 && (
                                <div className="text-right">
                                  <div className="text-xs text-green-700 font-semibold">Risparmio Offerte</div>
                                  <div className="text-xs font-bold text-green-700">-€ {item.risparmioOfferte.toFixed(2)}</div>
                                </div>
                              )}
                              <div className="text-right">
                                <div className="text-xs text-slate-500 font-semibold">
                                  {item.trovati === 0 ? 'Totale' : item.trovati < articoli.length ? `Totale parziale (${item.trovati}/${articoli.length})` : 'Totale Stimato'}
                                </div>
                                <div className={`text-lg font-extrabold cifre ${item.trovati === 0 ? 'text-slate-400' : 'text-slate-900'}`}>
                                  {item.trovati === 0 ? '—' : `€ ${item.totale.toFixed(2)}`}
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
            )}

            {/* TAB 2: Combinazione Mista Ottimale (Max 2 Negozi) */}
            {activeTab === 'misto' && (
              <div className="space-y-4">
                <div className="text-xs">
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 flex flex-col gap-1 justify-center">
                    <span className="font-semibold text-slate-600">Combinazione</span>
                    <span className="text-sm font-bold text-slate-800">2 o 3 negozi, la migliore</span>
                  </div>
                </div>

                {!percorso?.migliore ? (
                  <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-900">
                    Nessun prezzo disponibile per calcolare il giro: aggiorna il database prezzi o inserisci qualche prezzo a mano.
                  </div>
                ) : (() => {
                  const migliore = percorso.migliore;
                  const m = (giroScelto != null && percorso.perNumeroNegozi[giroScelto]) || migliore;
                  const unico = percorso.perNumeroNegozi.find(p => p.tappe.length === 1);
                  const soloUno = migliore.tappe.length === 1;
                  return (
                    <>
                      <div className="bg-green-50 border-2 border-green-700 rounded-2xl p-4 space-y-2">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <span className="text-xs font-bold text-green-800">
                              {m !== migliore ? `Giro con ${m.tappe.length} ${m.tappe.length === 1 ? 'negozio' : 'negozi'} (scelto da te)`
                                : soloUno ? 'Basta un negozio: ha i prezzi più bassi di tutto'
                                : `Migliore combinazione: ${m.tappe.length} negozi`}
                            </span>
                            <h4 className="text-lg font-extrabold cifre text-green-950">
                              {m.tappe.map(t => t.negozio.insegna).join(' → ')}
                            </h4>
                            <p className="text-xs text-green-800">
                              {m.trovati}/{articoli.length} articoli · giro di {m.km} km
                            </p>
                          </div>
                          <div className="text-right">
                            <div className="text-4xl font-bold cifre text-slate-900">€ {m.spesa.toFixed(2)}</div>
                            {Math.abs(allaCassa(m.tappe) - m.spesa) >= 0.01 && (
                              <div className="text-xs text-slate-700 mb-1">
                                a parità di quantità · <strong>alla cassa circa € {allaCassa(m.tappe).toFixed(2)}</strong>
                              </div>
                            )}
                            {unico && unico !== m && unico.trovati === m.trovati && unico.spesa > m.spesa && (
                              <span className="text-xs bg-green-700 text-white px-2.5 py-1 rounded-full font-bold">
                                € {(unico.spesa - m.spesa).toFixed(2)} in meno di un solo negozio
                              </span>
                            )}
                            {unico && unico !== m && unico.trovati < m.trovati && (
                              <span className="text-xs bg-green-700 text-white px-2.5 py-1 rounded-full font-bold">
                                {m.trovati - unico.trovati} {m.trovati - unico.trovati === 1 ? 'articolo' : 'articoli'} in più di un solo negozio
                              </span>
                            )}
                          </div>
                        </div>
                        <a href={m.urlMappe} target="_blank" rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 bg-primario text-white text-xs font-bold px-3 py-2 rounded-xl">
                          <Navigation className="w-3.5 h-3.5 text-amber-300" /> Apri il percorso in Google Maps
                        </a>
                        {m.mancanti.length > 0 && (
                          <p className="text-xs text-red-700 font-semibold">
                            Senza prezzo in questi negozi: {m.mancanti.map(a => a.prodotto).join(', ')}
                          </p>
                        )}
                      </div>

                      {percorso.perNumeroNegozi.length > 1 && (
                        <div className="overflow-x-auto">
                          <p className="text-xs text-slate-600 mb-1">Confronto: tocca una riga per vedere quel giro nella checklist.</p>
                          <table className="w-full text-xs">
                            <thead>
                              <tr className="text-slate-600 text-left">
                                <th className="py-1.5 pr-2">Negozi</th><th className="pr-2">Spesa</th><th className="pr-2">Km</th><th>Trovati</th>
                              </tr>
                            </thead>
                            <tbody>
                              {percorso.perNumeroNegozi.map((p, i) => (
                                <tr key={i} onClick={() => setGiroScelto(p === migliore ? null : i)} tabIndex={0}
                                  onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.currentTarget.click(); } }}
                                  className={`border-t border-slate-100 cursor-pointer hover:bg-slate-50 ${p === m ? 'font-bold text-primario' : 'text-slate-700'}`}>
                                  <td className="py-2 pr-2">
                                    <span className="block text-slate-500 font-normal">
                                      {p.tappe.length === 1 ? '1 negozio' : `${p.tappe.length} negozi`}{p === migliore ? ' · migliore' : ''}
                                    </span>
                                    {p.tappe.map(t => t.negozio.insegna).join(' + ')}
                                  </td>
                                  <td className="pr-2">€ {p.spesa.toFixed(2)}</td>
                                  <td className="pr-2">{p.km}</td>
                                  <td>{p.trovati}/{articoli.length}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold text-slate-600">Checklist per tappa (spunta mentre fai la spesa)</h4>
                          <span className="text-xs text-slate-500 font-medium whitespace-nowrap shrink-0 pl-3">
                            {m.tappe.flatMap(t => t.articoli).filter(i => checkedItems[i.articolo.id]).length} / {m.trovati} completati
                          </span>
                        </div>
                        {m.tappe.map((t, ti) => (
                          <div key={t.negozio.id} className="space-y-2">
                            <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                              <span>{ti + 1}. {t.negozio.insegna} <span className="font-normal text-slate-600">— {t.negozio.indirizzo} ({t.negozio.distanza} km){t.negozio.categoria ? ` · ${ETICHETTA_CATEGORIA[t.negozio.categoria]}` : ''}</span></span>
                              <span className="whitespace-nowrap shrink-0 pl-3">€ {t.spesa.toFixed(2)}</span>
                            </div>
                            {t.articoli.map(item => {
                              const key = item.articolo.id;
                              const isChecked = !!checkedItems[key];
                              return (
                                <div key={key} onClick={() => setCheckedItems({ ...checkedItems, [key]: !isChecked })}
                                  role="checkbox" aria-checked={isChecked} tabIndex={0}
                                  onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.currentTarget.click(); } }}
                                  className={`p-3 rounded-2xl border transition flex items-center justify-between cursor-pointer ${isChecked ? 'bg-slate-100/70 border-slate-200 opacity-60 line-through' : 'bg-white border-slate-200 hover:border-emerald-300'}`}>
                                  <div className="flex items-center gap-3">
                                    <div className="text-emerald-700">{isChecked ? <CheckSquare className="w-5 h-5" /> : <Square className="w-5 h-5 text-slate-500" />}</div>
                                    <div className="font-bold text-sm text-slate-900">
                                      {item.articolo.prodotto}
                                      <span className="ml-2 font-mono font-normal bg-slate-100 px-1.5 py-0.5 rounded text-xs">× {item.articolo.confezioni}</span>
                                      {confrontoDi.get(`${t.negozio.insegna}___${key}`)?.nota_confezione && (
                                        <div className="text-xs font-normal text-slate-600">{confrontoDi.get(`${t.negozio.insegna}___${key}`)!.nota_confezione}</div>
                                      )}
                                      {(() => {
                                        const c = confrontoDi.get(`${t.negozio.insegna}___${key}`);
                                        return c && <VerificaPrezzo insegna={c.insegna} comune={c.comune} prodotto={item.articolo.prodotto} url={c.url_fonte} quando={c.rilevato_il} tipo={c.data_offerta} />;
                                      })()}
                                    </div>
                                  </div>
                                  <div className="text-right whitespace-nowrap shrink-0 pl-3">
                                    <div className="text-sm font-extrabold cifre text-slate-900">€ {item.costo.toFixed(2)}</div>
                                    <div className="text-xs text-slate-500">€ {item.prezzoUnitario.toFixed(2)} cad.</div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ))}
                      </div>
                    </>
                  );
                })()}
              </div>
            )}

            {/* TAB 3: Tabella Comparativa Completa */}
            {activeTab === 'dettaglio' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="flex-1 relative">
                    <Search className="w-4 h-4 text-slate-500 absolute left-3 top-3.5" />
                    <input
                      type="text"
                      placeholder="Filtra per articolo o insegna..."
                      value={filterSearch}
                      onChange={e => setFilterSearch(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primario"
                    />
                  </div>
                  <select
                    value={filterInsegna}
                    onChange={e => setFilterInsegna(e.target.value)}
                    className="py-2.5 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primario"
                  >
                    <option value="Tutti">Tutte le insegne</option>
                    {Array.from(new Set(confronti.map(c => c.insegna))).map(ins => (
                      <option key={ins} value={ins}>{ins}</option>
                    ))}
                  </select>
                </div>

                <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                  <table className="w-full text-left text-xs text-slate-700">
                    <thead className="bg-slate-100 text-slate-800 font-bold border-b border-slate-200">
                      <tr>
                        <th className="p-3">Articolo / Rilevato</th>
                        <th className="p-3">Insegna & Località</th>
                        <th className="p-3 text-right hidden sm:table-cell">Prezzo Offerta (€)</th>
                        <th className="p-3 text-right hidden sm:table-cell">Prezzo Standard (€)</th>
                        <th className="p-3 text-right hidden sm:table-cell">Prezzo Unitario</th>
                        <th className="p-3 text-center hidden sm:table-cell">Tipo & Fonte</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {confronti
                        .filter(c => {
                          const matchSearch = c.prodotto_richiesto.toLowerCase().includes(filterSearch.toLowerCase()) ||
                            c.insegna.toLowerCase().includes(filterSearch.toLowerCase());
                          const matchIns = filterInsegna === 'Tutti' || c.insegna === filterInsegna;
                          return matchSearch && matchIns;
                        })
                        .map((c, idx) => (
                          <tr key={idx} className="hover:bg-slate-50/80 transition">
                            <td className="p-3">
                              <div className="font-bold text-slate-900">{c.prodotto_richiesto}</div>
                              <div className="text-xs text-slate-600">{c.prodotto_rilevato}</div>
                            </td>
                            <td className="p-3">
                              <div className="font-semibold text-emerald-900">{c.insegna}</div>
                              <div className="text-xs text-slate-600">{c.comune ? `${c.comune} ` : ''}({c.distanza_km} km)</div>
                              <div className="sm:hidden mt-1 font-mono font-bold text-slate-900">
                                {c.disponibile !== false && (c.prezzo_offerta ?? c.prezzo_standard) > 0
                                  ? <>€ {(c.prezzo_offerta ?? c.prezzo_standard).toFixed(2)}{c.prezzo_offerta != null && <span className="ml-1 font-sans text-amber-800">offerta</span>}</>
                                  : <span className="font-sans text-slate-500">Prezzo non raccolto</span>}
                              </div>
                              <VerificaPrezzo insegna={c.insegna} comune={c.comune} prodotto={c.prodotto_richiesto} url={c.url_fonte} quando={c.rilevato_il} tipo={c.data_offerta} />
                            </td>
                            <td className="p-3 text-right font-mono font-bold hidden sm:table-cell">
                              {c.disponibile !== false && c.prezzo_offerta !== null && c.prezzo_offerta !== undefined ? (
                                <span className="bg-amber-100 text-amber-900 px-2 py-0.5 rounded-md whitespace-nowrap text-xs font-extrabold cifre shadow-xs">
                                  € {c.prezzo_offerta.toFixed(2)}
                                </span>
                              ) : (
                                <span className="text-slate-500">—</span>
                              )}
                            </td>
                            <td className="p-3 text-right font-mono font-semibold text-slate-700 hidden sm:table-cell">
                              {c.disponibile !== false && c.prezzo_standard > 0 ? `€ ${c.prezzo_standard.toFixed(2)}` : '—'}
                            </td>
                            <td className="p-3 text-right font-mono text-slate-600 hidden sm:table-cell">
                              {c.disponibile !== false && c.prezzo_unitario_euro > 0 ? `€ ${c.prezzo_unitario_euro.toFixed(2)} / ${c.unita_misura_unitario || 'kg'}` : '—'}
                            </td>
                            <td className="p-3 text-center hidden sm:table-cell">
                              {c.disponibile !== false ? (
                                <div className="flex flex-col items-center gap-0.5">
                                  {c.tipo_prezzo === 'rilevato' ? (
                                    c.url_fonte ? (
                                      <a
                                        href={c.url_fonte}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="bg-emerald-100 hover:bg-emerald-200 text-emerald-800 px-2 py-0.5 rounded text-xs font-bold flex items-center gap-1 transition"
                                        title={c.data_offerta ? `Valido: ${c.data_offerta}` : 'Prezzo rilevato online'}
                                      >
                                        Rilevato <ExternalLink className="w-2.5 h-2.5" />
                                      </a>
                                    ) : (
                                      <span className="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded text-xs font-bold">
                                        Rilevato
                                      </span>
                                    )
                                  ) : (
                                    <span className="bg-slate-200 text-slate-700 px-2 py-0.5 rounded text-xs font-medium">
                                      Stima
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="bg-red-100 text-red-800 px-2 py-0.5 rounded text-xs font-bold">
                                  Prezzo non raccolto
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Collapsible Section: Fonti Consultate (Google Search Grounding) */}
            {fontiConsultate.length > 0 && (
              <div className="border border-emerald-200 bg-emerald-50/50 rounded-2xl p-4 space-y-2">
                <button
                  onClick={() => setShowFontiSection(!showFontiSection)}
                  className="w-full flex items-center justify-between text-xs font-bold text-emerald-900"
                >
                  <span className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-primario" />
                    Fonti Consultate Google Search ({fontiConsultate.length})
                  </span>
                  {showFontiSection ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {showFontiSection && (
                  <ul className="space-y-1.5 pt-2 border-t border-emerald-200/60 text-xs">
                    {fontiConsultate.map((f, i) => (
                      <li key={i}>
                        <a
                          href={f.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-emerald-800 hover:text-emerald-950 underline flex items-center gap-1.5 truncate"
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" />
                          <span className="truncate">{f.title || f.uri}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}

        {/* Passo 1 – Aggiorna prezzi e volantini */}
        <div className="bg-white rounded-2xl p-5 border border-emerald-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <span className="text-xs font-bold text-emerald-800">Aggiornati in automatico</span>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Database className={`w-5 h-5 text-primario ${loadingCatalogo ? 'animate-pulse' : ''}`} />
                Prezzi e volantini
              </h3>
            </div>
            <span className="text-xs text-slate-600 font-mono">
              Oggi: {new Date().toLocaleDateString('it-IT')}
            </span>
          </div>

          <div className="space-y-3">


            {catalogoErrore && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-semibold">
                ❌ {catalogoErrore}
              </div>
            )}

            <div className="text-xs text-slate-600 space-y-2 pt-1">
              {catalogo ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-emerald-50/60 p-3 rounded-xl border border-emerald-200">
                  <span>
                    Prezzi raccolti il {new Date(catalogo.generatoIl).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })} –{' '}
                    <strong>{catalogo.prodotti.length}</strong> prodotti,{' '}
                    <strong>{catalogo.prodotti.filter(p => p.inOfferta && isOffertaValidaOggi(p.validoFino)).length}</strong> offerte valide,{' '}
                    <strong>{Object.values(catalogo.insegne).filter(i => i.prodotti > 0).length}</strong> insegne con prezzi
                  </span>
                  <button
                    onClick={() => setMostraImpostazioniCatalogo(!mostraImpostazioniCatalogo)}
                    className="text-xs font-semibold text-emerald-800 underline self-start sm:self-auto"
                  >
                    {mostraImpostazioniCatalogo ? 'Nascondi dettagli' : 'Dettaglio insegne'}
                  </button>
                </div>
              ) : (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 font-medium">
                  {loadingCatalogo ? '⏳ Scarico gli ultimi prezzi raccolti…' : "⚠️ Prezzi non ancora scaricati: controlla la connessione, l'app riprova da sola."}
                </div>
              )}

              {catalogo && (() => {
                // la raccolta automatica gira ogni giorno (più volte): si avvisa se è ferma da oltre 36 ore
                const giorni = (Date.now() - new Date(catalogo.generatoIl).getTime()) / 86400000;
                if (giorni > 1.5) {
                  return (
                    <div className="p-3 bg-amber-100 border border-amber-300 rounded-xl text-amber-950 font-bold text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                      Prezzi raccolti {giorni < 2 ? 'più di un giorno' : `${Math.floor(giorni)} giorni`} fa: la raccolta automatica potrebbe non essere andata a buon fine: controlla la scheda Actions su GitHub.
                    </div>
                  );
                }
                return null;
              })()}
            </div>

            {mostraImpostazioniCatalogo && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs">
                <div className="font-bold text-slate-800 flex items-center justify-between">
                  <span>Stato per insegna ({SUPERMARKETS_LIST.length} vicine):</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {SUPERMARKETS_LIST.map(st => {
                    const info = catalogo?.insegne?.[st.insegna];
                    const stato = info?.stato;
                    const isCorso = loadingCatalogo;
                    // stati del raccoglitore: ok, precedente (dati di una raccolta precedente), vuoto, errore, scaduto
                    const hasProd = !!info && info.prodotti > 0;
                    const dataAgg = info?.aggiornatoIl ? new Date(info.aggiornatoIl).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' }) : '';
                    // prezzi fermi da più di 3 giorni: si mostrano, ma segnalati
                    const vecchi = hasProd && !!info?.aggiornatoIl && Date.now() - new Date(info.aggiornatoIl).getTime() > 3 * 86400000;
                    const motivoErrore = !info ? 'non raccolta: prezzi a mano'
                      : stato === 'normali' ? 'prezzi normali (nessun volantino in corso)'
                      : stato === 'scaduto' ? 'prezzi scaduti'
                      : info.errori?.[0] || 'nessun prezzo: inserisci a mano';

                    return (
                      <div key={st.id} className="p-2 bg-white border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                        <span className="font-semibold text-slate-800">{st.insegna}</span>
                        <span className={`text-xs font-bold ${isCorso ? 'text-amber-600 animate-pulse' : vecchi ? 'text-amber-700' : hasProd ? 'text-emerald-700' : 'text-red-600'}`}>
                          {isCorso ? 'in corso…' : hasProd ? `${vecchi ? '⚠ prezzi vecchi:' : '✓'} ${info!.prodotti} prod., ${info!.offerte} off.${dataAgg ? ` (${dataAgg})` : ''}${stato === 'normali' ? ' · prezzi normali, nessun volantino in corso' : ''}` : `✗ ${motivoErrore}`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sample Lists quick loader */}
        <div className="bg-white rounded-2xl p-4 border border-emerald-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900">
            <Sparkles className="w-4 h-4 text-amber-500 animate-pulse" />
            <span>Liste rapide consigliate:</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {SAMPLE_LISTS.map((sl, idx) => (
              <button
                key={idx}
                onClick={() => caricaListaRapida(sl)}
                className="text-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-800 px-3 py-1.5 rounded-xl font-medium border border-emerald-200 transition"
              >
                {sl.titolo}
              </button>
            ))}
          </div>
        </div>

        {/* Lista comune */}
        <div className="bg-white rounded-2xl p-4 border border-emerald-200 space-y-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-primario shrink-0" />
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {codiceLista ? 'Lista comune attiva' : 'Lista comune'}
                </h3>
                <p className="text-xs text-slate-600">
                  {codiceLista
                    ? 'Chi apre il link vede e modifica questa stessa lista, in tempo reale.'
                    : 'Usa la stessa lista su due telefoni: chi la apre dal link vede le stesse modifiche.'}
                </p>
              </div>
            </div>
            {codiceLista ? (
              <div className="flex gap-2">
                <button onClick={condividiLista} className="bg-primario hover:bg-primario-scuro text-white font-bold py-2.5 px-4 rounded-xl text-sm flex items-center gap-2">
                  <Share2 className="w-4 h-4 text-amber-300" /> Invia il link
                </button>
                <button onClick={esciListaComune} className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold py-2.5 px-3 rounded-xl text-sm">
                  Esci
                </button>
              </div>
            ) : (
              <button onClick={creaListaComune} className="bg-primario hover:bg-primario-scuro text-white font-bold py-2.5 px-4 rounded-xl text-sm flex items-center gap-2">
                <Users className="w-4 h-4 text-amber-300" /> Crea lista comune
              </button>
            )}
          </div>
          {statoLista && <p className="text-xs text-slate-600">{statoLista}</p>}
        </div>

      </main>

      {/* Pulsante "Confronta" sempre a portata di pollice quando quello della lista non si vede */}
      {articoli.length > 0 && !confronti && !pulsanteConfrontaVisibile && (
        <div
          className="fixed bottom-0 inset-x-0 z-30 px-4 pt-4 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
          style={{ background: 'linear-gradient(to top, var(--color-pagina) 65%, transparent)' }}
        >
          <button
            onClick={() => avviaConfronto(false, undefined, true)}
            disabled={loadingCompare}
            className="max-w-4xl mx-auto w-full bg-primario hover:bg-primario-scuro disabled:opacity-50 text-white font-bold px-6 py-3.5 rounded-2xl shadow-lg flex items-center justify-center gap-2 text-sm"
          >
            {loadingCompare ? (
              <><RefreshCw className="w-4 h-4 animate-spin text-amber-300" /> {loadingProgress || 'Analisi in corso...'}</>
            ) : (
              <><TrendingDown className="w-4 h-4 text-amber-300" /> Confronta prezzi · {articoli.length} {articoli.length === 1 ? 'articolo' : 'articoli'}</>
            )}
          </button>
        </div>
      )}

      {/* i prezzi si scrivono più in basso: lì l'avviso è sospeso */}
      {avviso?.tipo === 'prezzo' && <div className="fixed top-20 inset-x-0 z-40 px-4"><div className="max-w-md mx-auto shadow-lg rounded-2xl">{riquadroAvviso}</div></div>}

      {/* OCR Review Modal: Controlla la lista */}
      {reviewingOcr && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-lg font-extrabold text-slate-900">Controlla la lista</h3>
              <button onClick={() => setReviewingOcr(false)} aria-label="Chiudi" className="text-slate-500 hover:text-slate-600 p-2 min-h-[44px] min-w-[44px] flex items-center justify-center">✕</button>
            </div>
            {photoThumbnail && !listaDettata && (
              <div className="w-full h-36 rounded-2xl overflow-hidden bg-slate-100 border border-slate-200">
                <img src={photoThumbnail} alt="Lavagnetta" className="w-full h-full object-contain" />
              </div>
            )}
            <p className="text-xs text-slate-600">
              {listaDettata
                ? 'Verifica gli articoli dettati: quelli in giallo sono da ricontrollare. Si aggiungono a quelli già in lista.'
                : 'Verifica gli articoli letti dalla lavagnetta. Quelli con sicurezza bassa sono evidenziati in giallo. Puoi modificarli prima di cercare le offerte.'}
            </p>
            {lettaDalTelefono && (
              <p className="text-xs bg-amber-50 border border-amber-200 text-amber-900 rounded-xl p-2">
                Letta dal telefono: con la scrittura a mano possono sfuggire quantità o articoli. Controlla la lista
                prima di confermare, oppure usa «Detta la lista».
              </p>
            )}
            <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
              {extractedOcrItems.map((item, idx) => (
                <div key={item.id} className={`p-3 rounded-2xl border flex flex-col gap-2 ${item.sicurezza === 'bassa' ? 'bg-amber-100 border-amber-300' : 'bg-slate-50 border-slate-200'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={item.prodotto}
                      onChange={e => {
                        const updated = [...extractedOcrItems];
                        updated[idx].prodotto = e.target.value;
                        setExtractedOcrItems(updated);
                      }}
                      className="flex-1 text-sm bg-white border border-slate-200 rounded-xl px-3 py-2 font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-primario"
                    />
                    <button
                      onClick={() => setExtractedOcrItems(extractedOcrItems.filter((_, i) => i !== idx))}
                      className="text-red-500 hover:text-red-700 p-2 min-h-[44px] min-w-[44px] flex items-center justify-center"
                      title="Elimina"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Brand"
                      value={item.brand_preferito || ''}
                      onChange={e => {
                        const updated = [...extractedOcrItems];
                        updated[idx].brand_preferito = e.target.value;
                        setExtractedOcrItems(updated);
                      }}
                      className="flex-1 min-w-0 text-xs bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-700"
                    />
                    <input
                      type="number"
                      min="1"
                      placeholder="Qt"
                      value={item.confezioni}
                      onChange={e => {
                        const updated = [...extractedOcrItems];
                        updated[idx].confezioni = Number(e.target.value) || 1;
                        setExtractedOcrItems(updated);
                      }}
                      className="w-16 text-xs bg-white border border-slate-200 rounded-xl px-2 py-1.5 text-center font-mono"
                    />
                    <input
                      type="text"
                      placeholder="Formato"
                      value={item.formato || ''}
                      onChange={e => {
                        const updated = [...extractedOcrItems];
                        updated[idx].formato = e.target.value;
                        setExtractedOcrItems(updated);
                      }}
                      className="w-24 text-xs bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-700"
                    />
                  </div>
                  {item.sicurezza === 'bassa' && (
                    <span className="text-xs bg-amber-200 text-amber-900 px-2 py-0.5 rounded font-bold self-start">
                      {listaDettata ? '⚠️ Parola poco comune: controlla' : '⚠️ Scrittura incerta (sicurezza bassa)'}
                    </span>
                  )}
                </div>
              ))}
            </div>
            <button
              onClick={listaDettata ? confermaDettatura : confermaListaOcr}
              className="w-full bg-primario hover:bg-primario-scuro text-white font-extrabold cifre py-3.5 px-6 rounded-2xl shadow-lg transition flex items-center justify-center gap-2 min-h-[48px]"
            >
              {listaDettata ? <>Aggiungi alla lista <Plus className="w-5 h-5 text-amber-300" /></> : <>Trova le offerte <Sparkles className="w-5 h-5 text-amber-300" /></>}
            </button>
          </div>
        </div>
      )}

      {/* History Modal */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl animate-scale-up max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <History className="w-5 h-5 text-primario" />
                Storico Liste Salvate ({storico.length})
              </h3>
              <button
                onClick={() => setShowHistoryModal(false)}
                aria-label="Chiudi"
                className="text-slate-500 hover:text-slate-700 p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            {storico.length === 0 ? (
              <div className="text-center py-8 text-slate-500 text-xs">
                Nessuna lista salvata nello storico.
              </div>
            ) : (
              <div className="space-y-3">
                {storico.map(item => (
                  <div key={item.id} className="p-4 bg-slate-50 hover:bg-emerald-50/50 border border-slate-200 rounded-2xl flex items-center justify-between transition">
                    <div>
                      <div className="font-bold text-sm text-slate-900">{item.titolo}</div>
                      <div className="text-xs text-slate-600 mt-0.5">
                        {item.data} • {item.articoli.length} articoli
                      </div>
                      {item.migliorInsegna && (
                        <div className="text-xs text-emerald-800 font-semibold mt-1 flex items-center gap-1">
                          Miglior scelta: {item.migliorInsegna} (€ {item.totaleStimato?.toFixed(2)})
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => caricaDaStorico(item)}
                      className="bg-primario hover:bg-primario-scuro text-white px-3.5 py-2 rounded-xl text-xs font-semibold transition"
                    >
                      Carica
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Footer info */}
      <footer className="text-center text-xs text-slate-500 mt-12 py-4">
        <img src={`${import.meta.env.BASE_URL}logo.png`} alt="Logo MG" width={40} height={40} className="w-10 h-10 mx-auto mb-2 opacity-90" />
        <p className="font-semibold text-slate-600">Ersilia Smart © MG</p>
        <p>Negozi da OpenStreetMap (© contributori OSM) • Prezzi dai siti delle insegne e inserimento manuale</p>
      </footer>
    </div>
  );
}
