-- ═══════════════════════════════════════════════════════════════════════════
-- LA DOMANDA AI COACH: «TI PIACCIONO LE NUOVE MODIFICHE?»
--
-- Una domanda che Ruggiero accende quando vuole (di solito dopo un
-- aggiornamento). Ogni coach la vede una volta sola, appena torna in Home, e
-- risponde con un tocco: SÌ, oppure NO, SEGNALA (che apre le segnalazioni).
--
-- Aggiunge e basta: due tabelle nuove e una vista. Prima di lanciarla l'app
-- funziona come sempre, solo senza domanda (vedi src/lib/capacita.js).
-- Si può lanciare più volte: non rifà quello che c'è già.
-- ═══════════════════════════════════════════════════════════════════════════

-- Le domande. Quella che si vede è l'ultima con `attivo` = true.
create table if not exists sondaggi (
  id uuid primary key default gen_random_uuid(),
  domanda text not null default 'TI PIACCIONO LE NUOVE MODIFICHE?',
  attivo boolean not null default true,
  creato timestamptz not null default now()
);

-- Le risposte: una per coach e per domanda. Il nome del coach è scritto
-- anche in chiaro, così le risposte si leggono senza incroci.
create table if not exists sondaggi_risposte (
  id uuid primary key default gen_random_uuid(),
  sondaggio_id uuid not null references sondaggi(id),
  coach_id uuid references coaches(id) on delete set null,
  coach text,
  risposta text not null check (risposta in ('si', 'no')),
  creata timestamptz not null default now(),
  unique (sondaggio_id, coach_id)
);

-- Chi è entrato nell'app legge le domande e scrive la propria risposta.
-- Cambiare o cancellare una risposta dall'app no.
alter table sondaggi enable row level security;
alter table sondaggi_risposte enable row level security;

drop policy if exists "sondaggi: leggere" on sondaggi;
create policy "sondaggi: leggere" on sondaggi
  for select to authenticated using (auth.uid() is not null);

drop policy if exists "sondaggi_risposte: leggere" on sondaggi_risposte;
create policy "sondaggi_risposte: leggere" on sondaggi_risposte
  for select to authenticated using (auth.uid() is not null);

drop policy if exists "sondaggi_risposte: rispondere" on sondaggi_risposte;
create policy "sondaggi_risposte: rispondere" on sondaggi_risposte
  for insert to authenticated with check (auth.uid() is not null);

revoke all on sondaggi from anon, authenticated;
revoke all on sondaggi_risposte from anon, authenticated;
grant select on sondaggi to authenticated;
grant select, insert on sondaggi_risposte to authenticated;

-- Le risposte contate, domanda per domanda: la più recente in cima.
-- Si apre da Supabase → Table Editor → sondaggi_risultati.
create or replace view sondaggi_risultati with (security_invoker = true) as
  select s.creato, s.domanda, s.attivo,
         count(r.id) filter (where r.risposta = 'si') as si,
         count(r.id) filter (where r.risposta = 'no') as no,
         string_agg(r.coach || ': ' || r.risposta, ', ' order by r.creata) as chi,
         s.id
  from sondaggi s
  left join sondaggi_risposte r on r.sondaggio_id = s.id
  group by s.id
  order by s.creato desc;

-- Supabase dà a ogni vista nuova tutti i permessi, anche a chi non è
-- entrato: qui basta leggere, e solo da dentro l'app.
revoke all on sondaggi_risultati from anon, authenticated;
grant select on sondaggi_risultati to authenticated;


-- ═══ COME SI USA ═══════════════════════════════════════════════════════════
-- Fare la domanda (compare a ogni coach, una volta, appena torna in Home):
--
--   insert into sondaggi (domanda) values ('TI PIACCIONO LE NUOVE MODIFICHE?');
--
-- Il testo si può cambiare a piacere. Una domanda nuova spegne da sola quelle
-- di prima: l'app mostra solo l'ultima accesa, e chi aveva già risposto a
-- quella vecchia vede anche la nuova.
--
-- Spegnerla prima che rispondano tutti:
--
--   update sondaggi set attivo = false where attivo;
--
-- Leggere le risposte:
--
--   select * from sondaggi_risultati;
-- ═══════════════════════════════════════════════════════════════════════════
