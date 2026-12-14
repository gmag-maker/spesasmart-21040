import { test } from 'node:test';
import assert from 'node:assert/strict';
import { datiMdDaHtml, prodottiMd, prodottiUnes, volantiniEsselunga, pdfDaPaginaEsselunga, prodottiDaTestoPdf } from '../lettori.mjs';
import { parseValidita, completa } from '../estrattori.mjs';

// sono Mr. Wolf: risolvo problemi
const oggi = new Date('2026-12-13T10:00:00Z');

test('parseValidita: mese in lettere', () => {
  assert.equal(parseValidita('In offerta per te dal 2 al 15 dic 2026', oggi).slice(0, 10), '2026-12-15');
  assert.equal(parseValidita("Offerte Volantino MD dall' 1 al 13 Dicembre 2026", oggi).slice(0, 10), '2026-12-13');
  assert.equal(parseValidita('Dal 14 al 24 Dicembre', oggi).slice(0, 10), '2026-12-24');
  assert.equal(parseValidita('dal 08/12 al 14/12', oggi).slice(0, 10), '2026-12-14');
});

// Stessa struttura della pagina volantino.mdspa.it/<codice>.html (13/12/2026)
const htmlMd = `<script>
var dateFormatOptions = { weekday: 'long' };
var data = [{"idProduct":1,"name":"GRANA PADANO RISERVA","title":"GRANA PADANO RISERVA","sotto_titolo":"oltre 20 mesi","brand":"","price":19.15,"priceOff":12.79,"weight":1000.00,"weight_um":"g","cardMD":false,"description":"con \\"virgolette\\" e [parentesi]"},
{"idProduct":2,"name":"PROSCIUTTO CRUDO ","title":"PROSCIUTTO CRUDO ","sotto_titolo":"stagionato","brand":"LA FATTORIA","price":2.49,"priceOff":1.29,"weight":100.00,"weight_um":"g","cardMD":false},
{"idProduct":3,"name":"ARANCE NAVEL","title":"ARANCE NAVEL","sotto_titolo":"","brand":"","price":2.38,"priceOff":2.38,"weight":2000.00,"weight_um":"g","cardMD":true}];
var originalWidth = 100;
</script>`;

// sono Mr. Wolf: risolvo problemi
test('MD: dati del volantino dalla pagina', () => {
  const dati = datiMdDaHtml(htmlMd);
  assert.equal(dati.length, 3);
  const p = prodottiMd(dati, '2026-12-13T21:59:00.000Z');
  assert.equal(p[0].nome, 'GRANA PADANO RISERVA oltre 20 mesi');
  assert.equal(p[0].prezzo, 12.79);
  assert.equal(p[0].prezzoPieno, 19.15);
  assert.equal(p[0].formato, '1 kg');
  assert.equal(p[1].marca, 'LA FATTORIA');
  assert.equal(p[1].formato, '100 g');
  assert.equal(p[2].inOfferta, false);
  assert.match(p[2].nome, /Buona Spesa Card/);
  // passano i controlli generali del catalogo
  const c = completa(p, { insegna: 'MD', rilevatoIl: oggi.toISOString() });
  assert.equal(c.length, 3);
  assert.equal(c[1].prezzoUnitario, 12.9);
});

test('Unes: prodotti della lista del volantino', () => {
  const dati = [
    { name: 'Brescia Latte di Centrale Parzialmente Scremato U.H.T. a lunga conservazione 1000 ml', brand: 'Brescia', unit: 'l', weight: '1',
      priceValue: 1.69, discountedPrice: { value: '0,89', currencyIso: '€' }, url: '/products/81299',
      promotionMP_0186: { endDate: '15/12', startDate: '02/12', tag: '-€0.80' } },
    { name: 'Arance Navel, 1.5 kg', brand: 'ORTOFIN', unit: 'kg', weight: '1,5', priceValue: 2.69,
      discountedPrice: { value: '2,29' }, promotionMP_0186: { endDate: '15/12' } },
    { name: 'Clementine con Foglia Bauletto', brand: '', unit: 'g', weight: '1', priceValue: 3.78, discountedPrice: null }
  ];
  const p = prodottiUnes(dati, oggi);
  assert.equal(p.length, 3);
  assert.equal(p[0].prezzo, 0.89);
  assert.equal(p[0].prezzoPieno, 1.69);
  assert.equal(p[0].validoFino.slice(0, 10), '2026-12-15');
  assert.equal(p[0].url, 'https://www.unes.it/products/81299');
  assert.equal(p[0].formato, null); // già nel nome
  assert.equal(p[1].formato, null);
  assert.equal(p[2].inOfferta, false);
  assert.equal(p[2].prezzo, 3.78);
  assert.equal(p[2].formato, null); // "1 g" = peso non indicato, non 1 grammo
});

// Pagina del negozio Esselunga (struttura del 13/12/2026)
const htmlNegozio = `
<div class="card"><h3>Concorso di Natale - 2° Appuntamento</h3><p>Dal 14 al 24 Dicembre</p><span>In arrivo</span>
<a class="flyer-btn" data-type="sfoglia" href="/it-it/promozioni/volantini/volantino.concorso-di-natale.2026.5.9f2un4q2.ss.1.html">Sfoglia il volantino</a></div>
<div class="card"><h3>30 40 50</h3><span>Ultimo giorno</span>
<a class="flyer-btn" href="/it-it/promozioni/volantini/volantino.30-40-50.2026.5.W31a7Pi9.ss.1.html">Sfoglia il volantino</a></div>
<div class="card"><h3>La tua spesa completa</h3><span>Altri 19 gg</span>
<a class="flyer-btn" href="/it-it/promozioni/volantini/volantino.la-tua-spesa-completa.2026.5.Lt2p3Za1.ss.1.html">Sfoglia il volantino</a></div>`;

