import { useState, useEffect, useRef } from 'react'
import { altezzaSchermo } from '../lib/stile'
import { supabase } from '../supabaseClient'
import { run, notifyOk, notifyError } from '../lib/notify'
import { settimanaDaCalendario } from '../lib/schede'
import { settimaneDi, ogniDi, rimappaCaselle, stessaDivisione, colonneReps } from '../lib/settimane'
import { isCircuito } from '../lib/schede'
import SceltaSettimane from '../components/SceltaSettimane'
import { capacita } from '../lib/capacita'
import { conOrdineDelTurno, conOrdineDeiTurni } from '../lib/ordineDb'
import { caricaAssegnazioni, salvaAssegnazioni } from '../lib/assegnazioniDb'
import ScegliPersone, { sceltaValida } from '../components/ScegliPersone'
import { ScheletroElenco } from '../components/Scheletro'
import TopBar from '../components/TopBar'
import MenuPuntini from '../components/MenuPuntini'
import CatalogoEsercizi from '../components/CatalogoEsercizi'
import AvvisoRosso from '../components/AvvisoRosso'
import { perditeScheda } from '../lib/contaDanni'
import BottomNav from '../components/BottomNav'
import GiorniPersone from '../components/GiorniPersone'
import { giorniDi } from '../lib/giorni'
import { personeDellaScheda } from '../lib/assegnazioni'
import { mappaGiorni } from '../lib/giorniPersona'
import { caricaGiorniPersona, salvaGiorniPersona } from '../lib/giorniPersonaDb'
import { IconaTesto } from '../components/Icone'

