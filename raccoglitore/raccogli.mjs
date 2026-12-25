#!/usr/bin/env node
// SpesaSmart 21040 — Fase 1: raccolta prezzi dai siti delle insegne (nessuna API).
//
// Uso:
//   node raccogli.mjs                    raccolta completa
//   node raccogli.mjs --solo=Tigros,Lidl solo alcune insegne
//   node raccogli.mjs --diagnosi         salva anche HTML, screenshot e JSON di rete in ./diagnosi
//   node raccogli.mjs --max-prodotti=10  limita le ricerche per insegna
//   node raccogli.mjs --rapida           solo le insegne che pubblicano il volantino come dati
//                                        (giro breve, ripetuto più volte al giorno)
//
// Uscita: ../data/catalogo.json  e  ../data/rapporto.md

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { INSEGNE, PAROLE_OFFERTE } from './insegne.mjs';
import { daJsonLd, daJson, jsonIncorporati, completa, somiglianza, parseValidita, scartaCentesimi } from './estrattori.mjs';
import { estraiDalDom } from './dom.mjs';
import { prodottiPenny, prodottiEurospin, pagineEurospin, prodottiIper, datiMdDaHtml, prodottiMd, prodottiUnes, volantiniEsselunga, pdfDaPaginaEsselunga, prodottiDaTestoPdf } from './lettori.mjs';
import { testoPdf } from './pdf.mjs';
import { regolePer, consentito } from './robots.mjs';
import { conNormali } from './normali.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// sono Mr. Wolf: risolvo problemi
const args = Object.fromEntries(process.argv.slice(2).map(a => {
  const [k, v] = a.replace(/^--/, '').split('=');
  return [k, v ?? true];
}));

const DIAGNOSI = !!args.diagnosi;
// sono Mr. Wolf: risolvo problemi
const RAPIDA = !!args.rapida;
const SOLO = args.solo ? String(args.solo).split(',').map(s => s.trim().toLowerCase()) : null;
const MAX_PRODOTTI = parseInt(args['max-prodotti'] || '40', 10);
const MAX_LINK_OFFERTE = parseInt(args['max-link-offerte'] || '4', 10);
const OUT_DIR = path.resolve(__dirname, args.out || '../data');
const DIAG_DIR = path.resolve(__dirname, 'diagnosi');
const SOGLIA_RICERCA = 0.5;
const PAUSA_MIN = parseInt(args['pausa-ms'] ?? '2500', 10);
// sono Mr. Wolf: risolvo problemi
const GIORNI_VALIDITA_PRECEDENTE = 14;

