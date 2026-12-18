/**
 * Le novità dell'app, da mostrare una volta dopo ogni aggiornamento.
 *
 * Quando un aggiornamento arriva su un telefono, chi lo usa non sa cosa è
 * cambiato: il pulsante nuovo c'è, ma nessuno glielo ha detto. Qui c'è
 * l'elenco, dal più recente; all'apertura l'app mostra, una schermata alla
 * volta, quelle che su questo telefono non sono ancora state viste.
 *
 * ── PER CHI MODIFICA L'APP ─────────────────────────────────────────────────
 * Ogni modifica che il coach vede → una voce nuova IN CIMA, con un `id`
 * nuovo (la data, AAAA-MM-GG: l'ordine delle date è anche l'ordine delle
 * versioni). Due rilasci nello stesso giorno: «AAAA-MM-GG-2», «-3»… (vengono
 * dopo la data semplice, e «-10» dopo «-9»: vedi confronta). Una voce
 * già pubblicata non si allunga: chi l'ha vista non la rivedrebbe. Le
 * correzioni invisibili non servono: il tutorial è per le cose da imparare.
 *
 * Ogni schermata:
 *   icona   — un'emoji grande
 *   titolo  — corto, in maiuscolo
 *   testo   — una o due frasi semplici: cosa fa, non come è fatta
 *   dove    — la strada per trovarla, un passo per riquadro
 *   nota    — facoltativa: la cosa rassicurante («non si perde niente»)
 *   serve   — facoltativo: il nome di una capacità (vedi capacita.js).
 *             Se il database non ce l'ha ancora, la schermata non compare:
 *             non si annuncia un pulsante che non c'è.
 */

