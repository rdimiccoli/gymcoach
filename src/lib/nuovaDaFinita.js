/**
 * La scheda nuova che parte da quella finita, con un tocco.
 *
 * Prima, a scheda finita, il coach doveva andare in SCHEDE, toccare NUOVA,
 * cercare la scheda giusta in un elenco lungo con le schede di tutti i
 * turni, clonarla, e poi tornare indietro a completare la vecchia. Ora il
 * pulsante sta sulla card del turno in Home, e fa tutto da solo:
 *
 * - stessi esercizi, con le stesse ripetizioni e gli stessi gruppi;
 * - stesse persone (se la vecchia era solo per alcune) e stessi giorni di
 *   ognuno;
 * - stessi giorni, settimane e passo della scheda;
 * - la vecchia va fra le completate.
 *
 * I pesi NON si copiano: un peso copiato sembrerebbe un allenamento fatto.
 * Nella scheda nuova quelli della vecchia si vedono già accanto a ogni
 * casella, come «SCHEDA PREC.» (vedi carichiPrecedenti.js).
 */

// La parte che parla col database sta in nuovaDaFinitaDb.js: questa resta
// senza database, così si prova da sola.

const ROMANI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X',
  'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX']

const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno',
  'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre']

/** Scrive `parola` con le maiuscole di `modello`: «NOVEMBRE» → «DICEMBRE». */
function comeModello(parola, modello) {
  if (modello === modello.toUpperCase()) return parola.toUpperCase()
  if (modello[0] === modello[0].toUpperCase()) return parola[0].toUpperCase() + parola.slice(1)
  return parola
}

/**
 * Il nome proposto per la scheda che viene dopo. Il coach lo può cambiare.
 *
 * - «Donna Forte II» → «Donna Forte III» (il numero romano in fondo);
 * - «Novembre 2 Donna» → «Dicembre 2 Donna» (il mese);
 * - «Base 3» → «Base 4» (il numero in fondo);
 * - tutto il resto resta uguale: «CRISTINA» è la scheda di Cristina, e la
 *   prossima è ancora sua. «2 FORTI» non diventa «3 FORTI»: lì il numero
 *   all'inizio dice altro.
 */
export function nomeSuccessivo(nome) {
  const pulito = String(nome || '').trim()
  if (!pulito) return ''

  const romano = /^(.*\s)([IVX]+)$/.exec(pulito)
  const posto = romano ? ROMANI.indexOf(romano[2]) : -1
  if (posto >= 0 && posto < ROMANI.length - 1) return romano[1] + ROMANI[posto + 1]

  const mese = new RegExp(`(^|[^a-zà-ù])(${MESI.join('|')})(?=$|[^a-zà-ù])`, 'i').exec(pulito)
  if (mese) {
    const parola = mese[2]
    const dopo = MESI[(MESI.indexOf(parola.toLowerCase()) + 1) % 12]
    const inizio = mese.index + mese[1].length
    return pulito.slice(0, inizio) + comeModello(dopo, parola) + pulito.slice(inizio + parola.length)
  }

  const numero = /^(.*?)(\d+)$/.exec(pulito)
  if (numero && (numero[1] === '' || /\s$/.test(numero[1]))) return numero[1] + (Number(numero[2]) + 1)

  return pulito
}

/** Le righe degli esercizi della scheda nuova, copiate da quelle della vecchia. */
export function righeEsercizi(esercizi, idNuova) {
  return (esercizi || []).map((e, i) => ({
    cycle_id: idNuova, exercise_id: e.exercise_id, day: e.day,
    reps_a: e.reps_a ?? null, reps_b: e.reps_b ?? null, reps_c: e.reps_c ?? null,
    // Solo se la colonna c'è (migrazione-progressioni.sql): scriverla prima
    // farebbe fallire tutta la copia.
    ...(Array.isArray(e.reps_fasi) ? { reps_fasi: e.reps_fasi } : {}),
    sort_order: e.sort_order ?? i, superset_group: e.superset_group || null,
  }))
}
