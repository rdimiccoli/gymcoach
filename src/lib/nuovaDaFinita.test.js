import { describe, it, expect } from 'vitest'
import { nomeSuccessivo, righeEsercizi } from './nuovaDaFinita'

describe('nomeSuccessivo', () => {
  it('il numero romano in fondo va avanti di uno', () => {
    expect(nomeSuccessivo('Donna Forte II')).toBe('Donna Forte III')
    expect(nomeSuccessivo('Uomo Medio II')).toBe('Uomo Medio III')
    expect(nomeSuccessivo('Funzionale IX')).toBe('Funzionale X')
  })

  it('il mese diventa quello dopo, con le stesse maiuscole', () => {
    expect(nomeSuccessivo('Novembre 2 Donna')).toBe('Dicembre 2 Donna')
    expect(nomeSuccessivo('DICEMBRE uomo')).toBe('GENNAIO uomo')
    expect(nomeSuccessivo('forza marzo')).toBe('forza aprile')
  })

  it('il numero in fondo va avanti di uno', () => {
    expect(nomeSuccessivo('Base 3')).toBe('Base 4')
    expect(nomeSuccessivo('7')).toBe('8')
  })

  it('il resto resta com\'è', () => {
    expect(nomeSuccessivo('CRISTINA')).toBe('CRISTINA')
    expect(nomeSuccessivo('2 FORTI')).toBe('2 FORTI')
    expect(nomeSuccessivo('Postura base')).toBe('Postura base')
    // «Ivo» finisce con lettere romane ma è un nome: senza spazio prima, no.
    expect(nomeSuccessivo('Ivo')).toBe('Ivo')
    // Un mese dentro una parola non è un mese.
    expect(nomeSuccessivo('Margherita')).toBe('Margherita')
  })

  it('niente nome, niente proposta', () => {
    expect(nomeSuccessivo('')).toBe('')
    expect(nomeSuccessivo(null)).toBe('')
    expect(nomeSuccessivo('  Donna Forte II  ')).toBe('Donna Forte III')
  })
})

describe('righeEsercizi', () => {
  it('copia ripetizioni, ordine e gruppi, non i numeri della vecchia', () => {
    const righe = righeEsercizi([
      { id: 10, cycle_id: 1, exercise_id: 5, day: 1, reps_a: '4x8', reps_b: '4x6', reps_c: '5x5', sort_order: 0, superset_group: 'SS-A' },
      { id: 11, cycle_id: 1, exercise_id: 6, day: 2, reps_a: '3x10', reps_fasi: ['3x10', '3x8'], sort_order: null },
    ], 99)
    expect(righe).toEqual([
      { cycle_id: 99, exercise_id: 5, day: 1, reps_a: '4x8', reps_b: '4x6', reps_c: '5x5', sort_order: 0, superset_group: 'SS-A' },
      { cycle_id: 99, exercise_id: 6, day: 2, reps_a: '3x10', reps_b: null, reps_c: null, reps_fasi: ['3x10', '3x8'], sort_order: 1, superset_group: null },
    ])
  })
})