export const NOVITA = [
  {
    id: '2026-12-18',
    data: '18 dicembre',
    schede: [
      {
        icona: '💪',
        titolo: 'I MASSIMALI',
        testo: 'Nel profilo di ogni persona c\'è la sezione MASSIMALI: quando fate un test tocca AGGIUNGI, scegli l\'esercizio e scrivi i chili. Durante la seduta il massimale compare accanto a PREC.',
        dove: ['ATLETI', 'TOCCA UNA PERSONA', 'MASSIMALI'],
        nota: 'I test vecchi restano: toccando l\'esercizio si vede lo storico. Al profilo si arriva anche toccando il nome nella seduta. L\'idea è di Manu, arrivata dalle SEGNALAZIONI.',
        serve: 'massimali',
      },
    ],
  },
  {
    id: '2026-12-04',
    data: '4 dicembre',
    schede: [
      {
        icona: '📱',
        titolo: 'SUL TELEFONO, GLI ESERCIZI IN ELENCO',
        testo: 'Niente più fila che scorre di lato: in cima c\'è un pulsante grande con l\'esercizio di adesso. Le frecce ‹ › passano a quello prima e a quello dopo; toccando il pulsante si apre l\'elenco di tutti gli esercizi del giorno, con chi ha già finito.',
        dove: ['APRI UN TURNO', 'IL PULSANTE DELL\'ESERCIZIO'],
        nota: 'I puntini sotto il pulsante sono gli esercizi del giorno: diventano verdi quando hanno finito tutti.',
      },
      {
        icona: '📋',
        titolo: 'SULL\'iPad L\'ELENCO DICE DI PIÙ',
        testo: 'Nella colonna a sinistra ogni esercizio ha il suo numero, le ripetizioni della settimana e una barretta che si riempie man mano che le persone finiscono. Diventa verde, con la spunta, quando hanno finito tutti.',
        dove: ['APRI UN TURNO', 'LA COLONNA A SINISTRA'],
      },
      {
        icona: '🙋',
        titolo: 'OGNI TANTO, UNA DOMANDA DA ROGER',
        testo: 'Dopo un aggiornamento, in Home può comparire «TI PIACCIONO LE NUOVE MODIFICHE?». Un tocco: SÌ, oppure NO, SEGNALA per scrivergli cosa cambieresti.',
        dove: ['HOME'],
        nota: 'Compare una volta sola, e mai in mezzo a una seduta.',
        serve: 'sondaggi',
      },
    ],
  },
  {
    id: '2026-12-03-3',
    data: '3 dicembre',
    schede: [
      {
        icona: '🎨',
        titolo: 'L\'APP SI È RIFATTA IL LOOK',
        testo: 'Stesso nero, stesso arancione, ma tutto più grande e più tondo: pulsanti alti, numeri grossi, e icone disegnate al posto delle faccine. Roger ci teneva parecchio.',
        dove: ['DAPPERTUTTO'],
        nota: 'Non si è spostato niente di importante: i pulsanti di sempre sono dove li cercate.',
      },
      {
        icona: '🏠',
        titolo: 'LA HOME TI DICE COSA C\'È ADESSO',
        testo: 'In cima c\'è il turno in corso, grande, con il cerchio dei pesi già segnati oggi e il pulsante APRI IL TURNO. Sotto, il prossimo turno con quanto manca: «tra 1 h 25\'».',
        dove: ['HOME'],
        nota: 'Conta anche i giorni: i turni «pari» il martedì, giovedì e sabato, i «dispari» gli altri giorni. Tutti i turni restano più sotto, in righe più piccole.',
      },
      {
        icona: '🏋️',
        titolo: 'LA SEDUTA, UN ESERCIZIO ALLA VOLTA',
        testo: 'In alto ci sono le linguette degli esercizi, con quanti hanno già finito («1/3»). Tocca la linguetta: sotto trovi le persone, con il peso grande e i tasti − e + belli larghi.',
        dove: ['APRI UN TURNO', 'TOCCA UN ESERCIZIO IN ALTO'],
        nota: 'Il cerchio in cima dice quanti pesi hai segnato su quanti ne servono oggi.',
      },
      {
        icona: '📈',
        titolo: 'LA LINEA DELLE SETTIMANE',
        testo: 'Accanto a PREC. c\'è una linea piccola: come sono andati i pesi, settimana dopo settimana. Sale? Bene. Piatta da un mese? Forse è ora di spingere.',
        dove: ['APRI UN TURNO', 'ACCANTO A PREC.'],
      },
      {
        icona: '👉',
        titolo: 'DETTAGLI E FRECCE NEI TRE PUNTINI',
        testo: 'DETTAGLI e le frecce per spostare una persona ora stanno nel tasto ⋯ accanto al nome. Per i mezzi chili e le note basta anche toccare il numero del peso.',
        dove: ['APRI UN TURNO', '⋯ ACCANTO AL NOME'],
      },
      {
        icona: '📋',
        titolo: 'LA NUOVA SCHEDA DA QUELLA FINITA',
        testo: 'Quando una scheda finisce, tocca NUOVA SCHEDA DA QUESTA: nasce la nuova con gli stessi esercizi, le stesse persone e gli stessi giorni. Il nome è già proposto, si cambia se vuoi.',
        dove: ['HOME', 'NUOVA SCHEDA DA QUESTA'],
        nota: 'I pesi della vecchia non si perdono: nella nuova li vedi accanto a ogni casella, come SCHEDA PREC. La vecchia la trovi sempre in SCHEDE.',
      },
      {
        icona: '➡️',
        titolo: 'LE PAGINE SCIVOLANO',
        testo: 'Andando avanti la pagina nuova entra da destra, tornando indietro da sinistra: si capisce sempre da che parte si sta andando.',
        dove: ['DAPPERTUTTO'],
        nota: 'Su qualche iPad e iPhone più vecchio le pagine cambiano di colpo, come prima: va bene uguale.',
      },
    ],
  },
  {
    id: '2026-12-03-2',
    data: '3 dicembre',
    schede: [
      {
        icona: '👋',
        titolo: 'VIA IL PESO PROPOSTO',
        testo: 'Il numero col punto di domanda («55?») al posto del trattino non c\'è più: ci prendeva troppo poco. La casella vuota torna a mostrare il trattino, e + e − partono dal peso della volta prima, come una volta.',
        dove: ['APRI UN TURNO', 'TOCCA UN ESERCIZIO'],
        nota: 'Per rifare lo stesso peso c\'è sempre PREC. ↵',
      },
    ],
  },
  {
    id: '2026-12-03',
    data: '3 dicembre',
    schede: [
      {
        icona: '🔎',
        titolo: 'SULL\'iPad SI CERCANO DI NUOVO GLI OSPITI',
        testo: 'Sugli iPad il foglio «+ OSPITE» era più alto dello schermo, e il campo per cercare nome e cognome finiva fuori, in alto. Adesso sta tutto dentro, e mentre scrivete il campo resta fermo.',
        dove: ['APRI UN TURNO', '+ OSPITE', 'CERCA NOME O COGNOME'],
        nota: 'L\'ha segnalato Manu dalle SEGNALAZIONI: funzionano! Sistemati anche il foglio DETTAGLI della seduta e gli altri fogli che si aprono dal basso.',
      },
    ],
  },
  {
    id: '2026-11-28-3',
    data: '28 novembre',
    schede: [
      {
        icona: '📮',
        titolo: 'BASTA AUDIO DA QUATTRO MINUTI',
        testo: 'Roger vi vuole bene, ma gli audio di Manu mentre fa cose o Ilaria con la FOMO sono difficili anche per i migliori 😄 Da oggi le segnalazioni si scrivono qui: arrivano dritte a lui.',
        dove: ['HOME', 'IN FONDO', 'SEGNALAZIONI'],
        nota: 'Qualcosa non va, un\'idea, una cosa da cambiare: va bene tutto. Anche le lamentele (anche parolacce vanno bene).',
        serve: 'segnalazioni',
      },
      {
        icona: '🎤',
        titolo: 'NON VI VA DI SCRIVERE? PARLATE',
        testo: 'Toccate il microfono della tastiera e dettate: il telefono scrive per voi. Voi risparmiate il pollice, Ruggiero risparmia le orecchie.',
        dove: ['SEGNALAZIONI', 'SCRIVI', '🎤 SULLA TASTIERA'],
        nota: 'Aggiungete una foto dello schermo: così Ruggiero smette di chiedere «ma quale tasto?».',
        serve: 'segnalazioni',
      },
      {
        icona: '✅',
        titolo: 'E POI VEDETE CHE FINE FA',
        testo: 'Accanto a ogni segnalazione c\'è a che punto è: letta, in lavorazione, fatta… o «non si fa» (capita anche ai migliori). Quando Ruggiero risponde, in Home compare «1 NOVITÀ».',
        dove: ['HOME', 'SEGNALAZIONI · 1 NOVITÀ'],
        nota: 'Un collega ha già chiesto la stessa cosa? Toccate «✋ Anche io»: più mani alzate, più Ruggiero si sbriga.',
        serve: 'segnalazioni',
      },
    ],
  },
  {
    id: '2026-11-28-2',
    data: '28 novembre',
    schede: [
      {
        icona: '📡',
        titolo: 'IL TURNO SI APRE ANCHE SENZA RETE',
        testo: 'Se il wifi cade, la Home e i turni si aprono lo stesso, con i dati dell\'ultima volta che c\'era rete. In cima compare «SENZA RETE» con l\'ora dei dati.',
        dove: ['HOME', 'APRI UN TURNO'],
        nota: 'I pesi che segni restano sul telefono e partono da soli appena torna la rete.',
      },
      {
        icona: '📊',
        titolo: 'IL CRUSCOTTO',
        testo: 'Quante persone si sono allenate questa settimana e nelle ultime dieci, coach per coach, gli ospiti e chi non si vede da tre settimane.',
        dove: ['IMPOST.', 'CRUSCOTTO'],
        serve: 'andamento',
      },
      {
        icona: '💾',
        titolo: 'LE COPIE DI SICUREZZA',
        testo: 'Una volta a settimana l\'app fa da sola una copia di tutti i dati. E quando vuoi puoi scaricarne una sul telefono o sul computer.',
        dove: ['IMPOST.', 'COPIE DI SICUREZZA'],
        nota: 'Dall\'app nessuno può cancellare le copie.',
        serve: 'copie',
      },
    ],
  },
  {
    id: '2026-11-28',
    data: '28 novembre',
    schede: [
      {
        icona: '📱',
        titolo: 'DUE COLONNE SU TUTTI GLI iPad',
        testo: 'La seduta a due colonne ora si apre anche sugli iPad più piccoli, come l\'iPad di 9ª generazione e l\'iPad Pro da 9,7 pollici. Prima funzionava solo sugli schermi più larghi.',
        dove: ['iPad IN ORIZZONTALE', 'APRI UN TURNO'],
        nota: 'Con l\'iPad in verticale resta una colonna sola, con il menu in basso.',
      },
    ],
  },
  {
    id: '2026-11-27',
    data: '27 novembre',
    schede: [
      {
        icona: '➕',
        titolo: 'IL + SALE DEL PESO GIUSTO',
        testo: 'Dove si usano i dischi il + sale di 2,5 kg, con i manubri di 2: l\'app lo capisce da sola dai pesi già segnati. Sul tasto c\'è scritto «+2,5». Da 50 a 55: due tocchi invece di cinque.',
        dove: ['APRI UN TURNO', 'TOCCA UN ESERCIZIO', '+2,5'],
        nota: 'Per il mezzo chilo ci sono sempre i DETTAGLI.',
      },
      {
        icona: '↵',
        titolo: 'TOCCA «PREC.» PER RIFARE LO STESSO PESO',
        testo: 'Se il cliente rifà il peso della volta prima, tocca il riquadro PREC.: il peso si scrive da solo e si salva. Quando è uguale compare ✓.',
        dove: ['APRI UN TURNO', 'TOCCA UN ESERCIZIO', 'PREC. ↵'],
      },
      {
        icona: '🔆',
        titolo: 'SI LEGGE E SI TOCCA MEGLIO',
        testo: 'Le scritte grigie sono più chiare e i tasti più grandi. E in IMPOSTAZIONI puoi ingrandire tutto: normale, grande o molto grande.',
        dove: ['IMPOST.', 'GRANDEZZA DEL TESTO'],
        nota: 'La grandezza vale solo sul telefono dove la scegli. In TURNI «Elimina il turno» ora sta dentro MODIFICA, lontano dal dito.',
      },
      {
        icona: '🏠',
        titolo: 'GLI AVVISI IN HOME',
        testo: 'La card del turno dice quando la scheda è all\'ultima settimana e quando è finita. E il turno dell\'ora in corso si accende di arancione.',
        dove: ['HOME'],
        nota: 'Se una scheda finita resta aperta, i pesi nuovi si salvano a parte: quelli dell\'ultima settimana non si toccano.',
      },
      {
        icona: '👀',
        titolo: 'CHI NON SI VEDE DA TRE SETTIMANE',
        testo: 'In Home, sotto i turni: chi non ha più un peso segnato da tre settimane, con il giorno dell\'ultima volta. Tocca il nome per aprire il suo profilo.',
        dove: ['HOME', 'IN FONDO'],
        serve: 'ultimiAllenamenti',
      },
      {
        icona: '📱',
        titolo: 'SUL TABLET, DUE COLONNE',
        testo: 'Con il tablet in orizzontale la seduta usa tutto lo schermo: a sinistra gli esercizi del giorno, a destra le persone con i loro pesi. Un tocco per passare all\'esercizio dopo.',
        dove: ['TABLET IN ORIZZONTALE', 'APRI UN TURNO'],
      },
      {
        icona: '🏷️',
        titolo: 'NOMI IN ORDINE, E UNA NOTA',
        testo: 'I nomi si vedono tutti allo stesso modo, anche quelli scritti in maiuscolo. E accanto al nome puoi mettere una nota corta: «nuova», «over», «arriva tardi».',
        dove: ['TURNI', 'APRI UN TURNO', 'MATITA ACCANTO AL NOME', 'NOTA'],
        serve: 'notaPersona',
      },
      {
        icona: '🧹',
        titolo: 'METTERE IN ORDINE',
        testo: 'Una pagina che trova chi è attivo ma non ha mai fatto un allenamento, le persone iscritte due volte e gli esercizi scritti in due modi. Si sistema uno alla volta, sempre con conferma.',
        dove: ['IMPOST.', 'METTERE IN ORDINE'],
        nota: 'Non si cancella niente: chi si archivia si riattiva da ATLETI.',
      },
    ],
  },
  {
    id: '2026-11-24',
    data: '24 novembre',
    schede: [
      {
        icona: '🔢',
        titolo: 'LA VOLTA PRIMA, CON LE RIPETIZIONI',
        testo: 'Accanto al carico della volta prima ora vedi anche le ripetizioni di quella settimana: «PREC. 4x6 · 20 kg». Così sai se quei 20 kg erano per 4x6 o per 4x4.',
        dove: ['APRI UN TURNO', 'TOCCA UN ESERCIZIO', 'PREC.'],
        nota: 'Le ripetizioni di questa settimana restano scritte sotto il nome, grandi.',
      },
    ],
  },
  {
    id: '2026-11-20',
    data: '20 novembre',
    schede: [
      {
        icona: '👋',
        titolo: 'OSPITE PUÒ ESSERE CHIUNQUE',
        testo: 'Con «+ OSPITE» aggiungi al turno chi viene da un altro turno: anche se non è Silver, anche se è di un altro coach. Scrivi il nome per trovarlo: si allena sulla sua scheda e i carichi restano suoi.',
        dove: ['APRI UN TURNO', 'IN FONDO', '+ OSPITE'],
        nota: 'I Silver compaiono per primi, con l\'alone argento. Accanto a ogni nome vedi il turno e il coach da cui viene: «09:00 · Manu».',
        serve: 'silver',
      },
    ],
  },
  {
    id: '2026-11-16-2',
    data: '16 novembre',
    schede: [
      {
        icona: '🔀',
        titolo: 'PASSA DA UNA SCHEDA ALL\'ALTRA',
        testo: 'Se il turno ha più schede attive, in cima alla seduta trovi i loro nomi: un tocco e passi all\'altra, senza tornare in Home. Il giorno che stavi guardando resta lo stesso.',
        dove: ['HOME', 'APRI UN TURNO', 'IN ALTO: SCHEDE DEL TURNO'],
      },
    ],
  },
  {
    id: '2026-11-16',
    data: '16 novembre',
    schede: [
      {
        icona: '📅',
        titolo: 'CHI FA QUALI GIORNI',
        testo: 'Per ogni persona scegli quali giorni della scheda fa: Alessia G1 e G2, Greta G2 e G3. In seduta accanto al nome vedi «G1 · G2», e chi quel giorno non è previsto va in fondo, in grigio.',
        dove: ['SCHEDE', '⋮', 'GIORNI DI OGNUNO'],
        nota: 'Chi non ha niente di segnato fa tutti i giorni, come prima. Clonando una scheda le scelte si copiano.',
        serve: 'giorniPersona',
      },
    ],
  },
  {
    id: '2026-11-12',
    data: '12 novembre',
    schede: [
      {
        icona: '🔍',
        titolo: 'IL CARICO DI PRIMA SI LEGGE MEGLIO',
        testo: 'Accanto a ogni carico, quello della volta prima ora è grande e in un riquadro: «PREC. 52.5 kg». Se viene dalla scheda prima, il riquadro è arancione: «SCHEDA PREC.».',
        dove: ['APRI UN TURNO', 'TOCCA UN ESERCIZIO', 'PREC.'],
      },
    ],
  },
  {
    id: '2026-11-11',
    data: '11 novembre',
    schede: [
      {
        icona: '🔙',
        titolo: 'IL CARICO DELLA SCHEDA PRIMA',
        testo: 'In una scheda nuova, accanto a ogni esercizio trovi il carico che il cliente faceva nella scheda prima: «scheda prec. 52.5». Il + e il − partono da lì. Niente più da cercare a mano.',
        dove: ['HOME', 'APRI UN TURNO', 'SCHEDA PREC.'],
        nota: 'Anche l\'immagine da mandare al cliente riporta quel carico. Nei dettagli, «USA ↵» lo scrive con un tocco.',
      },
      {
        icona: '⇄',
        titolo: 'SCAMBIA I GIORNI',
        testo: 'Tutti gli esercizi del Giorno 1 passano al Giorno 2, e quelli del Giorno 2 al Giorno 1. Con qualsiasi coppia di giorni.',
        dove: ['SCHEDE', 'APRI →', 'IN FONDO ALLA PAGINA', '⇄ SCAMBIA I GIORNI'],
        nota: 'Prima ti mostra cosa va dove e chiede conferma. I carichi dei clienti non si perdono.',
      },
      {
        icona: '⇅',
        titolo: 'I TURNI NELL\'ORDINE CHE VUOI',
        testo: 'In Home puoi mettere i turni nell\'ordine che preferisci, non più per forza per orario: tocca le frecce ▲ ▼, oppure tieni premuto ≡ e trascina. Lo stesso ordine vale anche in TURNI e SCHEDE.',
        dove: ['HOME', '⋮ IN ALTO', 'RIORDINA I TURNI', '▲ ▼ OPPURE ≡'],
        nota: 'Mentre riordini le card non si aprono: nessun tocco sbagliato.',
        serve: 'ordineTurni',
      },
      {
        icona: '🔁',
        titolo: 'LE RIPETIZIONI CAMBIANO QUANDO VUOI TU',
        testo: 'Non più per forza ogni due settimane: scegli ogni quante cambiano. Ogni settimana, ogni due, ogni tre… Le caselle delle ripetizioni si adeguano da sole.',
        dove: ['SCHEDE', '⋮', 'MODIFICA', 'LE RIPETIZIONI CAMBIANO OGNI'],
        nota: 'Si sceglie anche quando crei una scheda nuova.',
        serve: 'progressioni',
      },
      {
        icona: '📷',
        titolo: 'LA SCHEDA COME IMMAGINE',
        testo: 'La scheda del cliente diventa un\'immagine ordinata, con logo, giorni e carichi. La mandi su WhatsApp e lui la ritrova in galleria.',
        dove: ['SCHEDE', '⋮', 'CONDIVIDI', '📷 INVIA COME IMMAGINE'],
      },
      {
        icona: '📈',
        titolo: 'I PROGRESSI DEL CLIENTE',
        testo: 'Per ogni esercizio: da dove è partito, dove è arrivato, quante volte ha battuto il suo record. Con il grafico.',
        dove: ['ATLETI', 'TOCCA UN NOME'],
        nota: 'Ci arrivi anche durante l\'allenamento, toccando il nome del cliente.',
      },
    ],
  },
]

