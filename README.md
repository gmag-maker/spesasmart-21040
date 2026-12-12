<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/8b9917d0-2609-403b-817c-35b8c097edbe

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Prezzi dai siti dei supermercati (senza API)

- `raccoglitore/` — fase 1: raccoglie prezzi e offerte dai siti delle 12 insegne e scrive `data/catalogo.json`.
  Istruzioni in `raccoglitore/LEGGIMI.md`.
- `.github/workflows/raccolta-prezzi.yml` — esegue la raccolta lunedì, mercoledì e venerdì.
- `src/catalogo.ts` — fase 2: l'app carica il catalogo e abbina i prodotti della lista
  (il prezzo inserito a mano prevale se è più recente).
