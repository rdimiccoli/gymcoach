import { useState, useEffect, useRef, lazy, Suspense } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { conPassaggio } from './lib/passaggio'
import Sondaggio from './components/Sondaggio'
import { domandaPer, rispondi } from './lib/sondaggioDb'
import Login from './pages/Login'
import Home from './pages/Home'
import TurnDetail from './pages/TurnDetail'
import TurnAtleti from './pages/TurnAtleti'
import CyclesList from './pages/CyclesList'
import CycleForm from './pages/CycleForm'
import CycleShare from './pages/CycleShare'
import Settings from './pages/Settings'
import Turns from './pages/Turns'
import ChangePassword from './pages/ChangePassword'
import AthleteProfile from './pages/AthleteProfile'
import Pulizia from './pages/Pulizia'
import Athletes from './pages/Athletes'
import PrimoAccesso, { introDaMostrare } from './components/PrimoAccesso'
import NovitaApp from './components/NovitaApp'
import { novitaDaMostrare, ultimeNovita, leggiUltimaVista, leggiSospese, segnaNovitaViste } from './lib/novita'
import { capacita } from './lib/capacita'
import ScegliCoach, { ConfermaCambio } from './components/ScegliCoach'
import Notifier from './components/Notifier'
import IndicatoreCoda from './components/IndicatoreCoda'
import { run, notifyOk } from './lib/notify'
import { coachScelto, scegliCoach, decidiCoach } from './lib/coachAttivo'
// Caricati solo quando servono davvero: il blocco biometrico riguarda chi
// l'ha attivato, e finiva nel pacchetto di tutti.
const BloccoBiometrico = lazy(() => import('./components/BloccoBiometrico'))
import { bloccoAttivo, disattivaBlocco, MINUTI_RIBLOCCO } from './lib/biometria'
import { avviaSincronizzazioneAutomatica } from './lib/coda'
import { impostaContesto } from './lib/registroErrori'
import { accessoSalvato, dimenticaCopie, pulisciCopie } from './lib/copiaDati'
import { copiaDellaSettimana } from './lib/copie'
import Cruscotto from './pages/Cruscotto'
import Segnalazioni from './pages/Segnalazioni'
import RispondiSegnalazione from './pages/RispondiSegnalazione'
import { parametriRisposta } from './lib/segnalazioni'
import { supabase } from './supabaseClient'
import { Icona } from './components/Icone'

// Da app installata non c'è nessuna pagina precedente a cui tornare: la
// cronologia ha solo la voce di caricamento più la nostra sentinella.
const puoUscire = () =>
  !window.matchMedia('(display-mode: standalone)').matches &&
  !window.navigator.standalone &&
  window.history.length > 2

// Ripristino della posizione dopo un ricaricamento.
//
// Non è routing con URL veri: quello richiederebbe di far ricaricare a ogni
// pagina i propri dati partendo dai soli id presenti nell'indirizzo, cioè una
// ristrutturazione di quattro pagine. Qui salviamo lo stack di navigazione, che
// risolve il sintomo che si sente davvero — ricarico e mi ritrovo in home — con
// una frazione del rischio. Restano fuori solo segnalibri e link diretti, che su
// una PWA riservata alle coach non servono a nessuno.
//
// sessionStorage e non localStorage: la posizione deve sopravvivere a un
// ricaricamento, non a una riapertura dell'app il giorno dopo.
const CHIAVE_NAVIGAZIONE = 'gymcoach.navigazione'
const HOME = [{ page: 'home', params: {} }]

function leggiNavigazione() {
  try {
    const grezzo = sessionStorage.getItem(CHIAVE_NAVIGAZIONE)
    if (!grezzo) return null
    const dati = JSON.parse(grezzo)
    // Se il formato salvato non è quello atteso (versione vecchia, dato
    // corrotto) si riparte da capo invece di far esplodere l'app all'avvio.
    if (!Array.isArray(dati) || !dati.length) return null
    if (!dati.every(v => v && typeof v.page === 'string' && typeof v.params === 'object')) return null
    return dati
  } catch { return null }
}

function scriviNavigazione(stack) {
  try { sessionStorage.setItem(CHIAVE_NAVIGAZIONE, JSON.stringify(stack)) } catch { /* modalità privata */ }
}

