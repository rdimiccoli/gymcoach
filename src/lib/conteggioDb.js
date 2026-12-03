/**
 * I pesi segnati oggi nel turno in corso, per l'anello della card in Home.
 *
 * La Home non sa quale giorno della scheda si sta facendo (lo sceglie il
 * coach nella seduta, con GIORNO 1 / GIORNO 2): lo capisce dai pesi segnati
 * oggi, e poi conta come conta la seduta (vedi conteggio.js). Prima del
 * primo peso della giornata l'anello è vuoto e dice solo «0».
 */

import { supabase } from '../supabaseClient'
import { pesiInAttesa } from './coda'
import { settimanaVera } from './schede'
import { giorniDi } from './giorni'
import { mappaGiorni } from './giorniPersona'
import { caricaGiorniPersona } from './giorniPersonaDb'
import { contaPesi, giornoDiOggi } from './conteggio'

/** Mezzanotte di oggi, ora del telefono. */
function mezzanotte(adesso = new Date()) {
  return new Date(adesso.getFullYear(), adesso.getMonth(), adesso.getDate())
}

/**
 * `updated_at` arriva senza fuso («2026-12-03T16:12:33»), ed è l'ora UTC del
 * database: va letta come tale, o in Italia sarebbe un'ora o due indietro.
 */
function quando(testo) {
  if (!testo) return null
  const t = /[zZ]|[+-]\d\d:?\d\d$/.test(testo) ? testo : `${testo}Z`
  const d = new Date(t)
  return Number.isNaN(d.getTime()) ? null : d
}

/**
 * { fatti, totale } per una scheda e le sue persone. `totale` è 0 finché
 * oggi non c'è nessun peso. Null se non si riesce a leggere: l'anello allora
 * non si mostra (meglio niente che un numero sbagliato).
 */
export async function pesiDiOggi(scheda, persone) {
  const settimana = settimanaVera(scheda)
  if (!settimana || !persone?.length) return { fatti: 0, totale: 0 }
  // Senza `run`: se non passa, l'anello non c'è e basta. Non vale un avviso
  // rosso sulla Home.
  const [{ data: esercizi, error }, giorni] = await Promise.all([
    supabase.from('cycle_exercises').select('id, day').eq('cycle_id', scheda.id),
    caricaGiorniPersona([scheda.id]).catch(() => ({})),
  ])
  if (error || !esercizi) return null
  if (!esercizi.length) return { fatti: 0, totale: 0 }
  const { data: righe, error: errorePesi } = await supabase.from('client_loads')
    .select('client_id, cycle_exercise_id, kg, week, updated_at')
    .in('cycle_exercise_id', esercizi.map(e => e.id)).eq('week', settimana)
  if (errorePesi || !righe) return null

  const righeScheda = new Set(esercizi.map(e => e.id))
  const inAttesa = pesiInAttesa().filter(v => righeScheda.has(v.cycle_exercise_id) && v.week === settimana)
  const pesi = {}
  for (const r of [...righe, ...inAttesa]) pesi[`${r.client_id}_${r.cycle_exercise_id}_${r.week}`] = r.kg

  const daMezzanotte = mezzanotte()
  // Quelli ancora sul telefono sono di oggi per forza: li ha appena segnati.
  const diOggi = [...righe.filter(r => quando(r.updated_at) >= daMezzanotte), ...inAttesa]
  const giorno = giornoDiOggi(esercizi, diOggi)
  if (giorno === null) return { fatti: 0, totale: 0 }

  const giorniPersone = mappaGiorni(giorni?.[scheda.id], giorniDi(scheda))
  return contaPesi({ esercizi, persone, giorniPersone, pesi, settimana, giorno })
}
