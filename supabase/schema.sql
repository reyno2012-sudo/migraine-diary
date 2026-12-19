-- =============================================================================
-- 偏头痛图谱 (Migraine Atlas) · Supabase Postgres 数据库初始化脚本
-- 安全约束：所有表强制启用行级安全策略 (RLS)，仅允许本人 (auth.uid()) 读写
-- =============================================================================

-- 1. 加密整包快照表（支持本地优先一键云端双向同步）
create table if not exists public.migraine_snapshots (
  user_id uuid primary key references auth.users (id) on delete cascade,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.migraine_snapshots enable row level security;

create policy "Users can view own migraine snapshot"
  on public.migraine_snapshots for select
  using (auth.uid() = user_id);

create policy "Users can upsert own migraine snapshot"
  on public.migraine_snapshots for insert
  with check (auth.uid() = user_id);

create policy "Users can update own migraine snapshot"
  on public.migraine_snapshots for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own migraine snapshot"
  on public.migraine_snapshots for delete
  using (auth.uid() = user_id);

-- 2. 结构化发作明细表（便于后续扩展跨设备细粒度查询与医生共享链接）
create table if not exists public.migraine_episodes (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  episode_date date not null,
  start_time timestamptz not null,
  end_time timestamptz,
  pain_level smallint not null check (pain_level between 1 and 10),
  is_migraine_day boolean not null default true,
  pain_points jsonb not null default '[]'::jsonb,
  triggers text[] not null default '{}',
  symptoms text[] not null default '{}',
  medications jsonb not null default '[]'::jsonb,
  weather jsonb,
  during_period boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_migraine_episodes_user_date
  on public.migraine_episodes (user_id, episode_date desc);

alter table public.migraine_episodes enable row level security;

create policy "Users can manage own migraine episodes"
  on public.migraine_episodes for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. 每日无痛 / 保护因子 / 经期打卡表
create table if not exists public.daily_checkins (
  user_id uuid not null references auth.users (id) on delete cascade,
  checkin_date date not null,
  pain_free boolean not null default true,
  is_period_day boolean not null default false,
  protectors text[] not null default '{}',
  exposed_triggers text[] not null default '{}',
  sleep_hours numeric(3, 1),
  stress_level smallint check (stress_level between 1 and 5),
  notes text,
  primary key (user_id, checkin_date)
);

alter table public.daily_checkins enable row level security;

create policy "Users can manage own daily checkins"
  on public.daily_checkins for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
