/**
 * La scheda nuova da quella finita: la parte che scrive nel database.
 * Cosa si copia e cosa no è spiegato in nuovaDaFinita.js.
 */

import { supabase } from '../supabaseClient'
import { run } from './notify'
import { capacita } from './capacita'
import { copiaGiorniPersona } from './giorniPersonaDb'
import { salvaAssegnazioni } from './assegnazioniDb'
import { righeEsercizi } from './nuovaDaFinita'

/**
 * Crea la scheda nuova e completa la vecchia.
 *
 * Ritorna la scheda nuova, oppure null se non è nata: in quel caso non
 * resta niente a metà (una scheda vuota senza esercizi sarebbe peggio di
 * niente) e la vecchia è ancora aperta come prima.
 */
export async function creaDaFinita(vecchia, { nome, inizio }) {
  const caps = await capacita()

  // Prima si legge tutto quello che va copiato: se la rete cade qui, non è
  // ancora nato niente.
  const [{ data: esercizi, error: erroreEsercizi }, assegnate] = await Promise.all([
    run(supabase.from('cycle_exercises').select('*').eq('cycle_id', vecchia.id).order('sort_order'),
      'Non riesco a leggere gli esercizi della scheda. Controlla la connessione e riprova.'),
    caps.assegnazioni
      ? run(supabase.from('cycle_clients').select('client_id').eq('cycle_id', vecchia.id),
          'Non riesco a sapere per chi era la scheda. Controlla la connessione e riprova.')
      : { data: [], error: null },
  ])
  if (erroreEsercizi || assegnate.error) return null

  const { data: nuova, error } = await run(
    supabase.from('cycles').insert({
      turn_id: vecchia.turn_id, name: nome.trim(), start_date: inizio, is_active: true,
      // Ogni numero si scrive solo se il database ha la sua colonna: prima
      // della migrazione la scheda nasce come nasceva prima.
      ...(caps.giorniScheda && vecchia.giorni != null ? { giorni: vecchia.giorni } : {}),
      ...(caps.settimaneScheda && vecchia.settimane != null ? { settimane: vecchia.settimane } : {}),
      ...(caps.progressioni && vecchia.ogni !== undefined ? { ogni: vecchia.ogni } : {}),
    }).select().single(),
    'La scheda nuova non è stata creata. Controlla la connessione e riprova.'
  )
  if (error || !nuova) return null

  // Se una copia non passa, la scheda appena nata se ne va (con lei, per il
  // vincolo del database, anche gli esercizi già copiati).
  const annulla = () => supabase.from('cycles').delete().eq('id', nuova.id)

  if (esercizi?.length) {
    const copia = await run(supabase.from('cycle_exercises').insert(righeEsercizi(esercizi, nuova.id)),
      'Gli esercizi non sono stati copiati: la scheda nuova non è stata creata. Riprova.')
    if (copia.error) { await annulla(); return null }
  }

  const chi = (assegnate.data || []).map(r => r.client_id)
  if (chi.length) {
    const salvate = await salvaAssegnazioni(nuova.id, new Set(chi))
    // Senza le persone la scheda nuova finirebbe a tutto il turno: meglio
    // non crearla e riprovare.
    if (salvate.error) { await annulla(); return null }
  }

  // Chi fa quali giorni: se non passa lo dice copiaGiorniPersona, e si
  // sistema da SCHEDE. Non vale una scheda buttata.
  if (caps.giorniPersona) await copiaGiorniPersona(vecchia.id, nuova.id)

  await run(supabase.from('cycles').update({ is_active: false }).eq('id', vecchia.id),
    `«${nuova.name}» è pronta, ma «${vecchia.name}» è rimasta aperta: completala da SCHEDE.`)

  return nuova
}
