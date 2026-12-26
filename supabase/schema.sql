-- Dagplan – database i Supabase. Kjør hele filen én gang i Supabase → SQL Editor.
-- Innlogging: e-post med engangskode (Authentication → Providers → Email: slå på «Email OTP»).

-- 1) Synk: hele planen din som ett dokument per bruker. Appen fletter per oppgave/vane.
create table if not exists public.user_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  device text,
  updated_at timestamptz not null default now()
);
alter table public.user_state enable row level security;
drop policy if exists "egen plan" on public.user_state;
create policy "egen plan" on public.user_state for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 2) Delte lister (handling, husarbeid …)
create table if not exists public.lists (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  emoji text default '🛒',
  code text unique not null default upper(substr(md5(random()::text), 1, 6)),
  owner uuid not null references auth.users(id) on delete cascade default auth.uid(),
  created_at timestamptz default now()
);
create table if not exists public.list_members (
  list_id uuid references public.lists(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  name text,
  primary key (list_id, user_id)
);
create table if not exists public.list_items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.lists(id) on delete cascade,
  title text not null,
  done boolean default false,
  assignee text,
  created_by uuid default auth.uid(),
  updated_at timestamptz default now()
);
alter table public.lists enable row level security;
alter table public.list_members enable row level security;
alter table public.list_items enable row level security;

create or replace function public.is_member(l uuid) returns boolean language sql security definer stable set search_path = public as $$
  select exists(select 1 from list_members where list_id = l and user_id = auth.uid());
$$;

create or replace function public.is_owner(l uuid) returns boolean language sql security definer stable set search_path = public as $$
  select exists(select 1 from lists where id = l and owner = auth.uid());
$$;

drop policy if exists "se lister" on public.lists;
create policy "se lister" on public.lists for select using (public.is_member(id) or owner = auth.uid());
drop policy if exists "lage lister" on public.lists;
create policy "lage lister" on public.lists for insert with check (owner = auth.uid());
drop policy if exists "eier endrer" on public.lists;
create policy "eier endrer" on public.lists for update using (owner = auth.uid());
drop policy if exists "eier sletter" on public.lists;
create policy "eier sletter" on public.lists for delete using (owner = auth.uid());

drop policy if exists "se medlemmer" on public.list_members;
create policy "se medlemmer" on public.list_members for select using (public.is_member(list_id));
drop policy if exists "forlate" on public.list_members;
create policy "forlate" on public.list_members for delete using (user_id = auth.uid() or public.is_owner(list_id)); -- du kan gå ut selv, og eieren kan fjerne andre

drop policy if exists "punkter" on public.list_items;
drop policy if exists "se punkter" on public.list_items;
create policy "se punkter" on public.list_items for select using (public.is_member(list_id));
drop policy if exists "lage punkter" on public.list_items;
create policy "lage punkter" on public.list_items for insert with check (public.is_member(list_id) and created_by = auth.uid());
drop policy if exists "endre punkter" on public.list_items;
create policy "endre punkter" on public.list_items for update using (public.is_member(list_id)) with check (public.is_member(list_id));
drop policy if exists "slette punkter" on public.list_items;
create policy "slette punkter" on public.list_items for delete using (public.is_member(list_id));
-- Hvem som laget et punkt, kan ikke endres etterpå
create or replace function public.keep_creator() returns trigger language plpgsql set search_path = public as $$
begin new.created_by := old.created_by; new.list_id := old.list_id; return new; end $$;
drop trigger if exists keep_creator on public.list_items;
create trigger keep_creator before update on public.list_items for each row execute function public.keep_creator();

-- Eieren blir medlem automatisk
create or replace function public.list_owner_member() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into list_members(list_id, user_id, name) values (new.id, new.owner, null) on conflict do nothing;
  return new;
end $$;
drop trigger if exists list_owner_member on public.lists;
create trigger list_owner_member after insert on public.lists for each row execute function public.list_owner_member();

