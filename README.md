# Ersilia Smart

Confronta i prezzi di supermercati, ipermercati, discount e negozi casa e cura della persona
vicini a te, e calcola il giro spesa più conveniente. Gratis, senza chiavi a pagamento.

## Come funziona

- **Posizione**: GPS del telefono. I negozi vicini arrivano da OpenStreetMap (servizio gratuito).
  Senza GPS si usa l'elenco della zona 21040 (Gornate Olona).
- **Prezzi**: `data/catalogo.json`, aggiornato dal raccoglitore (`raccoglitore/`) con GitHub Actions:
  giro completo ogni notte, appena possibile dopo l'1:00 (dura circa 20 minuti), e giri rapidi dei
  volantini ogni 2 ore e mezza circa tra le 9:00 e le 22:00. GitHub avvia le esecuzioni programmate
  con ritardi anche di ore: per questo ci sono molti "inviti" e ognuno decide da sé cosa fare in base
  allo stato del catalogo (`raccoglitore/orario.mjs`). L'app scarica da sola l'ultimo catalogo
  all'apertura, al ritorno nell'app e ogni 30 minuti. I prezzi si possono anche inserire a mano.
- **Insegne bloccate**: Tigros e Carrefour (da dicembre 2026), Bennet e Acqua e Sapone rifiutano le
  visite automatiche dai server di GitHub (protezione anti-bot). Il raccoglitore non la aggira: tiene
  i prezzi dell'ultima raccolta riuscita per 14 giorni (la data è in "Dettaglio insegne").
- **Giro spesa**: sceglie fino a 4 negozi, l'ordine di visita e cosa comprare in ciascuno,
  minimizzando la sola spesa; i km sono indicati ma non entrano nel costo. Il percorso si apre in Google Maps.
- **Lista comune**: "Crea lista comune" genera un link segreto da mandare (es. su WhatsApp);
  chi lo apre usa la stessa lista, aggiornata ogni 10 secondi. I dati stanno su Supabase
  (piano gratuito, progetto `spesasmart`): tabella `liste`, leggibile solo con il codice
  tramite le funzioni `leggi_lista` e `salva_lista`. Chi ha il link può modificare la lista.
- **Foto della lista**: la scrittura a mano si legge sul telefono, senza chiave, e si controlla prima
  di usarla. La foto non lascia il telefono. Il lettore (modelli PP-OCRv6 di PaddleOCR, licenza
  Apache 2.0, alleggeriti con `strumenti/alleggerisci_modelli.py`) si scarica al primo uso, circa 25 MB,
  poi funziona anche senza connessione; se il telefono non lo regge si usa tesseract.js.

## Pubblicazione gratuita su GitHub Pages

1. *Settings → Pages → Build and deployment → Source*: scegli **GitHub Actions**.
2. A ogni modifica su `main` il workflow **Pubblica app su GitHub Pages** ricostruisce l'app.
3. L'indirizzo è `https://gmag-maker.github.io/spesasmart-21040/`. Sul telefono aprilo e
   scegli *Aggiungi a schermata Home* per installarla.

## Sul PC

```
npm install
npm run dev
```

Il server ha ancora l'indirizzo `/api/parse-list` (Gemini), ma l'app non lo usa più.

## Raccoglitore prezzi

Istruzioni in `raccoglitore/LEGGIMI.md`.
