-- ═══════════════════════════════════════════════════════════════════════════
-- I MASSIMALI DEI FONDAMENTALI
--
-- L'idea di Manu (segnalazione del 17/12/2026): segnare il massimale di una
-- persona su un esercizio — panca, squat, stacco — e vederlo durante la
-- seduta, accanto al peso della volta prima. Niente percentuali: solo il
-- numero (Ruggiero, 18/12/2026).
--
-- Ogni test è una riga: il massimale di oggi è l'ultimo segnato, quelli di
-- prima restano come storico nel profilo della persona.
--
-- Aggiunge e basta: una tabella nuova. Prima di lanciarla l'app funziona come
-- sempre, solo senza massimali (vedi src/lib/capacita.js).
-- Si può lanciare più volte: non rifà quello che c'è già.
-- ═══════════════════════════════════════════════════════════════════════════

create table if not exists massimali (
  id uuid primary key default gen_random_uuid(),
  -- Cancellando la persona o l'esercizio si cancellano anche i suoi
  -- massimali: l'app lo dice prima, nel riquadro rosso della conferma.
  client_id uuid not null references clients(id) on delete cascade,
  exercise_id uuid not null references exercises(id) on delete cascade,
  kg numeric not null check (kg > 0 and kg < 1000),
  data date not null default current_date,
  -- Chi l'ha segnato, anche in chiaro: si legge senza incroci.
  coach_id uuid references coaches(id) on delete set null,
  coach text,
  creato timestamptz not null default now()
);

create index if not exists massimali_persona_esercizio on massimali (client_id, exercise_id);
create index if not exists massimali_esercizio on massimali (exercise_id);

-- Chi è entrato nell'app legge, segna e toglie i massimali, come i carichi.
-- Cambiare serve solo quando si uniscono due persone o due esercizi doppi.
alter table massimali enable row level security;

drop policy if exists "massimali: leggere" on massimali;
create policy "massimali: leggere" on massimali
  for select to authenticated using (auth.uid() is not null);

drop policy if exists "massimali: segnare" on massimali;
create policy "massimali: segnare" on massimali
  for insert to authenticated with check (auth.uid() is not null);

drop policy if exists "massimali: spostare" on massimali;
create policy "massimali: spostare" on massimali
  for update to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);

drop policy if exists "massimali: togliere" on massimali;
create policy "massimali: togliere" on massimali
  for delete to authenticated using (auth.uid() is not null);

revoke all on massimali from anon, authenticated;
grant select, insert, update, delete on massimali to authenticated;


-- ═══ PER CONTROLLARE ═══════════════════════════════════════════════════════
-- Gli ultimi massimali segnati, con nomi:
--
--   select m.data, c.surname, c.name, e.name as esercizio, m.kg, m.coach
--   from massimali m
--   join clients c on c.id = m.client_id
--   join exercises e on e.id = m.exercise_id
--   order by m.creato desc limit 50;
-- ═══════════════════════════════════════════════════════════════════════════
