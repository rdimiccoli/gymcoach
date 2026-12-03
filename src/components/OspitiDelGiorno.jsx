import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { capacita } from '../lib/capacita'
import { comePulsante, distintivoSilver, aloneSilver, altezzaSchermo } from '../lib/stile'
import { tocco } from '../lib/aptico'
import { settimanaDaCalendario } from '../lib/schede'
import { caricaOspitiDiOggi, ospitiPossibili, segnaOspite, daDove } from '../lib/ospitiDb'
import { gruppiOspiti } from '../lib/sceltaOspiti'
import { nomeCompleto, nomeECognome } from '../lib/nomi'

/**
 * Gli ospiti di oggi, dentro la schermata del turno.
 *
 * Ospite può essere chiunque di un altro turno, di qualsiasi coach: prima
 * solo i Silver, dal 20/11/2026 tutti. I Silver stanno in cima all'elenco,
 * e la ricerca per nome trova gli altri.
 *
 * Sta qui e non in Home perché è qui che il coach si trova quando una
 * persona di un altro turno entra in sala.
 *
 * Aggiungere e togliere passano dallo stesso elenco: chi è già ospite oggi
 * ha la spunta, e toccarlo di nuovo lo toglie. È l'annulla, senza un pulsante
 * in più da cercare.
 */
