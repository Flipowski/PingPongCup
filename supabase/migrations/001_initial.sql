-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Players
create table public.players (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete set null,
  display_name text not null,
  nickname text,
  avatar_url text,
  elo_rating integer not null default 1000,
  wins integer not null default 0,
  losses integer not null default 0,
  current_win_streak integer not null default 0,
  best_win_streak integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Seasons
create table public.seasons (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  start_date date not null,
  end_date date not null,
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);

-- Only one active season at a time
create unique index seasons_active_unique on public.seasons (is_active) where is_active = true;

-- Season Rankings (snapshot at season end)
create table public.season_rankings (
  id uuid primary key default uuid_generate_v4(),
  season_id uuid not null references public.seasons(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  final_rank integer not null,
  final_elo integer not null,
  wins integer not null default 0,
  losses integer not null default 0,
  unique(season_id, player_id)
);

-- Matches
create table public.matches (
  id uuid primary key default uuid_generate_v4(),
  season_id uuid not null references public.seasons(id) on delete restrict,
  challenger_id uuid not null references public.players(id) on delete restrict,
  challenged_id uuid not null references public.players(id) on delete restrict,
  winner_id uuid not null references public.players(id) on delete restrict,
  challenger_score integer not null,
  challenged_score integer not null,
  elo_change integer not null default 0,
  notes text,
  played_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  check (challenger_id <> challenged_id),
  check (winner_id = challenger_id or winner_id = challenged_id),
  check (challenger_score >= 0 and challenged_score >= 0)
);

-- Challenges
create table public.challenges (
  id uuid primary key default uuid_generate_v4(),
  season_id uuid not null references public.seasons(id) on delete restrict,
  challenger_id uuid not null references public.players(id) on delete restrict,
  challenged_id uuid not null references public.players(id) on delete restrict,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'rejected', 'expired', 'completed')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '48 hours',
  accepted_at timestamptz,
  check (challenger_id <> challenged_id)
);

-- Achievements
create table public.achievements (
  id uuid primary key default uuid_generate_v4(),
  player_id uuid not null references public.players(id) on delete cascade,
  type text not null,
  metadata jsonb not null default '{}',
  earned_at timestamptz not null default now()
);

-- Player rank history (daily snapshot for rank change arrows)
create table public.rank_snapshots (
  id uuid primary key default uuid_generate_v4(),
  player_id uuid not null references public.players(id) on delete cascade,
  season_id uuid not null references public.seasons(id) on delete cascade,
  rank integer not null,
  elo_rating integer not null,
  snapshot_date date not null default current_date,
  unique(player_id, season_id, snapshot_date)
);

-- RLS Policies
alter table public.players enable row level security;
alter table public.seasons enable row level security;
alter table public.season_rankings enable row level security;
alter table public.matches enable row level security;
alter table public.challenges enable row level security;
alter table public.achievements enable row level security;
alter table public.rank_snapshots enable row level security;

-- Everyone can read everything
create policy "Public read players" on public.players for select using (true);
create policy "Public read seasons" on public.seasons for select using (true);
create policy "Public read season_rankings" on public.season_rankings for select using (true);
create policy "Public read matches" on public.matches for select using (true);
create policy "Public read challenges" on public.challenges for select using (true);
create policy "Public read achievements" on public.achievements for select using (true);
create policy "Public read rank_snapshots" on public.rank_snapshots for select using (true);

-- Authenticated users can manage their own player record
create policy "Own player insert" on public.players for insert
  with check (auth.uid() = user_id);
create policy "Own player update" on public.players for update
  using (auth.uid() = user_id);

-- Authenticated users can create challenges
create policy "Create challenges" on public.challenges for insert
  with check (
    auth.uid() = (select user_id from public.players where id = challenger_id)
  );

-- Challenged player can update their own challenges (accept/reject)
create policy "Update own challenges" on public.challenges for update
  using (
    auth.uid() = (select user_id from public.players where id = challenged_id)
    or auth.uid() = (select user_id from public.players where id = challenger_id)
  );

-- Authenticated users can insert matches
create policy "Insert matches" on public.matches for insert
  with check (
    auth.uid() = (select user_id from public.players where id = challenger_id)
    or auth.uid() = (select user_id from public.players where id = challenged_id)
  );

-- Useful views
create or replace view public.leaderboard as
select
  p.*,
  row_number() over (order by p.elo_rating desc) as rank,
  case when p.wins + p.losses = 0 then 0
    else round(p.wins::numeric / (p.wins + p.losses) * 100, 1)
  end as win_rate,
  p.wins + p.losses as total_games
from public.players p
where p.is_active = true
order by p.elo_rating desc;

-- Insert default active season
insert into public.seasons (name, start_date, end_date, is_active)
values ('Seizoen 1', current_date, current_date + interval '3 months', true);
