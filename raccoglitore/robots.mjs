// Lettura minima di robots.txt: rispetta le regole Disallow/Allow per "User-agent: *".

const cache = new Map();

export function parseRobots(testo) {
  const gruppi = [];
  let corrente = null;
  let ultimoEraAgent = false;
  for (const rigaRaw of String(testo || '').split(/\r?\n/)) {
    const riga = rigaRaw.replace(/#.*/, '').trim();
    if (!riga) continue;
    const i = riga.indexOf(':');
    if (i < 0) continue;
    const campo = riga.slice(0, i).trim().toLowerCase();
    const valore = riga.slice(i + 1).trim();
    if (campo === 'user-agent') {
      if (!ultimoEraAgent) { corrente = { agenti: [], regole: [] }; gruppi.push(corrente); }
      corrente.agenti.push(valore.toLowerCase());
      ultimoEraAgent = true;
    } else {
      ultimoEraAgent = false;
      if (!corrente) continue;
      if (campo === 'disallow' || campo === 'allow') corrente.regole.push({ tipo: campo, percorso: valore });
    }
  }
  const nostro = gruppi.filter(g => g.agenti.some(a => a.includes('spesasmart')));
  const scelti = nostro.length ? nostro : gruppi.filter(g => g.agenti.includes('*'));
  return scelti.flatMap(g => g.regole);
}

function corrisponde(percorso, regola) {
  if (!regola) return false;
  const esc = regola.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  const re = new RegExp('^' + (esc.endsWith('\\$') ? esc.slice(0, -2) + '$' : esc));
  return re.test(percorso);
}

// sono Mr. Wolf: risolvo problemi
export function consentito(regole, url) {
  const u = new URL(url);
  const p = u.pathname + u.search;
  let migliore = null;
  for (const r of regole) {
    if (r.tipo === 'disallow' && r.percorso === '') continue;
    if (corrisponde(p, r.percorso)) {
      if (!migliore || r.percorso.length > migliore.percorso.length || (r.percorso.length === migliore.percorso.length && r.tipo === 'allow')) migliore = r;
    }
  }
  return !migliore || migliore.tipo === 'allow';
}

// sono Mr. Wolf: risolvo problemi
export async function regolePer(origin, scarica) {
  if (cache.has(origin)) return cache.get(origin);
  let regole = [];
  try {
    const testo = await scarica(origin + '/robots.txt');
    regole = parseRobots(testo);
  } catch { regole = []; }
  cache.set(origin, regole);
  return regole;
}
