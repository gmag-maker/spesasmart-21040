import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import fs from 'fs';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '15mb' }));

const PORT = process.env.PORT || 3000;

// Initialize Gemini SDK
const apiKey = process.env.GEMINI_API_KEY || '';
const ai = new GoogleGenAI({ apiKey });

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

// Cache setup
interface CacheEntry {
  itemData: any;
  fonti: Array<{ title: string; uri: string }>;
  expiresAt: number;
}

const CACHE_FILE = path.resolve(__dirname, 'cache-prezzi.json');
let priceCache = new Map<string, CacheEntry>();

try {
  if (fs.existsSync(CACHE_FILE)) {
    const raw = fs.readFileSync(CACHE_FILE, 'utf-8');
    const obj = JSON.parse(raw);
    for (const [k, v] of Object.entries(obj)) {
      priceCache.set(k, v as CacheEntry);
    }
  }
} catch (e) {
  // ignore
}

function saveCache() {
  try {
    const obj = Object.fromEntries(priceCache.entries());
    fs.writeFileSync(CACHE_FILE, JSON.stringify(obj, null, 2), 'utf-8');
  } catch (e) {
    // ignore
  }
}

function normalizeKey(insegna: string, prodotto: string, brand?: string | null, formato?: string | null) {
  const normProd = (prodotto || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const normBrand = (brand || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const normFormato = (formato || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const normIns = (insegna || '').toLowerCase().trim();
  return `${normIns}___${normProd}___${normBrand}___${normFormato}`;
}

function getExpiryTime(tipo: string, dataOfferta?: string | null) {
  const now = Date.now();
  const twentyFourHours = 24 * 60 * 60 * 1000;
  let expiry = now + twentyFourHours;

  if (tipo === 'rilevato' && dataOfferta) {
    const match = dataOfferta.match(/(\d{1,2})\/(\d{1,2})/);
    if (match) {
      const day = parseInt(match[1], 10);
      const month = parseInt(match[2], 10) - 1;
      const currentYear = new Date().getFullYear();
      const targetDate = new Date(currentYear, month, day, 23, 59, 59);
      if (targetDate.getTime() > now) {
        expiry = Math.min(expiry, targetDate.getTime());
      }
    }
  }
  return expiry;
}

// Endpoint to parse shopping list (OCR or text) using Gemini
app.post('/api/parse-list', async (req, res) => {
  try {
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

// Endpoint to compare prices across supermarkets with 24h cache & verified addresses / lat / lng (PUNTO 12: 3 parallel groups of 4 stores)
app.post('/api/compare-prices', async (req, res) => {
  try {
    const { articoli, forceRefresh } = req.body;
    if (!articoli || !Array.isArray(articoli) || articoli.length === 0) {
      return res.status(400).json({ error: 'Nessun articolo fornito' });
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const sendEvent = (event: string, data: any) => {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    // Find closest store per insegna
    const closestStorePerInsegna = new Map<string, typeof SUPERMARKETS[0]>();
    SUPERMARKETS.forEach(s => {
      if (!closestStorePerInsegna.has(s.insegna) || s.distanza < closestStorePerInsegna.get(s.insegna)!.distanza) {
        closestStorePerInsegna.set(s.insegna, s);
      }
    });
    const uniqueInsegne = Array.from(closestStorePerInsegna.values());

    // Split uniqueInsegne into groups of 4
    const groups: (typeof uniqueInsegne)[] = [];
    for (let i = 0; i < uniqueInsegne.length; i += 4) {
      groups.push(uniqueInsegne.slice(i, i + 4));
    }

    const allConfronti: any[] = [];
    const allFonti: any[] = [];
    const insegneNonVerificate = new Set<string>();
    const now = Date.now();

    let totalInputTokens = 0;
    let totalOutputTokens = 0;
    let totalSearchQueries = 0;
    let finishedGroups = 0;

    sendEvent('progress', { current: 0, total: groups.length });

    const groupPromises = groups.map((group, groupIdx) => {
      return (async () => {
        let groupAllCached = !forceRefresh;
        const cachedGroupItems: any[] = [];

        group.forEach(store => {
          articoli.forEach((art: any) => {
            const cacheKey = normalizeKey(store.insegna, art.prodotto, art.brand_preferito, art.formato);
            const entry = priceCache.get(cacheKey);
            if (entry && entry.expiresAt > now) {
              cachedGroupItems.push({ ...entry.itemData, articolo_id: art.id });
              if (entry.fonti) {
                allFonti.push(...entry.fonti);
              }
            } else {
              groupAllCached = false;
            }
          });
        });

        if (groupAllCached && cachedGroupItems.length === group.length * articoli.length) {
          return { success: true, items: cachedGroupItems, fonti: [], cached: true };
        }

        const currentDateita = new Date().toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' });
        const storesList = group.map(s => `- Insegna: "${s.insegna}", Comune: ${s.comune}, Indirizzo: ${s.indirizzo}, Distanza: ${s.distanza} km`).join('\n');
        const itemsList = articoli.map((a: any) => `- ID: "${a.id}", Prodotto: "${a.prodotto}", Brand: "${a.brand_preferito || 'qualsiasi'}", Confezioni: ${a.confezioni}, Formato: "${a.formato || 'non specificato'}"`).join('\n');

        const prompt = `Data odierna: ${currentDateita}. Cerca con Google Search volantini/prezzi validi oggi nella zona Varese/Tradate/Gornate Olona per queste 4 insegne:
${storesList}
Per ciascuna insegna, cerca i prezzi dei seguenti articoli:
${itemsList}
REGOLE:
1. Usa solo volantini validi oggi (${currentDateita}).
2. tipo_prezzo 'rilevato' SOLO se c'è un url_fonte reale verificato (altrimenti 'stimato').
3. NON restituire righe 'non_trovato'. Restituisci solo prodotti disponibili trovati.
4. Restituisci un JSON compatto senza spazi superflui con struttura: {"confronti":[{"articolo_id":"...","insegna":"...","disponibile":true,"prodotto_rilevato":"...","prezzo_offerta":0.0,"prezzo_standard":0.0,"prezzo_unitario_euro":0.0,"unita_misura_unitario":"...","tipo_prezzo":"rilevato"|"stimato","url_fonte":"...","data_offerta":"..."}]}`;

        const startTime = Date.now();
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 45000);

        try {
          const resp = await ai.models.generateContent({
            model: 'models/gemini-3.5-flash-lite',
            contents: prompt,
            config: {
              tools: [{ googleSearch: {} }],
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }
            }
          });

          clearTimeout(timeoutId);
          const duration = Date.now() - startTime;
          const textResp = resp.text || '{}';
          const usage = resp.usageMetadata || { promptTokenCount: 0, candidatesTokenCount: 0 };
          const inputTokens = usage.promptTokenCount || 0;
          const outputTokens = usage.candidatesTokenCount || 0;

          const groundingMetadata = (resp.candidates?.[0]?.groundingMetadata as any) || {};
          const searchQueries = groundingMetadata.webSearchQueries || [];
          const searchQueriesCount = searchQueries.length || (groundingMetadata.groundingChunks?.length || 0);

          totalInputTokens += inputTokens;
          totalOutputTokens += outputTokens;
          totalSearchQueries += searchQueriesCount;

          console.log(`compare-prices gruppo ${groupIdx + 1}: token input ${inputTokens}, output ${outputTokens}, ricerche Google ${searchQueriesCount}, durata ${duration} ms`);

          const fontiStore = (groundingMetadata.groundingChunks || [])
            .filter((chunk: any) => chunk.web?.uri)
            .map((chunk: any) => ({ title: chunk.web?.title || chunk.web?.uri, uri: chunk.web.uri }));
          allFonti.push(...fontiStore);

          let jsonStr = textResp;
          const jsonMatch = textResp.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
          if (jsonMatch) {
            jsonStr = jsonMatch[0];
          }

          const parsed = JSON.parse(jsonStr);
          const rows = parsed.confronti || [];
          const groupItems: any[] = [];

          rows.forEach((row: any) => {
            if (!row.articolo_id || !row.insegna) return;
            const matchedArt = articoli.find((a: any) => a.id === row.articolo_id);
            const matchedStore = group.find(s => s.insegna.toLowerCase().trim() === row.insegna.toLowerCase().trim());
            if (matchedArt && matchedStore) {
              row.articolo_id = matchedArt.id;
              row.insegna = matchedStore.insegna;
              groupItems.push(row);

              const cacheKey = normalizeKey(matchedStore.insegna, matchedArt.prodotto, matchedArt.brand_preferito, matchedArt.formato);
              const expiresAt = getExpiryTime(row.tipo_prezzo, row.data_offerta);
              priceCache.set(cacheKey, {
                itemData: row,
                fonti: fontiStore,
                expiresAt
              });
            }
          });
          saveCache();

          return { success: true, items: groupItems, fonti: fontiStore, cached: false };
        } catch (err: any) {
          clearTimeout(timeoutId);
          const status = err?.status || err?.code || 402;
          const errMsg = err?.message || String(err);
          console.error(`Error for group ${groupIdx + 1} [status ${status}]:`, errMsg);
          return { success: false, store: group.map(s => s.insegna).join(', '), error: errMsg, status };
        }
      })();
    });

    const results = await Promise.allSettled(groupPromises);
    let hasGroupError = false;
    let firstStatus = 402;

    results.forEach(resItem => {
      finishedGroups++;
      sendEvent('progress', { current: finishedGroups, total: groups.length });
      const val = (resItem as any).value;
      if (resItem.status === 'fulfilled' && val && val.success) {
        allConfronti.push(...val.items);
      } else if (resItem.status === 'fulfilled' && val && !val.success) {
        hasGroupError = true;
        firstStatus = val.status || 402;
        insegneNonVerificate.add(val.store || 'Gruppo insegne');
      }
    });

    const costInput = (totalInputTokens / 1_000_000) * 0.30;
    const costOutput = (totalOutputTokens / 1_000_000) * 2.50;
    const costSearch = totalSearchQueries * 0.014;
    const totalCost = costInput + costOutput + costSearch;
    console.log(`compare-prices totale: input ${totalInputTokens}, output ${totalOutputTokens}, ricerche ${totalSearchQueries}, costo stimato $${totalCost.toFixed(4)}`);

    if (allConfronti.length === 0 && hasGroupError) {
      sendEvent('error', { error: `Errore ${firstStatus}` });
      res.end();
      return;
    }

    // Deduplicate and ensure 100% coverage across all articles and stores
    const getNormalizedKey = (artId: string, ins: string) => `${artId}___${(ins || '').toLowerCase().trim()}`;
    const mapDeduplicated = new Map<string, any>();

    allConfronti.forEach((c: any) => {
      if (!c.articolo_id || !c.insegna) return;
      const matchedStore = uniqueInsegne.find(s => s.insegna.toLowerCase().trim() === c.insegna.toLowerCase().trim());
      if (!matchedStore) return;

      const key = getNormalizedKey(c.articolo_id, matchedStore.insegna);
      const isDisp = Boolean(c.disponibile) && c.prezzo_standard != null && c.prezzo_standard > 0;
      const effectivePrice = isDisp ? (c.prezzo_offerta != null ? c.prezzo_offerta : c.prezzo_standard) : Infinity;

      if (!mapDeduplicated.has(key)) {
        mapDeduplicated.set(key, { ...c, insegna: matchedStore.insegna, store: matchedStore, effectivePrice, isDisp });
      } else {
        const existing = mapDeduplicated.get(key);
        if (isDisp && (!existing.isDisp || effectivePrice < existing.effectivePrice)) {
          mapDeduplicated.set(key, { ...c, insegna: matchedStore.insegna, store: matchedStore, effectivePrice, isDisp });
        }
      }
    });

    articoli.forEach((art: any) => {
      uniqueInsegne.forEach(store => {
        const key = getNormalizedKey(art.id, store.insegna);
        if (!mapDeduplicated.has(key)) {
          mapDeduplicated.set(key, {
            articolo_id: art.id,
            prodotto_richiesto: art.prodotto,
            insegna: store.insegna,
            store,
            disponibile: false,
            prodotto_rilevato: null,
            prezzo_offerta: null,
            prezzo_standard: 0,
            prezzo_unitario_euro: 0,
            unita_misura_unitario: 'kg',
            tipo_prezzo: 'non_trovato',
            url_fonte: null,
            data_offerta: null,
            isDisp: false
          });
        }
      });
    });

    const finalConfronti = Array.from(mapDeduplicated.values()).map((c: any) => {
      const store = c.store || closestStorePerInsegna.get(c.insegna) || uniqueInsegne[0];
      const matchedArt = articoli.find((a: any) => a.id === c.articolo_id);
      return {
        articolo_id: c.articolo_id,
        prodotto_richiesto: c.prodotto_richiesto || (matchedArt ? matchedArt.prodotto : ''),
        store_id: store.id,
        insegna: store.insegna,
        comune: store.comune,
        indirizzo: store.indirizzo,
        verificato: Boolean(store.verificato),
        lat: store.lat,
        lng: store.lng,
        distanza_km: store.distanza,
        disponibile: Boolean(c.disponibile && c.prezzo_standard != null && c.prezzo_standard > 0),
        prodotto_rilevato: c.prodotto_rilevato || c.prodotto_richiesto || (matchedArt ? matchedArt.prodotto : ''),
        prezzo_offerta: c.disponibile && c.prezzo_offerta != null ? c.prezzo_offerta : null,
        prezzo_standard: c.disponibile && c.prezzo_standard != null ? c.prezzo_standard : 0,
        prezzo_unitario_euro: c.disponibile && c.prezzo_unitario_euro != null ? c.prezzo_unitario_euro : 0,
        unita_misura_unitario: c.unita_misura_unitario || 'kg',
        tipo_prezzo: c.tipo_prezzo === 'rilevato' ? 'rilevato' : 'stimato',
        url_fonte: c.url_fonte || null,
        data_offerta: c.data_offerta || null
      };
    });

    const uniqueFontiMap = new Map<string, string>();
    allFonti.forEach(f => {
      if (f.uri) uniqueFontiMap.set(f.uri, f.title || f.uri);
    });
    const fontiConsultate = Array.from(uniqueFontiMap.entries()).map(([uri, title]) => ({ title, uri }));

    sendEvent('done', {
      confronti: finalConfronti,
      fontiConsultate,
      insegneNonVerificate: Array.from(insegneNonVerificate)
    });
    res.end();
  } catch (error: any) {
    console.error('Error comparing prices:', error);
    res.write(`event: error\ndata: ${JSON.stringify({ error: error.message || 'Errore durante il confronto prezzi' })}\n\n`);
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

app.get('/healthz', (_req, res) => {
  res.status(200).send('OK');
});

app.listen(Number(PORT), '0.0.0.0', () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
