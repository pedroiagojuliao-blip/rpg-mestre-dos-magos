-- RPG MESTRE DOS MAGOS — esquema inicial multiplayer
-- Execute todo este arquivo no Supabase > SQL Editor > New query.
-- Este script usa apenas a publishable key no navegador; permissões ficam no RLS.

create table if not exists public.rmm_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Aventureiro' check (char_length(display_name) between 1 and 48),
  role text not null default 'player' check (role in ('player','master')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.rmm_campaigns (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 80),
  description text not null default '' check (char_length(description) <= 500),
  invite_code text not null unique check (invite_code ~ '^[A-HJ-NP-Z2-9]{5,12}$'),
  created_by uuid not null references auth.users(id) on delete cascade,
  status text not null default 'active' check (status in ('active','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.rmm_campaign_members (
  campaign_id uuid not null references public.rmm_campaigns(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  member_role text not null default 'player' check (member_role in ('master','player')),
  joined_at timestamptz not null default now(),
  primary key (campaign_id,user_id)
);

create table if not exists public.rmm_characters (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  campaign_id uuid references public.rmm_campaigns(id) on delete set null,
  name text not null check (char_length(name) between 1 and 80),
  class_name text not null default '',
  origin text not null default '',
  nex integer not null default 5 check (nex between 0 and 99),
  hp integer not null default 20 check (hp >= 0),
  max_hp integer not null default 20 check (max_hp > 0),
  pe integer not null default 5 check (pe >= 0),
  max_pe integer not null default 5 check (max_pe > 0),
  sanity integer not null default 20 check (sanity >= 0),
  max_sanity integer not null default 20 check (max_sanity > 0),
  attributes jsonb not null default '{"for":1,"agi":1,"int":1,"pre":1,"vit":1}'::jsonb,
  skills jsonb not null default '[]'::jsonb,
  inventory jsonb not null default '[]'::jsonb,
  notes text not null default '' check (char_length(notes) <= 10000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (hp <= max_hp),
  check (pe <= max_pe),
  check (sanity <= max_sanity)
);

create table if not exists public.rmm_campaign_events (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.rmm_campaigns(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null check (event_type in ('chat','roll','combat','asset','note','system')),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists rmm_campaigns_created_by_idx on public.rmm_campaigns(created_by);
create index if not exists rmm_campaign_members_user_idx on public.rmm_campaign_members(user_id);
create index if not exists rmm_characters_owner_idx on public.rmm_characters(owner_id);
create index if not exists rmm_characters_campaign_idx on public.rmm_characters(campaign_id);
create index if not exists rmm_events_campaign_created_idx on public.rmm_campaign_events(campaign_id,created_at desc);

-- Funções auxiliares ficam em schema não exposto pela Data API.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- SECURITY DEFINER evita recursão entre políticas RLS relacionadas.
create or replace function private.rmm_is_campaign_member(p_campaign_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.rmm_campaign_members m
    where m.campaign_id = p_campaign_id and m.user_id = (select auth.uid())
  );
$$;

create or replace function private.rmm_is_campaign_master(p_campaign_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.rmm_campaigns c
    where c.id = p_campaign_id and c.created_by = (select auth.uid())
  ) or exists (
    select 1 from public.rmm_campaign_members m
    where m.campaign_id = p_campaign_id and m.user_id = (select auth.uid()) and m.member_role = 'master'
  );
$$;

create or replace function private.rmm_can_view_profile(p_profile_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select p_profile_id = (select auth.uid()) or exists (
    select 1
    from public.rmm_campaign_members mine
    join public.rmm_campaign_members theirs on theirs.campaign_id = mine.campaign_id
    where mine.user_id = (select auth.uid()) and theirs.user_id = p_profile_id
  );
$$;

revoke all on function private.rmm_is_campaign_member(uuid) from public, anon;
revoke all on function private.rmm_is_campaign_master(uuid) from public, anon;
revoke all on function private.rmm_can_view_profile(uuid) from public, anon;
grant execute on function private.rmm_is_campaign_member(uuid) to authenticated;
grant execute on function private.rmm_is_campaign_master(uuid) to authenticated;
grant execute on function private.rmm_can_view_profile(uuid) to authenticated;

-- Cria perfil automaticamente quando uma conta confirma/cadastra no Auth.
create or replace function public.rmm_handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  requested_role text;
begin
  requested_role := case when new.raw_user_meta_data->>'preferred_role' = 'master' then 'master' else 'player' end;
  insert into public.rmm_profiles (id, display_name, role)
  values (
    new.id,
    coalesce(nullif(left(new.raw_user_meta_data->>'display_name',48),''), split_part(coalesce(new.email,'aventureiro'), '@', 1)),
    requested_role
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists rmm_on_auth_user_created on auth.users;
create trigger rmm_on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.rmm_handle_new_user();

-- Atualização automática do campo updated_at.
create or replace function public.rmm_set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;
drop trigger if exists rmm_profiles_updated_at on public.rmm_profiles;
create trigger rmm_profiles_updated_at before update on public.rmm_profiles for each row execute procedure public.rmm_set_updated_at();
drop trigger if exists rmm_campaigns_updated_at on public.rmm_campaigns;
create trigger rmm_campaigns_updated_at before update on public.rmm_campaigns for each row execute procedure public.rmm_set_updated_at();
drop trigger if exists rmm_characters_updated_at on public.rmm_characters;
create trigger rmm_characters_updated_at before update on public.rmm_characters for each row execute procedure public.rmm_set_updated_at();

-- Entrada em campanha por código sem expor campanhas por consulta pública.
create or replace function public.rmm_join_campaign(p_invite_code text)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  found_campaign public.rmm_campaigns;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta antes de usar um convite.'; end if;
  select * into found_campaign from public.rmm_campaigns
  where invite_code = upper(trim(p_invite_code)) and status = 'active';
  if found_campaign.id is null then raise exception 'Código inválido ou campanha arquivada.'; end if;
  insert into public.rmm_campaign_members (campaign_id,user_id,member_role)
  values (found_campaign.id,auth.uid(),'player')
  on conflict (campaign_id,user_id) do nothing;
  return found_campaign.id;
end;
$$;

-- Permissões explícitas. RLS continua sendo a barreira principal.
grant usage on schema public to authenticated;
grant select, insert on public.rmm_profiles to authenticated;
grant update (display_name) on public.rmm_profiles to authenticated;
grant select, insert, update on public.rmm_campaigns to authenticated;
grant select, insert on public.rmm_campaign_members to authenticated;
grant select, insert, update on public.rmm_characters to authenticated;
grant select, insert on public.rmm_campaign_events to authenticated;
revoke all on function public.rmm_join_campaign(text) from public, anon;
grant execute on function public.rmm_join_campaign(text) to authenticated;
revoke all on function public.rmm_handle_new_user() from public, anon, authenticated;
revoke all on function public.rmm_set_updated_at() from public, anon, authenticated;

alter table public.rmm_profiles enable row level security;
alter table public.rmm_campaigns enable row level security;
alter table public.rmm_campaign_members enable row level security;
alter table public.rmm_characters enable row level security;
alter table public.rmm_campaign_events enable row level security;

drop policy if exists "rmm_profiles_select_collaborators" on public.rmm_profiles;
create policy "rmm_profiles_select_collaborators" on public.rmm_profiles
for select to authenticated using (private.rmm_can_view_profile(id));
drop policy if exists "rmm_profiles_insert_self" on public.rmm_profiles;
create policy "rmm_profiles_insert_self" on public.rmm_profiles
for insert to authenticated with check (id = auth.uid());
drop policy if exists "rmm_profiles_update_self" on public.rmm_profiles;
create policy "rmm_profiles_update_self" on public.rmm_profiles
for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "rmm_campaigns_select_members" on public.rmm_campaigns;
create policy "rmm_campaigns_select_members" on public.rmm_campaigns
for select to authenticated using (created_by = auth.uid() or private.rmm_is_campaign_member(id));
drop policy if exists "rmm_campaigns_insert_owner" on public.rmm_campaigns;
create policy "rmm_campaigns_insert_owner" on public.rmm_campaigns
for insert to authenticated with check (created_by = auth.uid());
drop policy if exists "rmm_campaigns_update_owner" on public.rmm_campaigns;
create policy "rmm_campaigns_update_owner" on public.rmm_campaigns
for update to authenticated using (created_by = auth.uid()) with check (created_by = auth.uid());

drop policy if exists "rmm_members_select_campaign" on public.rmm_campaign_members;
create policy "rmm_members_select_campaign" on public.rmm_campaign_members
for select to authenticated using (private.rmm_is_campaign_member(campaign_id));
drop policy if exists "rmm_members_insert_master" on public.rmm_campaign_members;
create policy "rmm_members_insert_master" on public.rmm_campaign_members
for insert to authenticated with check (
  (user_id = auth.uid() and member_role = 'master' and exists(select 1 from public.rmm_campaigns c where c.id = campaign_id and c.created_by = auth.uid()))
  or (member_role = 'player' and private.rmm_is_campaign_master(campaign_id))
);

drop policy if exists "rmm_characters_select_owner_or_campaign" on public.rmm_characters;
create policy "rmm_characters_select_owner_or_campaign" on public.rmm_characters
for select to authenticated using (owner_id = auth.uid() or (campaign_id is not null and private.rmm_is_campaign_master(campaign_id)));
drop policy if exists "rmm_characters_insert_owner" on public.rmm_characters;
create policy "rmm_characters_insert_owner" on public.rmm_characters
for insert to authenticated with check (owner_id = auth.uid() and (campaign_id is null or private.rmm_is_campaign_member(campaign_id)));
drop policy if exists "rmm_characters_update_owner" on public.rmm_characters;
create policy "rmm_characters_update_owner" on public.rmm_characters
for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid() and (campaign_id is null or private.rmm_is_campaign_member(campaign_id)));

drop policy if exists "rmm_events_select_members" on public.rmm_campaign_events;
create policy "rmm_events_select_members" on public.rmm_campaign_events
for select to authenticated using (private.rmm_is_campaign_member(campaign_id));
drop policy if exists "rmm_events_insert_members" on public.rmm_campaign_events;
create policy "rmm_events_insert_members" on public.rmm_campaign_events
for insert to authenticated with check (user_id = auth.uid() and private.rmm_is_campaign_member(campaign_id));

-- Bucket privado para arquivos e mídias da campanha (limite de 40 MB por arquivo).
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values (
  'rmm-campaign-assets',
  'rmm-campaign-assets',
  false,
  41943040,
  array['image/*','video/*','audio/*','application/pdf','text/plain']
)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "rmm_assets_read_campaign_members" on storage.objects;
create policy "rmm_assets_read_campaign_members" on storage.objects
for select to authenticated using (
  bucket_id = 'rmm-campaign-assets'
  and case when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then private.rmm_is_campaign_member(((storage.foldername(name))[1])::uuid) else false end
);
drop policy if exists "rmm_assets_upload_campaign_members" on storage.objects;
create policy "rmm_assets_upload_campaign_members" on storage.objects
for insert to authenticated with check (
  bucket_id = 'rmm-campaign-assets'
  and case when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then private.rmm_is_campaign_member(((storage.foldername(name))[1])::uuid) else false end
);

-- Inclui as tabelas na publicação Realtime, sem falhar se já estiverem incluídas.
do $$
declare table_name text;
begin
  foreach table_name in array array['rmm_campaigns','rmm_campaign_members','rmm_characters','rmm_campaign_events'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = table_name
    ) then
      execute format('alter publication supabase_realtime add table public.%I', table_name);
    end if;
  end loop;
end $$;

-- FIM. Após executar, abra o site e cadastre a primeira conta.
