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
 * Il prossimo turno della giornata: quello che comincia dopo adesso, il più
 * vicino, e non è già in corso. { turno, minuti } (quanti minuti mancano),
 * oppure null se per oggi non ne restano.
 *
 * Conta solo l'ora: un turno dei giorni pari compare anche nei dispari.
 * L'app non sa quali giorni fa ogni turno, e la Home li mostra già tutti.
 */
export function prossimoTurno(turni, adesso = new Date()) {
  const ora = adesso.getHours() * 60 + adesso.getMinutes()
  let migliore = null
  for (const turno of turni || []) {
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
