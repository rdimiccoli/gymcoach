# GymCoach — regole per chi modifica l'app

- I testi che il coach vede e i commenti nel codice sono in italiano semplice.
  Chi usa l'app ha spesso più di cinquant'anni: pulsanti grandi, parole chiare.
- **Ogni modifica che il coach vede va annunciata nel tutorial delle novità**:
  una voce nuova in cima a `src/lib/novita.js` (istruzioni nel commento del
  file). Compare una volta sola su ogni telefono, dopo l'aggiornamento.
  Le correzioni invisibili non servono.
- Ogni cancellazione chiede prima conferma, e dice cosa si perde.
- Le migrazioni SQL in `supabase/` aggiungono e non cancellano mai niente;
  l'app deve funzionare uguale prima e dopo (vedi `src/lib/capacita.js`).
- Si pubblica portando `main` al ramo di lavoro: Vercel pubblica da solo.

## Già provato e scartato: non riproporre

- **Peso proposto** («55?» nella casella vuota della seduta, calcolato dai
  pesi della volta prima): in app dal 28/11 al 3/12/2026, tolto perché
  funzionava male. Ruggiero non lo vuole più in questo progetto.
- **Tema chiaro**: l'app resta scura (Ruggiero, 3/12/2026).
- **Avvisi sul telefono** (notifiche push ai coach): non interessano, non
  proporli più (Ruggiero, 3/12/2026). Le segnalazioni e gli errori arrivano
  a Ruggiero per email (vedi supabase/migrazione-segnalazioni.sql).
- **Modalità giro** (una persona alla volta a tutto schermo, si passa alla
  successiva in ordine): in palestra non c'è un ordine fisso, non servirebbe
  (Ruggiero, 3/12/2026).
- **Stelline e scintille** (✨ e simili, disegnate o emoji) come icona o
  decorazione: Ruggiero le detesta. Mai, in nessuna schermata (4/12/2026).
