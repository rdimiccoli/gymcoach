import { test, expect } from '@playwright/test'
import { NOVITA } from '../src/lib/novita.js'

/**
 * Le prove dell'app vera, con il database finto (finto-supabase.js).
 * L'orologio è fermo al 27/11/2026 alle 13:35: il turno delle 13:30 è «in
 * corso» e la sua scheda (iniziata il 21/9, 8 settimane) è finita.
 */

const URL = '/prove/index.html'

async function apri(page, { novitaViste = NOVITA[0].id } = {}) {
  await page.clock.setFixedTime(new Date('2026-11-27T13:35:00'))
  await page.addInitScript(v => {
    localStorage.setItem('gymcoach.intro-vista', '1')
    localStorage.setItem('gymcoach.coach-attivo.u1', 'c1')
    if (v) localStorage.setItem('gymcoach.novita-viste', v)
  }, novitaViste)
  const errori = []
  page.on('pageerror', e => errori.push(e.message))
  await page.goto(URL)
  return errori
}

const scorreDiLato = page => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)

test.describe('telefono', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('Home: turno in corso, scheda finita, il prossimo, chi non si vede', async ({ page }) => {
    const errori = await apri(page)
    await expect(page.getByText('ORA IN CORSO')).toBeVisible()
    await expect(page.getByRole('button', { name: 'APRI IL TURNO' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'NUOVA SCHEDA DA QUESTA' })).toBeVisible()
    // Il turno delle 19:00 è il prossimo, con quanto manca.
    await expect(page.getByRole('button', { name: /^Prossimo turno: 19:00, tra \d+ h/ })).toBeVisible()
    await expect(page.getByText(/NON SI VEDONO DA 3 SETTIMANE · 1/)).toBeVisible()
    await expect(page.getByRole('button', { name: /Spira Luca/ })).toBeVisible()
    expect(await scorreDiLato(page)).toBe(false)
    expect(errori).toEqual([])
  })

  test('seduta: settimana extra, +2,5, PREC. che si copia', async ({ page }) => {
    const errori = await apri(page)
    await page.getByRole('button', { name: 'APRI IL TURNO' }).click()
    await expect(page.getByText('SCHEDA FINITA')).toBeVisible()
    await expect(page.getByText(/settimana 10, extra/)).toBeVisible()
    // L'anello in cima: 3 persone per 4 esercizi del giorno 1, nessuno segnato.
    await expect(page.getByRole('img', { name: '0 pesi segnati su 12' })).toBeVisible()
    // Sul telefono l'esercizio aperto sta nel pulsante grande: il primo è lo squat.
    await expect(page.getByRole('button', { name: /^Esercizio 1 di 3: Squat\./ })).toBeVisible()
    // PREC. si tocca: 52,5 diventa il peso di oggi
    await page.getByRole('button', { name: /Rifai il peso della volta prima: 4x8, 52.5/ }).click()
    await expect(page.getByRole('button', { name: /^Peso di oggi: 52.5 chili/ })).toBeVisible()
    // il + sale di 2,5 (lo squat di Marco va a salti di 2,5)
    const piu = page.getByRole('button', { name: 'Più 2,5 chili' }).first()
    await expect(piu).toHaveText('+2,5')
    await piu.click()
    await expect(page.getByText('55', { exact: true })).toBeVisible()
    await expect(page.getByRole('img', { name: '1 pesi segnati su 12' })).toBeVisible()
    expect(await scorreDiLato(page)).toBe(false)
    expect(errori).toEqual([])
  })

  test('nessuna schermata scorre di lato', async ({ page }) => {
    const errori = await apri(page)
    for (const voce of ['SCHEDE', 'TURNI', 'ATLETI', 'IMPOST.']) {
      await page.getByText(voce, { exact: true }).last().click()
      await page.waitForTimeout(300)
      expect(await scorreDiLato(page), voce).toBe(false)
    }
    expect(errori).toEqual([])
  })

  test('testo più grande, solo su questo telefono', async ({ page }) => {
    await apri(page)
    await page.getByText('IMPOST.', { exact: true }).last().click()
    await page.getByRole('radio', { name: 'Molto grande' }).click()
    expect(await page.evaluate(() => document.documentElement.dataset.testo)).toBe('molto')
    expect(await page.evaluate(() => localStorage.getItem('gymcoach.testo'))).toBe('molto')
  })

  test('mettere in ordine: doppioni trovati e uniti', async ({ page }) => {
    const errori = await apri(page)
    await page.getByText('IMPOST.', { exact: true }).last().click()
    await page.getByRole('button', { name: /Mettere in ordine/ }).click()
    await expect(page.getByText('PERSONE ISCRITTE DUE VOLTE · 1')).toBeVisible()
    await expect(page.getByText('ESERCIZI DOPPI · 1')).toBeVisible()
    await page.getByRole('button', { name: 'UNISCI…' }).first().click()
    await page.getByRole('button', { name: '✓ SÌ, UNISCI' }).click()
    await expect(page.getByText('PERSONE ISCRITTE DUE VOLTE · 0')).toBeVisible()
    expect(errori).toEqual([])
  })

  test('la casella vuota mostra il trattino, e + parte dalla volta prima', async ({ page }) => {
    const errori = await apri(page)
    await page.getByText('13:30').first().click()
    // La freccia › porta all'esercizio dopo.
    await page.getByRole('button', { name: 'Esercizio dopo: Panca piana' }).click()
    await expect(page.getByRole('button', { name: /^Esercizio 2 di 3: Panca piana\./ })).toBeVisible()
    // Il peso proposto («35?») è stato tolto il 3/12/2026.
    await expect(page.getByText(/PROPOSTA/)).toHaveCount(0)
    await expect(page.getByText('—').first()).toBeVisible()
    // La settimana scorsa 30 kg: + dà 32,5 (il passo della panca), non 35+2,5.
    await page.getByRole('button', { name: 'Più 2,5 chili' }).first().click()
    await expect.poll(() => page.evaluate(() =>
      window.__dbFinto.client_loads.find(l => l.client_id === 'p1' && l.cycle_exercise_id === 's2_e2' && l.week === 10)?.kg)).toBe(32.5)
    expect(errori).toEqual([])
  })

  test('sul telefono gli esercizi si scelgono dall\'elenco', async ({ page }) => {
    const errori = await apri(page)
    await page.getByRole('button', { name: 'APRI IL TURNO' }).click()
    // Il pulsante grande apre l'elenco di tutti gli esercizi del giorno.
    await page.getByRole('button', { name: /Tocca per vederli tutti/ }).click()
    await expect(page.getByRole('dialog', { name: 'Esercizi del giorno' })).toBeVisible()
    await expect(page.getByRole('tab', { name: /^Squat$/, selected: true })).toBeVisible()
    await page.getByRole('tab', { name: 'Rematore manubrio + Lat machine' }).click()
    // Si chiude da solo, e in cima c'è la superserie, con l'ultima freccia spenta.
    await expect(page.getByRole('dialog', { name: 'Esercizi del giorno' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: /^Esercizio 3 di 3: Rematore manubrio \+ Lat machine\./ })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Esercizio dopo' })).toBeDisabled()
    expect(await scorreDiLato(page)).toBe(false)
    expect(errori).toEqual([])
  })

  test('i massimali: si segnano dal profilo e si vedono nella seduta', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('gymcoach.prove.massimali', JSON.stringify([
      { id: 'mx1', client_id: 'p1', exercise_id: 'e1', kg: 60, data: '2026-10-01', coach: 'Sandro', creato: '2026-10-01T10:00:00Z' },
    ])))
    const errori = await apri(page)
    await page.getByRole('button', { name: 'APRI IL TURNO' }).click()
    // Lo squat di Marco: il massimale accanto a PREC. Luca non ne ha.
    const persona = nome => page.locator('article').filter({ has: page.getByRole('button', { name: nome, exact: true }) })
    await expect(persona('Bianchi Marco').getByText('MASSIMALE')).toBeVisible()
    await expect(persona('Bianchi Marco').getByText('60', { exact: true })).toBeVisible()
    await expect(persona('Spira Luca').getByText('MASSIMALE')).toHaveCount(0)

    // Dal nome al profilo: la sezione, con lo squat.
    await page.getByRole('button', { name: 'Bianchi Marco', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'MASSIMALI' })).toBeVisible()
    await expect(page.getByRole('button', { name: /^Squat: massimale 60 chili/ })).toBeVisible()

    // Uno nuovo: la panca, fra i suoi esercizi; un peso sbagliato non si salva.
    await page.getByRole('button', { name: 'AGGIUNGI' }).click()
    const nuovo = page.getByRole('dialog', { name: 'Nuovo massimale' })
    // In cima i fondamentali, nell'ordine della palestra; poi i suoi, poi tutti.
    await expect(nuovo.getByText('FONDAMENTALI')).toBeVisible()
    expect(await nuovo.getByRole('list').first().getByRole('button').allInnerTexts()).toEqual(['Panca piana', 'Squat', 'Military press'])
    await expect(nuovo.getByText('I SUOI ESERCIZI')).toBeVisible()
    await nuovo.getByRole('button', { name: 'Panca piana', exact: true }).click()
    await nuovo.getByLabel('CHILI').fill('ottanta')
    await expect(nuovo.getByText('Scrivi il peso in chili, per esempio 80 o 82,5.')).toBeVisible()
    await expect(nuovo.getByRole('button', { name: 'SALVA MASSIMALE' })).toBeDisabled()
    await nuovo.getByLabel('CHILI').fill('62,5')
    await nuovo.getByRole('button', { name: 'SALVA MASSIMALE' }).click()
    await expect(nuovo).toHaveCount(0)
    await expect(page.getByRole('button', { name: /^Panca piana: massimale 62,5 chili/ })).toBeVisible()
    expect(await page.evaluate(() => window.__dbFinto.massimali.find(m => m.exercise_id === 'e2'))).toMatchObject({ client_id: 'p1', kg: 62.5, data: '2026-11-27', coach: 'Sandro' })

    // Lo storico dello squat: togliere chiede conferma e dice cosa si perde.
    await page.getByRole('button', { name: /^Squat: massimale/ }).click()
    const storico = page.getByRole('dialog', { name: 'Massimali di Squat' })
    await storico.getByRole('button', { name: /^Togli il massimale di 60 chili/ }).click()
    await expect(storico.getByText('TOGLIERE QUESTO MASSIMALE?')).toBeVisible()
    await expect(storico.getByText(/i carichi delle schede restano tutti/)).toBeVisible()
    await storico.getByRole('button', { name: 'SÌ, TOGLI' }).click()
    await expect(storico).toHaveCount(0)
    await expect(page.getByRole('button', { name: /^Squat: massimale/ })).toHaveCount(0)

    // Di nuovo nella seduta: niente più sullo squat, 62,5 sulla panca.
    await page.getByRole('button', { name: 'Indietro' }).click()
    await expect(page.getByRole('button', { name: /^Esercizio 1 di 3: Squat\./ })).toBeVisible()
    await expect(persona('Bianchi Marco').getByText('MASSIMALE')).toHaveCount(0)
    await page.getByRole('button', { name: /^Esercizio dopo/ }).click()
    await expect(page.getByRole('button', { name: /^Esercizio 2 di 3: Panca piana\./ })).toBeVisible()
    await expect(persona('Bianchi Marco').getByText('62,5', { exact: true })).toBeVisible()
    // Anche nei dettagli, toccando il peso.
    await persona('Bianchi Marco').getByRole('button', { name: /^Peso di oggi/ }).click()
    await expect(page.getByText(/test del 27 nov 2026/)).toBeVisible()
    expect(await scorreDiLato(page)).toBe(false)
    expect(errori).toEqual([])
  })

  test('la domanda di Ruggiero: si risponde con un tocco, e non torna', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('gymcoach.prove.sondaggi', JSON.stringify([
      { id: 'q1', domanda: 'TI PIACCIONO LE NUOVE MODIFICHE?', attivo: true, creato: '2026-11-27T08:00:00Z' },
    ])))
    const errori = await apri(page)
    const domanda = page.getByRole('dialog', { name: 'TI PIACCIONO LE NUOVE MODIFICHE?' })
    await expect(domanda).toBeVisible()
    await domanda.getByRole('button', { name: 'SÌ' }).click()
    // SÌ chiude e basta: si resta in Home.
    await expect(domanda).toHaveCount(0)
    await expect(page.getByText('ORA IN CORSO')).toBeVisible()
    expect(await page.evaluate(() => window.__dbFinto.sondaggi_risposte))
      .toEqual([expect.objectContaining({ sondaggio_id: 'q1', coach_id: 'c1', coach: 'Sandro', risposta: 'si' })])
    // Tornando in Home non si ripresenta.
    await page.getByText('IMPOST.', { exact: true }).last().click()
    await page.getByText('HOME', { exact: true }).last().click()
    await expect(page.getByText('ORA IN CORSO')).toBeVisible()
    await expect(domanda).toHaveCount(0)
    expect(errori).toEqual([])
  })

  test('la domanda di Ruggiero: NO, SEGNALA apre la segnalazione già pronta', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('gymcoach.prove.sondaggi', JSON.stringify([
      { id: 'q2', domanda: 'TI PIACCIONO LE NUOVE MODIFICHE?', attivo: true, creato: '2026-11-27T08:00:00Z' },
    ])))
    const errori = await apri(page)
    await page.getByRole('dialog', { name: 'TI PIACCIONO LE NUOVE MODIFICHE?' }).getByRole('button', { name: 'NO, SEGNALA' }).click()
    await expect(page.getByRole('radio', { name: /DA CAMBIARE/ })).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByLabel('COSA CAMBIERESTI, E COME?')).toBeVisible()
    expect(await page.evaluate(() => window.__dbFinto.sondaggi_risposte[0].risposta)).toBe('no')
    expect(errori).toEqual([])
  })

  test('nuova scheda da quella finita: con un tocco, dalla Home', async ({ page }) => {
    const errori = await apri(page)
    await page.getByRole('button', { name: 'NUOVA SCHEDA DA QUESTA' }).click()
    // Il nome è già proposto, il giorno è oggi.
    await expect(page.getByLabel('NOME')).toHaveValue('Scheda Forza II')
    await expect(page.getByLabel('COMINCIA IL')).toHaveValue('2026-11-27')
    await page.getByRole('button', { name: 'CREA LA NUOVA SCHEDA' }).click()
    await expect(page.getByRole('heading', { name: '«Scheda Forza II» È PRONTA' })).toBeVisible()
    await page.getByRole('button', { name: 'VA BENE COSÌ' }).click()
    // In Home ora c'è la nuova, alla settimana 1, e la finita non c'è più.
    await expect(page.getByText('Scheda Forza II', { exact: true })).toBeVisible()
    await expect(page.getByText(/settimana 1 di 8/)).toBeVisible()
    await expect(page.getByRole('button', { name: 'NUOVA SCHEDA DA QUESTA' })).toHaveCount(0)
    const db = await page.evaluate(() => {
      const d = window.__dbFinto
      const nuova = d.cycles.find(c => c.name === 'Scheda Forza II')
      return {
        vecchiaAttiva: d.cycles.find(c => c.id === 's2').is_active,
        nuova: { turn_id: nuova.turn_id, start_date: nuova.start_date, settimane: nuova.settimane, giorni: nuova.giorni, is_active: nuova.is_active },
        esercizi: d.cycle_exercises.filter(e => e.cycle_id === nuova.id).map(e => `${e.day}:${e.exercise_id}:${e.superset_group || ''}`),
        // I pesi non si copiano: un peso copiato sembrerebbe un allenamento fatto.
        pesi: d.client_loads.filter(l => d.cycle_exercises.find(e => e.id === l.cycle_exercise_id)?.cycle_id === nuova.id).length,
      }
    })
    expect(db).toEqual({
      vecchiaAttiva: false,
      nuova: { turn_id: 't2', start_date: '2026-11-27', settimane: 8, giorni: 2, is_active: true },
      esercizi: ['1:e1:', '1:e2:', '1:e3:SS-A', '1:e4:SS-A', '2:e7:', '2:e5:CIR-A', '2:e6:CIR-A'],
      pesi: 0,
    })
    // Nella seduta della nuova, accanto alla casella c'è il peso della scheda prima.
    await page.getByRole('button', { name: 'APRI IL TURNO' }).click()
    await expect(page.getByText('SCHEDA PREC.').first()).toBeVisible()
    expect(errori).toEqual([])
  })

  test('il cruscotto: la settimana, le dieci prima, coach per coach', async ({ page }) => {
    const errori = await apri(page)
    await page.getByText('IMPOST.', { exact: true }).last().click()
    await page.getByRole('button', { name: /Cruscotto/ }).click()
    await expect(page.getByText('QUESTA SETTIMANA · DA LUNEDÌ 23/11')).toBeVisible()
    await expect(page.getByText('97', { exact: true }).first()).toBeVisible()
    await expect(page.getByText('Questa settimana', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Settimana del 16/11: 103 persone, 550 pesi' }).click()
    await expect(page.getByText(/Settimana del 16\/11: 103 persone · 550 pesi/)).toBeVisible()
    await expect(page.getByText('Sandro', { exact: true })).toBeVisible()
    await expect(page.getByText('Manu', { exact: true })).toBeVisible()
    await expect(page.getByText(/persona non si vede da 3 settimane/)).toBeVisible()
    await page.getByRole('button', { name: 'Vedi i numeri ›' }).click()
    await expect(page.getByRole('cell', { name: '23/11 (in corso)' })).toBeVisible()
    expect(await scorreDiLato(page)).toBe(false)
    expect(errori).toEqual([])
  })

  test('il registro degli errori: si scrive da solo, e nell\'app non si vede', async ({ page }) => {
    await apri(page)
    // Un errore del programma che nessuno gestisce finisce nel registro.
    // (Una promessa e non un timer: l'orologio finto delle prove si tiene
    // gli errori dei timer e non li fa arrivare alla pagina.)
    await page.addScriptTag({ content: "Promise.reject(new Error('prova del registro'))" })
    await expect.poll(() => page.evaluate(() => window.__dbFinto.errori_app.map(e => e.messaggio).join('|'))).toContain('prova del registro')
    // Ai coach non serve: nelle impostazioni non c'è.
    await page.getByText('IMPOST.', { exact: true }).last().click()
    await expect(page.getByText(/Versione dell'app/)).toBeVisible()
    await expect(page.getByText(/Registro degli errori/i)).toHaveCount(0)
  })

  test('le copie di sicurezza: scaricare una copia di tutto', async ({ page }) => {
    const errori = await apri(page)
    await page.getByText('IMPOST.', { exact: true }).last().click()
    await page.getByRole('button', { name: /Copie di sicurezza/ }).click()
    await expect(page.getByText(/Ancora nessuna/)).toBeVisible()
    const [scaricata] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'SCARICA UNA COPIA DI TUTTO' }).click(),
    ])
    expect(scaricata.suggestedFilename()).toMatch(/^gymcoach-copia-2026-11-27-\d{4}\.json$/)
    const testo = await (await scaricata.createReadStream()).toArray().then(pezzi => Buffer.concat(pezzi).toString('utf8'))
    const copia = JSON.parse(testo)
    expect(copia.app).toBe('GymCoach')
    expect(copia.tabelle.client_loads.length).toBeGreaterThan(10)
    expect(copia.tabelle.clients.length).toBe(7)
    expect(errori).toEqual([])
  })

  test('senza rete: la striscia in cima, e il turno si apre', async ({ page, context }) => {
    const errori = await apri(page)
    await expect(page.getByText('ORA IN CORSO')).toBeVisible()
    await context.setOffline(true)
    await expect(page.getByText('SENZA RETE')).toBeVisible()
    await page.getByText('13:30').first().click()
    await expect(page.getByText('SCHEDA FINITA')).toBeVisible()
    await expect(page.getByText('SENZA RETE')).toBeVisible()
    await context.setOffline(false)
    await expect(page.getByText('SENZA RETE')).toHaveCount(0)
    expect(errori).toEqual([])
  })

  test('le segnalazioni: si scrive, con la foto, e la bozza non si perde', async ({ page }) => {
    const errori = await apri(page)
    // In fondo alla Home, l'invito
    await page.getByRole('button', { name: /Qualcosa non va, o hai un'idea\?/ }).click()
    await page.getByRole('button', { name: '＋ SCRIVI UNA SEGNALAZIONE' }).click()
    await page.getByRole('radio', { name: /UN'IDEA/ }).click()
    await page.getByLabel('COSA TI PIACEREBBE AVERE?').fill('Vedere il peso massimo di ognuno')
    // si esce per sbaglio e si rientra: il testo c'è ancora
    await page.getByRole('button').first().click()
    await page.getByRole('button', { name: '＋ SCRIVI UNA SEGNALAZIONE' }).click()
    await expect(page.getByLabel('COSA TI PIACEREBBE AVERE?')).toHaveValue('Vedere il peso massimo di ognuno')
    // una foto dello schermo, piccola
    await page.locator('input[type="file"]').setInputFiles({
      name: 'schermo.png', mimeType: 'image/png',
      buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'),
    })
    await expect(page.getByAltText('La foto che stai mandando')).toBeVisible()
    await page.getByRole('button', { name: '✓ INVIA' }).click()
    await expect(page.getByText('INVIATA, GRAZIE!')).toBeVisible()
    const riga = await page.evaluate(() => window.__dbFinto.segnalazioni[0])
    expect(riga).toMatchObject({ tipo: 'idea', testo: 'Vedere il peso massimo di ognuno', coach_id: 'c1', coach: 'Sandro', stato: 'nuova' })
    expect(riga.foto).toMatch(/\.jpg$/)
    await page.getByRole('button', { name: 'VEDI LE SEGNALAZIONI' }).click()
    await expect(page.getByText('Vedere il peso massimo di ognuno')).toBeVisible()
    // nessun tasto per rispondere dentro l'app
    await expect(page.getByText(/sistemi l'app\?/)).toHaveCount(0)
    expect(await scorreDiLato(page)).toBe(false)
    expect(errori).toEqual([])
  })

  test('le segnalazioni: dal pulsante RISPONDI dell\'email, poi il coach vede la risposta', async ({ page }) => {
    const id = '6f1c2b0e-3a4d-4e5f-8a9b-0c1d2e3f4a5b'
    const chiave = 'a0b1c2d3-e4f5-4a6b-8c7d-9e0f1a2b3c4d'
    await page.addInitScript(([id, chiave]) => localStorage.setItem('gymcoach.prove.segnalazioni', JSON.stringify([{
      id, chiave, creata: '2026-11-27T12:00:00Z', tipo: 'problema', testo: 'Il + non salva nel turno delle 18',
      coach_id: 'c1', coach: 'Sandro', stato: 'nuova', risposta: null, aggiornata: null, anche_io: ['c2'], foto: null,
      dispositivo: 'iPad · Safari 17.2 · app', versione: '28/11 10:54', errori: '17:58 · Seduta · Carico non salvato',
    }])), [id, chiave])
    const errori = []
    page.on('pageerror', e => errori.push(e.message))
    await page.clock.setFixedTime(new Date('2026-11-27T13:35:00'))
    await page.addInitScript(() => {
      localStorage.setItem('gymcoach.intro-vista', '1')
      localStorage.setItem('gymcoach.coach-attivo.u1', 'c1')
    })
    await page.addInitScript(v => localStorage.setItem('gymcoach.novita-viste', v), NOVITA[0].id)

    // Un codice sbagliato non apre niente
    await page.goto(`${URL}?rispondi=${id}&chiave=b0b1c2d3-e4f5-4a6b-8c7d-9e0f1a2b3c4d`)
    await expect(page.getByText(/Questo collegamento non funziona/)).toBeVisible()

    // Quello giusto: la segnalazione, che diventa «letta»
    await page.goto(`${URL}?rispondi=${id}&chiave=${chiave}`)
    await expect(page.getByText('Il + non salva nel turno delle 18')).toBeVisible()
    await expect(page.getByText(/17:58 · Seduta · Carico non salvato/)).toBeVisible()
    await expect.poll(() => page.evaluate(() => window.__dbFinto.segnalazioni[0].stato)).toBe('letta')
    await page.getByRole('radio', { name: 'FATTA' }).click()
    await page.getByLabel(/LA TUA RISPOSTA/).fill('Fatto: ora salva subito')
    await page.getByRole('button', { name: '✓ SALVA' }).click()
    await expect(page.getByText('SALVATO')).toBeVisible()
    expect(await page.evaluate(() => window.__dbFinto.segnalazioni[0])).toMatchObject({ stato: 'fatta', risposta: 'Fatto: ora salva subito' })

    // Si passa all'app: il coach (qui Sandro) vede la novità in Home
    await page.getByRole('button', { name: 'APRI GYMCOACH' }).click()
    expect(await page.evaluate(() => window.location.search)).toBe('')
    await expect(page.getByText('SEGNALAZIONI · 1 NOVITÀ')).toBeVisible()
    await page.getByText('SEGNALAZIONI · 1 NOVITÀ').click()
    await expect(page.getByRole('button', { name: /CHIUSE · 1/ })).toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByText('↳ Fatto: ora salva subito')).toBeVisible()
    expect(await scorreDiLato(page)).toBe(false)
    expect(errori).toEqual([])
  })

  test('le segnalazioni: «anche io» su quella di un collega', async ({ page }) => {
    await apri(page)
    await page.evaluate(() => window.__dbFinto.segnalazioni.push({
      id: 'sx', creata: new Date().toISOString(), tipo: 'problema', testo: 'Il timer del circuito non suona', coach_id: 'c2', coach: 'Manu',
      stato: 'in_corso', risposta: null, aggiornata: null, anche_io: [], foto: null,
    }))
    await page.getByText('IMPOST.', { exact: true }).last().click()
    await page.getByRole('button', { name: /^Segnalazioni/ }).click()
    await page.getByRole('button', { name: /Il timer del circuito non suona/ }).click()
    await page.getByRole('button', { name: 'ANCHE IO' }).click()
    await expect(page.getByText('Anche: tu')).toBeVisible()
    expect(await page.evaluate(() => window.__dbFinto.segnalazioni[0].anche_io)).toEqual(['c1'])
  })

  test('dopo un aggiornamento compaiono le novità', async ({ page }) => {
    await apri(page, { novitaViste: '2026-11-01' })
    await expect(page.getByText(/NOVITÀ 1 DI \d/)).toBeVisible()
    await expect(page.getByText(NOVITA[0].schede[0].titolo)).toBeVisible()
  })
})

for (const [nome, larghezza, altezza] of [['iPad 9,7"', 1024, 768], ['iPad 9ª gen', 1080, 810], ['iPad Air', 1180, 820]]) {
  test(`${nome} sdraiato: la seduta è a due colonne`, async ({ page }) => {
    await page.setViewportSize({ width: larghezza, height: altezza })
    const errori = await apri(page)
    await page.getByText('13:30').first().click()
    await expect(page.getByRole('tab', { name: /^Squat$/, selected: true })).toBeVisible()
    await page.getByRole('tab', { name: /Panca piana/ }).click()
    await expect(page.getByRole('tab', { name: /Panca piana/, selected: true })).toBeVisible()
    // In colonna: la panca sta sotto lo squat, non accanto.
    const [squat, panca] = await Promise.all([/^Squat$/, /Panca piana/].map(n => page.getByRole('tab', { name: n }).boundingBox()))
    expect(panca.y).toBeGreaterThan(squat.y + squat.height - 1)
    expect(await scorreDiLato(page)).toBe(false)
    expect(errori).toEqual([])
  })
}

// Il 1/12/2026 Manu non riusciva a cercare un ospite sull'iPad: il foglio era
// più alto dello schermo e il campo per cercare finiva fuori, in alto.
for (const [nome, larghezza, altezza] of [['iPad sdraiato', 1112, 802], ['iPad in piedi', 834, 1080]]) {
  test(`${nome}: il foglio degli ospiti sta tutto nello schermo, anche cercando`, async ({ page }) => {
    await page.setViewportSize({ width: larghezza, height: altezza })
    const errori = await apri(page)
    // tante persone negli altri turni, come in palestra
    await page.evaluate(() => {
      for (let i = 0; i < 150; i++) window.__dbFinto.clients.push({ id: `x${i}`, name: `Nome${i}`, surname: `Cognome${i}`, turn_id: 't3', is_active: true })
    })
    await page.getByText('19:00').first().click()
    await page.getByRole('button', { name: '+ OSPITE' }).click()
    const titolo = page.getByText('CHI VIENE OGGI DA UN ALTRO TURNO?')
    const campo = page.getByPlaceholder('Cerca nome o cognome')
    await expect(titolo).toBeInViewport({ ratio: 1 })
    await expect(campo).toBeInViewport({ ratio: 1 })
    // si misura a foglio fermo, finita l'animazione di entrata
    await page.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running'))
    const prima = await campo.boundingBox()
    await campo.fill('Cognome149')
    await expect(page.getByRole('button', { name: /Cognome149 Nome149/ })).toBeInViewport()
    // il campo non si è spostato mentre l'elenco si accorciava
    expect((await campo.boundingBox()).y).toBeCloseTo(prima.y, 0)
    await expect(page.getByRole('button', { name: 'FATTO' })).toBeInViewport({ ratio: 1 })
    expect(errori).toEqual([])
  })
}

// Il 7/12/2026 Manu, da un iPad da 1024×768: «Scrolling». Con sette esercizi
// l'elenco di sinistra non ci stava, e per arrivare agli ultimi scorrevano via
// anche le persone. Ora ogni colonna scorre per conto suo.
test('iPad 9,7" sdraiato: l\'elenco degli esercizi scorre da solo', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 748 })
  const errori = await apri(page)
  await page.evaluate(() => {
    const d = window.__dbFinto
    ;[['x1', 'Laterali abduzione'], ['x2', 'Pulley'], ['x3', 'Trazioni'], ['x4', 'Gluteo 90'], ['x5', 'Abductor']].forEach(([id, name]) => d.exercises.push({ id, name }))
    const riga = (id, ex, i, g) => ({ id, cycle_id: 's2', exercise_id: ex, day: 1, sort_order: 10 + i, superset_group: g, reps_a: g ? '40s' : '4x10', reps_b: g ? '20s' : '4x8', reps_c: g ? '3' : '5x5' })
    d.cycle_exercises.push(riga('s2_x1', 'x1', 1, null), riga('s2_x2', 'x2', 2, null), riga('s2_x3', 'x3', 3, null), riga('s2_x4', 'x4', 4, 'CIR-B'), riga('s2_x5', 'x5', 5, 'CIR-B'))
  })
  await page.getByText('13:30').first().click()
  await expect(page.getByRole('tab', { name: /^Squat$/, selected: true })).toBeVisible()
  // Finito il passaggio animato fra le pagine, prima di scorrere.
  await page.waitForFunction(() => !document.documentElement.dataset.passaggio)
  const elenco = page.getByRole('tablist', { name: 'Esercizi del giorno' })
  const box = await elenco.boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + 80)
  await page.mouse.wheel(0, 2000)
  // L'ultimo esercizio arriva in vista, e le persone a destra non si sono mosse.
  await expect(page.getByRole('tab', { name: /Gluteo 90/ })).toBeInViewport({ ratio: 1 })
  expect(await page.evaluate(() => [...document.querySelectorAll('[data-scorre]')]
    .filter(c => !c.querySelector('[role=tablist]') && getComputedStyle(c).overflowY === 'auto')
    .map(c => c.scrollTop))).toEqual([0])
  expect(await scorreDiLato(page)).toBe(false)
  expect(errori).toEqual([])
})

test('iPad in piedi: una colonna sola', async ({ page }) => {
  await page.setViewportSize({ width: 810, height: 1080 })
  await apri(page)
  await page.getByText('13:30').first().click()
  await expect(page.getByText('SCHEDA FINITA')).toBeVisible()
  // Come sul telefono: il pulsante grande, e l'elenco solo toccandolo.
  await expect(page.getByRole('button', { name: /^Esercizio 1 di 3: Squat\./ })).toBeVisible()
  await expect(page.getByRole('tablist', { name: 'Esercizi del giorno' })).toHaveCount(0)
})
