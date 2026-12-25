# SpesaSmart 21040 — Raccoglitore prezzi (fase 1)

Visita i siti delle 12 insegne nel raggio di 10 km da Gornate Olona, legge prezzi e offerte
**senza API e senza AI**, e pubblica un unico file `data/catalogo.json` che l'app legge (fase 2).

## Quando gira

GitHub avvia le esecuzioni programmate con ritardi anche di 5-6 ore e a volte le salta. Per questo il
workflow ha molti "inviti" (ogni ora di notte e di giorno) e `orario.mjs` decide ogni volta, in base al
catalogo pubblicato su `main`:

- **Giro completo** appena possibile dopo l'1:00 italiana, se oggi non è ancora stato fatto (dura circa
  20 minuti): tutte le insegne attive, pagine offerte e ricerca dei prodotti di `prodotti.txt`.
  Se tutti gli inviti notturni arrivano in ritardo, lo recupera il primo invito del giorno.
- **Giri rapidi** tra le 9:00 e le 22:00, quando l'ultimo catalogo ha più di 2 ore e mezza: solo le
  insegne il cui volantino si legge come dati (MD, Unes, Esselunga, Penny, Eurospin, Iper). Durano pochi
  minuti e colgono le offerte che cambiano durante la giornata. Le altre insegne restano quelle del giro completo.
- Avviando il workflow a mano (*Run workflow*) si fa sempre quello che si sceglie.
- L'app scarica da sola l'ultimo catalogo all'apertura, quando ci si torna e ogni 30 minuti.

## Come legge i prezzi

Su ogni pagina prova quattro metodi e unisce i risultati:

1. **Dati strutturati** (schema.org `Product/Offer`) che molti negozi online inseriscono per Google.
2. **JSON incorporati** nella pagina (`__NEXT_DATA__`, `__NUXT__` e simili).
3. **Risposte JSON** che la pagina scarica mentre si carica (es. i risultati di ricerca).
4. **Schede prodotto**: trova i prezzi in euro sulla pagina e risale al nome del prodotto.

Lettori dedicati, che leggono il volantino ufficiale come dati (verificati il 13/12/2026):

| Insegna | Fonte |
|---|---|
| Penny | pagina `/offerte` (dati Nuxt incorporati) |
| Eurospin | elenco prodotti in offerta del sito, pagina per pagina |
| Iper | volantino digitale del punto vendita di Varese (risposte JSON) |
| MD | sfogliatore del punto vendita di Venegono Inferiore: la pagina del volantino contiene tutti i prodotti (`var data = [...]`) |
| Unes / U2 | "Lista prodotti" del volantino di Fagnano Olona, caricata 12 alla volta con "Carica altri" |
| Esselunga | pagina dei volantini del negozio di Venegono Inferiore → PDF ufficiale di ogni volantino in corso, che è fatto di testo (non immagini); si salta quelli "In arrivo" e la scadenza viene da "Altri N gg" / "Ultimo giorno" |

Se cambia il punto vendita di riferimento, si cambiano gli indirizzi in `insegne.mjs`
(`sfogliatore` per MD, `offerte` per Unes, `paginaNegozio` per Esselunga).

Ogni pagina e ogni file si prova due volte prima di arrendersi (errori di rete, risposte 429/5xx).

Per le altre insegne:
- apre la home e le pagine **offerte / volantino** (le trova da sola seguendo i link);
- se l'insegna ha la spesa online, **cerca i prodotti** di `prodotti.txt` uno per uno
  (si leggono solo i prodotti che ti servono, non l'intero catalogo).

Regole di cortesia: rispetta `robots.txt`, fa una pausa di 2,5–4 secondi tra le pagine e gira
una volta al giorno. Se un'insegna non restituisce nulla, si tengono i suoi dati del giro
precedente (fino a 14 giorni). Quando un'offerta scade, o il volantino manca, il prodotto resta al
**prezzo normale** (quello pieno barrato del volantino) per 60 giorni, con la data in cui è stato visto (`normali.mjs`).

## Messa in funzione su GitHub (una volta sola)

1. Crea un repository **pubblico** su GitHub (es. `spesasmart-21040`) e carica tutto il contenuto
   dello zip, cartella `.github` compresa.
2. In *Settings → Actions → General → Workflow permissions* scegli **Read and write permissions**.
3. In *Actions* apri **Raccolta prezzi SpesaSmart** → **Run workflow**, spunta **diagnosi** e avvia.
4. A fine esecuzione trovi il rapporto nella pagina dell'esecuzione e il file `data/catalogo.json`
   aggiornato nel repository.
5. Nell'app: ⚙️ accanto a "Prezzi dai siti" → incolla
   `https://raw.githubusercontent.com/TUO-UTENTE/spesasmart-21040/main/data/catalogo.json`
   → **Salva e carica**.

Da lì in poi la raccolta parte da sola ogni giorno alle 6:30 (ora italiana): prezzi pronti verso le 8:00.

## Primo giro: taratura

Al primo giro alcune insegne renderanno poco (siti che chiedono il punto vendita, volantini
fatti di sole immagini, protezioni anti-bot). Con l'opzione **diagnosi** l'esecuzione salva, per
ogni pagina visitata, l'HTML, uno screenshot, le risposte JSON e i prodotti trovati: scarica lo
zip **diagnosi** dalla pagina dell'esecuzione e usalo per correggere `insegne.mjs`
(URL delle offerte, URL di ricerca, CAP).

## File

| File | A cosa serve |
|---|---|
| `insegne.mjs` | indirizzi e modalità per ciascuna insegna: è il file da ritoccare |
| `prodotti.txt` | prodotti abituali da cercare (dall'app: ⚙️ → *Copia lista per il raccoglitore*) |
| `raccogli.mjs` | programma principale |
| `lettori.mjs` | lettori dedicati dei volantini (Penny, Eurospin, Iper, MD, Unes, Esselunga) |
| `pdf.mjs` | testo dei volantini in PDF (pdf.js, senza browser) |
| `estrattori.mjs`, `dom.mjs` | lettura prezzi, formati, prezzo al kg/l, date di validità |
| `robots.mjs` | rispetto di robots.txt |
| `test/` | test automatici (`npm test`) |

## Uso sul PC (facoltativo)

```
cd raccoglitore
npm install
npx playwright install chromium
node raccogli.mjs --solo=Tigros,Lidl --diagnosi
node raccogli.mjs --rapida            # solo i volantini letti come dati
```

## Insegne senza raccolta automatica

**Acqua e Sapone** e **Bennet** rispondono "403 Access Denied" ai programmi automatici: è una scelta dei
loro siti e il raccoglitore la rispetta (nessun trucco per aggirarla). I loro prezzi si inseriscono a mano
o con la lettura OCR del volantino nell'app.

## Nota

I dati raccolti sono per uso personale. Le condizioni d'uso dei singoli siti possono limitare
la raccolta automatica: leggile prima di estendere la frequenza o di condividere il catalogo.
