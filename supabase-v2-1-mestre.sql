-- RPG MESTRE DOS MAGOS 2.1 — módulos estruturados do Mestre.
-- Migração incremental e não destrutiva. Não altera contas, fichas ou campanhas existentes.
begin;

create table if not exists public.rmm_campaign_threats (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.rmm_campaigns(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  threat_type text not null default 'Criatura',
  element text not null default 'Nenhum',
  vd integer check (vd is null or vd between 0 and 9999),
  defense integer check (defense is null or defense between 0 and 999),
  max_hp integer check (max_hp is null or max_hp between 0 and 999999),
  movement text not null default '',
  attributes jsonb not null default '{}'::jsonb,
  skills jsonb not null default '{}'::jsonb,
  resistances jsonb not null default '{}'::jsonb,
  immunities text[] not null default '{}',
  vulnerabilities text[] not null default '{}',
  attacks jsonb not null default '[]'::jsonb,
  abilities jsonb not null default '[]'::jsonb,
  notes text not null default '',
  is_revealed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.rmm_campaign_npcs (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.rmm_campaigns(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  role text not null default '',
  disposition text not null default 'Indiferente',
  description text not null default '',
  public_notes text not null default '',
  secret_notes text not null default '',
  is_revealed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.rmm_campaign_scenes (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.rmm_campaigns(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  location text not null default '',
  summary text not null default '',
  gm_notes text not null default '',
  media jsonb not null default '[]'::jsonb,
  scene_order integer not null default 0,
  status text not null default 'planned' check (status in ('planned','active','completed','archived')),
  is_revealed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.rmm_campaign_clues (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.rmm_campaigns(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  description text not null default '',
  source text not null default '',
  visibility text not null default 'master' check (visibility in ('campaign','master','private')),
  discovered_by uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.rmm_campaign_missions (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.rmm_campaigns(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  objective text not null default '',
  status text not null default 'planned' check (status in ('planned','active','completed','failed','archived')),
  rewards jsonb not null default '[]'::jsonb,
  gm_notes text not null default '',
  is_revealed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists rmm_campaign_threats_campaign_idx on public.rmm_campaign_threats(campaign_id, is_revealed, name);
create index if not exists rmm_campaign_npcs_campaign_idx on public.rmm_campaign_npcs(campaign_id, is_revealed, name);
create index if not exists rmm_campaign_scenes_campaign_idx on public.rmm_campaign_scenes(campaign_id, status, scene_order);
create index if not exists rmm_campaign_clues_campaign_idx on public.rmm_campaign_clues(campaign_id, visibility, created_at desc);
create index if not exists rmm_campaign_missions_campaign_idx on public.rmm_campaign_missions(campaign_id, status, created_at desc);

alter table public.rmm_campaign_threats enable row level security;
alter table public.rmm_campaign_npcs enable row level security;
alter table public.rmm_campaign_scenes enable row level security;
alter table public.rmm_campaign_clues enable row level security;
alter table public.rmm_campaign_missions enable row level security;

revoke all on table public.rmm_campaign_threats, public.rmm_campaign_npcs, public.rmm_campaign_scenes,
  public.rmm_campaign_clues, public.rmm_campaign_missions from anon, authenticated;
grant select, insert, update, delete on table public.rmm_campaign_threats, public.rmm_campaign_npcs,
  public.rmm_campaign_scenes, public.rmm_campaign_clues, public.rmm_campaign_missions to authenticated;

-- Ameaças e NPCs: Mestres controlam os dados privados; jogadores só veem o que foi revelado.
drop policy if exists rmm_campaign_threats_select on public.rmm_campaign_threats;
create policy rmm_campaign_threats_select on public.rmm_campaign_threats for select to authenticated
  using (private.rmm_is_campaign_master(campaign_id) or created_by=(select auth.uid()));
drop policy if exists rmm_campaign_threats_insert on public.rmm_campaign_threats;
create policy rmm_campaign_threats_insert on public.rmm_campaign_threats for insert to authenticated
  with check (created_by=(select auth.uid()) and private.rmm_is_campaign_master(campaign_id));
drop policy if exists rmm_campaign_threats_update on public.rmm_campaign_threats;
create policy rmm_campaign_threats_update on public.rmm_campaign_threats for update to authenticated
  using (private.rmm_is_campaign_master(campaign_id)) with check (private.rmm_is_campaign_master(campaign_id));
drop policy if exists rmm_campaign_threats_delete on public.rmm_campaign_threats;
create policy rmm_campaign_threats_delete on public.rmm_campaign_threats for delete to authenticated
  using (private.rmm_is_campaign_master(campaign_id));

drop policy if exists rmm_campaign_npcs_select on public.rmm_campaign_npcs;
create policy rmm_campaign_npcs_select on public.rmm_campaign_npcs for select to authenticated
  using (private.rmm_is_campaign_master(campaign_id) or created_by=(select auth.uid()));
drop policy if exists rmm_campaign_npcs_insert on public.rmm_campaign_npcs;
create policy rmm_campaign_npcs_insert on public.rmm_campaign_npcs for insert to authenticated
  with check (created_by=(select auth.uid()) and private.rmm_is_campaign_master(campaign_id));
drop policy if exists rmm_campaign_npcs_update on public.rmm_campaign_npcs;
create policy rmm_campaign_npcs_update on public.rmm_campaign_npcs for update to authenticated
  using (private.rmm_is_campaign_master(campaign_id)) with check (private.rmm_is_campaign_master(campaign_id));
drop policy if exists rmm_campaign_npcs_delete on public.rmm_campaign_npcs;
create policy rmm_campaign_npcs_delete on public.rmm_campaign_npcs for delete to authenticated
  using (private.rmm_is_campaign_master(campaign_id));

-- Cenas e missões podem ser reveladas individualmente pelo Mestre.
drop policy if exists rmm_campaign_scenes_select on public.rmm_campaign_scenes;
create policy rmm_campaign_scenes_select on public.rmm_campaign_scenes for select to authenticated
  using (private.rmm_is_campaign_master(campaign_id));
drop policy if exists rmm_campaign_scenes_insert on public.rmm_campaign_scenes;
create policy rmm_campaign_scenes_insert on public.rmm_campaign_scenes for insert to authenticated
  with check (created_by=(select auth.uid()) and private.rmm_is_campaign_master(campaign_id));
drop policy if exists rmm_campaign_scenes_update on public.rmm_campaign_scenes;
create policy rmm_campaign_scenes_update on public.rmm_campaign_scenes for update to authenticated
  using (private.rmm_is_campaign_master(campaign_id)) with check (private.rmm_is_campaign_master(campaign_id));
drop policy if exists rmm_campaign_scenes_delete on public.rmm_campaign_scenes;
create policy rmm_campaign_scenes_delete on public.rmm_campaign_scenes for delete to authenticated
  using (private.rmm_is_campaign_master(campaign_id));

drop policy if exists rmm_campaign_clues_select on public.rmm_campaign_clues;
create policy rmm_campaign_clues_select on public.rmm_campaign_clues for select to authenticated
  using (private.rmm_is_campaign_member(campaign_id) and (visibility='campaign' or created_by=(select auth.uid()) or (visibility='master' and private.rmm_is_campaign_master(campaign_id))));
drop policy if exists rmm_campaign_clues_insert on public.rmm_campaign_clues;
create policy rmm_campaign_clues_insert on public.rmm_campaign_clues for insert to authenticated
  with check (created_by=(select auth.uid()) and private.rmm_is_campaign_member(campaign_id) and (visibility<>'master' or private.rmm_is_campaign_master(campaign_id)));
drop policy if exists rmm_campaign_clues_update on public.rmm_campaign_clues;
create policy rmm_campaign_clues_update on public.rmm_campaign_clues for update to authenticated
  using (private.rmm_is_campaign_member(campaign_id) and (created_by=(select auth.uid()) or private.rmm_is_campaign_master(campaign_id)))
  with check (private.rmm_is_campaign_member(campaign_id) and (created_by=(select auth.uid()) or private.rmm_is_campaign_master(campaign_id)) and (visibility<>'master' or private.rmm_is_campaign_master(campaign_id)));
drop policy if exists rmm_campaign_clues_delete on public.rmm_campaign_clues;
create policy rmm_campaign_clues_delete on public.rmm_campaign_clues for delete to authenticated
  using (private.rmm_is_campaign_member(campaign_id) and (created_by=(select auth.uid()) or private.rmm_is_campaign_master(campaign_id)));

drop policy if exists rmm_campaign_missions_select on public.rmm_campaign_missions;
create policy rmm_campaign_missions_select on public.rmm_campaign_missions for select to authenticated
  using (private.rmm_is_campaign_master(campaign_id));
drop policy if exists rmm_campaign_missions_insert on public.rmm_campaign_missions;
create policy rmm_campaign_missions_insert on public.rmm_campaign_missions for insert to authenticated
  with check (created_by=(select auth.uid()) and private.rmm_is_campaign_master(campaign_id));
drop policy if exists rmm_campaign_missions_update on public.rmm_campaign_missions;
create policy rmm_campaign_missions_update on public.rmm_campaign_missions for update to authenticated
  using (private.rmm_is_campaign_master(campaign_id)) with check (private.rmm_is_campaign_master(campaign_id));
drop policy if exists rmm_campaign_missions_delete on public.rmm_campaign_missions for delete to authenticated
  using (private.rmm_is_campaign_master(campaign_id));

-- Triggers updated_at.
create or replace function public.rmm_v21_touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at=now(); return new; end $$;

DO $$
declare t text;
begin
  foreach t in array array['rmm_campaign_threats','rmm_campaign_npcs','rmm_campaign_scenes','rmm_campaign_clues','rmm_campaign_missions'] loop
    execute format('drop trigger if exists %I on public.%I',t||'_updated_at',t);
    execute format('create trigger %I before update on public.%I for each row execute function public.rmm_v21_touch_updated_at()',t||'_updated_at',t);
    if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
      execute format('alter publication supabase_realtime add table public.%I',t);
    end if;
  end loop;
end $$;

commit;
