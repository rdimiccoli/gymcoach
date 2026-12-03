import { useState } from 'react'
import { Icona } from './Icone'
import { nomeSuccessivo } from '../lib/nuovaDaFinita'
import { creaDaFinita } from '../lib/nuovaDaFinitaDb'
import { oggiLocale } from '../lib/schede'
import { notifyOk } from '../lib/notify'
import { velo, foglio, titoloFoglio, testoFoglio, etichetta, campo, pulsantePrincipale, pulsanteSecondario, pulsanteAnnulla } from '../lib/kit'

/**
 * Il foglio di «NUOVA SCHEDA DA QUESTA»: nome, giorno d'inizio, e via.
 *
 * Il nome è già proposto («Donna Forte II» → «Donna Forte III») e il giorno
 * è oggi: nella maggior parte dei casi basta toccare CREA. Cosa si copia e
 * cosa no è detto prima, in tre righe: niente sorprese dopo.
 *
 * Fatta la scheda, il foglio lo dice e propone le due strade: tenerla così,
 * o cambiare subito gli esercizi.
 *
 * `onFatta(nuova, { modifica })`: chi apre il foglio decide dove andare.
 */
export default function NuovaDaFinita({ scheda, persone = null, onChiudi, onFatta }) {
  const [nome, setNome] = useState(() => nomeSuccessivo(scheda.name))
  const [inizio, setInizio] = useState(oggiLocale())
  const [creando, setCreando] = useState(false)
  const [nuova, setNuova] = useState(null)

  async function crea() {
    if (!nome.trim() || !inizio || creando) return
    setCreando(true)
    const fatta = await creaDaFinita(scheda, { nome, inizio })
    setCreando(false)
    if (!fatta) return
    notifyOk(`«${fatta.name}» è pronta`)
    setNuova(fatta)
  }

  return (
    <div className="velo-entra" style={velo} onClick={e => { if (e.target === e.currentTarget && !creando && !nuova) onChiudi() }}>
      <div className="foglio-entra" role="dialog" aria-modal="true" aria-label="Nuova scheda" style={foglio}>
        {nuova ? (<>
          <div style={{ display: 'flex', justifyContent: 'center', margin: '4px 0 14px' }}>
            <span style={cerchioFatto}><Icona nome="spunta" size={34} spessore={2.6} /></span>
          </div>
          <h2 style={{ ...titoloFoglio, textAlign: 'center' }}>«{nuova.name}» È PRONTA</h2>
          <p style={{ ...testoFoglio, textAlign: 'center' }}>
            Stessi esercizi e stesse persone di «{scheda.name}», che ora sta fra le schede completate.
          </p>
          <button type="button" onClick={() => onFatta(nuova, { modifica: false })} style={pulsantePrincipale}>
            VA BENE COSÌ
          </button>
          <button type="button" onClick={() => onFatta(nuova, { modifica: true })} style={{ ...pulsanteSecondario, marginTop: '10px' }}>
            <Icona nome="modifica" size={20} /> CAMBIA GLI ESERCIZI
          </button>
        </>) : (<>
          <h2 style={titoloFoglio}>NUOVA SCHEDA</h2>
          <p style={{ ...testoFoglio, marginBottom: '12px' }}>Parte da «{scheda.name}», che è finita.</p>

          <ul style={elenco}>
            <li style={voce}><Icona nome="spunta" size={20} style={{ color: 'var(--ok)' }} />Stessi esercizi e ripetizioni</li>
            <li style={voce}><Icona nome="spunta" size={20} style={{ color: 'var(--ok)' }} />
              {persone ? `Stesse persone (${persone})` : 'Stesse persone'} e stessi giorni di ognuno</li>
            <li style={voce}><Icona nome="spunta" size={20} style={{ color: 'var(--ok)' }} />
              I pesi di «{scheda.name}» restano: nella nuova li vedi accanto a ogni casella, come SCHEDA PREC.</li>
          </ul>

          <label style={etichetta} htmlFor="nuova-nome">NOME</label>
          <input id="nuova-nome" value={nome} onChange={e => setNome(e.target.value)} style={campo}
            autoComplete="off" enterKeyHint="done" />

          <label style={{ ...etichetta, marginTop: '16px' }} htmlFor="nuova-inizio">COMINCIA IL</label>
          <input id="nuova-inizio" type="date" value={inizio} onChange={e => setInizio(e.target.value)} style={campo} />
          <p style={{ color: 'var(--testo-debole)', fontSize: '14px', margin: '6px 0 0' }}>
            La settimana 1 parte da questo giorno.
          </p>

          <p style={{ ...testoFoglio, fontSize: '14px', margin: '18px 0 14px' }}>
            «{scheda.name}» passa fra le schede completate: la trovi sempre in SCHEDE.
          </p>

          <button type="button" onClick={crea} disabled={!nome.trim() || !inizio || creando}
            style={{ ...pulsantePrincipale, opacity: !nome.trim() || !inizio ? 0.45 : 1 }}>
            {creando ? 'LA PREPARO…' : 'CREA LA NUOVA SCHEDA'}
          </button>
          <button type="button" onClick={onChiudi} disabled={creando} style={pulsanteAnnulla}>Annulla</button>
        </>)}
      </div>
    </div>
  )
}

const elenco = { listStyle: 'none', padding: 0, margin: '0 0 18px', display: 'flex', flexDirection: 'column', gap: '8px' }
const voce = { display: 'flex', alignItems: 'flex-start', gap: '10px', color: 'var(--testo-forte)', fontSize: '15px', lineHeight: 1.35 }
const cerchioFatto = {
  width: '64px', height: '64px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
  background: 'rgba(34,197,94,0.14)', color: 'var(--ok)', border: '1px solid rgba(34,197,94,0.5)',
}