/** Al massimo tante schermate in una volta: oltre, nessuno le legge. */
const MASSIMO = 8

/**
 * Le schermate da mostrare adesso.
 *
 * `ultimaVista`: l'id dell'ultima novità vista su questo telefono, o null.
 * `introDaFare`: vero se su questo telefono non si è mai entrati — e allora
 *   c'è già la presentazione iniziale: le novità di oggi, per chi parte
 *   oggi, non sono novità.
 * `capacita`: quello che il database sa fare (vedi `serve`).
 */
export function novitaDaMostrare({ ultimaVista = null, introDaFare = false, capacita = {}, elenco = NOVITA, sospese = [] } = {}) {
  if (introDaFare || !elenco.length) return []
  // Mai viste niente, ma l'app la usava già: le più recenti, fino al
  // massimo (l'elenco va dalla più nuova, quindi le vecchie restano fuori).
  const nuove = ultimaVista ? elenco.filter(n => confronta(n.id, ultimaVista) > 0) : elenco
  // Più quelle rimaste in sospeso: annunciate in un aggiornamento quando il
  // database non le sapeva ancora fare, e diventate possibili dopo (vedi
  // segnaNovitaViste). Prima si perdevano per sempre.
  const giaDentro = new Set(nuove.map(n => n.id))
  const recuperate = elenco
    .filter(n => !giaDentro.has(n.id))
    .flatMap(n => n.schede.filter((s, i) => sospese.includes(`${n.id}#${i}`)))
  return [...schermateDi(nuove, capacita), ...recuperate.filter(s => !s.serve || capacita[s.serve])].slice(0, MASSIMO)
}

