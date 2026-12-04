/**
 * La domanda di Ruggiero ai coach: «TI PIACCIONO LE NUOVE MODIFICHE?».
 *
 * La accende lui dal database, quando vuole (vedi
 * supabase/migrazione-sondaggi.sql). Ogni coach la vede una volta sola,
 * appena torna in Home, e risponde con un tocco: sì, no o segnala.
 *
 * Qui la parte che si ricorda le cose sul telefono: a chi è già stata fatta
 * la domanda, e le risposte date senza rete, che partono alla prossima
 * occasione. La parte che parla col database sta in sondaggioDb.js.
 */

const CHIAVE_FATTE = 'gymcoach.sondaggi-risposti'
const CHIAVE_IN_ATTESA = 'gymcoach.sondaggi-in-attesa'

export const RISPOSTE = ['si', 'no', 'segnala']

function leggi(chiave, vuoto) {
  try { return JSON.parse(localStorage.getItem(chiave) || 'null') ?? vuoto } catch { return vuoto }
}
function scrivi(chiave, valore) {
  try { localStorage.setItem(chiave, JSON.stringify(valore)) } catch { /* modalità privata: pazienza */ }
}

/** Questo coach ha già risposto a questa domanda, su questo telefono? */
export function giaRisposto(idSondaggio, idCoach) {
  return leggi(CHIAVE_FATTE, []).includes(`${idSondaggio}:${idCoach}`)
}

/** Da adesso la domanda non si ripresenta a questo coach. Le ultime 50 bastano. */
export function segnaRisposto(idSondaggio, idCoach) {
  const fatte = leggi(CHIAVE_FATTE, []).filter(x => x !== `${idSondaggio}:${idCoach}`)
  scrivi(CHIAVE_FATTE, [...fatte, `${idSondaggio}:${idCoach}`].slice(-50))
}

/** Le risposte che non sono partite (niente rete): ripartono dopo. */
export function risposteInAttesa() {
  return leggi(CHIAVE_IN_ATTESA, [])
}
export function mettiInAttesa(riga) {
  const altre = risposteInAttesa().filter(r => !(r.sondaggio_id === riga.sondaggio_id && r.coach_id === riga.coach_id))
  scrivi(CHIAVE_IN_ATTESA, [...altre, riga].slice(-20))
}
export function togliDaAttesa(riga) {
  scrivi(CHIAVE_IN_ATTESA, risposteInAttesa().filter(r => !(r.sondaggio_id === riga.sondaggio_id && r.coach_id === riga.coach_id)))
}
