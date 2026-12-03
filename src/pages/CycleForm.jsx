import { comePulsante } from '../lib/stile.js'
import { useState, useEffect, useRef, useCallback, lazy, Suspense } from 'react'
import { flushSync } from 'react-dom'
import { supabase } from '../supabaseClient'
import { run, notifyError, notifyOk } from '../lib/notify'
import { scambiaGiorniDb, scambiaNellaMappa } from '../lib/scambiaGiorni'
import ScambiaGiorni from '../components/ScambiaGiorni'
import { copiaGiorniPersona } from '../lib/giorniPersonaDb'
import { raggruppaEsercizi, oggiLocale, isCircuito } from '../lib/schede'
import { capacita } from '../lib/capacita'
import { conOrdineDelTurno } from '../lib/ordineDb'
import { chiudiRiga } from '../lib/movimento'
import { perditeEsercizioDellaScheda } from '../lib/contaDanni'
import AvvisoRosso from '../components/AvvisoRosso'
import SceltaSettimane from '../components/SceltaSettimane'
import { SETTIMANE_PREDEFINITE, settimaneDi, ogniDi, fasi, etichettaFase, repsDiFase, rimappaCaselle, stessaDivisione, colonneReps } from '../lib/settimane'
import { GIORNI_MAX, GIORNI_MIN, GIORNI_PREDEFINITI, giorniDi, elencoGiorni, giornoValido } from '../lib/giorni'
import { salvaAssegnazioni } from '../lib/assegnazioniDb'
import ScegliPersone, { sceltaValida } from '../components/ScegliPersone'
// Con il parser CSV dietro: pesa solo per chi importa davvero.
const ImportaCsv = lazy(() => import('../components/ImportaCsv'))
import TopBar from '../components/TopBar'
import BottomNav from '../components/BottomNav'
import { Icona, IconaTesto } from '../components/Icone'

// Una riga con day nullo o fuori range faceva crashare l'app
// (map[e.day] undefined) invece di essere semplicemente ignorata.
const GIORNI_TUTTI = Array.from({ length: GIORNI_MAX }, (_, i) => i + 1)
const giornoNoto = d => GIORNI_TUTTI.includes(Number(d))
/** Un contenitore vuoto per ogni giorno possibile: così `exList[d]` c'è sempre. */
const giorniVuoti = () => Object.fromEntries(GIORNI_TUTTI.map(d => [d, []]))


