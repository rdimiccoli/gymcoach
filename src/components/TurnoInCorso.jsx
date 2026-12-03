import Anello from './Anello'
import { Icona } from './Icone'
import { settimanaVera, settimanaDaCalendario } from '../lib/schede'
import { settimaneDi } from '../lib/settimane'
import { statoScheda, minutiDaOrario, orarioDi } from '../lib/avvisiTurno'
import { condensato, pulsantePrincipale, pulsanteGiallo } from '../lib/kit'
import { comePulsante } from '../lib/stile'

/**
 * La card grande del turno di adesso, in cima alla Home.
 *
 * Prima il turno in corso era una card come le altre con la scritta «ORA IN
 * CORSO»: andava cercata nell'elenco. Ora sta in cima, da sola, con quello
 * che serve in sala: che scheda, che settimana, quanti pesi sono già
 * segnati oggi (l'anello) e un pulsante grande per aprirlo.
 *
 * Se la scheda è finita, sotto c'è NUOVA SCHEDA DA QUESTA (vedi
 * NuovaDaFinita.jsx). Le altre schede del turno e gli ospiti di oggi stanno
 * in righe piccole in fondo: un tocco e si aprono, come prima.
 */
export default function TurnoInCorso({
  turno, scheda, persone = 0, conteggio, altre = [], ospiti = [], senzaScheda = 0,
  adesso = new Date(), onApri, onApriAltra, onApriOspiti, onNuova,
}) {
  const orario = orarioDi(turno)
  const tipo = turno.type || turno.name?.split('—')[1]?.trim() || ''
  const inizio = minutiDaOrario(orario)
  const ora = adesso.getHours() * 60 + adesso.getMinutes()
  const daQuanto = inizio === null ? '' : ora < inizio ? `fra ${inizio - ora} min` : ora === inizio ? 'adesso' : `da ${ora - inizio} min`
  const vera = settimanaVera(scheda)
  const totale = settimaneDi(scheda)
  const finita = scheda && statoScheda(scheda) === 'finita'
  const settimana = finita ? `settimana ${vera}, extra` : settimanaDaCalendario(scheda) ? `settimana ${settimanaDaCalendario(scheda)} di ${totale}` : ''

  return (
    <section aria-label={`${orario}, turno in corso`} style={riquadro}>
      {/* Tutta la parte alta si tocca e apre il turno, come la card di
          prima: il pulsante grande sotto è solo il bersaglio più evidente. */}
      <button type="button" onClick={onApri} tabIndex={-1} style={testaToccabile}>
      <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontFamily: condensato, fontSize: '16px', fontWeight: '800', letterSpacing: '1.5px', color: '#4ade80' }}>
          <span aria-hidden="true" className="battito" style={puntoVerde} />ORA IN CORSO
        </span>
        {daQuanto && <span style={{ fontSize: '14px', color: 'var(--testo-chiaro)' }}>{daQuanto}</span>}
      </span>

      <span style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: 'block', fontFamily: condensato, fontSize: '30px', fontWeight: '900', letterSpacing: '0.5px', lineHeight: 1.05, color: '#fff' }}>
            {orario}{tipo && <> — {tipo.toUpperCase()}</>}
          </span>
          <span style={{ display: 'block', fontSize: '16px', color: 'var(--testo-chiaro)', marginTop: '6px', lineHeight: 1.35 }}>
            {scheda ? (<>
              <span style={{ color: '#fff', fontWeight: '600' }}>{scheda.name}</span><br />
              {[settimana, persone ? `${persone} ${persone === 1 ? 'persona' : 'persone'}` : ''].filter(Boolean).join(' · ')}
            </>) : 'Nessuna scheda attiva'}
          </span>
        </span>
        {scheda && conteggio && (
          <Anello fatti={conteggio.fatti} totale={conteggio.totale} misura={88} spessore={8} grande
            sotto={conteggio.totale ? 'pesi segnati' : 'pesi oggi'} />
        )}
      </span>
      </button>

      {senzaScheda > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--attenzione)', fontFamily: condensato, fontSize: '15px', fontWeight: '800', letterSpacing: '0.5px' }}>
          <Icona nome="attenzione" size={18} />
          {senzaScheda} {senzaScheda === 1 ? 'PERSONA' : 'PERSONE'} SENZA SCHEDA
        </div>
      )}

      <button type="button" onClick={onApri} style={pulsantePrincipale}>
        APRI IL TURNO <Icona nome="avanti" size={22} spessore={2.6} />
      </button>

      {(altre.length > 0 || ospiti.length > 0) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {altre.map(s => (
            <button key={s.id} type="button" onClick={() => onApriAltra(s)} style={riga}>
              <span style={etichettaRiga}>ANCHE</span>
              <span style={testoRiga}>{s.name}</span>
              <Icona nome="avanti" size={18} style={{ color: 'var(--testo-fioco)' }} />
            </button>
          ))}
          {ospiti.map(g => (
            <button key={g.chiave} type="button" onClick={() => onApriOspiti(g)} style={riga}>
              <span style={{ ...etichettaRiga, color: 'var(--accento)' }}>{g.nomi.length === 1 ? 'OSPITE' : 'OSPITI'}</span>
              <span style={testoRiga}>{g.nomi.join(', ')} · {g.scheda.name}</span>
              <Icona nome="avanti" size={18} style={{ color: 'var(--testo-fioco)' }} />
            </button>
          ))}
        </div>
      )}

      {finita && onNuova && (
        <div style={{ borderTop: '1px solid var(--sup-alta)', paddingTop: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
            <Icona nome="bandiera" size={22} style={{ color: 'var(--attenzione)', marginTop: '1px' }} />
            <div style={{ fontSize: '15px', color: 'var(--testo-forte)', lineHeight: 1.35 }}>
              <b style={{ color: 'var(--attenzione)' }}>Scheda finita.</b> La nuova parte da questa: stessi esercizi, stesse persone.
            </div>
          </div>
          <button type="button" onClick={onNuova} style={pulsanteGiallo}>
            <Icona nome="copia" size={20} /> NUOVA SCHEDA DA QUESTA
          </button>
        </div>
      )}
    </section>
  )
}

const riquadro = {
  borderRadius: 'var(--r-card-grande)', border: '1px solid var(--acc-bordo-marcato)',
  background: 'linear-gradient(180deg, var(--acc-riempimento) 0%, var(--superficie-modale) 55%)',
  padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '12px',
}
const testaToccabile = {
  ...comePulsante, display: 'flex', flexDirection: 'column', gap: '14px', width: '100%', textAlign: 'left', cursor: 'pointer',
}
const puntoVerde = { width: '10px', height: '10px', borderRadius: '50%', background: 'var(--ok)', boxShadow: '0 0 0 4px rgba(34,197,94,0.2)' }
const riga = {
  ...comePulsante, display: 'flex', alignItems: 'center', gap: '10px', width: '100%', minHeight: '48px',
  padding: '0 12px', borderRadius: '12px', background: 'var(--sup)', border: '1px solid var(--sup-alta)',
  cursor: 'pointer', textAlign: 'left', boxSizing: 'border-box',
}
const etichettaRiga = { fontFamily: condensato, fontSize: '13px', fontWeight: '800', letterSpacing: '1px', color: 'var(--testo-debole)', flexShrink: 0 }
const testoRiga = { flex: 1, minWidth: 0, fontFamily: condensato, fontSize: '17px', fontWeight: '700', color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }
