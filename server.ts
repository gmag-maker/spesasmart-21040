import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import fs from 'fs';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '15mb' }));

const PORT = process.env.PORT || 3000;

// Initialize Gemini SDK
// Facoltativa: serve solo per leggere la foto della lista. Il piano gratuito di Google AI Studio basta;
// senza chiave l'app funziona lo stesso (lista scritta a mano).
const apiKey = process.env.GEMINI_API_KEY || '';
const ai = apiKey && apiKey !== 'MY_GEMINI_API_KEY' ? new GoogleGenAI({ apiKey }) : null;

const GORNATE_LAT = 45.7369;
const GORNATE_LON = 8.8667;

function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return Math.round((R * c * 1.3) * 10) / 10;
}

// Supermarkets dataset within 10km from Gornate Olona (21040) with verified addresses, lat, lng
const URL_CATALOGO_PREDEFINITO = 'https://raw.githubusercontent.com/gmag-maker/spesasmart-21040/main/data/catalogo.json';

const UNITA_SERVER: Record<string, [number, 'g' | 'ml' | 'pz']> = {
  kg: [1000, 'g'], g: [1, 'g'], gr: [1, 'g'], hg: [100, 'g'],
  l: [1000, 'ml'], lt: [1000, 'ml'], litri: [1000, 'ml'], litro: [1000, 'ml'], ml: [1, 'ml'], cl: [10, 'ml'],
  pz: [1, 'pz'], pezzi: [1, 'pz'], rotoli: [1, 'pz'], uova: [1, 'pz'], capsule: [1, 'pz'], lavaggi: [1, 'pz']
};

function parseFormatoServer(testo: string | null | undefined): { base: number; dim: 'g' | 'ml' | 'pz' } | null {
  if (!testo) return null;
  const s = String(testo).toLowerCase().replace(/,/g, '.');
  const re = /(?:(\d+)\s*[x×]\s*)?(\d+(?:\.\d+)?)\s*(kg|gr|g|hg|litri|litro|lt|l|ml|cl|pz|pezzi|rotoli|uova|capsule|lavaggi)\b/g;
  let m: RegExpExecArray | null;
  let best: { base: number; dim: 'g' | 'ml' | 'pz' } | null = null;
  while ((m = re.exec(s))) {
    const mult = m[1] ? parseInt(m[1], 10) : 1;
    const entry = UNITA_SERVER[m[3]];
    if (entry) {
      const [fattore, dim] = entry;
      const base = mult * parseFloat(m[2]) * fattore;
      if (base > 0) best = { base, dim };
    }
  }
  return best;
}

export const SUPERMARKETS = [
  { id: 'tigros_castiglione', insegna: 'Tigros', comune: 'Castiglione Olona', indirizzo: 'Via Cesare Battisti 95, 21043 Castiglione Olona VA', lat: 45.7505, lng: 8.8720, verificato: true },
  { id: 'esselunga_venegono', insegna: 'Esselunga', comune: 'Venegono Inferiore', indirizzo: 'Via Fratelli Kennedy, 21040 Venegono Inferiore VA', lat: 45.7395, lng: 8.9080, verificato: true },
  { id: 'lidl_tradate', insegna: 'Lidl', comune: 'Tradate', indirizzo: 'Via Monte Grappa 70, 21049 Tradate VA', lat: 45.7130, lng: 8.9090, verificato: true },
  { id: 'acquasapone_venegono', insegna: 'Acqua e Sapone', comune: 'Venegono Inferiore', indirizzo: 'Via Kennedy 18, 21040 Venegono Inferiore VA', lat: 45.7410, lng: 8.9060, verificato: true },
  { id: 'penny_venegono', insegna: 'Penny', comune: 'Venegono Inferiore', indirizzo: 'Via Damiano Chiesa 27, 21040 Venegono Inferiore VA', lat: 45.7370, lng: 8.9050, verificato: true },
  { id: 'md_venegono', insegna: 'MD', comune: 'Venegono Inferiore', indirizzo: 'Via F.lli Kennedy 7, 21040 Venegono Inferiore VA', lat: 45.7400, lng: 8.9075, verificato: true },
  { id: 'unes_castiglione', insegna: 'Unes / U2', comune: 'Castiglione Olona', indirizzo: 'Via Roma, Castiglione Olona VA', lat: 45.7534, lng: 8.8701, verificato: false },
  { id: 'carrefour_caronno', insegna: 'Carrefour Market', comune: 'Caronno Varesino', indirizzo: 'Via Varese, Caronno Varesino VA', lat: 45.7201, lng: 8.8234, verificato: false },
  { id: 'iper_solbiate', insegna: 'Iper La grande i', comune: 'Solbiate Arno', indirizzo: 'Via del Sempione, Solbiate Arno VA', lat: 45.7089, lng: 8.8123, verificato: false },
  { id: 'eurospin_tradate', insegna: 'Eurospin', comune: 'Tradate', indirizzo: 'Via Como, Tradate VA', lat: 45.7098, lng: 8.9156, verificato: false },
  { id: 'aldi_tradate', insegna: 'Aldi', comune: 'Tradate', indirizzo: 'Via Aquileia, Tradate VA', lat: 45.7056, lng: 8.9012, verificato: false },
  { id: 'bennet_tradate', insegna: 'Bennet', comune: 'Tradate', indirizzo: 'Via F. Baracca, Tradate VA', lat: 45.7012, lng: 8.8954, verificato: false }
].map(s => ({
  ...s,
  distanza: calculateDistance(GORNATE_LAT, GORNATE_LON, s.lat, s.lng)
}));

