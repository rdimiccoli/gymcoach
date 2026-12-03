import { useState, useEffect, useRef, Fragment } from 'react'
import { supabase } from '../supabaseClient'
import { run } from '../lib/notify'
import { comePulsante } from '../lib/stile'
import { capacita } from '../lib/capacita'
import { conOrdineDeiTurni, salvaOrdineTurni } from '../lib/ordineDb'
import { spostaPerId } from '../lib/ordinePersone'
import MenuPuntini from '../components/MenuPuntini'
import RiordinaTurni from '../components/RiordinaTurni'
import { personeDellaScheda, senzaScheda } from '../lib/assegnazioni'
import { caricaAssegnazioni } from '../lib/assegnazioniDb'
import { caricaOspitiDiOggi, daDove } from '../lib/ospitiDb'
import { vistaTurni, PER_ATLETA } from '../lib/vista'
import { biometriaDisponibile, bloccoAttivo, invitoRifiutato, rifiutaInvito } from '../lib/biometria'
import { ScheletroSchede } from '../components/Scheletro'
import CardTurno from '../components/CardTurno'
import BottomNav from '../components/BottomNav'
import { nomeECognome, nomeCompleto } from '../lib/nomi'
import { chiManca, giornoCorto, GIORNI_ASSENZA } from '../lib/assenti'
import { caricaUltimi, personeAttive } from '../lib/assentiDb'
import StrisciaSenzaRete from '../components/StrisciaSenzaRete'
import { contaNovita, etichettaNovita } from '../lib/segnalazioni'
import { turnoDOrigine } from '../lib/ospitiDb'
import { turnoInCorso, prossimoTurno, orarioDi, statoScheda, siFaOggi } from '../lib/avvisiTurno'
import { pesiDiOggi } from '../lib/conteggioDb'
import { pulsanteGiallo } from '../lib/kit'
import { Icona } from '../components/Icone'
import TurnoInCorso from '../components/TurnoInCorso'
import ProssimoTurno from '../components/ProssimoTurno'
import NuovaDaFinita from '../components/NuovaDaFinita'

const GIORNI = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato']
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre']

/**
 * Schermata iniziale: i turni, e basta.
 *
 * Prima si apriva su tre card FASE 1 / 2 / 3 da scegliere prima di vedere i
 * turni. Quella scelta serviva a una cosa sola — sapere a che punto della
 * scheda si è — che ora l'app ricava da sola dalla data di inizio, e in modo
 * più preciso. Restava un tocco in più a ogni apertura, un concetto in più da
 * spiegare, un'impostazione in più e tre foto da Unsplash che offline non
 * arrivavano.
 *
 * Quello che le fasi dicevano, ora lo dice la card del turno: «settimana 4 di
 * 6». Sotto il turno compaiono anche gli ospiti di oggi, ciascuno con
 * la propria scheda.
 */
