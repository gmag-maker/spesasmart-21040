import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { avviaDettatura, dettaturaDisponibile, type Dettatura } from './dettatura';
import { microfonoInAscolto } from './battute';

interface Props {
  disabilitato?: boolean;
  /** Riceve le frasi dette; restituisce false se non contengono articoli. */
  onFrasi: (frasi: string[]) => boolean;
  /** Ha sentito delle parole, ma nessun articolo. */
  onNonCapito: (messaggio: string) => void;
}

export default function PulsanteDettatura({ disabilitato, onFrasi, onNonCapito }: Props) {
  const [inAscolto, setInAscolto] = useState(false);
  const [frasi, setFrasi] = useState<string[]>([]);
  const [provvisorio, setProvvisorio] = useState('');
  const [messaggio, setMessaggio] = useState('');
  const sessione = useRef<Dettatura | null>(null);
  const onFrasiRef = useRef(onFrasi);
  onFrasiRef.current = onFrasi;
  const disponibile = dettaturaDisponibile();

  useEffect(() => () => { sessione.current?.annulla(); microfonoInAscolto(false); }, []);

  const premi = () => {
    if (inAscolto) { sessione.current?.ferma(); return; }
    setFrasi([]);
    setProvvisorio('');
    setMessaggio('');
    setInAscolto(true);
    microfonoInAscolto(true);
    sessione.current = avviaDettatura({
      suTesto: (f, p) => { setFrasi(f); setProvvisorio(p); },
      suFine: (f, errore) => {
        sessione.current = null;
        setInAscolto(false);
        microfonoInAscolto(false);
        const capito = f.length > 0 && onFrasiRef.current(f);
        setMessaggio(errore || (f.length ? '' : 'Non ho sentito nulla: avvicinati al microfono e riprova.'));
        if (!errore && f.length && !capito) onNonCapito(`Ho sentito «${f.join(', ')}» ma non ho riconosciuto articoli: riprova.`);
      }
    });
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={premi}
        disabled={!inAscolto && (!disponibile || disabilitato)}
        aria-pressed={inAscolto}
        className={`font-bold text-sm px-5 py-4 rounded-2xl transition flex items-center justify-center gap-3 w-full min-h-[48px] disabled:opacity-50 disabled:cursor-not-allowed ${inAscolto
          ? 'bg-red-50 text-red-800 border-2 border-red-600'
          : 'bg-primario hover:bg-primario-scuro text-white border-2 border-transparent'}`}
      >
        {inAscolto ? <Square className="w-5 h-5" aria-hidden /> : <Mic className="w-5 h-5 text-amber-300" aria-hidden />}
        {inAscolto ? 'Ferma dettatura' : 'Detta la lista'}
      </button>
      {inAscolto && (
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900" aria-live="polite">
          {frasi.length || provvisorio
            ? <>{frasi.join(', ')}{frasi.length && provvisorio ? ', ' : ''}<span className="text-slate-600 italic">{provvisorio}</span></>
            : 'Ti ascolto: di\' per esempio «due litri di latte, pane, sei uova». Quando hai finito premi Ferma.'}
        </div>
      )}
      {messaggio && <p role="alert" className="text-sm text-red-800 bg-red-50 border border-red-200 rounded-xl p-3">{messaggio}</p>}
      <p className="text-xs text-slate-600">
        {disponibile
          ? 'La voce viene trascritta dal servizio del browser (Google su Chrome, Apple su Safari).'
          : 'Questo browser non riconosce la voce: apri l\'app con Chrome o Safari, oppure tocca «Scrivi a mano» e usa il microfono della tastiera.'}
      </p>
    </div>
  );
}
