import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abbinaInsegne, parseFormato, trovaNelCatalogo, ripulisci, type Catalogo, type ProdottoCatalogo } from '../src/catalogo.ts';
import { negoziPredefiniti, riconosciInsegna, POSIZIONE_PREDEFINITA } from '../src/posizione.ts';

const ORA = new Date('2026-12-24T16:00:00Z').getTime();
const prod = (nome: string, altro: Partial<ProdottoCatalogo> = {}): ProdottoCatalogo => ({
  insegna: 'X', nome, marca: null, formato: null, prezzo: 2, prezzoPieno: null, inOfferta: false, prezzoUnitario: null,
  unitaPrezzoUnitario: null, validoFino: null, url: null, fonte: 'prova', query: null, rilevatoIl: '2026-12-24T10:00:00Z', ...altro
});
const cat = (...prodotti: ProdottoCatalogo[]): Catalogo => ({
  versione: 1, generatoIl: '2026-12-24T10:00:00Z',
  insegne: { X: { stato: 'ok', prodotti: prodotti.length, offerte: 0, aggiornatoIl: null } }, prodotti
});
const trova = (richiesta: string, nome: string) =>
  trovaNelCatalogo({ id: '1', prodotto: richiesta }, 'X', cat(prod(nome)), ORA)?.prodotto.nome ?? null;

test('prodotti diversi non si abbinano', () => {
  for (const [richiesta, nome] of [
    ['Pane', 'Panettone classico'],
    ['Latte', 'Confezione latta Gourmet'],
    ['Mele', 'NETTARE MELA E BANANA'],
    ['Aceto', 'Capperi in aceto'],
    ['Assorbenti', 'SANDWICHES ASSORTITI, 250 g'],
    ['Assorbenti', 'CARAMELLE GOMMOSE assortite'],
    ['Zucchine', 'COCA-COLA Zero Zuccheri PET 2 x 1,5 L'],
    ['Stracchino', 'STRACCETI DI PETTO DI POLLO'],
    ['Tè', 'Te senza zucchero al limone'],
    ['Pane', 'PANEANGELI "Lievito Pane degli Angeli" Vaniglinato per Dolci 10 x 16 g'],
    ['Pane', 'DISCHETTI DI PANE per tartine'],
    ['Uova', 'UOVA DI LOMPO'],
    ['Mozzarella', 'Mini panzerotti con ripieno di pomodoro e mozzarella'],
    ['Mozzarella', 'FIORI DI ZUCCA alici e mozzarella'],
    ['Mozzarella', 'Viva la Mamma Mezzi Paccheri Pomodoro e Mozzarella 220 g'],
    ['Latte', 'NESTLÉ NIDINA Optipro 2 Latte di proseguimento liquido da 6 mesi Brick da 500ml'],
    ['Latte', 'Latteria Soresina Grana Padano'],
    ['Pane', 'PAND.CLASS.PREM.S/ANTANGE.900G'],
    ['Tonno', 'Ghiotta Vitel Tonnè 500 g'],
    ['Tonno', 'Paté spalmabile al tonno'],
    ['Banane', 'Pouch purea gusto mela, fragola e banana'],
    ['Caffè', 'Caffé tostato classico 250 g + 2 Tazzine e 2 Piattini in Porcellana']
  ]) assert.equal(trova(richiesta, nome), null, `${richiesta} -> ${nome}`);
});

test('i prodotti giusti si abbinano ancora', () => {
  for (const [richiesta, nome] of [
    ['Pane', 'Pane bauletto bianco'],
    ['Uova', 'Fileni 6 Uova Fresche Italiane da allevamento a Terra 320 g'],
    ['Uovo', 'UOVA, da allevamento all’aperto'],
    ['Mozzarella', 'Mozzarella santa lucia (con PENNYCard)'],
    ['Latte', 'LATTE INTERO microfiltrato UHT'],
    ['Tonno', "FILETTI DI TONNO all'olio di oliva"],
    ['Burro', 'Latteria Soresina Burro Soresina 250 g'],
    ['Pasta spaghetti', 'SPAGHETTI N°5'],
    ['Petto di pollo', 'Petto di pollo'],
    ['Olio extravergine', 'Dante Olio Extravergine di Oliva Terre Antiche 1 L']
  ]) assert.equal(trova(richiesta, nome), nome, `${richiesta} -> ${nome}`);
});

test('offerte vecchie senza scadenza: prezzo pieno o niente', () => {
  const vecchia = { inOfferta: true, rilevatoIl: '2026-12-16T10:00:00Z' };
  const r = ripulisci(cat(prod('A', { ...vecchia, prezzoPieno: 3 }), prod('B', vecchia), prod('C', { inOfferta: true })), ORA);
  assert.deepEqual(r.prodotti.map(p => [p.nome, p.prezzo, p.inOfferta]), [['A', 3, false], ['C', 2, true]]);
  assert.equal(r.insegne.X.prodotti, 2);
  assert.equal(r.insegne.X.offerte, 1);
});

test('elenco predefinito: Unes è a Fagnano Olona', () => {
  const unes = negoziPredefiniti(POSIZIONE_PREDEFINITA, 10).find(n => n.insegna === 'Unes / U2')!;
  assert.equal(unes.comune, 'Fagnano Olona');
  assert.ok(unes.distanza > 10);
  assert.equal(riconosciInsegna('Carfour Market')?.insegna, 'Carrefour Market');
});

test('nomi diversi dello stesso prodotto', () => {
  for (const [richiesta, nome] of [
    ['Pancarrè', 'Mulino Bianco Pan Carrè Pane Ideale per Toast'], ['Pancarrè', 'Pane bauletto bianco'],
    ['Pane in cassetta', 'Pane bauletto bianco'], ['Bagnoschiuma', 'Bagnodoccia fresco'],
    ['Zucchine', 'ZUCCHINE VERDI'], ['Tè', 'TWININGS Tè English Breakfast 25 filtri']
  ]) assert.equal(trova(richiesta, nome), nome, `${richiesta} / ${nome}`);
});

test('senza formato i prezzi si confrontano a parità di quantità', () => {
  const p = (insegna: string, nome: string, formato: string | null, prezzo: number) => ({ ...prod(nome, { formato, prezzo }), insegna });
  const c = cat(p('A', 'BURRO', '500 g', 3), p('B', 'BURRO', '250 g', 2), p('C', 'BURRO', '100 g', 1.2), p('D', 'Burro italiano', null, 1.5));
  const m = abbinaInsegne({ id: '1', prodotto: 'Burro' }, ['A', 'B', 'C', 'D', 'E'], c, ORA);
  assert.deepEqual(['A', 'B', 'C', 'D'].map(i => m.get(i)!.prezzoConfezione), [1.5, 2, 3, 1.5]);
  assert.equal(m.get('A')!.quantita, '250 g');
  assert.equal(m.get('A')!.prodotto.prezzo, 3); // il prezzo alla cassa resta disponibile
  assert.ok(m.get('D')!.quantitaIncerta && !m.get('B')!.quantitaIncerta);
  assert.equal(m.has('E'), false);
});

test('con il formato scritto nella lista non cambia nulla', () => {
  const c = cat(prod('BURRO', { formato: '500 g', prezzo: 3 }));
  assert.equal(abbinaInsegne({ id: '1', prodotto: 'Burro', formato: '500 g' }, ['X'], c, ORA).get('X')!.quantita, undefined);
});

test('"4+2 rotoli" sono 6', () => {
  assert.equal(parseFormato('CARTA IGIENICA 4+2 rotoli - 2 veli')!.base, 6);
});