export default function OspitiDelGiorno({ turn, navigate, mostraElenco = true, onCambiato }) {
  const [attivo, setAttivo] = useState(false)
  const [gruppi, setGruppi] = useState([])
  const [elencoAperto, setElencoAperto] = useState(false)
  const [disponibili, setDisponibili] = useState(null)
  const [ospitiOggi, setOspitiOggi] = useState(() => new Set())
  const [cerca, setCerca] = useState('')
  // Chi era già ospite quando si è aperto l'elenco: resta in cima finché
  // l'elenco è aperto, anche se lo si tocca (vedi gruppiOspiti).
  const [giaQui, setGiaQui] = useState(() => new Set())

  useEffect(() => {
    capacita().then(c => { setAttivo(c.silver); if (c.silver) carica() })
  }, [turn.id])

  async function carica() {
    const g = (await caricaOspitiDiOggi([turn.id]))[turn.id] || []
    setGruppi(g)
    setOspitiOggi(new Set(g.flatMap(x => x.persone.map(p => p.id))))
  }

  async function apriElenco() {
    setElencoAperto(true)
    setCerca('')
    setGiaQui(new Set(ospitiOggi))
    setDisponibili(null)
    setDisponibili(await ospitiPossibili(turn.id))
  }

  async function chiudiElenco() {
    setElencoAperto(false)
    await carica()
    // Nella vista per atleta gli ospiti finiscono nell'elenco delle persone,
    // che sta fuori di qui: va ricaricato anche quello.
    onCambiato?.()
  }

  // La spunta si muove subito e torna indietro se il server rifiuta: toccare
  // un nome e non vedere niente per mezzo secondo fa toccare due volte.
  async function alterna(persona) {
    tocco()
    const era = ospitiOggi.has(persona.id)
    const cambia = aggiungi => setOspitiOggi(prev => {
      const n = new Set(prev)
      if (aggiungi) n.add(persona.id); else n.delete(persona.id)
      return n
    })
    cambia(!era)
    const { error } = await segnaOspite(turn.id, persona.id, !era)
    if (error) cambia(era)
  }

  if (!attivo) return null

  const scelta = disponibili ? gruppiOspiti(disponibili, giaQui, cerca) : []

  return (
    <div style={{ marginTop: '18px' }}>
      {mostraElenco && <div style={etichetta}>OSPITI DI OGGI</div>}

      {mostraElenco && gruppi.map((g, i) => {
        const nomi = g.persone.map(p => `${nomeECognome(p)}`).join(', ')
        const settimana = settimanaDaCalendario(g.scheda)
        const contenuto = (
          <>
            <div style={{ fontFamily: 'Barlow Condensed, sans-serif', fontSize: '16px', fontWeight: '700', color: '#fff', letterSpacing: '0.3px' }}>
              {nomi}
            </div>
            <div style={{ color: 'var(--testo-medio)', fontSize: '13px', marginTop: '2px' }}>
              dal turno {daDove(g.persone[0])}
              {g.scheda
                ? <> · {g.scheda.name}{settimana ? ` · settimana ${settimana}` : ''}</>
                : ' · nessuna scheda attiva'}
            </div>
          </>
        )
        // Senza scheda non c'è niente da aprire: la riga resta, per dire che
        // la persona c'è, ma non finge di essere un pulsante.
        return g.scheda ? (
          <button key={i} type="button" style={riga}
            onClick={() => navigate('turn', {
              turn, cycle: g.scheda,
              soloAtleti: g.persone.map(p => p.id),
              sottotitolo: `Ospite · ${g.scheda.name}`,
            })}>
            <div style={{ flex: 1, minWidth: 0 }}>{contenuto}</div>
            <span style={{ color: 'var(--testo-fioco)', fontSize: '18px', flexShrink: 0 }}>›</span>
          </button>
        ) : (
          <div key={i} style={{ ...riga, cursor: 'default', opacity: 0.7 }}>
            <div style={{ flex: 1, minWidth: 0 }}>{contenuto}</div>
          </div>
        )
      })}

      <button type="button" onClick={apriElenco} style={pulsanteAggiungi}>
        + OSPITE
      </button>

      {/* Il pannello esce dalla pagina e va attaccato al fondo del documento.
          ── Perché ───────────────────────────────────────────────────────────
          Questo componente sta dentro l'area che scorre della schermata del
          turno, e prima il pannello nasceva lì dentro. Sul telefono di Sandro
          il pulsante FATTO non si riusciva a toccare: la barra in fondo —
          SCHEDE, TURNI, ATLETI, IMPOST. — veniva disegnata sopra.

          Un pannello a tutto schermo (position: fixed) dentro un contenitore
          che scorre col dito viene agganciato dal telefono allo strato dello
          scorrimento, e quello strato sta sotto a quello della barra. Il
          numero di z-index non c'entra e non serve alzarlo: conta lo strato,
          e la barra vince comunque.

          Tutti gli altri pannelli dell'app — elimina turno, elimina scheda,
          importa CSV — nascono già al livello della pagina, fuori dall'area
          che scorre, ed è per questo che il difetto si vedeva solo qui.
          Con il portale il pannello nasce direttamente sotto <body>, come
          loro, e nessuna barra gli può finire sopra.

          Da computer il difetto non si riproduce: è una decisione che prende
          la scheda grafica del telefono. */}
      {elencoAperto && createPortal((
        <div className="velo-entra" style={sfondo} onClick={chiudiElenco}>
          <div className="foglio-entra" style={foglio} onClick={e => e.stopPropagation()}>
            <div style={{ fontFamily: 'Barlow Condensed, sans-serif', fontSize: '20px', fontWeight: '900', color: '#fff', letterSpacing: '1px', marginBottom: '6px' }}>
              CHI VIENE OGGI DA UN ALTRO TURNO?
            </div>
            <div style={{ color: 'var(--testo-medio)', fontSize: '14px', lineHeight: 1.45, marginBottom: '14px' }}>
              Tocca chi è venuto, da qualsiasi turno e coach: si allena sulla sua
              scheda e i carichi restano suoi. Vale solo per oggi.
            </div>

            <div style={{ position: 'relative', marginBottom: '12px' }}>
              {/* «text» e non «search»: il campo di ricerca del browser mette
                  una sua ✕, piccola, accanto a quella grande qui sotto. */}
              <input type="text" inputMode="search" enterKeyHint="search" value={cerca} onChange={e => setCerca(e.target.value)}
                placeholder="Cerca nome o cognome" aria-label="Cerca nome o cognome"
                autoComplete="off" autoCorrect="off" spellCheck={false}
                style={campoCerca} />
              {cerca && (
                <button type="button" onClick={() => setCerca('')} aria-label="Cancella la ricerca" style={pulisciCerca}>✕</button>
              )}
            </div>

            <div style={{ overflowY: 'auto', flex: 1, minHeight: 0 }}>
              {disponibili === null && (
                <div style={{ color: 'var(--testo-fioco)', fontSize: '14px', padding: '12px 0' }}>Carico…</div>
              )}
              {disponibili?.length === 0 && (
                <div style={{ color: 'var(--testo-medio)', fontSize: '14px', lineHeight: 1.5, padding: '8px 0' }}>
                  Negli altri turni non c’è nessun atleta.
                </div>
              )}
              {disponibili?.length > 0 && !scelta.length && (
                <div style={{ color: 'var(--testo-medio)', fontSize: '14px', lineHeight: 1.5, padding: '8px 0' }}>
                  Nessuno si chiama «{cerca.trim()}». Prova con un pezzo del nome o del cognome.
                </div>
              )}
              {scelta.map(g => (
                <div key={g.titolo}>
                  <div style={{ ...etichetta, margin: '10px 2px 8px', ...(g.titolo === 'SILVER' && { color: 'var(--argento)' }) }}>{g.titolo} · {g.persone.length}</div>
                  {g.persone.map(p => {
                    const qui = ospitiOggi.has(p.id)
                    return (
                      <button key={p.id} type="button" onClick={() => alterna(p)} style={{
                        ...comePulsante,
                        display: 'flex', alignItems: 'center', gap: '12px', width: '100%',
                        padding: '13px 12px', marginBottom: '6px', borderRadius: '8px',
                        background: qui ? 'var(--acc-riempimento)' : 'var(--sup)',
                        border: `1px solid ${qui ? 'var(--acc-bordo-forte)' : 'transparent'}`,
                        // Silver: l'alone argento; scelto, il bordo torna arancione
                        // ma l'alone resta, così si vede ancora che è Silver.
                        ...(p.silver && (qui ? { boxShadow: aloneSilver.boxShadow } : aloneSilver)),
                        textAlign: 'left', cursor: 'pointer',
                      }}>
                        <span style={{
                          flexShrink: 0, width: '26px', height: '26px', borderRadius: '50%',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          background: qui ? 'var(--accento)' : 'transparent',
                          border: qui ? 'none' : '1px solid var(--bordo-forte)',
                          color: '#fff', fontSize: '15px', lineHeight: 1,
                        }}>{qui ? '✓' : ''}</span>
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <span style={{ display: 'block', fontFamily: 'Barlow Condensed, sans-serif', fontSize: '17px', fontWeight: '700', letterSpacing: '0.5px', color: qui ? '#fff' : 'var(--testo-forte)' }}>
                            {nomeCompleto(p)}
                            {p.silver && <span style={distintivoSilver}>SILVER</span>}
                          </span>
                          <span style={{ display: 'block', color: 'var(--testo-medio)', fontSize: '14px', marginTop: '1px' }}>
                            dal turno {daDove(p)}
                          </span>
                        </span>
                        {qui && <span style={{ flexShrink: 0, color: 'var(--accento)', fontSize: '12px', fontWeight: '800', letterSpacing: '1px' }}>OGGI QUI</span>}
                      </button>
                    )
                  })}
                </div>
              ))}
            </div>

            <button type="button" onClick={chiudiElenco} style={pulsanteFatto}>FATTO</button>
          </div>
        </div>
      ), document.body)}
    </div>
  )
}

