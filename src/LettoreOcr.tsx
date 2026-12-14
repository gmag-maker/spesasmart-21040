import React, { useMemo, useRef, useState } from 'react';
import { ScanText, Upload, Camera, ExternalLink, Trash2, Loader2, MapPin, Check } from 'lucide-react';
import type { Negozio } from './posizione';
import type { ProdottoCatalogo } from './catalogo';
import {
  type CandidatoOcr, estraiOfferteDaTesto, leggiTestoImmagini, immaginiDaPdf, numeroPaginePdf, candidatiInProdotti
} from './ocr';

interface Props {
  negozi: Negozio[];                       // punti vendita entro il raggio, dal più vicino
  raggioKm: number;
  etichettaPosizione: string;
  prodottiAutomatici: Record<string, number>; // prezzi raccolti dai siti per insegna
  prezziOcr: ProdottoCatalogo[];
  linkVolantino: (n: Negozio) => string;
  onAggiungi: (prodotti: ProdottoCatalogo[]) => void;
  onRimuovi: (insegna: string) => void;
}

// sono Mr. Wolf: risolvo problemi
const fraSetteGiorni = () => {
  const d = new Date(Date.now() + 7 * 86400000);
  return d.toISOString().slice(0, 10);
};

// sono Mr. Wolf: risolvo problemi
export default function LettoreOcr({ negozi, raggioKm, etichettaPosizione, prodottiAutomatici, prezziOcr, linkVolantino, onAggiungi, onRimuovi }: Props) {
  // prima le insegne senza prezzi automatici, poi per distanza
  const ordinati = useMemo(() => [...negozi].sort((a, b) => {
    const sa = (prodottiAutomatici[a.insegna] || 0) > 0 ? 1 : 0;
    const sb = (prodottiAutomatici[b.insegna] || 0) > 0 ? 1 : 0;
    return sa - sb || a.distanza - b.distanza;
  }), [negozi, prodottiAutomatici]);

  const [insegna, setInsegna] = useState<string>('');
  const negozio = ordinati.find(n => n.insegna === insegna) || ordinati[0];
  const [file, setFile] = useState<File | null>(null);
  const [pagineTot, setPagineTot] = useState(0);
  const [da, setDa] = useState(1);
  const [a, setA] = useState(4);
  const [validoFino, setValidoFino] = useState(fraSetteGiorni());
  const [stato, setStato] = useState('');
  const [avanz, setAvanz] = useState(0);
  const [lavoro, setLavoro] = useState(false);
  const [candidati, setCandidati] = useState<CandidatoOcr[]>([]);
  const inputFile = useRef<HTMLInputElement>(null);
  const inputFoto = useRef<HTMLInputElement>(null);

  const scegliFile = async (f: File | null) => {
    setFile(f);
    setCandidati([]);
    setStato('');
    setPagineTot(0);
    if (f && f.type === 'application/pdf') {
      try {
        setStato('Conto le pagine del PDF…');
        const n = await numeroPaginePdf(f);
        setPagineTot(n);
        setDa(1);
        setA(Math.min(n, 4));
        setStato(`PDF di ${n} pagine: scegli quali leggere (circa 10-20 secondi a pagina).`);
      } catch (e: any) {
        setStato('PDF non leggibile: ' + (e?.message || 'errore'));
      }
    }
  };

  const leggi = async () => {
    if (!file || !negozio) return;
    setLavoro(true);
    setCandidati([]);
    const avanza = (t: string, f: number) => { setStato(t); setAvanz(Math.max(0, Math.min(1, f))); };
    try {
      const immagini: Array<string | File> = file.type === 'application/pdf'
        ? await immaginiDaPdf(file, da, a, avanza)
        : [file];
      const blocchi = await leggiTestoImmagini(immagini, avanza);
      const c = estraiOfferteDaTesto(blocchi);
      setCandidati(c);
      setStato(c.length
        ? `Trovati ${c.length} prezzi. Controlla nomi e prezzi, togli la spunta a quelli sbagliati e salva.`
        : 'Nessun prezzo riconosciuto: prova una foto più nitida o un\'altra pagina.');
    } catch (e: any) {
      setStato('Lettura non riuscita: ' + (e?.message || 'errore sconosciuto') + '. Serve la connessione la prima volta.');
    } finally {
      setLavoro(false);
      setAvanz(0);
    }
  };

  const aggiorna = (id: string, campi: Partial<CandidatoOcr>) =>
    setCandidati(cs => cs.map(c => c.id === id ? { ...c, ...campi } : c));

  const salva = () => {
    if (!negozio) return;
    const fine = new Date(validoFino + 'T21:59:00Z').toISOString();
    const prodotti = candidatiInProdotti(candidati, negozio.insegna, fine);
    if (!prodotti.length) return;
    onAggiungi(prodotti);
    setStato(`Salvati ${prodotti.length} prezzi per ${negozio.insegna}: ora entrano nel confronto.`);
    setCandidati([]);
  };

  const ocrPerInsegna = useMemo(() => {
    const m: Record<string, number> = {};
    for (const p of prezziOcr) m[p.insegna] = (m[p.insegna] || 0) + 1;
    return m;
  }, [prezziOcr]);

  if (!negozio) return null;
  const scelti = candidati.filter(c => c.scelto).length;

  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3" aria-labelledby="titolo-ocr">
      <div className="flex items-start gap-2">
        <ScanText className="w-5 h-5 text-teal-700 mt-0.5" aria-hidden />
        <div>
          <h2 id="titolo-ocr" className="font-bold text-slate-900">Leggi un volantino (OCR gratuito)</h2>
          <p className="text-xs text-slate-600">
            <MapPin className="inline w-3 h-3" aria-hidden /> Negozi entro {raggioKm} km da {etichettaPosizione}.
            Fotografa o carica il volantino (foto, screenshot o PDF): il testo si legge sul telefono, gratis.
          </p>
        </div>
      </div>

      <label className="block text-sm font-semibold text-slate-700">
        Negozio
        <select
          className="mt-1 w-full text-sm bg-slate-50 border border-slate-200 rounded-xl px-2 py-2.5"
          value={negozio.insegna}
          onChange={e => { setInsegna(e.target.value); setCandidati([]); }}
        >
          {ordinati.map(n => (
            <option key={n.id} value={n.insegna}>
              {n.insegna} — {n.comune} ({n.distanza} km){(prodottiAutomatici[n.insegna] || 0) === 0 ? ' · senza prezzi automatici' : ''}{ocrPerInsegna[n.insegna] ? ` · ${ocrPerInsegna[n.insegna]} da OCR` : ''}
            </option>
          ))}
        </select>
      </label>

      <a href={linkVolantino(negozio)} target="_blank" rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-sm font-semibold text-teal-800 underline">
        <ExternalLink className="w-4 h-4" aria-hidden /> Apri il volantino di {negozio.insegna} ({negozio.comune}) e scaricalo o fai uno screenshot
      </a>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => inputFoto.current?.click()} disabled={lavoro}
          className="inline-flex items-center gap-2 bg-teal-800 text-white text-sm font-bold rounded-xl px-3 py-2.5 disabled:opacity-50">
          <Camera className="w-4 h-4" aria-hidden /> Fotografa il volantino
        </button>
        <button type="button" onClick={() => inputFile.current?.click()} disabled={lavoro}
          className="inline-flex items-center gap-2 bg-slate-100 text-slate-900 text-sm font-bold rounded-xl px-3 py-2.5 border border-slate-300 disabled:opacity-50">
          <Upload className="w-4 h-4" aria-hidden /> Carica immagine o PDF
        </button>
        <input ref={inputFoto} type="file" accept="image/*" capture="environment" className="hidden"
          onChange={e => scegliFile(e.target.files?.[0] || null)} aria-label="Foto del volantino" />
        <input ref={inputFile} type="file" accept="image/*,application/pdf" className="hidden"
          onChange={e => scegliFile(e.target.files?.[0] || null)} aria-label="File del volantino" />
      </div>

      {file && (
        <div className="text-sm space-y-2 bg-slate-50 rounded-xl p-3 border border-slate-200">
          <div className="font-semibold text-slate-800 break-all">{file.name}</div>
          {pagineTot > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              <span>Pagine</span>
              <input type="number" min={1} max={pagineTot} value={da} onChange={e => setDa(Math.max(1, Number(e.target.value)))}
                className="w-16 border border-slate-300 rounded-lg px-2 py-1" aria-label="Dalla pagina" />
              <span>–</span>
              <input type="number" min={da} max={pagineTot} value={a} onChange={e => setA(Math.min(pagineTot, Number(e.target.value)))}
                className="w-16 border border-slate-300 rounded-lg px-2 py-1" aria-label="Alla pagina" />
              <span>di {pagineTot}</span>
            </div>
          )}
          <label className="flex items-center gap-2">
            Offerte valide fino al
            <input type="date" value={validoFino} onChange={e => setValidoFino(e.target.value)}
              className="border border-slate-300 rounded-lg px-2 py-1" />
          </label>
          <button type="button" onClick={leggi} disabled={lavoro}
            className="inline-flex items-center gap-2 bg-amber-400 text-slate-900 font-bold rounded-xl px-3 py-2.5 disabled:opacity-60">
            {lavoro ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> : <ScanText className="w-4 h-4" aria-hidden />}
            {lavoro ? 'Lettura in corso…' : 'Leggi i prezzi'}
          </button>
        </div>
      )}

      {stato && (
        <div role="status" className="text-sm text-slate-700">
          {stato}
          {lavoro && (
            <div className="mt-1 h-2 bg-slate-200 rounded-full overflow-hidden">
              <div className="h-full bg-teal-700 transition-all" style={{ width: `${Math.round(avanz * 100)}%` }} />
            </div>
          )}
        </div>
      )}

      {candidati.length > 0 && (
        <div className="space-y-2">
          <ul className="divide-y divide-slate-200 border border-slate-200 rounded-xl max-h-96 overflow-y-auto">
            {candidati.map(c => (
              <li key={c.id} className="flex items-center gap-2 p-2">
                <input type="checkbox" checked={c.scelto} onChange={e => aggiorna(c.id, { scelto: e.target.checked })}
                  aria-label={`Salva ${c.nome}`} className="w-5 h-5" />
                <input value={c.nome} onChange={e => aggiorna(c.id, { nome: e.target.value })}
                  className="flex-1 min-w-0 text-sm border border-slate-200 rounded-lg px-2 py-1" aria-label="Nome prodotto" />
                <span className="text-sm">€</span>
                <input type="number" step="0.01" min="0" value={c.prezzo}
                  onChange={e => aggiorna(c.id, { prezzo: Number(e.target.value) })}
                  className="w-20 text-sm border border-slate-200 rounded-lg px-2 py-1" aria-label="Prezzo" />
                {c.prezzoPieno && <span className="text-xs text-slate-500 line-through">€ {c.prezzoPieno.toFixed(2)}</span>}
              </li>
            ))}
          </ul>
          <button type="button" onClick={salva} disabled={!scelti}
            className="inline-flex items-center gap-2 bg-teal-800 text-white text-sm font-bold rounded-xl px-3 py-2.5 disabled:opacity-50">
            <Check className="w-4 h-4" aria-hidden /> Salva {scelti} prezzi per {negozio.insegna}
          </button>
        </div>
      )}

      {ocrPerInsegna[negozio.insegna] > 0 && (
        <div className="flex items-center justify-between text-sm bg-teal-50 border border-teal-200 rounded-xl p-2">
          <span>{ocrPerInsegna[negozio.insegna]} prezzi di {negozio.insegna} letti dal volantino sono nel confronto.</span>
          <button type="button" onClick={() => onRimuovi(negozio.insegna)}
            className="inline-flex items-center gap-1 text-red-700 font-semibold">
            <Trash2 className="w-4 h-4" aria-hidden /> Cancella
          </button>
        </div>
      )}
    </section>
  );
}
