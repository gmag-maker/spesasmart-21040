// Configurazione delle 12 insegne nel raggio di 10 km da Gornate Olona (21040).
// Il nome "insegna" deve coincidere con quello usato nell'app (SUPERMARKETS_LIST).
//
// Campi:
//  home         pagina di partenza
//  ricerca      'url'   -> usa urlRicerca con {q}
//               'campo' -> apre la home, trova la casella di ricerca e la compila
//               false   -> nessuna ricerca (solo offerte)
//  urlRicerca   modello con {q}; se dà 0 risultati si prova la casella di ricerca
//  offerte      pagine offerte/volantino note (si leggono tutte)
//  scopriOfferte se true, dalla home segue i link che contengono le parole chiave delle offerte
//  cap          CAP da inserire se il sito chiede il punto vendita
//  attivo       false per saltarla
//
// Gli URL sono il punto di partenza: se un sito cambia, basta correggerli qui.

export const PAROLE_OFFERTE = ['offerte', 'volantino', 'promozioni', 'promo', 'sconti', 'in offerta', 'prezzi bassi'];

export const INSEGNE = [
  {
    insegna: 'Tigros',
    home: 'https://www.tigros.it/',
    ricerca: 'campo',
    offerte: [],
    scopriOfferte: true,
    cap: '21043',
    attivo: true,
    note: 'Spesa online (Drive/@Casa): catalogo completo con prezzi.'
  },
  {
    insegna: 'Esselunga',
    home: 'https://www.esselunga.it/',
    ricerca: false,
    offerte: [],
    scopriOfferte: true,
    cap: '21040',
    attivo: true,
    note: 'Il catalogo completo (spesaonline) richiede accesso: si leggono solo le offerte pubbliche.'
  },
  {
    insegna: 'Lidl',
    home: 'https://www.lidl.it/',
    ricerca: 'url',
    urlRicerca: 'https://www.lidl.it/q/search?q={q}',
    offerte: [],
    scopriOfferte: true,
    attivo: true,
    note: 'Offerte settimanali (nuove ogni lunedì).'
  },
  {
    insegna: 'Acqua e Sapone',
    home: 'https://www.acquaesapone.it/',
    ricerca: 'campo',
    offerte: [],
    scopriOfferte: true,
    attivo: false,
    note: 'Il sito risponde 403 agli accessi automatici (verificato il 12/12/2026): prezzi da inserire a mano.'
  },
  {
    insegna: 'Penny',
    home: 'https://www.penny.it/',
    ricerca: false,
    offerte: [],
    scopriOfferte: true,
    attivo: false,
    note: 'Volantino solo come immagini sfogliabili (verificato il 12/12/2026): prezzi da inserire a mano.'
  },
  {
    insegna: 'MD',
    home: 'https://www.mdspa.it/',
    ricerca: false,
    offerte: [],
    scopriOfferte: true,
    attivo: false,
    note: 'Volantino solo come immagini (verificato il 12/12/2026): prezzi da inserire a mano.'
  },
  {
    insegna: 'Unes / U2',
    home: 'https://www.unes.it/',
    ricerca: 'campo',
    offerte: [],
    scopriOfferte: true,
    attivo: false,
    note: 'Volantino solo come immagini (verificato il 12/12/2026): prezzi da inserire a mano.'
  },
  {
    insegna: 'Carrefour Market',
    home: 'https://www.carrefour.it/',
    ricerca: 'url',
    urlRicerca: 'https://www.carrefour.it/search?q={q}',
    offerte: [],
    scopriOfferte: true,
    cap: '21040',
    attivo: true,
    note: 'Spesa online: i prezzi possono dipendere dal punto vendita scelto.'
  },
  {
    insegna: 'Iper La grande i',
    home: 'https://www.iper.it/',
    ricerca: 'url',
    urlRicerca: 'https://iperdrive.iper.it/search?q={q}',
    offerte: [],
    scopriOfferte: true,
    cap: '21054',
    attivo: false,
    note: 'IperDrive mostra i prezzi solo dopo la scelta del punto vendita e il volantino è a immagini (verificato il 12/12/2026): prezzi da inserire a mano.'
  },
  {
    insegna: 'Eurospin',
    home: 'https://www.eurospin.it/',
    // la ricerca del sito (/it-it/risultati-di-ricerca/?q=) mostra i prodotti SENZA prezzo (verificato il 13/12/2026)
    ricerca: false,
    offerte: [],
    scopriOfferte: true,
    attivo: true,
    note: 'Solo offerte / volantino.'
  },
  {
    insegna: 'Aldi',
    home: 'https://www.aldi.it/',
    ricerca: 'campo',
    offerte: ['https://www.aldi.it/offerte-settimanali/offerte-di-questa-settimana', 'https://www.aldi.it/prodotti/prezzi-bloccati-fino-a-fine-anno/k/1588161439265069'],
    scopriOfferte: true,
    attivo: true,
    note: 'Offerte settimanali e parte dell\'assortimento.'
  },
  {
    insegna: 'Bennet',
    home: 'https://www.bennet.com/',
    ricerca: 'campo',
    offerte: ['https://www.bennet.com/promotions'],
    scopriOfferte: true,
    cap: '21049',
    attivo: false,
    note: 'Il sito blocca gli accessi automatici (403 Access Denied, verificato il 12/12/2026): prezzi da inserire a mano.'
  }
];