/**
 * Confronta due id di rilascio: prima la data, poi il numero dopo la data.
 * Come testo «2026-11-16-10» verrebbe prima di «2026-11-16-2», e il decimo
 * rilascio di un giorno sembrerebbe già visto.
 */
export function confronta(a, b) {
  const [, dataA = '', nA = '1'] = String(a).match(/^(\d{4}-\d{2}-\d{2})(?:-(\d+))?/) || []
  const [, dataB = '', nB = '1'] = String(b).match(/^(\d{4}-\d{2}-\d{2})(?:-(\d+))?/) || []
  if (dataA !== dataB) return dataA < dataB ? -1 : 1
  return Number(nA) - Number(nB)
}

/** Le schermate dell'ultimo aggiornamento, per rivederle dalle impostazioni. */
export function ultimeNovita(capacita = {}, elenco = NOVITA) {
  // Tutte quelle dello stesso giorno dell'ultima: due rilasci in un giorno
  // sono, per chi usa l'app, lo stesso aggiornamento.
  const giorno = elenco[0]?.id.slice(0, 10)
  return schermateDi(elenco.filter(n => n.id.slice(0, 10) === giorno), capacita)
}

function schermateDi(versioni, capacita) {
  return versioni
    .flatMap(n => n.schede)
    .filter(s => !s.serve || capacita[s.serve])
    .slice(0, MASSIMO)
}

