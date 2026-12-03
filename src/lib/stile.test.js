import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { altezzaSchermo } from './stile'

// Sui tablet l'app è ingrandita, e dentro l'ingrandimento `vh` vale lo
// schermo moltiplicato: un foglio da «90vh» usciva dallo schermo in alto
// (vedi altezzaSchermo). Questa prova fallisce se qualcuno lo rimette.
function file(dir) {
  return readdirSync(dir).flatMap(n => {
    const percorso = join(dir, n)
    return statSync(percorso).isDirectory() ? file(percorso) : /\.(jsx?|css)$/.test(n) ? [percorso] : []
  })
}

describe('l\'altezza dello schermo', () => {
  it('si scrive con altezzaSchermo, che tiene conto dell\'ingrandimento', () => {
    expect(altezzaSchermo(90)).toBe('calc(var(--schermo) * 0.9)')
    expect(altezzaSchermo(38)).toBe('calc(var(--schermo) * 0.38)')
  })

  it('nessun vh o dvh dentro l\'app (fuori dalle regole di index.css)', () => {
    const trovati = []
    for (const f of file(join(import.meta.dirname, '..'))) {
      if (f.endsWith('.test.js')) continue
      readFileSync(f, 'utf8').split('\n').forEach((riga, i) => {
        if (riga.trim().startsWith('//') || riga.trim().startsWith('*')) return
        if (f.endsWith('index.css') && /--schermo|^\s*height: 100dvh;/.test(riga)) return
        if (/[0-9]d?vh\b/.test(riga)) trovati.push(`${f.split('/src/')[1]}:${i + 1}`)
      })
    }
    expect(trovati).toEqual([])
  })
})
