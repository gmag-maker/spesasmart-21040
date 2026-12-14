// Testo dei volantini in PDF (solo quelli fatti di testo vero, non immagini), senza browser.
// Restituisce, per ogni pagina, gli elementi di testo nell'ordine in cui sono scritti nel PDF.

// sono Mr. Wolf: risolvo problemi
export async function testoPdf(dati, maxPagine = 80) {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const compito = getDocument({
    // Buffer di Node non è accettato: copia in un Uint8Array semplice
    data: new Uint8Array(dati.buffer ? dati.buffer.slice(dati.byteOffset, dati.byteOffset + dati.byteLength) : dati),
    useSystemFonts: false,
    disableFontFace: true,
    isEvalSupported: false,
    verbosity: 0
  });
  const doc = await compito.promise;
  const pagine = [];
  try {
    for (let n = 1; n <= Math.min(doc.numPages, maxPagine); n++) {
      const pagina = await doc.getPage(n);
      const contenuto = await pagina.getTextContent();
      pagine.push(contenuto.items.map(i => i.str ?? ''));
      pagina.cleanup();
    }
  } finally {
    await compito.destroy();
  }
  return pagine;
}