test('Esselunga: volantini del negozio con lo stato', () => {
  const v = volantiniEsselunga(htmlNegozio, oggi);
  assert.equal(v.length, 3);
  assert.equal(v[0].inArrivo, true);
  assert.equal(v[1].inArrivo, false);
  assert.equal(v[1].validoFino.slice(0, 10), '2026-12-13');
  assert.equal(v[2].validoFino.slice(0, 10), '2027-01-01');
  assert.equal(pdfDaPaginaEsselunga('<iframe src="https://www.esselunga.it/cdn/volantini/promozioni-W31a7Pi9/Zona1-SS-Vol1/index.html"></iframe>'),
    'https://www.esselunga.it/cdn/volantini/promozioni-W31a7Pi9/Zona1-SS-Vol1/files/assets/common/downloads/volantino_esselunga.pdf');
});

// Testo estratto da una pagina del PDF Esselunga "Sconti 30% 40% 50%" (elementi separati da " | ")
const pagina = 'SCONTI 30% 40% 50% |   | SURGELATI |  | IL PREZZO BARRATO INDICA IL PREZZO PIÙ BASSO APPLICATO NEI NEGOZI INTERESSATI DALLA PROMOZIONE NEI 30 GIORNI PRECEDENTI L’INIZIO DELLA PROMOZIONE. LA PERCENTUALE | DI SCONTO È CALCOLATA A PARTIRE DA TALE PREZZO. |   | GLI SCONTI FÌDATY SONO RISERVATI AI POSSESSORI DI CARTE FÌDATY |  | CARCIOFI MEZZI | OROGEL |  | surgelati, | 300 g |  | € |   | 4,49 |  | ( | € |   | 14,97 al kg) |  | 40 | 40 | % | % |  | € |   | 2, | 69 |  | ( | € |   | 8,97 al kg) |  | FUNGHI PORCINI | SCHERINI |  | a cubetti, surgelati, | 300 g |  | € |   | 5,65 |  | ( | € |   | 18,83 al kg) |  | 40 | 40 | % | % |  | € |   | 3, | 39 |  | ( | € |   | 11,30 al kg) |  | RISOTTO KNORR |  | 175 g |  | € |   | 1, | 19 |  | ( | € |   | 6,80 al kg) |  | OLIO DI SEMI SAGRÌ | SAGRA |  | Girasole o Frittura, | 1,5 litri |  | € |   | 3,70 |  | ( | € |   | 2,47 al litro) |  | 30 | 30 | % | % |  | € |   | 2, | 59 |  | ( | € |   | 1,73 al litro)';

test('Esselunga: prodotti dal testo del PDF', () => {
  const p = prodottiDaTestoPdf(pagina.split(' | '));
  assert.equal(p.length, 4);
  assert.equal(p[0].nome, 'CARCIOFI MEZZI OROGEL, surgelati, 300 g');
  assert.equal(p[0].prezzo, 2.69);
  assert.equal(p[0].prezzoPieno, 4.49);
  assert.equal(p[1].nome, 'FUNGHI PORCINI SCHERINI, a cubetti, surgelati, 300 g');
  assert.equal(p[2].nome, 'RISOTTO KNORR, 175 g');
  assert.equal(p[2].prezzo, 1.19);
  assert.equal(p[2].inOfferta, false);
  assert.equal(p[3].prezzo, 2.59);
  const c = completa(p, { insegna: 'Esselunga', rilevatoIl: oggi.toISOString() });
  assert.equal(c[0].formato, '300 g');
  assert.equal(c[3].formato, '1.5 litri');
});

// Promozioni "SCONTO DI x €" (catalogo del 14/12/2026): il numero è lo sconto, non il prezzo
test('Esselunga: gli sconti in euro non diventano prezzi', () => {
  const testo = 'MARTINI | rosso o bianco, 1 litro | SCONTO DI | € | 1,00 | SU 1 PEZZO* | APEROL | 70 cl | € | 8,49 | AD ESEMPIO: | TOVAGLIA JOY | fantasie assortite | € | 25,58 | € | 17,90 | SU 75 € DI ACQUISTI | € | 7,90 | PERONI | 6x33 cl | € | 2,99';
  const p = prodottiDaTestoPdf(testo.split(' | '));
  assert.deepEqual(p.map(x => x.nome), ['APEROL, 70 cl', 'TOVAGLIA JOY, fantasie assortite', 'PERONI, 6x33 cl']);
  assert.equal(p[0].prezzo, 8.49);
  assert.equal(p[1].inOfferta, true);
  assert.equal(p[2].prezzo, 2.99);
});

// catalogo del 14/12 13:19: "SCONTO DI" in coda alla descrizione e promozioni sul carrello
test('Esselunga: "SCONTO DI" in qualsiasi punto scarta la riga', () => {
  const testo = 'MARTINI | rosso o bianco, 1 litro SCONTO DI | € | 1,00 | A CAPODANNO SCONTO DI | € | 1,00 | DI SCONTO SU 75 €, Ordina subito | € | 7,90 | PERONI | 6x33 cl | € | 2,99';
  const p = prodottiDaTestoPdf(testo.split(' | '));
  assert.deepEqual(p.map(x => x.nome), ['PERONI, 6x33 cl']);
});
