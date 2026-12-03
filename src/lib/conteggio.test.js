import { describe, it, expect } from 'vitest'
import { contaPesi, contaPersoneFatte, giornoDiOggi, andamentoPersona } from './conteggio'

const esercizi = [{ id: 'a', day: 1 }, { id: 'b', day: 1 }, { id: 'c', day: 2 }]
const persone = [{ id: 'p' }, { id: 'q' }, { id: 'r' }]

describe('i pesi segnati', () => {
  it('conta persona per esercizio del giorno, nella settimana di adesso', () => {
    const pesi = { p_a_3: 50, p_b_3: 0, q_a_3: 30, q_a_2: 27.5, r_c_3: 10 }
    // Lo zero conta (corpo libero); la settimana 2 e il giorno 2 no.
    expect(contaPesi({ esercizi, persone, pesi, settimana: 3, giorno: 1 })).toEqual({ fatti: 3, totale: 6 })
  })

  it('chi quel giorno non è previsto non manca', () => {
    const pesi = { p_a_3: 50, p_b_3: 52 }
    const giorniPersone = { q: [2], r: [2] }
    expect(contaPesi({ esercizi, persone, giorniPersone, pesi, settimana: 3, giorno: 1 })).toEqual({ fatti: 2, totale: 2 })
  })

  it('una persona ha finito una superserie quando ha tutti e due i pesi', () => {
    const gruppo = { exercises: [{ id: 'a' }, { id: 'b' }] }
    const pesi = { p_a_3: 50, p_b_3: 20, q_a_3: 30, r_b_3: '' }
    expect(contaPersoneFatte({ gruppo, persone, pesi, settimana: 3 })).toEqual({ fatti: 1, totale: 3 })
  })

  it('il giorno di oggi è quello con più pesi segnati oggi', () => {
    expect(giornoDiOggi(esercizi, [{ cycle_exercise_id: 'c' }, { cycle_exercise_id: 'a' }, { cycle_exercise_id: 'c' }])).toBe(2)
    expect(giornoDiOggi(esercizi, [])).toBeNull()
    expect(giornoDiOggi(esercizi, [{ cycle_exercise_id: 'z' }])).toBeNull()
  })

  it('l\'andamento salta le settimane senza peso', () => {
    expect(andamentoPersona({ p_a_1: 40, p_a_3: '45', p_a_4: null }, 'p', 'a', 4))
      .toEqual([{ settimana: 1, kg: 40 }, { settimana: 3, kg: 45 }])
  })
})
