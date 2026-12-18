import { describe, it, expect } from 'vitest'
import { massimaliAttuali, perEsercizio, leggiKg, scriviKg, scriviData, eserciziDaProporre, chiaveMassimale, FONDAMENTALI } from './massimali'

const riga = (exercise_id, kg, data, creato = `${data}T10:00:00Z`, nome = exercise_id) =>
  ({ client_id: 'p1', exercise_id, kg, data, creato, exercises: { name: nome } })

describe('il massimale di adesso', () => {
  it('è l\'ultimo test, non il numero più alto', () => {
    const m = massimaliAttuali([riga('panca', 90, '2026-06-01'), riga('panca', 80, '2026-12-10')])
    expect(m[chiaveMassimale('p1', 'panca')]).toEqual({ kg: 80, data: '2026-12-10' })
  })

  it('a parità di giorno vale quello scritto dopo (una correzione)', () => {
    const m = massimaliAttuali([
      riga('squat', 100, '2026-12-10', '2026-12-10T10:00:00Z'),
      riga('squat', 105, '2026-12-10', '2026-12-10T10:05:00Z'),
    ])
    expect(m.p1_squat.kg).toBe(105)
  })

  it('un esercizio per chiave, e i numeri strani non contano', () => {
    const m = massimaliAttuali([riga('panca', 80, '2026-12-10'), riga('squat', 'x', '2026-12-10'), riga('stacco', 0, '2026-12-10')])
    expect(Object.keys(m)).toEqual(['p1_panca'])
  })
})

describe('il profilo: esercizio per esercizio', () => {
  it('in ordine di nome, l\'ultimo in alto e lo storico sotto', () => {
    const g = perEsercizio([
      riga('e2', 100, '2026-10-01', undefined, 'Squat'),
      riga('e1', 70, '2026-09-01', undefined, 'Panca piana'),
      riga('e1', 80, '2026-12-10', undefined, 'Panca piana'),
    ])
    expect(g.map(x => x.nome)).toEqual(['Panca piana', 'Squat'])
    expect(g[0].attuale.kg).toBe(80)
    expect(g[0].prima.map(r => r.kg)).toEqual([70])
    expect(g[1].prima).toEqual([])
  })
})

describe('il numero scritto dal coach', () => {
  it('accetta la virgola e il punto', () => {
    expect(leggiKg('80')).toBe(80)
    expect(leggiKg('82,5')).toBe(82.5)
    expect(leggiKg(' 82.5 ')).toBe(82.5)
  })

  it('rifiuta quello che non è un peso', () => {
    for (const t of ['', '0', 'ottanta', '-5', '1000', '80kg', '8,0,5']) expect(leggiKg(t)).toBeNull()
  })

  it('lo riscrive con la virgola', () => {
    expect(scriviKg(82.5)).toBe('82,5')
    expect(scriviKg('80')).toBe('80')
  })
})

describe('le date', () => {
  it('scritte corte, in italiano', () => {
    expect(scriviData('2026-12-12')).toMatch(/12 dic 2026/)
    expect(scriviData(null)).toBe('')
  })
})

describe('gli esercizi da proporre', () => {
  const catalogo = [
    { id: 'a', name: 'Squat' }, { id: 'b', name: 'Panca Piana' }, { id: 'c', name: 'Burpees' },
    { id: 'd', name: 'Rematore manubrio' }, { id: 'e', name: 'Hip Thrust' }, { id: 'f', name: 'Stacco Quadra' },
  ]

  it('in cima i fondamentali, nell\'ordine della palestra e non di nome', () => {
    const { fondamentali } = eserciziDaProporre(catalogo, [])
    expect(fondamentali.map(e => e.name)).toEqual(['Panca Piana', 'Squat', 'Stacco Quadra', 'Hip Thrust'])
  })

  it('poi quelli che la persona fa già, senza ripetere i fondamentali', () => {
    const { suoi, altri } = eserciziDaProporre(catalogo, ['squat', 'Rematore manubrio'])
    expect(suoi.map(e => e.name)).toEqual(['Rematore manubrio'])
    expect(altri.map(e => e.name)).toEqual(['Burpees'])
  })

  it('un fondamentale si riconosce anche dall\'id, se gli cambiano il nome', () => {
    const { fondamentali } = eserciziDaProporre([{ id: FONDAMENTALI[3].id, name: 'Stacco quadrabar' }], [])
    expect(fondamentali.map(e => e.name)).toEqual(['Stacco quadrabar'])
  })

  it('la ricerca filtra tutte le liste', () => {
    const { fondamentali, suoi, altri } = eserciziDaProporre(catalogo, ['Rematore manubrio'], 'pan')
    expect(fondamentali.map(e => e.name)).toEqual(['Panca Piana'])
    expect(suoi).toEqual([])
    expect(altri).toEqual([])
  })
})
