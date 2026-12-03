import { comePulsante, distintivoSilver, aloneSilver } from '../lib/stile.js'
import { useState, useEffect, useRef } from 'react'
import { supabase } from '../supabaseClient'
import { run, notifyOk } from '../lib/notify'
import { capacita } from '../lib/capacita'
import { conOrdineDelTurno, conOrdineDeiTurni, spostaAccanto } from '../lib/ordineDb'
import { useScivola } from '../lib/movimento'
import { perditePersona, perditeTurno } from '../lib/contaDanni'
import AvvisoRosso from '../components/AvvisoRosso'
import { ScheletroElenco } from '../components/Scheletro'
import PulsanteFlottante from '../components/PulsanteFlottante'
import TopBar from '../components/TopBar'
import BottomNav from '../components/BottomNav'
import { nomeCompleto } from '../lib/nomi'
import NotaPersona from '../components/NotaPersona'
import { Icona, IconaTesto } from '../components/Icone'

export default function Turns({ navigate, goHome, coach }) {
  const [turns, setTurns] = useState([])
  const [clients, setClients] = useState([])
  const [selectedTurn, setSelectedTurn] = useState(null)
  const [view, setView] = useState('main')
  const [loading, setLoading] = useState(true)

  const [turnTime, setTurnTime] = useState('')
  const [turnType, setTurnType] = useState('Misto')
  const [clientName, setClientName] = useState('')
  const [clientSurname, setClientSurname] = useState('')
  const [saving, setSaving] = useState(false)

  // Edit client modal
  const [editClient, setEditClient] = useState(null)
  const [editName, setEditName] = useState('')
  const [editSurname, setEditSurname] = useState('')
  const [editSilver, setEditSilver] = useState(false)
  const [silverAttivo, setSilverAttivo] = useState(false)
  // La nota accanto al nome: solo se il database ha la colonna (capacita.js).
  const [notaAttiva, setNotaAttiva] = useState(false)
  const [editNota, setEditNota] = useState('')
  const [deleteConfirm, setDeleteConfirm] = useState(null)
  // Cosa si perde con la cancellazione aperta: undefined finché si conta.
  // Il ref tiene a chi appartiene il conto in corso, così un conto che
  // arriva tardi non finisce sotto la conferma di qualcun altro.
  const [perdite, setPerdite] = useState(undefined)
  const contoPer = useRef(null)
  const [deleteTurnConfirm, setDeleteTurnConfirm] = useState(null)
  // Riordino: l'elenco diventa frecce su e giù invece di matita e cestino,
  // così in quella modalità non si può toccare nient'altro per sbaglio.
  const [riordino, setRiordino] = useState(false)
  const elencoRef = useRef(null)
  const ricordaPosti = useScivola(elencoRef)
  const [renameTurnModal, setRenameTurnModal] = useState(null)
  // Si rinomina l'ORARIO e il TIPO, non il nome scritto a mano.
  //
  // Prima questa schermata cambiava solo `turns.name`, e sembrava funzionare:
  // la riga qui in TURNI mostra proprio quello. Ma la card della HOME mostra
  // `turns.time`, che restava com'era. Sandro scriveva «17.30 pei» per
  // sbaglio, lo correggeva da qui, lo vedeva giusto in TURNI, tornava in Home
  // e ritrovava «17.30 pei». Una correzione che non correggeva.
  //
  // Ora si modificano gli stessi due campi che si riempiono quando il turno
  // si crea, e `name` viene ricostruito da quelli: tutto resta allineato.
  const [renameTime, setRenameTime] = useState('')
  const [renameType, setRenameType] = useState('Misto')

  useEffect(() => { loadData() }, [])

  async function loadData() {
    const { data: t } = await run(
      // Due barriere invece di una. La regola del database resta quella che
      // protegge davvero — un filtro nel browser si aggira — ma il 29/9/2026
      // due coach si sono ritrovati i turni a vicenda, e con una barriera sola
      // non c'era niente dietro. Da qui ogni coach chiede solo i propri.
      // Nell'ordine scelto in Home con ⇅ RIORDINA (per orario finché non
      // lo si sceglie): lo stesso ordine in tutte le schermate.
      await conOrdineDeiTurni(supabase.from('turns').select('*').eq('coach_id', coach.id)),
      'Impossibile caricare i turni.'
    )
    setTurns(t || [])
    setLoading(false)
  }

  /** Sposta una persona di un posto e salva. */
  async function sposta(indice, passo) {
    const vicino = clients[indice + passo]
    if (!vicino) return
    const dopo = await spostaAccanto(clients, clients[indice].id, vicino.id)
    ricordaPosti()
    setClients(dopo)
  }

  async function loadClients(turn) {
    setSelectedTurn(turn)
    const { data } = await run(
      await conOrdineDelTurno(supabase.from('clients').select('*').eq('turn_id', turn.id)),
      'Impossibile caricare i clienti del turno.'
    )
    setClients(data || [])
    setView('turn')
  }

  async function saveTurn() {
    if (!turnTime.trim()) return
    setSaving(true)
    const { error } = await run(
      supabase.from('turns').insert({
        coach_id: coach.id,
        name: `${turnTime} — ${turnType}`,
        time: turnTime, type: turnType
      }),
      'Turno non creato. Controlla la connessione e riprova.'
    )
    setSaving(false)
    if (error) return
    await loadData()
    setTurnTime(''); setTurnType('Misto')
    setView('main')
  }

  async function saveClient() {
    if (!clientName.trim() || !clientSurname.trim()) return
    setSaving(true)
    const { error } = await run(
      supabase.from('clients').insert({
        turn_id: selectedTurn.id, name: clientName.trim(), surname: clientSurname.trim()
      }),
      'Cliente non aggiunto. Controlla la connessione e riprova.'
    )
    setSaving(false)
    if (error) return
    await loadClients(selectedTurn)
    setClientName(''); setClientSurname('')
  }

  async function deleteTurn(id) {
    setDeleteTurnConfirm(id)
    await contaPerdite(`turno:${id}`, () => perditeTurno(id))
  }

  async function contaPerdite(chi, conta) {
    setPerdite(undefined)
    contoPer.current = chi
    const p = await conta()
    if (contoPer.current === chi) setPerdite(p)
  }

  /** I turni vecchi hanno solo `name`: l'orario e il tipo si ricavano da lì. */
  function apriRinomina(turn) {
    setRenameTurnModal(turn)
    setRenameTime(turn.time || turn.name?.split('—')[0]?.trim() || '')
    const tipo = turn.type || turn.name?.split('—')[1]?.trim() || ''
    setRenameType(['Maschile', 'Femminile', 'Misto'].find(x => x.toLowerCase() === tipo.toLowerCase()) || 'Misto')
  }

  async function saveRenameTurn() {
    const time = renameTime.trim()
    if (!time) return
    // `name` si ricostruisce dai due campi invece di restare per conto suo:
    // è la stessa riga che scrive `saveTurn` quando il turno nasce.
    const modifiche = { name: `${time} — ${renameType}`, time, type: renameType }
    const { error } = await run(
      supabase.from('turns').update(modifiche).eq('id', renameTurnModal.id),
      'Turno non salvato.'
    )
    if (error) return
    setTurns(prev => prev.map(t => t.id === renameTurnModal.id ? { ...t, ...modifiche } : t))
    setRenameTurnModal(null)
  }

  // Finché la colonna dell'ordine non esiste nel database, le frecce non
  // compaiono: sposterebbero i nomi a schermo e poi, al prossimo accesso,
  // sarebbe tutto com'era.
  const [ordineAttivo, setOrdineAttivo] = useState(false)
  useEffect(() => {
    capacita().then(c => { setSilverAttivo(c.silver); setOrdineAttivo(c.ordinePersone); setNotaAttiva(c.notaPersona) })
  }, [])

  async function executeDeleteTurn() {
    const turnId = deleteTurnConfirm
    setSaving(true)
    // Le foreign key sono ON DELETE CASCADE fino in fondo (clients e cycles →
    // turns, cycle_exercises → cycles, client_loads e client_notes → clients e
    // cycle_exercises): questa singola riga porta via tutto, in una transazione
    // sola. Mancava solo il controllo dell'errore.
    const { error } = await run(
      supabase.from('turns').delete().eq('id', turnId),
      'Impossibile eliminare il turno.'
    )
    setSaving(false)
    setDeleteTurnConfirm(null)
    if (!error) notifyOk('Turno eliminato')
    await loadData()
  }

  async function toggleClient(client) {
    const { error } = await run(
      supabase.from('clients').update({ is_active: !client.is_active }).eq('id', client.id),
      `Impossibile ${client.is_active ? 'archiviare' : 'riattivare'} ${nomeCompleto(client)}.`
    )
    if (error) return
    await loadClients(selectedTurn)
  }

  // Edit client
  function openEditClient(client) {
    setEditClient(client)
    setEditName(client.name)
    setEditSurname(client.surname)
    setEditSilver(!!client.silver)
    setEditNota(client.nota || '')
  }

  async function saveEditClient() {
    if (!editName.trim() || !editSurname.trim()) return
    setSaving(true)
    const modifiche = { name: editName.trim(), surname: editSurname.trim() }
    // Il campo si manda solo se il database lo conosce: prima della
    // migrazione, una colonna sconosciuta farebbe fallire tutto il salvataggio,
    // nome compreso.
    if (silverAttivo) modifiche.silver = editSilver
    if (notaAttiva) modifiche.nota = editNota.trim().slice(0, 30) || null
    const { error } = await run(
      supabase.from('clients').update(modifiche).eq('id', editClient.id),
      'Modifiche al cliente non salvate.'
    )
    setSaving(false)
    if (error) return
    setClients(prev => prev.map(c => c.id === editClient.id ? { ...c, ...modifiche } : c))
    setEditClient(null)
  }

  // Delete client (with all loads)
  async function confirmDeleteClient(client) {
    setDeleteConfirm(client)
    await contaPerdite(`persona:${client.id}`, () => perditePersona(client.id))
  }

  async function executeDeleteClient() {
    const client = deleteConfirm
    setDeleteConfirm(null)
    // client_loads e client_notes hanno ON DELETE CASCADE su clients: la
    // cancellazione manuale che c'era prima era ridondante.
    const { error } = await run(
      supabase.from('clients').delete().eq('id', client.id),
      `Impossibile eliminare ${nomeCompleto(client)}.`
    )
    if (error) return
    setClients(prev => prev.filter(c => c.id !== client.id))
  }

  // ── TURN CLIENTS VIEW ──────────────────────────────────────────────────────
  if (view === 'turn') return (
    <div style={page}>
      <TopBar title={selectedTurn?.name} subtitle="Gestione clienti" onBack={() => setView('main')} />
      <div style={scroll} ref={elencoRef}>
        <div style={sectionLabel}>AGGIUNGI CLIENTE</div>
        <div style={{ display: 'flex', gap: '8px', marginBottom: '20px' }}>
          <input value={clientName} onChange={e => setClientName(e.target.value)} placeholder="Nome" style={{ ...inp, flex: 1 }} />
          <input value={clientSurname} onChange={e => setClientSurname(e.target.value)} placeholder="Cognome" style={{ ...inp, flex: 1 }} />
          <button onClick={saveClient} disabled={!clientName.trim() || !clientSurname.trim() || saving}
            style={{ background: 'var(--accento)', border: 'none', borderRadius: '4px', padding: '0 14px', color: '#fff', fontFamily: 'Barlow Condensed, sans-serif', fontWeight: '700', fontSize: '20px', opacity: !clientName.trim() || !clientSurname.trim() ? 0.3 : 1 }}>
            +
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
          <div style={{ ...sectionLabel, marginBottom: 0, flex: 1 }}>
            CLIENTI ({clients.filter(c => c.is_active).length} ATTIVI)
          </div>
          {clients.length > 1 && ordineAttivo && (
            <button onClick={() => setRiordino(v => !v)} style={{
              background: riordino ? 'var(--accento)' : 'var(--sup-alta)',
              border: `1px solid ${riordino ? 'var(--accento)' : 'var(--bordo)'}`,
              color: riordino ? '#fff' : 'var(--testo-chiaro)',
              fontFamily: 'Barlow Condensed, sans-serif', fontSize: '13px',
              fontWeight: '700', letterSpacing: '1px', padding: '0 14px', minHeight: '40px',
              borderRadius: '4px', cursor: 'pointer', flexShrink: 0,
            }}>{riordino ? '✓ FATTO' : '↑↓ RIORDINA'}</button>
          )}
        </div>
        {riordino && (
          <div style={{ color: 'var(--testo-medio)', fontSize: '13px', lineHeight: 1.45, marginBottom: '12px' }}>
            Spostali nell'ordine in cui li segui. Chi lavora in coppia mettilo
            vicino: li ritrovi così in tutte le schermate del turno.
          </div>
        )}
        {clients.map((client, indice) => (
          <div key={client.id} data-scivola={client.id} style={{ ...row, ...(client.silver && aloneSilver), opacity: client.is_active ? 1 : 0.45, marginBottom: '8px' }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontFamily: 'Barlow Condensed, sans-serif', fontSize: '16px', fontWeight: '700', color: '#fff', letterSpacing: '0.5px' }}>
                {nomeCompleto(client)}
                {client.silver && <span style={distintivoSilver}>SILVER</span>}
                <NotaPersona nota={client.nota} />
              </div>
              {!client.is_active && <div style={{ color: 'var(--testo-fioco)', fontSize: '13px', marginTop: '1px' }}>In archivio</div>}
            </div>
            {/* Riordinando restano solo le frecce: in quel momento non c'è
                niente altro da fare, e archiviare o eliminare per sbaglio
                mentre si sposta un nome sarebbe il danno peggiore. */}
            {riordino ? (
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <button onClick={() => sposta(indice, -1)} disabled={indice === 0} aria-label="Sposta su"
                  style={{ ...frecciaOrdine, opacity: indice === 0 ? 0.25 : 1 }}>↑</button>
                <button onClick={() => sposta(indice, +1)} disabled={indice === clients.length - 1} aria-label="Sposta giù"
                  style={{ ...frecciaOrdine, opacity: indice === clients.length - 1 ? 0.25 : 1 }}>↓</button>
              </div>
            ) : (
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
              <button onClick={() => openEditClient(client)} aria-label={`Modifica ${nomeCompleto(client)}`}
                style={{ background: 'var(--sup-alta)', border: '1px solid var(--bordo)', color: 'var(--testo-chiaro)', fontSize: '15px', minWidth: '44px', minHeight: '44px', padding: '0 10px', borderRadius: '4px' }}>
                <Icona nome="modifica" size={19} />
              </button>
              <button onClick={() => toggleClient(client)}
                style={{ background: 'var(--sup-alta)', border: '1px solid var(--sup-alta)', color: 'var(--testo-medio)', fontSize: '13px', fontFamily: 'Barlow Condensed, sans-serif', fontWeight: '700', letterSpacing: '1px', minHeight: '44px', padding: '0 10px', borderRadius: '4px' }}>
                {client.is_active ? 'ARCHIVIA' : 'RIATTIVA'}
              </button>
              <button onClick={() => confirmDeleteClient(client)} aria-label={`Elimina ${nomeCompleto(client)}`}
                style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)', color: 'rgba(239,68,68,0.85)', fontSize: '15px', minWidth: '44px', minHeight: '44px', padding: '0 10px', borderRadius: '4px' }}>
                <Icona nome="cestino" size={19} />
              </button>
            </div>
            )}
          </div>
        ))}
        {clients.length === 0 && <div style={emptyText}>Nessun cliente ancora.</div>}
        <div style={{ height: '20px' }} />
      </div>

      {/* Edit client modal */}
      {editClient && (
        <div className="velo-entra" style={overlay}>
          <div className="foglio-entra" style={sheet}>
            <div style={sheetTitle}>MODIFICA CLIENTE</div>
            <div style={{ ...fieldLabel, marginTop: '4px' }}>NOME</div>
            <input value={editName} onChange={e => setEditName(e.target.value)} placeholder="Nome" style={{ ...inp, marginBottom: '12px' }} />
            <div style={fieldLabel}>COGNOME</div>
            <input value={editSurname} onChange={e => setEditSurname(e.target.value)} placeholder="Cognome" style={{ ...inp, marginBottom: '20px' }} />
            {notaAttiva && (<>
              <div style={fieldLabel}>NOTA <span style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 400 }}>(facoltativa)</span></div>
              <input value={editNota} onChange={e => setEditNota(e.target.value)} maxLength={30}
                placeholder="es. nuova, over, arriva tardi" style={{ ...inp, marginBottom: '6px' }} />
              <div style={{ color: 'var(--testo-fioco)', fontSize: '13px', marginBottom: '20px' }}>
                Compare accanto al nome, in seduta e negli elenchi.
              </div>
            </>)}

            {/* Un interruttore solo, con scritto sotto cosa cambia: chi lo
                accende deve sapere che effetto ha senza doverlo chiedere. */}
            {silverAttivo && (
              <button type="button" onClick={() => setEditSilver(v => !v)} style={{
                ...comePulsante,
                display: 'flex', alignItems: 'center', gap: '14px', width: '100%',
                padding: '14px', marginBottom: '20px', borderRadius: '8px', cursor: 'pointer',
                background: editSilver ? 'rgba(212,217,224,.08)' : 'var(--sup-alta)',
                border: `1px solid ${editSilver ? 'var(--argento-bordo)' : 'var(--bordo)'}`,
                boxShadow: editSilver ? aloneSilver.boxShadow : 'none',
                textAlign: 'left',
              }}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontFamily: 'Barlow Condensed, sans-serif', fontSize: '17px', fontWeight: '800', letterSpacing: '1.5px', color: editSilver ? 'var(--argento)' : '#fff' }}>
                    SILVER
                  </span>
                  <span style={{ display: 'block', color: 'var(--testo-medio)', fontSize: '13px', lineHeight: 1.4, marginTop: '2px' }}>
                    Quando un coach aggiunge un ospite, in qualsiasi turno, i Silver compaiono per primi.
                  </span>
                </span>
                <span aria-hidden="true" style={{
                  flexShrink: 0, width: '46px', height: '26px', borderRadius: '13px', position: 'relative',
                  background: editSilver ? 'var(--argento-scuro)' : 'var(--bordo-forte)', transition: 'background .15s',
                }}>
                  <span style={{
                    position: 'absolute', top: '3px', left: editSilver ? '23px' : '3px',
                    width: '20px', height: '20px', borderRadius: '50%', background: '#fff', transition: 'left .15s',
                  }} />
                </span>
              </button>
            )}

            <button onClick={saveEditClient} disabled={saving || !editName.trim() || !editSurname.trim()}
              style={{ ...bigBtn, marginBottom: '10px', opacity: !editName.trim() || !editSurname.trim() ? 0.3 : 1 }}>
              {saving ? 'SALVATAGGIO...' : '✓ SALVA MODIFICHE'}
            </button>
            <button onClick={() => setEditClient(null)} style={cancelBtn}>Annulla</button>
          </div>
        </div>
      )}

      {/* Delete confirm modal */}
      {deleteConfirm && (
        <div className="velo-entra" style={overlay}>
          <div className="foglio-entra" style={sheet}>
            <div style={sheetTitle}>ELIMINA CLIENTE</div>
            <div style={{ color: 'var(--testo-medio)', fontSize: '14px', marginBottom: '6px' }}>
              Confermi di voler eliminare
            </div>
            <div style={{ fontFamily: 'Barlow Condensed, sans-serif', fontSize: '20px', fontWeight: '900', color: '#fff', marginBottom: '6px' }}>
              {nomeCompleto(deleteConfirm)}?
            </div>
            <div style={{ color: 'var(--testo-medio)', fontSize: '13px', marginBottom: '14px' }}>
              Se vuoi solo toglierla dal turno senza perdere niente, usa ARCHIVIA.
            </div>
            <AvvisoRosso perdite={perdite}
              senzaNumeri="Si cancellano anche tutti i suoi carichi e le sue note, di tutte le schede."
              nienteDaPerdere="Non ha ancora carichi né note: non si perde niente." />
            <button onClick={executeDeleteClient} disabled={perdite === undefined}
              style={{ ...bigBtn, background: 'rgba(239,68,68,0.9)', marginBottom: '10px', opacity: perdite === undefined ? 0.4 : 1 }}>
              <IconaTesto nome="cestino" />SÌ, ELIMINA
            </button>
            <button onClick={() => setDeleteConfirm(null)} style={cancelBtn}>Annulla</button>
          </div>
        </div>
      )}

      <BottomNav active="turns" navigate={navigate} goHome={goHome} />
    </div>
  )

  // ── ADD TURN VIEW ──────────────────────────────────────────────────────────
  if (view === 'addTurn') return (
    <div style={page}>
      <TopBar title="NUOVO TURNO" onBack={() => setView('main')} />
      <div style={scroll}>
        <div style={fieldLabel}>ORARIO</div>
        <input value={turnTime} onChange={e => setTurnTime(e.target.value)} placeholder="es. 13:30" style={inp} />
        <div style={{ ...fieldLabel, marginTop: '16px' }}>TIPO</div>
        <div style={{ display: 'flex', gap: '8px', marginBottom: '4px' }}>
          {['Maschile','Femminile','Misto'].map(t => (
            <button key={t} onClick={() => setTurnType(t)} style={{
              flex: 1, padding: '11px 6px', borderRadius: '4px', border: 'none',
              fontFamily: 'Barlow Condensed, sans-serif', fontSize: '14px', fontWeight: '700', letterSpacing: '0.5px',
              background: turnType === t ? 'var(--accento)' : 'var(--sup-alta)',
              color: turnType === t ? '#fff' : 'var(--testo-debole)'
            }}>{t.toUpperCase()}</button>
          ))}
        </div>
        <button onClick={saveTurn} disabled={saving || !turnTime.trim()}
          style={{ ...bigBtn, marginTop: '24px', opacity: !turnTime.trim() ? 0.3 : 1 }}>
          {saving ? 'SALVATAGGIO...' : '✓ SALVA TURNO'}
        </button>
      </div>
      <BottomNav active="turns" navigate={navigate} goHome={goHome} />
    </div>
  )

  // ── MAIN TURNS VIEW ────────────────────────────────────────────────────────
  return (
    <div style={page}>
      <TopBar title="TURNI" />
      <div style={scroll}>
        <div style={sectionLabel}>I MIEI TURNI</div>
        {loading && <ScheletroElenco righe={4} />}
        {turns.map(turn => (
          <div key={turn.id} style={{ ...row, marginBottom: '7px' }}>
            <button type="button" onClick={() => loadClients(turn)} style={{ ...comePulsante,  flex: 1, cursor: 'pointer', paddingLeft: '4px', minHeight: '44px' }}>
              <div style={{ fontFamily: 'Barlow Condensed, sans-serif', fontSize: '17px', fontWeight: '700', color: '#fff', letterSpacing: '0.5px' }}>
                {turn.name}
              </div>
              <div style={{ color: 'var(--testo-fioco)', fontSize: '13px', marginTop: '1px' }}>Tocca per gestire clienti</div>
            </button>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              {/* Fino al 27/11/2026 qui c'erano anche la matita e una ✕ da 21
                  pixel che eliminava il turno, attaccate: ora «Elimina» sta
                  dentro MODIFICA, lontano dal dito. */}
              <button onClick={() => apriRinomina(turn)} style={{ background: 'var(--sup-alta)', border: '1px solid var(--bordo-forte)', borderRadius: '4px', minHeight: '44px', padding: '0 14px', color: '#fff', fontFamily: 'Barlow Condensed, sans-serif', fontSize: '15px', fontWeight: '700', letterSpacing: '1px' }}>MODIFICA</button>
            </div>
          </div>
        ))}
        {!loading && turns.length === 0 && <div style={emptyText}>Nessun turno ancora.</div>}
        {/* spazio perché l'ultima riga non finisca sotto il pulsante flottante */}
        <div style={{ height: '76px' }} />
      </div>
      {renameTurnModal && (
        <div className="velo-entra" style={overlay}>
          <div className="foglio-entra" style={sheet}>
            <div style={sheetTitle}>MODIFICA TURNO</div>
            <div style={fieldLabel}>ORARIO</div>
            <input value={renameTime} onChange={e => setRenameTime(e.target.value)} autoFocus
              placeholder="es. 13:30" style={inp} />
            <div style={{ ...fieldLabel, marginTop: '16px' }}>TIPO</div>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '20px' }}>
              {['Maschile', 'Femminile', 'Misto'].map(x => (
                <button key={x} onClick={() => setRenameType(x)} style={{
                  flex: 1, padding: '11px 6px', borderRadius: '4px', border: 'none',
                  fontFamily: 'Barlow Condensed, sans-serif', fontSize: '14px', fontWeight: '700', letterSpacing: '0.5px',
                  background: renameType === x ? 'var(--accento)' : 'var(--sup-alta)',
                  color: renameType === x ? '#fff' : 'var(--testo-debole)',
                }}>{x.toUpperCase()}</button>
              ))}
            </div>

            <button onClick={saveRenameTurn} disabled={!renameTime.trim()}
              style={{ ...bigBtn, marginBottom: '10px', opacity: !renameTime.trim() ? 0.3 : 1 }}>✓ SALVA</button>
            <button onClick={() => setRenameTurnModal(null)} style={cancelBtn}>Annulla</button>
            <button onClick={() => { const id = renameTurnModal.id; setRenameTurnModal(null); deleteTurn(id) }}
              style={{ width: '100%', marginTop: '18px', minHeight: '48px', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.4)', borderRadius: '6px', color: 'rgba(239,68,68,0.95)', fontFamily: 'Barlow Condensed, sans-serif', fontSize: '15px', fontWeight: '700', letterSpacing: '1.5px' }}>
              <IconaTesto nome="cestino" />ELIMINA IL TURNO
            </button>
          </div>
        </div>
      )}

      {deleteTurnConfirm && (
        <div className="velo-entra" style={overlay}>
          <div className="foglio-entra" style={sheet}>
            <div style={sheetTitle}>ELIMINA TURNO</div>
            <div style={{ color: 'var(--testo-medio)', fontSize: '14px', marginBottom: '6px' }}>Confermi di voler eliminare</div>
            <div style={{ fontFamily: 'Barlow Condensed, sans-serif', fontSize: '20px', fontWeight: '900', color: '#fff', marginBottom: '12px' }}>
              {turns.find(x => x.id === deleteTurnConfirm)?.name || 'questo turno'}?
            </div>
            <AvvisoRosso perdite={perdite}
              senzaNumeri="Si cancellano anche tutte le persone del turno, le sue schede e tutti i carichi registrati."
              nienteDaPerdere="Il turno è vuoto: non ci sono persone né schede, non si perde niente." />
            <button onClick={executeDeleteTurn} disabled={perdite === undefined}
              style={{ ...bigBtn, background: 'rgba(239,68,68,0.9)', marginBottom: '10px', opacity: perdite === undefined ? 0.4 : 1 }}><IconaTesto nome="cestino" />SÌ, ELIMINA</button>
            <button onClick={() => setDeleteTurnConfirm(null)} style={cancelBtn}>Annulla</button>
          </div>
        </div>
      )}
      <PulsanteFlottante etichetta="NUOVO TURNO" onClick={() => setView('addTurn')} />
      <BottomNav active="turns" navigate={navigate} goHome={goHome} />
    </div>
  )
}

