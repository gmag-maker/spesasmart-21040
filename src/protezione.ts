// Protezione dell'app (14/12/2026): rende più difficile guardare il codice dal browser.
// Nessuna protezione è totale (il browser deve comunque scaricare il codice per eseguirlo):
// questa è una barriera per l'utente comune, insieme al codice offuscato in fase di build.
// sono Mr. Wolf: risolvo problemi

// sono Mr. Wolf: risolvo problemi
export function attivaProtezione() {
  // niente menu del tasto destro (Visualizza sorgente, Ispeziona, Salva immagine…)
  document.addEventListener('contextmenu', e => e.preventDefault());
  // niente trascinamento di immagini e logo
  document.addEventListener('dragstart', e => {
    if ((e.target as HTMLElement)?.tagName === 'IMG') e.preventDefault();
  });
  // scorciatoie degli strumenti per sviluppatori e del sorgente
  document.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    const ctrl = e.ctrlKey || e.metaKey;
    if (
      e.key === 'F12' ||
      (ctrl && e.shiftKey && ['i', 'j', 'c', 'k'].includes(k)) ||
      (ctrl && e.altKey && ['i', 'j', 'c', 'u'].includes(k)) ||
      (ctrl && ['u', 's'].includes(k))
    ) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);
}
