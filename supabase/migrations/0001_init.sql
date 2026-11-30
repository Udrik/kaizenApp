-- KAIZEN · esquema inicial
-- Ejecutar en Supabase: SQL Editor → pegar y ejecutar (o `supabase db push`).
-- Cada fila pertenece a un usuario (auth.users) y está protegida por RLS.

create table if not exists public.preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
  onboarded boolean not null default false,
  default_daily_minutes integer not null default 30
);

create table if not exists public.goals (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  description text not null default '',
  category text not null check (category in ('health','learning','finance','career','personal','relationships','projects','other')),
  start_date date not null,
  deadline date,
  priority text not null check (priority in ('low','medium','high')),
  motivation text not null default '',
  outcome text not null default '',
  daily_minutes integer not null default 30,
  level text not null check (level in ('beginner','intermediate','advanced')),
  status text not null check (status in ('active','paused','completed','archived')),
  plan_source text check (plan_source in ('template','ai','manual')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  paused_at timestamptz,
  completed_at timestamptz
);

create table if not exists public.phases (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  goal_id uuid not null references public.goals (id) on delete cascade,
  "order" integer not null,
  title text not null,
  description text not null default '',
  duration_weeks integer not null default 1,
  status text not null check (status in ('pending','active','completed')),
  started_at timestamptz,
  completed_at timestamptz
);

create table if not exists public.milestones (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  goal_id uuid not null references public.goals (id) on delete cascade,
  phase_id uuid not null references public.phases (id) on delete cascade,
  "order" integer not null,
  title text not null,
  description text not null default '',
  completed_at timestamptz
);

create table if not exists public.actions (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  goal_id uuid not null references public.goals (id) on delete cascade,
  phase_id uuid not null references public.phases (id) on delete cascade,
  "order" integer not null,
  title text not null,
  completed_at timestamptz
);

create table if not exists public.habits (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  goal_id uuid references public.goals (id) on delete cascade,
  phase_id uuid references public.phases (id) on delete set null,
  "order" integer not null default 0,
  title text not null,
  description text not null default '',
  minutes integer not null default 5,
  -- {"type": "daily" | "weekdays" | "custom", "days": [0..6]}
  frequency jsonb not null default '{"type":"daily","days":[]}',
  difficulty smallint not null default 2 check (difficulty between 1 and 3),
  carry_over boolean not null default false,
  paused_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.habit_logs (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  habit_id uuid not null references public.habits (id) on delete cascade,
  date date not null,
  created_at timestamptz not null default now(),
  unique (habit_id, date)
);

create table if not exists public.activity_events (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  goal_id uuid references public.goals (id) on delete cascade,
  ref_id text,
  title text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.weekly_reviews (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  week_start date not null,
  wins text not null default '',
  difficulties text not null default '',
  improvements text not null default '',
  next_changes text not null default '',
  rating smallint not null default 3 check (rating between 1 and 5),
  completion_rate real not null default 0,
  completed integer not null default 0,
  scheduled integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, week_start)
);

create index if not exists goals_user_idx on public.goals (user_id);
create index if not exists phases_goal_idx on public.phases (goal_id);
create index if not exists milestones_phase_idx on public.milestones (phase_id);
create index if not exists actions_phase_idx on public.actions (phase_id);
create index if not exists habits_user_idx on public.habits (user_id);
create index if not exists habit_logs_user_date_idx on public.habit_logs (user_id, date);
create index if not exists events_user_created_idx on public.activity_events (user_id, created_at desc);

-- Row Level Security: cada usuario sólo ve y modifica sus filas.
do $$
declare t text;
begin
  foreach t in array array['preferences','goals','phases','milestones','actions','habits','habit_logs','activity_events','weekly_reviews']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format(
      'create policy "own rows" on public.%I for all using (auth.uid() = user_id) with check (auth.uid() = user_id)',
      t
    );
  end loop;
end $$;
