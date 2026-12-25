-- RPG MESTRE DOS MAGOS 2.0 — migration incremental e não destrutiva.
-- Preserva campanhas, fichas, eventos, membros, perfis e Storage existentes.

begin;

-- Metadados da versão do sistema de regras usada em cada campanha/instalação.
create table if not exists public.rmm_ruleset_versions (
  id text primary key,
  title text not null,
  edition_label text not null default '',
  reference_pdf_pages integer not null default 0 check (reference_pdf_pages >= 0),
  status text not null default 'reference' check (status in ('reference','in_progress','validated')),
  coverage jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.rmm_ruleset_versions (id,title,edition_label,reference_pdf_pages,status,coverage)
values ('ordem-paranormal-rpg-core-v1','Ordem Paranormal RPG — Livro de Regras','Livro de regras enviado pelo usuário',330,'in_progress',
  '{"edition_reference":"1ª edição / versão identificada no PDF","catalog_import":"in_progress","rules_automation":"in_progress","note":"Os 330 números de página física foram confirmados; cada regra ainda requer conferência e implementação individual."}'::jsonb)
on conflict (id) do update set title=excluded.title, edition_label=excluded.edition_label,
  reference_pdf_pages=excluded.reference_pdf_pages, status=excluded.status, coverage=excluded.coverage,
  updated_at=now();

-- Compêndio estruturado: guarda resumos e mecânicas em dados próprios, não páginas/textos integrais do livro.
create table if not exists public.rmm_compendium_entries (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  category text not null check (category in ('chapter','rule','class','origin','trail','skill','power','ritual','equipment','threat','npc','condition','other')),
  name text not null,
  summary text not null default '',
  source_page integer check (source_page between 1 and 330),
  ruleset_id text references public.rmm_ruleset_versions(id) on delete set null,
  mechanics jsonb not null default '{}'::jsonb,
  validation_status text not null default 'unverified' check (validation_status in ('unverified','reviewed','implemented','tested')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists rmm_compendium_category_idx on public.rmm_compendium_entries(category, name);
create index if not exists rmm_compendium_ruleset_idx on public.rmm_compendium_entries(ruleset_id);

-- Encontros e combatentes para evolução do rastreador de combate.
create table if not exists public.rmm_encounters (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.rmm_campaigns(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Novo encontro' check (char_length(title) between 1 and 120),
  status text not null default 'draft' check (status in ('draft','active','completed','archived')),
  round_number integer not null default 1 check (round_number >= 1),
  active_combatant_id uuid,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists rmm_encounters_campaign_idx on public.rmm_encounters(campaign_id, status, created_at desc);

create table if not exists public.rmm_encounter_combatants (
  id uuid primary key default gen_random_uuid(),
  encounter_id uuid not null references public.rmm_encounters(id) on delete cascade,
  character_id uuid references public.rmm_characters(id) on delete set null,
  compendium_entry_id uuid references public.rmm_compendium_entries(id) on delete set null,
  actor_kind text not null check (actor_kind in ('character','threat','npc','custom')),
  display_name text not null check (char_length(display_name) between 1 and 120),
  initiative integer not null default 0,
  turn_order integer not null default 0,
  current_hp integer,
  max_hp integer,
  defense integer,
  conditions jsonb not null default '[]'::jsonb,
  statistics jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (current_hp is null or current_hp >= 0),
  check (max_hp is null or max_hp > 0)
);
create index if not exists rmm_combatants_encounter_order_idx on public.rmm_encounter_combatants(encounter_id, turn_order, initiative desc);

-- Anotações com níveis de visibilidade para separar dados públicos, do Mestre e privados do autor.
create table if not exists public.rmm_campaign_notes (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.rmm_campaigns(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  title text not null default '' check (char_length(title) <= 160),
  body text not null default '' check (char_length(body) <= 30000),
  visibility text not null default 'campaign' check (visibility in ('campaign','master','private')),
  tags jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists rmm_campaign_notes_campaign_idx on public.rmm_campaign_notes(campaign_id, visibility, updated_at desc);

-- Novos campos opcionais: não reescrevem nem removem os JSONB existentes.
alter table public.rmm_characters add column if not exists trail text not null default '';
alter table public.rmm_characters add column if not exists rank_name text not null default '';
alter table public.rmm_characters add column if not exists character_data jsonb not null default '{}'::jsonb;
alter table public.rmm_characters add column if not exists rule_version text not null default 'ordem-paranormal-rpg-core-v1';

-- RLS e privilégios explícitos em todas as novas tabelas expostas.
alter table public.rmm_ruleset_versions enable row level security;
alter table public.rmm_compendium_entries enable row level security;
alter table public.rmm_encounters enable row level security;
alter table public.rmm_encounter_combatants enable row level security;
alter table public.rmm_campaign_notes enable row level security;

revoke all on table public.rmm_ruleset_versions, public.rmm_compendium_entries, public.rmm_encounters,
  public.rmm_encounter_combatants, public.rmm_campaign_notes from anon, authenticated;
grant select on table public.rmm_ruleset_versions, public.rmm_compendium_entries to authenticated;
grant select, insert, update, delete on table public.rmm_encounters, public.rmm_encounter_combatants,
  public.rmm_campaign_notes to authenticated;

-- Conteúdo do compêndio é somente leitura para clientes autenticados; curadoria/importação ocorre por migração.
drop policy if exists "rmm_ruleset_versions_read_authenticated" on public.rmm_ruleset_versions;
create policy "rmm_ruleset_versions_read_authenticated" on public.rmm_ruleset_versions
  for select to authenticated using (true);
drop policy if exists "rmm_compendium_entries_read_authenticated" on public.rmm_compendium_entries;
create policy "rmm_compendium_entries_read_authenticated" on public.rmm_compendium_entries
  for select to authenticated using (true);

-- Encontros: todos os membros visualizam; apenas Mestre cria, altera ou arquiva.
drop policy if exists "rmm_encounters_select_members" on public.rmm_encounters;
create policy "rmm_encounters_select_members" on public.rmm_encounters
  for select to authenticated using (private.rmm_is_campaign_member(campaign_id));
drop policy if exists "rmm_encounters_insert_masters" on public.rmm_encounters;
create policy "rmm_encounters_insert_masters" on public.rmm_encounters
  for insert to authenticated with check (created_by = (select auth.uid()) and private.rmm_is_campaign_master(campaign_id));
drop policy if exists "rmm_encounters_update_masters" on public.rmm_encounters;
create policy "rmm_encounters_update_masters" on public.rmm_encounters
  for update to authenticated using (private.rmm_is_campaign_master(campaign_id))
  with check (private.rmm_is_campaign_master(campaign_id));
drop policy if exists "rmm_encounters_delete_masters" on public.rmm_encounters;
create policy "rmm_encounters_delete_masters" on public.rmm_encounters
  for delete to authenticated using (private.rmm_is_campaign_master(campaign_id));

-- Combatentes: visíveis aos participantes; alterações controladas pelo Mestre neste primeiro estágio.
drop policy if exists "rmm_combatants_select_members" on public.rmm_encounter_combatants;
create policy "rmm_combatants_select_members" on public.rmm_encounter_combatants
  for select to authenticated using (exists (
    select 1 from public.rmm_encounters e where e.id = encounter_id and private.rmm_is_campaign_member(e.campaign_id)
  ));
drop policy if exists "rmm_combatants_insert_masters" on public.rmm_encounter_combatants;
create policy "rmm_combatants_insert_masters" on public.rmm_encounter_combatants
  for insert to authenticated with check (exists (
    select 1 from public.rmm_encounters e where e.id = encounter_id and private.rmm_is_campaign_master(e.campaign_id)
  ));
drop policy if exists "rmm_combatants_update_masters" on public.rmm_encounter_combatants;
create policy "rmm_combatants_update_masters" on public.rmm_encounter_combatants
  for update to authenticated using (exists (
    select 1 from public.rmm_encounters e where e.id = encounter_id and private.rmm_is_campaign_master(e.campaign_id)
  )) with check (exists (
    select 1 from public.rmm_encounters e where e.id = encounter_id and private.rmm_is_campaign_master(e.campaign_id)
  ));
drop policy if exists "rmm_combatants_delete_masters" on public.rmm_encounter_combatants;
create policy "rmm_combatants_delete_masters" on public.rmm_encounter_combatants
  for delete to authenticated using (exists (
    select 1 from public.rmm_encounters e where e.id = encounter_id and private.rmm_is_campaign_master(e.campaign_id)
  ));

-- Anotações: campanha inteira, apenas Mestre ou somente autor.
drop policy if exists "rmm_campaign_notes_select_visibility" on public.rmm_campaign_notes;
create policy "rmm_campaign_notes_select_visibility" on public.rmm_campaign_notes
  for select to authenticated using (
    private.rmm_is_campaign_member(campaign_id) and (
      visibility = 'campaign' or author_id = (select auth.uid()) or
      (visibility = 'master' and private.rmm_is_campaign_master(campaign_id))
    )
  );
drop policy if exists "rmm_campaign_notes_insert_author" on public.rmm_campaign_notes;
create policy "rmm_campaign_notes_insert_author" on public.rmm_campaign_notes
  for insert to authenticated with check (
    author_id = (select auth.uid()) and private.rmm_is_campaign_member(campaign_id) and
    (visibility <> 'master' or private.rmm_is_campaign_master(campaign_id))
  );
drop policy if exists "rmm_campaign_notes_update_author_or_master" on public.rmm_campaign_notes;
create policy "rmm_campaign_notes_update_author_or_master" on public.rmm_campaign_notes
  for update to authenticated using (
    private.rmm_is_campaign_member(campaign_id) and (author_id = (select auth.uid()) or private.rmm_is_campaign_master(campaign_id))
  ) with check (
    private.rmm_is_campaign_member(campaign_id) and (author_id = (select auth.uid()) or private.rmm_is_campaign_master(campaign_id)) and
    (visibility <> 'master' or private.rmm_is_campaign_master(campaign_id))
  );
drop policy if exists "rmm_campaign_notes_delete_author_or_master" on public.rmm_campaign_notes;
create policy "rmm_campaign_notes_delete_author_or_master" on public.rmm_campaign_notes
  for delete to authenticated using (
    private.rmm_is_campaign_member(campaign_id) and (author_id = (select auth.uid()) or private.rmm_is_campaign_master(campaign_id))
  );

-- updated_at consistente com as demais tabelas já existentes.
drop trigger if exists rmm_ruleset_versions_updated_at on public.rmm_ruleset_versions;
create trigger rmm_ruleset_versions_updated_at before update on public.rmm_ruleset_versions for each row execute procedure public.rmm_set_updated_at();
drop trigger if exists rmm_compendium_entries_updated_at on public.rmm_compendium_entries;
create trigger rmm_compendium_entries_updated_at before update on public.rmm_compendium_entries for each row execute procedure public.rmm_set_updated_at();
drop trigger if exists rmm_encounters_updated_at on public.rmm_encounters;
create trigger rmm_encounters_updated_at before update on public.rmm_encounters for each row execute procedure public.rmm_set_updated_at();
drop trigger if exists rmm_combatants_updated_at on public.rmm_encounter_combatants;
create trigger rmm_combatants_updated_at before update on public.rmm_encounter_combatants for each row execute procedure public.rmm_set_updated_at();
drop trigger if exists rmm_campaign_notes_updated_at on public.rmm_campaign_notes;
create trigger rmm_campaign_notes_updated_at before update on public.rmm_campaign_notes for each row execute procedure public.rmm_set_updated_at();

-- Habilita publicação Realtime somente quando a tabela ainda não estiver adicionada.
do $$
declare t text;
begin
  foreach t in array array['rmm_encounters','rmm_encounter_combatants','rmm_campaign_notes'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

commit;
insert into public.rmm_compendium_entries (slug,category,name,summary,source_page,ruleset_id,validation_status,mechanics)
values
('chapter-criacao-personagem','chapter','Capítulo 1 — Criação de Personagem','Conceito, atributos, origens, classes e etapas de criação.',12,'ordem-paranormal-rpg-core-v1','reviewed','{"printed_pages":"12–37"}'::jsonb),
('chapter-pericias','chapter','Capítulo 2 — Perícias','Uso, treinamento e descrição das perícias.',38,'ordem-paranormal-rpg-core-v1','reviewed','{"printed_pages":"38–49"}'::jsonb),
('chapter-equipamento','chapter','Capítulo 3 — Equipamento','Patente, capacidade de carga, armas, proteções e equipamentos gerais.',50,'ordem-paranormal-rpg-core-v1','reviewed','{"printed_pages":"50–67"}'::jsonb),
('chapter-regras','chapter','Capítulo 4 — Regras','Papel do jogador, testes, habilidades, investigação, combate e interlúdio.',68,'ordem-paranormal-rpg-core-v1','reviewed','{"printed_pages":"68–93"}'::jsonb),
('chapter-outro-lado','chapter','Capítulo 5 — O Outro Lado','Membrana, entidades, exposição paranormal, sanidade, poderes, rituais e itens amaldiçoados.',94,'ordem-paranormal-rpg-core-v1','reviewed','{"printed_pages":"94–151"}'::jsonb),
('chapter-mestre','chapter','Capítulo 6 — O Mestre','Papel do mestre, preparação de sessão, gerador de missões, narração, arbitragem e regras opcionais.',152,'ordem-paranormal-rpg-core-v1','reviewed','{"printed_pages":"152–175"}'::jsonb),
('chapter-ameacas','chapter','Capítulo 7 — Ameaças','Construção de combates, fichas de ameaças, criaturas e perigos.',176,'ordem-paranormal-rpg-core-v1','reviewed','{"printed_pages":"176–293"}'::jsonb),
('chapter-mundo-ordem','chapter','Capítulo 8 — O Mundo de Ordem Paranormal','Marcas da Realidade, organizações paranormais e a Ordem da Realidade.',294,'ordem-paranormal-rpg-core-v1','reviewed','{"printed_pages":"294–309"}'::jsonb),
('chapter-apendice','chapter','Apêndice, índice e ficha','Apêndice, índice remissivo e ficha de personagem.',310,'ordem-paranormal-rpg-core-v1','reviewed','{"printed_pages":"310–320"}'::jsonb)
on conflict (slug) do update set name=excluded.name,summary=excluded.summary,source_page=excluded.source_page,ruleset_id=excluded.ruleset_id,validation_status=excluded.validation_status,mechanics=excluded.mechanics,updated_at=now();

-- Índices adicionais para as chaves estrangeiras e consultas da V2.0.
create index if not exists rmm_campaign_events_user_idx on public.rmm_campaign_events(user_id);
create index if not exists rmm_campaign_notes_author_idx on public.rmm_campaign_notes(author_id);
create index if not exists rmm_compendium_entries_created_by_idx on public.rmm_compendium_entries(created_by);
create index if not exists rmm_combatants_character_idx on public.rmm_encounter_combatants(character_id);
create index if not exists rmm_combatants_compendium_idx on public.rmm_encounter_combatants(compendium_entry_id);
create index if not exists rmm_encounters_created_by_idx on public.rmm_encounters(created_by);

-- Uma campanha mantém apenas um encontro ativo por vez.
create unique index if not exists rmm_one_active_encounter_per_campaign_idx
  on public.rmm_encounters(campaign_id) where status = 'active';
