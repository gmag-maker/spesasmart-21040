// Elenco dei negozi della zona (circa 30 km intorno a Gornate Olona) da OpenStreetMap.
// Gira su GitHub Actions una volta a settimana e scrive data/negozi-osm.json.
// L'app lo usa quando i server pubblici di OpenStreetMap non rispondono dal telefono.
// Nessuna dipendenza: solo fetch di Node 22.

import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

// sono Mr. Wolf: risolvo problemi
const QUI = dirname(fileURLToPath(import.meta.url));
const USCITA = join(QUI, '..', 'data', 'negozi-osm.json');

// stesso filtro dell'app (src/posizione.ts)
const SHOP = '^(supermarket|department_store|chemist|cosmetics|houseware|household|variety_store|drugstore|doityourself|hardware)$';
// riquadro: da Gallarate/Saronno a Varese/Como (circa 30 km intorno a Gornate Olona)
const BBOX = '45.47,8.48,46.00,9.25';
const QUERY = `[out:json][timeout:120][bbox:${BBOX}];nwr["shop"~"${SHOP}"];out center tags;`;

const SERVER = [
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter'
];

const TAG_UTILI = ['name', 'brand', 'shop', 'addr:street', 'addr:housenumber', 'addr:city', 'addr:postcode', 'opening_hours'];

async function chiedi(url) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 180000);
  try {
    const r = await fetch(url, {
      method: 'POST', signal: ctrl.signal,
      body: 'data=' + encodeURIComponent(QUERY),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'SpesaSmart-21040 (github.com/gmag-maker/spesasmart-21040)' }
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const j = await r.json();
    if (!Array.isArray(j.elements)) throw new Error(j.remark || 'risposta non valida');
    return j.elements;
  } finally {
    clearTimeout(t);
  }
}

let elementi = null;
for (let giro = 1; giro <= 4 && !elementi; giro++) {
  for (const url of SERVER) {
    try {
      console.log(`Giro ${giro}: ${url}`);
      elementi = await chiedi(url);
      break;
    } catch (e) {
      console.log(`  non riuscito: ${e.message}`);
    }
  }
  if (!elementi) await new Promise(r => setTimeout(r, 30000));
}
if (!elementi) {
  console.error('Nessun server OpenStreetMap ha risposto: elenco non aggiornato.');
  process.exit(1);
}

// sono Mr. Wolf: risolvo problemi
const ridotti = elementi
  .map(el => {
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (lat == null || lon == null) return null;
    const tags = {};
    for (const k of TAG_UTILI) if (el.tags?.[k]) tags[k] = el.tags[k];
    return { type: el.type, id: el.id, lat: +lat.toFixed(6), lon: +lon.toFixed(6), tags };
  })
  .filter(Boolean);

if (ridotti.length < 50) {
  console.error(`Solo ${ridotti.length} negozi: risposta sospetta, elenco non aggiornato.`);
  process.exit(1);
}

writeFileSync(USCITA, JSON.stringify({ generatoIl: new Date().toISOString(), bbox: BBOX, elementi: ridotti }));
console.log(`Scritti ${ridotti.length} negozi in data/negozi-osm.json`);
