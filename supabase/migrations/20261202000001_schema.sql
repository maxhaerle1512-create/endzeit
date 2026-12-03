-- Endzeit-Einschätzung · Migration 1: Tabellen, Zugriffsregeln (RLS), Echtzeit
-- Regel: Clients lesen nur, was ihnen gehört. Geschrieben wird ausschließlich über die
-- geprüften Server-Funktionen (api_*) aus Migration 2.

create table public.players (
  id          uuid primary key references auth.users(id) on delete cascade,
  name        text not null default 'Überlebender' check (char_length(name) between 1 and 20),
  vor         integer not null default 300 check (vor >= 0),
  pts         bigint  not null default 0,
  games       integer not null default 0,
  falls       integer not null default 0,
  badges      jsonb   not null default '[]'::jsonb,
  own         jsonb   not null default '[]'::jsonb,
  eq          jsonb   not null default '{}'::jsonb,
  bk          jsonb   not null default '{}'::jsonb,
  last_chat   timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.cards (
  id    text primary key,
  tier  integer not null check (tier between 0 and 5),
  z     integer not null check (z between 1 and 10),
  ty    text not null,
  title text not null
);

create table public.votes (
  card_id text not null references public.cards(id) on delete cascade,
  user_id uuid not null references public.players(id) on delete cascade,
  t       integer not null check (t between 0 and 5),
  s       integer not null check (s between 0 and 6),
  ts      timestamptz not null default now(),
  primary key (card_id, user_id)
);

create table public.solo_runs (
  id          bigserial primary key,
  user_id     uuid not null references public.players(id) on delete cascade,
  deck        text[] not null,
  idx         integer not null default 0,
  results     jsonb not null default '[]'::jsonb,
  streak      integer not null default 0,
  zhits       integer not null default 0,
  fell        boolean not null default false,
  status      text not null default 'active' check (status in ('active','done','abandoned')),
  summary     jsonb,
  created_at  timestamptz not null default now(),
  finished_at timestamptz
);
create index solo_runs_user on public.solo_runs(user_id, status);

create table public.rooms (
  id         bigserial primary key,
  code       text not null unique check (code ~ '^[A-Z0-9]{5}$'),
  host       uuid not null references public.players(id),
  status     text not null default 'lobby' check (status in ('lobby','playing','ended')),
  phase      text not null default 'vote' check (phase in ('vote','reveal')),
  deck       text[] not null default '{}',
  idx        integer not null default 0,
  reveal     jsonb,
  final      jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  ended_at   timestamptz
);

create table public.room_players (
  room_id    bigint not null references public.rooms(id) on delete cascade,
  user_id    uuid not null references public.players(id) on delete cascade,
  name       text not null,
  hp         integer not null default 100,
  out        boolean not null default false,
  score      integer not null default 0,
  vote_idx   integer not null default -1,
  vote_t     integer,
  vote_s     integer,
  last_seen  timestamptz not null default now(),
  joined_at  timestamptz not null default now(),
  primary key (room_id, user_id)
);
create index room_players_user on public.room_players(user_id);

create table public.room_messages (
  id         bigserial primary key,
  room_id    bigint not null references public.rooms(id) on delete cascade,
  user_id    uuid not null references public.players(id) on delete cascade,
  name       text not null,
  msg        text not null check (char_length(msg) between 1 and 140),
  created_at timestamptz not null default now()
);
create index room_messages_room on public.room_messages(room_id, id);

create table public.history (
  id         bigserial primary key,
  user_id    uuid not null references public.players(id) on delete cascade,
  kind       text not null,
  data       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index history_user on public.history(user_id, id desc);

-- Mitgliedschaft prüfen ohne RLS-Rekursion
create or replace function public.is_room_member(p_room bigint) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.room_players where room_id = p_room and user_id = auth.uid())
$$;

alter table public.players       enable row level security;
alter table public.cards         enable row level security;
alter table public.votes         enable row level security;
alter table public.solo_runs     enable row level security;
alter table public.rooms         enable row level security;
alter table public.room_players  enable row level security;
alter table public.room_messages enable row level security;
alter table public.history       enable row level security;

create policy players_self   on public.players       for select to authenticated using (id = auth.uid());
create policy cards_all      on public.cards         for select to anon, authenticated using (true);
create policy solo_self      on public.solo_runs     for select to authenticated using (user_id = auth.uid());
create policy rooms_member   on public.rooms         for select to authenticated using (public.is_room_member(id));
create policy rp_member      on public.room_players  for select to authenticated using (public.is_room_member(room_id));
create policy msg_member     on public.room_messages for select to authenticated using (public.is_room_member(room_id));
create policy history_self   on public.history       for select to authenticated using (user_id = auth.uid());
-- votes: kein direkter Lesezugriff (nur zusammengefasst über Server-Funktionen)

revoke all on all tables in schema public from anon, authenticated;
grant select on public.players, public.cards, public.solo_runs, public.rooms, public.room_players,
               public.room_messages, public.history to authenticated;
grant select on public.cards to anon;
revoke execute on function public.is_room_member(bigint) from public;
grant execute on function public.is_room_member(bigint) to authenticated;

-- Echtzeit: Änderungen an Räumen, Spielern und Funk gehen live an alle Mitglieder
alter publication supabase_realtime add table public.rooms, public.room_players, public.room_messages;