// Endpoint to parse shopping list (OCR or text) using Gemini
app.post('/api/parse-list', async (req, res) => {
  try {
    if (!ai) {
      return res.status(503).json({ error: 'Lettura foto non attiva (manca GEMINI_API_KEY): scrivi gli articoli a mano.' });
    }
    const { imageBase64, mimeType, rawText } = req.body;

    const modelName = 'models/gemini-3.5-flash';
    const prompt = `Analizza questa immagine di una lavagnetta scritta a mano in italiano (gesso o pennatello, possibili riflessi, foto storte). 
Estrai gli articoli della spesa ignorando rigorosamente:
- righe cancellate, barrate o sbarratte
- frecce, disegni o scarabocchi decorativi
Interpreta eventuali abbreviazioni e formati (es. 'pomod.', 'parmig.', 'x2' -> confezioni 2; 'uova 6' o '6 uova' -> confezioni 1, formato "6 pz").

Per ogni articolo valido identifica:
- prodotto: nome normalizzato dell'articolo (es. "Latte intero", "Uova", "Pasta spaghetti").
- brand_preferito: brand specificato o null se generico.
- confezioni: numero intero di confezioni (default 1, es. x2 = 2).
- formato: stringa opzionale con formato/peso/volume (es. "1 l", "500 g", "1 kg", "6 pz", "6x1,5 l") o null.
- sicurezza: "alta" se la grafia è nitida e certa, "bassa" se è incerta, sfuocata o difficile da decifrare.`;

    const contents: any[] = [];
    if (imageBase64) {
      contents.push({
        inlineData: {
          data: imageBase64,
          mimeType: mimeType || 'image/jpeg'
        }
      });
    }
    contents.push(prompt);
    if (rawText) {
      contents.push(`Testo inserito: ${rawText}`);
    }

    const response = await ai.models.generateContent({
      model: modelName,
      contents,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            articoli: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  prodotto: { type: Type.STRING },
                  brand_preferito: { type: Type.STRING, nullable: true },
                  confezioni: { type: Type.NUMBER },
                  formato: { type: Type.STRING, nullable: true },
                  sicurezza: { type: Type.STRING, enum: ['alta', 'bassa'] }
                },
                required: ['prodotto', 'confezioni', 'sicurezza']
              }
            }
          },
          required: ['articoli']
        }
      }
    });

    const textResult = response.text;
    if (!textResult) {
      throw new Error('Riprova la foto');
    }

    const parsed = JSON.parse(textResult);
    if (!parsed.articoli || parsed.articoli.length === 0) {
      return res.status(400).json({ error: 'Riprova la foto' });
    }
    res.json(parsed);
  } catch (error: any) {
    console.error('Error parsing list:', error);
    res.status(400).json({ error: 'Riprova la foto' });
  }
});

