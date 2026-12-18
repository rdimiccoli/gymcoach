import { useState, useEffect, useRef } from 'react'
import { supabase } from '../supabaseClient'
import { run, notifyOk } from '../lib/notify'
import { capacita } from '../lib/capacita'
import { oggiLocale } from '../lib/schede'
import { perEsercizio, leggiKg, scriviKg, scriviData, eserciziDaProporre } from '../lib/massimali'
import { massimaliDi, segnaMassimale, togliMassimale } from '../lib/massimaliDb'
import { Icona } from './Icone'
import {
  velo, foglio, titoloFoglio, testoFoglio, etichetta, campo, condensato,
  pulsantePrincipale, pulsanteSecondario, pulsanteAnnulla, card,
} from '../lib/kit'

/**
 * I massimali di una persona, nel suo profilo.
 *
 * Un esercizio per riga, col massimale di adesso (l'ultimo test) in grande.
 * Toccando la riga si vede lo storico dei test e se ne toglie uno sbagliato;
 * con AGGIUNGI se ne segna uno nuovo: esercizio, chili, giorno del test.
 * Durante la seduta il numero compare accanto al peso della volta prima.
 *
 * Solo il numero, niente percentuali (Ruggiero, 18/12/2026). Prima della
 * migrazione-massimali.sql la sezione non c'è.
 *
 * `eserciziSuoi`: i nomi degli esercizi che la persona fa già, proposti
 * per primi quando si sceglie l'esercizio.
 */
