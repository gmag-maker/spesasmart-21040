// ../../../../../../Claude-Data/anthropicpbc.claude_fnn82j28hfe8t/scratch-workspaces/82540c1d-4429-476d-a4b4-0508e63241ff/3e0e94fe-6da2-4433-8b52-e41c965fb4ea/scratch-2026-12-24-fa1c13/progetto/spesasmart-21040-main/server.ts
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import fs from "fs";
import { GoogleGenAI, Type } from "@google/genai";
dotenv.config();
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var app = express();
app.use(express.json({ limit: "15mb" }));
var PORT = process.env.PORT || 3e3;
var apiKey = process.env.GEMINI_API_KEY || "";
var ai = apiKey && apiKey !== "MY_GEMINI_API_KEY" ? new GoogleGenAI({ apiKey }) : null;
var GORNATE_LAT = 45.7369;
var GORNATE_LON = 8.8667;
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 1.3 * 10) / 10;
}
var URL_CATALOGO_PREDEFINITO = "https://raw.githubusercontent.com/gmag-maker/spesasmart-21040/main/data/catalogo.json";
var SUPERMARKETS = [
  { id: "tigros_castiglione", insegna: "Tigros", comune: "Castiglione Olona", indirizzo: "Via Cesare Battisti 95, 21043 Castiglione Olona VA", lat: 45.7505, lng: 8.872, verificato: true },
  { id: "esselunga_venegono", insegna: "Esselunga", comune: "Venegono Inferiore", indirizzo: "Via Fratelli Kennedy, 21040 Venegono Inferiore VA", lat: 45.7395, lng: 8.908, verificato: true },
  { id: "lidl_tradate", insegna: "Lidl", comune: "Tradate", indirizzo: "Via Monte Grappa 70, 21049 Tradate VA", lat: 45.713, lng: 8.909, verificato: true },
  { id: "acquasapone_venegono", insegna: "Acqua e Sapone", comune: "Venegono Inferiore", indirizzo: "Via Kennedy 18, 21040 Venegono Inferiore VA", lat: 45.741, lng: 8.906, verificato: true },
  { id: "penny_venegono", insegna: "Penny", comune: "Venegono Inferiore", indirizzo: "Via Damiano Chiesa 27, 21040 Venegono Inferiore VA", lat: 45.737, lng: 8.905, verificato: true },
  { id: "md_venegono", insegna: "MD", comune: "Venegono Inferiore", indirizzo: "Via F.lli Kennedy 7, 21040 Venegono Inferiore VA", lat: 45.74, lng: 8.9075, verificato: true },
  { id: "unes_castiglione", insegna: "Unes / U2", comune: "Castiglione Olona", indirizzo: "Via Roma, Castiglione Olona VA", lat: 45.7534, lng: 8.8701, verificato: false },
  { id: "carrefour_caronno", insegna: "Carrefour Market", comune: "Caronno Varesino", indirizzo: "Via Varese, Caronno Varesino VA", lat: 45.7201, lng: 8.8234, verificato: false },
  { id: "iper_solbiate", insegna: "Iper La grande i", comune: "Solbiate Arno", indirizzo: "Via del Sempione, Solbiate Arno VA", lat: 45.7089, lng: 8.8123, verificato: false },
  { id: "eurospin_tradate", insegna: "Eurospin", comune: "Tradate", indirizzo: "Via Como, Tradate VA", lat: 45.7098, lng: 8.9156, verificato: false },
  { id: "aldi_tradate", insegna: "Aldi", comune: "Tradate", indirizzo: "Via Aquileia, Tradate VA", lat: 45.7056, lng: 8.9012, verificato: false },
  { id: "bennet_tradate", insegna: "Bennet", comune: "Tradate", indirizzo: "Via F. Baracca, Tradate VA", lat: 45.7012, lng: 8.8954, verificato: false }
].map((s) => ({
  ...s,
  distanza: calculateDistance(GORNATE_LAT, GORNATE_LON, s.lat, s.lng)
}));
app.post("/api/parse-list", async (req, res) => {
  try {
    if (!ai) {
      return res.status(503).json({ error: "Lettura foto non attiva (manca GEMINI_API_KEY): scrivi gli articoli a mano." });
    }
    const { imageBase64, mimeType, rawText } = req.body;
    const modelName = "models/gemini-flash-latest";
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
- sicurezza: "alta" se la grafia \xE8 nitida e certa, "bassa" se \xE8 incerta, sfuocata o difficile da decifrare.`;
    const contents = [];
    if (imageBase64) {
      contents.push({
        inlineData: {
          data: imageBase64,
          mimeType: mimeType || "image/jpeg"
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
        responseMimeType: "application/json",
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
                  sicurezza: { type: Type.STRING, enum: ["alta", "bassa"] }
                },
                required: ["prodotto", "confezioni", "sicurezza"]
              }
            }
          },
          required: ["articoli"]
        }
      }
    });
    const textResult = response.text;
    if (!textResult) {
      throw new Error("Riprova la foto");
    }
    const parsed = JSON.parse(textResult);
    if (!parsed.articoli || parsed.articoli.length === 0) {
      return res.status(400).json({ error: "Riprova la foto" });
    }
    res.json(parsed);
  } catch (error) {
    console.error("Error parsing list:", error);
    res.status(400).json({ error: "Riprova la foto" });
  }
});
var catalogoCache = null;
app.get("/api/catalogo", async (_req, res) => {
  try {
    if (catalogoCache && catalogoCache.scadenza > Date.now()) {
      return res.json(catalogoCache.dati);
    }
    let dati = null;
    const url = process.env.CATALOGO_URL || URL_CATALOGO_PREDEFINITO;
    try {
      const r = await fetch(url + (url.includes("?") ? "&" : "?") + "t=" + Date.now(), { headers: { "Cache-Control": "no-cache" } });
      if (r.ok) dati = await r.json();
    } catch (e) {
      console.error("[CATALOGO] Catalogo remoto non raggiungibile, uso il file locale:", e);
    }
    if (!dati) {
      const locale = path.resolve(__dirname, "data", "catalogo.json");
      if (fs.existsSync(locale)) dati = JSON.parse(fs.readFileSync(locale, "utf-8"));
    }
    if (!dati) return res.status(404).json({ error: "Catalogo non disponibile" });
    catalogoCache = { dati, scadenza: Date.now() + 10 * 60 * 1e3 };
    res.json(dati);
  } catch (e) {
    res.status(500).json({ error: e.message || "Errore lettura catalogo" });
  }
});
app.get("/healthz", (_req, res) => {
  res.status(200).send("OK");
});
if (process.env.NODE_ENV !== "production") {
  const { createServer: createViteServer } = await import("vite");
  const vite = await createViteServer({
    server: { middlewareMode: true, hmr: false }
  });
  app.use(vite.middlewares);
} else {
  const distPath = path.resolve(__dirname, "dist");
  app.use(express.static(distPath));
  app.get("*", (_req, res) => {
    res.sendFile(path.join(distPath, "index.html"));
  });
}
app.listen(Number(PORT), "0.0.0.0", () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
export {
  SUPERMARKETS
};
