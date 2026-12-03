/**
 * Quanti pesi sono segnati, su quanti ne servono: l'anello della seduta e
 * della card del turno in corso.
 *
 * Un «peso» è una persona su un esercizio del giorno, nella settimana di
 * adesso. Contano solo le persone che quel giorno sono previste (vedi
 * giorniPersona.js): chi fa solo i giorni 1 e 3, il giorno 2 non manca.
 * Anche 0 kg è un peso segnato: corpo libero, macchina assistita.
 */

import { dividiPerGiorno } from './giorniPersona'

const segnato = v => v !== undefined && v !== null && v !== ''

/**
 * `esercizi`: [{ id, day }] — solo quelli del giorno, o tutti (si filtra con `giorno`).
 * `persone`: [{ id }] della scheda.
 * `giorniPersone`: { idPersona: [giorni] }.
 * `pesi`: { «idPersona_idRiga_settimana»: kg } — come `loads` nella seduta.
 */
export function contaPesi({ esercizi, persone, giorniPersone = {}, pesi, settimana, giorno }) {
  const delGiorno = (esercizi || []).filter(e => giorno == null || Number(e.day) === Number(giorno))
  const { previsti } = dividiPerGiorno(persone || [], giorno, p => giorniPersone[p.id])
  let fatti = 0
  for (const p of previsti) {
    for (const e of delGiorno) {
      if (segnato(pesi?.[`${p.id}_${e.id}_${settimana}`])) fatti++
    }
  }
  return { fatti, totale: previsti.length * delGiorno.length }
}

/**
 * Quante persone hanno finito un gruppo di esercizi (un esercizio, una
 * superserie, un circuito): tutti i suoi pesi segnati. È il «1/3» sulle
 * linguette degli esercizi, in cima alla seduta.
 */
export function contaPersoneFatte({ gruppo, persone, pesi, settimana }) {
  const fatte = (persone || []).filter(p =>
    gruppo.exercises.every(e => segnato(pesi?.[`${p.id}_${e.id}_${settimana}`])))
  return { fatti: fatte.length, totale: (persone || []).length }
}

/**
 * Quale giorno della scheda si sta facendo oggi, dai pesi segnati oggi:
 * quello che ne ha di più. Nessun peso oggi: non si sa (null).
 *
 * `esercizi`: [{ id, day }]. `righeDiOggi`: [{ cycle_exercise_id }].
 */
export function giornoDiOggi(esercizi, righeDiOggi) {
  const giornoDi = new Map((esercizi || []).map(e => [e.id, Number(e.day)]))
  const quanti = {}
  for (const r of righeDiOggi || []) {
    const g = giornoDi.get(r.cycle_exercise_id)
    if (g) quanti[g] = (quanti[g] || 0) + 1
  }
  let migliore = null
  for (const [g, n] of Object.entries(quanti)) {
    if (migliore === null || n > quanti[migliore]) migliore = g
  }
  return migliore === null ? null : Number(migliore)
}

/**
 * Le serie di pesi di una persona su un esercizio, settimana per settimana,
 * per la linea piccola accanto al nome: [{ settimana, kg }] in ordine.
 */
export function andamentoPersona(pesi, idPersona, idRiga, finoA) {
  const punti = []
  for (let s = 1; s <= finoA; s++) {
    const v = pesi?.[`${idPersona}_${idRiga}_${s}`]
    const kg = segnato(v) ? Number(v) : NaN
    if (Number.isFinite(kg)) punti.push({ settimana: s, kg })
  }
  return punti
}