export default function Massimali({ client, coach, eserciziSuoi = [] }) {
  const [attiva, setAttiva] = useState(false)
  const [righe, setRighe] = useState(null)        // null = sto caricando
  const [aperto, setAperto] = useState(null)      // il gruppo di un esercizio, per lo storico
  const [nuovo, setNuovo] = useState(null)        // { esercizio? }: il foglio per aggiungere

  useEffect(() => {
    let vivo = true
    capacita().then(async c => {
      if (!vivo || !c.massimali) return
      setAttiva(true)
      const r = await massimaliDi(client.id)
      if (vivo) setRighe(r || [])
    })
    return () => { vivo = false }
  }, [client.id])

  if (!attiva) return null
  const gruppi = perEsercizio(righe || [])
  // Lo storico aperto si rilegge dalle righe: dopo aver tolto un test, si
  // vede subito com'è rimasto.
  const gruppoAperto = aperto && gruppi.find(g => g.exerciseId === aperto)

  return (
    <section aria-labelledby="titolo-massimali" style={{ marginBottom: '20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
        <h2 id="titolo-massimali" style={{ ...titoletto, flex: 1 }}>MASSIMALI</h2>
        <button type="button" onClick={() => setNuovo({})} style={pulsanteAggiungi}>
          <Icona nome="piu" size={20} spessore={2.6} /> AGGIUNGI
        </button>
      </div>

      {righe === null && <div style={{ ...card, height: '64px', opacity: 0.5 }} aria-label="Carico i massimali" />}

      {righe?.length === 0 && (
        <div style={vuoto}>
          Nessun massimale segnato. Quando fate un test, tocca <b>AGGIUNGI</b>: il numero
          comparirà anche durante la seduta, accanto al peso.
        </div>
      )}

      {gruppi.map(g => (
        <button key={g.exerciseId} type="button" onClick={() => setAperto(g.exerciseId)}
          aria-label={`${g.nome}: massimale ${scriviKg(g.attuale.kg)} chili, del ${scriviData(g.attuale.data)}. Tocca per lo storico`}
          style={rigaEsercizio}>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={nomeEsercizio}>{g.nome}</span>
            <span style={{ display: 'block', color: 'var(--testo-debole)', fontSize: '14px', marginTop: '2px' }}>
              {scriviData(g.attuale.data)}
              {g.prima.length > 0 && <> · prima {scriviKg(g.prima[0].kg)} kg</>}
            </span>
          </span>
          <span style={{ fontFamily: condensato, fontSize: '30px', fontWeight: '900', color: '#fff', lineHeight: 1, whiteSpace: 'nowrap' }}>
            {scriviKg(g.attuale.kg)}<span style={{ fontSize: '16px', fontWeight: '700', color: 'var(--testo-medio)' }}> kg</span>
          </span>
          <Icona nome="avanti" size={20} style={{ color: 'var(--testo-fioco)', flexShrink: 0 }} />
        </button>
      ))}

      {gruppoAperto && (
        <Storico gruppo={gruppoAperto}
          onChiudi={() => setAperto(null)}
          onNuovo={() => { setNuovo({ esercizio: { id: gruppoAperto.exerciseId, name: gruppoAperto.nome } }); setAperto(null) }}
          onTolto={id => setRighe(prima => prima.filter(r => r.id !== id))} />
      )}

      {nuovo && (
        <NuovoMassimale client={client} coach={coach} eserciziSuoi={eserciziSuoi} esercizio={nuovo.esercizio}
          onChiudi={() => setNuovo(null)}
          onSalvato={riga => { setRighe(prima => [riga, ...(prima || [])]); setNuovo(null) }} />
      )}
    </section>
  )
}

/** Lo storico dei test su un esercizio: dal più recente, ognuno si può togliere. */
function Storico({ gruppo, onChiudi, onNuovo, onTolto }) {
  const [daTogliere, setDaTogliere] = useState(null)
  const [lavoro, setLavoro] = useState(false)
  const tutti = [gruppo.attuale, ...gruppo.prima]

  async function togli() {
    setLavoro(true)
    const ok = await togliMassimale(daTogliere.id)
    setLavoro(false)
    if (!ok) return
    notifyOk('Massimale tolto.')
    onTolto(daTogliere.id)
    setDaTogliere(null)
    // Tolto l'ultimo test, non resta niente da guardare.
    if (tutti.length === 1) onChiudi()
  }

  return (
    <div className="velo-entra" style={velo} onClick={e => { if (e.target === e.currentTarget && !lavoro) onChiudi() }}>
      <div className="foglio-entra" role="dialog" aria-modal="true" aria-label={`Massimali di ${gruppo.nome}`} style={foglio}>
        {daTogliere ? (<>
          <h2 style={titoloFoglio}>TOGLIERE QUESTO MASSIMALE?</h2>
          <p style={testoFoglio}>
            <b style={{ color: '#fff' }}>{gruppo.nome} · {scriviKg(daTogliere.kg)} kg</b>, del {scriviData(daTogliere.data)}.
            Si perde solo questo numero: i carichi delle schede restano tutti.
          </p>
          <button type="button" onClick={togli} disabled={lavoro}
            style={{ ...pulsantePrincipale, background: 'rgba(239,68,68,0.92)', opacity: lavoro ? 0.5 : 1 }}>
            {lavoro ? 'TOLGO…' : 'SÌ, TOGLI'}
          </button>
          <button type="button" onClick={() => setDaTogliere(null)} disabled={lavoro} style={pulsanteAnnulla}>Annulla</button>
        </>) : (<>
          <h2 style={titoloFoglio}>{gruppo.nome.toUpperCase()}</h2>
          <p style={testoFoglio}>I massimali segnati, dal più recente. Durante la seduta si vede il primo.</p>
          <ul style={{ listStyle: 'none', margin: '0 0 16px', padding: 0, display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {tutti.map((r, i) => (
              <li key={r.id} style={{ ...card, display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 10px 10px 14px', borderColor: i === 0 ? 'var(--acc-bordo)' : 'var(--sup-alta)' }}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ fontFamily: condensato, fontSize: '26px', fontWeight: '900', color: '#fff' }}>
                    {scriviKg(r.kg)}<span style={{ fontSize: '15px', fontWeight: '700', color: 'var(--testo-medio)' }}> kg</span>
                  </span>
                  {i === 0 && <span style={{ marginLeft: '8px', color: 'var(--accento)', fontFamily: condensato, fontSize: '13px', fontWeight: '800', letterSpacing: '1px' }}>ADESSO</span>}
                  <span style={{ display: 'block', color: 'var(--testo-debole)', fontSize: '14px' }}>
                    {scriviData(r.data)}{r.coach ? ` · segnato da ${r.coach}` : ''}
                  </span>
                </span>
                <button type="button" onClick={() => setDaTogliere(r)}
                  aria-label={`Togli il massimale di ${scriviKg(r.kg)} chili del ${scriviData(r.data)}`}
                  style={tastoTogli}>
                  <Icona nome="cestino" size={22} />
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={onNuovo} style={pulsantePrincipale}>
            <Icona nome="piu" size={22} spessore={2.6} /> NUOVO TEST
          </button>
          <button type="button" onClick={onChiudi} style={pulsanteAnnulla}>Chiudi</button>
        </>)}
      </div>
    </div>
  )
}

/**
 * Il foglio per segnare un massimale: prima l'esercizio (in cima i
 * fondamentali, poi quelli che la persona fa già), poi i chili e il giorno
 * del test, oggi se non si cambia.
 */
function NuovoMassimale({ client, coach, eserciziSuoi, esercizio: scelto, onChiudi, onSalvato }) {
  const [esercizio, setEsercizio] = useState(scelto || null)
  const [catalogo, setCatalogo] = useState(null)
  const [cerca, setCerca] = useState('')
  const [kg, setKg] = useState('')
  const [data, setData] = useState(oggiLocale())
  const [lavoro, setLavoro] = useState(false)
  const campoKg = useRef(null)

  useEffect(() => {
    if (esercizio || catalogo) return
    run(supabase.from('exercises').select('id, name').order('name'), 'Impossibile caricare gli esercizi.')
      .then(({ data: d }) => setCatalogo(d || []))
  }, [esercizio, catalogo])

  useEffect(() => { if (esercizio) campoKg.current?.focus() }, [esercizio])

  const peso = leggiKg(kg)
  const scritto = kg.trim() !== ''

  async function salva() {
    if (!peso || !data || lavoro) return
    setLavoro(true)
    const riga = await segnaMassimale({ clientId: client.id, exerciseId: esercizio.id, kg: peso, data, coach })
    setLavoro(false)
    if (!riga) return
    notifyOk(`Massimale salvato: ${esercizio.name}, ${scriviKg(peso)} kg`)
    onSalvato({ ...riga, exercises: riga.exercises || { name: esercizio.name } })
  }

  const { fondamentali, suoi, altri } = eserciziDaProporre(catalogo || [], eserciziSuoi, cerca)
  const scegli = e => { setEsercizio(e); setCerca('') }
  const voce = e => (
    <li key={e.id}>
      <button type="button" onClick={() => scegli(e)} style={rigaScelta}>
        <span style={{ flex: 1, minWidth: 0 }}>{e.name}</span>
        <Icona nome="avanti" size={18} style={{ color: 'var(--testo-fioco)' }} />
      </button>
    </li>
  )

  return (
    <div className="velo-entra" style={velo} onClick={e => { if (e.target === e.currentTarget && !lavoro) onChiudi() }}>
      <div className="foglio-entra" role="dialog" aria-modal="true" aria-label="Nuovo massimale" style={foglio}>
        <h2 style={titoloFoglio}>NUOVO MASSIMALE</h2>

        {!esercizio ? (<>
          <p style={testoFoglio}>Su quale esercizio?</p>
          <input value={cerca} onChange={e => setCerca(e.target.value)} placeholder="Cerca esercizio…"
            aria-label="Cerca esercizio" style={{ ...campo, marginBottom: '12px' }} />
          {catalogo === null && <p style={testoFoglio}>Carico gli esercizi…</p>}
          {catalogo && !fondamentali.length && !suoi.length && !altri.length && (
            <p style={testoFoglio}>Nessun esercizio trovato per «{cerca.trim()}».</p>
          )}
          {fondamentali.length > 0 && (<>
            <span style={etichetta}>FONDAMENTALI</span>
            <ul style={elenco}>{fondamentali.map(voce)}</ul>
          </>)}
          {suoi.length > 0 && (<>
            <span style={etichetta}>I SUOI ESERCIZI</span>
            <ul style={elenco}>{suoi.map(voce)}</ul>
          </>)}
          {altri.length > 0 && (<>
            <span style={etichetta}>{fondamentali.length || suoi.length ? 'TUTTI GLI ALTRI' : 'TUTTI GLI ESERCIZI'}</span>
            <ul style={elenco}>{altri.map(voce)}</ul>
          </>)}
          <button type="button" onClick={onChiudi} style={pulsanteAnnulla}>Annulla</button>
        </>) : (<>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', margin: '0 0 16px' }}>
            <span style={{ ...nomeEsercizio, flex: 1, fontSize: '20px' }}>{esercizio.name}</span>
            {!scelto && (
              <button type="button" onClick={() => setEsercizio(null)} style={{ ...pulsanteSecondario, width: 'auto', minHeight: '44px', fontSize: '15px' }}>
                CAMBIA
              </button>
            )}
          </div>

          <label htmlFor="massimale-kg" style={etichetta}>CHILI</label>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
            <input id="massimale-kg" ref={campoKg} value={kg} onChange={e => setKg(e.target.value)}
              inputMode="decimal" autoComplete="off" placeholder="80"
              onKeyDown={e => { if (e.key === 'Enter') salva() }}
              style={{ ...campo, fontSize: '32px', minHeight: '62px', flex: 1 }} />
            <span style={{ fontFamily: condensato, fontSize: '22px', fontWeight: '700', color: 'var(--testo-medio)' }}>kg</span>
          </div>
          <p role={scritto && !peso ? 'alert' : undefined}
            style={{ color: scritto && !peso ? 'var(--errore)' : 'var(--testo-debole)', fontSize: '14px', margin: '0 0 14px', minHeight: '20px' }}>
            {scritto && !peso ? 'Scrivi il peso in chili, per esempio 80 o 82,5.' : 'Il peso più alto alzato nel test.'}
          </p>

          <label htmlFor="massimale-data" style={etichetta}>GIORNO DEL TEST</label>
          <input id="massimale-data" type="date" value={data} onChange={e => setData(e.target.value)}
            style={{ ...campo, marginBottom: '18px' }} />

          <button type="button" onClick={salva} disabled={!peso || !data || lavoro}
            style={{ ...pulsantePrincipale, opacity: !peso || !data || lavoro ? 0.4 : 1 }}>
            {lavoro ? 'SALVO…' : 'SALVA MASSIMALE'}
          </button>
          <button type="button" onClick={onChiudi} disabled={lavoro} style={pulsanteAnnulla}>Annulla</button>
        </>)}
      </div>
    </div>
  )
}

const titoletto = {
  margin: 0, color: 'var(--testo-debole)', fontSize: '14px', letterSpacing: '2px',
  fontFamily: condensato, fontWeight: '800',
}
const pulsanteAggiungi = {
  ...pulsanteSecondario, width: 'auto', minHeight: '46px', fontSize: '16px', padding: '0 14px',
  background: 'var(--acc-riempimento-forte)', border: '1px solid var(--accento)', color: 'var(--accento)',
}
const vuoto = {
  color: 'var(--testo-medio)', fontSize: '15px', lineHeight: 1.45, padding: '14px 16px',
  border: '1px dashed var(--sup-alta)', borderRadius: 'var(--r-card)',
}
const rigaEsercizio = {
  ...card, display: 'flex', alignItems: 'center', gap: '12px', width: '100%', textAlign: 'left',
  padding: '12px 12px 12px 16px', marginBottom: '8px', minHeight: '64px', cursor: 'pointer',
  font: 'inherit', color: 'inherit', WebkitAppearance: 'none', boxSizing: 'border-box',
}
const nomeEsercizio = {
  display: 'block', fontFamily: condensato, fontSize: '18px', fontWeight: '800', color: '#fff',
  letterSpacing: '0.3px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
}
const tastoTogli = {
  width: '52px', height: '52px', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
  background: 'transparent', border: '1px solid rgba(239,68,68,0.45)', borderRadius: 'var(--r-pulsante)',
  color: '#f87171', cursor: 'pointer',
}
const elenco = { listStyle: 'none', margin: '0 0 14px', padding: 0, display: 'flex', flexDirection: 'column', gap: '6px' }
const rigaScelta = {
  display: 'flex', alignItems: 'center', gap: '10px', width: '100%', minHeight: '52px', padding: '0 14px',
  background: 'var(--sup)', border: '1px solid var(--sup-alta)', borderRadius: 'var(--r-pulsante)',
  color: '#fff', fontSize: '17px', textAlign: 'left', cursor: 'pointer', boxSizing: 'border-box',
}
