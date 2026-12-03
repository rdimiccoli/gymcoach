import { settimanaDaCalendario } from '../lib/schede'
import { settimaneDi } from '../lib/settimane'
import { comePulsante } from '../lib/stile'
import { statoScheda, orarioDi } from '../lib/avvisiTurno'
import { condensato } from '../lib/kit'
import { Icona } from './Icone'

/**
 * La card di un turno nella schermata iniziale.
 *
 * Deve dire in un colpo d'occhio, senza leggere: che ora è il turno, che
 * scheda sta girando, a che punto delle sue settimane siamo e quante persone
 * ci sono. Prima queste informazioni erano sparse fra la scelta della fase e
 * la schermata del turno.
 *
 * L'avviso «⚠ N INDIETRO» non c'è più: segnalava che il contatore manuale di
 * qualcuno non stava al passo del calendario. Ora il calendario è l'unica
 * fonte, e non può essere in disaccordo con sé stesso.
 *
 * `ospiti`: nomi delle persone Silver venute da un altro turno. La card
 * allora mostra loro come titolo e la LORO scheda, che non è quella del turno.
 * `senzaScheda`: quante persone del turno non sono in nessuna scheda attiva —
 * l'unico avviso rimasto, perché segnala qualcuno che in allenamento non
 * comparirebbe da nessuna parte.
 *
 * Dal 3/12/2026 (bozzetti approvati da Ruggiero) è una riga compatta: ora a
 * sinistra, tipo e scheda in mezzo. Il turno in corso e il prossimo non
 * passano di qui: hanno le loro card in cima alla Home (TurnoInCorso.jsx,
 * ProssimoTurno.jsx).
 */
export default function CardTurno({
  turno, scheda, atlete = [], mostraOrario = true, mostraConteggio = mostraOrario,
  ospiti = null, provenienza = '', senzaScheda = 0, altreSchede = [], onApri,
}) {
  const settimana = settimanaDaCalendario(scheda)
  const totale = settimaneDi(scheda)

  // L'orario è l'identificatore vero del turno: è così che le coach lo chiamano
  // fra loro. Il nome completo («09:00 — Femminile») è ridondante.
  const orario = orarioDi(turno)
  const tipo = turno.type || turno.name?.split('—')[1]?.trim() || ''
  const stato = altreSchede.length === 0 ? statoScheda(scheda) : null

  // La riga piccola sotto il titolo: scheda, settimana, persone. La fine
  // della scheda in giallo, che si veda senza leggere tutto.
  const pezzi = []
  if (scheda && (mostraOrario || ospiti)) pezzi.push(scheda.name)
  if (altreSchede.length > 0) pezzi.push(`+ ${altreSchede.join(' · ')}`)
  else if (stato === 'finita') pezzi.push(<span key="s" style={{ color: 'var(--attenzione)', fontWeight: '700' }}>finita</span>)
  else if (stato === 'ultima') pezzi.push(<span key="s" style={{ color: 'var(--attenzione)', fontWeight: '700' }}>ultima settimana</span>)
  else if (settimana) pezzi.push(`settimana ${settimana} di ${totale}`)
  if (provenienza) pezzi.push(`dal turno ${provenienza}`)
  if (mostraConteggio && atlete.length > 0) pezzi.push(`${atlete.length} ${atlete.length === 1 ? 'persona' : 'persone'}`)

  return (
    <button type="button" onClick={onApri} style={card}>
      <span style={{ width: '58px', flexShrink: 0 }}>
        {mostraOrario ? (
          <span style={{ display: 'block', fontFamily: condensato, fontSize: '23px', fontWeight: '900', color: '#fff', lineHeight: 1 }}>{orario}</span>
        ) : (
          // Secondo giro: stesso turno, altra scheda attiva — oppure qualcuno
          // venuto da un altro turno. Senza questo segno sembrerebbero turni
          // diversi allo stesso orario.
          <span style={{ display: 'block', fontFamily: condensato, fontSize: '14px', fontWeight: '800', letterSpacing: '1px', color: ospiti ? 'var(--accento)' : 'var(--testo-debole)' }}>
            {ospiti ? (ospiti.length === 1 ? 'OSPITE' : 'OSPITI') : 'ANCHE'}
          </span>
        )}
      </span>

      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={titolo}>
          {ospiti ? ospiti.join(', ') : mostraOrario ? (tipo.toUpperCase() || scheda?.name || '') : scheda?.name}
        </span>
        {scheda ? (
          pezzi.length > 0 && (
            <span style={dettagli}>
              {pezzi.map((p, i) => <span key={i}>{i > 0 && ' · '}{p}</span>)}
            </span>
          )
        ) : (
          <span style={dettagli}>
            Nessuna scheda attiva · {atlete.length > 0 ? `${atlete.length} ${atlete.length === 1 ? 'persona' : 'persone'} in attesa` : 'creane una da SCHEDE'}
          </span>
        )}
        {senzaScheda > 0 && (
          <span style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '5px', color: 'var(--attenzione)', fontFamily: condensato, fontSize: '14px', fontWeight: '800', letterSpacing: '0.5px' }}>
            <Icona nome="attenzione" size={16} />
            {senzaScheda} {senzaScheda === 1 ? 'PERSONA' : 'PERSONE'} SENZA SCHEDA
          </span>
        )}
      </span>

      <Icona nome="avanti" size={20} spessore={2.4} style={{ color: 'var(--testo-fioco)' }} />
    </button>
  )
}

const card = {
  ...comePulsante,
  display: 'flex', alignItems: 'center', gap: '12px', boxSizing: 'border-box',
  width: '100%', minHeight: '60px', textAlign: 'left', cursor: 'pointer',
  background: 'var(--sup)', border: '1px solid var(--sup-alta)',
  borderRadius: 'var(--r-pulsante)', padding: '10px 14px', marginBottom: '8px',
}
const titolo = {
  display: 'block', fontFamily: condensato, fontSize: '19px', fontWeight: '800', color: '#fff',
  letterSpacing: '0.3px', lineHeight: 1.15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
}
const dettagli = { display: 'block', color: 'var(--testo-medio)', fontSize: '14px', marginTop: '2px', lineHeight: 1.35 }