function dimenticaNavigazione() {
  try { sessionStorage.removeItem(CHIAVE_NAVIGAZIONE) } catch { /* niente da fare */ }
}

// Il pulsante RISPONDI dell'email di una segnalazione apre l'app con
// «?rispondi=…&chiave=…» (vedi RispondiSegnalazione.jsx).
const DA_RISPONDERE = parametriRisposta(window.location.search)

const INITIAL_IS_RECOVERY = window.location.hash.includes('type=recovery')
if (INITIAL_IS_RECOVERY) {
  window.history.replaceState(null, '', window.location.pathname)
}

export default function App() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [isRecovery, setIsRecovery] = useState(INITIAL_IS_RECOVERY)
  const [stack, setStack] = useState(() => leggiNavigazione() || HOME)
  const [daRispondere, setDaRispondere] = useState(DA_RISPONDERE)
  const [showExitModal, setShowExitModal] = useState(false)
  const [sbloccato, setSbloccato] = useState(false)
  const [intro, setIntro] = useState(introDaMostrare)
  const [novita, setNovita] = useState(null) // { schede, aggiornata }
  // Vero solo mentre il tutorial è davvero sullo schermo: lo accende e lo
  // spegne NovitaApp stessa. Prima bastava che le novità fossero pronte, e un
  // «indietro» premuto sul lucchetto o sulla scelta del coach le segnava come
  // viste prima ancora di mostrarle.
  const novitaAperta = useRef(false)
  // Cosa sapeva fare il database quando si sono calcolate le novità: serve a
  // ricordare quelle saltate (vedi segnaNovitaViste).
  const capacitaNovita = useRef(null)
  // I profili coach. `null` vuol dire «non ancora chiesti al database», che è
  // diverso da «non ce n'è nessuno»: il primo è un'attesa, il secondo un
  // problema da dire a schermo.
  const [coaches, setCoaches] = useState(null)
  const [coachId, setCoachId] = useState(null)
  const [cambioAperto, setCambioAperto] = useState(false)
  const [daConfermare, setDaConfermare] = useState(null)
  const stackRef = useRef(stack)
  const nascostaDa = useRef(null)

  // PWA update — safe destructuring with fallback
  const {
    needRefresh: [needRefresh = false] = [],
    updateServiceWorker = () => {},
  } = useRegisterSW({
    onRegistered() { console.log('SW ok') },
    onRegisterError() {},
  }) || {}

  useEffect(() => {
    stackRef.current = stack
    scriviNavigazione(stack)
  }, [stack])

  // Il registro degli errori scrive in che schermata si era e chi era il
  // coach (vedi registroErrori.js): glielo si dice a ogni cambio.
  const paginaAttuale = stack[stack.length - 1]?.page
  const nomeCoach = coaches?.find(c => c.id === coachId)?.name || null
  useEffect(() => { impostaContesto({ pagina: paginaAttuale, coach: nomeCoach }) }, [paginaAttuale, nomeCoach])

  useEffect(() => {
    // Senza rete il rinnovo dell'accesso non riesce e la libreria risponde
    // «nessun accesso», ma lo tiene salvato sul telefono: non è un'uscita, e
    // vale quello salvato (vedi accessoSalvato in copiaDati.js). Prima, aprire
    // l'app senza rete dopo un'ora mostrava la schermata della password.
    const diRiserva = () => accessoSalvato(supabase.auth.storageKey)
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session || diRiserva())
      setLoading(false)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nuova) => {
      if (event === 'PASSWORD_RECOVERY') {
        setIsRecovery(true)
        window.history.replaceState(null, '', window.location.pathname)
      }
      const session = nuova || (event === 'SIGNED_OUT' ? null : diRiserva())
      setSession(session)
      if (!session) {
        // Uscendo dall'account sul telefono non restano copie dei dati.
        dimenticaCopie()
        // La posizione salvata va dimenticata all'uscita, altrimenti chi entra
        // dopo si ritroverebbe dentro la schermata dell'account precedente.
        dimenticaNavigazione()
        setStack(HOME)
        setIsRecovery(false)
        setSbloccato(false) // al prossimo accesso il lucchetto torna attivo
        setCoaches(null)    // i profili si richiedono a chi rientra
        setCoachId(null)
      }
    })
    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (INITIAL_IS_RECOVERY) return
    window.history.pushState({ gymcoach: true }, '')
    const handlePopState = () => {
      // A tutorial delle novità aperto, il tasto indietro del telefono lo
      // chiude: altrimenti cambierebbe pagina lì sotto, senza che si veda.
      if (novitaAperta.current) {
        window.history.pushState({ gymcoach: true }, '')
        segnaNovitaViste(undefined, capacitaNovita.current)
        setNovita(null)
        return
      }
      const current = stackRef.current
      if (current.length > 1) {
        conPassaggio('indietro', () => setStack(prev => prev.slice(0, -1)))
        window.history.pushState({ gymcoach: true }, '')
      } else {
        window.history.pushState({ gymcoach: true }, '')
        setShowExitModal(true)
      }
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  // Riblocco automatico: se l'app resta in secondo piano più di qualche minuto,
  // alla riapertura richiede di nuovo l'impronta. Senza questo il lucchetto
  // varrebbe solo al primo avvio e poi mai più.
  useEffect(() => {
    const onVisibilita = () => {
      if (document.visibilityState === 'hidden') {
        nascostaDa.current = Date.now()
        return
      }
      if (nascostaDa.current && Date.now() - nascostaDa.current > MINUTI_RIBLOCCO * 60_000) {
        setSbloccato(false)
      }
      nascostaDa.current = null
    }
    document.addEventListener('visibilitychange', onVisibilita)
    return () => document.removeEventListener('visibilitychange', onVisibilita)
  }, [])

  // I carichi rimasti in coda partono da soli: al ritorno della rete, alla
  // riapertura dell'app e comunque ogni minuto.
  useEffect(() => avviaSincronizzazioneAutomatica(!!session?.user?.id), [session?.user?.id])

  // Le copie dei dati più vecchie di due settimane si buttano, con calma
  // dopo l'avvio (vedi copiaDati.js).
  useEffect(() => {
    const t = setTimeout(() => { pulisciCopie().catch(() => {}) }, 8000)
    return () => clearTimeout(t)
  }, [])

  // La copia di sicurezza della settimana (vedi copie.js): la fa da solo il
  // primo telefono che apre l'app dopo sette giorni dall'ultima. Aspetta un
  // po' dopo l'avvio, per non rubare la rete a chi apre subito un turno.
  useEffect(() => {
    if (!session?.user?.id || !nomeCoach) return
    const t = setTimeout(() => { copiaDellaSettimana({ coach: nomeCoach }) }, 45_000)
    return () => clearTimeout(t)
  }, [session?.user?.id, nomeCoach])

  // ── I profili coach ───────────────────────────────────────────────────────
  // Da ottobre 2026 l'account non dice più per chi si lavora: la credenziale è
  // una sola e i profili sono due. Si chiedono al database una volta per
  // accesso, e si guarda cosa si ricorda questo telefono.
  //
  // Entrando ancora con una delle vecchie credenziali il database continua a
  // far vedere un profilo solo, `decidiCoach` lo prende senza chiedere niente,
  // e l'app si comporta esattamente come prima. È questo che permette di
  // pubblicare l'app prima o dopo la migrazione, senza un istante in cui è
  // rotta.
  // Rileggere i profili serve anche dopo che un coach ne ha aggiunto uno
  // dalle impostazioni: lo passiamo giù alle pagine come `ricaricaProfili`.
  async function caricaProfili(account) {
    const { data } = await run(
      supabase.from('coaches').select('*').order('name'),
      'Impossibile caricare i profili coach.'
    )
    const elenco = data || []
    setCoaches(elenco)
    // La scelta già fatta non si tocca: aggiungere un collega non deve
    // spostare di profilo chi sta lavorando.
    setCoachId(prec => prec && elenco.some(c => c.id === prec)
      ? prec
      : decidiCoach(elenco, coachScelto(account)).coach?.id || null)
    return elenco
  }

  useEffect(() => {
    const account = session?.user?.id
    if (!account) return
    let vivo = true
    ;(async () => { const e = await caricaProfili(account); if (!vivo) return e })()
    return () => { vivo = false }
  }, [session?.user?.id])

  // ── Le novità dopo un aggiornamento ───────────────────────────────────────
  // Su un telefono che entra per la prima volta c'è la presentazione: le
  // novità di oggi si segnano come viste, per chi parte oggi non sono novità.
  // Altrimenti, appena c'è l'accesso, si guarda se ce ne sono di non viste.
  // Compaiono solo sopra le pagine, cioè dopo lucchetto, scelta del coach e
  // presentazione: lo stato si prepara qui, ma si mostra più sotto.
  useEffect(() => {
    if (introDaMostrare()) { segnaNovitaViste(); return }
    if (!session?.user?.id) return
    let vivo = true
    capacita().then(c => {
      capacitaNovita.current = c
      const schede = novitaDaMostrare({ ultimaVista: leggiUltimaVista(), capacita: c, sospese: leggiSospese() })
      if (vivo && schede.length) setNovita({ schede, aggiornata: true })
    })
    return () => { vivo = false }
  }, [session?.user?.id])

  function chiudiNovita() {
    segnaNovitaViste(undefined, capacitaNovita.current)
    setNovita(null)
  }

  // ── La domanda di Ruggiero ai coach (vedi sondaggio.js) ──────────────────
  // «TI PIACCIONO LE NUOVE MODIFICHE?»: la accende lui dal database. Si
  // guarda ogni volta che si torna in Home, così non compare mai in mezzo a
  // una seduta, e mai sopra il tutorial delle novità (vedi sotto).
  // { id, domanda, segnala }: `segnala` dice se c'è SEGNALA (servono le segnalazioni).
  const [domanda, setDomanda] = useState(null)
  useEffect(() => {
    if (!session?.user?.id || !coachId || paginaAttuale !== 'home') return
    let vivo = true
    capacita().then(async c => {
      if (!c.sondaggi) return
      const d = await domandaPer({ id: coachId })
      if (vivo) setDomanda(d ? { ...d, segnala: c.segnalazioni } : null)
    })
    return () => { vivo = false }
  }, [session?.user?.id, coachId, paginaAttuale])

  // Ogni cambio di pagina passa da conPassaggio: avanti entra da destra,
  // indietro da sinistra, il menu in basso dissolve (vedi passaggio.js).
  const navigate = (page, params = {}, verso = 'avanti') => conPassaggio(verso, () => setStack(prev => [...prev, { page, params }]))
  const goBack = () => conPassaggio('indietro', () => setStack(prev => prev.length > 1 ? prev.slice(0, -1) : prev))
  const goHome = () => conPassaggio('indietro', () => setStack(HOME))

  // Dall'email: la pagina RISPONDI, anche senza essere entrati nell'app.
  if (daRispondere) {
    return (
      <>
        <RispondiSegnalazione parametri={daRispondere} onFine={() => {
          window.history.replaceState(null, '', window.location.pathname)
          setDaRispondere(null)
        }} />
        <Notifier />
      </>
    )
  }

  if (loading) return <Splash />

  if (isRecovery && session) {
    return <><ChangePassword onDone={() => setIsRecovery(false)} /><Notifier /></>
  }

  if (!session) return <><Login /><Notifier /></>

  // Lucchetto biometrico. Sta dopo il controllo del recupero password: chi
  // arriva dal link via email non deve trovarsi sbarrato da un sensore che
  // magari ha registrato su un altro dispositivo.
  if (!sbloccato && bloccoAttivo(session.user.id)) {
    return (
      <>
        <Suspense fallback={<div style={{ position: 'fixed', inset: 0, background: 'var(--fondo)', maxWidth: 'var(--colonna)', marginInline: 'auto' }} />}>
        <BloccoBiometrico
          nomeCoach={session.user.email}
          onSbloccato={() => setSbloccato(true)}
          onEsci={() => {
            // Uscire toglie anche il lucchetto da questo dispositivo, altrimenti
            // chi ha un sensore che non lo riconosce più resta in un ciclo chiuso:
            // esce, rientra con la password e ritrova il blocco.
            // Non indebolisce niente — per rientrare serve comunque la password,
            // che è una prova d'identità più forte dell'impronta — e il lucchetto
            // si riattiva dalle impostazioni in un tocco.
            disattivaBlocco()
            supabase.auth.signOut()
          }}
        />
        </Suspense>
        <Notifier />
      </>
    )
  }

  // ── Chi sei? ──────────────────────────────────────────────────────────────
  // Sta dopo il lucchetto — che riguarda il telefono, non il profilo — e prima
  // dell'introduzione, così quella può salutare per nome.
  const visibili = (coaches || []).filter(c => c.nascosto !== true)
  const coach = visibili.find(c => c.id === coachId) || null

  // Ancora in attesa della risposta del database: meglio il logo che un lampo
  // della schermata «chi sei?» a ogni avvio.
  if (coaches === null) return <><Splash /><Notifier /></>

  function prendiProfilo(scelto) {
    scegliCoach(session.user.id, scelto.id)
    setCoachId(scelto.id)
    setDaConfermare(null)
    setCambioAperto(false)
    // Si riparte dalla Home: restare dentro il turno di un altro coach
    // vorrebbe dire guardare una schermata che non esiste più per noi.
    dimenticaNavigazione()
    setStack(HOME)
  }

  if (!coach) {
    return (
      <>
        <ScegliCoach coaches={visibili} onScelto={prendiProfilo} />
        <Notifier />
      </>
    )
  }

  if (cambioAperto) {
    return (
      <>
        <ScegliCoach
          coaches={visibili} attuale={coach.id} cambio
          onScelto={scelto => scelto.id === coach.id ? setCambioAperto(false) : setDaConfermare(scelto)}
          onAnnulla={() => setCambioAperto(false)}
        />
        {daConfermare && (
          <ConfermaCambio
            coach={daConfermare}
            onConferma={() => prendiProfilo(daConfermare)}
            onAnnulla={() => setDaConfermare(null)}
          />
        )}
        <Notifier />
      </>
    )
  }

  // Dopo il lucchetto e prima di tutto il resto: se non l'ha mai vista.
  if (intro) return <><PrimoAccesso nome={coach.name} onChiudi={() => setIntro(false)} /><Notifier /></>

  const current = stack[stack.length - 1]
  const props = {
    navigate, goBack, goHome, params: current.params, session,
    coach, cambiaCoach: visibili.length > 1 ? () => setCambioAperto(true) : null,
    // Il nome del profilo si cambia dalle impostazioni: vive qui, e da qui
    // deve aggiornarsi, altrimenti la Home continua a salutare col vecchio.
    aggiornaCoach: patch =>
      setCoaches(prev => prev.map(c => c.id === coach.id ? { ...c, ...patch } : c)),
    ricaricaProfili: () => caricaProfili(session.user.id),
    // L'elenco intero serve alla schermata che archivia un collega.
    coaches: visibili,
    // Dalle impostazioni si rivedono le novità dell'ultimo aggiornamento.
    apriNovita: () => capacita().then(c => { capacitaNovita.current = c; setNovita({ schede: ultimeNovita(c), aggiornata: false }) }),
  }

  const pages = {
    home: Home,
    turn: TurnDetail,
    'turn-atleti': TurnAtleti,
    cycles: CyclesList,
    'cycle-form': CycleForm,
    'cycle-share': CycleShare,
    settings: Settings,
    turns: Turns,
    athletes: Athletes,
    'athlete-profile': AthleteProfile,
    pulizia: Pulizia,
    cruscotto: Cruscotto,
    segnalazioni: Segnalazioni,
  }

  const Page = pages[current.page] || Home

  return (
    <>
      {/* La key è la profondità nella pila. Senza, aprire una pagina dello
          stesso tipo sopra sé stessa — la scheda di un ospite dalla schermata
          di allenamento — riusava la stessa istanza: giorno selezionato,
          carichi e gruppi aperti restavano quelli della scheda di prima. */}
      <Page key={stack.length} {...props} />
      {novita?.schede.length > 0 && (
        <NovitaApp schede={novita.schede} nome={coach.name} aggiornata={novita.aggiornata} onChiudi={chiudiNovita} apertaRef={novitaAperta} />
      )}
      {domanda && !(novita?.schede.length > 0) && current.page === 'home' && !cambioAperto && (
        <Sondaggio domanda={domanda.domanda} nome={coach.name} segnalazioni={domanda.segnala}
          onRisposta={risposta => {
            setDomanda(null)
            rispondi(domanda, coach, risposta)
            if (risposta === 'segnala') navigate('segnalazioni', { scrivi: true, tipo: 'modifica' })
            else notifyOk(risposta === 'si' ? 'Grazie! Ruggiero sarà contento.' : 'Grazie della sincerità. Se ti va, spiega cosa non va in SEGNALAZIONI.')
          }} />
      )}
      <Notifier />
      <IndicatoreCoda />

      {/* PWA update banner */}
      {needRefresh && (
        <div style={{
          position: 'fixed', bottom: '80px', left: '16px', right: '16px',
          background: '#1a1a1a', border: '1px solid var(--acc-bordo-marcato)',
          borderRadius: '12px', padding: '14px 16px', zIndex: 999,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px',
          boxShadow: '0 4px 24px rgba(0,0,0,0.6)'
        }}>
          <div>
            <div style={{ fontFamily: 'Barlow Condensed, sans-serif', fontSize: '15px', fontWeight: '700', color: '#fff', letterSpacing: '0.5px' }}>
              🆕 Aggiornamento disponibile
            </div>
            <div style={{ color: 'var(--testo-debole)', fontSize: '13px', marginTop: '2px' }}>
              Tocca AGGIORNA per installare la nuova versione
            </div>
          </div>
          <button
            onClick={() => updateServiceWorker(true)}
            style={{ background: 'var(--accento)', border: 'none', borderRadius: '6px', padding: '10px 16px', color: '#fff', fontFamily: 'Barlow Condensed, sans-serif', fontSize: '14px', fontWeight: '700', letterSpacing: '1px', flexShrink: 0, cursor: 'pointer' }}>
            AGGIORNA
          </button>
        </div>
      )}

      {/* Exit modal */}
      {showExitModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
          <div style={{ background: '#1a1a1a', border: '1px solid var(--bordo)', borderRadius: '12px', padding: '28px 24px', width: '100%', maxWidth: '320px', textAlign: 'center' }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '12px', color: 'var(--accento)' }}><Icona nome="esci" size={34} /></div>
            <div style={{ fontFamily: 'Barlow Condensed, sans-serif', fontSize: '20px', fontWeight: '900', color: '#fff', letterSpacing: '1px', marginBottom: '8px' }}>USCIRE DA GYMCOACH?</div>
            <div style={{ color: 'var(--testo-debole)', fontSize: '14px', marginBottom: '24px' }}>
              {puoUscire()
                ? "Vuoi uscire dall'app?"
                : 'Sei già alla schermata iniziale. Per chiudere GymCoach usa il gesto o il tasto del telefono.'}
            </div>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button onClick={() => setShowExitModal(false)}
                style={{ flex: 1, background: 'var(--sup-alta)', border: '1px solid var(--bordo)', borderRadius: '6px', padding: '13px', color: '#fff', fontFamily: 'Barlow Condensed, sans-serif', fontSize: '14px', fontWeight: '700', letterSpacing: '1px', cursor: 'pointer' }}>
                {puoUscire() ? 'RESTA' : 'OK'}
              </button>
              {/* Il pulsante compariva sempre, ma nella PWA installata (o in una
                  scheda nuova) history.go(-2) è fuori range e non succedeva nulla. */}
              {puoUscire() && (
                <button onClick={() => { setShowExitModal(false); window.history.go(-2) }}
                  style={{ flex: 1, background: 'var(--acc-riempimento)', border: '1px solid var(--acc-bordo-forte)', borderRadius: '6px', padding: '13px', color: 'var(--accento)', fontFamily: 'Barlow Condensed, sans-serif', fontSize: '14px', fontWeight: '700', letterSpacing: '1px', cursor: 'pointer' }}>
                  ESCI
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function Splash() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 'var(--schermo)', background: 'var(--fondo)' }}>
      <img src="/icon-512.png" alt="GymCoach" style={{ width: '160px', borderRadius: '28px' }} />
    </div>
  )
}