// ── Il segno «già viste», su questo telefono ───────────────────────────────

const CHIAVE = 'gymcoach.novita-viste'
const CHIAVE_SOSPESE = 'gymcoach.novita-sospese'

export function leggiUltimaVista() {
  try { return localStorage.getItem(CHIAVE) } catch { return null }
}

export function leggiSospese() {
  try {
    const v = JSON.parse(localStorage.getItem(CHIAVE_SOSPESE) || '[]')
    return Array.isArray(v) ? v : []
  } catch { return [] }
}

/**
 * Le schermate da tenere in sospeso: quelle fra le non viste che il database
 * non sa ancora fare (la query su Supabase si lancia dopo l'aggiornamento).
 * Restano in elenco finché non diventano possibili; quelle mostrate escono.
 */
export function sospeseDopo({ ultimaVista = null, capacita = {}, elenco = NOVITA, sospese = [] } = {}) {
  const nuove = ultimaVista ? elenco.filter(n => confronta(n.id, ultimaVista) > 0) : elenco
  const fuori = nuove.flatMap(n => n.schede.map((s, i) => (s.serve && !capacita[s.serve] ? `${n.id}#${i}` : null))).filter(Boolean)
  const ancora = sospese.filter(id => {
    const [vid, i] = id.split('#')
    const s = elenco.find(n => n.id === vid)?.schede[Number(i)]
    return s?.serve && !capacita[s.serve]
  })
  return [...new Set([...ancora, ...fuori])]
}

/**
 * Segna tutto come visto. Con `capacita` ricorda anche le schermate saltate
 * perché il database non era pronto, per mostrarle quando lo sarà; senza
 * (telefono nuovo, con la presentazione iniziale) non ricorda niente.
 */
export function segnaNovitaViste(elenco = NOVITA, capacita = null) {
  try {
    if (capacita) {
      const sospese = sospeseDopo({ ultimaVista: leggiUltimaVista(), capacita, elenco, sospese: leggiSospese() })
      localStorage.setItem(CHIAVE_SOSPESE, JSON.stringify(sospese))
    }
    if (elenco[0]) localStorage.setItem(CHIAVE, elenco[0].id)
  } catch { /* modalità privata */ }
}
