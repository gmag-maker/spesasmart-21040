# SpesaSmart

Confronta i prezzi di supermercati, ipermercati, discount e negozi casa e cura della persona
vicini a te, e calcola il giro spesa più conveniente contando anche i km. Gratis, senza chiavi a pagamento.

## Come funziona

- **Posizione**: GPS del telefono. I negozi vicini arrivano da OpenStreetMap (servizio gratuito).
  Senza GPS si usa l'elenco della zona 21040 (Gornate Olona).
- **Prezzi**: `data/catalogo.json`, aggiornato dal raccoglitore (`raccoglitore/`) con GitHub Actions:
  giro completo ogni giorno alle 6:30 (dura circa 1 ora e mezza: prezzi pronti verso le 8:00) e giri rapidi dei volantini alle
  10:40, 13:40, 16:40 e 19:40. L'app scarica da sola l'ultimo catalogo all'apertura, al ritorno
  nell'app e ogni 30 minuti. I prezzi si possono anche inserire a mano.
- **Giro spesa**: sceglie fino a 4 negozi, l'ordine di visita e cosa comprare in ciascuno,
  minimizzando spesa + km × costo al km. Il percorso si apre in Google Maps.
- **Lista comune**: "Crea lista comune" genera un link segreto da mandare (es. su WhatsApp);
  chi lo apre usa la stessa lista, aggiornata ogni 10 secondi. I dati stanno su Supabase
  (piano gratuito, progetto `spesasmart`): tabella `liste`, leggibile solo con il codice
  tramite le funzioni `leggi_lista` e `salva_lista`. Chi ha il link può modificare la lista.
- **Foto della lista** (facoltativa): con una chiave Gemini del piano gratuito e il server avviato.
  Sulla versione pubblicata su GitHub Pages la lista si scrive a mano.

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

Per la lettura della foto copia `.env.example` in `.env` e metti la tua `GEMINI_API_KEY`.

## Raccoglitore prezzi

Istruzioni in `raccoglitore/LEGGIMI.md`.
