import { Icona } from './Icone'
import { scriviAttesa, orarioDi } from '../lib/avvisiTurno'
import { settimanaDaCalendario } from '../lib/schede'
import { condensato } from '../lib/kit'
import { comePulsante } from '../lib/stile'

/**
 * Il prossimo turno della giornata, con quanto manca: «tra 1 h 25'».
 *
 * Sta sotto il turno in corso. Si tocca e si apre, come la card che aveva
 * prima nell'elenco. Se il turno ha altre schede o degli ospiti, la riga lo
 * dice («+ 1 scheda»): dentro il turno ci sono tutte.
 */
export default function ProssimoTurno({ turno, scheda, minuti, extra = 0, onApri }) {
  const orario = orarioDi(turno)
  const tipo = turno.type || turno.name?.split('—')[1]?.trim() || ''
  const settimana = settimanaDaCalendario(scheda)
  const dettagli = [scheda?.name, settimana && `settimana ${settimana}`, extra > 0 && `+ ${extra} ${extra === 1 ? 'altra' : 'altre'}`]
    .filter(Boolean).join(' · ')
  return (
    <button type="button" onClick={onApri} aria-label={`Prossimo turno: ${orario}, tra ${scriviAttesa(minuti)}`} style={stile}>
      <span aria-hidden="true" style={tondo}><Icona nome="orologio" size={24} /></span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontFamily: condensato, fontSize: '13px', fontWeight: '800', letterSpacing: '1.5px', color: 'var(--testo-debole)' }}>PROSSIMO</span>
        <span style={{ display: 'block', fontFamily: condensato, fontSize: '21px', fontWeight: '800', lineHeight: 1.1, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {orario}{tipo && <> — {tipo.toUpperCase()}</>}
        </span>
        {dettagli && <span style={{ display: 'block', fontSize: '13px', color: 'var(--testo-medio)', marginTop: '2px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{dettagli}</span>}
      </span>
      <span style={{ textAlign: 'right', flexShrink: 0 }}>
        <span style={{ display: 'block', fontSize: '13px', color: 'var(--testo-debole)' }}>tra</span>
        <span style={{ display: 'block', fontFamily: condensato, fontSize: '24px', fontWeight: '900', color: 'var(--accento)', lineHeight: 1, whiteSpace: 'nowrap' }}>{scriviAttesa(minuti)}</span>
      </span>
    </button>
  )
}

const stile = {
  ...comePulsante, display: 'flex', alignItems: 'center', gap: '12px', width: '100%', boxSizing: 'border-box',
  padding: '12px 14px', marginBottom: '12px', borderRadius: 'var(--r-card)', cursor: 'pointer', textAlign: 'left',
  background: 'var(--sup)', border: '1px solid var(--sup-alta)',
}
const tondo = {
  width: '44px', height: '44px', borderRadius: '12px', background: 'var(--sup-alta)', color: 'var(--accento)',
  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
}