export default function Home({ navigate, goHome, session, coach }) {
  const [turni, setTurni] = useState([])
  const [schede, setSchede] = useState({})       // turnId → [scheda attive]
  const [atlete, setAtlete] = useState({})       // turnId → [{ id }], solo per contarle
  const [assegnazioni, setAssegnazioni] = useState({})  // schedaId → Set(atletaId)
  const [ospiti, setOspiti] = useState({})       // turnId → [{ scheda, persone }] di oggi
  // Chi non ha un peso segnato da tre settimane (vedi assenti.js).
  const [assenti, setAssenti] = useState([])
  const [tuttiAssenti, setTuttiAssenti] = useState(false)
  const [loading, setLoading] = useState(true)
  // Riordinare i turni: dai ⋮ in alto, «Riordina i turni». Le card diventano
  // compatte, con una maniglia per trascinarle, e finché si riordina non si
  // aprono — un tocco sbagliato non deve portare dentro un turno. Solo se il
  // database ha la colonna.
  const [ordineAttivo, setOrdineAttivo] = useState(false)
  const [riordina, setRiordina] = useState(false)
  // In fondo, l'invito alle segnalazioni, con le risposte arrivate (vedi segnalazioni.js).
  const [segnalazioni, setSegnalazioni] = useState(null) // null: sezione non ancora attiva
  // L'ordine che il database ha davvero, e l'ultimo chiesto dal coach: vedi muovi().
  const salvato = useRef([])
  const voluto = useRef(null)
  const salvando = useRef(false)
  // Preferenza del singolo coach, dalle impostazioni. Chi non l'ha mai toccata
  // trova la Home identica a com'era. È del PROFILO, non dell'account: con la
  // credenziale unica Sandro e Manu condividono l'accesso ma non il modo di
  // aprire i turni.
  const perAtleta = vistaTurni(coach) === PER_ATLETA

  // L'ora di adesso, rinfrescata ogni mezzo minuto (vedi sotto, inCorso).
  const [adesso, setAdesso] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setAdesso(new Date()), 30_000)
    return () => clearInterval(t)
  }, [])
  const giorno = GIORNI[adesso.getDay()]
  const data = `${adesso.getDate()} ${MESI[adesso.getMonth()].toUpperCase()}`
  // I pesi segnati oggi nel turno in corso: { idTurno: { fatti, totale } }.
  const [conteggi, setConteggi] = useState({})
  // Il foglio «NUOVA SCHEDA DA QUESTA» aperto: { scheda, persone }.
  const [nuovaScheda, setNuovaScheda] = useState(null)

  // Invito una tantum allo sblocco biometrico: senza, l'interruttore nelle
  // impostazioni non lo troverebbe nessuno.
  const [invitoBio, setInvitoBio] = useState(false)
  useEffect(() => {
    if (invitoRifiutato() || bloccoAttivo(session.user.id)) return
    biometriaDisponibile().then(setInvitoBio)
  }, [])

  // Il profilo arriva già scelto da App: cambiandolo questa schermata si
  // ricarica da capo con i turni dell'altro coach.
  useEffect(() => { loadData() }, [coach.id])
  useEffect(() => {
    let vivo = true
    capacita().then(async c => {
      if (!c.segnalazioni) return
      const quante = await contaNovita({ coachId: coach.id })
      if (vivo) setSegnalazioni(quante)
    })
    return () => { vivo = false }
  }, [coach.id])

  /**
   * Sposta un turno di `passo` posti (negativo = più su). Il nuovo ordine va
   * a schermo subito, e si salva dietro: aspettare il wifi della palestra a
   * ogni tocco sembrerebbe una lista che non risponde.
   *
   * Si può toccare ▲ cinque volte di fila: i salvataggi non si incrociano,
   * partono uno alla volta e ognuno porta il database dall'ultimo ordine
   * salvato all'ultimo ordine chiesto — i tocchi fatti nel frattempo si
   * salvano insieme. Se un salvataggio non passa (un avviso lo dice) si
   * rilegge l'ordine vero dal database, invece di mostrarne uno inventato.
   */
  function muovi(id, passo) {
    const dopo = spostaPerId(turni, id, passo)
    if (dopo === turni) return
    setTurni(dopo)
    voluto.current = dopo
    if (!salvando.current) salvaInOrdine()
  }

  async function salvaInOrdine() {
    salvando.current = true
    while (voluto.current && voluto.current !== salvato.current) {
      const obiettivo = voluto.current
      if (!(await salvaOrdineTurni(salvato.current, obiettivo))) {
        voluto.current = null
        await ricaricaTurni()
        break
      }
      salvato.current = obiettivo
    }
    salvando.current = false
  }

  async function leggiTurni() {
    // Il filtro per coach qui è diventato l'UNICA cosa che tiene separati i
    // due coach: dalla credenziale unica in poi il database lascia passare
    // tutto a chi è entrato, perché è quello che i coach hanno chiesto.
    // Prima erano due barriere, ora è una sola — e sta qui.
    // L'ordine è quello scelto in «Riordina i turni»; finché non c'è, per orario.
    const { data } = await run(
      await conOrdineDeiTurni(supabase.from('turns').select('*').eq('coach_id', coach.id)),
      'Impossibile caricare i turni.'
    )
    if (data) salvato.current = data
    return data
  }

  async function ricaricaTurni() {
    const t = await leggiTurni()
    if (t) setTurni(t)
  }

  async function loadData() {
    setLoading(true)
    const t = await leggiTurni()
    setTurni(t || [])
    setOrdineAttivo((await capacita()).ordineTurni)

    if (t?.length) {
      const ids = t.map(x => x.id)
      // Due query in tutto, non due per turno.
      const [{ data: cicli }, { data: clienti }] = await Promise.all([
        run(supabase.from('cycles').select('*').in('turn_id', ids)
          .eq('is_active', true).order('created_at', { ascending: false }),
          'Impossibile caricare le schede attive.'),
        // Serve solo a contarle sulla card: la settimana non è più una loro
        // proprietà, viene dalla data d'inizio della scheda.
        run(supabase.from('clients').select('id, turn_id').in('turn_id', ids)
          .eq('is_active', true),
          'Impossibile caricare gli atleti.'),
      ])

      const perTurnoSchede = {}, perTurnoAtlete = {}
      ids.forEach(id => { perTurnoSchede[id] = []; perTurnoAtlete[id] = [] })
      ;(cicli || []).forEach(x => perTurnoSchede[x.turn_id]?.push(x))
      ;(clienti || []).forEach(x => perTurnoAtlete[x.turn_id]?.push(x))
      setSchede(perTurnoSchede)
      setAtlete(perTurnoAtlete)

      // Solo se il database le conosce: prima della migrazione Home resta
      // identica, senza richieste che finirebbero in errore.
      const caps = await capacita()
      const [assegnate, diOggi] = await Promise.all([
        caps.assegnazioni ? caricaAssegnazioni((cicli || []).map(c => c.id)) : {},
        caps.silver ? caricaOspitiDiOggi(ids) : {},
      ])
      setAssegnazioni(assegnate)
      setOspiti(diOggi)
      // Dopo il resto: la Home si vede subito, il riquadro arriva un attimo dopo.
      if (caps.ultimiAllenamenti) {
        const [ultimi, persone] = await Promise.all([caricaUltimi(), personeAttive(ids)])
        setAssenti(ultimi ? chiManca(persone, ultimi) : [])
      }
    }
    setLoading(false)
  }

  // Quale turno è adesso e quale viene dopo: si ricontrolla ogni mezzo
  // minuto, così la card del turno in corso passa al successivo da sola e il
  // conto alla rovescia scende senza toccare niente.
  // Solo i turni di oggi: il «17:00 PARI» il lunedì non è in corso, anche
  // se sono le 17 (vedi giorniDelTurno). Nell'elenco sotto ci sono tutti.
  const inCorso = riordina ? [] : turni.filter(t => siFaOggi(t, adesso) && turnoInCorso(orarioDi(t), adesso))
  const prossimo = riordina ? null : prossimoTurno(turni.filter(t => !inCorso.includes(t)), adesso)
  const inElenco = turni.filter(t => !inCorso.includes(t) && t !== prossimo?.turno)
  const chiaveInCorso = inCorso.map(t => t.id).join(',')

  // L'anello dei pesi segnati oggi, per il turno in corso: tutte le sue
  // schede insieme. Arriva dopo il resto, come il riquadro di chi manca.
  useEffect(() => {
    if (loading || !chiaveInCorso) return
    let vivo = true
    ;(async () => {
      const risultati = {}
      for (const id of chiaveInCorso.split(',')) {
        const attive = schede[id] || []
        if (!attive.length) continue
        const parti = await Promise.all(attive.map(s => pesiDiOggi(s, personeDellaScheda(s, atlete[id] || [], assegnazioni))))
        risultati[id] = parti.some(x => x === null) ? null
          : parti.reduce((a, x) => ({ fatti: a.fatti + x.fatti, totale: a.totale + x.totale }), { fatti: 0, totale: 0 })
      }
      if (vivo) setConteggi(risultati)
    })()
    return () => { vivo = false }
  }, [loading, chiaveInCorso, schede, atlete, assegnazioni])

  /** Cosa serve per disegnare un turno, comunque lo si mostri. */
  function datiTurno(turno) {
    const attive = schede[turno.id] || []
    const gruppo = atlete[turno.id] || []
    return {
      attive, gruppo,
      fuori: senzaScheda(gruppo, attive, assegnazioni).length,
      // Un ospite senza scheda attiva non ha niente da aprire: resta
      // visibile dentro il turno, fra gli ospiti di oggi, ma non qui.
      ospitiQui: (ospiti[turno.id] || []).filter(g => g.scheda),
      persone: s => (s ? personeDellaScheda(s, gruppo, assegnazioni) : gruppo),
    }
  }

  // Vista per atleta: si apre l'elenco delle persone del turno; altrimenti
  // la scheda toccata.
  const apriTurno = (turno, scheda) => perAtleta
    ? navigate('turn-atleti', { turn: turno })
    : navigate('turn', { turn: turno, cycle: scheda || null })
  const apriOspiti = (turno, g) => navigate('turn', {
    turn: turno, cycle: g.scheda,
    soloAtleti: g.persone.map(p => p.id),
    sottotitolo: `Ospite · ${g.scheda.name}`,
  })
  const nuovaDa = (scheda, persone) => setNuovaScheda({ scheda, persone })

  return (
    <div style={pagina}>
      <StrisciaSenzaRete />
      <div style={scorrimento} data-scorre>

        <div style={testata}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
            <img src="/logo_OAD.png" alt="OAD" style={{ height: '30px', mixBlendMode: 'screen', marginBottom: '10px', display: 'block' }} />
            {/* I ⋮ in alto, come nelle schede: le azioni sulla Home stanno lì
                dentro, invece di pulsanti sempre in vista. */}
            {!loading && ordineAttivo && turni.length > 1 && !riordina && (
              <MenuPuntini etichetta="Altre azioni sui turni" voci={[
                { icona: 'ordine', testo: 'Riordina i turni', azione: () => setRiordina(true) },
              ]} />
            )}
          </div>
          <div style={{ color: 'var(--testo-debole)', fontSize: '14px', fontWeight: '700', letterSpacing: '2px', fontFamily: 'Barlow Condensed, sans-serif', marginBottom: '2px' }}>
            {giorno.toUpperCase()} · {data}
          </div>
          {/* Niente scheletro di caricamento: il profilo è già scelto prima di
              arrivare qui, e il nome di chi si è è la cosa che deve comparire
              per prima. Con una credenziale per due coach, sapere con quale
              dei due si sta lavorando viene prima dei turni. */}
          <div style={{ fontFamily: 'Barlow Condensed, sans-serif', fontSize: '34px', fontWeight: '900', letterSpacing: '1px', lineHeight: 1.05, color: '#fff' }}>
            COACH <span style={{ color: 'var(--accento)' }}>{coach?.name?.toUpperCase()}</span>
          </div>
        </div>

        {invitoBio && !loading && <InvitoImpronta onAttiva={() => navigate('settings')} onNo={() => { rifiutaInvito(); setInvitoBio(false) }} />}

        {/* In riordino il titolo dice cosa si sta facendo, e a destra c'è
            «Fine» — una parola, non un pulsante pieno. */}
        {riordina && (
          <>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '10px', marginBottom: '4px' }}>
              <div style={{ ...etichetta, marginBottom: 0, color: 'var(--accento)' }}>RIORDINA I TURNI</div>
              <button type="button" onClick={() => setRiordina(false)} style={{
                background: 'none', border: 'none', padding: '6px 0 6px 12px', color: 'var(--accento)',
                fontFamily: 'Barlow Condensed, sans-serif', fontSize: '16px', fontWeight: '800', letterSpacing: '1px', cursor: 'pointer',
              }}>Fine</button>
            </div>
            <div style={{ color: 'var(--testo-debole)', fontSize: '13px', lineHeight: 1.45, marginBottom: '12px' }}>
              Tocca ▲ ▼ per spostare di un posto, oppure tieni premuto ≡ e trascina. L&apos;ordine si salva da solo e vale anche in TURNI e SCHEDE.
            </div>
          </>
        )}

        {loading && <ScheletroSchede righe={3} />}

        {!loading && turni.length === 0 && (
          <div style={vuoto}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '10px', color: 'var(--testo-debole)' }}><Icona nome="orologio" size={32} /></div>
            <div style={{ fontFamily: 'Barlow Condensed, sans-serif', fontSize: '19px', fontWeight: '700', color: 'var(--testo-forte)', letterSpacing: '0.5px', marginBottom: '6px' }}>
              Non hai ancora nessun turno
            </div>
            <div style={{ color: 'var(--testo-debole)', fontSize: '14px', lineHeight: 1.5, marginBottom: '18px' }}>
              Un turno è una fascia oraria con le persone che ci vengono — per esempio «09:00 — Femminile».
              Si comincia da lì.
            </div>
            <button onClick={() => navigate('turns')} style={pulsanteVuoto}>+ CREA IL PRIMO TURNO</button>
          </div>
        )}

        {!loading && riordina && (
          <RiordinaTurni turni={turni} schede={schede} onSposta={muovi} />
        )}

        {/* Il turno di adesso, grande, in cima (vedi TurnoInCorso.jsx). */}
        {!loading && inCorso.map(turno => {
          const { attive, gruppo, fuori, ospitiQui, persone } = datiTurno(turno)
          const scheda = attive[0] || null
          const quante = perAtleta ? gruppo.length : persone(scheda).length
          return (
            <div key={turno.id} className="fadeUp">
              <TurnoInCorso
                turno={turno} scheda={scheda} persone={quante} adesso={adesso}
                conteggio={conteggi[turno.id]}
                altre={perAtleta ? [] : attive.slice(1)}
                ospiti={perAtleta ? [] : ospitiQui.map(g => ({ ...g, chiave: g.scheda.id, nomi: g.persone.map(nomeECognome) }))}
                senzaScheda={fuori}
                onApri={() => apriTurno(turno, scheda)}
                onApriAltra={s => navigate('turn', { turn: turno, cycle: s })}
                onApriOspiti={g => apriOspiti(turno, g)}
                onNuova={scheda && (!perAtleta || attive.length === 1) ? () => nuovaDa(scheda, quante) : null}
              />
            </div>
          )
        })}

        {/* Il prossimo, con quanto manca (vedi ProssimoTurno.jsx). */}
        {!loading && prossimo && (() => {
          const { attive, ospitiQui } = datiTurno(prossimo.turno)
          return (
            <div className="fadeUp-1">
              <ProssimoTurno turno={prossimo.turno} scheda={attive[0] || null} minuti={prossimo.minuti}
                extra={perAtleta ? 0 : attive.length - 1 + ospitiQui.length}
                onApri={() => apriTurno(prossimo.turno, attive[0])} />
            </div>
          )
        })()}

        {!loading && !riordina && inElenco.length > 0 && (
          <div style={{ ...etichetta, marginTop: inCorso.length || prossimo ? '10px' : 0 }}>
            {inCorso.length || prossimo ? 'GLI ALTRI TURNI' : 'I TUOI TURNI'}
          </div>
        )}

        {!loading && !riordina && inElenco.map((turno, i) => {
          const { attive, gruppo, fuori, ospitiQui, persone } = datiTurno(turno)
          // Vista per atleta: una card sola per turno, e dentro l'elenco delle
          // persone. Niente card «↳ ANCHE» né «↳ OSPITE»: schede e ospiti
          // stanno tutti in quell'elenco.
          if (perAtleta) return (
            <div key={turno.id} className={`fadeUp-${Math.min(i + 1, 3)}`}>
              <CardTurno
                turno={turno}
                scheda={attive[0] || null}
                altreSchede={attive.slice(1).map(s => s.name)}
                atlete={gruppo}
                senzaScheda={fuori}
                onApri={() => apriTurno(turno, attive[0])}
              />
              {attive.length === 1 && statoScheda(attive[0]) === 'finita' && (
                <PulsanteNuova onClick={() => nuovaDa(attive[0], gruppo.length)} />
              )}
            </div>
          )

          return (
            <div key={turno.id} className={`fadeUp-${Math.min(i + 1, 3)}`}>
              {(attive.length ? attive : [null]).map((scheda, k) => (
                <Fragment key={k}>
                  <CardTurno
                    turno={turno}
                    scheda={scheda}
                    atlete={persone(scheda)}
                    mostraOrario={k === 0}
                    // Sulle schede successive il conteggio sarebbe una ripetizione
                    // — a meno che la scheda sia per poche persone: allora è
                    // proprio l'informazione che distingue le due card.
                    mostraConteggio={k === 0 || assegnazioni[scheda?.id]?.size > 0}
                    senzaScheda={k === 0 ? fuori : 0}
                    onApri={() => navigate('turn', { turn: turno, cycle: scheda })}
                  />
                  {scheda && statoScheda(scheda) === 'finita' && (
                    <PulsanteNuova onClick={() => nuovaDa(scheda, persone(scheda).length)} />
                  )}
                </Fragment>
              ))}
              {ospitiQui.map(g => (
                <CardTurno
                  key={`ospiti-${g.scheda.id}`}
                  turno={turno}
                  scheda={g.scheda}
                  ospiti={g.persone.map(p => `${nomeECognome(p)}`)}
                  provenienza={daDove(g.persone[0])}
                  mostraOrario={false}
                  mostraConteggio={false}
                  onApri={() => apriOspiti(turno, g)}
                />
              ))}
            </div>
          )
        })}

        {!loading && !riordina && assenti.length > 0 && (
          <div style={{ marginTop: '20px' }}>
            <div style={etichetta}>NON SI VEDONO DA {GIORNI_ASSENZA / 7} SETTIMANE · {assenti.length}</div>
            <div style={riquadroAssenti}>
              {(tuttiAssenti ? assenti : assenti.slice(0, 5)).map(p => (
                <button key={p.id} type="button" onClick={() => navigate('athlete-profile', { client: p })} style={rigaAssente}>
                  <span style={{ flex: 1, minWidth: 0, fontFamily: 'Barlow Condensed, sans-serif', fontSize: '18px', fontWeight: '700', color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {nomeCompleto(p)}
                  </span>
                  <span style={{ color: 'var(--testo-medio)', fontSize: '13px', whiteSpace: 'nowrap', textAlign: 'right' }}>
                    {turnoDOrigine(p)}{turnoDOrigine(p) ? ' · ' : ''}ultima volta {giornoCorto(p.ultimo)}
                  </span>
                </button>
              ))}
              {assenti.length > 5 && (
                <button type="button" onClick={() => setTuttiAssenti(v => !v)} style={{ ...rigaAssente, justifyContent: 'center', color: 'var(--accento)', fontFamily: 'Barlow Condensed, sans-serif', fontWeight: '700', letterSpacing: '1px', fontSize: '14px' }}>
                  {tuttiAssenti ? 'MOSTRA MENO' : `MOSTRA TUTTI (${assenti.length})`}
                </button>
              )}
            </div>
            <div style={{ color: 'var(--testo-fioco)', fontSize: '13px', marginTop: '6px', lineHeight: 1.4 }}>
              Nessun peso segnato da tre settimane. Un messaggio adesso può fare la differenza.
            </div>
          </div>
        )}

        {/* Le segnalazioni: piccolo, in fondo, per chi ha qualcosa da dire.
            Si accende quando una delle sue ha una risposta o un passo avanti. */}
        {segnalazioni !== null && !riordina && !loading && (
          <button type="button" onClick={() => navigate('segnalazioni')} style={{
            ...comePulsante, display: 'flex', alignItems: 'center', gap: '12px', width: '100%', textAlign: 'left', boxSizing: 'border-box',
            marginTop: '22px', padding: '10px 14px', minHeight: '60px', borderRadius: 'var(--r-pulsante)', cursor: 'pointer',
            background: segnalazioni ? 'var(--acc-fondo)' : 'var(--sup)',
            border: `1px solid ${segnalazioni ? 'var(--acc-bordo-forte)' : 'var(--sup-alta)'}`,
          }}>
            <span aria-hidden="true" style={tondoIcona}><Icona nome="segnalazioni" size={22} /></span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: 'block', color: '#fff', fontFamily: 'Barlow Condensed, sans-serif', fontSize: '18px', fontWeight: '700' }}>
                {segnalazioni ? `SEGNALAZIONI · ${etichettaNovita(segnalazioni).toUpperCase()}` : 'Qualcosa non va, o hai un\'idea?'}
              </span>
              <span style={{ display: 'block', color: 'var(--testo-medio)', fontSize: '13px', marginTop: '1px' }}>
                {segnalazioni ? 'Tocca per leggere' : 'Scrivilo qui, invece che su WhatsApp'}
              </span>
            </span>
            <Icona nome="avanti" size={20} style={{ color: segnalazioni ? 'var(--accento)' : 'var(--testo-fioco)' }} />
          </button>
        )}

        <div style={{ height: '14px' }} />
      </div>
      <BottomNav active="home" navigate={navigate} goHome={goHome} />

      {nuovaScheda && (
        <NuovaDaFinita scheda={nuovaScheda.scheda} persone={nuovaScheda.persone}
          onChiudi={() => setNuovaScheda(null)}
          onFatta={(nuova, { modifica }) => {
            setNuovaScheda(null)
            if (modifica) navigate('cycle-form', { turnId: nuova.turn_id, cycleId: nuova.id })
            else loadData()
          }} />
      )}
    </div>
  )
}

