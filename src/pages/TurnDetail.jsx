import { useState, useEffect, useRef, useCallback, lazy, Suspense, Fragment } from 'react'
import { supabase } from '../supabaseClient'
import { run, notifyOk, notifyError } from '../lib/notify'
import { salvaCarichi, pesiInAttesa } from '../lib/coda'
import { comePulsante, altezzaSchermo } from '../lib/stile'
import { tocco, conferma, festa } from '../lib/aptico'
import { repsPerSettimana, raggruppaEsercizi, secondiDaTesto, settimanaDaCalendario, settimanaVera } from '../lib/schede'
import { capacita } from '../lib/capacita'
import { conOrdineDelTurno, spostaAccanto } from '../lib/ordineDb'
import { useScivola } from '../lib/movimento'
import AvvisoRosso from '../components/AvvisoRosso'
import { giorniDi, elencoGiorni, etichettaGiorno } from '../lib/giorni'
import { settimaneDi, ogniDi } from '../lib/settimane'
import { personeDellaScheda } from '../lib/assegnazioni'
import { caricaAssegnazioni } from '../lib/assegnazioniDb'
import { tutteLeRighe } from '../lib/tutteLeRighe'
import { storicoEsercizi } from '../lib/storicoDb'
import { massimaliPerSeduta } from '../lib/massimaliDb'
import { scriviKg, scriviData } from '../lib/massimali'
import { passiDalloStorico, scriviPasso } from '../lib/passoPeso'
import { useSchermoLargo } from '../lib/schermo'
import { mappaGiorni, dividiPerGiorno, etichettaGiorni } from '../lib/giorniPersona'
import { caricaGiorniPersona } from '../lib/giorniPersonaDb'
// Arriva solo quando si apre un circuito, non a ogni avvio dell'app.
const TimerCircuito = lazy(() => import('../components/TimerCircuito'))
import { ScheletroElenco } from '../components/Scheletro'
import OspitiDelGiorno from '../components/OspitiDelGiorno'
import TopBar from '../components/TopBar'
import BottomNav from '../components/BottomNav'
import { nomeCompleto, bello } from '../lib/nomi'
import NotaPersona from '../components/NotaPersona'
import MenuPuntini from '../components/MenuPuntini'
import Anello from '../components/Anello'
import MiniLinea from '../components/MiniLinea'
import NuovaDaFinita from '../components/NuovaDaFinita'
import { ElencoEsercizi, SceltaEsercizio, FoglioEsercizi } from '../components/EserciziDelGiorno'
import { Icona, IconaTesto } from '../components/Icone'
import { contaPesi, contaPersoneFatte, andamentoPersona } from '../lib/conteggio'
import { pulsantePrincipale, pulsanteAnnulla } from '../lib/kit'




/**
 * `incorporato`: la schermata sta dentro il pannello di destra di un'altra
 * pagina invece di essere la pagina. In quel caso non disegna la propria
 * barra del titolo né il proprio menu — ce li ha già la pagina che la
 * contiene — e il giorno glielo detta lei, perché è una scelta del turno e
 * non della singola persona.
 */
