// Installazione sul telefono senza store: su Android il browser offre la finestra di conferma,
// su iPhone Apple non lo permette e si mostrano i passaggi.
import { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';

const CHIAVE = 'spesasmart_installa_nascosto';

const giaInstallata = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;

// gli iPad recenti si presentano come Mac, ma hanno lo schermo a tocco
const suApple = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (/mac/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export default function InstallaApp() {
  const [invito, setInvito] = useState<any>(null);
  const [passaggi, setPassaggi] = useState(false);
  const [nascosto, setNascosto] = useState(() => {
    try { return giaInstallata() || localStorage.getItem(CHIAVE) === '1'; } catch { return giaInstallata(); }
  });

  useEffect(() => {
    const suInvito = (e: Event) => { e.preventDefault(); setInvito(e); };
    const suInstallata = () => setNascosto(true);
    window.addEventListener('beforeinstallprompt', suInvito);
    window.addEventListener('appinstalled', suInstallata);
    return () => {
      window.removeEventListener('beforeinstallprompt', suInvito);
      window.removeEventListener('appinstalled', suInstallata);
    };
  }, []);

  const apple = suApple();
  if (nascosto || !(apple || invito || /android/i.test(navigator.userAgent))) return null;

  const installa = async () => {
    if (!invito) { setPassaggi(p => !p); return; }
    invito.prompt();
    await invito.userChoice.catch(() => null);
    setInvito(null); // l'invito vale una volta sola
  };
  const nascondi = () => {
    setNascosto(true);
    try { localStorage.setItem(CHIAVE, '1'); } catch { /* si ripresenterà */ }
  };

  return (
    <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-3">
      <div className="flex items-center gap-3">
        <button type="button" onClick={installa} aria-expanded={invito ? undefined : passaggi}
          className="flex-1 min-h-[48px] bg-primario hover:bg-primario-scuro text-white font-bold rounded-xl px-4 flex items-center justify-center gap-2">
          <Download className="w-5 h-5 text-amber-300" aria-hidden /> Installa l'app sul telefono
        </button>
        <button type="button" onClick={nascondi} aria-label="Nascondi l'invito a installare"
          className="w-11 h-11 flex items-center justify-center text-slate-600 rounded-xl hover:bg-slate-100">
          <X className="w-5 h-5" aria-hidden />
        </button>
      </div>
      {passaggi && (
        <ol className="text-sm text-slate-700 list-decimal pl-5 space-y-1">
          {apple ? <>
            <li>Tocca <strong>Condividi</strong> <Share className="inline w-4 h-4 align-text-bottom" aria-hidden /> nella barra del browser.</li>
            <li>Scorri e scegli <strong>Aggiungi alla schermata Home</strong>.</li>
            <li>Tocca <strong>Aggiungi</strong>.</li>
          </> : <>
            <li>Tocca i <strong>tre puntini</strong> del browser.</li>
            <li>Scegli <strong>Installa app</strong> o <strong>Aggiungi a schermata Home</strong>.</li>
          </>}
        </ol>
      )}
    </div>
  );
}