export default function CyclesList({ navigate, goHome, coach }) {
  const [turns, setTurns] = useState([])
  const [cyclesByTurn, setCyclesByTurn] = useState({})
  const [loading, setLoading] = useState(true)
  // Due linguette: le schede dei turni e il catalogo degli esercizi.
  const [linguetta, setLinguetta] = useState('schede')
  const [cloneModal, setCloneModal] = useState(null)
  const [completeModal, setCompleteModal] = useState(null)
  const [renameModal, setRenameModal] = useState(null)
  const [renameValue, setRenameValue] = useState('')
  const [dataInizio, setDataInizio] = useState('')
  // Quante settimane dura la scheda in MODIFICA. Si mostra solo se il
  // database ha la colonna: prima dello script SQL, tutto resta a sei.
  const [durata, setDurata] = useState(6)
  const [durataAttiva, setDurataAttiva] = useState(false)
  // Il passo delle ripetizioni in MODIFICA. Si salva solo se il coach lo
  // tocca: una scheda di prima con le tre fasi automatiche resta com'è.
  const [ogniModifica, setOgniModifica] = useState(null)
  const [ogniToccato, setOgniToccato] = useState(false)
  const [progressioniAttive, setProgressioniAttive] = useState(false)
  // A chi va ogni scheda: { idScheda: Set(idAtleta) }. Una scheda assente da
  // qui vale per tutto il suo turno.
  const [assegnazioni, setAssegnazioni] = useState({})
  const [assegnazioniAttive, setAssegnazioniAttive] = useState(false)
  // Chi fa quali giorni: la finestra si apre dal ⋮ della scheda.
  const [giorniPersonaAttivi, setGiorniPersonaAttivi] = useState(false)
  const [giorniModal, setGiorniModal] = useState(null) // { cycle, persone, scelte }
  const [salvandoGiorni, setSalvandoGiorni] = useState(false)
  // Nel riquadro MODIFICA: le persone del turno e la scelta in corso.
  const [atletiTurno, setAtletiTurno] = useState([])
  const [scelte, setScelte] = useState(null)
  const [deleteModal, setDeleteModal] = useState(null)
  // Cosa si perde eliminando la scheda: undefined finché si conta.
  const [perdite, setPerdite] = useState(undefined)
  const contoPer = useRef(null)
  const [completedAlerts, setCompletedAlerts] = useState([])
  const [allCycles, setAllCycles] = useState([]) // all cycles across all turns

  useEffect(() => { loadData() }, [])

  async function loadData() {
    const { data: t } = await run(
      // Dalla credenziale unica in poi questo filtro e l'unica cosa che
      // tiene separati i due coach: il database lascia passare tutto.
      // Nell'ordine scelto in Home con ⇅ RIORDINA (per orario finché non
      // lo si sceglie): lo stesso ordine in tutte le schermate.
      await conOrdineDeiTurni(supabase.from('turns').select('*').eq('coach_id', coach.id)),
      'Impossibile caricare i turni.'
    )
    setTurns(t || [])
    if (t?.length) {
      const turnIds = t.map(x => x.id)
      // Una query per tutte le schede, non una per turno. La lista degli atleti
      // che c'era qui serviva solo a sapere se avevano finito le sei settimane:
      // adesso lo dice il calendario, e quella query è sparita.
      const { data: tutteLeSchede } = await run(
        supabase.from('cycles').select('*').in('turn_id', turnIds)
          .order('created_at', { ascending: false }),
        'Impossibile caricare le schede.'
      )

      const { assegnazioni: puoAssegnare, settimaneScheda, progressioni, giorniPersona } = await capacita()
      setGiorniPersonaAttivi(giorniPersona)
      setDurataAttiva(settimaneScheda)
      setProgressioniAttive(progressioni)
      setAssegnazioniAttive(puoAssegnare)
      if (puoAssegnare) setAssegnazioni(await caricaAssegnazioni((tutteLeSchede || []).map(c => c.id)))

      const cycleMap = {}
      turnIds.forEach(id => { cycleMap[id] = [] })
      ;(tutteLeSchede || []).forEach(c => { if (cycleMap[c.turn_id]) cycleMap[c.turn_id].push(c) })

      const alerts = turnIds.filter(id => {
        const attiva = cycleMap[id].find(x => x.is_active)
        return attiva && settimanaDaCalendario(attiva) >= settimaneDi(attiva)
      })

      setCyclesByTurn(cycleMap)
      setCompletedAlerts(alerts)
      // Flatten all cycles for clone picker
      const flat = []
      Object.entries(cycleMap).forEach(([turnId, cycles]) => {
        const turn = t.find(x => String(x.id) === String(turnId))
        ;(cycles || []).forEach(c => {
          if (c && c.id) flat.push({ ...c, turnName: turn?.name || '' })
        })
      })
      setAllCycles(flat)
    }
    setLoading(false)
  }

  function handleNewCycle(turn) {
    setCloneModal({ turnId: turn.id })
  }

  async function startNewCycle(turnId, cloneFromId) {
    setCloneModal(null)
    // Non disattiviamo più le schede precedenti — più schede attive per turno sono permesse
    navigate('cycle-form', { turnId, cloneFromId })
  }

  /**
   * Scarica la scheda nello stesso formato che il database esporta, quindi
   * reimportabile e leggibile in qualsiasi foglio di calcolo.
   * Al momento è anche l'unico backup: i dati vivono solo su Supabase.
   */
  async function esportaCsv(cycle) {
    const { data } = await run(
      supabase.from('cycle_exercises').select('*, exercises(name)')
        .eq('cycle_id', cycle.id).order('day').order('sort_order'),
      'Impossibile leggere gli esercizi della scheda.'
    )
    if (!data?.length) { notifyError('La scheda non ha esercizi da esportare.'); return }

    // Il parser arriva ora, non all'avvio dell'app.
    const { csvDaEsercizi } = await import('../lib/csv')
    const nomeFile = `${(cycle.name || 'scheda').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-')}.csv`
    // Il BOM serve a Excel per riconoscere l'UTF-8: senza, gli accenti si rompono.
    const blob = new Blob(['﻿' + csvDaEsercizi(data)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = nomeFile
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    notifyOk(`${data.length} esercizi esportati`)
  }

  async function completeCycle(cycle) {
    const { error } = await run(
      supabase.from('cycles').update({ is_active: false }).eq('id', cycle.id),
      `Impossibile completare la scheda "${cycle.name}".`
    )
    setCompleteModal(null)
    if (error) return
    await loadData()
  }

  /**
   * Nome e data d'inizio.
   *
   * La data non era salvabile: il campo esisteva solo alla creazione, e su una
   * scheda già avviata non c'era modo di toccarla. Ora è la leva con cui si
   * corregge la settimana per tutto il gruppo — chiusura, feste, una settimana
   * saltata — al posto dei sei contatori che si avanzavano a mano.
   */
  async function renameCycle(cycle) {
    if (!renameValue.trim() || !sceltaValida(scelte, atletiTurno)) return
    const { error } = await run(
      supabase.from('cycles').update({
        name: renameValue.trim(), start_date: dataInizio,
        ...(durataAttiva ? { settimane: durata } : {}),
        ...(progressioniAttive && ogniToccato ? { ogni: ogniModifica } : {}),
      }).eq('id', cycle.id),
      'Modifiche alla scheda non salvate.'
    )
    if (error) { setRenameModal(null); return }

    // Se sono cambiate le caselle — durata o passo — si rifanno quelle degli
    // esercizi, così ogni settimana tiene le ripetizioni che aveva prima.
    // Vedi rimappaCaselle in settimane.js.
    const divisionePrima = { totale: settimaneDi(cycle), ogni: ogniDi(cycle) }
    const divisioneDopo = {
      totale: durataAttiva ? durata : divisionePrima.totale,
      ogni: progressioniAttive && ogniToccato ? ogniModifica : divisionePrima.ogni,
    }
    if (progressioniAttive && !stessaDivisione(divisionePrima, divisioneDopo)) {
      const { data: righe } = await run(
        supabase.from('cycle_exercises').select('id, superset_group, reps_a, reps_b, reps_c, reps_fasi').eq('cycle_id', cycle.id),
        'Scheda salvata, ma non ho potuto leggere le ripetizioni da adeguare.')
      for (const r of (righe || []).filter(r => !isCircuito(r.superset_group))) {
        await run(
          supabase.from('cycle_exercises')
            .update(colonneReps(rimappaCaselle(r, divisionePrima, divisioneDopo))).eq('id', r.id),
          'Scheda salvata, ma alcune ripetizioni non si sono adeguate.')
      }
    }
    // Solo se è cambiato qualcosa: salvare «tutto il turno» su una scheda che
    // lo era già sarebbe una richiesta a vuoto a ogni cambio di nome.
    const prima = assegnazioni[cycle.id]?.size ? assegnazioni[cycle.id] : null
    const cambiata = (prima === null) !== (scelte === null)
      || (scelte !== null && (scelte.size !== prima.size || [...scelte].some(id => !prima.has(id))))
    if (assegnazioniAttive && cambiata) await salvaAssegnazioni(cycle.id, scelte)
    setRenameModal(null)
    await loadData()
  }

  /**
   * Apre MODIFICA con la scelta attuale e le persone del turno. Le persone si
   * caricano qui, all'apertura, e non con la lista: servono solo a chi
   * modifica una scheda, non a chi la guarda.
   */
  async function apriModifica(cycle) {
    setRenameModal(cycle)
    setRenameValue(cycle.name)
    setDataInizio(cycle.start_date || '')
    setDurata(settimaneDi(cycle))
    setOgniModifica(ogniDi(cycle))
    setOgniToccato(false)
    setScelte(assegnazioni[cycle.id]?.size ? new Set(assegnazioni[cycle.id]) : null)
    setAtletiTurno([])
    if (!assegnazioniAttive) return
    const { data } = await run(
      await conOrdineDelTurno(supabase.from('clients').select('id, name, surname')
        .eq('turn_id', cycle.turn_id).eq('is_active', true)),
      'Impossibile caricare le persone del turno.'
    )
    setAtletiTurno(data || [])
  }

  /**
   * «Giorni di ognuno»: le persone che seguono la scheda, ognuna con i giorni
   * che fa. Si caricano qui, all'apertura: servono solo a chi li cambia.
   */
  async function apriGiorni(cycle) {
    const [{ data }, perScheda] = await Promise.all([
      run(await conOrdineDelTurno(supabase.from('clients').select('id, name, surname')
        .eq('turn_id', cycle.turn_id).eq('is_active', true)),
        'Impossibile caricare le persone del turno.'),
      caricaGiorniPersona([cycle.id]),
    ])
    if (!data) return
    setGiorniModal({
      cycle,
      persone: personeDellaScheda(cycle, data, assegnazioni),
      scelte: mappaGiorni(perScheda[cycle.id], giorniDi(cycle)),
    })
  }

  async function salvaGiorni(cambiate) {
    setSalvandoGiorni(true)
    const ok = await salvaGiorniPersona(giorniModal.cycle.id, cambiate)
    setSalvandoGiorni(false)
    if (!ok) return
    notifyOk('Giorni salvati.')
    setGiorniModal(null)
  }

  async function apriEliminazione(cycle, turnId) {
    setDeleteModal({ cycle, turnId })
    setPerdite(undefined)
    contoPer.current = cycle.id
    const p = await perditeScheda(cycle.id)
    if (contoPer.current === cycle.id) setPerdite(p)
  }

  async function deleteCycle(cycle, turnId) {
    setDeleteModal(null)

    // cycle_exercises ha ON DELETE CASCADE su cycles, e client_loads su
    // cycle_exercises: basta cancellare la scheda e il database porta via
    // esercizi e carichi in una transazione sola.
    const { error } = await run(
      supabase.from('cycles').delete().eq('id', cycle.id),
      `Impossibile eliminare la scheda "${cycle.name}".`
    )
    if (error) { await loadData(); return }

    // Riattivazione automatica solo se serve davvero: prima veniva riattivata
    // sempre la scheda più recente rimasta, anche una che il coach aveva chiuso
    // apposta con COMPLETA, e anche quando quella eliminata non era l'attiva.
    if (cycle.is_active) {
      const { data: rimaste } = await run(
        supabase.from('cycles').select('id, is_active').eq('turn_id', turnId).order('created_at', { ascending: false }),
        'Impossibile leggere le schede rimaste.'
      )
      const restaGiaUnaAttiva = (rimaste || []).some(c => c.is_active)
      if (!restaGiaUnaAttiva && rimaste?.length) {
        await run(
          supabase.from('cycles').update({ is_active: true }).eq('id', rimaste[0].id),
          'Scheda eliminata, ma non è stato possibile riattivare la precedente.'
        )
      }
    }
    notifyOk('Scheda eliminata')
    await loadData()
  }

  return (
    <div style={page}>
      <TopBar title="SCHEDE" subtitle="Storico e gestione" />

      <div style={{ display: 'flex', gap: '6px', padding: '10px 16px', flexShrink: 0, borderBottom: '1px solid var(--sup-alta)' }}>
        {[['schede', 'SCHEDE'], ['esercizi', 'ESERCIZI']].map(([id, testo]) => (
          <button key={id} type="button" onClick={() => setLinguetta(id)} style={{
            flex: 1, padding: '10px', minHeight: '44px', borderRadius: '4px', border: 'none', cursor: 'pointer',
            fontFamily: 'Barlow Condensed, sans-serif', fontSize: '14px', fontWeight: '700', letterSpacing: '1.5px',
            background: linguetta === id ? 'var(--accento)' : 'var(--sup)',
            color: linguetta === id ? '#fff' : 'var(--testo-debole)',
          }}>{testo}</button>
        ))}
      </div>

      {linguetta === 'esercizi' && <CatalogoEsercizi />}

      {linguetta === 'schede' && (
      <div style={scroll} data-scorre>
        {loading && <ScheletroElenco righe={4} />}

        {turns.map(turn => {
          const isAlert = completedAlerts.includes(turn.id)
          const activeCycle = (cyclesByTurn[turn.id] || []).find(c => c.is_active)
          return (
            <div key={turn.id} style={{ marginBottom: '28px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <div style={sectionLabel}>{turn.name}</div>
                <button onClick={() => handleNewCycle(turn)} style={orangeSmall}>+ NUOVA SCHEDA</button>
              </div>

              {isAlert && activeCycle && (
                <div style={{ background: 'rgba(234,179,8,0.1)', border: '1px solid rgba(234,179,8,0.35)', borderRadius: '6px', padding: '10px 14px', marginBottom: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ color: 'var(--attenzione)', fontSize: '13px', fontFamily: 'Barlow Condensed, sans-serif', fontWeight: '700', letterSpacing: '1px' }}><IconaTesto nome="attenzione" size={15} />TUTTI ALLA SETTIMANA {settimaneDi(activeCycle)}</div>
                    <div style={{ color: 'var(--testo-debole)', fontSize: '12px', marginTop: '2px' }}>È ora di completare questa scheda?</div>
                  </div>
                  <button onClick={() => setCompleteModal(activeCycle)} style={{ background: 'var(--attenzione)', border: 'none', borderRadius: '4px', padding: '0 14px', minHeight: '40px', color: '#000', fontFamily: 'Barlow Condensed, sans-serif', fontSize: '12px', fontWeight: '800', letterSpacing: '1px' }}>
                    COMPLETA
                  </button>
                </div>
              )}

              {(cyclesByTurn[turn.id] || []).map(cycle => (
                <div key={cycle.id} style={{
                  background: cycle.is_active ? 'var(--acc-fondo)' : 'var(--sup)',
                  border: `1px solid ${cycle.is_active ? 'var(--acc-bordo-tenue)' : 'var(--sup-alta)'}`,
                  borderLeft: cycle.is_active ? '2px solid var(--accento)' : '2px solid var(--bordo)',
                  borderRadius: '6px', padding: '12px 14px', marginBottom: '7px',
                }}>
                  {/* In vista solo APRI, che è quello che si usa sempre. Il resto
                      sta nel menu ⋮: cinque pulsanti per scheda facevano della
                      pagina un muro dove il nome della scheda si perdeva. */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ flex: 1, minWidth: 0, paddingRight: '8px' }}>
                      <div style={{ fontFamily: 'Barlow Condensed, sans-serif', fontSize: '16px', fontWeight: '700', color: '#fff', letterSpacing: '0.5px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{cycle?.name || '(senza nome)'}</div>
                      {/* Lo stato sta sotto il nome, accanto alla data: a destra
                          tagliava il nome della scheda a metà sul telefono. */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '3px', flexWrap: 'wrap' }}>
                        {cycle.is_active ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                            <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: 'var(--ok)', boxShadow: '0 0 5px var(--ok)' }} />
                            <span style={{ color: 'var(--ok)', fontSize: '12px', fontFamily: 'Barlow Condensed, sans-serif', fontWeight: '700', letterSpacing: '1px' }}>ATTIVA</span>
                          </span>
                        ) : (
                          <span style={{ color: 'var(--testo-fioco)', fontSize: '12px', fontFamily: 'Barlow Condensed, sans-serif', fontWeight: '700', letterSpacing: '1px' }}>COMPLETATA</span>
                        )}
                        <span style={{ color: 'var(--testo-fioco)', fontSize: '13px' }}>
                          {cycle.start_date ? new Date(cycle.start_date).toLocaleDateString('it-IT') : 'Data non impostata'}
                        </span>
                      </div>
                      {/* Una scheda per pochi deve dirlo da fuori: senza questa riga
                          sembrerebbe uguale a tutte le altre. */}
                      {assegnazioni[cycle.id]?.size > 0 && (
                        <div style={{ color: 'var(--accento)', fontSize: '12px', fontWeight: '700', letterSpacing: '1px', fontFamily: 'Barlow Condensed, sans-serif', marginTop: '3px' }}>
                          SOLO PER {assegnazioni[cycle.id].size} {assegnazioni[cycle.id].size === 1 ? 'PERSONA' : 'PERSONE'}
                        </div>
                      )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                      <button onClick={() => navigate('cycle-form', { turnId: turn.id, cycleId: cycle.id, readOnly: !cycle.is_active })}
                        style={{ height: '44px', background: 'var(--sup-alta)', border: '1px solid var(--bordo)', borderRadius: '4px', padding: '0 12px', color: '#fff', fontFamily: 'Barlow Condensed, sans-serif', fontSize: '13px', fontWeight: '700', letterSpacing: '1px' }}>
                        APRI →
                      </button>
                      <MenuPuntini etichetta={`Altre azioni per ${cycle.name}`} voci={[
                        { icona: 'condividi', testo: 'Condividi', azione: () => navigate('cycle-share', { cycleId: cycle.id, cycleName: cycle.name }) },
                        { icona: 'modifica', testo: 'Modifica', azione: () => apriModifica(cycle) },
                        giorniPersonaAttivi && cycle.is_active && giorniDi(cycle) > 1 &&
                          { icona: 'calendario', testo: 'Giorni di ognuno', azione: () => apriGiorni(cycle) },
                        { icona: 'scarica', testo: 'Scarica CSV', azione: () => esportaCsv(cycle) },
                        cycle.is_active && { icona: 'bandiera', testo: 'Completa', azione: () => setCompleteModal(cycle) },
                        { icona: 'cestino', testo: 'Elimina', pericolo: true, azione: () => apriEliminazione(cycle, turn.id) },
                      ]} />
                    </div>
                  </div>
                </div>
              ))}

              {!(cyclesByTurn[turn.id]?.length) && (
                <div style={{ color: 'var(--bordo-forte)', fontSize: '13px', textAlign: 'center', padding: '16px', border: '1px dashed var(--sup-alta)', borderRadius: '6px' }}>
                  Nessuna scheda ancora
                </div>
              )}
            </div>
          )
        })}

        {!loading && turns.length === 0 && (
          <div style={{ color: 'var(--testo-fioco)', fontSize: '14px', textAlign: 'center', padding: '40px 16px', border: '1px dashed var(--sup-alta)', borderRadius: '6px' }}>
            Aggiungi prima un turno dalla tab Turni.
          </div>
        )}
        <div style={{ height: '20px' }} />
      </div>
      )}



      {cloneModal && (
        <div className="velo-entra" style={overlay}>
          <div style={{ ...sheet, maxHeight: altezzaSchermo(80), display: 'flex', flexDirection: 'column' }}>
            <div style={sheetTitle}>NUOVA SCHEDA</div>
            <div style={sheetSub}>Inizia da zero oppure clona una scheda esistente.</div>
            <button onClick={() => startNewCycle(cloneModal.turnId, null)} style={{ ...sheetBtnGrey, flexShrink: 0 }}>
              <div style={{ fontSize: '14px', fontWeight: '700', color: '#fff', letterSpacing: '1px' }}><IconaTesto nome="modifica" />INIZIA DA ZERO</div>
            </button>
            {allCycles.length > 0 && (
              <>
                <div style={{ color: 'var(--testo-fioco)', fontSize: '12px', fontWeight: '700', letterSpacing: '2px', fontFamily: 'Barlow Condensed, sans-serif', marginBottom: '8px', flexShrink: 0 }}><IconaTesto nome="copia" size={15} />CLONA DA UNA SCHEDA ESISTENTE</div>
                <div style={{ overflowY: 'auto', flex: 1, WebkitOverflowScrolling: 'touch' }}>
                  {allCycles.map(cycle => (
                    <button key={cycle.id} onClick={() => startNewCycle(cloneModal.turnId, cycle.id)}
                      style={{ width: '100%', background: 'var(--acc-velo)', border: '1px solid var(--acc-riempimento-forte)', borderRadius: '6px', padding: '12px 14px', marginBottom: '7px', textAlign: 'left', cursor: 'pointer' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <div style={{ fontFamily: 'Barlow Condensed, sans-serif', fontSize: '14px', fontWeight: '700', color: '#fff', letterSpacing: '0.5px' }}>{cycle?.name || '(senza nome)'}</div>
                          <div style={{ color: 'var(--testo-debole)', fontSize: '12px', marginTop: '2px' }}>{cycle?.turnName || ''}</div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                          {cycle.is_active && <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--ok)', boxShadow: '0 0 4px var(--ok)' }} />}
                          <div style={{ color: 'var(--accento)', fontSize: '14px' }}>›</div>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}
            <button onClick={() => setCloneModal(null)} style={{ ...cancelBtn, flexShrink: 0 }}>Annulla</button>
          </div>
        </div>
      )}

      {completeModal && (
        <div className="velo-entra" style={overlay}>
          <div className="foglio-entra" style={sheet}>
            <div style={sheetTitle}>COMPLETA SCHEDA</div>
            <div style={sheetSub}>Confermi di voler completare "{completeModal.name}"?</div>
            <button onClick={() => completeCycle(completeModal)} style={sheetBtnYellow}>
              <div style={{ fontSize: '14px', fontWeight: '700', color: 'var(--attenzione)', letterSpacing: '1px' }}>✓ SÌ, COMPLETA</div>
            </button>
            <button onClick={() => setCompleteModal(null)} style={cancelBtn}>Annulla</button>
          </div>
        </div>
      )}

      {renameModal && (
        <div className="velo-entra" style={overlay}>
          <div className="foglio-entra" style={sheet}>
            <div style={sheetTitle}>MODIFICA SCHEDA</div>
            <div style={{ color: 'var(--testo-fioco)', fontSize: '12px', fontWeight: '700', letterSpacing: '1.5px', fontFamily: 'Barlow Condensed, sans-serif', marginBottom: '6px' }}>NOME</div>
            <input value={renameValue} onChange={e => setRenameValue(e.target.value)}
              placeholder="Nome scheda" autoFocus
              style={{ width: '100%', background: 'var(--sup-alta)', border: '1px solid var(--bordo-forte)', borderRadius: '4px', padding: '14px', color: '#fff', fontSize: '16px', outline: 'none', boxSizing: 'border-box', marginBottom: '16px' }} />

            <div style={{ color: 'var(--testo-fioco)', fontSize: '12px', fontWeight: '700', letterSpacing: '1.5px', fontFamily: 'Barlow Condensed, sans-serif', marginBottom: '6px' }}>DATA DI INIZIO</div>
            <input type="date" value={dataInizio} onChange={e => setDataInizio(e.target.value)}
              style={{ width: '100%', background: 'var(--sup-alta)', border: '1px solid var(--bordo-forte)', borderRadius: '4px', padding: '14px', color: '#fff', fontSize: '16px', outline: 'none', boxSizing: 'border-box', marginBottom: '8px' }} />
            <div style={{ color: 'var(--testo-medio)', fontSize: '13px', lineHeight: 1.45, marginBottom: '18px' }}>
              È da qui che l’app calcola a che settimana siete.
              {settimanaDaCalendario({ start_date: dataInizio, settimane: durata })
                ? <> Con questa data il turno è alla <strong style={{ color: 'var(--accento)' }}>settimana {settimanaDaCalendario({ start_date: dataInizio, settimane: durata })} di {durata}</strong>. Spostala avanti se il gruppo è rimasto indietro.</>
                : <> Scegli una data non futura per vedere la settimana.</>}
            </div>

            {durataAttiva && (
              <div style={{ marginBottom: '18px' }}>
                <SceltaSettimane valore={durata} onChange={setDurata}
                  ogni={progressioniAttive ? ogniModifica : null}
                  onCambiaOgni={progressioniAttive ? (v => { setOgniModifica(v); setOgniToccato(true) }) : undefined} />
              </div>
            )}

            {atletiTurno.length > 0 && (
              <div style={{ marginBottom: '18px' }}>
                <ScegliPersone atleti={atletiTurno} scelte={scelte} onChange={setScelte} />
              </div>
            )}

            <button onClick={() => renameCycle(renameModal)} disabled={!renameValue.trim() || !sceltaValida(scelte, atletiTurno)}
              style={{ ...sheetBtnOrange, opacity: !renameValue.trim() || !sceltaValida(scelte, atletiTurno) ? 0.3 : 1 }}>
              <div style={{ fontSize: '14px', fontWeight: '700', color: 'var(--accento)', letterSpacing: '1px' }}>✓ SALVA</div>
            </button>
            <button onClick={() => setRenameModal(null)} style={cancelBtn}>Annulla</button>
          </div>
        </div>
      )}

      {giorniModal && (
        <GiorniPersone scheda={giorniModal.cycle} giorni={giorniDi(giorniModal.cycle)}
          persone={giorniModal.persone} scelteIniziali={giorniModal.scelte} salvando={salvandoGiorni}
          onSalva={salvaGiorni} onAnnulla={() => setGiorniModal(null)} />
      )}

      {deleteModal && (
        <div className="velo-entra" style={overlay}>
          <div className="foglio-entra" style={sheet}>
            <div style={sheetTitle}>ELIMINA SCHEDA</div>
            <div style={{ color: 'var(--testo-medio)', fontSize: '14px', marginBottom: '6px' }}>Confermi di voler eliminare</div>
            <div style={{ fontFamily: 'Barlow Condensed, sans-serif', fontSize: '20px', fontWeight: '900', color: '#fff', marginBottom: '8px' }}>{deleteModal.cycle.name}?</div>
            <AvvisoRosso perdite={perdite}
              senzaNumeri="Si cancellano anche tutti gli esercizi della scheda e i carichi registrati dai clienti."
              nienteDaPerdere="La scheda è vuota: non ci sono esercizi né carichi, non si perde niente." />
            {deleteModal.cycle.is_active && (
              <div style={{ color: 'var(--testo-medio)', fontSize: '13px', marginBottom: '14px' }}>
                Se non resta nessun&apos;altra scheda attiva, la più recente verrà riattivata.
              </div>
            )}
            <button onClick={() => deleteCycle(deleteModal.cycle, deleteModal.turnId)} disabled={perdite === undefined}
              style={{ ...sheetBtnGrey, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', marginBottom: '10px', opacity: perdite === undefined ? 0.4 : 1 }}>
              <div style={{ fontSize: '14px', fontWeight: '700', color: 'rgba(239,68,68,0.9)', letterSpacing: '1px' }}><IconaTesto nome="cestino" />SÌ, ELIMINA</div>
            </button>
            <button onClick={() => setDeleteModal(null)} style={cancelBtn}>Annulla</button>
          </div>
        </div>
      )}

      <BottomNav active="cycles" navigate={navigate} goHome={goHome} />
    </div>
  )
}

const page = { maxWidth: 'var(--colonna)', marginInline: 'auto', width: '100%', display: 'flex', flexDirection: 'column', height: 'var(--schermo)', background: 'var(--fondo)', overflow: 'hidden', position: 'relative' }
const scroll = { flex: 1, overflowY: 'auto', overflowX: 'hidden', padding: '16px', WebkitOverflowScrolling: 'touch' }
const sectionLabel = { color: 'var(--testo-fioco)', fontSize: '12px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '2px', fontFamily: 'Barlow Condensed, sans-serif' }
const orangeSmall = { background: 'var(--accento)', border: 'none', color: '#fff', fontFamily: 'Barlow Condensed, sans-serif', fontSize: '13px', fontWeight: '700', letterSpacing: '1px', padding: '0 14px', minHeight: '40px', borderRadius: '4px', cursor: 'pointer' }
const overlay = { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', zIndex: 50, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }
// maxHeight + scroll: con nome, data e l'elenco delle persone, su un telefono
// piccolo il pulsante SALVA finirebbe sotto il bordo dello schermo.
const sheet = { background: 'var(--superficie-modale)', borderTop: '1px solid var(--bordo)', borderRadius: '16px 16px 0 0', padding: '24px 16px 36px', width: '100%', maxWidth: 'var(--colonna)', maxHeight: altezzaSchermo(92), overflowY: 'auto', boxSizing: 'border-box' }
const sheetTitle = { fontFamily: 'Barlow Condensed, sans-serif', fontSize: '18px', fontWeight: '900', color: '#fff', letterSpacing: '1px', marginBottom: '6px' }
const sheetSub = { color: 'var(--testo-debole)', fontSize: '13px', marginBottom: '20px' }
const sheetBtnOrange = { width: '100%', background: 'var(--acc-fondo)', border: '1px solid var(--acc-bordo)', borderRadius: '6px', padding: '14px 16px', marginBottom: '10px', textAlign: 'left', cursor: 'pointer' }
const sheetBtnGrey = { width: '100%', background: 'var(--sup)', border: '1px solid var(--bordo)', borderRadius: '6px', padding: '14px 16px', marginBottom: '10px', textAlign: 'left', cursor: 'pointer' }
const sheetBtnYellow = { width: '100%', background: 'rgba(234,179,8,0.08)', border: '1px solid rgba(234,179,8,0.35)', borderRadius: '6px', padding: '14px 16px', marginBottom: '10px', textAlign: 'left', cursor: 'pointer' }
const cancelBtn = { background: 'transparent', border: 'none', color: 'var(--testo-fioco)', width: '100%', padding: '8px', fontSize: '14px', cursor: 'pointer' }
