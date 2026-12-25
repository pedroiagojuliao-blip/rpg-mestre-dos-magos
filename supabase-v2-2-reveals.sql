-- RPG MESTRE DOS MAGOS 2.2 — camada de publicação segura de conteúdo do Mestre.
-- Aplicada após supabase-v2-1-mestre.sql. Mantém dados mestre fora do alcance direto dos jogadores.
begin;

create table if not exists public.rmm_campaign_reveals (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.rmm_campaigns(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  source_table text not null check (source_table in ('rmm_campaign_threats','rmm_campaign_npcs','rmm_campaign_scenes','rmm_campaign_missions')),
  source_id uuid not null,
  title text not null,
  body text not null default '',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique(source_table,source_id)
);

alter table public.rmm_campaign_reveals enable row level security;
revoke all on public.rmm_campaign_reveals from anon, authenticated;
grant select, insert, update, delete on public.rmm_campaign_reveals to authenticated;

drop policy if exists rmm_campaign_reveals_select on public.rmm_campaign_reveals;
create policy rmm_campaign_reveals_select on public.rmm_campaign_reveals
  for select to authenticated using (private.rmm_is_campaign_member(campaign_id));
drop policy if exists rmm_campaign_reveals_insert on public.rmm_campaign_reveals;
create policy rmm_campaign_reveals_insert on public.rmm_campaign_reveals
  for insert to authenticated with check (created_by=(select auth.uid()) and private.rmm_is_campaign_master(campaign_id));
drop policy if exists rmm_campaign_reveals_update on public.rmm_campaign_reveals;
create policy rmm_campaign_reveals_update on public.rmm_campaign_reveals
  for update to authenticated using (private.rmm_is_campaign_master(campaign_id)) with check (private.rmm_is_campaign_master(campaign_id));
drop policy if exists rmm_campaign_reveals_delete on public.rmm_campaign_reveals;
create policy rmm_campaign_reveals_delete on public.rmm_campaign_reveals
  for delete to authenticated using (private.rmm_is_campaign_master(campaign_id));

-- Fonte mestre: somente Mestre/criador acessam registros completos. O compartilhamento
-- com jogadores ocorre exclusivamente pela tabela rmm_campaign_reveals.
drop policy if exists rmm_campaign_threats_select on public.rmm_campaign_threats;
create policy rmm_campaign_threats_select on public.rmm_campaign_threats for select to authenticated
  using (private.rmm_is_campaign_master(campaign_id) or created_by=(select auth.uid()));
drop policy if exists rmm_campaign_npcs_select on public.rmm_campaign_npcs;
create policy rmm_campaign_npcs_select on public.rmm_campaign_npcs for select to authenticated
  using (private.rmm_is_campaign_master(campaign_id) or created_by=(select auth.uid()));
drop policy if exists rmm_campaign_scenes_select on public.rmm_campaign_scenes;
create policy rmm_campaign_scenes_select on public.rmm_campaign_scenes for select to authenticated
  using (private.rmm_is_campaign_master(campaign_id));
drop policy if exists rmm_campaign_missions_select on public.rmm_campaign_missions;
create policy rmm_campaign_missions_select on public.rmm_campaign_missions for select to authenticated
  using (private.rmm_is_campaign_master(campaign_id));

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='rmm_campaign_reveals') then
    alter publication supabase_realtime add table public.rmm_campaign_reveals;
  end if;
end $$;

commit;