// Per i test: file JSON che sostituisce la configurazione delle insegne
const insegneConfig = args.config
  ? JSON.parse(fs.readFileSync(path.resolve(args.config), 'utf-8'))
  : INSEGNE;

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function leggiProdotti() {
  const f = path.resolve(__dirname, args.prodotti || 'prodotti.txt');
  if (!fs.existsSync(f)) return [];
  return fs.readFileSync(f, 'utf-8').split(/\r?\n/).map(r => r.replace(/#.*/, '').trim()).filter(Boolean);
}

const pausa = ms => new Promise(r => setTimeout(r, ms));
const pausaGentile = () => pausa(PAUSA_MIN + Math.random() * PAUSA_MIN * 0.6);
// sono Mr. Wolf: risolvo problemi
const sito = u => { try { return new URL(u).hostname.split('.').slice(-2).join('.'); } catch { return ''; } };
const slug = s => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

// Banner cookie: si sceglie sempre l'opzione con meno tracciamento (rifiuta / solo necessari)
async function accettaCookie(page) {
  const testi = ['Rifiuta tutto', 'Rifiuta tutti', 'Rifiuta', 'Continua senza accettare', 'Solo cookies necessari', 'Solo cookie necessari', 'Solo necessari', 'Accetta solo necessari', 'Reject all', 'Ok, ho capito'];
  for (const sel of ['#onetrust-reject-all-handler', '#CybotCookiebotDialogBodyButtonDecline', 'button[id*="reject" i]', 'button[id*="decline" i]', '[data-testid*="reject" i]', '#uc-deny-all-button']) {
    try { const b = page.locator(sel).first(); if (await b.isVisible({ timeout: 500 })) { await b.click({ timeout: 2000 }); return true; } } catch { }
  }
  for (const t of testi) {
    try {
      const b = page.getByRole('button', { name: new RegExp('^\\s*' + t + '\\s*$', 'i') }).first();
      if (await b.isVisible({ timeout: 300 })) { await b.click({ timeout: 2000 }); return true; }
    } catch { }
  }
  return false;
}

async function inserisciCap(page, cap) {
  if (!cap) return;
  try {
    const campo = page.locator('input[name*="cap" i], input[placeholder*="CAP"], input[name*="postal" i], input[name*="zip" i], input[autocomplete="postal-code"]').first();
    if (await campo.isVisible({ timeout: 800 })) {
      await campo.fill(cap);
      await campo.press('Enter');
      await pausa(2500);
    }
  } catch { }
}

async function scorri(page) {
  for (let i = 0; i < 6; i++) {
    await page.mouse.wheel(0, 2500);
    await pausa(500);
  }
}

class Sessione {
  constructor(browser, cfg, rapporto) {
    this.browser = browser;
    this.cfg = cfg;
    this.rapporto = rapporto;
    this.reteJson = [];
    this.visite = 0;
  }

  async apri() {
    this.context = await this.browser.newContext({
      userAgent: UA, locale: 'it-IT', timezoneId: 'Europe/Rome', viewport: { width: 1366, height: 900 }
    });
    this.page = await this.context.newPage();
    this.page.on('response', async resp => {
      try {
        const ct = (resp.headers()['content-type'] || '').toLowerCase();
        if (!ct.includes('json')) return;
        const len = parseInt(resp.headers()['content-length'] || '0', 10);
        if (len > 5_000_000) return;
        const body = await resp.json();
        this.reteJson.push({ url: resp.url(), body });
      } catch { }
    });
    const origin = new URL(this.cfg.home).origin;
    this.regole = await regolePer(origin, async u => {
      const r = await this.context.request.get(u, { timeout: 15000 });
      return r.ok() ? r.text() : '';
    });
  }

  async chiudi() { try { await this.context.close(); } catch { } }

  permesso(url) {
    try {
      if (new URL(url).origin !== new URL(this.cfg.home).origin) return consentito(this.regoleAltre?.[new URL(url).origin] || [], url);
      return consentito(this.regole, url);
    } catch { return false; }
  }

  async visita(url, etichetta, query = null) {
    try {
      const o = new URL(url).origin;
      if (o !== new URL(this.cfg.home).origin) {
        this.regoleAltre = this.regoleAltre || {};
        if (!this.regoleAltre[o]) this.regoleAltre[o] = await regolePer(o, async u => {
          const r = await this.context.request.get(u, { timeout: 15000 });
          return r.ok() ? r.text() : '';
        });
      }
    } catch { }
    if (!this.permesso(url)) {
      this.rapporto.avvisi.push(`robots.txt non consente ${url}: saltato`);
      return [];
    }
    if (this.visite > 0) await pausaGentile();
    this.visite++;
    this.reteJson = [];
    const page = this.page;
    let stato = null;
    // due tentativi: un errore di rete o una risposta 429/5xx spesso passano al secondo giro
    for (let tentativo = 1; tentativo <= 2; tentativo++) {
      try {
        const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
        stato = resp ? resp.status() : null;
        if (tentativo === 1 && stato && (stato === 429 || stato >= 500)) { await pausa(8000); continue; }
        break;
      } catch (e) {
        if (tentativo === 1) { await pausa(8000); continue; }
        this.rapporto.errori.push(`${etichetta}: apertura fallita (${e.message.split('\n')[0]})`);
        this.rapporto.log.push({ url, stato: 'timeout', titolo: '', prodotti: 0 });
        return [];
      }
    }
    this.statoUltimo = stato;
    try { await page.waitForLoadState('networkidle', { timeout: 10000 }); } catch { }
    if (await accettaCookie(page)) await pausa(800);
    await inserisciCap(page, this.cfg.cap);
    await scorri(page);
    try { await page.waitForLoadState('networkidle', { timeout: 5000 }); } catch { }
    return this.estrai(etichetta, query);
  }

  async estrai(etichetta, query) {
    const page = this.page;
    const html = await page.content();
    const trovati = [];
    const soloRete = this.cfg.lettoreRete === 'iper';
    if (soloRete) {
      // volantino Iper: i prodotti si leggono dalle risposte JSON, la pagina serve solo per le date
      for (const r of this.reteJson) trovati.push(...prodottiIper(r.body));
    } else {
      trovati.push(...daJsonLd(html));
      for (const j of jsonIncorporati(html)) trovati.push(...daJson(j));
      for (const r of this.reteJson) trovati.push(...daJson(r.body).map(p => ({ ...p, origine: 'rete' })));
    }
    let testoPagina = '';
    try {
      const dom = await page.evaluate(estraiDalDom);
      const ultimo = dom.pop();
      testoPagina = ultimo?.__testoPagina || '';
      if (!soloRete) for (const d of dom) trovati.push({ ...d, validoFino: d.validitaTesto ? parseValidita(d.validitaTesto) : null });
    } catch (e) {
      this.rapporto.avvisi.push(`${etichetta}: lettura pagina non riuscita (${e.message.split('\n')[0]})`);
    }

    if (DIAGNOSI) {
      const dir = path.join(DIAG_DIR, slug(this.cfg.insegna));
      fs.mkdirSync(dir, { recursive: true });
      const nome = String(this.visite).padStart(2, '0') + '-' + slug(etichetta);
      fs.writeFileSync(path.join(dir, nome + '.html'), html);
      fs.writeFileSync(path.join(dir, nome + '.rete.json'), JSON.stringify(this.reteJson.map(r => ({ url: r.url, campione: JSON.stringify(r.body).slice(0, 4000) })), null, 1));
      fs.writeFileSync(path.join(dir, nome + '.trovati.json'), JSON.stringify(trovati.slice(0, 300), null, 1));
      try { await page.screenshot({ path: path.join(dir, nome + '.png'), fullPage: false }); } catch { }
    }

    const validitaPagina = parseValidita(testoPagina);
    let titolo = '';
    try { titolo = (await page.title()).slice(0, 80); } catch { }
    const bloccato = /access denied|just a moment|attention required|captcha|forbidden|robot|unusual traffic/i.test(titolo + ' ' + testoPagina.slice(0, 400));
    const risultato = completa(trovati, {
      insegna: this.cfg.insegna,
      rilevatoIl: new Date().toISOString(),
      base: page.url(),
      query,
      validitaPagina
    });
    this.rapporto.log.push({
      url: page.url().split('?')[0] + (page.url().includes('?') ? '?…' : ''),
      stato: this.statoUltimo, titolo, prodotti: risultato.length, testo: testoPagina.length,
      bloccato
    });
    if (bloccato) this.rapporto.avvisi.push(`pagina bloccata dal sito (protezione anti-bot): ${page.url().split('?')[0]}`);
    return risultato;
  }

  // Scarica una pagina (o un file, con binario=true) senza browser, rispettando robots.txt e le pause.
  // Due tentativi: un errore di rete o una risposta 429/5xx spesso passano al secondo giro.
  async scarica(url, { binario = false } = {}) {
    if (!this.permesso(url)) {
      this.rapporto.avvisi.push(`robots.txt non consente ${url}: saltato`);
      return null;
    }
    if (this.visite > 0) await pausaGentile();
    this.visite++;
    let ultimoErrore = '';
    for (let tentativo = 1; tentativo <= 2; tentativo++) {
      try {
        const r = await this.context.request.get(url, { timeout: 90000, headers: { 'Accept-Language': 'it-IT,it;q=0.9' } });
        if (tentativo === 1 && (r.status() === 429 || r.status() >= 500)) { await pausa(8000); continue; }
        const dati = r.ok() ? (binario ? await r.body() : await r.text()) : null;
        this.rapporto.log.push({ url: url.split('?')[0] + (url.includes('?') ? '?…' : ''), stato: r.status(), titolo: '', prodotti: 0, testo: dati ? dati.length : 0 });
        if (DIAGNOSI && dati && !binario) {
          const dir = path.join(DIAG_DIR, slug(this.cfg.insegna));
          fs.mkdirSync(dir, { recursive: true });
          fs.writeFileSync(path.join(dir, String(this.visite).padStart(2, '0') + '-scarica.html'), dati);
        }
        return dati;
      } catch (e) {
        ultimoErrore = e.message.split('\n')[0];
        if (tentativo === 1) await pausa(8000);
      }
    }
    this.rapporto.errori.push(`scaricamento ${url}: ${ultimoErrore}`);
    return null;
  }

  // Apre una pagina nel browser (per i lettori che leggono dati creati dalla pagina stessa)
  async apriPagina(url) {
    if (!this.permesso(url)) {
      this.rapporto.avvisi.push(`robots.txt non consente ${url}: saltato`);
      return false;
    }
    if (this.visite > 0) await pausaGentile();
    this.visite++;
    for (let tentativo = 1; tentativo <= 2; tentativo++) {
      try {
        const resp = await this.page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
        const stato = resp ? resp.status() : null;
        if (tentativo === 1 && stato && (stato === 429 || stato >= 500)) { await pausa(8000); continue; }
        try { await this.page.waitForLoadState('networkidle', { timeout: 12000 }); } catch { }
        if (await accettaCookie(this.page)) await pausa(800);
        this.rapporto.log.push({ url: url.split('?')[0] + (url.includes('?') ? '?…' : ''), stato, titolo: (await this.page.title()).slice(0, 80), prodotti: 0 });
        return stato == null || stato < 400;
      } catch (e) {
        if (tentativo === 2) {
          this.rapporto.errori.push(`apertura ${url}: ${e.message.split('\n')[0]}`);
          return false;
        }
        await pausa(8000);
      }
    }
    return false;
  }

  // MD: lo sfogliatore del punto vendita apre in un riquadro la pagina del volantino con i dati
  async leggiMd() {
    const cfg = this.cfg;
    let validoFino = null;
    if (await this.apriPagina(cfg.paginaValidita || 'https://www.mdspa.it/volantino/')) {
      try { validoFino = parseValidita(await this.page.evaluate(() => document.body.innerText.slice(0, 6000))); } catch { }
    }
    let html = null, urlVolantino = null;
    if (await this.apriPagina(cfg.sfogliatore)) {
      const fine = Date.now() + 25000;
      while (!html && Date.now() < fine) {
        const riquadro = this.page.frames().find(f => /volantino\.mdspa\.it\/[^/]+\.html/.test(f.url()));
        if (riquadro) {
          try { await riquadro.waitForLoadState('domcontentloaded', { timeout: 15000 }); html = await riquadro.content(); urlVolantino = riquadro.url(); } catch { }
        }
        if (!html) await pausa(1000);
      }
    }
    let dati = html ? datiMdDaHtml(html) : null;
    if (!dati && cfg.volantinoRiserva) {
      // indirizzo del volantino verificato a mano: si usa se lo sfogliatore cambia
      this.rapporto.avvisi.push('sfogliatore MD non letto: uso l\'indirizzo di riserva del volantino');
      html = await this.scarica(cfg.volantinoRiserva);
      dati = html ? datiMdDaHtml(html) : null;
      urlVolantino = cfg.volantinoRiserva;
    }
    if (!dati) { this.rapporto.errori.push('dati del volantino MD non trovati'); return []; }
    return prodottiMd(dati, validoFino, urlVolantino);
  }

  // Unes: la lista prodotti del volantino si carica 12 alla volta con "Carica altri"
  async leggiUnes() {
    const out = [];
    for (const u of this.cfg.offerte || []) {
      if (!await this.apriPagina(u)) continue;
      try { await this.page.waitForFunction(() => window.flyerProducts && window.flyerProducts.isInitialized !== false && Array.isArray(window.flyerProducts.data), null, { timeout: 20000 }); } catch { }
      for (let i = 0; i < 80; i++) {
        const ancora = await this.page.evaluate(() => {
          const fp = window.flyerProducts;
          if (!fp || !fp.hasMore) return false;
          const b = [...document.querySelectorAll('button')].find(x => /carica altri/i.test(x.innerText || '') && x.offsetParent);
          if (!b) return false;
          b.click();
          return true;
        }).catch(() => false);
        if (!ancora) break;
        await pausa(1200);
      }
      const dati = await this.page.evaluate(() => (window.flyerProducts?.data || []).map(p => ({
        name: p.name, brand: p.brand, weight: p.weight, unit: p.unit, url: p.url,
        priceValue: p.priceValue, discountedPrice: p.discountedPrice,
        promotion: Object.entries(p).find(([k]) => /^promotionMP_/.test(k))?.[1] || null
      }))).catch(() => []);
      this.rapporto.log[this.rapporto.log.length - 1].prodotti = dati.length;
      out.push(...prodottiUnes(dati, new Date(), u));
    }
    return out;
  }

  // Esselunga: pagina del negozio -> volantini in corso -> PDF con testo
  async leggiEsselunga() {
    const out = [];
    const html = await this.scarica(this.cfg.paginaNegozio);
    if (!html) return out;
    const origine = new URL(this.cfg.paginaNegozio).origin;
    const volantini = volantiniEsselunga(html, new Date(), origine).filter(v => !v.inArrivo).slice(0, this.cfg.maxVolantini || 12);
    if (!volantini.length) this.rapporto.avvisi.push('nessun volantino in corso trovato nella pagina del negozio');
    for (const v of volantini) {
      const pagina = await this.scarica(v.url);
      const pdf = pagina ? pdfDaPaginaEsselunga(pagina, origine) : null;
      if (!pdf) { this.rapporto.avvisi.push(`PDF non trovato per ${v.url}`); continue; }
      const dati = await this.scarica(pdf, { binario: true });
      if (!dati) continue;
      try {
        const pagine = await testoPdf(dati, this.cfg.maxPagine || 40);
        let n = 0;
        for (const el of pagine) {
          const prodotti = prodottiDaTestoPdf(el).map(p => ({ ...p, validoFino: v.validoFino, url: v.url }));
          n += prodotti.length;
          out.push(...prodotti);
        }
        this.rapporto.log[this.rapporto.log.length - 1].prodotti = n;
        if (n === 0) this.rapporto.avvisi.push(`nessun prezzo nel PDF (forse fatto di immagini): ${pdf}`);
      } catch (e) {
        this.rapporto.errori.push(`lettura PDF ${pdf}: ${e.message.split('\n')[0]}`);
      }
    }
    return out;
  }

  // Lettori dedicati (vedi lettori.mjs): offerte del volantino lette come dati
  async leggiConLettore() {
    const cfg = this.cfg;
    const rilevatoIl = new Date().toISOString();
    const trovati = [];
    if (cfg.lettore === 'penny') {
      for (const u of cfg.offerte || []) {
        const html = await this.scarica(u);
        if (html) trovati.push(...prodottiPenny(html, u));
      }
    } else if (cfg.lettore === 'md') {
      trovati.push(...await this.leggiMd());
    } else if (cfg.lettore === 'unes') {
      trovati.push(...await this.leggiUnes());
    } else if (cfg.lettore === 'esselunga') {
      trovati.push(...await this.leggiEsselunga());
    } else if (cfg.lettore === 'eurospin') {
      for (const u of cfg.offerte || []) {
        const html = await this.scarica(u);
        if (!html) continue;
        trovati.push(...prodottiEurospin(html));
        const pagine = Math.min(pagineEurospin(html), cfg.maxPagine || 30);
        for (let n = 2; n <= pagine; n++) {
          const h = await this.scarica(u + (u.includes('?') ? '&' : '?') + 'page=' + n);
          if (h) trovati.push(...prodottiEurospin(h));
        }
      }
    }
    const risultato = completa(trovati, { insegna: cfg.insegna, rilevatoIl, base: cfg.home });
    const ultimo = this.rapporto.log[this.rapporto.log.length - 1];
    if (ultimo && !['md', 'unes', 'esselunga'].includes(cfg.lettore)) ultimo.prodotti = risultato.length;
    return risultato;
  }

  async cercaConCampo(q) {
    const page = this.page;
    const selettori = [
      'input[type="search"]', 'input[name="q"]', 'input[name*="search" i]', 'input[name*="query" i]',
      'input[placeholder*="cerca" i]', 'input[aria-label*="cerca" i]', 'input[id*="search" i]'
    ];
    const trovaCampo = async () => {
      for (const s of selettori) {
        const c = page.locator(s).first();
        try { if (await c.isVisible({ timeout: 500 })) return c; } catch { }
      }
      return null;
    };
    let campo = await trovaCampo();
    if (!campo) {
      // la pagina attuale (es. offerte) potrebbe non avere la casella: torna alla home
      await this.visita(this.cfg.home, 'home');
      campo = await trovaCampo();
    }
    if (!campo) {
      // la casella potrebbe aprirsi con un'icona
      try {
        const bottone = page.locator('button[aria-label*="cerca" i], button[aria-label*="search" i], a[aria-label*="cerca" i], [class*="search" i] button').first();
        if (await bottone.isVisible({ timeout: 800 })) {
          await bottone.click();
          await pausa(800);
          for (const s of selettori) {
            const c = page.locator(s).first();
            try { if (await c.isVisible({ timeout: 500 })) { campo = c; break; } } catch { }
          }
        }
      } catch { }
    }
    if (!campo) {
      this.rapporto.avvisi.push(`casella di ricerca non trovata sulla home`);
      this.senzaCampo = true;
      return [];
    }
    await pausaGentile();
    this.visite++;
    this.reteJson = [];
    try {
      await campo.fill('');
      await campo.fill(q);
      await campo.press('Enter');
      try { await page.waitForLoadState('networkidle', { timeout: 12000 }); } catch { }
      await scorri(page);
      const risultati = await this.estrai('ricerca ' + q, q);
      // torna alla home se la ricerca ha cambiato pagina in modo da non avere più la casella
      return risultati;
    } catch (e) {
      this.rapporto.errori.push(`ricerca "${q}": ${e.message.split('\n')[0]}`);
      return [];
    }
  }

  async scopriLinkOfferte() {
    const page = this.page;
    const origin = new URL(this.cfg.home).origin;
    let links = [];
    try {
      links = await page.$$eval('a[href]', (as, parole) => as.map(a => ({ href: a.href, testo: (a.innerText || a.getAttribute('aria-label') || '').trim().toLowerCase() }))
        .filter(l => parole.some(p => l.testo.includes(p) || l.href.toLowerCase().includes(p.replace(/\s+/g, '-')))), PAROLE_OFFERTE);
    } catch { }
    const visti = new Set();
    return links
      .filter(l => sito(l.href) === sito(origin))
      .filter(l => !this.cfg.filtroLink || new RegExp(this.cfg.filtroLink).test(l.href))
      .map(l => l.href.split('#')[0])
      .filter(h => !/\.(pdf|jpg|png)$/i.test(h) && !visti.has(h) && visti.add(h))
      .slice(0, MAX_LINK_OFFERTE);
  }
}

async function raccogliInsegna(browser, cfg, prodottiLista) {
  const rapporto = { insegna: cfg.insegna, errori: [], avvisi: [], log: [], pagine: 0, prodotti: 0, offerte: 0, ricerche: 0 };
  const s = new Sessione(browser, cfg, rapporto);
  const tutti = [];
  const inizio = Date.now();
  try {
    await s.apri();

    // 0) Insegne con lettore dedicato: il volantino si legge come dati, senza browser
    if (cfg.lettore) {
      tutti.push(...await s.leggiConLettore());
      throw { fine: true };
    }

    // A) Offerte: home + pagine note + link "offerte/volantino" scoperti
    const daHome = await s.visita(cfg.home, 'home');
    tutti.push(...daHome);
    const pagineOfferte = [...(cfg.offerte || [])];
    if (cfg.scopriOfferte) {
      for (const l of await s.scopriLinkOfferte()) if (!pagineOfferte.includes(l)) pagineOfferte.push(l);
    }
    for (const u of pagineOfferte) {
      const r = await s.visita(u, 'offerte ' + new URL(u).pathname);
      tutti.push(...r);
      rapporto.pagine++;
    }

    // B) Ricerca dei prodotti abituali
    if (cfg.ricerca && prodottiLista.length) {
      for (const q of prodottiLista.slice(0, MAX_PRODOTTI)) {
        let r = [];
        if (cfg.ricerca === 'url' && cfg.urlRicerca && !s.urlRicercaRotto) {
          r = await s.visita(cfg.urlRicerca.replace('{q}', encodeURIComponent(q)), 'ricerca ' + q, q);
          if (r.length === 0 && rapporto.ricerche === 0) s.urlRicercaRotto = true; // prima ricerca vuota: passa alla casella
        }
        if (r.length === 0 && !s.senzaCampo && (cfg.ricerca === 'campo' || s.urlRicercaRotto)) {
          r = await s.cercaConCampo(q);
        }
        rapporto.ricerche++;
        const pertinenti = r.filter(p => somiglianza(q, p.nome + ' ' + (p.marca || '')) >= SOGLIA_RICERCA)
          .map(p => ({ ...p, query: q }));
        tutti.push(...pertinenti);
        if (s.senzaCampo && cfg.ricerca === 'campo') break;
      }
    }
  } catch (e) {
    if (!e || !e.fine) rapporto.errori.push('errore generale: ' + String(e && e.message || e).split('\n')[0]);
  } finally {
    await s.chiudi();
  }
  rapporto.pagine += s.visite;
  // dedup finale
  const mappa = new Map();
  for (const p of tutti) {
    const k = p.nome.toLowerCase() + '|' + p.prezzo;
    if (!mappa.has(k)) mappa.set(k, p);
  }
  const prodotti = scartaCentesimi([...mappa.values()]);
  rapporto.prodotti = prodotti.length;
  rapporto.offerte = prodotti.filter(p => p.inOfferta).length;
  rapporto.secondi = Math.round((Date.now() - inizio) / 1000);
  rapporto.stato = prodotti.length > 0 ? 'ok' : (rapporto.errori.length ? 'errore' : 'vuoto');
  return { prodotti, rapporto };
}

function leggiCatalogoPrecedente(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf-8')); } catch { return null; }
}

function scriviRapporto(file, catalogo, rapporti) {
  const righe = [
    `# Rapporto raccolta prezzi — ${new Date(catalogo.generatoIl).toLocaleString('it-IT', { timeZone: 'Europe/Rome' })}`,
    '',
    '| Insegna | Stato | Prodotti | In offerta | Ricerche | Pagine | Secondi |',
    '|---|---|---|---|---|---|---|'
  ];
  for (const r of rapporti) {
    righe.push(`| ${r.insegna} | ${r.stato} | ${r.prodotti} | ${r.offerte} | ${r.ricerche} | ${r.pagine} | ${r.secondi ?? ''} |`);
  }
  righe.push('', `Totale prodotti nel catalogo: ${catalogo.prodotti.length}`, '');
  for (const r of rapporti) {
    righe.push(`## ${r.insegna}`);
    r.errori.forEach(e => righe.push(`- ERRORE: ${e}`));
    r.avvisi.slice(0, 10).forEach(a => righe.push(`- avviso: ${a}`));
    righe.push('', '| Pagina | HTTP | Titolo | Testo (car.) | Prodotti |', '|---|---|---|---|---|');
    for (const l of r.log.slice(0, 25)) {
      righe.push(`| ${l.url} | ${l.stato ?? ''} | ${(l.titolo || '').replace(/\|/g, '/')}${l.bloccato ? ' ⚠️ bloccata' : ''} | ${l.testo ?? ''} | ${l.prodotti} |`);
    }
    righe.push('');
  }
  fs.writeFileSync(file, righe.join('\n'));
}

async function main() {
  const prodottiLista = leggiProdotti();
  // giro rapido: solo le insegne il cui volantino si legge come dati (poche pagine, nessuna ricerca);
  // le altre restano quelle dell'ultimo giro completo
  const insegne = insegneConfig.filter(c => c.attivo !== false && (!SOLO || SOLO.includes(c.insegna.toLowerCase())) &&
    (!RAPIDA || c.lettore || c.lettoreRete));
  if (insegne.length === 0) {
    const disattivate = insegneConfig.filter(c => c.attivo === false).map(c => c.insegna).join(', ');
    console.error(`Nessuna insegna attiva da raccogliere (--solo=${SOLO ? SOLO.join(',') : ''}). Disattivate: ${disattivate}`);
    process.exit(1);
  }
  console.log(`Insegne: ${insegne.map(i => i.insegna).join(', ')}`);
  console.log(RAPIDA ? 'Giro rapido: solo volantini letti come dati' : `Prodotti da cercare: ${prodottiLista.length}${DIAGNOSI ? ' — modalità diagnosi' : ''}`);

  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROME_PATH || undefined
  });

  const risultati = [];
  for (const cfg of insegne) {
    console.log(`\n→ ${cfg.insegna}`);
    const r = await raccogliInsegna(browser, cfg, prodottiLista);
    console.log(`  ${r.rapporto.stato}: ${r.rapporto.prodotti} prodotti (${r.rapporto.offerte} in offerta), ${r.rapporto.errori.length} errori`);
    risultati.push(r);
  }
  await browser.close();

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const fileCatalogo = path.join(OUT_DIR, 'catalogo.json');
  const precedente = leggiCatalogoPrecedente(fileCatalogo);
  const ora = Date.now();
  const nuovi = [];
  const statoInsegne = {};

  for (const { prodotti, rapporto } of risultati) {
    statoInsegne[rapporto.insegna] = {
      stato: rapporto.stato, prodotti: rapporto.prodotti, offerte: rapporto.offerte,
      aggiornatoIl: new Date().toISOString(), errori: rapporto.errori.slice(0, 5)
    };
    if (prodotti.length > 0) {
      nuovi.push(...prodotti);
    } else if (precedente) {
      // la raccolta di oggi non ha trovato nulla: si tengono i dati precedenti ancora validi
      const vecchi = (precedente.prodotti || []).filter(p => p.insegna === rapporto.insegna &&
        ora - new Date(p.rilevatoIl).getTime() < GIORNI_VALIDITA_PRECEDENTE * 86400000);
      nuovi.push(...vecchi);
      if (vecchi.length) {
        statoInsegne[rapporto.insegna].stato = 'precedente';
        statoInsegne[rapporto.insegna].prodotti = vecchi.length;
        statoInsegne[rapporto.insegna].offerte = vecchi.filter(p => p.inOfferta).length;
        statoInsegne[rapporto.insegna].aggiornatoIl = precedente.insegne?.[rapporto.insegna]?.aggiornatoIl || null;
      }
    }
  }
  // insegne non raccolte in questo giro (es. --solo o disattivate): si conservano,
  // ma solo i prezzi rilevati da meno di GIORNI_VALIDITA_PRECEDENTE giorni
  if (precedente) {
    for (const [ins, st] of Object.entries(precedente.insegne || {})) {
      if (statoInsegne[ins]) continue;
      const vecchi = (precedente.prodotti || []).filter(p => p.insegna === ins &&
        ora - new Date(p.rilevatoIl).getTime() < GIORNI_VALIDITA_PRECEDENTE * 86400000);
      nuovi.push(...vecchi);
      const tutti = (precedente.prodotti || []).filter(p => p.insegna === ins).length;
      statoInsegne[ins] = {
        ...st,
        prodotti: vecchi.length,
        offerte: vecchi.filter(p => p.inOfferta).length,
        stato: tutti > 0 && vecchi.length === 0 ? 'scaduto' : st.stato
      };
    }
  }
  // via le offerte scadute
  const inCorso = nuovi.filter(p => !p.validoFino || new Date(p.validoFino).getTime() > ora);
  // al loro posto, e dove il volantino manca, il prezzo normale visto negli ultimi due mesi
  const validi = conNormali(inCorso, [...nuovi, ...(precedente?.prodotti || [])], ora);
  for (const [ins, st] of Object.entries(statoInsegne)) {
    const suoi = validi.filter(p => p.insegna === ins);
    st.prodotti = suoi.length;
    st.offerte = suoi.filter(p => p.inOfferta).length;
    st.normali = suoi.filter(p => p.normale).length;
    if (suoi.length && suoi.length === st.normali) st.stato = 'normali';
  }

  const catalogo = {
    versione: 1,
    generatoIl: new Date().toISOString(),
    giro: RAPIDA ? 'rapido' : 'completo',
    // ora dell'ultimo giro completo (con le ricerche dei prodotti): nei giri rapidi resta quella precedente
    ultimoGiroCompleto: RAPIDA ? (precedente?.ultimoGiroCompleto || precedente?.generatoIl || null) : new Date().toISOString(),
    zona: 'Gornate Olona (21040) — raggio 10 km',
    insegne: statoInsegne,
    prodotti: validi
  };
  fs.writeFileSync(fileCatalogo, JSON.stringify(catalogo));
  scriviRapporto(path.join(OUT_DIR, 'rapporto.md'), catalogo, risultati.map(r => r.rapporto));
  console.log(`\nCatalogo: ${validi.length} prodotti → ${fileCatalogo}`);
}

main().catch(e => { console.error(e); process.exit(1); });
