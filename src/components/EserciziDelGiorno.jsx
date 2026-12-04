import { Icona } from './Icone'
import { velo, foglio, titoloFoglio, testoFoglio, pulsanteAnnulla, condensato } from '../lib/kit'
import { comePulsante } from '../lib/stile'

/**
 * Gli esercizi del giorno, nella seduta: quale si sta guardando e chi l'ha
 * già finito.
 *
 * Dal 3/12/2026 erano linguette in una fila che scorreva di lato: con
 * cinque o sei esercizi metà restava fuori dallo schermo, e i nomi lunghi si
 * tagliavano («Rematore manubrio + L…»). Dal 4/12/2026 (scelta di Ruggiero
 * sui bozzetti):
 *
 * - sull'iPad sdraiato l'elenco sta sempre aperto nella colonna a sinistra
 *   (ElencoEsercizi);
 * - sul telefono, e sull'iPad in piedi, c'è un pulsante grande con
 *   l'esercizio di adesso e le frecce ‹ › per il prima e il dopo; toccato,
 *   sale lo stesso elenco (SceltaEsercizio + FoglioEsercizi).
 *
 * `voci`: [{ chiave, nome, tipo: 'single'|'superset'|'circuit', etichetta,
 *           reps, fatti, totale }] nell'ordine della scheda.
 */

/**
 * Una riga dell'elenco: numero, nome intero e, a destra, le ripetizioni di
 * questa settimana. Sotto, una barretta che si riempie man mano che le
 * persone finiscono; quando hanno finito tutti, il numero diventa una spunta
 * verde.
 *
 * Prima a destra c'era «0/6» (quante persone su quante): a Ruggiero non
 * piaceva (4/12/2026). Le ripetizioni sono quello che il coach guarda.
 *
 * I circuiti non hanno la barretta: lì i pesi non si segnano quasi mai (a
 * dicembre 2026, uno ogni cinque esercizi), e resterebbe sempre vuota.
 */
