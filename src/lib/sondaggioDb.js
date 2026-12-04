/**
 * La domanda ai coach: la parte che parla col database (vedi sondaggio.js).
 *
 * Niente avvisi rossi qui: se la domanda non si riesce a leggere, semplicemente
 * non compare. È una cortesia, non deve disturbare il lavoro.
 */

import { supabase } from '../supabaseClient'
import { giaRisposto, segnaRisposto, risposteInAttesa, mettiInAttesa, togliDaAttesa } from './sondaggio'

/** Le risposte rimaste sul telefono senza rete: si riprova a mandarle. */
async function mandaInAttesa() {
  for (const riga of risposteInAttesa()) {
    const { error } = await supabase.from('sondaggi_risposte')
      .upsert(riga, { onConflict: 'sondaggio_id,coach_id', ignoreDuplicates: true })
    if (!error) togliDaAttesa(riga)
  }
}

/**
 * La domanda da fare a questo coach adesso: { id, domanda }, oppure null se
 * non ce n'è una accesa o se ha già risposto (anche da un altro telefono).
 */
export async function domandaPer(coach) {
  if (!coach?.id) return null
  await mandaInAttesa()
  const { data: s, error } = await supabase.from('sondaggi').select('id, domanda')
    .eq('attivo', true).order('creato', { ascending: false }).limit(1).maybeSingle()
  if (error || !s) return null
  if (giaRisposto(s.id, coach.id)) return null
  const { data: gia, error: errore } = await supabase.from('sondaggi_risposte').select('id')
    .eq('sondaggio_id', s.id).eq('coach_id', coach.id).limit(1)
  if (errore) return null
  if (gia?.length) { segnaRisposto(s.id, coach.id); return null }
  return s
}

/**
 * La risposta del coach. Sul telefono si segna subito, così la domanda non
 * torna; se il database non risponde, la risposta resta in attesa e parte
 * la prossima volta che si torna in Home.
 */
export async function rispondi(sondaggio, coach, risposta) {
  segnaRisposto(sondaggio.id, coach.id)
  const riga = { sondaggio_id: sondaggio.id, coach_id: coach.id, coach: coach.name || null, risposta }
  const { error } = await supabase.from('sondaggi_risposte')
    .upsert(riga, { onConflict: 'sondaggio_id,coach_id', ignoreDuplicates: true })
  if (error) mettiInAttesa(riga)
}
