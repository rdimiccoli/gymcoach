/**
 * L'anello dei pesi segnati: «12/18» con il cerchio che si riempie.
 *
 * Dice a che punto è la seduta senza contare le righe a occhio. Sta in cima
 * alla seduta e sulla card del turno in corso, in Home.
 *
 * `fatti` su `totale`. Con `totale` a zero (non si sa ancora quale giorno
 * si sta facendo) l'anello è vuoto e in mezzo c'è solo il numero dei fatti.
 */
export default function Anello({ fatti = 0, totale = 0, misura = 52, spessore = 5, sotto = null, grande = false }) {
  const raggio = (misura - spessore) / 2 - 1
  const giro = 2 * Math.PI * raggio
  const parte = totale > 0 ? Math.min(1, fatti / totale) : 0
  const finito = totale > 0 && fatti >= totale
  const descrizione = totale > 0
    ? `${fatti} pesi segnati su ${totale}`
    : `${fatti} ${fatti === 1 ? 'peso segnato' : 'pesi segnati'}`
  return (
    <div role="img" aria-label={descrizione} style={{ position: 'relative', width: misura, height: misura, flexShrink: 0 }}>
      <svg width={misura} height={misura} viewBox={`0 0 ${misura} ${misura}`} aria-hidden="true">
        <circle cx={misura / 2} cy={misura / 2} r={raggio} fill="none" stroke="var(--sup-alta)" strokeWidth={spessore} />
        {parte > 0 && (
          <circle cx={misura / 2} cy={misura / 2} r={raggio} fill="none"
            stroke={finito ? 'var(--ok)' : 'var(--accento)'} strokeWidth={spessore} strokeLinecap="round"
            strokeDasharray={`${giro * parte} ${giro}`} transform={`rotate(-90 ${misura / 2} ${misura / 2})`}
            style={{ transition: 'stroke-dasharray 400ms ease' }} />
        )}
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ fontFamily: 'Barlow Condensed, sans-serif', fontSize: grande ? '24px' : '15px', fontWeight: '900', lineHeight: 1, color: '#fff' }}>
          {totale > 0 ? `${fatti}/${totale}` : fatti}
        </div>
        {sotto && <div style={{ fontSize: '11px', color: 'var(--testo-chiaro)', marginTop: '2px', lineHeight: 1.1, textAlign: 'center' }}>{sotto}</div>}
      </div>
    </div>
  )
}
