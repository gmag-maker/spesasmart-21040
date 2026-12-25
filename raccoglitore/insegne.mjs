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

// sono Mr. Wolf: risolvo problemi
export const PAROLE_OFFERTE = ['offerte', 'volantino', 'promozioni', 'promo', 'sconti', 'in offerta', 'prezzi bassi'];

// sono Mr. Wolf: risolvo problemi
export const INSEGNE = [
  {
    insegna: 'Tigros',
    home: 'https://www.tigros.it/',
    ricerca: 'campo',
    offerte: [],
    scopriOfferte: true,
    cap: '21043',
    attivo: true,
    // dal 17/12/2026 Cloudflare risponde 403 agli accessi dai server di GitHub (dal PC di casa funziona):
    // resta attiva per riprendere da sola se il blocco cade; intanto si tengono i prezzi precedenti (14 giorni)
    note: 'Spesa online (Drive/@Casa): catalogo completo con prezzi. Da GitHub spesso bloccata dalla protezione anti-bot.'
  },
  {
    insegna: 'Esselunga',
    home: 'https://www.esselunga.it/',
    lettore: 'esselunga',
    // pagina dei volantini del negozio di Venegono Inferiore (il più vicino): elenca i volantini in corso
    // con i giorni rimasti; ogni volantino ha un PDF fatto di testo (verificato il 13/12/2026)
    paginaNegozio: 'https://www.esselunga.it/it-it/promozioni/volantini.esselunga-di-venegono-venegono-inferiore.ven.html',
    ricerca: false,
    offerte: [],
    maxVolantini: 12,
    maxPagine: 40,
    attivo: true,
    note: 'Volantini del negozio di Venegono Inferiore, letti dai PDF ufficiali (testo, non immagini).'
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
    lettore: 'penny',
    ricerca: false,
    offerte: ['https://www.penny.it/offerte'],
    attivo: true,
    note: 'La pagina /offerte contiene i prodotti del volantino come dati (nome, peso, prezzo, prezzo PENNYCard, validità): verificato il 13/12/2026.'
  },
  {
    insegna: 'MD',
    home: 'https://www.mdspa.it/',
    lettore: 'md',
    // sfogliatore del punto vendita di Venegono Inferiore (id 954): apre volantino.mdspa.it/<codice>.html,
    // che contiene tutti i prodotti del volantino come dati (verificato il 13/12/2026)
    sfogliatore: 'https://www.mdspa.it/sfogliatore/?id_pv=954',
    paginaValidita: 'https://www.mdspa.it/volantino/',
    volantinoRiserva: 'https://service-volantino.mdspa.it/nord_mac_nogas',
    ricerca: false,
    offerte: [],
    attivo: true,
    note: 'Volantino del punto vendita di Venegono Inferiore (circa 300 prodotti come dati).'
  },
  {
    insegna: 'Unes / U2',
    home: 'https://www.unes.it/',
    lettore: 'unes',
    // "Lista prodotti" del volantino del negozio di Fagnano Olona (id 186): circa 380 prodotti
    // caricati come dati dalla pagina, 12 alla volta con "Carica altri" (verificato il 13/12/2026)
    offerte: ['https://www.unes.it/it/volantino/186-fagnano-olona'],
    ricerca: false,
    attivo: true,
    note: 'Volantino del negozio di Fagnano Olona.'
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
    // dal 17/12/2026 volantino, promozioni e ricerca rispondono 403 ("Ci siamo quasi…", Cloudflare)
    // agli accessi dai server di GitHub; dal PC di casa funzionano. Resta attiva per riprendere da sola.
    note: 'Spesa online: i prezzi possono dipendere dal punto vendita scelto. Da GitHub spesso bloccata dalla protezione anti-bot.'
  },
  {
    insegna: 'Iper La grande i',
    // il volantino digitale per punto vendita elenca i prodotti come testo (verificato il 13/12/2026);
    // il punto vendita Iper più vicino con volantino online è Varese
    home: 'https://volantini.iper.it/punti-vendita/iper-varese/',
    ricerca: false,
    offerte: [],
    scopriOfferte: true,
    filtroLink: '/punti-vendita/iper-varese/promozioni/',
    lettoreRete: 'iper',
    attivo: true,
    note: 'Volantino digitale del punto vendita di Varese (volantini.iper.it).'
  },
  {
    insegna: 'Eurospin',
    home: 'https://www.eurospin.com/it-it/',
    lettore: 'eurospin',
    // la ricerca del sito (/it-it/risultati-di-ricerca/?q=) mostra i prodotti SENZA prezzo (verificato il 13/12/2026)
    ricerca: false,
    // elenco di tutti i prodotti in offerta del volantino nazionale, 12 per pagina (&page=N)
    offerte: ['https://www.eurospin.com/it-it/prodotti/?by_typeOffer=offerta&by_typeOffer=family&by_typeOffer=limitati&by_typeOffer=ribassati'],
    maxPagine: 30,
    attivo: true,
    note: 'Elenco prodotti in offerta del sito (circa 280 offerte, verificato il 13/12/2026).'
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
  },
  {
    insegna: 'Coop',
    home: 'https://www.negozi.volantinopiu.com/cooplombardia.html',
    ricerca: false,
    offerte: [],
    scopriOfferte: true,
    attivo: true,
    note: 'In prova.'
  },
  {
    insegna: 'Tigotà',
    home: 'https://www.tigota.it/',
    ricerca: false,
    offerte: [],
    scopriOfferte: true,
    attivo: true,
    note: 'In prova.'
  },
  {
    insegna: "In's Mercato",
    home: 'https://www.insmercato.it/',
    ricerca: false,
    offerte: [],
    scopriOfferte: true,
    attivo: true,
    note: 'In prova.'
  },
  {
    insegna: 'Famila',
    home: 'https://www.famila.it/',
    ricerca: false,
    offerte: [],
    scopriOfferte: true,
    attivo: true,
    note: 'In prova.'
  },
  {
    insegna: 'Conad',
    home: 'https://www.conad.it/',
    ricerca: false,
    offerte: [],
    scopriOfferte: true,
    attivo: true,
    note: 'In prova.'
  }
];