const page = { maxWidth: 'var(--colonna)', marginInline: 'auto', width: '100%', display: 'flex', flexDirection: 'column', height: 'var(--schermo)', background: 'var(--fondo)', overflow: 'hidden', position: 'relative' }
const scroll = { flex: 1, overflowY: 'auto', padding: '16px', WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }
const sectionLabel = { color: 'var(--testo-fioco)', fontSize: '12px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '2px', fontFamily: 'Barlow Condensed, sans-serif', marginBottom: '8px' }
const fieldLabel = { color: 'var(--testo-debole)', fontSize: '12px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '2px', marginBottom: '8px', fontFamily: 'Barlow Condensed, sans-serif' }
const inp = { width: '100%', background: 'var(--sup-alta)', border: '1px solid var(--bordo)', borderRadius: '4px', padding: '13px 14px', color: '#fff', fontSize: '16px', outline: 'none', boxSizing: 'border-box' }
const bigBtn = { width: '100%', background: 'var(--accento)', border: 'none', color: '#fff', padding: '14px', borderRadius: '4px', fontFamily: 'Barlow Condensed, sans-serif', fontSize: '14px', fontWeight: '800', letterSpacing: '2px', cursor: 'pointer' }
const row = { background: 'var(--sup)', border: '1px solid var(--sup-alta)', borderRadius: '6px', padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }
// Le frecce sono grandi come un pollice: si usano con le mani sudate.
const frecciaOrdine = { background: 'var(--sup-alta)', border: '1px solid var(--bordo)', color: '#fff', fontSize: '20px', lineHeight: 1, width: '46px', height: '42px', borderRadius: '4px', cursor: 'pointer' }
const emptyText = { color: 'var(--bordo-forte)', fontSize: '13px', textAlign: 'center', padding: '20px', border: '1px dashed var(--sup-alta)', borderRadius: '6px' }
const overlay = { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', zIndex: 50, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }
const sheet = { background: 'var(--superficie-modale)', borderTop: '1px solid var(--bordo)', borderRadius: '16px 16px 0 0', padding: '24px 16px 36px', width: '100%', maxWidth: 'var(--colonna)' }
const sheetTitle = { fontFamily: 'Barlow Condensed, sans-serif', fontSize: '20px', fontWeight: '900', color: '#fff', letterSpacing: '1px', marginBottom: '16px' }
const cancelBtn = { background: 'transparent', border: 'none', color: 'var(--testo-fioco)', width: '100%', padding: '10px', fontSize: '14px', cursor: 'pointer' }
