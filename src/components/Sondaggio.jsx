import { useState } from 'react'
import { Icona } from './Icone'
import { condensato } from '../lib/kit'

/**
 * Il riquadro della domanda di Ruggiero: «TI PIACCIONO LE NUOVE MODIFICHE?».
 *
 * Compare in mezzo allo schermo, sopra la Home, quando Ruggiero accende una
 * domanda (vedi sondaggio.js). Tre pulsanti grandi: SÌ, NO, SEGNALA. Non ha
 * una X per chiuderlo: è un tocco solo, e una risposta vale più di una
 * domanda saltata. SEGNALA porta dritti a scrivere la segnalazione.
 *
 * `onRisposta('si' | 'no' | 'segnala')`.
 */
export default function Sondaggio({ domanda, nome, segnalazioni = true, onRisposta }) {
  const [scelta, setScelta] = useState(null)
  const tocca = risposta => {
    if (scelta) return
    setScelta(risposta)
    onRisposta(risposta)
  }
  return (
    <div className="velo-entra" style={velo}>
      <div className="foglio-entra" role="dialog" aria-modal="true" aria-labelledby="sondaggio-domanda" style={riquadro}>
        <div aria-hidden="true" style={tondo}><Icona nome="novita" size={30} /></div>
        <div style={{ color: 'var(--testo-medio)', fontSize: '15px', textAlign: 'center', marginBottom: '6px' }}>
          {nome ? `${nome}, una domanda veloce` : 'Una domanda veloce'}
        </div>
        <h2 id="sondaggio-domanda" style={titolo}>{domanda}</h2>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px', marginTop: '20px' }}>
          <button type="button" onClick={() => tocca('si')} disabled={!!scelta} style={{ ...pulsante, ...si }}>
            <Icona nome="spunta" size={24} spessore={2.8} />SÌ
          </button>
          <button type="button" onClick={() => tocca('no')} disabled={!!scelta} style={{ ...pulsante, ...no }}>
            <Icona nome="chiudi" size={22} spessore={2.8} />NO
          </button>
        </div>
        {segnalazioni && (
          <button type="button" onClick={() => tocca('segnala')} disabled={!!scelta} style={{ ...pulsante, ...segnala, marginTop: '10px', width: '100%' }}>
            <Icona nome="segnalazioni" size={22} />SEGNALA
          </button>
        )}
        {segnalazioni && (
          <div style={{ color: 'var(--testo-debole)', fontSize: '14px', textAlign: 'center', marginTop: '10px', lineHeight: 1.4 }}>
            Con SEGNALA scrivi a Ruggiero cosa cambieresti.
          </div>
        )}
      </div>
    </div>
  )
}

const velo = {
  position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', zIndex: 300,
  display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', boxSizing: 'border-box',
}
const riquadro = {
  width: '100%', maxWidth: '400px', boxSizing: 'border-box',
  background: 'var(--superficie-modale)', border: '1px solid var(--bordo-forte)', borderRadius: 'var(--r-card-grande)',
  padding: '24px 18px 20px', boxShadow: '0 20px 60px rgba(0,0,0,0.7)',
}
const tondo = {
  width: '60px', height: '60px', margin: '0 auto 12px', borderRadius: '50%',
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  background: 'var(--acc-riempimento)', border: '1px solid var(--acc-bordo-marcato)', color: 'var(--accento)',
}
const titolo = {
  fontFamily: condensato, fontSize: '28px', fontWeight: '900', letterSpacing: '0.5px', lineHeight: 1.1,
  color: '#fff', textAlign: 'center', margin: 0,
}
const pulsante = {
  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', minHeight: '64px', boxSizing: 'border-box',
  borderRadius: 'var(--r-pulsante)', cursor: 'pointer', touchAction: 'manipulation',
  fontFamily: condensato, fontSize: '24px', fontWeight: '900', letterSpacing: '1px',
}
const si = { background: 'rgba(34,197,94,0.16)', border: '1px solid rgba(34,197,94,0.7)', color: '#4ade80' }
const no = { background: 'rgba(239,68,68,0.14)', border: '1px solid rgba(239,68,68,0.65)', color: '#f87171' }
const segnala = { background: 'var(--sup-alta)', border: '1px solid var(--bordo-forte)', color: '#fff', fontSize: '20px', minHeight: '56px' }