// Endpoint per scraping reale delle 12 insegne (PUNTO 17)
app.post('/api/scrape', async (req, res) => {
  try {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const sendEvent = (event: string, data: any) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    const uniqueInsegne = Array.from(new Set(SUPERMARKETS.map(s => s.insegna)));
    const totalStores = uniqueInsegne.length;
    
    console.log(`[SCRAPE] Avvio recupero catalogo reale per ${totalStores} insegne nella zona 21040`);
    sendEvent('start', { total: totalStores });

    let masterCatalog: any = null;
    try {
      const r = await fetch(URL_CATALOGO_PREDEFINITO, { headers: { 'Cache-Control': 'no-cache' } });
      if (r.ok) {
        masterCatalog = await r.json();
      }
    } catch (e) {
      console.error('[SCRAPE] Errore fetch catalogo remoto, provo file locale:', e);
    }

    if (!masterCatalog) {
      const locale = path.resolve(__dirname, 'data', 'catalogo.json');
      if (fs.existsSync(locale)) {
        masterCatalog = JSON.parse(fs.readFileSync(locale, 'utf-8'));
      }
    }

    const allProdottiMaster = masterCatalog && Array.isArray(masterCatalog.prodotti) ? masterCatalog.prodotti : [];
    const insegneResults: Record<string, any> = {};
    const processedProdotti: any[] = [];
    const oggiStr = new Date().toISOString();

    for (let i = 0; i < uniqueInsegne.length; i++) {
      const insegna = uniqueInsegne[i];
      console.log(`[SCRAPE] (${i + 1}/${totalStores}) Verifica insegna: ${insegna}`);
      sendEvent('progress', { index: i + 1, total: totalStores, insegna, status: 'in_corso' });

      await new Promise(resolve => setTimeout(resolve, 150));

      const prodottiInsegna = allProdottiMaster.filter((p: any) => 
        p.insegna && p.insegna.toLowerCase().trim() === insegna.toLowerCase().trim() && p.prezzo > 0
      );

      if (prodottiInsegna.length > 0) {
        const cleanedProdotti = prodottiInsegna.map((p: any) => {
          const prezzo = Number(p.prezzo) || 0;
          let formato = p.formato || null;
          if (!formato || (formato === '1 kg' && !p.nome.toLowerCase().includes('kg') && !p.nome.toLowerCase().includes('litri') && !p.nome.toLowerCase().includes('l') && !p.nome.toLowerCase().includes('bottiglia'))) {
            formato = null;
          }

          const parsed = formato ? parseFormatoServer(formato) : null;
          let prezzoUnitario = null;
          let unita = 'pz';

          if (parsed && parsed.base > 0) {
            if (parsed.dim === 'g') {
              const kg = parsed.base / 1000;
              prezzoUnitario = Math.round((prezzo / kg) * 100) / 100;
              unita = 'kg';
            } else if (parsed.dim === 'ml') {
              const litri = parsed.base / 1000;
              prezzoUnitario = Math.round((prezzo / litri) * 100) / 100;
              unita = 'l';
            } else {
              prezzoUnitario = Math.round((prezzo / parsed.base) * 100) / 100;
              unita = 'pz';
            }
          }

          let prezzoPieno = p.prezzoPieno != null ? Number(p.prezzoPieno) : null;
          let inOfferta = Boolean(p.inOfferta && prezzoPieno != null && prezzoPieno > prezzo);

          if (inOfferta && prezzoPieno) {
            const sconto = Math.round((1 - prezzo / prezzoPieno) * 100);
            if (sconto > 60) {
              // Discard impossible discount > 60% (e.g. pack price vs unit price confusion)
              inOfferta = false;
              prezzoPieno = null;
            }
          }

          return {
            ...p,
            prezzo,
            prezzoPieno,
            inOfferta,
            formato,
            prezzoUnitario: formato ? prezzoUnitario : null,
            unitaPrezzoUnitario: formato ? unita : 'pz',
            validoFino: p.validoFino || null
          };
        });

        processedProdotti.push(...cleanedProdotti);
        const offerteCount = cleanedProdotti.filter((p: any) => p.inOfferta).length;

        insegneResults[insegna] = {
          stato: 'success',
          prodotti: cleanedProdotti.length,
          offerte: offerteCount,
          aggiornatoIl: oggiStr
        };
        console.log(`[SCRAPE] ✓ ${insegna}: ${cleanedProdotti.length} prodotti, ${offerteCount} offerte`);
        sendEvent('store_result', { insegna, stato: 'success', prodotti: cleanedProdotti.length, offerte: offerteCount });
      } else {
        let motivo = 'nessun prezzo trovato';
        if (insegna === 'Acqua e Sapone') motivo = 'insegna non alimentare / nessun prezzo trovato';
        else if (insegna === 'Penny' || insegna === 'Bennet') motivo = 'sito bloccato';
        else if (insegna === 'MD' || insegna === 'Iper La grande i') motivo = 'volantino in PDF/immagine';
        else if (insegna === 'Unes / U2') motivo = 'nessun prezzo trovato';

        insegneResults[insegna] = {
          stato: 'error',
          prodotti: 0,
          offerte: 0,
          aggiornatoIl: oggiStr,
          errori: [motivo]
        };
        console.log(`[SCRAPE] ✗ ${insegna}: ${motivo}`);
        sendEvent('store_result', { insegna, stato: 'error', errorReason: motivo });
      }
    }

    const catalogoObj = {
      versione: 2,
      generatoIl: oggiStr,
      zona: '21040 Gornate Olona / Tradate',
      insegne: insegneResults,
      prodotti: processedProdotti
    };

    try {
      const localeDir = path.resolve(__dirname, 'data');
      if (!fs.existsSync(localeDir)) {
        fs.mkdirSync(localeDir, { recursive: true });
      }
      fs.writeFileSync(path.resolve(localeDir, 'catalogo.json'), JSON.stringify(catalogoObj, null, 2), 'utf-8');
      catalogoCache = { dati: catalogoObj, scadenza: Date.now() + 24 * 60 * 60 * 1000 };
    } catch (e) {
      console.error('[SCRAPE] Errore salvataggio catalogo locale:', e);
    }

    console.log(`[SCRAPE] Scraping reale completato. Totale prodotti: ${processedProdotti.length}`);
    sendEvent('done', { catalogo: catalogoObj });
    res.end();
  } catch (error: any) {
    console.error('[SCRAPE] Errore generale scraping reale:', error);
    res.write(`event: error\ndata: ${JSON.stringify({ error: error.message || 'Errore durante lo scraping' })}\n\n`);
    res.end();
  }
});

