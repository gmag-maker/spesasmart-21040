# SpesaSmart 21040 — Raccoglitore prezzi (fase 1)

Visita i siti delle 12 insegne nel raggio di 10 km da Gornate Olona, legge prezzi e offerte
**senza API e senza AI**, e pubblica un unico file `data/catalogo.json` che l'app legge (fase 2).

## Come legge i prezzi

Su ogni pagina prova quattro metodi e unisce i risultati:

1. **Dati strutturati** (schema.org `Product/Offer`) che molti negozi online inseriscono per Google.
2. **JSON incorporati** nella pagina (`__NEXT_DATA__`, `__NUXT__` e simili).
3. **Risposte JSON** che la pagina scarica mentre si carica (es. i risultati di ricerca).
4. **Schede prodotto**: trova i prezzi in euro sulla pagina e risale al nome del prodotto.

Per ogni insegna:
- apre la home e le pagine **offerte / volantino** (le trova da sola seguendo i link);
- se l'insegna ha la spesa online, **cerca i prodotti** di `prodotti.txt` uno per uno
  (si leggono solo i prodotti che ti servono, non l'intero catalogo).

Regole di cortesia: rispetta `robots.txt`, fa una pausa di 2,5–4 secondi tra le pagine e gira
una volta al giorno. Se un'insegna non restituisce nulla, si tengono i suoi dati del giro
precedente (fino a 14 giorni). Le offerte scadute vengono tolte.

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

Da lì in poi la raccolta parte da sola ogni giorno alle 7:30 (ora italiana): prezzi pronti per le 8:00.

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
| `estrattori.mjs`, `dom.mjs` | lettura prezzi, formati, prezzo al kg/l, date di validità |
| `robots.mjs` | rispetto di robots.txt |
| `test/` | test automatici (`npm test`) |

## Uso sul PC (facoltativo)

```
cd raccoglitore
npm install
npx playwright install chromium
node raccogli.mjs --solo=Tigros,Lidl --diagnosi
```

## Nota

I dati raccolti sono per uso personale. Le condizioni d'uso dei singoli siti possono limitare
la raccolta automatica: leggile prima di estendere la frequenza o di condividere il catalogo.