const etichetta = {
  color: 'var(--testo-fioco)', fontSize: '12px', fontWeight: '700', letterSpacing: '2px',
  fontFamily: 'Barlow Condensed, sans-serif', marginBottom: '8px',
}

const riga = {
  ...comePulsante,
  display: 'flex', alignItems: 'center', gap: '10px', width: '100%',
  padding: '12px 14px', marginBottom: '7px', borderRadius: '8px', textAlign: 'left',
  background: 'var(--sup)', border: '1px solid var(--sup-alta)',
  borderLeft: '3px solid var(--accento)', cursor: 'pointer',
}

const pulsanteAggiungi = {
  ...comePulsante,
  width: '100%', padding: '13px', borderRadius: '8px', cursor: 'pointer',
  background: 'transparent', border: '1px dashed var(--acc-bordo-forte)',
  color: 'var(--accento)', fontFamily: 'Barlow Condensed, sans-serif',
  fontSize: '15px', fontWeight: '800', letterSpacing: '1.5px', textAlign: 'center',
}

const campoCerca = {
  width: '100%', boxSizing: 'border-box', padding: '13px 44px 13px 14px', borderRadius: '8px',
  background: 'var(--sup)', border: '1px solid var(--bordo)', color: '#fff',
  fontSize: '17px', outline: 'none',
}

const pulisciCerca = {
  ...comePulsante,
  position: 'absolute', right: '4px', top: '50%', transform: 'translateY(-50%)',
  width: '40px', height: '40px', borderRadius: '50%', cursor: 'pointer',
  background: 'transparent', color: 'var(--testo-medio)', fontSize: '16px',
}

const sfondo = {
  position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', zIndex: 60,
  display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
}

// Alto sempre uguale, e non «al massimo»: il foglio sta attaccato al fondo, e
// se si accorciasse mentre si scrive un nome (l'elenco filtrato diventa corto)
// il campo per cercare scenderebbe verso la tastiera, sotto il dito. Così
// resta fermo dov'è. La misura tiene conto dell'ingrandimento dei tablet
// (vedi altezzaSchermo).
const foglio = {
  background: 'var(--superficie-modale)', borderTop: '1px solid var(--bordo)',
  borderRadius: '16px 16px 0 0', padding: '24px 16px 30px', width: '100%', maxWidth: 'var(--colonna)',
  height: altezzaSchermo(88), display: 'flex', flexDirection: 'column', boxSizing: 'border-box',
}

const pulsanteFatto = {
  ...comePulsante,
  width: '100%', marginTop: '14px', padding: '15px', borderRadius: '6px', cursor: 'pointer',
  background: 'var(--accento)', color: '#fff', textAlign: 'center',
  fontFamily: 'Barlow Condensed, sans-serif', fontSize: '15px', fontWeight: '800', letterSpacing: '2px',
}
