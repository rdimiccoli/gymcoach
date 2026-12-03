/**
 * Il kit grafico: i pezzi che si ripetono in tutte le schermate.
 *
 * Fino a dicembre 2026 ogni schermata si disegnava i suoi fogli, pulsanti e
 * card da sola: sei modi di fare lo stesso foglio che sale dal basso, raggi
 * da 3, 4, 5, 6 e 8 pixel, pulsanti da 40 a 52 di altezza. Qui c'è un modo
 * solo, quello dei bozzetti approvati da Ruggiero il 3/12/2026:
 *
 * - pulsanti alti (58 il principale, 52 gli altri), tondi (14px);
 * - card tonde (16px), quella del turno in corso un po' di più (20px);
 * - etichette piccole in maiuscolo, testo grande in Barlow Condensed.
 *
 * Si usa con lo spread, e quello che viene dopo vince:
 *
 *   <button style={{ ...pulsantePrincipale, marginTop: '12px' }}>
 *
 * I colori restano le variabili di src/index.css.
 */

import { altezzaSchermo } from './stile'

export const condensato = 'Barlow Condensed, sans-serif'

/** Il velo scuro dietro un foglio: un tocco fuori lo chiude (lo decide chi lo usa). */
export const velo = {
  position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', zIndex: 200,
  display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
}

/** Il foglio che sale dal basso. */
export const foglio = {
  background: 'var(--superficie-modale)', borderTop: '1px solid var(--bordo)',
  borderRadius: 'var(--r-foglio)', padding: '22px 16px 28px', width: '100%',
  maxWidth: 'var(--colonna)', maxHeight: altezzaSchermo(90), overflowY: 'auto', boxSizing: 'border-box',
}

export const titoloFoglio = {
  fontFamily: condensato, fontSize: '24px', fontWeight: '900', color: '#fff',
  letterSpacing: '0.5px', lineHeight: 1.1, margin: '0 0 6px',
}

export const testoFoglio = { color: 'var(--testo-medio)', fontSize: '15px', lineHeight: 1.45, margin: '0 0 14px' }

/** L'etichetta piccola sopra un gruppo o un campo: «PROSSIMO», «NOME». */
export const etichetta = {
  display: 'block', color: 'var(--testo-debole)', fontFamily: condensato,
  fontSize: '14px', fontWeight: '800', letterSpacing: '2px', marginBottom: '8px',
}

/** Un campo da scrivere, grande: il pollice e gli occhi ringraziano. */
export const campo = {
  width: '100%', boxSizing: 'border-box', minHeight: '54px', padding: '0 14px',
  background: 'var(--sup-alta)', border: '1px solid var(--bordo-forte)', borderRadius: 'var(--r-pulsante)',
  color: '#fff', fontFamily: condensato, fontSize: '21px', fontWeight: '700', outline: 'none',
}

const pulsante = {
  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
  width: '100%', borderRadius: 'var(--r-pulsante)', cursor: 'pointer',
  fontFamily: condensato, fontWeight: '800', letterSpacing: '1px', textAlign: 'center',
  WebkitAppearance: 'none', touchAction: 'manipulation', boxSizing: 'border-box',
}

/** Quello da toccare: uno per schermata. */
export const pulsantePrincipale = {
  ...pulsante, minHeight: '58px', padding: '0 18px',
  background: 'var(--accento)', border: 'none', color: '#fff', fontSize: '21px',
}

/** Le altre strade, con il bordo. */
export const pulsanteSecondario = {
  ...pulsante, minHeight: '52px', padding: '0 16px',
  background: 'var(--sup-alta)', border: '1px solid var(--bordo-forte)', color: '#fff', fontSize: '18px',
}

/** Quello che riguarda una scheda finita: giallo come il suo avviso. */
export const pulsanteGiallo = {
  ...pulsante, minHeight: '52px', padding: '0 16px',
  background: 'rgba(234,179,8,0.10)', border: '1px solid rgba(234,179,8,0.6)', color: 'var(--attenzione)', fontSize: '18px',
}

/** «Annulla»: una parola, non un pulsante pieno. */
export const pulsanteAnnulla = {
  display: 'block', width: '100%', minHeight: '48px', marginTop: '4px', padding: '0 8px',
  background: 'transparent', border: 'none', color: 'var(--testo-medio)', fontSize: '16px', cursor: 'pointer',
}

export const card = {
  background: 'var(--sup)', border: '1px solid var(--sup-alta)', borderRadius: 'var(--r-card)',
}