-- Bli med i en liste med kode (f.eks. fra partneren din)
create or replace function public.join_list(p_code text, p_name text default null) returns uuid language plpgsql security definer set search_path = public as $$
declare l uuid;
begin
  select id into l from lists where code = upper(trim(p_code));
  if l is null then raise exception 'Fant ingen liste med den koden'; end if;
  insert into list_members(list_id, user_id, name) values (l, auth.uid(), p_name) on conflict (list_id, user_id) do update set name = excluded.name;
  return l;
end $$;

-- 3) Booking-side: andre ser når du er ledig og booker tid
create table if not exists public.booking_pages (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  slug text unique not null,
  title text not null default 'Book et møte',
  intro text,
  minutes int not null default 30,
  enabled boolean not null default true,
  free jsonb not null default '[]'::jsonb,   -- ledige luker [{s:"2026-12-16T09:00:00Z", e:"..."}] publisert fra appen
  updated_at timestamptz default now()
);
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users(id) on delete cascade,
  start_at timestamptz not null,
  end_at timestamptz not null,
  name text not null,
  contact text,
  note text,
  status text not null default 'ny',          -- ny | bekreftet | avslått | hentet
  created_at timestamptz default now()
);
alter table public.booking_pages enable row level security;
alter table public.bookings enable row level security;
drop policy if exists "egen side" on public.booking_pages;
create policy "egen side" on public.booking_pages for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "egne bookinger" on public.bookings;
create policy "egne bookinger" on public.bookings for all using (auth.uid() = owner) with check (auth.uid() = owner);

-- Offentlig: hent en side – ledige vinduer og opptatte tider (uten navn), så siden kan regne ut ledige starttider
create or replace function public.booking_page(p_slug text) returns jsonb language sql security definer stable set search_path = public as $$
  select jsonb_build_object('title', p.title, 'intro', p.intro, 'minutes', p.minutes,
    'free', coalesce((select jsonb_agg(f) from jsonb_array_elements(p.free) f where (f->>'e')::timestamptz > now()), '[]'::jsonb),
    'busy', coalesce((select jsonb_agg(jsonb_build_object('s', b.start_at, 'e', b.end_at)) from bookings b
      where b.owner = p.user_id and b.status <> 'avslått' and b.end_at > now()), '[]'::jsonb))
  from booking_pages p where p.slug = lower(p_slug) and p.enabled;
$$;

-- Offentlig: book en luke (sjekker at den fortsatt er ledig)
create or replace function public.book_slot(p_slug text, p_start timestamptz, p_name text, p_contact text, p_note text) returns uuid language plpgsql security definer set search_path = public as $$
declare p booking_pages; e timestamptz; id uuid;
begin
  select * into p from booking_pages where slug = lower(p_slug) and enabled;
  if p.user_id is null then raise exception 'Siden finnes ikke'; end if;
  if length(coalesce(trim(p_name), '')) < 2 then raise exception 'Skriv navnet ditt'; end if;
  -- Én booking om gangen per side: to som trykker samtidig kan ikke få samme tid
  perform pg_advisory_xact_lock(hashtext('dagplan-booking:' || p.user_id::text));
  if p_start <= now() then raise exception 'Tiden er allerede passert'; end if;
  if (select count(*) from bookings b where b.owner = p.user_id and b.created_at > now() - interval '1 hour') >= 15
    or (select count(*) from bookings b where b.owner = p.user_id and b.created_at > now() - interval '1 day') >= 40 then
    raise exception 'Det er kommet mange bookinger nå. Prøv igjen om litt'; end if;
  e := p_start + make_interval(mins => p.minutes);
  if not exists (select 1 from jsonb_array_elements(p.free) f where (f->>'s')::timestamptz <= p_start and (f->>'e')::timestamptz >= e) then
    raise exception 'Tiden er ikke ledig lenger'; end if;
  if exists (select 1 from bookings b where b.owner = p.user_id and b.status <> 'avslått' and b.start_at < e and b.end_at > p_start) then
    raise exception 'Noen booket akkurat denne tiden'; end if;
  insert into bookings(owner, start_at, end_at, name, contact, note) values (p.user_id, p_start, e, left(p_name, 80), left(p_contact, 120), left(p_note, 500)) returning bookings.id into id;
  return id;
