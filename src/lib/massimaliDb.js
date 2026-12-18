/**
 * I massimali: la parte che parla col database (i calcoli sono in
 * massimali.js). Tabella `massimali`, da migrazione-massimali.sql: prima che
 * la si lanci, qui non si chiede niente e l'app va come prima.
 */

import { supabase } from '../supabaseClient'
import { run, notifyError } from './notify'
import { capacita } from './capacita'
import { massimaliAttuali } from './massimali'

// Gli id vanno nell'indirizzo della richiesta: a blocchi.
const BLOCCO = 100

/** Tutti i massimali di una persona, col nome dell'esercizio. null se non si sono potuti leggere. */
export async function massimaliDi(clientId) {
  const { data, error } = await run(
    supabase.from('massimali').select('id, client_id, exercise_id, kg, data, coach, creato, exercises(name)')
      .eq('client_id', clientId).order('data', { ascending: false }).order('creato', { ascending: false }),
    'Impossibile caricare i massimali.')
  return error ? null : (data || [])
}

/**
 * Per la seduta: il massimale di adesso di queste persone su questi
 * esercizi, { 'persona_esercizio': { kg, data } }. Se non si riesce a
 * leggerli la seduta va avanti senza: niente avvisi rossi in mezzo ai pesi.
 */
export async function massimaliPerSeduta(clientIds, exerciseIds) {
  if (!clientIds.length || !exerciseIds.length) return {}
  if (!(await capacita()).massimali) return {}
  const righe = []
  for (let i = 0; i < clientIds.length; i += BLOCCO) {
    const { data, error } = await supabase.from('massimali').select('client_id, exercise_id, kg, data, creato')
      .in('client_id', clientIds.slice(i, i + BLOCCO)).in('exercise_id', exerciseIds)
    if (error) { console.error('massimali della seduta', error); return {} }
    righe.push(...(data || []))
  }
  return massimaliAttuali(righe)
}

/** Segna un massimale nuovo. Torna la riga salvata, o null. */
export async function segnaMassimale({ clientId, exerciseId, kg, data, coach }) {
  const { data: riga, error } = await run(
    supabase.from('massimali').insert({
      client_id: clientId, exercise_id: exerciseId, kg, data,
      coach_id: coach?.id || null, coach: coach?.name || null,
    }).select('id, client_id, exercise_id, kg, data, coach, creato, exercises(name)').single(),
    'Massimale non salvato.')
  return error ? null : riga
}

/** Toglie un massimale. Torna true solo se non c'è più davvero. */
export async function togliMassimale(id) {
  const { data, error } = await run(
    supabase.from('massimali').delete().eq('id', id).select('id'),
    'Massimale non tolto.')
  if (error) return false
  // Un permesso che manca non dà errore: semplicemente non cancella niente.
  if (!data?.length) { notifyError('Il database non ha permesso di togliere il massimale.'); return false }
  return true
}
