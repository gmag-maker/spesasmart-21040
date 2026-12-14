// Funzione eseguita DENTRO la pagina (page.evaluate): trova le "schede prodotto"
// cercando i prezzi in euro e risalendo al riquadro che li contiene.
export function estraiDalDom() {
  const RE_PREZZO = /(?:€\s*\d{1,4}(?:[.,]\d{2})|\d{1,4}(?:[.,]\d{2})\s*€)/;
  const RE_UNITARIO = /(\d{1,4}(?:[.,]\d{2,3}))\s*€?\s*(?:\/|al|a)\s*(kg|l|lt|litro|pz)\b/i;
  const RE_UNITARIO_UGUALE = /\b1\s*(kg|l|lt|litro|pz)\b(?:\s*\([^)]*\))?\s*=\s*(\d{1,4}[.,]\d{2})/i;
  const RE_E_UNITARIO = /\/\s*(kg|l|lt|pz)\b|\bal\s*(kg|l|litro|pz)\b|\d\s*(kg|g|l|ml|pz)\b(?:\s*\([^)]*\))?\s*=|^\s*=/i;
  const num = s => {
    const t = String(s).replace(/\s+/g, ' ').replace(/(\d)\s*([.,])\s*(\d{2})\b/g, '$1$2$3');
    const e = t.match(/(\d{1,4})[.,](\d{2})\s*€|€\s*(\d{1,4})[.,](\d{2})/);
    if (e) return parseFloat((e[1] || e[3]) + '.' + (e[2] || e[4]));
    const m = t.match(/(\d{1,4})(?:[.,](\d{2}))?/);
    return m ? parseFloat(m[1] + '.' + (m[2] || '00')) : null;
  };
  const visibile = el => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };

  // 1) elementi "foglia" che contengono un prezzo
  const foglie = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT);
  let n;
  while ((n = walker.nextNode())) {
    const t = (n.innerText || '').trim();
    if (t.length > 0 && t.length <= 30 && RE_PREZZO.test(t) && !RE_E_UNITARIO.test(t) && visibile(n)) {
      if (![...n.children].some(c => RE_PREZZO.test((c.innerText || '').trim()) && (c.innerText || '').trim().length <= 30)) foglie.push(n);
    }
  }

  // 2) per ogni foglia risale fino a un riquadro con nome prodotto
  const schede = new Map();
  for (const f of foglie) {
    let el = f;
    for (let i = 0; i < 8 && el && el !== document.body; i++) {
      el = el.parentElement;
      if (!el) break;
      const t = (el.innerText || '').trim();
      if (t.length > 700) { el = null; break; }
      const candidati = [...el.querySelectorAll('h1,h2,h3,h4,h5,[class*="name" i],[class*="title" i],[class*="nome" i],[class*="descr" i],[itemprop="name"]')]
        .filter(c => !/brand|marca|badge|label|price|prezzo/i.test((c.className || '').toString()))
        .filter(c => { const x = (c.innerText || '').trim(); return x.length >= 3 && x.length <= 150 && !RE_PREZZO.test(x); });
      const nomeEl = candidati.sort((a, b) => (b.innerText || '').length - (a.innerText || '').length)[0] || null;
      const img = el.querySelector('img[alt]');
      if ((nomeEl && (nomeEl.innerText || '').trim().length >= 3) || (img && img.alt.trim().length >= 4)) {
        if (!schede.has(el)) schede.set(el, { el, nomeEl, img, prezzi: [] });
        schede.get(el).prezzi.push(f);
        break;
      }
    }
  }

  // 3) elimina riquadri che ne contengono altri (liste intere)
  const elenco = [...schede.values()].filter(s => ![...schede.values()].some(o => o !== s && s.el.contains(o.el)));

  const testoPagina = document.body.innerText || '';
  return elenco.map(s => {
    const testo = (s.el.innerText || '').replace(/\s+/g, ' ').trim();
    let nome = s.nomeEl ? (s.nomeEl.innerText || '').replace(/\s+/g, ' ').trim() : '';
    if ((!nome || RE_PREZZO.test(nome)) && s.img) nome = s.img.alt.trim();
    const valori = [...new Set(s.prezzi.map(p => num(p.innerText)).filter(v => v && v < 1000))].sort((a, b) => a - b);
    const barrato = [...s.el.querySelectorAll('del, s, [class*="old" i], [class*="strike" i], [class*="crossed" i], [class*="barrat" i], [class*="before" i], [class*="original" i]')]
      .find(x => { const t = (x.innerText || '').trim(); return RE_PREZZO.test(t) && !RE_E_UNITARIO.test(t) && t.length <= 30; });
    let prezzoPieno = barrato ? num(barrato.innerText) : null;
    let prezzo = valori[0] || null;
    if (!prezzoPieno && valori.length >= 2) prezzoPieno = valori[valori.length - 1];
    if (prezzoPieno && prezzo && prezzoPieno <= prezzo) prezzoPieno = null;
    const tutti = [...testo.matchAll(new RegExp(RE_UNITARIO.source, 'gi'))].sort((x, y) => parseFloat(x[1].replace(',', '.')) - parseFloat(y[1].replace(',', '.')));
    const mu = tutti[0] || null;
    const mu2 = !mu && testo.match(RE_UNITARIO_UGUALE);
    const link = s.el.querySelector('a[href]') || s.el.closest('a[href]');
    const marcaEl = s.el.querySelector('[class*="brand" i],[class*="marca" i],[itemprop="brand"]');
    const validita = testo.match(/\b(?:fino al|al|valid[oa] fino al)\s+\d{1,2}[\/.\-]\d{1,2}(?:[\/.\-]\d{2,4})?/i);
    return {
      nome,
      marca: marcaEl ? (marcaEl.innerText || '').trim() || null : null,
      prezzo,
      prezzoPieno,
      prezzoUnitario: mu ? parseFloat(mu[1].replace(',', '.')) : (mu2 ? parseFloat(mu2[2].replace(',', '.')) : null),
      unitaPrezzoUnitario: mu ? ('€/' + mu[2].toLowerCase().replace('litro', 'l').replace('lt', 'l')) : (mu2 ? ('€/' + mu2[1].toLowerCase().replace('litro', 'l').replace('lt', 'l')) : null),
      inOfferta: /offerta|sconto|-\d{1,2}\s*%|promo/i.test(testo) || !!prezzoPieno,
      validitaTesto: validita ? validita[0] : null,
      formato: testo,
      url: link ? link.href : null,
      origine: 'dom'
    };
  }).filter(p => p.nome && p.prezzo).concat([{ __testoPagina: testoPagina.slice(0, 5000) }]);
}
