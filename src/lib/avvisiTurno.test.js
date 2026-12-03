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