export default function TurnDetail({ navigate, goBack, goHome, params, incorporato = false }) {
  // `soloAtleti`: id delle persone da mostrare, invece di tutto il turno.
  // Serve in due casi — gli ospiti Silver venuti da un altro turno (e allora
  // `cycle` è la LORO scheda, `turn` è il turno che li ospita) e la singola
  // persona aperta dall'elenco, quando il coach apre i turni per atleta.
  const { turn, soloAtleti, sottotitolo } = params
  // Il giorno può arrivare da chi ci manda qui: sceglierlo sull'elenco del
  // turno e ritrovare il Giorno 1 aprendo una persona sarebbe un tocco perso.
  const [day, setDay] = useState(params.giorno || 1)
  // Incorporata, il giorno lo sceglie il turno: seguirlo invece di tenerne
  // uno proprio, o toccare GIORNO 2 nell'elenco non cambierebbe il pannello.
  useEffect(() => { if (incorporato && params.giorno) setDay(params.giorno) }, [incorporato, params.giorno])
  // Le schede attive del turno, per passare dall'una all'altra senza tornare
  // in Home: alle 13:30 Manu ha tre programmi, e prima per cambiarne uno
  // doveva uscire, aprire l'altro, uscire, aprire il terzo. Solo nella
  // schermata vera del turno — non per un ospite né dentro il pannello della
  // vista per atleta, che hanno già la loro scheda.
  const [schedeTurno, setSchedeTurno] = useState([])
  const [schedaScelta, setSchedaScelta] = useState(null)
  const cycle = (!incorporato && schedaScelta) || params.cycle
  const cambiaScheda = useCallback(s => {
    if (!s || s.id === cycle?.id) return
    setSchedaScelta(s)
    // Il giorno resta quello che si stava guardando, se la scheda ce l'ha.
    setDay(d => (d <= giorniDi(s) ? d : 1))
  }, [cycle?.id])
  const [exercises, setExercises] = useState([])
  const [clients, setClients] = useState([])
  // Tutte le persone del turno, non solo quelle che seguono questa scheda:
  // servono intere per spostarne una, perché i numeri d'ordine valgono per
  // il turno e la prima volta non ce l'ha nessuno.
  const [tuttiDelTurno, setTuttiDelTurno] = useState([])
  // Le animazioni (index.css, «IL MOVIMENTO»). Ognuna è un contatore per
  // carico: cambiando, cambia la `key` dell'elemento animato e l'animazione
  // riparte. Solo per quello che il coach ha toccato in questa seduta —
  // aprendo la schermata non deve saltare niente.
  const [saltelli, setSaltelli] = useState({})     // il numero cambiato con + / −
  const [salvati, setSalvati] = useState({})       // il server ha detto sì
  const [recordAppena, setRecordAppena] = useState({}) // record battuto adesso
  // Vedi controllaRecord: gli avvisi di record in attesa che il coach
  // finisca di toccare, chi ha già avuto il suo, e il record sempre
  // aggiornato (le scritture partono da timer, e lo stato letto lì potrebbe
  // essere vecchio).
  const avvisoInAttesa = useRef({})
  const giaAvvisati = useRef(new Set())
  const recordRef = useRef({})
  // Ogni peso salvato di una persona su un esercizio, cella per cella
  // («riga della scheda + settimana»). Il record è il massimo di queste: così
  // un peso sbagliato e poi corretto non lascia un record finto in memoria.
  const celleRecord = useRef({})
  // Di quanto sale il + per ogni esercizio: 2,5, 2 o 1 kg, capito dai pesi
  // già segnati (vedi passoPeso.js). { idEsercizio: passo }
  const [passi, setPassi] = useState({})
  useEffect(() => () => Object.values(avvisoInAttesa.current).forEach(a => clearTimeout(a.timer)), [])
  const elencoRef = useRef(null)
  const ricordaPosti = useScivola(elencoRef)
  const [ordineAttivo, setOrdineAttivo] = useState(false)
  useEffect(() => { capacita().then(c => setOrdineAttivo(c.ordinePersone)) }, [])
  // loads[clientId_exId_week] = kg
  const [loads, setLoads] = useState({})
  // notes[clientId_exId] = testo. Il vincolo unico nel database è su
  // (client_id, cycle_exercise_id) senza la settimana: la nota vale per
  // l'atleta su quell'esercizio per tutta la scheda, non per una settimana.
  const [notes, setNotes] = useState({})
  // record[clientId_exerciseId] = massimo di sempre su quell_esercizio
  const [record, setRecord] = useState({})
  // precedenti[clientId_exerciseId] = { kg, settimana, scheda }: l'ultimo
  // carico nelle schede prima di questa (vedi carichiPrecedenti.js). Serve
  // alla prima settimana di una scheda nuova, che di suo non ha un «prec.».
  const [precedenti, setPrecedenti] = useState({})
  // massimali[clientId_exerciseId] = { kg, data }: l'ultimo test segnato nel
  // profilo della persona (vedi massimali.js). Solo il numero, accanto a PREC.
  const [massimali, setMassimali] = useState({})
  // giorniPersone[clientId] = [1, 3]: i giorni che fa (vedi giorniPersona.js).
  // Chi non c'è fa tutti i giorni.
  const [giorniPersone, setGiorniPersone] = useState({})
  // Il foglio «NUOVA SCHEDA DA QUESTA», dalla striscia della scheda finita.
  const [nuovaDaQui, setNuovaDaQui] = useState(false)
  // Sul telefono: l'elenco degli esercizi del giorno, aperto dal pulsante grande.
  const [elencoAperto, setElencoAperto] = useState(false)
  // Tablet sdraiato: due colonne (vedi renderGruppo). Non dentro il pannello
  // di un'altra schermata, né per gli ospiti: lì la colonna è già stretta.
  const schermoLargo = useSchermoLargo()
  const affiancato = schermoLargo && !incorporato && !soloAtleti?.length
  const [scelto, setScelto] = useState(null)
  const [editModal, setEditModal] = useState(null)
  const [timer, setTimer] = useState(null)
  const [loading, setLoading] = useState(true)
  // Di quale scheda e giorno sono i dati sullo schermo. Toccando in fretta due
  // linguette, la risposta della prima può arrivare dopo quella della
  // seconda: senza questo controllo lo schermo mostrava gli esercizi di una
  // scheda con la settimana dell'altra, e un peso segnato in quel momento
  // finiva sulla scheda sbagliata. Ogni lettura ha il suo numero; vale solo
  // l'ultima, e finché non arriva l'elenco non si mostra.
  const richiesta = useRef(0)
  const [caricatoPer, setCaricatoPer] = useState(null)
  const chiaveDati = cycle ? `${cycle.id}_${day}` : null
  const inCaricamento = loading || caricatoPer !== chiaveDati
  const timerCarichi = useRef({})
  const carichiPendenti = useRef({})

  useEffect(() => { if (cycle) loadData(); else setLoading(false) }, [day, cycle])
  useEffect(() => {
    if (incorporato || soloAtleti?.length || !turn?.id) return
    // Stesso ordine delle card in Home: la più recente prima.
    supabase.from('cycles').select('*').eq('turn_id', turn.id).eq('is_active', true)
      .order('created_at', { ascending: false })
      .then(({ data }) => setSchedeTurno(data || []))
  }, [turn?.id, incorporato, soloAtleti?.length])

  /**
   * La settimana è della SCHEDA, non della singola atleta.
   *
   * Prima ogni atleta aveva il suo contatore, che il coach faceva avanzare a
   * mano. Il risultato era che sei persone dello stesso turno — che si erano
   * allenate insieme, lo stesso giorno, sulla stessa seduta — risultavano a
   * sei settimane diverse. Il numero non descriveva niente di vero, e infatti
   * l'app doveva avvisare «2 indietro» per segnalare che non tornava.
   *
   * Ora viene dalla data d'inizio della scheda: una sola, uguale per tutte,
   * che non si può sbagliare con un tocco accidentale. Se il gruppo resta
   * davvero indietro si sposta la data d'inizio, e si ricalcola tutto.
   */
  // Quante settimane dura questa scheda: sei, se nessuno ha scelto altro.
  const totale = settimaneDi(cycle)
  // Scheda finita ma ancora aperta: i pesi vanno in una settimana in più
  // invece di scrivere sopra l'ultima (vedi settimanaVera).
  const vera = settimanaVera(cycle)
  const finita = vera !== null && vera > totale
  const settimana = finita ? vera : (settimanaDaCalendario(cycle) || 1)
  // Ogni quante settimane cambiano le ripetizioni (null: le tre fasi di sempre).
  const passo = ogniDi(cycle)

  // Uscendo dalla schermata le modifiche ancora in attesa partono comunque.
  useEffect(() => () => { Object.keys(carichiPendenti.current).forEach(scriviCarico) }, [])

  async function loadData() {
    const mia = ++richiesta.current
    const chiave = `${cycle.id}_${day}`
    const vecchia = () => mia !== richiesta.current
    setLoading(true)
    const perOspiti = soloAtleti?.length > 0
    const [{ data: exData }, { data: tutti }, assegnazioni] = await Promise.all([
      run(supabase.from('cycle_exercises').select('*, exercises(name)')
        .eq('cycle_id', cycle.id).eq('day', day).order('sort_order'),
        'Impossibile caricare gli esercizi del giorno.'),
      perOspiti
        // Vengono da un altro turno: si prendono per nome, non per turno.
        // A parità di cognome decide il nome: due Rossi non si scambiano di
        // posto a ogni apertura della schermata.
        ? run(await conOrdineDelTurno(supabase.from('clients').select('*').in('id', soloAtleti)),
            'Impossibile caricare le persone.')
        : run(await conOrdineDelTurno(supabase.from('clients').select('*')
            .eq('turn_id', turn.id).eq('is_active', true)),
            'Impossibile caricare gli atleti del turno.'),
      // Le persone sono già scelte una per una: il filtro per scheda non serve.
      perOspiti
        ? {}
        : capacita().then(c => c.assegnazioni ? caricaAssegnazioni([cycle.id]) : {}),
    ])
    if (vecchia()) return
    // Una scheda assegnata solo ad alcuni mostra solo loro; senza
    // assegnazioni, tutto il turno — come prima.
    const cl = personeDellaScheda(cycle, tutti || [], assegnazioni)
    setExercises(exData || [])
    setClients(cl)
    setTuttiDelTurno(tutti || [])
    caricaGiorniPersona([cycle.id]).then(perScheda => {
      if (!vecchia()) setGiorniPersone(mappaGiorni(perScheda[cycle.id], giorniDi(cycle)))
    })

    if (exData?.length && cl?.length) {
      const exIds = exData.map(e => e.id)
      const clIds = cl.map(c => c.id)
      // Tutte le settimane di questa scheda, a pagine: un turno grande supera
      // le mille righe che Supabase manda in una volta (vedi tutteLeRighe.js).
      const [{ data: loadData }, { data: noteData }] = await Promise.all([
        tutteLeRighe(() => supabase.from('client_loads').select('*')
          .in('client_id', clIds).in('cycle_exercise_id', exIds)
          .order('client_id').order('cycle_exercise_id').order('week'),
          'Impossibile caricare lo storico dei carichi.'),
        run(supabase.from('client_notes').select('client_id, cycle_exercise_id, note')
          .in('client_id', clIds).in('cycle_exercise_id', exIds),
          'Impossibile caricare le note.'),
      ])
      if (vecchia()) return
      const loadMap = {}
      loadData?.forEach(l => {
        loadMap[`${l.client_id}_${l.cycle_exercise_id}_${l.week}`] = l.kg
      })
      // Sopra, i pesi segnati e non ancora partiti (vedi pesiInAttesa).
      const persone = new Set(clIds), righeScheda = new Set(exIds)
      pesiInAttesa().forEach(v => {
        if (persone.has(v.client_id) && righeScheda.has(v.cycle_exercise_id)) {
          loadMap[`${v.client_id}_${v.cycle_exercise_id}_${v.week}`] = v.kg
        }
      })
      setLoads(loadMap)

      // ── Record personali e carichi delle schede prima ─────────────────
      // Né il massimo di sempre né il carico della scheda prima si ricavano
      // da loadMap: quello copre solo questa scheda. Lo stesso esercizio in
      // schede diverse ha righe cycle_exercises diverse, quindi si passa da
      // exercise_id. Una lettura sola per tutte e due le cose.
      const idEsercizi = [...new Set(exData.map(e => e.exercise_id).filter(Boolean))]
      const [{ righe: storico, precedenti: dallaSchedaPrima }, dalProfilo] = await Promise.all([
        storicoEsercizi(clIds, idEsercizi, cycle),
        massimaliPerSeduta(clIds, idEsercizi),
      ])
      if (vecchia()) return
      setMassimali(dalProfilo)
      const massimi = {}
      const celle = {}
      storico?.forEach(r => {
        const kg = r.kg == null || r.kg === '' ? NaN : Number(r.kg)
        if (!Number.isFinite(kg)) return
        const persona = `${r.client_id}_${r.cycle_exercises?.exercise_id}`
        ;(celle[persona] ||= {})[`${r.cycle_exercise_id}_${r.week}`] = kg
        if (massimi[persona] === undefined || kg > massimi[persona]) massimi[persona] = kg
      })
      celleRecord.current = celle
      setPassi(passiDalloStorico(storico))
      setRecord(massimi)
      recordRef.current = massimi
      setPrecedenti(dallaSchedaPrima)

      const noteMap = {}
      noteData?.forEach(n => { noteMap[`${n.client_id}_${n.cycle_exercise_id}`] = n.note })
      setNotes(noteMap)
    }
    if (vecchia()) return
    setCaricatoPer(chiave)
    setLoading(false)
  }

  async function saveLoads(clientId, clientWeek, loadUpdates) {
    // Un solo upsert per tutto il gruppo: prima era una richiesta per esercizio,
    // in fila, e nessuna delle due controllava l'esito.
    // Solo i carichi scritti davvero. Un campo lasciato vuoto non è «0 kg»:
    // prima lo diventava, e aprire DETTAGLI solo per scrivere una nota
    // registrava uno zero fasullo — che poi compariva nello storico come un
    // crollo del carico.
    const conCarico = loadUpdates.filter(u => u.kg != null)
    const righe = conCarico.map(({ cycleExId, kg }) => ({
      client_id: clientId, cycle_exercise_id: cycleExId, kg, week: clientWeek
    }))
    // Passa dalla coda: se manca il segnale il carico non si perde, resta sul
    // telefono e parte da solo. Fallisce solo se è il server a rifiutare.
    const { differito, errore } = righe.length ? await salvaCarichi(righe) : { differito: false, errore: null }
    if (errore) {
      notifyError('Carichi rifiutati dal server. Riprova.')
      // La modale resta aperta con i valori digitati: si può ritentare senza
      // riscrivere tutto.
      return
    }

    setLoads(prev => {
      const next = { ...prev }
      conCarico.forEach(({ cycleExId, kg }) => { next[`${clientId}_${cycleExId}_${clientWeek}`] = kg })
      return next
    })

    // Note: una svuotata va CANCELLATA, non salvata come stringa vuota,
    // altrimenti la tabella si riempie di righe che sembrano note e non lo sono.
    const daSalvare = loadUpdates
      .filter(a => a.nota?.trim())
      .map(a => ({ client_id: clientId, cycle_exercise_id: a.cycleExId, note: a.nota.trim() }))
    const daTogliere = loadUpdates
      .filter(a => !a.nota?.trim() && notes[`${clientId}_${a.cycleExId}`] !== undefined)
      .map(a => a.cycleExId)

    let erroreNote = null
    if (daSalvare.length) {
      const r = await run(
        supabase.from('client_notes').upsert(daSalvare, { onConflict: 'client_id,cycle_exercise_id' }),
        'Carichi salvati, ma le note NON sono state salvate.'
      )
      erroreNote = r.error
    }
    if (!erroreNote && daTogliere.length) {
      const r = await run(
        supabase.from('client_notes').delete().eq('client_id', clientId).in('cycle_exercise_id', daTogliere),
        'Carichi salvati, ma le note NON sono state cancellate.'
      )
      erroreNote = r.error
    }
    // I carichi sono già al sicuro. Se sono le note a non passare la modale
    // resta aperta, così il testo digitato non va perso.
    if (erroreNote) return

    setNotes(prev => {
      const next = { ...prev }
      loadUpdates.forEach(({ cycleExId, nota }) => {
        const chiave = `${clientId}_${cycleExId}`
        if (nota?.trim()) next[chiave] = nota.trim()
        else delete next[chiave]
      })
      return next
    })
    conCarico.forEach(({ cycleExId, kg }) => {
      const ex = exercises.find(e => e.id === cycleExId)
      const cliente = clients.find(c => c.id === clientId)
      if (ex && cliente) controllaRecord(cliente, ex, kg, true, clientWeek)
    })
    conferma()
    notifyOk(!righe.length ? 'Salvato' : differito ? 'Carichi salvati sul telefono, partiranno appena torna la rete' : 'Carichi salvati')
    setEditModal(null)
  }

  // Modifica di un carico dalla lista, senza aprire nulla. Lo stato locale si
  // aggiorna subito — il tocco deve rispondere all'istante — e la scrittura
  // parte dopo una pausa, così tenere premuto +5 volte non fa cinque richieste.
  function modificaCarico(client, ex, delta) {
    const info = getLoadInfo(client, ex)
    const attuale = parseFloat(info.currentKg)
    // Settimana nuova, ancora vuota: si parte dal carico della volta prima,
    // che è scritto lì accanto («prec. 27.5»). Partire da zero voleva dire
    // che + dava 1 kg, e per arrivare a 28 bisognava aprire DETTAGLI.
    // (Dal 28/11 al 3/12/2026 si partiva dal «peso proposto»: tolto perché
    // funzionava male. Non va riproposto, vedi CLAUDE.md.)
    const precedente = parseFloat(info.prevKg)
    const base = Number.isFinite(attuale) ? attuale : Number.isFinite(precedente) ? precedente : 0
    impostaCarico(client, ex, Math.max(0, parseFloat((base + delta).toFixed(2))))
  }

  /**
   * Il riquadro «PREC.» si tocca: il peso della volta prima diventa quello di
   * oggi. Capita 17 volte su 100 che un cliente rifaccia lo stesso peso, e
   * prima servivano due tocchi (+ e poi −) e due salvataggi.
   */
  function usaPrecedente(client, ex, kg) {
    const valore = parseFloat(kg)
    if (!Number.isFinite(valore)) return
    if (parseFloat(loads[`${client.id}_${ex.id}_${settimana}`]) === valore) { tocco(); return }
    impostaCarico(client, ex, valore)
  }

  function impostaCarico(client, ex, nuovo) {
    tocco() // conferma il tocco senza obbligare a guardare lo schermo
    rimandaAvviso(client, ex)
    const chiave = `${client.id}_${ex.id}_${settimana}`

    setLoads(prev => ({ ...prev, [chiave]: nuovo }))
    setSaltelli(prev => ({ ...prev, [chiave]: (prev[chiave] || 0) + 1 }))
    carichiPendenti.current[chiave] = {
      client_id: client.id, cycle_exercise_id: ex.id, kg: nuovo, week: settimana,
      __client: client, __ex: ex,
    }
    clearTimeout(timerCarichi.current[chiave])
    timerCarichi.current[chiave] = setTimeout(() => scriviCarico(chiave), 900)
  }

  /**
   * Se il carico appena salvato supera il massimo di sempre su quell'esercizio,
   * lo si dice: subito con «🏆 RECORD» sulla riga, e con l'avviso in alto
   * «🏆 Record di Maria: 52.5 kg…», che sparisce da solo.
   *
   * Dall'11 al 24/11/2026 al posto dell'avviso c'era una festa a tutto
   * schermo, con coriandoli e frasi. I coach l'hanno bocciata: faceva perdere
   * tempo in sala. Si è tornati all'avviso di prima, tenendo le regole che
   * evitano di ripeterlo a ogni tocco:
   *  - l'avviso aspetta che il coach abbia finito di toccare (ATTESA_AVVISO
   *    dopo l'ultimo salvataggio; un nuovo tocco lo rimanda) e dice il peso
   *    finale;
   *  - uno solo per persona ed esercizio in tutta la seduta;
   *  - si confronta con il massimo di PRIMA di oggi, e da zero non si
   *    avvisa: 0 kg è corpo libero o un carico mai segnato davvero.
   * `subito`: dai DETTAGLI, dove il peso si scrive tutto in una volta.
   */
  function controllaRecord(client, ex, kg, subito = false, week = settimana) {
    if (kg == null || !ex?.exercise_id) return
    const chiave = `${client.id}_${ex.exercise_id}`
    // Il massimo di sempre SENZA questa cella: è il record da battere. Se
    // questa cella prima aveva un peso sbagliato (55 al posto di 50) e ora lo
    // si corregge, il 55 non conta più.
    const celle = (celleRecord.current[chiave] ||= {})
    const cella = `${ex.id}_${week}`
    const altri = Object.entries(celle).filter(([c]) => c !== cella).map(([, v]) => v)
    const massimo = altri.length ? Math.max(...altri) : undefined
    celle[cella] = kg
    const nuovoMassimo = Math.max(...Object.values(celle))
    recordRef.current = { ...recordRef.current, [chiave]: nuovoMassimo }
    setRecord(prev => ({ ...prev, [chiave]: nuovoMassimo }))
    // Il primo carico in assoluto non è un record: è solo il primo.
    if (massimo !== undefined && kg > massimo) {
      setRecordAppena(prev => ({ ...prev, [chiave]: (prev[chiave] || 0) + 1 }))
    }
    if (giaAvvisati.current.has(chiave)) return
    const inAttesa = avvisoInAttesa.current[chiave]
    const prima = inAttesa ? inAttesa.prima : massimo
    clearTimeout(inAttesa?.timer)
    delete avvisoInAttesa.current[chiave]
    if (prima === undefined || !(prima > 0) || kg <= prima) return
    const timer = setTimeout(() => {
      delete avvisoInAttesa.current[chiave]
      giaAvvisati.current.add(chiave)
      festa() // la vibrazione del record
      notifyOk(`🏆 Record di ${bello(client.name)}: ${kg} kg su ${ex?.exercises?.name ?? 'questo esercizio'} (prima ${prima})`)
    }, subito ? 0 : ATTESA_AVVISO)
    avvisoInAttesa.current[chiave] = { timer, prima }
  }

  /** Un nuovo tocco sullo stesso esercizio rimanda l'avviso in attesa. */
  function rimandaAvviso(client, ex) {
    const inAttesa = avvisoInAttesa.current[`${client.id}_${ex?.exercise_id}`]
    if (inAttesa) clearTimeout(inAttesa.timer)
  }

  async function scriviCarico(chiave) {
    const riga = carichiPendenti.current[chiave]
    if (!riga) return
    delete carichiPendenti.current[chiave]
    // eslint-disable-next-line no-unused-vars
    const { __client, __ex, ...daSpedire } = riga
    clearTimeout(timerCarichi.current[chiave])
    const { errore, differito } = await salvaCarichi([daSpedire])
    if (!errore && !differito) setSalvati(prev => ({ ...prev, [chiave]: (prev[chiave] || 0) + 1 }))
    if (!errore) controllaRecord(riga.__client, riga.__ex, riga.kg, false, riga.week)
    if (errore) notifyError('Carico non salvato: il server lo ha rifiutato.')
  }

  /**
   * Sposta una persona di un posto nell'elenco che si ha davanti.
   *
   * Il «vicino» è quello che si vede sopra o sotto in QUESTA schermata: se
   * la scheda è assegnata solo ad alcuni, i nomi in mezzo che non compaiono
   * restano dove sono, altrimenti premendo la freccia non succederebbe
   * niente di visibile.
   */
  async function spostaPersona(client, verso, elenco = clients) {
    // `elenco`: quello che si vede — chi è previsto oggi. Chi oggi non c'è sta
    // in fondo, e scambiarsi con lui non si vedrebbe.
    const i = elenco.findIndex(c => c.id === client.id)
    const vicino = elenco[i + verso]
    if (!vicino) return
    const dopo = await spostaAccanto(tuttiDelTurno, client.id, vicino.id)
    if (dopo === tuttiDelTurno) return
    setTuttiDelTurno(dopo)
    const posto = new Map(dopo.map((p, n) => [p.id, n]))
    ricordaPosti()
    setClients(prec => [...prec].sort((a, b) => posto.get(a.id) - posto.get(b.id)))
  }

  // Get current kg and previous kg+reps for a client/exercise
  function getLoadInfo(client, ex) {
    const week = settimana
    const currentKg = loads[`${client.id}_${ex.id}_${week}`]
    // Find most recent previous week with a load
    let prevWeek = null
    for (let w = week - 1; w >= 1; w--) {
      if (loads[`${client.id}_${ex.id}_${w}`] !== undefined) { prevWeek = w; break }
    }
    if (prevWeek === null) {
      // In questa scheda non c'è ancora niente prima di questa settimana —
      // la prima settimana di una scheda nuova: vale l'ultimo carico della
      // scheda prima, sullo stesso esercizio.
      const prima = precedenti[`${client.id}_${ex.exercise_id}`]
      if (prima) return { currentKg, prevKg: prima.kg, prevReps: prima.reps, daPrima: prima }
    }
    const prevKg = prevWeek !== null ? loads[`${client.id}_${ex.id}_${prevWeek}`] : undefined
    const prevReps = prevWeek !== null ? repsPerSettimana(ex, prevWeek, totale, passo) : undefined
    return { currentKg, prevKg, prevReps }
  }

  const groups = raggruppaEsercizi(exercises)
  const chiaveGruppo = group => (group.type === 'superset' ? group.label : group.exercises[0].id)
  const nomeGruppo = group => group.exercises.map(e => e?.exercises?.name).join(' + ')
  // Il gruppo che si sta guardando: quello scelto, o il primo.
  const sceltoKey = groups.some(g => chiaveGruppo(g) === scelto) ? scelto : (groups[0] ? chiaveGruppo(groups[0]) : null)
  const gruppoScelto = groups.find(g => chiaveGruppo(g) === sceltoKey) || null
  // Prima chi fa questo giorno, poi — in grigio, sotto «Oggi non previsti» —
  // chi di solito fa altri giorni. Non sparisce: se viene lo stesso, c'è.
  const { previsti, altri } = dividiPerGiorno(clients, day, c => giorniPersone[c.id])
  const inOrdine = [...previsti, ...altri]
  // L'anello in cima: i pesi di oggi già segnati, su quelli che servono.
  const conteggio = contaPesi({ esercizi: exercises, persone: clients, giorniPersone, pesi: loads, settimana, giorno: day })

  // Incorporata su una persona sola, il pannello parla già di lei: ripeterne
  // il nome sotto ognuno dei sei esercizi è la stessa riga scritta sei volte.
  // Si dice una volta in cima, e lì resta anche scorrendo.
  const unaPersona = incorporato && soloAtleti?.length === 1 && clients.length === 1 ? clients[0] : null
  // Le frecce per spostare le persone stanno nel ⋯ di ognuna.
  const spostabili = ordineAttivo && !soloAtleti?.length && previsti.length > 1
  const testoSettimana = finita ? `settimana ${settimana}, extra` : `settimana ${settimana} di ${totale}`

  // Un turno senza scheda può comunque ospitare un Silver: la persona porta
  // la sua, non usa quella del turno.
  if (!cycle) return (
    <div style={incorporato ? pannello : page}>
      {!incorporato && <TopBar title={turn.name} subtitle="Nessuna scheda attiva" onBack={goBack} />}
      <div style={scroll}>
        <div style={{ color: 'var(--testo-debole)', fontSize: '15px', textAlign: 'center', padding: '32px 16px', border: '1px dashed var(--bordo)', borderRadius: 'var(--r-card)' }}>
          Nessuna scheda attiva.<br /><span style={{ fontSize: '14px' }}>Vai in Schede per crearne una.</span>
        </div>
        {!incorporato && <OspitiDelGiorno turn={turn} navigate={navigate} />}
      </div>
      {!incorporato && <BottomNav active="home" navigate={navigate} goHome={goHome} />}
    </div>
  )

  /**
   * Gli esercizi del giorno per l'elenco (vedi EserciziDelGiorno.jsx): una
   * voce per esercizio, superserie o circuito, con le ripetizioni di questa
   * settimana e quante persone previste oggi l'hanno già finito.
   */
  const voci = groups.map(group => {
    const { fatti, totale: quanti } = contaPersoneFatte({ gruppo: group, persone: previsti, pesi: loads, settimana })
    const reps = group.type === 'circuit'
      ? `${group.exercises[0]?.reps_c} giri`
      // Una superserie con le stesse ripetizioni le dice una volta sola.
      : [...new Set(group.exercises.map(e => scriviReps(repsPerSettimana(e, settimana, totale, passo))))].join(' · ')
    return {
      chiave: chiaveGruppo(group), nome: nomeGruppo(group), tipo: group.type,
      etichetta: group.label?.replace('CIR-', '').replace('SS-', '') || '', reps, fatti, totale: quanti,
    }
  })
  // Cambiando esercizio si riparte dalla prima persona.
  const scegliEsercizio = chiave => {
    setScelto(chiave)
    setElencoAperto(false)
    if (elencoRef.current) elencoRef.current.scrollTop = 0
  }

  // In cima al gruppo: il nome grande e le ripetizioni di questa settimana,
  // scritte una volta sola invece che sotto ogni nome. Con una persona sola
  // a destra c'è il suo ⋯ (le note e i mezzi chili).
  const renderTestaGruppo = (group, persona = null) => (
    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '10px', margin: '4px 0 10px' }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        {group.type === 'superset' && (
          <div style={{ ...tipoGruppo, color: 'var(--accento)' }}><Icona nome="superserie" size={15} /> SUPERSERIE</div>
        )}
        {group.type === 'circuit' && (
          <div style={{ ...tipoGruppo, color: 'var(--circuito)' }}><Icona nome="circuito" size={15} /> CIRCUITO {group.label.replace('CIR-', '')} · {group.exercises[0]?.reps_c} GIRI</div>
        )}
        <h2 style={titoloGruppo}>{nomeGruppo(group).toUpperCase()}</h2>
      </div>
      {/* Durata, riposo e giri sono già nel database: il pulsante compare
          solo se la durata è interpretabile. */}
      {group.type === 'circuit' && secondiDaTesto(group.exercises[0]?.reps_a) && (
        <button type="button" onClick={() => setTimer(group)} style={pulsanteTimer}>
          <Icona nome="gioca" size={16} /> TIMER
        </button>
      )}
      {group.type !== 'circuit' && group.exercises.length === 1 && (
        <div style={{ ...titoloGruppo, color: 'var(--accento)', flexShrink: 0 }}>{scriviReps(repsPerSettimana(group.exercises[0], settimana, totale, passo))}</div>
      )}
      {persona && (
        <MenuPuntini orizzontale etichetta={`Dettagli e nota di ${nomeCompleto(persona)}`} voci={[
          { icona: 'nota', testo: 'Dettagli e nota', azione: () => setEditModal({ client: persona, group }) },
        ]} />
      )}
    </div>
  )

  /**
   * Una persona su un esercizio: la linea delle settimane, il «PREC.» da
   * toccare per rifare lo stesso peso, e il peso di oggi grande in mezzo ai
   * tasti − e +.
   *
   * I tasti sono alti 60 pixel e larghi 76: prima erano 44×44 e stavano in
   * fila con tutto il resto, piccoli. Il numero si tocca e apre i dettagli
   * (mezzi chili e nota).
   */
  const renderPeso = (client, group, ex) => {
    const { currentKg, prevKg, prevReps, daPrima } = getLoadInfo(client, ex)
    const chiave = `${client.id}_${ex.id}_${settimana}`
    // Un carico di 0 kg (corpo libero, macchina assistita) è un dato vero.
    const diff = (currentKg !== undefined && prevKg !== undefined) ? parseFloat((currentKg - prevKg).toFixed(2)) : null
    const massimo = record[`${client.id}_${ex.exercise_id}`]
    const eRecord = currentKg !== undefined && massimo !== undefined && currentKg >= massimo && currentKg > 0
    const passoEx = passi[ex.exercise_id] || 1
    const uguale = currentKg !== undefined && prevKg !== undefined && parseFloat(currentKg) === parseFloat(prevKg)
    const massimale = massimali[`${client.id}_${ex.exercise_id}`]
    return (
      <div key={ex.id} style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: '10px', borderRadius: '12px' }}>
        {salvati[chiave] > 0 && <span key={salvati[chiave]} className="lampo-salvato" aria-hidden="true" />}
        {group.exercises.length > 1 && (
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', minWidth: 0 }}>
            <span style={nomeEsercizio}>{ex?.exercises?.name?.toUpperCase() ?? ''}</span>
            {group.type !== 'circuit' && (
              <span style={{ color: 'var(--testo-chiaro)', fontSize: '16px', fontFamily: 'Barlow Condensed, sans-serif', fontWeight: '700', flexShrink: 0 }}>
                × {repsPerSettimana(ex, settimana, totale, passo)}
              </span>
            )}
          </div>
        )}

        {/* Senza un peso di prima non c'è niente da rifare né da disegnare:
            la riga c'è solo se c'è un massimale, e sotto il trattino si
            legge «da segnare». */}
        {(prevKg !== undefined || massimale) && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {/* Col massimale accanto la linea si stringe: PREC. resta su una riga. */}
          {prevKg !== undefined && <MiniLinea punti={andamentoPersona(loads, client.id, ex.id, settimana)} settimana={settimana} larghezza={massimale ? 60 : undefined} />}
          {prevKg !== undefined && (
            // Il peso della volta prima, con le ripetizioni di quella volta
            // («PREC. 4x6 · 20 kg»): si tocca e diventa quello di oggi.
            // Arancione se viene dalla scheda prima.
            <button type="button" onClick={() => usaPrecedente(client, ex, prevKg)}
              title={daPrima ? `Ultimo carico nella scheda «${daPrima.scheda}», settimana ${daPrima.settimana}` : undefined}
              aria-label={`Rifai il peso della volta prima: ${prevReps ? `${prevReps}, ` : ''}${prevKg} chili`}
              style={{
                ...pulsantePrec,
                background: daPrima ? 'var(--acc-fondo-forte)' : 'var(--sup-alta)',
                border: `1px solid ${daPrima ? 'var(--acc-bordo-forte)' : 'var(--bordo-forte)'}`,
              }}>
              <span style={{ fontSize: '13px', fontWeight: '800', letterSpacing: '0.5px', whiteSpace: 'nowrap', color: daPrima ? 'var(--accento)' : 'var(--testo-chiaro)' }}>
                {daPrima ? 'SCHEDA PREC.' : 'PREC.'}
              </span>
              {prevReps && (<>
                <span style={{ fontSize: '17px', fontWeight: '800', color: '#fff' }}>{prevReps}</span>
                <span aria-hidden="true" style={{ fontSize: '14px', fontWeight: '700', color: 'var(--testo-medio)' }}>·</span>
              </>)}
              <span style={{ fontSize: '19px', fontWeight: '800', color: '#fff' }}>{prevKg}</span>
              <span style={{ fontSize: '13px', fontWeight: '600', color: 'var(--testo-chiaro)' }}>kg</span>
              <span aria-hidden="true" style={{ display: 'flex', marginLeft: '2px', color: uguale ? 'var(--ok)' : 'var(--accento)' }}>
                {uguale ? <Icona nome="spunta" size={17} spessore={2.6} /> : <span style={{ fontSize: '17px', fontWeight: '800' }}>↵</span>}
              </span>
            </button>
          )}
          {massimale && <RiquadroMassimale {...massimale} />}
        </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button type="button" onClick={() => modificaCarico(client, ex, -passoEx)}
            aria-label={`Meno ${scriviPasso(passoEx)} chili`} style={tastoGrande}>
            −{scriviPasso(passoEx)}
          </button>
          <button type="button" onClick={() => setEditModal({ client, group })}
            aria-label={`Peso di oggi: ${currentKg !== undefined ? `${currentKg} chili` : 'da segnare'}. Tocca per mezzi chili e note`}
            style={numeroPeso}>
            <span style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: '4px' }}>
              <span key={saltelli[chiave] || 0} className={saltelli[chiave] ? 'salto' : undefined}
                style={{ fontFamily: 'Barlow Condensed, sans-serif', fontSize: '46px', fontWeight: '900', lineHeight: 1, color: currentKg !== undefined ? '#fff' : 'var(--testo-fioco)' }}>
                {currentKg !== undefined ? currentKg : '—'}
              </span>
              {currentKg !== undefined && <span style={{ fontSize: '15px', color: 'var(--testo-chiaro)' }}>kg</span>}
            </span>
            <span style={{ display: 'block', minHeight: '18px', marginTop: '2px', fontFamily: 'Barlow Condensed, sans-serif', fontSize: '15px', fontWeight: '800' }}>
              {eRecord ? (
                <span title="Massimo di sempre su questo esercizio"
                  key={recordAppena[`${client.id}_${ex.exercise_id}`] || 0}
                  className={recordAppena[`${client.id}_${ex.exercise_id}`] ? 'record-entra' : undefined}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: 'var(--attenzione)' }}>
                  <Icona nome="record" size={15} /> RECORD
                </span>
              ) : diff !== null && diff !== 0 ? (
                <span style={{ color: diff > 0 ? 'var(--ok)' : 'var(--errore)' }}>{diff > 0 ? `↑ +${diff}` : `↓ ${diff}`}</span>
              ) : currentKg === undefined ? (
                <span style={{ color: 'var(--testo-debole)', fontWeight: '600', fontFamily: 'Barlow, sans-serif', fontSize: '14px' }}>da segnare</span>
              ) : null}
            </span>
          </button>
          <button type="button" onClick={() => modificaCarico(client, ex, passoEx)}
            aria-label={`Più ${scriviPasso(passoEx)} chili`} style={{ ...tastoGrande, ...tastoPiu }}>
            +{scriviPasso(passoEx)}
          </button>
        </div>
      </div>
    )
  }

  // La card di una persona su un gruppo: nome, il ⋯ con dettagli e frecce,
  // un blocco di pesi per esercizio (due in una superserie), le note.
  const renderPersona = (client, group, { nonPrevisto = false, indice = 0 } = {}) => (
    <article key={client.id} data-scivola={`${chiaveGruppo(group)}:${client.id}`}
      style={{ ...cardPersona, opacity: nonPrevisto ? 0.45 : 1 }}>
      {!unaPersona && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            {/* Il nome si tocca e porta alla scheda della persona. Cognome
                prima, come ovunque nell'app: l'ordine si vede. */}
            <button type="button" onClick={() => navigate('athlete-profile', { client })} style={nomePersona}>
              {nomeCompleto(client)}
            </button>
            <NotaPersona nota={client.nota} />
            {etichettaGiorni(giorniPersone[client.id]) && (
              <span title="I giorni che fa di questa scheda" style={distintivoGiorni}>{etichettaGiorni(giorniPersone[client.id])}</span>
            )}
          </div>
          {/* Dettagli e frecce stanno qui dentro: sulla riga restano solo i
              pesi, e spostando un nome non si rischia di toccare un carico. */}
          <MenuPuntini orizzontale etichetta={`Altro per ${nomeCompleto(client)}`} voci={[
            { icona: 'nota', testo: 'Dettagli e nota', azione: () => setEditModal({ client, group }) },
            spostabili && !nonPrevisto && indice > 0 && { icona: 'su', testo: 'Sposta più su', azione: () => spostaPersona(client, -1, previsti) },
            spostabili && !nonPrevisto && indice < previsti.length - 1 && { icona: 'giu', testo: 'Sposta più giù', azione: () => spostaPersona(client, +1, previsti) },
          ]} />
        </div>
      )}

      {group.exercises.map(ex => renderPeso(client, group, ex))}

      {/* Note, visibili senza dover aprire niente: se una coach ha annotato
          «sente la spalla» serve che si veda mentre guarda la scheda. */}
      {group.exercises
        .filter(ex => notes[`${client.id}_${ex.id}`])
        .map(ex => (
          <div key={`nota-${ex.id}`} style={notaVisibile}>
            <Icona nome="nota" size={17} style={{ color: 'var(--attenzione)', marginTop: '1px' }} />
            <div style={{ minWidth: 0 }}>
              {group.exercises.length > 1 && (
                <span style={{ color: 'rgba(234,179,8,0.8)', fontSize: '13px', fontFamily: 'Barlow Condensed, sans-serif', fontWeight: '700', letterSpacing: '0.5px', marginRight: '5px' }}>
                  {ex?.exercises?.name?.split(' ')[0]?.toUpperCase() ?? ''}
                </span>
              )}
              <span style={{ color: 'var(--testo-forte)', fontSize: '15px', lineHeight: 1.35 }}>{notes[`${client.id}_${ex.id}`]}</span>
            </div>
          </div>
        ))}
    </article>
  )

  // Il gruppo scelto: il titolo, e sotto le persone.
  // Sul telefono nome e ripetizioni stanno già nel pulsante grande in cima:
  // qui resta solo il TIMER, se è un circuito.
  const renderCorpo = (group, { conTitolo = true } = {}) => (
    <section aria-label={nomeGruppo(group)}>
      {conTitolo ? renderTestaGruppo(group) : group.type === 'circuit' && secondiDaTesto(group.exercises[0]?.reps_a) && (
        <button type="button" onClick={() => setTimer(group)} style={{ ...pulsanteTimer, width: '100%', justifyContent: 'center', marginBottom: '10px' }}>
          <Icona nome="gioca" size={18} /> TIMER DEL CIRCUITO
        </button>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {inOrdine.map((client, indice) => (
          <Fragment key={client.id}>
            {indice === previsti.length && (
              <div style={separatoreNonPrevisti}>OGGI NON PREVISTI · {altri.length}</div>
            )}
            {renderPersona(client, group, { nonPrevisto: indice >= previsti.length, indice })}
          </Fragment>
        ))}
      </div>
    </section>
  )

  return (
    <div style={incorporato ? pannello : affiancato ? { ...page, maxWidth: 'var(--colonna-larga)' } : page}>
      {!incorporato && (
        <TopBar title={turn.name} subtitle={`${sottotitolo || cycle.name} · ${testoSettimana}`} onBack={goBack}
          destra={!inCaricamento && conteggio.totale > 0 ? <Anello fatti={conteggio.fatti} totale={conteggio.totale} /> : null} />
      )}
      {/* I giorni e la settimana stanno già in cima all'elenco di sinistra:
          ripeterli qui accanto sarebbe la stessa cosa scritta due volte. */}
      {unaPersona && (
        <button type="button" onClick={() => navigate('athlete-profile', { client: unaPersona })}
          style={testataPersona}>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'block', fontFamily: 'Barlow Condensed, sans-serif', fontSize: '22px', fontWeight: '900', color: '#fff', letterSpacing: '0.5px' }}>
              {nomeCompleto(unaPersona)}
              {etichettaGiorni(giorniPersone[unaPersona.id]) && (
                <span style={distintivoGiorni}>{etichettaGiorni(giorniPersone[unaPersona.id])}</span>
              )}
            </span>
            <span style={{ display: 'block', color: 'var(--testo-medio)', fontSize: '14px', marginTop: '2px' }}>
              {cycle.name} · {testoSettimana}
            </span>
          </span>
          <Icona nome="avanti" size={20} style={{ color: 'var(--testo-fioco)' }} />
        </button>
      )}

      {!incorporato && (<>
      {/* Le schede del turno sopra i giorni: un tocco e si passa all'altra.
          Linguette di solo testo su una fascia scura, con quella aperta
          sottolineata in arancione. Con una scheda sola non c'è. */}
      {schedeTurno.length > 1 && (
        <div style={{ background: '#050505', borderBottom: '1px solid var(--sup-alta)', flexShrink: 0 }}>
          <div role="tablist" aria-label="Schede del turno" style={{ display: 'flex', overflowX: 'auto', padding: '0 8px' }}>
            {schedeTurno.map(s => {
              const attiva = s.id === cycle.id
              return (
                <button key={s.id} type="button" role="tab" aria-selected={attiva} onClick={() => cambiaScheda(s)} style={{
                  flex: schedeTurno.length <= 3 ? '1 1 0' : '0 0 auto', minWidth: 0,
                  padding: '13px 10px 11px', background: 'none', border: 'none',
                  borderBottom: `3px solid ${attiva ? 'var(--accento)' : 'transparent'}`,
                  color: attiva ? '#fff' : 'var(--testo-medio)',
                  fontFamily: 'Barlow Condensed, sans-serif', fontSize: '17px', fontWeight: attiva ? '800' : '600', letterSpacing: '0.3px',
                  whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', cursor: 'pointer',
                }}>{s.name}</button>
              )
            })}
          </div>
        </div>
      )}
      {/* I giorni: un interruttore a pastiglie, quello scelto pieno. */}
      {elencoGiorni(cycle).length > 1 && (
        <div style={{ padding: '10px 16px 0', flexShrink: 0 }}>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${elencoGiorni(cycle).length}, minmax(0, 1fr))`, gap: '4px', background: 'var(--sup)', borderRadius: 'var(--r-pulsante)', padding: '4px' }}>
            {elencoGiorni(cycle).map(d => (
              <button key={d} type="button" aria-pressed={day === d} onClick={() => setDay(d)} style={{
                minHeight: '46px', borderRadius: '11px', border: 'none', cursor: 'pointer',
                fontFamily: 'Barlow Condensed, sans-serif', fontSize: '18px', fontWeight: '800', letterSpacing: '1px',
                background: day === d ? 'var(--accento)' : 'transparent',
                color: day === d ? '#fff' : 'var(--testo-medio)',
              }}>{etichettaGiorno(d, giorniDi(cycle))}</button>
            ))}
          </div>
        </div>
      )}

      {/* Scheda finita ma ancora aperta: i pesi vanno in una settimana in
          più (vedi settimanaVera). Da qui si prepara la nuova con un tocco. */}
      {finita && (
        <div role="status" style={strisciaFinita}>
          <Icona nome="bandiera" size={20} style={{ color: 'var(--attenzione)', marginTop: '1px' }} />
          <span style={{ flex: 1, minWidth: 0, color: 'var(--testo-forte)', fontSize: '14px', lineHeight: 1.35 }}>
            <strong style={{ color: 'var(--attenzione)', fontFamily: 'Barlow Condensed, sans-serif', fontSize: '15px', letterSpacing: '1px' }}>SCHEDA FINITA</strong>
            {' '}· La {totale} era l&apos;ultima settimana: i pesi di oggi si salvano a parte, come settimana {settimana}.
          </span>
          {!soloAtleti?.length && (
            <button type="button" onClick={() => setNuovaDaQui(true)} style={pulsanteNuova}>NUOVA ›</button>
          )}
        </div>
      )}
      </>)}

      {/* Le linguette degli esercizi restano ferme in alto: si cambia
          esercizio senza tornare su. */}
      {!inCaricamento && !unaPersona && !affiancato && groups.length > 0 && (
        <div style={{ padding: '12px 16px 4px', flexShrink: 0 }}>
          <SceltaEsercizio voci={voci} scelta={sceltoKey} onScegli={scegliEsercizio} onApriElenco={() => setElencoAperto(true)} />
        </div>
      )}

      {/* Sul tablet sdraiato: a sinistra gli esercizi del giorno, a destra
          le persone con i loro pesi. Ogni colonna scorre per conto suo.
          Fino al 7/12/2026 scorrevano insieme, con l'elenco «appiccicato» in
          alto: su un iPad da 1024×768 con sei o sette esercizi gli ultimi
          restavano sotto il bordo, e per arrivarci scorrevano via anche le
          persone (segnalazione di Manu, «Scrolling»). */}
      {!inCaricamento && !unaPersona && affiancato && groups.length > 0 ? (
        <div style={dueColonne}>
          <div style={colonnaEsercizi} data-scorre>
            <ElencoEsercizi voci={voci} scelta={sceltoKey} onScegli={scegliEsercizio} />
            <div style={{ height: '20px' }} />
          </div>
          <div style={colonnaPersone} ref={elencoRef} data-scorre>
            {gruppoScelto && renderCorpo(gruppoScelto)}
            {!soloAtleti && <OspitiDelGiorno turn={turn} navigate={navigate} />}
            <div style={{ height: '20px' }} />
          </div>
        </div>
      ) : (
      <div style={scroll} ref={elencoRef}>
        {inCaricamento && <ScheletroElenco righe={4} />}
        {!inCaricamento && exercises.length === 0 && (
          <div style={{ color: 'var(--testo-debole)', fontSize: '15px', textAlign: 'center', padding: '32px', border: '1px dashed var(--bordo)', borderRadius: 'var(--r-card)' }}>
            Nessun esercizio per il Giorno {day}.
          </div>
        )}

        {/* Una persona sola (vista per atleta): tutti i suoi esercizi, uno
            sotto l'altro. */}
        {!inCaricamento && unaPersona && groups.map(group => (
          <section key={chiaveGruppo(group)} aria-label={nomeGruppo(group)} style={{ marginBottom: '16px' }}>
            {renderTestaGruppo(group, unaPersona)}
            {renderPersona(unaPersona, group)}
          </section>
        ))}

        {!inCaricamento && !unaPersona && !affiancato && gruppoScelto && renderCorpo(gruppoScelto, { conTitolo: false })}

        {/* Dentro la scheda di una singola persona non si aggiungono ospiti:
            si è già dentro a qualcuno. */}
        {!soloAtleti && <OspitiDelGiorno turn={turn} navigate={navigate} />}
        <div style={{ height: '20px' }} />
      </div>
      )}

      {timer && <Suspense fallback={null}><TimerCircuito group={timer} onClose={() => setTimer(null)} /></Suspense>}

      {editModal && (
        <LoadModal
          client={editModal.client}
          group={editModal.group}
          loads={loads}
          precedenti={precedenti}
          massimali={massimali}
          notes={notes}
          settimana={settimana}
          totale={totale}
          passo={passo}
          onSave={(updates) => saveLoads(editModal.client.id, settimana, updates)}
          onClose={() => setEditModal(null)}
        />
      )}

      {elencoAperto && (
        <FoglioEsercizi voci={voci} scelta={sceltoKey} giorno={etichettaGiorno(day, giorniDi(cycle))}
          onScegli={scegliEsercizio} onChiudi={() => setElencoAperto(false)} />
      )}

      {nuovaDaQui && (
        <NuovaDaFinita scheda={cycle} persone={clients.length}
          onChiudi={() => setNuovaDaQui(false)}
          onFatta={(nuova, { modifica }) => {
            setNuovaDaQui(false)
            if (modifica) { navigate('cycle-form', { turnId: nuova.turn_id, cycleId: nuova.id }); return }
            // Si resta nel turno, sulla scheda nuova: la vecchia è completata.
            setSchedeTurno(prima => [nuova, ...prima.filter(s => s.id !== cycle.id)])
            setSchedaScelta(nuova)
            setDay(1)
          }} />
      )}

      <BottomNav active="home" navigate={navigate} goHome={goHome} />
    </div>
  )
}

/**
 * Il massimale della persona su questo esercizio, accanto a PREC: solo da
 * leggere, niente da toccare. Si segna e si cambia dal profilo.
 */
function RiquadroMassimale({ kg, data }) {
  return (
    <div title={`Massimale del ${scriviData(data)}`} style={riquadroMassimale}>
      <span style={{ fontSize: '12px', fontWeight: '800', letterSpacing: '0.5px', color: 'var(--testo-debole)' }}>MASSIMALE</span>
      <span style={{ display: 'flex', alignItems: 'baseline', gap: '3px' }}>
        <span style={{ fontSize: '20px', fontWeight: '900', color: '#fff', lineHeight: 1.05 }}>{scriviKg(kg)}</span>
        <span style={{ fontSize: '13px', fontWeight: '600', color: 'var(--testo-chiaro)' }}>kg</span>
      </span>
    </div>
  )
}

/** «5x5» → «5 × 5»: le ripetizioni scritte grandi, in cima all'esercizio. */
function scriviReps(testo) {
  return String(testo ?? '').replace(/(\d)\s*[x×]\s*(\d)/i, '$1 × $2')
}

function LoadModal({ client, group, loads, precedenti = {}, massimali = {}, notes, settimana, totale, passo, onSave, onClose }) {
  const week = settimana

  const [kgMap, setKgMap] = useState(() => {
    const m = {}
    group.exercises.forEach(ex => {
      // Vuoto, non zero, se questa settimana non c'è ancora un carico: lo
      // zero è un dato (corpo libero), il vuoto vuol dire «non segnato».
      const v = parseFloat(loads[`${client.id}_${ex.id}_${week}`])
      m[ex.id] = Number.isFinite(v) ? v : ''
    })
    return m
  })

  const [noteMap, setNoteMap] = useState(() => {
    const m = {}
    group.exercises.forEach(ex => { m[ex.id] = notes?.[`${client.id}_${ex.id}`] ?? '' })
    return m
  })

  // Il carico della volta prima: in questa scheda, o — alla prima
  // settimana di una scheda nuova — l'ultimo della scheda prima.
  function getPrevLoad(ex) {
    for (let w = week - 1; w >= 1; w--) {
      const kg = loads[`${client.id}_${ex.id}_${w}`]
      if (kg !== undefined) return { kg, reps: repsPerSettimana(ex, w, totale, passo) }
    }
    const prima = precedenti[`${client.id}_${ex.exercise_id}`]
    return prima ? { kg: prima.kg, reps: prima.reps ?? null, scheda: prima.scheda } : null
  }

  const change = (exId, delta) => {
    // Campo vuoto: si parte dal carico della volta prima, come nella lista.
    const ex = group.exercises.find(e => e.id === exId)
    const precedente = parseFloat(ex ? getPrevLoad(ex)?.kg : NaN)
    setKgMap(prev => {
      // prev[exId] può essere la stringa '' o '.' quando il coach svuota il campo
      // per riscriverlo: sommarci un numero dava concatenazione e poi crash.
      const attuale = parseFloat(prev[exId])
      const base = Number.isFinite(attuale) ? attuale : Number.isFinite(precedente) ? precedente : 0
      return { ...prev, [exId]: Math.max(0, parseFloat((base + delta).toFixed(2))) }
    })
  }

  const handleManualInput = (exId, val) => {
    const n = parseFloat(val)
    if (!isNaN(n) && n >= 0) setKgMap(prev => ({ ...prev, [exId]: n }))
    else if (val === '' || val === '.') setKgMap(prev => ({ ...prev, [exId]: val }))
  }

  // Una nota che c'era e che è stata svuotata, al salvataggio viene
  // cancellata. Prima succedeva senza dirlo: qui si chiede conferma, con il
  // testo che sta per sparire sotto gli occhi.
  const [noteDaCancellare, setNoteDaCancellare] = useState(null)

  const handleSave = (confermato = false) => {
    const svuotate = group.exercises.filter(ex =>
      (notes?.[`${client.id}_${ex.id}`] ?? '').trim() && !String(noteMap[ex.id] ?? '').trim())
    if (svuotate.length && !confermato) {
      setNoteDaCancellare(svuotate.map(ex =>
        `la nota${group.exercises.length > 1 ? ` su ${ex?.exercises?.name ?? 'questo esercizio'}` : ''}: «${notes[`${client.id}_${ex.id}`].trim()}»`))
      return
    }
    onSave(group.exercises.map(ex => ({
      cycleExId: ex.id,
      // null = campo vuoto: non si salva nessun carico per questo esercizio.
      kg: Number.isFinite(parseFloat(kgMap[ex.id])) ? parseFloat(kgMap[ex.id]) : null,
      nota: noteMap[ex.id] ?? '',
    })))
  }

  return (
    <div className="foglio-entra" style={{ position: 'absolute', bottom: 0, left: 0, right: 0, background: 'var(--superficie-modale)', borderTop: '1px solid var(--bordo)', borderRadius: '16px 16px 0 0', padding: '20px 16px 32px', zIndex: 50, maxHeight: altezzaSchermo(85), overflowY: 'auto' }}>
      <div style={{ fontFamily: 'Barlow Condensed, sans-serif', fontSize: '24px', fontWeight: '900', color: '#fff', letterSpacing: '0.5px', marginBottom: '2px' }}>
        {/* Cognome prima, come nell'elenco da cui si arriva qui: toccare
            «Esposito Vincenzo» e ritrovarsi «VINCENZO ESPOSITO» in testa fa
            dubitare di aver aperto la persona giusta. */}
        {client?.surname?.toUpperCase()} {client?.name?.toUpperCase()}
      </div>
      <div style={{ color: 'var(--testo-debole)', fontSize: '13px', marginBottom: (group.type === 'superset' || group.type === 'circuit') ? '4px' : '16px' }}>
        {group.type === 'circuit'
          ? <span style={{ color: 'var(--circuito)' }}><IconaTesto nome="circuito" size={14} />Circuito · {group.exercises[0]?.reps_c} giri</span>
          : <span>Settimana {week} · {repsPerSettimana(group.exercises[0], week, totale, passo)}</span>
        }
      </div>
      {group.type === 'superset' && (
        <div style={{ color: 'var(--accento)', fontSize: '12px', fontWeight: '700', letterSpacing: '2px', fontFamily: 'Barlow Condensed, sans-serif', marginBottom: '16px' }}><IconaTesto nome="superserie" size={14} />SUPERSERIE</div>
      )}
      {group.type === 'circuit' && (
        <div style={{ color: 'var(--circuito)', fontSize: '12px', fontWeight: '700', letterSpacing: '2px', fontFamily: 'Barlow Condensed, sans-serif', marginBottom: '16px' }}><IconaTesto nome="circuito" size={14} />CIRCUITO — inserisci i carichi usati</div>
      )}

      {group.exercises.map(ex => {
        const prev = getPrevLoad(ex)
        const val = kgMap[ex.id]
        const massimale = massimali[`${client.id}_${ex.exercise_id}`]
        return (
          <div key={ex.id} style={{ marginBottom: '14px', background: 'var(--sup)', border: '1px solid var(--sup-alta)', borderRadius: 'var(--r-card)', padding: '14px' }}>
            <div style={{ fontFamily: 'Barlow Condensed, sans-serif', fontSize: '14px', fontWeight: '700', color: 'var(--testo-forte)', letterSpacing: '0.5px', marginBottom: '4px' }}>
              {ex?.exercises?.name?.toUpperCase() ?? ''}
            </div>
            {massimale && (
              <div style={{ color: 'var(--testo-medio)', fontSize: '15px', marginBottom: '8px' }}>
                Massimale <b style={{ color: '#fff', fontFamily: 'Barlow Condensed, sans-serif', fontSize: '18px' }}>{scriviKg(massimale.kg)} kg</b>
                <span style={{ color: 'var(--testo-debole)' }}> · test del {scriviData(massimale.data)}</span>
              </div>
            )}

            {/* Il carico della volta prima. Toccandolo si scrive nel campo:
                per rifare lo stesso peso basta un tocco, invece di + e −. */}
            {prev ? (
              <button type="button" onClick={() => setKgMap(m => ({ ...m, [ex.id]: Number(prev.kg) }))}
                aria-label={`Usa il carico precedente, ${prev.kg} chili`}
                style={{ display: 'inline-flex', alignItems: 'baseline', gap: '6px', flexWrap: 'wrap', minHeight: '44px', background: 'var(--acc-fondo-forte)', border: '1px solid var(--acc-bordo-forte)', borderRadius: '12px', padding: '8px 12px', marginBottom: '12px', cursor: 'pointer', textAlign: 'left' }}>
                <span style={{ color: 'var(--testo-chiaro)', fontSize: '14px', fontFamily: 'Barlow Condensed, sans-serif', fontWeight: '700', letterSpacing: '0.5px' }}>{prev.scheda !== undefined ? 'SCHEDA PREC.' : 'PREC.'}</span>
                <span style={{ color: '#fff', fontSize: '20px', fontFamily: 'Barlow Condensed, sans-serif', fontWeight: '800' }}>{prev.kg} kg</span>
                {prev.reps
                  ? <span style={{ color: 'var(--testo-chiaro)', fontSize: '15px', fontFamily: 'Barlow Condensed, sans-serif' }}>× {prev.reps}</span>
                  : prev.scheda && <span style={{ color: 'var(--testo-chiaro)', fontSize: '15px', fontFamily: 'Barlow Condensed, sans-serif' }}>· {prev.scheda}</span>}
                <span style={{ color: 'var(--accento)', fontSize: '14px', fontFamily: 'Barlow Condensed, sans-serif', fontWeight: '800', letterSpacing: '1px', marginLeft: '4px' }}>USA ↵</span>
              </button>
            ) : (
              <div style={{ height: '4px' }} />
            )}

            {/* KG input */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
              <input
                type="number" value={val} inputMode="decimal"
                placeholder={prev ? String(prev.kg) : '—'}
                onChange={e => handleManualInput(ex.id, e.target.value)}
                style={{ flex: 1, minWidth: 0, background: 'var(--sup-alta)', border: '1px solid var(--bordo-forte)', borderRadius: 'var(--r-pulsante)', padding: '10px', color: '#fff', fontFamily: 'Barlow Condensed, sans-serif', fontSize: '34px', fontWeight: '900', textAlign: 'center', outline: 'none' }}
              />
              <div style={{ fontFamily: 'Barlow Condensed, sans-serif', fontSize: '16px', color: 'var(--testo-debole)', fontWeight: '700' }}>KG</div>
            </div>

            {/* +/- buttons */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '6px' }}>
              {[[-1,'−1'],[-0.5,'−0.5'],[0.5,'+0.5'],[1,'+1']].map(([delta, label]) => (
                <button key={label} onClick={() => change(ex.id, delta)} style={{
                  background: delta > 0 ? 'var(--acc-riempimento)' : 'var(--sup-alta)',
                  border: `1px solid ${delta > 0 ? 'var(--acc-bordo)' : 'var(--bordo)'}`,
                  borderRadius: '12px', minHeight: '50px', padding: '0 4px',
                  color: delta > 0 ? 'var(--accento)' : 'var(--testo-chiaro)',
                  fontFamily: 'Barlow Condensed, sans-serif', fontSize: '19px', fontWeight: '800'
                }}>{label}</button>
              ))}
            </div>

            {/* Nota per questo atleta su questo esercizio. Vale per tutta la
                scheda, non per la singola settimana: il vincolo nel database è
                su (client_id, cycle_exercise_id). */}
            <textarea
              value={noteMap[ex.id] ?? ''}
              onChange={e => setNoteMap(prev => ({ ...prev, [ex.id]: e.target.value }))}
              placeholder="Nota (es. sente la spalla destra, ridurre il ROM)"
              rows={2}
              style={{
                width: '100%', marginTop: '10px', boxSizing: 'border-box',
                background: 'var(--sup)',
                border: `1px solid ${noteMap[ex.id]?.trim() ? 'rgba(234,179,8,0.35)' : 'var(--bordo)'}`,
                borderRadius: '12px', padding: '10px 12px',
                color: '#fff', fontSize: '16px', lineHeight: 1.4,
                outline: 'none', resize: 'vertical', fontFamily: 'inherit',
              }}
            />
          </div>
        )
      })}

      {noteDaCancellare ? (<>
        <AvvisoRosso perdite={noteDaCancellare} />
        <button onClick={() => handleSave(true)} style={{ ...pulsantePrincipale, background: 'rgba(239,68,68,0.9)', fontSize: '18px' }}>
          SÌ, SALVA E CANCELLA {noteDaCancellare.length === 1 ? 'LA NOTA' : 'LE NOTE'}
        </button>
        <button onClick={() => setNoteDaCancellare(null)} style={{ background: 'transparent', border: 'none', color: 'var(--testo-medio)', width: '100%', padding: '10px', fontSize: '14px', marginTop: '4px' }}>
          Torna indietro (la nota resta)
        </button>
      </>) : (
      <button onClick={() => handleSave()} style={pulsantePrincipale}>
        SALVA CARICHI ✓
      </button>
      )}
      <button onClick={onClose} style={pulsanteAnnulla}>
        Annulla
      </button>
    </div>
  )
}

const page = { maxWidth: 'var(--colonna)', marginInline: 'auto', width: '100%', display: 'flex', flexDirection: 'column', height: 'var(--schermo)', background: 'var(--fondo)', overflow: 'hidden', position: 'relative' }
// Incorporata: riempie il riquadro che le danno, senza decidere da sé quanto
// è alta o larga. `relative` resta, perché il pannello dei carichi si
// posiziona rispetto a lei.
const testataPersona = {
  ...comePulsante,
  display: 'flex', alignItems: 'center', gap: '10px', width: '100%',
  padding: '12px 16px', flexShrink: 0, textAlign: 'left', cursor: 'pointer',
  background: 'var(--acc-fondo)', borderBottom: '1px solid var(--acc-riempimento)',
}

const pannello = { display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, background: 'var(--fondo)', overflow: 'hidden', position: 'relative' }
const scroll = { flex: 1, overflowY: 'auto', padding: '10px 16px', WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }
// Tablet sdraiato: le due colonne prendono l'altezza che resta, e scorrono
// ognuna da sola. Sugli iPad da 1024 punti la colonna degli esercizi si
// stringe fino al 40%, la destra resta comoda.
const dueColonne = { flex: 1, minHeight: 0, display: 'flex', gap: '16px', padding: '10px 16px 0' }
const colonnaEsercizi = { width: 'min(300px, 40%)', flexShrink: 0, overflowY: 'auto', WebkitOverflowScrolling: 'touch', touchAction: 'pan-y', overscrollBehavior: 'contain' }
const colonnaPersone = { flex: 1, minWidth: 0, overflowY: 'auto', WebkitOverflowScrolling: 'touch', touchAction: 'pan-y', overscrollBehavior: 'contain' }
// I tasti dei chili: 76×60, il doppio di prima (44×44). Si toccano tutto
// il giorno, spesso senza guardare, e con le mani sudate.
const tastoGrande = {
  width: '76px', height: '60px', flexShrink: 0, borderRadius: 'var(--r-pulsante)',
  background: 'var(--sup-alta)', border: '1px solid var(--bordo-forte)', color: '#fff',
  fontFamily: 'Barlow Condensed, sans-serif', fontSize: '22px', fontWeight: '800', lineHeight: 1,
  display: 'flex', alignItems: 'center', justifyContent: 'center', touchAction: 'manipulation', cursor: 'pointer', padding: 0,
}
const tastoPiu = { background: 'var(--acc-riempimento-forte)', border: '1px solid var(--accento)', color: 'var(--accento)' }
// Il peso di oggi, grande in mezzo ai tasti: si tocca per i dettagli.
const numeroPeso = {
  ...comePulsante, flex: 1, minWidth: 0, minHeight: '60px', textAlign: 'center', cursor: 'pointer', touchAction: 'manipulation',
}
const pulsantePrec = {
  ...comePulsante, flex: 1, minWidth: 0, minHeight: '46px', cursor: 'pointer', borderRadius: '12px', padding: '4px 10px',
  display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'center', columnGap: '5px', rowGap: 0,
  fontFamily: 'Barlow Condensed, sans-serif',
}
const riquadroMassimale = {
  flexShrink: 0, minHeight: '46px', padding: '4px 9px', boxSizing: 'border-box', borderRadius: '12px',
  border: '1px solid var(--bordo)', background: 'var(--sup)',
  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
  fontFamily: 'Barlow Condensed, sans-serif',
}
const cardPersona = {
  background: 'var(--sup)', border: '1px solid var(--sup-alta)', borderRadius: 'var(--r-card)',
  padding: '12px 14px 14px', display: 'flex', flexDirection: 'column', gap: '12px', position: 'relative',
}
const nomePersona = {
  ...comePulsante, fontFamily: 'Barlow Condensed, sans-serif', fontSize: '22px', fontWeight: '800', color: '#fff',
  letterSpacing: '0.3px', cursor: 'pointer', minHeight: '40px', textAlign: 'left', lineHeight: 1.1,
}
const nomeEsercizio = {
  color: 'var(--testo-forte)', fontSize: '15px', fontFamily: 'Barlow Condensed, sans-serif', fontWeight: '800',
  letterSpacing: '0.5px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0,
}
const notaVisibile = {
  display: 'flex', gap: '8px', background: 'rgba(234,179,8,0.07)', border: '1px solid rgba(234,179,8,0.25)',
  borderRadius: '10px', padding: '8px 10px',
}
const titoloGruppo = {
  fontFamily: 'Barlow Condensed, sans-serif', fontSize: '28px', fontWeight: '900', color: '#fff',
  letterSpacing: '0.5px', lineHeight: 1.05, margin: 0,
}
const tipoGruppo = {
  display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '3px',
  fontFamily: 'Barlow Condensed, sans-serif', fontSize: '14px', fontWeight: '800', letterSpacing: '1.5px',
}
const pulsanteTimer = {
  display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0, minHeight: '46px', padding: '0 14px',
  background: 'rgba(59,130,246,0.18)', border: '1px solid rgba(59,130,246,0.5)', borderRadius: '12px',
  color: 'var(--circuito)', fontFamily: 'Barlow Condensed, sans-serif', fontSize: '17px', fontWeight: '800', letterSpacing: '1px',
  touchAction: 'manipulation', cursor: 'pointer',
}
const strisciaFinita = {
  display: 'flex', alignItems: 'flex-start', gap: '10px', margin: '10px 16px 0', padding: '9px 10px 9px 12px', flexShrink: 0,
  borderRadius: '12px', background: 'rgba(234,179,8,0.09)', border: '1px solid rgba(234,179,8,0.4)',
}
const pulsanteNuova = {
  flexShrink: 0, alignSelf: 'center', minHeight: '40px', padding: '0 10px', borderRadius: '10px', cursor: 'pointer',
  background: 'rgba(234,179,8,0.14)', border: '1px solid rgba(234,179,8,0.6)', color: 'var(--attenzione)',
  fontFamily: 'Barlow Condensed, sans-serif', fontSize: '16px', fontWeight: '800', letterSpacing: '0.5px',
}

// Quanto aspetta l'avviso del record dopo l'ultimo salvataggio (che a sua
// volta parte quasi un secondo dopo l'ultimo tocco): il tempo di finire di
// segnare.
const ATTESA_AVVISO = 1500

// «G1 · G3» accanto al nome: i giorni che la persona fa di questa scheda.
const distintivoGiorni = {
  display: 'inline-block', marginLeft: '8px', verticalAlign: 'middle',
  background: 'var(--acc-fondo-forte)', border: '1px solid var(--acc-bordo-forte)', borderRadius: '4px',
  padding: '1px 6px', color: 'var(--accento)',
  fontFamily: 'Barlow Condensed, sans-serif', fontSize: '13px', fontWeight: '800', letterSpacing: '0.5px',
}

// La riga che separa chi oggi è previsto da chi no.
const separatoreNonPrevisti = {
  padding: '10px 2px 0', color: 'var(--testo-medio)',
  fontFamily: 'Barlow Condensed, sans-serif', fontSize: '14px', fontWeight: '800', letterSpacing: '1.5px',
}