function RigaEsercizio({ voce, numero, scelta, onScegli }) {
  const finito = voce.totale > 0 && voce.fatti >= voce.totale
  const circuito = voce.tipo === 'circuit'
  const parte = voce.totale > 0 ? Math.min(1, voce.fatti / voce.totale) : 0
  return (
    <button type="button" role="tab" aria-selected={scelta} aria-label={voce.nome} onClick={() => onScegli(voce.chiave)}
      style={{
        ...riga,
        background: scelta ? (circuito ? 'rgba(59,130,246,0.16)' : 'var(--acc-riempimento)') : 'var(--sup)',
        border: `1px solid ${scelta ? (circuito ? 'var(--circuito)' : 'var(--accento)') : circuito ? 'rgba(59,130,246,0.4)' : 'var(--sup-alta)'}`,
      }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%' }}>
        <span aria-hidden="true" style={{
          ...numeroTondo,
          background: finito ? 'var(--ok)' : scelta ? (circuito ? 'var(--circuito)' : 'var(--accento)') : 'var(--sup-alta)',
        }}>{finito ? <Icona nome="spunta" size={17} spessore={3} /> : numero}</span>
        <span style={{ flex: 1, minWidth: 0 }}>
          {voce.tipo === 'superset' && (
            <span style={{ ...tipo, color: 'var(--accento)' }}><Icona nome="superserie" size={13} /> SUPERSERIE</span>
          )}
          {circuito && (
            <span style={{ ...tipo, color: '#60a5fa' }}><Icona nome="circuito" size={13} /> CIRCUITO {voce.etichetta}</span>
          )}
          <span style={{ ...nome, color: finito && !scelta ? 'var(--testo-medio)' : '#fff' }}>{voce.nome}</span>
        </span>
        {voce.reps && (
          <span style={{ ...ripetizioni, color: circuito ? '#60a5fa' : scelta ? 'var(--accento)' : 'var(--testo-forte)' }}>{voce.reps}</span>
        )}
      </span>
      {!circuito && (
        <span aria-hidden="true" style={barra}>
          <span style={{ display: 'block', width: `${parte * 100}%`, height: '100%', borderRadius: '2px', background: finito ? 'var(--ok)' : 'var(--accento)', transition: 'width 300ms ease' }} />
        </span>
      )}
    </button>
  )
}

/** L'elenco intero: nella colonna dell'iPad, o nel foglio del telefono. */
export function ElencoEsercizi({ voci, scelta, onScegli }) {
  return (
    <div role="tablist" aria-label="Esercizi del giorno" aria-orientation="vertical"
      style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      {voci.map((v, i) => (
        <RigaEsercizio key={v.chiave} voce={v} numero={i + 1} scelta={v.chiave === scelta} onScegli={onScegli} />
      ))}
    </div>
  )
}

/**
 * Sul telefono: l'esercizio di adesso in un pulsante grande, le frecce ai
 * lati, e sotto un puntino per esercizio (verde quando è finito).
 */
export function SceltaEsercizio({ voci, scelta, onScegli, onApriElenco }) {
  const i = Math.max(0, voci.findIndex(v => v.chiave === scelta))
  const voce = voci[i]
  if (!voce) return null
  const prima = voci[i - 1], dopo = voci[i + 1]
  const circuito = voce.tipo === 'circuit'
  const finito = voce.totale > 0 && voce.fatti >= voce.totale
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div style={{ display: 'flex', alignItems: 'stretch', gap: '8px' }}>
        <button type="button" onClick={() => prima && onScegli(prima.chiave)} disabled={!prima}
          aria-label={prima ? `Esercizio prima: ${prima.nome}` : 'Esercizio prima'}
          style={{ ...freccia, ...(prima ? null : frecciaSpenta) }}>
          <Icona nome="indietro" size={26} spessore={2.6} />
        </button>
        <button type="button" onClick={onApriElenco} aria-haspopup="dialog"
          aria-label={`Esercizio ${i + 1} di ${voci.length}: ${voce.nome}. Tocca per vederli tutti`}
          style={{
            ...pulsanteGrande,
            background: circuito ? 'rgba(59,130,246,0.14)' : 'var(--acc-riempimento)',
            border: `1px solid ${circuito ? 'var(--circuito)' : 'var(--accento)'}`,
          }}>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ ...tipo, color: circuito ? '#60a5fa' : 'var(--accento)' }}>
              {voce.tipo === 'superset' && <Icona nome="superserie" size={13} />}
              {circuito && <Icona nome="circuito" size={13} />}
              ESERCIZIO {i + 1} DI {voci.length}{voce.tipo === 'superset' ? ' · SUPERSERIE' : circuito ? ` · CIRCUITO ${voce.etichetta}` : ''}
            </span>
            <span style={{ display: 'block', fontFamily: condensato, fontSize: '24px', fontWeight: '900', lineHeight: 1.1, color: '#fff' }}>
              {voce.nome.toUpperCase()}
              {voce.reps && <span style={{ color: circuito ? '#60a5fa' : 'var(--accento)' }}> {voce.reps}</span>}
            </span>
          </span>
          {/* Le ripetizioni sono già nel titolo: qui solo la spunta, quando
              hanno finito tutti, e la «v» che dice che si apre l'elenco. */}
          <span style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px' }}>
            {finito && <Icona nome="spunta" size={22} spessore={2.8} style={{ color: 'var(--ok)' }} />}
            <Icona nome="apri" size={24} spessore={2.8} style={{ color: circuito ? '#60a5fa' : 'var(--accento)' }} />
          </span>
        </button>
        <button type="button" onClick={() => dopo && onScegli(dopo.chiave)} disabled={!dopo}
          aria-label={dopo ? `Esercizio dopo: ${dopo.nome}` : 'Esercizio dopo'}
          style={{ ...freccia, ...(dopo ? frecciaAccesa : frecciaSpenta) }}>
          <Icona nome="avanti" size={26} spessore={2.6} />
        </button>
      </div>
      {voci.length > 1 && (
        <div aria-hidden="true" style={{ display: 'flex', justifyContent: 'center', gap: '6px' }}>
          {voci.map((v, k) => (
            <span key={v.chiave} style={{
              width: k === i ? '18px' : '8px', height: '8px', borderRadius: '4px', transition: 'width 200ms ease',
              background: k === i ? 'var(--accento)' : v.totale > 0 && v.fatti >= v.totale ? 'var(--ok)' : 'var(--bordo-forte)',
            }} />
          ))}
        </div>
      )}
    </div>
  )
}

