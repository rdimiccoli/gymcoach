import { describe, it, expect, vi } from 'vitest'
import { statoScheda, turnoInCorso } from './avvisiTurno'

describe('gli avvisi sulla card del turno', () => {
  it('ultima settimana, finita, oppure niente', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-27T10:00:00'))
    expect(statoScheda({ start_date: '2026-10-20', settimane: 6 })).toBe('ultima') // settimana 6
    expect(statoScheda({ start_date: '2026-10-09', settimane: 6 })).toBe('finita') // settimana 8
    expect(statoScheda({ start_date: '2026-11-20', settimane: 6 })).toBeNull()
    expect(statoScheda({})).toBeNull()
    vi.useRealTimers()
  })

  it('il turno dell\'ora in corso', () => {
    const alle = (h, m) => new Date(2026, 10, 27, h, m)
    expect(turnoInCorso('18:30', alle(18, 25))).toBe(true)
    expect(turnoInCorso('18:30', alle(18, 19))).toBe(false)
    expect(turnoInCorso('18:30', alle(19, 44))).toBe(true)
    expect(turnoInCorso('18:30', alle(19, 45))).toBe(false)
    expect(turnoInCorso('9.00', alle(9, 30))).toBe(true)
    expect(turnoInCorso('', alle(9, 30))).toBe(false)
  })
})

describe('gli orari dei turni', async () => {
  const { minutiDaOrario, orarioDi, prossimoTurno, scriviAttesa, turnoInCorso } = await import('./avvisiTurno')
  const alle = (h, m) => new Date(2026, 10, 27, h, m)

  it('legge l\'ora come la scrivono i coach', () => {
    expect(minutiDaOrario('18:30')).toBe(1110)
    expect(minutiDaOrario('9.40')).toBe(580)
    expect(minutiDaOrario('15')).toBe(900)
    expect(minutiDaOrario('16 ADOLESCENTI')).toBe(960)
    expect(minutiDaOrario('17:00 PARI')).toBe(1020)
    expect(minutiDaOrario('Mattina')).toBeNull()
    expect(minutiDaOrario('25:00')).toBeNull()
    expect(minutiDaOrario('')).toBeNull()
  })

  it('un turno scritto «15» si accende anche lui', () => {
    expect(turnoInCorso('15', alle(15, 20))).toBe(true)
  })

  it('l\'orario viene dal campo, o dal nome', () => {
    expect(orarioDi({ time: '13:30', name: '13:30 — Maschile' })).toBe('13:30')
    expect(orarioDi({ name: '18.40 disp — Femminile' })).toBe('18.40 disp')
  })

  it('il prossimo è il più vicino che non è già cominciato', () => {
    const turni = [{ id: 1, time: '13:30' }, { id: 2, time: '17:00' }, { id: 3, time: '15:00' }, { id: 4, time: 'boh' }]
    expect(prossimoTurno(turni, alle(13, 35))).toEqual({ turno: turni[2], minuti: 85 })
    // Dieci minuti prima è già «in corso»: non è più il prossimo.
    expect(prossimoTurno(turni, alle(14, 52))).toEqual({ turno: turni[1], minuti: 128 })
    expect(prossimoTurno(turni, alle(20, 0))).toBeNull()
  })

  it('quanto manca, scritto corto', () => {
    expect(scriviAttesa(3)).toBe('3 min')
    expect(scriviAttesa(60)).toBe('1 h')
    expect(scriviAttesa(85)).toBe("1 h 25'")
  })
})

describe('i giorni pari e dispari', async () => {
  const { giorniDelTurno, siFaOggi, prossimoTurno } = await import('./avvisiTurno')
  // Il 23/11/2026 è una domenica: 24 lunedì, 25 martedì … 28 sabato.
  const giorno = (g, h = 12, m = 0) => new Date(2026, 10, 22 + g, h, m)

  it('legge pari e dispari dal nome, scritti come capita', () => {
    expect(giorniDelTurno({ name: '17:00 PARI - Femminile' })).toEqual([2, 4, 6])
    expect(giorniDelTurno({ name: '9.40 Pari — Femminile' })).toEqual([2, 4, 6])
    expect(giorniDelTurno({ name: '17:00 Dispari — Femminile' })).toEqual([0, 1, 3, 5])
    expect(giorniDelTurno({ name: '18.40 disp — Femminile' })).toEqual([0, 1, 3, 5])
    expect(giorniDelTurno({ name: '21 Disp — Maschile' })).toEqual([0, 1, 3, 5])
    expect(giorniDelTurno({ name: '13:30 — Maschile' })).toBeNull()
    // «Paride» non è «pari».
    expect(giorniDelTurno({ name: '18:00 Paride — Misto' })).toBeNull()
  })

  it('pari: martedì, giovedì e sabato; dispari gli altri', () => {
    const pari = { name: '17:00 PARI' }, dispari = { name: '17:00 Dispari' }
    expect([1, 2, 3, 4, 5, 6].map(g => siFaOggi(pari, giorno(g)))).toEqual([false, true, false, true, false, true])
    expect([1, 2, 3, 4, 5, 6].map(g => siFaOggi(dispari, giorno(g)))).toEqual([true, false, true, false, true, false])
    expect(siFaOggi({ name: '13:30 — Maschile' }, giorno(2))).toBe(true)
  })

  it('il prossimo turno è solo fra quelli di oggi', () => {
    const turni = [{ id: 'p', name: '17:00 PARI', time: '17:00' }, { id: 'd', name: '18.40 disp', time: '18.40' }]
    // Lunedì (dispari) alle 15: il pari delle 17 oggi non c'è.
    expect(prossimoTurno(turni, giorno(1, 15)).turno.id).toBe('d')
    // Martedì (pari): il contrario.
    expect(prossimoTurno(turni, giorno(2, 15)).turno.id).toBe('p')
  })
})
