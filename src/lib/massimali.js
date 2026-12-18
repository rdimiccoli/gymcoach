/**
 * I massimali: il peso più alto che una persona ha alzato in un test, su un
 * esercizio (di solito un fondamentale: panca, squat, stacco).
 *
 * Ogni test è una riga. Il massimale «di adesso» è l'ultimo segnato: per
 * data del test e, a parità di giorno, il più recente scritto. Quelli di
 * prima restano come storico nel profilo.
 *
 * Solo il numero, niente percentuali (Ruggiero, 18/12/2026).
 *
 * Qui solo i calcoli, senza database: si provano da soli (massimali.test.js).
 * Il database sta in massimaliDb.js.
 */

/** La chiave persona + esercizio, la stessa dei record nella seduta. */
export const chiaveMassimale = (clientId, exerciseId) => `${clientId}_${exerciseId}`

/** Più recente prima: data del test, poi quando è stato scritto. */
export function piuRecentePrima(a, b) {
  const d = String(b.data || '').localeCompare(String(a.data || ''))
  return d || String(b.creato || '').localeCompare(String(a.creato || ''))
}

/**
 * Il massimale di adesso per ogni persona ed esercizio:
 * { 'persona_esercizio': { kg, data } }.
 */
export function massimaliAttuali(righe = []) {
  const mappa = {}
  for (const r of [...righe].sort(piuRecentePrima)) {
    const kg = Number(r.kg)
    if (!Number.isFinite(kg) || kg <= 0) continue
    const k = chiaveMassimale(r.client_id, r.exercise_id)
    if (!mappa[k]) mappa[k] = { kg, data: r.data }
  }
  return mappa
}

/**
 * I massimali di una persona raggruppati per esercizio, in ordine di nome:
 * [{ exerciseId, nome, attuale, prima: [...] }]. `attuale` è l'ultimo
 * segnato, `prima` quelli vecchi dal più recente.
 */
export function perEsercizio(righe = []) {
  const gruppi = new Map()
  for (const r of [...righe].sort(piuRecentePrima)) {
    if (!gruppi.has(r.exercise_id)) gruppi.set(r.exercise_id, [])
    gruppi.get(r.exercise_id).push(r)
  }
  return [...gruppi.entries()]
    .map(([exerciseId, voci]) => ({
      exerciseId,
      nome: voci[0]?.exercises?.name || 'Esercizio',
      attuale: voci[0],
      prima: voci.slice(1),
    }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'it'))
}

/**
 * Il numero scritto dal coach: «80», «82,5», «82.5». Torna il numero, o
 * null se non è un peso sensato (vuoto, zero, lettere, mille chili o più).
 */
export function leggiKg(testo) {
  const pulito = String(testo ?? '').trim().replace(',', '.')
  if (!/^\d+(\.\d+)?$/.test(pulito)) return null
  const kg = Number(pulito)
  if (!Number.isFinite(kg) || kg <= 0 || kg >= 1000) return null
  return Math.round(kg * 100) / 100
}

/** «82,5»: con la virgola, come si scrive in Italia. */
export const scriviKg = kg => String(Number(kg)).replace('.', ',')

/** «12 dic 2026» dalla data del test (aaaa-mm-gg). */
export function scriviData(data) {
  if (!data) return ''
  const d = new Date(`${data}T12:00:00`)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' })
}

/**
 * Gli esercizi da proporre quando si aggiunge un massimale: prima quelli che
 * la persona fa già (dallo storico dei carichi), poi tutti gli altri del
 * catalogo; tutti filtrati dalla ricerca.
 * Torna { suoi: [...], altri: [...] }, ognuno in ordine di nome.
 */
export function eserciziDaProporre(catalogo = [], nomiSuoi = [], cerca = '') {
  const testo = cerca.trim().toLowerCase()
  const suoi = new Set(nomiSuoi.map(n => String(n).trim().toLowerCase()))
  const visibili = catalogo
    .filter(e => e?.name && (!testo || e.name.toLowerCase().includes(testo)))
    .sort((a, b) => a.name.localeCompare(b.name, 'it'))
  return {
    suoi: visibili.filter(e => suoi.has(e.name.trim().toLowerCase())),
    altri: visibili.filter(e => !suoi.has(e.name.trim().toLowerCase())),
  }
}