/** Il foglio che sale toccando il pulsante grande: tutto l'elenco. */
export function FoglioEsercizi({ voci, scelta, giorno, onScegli, onChiudi }) {
  return (
    <div className="velo-entra" style={velo} onClick={e => { if (e.target === e.currentTarget) onChiudi() }}>
      <div className="foglio-entra" role="dialog" aria-modal="true" aria-label="Esercizi del giorno" style={foglio}>
        <h2 style={titoloFoglio}>ESERCIZI DEL {giorno.toUpperCase()}</h2>
        <p style={testoFoglio}>Tocca quello da aprire. La barretta si riempie man mano che le persone finiscono.</p>
        <ElencoEsercizi voci={voci} scelta={scelta} onScegli={onScegli} />
        <button type="button" onClick={onChiudi} style={pulsanteAnnulla}>Chiudi</button>
      </div>
    </div>
  )
}

const riga = {
  ...comePulsante, display: 'flex', flexDirection: 'column', gap: '8px', width: '100%', boxSizing: 'border-box',
  padding: '10px 12px', borderRadius: '14px', cursor: 'pointer', textAlign: 'left', touchAction: 'manipulation',
}
const numeroTondo = {
  width: '30px', height: '30px', flexShrink: 0, borderRadius: '50%', color: '#fff',
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  fontFamily: condensato, fontSize: '16px', fontWeight: '900',
}
const tipo = {
  display: 'flex', alignItems: 'center', gap: '4px',
  fontFamily: condensato, fontSize: '13px', fontWeight: '800', letterSpacing: '1px',
}
const nome = { display: 'block', fontFamily: condensato, fontSize: '19px', fontWeight: '800', lineHeight: 1.15 }
// Le ripetizioni a destra, grandi. Una superserie con ripetizioni diverse
// («4 × 8 · 3 × 10») va a capo invece di uscire dalla riga.
const ripetizioni = {
  flexShrink: 0, maxWidth: '45%', textAlign: 'right',
  fontFamily: condensato, fontSize: '22px', fontWeight: '900', lineHeight: 1.1,
}
const barra = { display: 'block', width: '100%', height: '4px', borderRadius: '2px', background: 'var(--sup-alta)', overflow: 'hidden' }
const freccia = {
  width: '50px', flexShrink: 0, borderRadius: 'var(--r-pulsante)', padding: 0, cursor: 'pointer',
  background: 'var(--sup)', border: '1px solid var(--sup-alta)', color: 'var(--testo-forte)',
  display: 'flex', alignItems: 'center', justifyContent: 'center', touchAction: 'manipulation',
}
const frecciaAccesa = { border: '1px solid var(--accento)', color: 'var(--accento)' }
const frecciaSpenta = { color: 'var(--testo-fioco)', opacity: 0.45, cursor: 'default' }
const pulsanteGrande = {
  ...comePulsante, flex: 1, minWidth: 0, minHeight: '68px', borderRadius: 'var(--r-pulsante)', cursor: 'pointer',
  display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 12px', textAlign: 'left', boxSizing: 'border-box',
  touchAction: 'manipulation',
}