end $$;

grant execute on function public.booking_page(text) to anon, authenticated;
grant execute on function public.book_slot(text, timestamptz, text, text, text) to anon, authenticated;
grant execute on function public.join_list(text, text) to authenticated;

-- ============================================================
-- v10: «Oss»-dag, e-post inn som oppgaver, ukesoppsummering
-- (trygt å kjøre hele filen på nytt)
-- ============================================================

-- 4) «Oss»: oppgaver du deler med partneren. En liste med kind = 'oss' er felles dag-plan for to (eller flere).
alter table public.lists add column if not exists kind text not null default 'list';
alter table public.list_items add column if not exists date text;          -- 2026-12-16
alter table public.list_items add column if not exists at int;             -- minutter etter midnatt, eller null
alter table public.list_items add column if not exists min int;
alter table public.list_items add column if not exists src text;           -- oppgave-id hos den som delte
alter table public.list_items add column if not exists by_name text;       -- hvem som delte
drop index if exists public.list_items_src;
create unique index if not exists list_items_src2 on public.list_items(list_id, src);  -- null-verdier teller ikke som like

-- 5) Innboks-adresse: en hemmelig nøkkel per bruker, så e-post (Gmail-skript), snarveier o.l. kan legge inn oppgaver
create table if not exists public.inbox_tokens (
  user_id uuid primary key references auth.users(id) on delete cascade,
  token text unique not null default encode(gen_random_bytes(18), 'hex'),
  created_at timestamptz default now()
);
create table if not exists public.inbox_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  notes text,
  source text,
  created_at timestamptz default now()
);
alter table public.inbox_tokens enable row level security;
alter table public.inbox_items enable row level security;
drop policy if exists "egen nøkkel" on public.inbox_tokens;
create policy "egen nøkkel" on public.inbox_tokens for select using (auth.uid() = user_id);
drop policy if exists "egen innboks" on public.inbox_items;
create policy "egen innboks" on public.inbox_items for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Hent (eller lag) nøkkelen min. Ny = true lager en ny nøkkel (hvis den gamle har lekket).
create or replace function public.my_inbox_token(p_new boolean default false) returns text language plpgsql security definer set search_path = public, extensions as $$
declare t text;
begin
  if auth.uid() is null then raise exception 'Ikke innlogget'; end if;
  if p_new then delete from inbox_tokens where user_id = auth.uid(); end if;
  insert into inbox_tokens(user_id) values (auth.uid()) on conflict (user_id) do nothing;
  select token into t from inbox_tokens where user_id = auth.uid();
  return t;
end $$;

-- Offentlig med nøkkel: legg en oppgave i innboksen (fra Gmail-skriptet, iPhone-snarvei, Zapier …)
create or replace function public.add_inbox(p_token text, p_title text, p_notes text default null, p_source text default null) returns uuid language plpgsql security definer set search_path = public as $$
declare u uuid; id uuid;
begin
  select user_id into u from inbox_tokens where token = p_token;
  if u is null then raise exception 'Ugyldig nøkkel'; end if;
  if length(coalesce(trim(p_title), '')) = 0 then raise exception 'Mangler tittel'; end if;
  if (select count(*) from inbox_items where user_id = u and created_at > now() - interval '1 hour') > 120 then raise exception 'For mange på kort tid'; end if;
  insert into inbox_items(user_id, title, notes, source) values (u, left(trim(p_title), 300), left(p_notes, 4000), left(p_source, 40)) returning inbox_items.id into id;
  return id;
end $$;

-- Offentlig med nøkkel: ukesoppsummeringen appen sist regnet ut (brukes av e-post-skriptet søndag kveld)
create or replace function public.week_digest(p_token text) returns jsonb language sql security definer stable set search_path = public as $$
  select s.data->'digest' from user_state s join inbox_tokens t on t.user_id = s.user_id where t.token = p_token;
$$;

grant execute on function public.my_inbox_token(boolean) to authenticated;
grant execute on function public.add_inbox(text, text, text, text) to anon, authenticated;
grant execute on function public.week_digest(text) to anon, authenticated;