/** Sotto la card di una scheda finita: la nuova parte da lì (vedi NuovaDaFinita.jsx). */
function PulsanteNuova({ onClick }) {
  return (
    <button type="button" onClick={onClick} style={{ ...pulsanteGiallo, minHeight: '48px', fontSize: '17px', margin: '-2px 0 10px' }}>
      <Icona nome="copia" size={19} /> NUOVA SCHEDA DA QUESTA
    </button>
  )
}

function InvitoImpronta({ onAttiva, onNo }) {
  return (
    <div style={{
      background: 'var(--acc-velo)', border: '1px solid var(--acc-bordo-tenue)',
      borderRadius: '6px', padding: '14px 15px', marginBottom: '18px',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
        <Icona nome="impronta" size={22} style={{ color: 'var(--accento)' }} />
        <div style={{ color: 'var(--accento)', fontSize: '13px', fontFamily: 'Barlow Condensed, sans-serif', fontWeight: '700', letterSpacing: '1.5px' }}>
          PROTEGGI L'APP CON L'IMPRONTA
        </div>
      </div>
      <div style={{ color: 'var(--testo-medio)', fontSize: '13px', lineHeight: 1.45, marginBottom: '12px' }}>
        Adesso chiunque prenda in mano questo dispositivo sbloccato vede e modifica
        i dati di tutte le persone.
      </div>
      <div style={{ display: 'flex', gap: '8px' }}>
        <button onClick={onAttiva} style={{
          flex: 1, background: 'var(--accento)', border: 'none', borderRadius: '4px', padding: '11px',
          color: '#fff', fontFamily: 'Barlow Condensed, sans-serif', fontSize: '13px', fontWeight: '700', letterSpacing: '1px', cursor: 'pointer',
        }}>ATTIVA</button>
        <button onClick={onNo} style={{
          flex: 1, background: 'transparent', border: '1px solid var(--bordo)', borderRadius: '4px', padding: '11px',
          color: 'var(--testo-debole)', fontFamily: 'Barlow Condensed, sans-serif', fontSize: '13px', fontWeight: '700', letterSpacing: '1px', cursor: 'pointer',
        }}>NON ORA</button>
      </div>
    </div>
  )
}

const pagina = { maxWidth: 'var(--colonna)', marginInline: 'auto', width: '100%', display: 'flex', flexDirection: 'column', height: 'var(--schermo)', background: 'var(--fondo)', overflow: 'hidden' }
const scorrimento = { flex: 1, overflowY: 'auto', padding: '18px 16px', WebkitOverflowScrolling: 'touch' }
const testata = { paddingBottom: '16px', marginBottom: '6px' }
const etichetta = { color: 'var(--testo-debole)', fontSize: '14px', letterSpacing: '2px', fontFamily: 'Barlow Condensed, sans-serif', fontWeight: '800', marginBottom: '10px' }
const tondoIcona = {
  width: '40px', height: '40px', borderRadius: '12px', background: 'var(--sup-alta)', color: 'var(--accento)',
  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
}
const vuoto = {
  border: '1px dashed var(--bordo)', borderRadius: '8px',
  padding: '30px 22px', textAlign: 'center',
}
const pulsanteVuoto = {
  background: 'var(--accento)', border: 'none', borderRadius: '5px', padding: '13px 20px',
  color: '#fff', fontFamily: 'Barlow Condensed, sans-serif', fontSize: '14px',
  fontWeight: '800', letterSpacing: '1.5px', cursor: 'pointer',
}

// Il riquadro di chi non si vede: righe grandi, si toccano per aprire il profilo.
const riquadroAssenti = {
  background: 'var(--sup)', border: '1px solid var(--sup-alta)', borderRadius: '8px', overflow: 'hidden',
}
const rigaAssente = {
  display: 'flex', alignItems: 'center', gap: '10px', width: '100%', minHeight: '52px',
  padding: '8px 14px', background: 'transparent', border: 'none', borderTop: '1px solid var(--sup-alta)',
  textAlign: 'left', cursor: 'pointer', color: '#fff',
}