export default function CycleForm({ navigate, goBack, goHome, params }) {
  const { turnId, cycleId, cloneFromId, readOnly } = params
  const [step, setStep] = useState('info')
  const [cycleName, setCycleName] = useState('')
  // oggiLocale e non toISOString: quella è in UTC, e una scheda creata dopo
  // mezzanotte partiva «ieri». Ora che la settimana si calcola da questa data,
  // un giorno di scarto può spostare il cambio di settimana.
  const [startDate, setStartDate] = useState(oggiLocale())
  const [day, setDay] = useState(1)
  const [exList, setExList] = useState(giorniVuoti)
  // Quanti giorni ha questa scheda. Le schede di prima non hanno il numero e
  // valgono tre: identiche a come erano.
  const [giorni, setGiorni] = useState(GIORNI_PREDEFINITI)
  const [giorniAttivi, setGiorniAttivi] = useState(false)
  // Quante settimane dura: la sceglie il coach creando la scheda, e si cambia
  // da MODIFICA in SCHEDE. Le caselle delle ripetizioni la seguono.
  const [settimane, setSettimane] = useState(SETTIMANE_PREDEFINITE)
  const [settimaneAttive, setSettimaneAttive] = useState(false)
  // Ogni quante settimane cambiano le ripetizioni. Una scheda nuova parte da
  // «ogni 2», la progressione di sempre; una di prima senza passo ha le tre
  // fasi automatiche (null). Serve lo script migrazione-progressioni.sql.
  const [ogni, setOgni] = useState(2)
  const [progressioniAttive, setProgressioniAttive] = useState(false)
  const [allExercises, setAllExercises] = useState([])
  const [search, setSearch] = useState('')
  const [showSearch, setShowSearch] = useState(false)
  // Il catalogo esercizi è condiviso fra tutti i coach e cresce a ogni scheda:
  // oltre il centinaio di voci, scorrere per trovare «panca» è il collo di
  // bottiglia. Il gruppo muscolare taglia la lista in un tocco.
  const [gruppoAttivo, setGruppoAttivo] = useState(null)
  const [categorieAttive, setCategorieAttive] = useState(false)
  const [activeGroup, setActiveGroup] = useState(null)
  const [currentCycleId, setCurrentCycleId] = useState(cycleId || null)
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(!!cycleId)
  // A chi va la nuova scheda. null = tutto il turno, che resta la scelta di
  // partenza: chi non tocca niente ottiene quello che otteneva prima.
  const [atletiTurno, setAtletiTurno] = useState([])
  const [scelte, setScelte] = useState(null)
  useEffect(() => {
    capacita().then(async c => {
      setCategorieAttive(c.categorie)
      setGiorniAttivi(c.giorniScheda)
      setSettimaneAttive(c.settimaneScheda)
      setProgressioniAttive(c.progressioni)
      // Solo creando: una scheda esistente si riassegna da MODIFICA nella
      // lista schede, dove stanno già nome e data d'inizio.
      if (!c.assegnazioni || cycleId || !turnId) return
      const { data } = await run(
        await conOrdineDelTurno(supabase.from('clients').select('id, name, surname')
          .eq('turn_id', turnId).eq('is_active', true)),
        'Impossibile caricare le persone del turno.'
      )
      setAtletiTurno(data || [])
    })
  }, [cycleId, turnId])
  const [cloneInfo, setCloneInfo] = useState(null)
  const [editExerciseModal, setEditExerciseModal] = useState(null)
  const [editExerciseName, setEditExerciseName] = useState('')
  const [deleteExConfirm, setDeleteExConfirm] = useState(null)
  // Cosa si perde togliendo quell'esercizio: undefined finché si conta.
  const [perditeEx, setPerditeEx] = useState(undefined)
  const contoPerEx = useRef(null)
  // Spostare un esercizio in un altro giorno chiede conferma. Prima bastava
  // sfiorare G2 o G3 — piccoli, attaccati alla maniglia per trascinare — e
  // l'esercizio spariva dal giorno senza che nessuno se ne accorgesse.
  const [spostaConferma, setSpostaConferma] = useState(null) // { d, idx, a, nome }
  const [mostraImport, setMostraImport] = useState(false)
  // Scambiare due giorni interi: si apre una finestra che mostra cosa va
  // dove, e solo il suo pulsante conferma.
  const [scambioAperto, setScambioAperto] = useState(false)
  const [scambiando, setScambiando] = useState(false)
  const [usoEsercizio, setUsoEsercizio] = useState(null) // in quante schede è usato
  const [collapsedGroups, setCollapsedGroups] = useState({}) // label → bool

  // Drag state
  const [draggingIdx, setDraggingIdx] = useState(null)
  const [dragOverIdx, setDragOverIdx] = useState(null)
  const [gruppoSotto, setGruppoSotto] = useState(null) // etichetta del gruppo sotto il dito
  const rowRefs = useRef({})
  const scrollRef = useRef(null)
  const autoScrollRef = useRef(null)
  const repsTimers = useRef({})
  const repsPending = useRef({})
  const ultimoTocco = useRef({ x: 0, y: 0 })

  useEffect(() => {
    loadExercises()
    if (cycleId) loadExistingCycle()
    if (cloneFromId) loadClonePreview()
  }, [])

  // Se il coach esce dalla pagina subito dopo aver digitato, la scrittura
  // in attesa parte comunque invece di perdersi.
  useEffect(() => () => { Object.keys(repsPending.current).forEach(scriviReps) }, [])

  async function loadExercises() {
    const { data } = await run(
      supabase.from('exercises').select('*').order('name'),
      'Impossibile caricare il catalogo esercizi.'
    )
    setAllExercises((data || []).filter(e => e?.name))
  }

  async function loadClonePreview() {
    // «*» e non le colonne per nome: prima delle migrazioni giorni,
    // settimane e ogni non esistono, e chiederle per nome farebbe fallire
    // tutta la lettura.
    const { data } = await run(
      supabase.from('cycles').select('*').eq('id', cloneFromId).single(),
      'Impossibile leggere la scheda da clonare.'
    )
    setCloneInfo(data)
    if (!data) return
    // La copia parte uguale all'originale: stessi giorni, stessa durata,
    // stesso passo. Il coach cambia solo quello che vuole.
    setGiorni(giorniDi(data))
    setSettimane(settimaneDi(data))
    setOgni(ogniDi(data))
  }

  async function loadExistingCycle(id = cycleId) {
    const { data: cycle } = await run(
      supabase.from('cycles').select('*').eq('id', id).single(),
      'Impossibile caricare la scheda.'
    )
    if (cycle) { setCycleName(cycle.name); setStartDate(cycle.start_date || oggiLocale()); setSettimane(settimaneDi(cycle)); setOgni(ogniDi(cycle)) }
    const { data: exData } = await run(
      supabase.from('cycle_exercises').select('*, exercises(name)').eq('cycle_id', id).order('sort_order'),
      'Impossibile caricare gli esercizi della scheda.'
    )
    if (exData) {
      // Il numero di giorni è quello salvato, ma mai meno del giorno più alto
      // che ha esercizi: se i due numeri non tornassero, una linguetta
      // mancante nasconderebbe del lavoro già fatto senza dirlo a nessuno.
      const piuAlto = Math.max(0, ...(exData || []).map(e => Number(e.day)).filter(giornoNoto))
      const quanti = Math.max(giorniDi(cycle), piuAlto || GIORNI_MIN)
      setGiorni(quanti)
      // Se gli esercizi vanno più in là del numero salvato — succede
      // importando un CSV con il giorno 4 — il numero si allinea anche nel
      // database, altrimenti nella schermata del turno quella linguetta non
      // comparirebbe e la giornata sembrerebbe persa.
      if (quanti > giorniDi(cycle) && (await capacita()).giorniScheda) {
        await run(supabase.from('cycles').update({ giorni: quanti }).eq('id', id),
          'Numero di giorni non allineato.')
      }
      const map = giorniVuoti()
      exData.forEach(e => {
        if (!e.exercises?.name || !giornoNoto(e.day)) return
        map[e.day].push({ id: e.id, exerciseId: e.exercise_id, name: e.exercises.name, repsA: e.reps_a, repsB: e.reps_b, repsC: e.reps_c, fasi: Array.isArray(e.reps_fasi) ? e.reps_fasi : null, supersetGroup: e.superset_group || null })
      })
      setExList(map)
    }
    setLoading(false)
    setStep('exercises')
  }

  async function cloneExercises(newCycleId, sourceCycleId) {
    const { data: srcEx } = await run(
      supabase.from('cycle_exercises').select('*, exercises(name)').eq('cycle_id', sourceCycleId).order('sort_order'),
      'Impossibile leggere la scheda da clonare.'
    )
    if (!srcEx?.length) return
    const map = giorniVuoti()
    // Se il coach ha cambiato durata o passo rispetto all'originale, le
    // caselle si rifanno come in MODIFICA: ogni settimana tiene le
    // ripetizioni che aveva. I circuiti no: le loro tre caselle sono lavoro,
    // pausa e giri, non settimane.
    const prima = { totale: settimaneDi(cloneInfo), ogni: ogniDi(cloneInfo) }
    const dopo = { totale: settimane, ogni: progressioniAttive ? ogni : null }
    const rifai = progressioniAttive && cloneInfo && !stessaDivisione(prima, dopo)
    const inserts = srcEx.filter(e => e.exercises?.name && giornoNoto(e.day)).map((e, i) => ({
      cycle_id: newCycleId, exercise_id: e.exercise_id, day: e.day,
      reps_a: e.reps_a, reps_b: e.reps_b, reps_c: e.reps_c,
      ...(Array.isArray(e.reps_fasi) ? { reps_fasi: e.reps_fasi } : {}),
      ...(rifai && !isCircuito(e.superset_group) ? colonneReps(rimappaCaselle(e, prima, dopo)) : {}),
      sort_order: e.sort_order ?? i, superset_group: e.superset_group || null
    }))
    if (!inserts.length) return
    // Se il coach ha tolto dei giorni ma l'originale ne usava di più, i
    // giorni tornano quanti servono: una linguetta mancante nasconderebbe
    // esercizi copiati senza dirlo a nessuno.
    const piuAlto = Math.max(0, ...inserts.map(e => Number(e.day)))
    if (piuAlto > giorni) {
      setGiorni(piuAlto)
      if (giorniAttivi) await run(supabase.from('cycles').update({ giorni: piuAlto }).eq('id', newCycleId),
        'Numero di giorni non allineato.')
    }
    const { data: inserted } = await run(
      supabase.from('cycle_exercises').insert(inserts).select('*, exercises(name)'),
      'Clonazione non riuscita: gli esercizi non sono stati copiati.'
    )
    inserted?.forEach(e => {
      if (!e.exercises?.name || !giornoNoto(e.day)) return
      map[e.day].push({ id: e.id, exerciseId: e.exercise_id, name: e.exercises.name, repsA: e.reps_a, repsB: e.reps_b, repsC: e.reps_c, fasi: Array.isArray(e.reps_fasi) ? e.reps_fasi : null, supersetGroup: e.superset_group || null })
    })
    setExList(map)
  }

  async function createCycle() {
    if (!cycleName.trim()) return
    setSaving(true)
    const { data } = await run(
      supabase.from('cycles').insert({
        turn_id: turnId, name: cycleName, start_date: startDate, is_active: true,
        // Il numero si scrive solo se la colonna c'è: finché la migrazione non
        // è passata, la scheda nasce come nasceva prima.
        ...(giorniAttivi ? { giorni } : {}),
        ...(settimaneAttive ? { settimane } : {}),
        ...(progressioniAttive ? { ogni } : {}),
      }).select().single(),
      'Scheda non creata. Controlla la connessione e riprova.'
    )
    // Senza questo controllo data era null e `data.id` faceva schermata bianca.
    if (!data) { setSaving(false); return }
    setCurrentCycleId(data.id)
    // Se non passa, la scheda resta valida per tutto il turno — il caso
    // innocuo — e si può correggere da MODIFICA. Il messaggio lo dice run().
    if (scelte !== null) await salvaAssegnazioni(data.id, scelte)
    if (cloneFromId) {
      await cloneExercises(data.id, cloneFromId)
      // Chi fa quali giorni va con la scheda: si cambia solo chi cambia.
      await copiaGiorniPersona(cloneFromId, data.id)
    }
    setSaving(false)
    setStep('exercises')
  }

  /**
   * Cambia quante giornate ha la scheda, e lo salva subito se la scheda
   * esiste già. Se il salvataggio non passa si torna al numero di prima:
   * meglio una linguetta che non compare che una che sparisce al prossimo
   * accesso.
   */
  async function cambiaGiorni(nuovo) {
    const prima = giorni
    const n = Math.min(GIORNI_MAX, Math.max(GIORNI_MIN, nuovo))
    setGiorni(n)
    setDay(d => giornoValido(d, { giorni: n }))
    if (!currentCycleId || !giorniAttivi) return
    const { error } = await run(
      supabase.from('cycles').update({ giorni: n }).eq('id', currentCycleId),
      'Numero di giorni non salvato.'
    )
    if (error) setGiorni(prima)
  }

  function generateLabel(prefix) {
    const existing = new Set(Object.values(exList).flat().map(e => e.supersetGroup).filter(Boolean))
    for (const l of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
      if (!existing.has(`${prefix}-${l}`)) return `${prefix}-${l}`
    }
    return `${prefix}-${Date.now()}`
  }

  async function addExercise(ex) {
    if (!ex?.id) return
    const supersetGroup = activeGroup?.label || null
    const isCircuit = activeGroup?.type === 'circuit'
    const newEx = { exerciseId: ex.id, name: ex.name, repsA: isCircuit ? '30s' : '3x8', repsB: isCircuit ? '15s' : '3x10', repsC: isCircuit ? '3' : '3x12', supersetGroup }
    if (currentCycleId) {
      const { data } = await run(
        supabase.from('cycle_exercises').insert({
          cycle_id: currentCycleId, exercise_id: ex.id, day,
          reps_a: newEx.repsA, reps_b: newEx.repsB, reps_c: newEx.repsC,
          sort_order: exList[day].length, superset_group: supersetGroup
        }).select().single(),
        `Impossibile aggiungere "${ex.name}" alla scheda.`
      )
      // Prima qui si leggeva data.id senza controlli: se l'insert falliva
      // l'app crashava invece di segnalare l'errore.
      if (!data) return
      newEx.id = data.id
    }
    setExList(prev => ({ ...prev, [day]: [...prev[day], newEx] }))
    setShowSearch(false); setSearch('')
  }

  async function addNewExercise(name) {
    const pulito = name.trim()
    if (!pulito) return

    // Se l'esercizio esiste già (anche scritto con maiuscole diverse) riusiamo
    // quello: evita i doppioni nel catalogo e l'insert che falliva sul vincolo
    // di unicità facendo crashare l'app.
    const { data: esistente } = await run(
      supabase.from('exercises').select('*').ilike('name', pulito).limit(1).maybeSingle(),
      'Impossibile consultare il catalogo esercizi.'
    )
    if (esistente) { await addExercise(esistente); return }

    const { data } = await run(
      supabase.from('exercises').insert({ name: pulito }).select().single(),
      `Impossibile creare l'esercizio "${pulito}".`
    )
    if (!data) return
    setAllExercises(prev => [...prev, data].sort((a, b) => a.name.localeCompare(b.name)))
    await addExercise(data)
  }

  // Scrittura delle ripetizioni: prima partiva un UPDATE a ogni tasto premuto
  // ("3x10" = 5 richieste) e una risposta in ritardo poteva sovrascrivere il
  // valore finale. Ora si accumula e si scrive una volta sola.
  function scriviReps(exId) {
    const dati = repsPending.current[exId]
    if (!dati) return
    delete repsPending.current[exId]
    clearTimeout(repsTimers.current[exId])
    run(
      supabase.from('cycle_exercises')
        .update({
          reps_a: dati.repsA, reps_b: dati.repsB, reps_c: dati.repsC,
          // Tutte le caselle stanno in reps_fasi; le prime tre si scrivono
          // ANCHE nelle colonne di sempre, così il CSV e le schede di prima
          // continuano a leggerle.
          ...(dati.fasi ? { reps_fasi: dati.fasi } : {}),
        }).eq('id', exId),
      `Ripetizioni di "${dati.nome}" non salvate.`
    )
  }

  /** Quello che c'è scritto nella casella k, senza ereditare niente. */
  function casella(ex, k) {
    if (Array.isArray(ex.fasi)) return ex.fasi[k] ?? ''
    return [ex.repsA, ex.repsB, ex.repsC][k] ?? ''
  }

  /** Cambia la casella k di un esercizio, e la salva poco dopo. */
  function aggiornaCasella(d, idx, k, val, quante) {
    const ex = exList[d][idx]
    const caselle = Array.from({ length: Math.max(quante, 3) }, (_, i) => casella(ex, i))
    caselle[k] = val
    const updated = {
      ...ex,
      repsA: caselle[0], repsB: caselle[1], repsC: caselle[2],
      ...(progressioniAttive ? { fasi: caselle } : {}),
    }
    setExList(prev => ({ ...prev, [d]: prev[d].map((e, i) => i === idx ? updated : e) }))
    if (!ex.id) return
    repsPending.current[ex.id] = {
      repsA: updated.repsA, repsB: updated.repsB, repsC: updated.repsC,
      fasi: progressioniAttive ? caselle : null, nome: ex.name,
    }
    clearTimeout(repsTimers.current[ex.id])
    repsTimers.current[ex.id] = setTimeout(() => scriviReps(ex.id), 600)
  }

  function updateReps(d, idx, field, val) {
    const ex = exList[d][idx]
    const updated = { ...ex, [field]: val }
    setExList(prev => ({ ...prev, [d]: prev[d].map((e, i) => i === idx ? updated : e) }))
    if (!ex.id) return
    repsPending.current[ex.id] = { repsA: updated.repsA, repsB: updated.repsB, repsC: updated.repsC, nome: ex.name }
    clearTimeout(repsTimers.current[ex.id])
    repsTimers.current[ex.id] = setTimeout(() => scriviReps(ex.id), 600)
  }

  async function moveToDay(fromDay, idx, toDay) {
    const ex = exList[fromDay][idx]
    if (ex.id) {
      const { error } = await run(
        supabase.from('cycle_exercises').update({ day: toDay, sort_order: exList[toDay].length }).eq('id', ex.id),
        `Impossibile spostare "${ex.name}" al Giorno ${toDay}.`
      )
      if (error) return
    }
    // La riga si chiude prima di sparire: si vede che se n'è andata, invece
    // di ritrovarsi con un esercizio in meno senza capire quale.
    const rimetti = fromDay === day ? await chiudiRiga(rowRefs.current[idx]) : () => {}
    flushSync(() => setExList(prev => {
      const fromList = prev[fromDay].filter((_, i) => i !== idx)
      const toList = [...prev[toDay], { ...ex }]
      return { ...prev, [fromDay]: fromList, [toDay]: toList }
    }))
    rimetti()
  }

  async function moveExToGroup(fromIdx, targetGroupLabel) {
    const ex = exList[day][fromIdx]
    setDraggingIdx(null)
    setDragOverIdx(null)
    if (ex.id) {
      const { error } = await run(
        supabase.from('cycle_exercises').update({ superset_group: targetGroupLabel }).eq('id', ex.id),
        `Impossibile spostare "${ex.name}" nel gruppo.`
      )
      if (error) return
    }
    setExList(prev => ({ ...prev, [day]: prev[day].map((e, i) => i === fromIdx ? { ...e, supersetGroup: targetGroupLabel } : e) }))
  }

  async function confermaSpostamento() {
    const { d, idx, a, nome } = spostaConferma
    setSpostaConferma(null)
    // Fra il tocco e la conferma l'elenco non cambia — il foglio copre tutto —
    // ma si controlla lo stesso che in quel posto ci sia ancora lui.
    if (exList[d]?.[idx]?.name !== nome) return
    await moveToDay(d, idx, a)
  }

  /** Scambia tutti gli esercizi dei giorni a e b, dopo la conferma. */
  async function confermaScambio(a, b) {
    // Le ripetizioni appena scritte partono prima: lo scambio non le tocca,
    // ma così niente resta in sospeso mentre i giorni si spostano.
    Object.keys(repsPending.current).forEach(scriviReps)
    setScambiando(true)
    const ids = d => (exList[d] || []).map(e => e.id).filter(Boolean)
    const esito = await scambiaGiorniDb(ids(a), ids(b), a, b)
    setScambiando(false)
    setScambioAperto(false)
    if (esito === 'fatto') {
      setActiveGroup(null)
      setExList(prev => scambiaNellaMappa(prev, a, b))
      notifyOk(`Fatto: Giorno ${a} e Giorno ${b} scambiati.`)
    } else if (esito === 'misto') {
      // A metà strada: si mostra quello che c'è davvero nel database.
      await loadExistingCycle(currentCycleId)
    }
  }

  async function removeExercise(d, idx) {
    const ex = exList[d][idx]
    setDeleteExConfirm({ d, idx, name: ex.name })
    // Togliere un esercizio dalla scheda cancella, a cascata, i carichi che
    // i clienti ci hanno registrato. Prima di chiedere conferma si conta.
    setPerditeEx(ex.id ? undefined : [])
    contoPerEx.current = ex.id
    if (!ex.id) return
    const p = await perditeEsercizioDellaScheda(ex.id)
    // Se nel frattempo si è aperta la conferma di un altro, questo conto non è suo.
    if (contoPerEx.current === ex.id) setPerditeEx(p)
  }

  async function executeRemoveExercise() {
    const { d, idx } = deleteExConfirm
    const ex = exList[d][idx]
    if (ex.id) {
      // client_loads ha ON DELETE CASCADE su cycle_exercises: i carichi
      // registrati per questo esercizio se ne vanno da soli.
      const { error } = await run(
        supabase.from('cycle_exercises').delete().eq('id', ex.id),
        `Impossibile eliminare "${ex.name}".`
      )
      if (error) { setDeleteExConfirm(null); return }
    }
    setDeleteExConfirm(null)
    const rimetti = d === day ? await chiudiRiga(rowRefs.current[idx]) : () => {}
    flushSync(() => setExList(prev => ({ ...prev, [d]: prev[d].filter((_, i) => i !== idx) })))
    rimetti()
  }

  // `exercises` è un catalogo condiviso: rinominare una riga cambia il nome in
  // tutte le schede di tutti i turni, comprese quelle già completate, e riscrive
  // lo storico dell'atleta (che è raggruppato per nome). Prima succedeva in
  // silenzio; ora almeno diciamo quante schede ne saranno toccate.
  useEffect(() => {
    if (!editExerciseModal?.id) { setUsoEsercizio(null); return }
    let annullato = false
    ;(async () => {
      const { count } = await supabase
        .from('cycle_exercises')
        .select('id', { count: 'exact', head: true })
        .eq('exercise_id', editExerciseModal.id)
      if (!annullato) setUsoEsercizio(count ?? 0)
    })()
    return () => { annullato = true }
  }, [editExerciseModal])

  /**
   * Rinomina solo dentro questa scheda: invece di cambiare il nome nella riga
   * condivisa del catalogo, riusa (o crea) un esercizio con il nuovo nome e ci
   * ripunta le righe di QUESTA scheda soltanto. Le altre schede, comprese
   * quelle completate e quelle delle altre coach, restano intatte.
   * Non richiede alcuna modifica allo schema.
   */
  async function rinominaSoloQui() {
    const nuovo = editExerciseName.trim()
    if (!nuovo || !editExerciseModal || !currentCycleId) return
    const vecchioId = editExerciseModal.id

    const { data: esistente } = await run(
      supabase.from('exercises').select('*').ilike('name', nuovo).limit(1).maybeSingle(),
      'Impossibile consultare il catalogo esercizi.'
    )
    let destinazione = esistente
    if (!destinazione) {
      const { data } = await run(
        supabase.from('exercises').insert({ name: nuovo }).select().single(),
        `Impossibile creare l'esercizio "${nuovo}".`
      )
      if (!data) return
      destinazione = data
      setAllExercises(prev => [...prev, data].sort((a, b) => a.name.localeCompare(b.name)))
    }

    if (destinazione.id !== vecchioId) {
      const { error } = await run(
        supabase.from('cycle_exercises').update({ exercise_id: destinazione.id })
          .eq('cycle_id', currentCycleId).eq('exercise_id', vecchioId),
        'Rinomina non riuscita.'
      )
      if (error) return
    }

    setExList(prev => {
      const aggiornato = {}
      for (const d of GIORNI_TUTTI) {
        aggiornato[d] = prev[d].map(ex => ex.exerciseId === vecchioId
          ? { ...ex, exerciseId: destinazione.id, name: destinazione.name }
          : ex)
      }
      return aggiornato
    })
    setEditExerciseModal(null)
  }

  async function saveEditExercise() {
    if (!editExerciseName.trim() || !editExerciseModal) return
    const { error } = await run(
      supabase.from('exercises').update({ name: editExerciseName.trim() }).eq('id', editExerciseModal.id),
      'Nome dell\'esercizio non salvato.'
    )
    if (error) return
    setExList(prev => {
      const updated = {}
      for (const d of GIORNI_TUTTI) {
        updated[d] = prev[d].map(ex => ex.exerciseId === editExerciseModal.id ? { ...ex, name: editExerciseName.trim() } : ex)
      }
      return updated
    })
    setAllExercises(prev => prev.map(e => e.id === editExerciseModal.id ? { ...e, name: editExerciseName.trim() } : e))
    setEditExerciseModal(null)
  }

  // ── Drag & Drop with auto-scroll ──────────────────────────────────────────
  const getIndexFromY = useCallback((y) => {
    const list = exList[day]
    for (let i = 0; i < list.length; i++) {
      const el = rowRefs.current[i]
      if (!el) continue
      if (y < el.getBoundingClientRect().bottom) return i
    }
    return list.length - 1
  }, [exList, day])

  function startAutoScroll(clientY) {
    stopAutoScroll()
    const el = scrollRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const threshold = 80
    let speed = 0
    if (clientY < rect.top + threshold) speed = -6
    else if (clientY > rect.bottom - threshold) speed = 6
    if (speed !== 0) {
      autoScrollRef.current = setInterval(() => {
        el.scrollTop += speed
        setDragOverIdx(getIndexFromY(clientY))
      }, 16)
    }
  }

  function stopAutoScroll() {
    if (autoScrollRef.current) { clearInterval(autoScrollRef.current); autoScrollRef.current = null }
  }

  /**
   * Sposta un esercizio di una posizione, con un tocco.
   *
   * Il trascinamento resta, ma richiede precisione e pazienza: su una lista
   * lunga, con il telefono in mano, è faticoso per chiunque. Due frecce sono
   * noiose e infallibili, e chi ha fretta continua a trascinare.
   */
  async function spostaDi(idx, verso) {
    const destinazione = idx + verso
    const lista = exList[day]
    if (destinazione < 0 || destinazione >= lista.length) return

    const nuova = [...lista]
    ;[nuova[idx], nuova[destinazione]] = [nuova[destinazione], nuova[idx]]
    setExList(prev => ({ ...prev, [day]: nuova }))

    // Solo le due righe scambiate cambiano posizione: due scritture, non N.
    const esiti = await Promise.all(
      [idx, destinazione]
        .filter(i => nuova[i]?.id)
        .map(i => supabase.from('cycle_exercises').update({ sort_order: i }).eq('id', nuova[i].id))
    )
    if (esiti.some(r => r.error)) {
      console.error('spostamento', esiti.filter(r => r.error).map(r => r.error))
      notifyError('Nuovo ordine non salvato. Ricarica la scheda per verificare.')
    }
  }

  function onDragStart(e, idx) {
    e.stopPropagation()
    setDraggingIdx(idx); setDragOverIdx(idx)
  }

  /**
   * Che gruppo c'è sotto il dito, se ce n'è uno.
   *
   * Qui prima c'era un onTouchEnd sull'intestazione del gruppo, e non è MAI
   * stato eseguito: gli eventi touch scattano sull'elemento dove il dito è
   * partito — la maniglia ⠿ — non dove è arrivato. Trascinare un esercizio
   * dentro una superserie sembrava funzionare e non faceva niente.
   * L'unico modo corretto è guardare cosa c'è alle coordinate del dito.
   */
  function gruppoSottoAl(x, y) {
    const el = document.elementFromPoint(x, y)
    return el?.closest?.('[data-gruppo]')?.dataset.gruppo ?? null
  }

  function onDragMove(e) {
    e.preventDefault()
    const t = e.touches[0]
    ultimoTocco.current = { x: t.clientX, y: t.clientY }
    const sopraGruppo = gruppoSottoAl(t.clientX, t.clientY)
    setGruppoSotto(sopraGruppo)
    // Sopra un'intestazione di gruppo non si riordina: si sta scegliendo dove
    // far entrare l'esercizio, e vedere la lista che si riorganizza confonde.
    if (!sopraGruppo) setDragOverIdx(getIndexFromY(t.clientY))
    startAutoScroll(t.clientY)
  }

  async function onDragEnd() {
    stopAutoScroll()
    const { x, y } = ultimoTocco.current
    const gruppo = gruppoSottoAl(x, y)
    setGruppoSotto(null)

    // Rilasciato su un'intestazione di gruppo: l'esercizio ci entra.
    if (gruppo !== null && draggingIdx !== null) {
      const ex = exList[day][draggingIdx]
      if (ex && ex.supersetGroup !== gruppo) {
        await moveExToGroup(draggingIdx, gruppo)
        return
      }
      setDraggingIdx(null); setDragOverIdx(null); return
    }

    if (draggingIdx === null || dragOverIdx === null || draggingIdx === dragOverIdx) {
      setDraggingIdx(null); setDragOverIdx(null); return
    }
    const precedente = exList[day]
    const newList = [...precedente]
    const [moved] = newList.splice(draggingIdx, 1)
    newList.splice(dragOverIdx, 0, moved)
    setExList(prev => ({ ...prev, [day]: newList }))
    setDraggingIdx(null); setDragOverIdx(null)

    // Prima partiva un UPDATE per ogni esercizio della lista, anche per quelli
    // rimasti al loro posto, e nessuno controllava l'esito.
    const daAggiornare = newList
      .map((ex, i) => ({ ex, i }))
      .filter(({ ex, i }) => ex.id && precedente[i]?.id !== ex.id)
    if (!daAggiornare.length) return
    const esiti = await Promise.all(daAggiornare.map(({ ex, i }) =>
      supabase.from('cycle_exercises').update({ sort_order: i }).eq('id', ex.id)
    ))
    const falliti = esiti.filter(r => r.error)
    if (falliti.length) {
      console.error('riordino esercizi', falliti.map(r => r.error))
      notifyError('Nuovo ordine non salvato del tutto. Ricarica la scheda per verificare.')
    }
  }
  // ─────────────────────────────────────────────────────────────────────────

  const getGroups = () => raggruppaEsercizi(exList[day], { indice: true })

  const filtered = allExercises.filter(e =>
    e?.name &&
    e.name.toLowerCase().includes(search.toLowerCase()) &&
    (!gruppoAttivo || e.muscle_group === gruppoAttivo)
  )

  // Solo i gruppi che esistono davvero nel catalogo: se nessuno ha ancora
  // classificato niente, i filtri non compaiono e la schermata resta quella
  // di prima.
  const gruppi = categorieAttive
    ? [...new Set(allExercises.map(e => e?.muscle_group).filter(Boolean))].sort()
    : []

  // "Solo in questa scheda" ha senso soltanto se l'esercizio è davvero usato qui:
  // dal catalogo di ricerca si può rinominare solo globalmente.
  const usatoInQuestaScheda = Boolean(
    currentCycleId && editExerciseModal &&
    Object.values(exList).flat().some(e => e.exerciseId === editExerciseModal.id)
  )

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 'var(--schermo)', background: 'var(--fondo)' }}>
      <div style={{ color: 'var(--accento)', fontFamily: 'Barlow Condensed, sans-serif', fontSize: '20px', letterSpacing: '2px' }}>CARICAMENTO...</div>
    </div>
  )

  if (step === 'info') return (
    <div style={page}>
      <TopBar title="NUOVA SCHEDA" subtitle="Informazioni base" onBack={goBack} />
      <div style={scroll}>
        {cloneInfo && (
          <div style={{ background: 'var(--acc-fondo)', border: '1px solid var(--acc-bordo-tenue)', borderRadius: '6px', padding: '12px 14px', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Icona nome="copia" size={20} style={{ color: 'var(--accento)' }} />
            <div>
              <div style={{ color: 'var(--accento)', fontSize: '13px', fontFamily: 'Barlow Condensed, sans-serif', fontWeight: '700', letterSpacing: '1px' }}>CLONANDO DA</div>
              <div style={{ color: 'var(--testo-forte)', fontSize: '14px', marginTop: '1px' }}>{cloneInfo?.name}</div>
            </div>
          </div>
        )}
        <div style={fieldLabel}>NOME SCHEDA</div>
        <input value={cycleName} onChange={e => setCycleName(e.target.value)} placeholder="es. 4a Scheda Maggio 2026" style={inp} />
        <div style={{ ...fieldLabel, marginTop: '16px' }}>DATA DI INIZIO</div>
        <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} style={inp} />
        {giorniAttivi && (
          <>
            <div style={{ ...fieldLabel, marginTop: '16px' }}>QUANTI GIORNI</div>
            <div style={{ display: 'flex', gap: '6px' }}>
              {GIORNI_TUTTI.map(n => (
                <button key={n} type="button" onClick={() => setGiorni(n)} style={{
                  flex: 1, padding: '12px 0', borderRadius: '4px',
                  border: `1px solid ${giorni === n ? 'var(--accento)' : 'var(--bordo)'}`,
                  background: giorni === n ? 'var(--accento)' : 'var(--sup-alta)',
                  color: giorni === n ? '#fff' : 'var(--testo-chiaro)',
                  fontFamily: 'Barlow Condensed, sans-serif', fontSize: '17px', fontWeight: '800',
                }}>{n}</button>
              ))}
            </div>
            <div style={{ color: 'var(--testo-fioco)', fontSize: '13px', marginTop: '6px' }}>
              Quante volte a settimana si allena. Si può cambiare dopo.
            </div>
          </>
        )}
        {settimaneAttive && (
          <div style={{ marginTop: '16px' }}>
            <SceltaSettimane valore={settimane} onChange={setSettimane}
              ogni={progressioniAttive ? ogni : null} onCambiaOgni={progressioniAttive ? setOgni : undefined} />
          </div>
        )}
        {atletiTurno.length > 0 && (
          <div style={{ marginTop: '22px' }}>
            <ScegliPersone atleti={atletiTurno} scelte={scelte} onChange={setScelte} />
          </div>
        )}
        <button onClick={createCycle} disabled={!cycleName.trim() || saving || !sceltaValida(scelte, atletiTurno)}
          style={{ ...bigBtn, marginTop: '28px', opacity: !cycleName.trim() || !sceltaValida(scelte, atletiTurno) ? 0.3 : 1 }}>
          {saving ? (cloneFromId ? 'CLONO...' : 'CREAZIONE...') : (cloneFromId ? <><IconaTesto nome="copia" />CLONA E INIZIA</> : 'AVANTI → INSERISCI ESERCIZI')}
        </button>
      </div>
      <BottomNav active="cycles" navigate={navigate} goHome={goHome} />
    </div>
  )

  const groups = getGroups()
  const fasiScheda = fasi(settimane, progressioniAttive ? ogni : null)
  // Scambiare ha senso con almeno due giorni e qualcosa da spostare.
  const puoScambiare = giorni > 1 && elencoGiorni({ giorni }).some(d => exList[d]?.length)

  return (
    <div style={{ ...page, position: 'relative' }}>
      <TopBar title={cycleName.toUpperCase()}
        subtitle={`${readOnly ? 'Sola lettura' : 'Gestione esercizi'}${settimaneAttive ? ` · ${settimane} ${settimane === 1 ? 'settimana' : 'settimane'}` : ''}`}
        onBack={goBack} />

      <div style={{ display: 'flex', gap: '6px', padding: '10px 16px', flexShrink: 0, borderBottom: '1px solid var(--sup-alta)' }}>
        {/* Qui le linguette sono corte — G1, G2 — e non «GIORNO 1» come
            nella schermata del turno: in questa riga ci stanno anche il più
            e il meno, e la scritta lunga andava a capo. Nell'editor «G1» è
            già la parola che si usa sui pulsanti per spostare un esercizio
            da un giorno all'altro. */}
        {elencoGiorni({ giorni }).map(d => (
          <button key={d} onClick={() => { setDay(d); setActiveGroup(null) }} style={{
            flex: 1, padding: '9px', borderRadius: '4px', border: 'none',
            fontFamily: 'Barlow Condensed, sans-serif', fontSize: '14px', fontWeight: '700', letterSpacing: '1px',
            background: day === d ? 'var(--accento)' : 'var(--sup)',
            color: day === d ? '#fff' : 'var(--testo-debole)'
          }}>G{d}</button>
        ))}
        {/* Aggiungere un giorno non tocca niente di quello che c'è già.
            Toglierlo compare solo se l'ultimo giorno è vuoto: così il
            pulsante non può far sparire esercizi. */}
        {!readOnly && giorniAttivi && giorni > GIORNI_MIN && exList[giorni]?.length === 0 && (
          <button onClick={() => cambiaGiorni(giorni - 1)} aria-label="Togli l'ultimo giorno"
            style={linguettaPiu}>−</button>
        )}
        {!readOnly && giorniAttivi && giorni < GIORNI_MAX && (
          <button onClick={() => cambiaGiorni(giorni + 1)} aria-label="Aggiungi un giorno"
            style={linguettaPiu}>+</button>
        )}
      </div>

      {!readOnly && exList[day].length > 1 && (
        <div style={{ padding: '5px 16px', background: 'var(--sup-velo)', borderBottom: '1px solid var(--sup)' }}>
          <div style={{ color: 'var(--testo-fioco)', fontSize: '12px', fontFamily: 'Barlow Condensed, sans-serif', letterSpacing: '1px', textAlign: 'center' }}>
            ⠿ TIENI PREMUTO E TRASCINA — SCORRE AUTOMATICAMENTE
          </div>
        </div>
      )}

      <div ref={scrollRef} style={scroll}>
        {groups.length === 0 && (
          <div style={{ color: 'var(--bordo-forte)', fontSize: '14px', textAlign: 'center', padding: '32px', border: '1px dashed var(--sup-alta)', borderRadius: '6px', marginBottom: '12px' }}>
            Nessun esercizio per il Giorno {day}
          </div>
        )}

        {groups.map((group, gi) => {
          const isCircuit = group.type === 'circuit'
          const isSuperSet = group.type === 'superset'
          const isGroup = isCircuit || isSuperSet
          const accent = isCircuit ? 'var(--circuito)' : 'var(--accento)'
          const bgColor = isCircuit ? 'rgba(59,130,246,0.06)' : isSuperSet ? 'var(--acc-velo)' : 'var(--sup)'
          const borderColor = isCircuit ? 'rgba(59,130,246,0.2)' : isSuperSet ? 'var(--acc-riempimento-forte)' : 'var(--sup-alta)'
          const isCollapsed = collapsedGroups[group.label]

          return (
            <div key={gi} style={{ marginBottom: '10px' }}>
              {isGroup && (
                <div
                  onClick={() => draggingIdx === null && setCollapsedGroups(prev => ({ ...prev, [group.label]: !prev[group.label] }))}
                  data-gruppo={group.label}
                  style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: isCollapsed ? '0' : '6px', cursor: 'pointer',
                    background: gruppoSotto === group.label ? `rgba(${isCircuit?'59,130,246':'217,92,26'},0.28)`
                      : draggingIdx !== null ? `rgba(${isCircuit?'59,130,246':'217,92,26'},0.10)` : 'transparent',
                    borderRadius: '4px', padding: draggingIdx !== null ? '4px 6px' : '0',
                    border: draggingIdx !== null ? `${gruppoSotto === group.label ? '2px solid' : '1px dashed'} ${accent}` : 'none',
                  }}>
                  <div style={{ color: accent, fontSize: '12px', fontWeight: '700', letterSpacing: '2px', fontFamily: 'Barlow Condensed, sans-serif' }}>
                    <IconaTesto nome={isCircuit ? 'circuito' : 'superserie'} size={14} />{isCircuit ? 'CIRCUITO' : 'SUPERSERIE'} {group.label.replace('SS-','').replace('CIR-','')}
                  </div>
                  {/* Un gruppo con un esercizio solo è quasi sempre il residuo di
                      una cancellazione: l'etichetta resta attaccata al superstite
                      e nessuno se ne accorge finché non si guarda il database. */}
                  {group.exercises.length === 1 && (
                    <div style={{ color: 'var(--attenzione)', fontSize: '12px', fontFamily: 'Barlow Condensed, sans-serif', fontWeight: '700', letterSpacing: '0.5px', background: 'rgba(234,179,8,0.12)', border: '1px solid rgba(234,179,8,0.3)', borderRadius: '3px', padding: '2px 6px' }}>
                      <IconaTesto nome="attenzione" size={13} />DA SOLO
                    </div>
                  )}
                  <div style={{ flex: 1, height: '1px', background: `${accent}44` }} />
                  <div style={{ color: accent, fontSize: '14px' }}>{isCollapsed ? '▶' : '▼'}</div>
                </div>
              )}

              {!isCollapsed && group.exercises.map((ex) => {
                const isDragging = draggingIdx === ex.idx
                const isOver = dragOverIdx === ex.idx && draggingIdx !== ex.idx
                return (
                  <div key={ex.idx} ref={el => rowRefs.current[ex.idx] = el}
                    style={{
                      background: isDragging ? `rgba(${isCircuit?'59,130,246':'217,92,26'},0.15)` : bgColor,
                      border: isOver ? `2px dashed ${accent}` : `1px solid ${borderColor}`,
                      borderLeft: !isOver && isGroup ? `2px solid ${accent}` : undefined,
                      borderRadius: '6px', padding: '12px 14px', marginBottom: '6px',
                      opacity: isDragging ? 0.5 : 1, transition: 'border 0.1s',
                    }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                      {!readOnly && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '2px', flexShrink: 0 }}>
                          {/* Frecce: noiose e infallibili. Chi ha fretta trascina la maniglia. */}
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                            <button type="button" aria-label={`Sposta ${ex.name} in su`}
                              onPointerUp={e => { e.stopPropagation(); spostaDi(ex.idx, -1) }}
                              disabled={ex.idx === 0}
                              style={{ ...freccia, opacity: ex.idx === 0 ? 0.2 : 1 }}>▲</button>
                            <button type="button" aria-label={`Sposta ${ex.name} in giù`}
                              onPointerUp={e => { e.stopPropagation(); spostaDi(ex.idx, 1) }}
                              disabled={ex.idx === exList[day].length - 1}
                              style={{ ...freccia, opacity: ex.idx === exList[day].length - 1 ? 0.2 : 1 }}>▼</button>
                          </div>
                          <div onTouchStart={e => onDragStart(e, ex.idx)} onTouchMove={onDragMove} onTouchEnd={onDragEnd}
                            style={{ fontSize: '20px', color: 'var(--testo-fioco)', cursor: 'grab', padding: '4px 6px', userSelect: 'none', touchAction: 'none' }}>⠿</div>
                        </div>
                      )}
                      <div style={{ flex: 1, fontFamily: 'Barlow Condensed, sans-serif', fontSize: '16px', fontWeight: '700', color: '#fff', letterSpacing: '0.5px' }}>{ex.name}</div>
                      {!readOnly && (
                        <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                          <button onPointerUp={e => { e.stopPropagation(); setEditExerciseModal({ id: ex.exerciseId, name: ex.name }); setEditExerciseName(ex.name) }}
                            style={{ background: 'var(--sup-alta)', border: '1px solid var(--bordo)', borderRadius: '4px', minWidth: '38px', minHeight: '34px', padding: '4px 8px', color: 'var(--testo-medio)', fontSize: '15px', touchAction: 'manipulation' }}><Icona nome="modifica" size={18} /></button>
                          {elencoGiorni({ giorni }).filter(d => d !== day).map(targetDay => {
                            // Il tasto premuto resta acceso finché il foglio
                            // di conferma è aperto: si vede quale si è toccato.
                            const acceso = spostaConferma?.d === day && spostaConferma?.idx === ex.idx && spostaConferma?.a === targetDay
                            return (
                              <button key={targetDay}
                                onPointerUp={e => { e.stopPropagation(); setSpostaConferma({ d: day, idx: ex.idx, a: targetDay, nome: ex.name }) }}
                                aria-label={`Sposta ${ex.name} al Giorno ${targetDay}`}
                                style={{
                                  background: acceso ? 'var(--accento)' : 'var(--sup-alta)',
                                  border: `1px solid ${acceso ? 'var(--accento)' : 'var(--bordo)'}`,
                                  borderRadius: '4px', padding: '3px 7px', minWidth: '36px', minHeight: '34px',
                                  color: acceso ? '#fff' : 'var(--testo-debole)',
                                  fontFamily: 'Barlow Condensed, sans-serif', fontSize: '12px', fontWeight: '700', lineHeight: 1, touchAction: 'manipulation',
                                }}>
                                G{targetDay}
                              </button>
                            )
                          })}
                          <button onPointerUp={e => { e.stopPropagation(); removeExercise(day, ex.idx) }}
                            aria-label={`Togli ${ex.name} dalla scheda`} style={{ background: 'none', border: 'none', color: 'var(--acc-bordo-marcato)', fontSize: '19px', minWidth: '38px', minHeight: '34px', padding: '4px 6px', touchAction: 'manipulation' }}>✕</button>
                        </div>
                      )}
                    </div>
                    {/* Le ripetizioni si vedono anche in sola lettura: aprendo una
                        scheda completata si va proprio a cercare quelle. Prima
                        restavano solo i nomi degli esercizi. */}
                    {(
                      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${isCircuit ? 3 : Math.min(fasiScheda.length, 4)}, 1fr)`, gap: '6px' }}>
                        {isCircuit
                          ? [['repsA','DURATA'],['repsB','RIPOSO'],['repsC','GIRI']].map(([field, label]) => (
                            <div key={field}>
                              <div style={{ color: 'rgba(59,130,246,0.7)', fontSize: '12px', letterSpacing: '1px', marginBottom: '3px', textAlign: 'center', fontFamily: 'Barlow Condensed, sans-serif' }}>{label}</div>
                              <input value={ex[field]} readOnly={readOnly} onChange={e => updateReps(day, ex.idx, field, e.target.value)} onBlur={() => { if (!readOnly) scriviReps(ex.id) }} style={{ ...repsInp, borderColor: 'rgba(59,130,246,0.2)', ...(readOnly ? soloLettura : null) }} />
                            </div>
                          ))
                          // Una casella per blocco: con 6 settimane 1-2 · 3-4 · 5-6
                          // come sempre; con il passo, tante quanti i blocchi (in
                          // righe da quattro). Vuota, mostra in grigio quello che
                          // eredita dalla casella prima.
                          : fasiScheda.map(f => (
                            <div key={f.indice}>
                              <div style={{ color: 'var(--testo-fioco)', fontSize: '12px', letterSpacing: '1px', marginBottom: '3px', textAlign: 'center', fontFamily: 'Barlow Condensed, sans-serif' }}>{etichettaFase(f)}</div>
                              <input value={casella(ex, f.indice)} readOnly={readOnly}
                                placeholder={f.indice > 0 ? repsDiFase({ reps_fasi: ex.fasi, reps_a: ex.repsA, reps_b: ex.repsB, reps_c: ex.repsC }, f.indice - 1) ?? '' : ''}
                                onChange={e => aggiornaCasella(day, ex.idx, f.indice, e.target.value, fasiScheda.length)}
                                onBlur={() => { if (!readOnly) scriviReps(ex.id) }}
                                style={{ ...repsInp, ...(readOnly ? soloLettura : null) }} />
                            </div>
                          ))
                        }
                      </div>
                    )}
                  </div>
                )
              })}

              {!readOnly && isGroup && !isCollapsed && (
                <button onClick={() => { setActiveGroup({ label: group.label, type: group.type }); setShowSearch(true) }}
                  style={{ width: '100%', borderRadius: '6px', padding: '9px', marginBottom: '4px', fontFamily: 'Barlow Condensed, sans-serif', fontSize: '13px', fontWeight: '700', letterSpacing: '1.5px', background: isCircuit ? 'rgba(59,130,246,0.08)' : 'var(--acc-fondo)', border: `1px dashed ${isCircuit ? 'rgba(59,130,246,0.35)' : 'var(--acc-bordo)'}`, color: accent }}>
                  <IconaTesto nome={isCircuit ? 'circuito' : 'superserie'} size={15} />+ AGGIUNGI A {group.label.replace('SS-','').replace('CIR-','')}
                </button>
              )}
            </div>
          )
        })}

        {!readOnly && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '7px', marginTop: '8px' }}>
            <button onClick={() => { setActiveGroup(null); setShowSearch(true) }} style={{ ...bigBtn, fontSize: '13px', padding: '11px 6px', letterSpacing: '0.5px' }}>+ ESERCIZIO</button>
            <button onClick={() => { setActiveGroup({ label: generateLabel('SS'), type: 'superset' }); setShowSearch(true) }}
              style={{ ...bigBtn, fontSize: '13px', padding: '11px 6px', letterSpacing: '0.5px', background: 'var(--acc-fondo-forte)', border: '1px solid var(--acc-bordo)', color: 'var(--accento)' }}><IconaTesto nome="superserie" size={15} />SUPERSERIE</button>
            <button onClick={() => { setActiveGroup({ label: generateLabel('CIR'), type: 'circuit' }); setShowSearch(true) }}
              style={{ ...bigBtn, fontSize: '13px', padding: '11px 6px', letterSpacing: '0.5px', background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.35)', color: 'var(--circuito)' }}><IconaTesto nome="circuito" size={15} />CIRCUITO</button>
          </div>
        )}

        {!readOnly && currentCycleId && (
          <div style={{ display: 'grid', gridTemplateColumns: puoScambiare ? '1fr 1fr' : '1fr', gap: '7px', marginTop: '10px' }}>
            {/* Qui in fondo, con le altre azioni sulla scheda intera: in alto,
                nella riga dei giorni, non ci starebbe la scritta, e un
                simbolo da solo non si capisce. */}
            {puoScambiare && (
              <button onClick={() => setScambioAperto(true)}
                style={{ ...bigBtn, background: 'transparent', border: '1px solid var(--acc-bordo-forte)', color: 'var(--accento)', fontSize: '13px', letterSpacing: '1px', padding: '13px 6px' }}>
                ⇄ SCAMBIA I GIORNI
              </button>
            )}
            <button onClick={() => setMostraImport(true)}
              style={{ ...bigBtn, background: 'transparent', border: '1px solid var(--bordo-forte)', color: 'var(--testo-chiaro)', fontSize: '13px', letterSpacing: '1px', padding: '13px 6px' }}>
              <IconaTesto nome="carica" size={16} />IMPORTA DA CSV
            </button>
          </div>
        )}

        {!readOnly && exList[day].length > 0 && (
          <button onClick={goBack} style={{ ...bigBtn, marginTop: '10px' }}>✓ SALVA E TORNA</button>
        )}
        <div style={{ height: '24px' }} />
      </div>

      {/* Search overlay */}
      {showSearch && (
        <div style={{ position: 'absolute', inset: 0, background: 'var(--fondo)', zIndex: 50, display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--sup-alta)' }}>
            {activeGroup && (
              <div style={{ color: activeGroup.type === 'circuit' ? 'var(--circuito)' : 'var(--accento)', fontSize: '12px', fontFamily: 'Barlow Condensed, sans-serif', letterSpacing: '1px', marginBottom: '8px', fontWeight: '700' }}>
                <IconaTesto nome={activeGroup.type === 'circuit' ? 'circuito' : 'superserie'} size={14} />{activeGroup.type === 'circuit' ? 'CIRCUITO' : 'SUPERSERIE'} {activeGroup.label.replace('SS-','').replace('CIR-','')}
              </div>
            )}
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <input autoFocus value={search} onChange={e => setSearch(e.target.value)} placeholder="Cerca esercizio..." style={{ ...inp, flex: 1 }} />
              <button onClick={() => { setShowSearch(false); setSearch(''); setActiveGroup(null); setGruppoAttivo(null) }}
                style={{ color: 'var(--testo-medio)', background: 'none', border: 'none', fontSize: '14px', whiteSpace: 'nowrap' }}>Annulla</button>
            </div>

            {gruppi.length > 0 && (
              <div style={{ display: 'flex', gap: '7px', overflowX: 'auto', marginTop: '11px', paddingBottom: '2px' }}>
                {[null, ...gruppi].map(g => {
                  const attivo = gruppoAttivo === g
                  return (
                    <button
                      key={g ?? 'tutti'}
                      type="button"
                      onClick={() => setGruppoAttivo(g)}
                      style={{
                        ...comePulsante,
                        flexShrink: 0, padding: '8px 14px', borderRadius: '20px',
                        background: attivo ? 'var(--accento)' : 'var(--sup)',
                        border: `1px solid ${attivo ? 'var(--accento)' : 'var(--bordo)'}`,
                        color: attivo ? '#fff' : 'var(--testo-medio)',
                        fontFamily: 'Barlow Condensed, sans-serif', fontSize: '13px',
                        fontWeight: '700', letterSpacing: '1px', whiteSpace: 'nowrap',
                        cursor: 'pointer',
                      }}
                    >{(g ?? 'Tutti').toUpperCase()}</button>
                  )
                })}
              </div>
            )}
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: '10px 16px' }}>
            {search.length > 1 && filtered.length === 0 && (
              <button onClick={() => addNewExercise(search)} style={{ ...bigBtn, background: 'var(--sup)', border: '1px solid var(--acc-bordo-forte)', color: 'var(--accento)', marginBottom: '8px' }}>
                + AGGIUNGI "{search.toUpperCase()}"
              </button>
            )}
            {filtered.map(ex => (
              <div key={ex.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                <button type="button" onClick={() => addExercise(ex)} style={{ ...comePulsante,  flex: 1, padding: '14px 16px', background: 'var(--sup)', borderRadius: '6px', fontFamily: 'Barlow Condensed, sans-serif', fontSize: '16px', fontWeight: '600', color: '#fff', cursor: 'pointer', border: '1px solid var(--sup-alta)', textAlign: 'left' }}>
                  {ex.name}
                  {categorieAttive && ex.equipment && (
                    <span style={{ display: 'block', fontFamily: 'system-ui, sans-serif', fontSize: '12px', fontWeight: '400', color: 'var(--testo-fioco)', letterSpacing: 0, marginTop: '2px' }}>
                      {ex.equipment}
                    </span>
                  )}
                </button>
                <button onClick={() => { setEditExerciseModal(ex); setEditExerciseName(ex.name) }}
                  style={{ background: 'var(--sup-alta)', border: '1px solid var(--bordo)', borderRadius: '4px', padding: '10px 12px', color: 'var(--testo-medio)', fontSize: '14px', flexShrink: 0 }}><Icona nome="modifica" size={18} /></button>
              </div>
            ))}
          </div>
        </div>
      )}

      {mostraImport && (
        <Suspense fallback={null}><ImportaCsv
          cycleId={currentCycleId}
          esistentiPerGiorno={Object.fromEntries(GIORNI_TUTTI.map(d => [d, exList[d].length]))}
          // L'id è quello della scheda aperta: su una scheda appena creata
          // `cycleId` è vuoto e si ricaricava il niente.
          onFatto={() => { setMostraImport(false); loadExistingCycle(currentCycleId) }}
          onClose={() => setMostraImport(false)}
        /></Suspense>
      )}

      {scambioAperto && (
        <ScambiaGiorni giorni={giorni} mappa={exList} iniziale={day} lavorando={scambiando}
          onConferma={confermaScambio} onAnnulla={() => setScambioAperto(false)} />
      )}

      {/* Conferma prima di spostare un esercizio in un altro giorno */}
      {spostaConferma && (
        // Niente chiusura toccando fuori: il tocco che apre questo foglio
        // arriva da un tasto piccolo, e un secondo tocco nervoso lo
        // richiuderebbe prima di averlo letto. Si esce con Annulla.
        <div className="velo-entra" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 200, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
          <div className="foglio-entra" style={{ background: 'var(--superficie-modale)', borderTop: '1px solid var(--bordo)', borderRadius: '16px 16px 0 0', padding: '24px 16px 36px', width: '100%', maxWidth: 'var(--colonna)' }}>
            <div style={{ fontFamily: 'Barlow Condensed, sans-serif', fontSize: '18px', fontWeight: '900', color: '#fff', letterSpacing: '1px', marginBottom: '8px' }}>SPOSTA ESERCIZIO</div>
            <div style={{ color: 'var(--testo-medio)', fontSize: '14px', marginBottom: '4px' }}>
              Vuoi spostarlo dal Giorno {spostaConferma.d} al Giorno {spostaConferma.a}?
            </div>
            <div style={{ fontFamily: 'Barlow Condensed, sans-serif', fontSize: '18px', fontWeight: '700', color: '#fff', marginBottom: '20px' }}>{spostaConferma.nome}</div>
            <button onClick={confermaSpostamento} style={{ width: '100%', background: 'var(--accento)', border: 'none', borderRadius: '4px', padding: '14px', color: '#fff', fontFamily: 'Barlow Condensed, sans-serif', fontSize: '14px', fontWeight: '800', letterSpacing: '2px', marginBottom: '10px' }}>
              SÌ, SPOSTA AL GIORNO {spostaConferma.a}
            </button>
            <button onClick={() => setSpostaConferma(null)} style={{ background: 'transparent', border: 'none', color: 'var(--testo-fioco)', width: '100%', padding: '8px', fontSize: '14px' }}>Annulla</button>
          </div>
        </div>
      )}

      {/* Delete confirm modal */}
      {deleteExConfirm && (
        <div className="velo-entra" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 200, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
          <div className="foglio-entra" style={{ background: 'var(--superficie-modale)', borderTop: '1px solid var(--bordo)', borderRadius: '16px 16px 0 0', padding: '24px 16px 36px', width: '100%', maxWidth: 'var(--colonna)' }}>
            {/* «Togli dalla scheda» e non «elimina esercizio»: l'esercizio
                resta nel catalogo. Si elimina davvero solo da SCHEDE →
                ESERCIZI. Prima le parole promettevano più di quello che
                succedeva, e non dicevano la cosa che conta: i carichi. */}
            <div style={{ fontFamily: 'Barlow Condensed, sans-serif', fontSize: '18px', fontWeight: '900', color: '#fff', letterSpacing: '1px', marginBottom: '8px' }}>TOGLI DALLA SCHEDA</div>
            <div style={{ fontFamily: 'Barlow Condensed, sans-serif', fontSize: '18px', fontWeight: '700', color: '#fff', marginBottom: '4px' }}>{deleteExConfirm?.name}</div>
            <div style={{ color: 'var(--testo-medio)', fontSize: '13px', marginBottom: '14px' }}>L&apos;esercizio resta nel catalogo: sparisce solo da questa scheda.</div>
            <AvvisoRosso perdite={perditeEx}
              senzaNumeri="Si cancellano anche tutti i carichi che i clienti hanno registrato su questo esercizio, in questa scheda."
              nienteDaPerdere="Nessun cliente ha ancora registrato carichi su questo esercizio: non si perde niente." />
            <button onClick={executeRemoveExercise} disabled={perditeEx === undefined} style={{ opacity: perditeEx === undefined ? 0.4 : 1, width: '100%', background: 'rgba(239,68,68,0.9)', border: 'none', borderRadius: '4px', padding: '14px', color: '#fff', fontFamily: 'Barlow Condensed, sans-serif', fontSize: '14px', fontWeight: '800', letterSpacing: '2px', marginBottom: '10px' }}>
              <IconaTesto nome="cestino" />SÌ, TOGLI DALLA SCHEDA
            </button>
            <button onClick={() => setDeleteExConfirm(null)} style={{ background: 'transparent', border: 'none', color: 'var(--testo-fioco)', width: '100%', padding: '8px', fontSize: '14px' }}>Annulla</button>
          </div>
        </div>
      )}

      {/* Edit exercise modal */}
      {editExerciseModal && (
        <div className="velo-entra" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 200, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
          <div className="foglio-entra" style={{ background: 'var(--superficie-modale)', borderTop: '1px solid var(--bordo)', borderRadius: '16px 16px 0 0', padding: '24px 16px 36px', width: '100%', maxWidth: 'var(--colonna)' }}>
            <div style={{ fontFamily: 'Barlow Condensed, sans-serif', fontSize: '18px', fontWeight: '900', color: '#fff', letterSpacing: '1px', marginBottom: '16px' }}>MODIFICA ESERCIZIO</div>
            <input value={editExerciseName} onChange={e => setEditExerciseName(e.target.value)} placeholder="Nome esercizio" autoFocus
              style={{ width: '100%', background: 'var(--sup-alta)', border: '1px solid var(--bordo-forte)', borderRadius: '4px', padding: '14px', color: '#fff', fontSize: '16px', outline: 'none', boxSizing: 'border-box', marginBottom: '12px' }} />
            {usoEsercizio !== null && usoEsercizio > 1 && (
              <div style={{ background: 'rgba(234,179,8,0.08)', border: '1px solid rgba(234,179,8,0.3)', borderRadius: '6px', padding: '10px 12px', marginBottom: '16px' }}>
                <div style={{ color: 'var(--attenzione)', fontSize: '13px', fontFamily: 'Barlow Condensed, sans-serif', fontWeight: '700', letterSpacing: '1px', marginBottom: '3px' }}>
                  <IconaTesto nome="attenzione" size={15} />USATO IN {usoEsercizio} SCHEDE
                </div>
                <div style={{ color: 'var(--testo-medio)', fontSize: '13px', lineHeight: 1.4 }}>
                  Il catalogo esercizi è condiviso fra tutti i coach.
                  {usatoInQuestaScheda
                    ? ' Rinominare in tutte le schede cambia il nome anche in quelle già completate e nello storico degli atleti.'
                    : ' Il nuovo nome comparirà ovunque, anche nelle schede già completate.'}
                </div>
              </div>
            )}
            {/* Due strade, perché sono due intenzioni diverse: correggere un
                refuso nel catalogo (ovunque) o chiamare diversamente un
                esercizio in questa scheda (solo qui). Prima esisteva solo la
                prima, applicata in silenzio. */}
            {usatoInQuestaScheda && (
              <button onClick={rinominaSoloQui} disabled={!editExerciseName.trim()}
                style={{ width: '100%', background: 'var(--accento)', border: 'none', borderRadius: '4px', padding: '14px', color: '#fff', fontFamily: 'Barlow Condensed, sans-serif', fontSize: '14px', fontWeight: '800', letterSpacing: '1px', marginBottom: '8px', opacity: !editExerciseName.trim() ? 0.3 : 1 }}>
                ✓ SOLO IN QUESTA SCHEDA
              </button>
            )}
            <button onClick={saveEditExercise} disabled={!editExerciseName.trim()}
              style={{
                width: '100%',
                background: usatoInQuestaScheda ? 'transparent' : 'var(--accento)',
                border: usatoInQuestaScheda ? '1px solid var(--testo-fioco)' : 'none',
                borderRadius: '4px', padding: '14px',
                color: usatoInQuestaScheda ? 'var(--testo-forte)' : '#fff',
                fontFamily: 'Barlow Condensed, sans-serif', fontSize: '14px', fontWeight: '800', letterSpacing: '1px', marginBottom: '10px',
                opacity: !editExerciseName.trim() ? 0.3 : 1,
              }}>
              {usatoInQuestaScheda ? 'RINOMINA IN TUTTE LE SCHEDE' : '✓ SALVA'}
            </button>
            <button onClick={() => setEditExerciseModal(null)} style={{ background: 'transparent', border: 'none', color: 'var(--testo-fioco)', width: '100%', padding: '8px', fontSize: '14px' }}>Annulla</button>
          </div>
        </div>
      )}

      <BottomNav active="cycles" navigate={navigate} goHome={goHome} />
    </div>
  )
}

const page = { maxWidth: 'var(--colonna)', marginInline: 'auto', width: '100%', display: 'flex', flexDirection: 'column', height: 'var(--schermo)', background: 'var(--fondo)', overflow: 'hidden', position: 'relative' }
const scroll = { flex: 1, overflowY: 'auto', padding: '16px', WebkitOverflowScrolling: 'touch' }
const fieldLabel = { color: 'var(--testo-debole)', fontSize: '12px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '2px', marginBottom: '8px', fontFamily: 'Barlow Condensed, sans-serif' }
const inp = { width: '100%', background: 'var(--sup-alta)', border: '1px solid var(--bordo)', borderRadius: '4px', padding: '14px 16px', color: '#fff', fontSize: '16px', outline: 'none', boxSizing: 'border-box' }
// 34x30 (erano 26x22, troppo piccole per il pollice): ancora sotto la riga
// del nome, senza rubargli spazio.
const freccia = {
  width: '34px', height: '30px', flexShrink: 0,
  background: 'var(--sup-alta)', border: '1px solid var(--bordo)', borderRadius: '3px',
  color: 'var(--testo-medio)', fontSize: '12px', lineHeight: 1,
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  padding: 0, touchAction: 'manipulation', cursor: 'pointer',
}
// Il più e il meno accanto alle linguette: quadrati, della stessa altezza.
const linguettaPiu = { width: '40px', flexShrink: 0, padding: '9px 0', borderRadius: '4px', border: '1px dashed var(--bordo)', background: 'var(--sup)', color: 'var(--testo-debole)', fontSize: '18px', fontWeight: '700', lineHeight: 1, cursor: 'pointer' }
// In sola lettura i campi restano dove sono ma non sembrano più da toccare.
const soloLettura = { background: 'transparent', borderStyle: 'dashed', color: 'var(--testo-chiaro)', cursor: 'default' }
const repsInp = { width: '100%', background: 'var(--sup-alta)', border: '1px solid var(--bordo)', borderRadius: '4px', padding: '9px 4px', color: '#fff', fontSize: '16px', outline: 'none', textAlign: 'center', fontFamily: 'Barlow Condensed, sans-serif', fontWeight: '600', minHeight: '42px' }
const bigBtn = { width: '100%', background: 'var(--accento)', border: 'none', color: '#fff', padding: '14px', borderRadius: '4px', fontFamily: 'Barlow Condensed, sans-serif', fontSize: '14px', fontWeight: '800', letterSpacing: '2px', cursor: 'pointer' }