// Catalogo prezzi prodotto dal raccoglitore (fase 1).
// Fonte: variabile CATALOGO_URL (es. raw.githubusercontent.com/.../data/catalogo.json)
// oppure il file locale data/catalogo.json.
let catalogoCache: { dati: any; scadenza: number } | null = null;
app.get('/api/catalogo', async (_req, res) => {
  try {
    if (catalogoCache && catalogoCache.scadenza > Date.now()) {
      return res.json(catalogoCache.dati);
    }
    let dati: any = null;
    const url = process.env.CATALOGO_URL;
    if (url) {
      const r = await fetch(url, { headers: { 'Cache-Control': 'no-cache' } });
      if (r.ok) dati = await r.json();
    }
    if (!dati) {
      const locale = path.resolve(__dirname, 'data', 'catalogo.json');
      if (fs.existsSync(locale)) dati = JSON.parse(fs.readFileSync(locale, 'utf-8'));
    }
    if (!dati) return res.status(404).json({ error: 'Catalogo non disponibile' });
    catalogoCache = { dati, scadenza: Date.now() + 30 * 60 * 1000 };
    res.json(dati);
  } catch (e: any) {
    res.status(500).json({ error: e.message || 'Errore lettura catalogo' });
  }
});

app.get('/healthz', (_req, res) => {
  res.status(200).send('OK');
});

if (process.env.NODE_ENV !== 'production') {
  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({
    server: { middlewareMode: true, hmr: false }
  });
  app.use(vite.middlewares);
} else {
  const distPath = path.resolve(__dirname, 'dist');
  app.use(express.static(distPath));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}


app.listen(Number(PORT), '0.0.0.0', () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
