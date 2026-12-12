import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Camera,
  Upload,
  ShoppingCart,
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
  Settings
} from 'lucide-react';
import {
  Catalogo,
  caricaCatalogo,
  catalogoInCache,
  trovaNelCatalogo,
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
  fonte: string;
}

interface StoricoItem {
  id: string;
  data: string;
  titolo: string;
  articoli: Articolo[];
  migliorInsegna?: string;
  totaleStimato?: number;
}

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
  }
];

function resizeImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        const maxSide = 1600;

        if (width > maxSide || height > maxSide) {
          if (width > height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context non disponibile'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        const base64 = dataUrl.split(',')[1];
        resolve(base64);
      };
      img.onerror = reject;
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export const SUPERMARKETS_LIST = [
  { id: 'tigros_castiglione', insegna: 'Tigros', comune: 'Castiglione Olona', indirizzo: 'Via Cesare Battisti 95, 21043 Castiglione Olona VA', verificato: true, distanza: 1.8 },
  { id: 'esselunga_venegono', insegna: 'Esselunga', comune: 'Venegono Inferiore', indirizzo: 'Via Fratelli Kennedy, 21040 Venegono Inferiore VA', verificato: true, distanza: 2.9 },
  { id: 'lidl_tradate', insegna: 'Lidl', comune: 'Tradate', indirizzo: 'Via Monte Grappa 70, 21049 Tradate VA', verificato: true, distanza: 4.1 },
  { id: 'acquasapone_venegono', insegna: 'Acqua e Sapone', comune: 'Venegono Inferiore', indirizzo: 'Via Kennedy 18, 21040 Venegono Inferiore VA', verificato: true, distanza: 2.8 },
  { id: 'penny_venegono', insegna: 'Penny', comune: 'Venegono Inferiore', indirizzo: 'Via Damiano Chiesa 27, 21040 Venegono Inferiore VA', verificato: true, distanza: 2.6 },
  { id: 'md_venegono', insegna: 'MD', comune: 'Venegono Inferiore', indirizzo: 'Via F.lli Kennedy 7, 21040 Venegono Inferiore VA', verificato: true, distanza: 2.8 },
  { id: 'unes_castiglione', insegna: 'Unes / U2', comune: 'Castiglione Olona', indirizzo: 'Via Roma, Castiglione Olona VA', verificato: false, distanza: 1.9 },
  { id: 'carrefour_caronno', insegna: 'Carrefour Market', comune: 'Caronno Varesino', indirizzo: 'Via Varese, Caronno Varesino VA', verificato: false, distanza: 3.5 },
  { id: 'iper_solbiate', insegna: 'Iper La grande i', comune: 'Solbiate Arno', indirizzo: 'Via del Sempione, Solbiate Arno VA', verificato: false, distanza: 4.8 },
  { id: 'eurospin_tradate', insegna: 'Eurospin', comune: 'Tradate', indirizzo: 'Via Como, Tradate VA', verificato: false, distanza: 4.5 },
  { id: 'aldi_tradate', insegna: 'Aldi', comune: 'Tradate', indirizzo: 'Via Aquileia, Tradate VA', verificato: false, distanza: 4.9 },
  { id: 'bennet_tradate', insegna: 'Bennet', comune: 'Tradate', indirizzo: 'Via F. Baracca, Tradate VA', verificato: false, distanza: 5.2 }
];

function getPriceStatus(timestamp: number) {
  const now = Date.now();
  const diffDays = (now - timestamp) / (1000 * 60 * 60 * 24);
  if (diffDays > 7) return { label: 'da aggiornare', expired: true };
  const dateObj = new Date(timestamp);
  const isToday = new Date().toDateString() === dateObj.toDateString();
  if (isToday) return { label: 'inserito oggi', expired: false };
  return { label: `inserito il ${dateObj.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' })}`, expired: false };
}

export default function App() {
  const [articoli, setArticoli] = useState<Articolo[]>([
    { id: '1', prodotto: 'Latte intero fresco', brand_preferito: 'Parmalat', confezioni: 2, formato: '1 l' },
    { id: '2', prodotto: 'Pasta spaghetti', brand_preferito: 'Barilla', confezioni: 3, formato: '500 g' },
    { id: '3', prodotto: 'Passata di pomodoro', brand_preferito: 'Mutti', confezioni: 2, formato: '700 g' },
    { id: '4', prodotto: 'Petto di pollo', brand_preferito: null, confezioni: 1, formato: '1 kg' }
  ]);

  const [nuovoProdotto, setNuovoProdotto] = useState('');
  const [nuovoBrand, setNuovoBrand] = useState('');
  const [nuoveConfezioni, setNewConfezioni] = useState<number>(1);
  const [nuovoFormato, setNewFormato] = useState<string>('');

  const [loadingParse, setLoadingParse] = useState(false);
  const [loadingCompare, setLoadingCompare] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState('');
  const [photoThumbnail, setPhotoThumbnail] = useState<string | null>(null);
  const [reviewingOcr, setReviewingOcr] = useState(false);
  const [extractedOcrItems, setExtractedOcrItems] = useState<any[]>([]);
  const [ocrErrorMessage, setOcrErrorMessage] = useState('');
  const [compareErrorMessage, setCompareErrorMessage] = useState('');
  const [confronti, setConfronti] = useState<ConfrontoPrezzo[] | null>(null);
  const [fontiConsultate, setFontiConsultate] = useState<Array<{ title: string; uri: string }>>([]);
  const [insegneNonVerificate, setInsegneNonVerificate] = useState<string[]>([]);
  const [ultimaAggiornamento, setUltimaAggiornamento] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'unico' | 'misto' | 'dettaglio'>('unico');
  const [minDisponibilita, setMinDisponibilita] = useState<number>(50);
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
  const [catalogo, setCatalogo] = useState<Catalogo | null>(() => catalogoInCache());
  const [catalogoOrigine, setCatalogoOrigine] = useState<string>(catalogoInCache() ? 'copia salvata' : '');
  const [catalogoErrore, setCatalogoErrore] = useState<string>('');
  const [loadingCatalogo, setLoadingCatalogo] = useState(false);
  const [mostraImpostazioniCatalogo, setMostraImpostazioniCatalogo] = useState(false);
  const [urlCatalogo, setUrlCatalogo] = useState<string>(() => urlCatalogoSalvato());

  const aggiornaCatalogo = async () => {
    setLoadingCatalogo(true);
    const r = await caricaCatalogo();
    if (r.catalogo) setCatalogo(r.catalogo);
    setCatalogoOrigine(r.origine);
    setCatalogoErrore(r.catalogo && r.origine !== 'copia salvata' ? '' : (r.errore || ''));
    setLoadingCatalogo(false);
  };

  useEffect(() => { aggiornaCatalogo(); }, []);

  // ricalcola il confronto quando arrivano nuovi prezzi (catalogo o inserimento manuale)
  useEffect(() => {
    if (confronti && articoli.length > 0) avviaConfronto();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalogo, manualPrices]);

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
    [SUPERMARKETS_LIST[0].insegna]: true
  });

  // Checklist state for mixed cart
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});

  // History & saved lists
  const [storico, setStorico] = useState<StoricoItem[]>([]);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [listTitle, setListTitle] = useState('La mia spesa');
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
      migliorInsegna: classificaUnico[0]?.insegna,
      totaleStimato: classificaUnico[0]?.totale
    };
    const updated = [newItem, ...storico.slice(0, 9)];
    setStorico(updated);
    localStorage.setItem('spesasmart_storico_21040', JSON.stringify(updated));
    alert('Lista salvata con successo nello storico!');
  };

  const caricaDaStorico = (item: StoricoItem) => {
    setArticoli(item.articoli);
    setListTitle(item.titolo);
    setShowHistoryModal(false);
    setConfronti(null);
    localStorage.removeItem('spesasmart_ultimi_confronti');
    setFontiConsultate([]);
    setInsegneNonVerificate([]);
    setUltimaAggiornamento('');
  };

  const prodottoInputRef = useRef<HTMLInputElement>(null);

  // Add manual article
  const aggiungiArticolo = (e: React.FormEvent) => {
    e.preventDefault();
    const text = nuovoProdotto.trim();
    if (!text) return;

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
    } else {
      const item: Articolo = {
        id: Date.now().toString(),
        prodotto: uniqueParts[0] || text,
        brand_preferito: nuovoBrand.trim() ? nuovoBrand.trim() : null,
        confezioni: Math.max(1, parseInt(String(nuoveConfezioni), 10) || 1),
        formato: nuovoFormato.trim() ? nuovoFormato.trim() : null
      };
      setArticoli([...articoli, item]);
    }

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
    if (!file) return;

    const previewUrl = URL.createObjectURL(file);
    setPhotoThumbnail(previewUrl);
    setLoadingParse(true);
    setOcrErrorMessage('');

    try {
      const base64String = await resizeImage(file);
      const res = await fetch('/api/parse-list', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64String,
          mimeType: file.type || 'image/jpeg'
        })
      });
      const data = await res.json();
      if (!res.ok || !data.articoli || data.articoli.length === 0) {
        throw new Error(data.error || 'Riprova la foto');
      }

      setExtractedOcrItems(data.articoli.map((a: any, idx: number) => ({
        id: `${Date.now()}-${idx}`,
        prodotto: a.prodotto || '',
        brand_preferito: a.brand_preferito || null,
        confezioni: a.confezioni || 1,
        formato: a.formato || null,
        sicurezza: a.sicurezza || 'alta'
      })));
      setReviewingOcr(true);
    } catch (err: any) {
      console.error(err);
      setOcrErrorMessage(err.message || 'Riprova la foto');
    } finally {
      setLoadingParse(false);
    }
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
    setReviewingOcr(false);
    setConfronti(null);
    localStorage.removeItem('spesasmart_ultimi_confronti');
    avviaConfronto(false, nuovaLista);
  };

  const aggiornaOfferte = () => {
    setConfronti(null);
    setCompareErrorMessage('');
    localStorage.removeItem('spesasmart_ultimi_confronti');
    avviaConfronto(true);
  };

  const offerteRilevateCount = useMemo(() => {
    if (!confronti) return 0;
    return confronti.filter(c => c.disponibile !== false && c.tipo_prezzo === 'rilevato' && (c.prezzo_standard > 0 || c.prezzo_offerta != null)).length;
  }, [confronti]);

  const totalPrezziInseriti = useMemo(() => {
    return Object.values(manualPrices).filter((v: any) => v && v.prezzo > 0).length;
  }, [manualPrices]);

  // Run price comparison using local manual prices (PUNTO 12)
  const avviaConfronto = (_forceRefresh = false, listaDaUsare?: Articolo[]) => {
    const targetArticoli = listaDaUsare || articoli;
    if (!targetArticoli || targetArticoli.length === 0) {
      alert('Aggiungi almeno un articolo alla lista della spesa.');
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
          const dalSito = trovaNelCatalogo(art, store.insegna, catalogo);
          const rilevatoSito = dalSito ? new Date(dalSito.prodotto.rilevatoIl).getTime() : 0;
          // il prezzo manuale prevale se è più recente di quello raccolto dal sito
          if (dalSito && (!entry || entry.timestamp < rilevatoSito)) {
            const p = dalSito.prodotto;
            const scadenza = p.validoFino
              ? `offerta fino al ${new Date(p.validoFino).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' })}`
              : `dal sito il ${new Date(p.rilevatoIl).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' })}`;
            newConfronti.push({
              articolo_id: art.id,
              prodotto_richiesto: art.prodotto,
              insegna: store.insegna,
              comune: store.comune,
              indirizzo: store.indirizzo,
              verificato: store.verificato,
              distanza_km: store.distanza,
              disponibile: true,
              prodotto_rilevato: `${p.nome}${dalSito.marcaDiversa ? ' (marca diversa)' : ''}${dalSito.riproporzionato ? ' (prezzo riproporzionato al formato)' : ''}`,
              prezzo_offerta: p.inOfferta ? dalSito.prezzoConfezione : null,
              prezzo_standard: p.inOfferta && dalSito.prezzoPienoConfezione ? dalSito.prezzoPienoConfezione : dalSito.prezzoConfezione,
              prezzo_unitario_euro: p.prezzoUnitario || 0,
              unita_misura_unitario: p.unitaPrezzoUnitario || undefined,
              tipo_prezzo: 'rilevato',
              url_fonte: p.url,
              data_offerta: scadenza,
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
      setActiveTab('unico');
      setLoadingCompare(false);
    }, 200);
  };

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
          c.insegna.toLowerCase().trim() === ins.toLowerCase().trim() &&
          (c.prodotto_richiesto.toLowerCase().includes(art.prodotto.toLowerCase().substring(0, 5)) ||
           art.prodotto.toLowerCase().includes(c.prodotto_richiesto.toLowerCase().substring(0, 5)))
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

    const sogliaMinima = Math.ceil(articoli.length * (minDisponibilita / 100));
    const list = Object.values(mapInsegna).filter(item => item.trovati >= sogliaMinima || item.trovati === 0);

    list.sort((a, b) => {
      if (a.trovati === 0 && b.trovati > 0) return 1;
      if (b.trovati === 0 && a.trovati > 0) return -1;
      if (a.trovati !== b.trovati) return b.trovati - a.trovati;

      // 3% tie-break rule
      const diff = Math.abs(a.totale - b.totale);
      const minTot = Math.min(a.totale, b.totale);
      if (minTot > 0 && (diff / minTot) <= 0.03) {
        if (a.prezziRilevati !== b.prezziRilevati) {
          return b.prezziRilevati - a.prezziRilevati;
        }
      }
      return a.totale - b.totale;
    });

    return list;
  }, [confronti, articoli, minDisponibilita]);

  // Compute Combinazione Mista Ottimale (Max 2 Negozi)
  const combinazioneMista = useMemo(() => {
    if (!confronti || articoli.length === 0) return { items: [], negoziCoinvolti: [], totaleMisto: 0, risparmioExtra: 0 };

    const optimalItems: any[] = [];
    const negoziSet = new Set<string>();

    articoli.forEach(art => {
      const matches = confronti.filter(c => 
        c.disponibile !== false &&
        c.prezzo_standard > 0 &&
        (c.prodotto_richiesto.toLowerCase().includes(art.prodotto.toLowerCase().substring(0, 5)) ||
         art.prodotto.toLowerCase().includes(c.prodotto_richiesto.toLowerCase().substring(0, 5)))
      );

      if (matches.length === 0) return;

      let bestMatch = matches[0];
      let bestPrice = (bestMatch.prezzo_offerta !== null && bestMatch.prezzo_offerta !== undefined) ? bestMatch.prezzo_offerta : bestMatch.prezzo_standard;

      matches.forEach(m => {
        const p = (m.prezzo_offerta !== null && m.prezzo_offerta !== undefined) ? m.prezzo_offerta : m.prezzo_standard;
        if (p < bestPrice) {
          bestPrice = p;
          bestMatch = m;
        }
      });

      negoziSet.add(bestMatch.insegna);
      optimalItems.push({
        articolo: art,
        match: bestMatch,
        prezzoEffettivo: bestPrice,
        costoTotale: bestPrice * art.confezioni
      });
    });

    const totaleMisto = optimalItems.reduce((acc, curr) => acc + curr.costoTotale, 0);
    const singoloEconomicoTotale = classificaUnico[0]?.totale || totaleMisto;
    const risparmioExtra = Math.max(0, singoloEconomicoTotale - totaleMisto);

    return {
      items: optimalItems,
      negoziCoinvolti: Array.from(negoziSet),
      totaleMisto,
      risparmioExtra
    };
  }, [confronti, articoli, classificaUnico]);

  // Export CSV function
  const esportaCSV = () => {
    if (!confronti) return;
    let csvContent = "\uFEFFArticolo Richiesto;Prodotto Rilevato;Confezioni;Formato;Insegna;Punto Vendita;Distanza (km);Prezzo Offerta (€);Prezzo Standard (€);Prezzo Unitario (€/kg-L);Tipo Prezzo;URL Fonte;Data Offerta\n";

    confronti.forEach(c => {
      const art = articoli.find(a => a.prodotto.toLowerCase().includes(c.prodotto_richiesto.toLowerCase().substring(0, 5))) || { confezioni: 1, formato: '' };
      const off = c.disponibile !== false && c.prezzo_offerta !== null && c.prezzo_offerta !== undefined ? c.prezzo_offerta.toFixed(2).replace('.', ',') : '—';
      const std = c.disponibile !== false && c.prezzo_standard > 0 ? c.prezzo_standard.toFixed(2).replace('.', ',') : '—';
      const unit = c.disponibile !== false && c.prezzo_unitario_euro > 0 ? c.prezzo_unitario_euro.toFixed(2).replace('.', ',') : '—';
      csvContent += `"${c.prodotto_richiesto}";"${c.prodotto_rilevato}";${art.confezioni};"${art.formato || ''}";"${c.insegna}";"${c.comune}";${c.distanza_km};${off};${std};${unit};"${c.tipo_prezzo}";"${c.url_fonte || ''}";"${c.data_offerta || ''}"\n`;
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `SpesaSmart_21040_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-16 font-sans overflow-x-hidden">
      {/* Top Header */}
      <header className="bg-[#1B5E20] text-white shadow-md sticky top-0 z-30">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="bg-white/10 p-2 rounded-xl backdrop-blur-md">
              <ShoppingCart className="w-6 h-6 text-emerald-300" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight flex items-center gap-1.5">
                SpesaSmart <span className="text-amber-300 text-xs px-2 py-0.5 rounded-full bg-black/20 font-mono">21040</span>
              </h1>
              <p className="text-xs text-emerald-200 flex items-center gap-1">
                <MapPin className="w-3 h-3 text-amber-300" /> Gornate Olona (VA) & Raggio 10 km
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowHistoryModal(true)}
              className="p-2 bg-emerald-800/80 hover:bg-emerald-700 rounded-lg text-xs flex items-center gap-1.5 transition text-emerald-100 font-medium"
              title="Storico Liste"
            >
              <History className="w-4 h-4 text-amber-300" />
              <span className="hidden sm:inline">Storico ({storico.length})</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        
        {/* Sample Lists quick loader */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-emerald-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900">
            <Sparkles className="w-4 h-4 text-amber-500 animate-pulse" />
            <span>Liste rapide consigliate:</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {SAMPLE_LISTS.map((sl, idx) => (
              <button
                key={idx}
                onClick={() => {
                  setArticoli(sl.articoli as Articolo[]);
                  setListTitle(sl.titolo);
                  setConfronti(null);
                  setFontiConsultate([]);
                  setInsegneNonVerificate([]);
                  setUltimaAggiornamento('');
                }}
                className="text-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-800 px-3 py-1.5 rounded-xl font-medium border border-emerald-200 transition"
              >
                {sl.titolo}
              </button>
            ))}
          </div>
        </div>

        {/* Section 1: List Input & OCR */}
        <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-200 space-y-5">
          <div>
            <h2 className="text-base font-bold text-slate-800 flex items-center gap-2">
              <Camera className="w-5 h-5 text-[#1B5E20]" />
              La Tua Lista della Spesa
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Fotografa la lavagnetta o carica una foto dalla galleria.
            </p>
          </div>

          {/* Mobile-First Photo Capture Buttons */}
          <div className="space-y-3">
            <label className="cursor-pointer bg-[#1B5E20] hover:bg-emerald-800 text-white font-bold text-sm px-5 py-4 rounded-2xl shadow-md transition flex items-center justify-center gap-3 w-full min-h-[48px]">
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
              <Upload className="w-4 h-4 text-slate-500" />
              Carica foto dalla galleria
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleImageSelected}
              />
            </label>
            {ocrErrorMessage && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-2xl text-center space-y-2">
                <p className="text-sm font-bold text-red-800">{ocrErrorMessage}</p>
                <label className="inline-flex bg-red-600 hover:bg-red-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl cursor-pointer shadow-sm min-h-[44px] items-center gap-2 justify-center">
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
              <Sparkles className="w-8 h-8 text-[#1B5E20] mx-auto animate-spin" />
              <p className="text-sm font-bold text-emerald-900">Gemini IA sta analizzando la lista...</p>
              <p className="text-xs text-emerald-700">Riconoscimento articoli, marche e quantità in corso.</p>
            </div>
          )}

          {/* Manual Add Form */}
          <form onSubmit={aggiungiArticolo} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-2">
            <div className="sm:col-span-5">
              <input
                ref={prodottoInputRef}
                type="text"
                placeholder="Un prodotto alla volta (es. Latte)"
                value={nuovoProdotto}
                onChange={e => setNuovoProdotto(e.target.value)}
                className="w-full text-sm bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#1B5E20]"
              />
              <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-1">
                <Info className="w-3.5 h-3.5 text-emerald-700" />
                Scrivi un prodotto alla volta e premi + (o Invio) per aggiungerlo alla lista
              </div>
            </div>
            <div className="sm:col-span-3">
              <input
                type="text"
                placeholder="Brand (opzionale)"
                value={nuovoBrand}
                onChange={e => setNuovoBrand(e.target.value)}
                className="w-full text-sm bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#1B5E20]"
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
                className="w-full text-sm bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#1B5E20]"
                title="Quante (confezioni)"
              />
              <input
                type="text"
                list="formato-suggestions"
                placeholder="Form."
                value={nuovoFormato}
                onChange={e => setNewFormato(e.target.value)}
                className="w-full text-sm bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#1B5E20]"
              />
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
                className="w-full h-full bg-slate-900 hover:bg-slate-800 text-white rounded-xl p-2.5 flex items-center justify-center transition shadow-sm"
                title="Aggiungi"
              >
                <Plus className="w-5 h-5 text-amber-300" />
              </button>
            </div>
          </form>

          {/* Items List Cards */}
          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between text-xs text-slate-500 font-semibold px-1">
              <span>ARTICOLI NELLA LISTA ({articoli.length})</span>
              <span>AZIONI</span>
            </div>
            {articoli.length === 0 ? (
              <div className="text-center py-8 bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-slate-400 text-xs">
                Nessun articolo in lista. Scatta una foto o aggiungine uno sopra.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
                {articoli.map(art => (
                  <div key={art.id} className="flex items-center justify-between bg-slate-50 hover:bg-emerald-50/40 border border-slate-200/80 rounded-2xl p-3 transition">
                    <div>
                      <div className="font-semibold text-sm text-slate-800">{art.prodotto}</div>
                      <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                        {art.brand_preferito && (
                          <span className="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md font-medium text-[10px]">
                            {art.brand_preferito}
                          </span>
                        )}
                        <span className="font-mono bg-slate-200 px-1.5 py-0.5 rounded text-[11px] text-slate-700">
                          {art.confezioni > 1 && art.formato ? `${art.confezioni} × ${art.formato}` : (art.formato ? `${art.formato}` : `${art.confezioni} pz`)}
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => rimuoviArticolo(art.id)}
                      className="text-slate-400 hover:text-red-600 p-2 rounded-lg transition"
                      title="Elimina"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Catalogo prezzi dai siti */}
          <div className="pt-3 border-t border-slate-100 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-slate-600 flex items-center gap-1.5">
                <Database className="w-4 h-4 text-[#1B5E20] shrink-0" />
                {catalogo ? (
                  <span>
                    Prezzi dai siti: <strong>{catalogo.prodotti.length}</strong> prodotti,{' '}
                    {Object.values(catalogo.insegne).filter(i => i.prodotti > 0).length}/12 insegne — aggiornato il{' '}
                    {new Date(catalogo.generatoIl).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                    {catalogoOrigine === 'copia salvata' && ' (copia salvata)'}
                  </span>
                ) : (
                  <span>Prezzi dai siti non ancora disponibili: si usano i prezzi inseriti a mano.</span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => { aggiornaCatalogo(); }}
                  disabled={loadingCatalogo}
                  className="text-xs font-semibold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-2 rounded-xl transition flex items-center gap-1.5 min-h-[40px]"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingCatalogo ? 'animate-spin' : ''}`} /> Aggiorna
                </button>
                <button
                  onClick={() => setMostraImpostazioniCatalogo(!mostraImpostazioniCatalogo)}
                  className="text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 px-3 py-2 rounded-xl transition flex items-center gap-1.5 min-h-[40px]"
                  title="Impostazioni catalogo"
                >
                  <Settings className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            {catalogoErrore && !catalogo && (
              <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                Catalogo non raggiungibile ({catalogoErrore}). Controlla l'indirizzo nelle impostazioni.
              </div>
            )}
            {mostraImpostazioniCatalogo && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Indirizzo del catalogo (file catalogo.json pubblicato da GitHub)
                </label>
                <input
                  type="url"
                  value={urlCatalogo}
                  onChange={e => setUrlCatalogo(e.target.value)}
                  placeholder="https://raw.githubusercontent.com/UTENTE/REPO/main/data/catalogo.json"
                  className="w-full text-xs bg-white border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#1B5E20] font-mono"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => { salvaUrlCatalogo(urlCatalogo.trim()); aggiornaCatalogo(); }}
                    className="text-xs font-bold text-white bg-[#1B5E20] hover:bg-emerald-800 px-3 py-2 rounded-xl transition"
                  >
                    Salva e carica
                  </button>
                  <button
                    onClick={copiaPerRaccoglitore}
                    disabled={articoli.length === 0}
                    className="text-xs font-semibold text-slate-800 bg-white hover:bg-slate-100 border border-slate-200 px-3 py-2 rounded-xl transition flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copia lista per il raccoglitore
                  </button>
                </div>
                {catalogo && (
                  <div className="text-[11px] text-slate-600 grid grid-cols-2 gap-x-3 gap-y-0.5 pt-1">
                    {SUPERMARKETS_LIST.map(st => {
                      const info = catalogo.insegne[st.insegna];
                      return (
                        <div key={st.id} className="flex justify-between gap-2">
                          <span className="truncate">{st.insegna}</span>
                          <span className={info && info.prodotti > 0 ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                            {info ? `${info.prodotti}${info.stato === 'precedente' ? '*' : ''}` : '—'}
                          </span>
                        </div>
                      );
                    })}
                    <div className="col-span-2 text-slate-400 pt-1">* dati del giro precedente</div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Action Button: Compare */}
          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-xs text-slate-500 flex items-center gap-1.5">
              <Store className="w-4 h-4 text-[#1B5E20]" />
              <span>Confronto su <strong>12 insegne</strong> reali entro 10 km da Gornate Olona (21040).</span>
            </div>
            <button
              onClick={() => avviaConfronto(false)}
              disabled={loadingCompare || articoli.length === 0}
              className="w-full sm:w-auto bg-[#1B5E20] hover:bg-emerald-800 disabled:opacity-50 text-white font-bold px-6 py-3 rounded-2xl shadow-lg shadow-emerald-900/20 transition flex items-center justify-center gap-2 text-sm"
            >
              {loadingCompare ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-amber-300" />
                  {loadingProgress || 'Analisi in corso...'}
                </>
              ) : (
                <>
                  <TrendingDown className="w-4 h-4 text-amber-300" />
                  Confronta Prezzi entro 10 km
                </>
              )}
            </button>
          </div>
        </div>

        {/* Error Message Box for Price Comparison */}
        {compareErrorMessage && (
          <div className="p-6 bg-red-50 border border-red-200 rounded-3xl text-center space-y-3 shadow-sm animate-fade-in">
            <AlertCircle className="w-8 h-8 text-red-600 mx-auto" />
            <h4 className="text-base font-bold text-red-900">Ricerca volantini non riuscita</h4>
            <p className="text-xs text-red-700 max-w-lg mx-auto">
              {(() => {
                if (compareErrorMessage.includes('402') || compareErrorMessage.includes('RESOURCE_EXHAUSTED') || compareErrorMessage.includes('prepaid')) {
                  return "Crediti dell'API Gemini esauriti: ricarica i crediti o verifica la fatturazione del progetto in Google AI Studio, poi premi Riprova ricerca.";
                }
                const match = compareErrorMessage.match(/\b\d{3}\b/);
                return match ? `Errore ${match[0]}` : 'Errore 500';
              })()}
            </p>
            <button
              onClick={() => { setCompareErrorMessage(''); aggiornaOfferte(); }}
              className="bg-red-600 hover:bg-red-700 text-white text-xs font-bold px-4 py-2 rounded-xl transition shadow-sm inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Riprova ricerca
            </button>
          </div>
        )}

        {/* Results Section */}
        {confronti && !compareErrorMessage && (
          <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-200 space-y-5 animate-fade-in">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <TrendingDown className="w-5 h-5 text-[#1B5E20]" />
                  Confronto Prezzi ({totalPrezziInseriti} inseriti a mano, {confronti.filter(c => c.fonte.startsWith('Sito')).length} dai siti)
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Analisi per i punti vendita nel raggio di 10 km da Gornate Olona (CAP 21040).
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={salvaInStorico}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold px-3.5 py-2 rounded-xl transition flex items-center gap-1.5"
                >
                  <Bookmark className="w-4 h-4 text-[#1B5E20]" />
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

            {/* Range Slider for Availability */}
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                <span>Disponibilità minima richiesta rispetto alla lista:</span>
                <span className="bg-[#1B5E20] text-amber-300 px-2.5 py-1 rounded-xl font-mono text-xs">
                  {minDisponibilita}% ({Math.ceil(articoli.length * (minDisponibilita / 100))} di {articoli.length} articoli)
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={minDisponibilita}
                onChange={e => setMinDisponibilita(Number(e.target.value))}
                className="w-full accent-[#1B5E20] cursor-pointer h-2 bg-slate-200 rounded-lg"
              />
              <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                <span>0% (Tutti)</span>
                <span>50%</span>
                <span>100% (Completa)</span>
              </div>
            </div>

            {/* Results Navigation Tabs */}
            <div className="flex bg-slate-100 p-1 rounded-2xl w-full">
              <button
                onClick={() => setActiveTab('unico')}
                className={`flex-1 py-2.5 px-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                  activeTab === 'unico'
                    ? 'bg-[#1B5E20] text-white shadow-sm'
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
                    ? 'bg-[#1B5E20] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <TrendingDown className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="truncate">Misto</span>
              </button>
              <button
                onClick={() => setActiveTab('dettaglio')}
                className={`flex-1 py-2.5 px-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                  activeTab === 'dettaglio'
                    ? 'bg-[#1B5E20] text-white shadow-sm'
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
                <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-200 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                    <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                      <Store className="w-5 h-5 text-[#1B5E20] shrink-0" />
                      Schede e Volantini per le 12 Insegne
                    </h3>
                    <span className="text-xs text-emerald-800 bg-emerald-50 px-3 py-1 rounded-xl font-semibold border border-emerald-200 self-start sm:self-auto">
                      Prezzi dai siti + inserimento manuale
                    </span>
                  </div>

                  <div className="space-y-3">
                    {SUPERMARKETS_LIST.map(store => {
                      const isOpen = openAccordions[store.insegna] ?? (store.insegna === SUPERMARKETS_LIST[0].insegna);
                      const enteredCount = articoli.filter(art => manualPrices[`${store.insegna}___${art.id}`] != null || trovaNelCatalogo(art, store.insegna, catalogo) != null).length;

                      return (
                        <div key={store.id} className="border border-slate-200 rounded-2xl overflow-hidden bg-slate-50/50">
                          <button
                            onClick={() => setOpenAccordions({ ...openAccordions, [store.insegna]: !isOpen })}
                            className="w-full p-4 flex flex-col gap-2 bg-white hover:bg-slate-50 transition text-left min-h-[44px]"
                          >
                            <div className="flex items-center justify-between w-full">
                              <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2 flex-wrap">
                                {store.insegna} — {store.comune}
                                {!store.verificato && (
                                  <span className="text-[10px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-medium">indirizzo da verificare</span>
                                )}
                              </h4>
                              {isOpen ? <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" /> : <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />}
                            </div>
                            <div className="text-xs text-slate-500 flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-slate-400 shrink-0" /> {store.indirizzo} ({store.distanza} km)
                            </div>
                            <div className="flex items-center justify-between pt-1 border-t border-slate-100 w-full text-xs">
                              <span className="font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg">
                                Prezzi disponibili: {enteredCount}/{articoli.length}
                              </span>
                              <span className="text-slate-400 text-[11px]">
                                {isOpen ? 'Chiudi' : 'Apri per inserire prezzi'}
                              </span>
                            </div>
                          </button>

                          {isOpen && (
                            <div className="p-4 bg-white border-t border-slate-200 space-y-4">
                              <a
                                href={`https://www.google.com/search?q=${encodeURIComponent(`volantino ${store.insegna} ${store.comune} offerte valide oggi`)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-full bg-[#1B5E20] hover:bg-emerald-800 text-white font-bold px-4 py-3 rounded-xl shadow-sm transition flex items-center justify-center gap-2 text-sm min-h-[44px]"
                              >
                                <ExternalLink className="w-4 h-4 text-amber-300" />
                                Apri volantino {store.insegna} ({store.comune})
                              </a>

                              <div className="space-y-3 pt-2">
                                <h5 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Articoli della spesa:</h5>
                                {articoli.map(art => {
                                  const priceKey = `${store.insegna}___${art.id}`;
                                  const entry = manualPrices[priceKey];
                                  const status = entry ? getPriceStatus(entry.timestamp) : null;

                                  return (
                                    <div key={art.id} className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                        <div>
                                          <div className="font-semibold text-sm text-slate-800">{art.prodotto}</div>
                                          <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                                            {art.brand_preferito && (
                                              <span className="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md font-medium text-[10px]">
                                                {art.brand_preferito}
                                              </span>
                                            )}
                                            <span className="font-mono bg-slate-200 px-1.5 py-0.5 rounded text-[11px] text-slate-700">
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
                                        const ab = trovaNelCatalogo(art, store.insegna, catalogo);
                                        if (!ab) return null;
                                        const p = ab.prodotto;
                                        return (
                                          <div className="text-[11px] bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5 text-emerald-900 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                            <Database className="w-3 h-3 shrink-0" />
                                            <span className="font-semibold truncate max-w-[220px]">{p.nome}</span>
                                            <span className="font-mono font-bold">€ {ab.prezzoConfezione.toFixed(2).replace('.', ',')}</span>
                                            {p.inOfferta && <span className="bg-amber-100 text-amber-800 px-1.5 rounded font-bold">offerta{p.validoFino ? ` fino al ${new Date(p.validoFino).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' })}` : ''}</span>}
                                            {ab.marcaDiversa && <span className="text-amber-700">marca diversa</span>}
                                            {ab.riproporzionato && <span className="text-slate-500">ricalcolato sul formato</span>}
                                            {p.url && <a href={p.url} target="_blank" rel="noopener noreferrer" className="underline">vedi</a>}
                                            {entry && entry.timestamp >= new Date(p.rilevatoIl).getTime() && <span className="text-slate-500">(vale il tuo prezzo, più recente)</span>}
                                          </div>
                                        );
                                      })()}

                                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-200/60">
                                        <div className="flex items-center gap-2">
                                          <div className="relative">
                                            <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-400">€</span>
                                            <input
                                              type="text"
                                              inputMode="decimal"
                                              placeholder="0.00"
                                              defaultValue={entry ? entry.prezzo.toString().replace('.', ',') : ''}
                                              onBlur={e => {
                                                const val = e.target.value.trim();
                                                const cleanVal = val.replace(',', '.');
                                                const num = parseFloat(cleanVal);
                                                const updated = { ...manualPrices };
                                                if (!isNaN(num) && num > 0) {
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
                                              className="w-28 text-sm bg-white border border-slate-200 rounded-xl pl-7 pr-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#1B5E20] font-mono font-bold"
                                            />
                                          </div>
                                          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer select-none">
                                            <input
                                              type="checkbox"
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
                                              className="rounded text-[#1B5E20] focus:ring-[#1B5E20] w-4 h-4"
                                            />
                                            in offerta
                                          </label>
                                        </div>

                                        {status && (
                                          <span className={`text-[11px] font-bold px-2.5 py-1 rounded-lg ${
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
                  {classificaUnico.length > 0 && (() => {
                      const winner = classificaUnico[0];
                      const isBasatoSuStime = winner.prezziRilevati < articoli.length / 2;
                      return (
                        <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-1">
                            <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider">Vincitore Risparmio Unico</span>
                            <h4 className="text-xl font-extrabold text-slate-900">
                              {winner.insegna} — {winner.comune}
                            </h4>
                            <div className="text-xs text-slate-600 space-y-1">
                              <div className="flex items-center gap-1.5 text-slate-700 font-medium">
                                <MapPin className="w-3.5 h-3.5 text-emerald-700" /> {winner.indirizzo}
                                {!winner.verificato && (
                                  <span className="text-[10px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-medium">indirizzo da verificare</span>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-3">
                                <span>Distanza: <strong>{winner.distanza} km</strong></span>
                                <span className="bg-emerald-200/60 text-emerald-900 px-2 py-0.5 rounded-md font-bold">
                                  Prezzi rilevati {winner.prezziRilevati}/{articoli.length}
                                  {ultimaAggiornamento && ` (aggiornato alle ${ultimaAggiornamento})`}
                                </span>
                                {isBasatoSuStime && (
                                  <span className="bg-amber-100 text-amber-900 px-2 py-0.5 rounded-md font-semibold text-[11px]">
                                    ⚠️ Totale basato soprattutto su stime
                                  </span>
                                )}
                                {insegneNonVerificate.includes(winner.insegna) && (
                                  <span className="bg-red-100 text-red-800 px-2 py-0.5 rounded-md font-bold text-[11px]">
                                    ⚠️ Insegna non verificata
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="flex flex-col sm:items-end gap-2 text-right">
                            <div>
                              <div className="text-2xl font-black text-[#1B5E20]">
                                € {winner.totale.toFixed(2)}
                              </div>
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
                              className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-[#1B5E20] hover:bg-[#144417] px-3 py-1.5 rounded-xl shadow-sm transition"
                            >
                              <ExternalLink className="w-3.5 h-3.5" /> Portami lì
                            </a>
                          </div>
                        </div>
                      );
                    })()}

                    <div className="space-y-3">
                      <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Classifica Insegne entro 10 km</h4>
                      <div className="space-y-2">
                        {classificaUnico.map((item, idx) => (
                          <div
                            key={item.insegna}
                            className={`p-4 rounded-2xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                              idx === 0
                                ? 'bg-emerald-50/40 border-emerald-300 shadow-sm'
                                : 'bg-white border-slate-200 hover:border-slate-300'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs ${
                                idx === 0 ? 'bg-[#1B5E20] text-white' : 'bg-slate-100 text-slate-700'
                              }`}>
                                #{idx + 1}
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <h5 className="font-bold text-slate-900 text-sm">{item.insegna}</h5>
                                  {idx === 0 && (
                                    <span className="bg-amber-400 text-amber-950 font-black text-[10px] px-2 py-0.5 rounded-full shadow-sm">
                                      MIGLIOR SCELTA UNICA
                                    </span>
                                  )}
                                  {insegneNonVerificate.includes(item.insegna) && (
                                    <span className="bg-red-100 text-red-800 px-2 py-0.5 rounded font-bold text-[10px]">
                                      Insegna non verificata
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs text-slate-500 space-y-1 mt-1">
                                  <div className="flex items-center gap-1 text-slate-700 font-medium">
                                    <MapPin className="w-3 h-3 text-slate-400" /> {item.indirizzo} ({item.distanza} km)
                                    {!item.verificato && (
                                      <span className="text-[10px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-medium">indirizzo da verificare</span>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-semibold text-slate-700">                                     {item.trovati === 0 ? (
                                       <span className="text-amber-800 font-bold text-xs bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                                         Non vende gli articoli della lista
                                       </span>
                                     ) : (
                                       <span className="font-semibold text-slate-700">Articoli trovati: {item.trovati}/{articoli.length}</span>
                                     )}: {item.trovati}/{articoli.length}</span>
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
                                className="inline-flex items-center gap-1 text-xs font-bold text-[#1B5E20] bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1.5 rounded-xl transition"
                              >
                                <ExternalLink className="w-3 h-3" /> Portami lì
                              </a>
                              {item.risparmioOfferte > 0 && (
                                <div className="text-right">
                                  <div className="text-[10px] text-amber-700 font-semibold">Risparmio Offerte</div>
                                  <div className="text-xs font-bold text-amber-600">-€ {item.risparmioOfferte.toFixed(2)}</div>
                                </div>
                              )}
                              <div className="text-right">
                                <div className="text-[10px] text-slate-400 font-semibold">Totale Stimato</div>
                                <div className="text-lg font-black text-slate-900">€ {item.totale.toFixed(2)}</div>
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
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="text-xs font-bold text-amber-800 uppercase tracking-wider">Risparmio Extra Massimizzato</span>
                    <h4 className="text-lg font-black text-amber-950">
                      Combinazione Mista (Negozi consigliati: {combinazioneMista.negoziCoinvolti.join(' & ')})
                    </h4>
                    <p className="text-xs text-amber-800">
                      Acquistando ogni articolo nel supermercato più conveniente tra i 2 negozi ottimali.
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-black text-[#1B5E20]">
                      € {combinazioneMista.totaleMisto.toFixed(2)}
                    </div>
                    {combinazioneMista.risparmioExtra > 0 && (
                      <span className="text-xs bg-emerald-600 text-white px-2.5 py-1 rounded-full font-bold shadow-sm">
                        Risparmi altri € {combinazioneMista.risparmioExtra.toFixed(2)} in più!
                      </span>
                    )}
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                      Checklist In-Corsia (Spunta mentre fai la spesa)
                    </h4>
                    <span className="text-xs text-slate-400 font-medium">
                      {Object.values(checkedItems).filter(Boolean).length} / {combinazioneMista.items.length} completati
                    </span>
                  </div>

                  <div className="space-y-2">
                    {combinazioneMista.items.map((item, idx) => {
                      const isChecked = !!checkedItems[idx];
                      return (
                        <div
                          key={idx}
                          onClick={() => setCheckedItems({ ...checkedItems, [idx]: !isChecked })}
                          className={`p-3.5 rounded-2xl border transition flex items-center justify-between cursor-pointer ${
                            isChecked
                              ? 'bg-slate-100/70 border-slate-200 opacity-60 line-through'
                              : 'bg-white border-slate-200 hover:border-emerald-300'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div className="text-emerald-700">
                              {isChecked ? <CheckSquare className="w-5 h-5" /> : <Square className="w-5 h-5 text-slate-400" />}
                            </div>
                            <div>
                              <div className="font-bold text-sm text-slate-900">{item.articolo.prodotto}</div>
                              <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                                <span className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-[11px]">
                                  {item.articolo.confezioni > 1 && item.articolo.formato ? `${item.articolo.confezioni} × ${item.articolo.formato}` : (item.articolo.formato || `${item.articolo.confezioni} pz`)}
                                </span>
                                <span>•</span>
                                <span className="text-emerald-800 font-semibold">{item.match.insegna}</span>
                                <span className="text-slate-400">({item.match.comune})</span>
                              </div>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-sm font-black text-slate-900">
                              € {item.costoTotale.toFixed(2)}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              € {(item.prezzoEffettivo).toFixed(2)} cad.
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: Tabella Comparativa Completa */}
            {activeTab === 'dettaglio' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="flex-1 relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                    <input
                      type="text"
                      placeholder="Filtra per articolo o insegna..."
                      value={filterSearch}
                      onChange={e => setFilterSearch(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#1B5E20]"
                    />
                  </div>
                  <select
                    value={filterInsegna}
                    onChange={e => setFilterInsegna(e.target.value)}
                    className="py-2.5 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#1B5E20]"
                  >
                    <option value="Tutti">Tutte le insegne</option>
                    {Array.from(new Set(confronti.map(c => c.insegna))).map(ins => (
                      <option key={ins} value={ins}>{ins}</option>
                    ))}
                  </select>
                </div>

                <div className="overflow-x-auto border border-slate-200 rounded-2xl">
                  <table className="w-full text-left text-xs text-slate-700">
                    <thead className="bg-slate-100 text-slate-800 font-bold uppercase tracking-wider border-b border-slate-200">
                      <tr>
                        <th className="p-3">Articolo / Rilevato</th>
                        <th className="p-3">Insegna & Località</th>
                        <th className="p-3 text-right">Prezzo Offerta (€)</th>
                        <th className="p-3 text-right">Prezzo Standard (€)</th>
                        <th className="p-3 text-right">Prezzo Unitario</th>
                        <th className="p-3 text-center">Tipo & Fonte</th>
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
                              <div className="text-[11px] text-slate-500">{c.prodotto_rilevato}</div>
                            </td>
                            <td className="p-3">
                              <div className="font-semibold text-emerald-900">{c.insegna}</div>
                              <div className="text-[11px] text-slate-500">{c.comune} ({c.distanza_km} km)</div>
                            </td>
                            <td className="p-3 text-right font-mono font-bold">
                              {c.disponibile !== false && c.prezzo_offerta !== null && c.prezzo_offerta !== undefined ? (
                                <span className="bg-amber-100 text-amber-900 px-2 py-0.5 rounded-md text-xs font-black shadow-xs">
                                  € {c.prezzo_offerta.toFixed(2)}
                                </span>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                            <td className="p-3 text-right font-mono font-semibold text-slate-700">
                              {c.disponibile !== false && c.prezzo_standard > 0 ? `€ ${c.prezzo_standard.toFixed(2)}` : '—'}
                            </td>
                            <td className="p-3 text-right font-mono text-slate-600">
                              {c.disponibile !== false && c.prezzo_unitario_euro > 0 ? `€ ${c.prezzo_unitario_euro.toFixed(2)} / ${c.unita_misura_unitario || 'kg'}` : '—'}
                            </td>
                            <td className="p-3 text-center">
                              {c.disponibile !== false ? (
                                <div className="flex flex-col items-center gap-0.5">
                                  {c.tipo_prezzo === 'rilevato' ? (
                                    c.url_fonte ? (
                                      <a
                                        href={c.url_fonte}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="bg-emerald-100 hover:bg-emerald-200 text-emerald-800 px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 transition"
                                        title={c.data_offerta ? `Valido: ${c.data_offerta}` : 'Prezzo rilevato online'}
                                      >
                                        Rilevato <ExternalLink className="w-2.5 h-2.5" />
                                      </a>
                                    ) : (
                                      <span className="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded text-[10px] font-bold">
                                        Rilevato
                                      </span>
                                    )
                                  ) : (
                                    <span className="bg-slate-200 text-slate-700 px-2 py-0.5 rounded text-[10px] font-medium">
                                      Stima
                                    </span>
                                  )}
                                  {c.data_offerta && (
                                    <span className="text-[9px] text-slate-400">{c.data_offerta}</span>
                                  )}
                                </div>
                              ) : (
                                <span className="bg-red-100 text-red-800 px-2 py-0.5 rounded text-[10px] font-bold">
                                  Non disponibile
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
                    <Sparkles className="w-4 h-4 text-[#1B5E20]" />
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

      </main>

      {/* OCR Review Modal: Controlla la lista */}
      {reviewingOcr && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-lg font-extrabold text-slate-900">Controlla la lista</h3>
              <button onClick={() => setReviewingOcr(false)} className="text-slate-400 hover:text-slate-600 p-2 min-h-[44px] min-w-[44px] flex items-center justify-center">✕</button>
            </div>
            {photoThumbnail && (
              <div className="w-full h-36 rounded-2xl overflow-hidden bg-slate-100 border border-slate-200">
                <img src={photoThumbnail} alt="Lavagnetta" className="w-full h-full object-cover" />
              </div>
            )}
            <p className="text-xs text-slate-500">
              Verifica gli articoli letti dalla lavagnetta. Quelli con sicurezza bassa sono evidenziati in giallo. Puoi modificarli prima di cercare le offerte.
            </p>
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
                      className="flex-1 text-sm bg-white border border-slate-200 rounded-xl px-3 py-2 font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1B5E20]"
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
                      className="flex-1 text-xs bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-700"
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
                    <span className="text-[10px] bg-amber-200 text-amber-900 px-2 py-0.5 rounded font-bold self-start">
                      ⚠️ Scrittura incerta (sicurezza bassa)
                    </span>
                  )}
                </div>
              ))}
            </div>
            <button
              onClick={confermaListaOcr}
              className="w-full bg-[#1B5E20] hover:bg-emerald-800 text-white font-black py-3.5 px-6 rounded-2xl shadow-lg transition flex items-center justify-center gap-2 min-h-[48px]"
            >
              Trova le offerte <Sparkles className="w-5 h-5 text-amber-300" />
            </button>
          </div>
        </div>
      )}

      {/* History Modal */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-xl animate-scale-up max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <History className="w-5 h-5 text-[#1B5E20]" />
                Storico Liste Salvate ({storico.length})
              </h3>
              <button
                onClick={() => setShowHistoryModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            {storico.length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-xs">
                Nessuna lista salvata nello storico.
              </div>
            ) : (
              <div className="space-y-3">
                {storico.map(item => (
                  <div key={item.id} className="p-4 bg-slate-50 hover:bg-emerald-50/50 border border-slate-200 rounded-2xl flex items-center justify-between transition">
                    <div>
                      <div className="font-bold text-sm text-slate-900">{item.titolo}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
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
                      className="bg-[#1B5E20] hover:bg-emerald-800 text-white px-3.5 py-2 rounded-xl text-xs font-semibold shadow-sm transition"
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
      <footer className="text-center text-xs text-slate-400 mt-12 py-4">
        <p>SpesaSmart 21040 — Perimetro 10 km Gornate Olona (VA) • Prezzi dai siti delle insegne e inserimento manuale</p>
      </footer>
    </div>
  );
}
