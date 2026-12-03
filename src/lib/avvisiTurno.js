/**
 * Gli avvisi sulla card di un turno, in Home.
 *
 * Fino al 27/11/2026 che una scheda fosse all'ultima settimana lo diceva solo
 * SCHEDE, e nessuno ci andava a guardare: una scheda finita restava aperta e
 * i pesi nuovi finivano sopra quelli dell'ultima settimana. Ora lo dice la
 * card che il coach tocca ogni giorno.
 */
import { settimanaVera } from './schede'
import { settimaneDi } from './settimane'

/** 'finita', 'ultima' o null. */
export function statoScheda(scheda) {
  const vera = settimanaVera(scheda)
  if (vera === null) return null
  const totale = settimaneDi(scheda)
  if (vera > totale) return 'finita'
  if (vera === totale) return 'ultima'
  return null
}

/**
 * L'ora d'inizio di un turno in minuti dalla mezzanotte: «18:30» → 1110.
 * Vanno bene anche «9.40» e «15» da solo (i coach scrivono così). Null se
 * non si legge un'ora.
 */
export function minutiDaOrario(orario) {
  const m = /^(\d{1,2})(?:[:.](\d{2}))?(?!\d)/.exec(String(orario || '').trim())
  if (!m) return null
  const ore = Number(m[1]), minuti = Number(m[2] || 0)
  if (ore > 23 || minuti > 59) return null
  return ore * 60 + minuti
}

/** L'orario di un turno: il suo campo, o la parte del nome prima del «—». */
export function orarioDi(turno) {
  return turno?.time || turno?.name?.split('—')[0]?.trim() || ''
}

/**
 * Il turno è adesso? Da 10 minuti prima dell'inizio a 75 minuti dopo: un
 * turno dura un'ora, e il quarto d'ora in più copre chi finisce tardi.
 * `orario`: «18:30». Senza orario leggibile, no.
 */
export function turnoInCorso(orario, adesso = new Date()) {
  const inizio = minutiDaOrario(orario)
  if (inizio === null) return false
  const ora = adesso.getHours() * 60 + adesso.getMinutes()
  return ora >= inizio - 10 && ora < inizio + 75
}

/**
 * I giorni della settimana di un turno, dal suo nome: in palestra i turni
 * «pari» sono martedì, giovedì e sabato; i «dispari» tutti gli altri
 * (Ruggiero, 3/12/2026). I coach lo scrivono in tanti modi: «17:00 PARI»,
 * «9.40 Pari», «17:00 Dispari», «18.40 disp», «21 Disp».
 *
 * Ritorna i giorni come li conta JavaScript (0 domenica, 1 lunedì…), oppure
 * null se il nome non dice niente: allora il turno vale tutti i giorni.
 */
export const GIORNI_PARI = [2, 4, 6]
export const GIORNI_DISPARI = [0, 1, 3, 5]

export function giorniDelTurno(turno) {
  const testo = `${turno?.name || ''} ${turno?.time || ''}`
  // «dispari» prima: dentro c'è anche la parola «pari».
  if (/\bdisp(ari)?\b/i.test(testo)) return GIORNI_DISPARI
  if (/\bpari\b/i.test(testo)) return GIORNI_PARI
  return null
}

/** Il turno si fa oggi? Senza pari o dispari nel nome, sì. */
export function siFaOggi(turno, adesso = new Date()) {
  const giorni = giorniDelTurno(turno)
  return !giorni || giorni.includes(adesso.getDay())
}

/**
 * Il prossimo turno della giornata: quello che comincia dopo adesso, il più
 * vicino, e non è già in corso. { turno, minuti } (quanti minuti mancano),
 * oppure null se per oggi non ne restano.
 *
 * Solo i turni di oggi: un turno «pari» il lunedì non è il prossimo.
 */
export function prossimoTurno(turni, adesso = new Date()) {
  const ora = adesso.getHours() * 60 + adesso.getMinutes()
  let migliore = null
  for (const turno of turni || []) {
    if (!siFaOggi(turno, adesso)) continue
    const inizio = minutiDaOrario(orarioDi(turno))
    if (inizio === null || inizio - 10 <= ora) continue
    if (!migliore || inizio - ora < migliore.minuti) migliore = { turno, minuti: inizio - ora }
  }
  return migliore
}

/** «25 min», «1 h», «1 h 25'»: quanto manca, da leggere al volo. */
export function scriviAttesa(minuti) {
  if (minuti < 60) return `${minuti} min`
  const ore = Math.floor(minuti / 60), resto = minuti % 60
  return resto ? `${ore} h ${resto}'` : `${ore} h`
}
