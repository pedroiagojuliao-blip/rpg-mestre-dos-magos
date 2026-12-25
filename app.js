(() => {
  'use strict';

  const CONFIG = window.RMM_SUPABASE_CONFIG || {};
  const AUTH_REDIRECT_URL = 'https://rpg-mestre-dos-magos.vercel.app/';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const state = {
    supabase: null, user: null, profile: null, view: 'dashboard', campaigns: [], members: [],
    characters: [], activeCampaign: null, events: [], realtime: null, isRegister: false,
    editingCharacter: null, loading: false, masterCampaignId: null
  };

  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const initials = name => String(name || '?').trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() || '').join('') || '?';
  const dateLabel = value => value ? new Intl.DateTimeFormat('pt-BR', { day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit' }).format(new Date(value)) : 'agora';
  const uid = () => crypto.randomUUID();
  const inviteCode = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), n => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n % 32]).join('');
  const toast = (message, type = 'success') => {
    const el = document.createElement('div'); el.className = `toast ${type}`; el.textContent = message;
    $('#toast-region').append(el); setTimeout(() => el.remove(), 4200);
  };
  const setAuthMessage = (message, isError = false) => {
    const el = $('#auth-message'); el.textContent = message; el.style.color = isError ? 'var(--danger)' : 'var(--gold)';
  };
  const setConnection = (online, label) => {
    const el = $('.connection-indicator'); if (el) el.classList.toggle('offline', !online);
    const text = $('#connection-label'); if (text) text.textContent = label;
  };
  const setBusy = (button, busy, label = 'PROCESSANDO...') => {
    if (!button) return;
    if (busy) { button.dataset.originalText = button.textContent; button.textContent = label; button.disabled = true; }
    else { button.textContent = button.dataset.originalText || button.textContent; button.disabled = false; }
  };
  const showAuth = () => { $('#auth-screen').classList.remove('hidden'); $('#app-shell').classList.add('hidden'); };
  const showApp = () => { $('#auth-screen').classList.add('hidden'); $('#app-shell').classList.remove('hidden'); };
  const openModal = (html) => { $('#modal-content').innerHTML = html; const dialog = $('#app-dialog'); if (!dialog.open) dialog.showModal(); };
  const closeModal = () => { const dialog = $('#app-dialog'); if (dialog.open) dialog.close(); };

  function authMode(register) {
    state.isRegister = register;
    $('#name-field').classList.toggle('hidden', !register);
    $('#role-field').classList.toggle('hidden', !register);
    $('#auth-eyebrow').textContent = register ? 'NOVA IDENTIDADE' : 'ACESSO À MESA';
    $('#auth-title').textContent = register ? 'Crie seu acesso.' : 'Entre no seu mundo.';
    $('#auth-subtitle').textContent = register ? 'Cadastre-se para criar ou participar de campanhas.' : 'Acesse sua conta para continuar a campanha.';
    $('#auth-submit').innerHTML = register ? 'CRIAR CONTA <span>↗</span>' : 'ENTRAR <span>↗</span>';
    $('#auth-switch-copy').textContent = register ? 'Já possui uma conta?' : 'Ainda não possui uma conta?';
    $('#auth-toggle').textContent = register ? 'Entrar' : 'Criar conta';
    $('#password').autocomplete = register ? 'new-password' : 'current-password';
    setAuthMessage('');
  }

  async function handleAuth(event) {
    event.preventDefault();
    const button = $('#auth-submit');
    const email = $('#email').value.trim().toLowerCase();
    const password = $('#password').value;
    setBusy(button, true);
    try {
      if (state.isRegister) {
        const displayName = $('#display-name').value.trim();
        if (!displayName) throw new Error('Informe seu nome de exibição.');
        const role = $('#account-role').value;
        const { data, error } = await state.supabase.auth.signUp({
          email, password,
          options: { data: { display_name: displayName, preferred_role: role }, emailRedirectTo: AUTH_REDIRECT_URL }
        });
        if (error) throw error;
        if (data.session) {
          toast('Conta criada. Bem-vindo à mesa!');
          await bootstrap(data.session.user);
        } else {
          setAuthMessage('Cadastro recebido! Confirme pelo link enviado ao seu e-mail. O link deve retornar para o RPG Mestre dos Magos; se abrir localhost:3000, a URL/modelo de confirmação do Supabase ainda precisa de correção.');
          authMode(false);
          setAuthMessage('Cadastro recebido! Confirme pelo link enviado ao seu e-mail. O link deve retornar para o RPG Mestre dos Magos; se abrir localhost:3000, a URL/modelo de confirmação do Supabase ainda precisa de correção.');
        }
      } else {
        const { data, error } = await state.supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await bootstrap(data.user);
      }
    } catch (error) {
      const code = error?.code || error?.error_code || '';
      const message = String(error?.message || '');
      if (code === 'over_email_send_rate_limit' || /over_email_send_rate_limit|email rate limit/i.test(message)) {
        setAuthMessage('O serviço de e-mail atingiu o limite de envios do Supabase. Novos códigos e confirmações estão temporariamente bloqueados. Não tente criar a conta repetidamente; é necessário aguardar a liberação do limite ou configurar SMTP personalizado.', true);
      } else if (code === 'email_not_confirmed') {
        setAuthMessage('Sua conta ainda aguarda confirmação do e-mail. Abra a mensagem de confirmação. Se o link levar para localhost:3000, a URL-base e o modelo de e-mail do Supabase precisam ser ajustados.', true);
      } else if (code === 'invalid_credentials') {
        setAuthMessage('E-mail ou senha incorretos. Se acabou de se cadastrar, confirme primeiro o e-mail antes de entrar.', true);
      } else {
        setAuthMessage(message || 'Não foi possível autenticar. Tente novamente mais tarde.', true);
      }
    }
    finally { setBusy(button, false); }
  }

  async function bootstrap(user) {
    if (state.user?.id === user.id && state.profile) return;
    state.user = user;
    try {
      let { data: profile, error } = await state.supabase.from('rmm_profiles').select('*').eq('id', user.id).maybeSingle();
      if (error) throw error;
      if (!profile) {
        const meta = user.user_metadata || {};
        const { data, error: insertError } = await state.supabase.from('rmm_profiles').insert({
          id: user.id, display_name: meta.display_name || user.email?.split('@')[0] || 'Aventureiro',
          role: meta.preferred_role === 'master' ? 'master' : 'player'
        }).select().single();
        if (insertError) throw insertError;
        profile = data;
      }
      state.profile = profile;
      $('#user-display-name').textContent = profile.display_name || 'Aventureiro';
      $('#user-avatar').textContent = initials(profile.display_name);
      $('#user-role-label').textContent = profile.role === 'master' ? 'MESTRE' : 'JOGADOR';
      showApp();
      setConnection(true, 'Conectado ao Supabase');
      await refreshData();
      renderView();
    } catch (error) {
      console.error(error);
      toast(`Falha ao carregar seu perfil: ${error.message}. Confira o SQL de instalação.`, 'error');
      setConnection(false, 'Verifique a configuração');
    }
  }

  async function refreshData() {
    const uid = state.user.id;
    const [ownedResult, memberResult, charResult] = await Promise.all([
      state.supabase.from('rmm_campaigns').select('*').eq('created_by', uid).order('created_at', { ascending: false }),
      state.supabase.from('rmm_campaign_members').select('campaign_id, member_role').eq('user_id', uid),
      state.supabase.from('rmm_characters').select('*').order('updated_at', { ascending: false })
    ]);
    if (ownedResult.error) throw ownedResult.error;
    if (memberResult.error) throw memberResult.error;
    if (charResult.error) throw charResult.error;
    const memberCampaignIds = (memberResult.data || []).map(row => row.campaign_id);
    let joined = [];
    if (memberCampaignIds.length) {
      const { data, error } = await state.supabase.from('rmm_campaigns').select('*').in('id', memberCampaignIds);
      if (error) throw error;
      joined = data || [];
    }
    const map = new Map(); [...(ownedResult.data || []), ...joined].forEach(campaign => map.set(campaign.id, campaign));
    state.campaigns = [...map.values()].sort((a,b) => new Date(b.updated_at || b.created_at) - new Date(a.updated_at || a.created_at));
    state.characters = charResult.data || [];
    if (state.activeCampaign && !state.campaigns.some(c => c.id === state.activeCampaign.id)) state.activeCampaign = null;
  }

  function navTo(view) {
    state.view = view;
    if (view !== 'table') state.activeCampaign = null;
    $$('.nav-item').forEach(item => item.classList.toggle('active', item.dataset.view === view));
    $('#sidebar').classList.remove('open');
    document.body.classList.remove('mobile-menu-open');
    renderView();
  }

  function pageHeading(kicker, title, subtitle, actions = '') {
    return `<div class="page-heading"><div><div class="section-eyebrow">${kicker}</div><h1>${title}</h1><p>${subtitle}</p></div><div class="page-actions">${actions}</div></div>`;
  }
  function emptyState(symbol, title, description, action = '') {
    return `<div class="empty-state"><div class="empty-symbol">${symbol}</div><strong>${title}</strong><p>${description}</p>${action}</div>`;
  }
  function campaignRow(campaign) {
    const role = campaign.created_by === state.user.id ? 'Mestre' : 'Participante';
    return `<div class="campaign-row"><div class="campaign-emblem">◈</div><div class="campaign-row-main"><strong>${escapeHtml(campaign.title)}</strong><small>${escapeHtml(campaign.description || 'Campanha sem descrição')} · ${role}</small></div><span class="tag ${campaign.status === 'archived' ? 'muted' : 'green'}">${campaign.status === 'archived' ? 'Arquivada' : 'Ativa'}</span><button class="icon-btn" data-action="open-campaign" data-id="${campaign.id}" aria-label="Abrir campanha">›</button></div>`;
  }
  function characterCard(character) {
    const hp = Math.max(0, Number(character.hp) || 0), max = Math.max(1, Number(character.max_hp) || 1);
    const pe = Math.max(0, Number(character.pe) || 0), maxPe = Math.max(1, Number(character.max_pe) || 1);
    const san = Math.max(0, Number(character.sanity) || 0), maxSan = Math.max(1, Number(character.max_sanity) || 1);
    const pct = n => Math.max(0, Math.min(100, n));
    return `<article class="character-card"><div class="character-portrait">${escapeHtml(initials(character.name))}</div><div class="card-top"><span class="tag">${escapeHtml(character.class_name || 'Sem classe')}</span><span class="tag muted">NEX ${Number(character.nex)||0}%</span></div><h3>${escapeHtml(character.name)}</h3><div class="card-description">${escapeHtml(character.origin || 'Origem não definida')} · ${escapeHtml(character.campaign_title || 'Sem campanha vinculada')}</div><div class="resource-bars"><div><div class="resource-line"><span>PV</span><b>${hp}/${max}</b></div><div class="bar"><span style="width:${pct(hp/max*100)}%"></span></div></div><div><div class="resource-line"><span>PE</span><b>${pe}/${maxPe}</b></div><div class="bar energy"><span style="width:${pct(pe/maxPe*100)}%"></span></div></div><div><div class="resource-line"><span>SAN</span><b>${san}/${maxSan}</b></div><div class="bar sanity"><span style="width:${pct(san/maxSan*100)}%"></span></div></div></div><div class="card-actions"><button class="btn btn-secondary" data-action="edit-character" data-id="${character.id}">ABRIR FICHA</button></div></article>`;
  }

  function renderDashboard() {
    const activeCampaigns = state.campaigns.filter(c => c.status !== 'archived');
    const activeCharacters = state.characters.length;
    const campaignMarkup = activeCampaigns.length ? `<div class="campaign-list">${activeCampaigns.slice(0,4).map(campaignRow).join('')}</div>` : emptyState('◈','Sua primeira campanha começa aqui.','Crie uma mesa como mestre ou entre em uma campanha com um código de convite.', '<button class="btn btn-primary" data-action="new-campaign">CRIAR CAMPANHA</button>');
    const recentMarkup = state.events.length ? `<div class="activity-list">${state.events.slice(0,5).map(event => `<div class="activity-item"><i class="activity-dot"></i><div><p>${escapeHtml(event.payload?.text || event.payload?.message || event.event_type || 'Atualização na mesa')}</p><small>${dateLabel(event.created_at)}</small></div></div>`).join('')}</div>` : emptyState('✧','A história ainda não foi escrita.','Mensagens, rolagens e acontecimentos recentes das suas mesas aparecerão aqui.');
    $('#view-root').innerHTML = `${pageHeading('SEU REFÚGIO','Visão geral','O ponto de encontro das suas campanhas e personagens.', '<button class="btn btn-secondary" data-action="join-campaign">ENTRAR COM CÓDIGO</button><button class="btn btn-primary" data-action="new-campaign">+ NOVA CAMPANHA</button>')}
      <div class="stats-grid"><div class="stat-card"><div class="stat-label">CAMPANHAS ATIVAS</div><div class="stat-value">${activeCampaigns.length}</div><div class="stat-foot">Mesas disponíveis</div></div><div class="stat-card"><div class="stat-label">PERSONAGENS</div><div class="stat-value">${activeCharacters}</div><div class="stat-foot">Fichas sob sua conta</div></div><div class="stat-card"><div class="stat-label">SEU PERFIL</div><div class="stat-value" style="font-size:21px">${state.profile.role === 'master' ? 'Mestre' : 'Jogador'}</div><div class="stat-foot">Papel da sua conta</div></div><div class="stat-card"><div class="stat-label">ESTADO DA CONEXÃO</div><div class="stat-value" style="font-size:20px;color:var(--green)">AO VIVO</div><div class="stat-foot">Banco compartilhado Supabase</div></div></div>
      <div class="home-grid"><section class="panel"><div class="panel-head"><div><h3>Campanhas recentes</h3><p>Mesas das quais você participa.</p></div><button class="text-link" data-view="campaigns">VER TODAS ↗</button></div>${campaignMarkup}</section><section class="panel"><div class="panel-head"><div><h3>Registro da mesa</h3><p>Atividade recente.</p></div><span class="tag muted">TEMPO REAL</span></div><div id="dashboard-activity">${recentMarkup}</div></section></div>`;
    // Load a compact event timeline from the newest campaign.
    const first = activeCampaigns[0];
    if (first) loadLatestEvents(first.id).catch(console.warn);
  }

  function renderCampaigns() {
    const actions = '<button class="btn btn-secondary" data-action="join-campaign">ENTRAR COM CÓDIGO</button><button class="btn btn-primary" data-action="new-campaign">+ CRIAR CAMPANHA</button>';
    const content = state.campaigns.length ? `<div class="card-grid">${state.campaigns.map(c => `<article class="campaign-card"><div class="card-top"><div class="card-symbol">◈</div><span class="tag ${c.status === 'archived' ? 'muted' : 'green'}">${c.status === 'archived' ? 'Arquivada' : 'Ativa'}</span></div><h3>${escapeHtml(c.title)}</h3><div class="card-description">${escapeHtml(c.description || 'Uma nova história aguarda seus protagonistas.')}</div><div class="card-meta"><span class="tag muted">${c.created_by === state.user.id ? 'Você é mestre' : 'Jogador'}</span><span class="tag muted">${dateLabel(c.created_at)}</span></div><div class="card-actions"><button class="btn btn-secondary" data-action="open-campaign" data-id="${c.id}">ABRIR MESA</button></div></article>`).join('')}</div>` : emptyState('◈','Nenhuma campanha encontrada.','Crie uma campanha ou use um código de convite para entrar em uma mesa.','<button class="btn btn-primary" data-action="new-campaign">CRIAR CAMPANHA</button>');
    $('#view-root').innerHTML = `${pageHeading('CRÔNICAS E INVESTIGAÇÕES','Campanhas','Crie mesas independentes, convide jogadores e mantenha cada história organizada.',actions)}${content}`;
  }

  function renderCharacters() {
    const content = state.characters.length ? `<div class="card-grid">${state.characters.map(characterCard).join('')}</div>` : emptyState('♙','Seu primeiro personagem está esperando.','Crie uma ficha para registrar atributos, recursos, origem e progresso.', '<button class="btn btn-primary" data-action="new-character">CRIAR PERSONAGEM</button>');
    $('#view-root').innerHTML = `${pageHeading('SEUS PROTAGONISTAS','Personagens','Fichas sincronizadas na nuvem e acessíveis nos seus dispositivos.', '<button class="btn btn-primary" data-action="new-character">+ NOVA FICHA</button>')}<div class="toolbar"><input class="search-input" id="character-search" placeholder="Buscar personagem..."><span class="tag muted">${state.characters.length} FICHA(S)</span></div><div id="character-results">${content}</div>`;
    $('#character-search')?.addEventListener('input', event => {
      const q = event.target.value.toLocaleLowerCase('pt-BR');
      const filtered = state.characters.filter(c => `${c.name} ${c.class_name} ${c.origin}`.toLocaleLowerCase('pt-BR').includes(q));
      $('#character-results').innerHTML = filtered.length ? `<div class="card-grid">${filtered.map(characterCard).join('')}</div>` : emptyState('⌕','Nenhum resultado.','Tente buscar por outro nome, classe ou origem.');
    });
  }

  function isCurrentUserCampaignMaster(campaign) {
    return !!campaign && (campaign.created_by === state.user.id || (state.activeCampaign?.id === campaign.id && state.members.some(member => member.user_id === state.user.id && member.member_role === 'master')));
  }

  function renderPublishedCampaignRecord(item) {
    const payload=item?.payload&&typeof item.payload==='object'?item.payload:{};
    const stats=[];
    if(payload.vd!=null)stats.push(`VD ${payload.vd}`);
    if(payload.defense!=null)stats.push(`Defesa ${payload.defense}`);
    if(payload.max_hp!=null)stats.push(`${payload.max_hp} PV`);
    if(payload.element)stats.push(payload.element);
    if(payload.status)stats.push(payload.status);
    const list=(values,label)=>Array.isArray(values)&&values.length?`<div><strong>${label}</strong><ul class="master-reveal-list">${values.map(value=>`<li><strong>${escapeHtml(value.name||value.title||label)}</strong>${value.summary||value.description||value.damage?` · ${escapeHtml([value.summary,value.description,value.test?`Teste ${value.test}`:'',value.damage?`Dano ${value.damage}`:''].filter(Boolean).join(' · '))}`:''}</li>`).join('')}</ul></div>`:'';
    const details=[];
    if(payload.description)details.push(`<p>${escapeHtml(payload.description)}</p>`);
    if(payload.public_notes)details.push(`<p>${escapeHtml(payload.public_notes)}</p>`);
    if(payload.summary)details.push(`<p>${escapeHtml(payload.summary)}</p>`);
    if(payload.objective)details.push(`<p>${escapeHtml(payload.objective)}</p>`);
    if(payload.role||payload.disposition)details.push(`<small>${escapeHtml([payload.role,payload.disposition].filter(Boolean).join(' · '))}</small>`);
    if(payload.location||payload.movement)details.push(`<small>${escapeHtml([payload.location?`Local: ${payload.location}`:'',payload.movement?`Deslocamento: ${payload.movement}`:''].filter(Boolean).join(' · '))}</small>`);
    if(payload.attributes&&Object.keys(payload.attributes).length)details.push(`<small>Atributos: ${escapeHtml(Object.entries(payload.attributes).map(([key,value])=>`${key.toUpperCase()} ${value}`).join(' · '))}</small>`);
    if(payload.skills&&Object.keys(payload.skills).length)details.push(`<small>Perícias: ${escapeHtml(Object.entries(payload.skills).map(([key,value])=>`${key} ${value}`).join(' · '))}</small>`);
    if(payload.resistances&&Object.keys(payload.resistances).length)details.push(`<small>Resistências: ${escapeHtml(Object.entries(payload.resistances).map(([key,value])=>`${key} ${value}`).join(' · '))}</small>`);
    if(payload.immunities?.length)details.push(`<small>Imunidades: ${escapeHtml(payload.immunities.join(', '))}</small>`);
    if(payload.vulnerabilities?.length)details.push(`<small>Vulnerabilidades: ${escapeHtml(payload.vulnerabilities.join(', '))}</small>`);
    const attacks=list(payload.attacks,'Ataques');
    const abilities=list(payload.abilities,'Habilidades');
    const rewards=list(payload.rewards,'Recompensas');
    return `<article class="master-record"><div class="master-record-main"><strong>${escapeHtml(item.title||'Conteúdo compartilhado')}</strong><small>${escapeHtml(item.body||'')}</small>${stats.length?`<div class="master-reveal-stats">${stats.map(value=>`<span>${escapeHtml(value)}</span>`).join('')}</div>`:''}${details.length||attacks||abilities||rewards?`<div class="master-reveal-details">${details.join('')}${attacks}${abilities}${rewards}</div>`:''}</div><span class="tag green">${escapeHtml(String(item.source_table||'').replace('rmm_campaign_','').toUpperCase())}</span></article>`;
  }

  async function renderCampaignDetail(campaign) {
    let isMaster = campaign?.created_by === state.user?.id;
    $('#view-root').innerHTML = `${pageHeading('MESA DIGITAL','Carregando campanha...','Buscando participantes e atividade.')}`;
    try {
      const [membersResult, eventsResult, charResult, notesResult, encountersResult, revealsResult, cluesResult] = await Promise.all([
        state.supabase.from('rmm_campaign_members').select('user_id, member_role, joined_at').eq('campaign_id', campaign.id),
        state.supabase.from('rmm_campaign_events').select('*').eq('campaign_id', campaign.id).order('created_at', {ascending:false}).limit(60),
        state.supabase.from('rmm_characters').select('*').eq('campaign_id', campaign.id).order('name'),
        state.supabase.from('rmm_campaign_notes').select('*').eq('campaign_id', campaign.id).order('updated_at', {ascending:false}).limit(80),
        state.supabase.from('rmm_encounters').select('*').eq('campaign_id', campaign.id).order('created_at', {ascending:false}).limit(30),
        state.supabase.from('rmm_campaign_reveals').select('*').eq('campaign_id', campaign.id).order('created_at', {ascending:false}).limit(40),
        state.supabase.from('rmm_campaign_clues').select('*').eq('campaign_id', campaign.id).order('created_at', {ascending:false}).limit(80)
      ]);
      if (membersResult.error) throw membersResult.error;
      if (eventsResult.error) throw eventsResult.error;
      if (charResult.error) throw charResult.error;
      if (notesResult.error) throw notesResult.error;
      if (encountersResult.error) throw encountersResult.error;
      if (revealsResult.error) throw revealsResult.error;
      if (cluesResult.error) throw cluesResult.error;
      const memberIds = (membersResult.data || []).map(m => m.user_id);
      let profiles = [];
      if (memberIds.length) {
        const {data, error} = await state.supabase.from('rmm_profiles').select('id, display_name, role').in('id', memberIds);
        if (error) throw error; profiles = data || [];
      }
      state.members = (membersResult.data || []).map(m => ({...m, profile: profiles.find(p => p.id === m.user_id)}));
      isMaster = campaign.created_by === state.user.id || state.members.some(member => member.user_id === state.user.id && member.member_role === 'master');
      state.events = eventsResult.data || [];
      const chars = charResult.data || [];
      const campaignNotes = notesResult.data || [];
      const encounters = encountersResult.data || [];
      const campaignReveals = revealsResult.data || [];
      const campaignClues = cluesResult.data || [];
      const activeEncounter = encounters.find(item => item.status === 'active') || null;
      let encounterCombatants = [];
      if (activeEncounter) {
        const {data, error} = await state.supabase.from('rmm_encounter_combatants').select('*').eq('encounter_id', activeEncounter.id).order('turn_order');
        if (error) throw error;
        encounterCombatants = data || [];
      }
      const roster = state.members.length ? state.members.map(m => `<div class="member-row"><div class="avatar">${escapeHtml(initials(m.profile?.display_name))}</div><div style="flex:1"><strong>${escapeHtml(m.profile?.display_name || 'Aventureiro')}</strong><small>${m.member_role === 'master' ? 'Mestre' : 'Jogador'}</small></div>${m.user_id === state.user.id ? '<span class="tag muted">VOCÊ</span>' : ''}</div>`).join('') : emptyState('♙','Sem participantes','Convide jogadores usando o código da campanha.');
      const feed = state.events.length ? state.events.map(event => {
        const author = state.members.find(m => m.user_id === event.user_id)?.profile?.display_name || 'Integrante';
        let text = event.payload?.text || event.payload?.message || event.payload?.name || '';
        if (event.event_type === 'roll') text = `Rolagem ${event.payload?.formula || 'de dados'}: ${event.payload?.result ?? '?'}`;
        if (event.event_type === 'asset') text = `Arquivo compartilhado: ${event.payload?.name || 'anexo'}`;
        if (event.event_type === 'combat' || event.event_type === 'combat_state') text = event.payload?.text || `Combate · rodada ${event.payload?.round || 1}`;
        if (event.event_type === 'rule_ritual') text = `Ritual registrado: ${event.payload?.name || 'sem nome'} · ${event.payload?.circle || ''} círculo · ${event.payload?.element || ''}`;
        if (event.event_type === 'rule_equipment') text = `Equipamento registrado: ${event.payload?.name || 'sem nome'} · ${event.payload?.category || ''}`;
        if (event.event_type === 'rule_threat') text = `Ameaça/NPC criado: ${event.payload?.name || 'sem nome'} · ${event.payload?.type || ''} · VD ${event.payload?.vd ?? '—'}`;
        return `<div class="feed-item"><div class="feed-top"><span>${escapeHtml(author)} · ${escapeHtml(event.event_type)}</span><time>${dateLabel(event.created_at)}</time></div><p>${escapeHtml(text)}</p>${event.event_type === 'asset' && event.payload?.path ? `<button class="text-link" data-action="download-asset" data-path="${escapeHtml(event.payload.path)}">ABRIR ARQUIVO ↗</button>` : ''}</div>`;
      }).join('') : emptyState('✧','Silêncio na investigação.','Envie a primeira mensagem ou registre uma rolagem para começar.');
      const playerChars = chars.length ? `<div class="table-wrapper"><table><thead><tr><th>PERSONAGEM</th><th>CLASSE</th><th>NEX</th><th>PV</th><th>JOGADOR</th></tr></thead><tbody>${chars.map(ch => `<tr><td>${escapeHtml(ch.name)}</td><td>${escapeHtml(ch.class_name || '—')}</td><td>${Number(ch.nex)||0}%</td><td>${Number(ch.hp)||0}/${Number(ch.max_hp)||0}</td><td>${escapeHtml(state.members.find(m => m.user_id === ch.owner_id)?.profile?.display_name || '—')}</td></tr>`).join('')}</tbody></table></div>` : emptyState('♙','Ainda não há fichas vinculadas.','Os jogadores podem editar suas fichas e associá-las a esta campanha.');
      const latestCombatEvent=state.events.find(event=>event.event_type==='combat_state');
      const activeCombat=latestCombatEvent?.payload?.status==='active'?latestCombatEvent.payload:null;
      const archived = campaign.status === 'archived';
      const notesPanel = `<section class="panel"><div class="panel-head"><div><h3>Caderno da investigação</h3><p>Anotações de campanha, do Mestre ou privadas.</p></div><button class="btn btn-secondary" data-action="new-note" data-id="${campaign.id}" ${archived?'disabled':''}>+ NOVA NOTA</button></div><div class="v2-notes-list">${campaignNotes.length ? campaignNotes.map(note=>`<article class="v2-note"><div class="v2-note-top"><strong>${escapeHtml(note.title||'Anotação sem título')}</strong><span class="tag ${note.visibility==='master'?'gold':note.visibility==='private'?'muted':'green'}">${note.visibility==='master'?'MESTRE':note.visibility==='private'?'PRIVADA':'CAMPANHA'}</span></div><p>${escapeHtml(note.body||'').replace(/\n/g,'<br>')}</p><div class="v2-note-footer"><small>${dateLabel(note.updated_at||note.created_at)}</small>${note.author_id===state.user.id || isMaster ? `<button class="text-link" data-action="delete-note" data-id="${note.id}">EXCLUIR</button>`:''}</div></article>`).join('') : emptyState('▤','Nenhuma anotação ainda','Registre pistas, suspeitas e informações importantes da investigação.')}</div></section>`;
      const visibleClues=campaignClues.filter(item=>item.visibility==='campaign'||item.created_by===state.user.id||(isMaster&&item.visibility==='master'));
      const sharedContentPanel=`<section class="panel"><div class="panel-head"><div><h3>Conteúdo revelado pelo Mestre</h3><p>Ameaças, NPCs, cenas e missões disponibilizadas para esta mesa.</p></div><span class="tag green">${campaignReveals.length} REVELAÇÃO(ÕES)</span></div>${campaignReveals.length?campaignReveals.map(renderPublishedCampaignRecord).join(''):'<p class="muted-copy">O Mestre ainda não revelou conteúdo adicional.</p>'}${visibleClues.length?`<div class="master-workspace-group"><div class="master-group-head"><h4>Pistas compartilhadas</h4><span>${visibleClues.length}</span></div>${visibleClues.map(item=>`<article class="master-record"><div class="master-record-main"><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.source||'')}</small><p>${escapeHtml(item.description||'')}</p></div></article>`).join('')}</div>`:''}<div style="margin-top:10px"><button class="btn btn-secondary" data-rule-action="master-workspace">ABRIR PAINEL DE CAMPANHA</button></div></section>`;
      const activeCombatant = activeEncounter ? encounterCombatants.find(c=>c.id===activeEncounter.active_combatant_id) : null;
      const turnActionState=window.RMM_RULES.createTurnActionState(activeCombatant?.statistics?.turn_actions||{});
      const turnActionAvailability=window.RMM_RULES.getTurnActionAvailability(turnActionState);
      const actionLabels=[['standard','PADRÃO',turnActionAvailability.standard],['movement','MOVIMENTO',turnActionAvailability.movement],['full','COMPLETA',turnActionAvailability.full],['free','LIVRE',turnActionAvailability.free],['reaction','REAÇÃO',turnActionAvailability.reaction]];
      const actionEconomyPanel=isMaster&&activeEncounter&&activeCombatant?`<div class="combat-action-economy"><div><strong>ECONOMIA DE AÇÕES</strong><small>Padrão: ${turnActionState.standardSpent?'usada':'disponível'} · Movimento: ${turnActionState.movementSpent}/2 · Completa: ${turnActionState.fullActionSpent?'usada':'disponível'} · Reações: ${turnActionState.reactionsUsed} · Livres: ${turnActionState.freeActions}</small></div><div class="combat-action-buttons">${actionLabels.map(([key,label,available])=>`<button type="button" class="btn btn-secondary" data-action="spend-encounter-action" data-id="${activeEncounter.id}" data-action-type="${key}" ${available?'':'disabled'}>${label}</button>`).join('')}</div></div>`:'';
      const structuredEncounterPanel = `<section class="panel v2-encounter-panel"><div class="panel-head"><div><h3>Encontros e combate</h3><p>Iniciativa, rodadas, PV, condições e ações de turno sincronizados pelo Supabase.</p></div>${isMaster?`<button class="btn btn-primary" data-action="new-encounter" data-id="${campaign.id}" ${archived||activeEncounter?'disabled':''}>${activeEncounter?'ENCONTRO EM ANDAMENTO':'+ NOVO ENCONTRO'}</button>`:''}</div>${activeEncounter ? `<div class="combat-active-turn"><span>VEZ DE · RODADA ${Number(activeEncounter.round_number)||1}</span><strong>${escapeHtml(activeCombatant?.display_name||'—')}</strong></div>${actionEconomyPanel}<div class="combat-roster">${encounterCombatants.map((c,i)=>`<div class="combat-roster-row ${c.id===activeEncounter.active_combatant_id?'current':''}"><span class="combat-rank">${i+1}</span><div><strong>${escapeHtml(c.display_name)}</strong><small>Iniciativa ${Number(c.initiative)||0}${c.defense!=null?` · Defesa ${c.defense}`:''}${Array.isArray(c.conditions)&&c.conditions.length?` · ${escapeHtml(c.conditions.join(', '))}`:''}</small></div><b>${c.current_hp==null?'PV —':`PV ${c.current_hp}/${c.max_hp??'—'}`}</b>${isMaster?`<button class="icon-btn" data-action="adjust-encounter-combatant" data-id="${c.id}" title="Ajustar PV ou condições">±</button>`:''}</div>`).join('')}</div><div class="combat-actions">${isMaster?`<button class="btn btn-secondary" data-action="combat-maneuver" data-id="${activeEncounter.id}">MANOBRA</button><button class="btn btn-secondary" data-action="next-encounter-turn" data-id="${activeEncounter.id}">PRÓXIMO TURNO</button><button class="btn btn-danger" data-action="finish-encounter" data-id="${activeEncounter.id}">ENCERRAR ENCONTRO</button>`:`<span class="tag green">COMBATE ATIVO</span>`}</div>` : `<div class="v2-encounter-empty">${emptyState('♜','Nenhum encontro ativo','O Mestre pode iniciar um encontro estruturado para esta campanha.')}</div>`}<div class="v2-encounter-history"><strong>Histórico de encontros</strong>${encounters.filter(item=>item.status!=='active').slice(0,5).map(item=>`<div><span>${escapeHtml(item.title)}</span><small>${item.status==='completed'?'Concluído':item.status==='archived'?'Arquivado':'Rascunho'}</small></div>`).join('')||'<small>Nenhum encontro anterior.</small>'}</div></section>`;
      const combatTracker = activeCombat ? `<section class="panel combat-tracker"><div class="panel-head"><div><h3>Combate em andamento</h3><p>Rodada ${Number(activeCombat.round)||1} · turno ${(Number(activeCombat.currentIndex)||0)+1}</p></div><span class="tag green">ATIVO</span></div><div class="combat-active-turn"><span>VEZ DE</span><strong>${escapeHtml(activeCombat.participants?.[activeCombat.currentIndex]?.name||'—')}</strong></div><div class="combat-roster">${(activeCombat.participants||[]).map((p,i)=>`<div class="combat-roster-row ${i===activeCombat.currentIndex?'current':''}"><span class="combat-rank">${i+1}</span><div><strong>${escapeHtml(p.name)}</strong><small>Iniciativa ${Number(p.initiative)||0}${p.conditions?.length?` · ${escapeHtml(p.conditions.join(', '))}`:''}</small></div><b>${p.hp==null?'PV —':`PV ${p.hp}/${p.maxHP??'—'}`}</b></div>`).join('')}</div><div class="combat-actions"><button class="btn btn-secondary" data-action="combat-adjust">DANO / CURA / CONDIÇÃO</button><button class="btn btn-primary" data-action="combat-next">PRÓXIMO TURNO</button><button class="text-link" data-action="combat-end">ENCERRAR COMBATE</button></div></section>` : `<section class="panel"><div class="panel-head"><div><h3>Combate rápido</h3><p>Iniciativa e acompanhamento dos turnos.</p></div></div><button class="btn btn-secondary btn-block" data-action="combat-start" ${archived ? 'disabled' : ''}>INICIAR RODADA</button><p class="muted-copy" style="font-size:10px;line-height:1.6">A ordem de iniciativa, turno ativo, PV e condições ficam registrados como eventos compartilhados.</p></section>`;
      $('#view-root').innerHTML = `<div class="page-heading"><div><button class="text-link" data-view="campaigns">← TODAS AS CAMPANHAS</button><div class="section-eyebrow" style="margin-top:13px">${isMaster ? 'VOCÊ É O MESTRE' : 'CAMPANHA COMPARTILHADA'}</div><h1>${escapeHtml(campaign.title)}</h1><p>${escapeHtml(campaign.description || 'Uma história que será construída em conjunto.')}</p></div><div class="page-actions">${isMaster ? `<button class="btn btn-secondary" data-action="copy-invite" data-code="${escapeHtml(campaign.invite_code)}">COPIAR CONVITE</button><button class="btn ${archived ? 'btn-secondary' : 'btn-danger'}" data-action="toggle-archive" data-id="${campaign.id}" data-status="${campaign.status}">${archived ? 'REATIVAR' : 'ARQUIVAR'}</button>` : ''}</div></div>
      <div class="detail-banner"><div class="section-eyebrow">CÓDIGO DE CONVITE</div><div class="code-box"><span>${escapeHtml(campaign.invite_code)}</span><button class="btn btn-secondary" data-action="copy-invite" data-code="${escapeHtml(campaign.invite_code)}">COPIAR</button></div><p style="margin-top:10px">Compartilhe este código com seus jogadores. Cada participante precisa ter uma conta própria.</p></div>
      <div class="split-layout"><div style="display:grid;gap:15px"><section class="panel"><div class="panel-head"><div><h3>Registro da investigação</h3><p>Mensagens e acontecimentos sincronizados ao vivo.</p></div><span class="tag green">LIVE</span></div><div class="feed" id="campaign-feed">${feed}</div><form class="feed-compose" id="message-form"><input id="message-text" maxlength="1800" placeholder="Escreva uma mensagem para a mesa..." ${archived ? 'disabled' : ''}><button class="btn btn-primary" type="submit" ${archived ? 'disabled' : ''}>ENVIAR</button></form><div class="toolbar" style="margin:14px 0 0"><button class="btn btn-secondary" data-action="roll-dice" ${archived ? 'disabled' : ''}>⚄ ROLAR DADOS</button><label class="btn btn-secondary" style="cursor:pointer">↥ COMPARTILHAR ARQUIVO<input id="asset-upload" type="file" hidden accept="image/*,video/*,audio/*,.pdf,.txt"></label></div></section>
      <section class="panel"><div class="panel-head"><div><h3>Personagens na campanha</h3><p>Fichas vinculadas a esta mesa.</p></div><button class="text-link" data-action="new-character" data-campaign="${campaign.id}">+ NOVA FICHA</button></div>${playerChars}</section>${notesPanel}${sharedContentPanel}${structuredEncounterPanel}</div>
      <aside style="display:grid;align-content:start;gap:15px"><section class="panel"><div class="panel-head"><div><h3>Participantes</h3><p>${state.members.length} integrante(s)</p></div></div>${roster}</section>${combatTracker}</aside></div>`;
      const messageForm = $('#message-form');
      messageForm?.addEventListener('submit', async e => { e.preventDefault(); const input = $('#message-text'); const text = input.value.trim(); if (!text) return; input.disabled = true; try { await addEvent(campaign.id,'chat',{text}); input.value=''; } catch(err){ toast(err.message,'error'); } finally { input.disabled = false; input.focus(); } });
      $('#asset-upload')?.addEventListener('change', e => { const file = e.target.files?.[0]; if (file) uploadAsset(campaign, file); e.target.value = ''; });
      subscribeCampaign(campaign.id);
      $('#campaign-feed')?.scrollTo({top:0,behavior:'smooth'});
    } catch(error) { toast(`Não foi possível abrir a campanha: ${error.message}`,'error'); }
  }

  async function loadLatestEvents(campaignId) {
    const {data,error} = await state.supabase.from('rmm_campaign_events').select('*').eq('campaign_id',campaignId).order('created_at',{ascending:false}).limit(5);
    if (error) return;
    state.events = data || [];
    if (state.view === 'dashboard') {
      const target = $('#dashboard-activity');
      if (target) target.innerHTML = state.events.length ? `<div class="activity-list">${state.events.slice(0,5).map(event => `<div class="activity-item"><i class="activity-dot"></i><div><p>${escapeHtml(event.payload?.text || event.payload?.message || event.event_type || 'Atualização na mesa')}</p><small>${dateLabel(event.created_at)}</small></div></div>`).join('')}</div>` : emptyState('✧','A história ainda não foi escrita.','Mensagens, rolagens e acontecimentos recentes das suas mesas aparecerão aqui.');
    }
  }

  function subscribeCampaign(campaignId) {
    if (state.realtime) state.supabase.removeChannel(state.realtime);
    state.realtime = state.supabase.channel(`rmm-campaign-${campaignId}`)
      .on('postgres_changes',{event:'*',schema:'public',table:'rmm_campaign_events',filter:`campaign_id=eq.${campaignId}`}, async () => {
        if (state.activeCampaign?.id === campaignId) { await renderCampaignDetail(state.activeCampaign); }
      })
      .on('postgres_changes',{event:'*',schema:'public',table:'rmm_campaign_notes',filter:`campaign_id=eq.${campaignId}`}, async () => {
        if (state.activeCampaign?.id === campaignId) { await renderCampaignDetail(state.activeCampaign); }
      })
      .on('postgres_changes',{event:'*',schema:'public',table:'rmm_encounters',filter:`campaign_id=eq.${campaignId}`}, async () => {
        if (state.activeCampaign?.id === campaignId) { await renderCampaignDetail(state.activeCampaign); }
      })
      .on('postgres_changes',{event:'*',schema:'public',table:'rmm_encounter_combatants'}, async () => {
        if (state.activeCampaign?.id === campaignId) { await renderCampaignDetail(state.activeCampaign); }
      })
      .on('postgres_changes',{event:'*',schema:'public',table:'rmm_characters',filter:`campaign_id=eq.${campaignId}`}, async () => {
        await refreshData(); if (state.activeCampaign?.id === campaignId) await renderCampaignDetail(state.activeCampaign);
      })
      .on('postgres_changes',{event:'*',schema:'public',table:'rmm_campaign_members',filter:`campaign_id=eq.${campaignId}`}, async () => {
        if (state.activeCampaign?.id === campaignId) await renderCampaignDetail(state.activeCampaign);
      })
      .on('postgres_changes',{event:'*',schema:'public',table:'rmm_campaign_reveals',filter:`campaign_id=eq.${campaignId}`}, async () => {
        if (state.masterCampaignId===campaignId && $('#rmm-master-workspace')) await renderMasterWorkspace(campaignId);
        if (state.activeCampaign?.id===campaignId) await renderCampaignDetail(state.activeCampaign);
      })
      .on('postgres_changes',{event:'*',schema:'public',table:'rmm_campaign_clues',filter:`campaign_id=eq.${campaignId}`}, async () => {
        if (state.masterCampaignId===campaignId && $('#rmm-master-workspace')) await renderMasterWorkspace(campaignId);
      })
      .on('postgres_changes',{event:'*',schema:'public',table:'rmm_campaign_threats',filter:`campaign_id=eq.${campaignId}`}, async () => {
        if (state.masterCampaignId===campaignId && $('#rmm-master-workspace')) await renderMasterWorkspace(campaignId);
      })
      .on('postgres_changes',{event:'*',schema:'public',table:'rmm_campaign_npcs',filter:`campaign_id=eq.${campaignId}`}, async () => {
        if (state.masterCampaignId===campaignId && $('#rmm-master-workspace')) await renderMasterWorkspace(campaignId);
      })
      .on('postgres_changes',{event:'*',schema:'public',table:'rmm_campaign_scenes',filter:`campaign_id=eq.${campaignId}`}, async () => {
        if (state.masterCampaignId===campaignId && $('#rmm-master-workspace')) await renderMasterWorkspace(campaignId);
      })
      .on('postgres_changes',{event:'*',schema:'public',table:'rmm_campaign_missions',filter:`campaign_id=eq.${campaignId}`}, async () => {
        if (state.masterCampaignId===campaignId && $('#rmm-master-workspace')) await renderMasterWorkspace(campaignId);
      })
      .on('postgres_changes',{event:'*',schema:'public',table:'rmm_campaigns',filter:`id=eq.${campaignId}`}, async () => {
        await refreshData();
        const updated = state.campaigns.find(c => c.id === campaignId);
        if (updated) { state.activeCampaign = updated; await renderCampaignDetail(updated); }
      })
      .subscribe(status => { if (status === 'SUBSCRIBED') setConnection(true,'Sincronização em tempo real'); });
  }

  async function addEvent(campaignId, eventType, payload) {
    const {error} = await state.supabase.from('rmm_campaign_events').insert({ campaign_id:campaignId, user_id:state.user.id, event_type:eventType, payload });
    if (error) throw error;
  }

  function showNewCampaignModal() {
    openModal(`<div class="section-eyebrow">NOVA INVESTIGAÇÃO</div><h2>Criar campanha</h2><p class="modal-subtitle">A campanha ficará vinculada à sua conta. Você receberá um código para convidar os jogadores.</p><form id="campaign-create-form" class="modal-form"><label class="field">Nome da campanha<input name="title" required maxlength="80" placeholder="Ex.: Ecos do Outro Lado"></label><label class="field">Descrição<textarea name="description" maxlength="500" placeholder="Uma breve apresentação da história..."></textarea></label><div class="notice-inline">Você será registrado automaticamente como mestre desta campanha.</div><div class="modal-actions"><button type="button" class="btn btn-quiet" data-action="close-modal">CANCELAR</button><button class="btn btn-primary" type="submit">CRIAR CAMPANHA</button></div></form>`);
    $('#campaign-create-form').addEventListener('submit', createCampaign);
  }

  async function createCampaign(event) {
    event.preventDefault(); const form = event.currentTarget; const button = $('button[type="submit"]',form); setBusy(button,true,'CRIANDO...');
    const formData = new FormData(form);
    try {
      const {data:campaign,error} = await state.supabase.from('rmm_campaigns').insert({ title:String(formData.get('title')).trim(), description:String(formData.get('description')||'').trim(), created_by:state.user.id, invite_code:inviteCode(), status:'active' }).select().single();
      if(error) throw error;
      const {error:memberError} = await state.supabase.from('rmm_campaign_members').insert({campaign_id:campaign.id,user_id:state.user.id,member_role:'master'});
      if(memberError) throw memberError;
      closeModal(); await refreshData(); state.activeCampaign=campaign; state.view='table'; renderCampaignDetail(campaign); toast('Campanha criada! Código de convite gerado.');
    } catch(error) { toast(`Erro ao criar campanha: ${error.message}`,'error'); }
    finally { setBusy(button,false); }
  }

  function showJoinCampaignModal() {
    openModal(`<div class="section-eyebrow">CONVITE PARA A MESA</div><h2>Entrar em uma campanha</h2><p class="modal-subtitle">Digite o código de convite enviado pelo mestre da campanha.</p><form id="join-campaign-form" class="modal-form"><label class="field">Código de convite<input name="code" required maxlength="12" autocomplete="off" placeholder="EX.: A7K9P2QW" style="text-transform:uppercase;letter-spacing:.18em"></label><div class="modal-actions"><button type="button" class="btn btn-quiet" data-action="close-modal">CANCELAR</button><button class="btn btn-primary" type="submit">ENTRAR NA MESA</button></div></form>`);
    $('#join-campaign-form').addEventListener('submit', joinCampaign);
  }
  async function joinCampaign(event) {
    event.preventDefault(); const form=event.currentTarget; const button=$('button[type="submit"]',form); setBusy(button,true,'VALIDANDO...');
    const code = new FormData(form).get('code').trim().toUpperCase();
    try {
      const {data,error} = await state.supabase.rpc('rmm_join_campaign',{p_invite_code:code});
      if(error) throw error;
      closeModal(); await refreshData(); const campaign=state.campaigns.find(c=>c.id===data); toast('Você entrou na campanha!'); if(campaign){state.activeCampaign=campaign;state.view='table';renderCampaignDetail(campaign);}else navTo('campaigns');
    } catch(error) { toast(`Não foi possível entrar: ${error.message}`,'error'); }
    finally { setBusy(button,false); }
  }

  // Catálogo de perícias e respectivos atributos-base carregado pelo motor de regras.
  const originalSheetSkills = window.RMM_RULES.skills.map(skill => [skill.key, skill.label, skill.attribute, skill.trainedOnly, skill.load, skill.kit]);
  // Alinhamento dos valores nas colunas impressas da ficha original.
  const paperSkillColumns = {
    bonus: { x: 79.8, width: 2.7 },
    training: { x: 84.0, width: 3.0 },
    other: { x: 88.4, width: 3.0 }
  };
  const paperField = (name, value, x, y, w, h, opts = {}) =>
    `<input class="paper-field ${opts.className || ''}" style="--x:${x}%;--y:${y}%;--w:${w}%;--h:${h}%" name="${name}" aria-label="${escapeHtml(opts.label || name)}" type="${opts.type || 'text'}" value="${escapeHtml(value ?? '')}" ${opts.maxlength ? `maxlength="${opts.maxlength}"` : ''} ${opts.inputmode ? `inputmode="${opts.inputmode}"` : ''} ${opts.min !== undefined ? `min="${opts.min}"` : ''} ${opts.max !== undefined ? `max="${opts.max}"` : ''} ${opts.step !== undefined ? `step="${opts.step}"` : ''} ${opts.list ? `list="${escapeHtml(opts.list)}"` : ''} autocomplete="off">`;
  const paperArea = (name, value, x, y, w, h, label) =>
    `<textarea class="paper-field paper-area" style="--x:${x}%;--y:${y}%;--w:${w}%;--h:${h}%" name="${name}" aria-label="${escapeHtml(label || name)}" spellcheck="false">${escapeHtml(value ?? '')}</textarea>`;
  const parseSheetNotes = value => {
    const prefix = 'RMM_SHEET_V1:';
    if (String(value || '').startsWith(prefix)) {
      try { return JSON.parse(String(value).slice(prefix.length)); } catch (_) { /* retain legacy text below */ }
    }
    return {appearance:'', personality:'', history:String(value || ''), objective:''};
  };

  function showCharacterModal(character = null, campaignId = null) {
    state.editingCharacter = character;
    const c = character || {name:'',class_name:'',origin:'',nex:5,hp:20,max_hp:20,pe:5,max_pe:5,sanity:20,max_sanity:20,attributes:{for:1,agi:1,int:1,pre:1,vit:1},skills:{trained:[],rituals:[],abilities:[]},inventory:[],notes:'',campaign_id:campaignId || ''};
    const attrs = c.attributes || {};
    const skills = Array.isArray(c.skills) ? {trained:c.skills,rituals:[],abilities:[]} : (c.skills || {});
    const meta = skills.sheet_meta || {};
    const skillValues = skills.skill_values || {};
    const ruleset = skills.ruleset || {};
    const rulesClassKey = window.RMM_RULES.getClassKey(ruleset.class_key || c.class_name);
    const rulesOriginKey = window.RMM_RULES.getOriginKey(ruleset.origin_key || c.origin);
    const rulesTrail = ruleset.trail || '';
    const classChoices = ruleset.class_choices || {};
    const extraSkillSelections = Array.isArray(ruleset.extra_skills) ? ruleset.extra_skills : [];
    const savedClassPowers = ruleset.class_powers || {};
    const savedTrailPowers = ruleset.trail_powers || {};
    const savedVersatilityChoice = ruleset.versatility_choice || '';
    const savedTrainingUpgrades = ruleset.training_upgrades || {35:[],70:[]};
    const originSkillChoices = ruleset.origin_skill_choices || [];
    const savedPeritoSkills = ruleset.perito_skills || [];
    const peritoOptions = `<option value="">Escolha uma perícia</option>${window.RMM_RULES.skills.filter(skill=>!['luta','pontaria'].includes(skill.key)).map(skill=>`<option value="${skill.key}" ${savedPeritoSkills.includes(skill.key)?'selected':''}>${escapeHtml(skill.label)}</option>`).join('')}`;
    const classOptions = `<option value="">Selecione a classe</option>${Object.entries(window.RMM_RULES.classes).map(([key,cls])=>`<option value="${key}" ${key===rulesClassKey?'selected':''}>${escapeHtml(cls.label)}</option>`).join('')}`;
    const originOptions = `<option value="">Selecione a origem</option>${window.RMM_RULES.origins.map(origin=>`<option value="${origin.key}" ${origin.key===rulesOriginKey?'selected':''}>${escapeHtml(origin.label)}</option>`).join('')}`;
    const legacyTrained = Array.isArray(skills.trained) ? skills.trained : [];
    const notes = parseSheetNotes(c.notes);
    const oldInventory = Array.isArray(c.inventory) ? {items:c.inventory.map(item => typeof item === 'string' ? {item,category:'',spaces:''} : item)} : (c.inventory || {});
    const inventoryItems = Array.isArray(oldInventory.items) ? oldInventory.items : [];
    const rituals = Array.isArray(skills.rituals_table) ? skills.rituals_table : (Array.isArray(skills.rituals) ? skills.rituals.map(name => ({name,cost:'',page:'',description:''})) : []);
    const attacks = Array.isArray(skills.attacks) ? skills.attacks : [];
    const campaignOptions = `<option value="">Sem campanha</option>${state.campaigns.filter(x=>x.status!=='archived' || x.id===c.campaign_id).map(x=>`<option value="${x.id}" ${c.campaign_id===x.id?'selected':''}>${escapeHtml(x.title)}${x.status==='archived'?' (Arquivada)':''}</option>`).join('')}`;
    const skillFields = originalSheetSkills.map(([key,label],i) => {
      const value = skillValues[key] || {};
      const wasLegacyTrained = legacyTrained.includes(label);
      const bonus = (value.bonus === '' || value.bonus == null) && wasLegacyTrained ? '5' : (value.bonus ?? '');
      const trained = wasLegacyTrained && value.training === '2' ? '' : (value.training ?? '');
      const top = 18.35 + i * 1.96;
      return paperField(`skill_${key}_bonus`,bonus,paperSkillColumns.bonus.x,top,paperSkillColumns.bonus.width,1.25,{label:`${label}: bônus de perícia (0, 5, 10 ou 15)`,className:'paper-skill-value',type:'number',inputmode:'numeric',min:0,max:15,step:5}) +
        paperField(`skill_${key}_training`,trained,paperSkillColumns.training.x,top,paperSkillColumns.training.width,1.25,{label:`${label}: modificador de treino`,className:'paper-skill-value',type:'number',inputmode:'numeric',min:-99,max:99,step:1}) +
        paperField(`skill_${key}_other`,value.other ?? '',paperSkillColumns.other.x,top,paperSkillColumns.other.width,1.25,{label:`${label}: outros modificadores`,className:'paper-skill-value',type:'number',inputmode:'numeric',min:-99,max:99,step:1});
    }).join('');
    const skillRollTargets = originalSheetSkills.map(([key,label,,trainedOnly],i) => {
      const top = 18.15 + i * 1.96;
      return `<button class="skill-roll-target" type="button" data-skill-roll="${key}" aria-label="Rolar ${escapeHtml(label)}${trainedOnly ? ' (somente treinada)' : ''}" title="Clique para rolar ${escapeHtml(label)}"></button>`
        .replace('class="skill-roll-target"',`class="skill-roll-target" style="--x:58.4%;--y:${top}%;--w:18.4%;--h:1.75%"`);
    }).join('');
    const attackFields = Array.from({length:5},(_,i)=>{
      const a=attacks[i]||{}; const y=77.25+i*1.96;
      return paperField(`attack_${i}_name`,a.name||'',12.3,y,27,1.38,{label:`Ataque ${i+1}: nome`})+
        paperField(`attack_${i}_test`,a.test||'',40.4,y,10,1.38,{label:`Ataque ${i+1}: teste`})+
        paperField(`attack_${i}_damage`,a.damage||'',52.2,y,11,1.38,{label:`Ataque ${i+1}: dano`})+
        paperField(`attack_${i}_extra`,a.extra||'',65.7,y,26,1.38,{label:`Ataque ${i+1}: crítico, alcance ou especial`});
    }).join('');
    const ritualFields = Array.from({length:20},(_,i)=>{
      const r=rituals[i]||{}; const y=6.7+i*1.66;
      return paperField(`ritual_${i}_name`,r.name||'',7.8,y,23.5,1.15,{label:`Ritual ${i+1}: nome`,list:'rmm-ritual-list'})+
        paperField(`ritual_${i}_cost`,r.cost||'',32.3,y,5.0,1.15,{label:`Ritual ${i+1}: custo`})+
        paperField(`ritual_${i}_page`,r.page||'',38.2,y,5.5,1.15,{label:`Ritual ${i+1}: página`})+
        paperField(`ritual_${i}_description`,r.description||'',44.5,y,35.5,1.15,{label:`Ritual ${i+1}: descrição`});
    }).join('');
    const inventoryFields = Array.from({length:10},(_,i)=>{
      const left=inventoryItems[i]||{}, right=inventoryItems[i+10]||{}, y=53.6+i*1.82;
      return paperField(`item_${i}_name`,left.item||left.name||'',8.6,y,25.9,1.28,{label:`Inventário ${i+1}: item`,list:'rmm-equipment-items'})+
        paperField(`item_${i}_category`,left.base_category||left.category||'',36.0,y,4.9,1.28,{label:`Inventário ${i+1}: categoria`,list:'rmm-equipment-categories'})+
        paperField(`item_${i}_spaces`,left.base_spaces??left.spaces??'',42.0,y,4.8,1.28,{label:`Inventário ${i+1}: espaços`})+
        paperField(`item_${i+10}_name`,right.item||right.name||'',49.2,y,26.2,1.28,{label:`Inventário ${i+11}: item`,list:'rmm-equipment-items'})+
        paperField(`item_${i+10}_category`,right.base_category||right.category||'',76.6,y,4.9,1.28,{label:`Inventário ${i+11}: categoria`,list:'rmm-equipment-categories'})+
        paperField(`item_${i+10}_spaces`,right.base_spaces??right.spaces??'',82.6,y,5.2,1.28,{label:`Inventário ${i+11}: espaços`});
    }).join('');
    const inventoryAdvancedFields = Array.from({length:20},(_,i)=>{
      const item=inventoryItems[i]||{};
      const itemLabel=item.item||item.name||`Item ${i+1}`;
      return `<div class="inventory-advanced-row"><strong>${escapeHtml(itemLabel)}</strong><label>Quantidade<input name="item_${i}_quantity" type="number" min="1" max="99" value="${Math.max(1,Number(item.quantity)||1)}"></label><label>Modificações<input name="item_${i}_mods" maxlength="180" list="rmm-equipment-modifications" value="${escapeHtml((item.modifications||[]).join(', '))}" placeholder="Separe por vírgulas"></label></div>`;
    }).join('');

    const extraSkillCheckboxes = window.RMM_RULES.skills.map(skill => `<label class="rule-skill-option"><input type="checkbox" name="extra_skills" value="${skill.key}" ${extraSkillSelections.includes(skill.key)?'checked':''}><span>${escapeHtml(skill.label)}</span><small>${escapeHtml(skill.attribute.toUpperCase())}</small></label>`).join('');
    const originSkillChoiceOptions = `<option value="">Escolha uma perícia</option>${window.RMM_RULES.skills.map(skill=>`<option value="${skill.key}">${escapeHtml(skill.label)}</option>`).join('')}`;
    const classPowerMarkup = (classKey,nex) => window.RMM_RULES.getAvailableClassPowers(classKey,nex).map(slot => `<label class="rule-power-slot"><span>NEX ${slot.nex}% · Poder ${slot.index}</span><select name="class_power_${slot.nex}"><option value="">Escolher poder</option>${slot.options.map(power=>`<option value="${escapeHtml(power)}" title="${escapeHtml(window.RMM_CONTENT.classPowerSummaries[classKey]?.[power]||'Consulte a referência de classe no compêndio.')}" ${savedClassPowers[slot.nex]===power?'selected':''}>${escapeHtml(power)}</option>`).join('')}</select></label>`).join('');
    const trailPowerMarkup = (classKey,nex,trailName=rulesTrail) => { const trail=(window.RMM_CONTENT.trails[classKey]||[]).find(item=>item.name===trailName); return trail ? trail.features.map(([name,level,summary])=>`<article class="trail-feature ${Number(level.replace('%',''))<=nex?'unlocked':'locked'}"><span>NEX ${level}</span><strong>${escapeHtml(name)}</strong><p>${escapeHtml(summary)}</p></article>`).join('') : '<small class="rules-empty">Escolha uma trilha para ver suas habilidades nos marcos de NEX 10%, 40%, 65% e 99%.</small>'; };
    const initialNex = Number(c.nex)||5;
    const initialDerived = window.RMM_RULES.derive(rulesClassKey,initialNex,attrs,rulesOriginKey);
    const initialOrigin = window.RMM_RULES.origins.find(o=>o.key===rulesOriginKey);
    const classTrailOptions = `<option value="">Escolha uma trilha</option>${window.RMM_RULES.getTrailChoices(rulesClassKey).map(trail=>`<option value="${escapeHtml(trail)}" ${rulesTrail===trail?'selected':''}>${escapeHtml(trail)}</option>`).join('')}`;
    const classPairChoices = `<option value="">Escolha</option><option value="luta" ${classChoices.choiceA==='luta'?'selected':''}>Luta</option><option value="pontaria" ${classChoices.choiceA==='pontaria'?'selected':''}>Pontaria</option>`;
    const classPairChoicesB = `<option value="">Escolha</option><option value="fortitude" ${classChoices.choiceB==='fortitude'?'selected':''}>Fortitude</option><option value="reflexos" ${classChoices.choiceB==='reflexos'?'selected':''}>Reflexos</option>`;
    const amnesicChoices = `<option value="">Escolha</option>${window.RMM_RULES.skills.map(skill=>`<option value="${skill.key}" ${originSkillChoices.includes(skill.key)?'selected':''}>${escapeHtml(skill.label)}</option>`).join('')}`;
    openModal(`<div class="character-sheet-modal">
      <header class="original-sheet-head"><div><div class="section-eyebrow">FICHA ORIGINAL · ORDEM PARANORMAL RPG</div><h2>${character ? 'Editar investigador' : 'Criar investigador'}</h2><p>Modelo original do livro. Toque nos nomes das perícias para rolar os dados automaticamente.</p></div><span class="original-sheet-stamp">JAMBO</span></header>

      <div class="sheet-page-tabs" role="tablist" aria-label="Páginas da ficha"><button type="button" class="sheet-page-tab active" data-sheet-page="1" aria-pressed="true">01 · AGENTE</button><button type="button" class="sheet-page-tab" data-sheet-page="2" aria-pressed="false">02 · INVENTÁRIO E DESCRIÇÃO</button></div>
      <div id="skill-roll-feedback" class="skill-roll-feedback" role="status" aria-live="polite" hidden></div>
      <form id="character-form" class="original-sheet-form">
      <datalist id="rmm-ritual-list">${window.RMM_CONTENT.ritualCatalog.map(item=>`<option value="${escapeHtml(item.name)}">${item.circle}º círculo · ${escapeHtml(item.element)}</option>`).join('')}</datalist>
      <details class="rules-control-panel" open>
        <summary>REGRAS, CLASSE, ORIGEM E PROGRESSÃO</summary>
        <div class="rules-panel-body">
          <div class="rules-selection-grid">
            <label>Classe<select name="rules_class">${classOptions}</select></label>
            <label>Origem<select name="rules_origin">${originOptions}</select></label>
            <label>Trilha<select name="rules_trail">${classTrailOptions}</select></label>
          </div>
          <div id="class-pair-choices" class="rules-selection-grid ${rulesClassKey==='combatente'?'':'hidden'}">
            <label>Perícia de classe 1<select name="class_choice_a">${classPairChoices}</select></label>
            <label>Perícia de classe 2<select name="class_choice_b">${classPairChoicesB}</select></label>
          </div>
          <div id="perito-skill-choices" class="rules-selection-grid ${rulesClassKey==='especialista'?'':'hidden'}"><label>Perícia de Perito 1<select name="perito_skill_1">${peritoOptions}</select></label><label>Perícia de Perito 2<select name="perito_skill_2">${peritoOptions}</select></label><p class="rules-note">Escolha duas perícias treinadas (exceto Luta e Pontaria). Ao rolar uma delas, o sistema poderá gastar PE para acrescentar o dado de Perito liberado pelo NEX.</p></div>
          <div id="amnesic-origin-choices" class="rules-selection-grid ${rulesOriginKey==='amnesico'?'':'hidden'}">
            <label>Perícia escolhida da origem<select name="origin_skill_a">${amnesicChoices.replaceAll('selected','')}</select></label>
            <label>Segunda perícia da origem<select name="origin_skill_b">${amnesicChoices.replaceAll('selected','')}</select></label>
          </div>
          <div class="rules-subheading"><strong>Perícias adicionais treinadas pela classe</strong><span id="class-skill-counter">Selecione a classe</span></div>
          <div id="class-skill-options" class="rules-skill-grid">${extraSkillCheckboxes}</div>
          <div id="training-upgrade-options" class="training-upgrade-wrap"></div>
          <div class="rules-origin-note" id="origin-power-note">${initialOrigin?`<strong>${escapeHtml(initialOrigin.power)}</strong><span>Perícias da origem: ${initialOrigin.trained.map(k=>escapeHtml(window.RMM_RULES.skillMap[k]?.label||k)).join(', ')||'duas à escolha'}.</span>`:'Escolha uma origem para aplicar as perícias e o poder correspondente.'}</div>
          <div class="rules-derived-preview" id="rules-derived-preview">${initialDerived?`<b>PV ${initialDerived.maxHP}</b><b>PE ${initialDerived.maxPE}</b><b>SAN ${initialDerived.maxSAN}</b><b>Limite de PE/turno ${initialDerived.pePerTurn}</b><b>${initialDerived.circles||0} círculo(s) de rituais</b>`:'Selecione uma classe para calcular PV, PE e SAN automaticamente.'}</div>
          <div id="combatant-attack-panel" class="rule-action-panel ${rulesClassKey==='combatente'?'':'hidden'}"><div><strong>Ataque Especial</strong><small id="attack-special-summary">Use PE para adicionar o bônus de Ataque Especial a um teste de ataque.</small></div><label>Perícia de ataque<select name="attack_skill"><option value="luta">Luta</option><option value="pontaria">Pontaria</option></select></label><label>Bônus no teste de ataque<select name="attack_special_attack_bonus"><option value="5">+5</option></select></label><button type="button" class="btn btn-secondary" id="attack-special-roll">ROLAR ATAQUE</button><div id="attack-special-result" class="attack-special-result" role="status" aria-live="polite"></div></div>
          <p class="rules-validation" id="attribute-allocation-note">${initialNex<=5?`Distribuição inicial: ${Object.values(attrs).reduce((a,b)=>a+(Number(b)||0),0)}/9 pontos. Comece com 1 em cada atributo, distribua 4 pontos e respeite o limite inicial 3.`:''}</p>
          <div class="rules-subheading"><strong>Poderes de classe desbloqueados</strong><span>Escolhas por NEX</span></div>
          <div id="class-power-options" class="rules-power-grid">${classPowerMarkup(rulesClassKey,initialNex)}</div>
          <div id="versatility-section" class="versatility-section ${initialNex>=50?'':'hidden'}"><strong>Versatilidade · NEX 50%</strong><p>Escolha um poder adicional da classe ou a primeira habilidade de outra trilha da mesma classe.</p><label>Escolha adicional<select name="versatility_choice"><option value="">Escolher opção</option></select></label></div>
          <div class="rules-subheading"><strong>Habilidades da trilha</strong><span>Concedidas automaticamente nos marcos de NEX</span></div>
          <div id="trail-power-options" class="trail-feature-grid">${trailPowerMarkup(rulesClassKey,initialNex,rulesTrail)}</div>
          <div class="rules-note">O sistema aplica automaticamente os cálculos-base, os marcos de NEX, os círculos de rituais e os treinamentos de origem/classe. Poderes com efeitos específicos são registrados como escolhas; efeitos especiais não confirmados pelo livro não são inventados.</div>
        </div>
      </details>
        <div class="sheet-extra-controls"><label>Vincular à campanha<select name="campaign_id">${campaignOptions}</select></label><small>Este vínculo controla quem consegue acessar a ficha na mesa.</small></div>
        <section class="paper-page paper-page-one active" data-paper-page="1" aria-label="Ficha de agente, primeira página">
          <img class="paper-background" src="/assets/ordem-paranormal-ficha-1.webp" alt="" aria-hidden="true" draggable="false" decoding="async">
          <div class="paper-overlay">
            ${paperField('name',c.name,10.8,3.45,28.1,2.15,{label:'Nome do personagem',maxlength:80})}
            ${paperField('player_name',meta.player_name || state.profile?.display_name || '',40.8,3.45,13.8,2.15,{label:'Jogador',maxlength:48})}
            ${paperField('attr_agi',attrs.agi ?? 1,28.7,13.25,9.9,2.15,{label:'Agilidade',className:'paper-circle-value',type:'number',min:0,max:5,step:1,inputmode:'numeric'})}
            ${paperField('attr_for',attrs.for ?? 1,14.4,20.4,9.9,2.15,{label:'Força',className:'paper-circle-value',type:'number',min:0,max:5,step:1,inputmode:'numeric'})}
            ${paperField('attr_int',attrs.int ?? 1,43.0,20.4,9.9,2.15,{label:'Intelecto',className:'paper-circle-value',type:'number',min:0,max:5,step:1,inputmode:'numeric'})}
            ${paperField('attr_pre',attrs.pre ?? 1,18.0,33.0,9.9,2.15,{label:'Presença',className:'paper-circle-value',type:'number',min:0,max:5,step:1,inputmode:'numeric'})}
            ${paperField('attr_vit',attrs.vit ?? 1,38.8,33.0,9.9,2.15,{label:'Vigor',className:'paper-circle-value',type:'number',min:0,max:5,step:1,inputmode:'numeric'})}
            ${paperField('origin',c.origin,22.4,40.3,31.0,2.15,{label:'Origem',maxlength:80})}
            ${paperField('class_name',c.class_name,21.5,44.6,31.7,2.15,{label:'Classe',maxlength:50})}
            ${paperField('nex',c.nex ?? 5,17.3,49.7,6.5,2.25,{label:'NEX',type:'number',min:5,max:99,step:1,inputmode:'numeric'})}
            ${paperField('pe_round',meta.pe_round ?? '',26.8,49.7,6.0,2.25,{label:'PE por rodada'})}
            ${paperField('displacement',meta.displacement ?? '',41.5,49.7,12.0,2.25,{label:'Deslocamento'})}
            ${paperField('hp',c.hp ?? 20,14.1,54.1,6.3,3.0,{label:'PV atuais',className:'paper-resource-value'})}
            ${paperField('max_hp',c.max_hp ?? 20,18.3,59.0,3.0,1.25,{label:'PV máximo',className:'paper-resource-value'})}
            ${paperField('pe',c.pe ?? 5,35.4,54.1,6.4,3.0,{label:'PE atuais',className:'paper-resource-value'})}
            ${paperField('max_pe',c.max_pe ?? 5,39.5,59.0,3.0,1.25,{label:'PE máximo',className:'paper-resource-value'})}
            ${paperField('defense',meta.defense ?? '',13.5,64.4,7.0,2.3,{label:'Defesa',className:'paper-resource-value'})}
            ${paperField('defense_equip',meta.defense_equip ?? '',29.5,64.7,3.7,1.7,{label:'Defesa por equipamento'})}
            ${paperField('defense_other',meta.defense_other ?? '',33.5,64.7,3.2,1.7,{label:'Outros bônus de defesa'})}
            ${paperField('sanity',c.sanity ?? 20,35.4,62.0,6.6,3.4,{label:'Sanidade atual',className:'paper-resource-value'})}
            ${paperField('max_sanity',c.max_sanity ?? 20,41.4,67.0,3.1,1.25,{label:'Sanidade máxima',className:'paper-resource-value'})}
            ${paperField('protection',meta.protection ?? '',22.0,70.1,31.0,1.4,{label:'Proteção'})}
            ${paperField('resistances',meta.resistances ?? '',22.0,72.1,31.0,1.4,{label:'Resistências'})}
            ${paperField('profession_specialty',meta.profession_specialty ?? '',66.8,58.1,6.2,1.2,{label:'Especialidade da profissão'})}
            ${skillFields}
            ${skillRollTargets}
            ${attackFields}
          </div>
        </section>
        <section class="paper-page paper-page-two" data-paper-page="2" aria-label="Ficha de agente, segunda página" hidden>
          <img class="paper-background" src="/assets/ordem-paranormal-ficha-2.webp" alt="" aria-hidden="true" draggable="false" decoding="async">
          <div class="paper-overlay">
            ${paperField('ritual_dt',meta.ritual_dt ?? '',80.5,2.45,6.2,2.5,{label:'DT de rituais',className:'paper-resource-value'})}
            ${ritualFields}
            ${paperField('prestige_points',oldInventory.prestige_points ?? '',43.4,43.8,6.4,2.7,{label:'Pontos de prestígio',className:'paper-resource-value'})}
            ${paperField('patent',oldInventory.patent ?? 'Recruta',56.4,43.8,29.3,2.7,{label:'Patente',list:'rmm-patent-list'})}
            ${paperField('credit_limit',oldInventory.credit_limit ?? '',48.1,47.1,23.1,2.35,{label:'Limite de crédito'})}
            ${paperField('carry_max',oldInventory.carry_max ?? '',77.4,47.1,11.1,2.35,{label:'Carga máxima',className:'paper-resource-value'})}
            ${inventoryFields}
            ${paperArea('appearance',notes.appearance || '',8.2,78.3,19.0,8.8,'Aparência')}
            ${paperArea('personality',notes.personality || '',28.5,78.3,18.8,8.8,'Personalidade')}
            ${paperArea('history',notes.history || '',48.5,78.3,18.9,8.8,'Histórico')}
            ${paperArea('objective',notes.objective || '',68.6,78.3,18.9,8.8,'Objetivo')}
          </div>
        </section>
        <datalist id="rmm-equipment-items">${window.RMM_CONTENT.equipmentCatalog.map(item=>`<option value="${escapeHtml(item.name)}"></option>`).join('')}</datalist><datalist id="rmm-equipment-categories"><option value="0"></option><option value="I"></option><option value="II"></option><option value="III"></option><option value="IV"></option></datalist><datalist id="rmm-patent-list"><option value="Recruta"></option><option value="Operador"></option><option value="Agente Especial"></option><option value="Oficial de Operações"></option><option value="Agente de Elite"></option></datalist><datalist id="rmm-equipment-modifications">${window.RMM_CONTENT.equipmentModifications.map(item=>`<option value="${escapeHtml(item.name)}"></option>`).join('')}</datalist><section class="inventory-rule-summary" id="inventory-rule-summary" aria-live="polite"></section><details class="inventory-advanced"><summary>DETALHES DO INVENTÁRIO · QUANTIDADE E MODIFICAÇÕES</summary><div class="inventory-advanced-list">${inventoryAdvancedFields}</div><p class="muted-copy">Informe múltiplas modificações separadas por vírgulas. A compatibilidade é conferida pelo motor; efeitos específicos ainda podem exigir arbitragem do Mestre.</p></details>
        <div class="original-sheet-savebar"><span>As duas páginas ficam vinculadas ao personagem e sincronizadas na campanha.</span><div class="modal-actions"><button type="button" class="btn btn-quiet" data-action="close-modal">CANCELAR</button><button class="btn btn-primary" type="submit">SALVAR FICHA</button></div></div>
      </form>
    </div>`);
    $('#character-form').addEventListener('submit', saveCharacter);
    $$('.skill-roll-target').forEach(target => target.addEventListener('click', () => rollSkillTest(target.dataset.skillRoll)));
    $('#attack-special-roll')?.addEventListener('click', () => rollAttackSpecial());
    $$('.sheet-page-tab').forEach(tab => tab.addEventListener('click', () => {
      const page = tab.dataset.sheetPage;
      $$('.sheet-page-tab').forEach(item => { const active = item === tab; item.classList.toggle('active',active); item.setAttribute('aria-pressed',String(active)); });
      $$('[data-paper-page]').forEach(section => { const active = section.dataset.paperPage === page; section.hidden = !active; section.classList.toggle('active',active); });
      const dialog = $('#app-dialog'); if (dialog) dialog.scrollTo({top:0,behavior:'smooth'});
    }));
    const form = $('#character-form');
    const rules = window.RMM_RULES;
    const inventoryFieldsNow = () => Array.from({length:20},(_,i)=>{
      const itemName=String(form.elements[`item_${i}_name`]?.value||'').trim();
      const base=window.RMM_CONTENT.equipmentCatalog.find(x=>rules.normalize(x.name)===rules.normalize(itemName));
      const baseCategory=String(form.elements[`item_${i}_category`]?.value||base?.category||'').trim();
      const baseSpaces=Math.max(0,Number(form.elements[`item_${i}_spaces`]?.value??base?.spaces)||0);
      const mods=String(form.elements[`item_${i}_mods`]?.value||'').split(',').map(value=>value.trim()).filter(Boolean);
      const quantity=Math.max(1,Math.min(99,Math.floor(Number(form.elements[`item_${i}_quantity`]?.value)||1)));
      const effective=base?rules.applyEquipmentModifications({...base,category:baseCategory,spaces:baseSpaces},mods):{category:baseCategory,spaces:baseSpaces,capacityBonus:0,extraSpaces:0,errors:mods.length?['Modificações não aplicadas a item personalizado.']:[]};
      return {item:itemName,category:effective.category||baseCategory,spaces:Math.max(0,Number(effective.spaces)||0),base_category:baseCategory,base_spaces:baseSpaces,quantity,modifications:mods,capacityBonus:(Number(base?.capacityBonus)||0)+(Number(effective.extraSpaces)||0),type:base?.type||'custom',modification_errors:effective.errors||[],effect_data:effective.effects||[]};
    }).filter(x=>x.item);
    const refreshInventorySummary = () => {
      const target=$('#inventory-rule-summary'); if(!target)return;
      const inventory=inventoryFieldsNow();
      const force=Number(form.elements.attr_for?.value)||0;
      const result=rules.evaluateInventory({force,items:inventory,patent:form.elements.patent?.value||'Recruta'});
      if(form.elements.carry_max){form.elements.carry_max.value=result.capacity;form.elements.carry_max.readOnly=true;form.elements.carry_max.setAttribute('aria-readonly','true');form.elements.carry_max.title='Calculado automaticamente pela Força e por itens que ampliam a capacidade.';}
      const loadLabel=result.overloaded?'SOBRECARGA':'DENTRO DA CAPACIDADE';
      const modificationErrors=inventory.map(item=>item.modification_errors||[]).flat();
      const categoryText=result.categoryViolations.map(v=>`Categoria ${['','I','II','III','IV'][v.category]}: ${v.count}/${v.limit}`).join(' · ');
      const warning=result.exceedsHardLimit?'O inventário ultrapassa o dobro da capacidade máxima.':result.categoryViolations.length?`Limite de patente excedido: ${categoryText}.`:result.overloaded?'Sobrecarga: −5 Defesa, −5 em perícias afetadas por carga e −3 m de deslocamento.':'Nenhuma penalidade de carga.';
      target.innerHTML=`<div class="inventory-summary-head"><strong>CONTROLE DE INVENTÁRIO</strong><span class="${result.overloaded||result.categoryViolations.length||modificationErrors.length?'warning':'ok'}">${loadLabel}</span></div><div class="inventory-summary-values"><span><b>${result.used}</b> espaços usados</span><span><b>${result.capacity}</b> capacidade</span><span><b>${result.remaining}</b> livres</span><span><b>${result.patent}</b> · crédito ${escapeHtml(result.credit)}</span></div><small>${escapeHtml(warning)}</small>${modificationErrors.length?`<p class="inventory-warning">${escapeHtml(modificationErrors.join(' · '))}</p>`:''}`;
    };
    const autoFillCatalogItem = (input) => {
      const index=Number(input.name.match(/^item_(\d+)_name$/)?.[1]); if(!Number.isInteger(index))return;
      const selected=window.RMM_CONTENT.equipmentCatalog.find(item=>rules.normalize(item.name)===rules.normalize(input.value));
      if(!selected)return;
      const category=form.elements[`item_${index}_category`], spaces=form.elements[`item_${index}_spaces`];
      if(category)category.value=selected.category;
      if(spaces)spaces.value=String(selected.spaces);
      if(selected.type==='weapon'){
        const attackIndex=Array.from({length:5},(_,i)=>i).find(i=>!String(form.elements[`attack_${i}_name`]?.value||'').trim());
        if(attackIndex!==undefined){
          form.elements[`attack_${attackIndex}_name`].value=selected.name;
          form.elements[`attack_${attackIndex}_test`].value=(['Arco','Besta','Pistola','Revólver','Fuzil de caça','Arco composto','Balestra','Submetralhadora','Espingarda','Fuzil de assalto','Fuzil de precisão','Bazuca','Lança-chamas','Metralhadora'].includes(selected.name))?'Pontaria':'Luta';
          form.elements[`attack_${attackIndex}_damage`].value=selected.damage||'';
          form.elements[`attack_${attackIndex}_extra`].value=[selected.critical?`Crítico ${selected.critical}`:'',selected.range?`Alcance ${selected.range}`:'',selected.damageType||''].filter(Boolean).join(' · ');
        }
      }
      refreshInventorySummary();
    };
    const classSelect = form.elements.rules_class;
    const originSelect = form.elements.rules_origin;
    const trailSelect = form.elements.rules_trail;
    let classPowerSelections = {...savedClassPowers};
    let trailPowerSelections = {...savedTrailPowers};
    let trainingUpgrades = {35:[...(savedTrainingUpgrades[35]||[])],70:[...(savedTrainingUpgrades[70]||[])]};
    const attrsNow = () => ({for:Number(form.elements.attr_for.value)||0,agi:Number(form.elements.attr_agi.value)||0,int:Number(form.elements.attr_int.value)||0,pre:Number(form.elements.attr_pre.value)||0,vit:Number(form.elements.attr_vit.value)||0});
    const checkedExtras = () => $$('input[name="extra_skills"]:checked',form).map(el=>el.value);
    const renderUnlocked = () => {
      const classKey=classSelect.value, nex=Math.max(5,Number(form.elements.nex.value)||5), trailName=trailSelect.value;
      $('#class-power-options').innerHTML=rules.getAvailableClassPowers(classKey,nex).map(slot=>`<label class="rule-power-slot"><span>NEX ${slot.nex}% · Poder ${slot.index}</span><select name="class_power_${slot.nex}"><option value="">Escolher poder</option>${slot.options.map(power=>`<option value="${escapeHtml(power)}" title="${escapeHtml(window.RMM_CONTENT.classPowerSummaries[classKey]?.[power]||'Consulte a referência da classe no compêndio.')}" ${classPowerSelections[slot.nex]===power?'selected':''}>${escapeHtml(power)}</option>`).join('')}</select></label>`).join('') || '<small class="rules-empty">Os poderes de classe começam a ser escolhidos no NEX 15%.</small>';
      const versatilitySection=$('#versatility-section');
      if(versatilitySection){
        const enabled=Boolean(classKey)&&nex>=50;
        versatilitySection.classList.toggle('hidden',!enabled);
        const select=versatilitySection.querySelector('[name=versatility_choice]');
        if(select&&enabled){
          const options=[...(rules.classes[classKey]?.powers||[]).filter(power=>!Object.values(classPowerSelections).includes(power)).map(power=>({value:`class:${power}`,label:`Poder de ${rules.classes[classKey].label} · ${power}`})),...(window.RMM_CONTENT.trails[classKey]||[]).filter(item=>item.name!==trailName).map(item=>({value:`trail:${item.name}:${item.features[0][0]}`,label:`${item.name} · ${item.features[0][0]}`}))];
          const current=select.value||savedVersatilityChoice;
          select.innerHTML='<option value="">Escolher opção</option>'+options.map(item=>`<option value="${escapeHtml(item.value)}" ${current===item.value?'selected':''}>${escapeHtml(item.label)}</option>`).join('');
        }
      }
      const trail=(window.RMM_CONTENT.trails[classKey]||[]).find(item=>item.name===trailName);
      $('#trail-power-options').innerHTML=trail ? trail.features.map(([name,level,summary])=>`<article class="trail-feature ${Number(level.replace('%',''))<=nex?'unlocked':'locked'}"><span>NEX ${level}</span><strong>${escapeHtml(name)}</strong><p>${escapeHtml(summary)}</p></article>`).join('') : '<small class="rules-empty">Escolha uma trilha para ver suas habilidades nos marcos de NEX 10%, 40%, 65% e 99%.</small>';
      $$('[name^="class_power_"]',form).forEach(el=>el.addEventListener('change',()=>{classPowerSelections[el.name.replace('class_power_','')]=el.value;}));
      const attrs=attrsNow(), cls=rules.classes[classKey], derived=rules.derive(classKey,nex,attrs,originSelect.value);
      const candidates=rules.skills.filter(skill=>Number(form.elements[`skill_${skill.key}_bonus`]?.value||0)>=5 || [...(cls?.trainedFixed||[]),...checkedExtras()].includes(skill.key) || (window.RMM_RULES.origins.find(o=>o.key===originSelect.value)?.trained||[]).includes(skill.key) || (originSelect.value==='amnesico' && [form.elements.origin_skill_a?.value,form.elements.origin_skill_b?.value].includes(skill.key))).map(skill=>skill.key);
      const renderUpgrade=(level, eligible, label) => {
        if(nex<level) return `<section class="training-stage locked"><strong>NEX ${level}% · ${label}</strong><small>Desbloqueia nesta etapa de progressão.</small></section>`;
        const selected=trainingUpgrades[level]||[];
        return `<section class="training-stage"><div><strong>NEX ${level}% · ${label}</strong><small>${selected.length}/${derived?.trainingUpgradeChoices||0} perícias escolhidas</small></div><div class="training-pick-grid">${eligible.map(key=>`<label><input type="checkbox" name="training_upgrade_${level}" value="${key}" ${selected.includes(key)?'checked':''}><span>${escapeHtml(rules.skillMap[key].label)}</span></label>`).join('')}</div></section>`;
      };
      const eligible35=candidates;
      const eligible70=(trainingUpgrades[35]||[]).filter(key=>candidates.includes(key));
      $('#training-upgrade-options').innerHTML=`<div class="rules-subheading"><strong>Aprimoramento de treinamento</strong><span>Veterano e Expert</span></div>${renderUpgrade(35,eligible35,'Treinado → Veterano')}${renderUpgrade(70,eligible70,'Veterano → Expert')}`;
      [35,70].forEach(level=>$$(`input[name="training_upgrade_${level}"]`,form).forEach(el=>el.addEventListener('change',()=>{
        const chosen=$$(`input[name="training_upgrade_${level}"]:checked`,form).map(x=>x.value);
        const max=derived?.trainingUpgradeChoices||0;
        if(chosen.length>max){el.checked=false;toast(`Escolha no máximo ${max} perícias nesta etapa.`,'error');return;}
        trainingUpgrades[level]=chosen;
        if(level===35) trainingUpgrades[70]=trainingUpgrades[70].filter(k=>chosen.includes(k));
        renderUnlocked();
      })));
    };
    let lastAppliedClass=classSelect.value;
    const updateRulePanel = ({syncPaper=true,applyTraining=true}={}) => {
      const classKey=classSelect.value, originKey=originSelect.value, nex=Math.max(5,Math.min(99,Number(form.elements.nex.value)||5)), attributes=attrsNow();
      const cls=rules.classes[classKey], origin=rules.origins.find(o=>o.key===originKey);
      if(syncPaper){form.elements.class_name.value=cls?.label||'';form.elements.origin.value=origin?.label||'';}
      const trails=rules.getTrailChoices(classKey);
      const previousTrail=trailSelect.value;
      trailSelect.innerHTML=`<option value="">${classKey?'Escolha uma trilha':'Selecione uma classe primeiro'}</option>`+trails.map(t=>`<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join('');
      trailSelect.value=trails.includes(previousTrail)?previousTrail:(trails.includes(rulesTrail)?rulesTrail:'');
      $('#class-pair-choices').classList.toggle('hidden',classKey!=='combatente');
      $('#combatant-attack-panel').classList.toggle('hidden',classKey!=='combatente');
      const attackProfile=rules.attackSpecialProfile(nex);
      $('#attack-special-summary').textContent=`NEX ${nex}%: +${attackProfile.totalBonus} de bônus total para dividir entre teste e dano · custo ${attackProfile.cost} PE. O mínimo da habilidade pode ser usado mesmo acima do limite normal de PE/turno.`;
      const attackBonusSelect=form.elements.attack_special_attack_bonus;
      if(attackBonusSelect){const previous=Number(attackBonusSelect.value)||5;attackBonusSelect.innerHTML=Array.from({length:attackProfile.totalBonus/5+1},(_,i)=>i*5).map(v=>`<option value="${v}" ${v===Math.min(previous,attackProfile.totalBonus)?'selected':''}>+${v} no ataque</option>`).join('');}
      $('#perito-skill-choices').classList.toggle('hidden',classKey!=='especialista');
      $('#amnesic-origin-choices').classList.toggle('hidden',originKey!=='amnesico');
      const extraRequired=cls ? cls.extraSkillBase+attributes.int : 0;
      const extras=checkedExtras();
      $('#class-skill-counter').textContent=cls?`${extras.length}/${extraRequired} selecionadas`:'Selecione a classe';
      const originFixed=origin?.trained||[];
      const classBase=classKey==='combatente'?[form.elements.class_choice_a.value,form.elements.class_choice_b.value].filter(Boolean):(cls?.trainedFixed||[]);
      const originAny=originKey==='amnesico'?[form.elements.origin_skill_a?.value,form.elements.origin_skill_b?.value].filter(Boolean):[];
      const trainedKeys=rules.buildTrainedSkillSet(classKey,originKey,{choiceA:form.elements.class_choice_a?.value,choiceB:form.elements.class_choice_b?.value},extras).concat(originAny);
      if(applyTraining){for(const key of new Set(trainedKeys)){const field=form.elements[`skill_${key}_bonus`];if(field && Number(field.value||0)<5)field.value='5';}}
      if(origin){$('#origin-power-note').innerHTML=`<strong>${escapeHtml(origin.power)}</strong><span>${escapeHtml(window.RMM_CONTENT.originPowerSummaries[origin.key]||'Consulte os detalhes da habilidade no livro.')} Perícias: ${(originFixed.length?originFixed:originAny).map(k=>escapeHtml(rules.skillMap[k]?.label||k)).join(', ')||'escolha duas perícias'}. Treinamento de origem aplicado à ficha.</span>`;}
      else $('#origin-power-note').textContent='Escolha uma origem para aplicar as perícias e o poder correspondente.';
      const derived=rules.derive(classKey,nex,attributes,originKey);
      if(derived){
        const changedClass=!character && classKey && classKey!==lastAppliedClass;
        form.elements.max_hp.value=derived.maxHP; form.elements.max_pe.value=derived.maxPE; form.elements.max_sanity.value=derived.maxSAN;
        form.elements.hp.value=changedClass?derived.maxHP:Math.min(Number(form.elements.hp.value)||derived.maxHP,derived.maxHP);
        form.elements.pe.value=changedClass?derived.maxPE:Math.min(Number(form.elements.pe.value)||derived.maxPE,derived.maxPE);
        form.elements.sanity.value=changedClass?derived.maxSAN:Math.min(Number(form.elements.sanity.value)||derived.maxSAN,derived.maxSAN);
        lastAppliedClass=classKey;
        form.elements.pe_round.value=derived.pePerTurn;
        $('#rules-derived-preview').innerHTML=`<b>PV ${derived.maxHP}</b><b>PE ${derived.maxPE}</b><b>SAN ${derived.maxSAN}</b><b>Limite PE/turno ${derived.pePerTurn}</b><b>${derived.circles} círculo(s) de rituais</b><b>${derived.level} avanços de NEX</b>${derived.originBonuses.hp?`<b>Origem: +${derived.originBonuses.hp} PV</b>`:''}${derived.originBonuses.pe?`<b>Origem: +${derived.originBonuses.pe} PE</b>`:''}${derived.originBonuses.san?`<b>Origem: +${derived.originBonuses.san} SAN</b>`:''}${derived.originBonuses.defense?`<b>Origem: +${derived.originBonuses.defense} Defesa</b>`:''}${derived.originBonuses.mentalResistance?`<b>Resistência mental ${derived.originBonuses.mentalResistance}</b>`:''}`;
        const unlocked=derived.progression.milestones.map(m=>`${m.nex}% ${m.label}`).join(' · ');
        $('#rules-derived-preview').title=unlocked;
      }else $('#rules-derived-preview').textContent='Selecione uma classe para calcular PV, PE e SAN automaticamente.';
      const allocation=Object.values(attributes).reduce((sum,v)=>sum+v,0);
      const attributeProgress=rules.attributeProgress(classKey,nex);
      const allocationValid=rules.attributesValid(attributes,nex);
      $('#attribute-allocation-note').textContent=`Atributos: ${allocation}/${attributeProgress.points} pontos · máximo atual ${attributeProgress.maxAttribute}. ${nex<=5?'Distribua 4 pontos além do valor inicial 1; é permitido reduzir apenas um atributo a 0.':'A cada marco de NEX 20%, 50%, 80% e 95%, distribua +1 ponto.'} ${allocationValid?'Distribuição válida.':'Ajuste a distribuição conforme os marcos de NEX.'}`;
      $('#class-skill-options').querySelectorAll('input[name="extra_skills"]').forEach(el=>{
        const skill=rules.skillMap[el.value];
        const locked=originFixed.includes(el.value)||originAny.includes(el.value)||(classKey==='ocultista'&&(el.value==='ocultismo'||el.value==='vontade'))||(classKey==='combatente'&&[form.elements.class_choice_a.value,form.elements.class_choice_b.value].includes(el.value));
        el.disabled=locked;
        if(locked)el.checked=false;
        el.closest('label')?.classList.toggle('locked',locked);
        const meta=el.closest('label')?.querySelector('small');if(meta)meta.textContent=locked?'AUTOMÁTICA':skill.attribute.toUpperCase();
      });
      renderUnlocked();
    };
    classSelect.addEventListener('change',()=>{updateRulePanel();});
    originSelect.addEventListener('change',()=>{updateRulePanel();});
    trailSelect.addEventListener('change',()=>{form.elements.class_name.value=classSelect.selectedOptions[0]?.textContent||form.elements.class_name.value;renderUnlocked();});
    form.elements.nex.addEventListener('input',()=>updateRulePanel({syncPaper:false,applyTraining:false}));
    ['for','agi','int','pre','vit'].forEach(key=>form.elements[`attr_${key}`].addEventListener('input',()=>updateRulePanel({syncPaper:false,applyTraining:false})));
    ['class_choice_a','class_choice_b','origin_skill_a','origin_skill_b','perito_skill_1','perito_skill_2'].forEach(name=>form.elements[name]?.addEventListener('change',()=>updateRulePanel({syncPaper:false})));
    $$('input[name="extra_skills"]',form).forEach(el=>el.addEventListener('change',()=>{
      const cls=rules.classes[classSelect.value], limit=cls?cls.extraSkillBase+(Number(form.elements.attr_int.value)||0):28;
      if(checkedExtras().length>limit){el.checked=false;toast(`Esta classe permite ${limit} perícia(s) adicional(is) nesta ficha.`,'error');}
      updateRulePanel({syncPaper:false});
    }));
    form.elements.class_name.addEventListener('input',()=>{const key=rules.getClassKey(form.elements.class_name.value);if(key)classSelect.value=key;updateRulePanel({syncPaper:false,applyTraining:false});});
    form.elements.origin.addEventListener('input',()=>{const key=rules.getOriginKey(form.elements.origin.value);if(key)originSelect.value=key;updateRulePanel({syncPaper:false,applyTraining:false});});
    $$('input[name^="item_"]',form).forEach(input=>{input.addEventListener('input',refreshInventorySummary);if(input.name.endsWith('_name'))input.addEventListener('change',()=>autoFillCatalogItem(input));});
    ['attr_for','patent'].forEach(name=>form.elements[name]?.addEventListener('input',refreshInventorySummary));
    refreshInventorySummary();
    updateRulePanel({syncPaper:false,applyTraining:!character});
  }

  function rollSkillTest(skillKey) {
    const form = $('#character-form');
    const feedback = $('#skill-roll-feedback');
    const skill = originalSheetSkills.find(([key]) => key === skillKey);
    if (!form || !feedback || !skill) return;
    const [, label, attribute, trainedOnly] = skill;
    const readNumber = name => {
      const raw = String(form.elements[name]?.value ?? '').trim().replace(',', '.');
      const value = Number(raw);
      return Number.isFinite(value) ? value : 0;
    };
    const attributeValue = Math.min(5, Math.max(0, Math.floor(readNumber(`attr_${attribute}`))));
    const baseSkillBonus = readNumber(`skill_${skillKey}_bonus`);
    const upgradeCount = (form.querySelector(`input[name="training_upgrade_35"][value="${skillKey}"]:checked`) ? 1 : 0) + (form.querySelector(`input[name="training_upgrade_70"][value="${skillKey}"]:checked`) ? 1 : 0);
    let skillBonus = Math.min(15,Math.max(baseSkillBonus,5*(baseSkillBonus>=5?1:0)+5*upgradeCount));
    const trainingModifier = readNumber(`skill_${skillKey}_training`);
    const otherModifier = readNumber(`skill_${skillKey}_other`);
    if (![0,5,10,15].includes(baseSkillBonus)) {
      feedback.hidden=false; feedback.className='skill-roll-feedback warning';
      feedback.innerHTML=`<strong>Bônus de perícia inválido.</strong><span>Use 0, +5, +10 ou +15 para o grau de treinamento.</span>`; return;
    }
    if (![trainingModifier,otherModifier].every(Number.isInteger)) {
      feedback.hidden=false; feedback.className='skill-roll-feedback warning';
      feedback.innerHTML='<strong>Modificador inválido.</strong><span>Treino e Outros devem ser números inteiros.</span>'; return;
    }
    let peSpent=0, eclecticUsed=false, eclecticCost=0, peritoUsed=null, originBonus=0, originPowerUsed='', originPowerCost=0;
    const currentPE=Math.max(0,readNumber('pe'));
    const classKey=form.elements.rules_class?.value||window.RMM_RULES.getClassKey(form.elements.class_name?.value);
    const originKey=form.elements.rules_origin?.value||window.RMM_RULES.getOriginKey(form.elements.origin?.value);
    const nex=Math.max(5,Number(form.elements.nex?.value)||5);
    if(originKey==='academico' && attribute==='int' && currentPE>=2 && window.confirm(`Usar Saber é Poder? Gasta 2 PE para receber +5 neste teste de ${label}.`)){originBonus+=5;peSpent+=2;originPowerUsed='Saber é Poder';originPowerCost=2;}
    if(originKey==='atleta' && ['for','agi'].includes(attribute) && !['luta','pontaria'].includes(skillKey) && currentPE-peSpent>=2 && window.confirm(`Usar 110%? Gasta 2 PE para receber +5 neste teste de ${label}.`)){originBonus+=5;peSpent+=2;originPowerUsed='110%';originPowerCost=2;}
    if(skillBonus<5 && classKey==='especialista' && currentPE-peSpent>=2){
      let grade=5,cost=2;
      if(nex>=75 && currentPE-peSpent>=6 && window.confirm(`Usar Engenhosidade (Expert) com Eclético em ${label}? Gasta 6 PE e trata a perícia como Expert (+15) neste teste.`)){grade=15;cost=6;}
      else if(nex>=40 && currentPE-peSpent>=4 && window.confirm(`Usar Engenhosidade (Veterano) com Eclético em ${label}? Gasta 4 PE e trata a perícia como Veterano (+10) neste teste.`)){grade=10;cost=4;}
      else if(window.confirm(`Usar Eclético em ${label}? Gasta 2 PE e trata a perícia como Treinada (+5) neste teste.`)){grade=5;cost=2;}
      if(grade>=5 && cost<=currentPE-peSpent){skillBonus=grade;peSpent+=cost;eclecticUsed=true;eclecticCost=cost;}
    }
    const peritoSkills=[form.elements.perito_skill_1?.value,form.elements.perito_skill_2?.value].filter(Boolean);
    const peritoProfile=window.RMM_RULES.peritoProfile(nex);
    if(classKey==='especialista' && skillBonus>=5 && peritoSkills.includes(skillKey) && currentPE-peSpent>=peritoProfile.cost && window.confirm(`Usar Perito em ${label}? Gasta ${peritoProfile.cost} PE e acrescenta ${peritoProfile.label} ao resultado.`)){
      peSpent+=peritoProfile.cost;peritoUsed=peritoProfile;
    }
    if (trainedOnly && skillBonus < 5) {
      feedback.hidden=false; feedback.className='skill-roll-feedback warning';
      feedback.innerHTML=`<strong>${escapeHtml(label)} exige treinamento.</strong><span>Esta perícia só pode ser usada por personagem treinado ou pelo benefício de Eclético.</span>`; return;
    }
    // Os campos Treino e Outros são bônus/penalidades numéricos somados ao maior dado.
    const flatOther = otherModifier;
    const inventoryState=window.RMM_RULES.evaluateInventory({force:attribute==='for'?attributeValue:(Number(form.elements.attr_for?.value)||0),items:inventoryFieldsNow(),patent:form.elements.patent?.value||'Recruta'});
    const loadPenalty=skill[4]&&inventoryState.overloaded?-5:0;
    const totalBonus = skillBonus + trainingModifier + flatOther + originBonus + loadPenalty;
    const result = window.RMM_RULES.rollTest({attribute:attributeValue,flatBonus:totalBonus});
    let extraDie=null;
    if(peritoUsed){extraDie=1+Math.floor(Math.random()*peritoUsed.die);result.total+=extraDie;}
    if(peSpent){form.elements.pe.value=Math.max(0,currentPE-peSpent);}
    const signed = value => value > 0 ? `+${value}` : String(value);
    const diceText = result.dice.map(die=>`<span class="skill-die${die===result.selected?' kept':''}">${die}</span>`).join('');
    const trainingGrade = ({5:'Treinado',10:'Veterano',15:'Expert'})[skillBonus] || 'Destreinado';
    const ruleText = attributeValue===0 ? 'atributo 0 · menor resultado' : result.keep==='low' ? 'penalidade · menor resultado' : 'maior resultado';
    const detail=[`${result.count}d20`,ruleText,`Bônus ${signed(skillBonus)} (${trainingGrade})`,trainingModifier?`Treino ${signed(trainingModifier)}`:'',flatOther?`Outros ${signed(flatOther)}`:'',eclecticUsed?`Eclético ${skillBonus===15?'Expert':skillBonus===10?'Veterano':'Treinado'} · −${eclecticCost} PE`:'',originPowerUsed?`${originPowerUsed} · +${originBonus} · −${originPowerCost} PE`:'',peritoUsed?`Perito ${peritoUsed.label} = ${extraDie} · −${peritoUsed.cost} PE`:''].filter(Boolean).join(' · ');
    feedback.hidden=false; feedback.className='skill-roll-feedback';
    feedback.innerHTML=`<div class="skill-roll-main"><div><small>ROLAGEM AUTOMÁTICA · ${escapeHtml(label.toUpperCase())}</small><div class="skill-dice-list">${diceText}${extraDie!==null?`<span class="skill-die extra">${extraDie} · ${peritoUsed.label}</span>`:''}</div><span class="skill-roll-equation">${result.selected} ${signed(totalBonus)}${extraDie!==null?` + ${extraDie}`:''} =</span></div><strong class="skill-roll-total">${result.total}</strong></div><div class="skill-roll-detail">${escapeHtml(detail)}</div>`;
    const campaignId=form.elements.campaign_id?.value||null;
    if(campaignId&&state.user){
      const formula=`${label}: ${result.count}d20${result.keep==='low'?'kl1':'kh1'}${totalBonus>=0?'+':''}${totalBonus}${extraDie!==null?`+${peritoUsed.label}(${extraDie})`:''}`;
      addEvent(campaignId,'roll',{type:'skill',skill:label,attribute,attributeValue,dice:result.dice,kept:result.selected,bonus:totalBonus,extraDie,peSpent,originPowerUsed,eclecticUsed,eclecticCost,result:result.total,formula,character_id:state.editingCharacter?.id||null,character_name:form.elements.name?.value||''}).catch(error=>toast(`Rolagem feita, mas não sincronizada: ${error.message}`,'error'));
    }
  }

  function rollAttackSpecial() {
    const form=$('#character-form'); const resultBox=$('#attack-special-result');
    if(!form||!resultBox)return;
    const classKey=form.elements.rules_class?.value||window.RMM_RULES.getClassKey(form.elements.class_name?.value);
    if(classKey!=='combatente'){resultBox.textContent='Ataque Especial é uma habilidade de Combatente.';return;}
    const skillKey=form.elements.attack_skill?.value||'luta';
    const skill=window.RMM_RULES.skillMap[skillKey];
    if(!skill || !['luta','pontaria'].includes(skillKey)){resultBox.textContent='Escolha Luta ou Pontaria.';return;}
    const read=name=>{const value=Number(String(form.elements[name]?.value??'').replace(',','.'));return Number.isFinite(value)?value:0;};
    const nex=Math.max(5,Math.min(99,read('nex'))); const profile=window.RMM_RULES.attackSpecialProfile(nex);
    const currentPE=Math.max(0,read('pe'));
    if(currentPE<profile.cost){resultBox.textContent=`PE insuficientes: são necessários ${profile.cost} PE.`;return;}
    const attribute=Math.max(0,Math.min(5,Math.floor(read(`attr_${skill.attribute}`))));
    const baseBonus=read(`skill_${skillKey}_bonus`);
    if(![0,5,10,15].includes(baseBonus)){resultBox.textContent='O bônus da perícia deve ser 0, 5, 10 ou 15.';return;}
    const upgrade=(form.querySelector(`input[name="training_upgrade_35"][value="${skillKey}"]:checked`)?1:0)+(form.querySelector(`input[name="training_upgrade_70"][value="${skillKey}"]:checked`)?1:0);
    const training=Math.min(15,Math.max(baseBonus,baseBonus>=5?5:0)+upgrade*5);
    if(training<5){resultBox.textContent='A perícia de ataque escolhida precisa estar treinada. Confira a escolha de Luta/Pontaria da classe.';return;}
    const misc=read(`skill_${skillKey}_training`)+read(`skill_${skillKey}_other`);
    if(!Number.isInteger(misc)){resultBox.textContent='Os modificadores da perícia devem ser números inteiros.';return;}
    const attackBonus=Math.max(0,Math.min(profile.totalBonus,Number(form.elements.attack_special_attack_bonus?.value)||0));
    const damageBonus=profile.totalBonus-attackBonus;
    const flat=training+read(`skill_${skillKey}_training`)+read(`skill_${skillKey}_other`)+attackBonus;
    const roll=window.RMM_RULES.rollTest({attribute,flatBonus:flat});
    form.elements.pe.value=Math.max(0,currentPE-profile.cost);
    resultBox.innerHTML=`<strong>${escapeHtml(skill.label)} · ${roll.total}</strong><span>${roll.dice.join(' · ')} · ${roll.keep==='low'?'menor':'maior'} resultado ${roll.selected} + ${flat} (inclui +${attackBonus} no ataque) · +${damageBonus} no dano se acertar · ${profile.cost} PE gastos</span>`;
    const campaignId=form.elements.campaign_id?.value||null;
    if(campaignId&&state.user){addEvent(campaignId,'roll',{type:'attack-special',skill:skill.label,attribute,attributeValue:attribute,dice:roll.dice,kept:roll.selected,bonus:flat,attackSpecial:{...profile,attackBonus,damageBonus},result:roll.total,peSpent:profile.cost,character_id:state.editingCharacter?.id||null,character_name:form.elements.name?.value||'',formula:`Ataque Especial ${skill.label}: ${roll.count}d20 ${roll.keep==='low'?'kl1':'kh1'} +${flat}; dano +${damageBonus}`}).catch(error=>toast(`Ataque rolado, mas não sincronizado: ${error.message}`,'error'));}
  }

  async function saveCharacter(event) {
    event.preventDefault();
    const form=event.currentTarget, button=$('button[type="submit"]',form);
    setBusy(button,true,'SALVANDO...');
    const fd=new FormData(form);
    const trainingUpgrades = {35:$$('input[name="training_upgrade_35"]:checked',form).map(el=>el.value),70:$$('input[name="training_upgrade_70"]:checked',form).map(el=>el.value)};
    const val = key => String(fd.get(key) ?? '').trim();
    const num = key => Math.max(0,Number(fd.get(key))||0);
    const splitLines = key => String(fd.get(key)||'').split(/\r?\n/).map(v=>v.trim()).filter(Boolean).slice(0,100);
    const attributes = Object.fromEntries(['for','agi','int','pre','vit'].map(a=>[a,Math.floor(Math.max(0,Math.min(5,num(`attr_${a}`))))]));
    const skillValues = {};
    originalSheetSkills.forEach(([key]) => {
      skillValues[key] = {bonus:val(`skill_${key}_bonus`),training:val(`skill_${key}_training`),other:val(`skill_${key}_other`)};
    });
    const trained = originalSheetSkills.filter(([key]) => Number(skillValues[key].bonus || 0) >= 5).map(([,label])=>label);
    const selectedExtraSkills = $$('input[name="extra_skills"]:checked',form).map(el=>el.value);
    const classPowerValues = Object.fromEntries([...form.querySelectorAll('[name^="class_power_"]')].map(el=>[el.name.replace('class_power_',''),el.value]).filter(([,value])=>value));
    const rulesClassKey = val('rules_class') || window.RMM_RULES.getClassKey(val('class_name'));
    const rulesOriginKey = val('rules_origin') || window.RMM_RULES.getOriginKey(val('origin'));
    const selectedTrailName=val('rules_trail');
    const selectedTrail=(window.RMM_CONTENT.trails[rulesClassKey]||[]).find(item=>item.name===selectedTrailName);
    const currentNex=Math.max(5,Math.min(99,num('nex')));
    const trailPowerValues=Object.fromEntries((selectedTrail?.features||[]).filter(([,level])=>Number(level.replace('%',''))<=currentNex).map(([name,level,summary])=>[level,{name,unlocked:true,summary}]));
    const rulesetData = {
      rules_version:'core-3', class_key:rulesClassKey, origin_key:rulesOriginKey, trail:selectedTrailName,
      class_choices:{choiceA:val('class_choice_a'),choiceB:val('class_choice_b')},
      origin_skill_choices:[val('origin_skill_a'),val('origin_skill_b')].filter(Boolean), perito_skills:[val('perito_skill_1'),val('perito_skill_2')].filter(Boolean),
      extra_skills:selectedExtraSkills, class_powers:classPowerValues, trail_powers:trailPowerValues, training_upgrades:trainingUpgrades,
      versatility_choice:val('versatility_choice')
    };
    const ritualRows = Array.from({length:20},(_,i)=>({name:val(`ritual_${i}_name`),cost:val(`ritual_${i}_cost`),page:val(`ritual_${i}_page`),description:val(`ritual_${i}_description`)})).filter(r=>r.name||r.cost||r.page||r.description);
    const attackRows = Array.from({length:5},(_,i)=>({name:val(`attack_${i}_name`),test:val(`attack_${i}_test`),damage:val(`attack_${i}_damage`),extra:val(`attack_${i}_extra`)})).filter(a=>a.name||a.test||a.damage||a.extra);
    const inventoryRows = Array.from({length:20},(_,i)=>({item:val(`item_${i}_name`),base_category:val(`item_${i}_category`),base_spaces:val(`item_${i}_spaces`),category:val(`item_${i}_category`),spaces:val(`item_${i}_spaces`),quantity:Math.max(1,Math.min(99,Number(val(`item_${i}_quantity`))||1)),modifications:String(val(`item_${i}_mods`)||'').split(',').map(value=>value.trim()).filter(Boolean)})).filter(item=>item.item||item.category||item.spaces);
    const descriptions = {appearance:val('appearance'),personality:val('personality'),history:val('history'),objective:val('objective')};
    const previousSkills = Array.isArray(state.editingCharacter?.skills) ? {} : (state.editingCharacter?.skills || {});
    const payload = {
      owner_id:state.user.id,
      name:val('name'),
      class_name:val('class_name'),
      origin:val('origin'),
      nex:Math.max(5,Math.min(99,num('nex'))),
      hp:num('hp'),max_hp:Math.max(1,num('max_hp')),
      pe:num('pe'),max_pe:Math.max(1,num('max_pe')),
      sanity:num('sanity'),max_sanity:Math.max(1,num('max_sanity')),
      attributes,
      skills:{
        trained, rituals:ritualRows.map(r=>r.name), abilities:Array.isArray(previousSkills.abilities)?previousSkills.abilities:[],
        skill_values:skillValues, rituals_table:ritualRows, attacks:attackRows, ruleset:rulesetData,
        sheet_meta:{player_name:val('player_name'),pe_round:val('pe_round'),displacement:val('displacement'),profession_specialty:val('profession_specialty'),defense:val('defense'),defense_equip:val('defense_equip'),defense_other:val('defense_other'),protection:val('protection'),resistances:val('resistances'),ritual_dt:val('ritual_dt')}
      },
      inventory:{prestige_points:val('prestige_points'),patent:val('patent'),credit_limit:val('credit_limit'),carry_max:val('carry_max'),items:inventoryRows},
      notes:'RMM_SHEET_V1:'+JSON.stringify(descriptions),
      campaign_id:val('campaign_id') || null
    };
    payload.hp=Math.min(payload.hp,payload.max_hp); payload.pe=Math.min(payload.pe,payload.max_pe); payload.sanity=Math.min(payload.sanity,payload.max_sanity);
    const derivedRules=window.RMM_RULES.derive(rulesClassKey,payload.nex,attributes,rulesOriginKey);
    const selectedTrailForValidation=(window.RMM_CONTENT.trails[rulesClassKey]||[]).map(item=>item.name);
    const buildValidation=window.RMM_RULES.validateCharacterBuild({
      classKey:rulesClassKey,originKey:rulesOriginKey,nex:payload.nex,attributes,
      trail:selectedTrailName,validTrails:selectedTrailForValidation,classChoices:rulesetData.class_choices,
      originChoices:rulesetData.origin_skill_choices,extraSkills:selectedExtraSkills,
      classPowers:classPowerValues,skillValues,peritoSkills:rulesetData.perito_skills,
      trainingUpgrades,versatilityChoice:rulesetData.versatility_choice
    });
    if(!buildValidation.valid){toast(buildValidation.errors[0],'error');setBusy(button,false);return;}
    if(!state.editingCharacter && (!rulesClassKey || !rulesOriginKey)){toast('Escolha a classe e a origem antes de criar o investigador.','error');setBusy(button,false);return;}
    if(payload.nex!==99 && payload.nex%5!==0){toast('O NEX deve avançar em etapas de 5%, exceto o marco final de 99%.','error');setBusy(button,false);return;}
    if(rulesClassKey && !window.RMM_RULES.attributesValid(attributes,payload.nex)){
      const progress=window.RMM_RULES.attributeProgress(rulesClassKey,payload.nex);
      toast(`A distribuição de atributos no NEX ${payload.nex}% deve somar ${progress.points} pontos, com máximo ${progress.maxAttribute} por atributo e no máximo um atributo 0.`,'error');setBusy(button,false);return;
    }
    if(derivedRules){
      if(payload.nex>=10 && !val('rules_trail')){toast('Escolha uma trilha para os marcos de NEX 10% ou superior.','error');setBusy(button,false);return;}
      const availablePowerSlots=window.RMM_RULES.getAvailableClassPowers(rulesClassKey,payload.nex);
      const selectedPowerCount=availablePowerSlots.filter(slot=>classPowerValues[slot.nex]).length;
      if(selectedPowerCount!==availablePowerSlots.length){toast('Escolha um poder de classe em cada marco liberado de NEX.','error');setBusy(button,false);return;}
      if(Object.values(classPowerValues).some(power=>!window.RMM_RULES.classes[rulesClassKey].powers.includes(power))){toast('Há um poder de classe incompatível com a classe selecionada.','error');setBusy(button,false);return;}
      if(payload.nex>=50){
        const choice=val('versatility_choice');
        const validClass=choice.startsWith('class:')&&window.RMM_RULES.classes[rulesClassKey].powers.includes(choice.slice(6))&&!Object.values(classPowerValues).includes(choice.slice(6));
        const parts=choice.split(':');
        const validTrail=parts[0]==='trail'&&(window.RMM_CONTENT.trails[rulesClassKey]||[]).some(item=>item.name===parts[1]&&item.name!==val('rules_trail')&&item.features[0][0]===parts[2]);
        if(!validClass&&!validTrail){toast('Escolha a opção de Versatilidade liberada no NEX 50%.','error');setBusy(button,false);return;}
      }
      const originSkills=window.RMM_RULES.origins.find(o=>o.key===rulesOriginKey)?.trained||[];
      const fixedSkills=rulesClassKey==='ocultista'?['ocultismo','vontade']:[];
      const pairSkills=rulesClassKey==='combatente'?[val('class_choice_a'),val('class_choice_b')].filter(Boolean):[];
      const originChoiceKeys=rulesOriginKey==='amnesico'?[val('origin_skill_a'),val('origin_skill_b')].filter(Boolean):[];
      const mandatoryUnique=new Set([...originSkills,...fixedSkills,...pairSkills,...originChoiceKeys]);
      const extraRequired=derivedRules.extraSkillsRequired;
      if(rulesClassKey==='combatente' && (!val('class_choice_a')||!val('class_choice_b'))){toast('Escolha uma perícia no primeiro par e outra no segundo para Combatente.','error');setBusy(button,false);return;}
      if(rulesClassKey && selectedExtraSkills.length!==extraRequired){toast(`Selecione exatamente ${extraRequired} perícia(s) adicional(is) da classe.`,`error`);setBusy(button,false);return;}
      if(selectedExtraSkills.some(k=>mandatoryUnique.has(k))){toast('Não repita nas perícias adicionais uma perícia já concedida pela classe ou origem.','error');setBusy(button,false);return;}
      if(rulesClassKey==='combatente' && pairSkills.some(k=>originSkills.includes(k))){toast('A perícia escolhida para Combatente já é concedida pela origem. Escolha outra no mesmo par.','error');setBusy(button,false);return;}
      if(rulesClassKey==='combatente' && new Set(pairSkills).size!==2){toast('As duas escolhas obrigatórias de Combatente devem ser diferentes.','error');setBusy(button,false);return;}
      if(rulesOriginKey==='amnesico' && (originChoiceKeys.length!==2 || new Set(originChoiceKeys).size!==2 || originChoiceKeys.some(k=>pairSkills.includes(k)))){toast('Amnésico deve escolher duas perícias diferentes, sem repetir as escolhas de classe.','error');setBusy(button,false);return;}
      const peritoSkills=[val('perito_skill_1'),val('perito_skill_2')].filter(Boolean);
      if(rulesClassKey==='especialista' && (peritoSkills.length!==2 || new Set(peritoSkills).size!==2 || peritoSkills.some(k=>['luta','pontaria'].includes(k)))){toast('Especialista deve escolher duas perícias diferentes para Perito, exceto Luta e Pontaria.','error');setBusy(button,false);return;}
      const currentlyTrained=new Set([...originSkills,...fixedSkills,...pairSkills,...selectedExtraSkills]);
      originalSheetSkills.forEach(([key])=>{if(Number(skillValues[key]?.bonus||0)>=5)currentlyTrained.add(key);});
      if(rulesClassKey==='especialista' && peritoSkills.some(k=>!currentlyTrained.has(k))){toast('As duas perícias de Perito precisam estar treinadas.','error');setBusy(button,false);return;}
      const trainingCount=derivedRules.trainingUpgradeChoices;
      if(payload.nex>=35 && (trainingUpgrades[35]||[]).length!==trainingCount){toast(`NEX ${payload.nex}%: selecione ${trainingCount} perícias para se tornar Veterano.`,`error`);setBusy(button,false);return;}
      if(payload.nex>=70 && (trainingUpgrades[70]||[]).length!==trainingCount){toast(`NEX ${payload.nex}%: selecione ${trainingCount} perícias para se tornar Expert.`,`error`);setBusy(button,false);return;}
      if((trainingUpgrades[35]||[]).some(k=>!mandatoryUnique.has(k)&&!selectedExtraSkills.includes(k)&&Number(skillValues[k]?.bonus||0)<5)){toast('Só é possível aprimorar o treinamento de perícias que já são treinadas.','error');setBusy(button,false);return;}
      if((trainingUpgrades[70]||[]).some(k=>!(trainingUpgrades[35]||[]).includes(k))){toast('As perícias Expert devem estar entre as escolhidas para Veterano.','error');setBusy(button,false);return;}
    }
    if(inventoryRows.some(item=>!Number.isFinite(Number(item.spaces))||Number(item.spaces)<0||!Number.isInteger(Number(item.spaces)))){toast('Revise os espaços do inventário: informe números inteiros iguais ou maiores que zero.','error');setBusy(button,false);return;}
    const evaluatedInventory=inventoryRows.map(item=>{
      const base=window.RMM_CONTENT.equipmentCatalog.find(x=>window.RMM_RULES.normalize(x.name)===window.RMM_RULES.normalize(item.item));
      const effective=base?window.RMM_RULES.applyEquipmentModifications({...base,category:item.base_category||base.category,spaces:Number(item.base_spaces)||base.spaces||0},item.modifications):{category:item.base_category,spaces:Number(item.base_spaces)||0,capacityBonus:0,extraSpaces:0,errors:item.modifications?.length?['Modificações precisam de um item compatível do catálogo.']:[]};
      item.category=effective.category||item.base_category;item.spaces=Math.max(0,Number(effective.spaces)||0);item.type=base?.type||'custom';item.capacityBonus=(Number(base?.capacityBonus)||0)+(Number(effective.extraSpaces)||0);item.modification_errors=effective.errors||[];item.effect_data=effective.effects||[];
      return item;
    });
    const inventoryCheck=window.RMM_RULES.evaluateInventory({force:attributes.for,items:evaluatedInventory,patent:payload.inventory.patent||'Recruta'});
    payload.inventory.items=evaluatedInventory;
    if(evaluatedInventory.some(item=>(item.modification_errors||[]).length)){toast('Há modificações incompatíveis no inventário. Corrija-as antes de salvar.','error');setBusy(button,false);return;}
    payload.inventory.capacity_snapshot={used:inventoryCheck.used,capacity:inventoryCheck.capacity,overloaded:inventoryCheck.overloaded,category_usage:inventoryCheck.categoryUsage};
    if(inventoryCheck.exceedsHardLimit){toast(`Inventário excede o dobro da capacidade (${inventoryCheck.used}/${inventoryCheck.hardLimit} espaços).`,'error');setBusy(button,false);return;}
    try {
      let query = state.supabase.from('rmm_characters');
      if(state.editingCharacter?.id) query=query.update(payload).eq('id',state.editingCharacter.id).eq('owner_id',state.user.id); else query=query.insert(payload);
      const {error}=await query; if(error) throw error;
      closeModal(); await refreshData(); renderView(); toast('Ficha original salva e sincronizada!');
    } catch(error) { toast(`Erro ao salvar ficha: ${error.message}`,'error'); }
    finally { setBusy(button,false); }
  }

  async function toggleArchive(campaignId, currentStatus) {
    const next = currentStatus === 'archived' ? 'active' : 'archived';
    const {error}=await state.supabase.from('rmm_campaigns').update({status:next}).eq('id',campaignId).eq('created_by',state.user.id);
    if(error) {toast(error.message,'error');return;}
    await refreshData(); const campaign=state.campaigns.find(c=>c.id===campaignId); if(campaign){state.activeCampaign=campaign;renderCampaignDetail(campaign);} toast(next==='archived'?'Campanha arquivada.':'Campanha reativada.');
  }

  async function uploadAsset(campaign,file) {
    if(file.size > 40*1024*1024) {toast('O arquivo excede o limite de 40 MB.','error');return;}
    const path = `${campaign.id}/${uid()}_${file.name.replace(/[^\w.\-]+/g,'_')}`;
    toast('Enviando arquivo para a nuvem...');
    const {error} = await state.supabase.storage.from('rmm-campaign-assets').upload(path,file,{cacheControl:'3600',upsert:false,contentType:file.type||'application/octet-stream'});
    if(error){toast(`Falha no envio: ${error.message}`,'error');return;}
    try { await addEvent(campaign.id,'asset',{name:file.name,path,mime:file.type,size:file.size}); toast('Arquivo compartilhado com a campanha!'); }
    catch(err){toast(`Arquivo enviado, mas o registro falhou: ${err.message}`,'error');}
  }
  async function downloadAsset(path) {
    const {data,error}=await state.supabase.storage.from('rmm-campaign-assets').createSignedUrl(path,3600);
    if(error){toast(error.message,'error');return;}
    window.open(data.signedUrl,'_blank','noopener,noreferrer');
  }

  async function rollDice(campaign) {
    openModal(`<div class="section-eyebrow">DADOS DA INVESTIGAÇÃO</div><h2>Rolagem de dados</h2><p class="modal-subtitle">Faça uma rolagem e compartilhe o resultado com toda a mesa.</p><form id="roll-form" class="modal-form"><div class="modal-grid"><label class="field">Quantidade de dados<input type="number" name="count" min="1" max="20" value="1" required></label><label class="field">Faces do dado<select name="faces"><option value="4">d4</option><option value="6">d6</option><option value="8">d8</option><option value="10">d10</option><option value="12">d12</option><option value="20" selected>d20</option><option value="100">d100</option></select></label></div><label class="field">Bônus / penalidade<input type="number" name="bonus" min="-100" max="100" value="0"></label><div id="roll-preview" class="roll-result">—</div><div class="modal-actions"><button type="button" class="btn btn-quiet" data-action="close-modal">FECHAR</button><button class="btn btn-primary" type="submit">ROLAR E COMPARTILHAR</button></div></form>`);
    $('#roll-form').addEventListener('submit',async e=>{e.preventDefault();const fd=new FormData(e.currentTarget);const count=Math.max(1,Math.min(20,Number(fd.get('count'))||1));const faces=Number(fd.get('faces'));const bonus=Number(fd.get('bonus'))||0;const dice=Array.from({length:count},()=>1+Math.floor(Math.random()*faces));const total=dice.reduce((a,b)=>a+b,0)+bonus;const result={dice,bonus,total,formula:`${count}d${faces}${bonus>=0?'+':''}${bonus}`};$('#roll-preview').textContent=`[${dice.join(', ')}] ${bonus?`${bonus>=0?'+':''}${bonus} = `:'= '}${total}`;const btn=$('button[type="submit"]',e.currentTarget);setBusy(btn,true,'PUBLICANDO...');try{await addEvent(campaign.id,'roll',{...result,result:total});closeModal();toast(`Resultado compartilhado: ${total}`);}catch(err){toast(err.message,'error');}finally{setBusy(btn,false);}});
  }

  async function startCombat(campaign) {
    const names = state.characters.filter(c=>c.campaign_id===campaign.id).map(c=>c.name);
    openModal(`<div class="section-eyebrow">ENCONTRO</div><h2>Iniciar combate</h2><p class="modal-subtitle">Informe jogadores e ameaças, um por linha. Personagens com ficha vinculada usam a perícia Iniciativa automaticamente.</p><label class="field">Participantes (um nome por linha)<textarea id="combat-participants" placeholder="${escapeHtml(names.join('\n') || 'Investigador\nCriatura')}" rows="5">${escapeHtml(names.join('\n'))}</textarea></label><div class="modal-actions"><button class="btn btn-quiet" type="button" data-action="close-modal">CANCELAR</button><button class="btn btn-primary" id="combat-roll-btn" type="button">ROLAR INICIATIVA</button></div>`);
    $('#combat-roll-btn').addEventListener('click',async()=>{
      const participants=$('#combat-participants').value.split('\n').map(s=>s.trim()).filter(Boolean).slice(0,30);
      if(!participants.length){toast('Informe ao menos um participante.','error');return;}
      const order=participants.map(name=>{
        const character=state.characters.find(c=>c.name.toLocaleLowerCase('pt-BR')===name.toLocaleLowerCase('pt-BR')&&c.campaign_id===campaign.id);
        if(!character){const initiative=1+Math.floor(Math.random()*20);return {name,initiative,dice:[initiative],detail:'NPC sem ficha: 1d20',hp:null,maxHP:null,conditions:[],kind:'threat'};}
        const skillData=Array.isArray(character.skills)?{}:(character.skills||{});
        const sv=skillData.skill_values?.iniciativa||{};
        const upgrades=skillData.ruleset?.training_upgrades||{};
        const trainedLegacy=(skillData.trained||[]).includes('Iniciativa');
        const baseBonus=(sv.bonus==null||sv.bonus==='')?(trainedLegacy?5:0):(Number(sv.bonus)||0);
        const upgradeCount=((upgrades[35]||[]).includes('iniciativa')?1:0)+((upgrades[70]||[]).includes('iniciativa')?1:0);
        const skillBonus=Math.min(15,Math.max(baseBonus,(baseBonus>=5?5:0)+upgradeCount*5));
        const training=Number(sv.training)||0, other=Number(sv.other)||0;
        const flat=skillBonus+training+other;
        const attribute=Number(character.attributes?.agi)||0;
        const roll=window.RMM_RULES.rollTest({attribute,flatBonus:flat});
        return {name,character_id:character.id,initiative:roll.total,dice:roll.dice,detail:`${roll.count}d20 ${roll.keep==='low'?'menor':'maior'} + ${flat}`,hp:Number(character.hp)||0,maxHP:Number(character.max_hp)||0,conditions:[],kind:'character'};
      }).sort((a,b)=>b.initiative-a.initiative);
      const payload={status:'active',round:1,currentIndex:0,participants:order,startedAt:new Date().toISOString(),text:`Combate iniciado · Rodada 1 · vez de ${order[0].name}`};
      const btn=$('#combat-roll-btn');setBusy(btn,true,'PUBLICANDO...');
      try{await addEvent(campaign.id,'combat_state',payload);closeModal();state.activeCampaign=campaign;await renderCampaignDetail(campaign);toast('Combate iniciado e sincronizado com a mesa.');}
      catch(error){toast(error.message,'error');}finally{setBusy(btn,false);}
    });
  }

  function getLatestCombatState() {
    const event=state.events.find(item=>item.event_type==='combat_state');
    return event?.payload||null;
  }

  async function advanceCombatTurn() {
    const current=getLatestCombatState();
    if(!current || current.status!=='active'){toast('Não há combate ativo.','error');return;}
    const participants=current.participants||[]; if(!participants.length)return;
    const next=(Number(current.currentIndex)||0)+1;
    const wrapped=next>=participants.length;
    const updated={...current,currentIndex:wrapped?0:next,round:(Number(current.round)||1)+(wrapped?1:0),text:`Rodada ${(Number(current.round)||1)+(wrapped?1:0)} · vez de ${participants[wrapped?0:next].name}`};
    try{await addEvent(state.activeCampaign.id,'combat_state',updated);await renderCampaignDetail(state.activeCampaign);}catch(error){toast(error.message,'error');}
  }

  function openCombatAdjustment() {
    const current=getLatestCombatState(); if(!current || current.status!=='active'){toast('Não há combate ativo.','error');return;}
    openModal(`<div class="section-eyebrow">CONTROLE DO ENCONTRO</div><h2>Atualizar participante</h2><form id="combat-adjust-form" class="modal-form"><label class="field">Participante<select name="participant">${(current.participants||[]).map((p,i)=>`<option value="${i}">${escapeHtml(p.name)}</option>`).join('')}</select></label><div class="modal-grid"><label class="field">Ação<select name="mode"><option value="damage">Aplicar dano</option><option value="heal">Recuperar PV</option></select></label><label class="field">Quantidade<input name="amount" type="number" min="0" max="9999" value="1"></label></div><label class="field">Condição (opcional)<input name="condition" maxlength="50" placeholder="Ex.: Abalado"></label><div class="modal-actions"><button type="button" class="btn btn-quiet" data-action="close-modal">CANCELAR</button><button type="submit" class="btn btn-primary">ATUALIZAR COMBATE</button></div></form>`);
    $('#combat-adjust-form').addEventListener('submit',async event=>{
      event.preventDefault();const fd=new FormData(event.currentTarget);const participants=(current.participants||[]).map(p=>({...p,conditions:[...(p.conditions||[])]}));const index=Number(fd.get('participant'));const p=participants[index];if(!p)return;
      const amount=Math.max(0,Number(fd.get('amount'))||0);const mode=fd.get('mode');if(p.hp!=null){p.hp=mode==='damage'?Math.max(0,p.hp-amount):Math.min(p.maxHP??99999,p.hp+amount);}
      const condition=String(fd.get('condition')||'').trim();if(condition&&!p.conditions.includes(condition))p.conditions.push(condition);
      const updated={...current,participants,text:`${p.name} atualizado${amount?`: ${mode==='damage'?'−':'+'}${amount} PV`:''}${condition?` · ${condition}`:''}`};const btn=$('button[type="submit"]',event.currentTarget);setBusy(btn,true,'ATUALIZANDO...');
      try{await addEvent(state.activeCampaign.id,'combat_state',updated);closeModal();await renderCampaignDetail(state.activeCampaign);toast('Combate atualizado.');}catch(error){toast(error.message,'error');}finally{setBusy(btn,false);}
    });
  }

  async function finishCombat() {
    const current=getLatestCombatState();if(!current || current.status!=='active')return;
    try{await addEvent(state.activeCampaign.id,'combat_state',{...current,status:'finished',text:`Combate encerrado na rodada ${current.round||1}.`});await renderCampaignDetail(state.activeCampaign);toast('Combate encerrado.');}catch(error){toast(error.message,'error');}
  }

  function openCampaignNoteModal(campaignId) {
    const campaign=state.campaigns.find(item=>item.id===campaignId);
    if(!campaign)return;
    const isMaster=isCurrentUserCampaignMaster(campaign);
    openModal(`<div class="section-eyebrow">CADERNO DA INVESTIGAÇÃO</div><h2>Nova anotação</h2><p class="modal-subtitle">Escolha quem pode consultar esta informação.</p><form id="v2-note-form" class="modal-form"><label class="field">Título<input name="title" maxlength="160" required placeholder="Ex.: Símbolo encontrado no porão"></label><label class="field">Anotação<textarea name="body" maxlength="30000" rows="6" required placeholder="Registre a pista, hipótese ou informação..."></textarea></label><label class="field">Visibilidade<select name="visibility"><option value="campaign">Toda a campanha</option>${isMaster?'<option value="master">Somente Mestres</option>':''}<option value="private">Somente eu</option></select></label><div class="modal-actions"><button type="button" class="btn btn-quiet" data-action="close-modal">CANCELAR</button><button type="submit" class="btn btn-primary">SALVAR ANOTAÇÃO</button></div></form>`);
    $('#v2-note-form').addEventListener('submit',async event=>{
      event.preventDefault();const fd=new FormData(event.currentTarget);const payload={campaign_id:campaignId,author_id:state.user.id,title:String(fd.get('title')||'').trim(),body:String(fd.get('body')||'').trim(),visibility:String(fd.get('visibility')||'campaign')};
      if(!payload.title||!payload.body)return;
      const btn=$('button[type="submit"]',event.currentTarget);setBusy(btn,true,'SALVANDO...');
      try{const {error}=await state.supabase.from('rmm_campaign_notes').insert(payload);if(error)throw error;closeModal();await renderCampaignDetail(campaign);toast('Anotação salva com a visibilidade escolhida.');}
      catch(error){toast(`Não foi possível salvar a anotação: ${error.message}`,'error');}finally{setBusy(btn,false);}
    });
  }

  async function deleteCampaignNote(noteId) {
    const {error}=await state.supabase.from('rmm_campaign_notes').delete().eq('id',noteId);
    if(error)throw error;
    toast('Anotação excluída.');
    if(state.activeCampaign)await renderCampaignDetail(state.activeCampaign);
  }

  function calculateInitiativeForCharacter(character) {
    const skills=Array.isArray(character.skills)?{trained:character.skills}:((character.skills&&typeof character.skills==='object')?character.skills:{});
    const initiative=skills.skill_values?.iniciativa||{};
    const trained=(skills.trained||[]).some(value=>window.RMM_RULES.normalize(value)==='iniciativa');
    const upgrade=skills.ruleset?.training_upgrades||{};
    const expert=(upgrade[70]||[]).some(value=>window.RMM_RULES.normalize(value)==='iniciativa');
    const veteran=(upgrade[35]||[]).some(value=>window.RMM_RULES.normalize(value)==='iniciativa');
    const base=initiative.bonus==null||initiative.bonus===''?(trained?5:0):Number(initiative.bonus)||0;
    const mastery=expert?15:veteran?10:0;
    const flat=Math.max(base,mastery)+(Number(initiative.training)||0)+(Number(initiative.other)||0);
    const result=window.RMM_RULES.rollTest({attribute:Number(character.attributes?.agi)||0,flatBonus:flat});
    return {initiative:result.total,dice:result.dice,detail:`${result.count}d20 ${result.keep==='low'?'menor':'maior'} + ${flat}`};
  }

  async function openStructuredEncounterModal(campaignId) {
    const campaign=state.campaigns.find(item=>item.id===campaignId);
    if(!campaign){toast('Campanha não encontrada.','error');return;}
    const {data:membership,error:membershipError}=await state.supabase.from('rmm_campaign_members').select('member_role').eq('campaign_id',campaignId).eq('user_id',state.user.id).maybeSingle();
    if(membershipError)throw membershipError;
    const isMaster=campaign.created_by===state.user.id||membership?.member_role==='master';
    if(!isMaster){toast('Somente o Mestre desta campanha pode iniciar encontros.','error');return;}
    const characters=state.characters.filter(item=>item.campaign_id===campaignId);
    const {data:threats,error}=await state.supabase.from('rmm_campaign_threats').select('*').eq('campaign_id',campaignId).order('name');
    if(error)throw error;
    const catalogThreats=threats||[];
    openModal(`<div class="section-eyebrow">ENCONTRO E COMBATE · V2.1</div><h2>Preparar encontro</h2><p class="modal-subtitle">Selecione personagens e ameaças registradas no painel do Mestre. Também é possível acrescentar participantes personalizados.</p><form id="v2-encounter-form" class="modal-form"><label class="field">Nome do encontro<input name="title" maxlength="120" required value="Novo encontro"></label><div class="field"><span>Personagens participantes</span><div class="v2-check-list">${characters.length?characters.map(c=>`<label><input type="checkbox" name="character_ids" value="${c.id}" checked><span>${escapeHtml(c.name)} · ${escapeHtml(c.class_name||'Sem classe')}</span></label>`).join(''):'<small>Nenhuma ficha vinculada.</small>'}</div></div><div class="field"><span>Ameaças cadastradas no painel do Mestre</span><div class="v2-check-list">${catalogThreats.length?catalogThreats.map(item=>`<label><input type="checkbox" name="threat_ids" value="${item.id}"><span>${escapeHtml(item.name)} · ${escapeHtml(item.threat_type||'Ameaça')} · VD ${item.vd??'—'} · ${item.max_hp??'—'} PV</span></label>`).join(''):'<small>Nenhuma ameaça cadastrada. Use o Painel do Mestre para criar ameaças reutilizáveis.</small>'}</div></div><label class="field">Ameaças e NPCs personalizados (um por linha: Nome; PV; Defesa)<textarea name="custom_combatants" rows="4" placeholder="Criatura desconhecida; 30; 15&#10;Cultista; 12; 13"></textarea><small>PV e Defesa são opcionais. A iniciativa de participantes personalizados será 1d20.</small></label><div class="modal-actions"><button type="button" class="btn btn-quiet" data-action="close-modal">CANCELAR</button><button type="submit" class="btn btn-primary">INICIAR ENCONTRO</button></div></form>`);
    $('#v2-encounter-form').addEventListener('submit',event=>createStructuredEncounter(event,campaign,characters,catalogThreats));
  }

  async function createStructuredEncounter(event,campaign,characters,threats=[]) {
    event.preventDefault();
    const {data:membership,error:membershipError}=await state.supabase.from('rmm_campaign_members').select('member_role').eq('campaign_id',campaign.id).eq('user_id',state.user.id).maybeSingle();
    if(membershipError)throw membershipError;
    if(campaign.created_by!==state.user.id&&membership?.member_role!=='master')throw new Error('Somente o Mestre desta campanha pode iniciar encontros.');
    const form=event.currentTarget;const fd=new FormData(form);const title=String(fd.get('title')||'Novo encontro').trim();
    const selectedIds=fd.getAll('character_ids');
    const selected=characters.filter(character=>selectedIds.includes(character.id));
    const selectedThreatIds=fd.getAll('threat_ids');
    const selectedThreats=threats.filter(threat=>selectedThreatIds.includes(threat.id));
    const custom=String(fd.get('custom_combatants')||'').split('\n').map(line=>line.trim()).filter(Boolean).map(line=>line.split(';').map(value=>value.trim()));
    const participants=[];
    selected.forEach(character=>{
      const roll=calculateInitiativeForCharacter(character);
      participants.push({actor_kind:'character',character_id:character.id,display_name:character.name,initiative:roll.initiative,current_hp:Number(character.hp)||0,max_hp:Number(character.max_hp)||null,defense:Number(character.skills?.sheet_meta?.defense)||null,conditions:[],statistics:{class_name:character.class_name,origin:character.origin,nex:character.nex,attributes:character.attributes,initiative_dice:roll.dice,initiative_detail:roll.detail}});
    });
    selectedThreats.forEach(threat=>{
      const attributes=threat.attributes||{};const skills=threat.skills||{};const init=skills.iniciativa??skills.initiative??0;
      const initiativeBonus=typeof init==='object'?(Number(init.bonus)||0)+(Number(init.training)||0)+(Number(init.other)||0):Number(init)||0;
      const roll=window.RMM_RULES.rollTest({attribute:Math.max(0,Math.min(5,Number(attributes.agi)||1)),flatBonus:initiativeBonus});
      participants.push({actor_kind:'threat',character_id:null,display_name:threat.name,initiative:roll.total,current_hp:threat.max_hp==null?null:Number(threat.max_hp),max_hp:threat.max_hp==null?null:Number(threat.max_hp),defense:threat.defense==null?null:Number(threat.defense),conditions:[],statistics:{source:'campaign_threat_library',threat_id:threat.id,threat_type:threat.threat_type,vd:threat.vd,element:threat.element,movement:threat.movement,attributes,skills,resistances:threat.resistances||{},immunities:threat.immunities||[],vulnerabilities:threat.vulnerabilities||[],attacks:threat.attacks||[],abilities:threat.abilities||[],initiative_dice:roll.dice,initiative_detail:`${roll.count}d20 ${roll.keep==='low'?'menor':'maior'} + ${initiativeBonus}`}});
    });
    custom.forEach(parts=>{
      const name=parts[0];if(!name)return;
      const roll=window.RMM_RULES.rollTest({attribute:1,flatBonus:0});
      const hp=parts[1]===''||parts[1]==null?null:Number(parts[1]);
      const defense=parts[2]===''||parts[2]==null?null:Number(parts[2]);
      participants.push({actor_kind:'custom',character_id:null,display_name:name,initiative:roll.total,current_hp:Number.isFinite(hp)?Math.max(0,hp):null,max_hp:Number.isFinite(hp)&&hp>0?hp:null,defense:Number.isFinite(defense)?defense:null,conditions:[],statistics:{initiative_dice:roll.dice,initiative_detail:'1d20',source:'custom'}});
    });
    if(!participants.length){toast('Selecione ao menos um personagem/ameaça ou adicione um participante personalizado.','error');return;}
    participants.sort((a,b)=>b.initiative-a.initiative);
    const btn=$('button[type="submit"]',form);setBusy(btn,true,'INICIANDO...');
    let encounterId=null;
    try{
      const {data:existingActive,error:activeCheckError}=await state.supabase.from('rmm_encounters').select('id').eq('campaign_id',campaign.id).eq('status','active').limit(1);
      if(activeCheckError)throw activeCheckError;
      if(existingActive?.length)throw new Error('Já existe um encontro ativo nesta campanha. Encerre-o antes de iniciar outro.');
      const {data:encounter,error:encounterError}=await state.supabase.from('rmm_encounters').insert({campaign_id:campaign.id,created_by:state.user.id,title,status:'active',round_number:1,settings:{system:'ordem-paranormal-rpg',initiative_mode:'automatic'}}).select().single();
      if(encounterError)throw encounterError;encounterId=encounter.id;
      const rows=participants.map((participant,index)=>({...participant,encounter_id:encounterId,turn_order:index,is_active:true}));
      const {data:created,error:combatantError}=await state.supabase.from('rmm_encounter_combatants').insert(rows).select();
      if(combatantError)throw combatantError;
      const first=(created||[]).sort((a,b)=>a.turn_order-b.turn_order)[0];
      const {error:updateError}=await state.supabase.from('rmm_encounters').update({active_combatant_id:first?.id||null}).eq('id',encounterId);
      if(updateError)throw updateError;
      await addEvent(campaign.id,'encounter_started',{encounter_id:encounterId,title,participants:rows.map(row=>({name:row.display_name,kind:row.actor_kind,initiative:row.initiative})),text:`Encontro iniciado: ${title} · ${rows.length} participante(s).`});
      closeModal();toast('Encontro criado e sincronizado com o Supabase.');await renderCampaignDetail(campaign);
    }catch(error){
      if(encounterId)await state.supabase.from('rmm_encounters').delete().eq('id',encounterId);
      toast(`Não foi possível iniciar o encontro: ${error.message}`,'error');
    }finally{setBusy(btn,false);}
  }

  async function advanceStructuredEncounter(encounterId) {
    const {data:encounter,error:encounterError}=await state.supabase.from('rmm_encounters').select('*').eq('id',encounterId).single();
    if(encounterError)throw encounterError;
    const {data:rows,error}=await state.supabase.from('rmm_encounter_combatants').select('*').eq('encounter_id',encounterId).eq('is_active',true).order('turn_order');
    if(error)throw error;if(!rows?.length)return;
    const currentIndex=rows.findIndex(row=>row.id===encounter.active_combatant_id);
    const nextIndex=currentIndex<0?0:(currentIndex+1)%rows.length;
    const wrapped=currentIndex>=0&&nextIndex===0;
    const nextCombatant=rows[nextIndex];
    const nextStatistics={...(nextCombatant.statistics||{}),turn_actions:window.RMM_RULES.createTurnActionState()};
    const {error:resetError}=await state.supabase.from('rmm_encounter_combatants').update({statistics:nextStatistics}).eq('id',nextCombatant.id);
    if(resetError)throw resetError;
    const nextRound=(Number(encounter.round_number)||1)+(wrapped?1:0);
    const {error:updateError}=await state.supabase.from('rmm_encounters').update({active_combatant_id:nextCombatant.id,round_number:nextRound}).eq('id',encounterId);
    if(updateError)throw updateError;
    await addEvent(encounter.campaign_id,'encounter_turn',{encounter_id:encounterId,active_combatant_id:rows[nextIndex].id,active_name:rows[nextIndex].display_name,round:(Number(encounter.round_number)||1)+(wrapped?1:0),text:`Rodada ${(Number(encounter.round_number)||1)+(wrapped?1:0)} · vez de ${rows[nextIndex].display_name}.`});
    toast(`Vez de ${rows[nextIndex].display_name}. Rodada ${(Number(encounter.round_number)||1)+(wrapped?1:0)}.`);
    if(state.activeCampaign)await renderCampaignDetail(state.activeCampaign);
  }

  async function spendStructuredEncounterAction(encounterId,actionType) {
    const {data:encounter,error:encounterError}=await state.supabase.from('rmm_encounters').select('*').eq('id',encounterId).single();
    if(encounterError)throw encounterError;
    const {data:membership,error:membershipError}=await state.supabase.from('rmm_campaign_members').select('member_role').eq('campaign_id',encounter.campaign_id).eq('user_id',state.user.id).maybeSingle();
    if(membershipError)throw membershipError;
    const campaign=state.campaigns.find(item=>item.id===encounter.campaign_id);
    if(campaign?.created_by!==state.user.id&&membership?.member_role!=='master')throw new Error('Somente o Mestre pode registrar ações do turno.');
    if(encounter.status!=='active'||!encounter.active_combatant_id)throw new Error('Não existe um turno ativo neste encontro.');
    const {data:combatant,error:combatantError}=await state.supabase.from('rmm_encounter_combatants').select('*').eq('id',encounter.active_combatant_id).single();
    if(combatantError)throw combatantError;
    const statistics=combatant.statistics||{};
    const current=window.RMM_RULES.createTurnActionState(statistics.turn_actions||{});
    const result=window.RMM_RULES.spendTurnAction(current,actionType);
    if(!result.valid)throw new Error(result.errors[0]);
    const nextStatistics={...statistics,turn_actions:result.state};
    const {error:updateError}=await state.supabase.from('rmm_encounter_combatants').update({statistics:nextStatistics}).eq('id',combatant.id);
    if(updateError)throw updateError;
    const labels={standard:'ação padrão',movement:'ação de movimento',full:'ação completa',free:'ação livre',reaction:'reação'};
    await addEvent(encounter.campaign_id,'encounter_action',{encounter_id:encounterId,combatant_id:combatant.id,combatant_name:combatant.display_name,action:actionType,turn_actions:result.state,text:`${combatant.display_name} registrou ${labels[actionType]||actionType}.`});
    toast(`${labels[actionType]||actionType} registrada para ${combatant.display_name}.`);
    if(state.activeCampaign?.id===encounter.campaign_id)await renderCampaignDetail(state.activeCampaign);
  }

  function openStructuredCombatAdjustment(combatantId) {
    const current=state.activeCampaign;
    const {data:noop}= {data:null};
    state.supabase.from('rmm_encounter_combatants').select('*').eq('id',combatantId).single().then(({data,error})=>{
      if(error)throw error;
      const conditions=Array.isArray(data.conditions)?data.conditions:[];
      openModal(`<div class="section-eyebrow">CONTROLE DO ENCONTRO</div><h2>${escapeHtml(data.display_name)}</h2><form id="v2-combatant-adjust" class="modal-form"><div class="modal-grid"><label class="field">Ação<select name="mode"><option value="damage">Aplicar dano</option><option value="heal">Recuperar PV</option></select></label><label class="field">Quantidade<input name="amount" type="number" min="0" max="99999" value="1" required></label></div><label class="field">Adicionar condição<select name="add_condition"><option value="">Não adicionar</option>${window.RMM_CONTENT.conditions.map(value=>`<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`).join('')}</select></label><label class="field">Remover condição<select name="remove_condition"><option value="">Não remover</option>${conditions.map(value=>`<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`).join('')}</select></label><div class="modal-actions"><button type="button" class="btn btn-quiet" data-action="close-modal">CANCELAR</button><button type="submit" class="btn btn-primary">APLICAR ALTERAÇÕES</button></div></form>`);
      $('#v2-combatant-adjust').addEventListener('submit',async event=>{
        event.preventDefault();const fd=new FormData(event.currentTarget);const amount=Math.max(0,Number(fd.get('amount'))||0);const mode=fd.get('mode');let hp=data.current_hp;
        if(hp!=null)hp=mode==='damage'?Math.max(0,hp-amount):Math.min(data.max_hp??999999,hp+amount);
        let nextConditions=[...conditions];const add=String(fd.get('add_condition')||'').trim();const remove=String(fd.get('remove_condition')||'');if(add&&!nextConditions.includes(add))nextConditions.push(add);if(remove)nextConditions=nextConditions.filter(value=>value!==remove);
        const btn=$('button[type="submit"]',event.currentTarget);setBusy(btn,true,'APLICANDO...');
        try{const {error:updateError}=await state.supabase.from('rmm_encounter_combatants').update({current_hp:hp,conditions:nextConditions}).eq('id',combatantId);if(updateError)throw updateError;if(current)await addEvent(current.id,'combatant_adjustment',{combatant_id:combatantId,name:data.display_name,mode,amount,previous_hp:data.current_hp,current_hp:hp,conditions:nextConditions,text:`${data.display_name}: ${mode==='damage'?'dano':'recuperação'} de ${amount} PV${add?` · condição ${add}`:''}${remove?` · removida ${remove}`:''}.`});closeModal();if(current)await renderCampaignDetail(current);toast('Participante atualizado.');}
        catch(updateError){toast(`Não foi possível atualizar: ${updateError.message}`,'error');}finally{setBusy(btn,false);}
      });
    }).catch(error=>toast(`Não foi possível abrir o participante: ${error.message}`,'error'));
  }

  async function finishStructuredEncounter(encounterId) {
    const {data:encounter,error:loadError}=await state.supabase.from('rmm_encounters').select('id,campaign_id,title,round_number').eq('id',encounterId).single();
    if(loadError)throw loadError;
    const {error}=await state.supabase.from('rmm_encounters').update({status:'completed',active_combatant_id:null}).eq('id',encounterId);
    if(error)throw error;await addEvent(encounter.campaign_id,'encounter_finished',{encounter_id:encounterId,title:encounter.title,round:encounter.round_number,text:`Encontro encerrado: ${encounter.title}.`});toast('Encontro encerrado.');if(state.activeCampaign)await renderCampaignDetail(state.activeCampaign);
  }

  function renderCompendium(category='classes', query='') {
    const root=$('#compendium-results'); if(!root) return;
    const q=window.RMM_RULES.normalize(query);
    const matches=value=>!q || window.RMM_RULES.normalize(value).includes(q);
    const {classes,origins,skills}=window.RMM_RULES;
    let html='';
    if(category==='classes') {
      html=Object.entries(classes).filter(([key,cls])=>matches(`${key} ${cls.label} ${cls.note} ${cls.powers.join(' ')}`)).map(([key,cls])=>{
        const base=window.RMM_RULES.derive(key,5,{for:1,agi:1,int:1,pre:1,vit:1});
        return `<article class="compendium-card"><div class="compendium-card-top"><span class="section-eyebrow">CLASSE</span><span class="compendium-pill">${cls.proficiencies.join(' · ')}</span></div><h3>${escapeHtml(cls.label)}</h3><p>${escapeHtml(cls.note)}</p><div class="compendium-stats"><b>PV ${base.maxHP}</b><b>PE ${base.maxPE}</b><b>SAN ${base.maxSAN}</b><b>${base.extraSkillsRequired} perícias extras</b></div><h4>Progressão</h4><p class="compendium-small">Poderes: ${cls.powerLevels.join('%, ')}% · Trilha: ${cls.trailLevels.join('%, ')}% · Atributo: ${cls.attributeAt.join('%, ')}% · Treinamento: ${cls.trainingAt.join('%, ')}%</p><h4>Poderes de classe disponíveis</h4><div class="class-power-reference">${cls.powers.map(v=>`<div><strong>${escapeHtml(v)}</strong><small>${escapeHtml(window.RMM_CONTENT.classPowerSummaries[key]?.[v]||'Confira a regra da habilidade no livro.')}</small></div>`).join('')}</div></article>`;
      }).join('');
    } else if(category==='trails') {
      html=Object.entries(window.RMM_CONTENT.trails).flatMap(([classKey,arr])=>arr.map(trail=>({classKey,trail}))).filter(({classKey,trail})=>matches(`${classes[classKey].label} ${trail.name} ${trail.concept} ${trail.features.flat().join(' ')}`)).map(({classKey,trail})=>`<article class="compendium-card"><div class="compendium-card-top"><span class="section-eyebrow">${escapeHtml(classes[classKey].label)}</span><span class="compendium-pill">4 HABILIDADES</span></div><h3>${escapeHtml(trail.name)}</h3><p>${escapeHtml(trail.concept)}</p><div class="trail-compendium-list">${trail.features.map(([name,nex,summary])=>`<div><span>NEX ${nex}</span><strong>${escapeHtml(name)}</strong><small>${escapeHtml(summary)}</small></div>`).join('')}</div></article>`).join('');
    } else if(category==='origins') {
      html=origins.filter(origin=>matches(`${origin.label} ${origin.power} ${(origin.trained||[]).join(' ')} ${window.RMM_CONTENT.originSummaries[origin.key]||''}`)).map(origin=>`<article class="compendium-card compact"><div class="compendium-card-top"><span class="section-eyebrow">ORIGEM</span><span class="compendium-pill">${origin.trained.length?origin.trained.length+' perícias':'2 à escolha'}</span></div><h3>${escapeHtml(origin.label)}</h3><p>${escapeHtml(window.RMM_CONTENT.originSummaries[origin.key]||'')}</p><div class="compendium-small">Perícias: ${origin.trained.length?origin.trained.map(k=>escapeHtml(window.RMM_RULES.skillMap[k].label)).join(', '):'escolha duas'}</div><div class="origin-power"><strong>${escapeHtml(origin.power)}</strong><small>${escapeHtml(window.RMM_CONTENT.originPowerSummaries[origin.key]||'Consulte o livro para a resolução completa.')}</small></div></article>`).join('');
    } else if(category==='skills') {
      html=`<article class="compendium-card compendium-wide"><div class="compendium-card-top"><span class="section-eyebrow">28 PERÍCIAS</span><span class="compendium-pill">ATRIBUTOS-BASE</span></div><h3>Perícias e testes</h3><div class="skill-reference-grid">${skills.filter(skill=>matches(`${skill.label} ${skill.attribute} ${skill.trainedOnly?'somente treinada':''}`)).map(skill=>`<div><strong>${escapeHtml(skill.label)}</strong><span>${({agi:'Agilidade',for:'Força',int:'Intelecto',pre:'Presença',vit:'Vigor'})[skill.attribute]}</span>${skill.trainedOnly?'<em>Somente treinada</em>':''}${skill.load?'<small>Penalidade por carga</small>':''}${skill.kit?'<small>Kit de perícia</small>':''}</div>`).join('')}</div></article>`;
    } else if(category==='combat') {
      html=window.RMM_CONTENT.combatMechanics.filter(item=>matches(`${item.title} ${item.text}`)).map(item=>`<article class="compendium-card compact"><span class="section-eyebrow">REGRAS DE COMBATE · PÁG. ${item.page}</span><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.text)}</p></article>`).join('');
      if(matches('condições estados efeitos')) html+=`<article class="compendium-card compact"><span class="section-eyebrow">REFERÊNCIA</span><h3>Condições registráveis</h3><div class="compendium-chip-list">${window.RMM_CONTENT.conditions.filter(v=>matches(v)).map(v=>`<span>${escapeHtml(v)}</span>`).join('')}</div><p>As condições são etiquetas para acompanhamento. Duração, penalidades e formas de remoção devem seguir a fonte que aplicou o efeito.</p></article>`;
    } else if(category==='book') {
      html=window.RMM_CONTENT.bookIndex.filter(item=>matches(`${item.chapter} ${item.pages} ${item.topics} ${item.status}`)).map(item=>`<article class="compendium-card compact"><div class="compendium-card-top"><span class="section-eyebrow">MAPA DO LIVRO</span><span class="compendium-pill">PÁGINAS ${escapeHtml(item.pages)}</span></div><h3>${escapeHtml(item.chapter)}</h3><p>${escapeHtml(item.topics)}</p><div class="origin-power"><strong>Estado no site</strong><small>${escapeHtml(item.status)}</small></div></article>`).join('');
    } else if(category==='rituals') {
      html=window.RMM_CONTENT.ritualRules.filter(item=>matches(`${item.title} ${item.text}`)).map(item=>`<article class="compendium-card compact"><span class="section-eyebrow">SISTEMA DE RITUAIS</span><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.text)}</p></article>`).join('');
      const ritualMatches=window.RMM_CONTENT.ritualCatalog.filter(item=>matches(`${item.name} ${item.circle} ${item.element}`));
      html+=`<article class="compendium-card compendium-wide"><div class="compendium-card-top"><span class="section-eyebrow">ÍNDICE DE RITUAIS</span><span class="compendium-pill">${ritualMatches.length} / ${window.RMM_CONTENT.ritualCatalog.length} REFERÊNCIAS</span></div><h3>Rituais por círculo e elemento</h3><div class="ritual-catalog-grid">${ritualMatches.map(item=>`<div><span>${item.circle}º · ${escapeHtml(item.element)}</span><strong>${escapeHtml(item.name)}</strong></div>`).join('')}</div><p class="compendium-small">Índice de nomes e classificação. Custo, execução, alcance, duração, resistência, aprimoramentos e efeitos de cada ritual ainda devem ser conferidos/cadastrados na ficha antes de automatizar sua conjuração.</p></article>`;
      if(matches('círculo nex ocultista acesso')) html+=`<article class="compendium-card compact"><span class="section-eyebrow">PROGRESSÃO DO OCULTISTA</span><h3>Acesso aos círculos</h3><div class="compendium-chip-list">${[[5,'1º círculo'],[25,'2º círculo'],[55,'3º círculo'],[85,'4º círculo']].map(([n,label])=>`<span>NEX ${n}% · ${label}</span>`).join('')}</div><p>O formulário da ficha calcula os círculos liberados automaticamente. O índice apresenta os nomes por elemento e círculo; efeitos individuais não são transcritos integralmente.</p></article>`;
    } else if(category==='equipment') {
      html=window.RMM_CONTENT.equipmentRules.filter(item=>matches(`${item.title} ${item.text}`)).map(item=>`<article class="compendium-card compact"><span class="section-eyebrow">EQUIPAMENTO</span><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.text)}</p></article>`).join('');
      const items=window.RMM_CONTENT.equipmentCatalog.filter(item=>matches(`${item.name} ${item.type} ${item.category} ${item.damage||''} ${item.damageType||''} ${item.proficiency||''}`));
      const typeLabels={weapon:'Arma',protection:'Proteção',accessory:'Acessório',explosive:'Explosivo',operational:'Operacional',paranormal:'Paranormal'};
      html+=`<article class="compendium-card compendium-wide"><div class="compendium-card-top"><span class="section-eyebrow">CATÁLOGO INICIAL</span><span class="compendium-pill">${items.length} / ${window.RMM_CONTENT.equipmentCatalog.length} ITENS</span></div><h3>Equipamentos pesquisáveis</h3><div class="equipment-reference-grid">${items.map(item=>`<div class="equipment-reference-item"><div><strong>${escapeHtml(item.name)}</strong><span>${escapeHtml(typeLabels[item.type]||item.type)} · Categoria ${escapeHtml(item.category)}</span></div><small>${item.damage?`Dano ${escapeHtml(item.damage)} · Crítico ${escapeHtml(item.critical||'—')} · ${escapeHtml(item.damageType||'')}`:''}${item.defense?`Defesa +${item.defense} · `:''}${item.range?`Alcance ${escapeHtml(item.range)} · `:''}${item.proficiency?`Proficiência ${escapeHtml(item.proficiency)} · `:''}${item.capacityBonus?`Capacidade +${item.capacityBonus} · `:''}${item.spaces} espaço(s)</small></div>`).join('')}</div><p class="compendium-small">Catálogo de partida preenchido com dados estruturais conferidos nas tabelas visíveis do capítulo de Equipamento. Modificações, exceções e itens não listados ainda exigem conferência antes de serem tratados como completos.</p></article>`;
      if(matches('patente crédito limite categoria')) html+=`<article class="compendium-card compendium-wide"><span class="section-eyebrow">PATENTES E AQUISIÇÃO</span><h3>Limites de itens por patente</h3><div class="patent-reference-grid">${Object.values(window.RMM_RULES.patentProfiles).map(profile=>`<div><strong>${escapeHtml(profile.label)}</strong><span>${profile.prestigePoints} PP · crédito ${escapeHtml(profile.credit)}</span><small>I: ${profile.categoryLimits[1]} · II: ${profile.categoryLimits[2]} · III: ${profile.categoryLimits[3]} · IV: ${profile.categoryLimits[4]}</small></div>`).join('')}</div></article>`;
    } else if(category==='threats') {
      html=window.RMM_CONTENT.threatRules.filter(item=>matches(`${item.title} ${item.text}`)).map(item=>`<article class="compendium-card compact"><span class="section-eyebrow">MESTRE · AMEAÇAS</span><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.text)}</p></article>`).join('');
      if(matches('sangue morte conhecimento energia realidade')) html+=`<article class="compendium-card compact"><span class="section-eyebrow">ORGANIZAÇÃO DO BESTIÁRIO</span><h3>Famílias de ameaças</h3><div class="compendium-chip-list">${['Sangue','Morte','Conhecimento','Energia','Ameaças da Realidade','Perigos'].map(v=>`<span>${escapeHtml(v)}</span>`).join('')}</div><p>O criador de ameaças personalizadas já permite registrar estatísticas e compartilhar os dados na campanha. As fichas oficiais de criaturas ainda precisam ser cadastradas individualmente.</p></article>`;
    } else if(category==='master') {
      html=window.RMM_CONTENT.gmRules.filter(item=>matches(`${item.title} ${item.text}`)).map(item=>`<article class="compendium-card compact"><span class="section-eyebrow">FERRAMENTAS DO MESTRE</span><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.text)}</p></article>`).join('');
    } else {
      html=window.RMM_CONTENT.coreMechanics.filter(item=>matches(`${item.title} ${item.text}`)).map(item=>`<article class="compendium-card compact"><span class="section-eyebrow">REGRAS BÁSICAS</span><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.text)}</p></article>`).join('');
      if(matches('elementos paranormal')) html+=`<article class="compendium-card compact"><span class="section-eyebrow">ELEMENTOS</span><h3>Elementos do Outro Lado</h3><div class="compendium-chip-list">${window.RMM_CONTENT.ritualElements.map(v=>`<span>${escapeHtml(v)}</span>`).join('')}</div><p>Os elementos têm relações, manifestações e efeitos específicos. Esta interface registra o elemento; a resolução de cada efeito especial deve seguir o texto da regra correspondente.</p></article>`;
      if(matches('condições estados efeitos')) html+=`<article class="compendium-card compact"><span class="section-eyebrow">REFERÊNCIA</span><h3>Condições registráveis</h3><div class="compendium-chip-list">${window.RMM_CONTENT.conditions.filter(v=>matches(v)).map(v=>`<span>${escapeHtml(v)}</span>`).join('')}</div><p>Use como etiquetas de acompanhamento na mesa. A descrição e duração devem ser verificadas na regra ou habilidade que aplicou a condição.</p></article>`;
    }
    root.innerHTML=html||'<div class="empty-state"><div class="empty-symbol">⌕</div><h3>Nenhum resultado</h3><p>Tente outro termo de busca ou escolha outra seção do compêndio.</p></div>';
  }


  function structuredSkills(character) {
    return Array.isArray(character?.skills) ? {trained:character.skills,rituals:[],rituals_table:[],skill_values:{},ruleset:{}} : (character?.skills || {});
  }
  function skillTrainingValue(character,skillKey) {
    const skills=structuredSkills(character); const values=skills.skill_values||{}; const value=values[skillKey]||{};
    const ruleset=skills.ruleset||{}; const origin=window.RMM_RULES.origins.find(item=>item.key===window.RMM_RULES.getOriginKey(character.origin));
    const classKey=window.RMM_RULES.getClassKey(character.class_name);
    const trained=new Set(window.RMM_RULES.buildTrainedSkillSet(classKey,origin?.key,ruleset.class_choices||{},ruleset.extra_skills||[]));
    (ruleset.origin_skill_choices||[]).forEach(key=>trained.add(key));
    (skills.trained||[]).forEach(label=>{const found=window.RMM_RULES.skills.find(item=>item.label===label);if(found)trained.add(found.key);});
    const base=Number(value.bonus)||((trained.has(skillKey))?5:0);
    const upgrades=ruleset.training_upgrades||{};
    const count=((upgrades[35]||[]).includes(skillKey)?1:0)+((upgrades[70]||[]).includes(skillKey)?1:0);
    const training=Math.max(base,base>=5?5+count*5:0);
    return {bonus:Math.min(15,training),training:Number(value.training)||0,other:Number(value.other)||0,trained:base>=5||trained.has(skillKey)};
  }
  function getCampaignForTools() {
    return state.activeCampaign || state.campaigns.find(item=>item.status!=='archived') || null;
  }
  function characterOwnedByCurrentUser(character) {
    return !!character && character.owner_id===state.user?.id;
  }
  function openRitualCastingTool() {
    const campaign=getCampaignForTools();
    if(!campaign){toast('Crie ou entre em uma campanha para conjurar e registrar rituais.','error');return;}
    const characters=state.characters.filter(item=>item.campaign_id===campaign.id&&characterOwnedByCurrentUser(item));
    if(!characters.length){toast('Não há personagem seu vinculado a esta campanha.','error');return;}
    const ritualOptions=window.RMM_CONTENT.ritualCatalog.map(item=>`<option value="${escapeHtml(item.name)}" data-circle="${item.circle}" data-element="${escapeHtml(item.element)}">${item.circle}º · ${escapeHtml(item.element)} · ${escapeHtml(item.name)}</option>`).join('');
    openModal(`<div class="section-eyebrow">MOTOR DE REGRAS · CONJURAÇÃO</div><h2>Conjurar ritual</h2><p class="modal-subtitle">A validação confere círculo, PE disponível e limite de PE por turno. O custo deve ser informado conforme a versão do ritual escolhida no livro.</p><form id="rmm-cast-ritual-form" class="modal-form"><label class="field">Personagem<select name="character_id" required>${characters.map(item=>`<option value="${item.id}">${escapeHtml(item.name)} · ${escapeHtml(item.class_name||'Sem classe')} · NEX ${Number(item.nex)||5}% · ${Number(item.pe)||0} PE</option>`).join('')}</select></label><label class="field">Ritual<select name="ritual" required><option value="">Selecione um ritual</option>${ritualOptions}</select></label><div class="modal-grid"><label class="field">Círculo<input name="circle" type="number" min="1" max="4" value="1" required readonly></label><label class="field">Elemento<input name="element" readonly></label></div><div class="modal-grid"><label class="field">Custo total da conjuração (PE)<input name="cost" type="number" min="0" max="99" value="1" required></label><label class="field">PE já gastos neste turno<input name="spent" type="number" min="0" max="99" value="0"></label></div><label class="field">Alvo / observação<input name="target" maxlength="160" placeholder="Alvo, cena ou observação da conjuração"></label><label class="field check-field"><input type="checkbox" name="override"> Usar uma habilidade/exceção que permita ignorar a validação normal</label><label class="field">Habilidade ou exceção (obrigatória se marcada)<input name="override_reason" maxlength="180" placeholder="Ex.: habilidade que concede acesso ao ritual"></label><div id="rmm-cast-preview" class="roll-result">Selecione um personagem e um ritual.</div><div class="modal-actions"><button type="button" class="btn btn-quiet" data-action="close-modal">CANCELAR</button><button type="submit" class="btn btn-primary">CONJURAR E REGISTRAR</button></div></form>`);
    const form=$('#rmm-cast-ritual-form');
    const updatePreview=()=>{
      const character=characters.find(item=>item.id===form.elements.character_id.value); const circle=Number(form.elements.circle.value)||1; const cost=Number(form.elements.cost.value)||0;
      if(!character){$('#rmm-cast-preview').textContent='Selecione um personagem.';return;}
      const access=window.RMM_RULES.ritualAccess(window.RMM_RULES.getClassKey(character.class_name),character.nex);
      $('#rmm-cast-preview').textContent=`${character.name}: ${Number(character.pe)||0} PE disponíveis · acesso automático até o ${access.maxCircle||0}º círculo · limite de ${Math.min(20,Math.max(1,Math.ceil(Math.max(5,Number(character.nex)||5)/5)))} PE por turno. Custo informado: ${cost} PE.`;
    };
    form.elements.ritual.addEventListener('change',()=>{const opt=form.elements.ritual.selectedOptions[0];form.elements.circle.value=opt?.dataset.circle||1;form.elements.element.value=opt?.dataset.element||'';updatePreview();});
    form.elements.character_id.addEventListener('change',updatePreview);form.elements.cost.addEventListener('input',updatePreview);
    form.addEventListener('submit',async event=>{
      event.preventDefault();const fd=new FormData(form);const character=characters.find(item=>item.id===String(fd.get('character_id')));const ritual=window.RMM_CONTENT.ritualCatalog.find(item=>item.name===String(fd.get('ritual')));
      if(!character||!ritual)return;
      const override=fd.get('override')==='on';
      const result=window.RMM_RULES.validateRitualCast({classKey:window.RMM_RULES.getClassKey(character.class_name),nex:character.nex,circle:ritual.circle,cost:Number(fd.get('cost')),currentPE:character.pe,spentThisTurn:Number(fd.get('spent'))||0,override,overrideReason:fd.get('override_reason')});
      if(!result.valid){toast(result.errors[0],'error');$('#rmm-cast-preview').textContent=result.errors.join(' ');return;}
      const skills=structuredSkills(character);const table=Array.isArray(skills.rituals_table)?[...skills.rituals_table]:[];
      if(!table.some(item=>window.RMM_RULES.normalize(item.name)===window.RMM_RULES.normalize(ritual.name)))table.push({name:ritual.name,circle:ritual.circle,element:ritual.element,cost:Number(fd.get('cost')),notes:'Conjurado pela mesa; consultar a ficha da edição para efeitos e aprimoramentos.'});
      const payload={...skills,rituals:table.map(item=>item.name),rituals_table:table};
      const button=$('button[type="submit"]',form);setBusy(button,true,'CONJURANDO...');
      try{
        const {error}=await state.supabase.from('rmm_characters').update({pe:result.remaining,skills:payload}).eq('id',character.id).eq('owner_id',state.user.id);
        if(error)throw error;
        await addEvent(campaign.id,'ritual_cast',{character_id:character.id,character_name:character.name,ritual:ritual.name,circle:ritual.circle,element:ritual.element,cost:Number(fd.get('cost')),pe_remaining:result.remaining,target:String(fd.get('target')||''),override,override_reason:String(fd.get('override_reason')||''),text:`${character.name} conjurou ${ritual.name} (${ritual.circle}º círculo).`});
        closeModal();await refreshData();if(state.view==='table'&&state.activeCampaign?.id===campaign.id)await renderCampaignDetail(campaign);toast(`${ritual.name} registrado. Restam ${result.remaining} PE.`);
      }catch(error){toast(`Não foi possível conjurar: ${error.message}`,'error');}finally{setBusy(button,false);}
    });
    updatePreview();
  }
  function combatantLutaProfile(combatant) {
    const stats=combatant?.statistics||{};
    if(combatant?.actor_kind==='character'&&combatant.character_id){
      const character=state.characters.find(item=>item.id===combatant.character_id);
      if(character){const skill=skillTrainingValue(character,'luta');return {attribute:Math.max(0,Math.min(5,Number(character.attributes?.for)||0)),flatBonus:skill.bonus+skill.training+skill.other,label:'Luta · Força'};}
    }
    const attributes=stats.attributes||{};const entry=(stats.skills||{}).luta??(stats.skills||{}).Luta??0;
    const bonus=typeof entry==='object'?(Number(entry.bonus)||0)+(Number(entry.training)||0)+(Number(entry.other)||0):Number(entry)||0;
    const rawStrength=attributes.for??attributes.FOR;return {attribute:Math.max(0,Math.min(5,rawStrength==null?1:Number(rawStrength)||0)),flatBonus:bonus,label:'Luta · Força'};
  }
  async function openCombatManeuverTool(encounterId) {
    const campaign=state.activeCampaign;if(!campaign){toast('Abra a campanha antes de resolver manobras.','error');return;}
    const {data:membership,error:membershipError}=await state.supabase.from('rmm_campaign_members').select('member_role').eq('campaign_id',campaign.id).eq('user_id',state.user.id).maybeSingle();
    if(membershipError)throw membershipError;
    if(campaign.created_by!==state.user.id&&membership?.member_role!=='master'){toast('Somente o Mestre pode registrar manobras neste encontro.','error');return;}
    const {data:encounter,error:encounterError}=await state.supabase.from('rmm_encounters').select('*').eq('id',encounterId).eq('campaign_id',campaign.id).eq('status','active').single();
    if(encounterError)throw encounterError;
    const {data:rows,error}=await state.supabase.from('rmm_encounter_combatants').select('*').eq('encounter_id',encounterId).eq('is_active',true).order('turn_order');
    if(error)throw error;if(!rows||rows.length<2){toast('O encontro precisa ter pelo menos dois participantes.','error');return;}
    const options=rows.map(row=>`<option value="${row.id}">${escapeHtml(row.display_name)} · Iniciativa ${Number(row.initiative)||0}</option>`).join('');
    openModal(`<div class="section-eyebrow">COMBATE · MANOBRAS</div><h2>Resolver manobra</h2><p class="modal-subtitle">O sistema rola testes opostos de Luta (Força), refaz empates e aplica condições simples ao alvo. O Mestre deve arbitrar efeitos que dependam do mapa, equipamento ou situação.</p><form id="rmm-maneuver-form" class="modal-form"><div class="modal-grid"><label class="field">Atacante<select name="attacker_id">${options}</select></label><label class="field">Alvo<select name="target_id">${options}</select></label></div><label class="field">Manobra<select name="kind"><option value="grapple">Agarrar</option><option value="knockdown">Derrubar</option><option value="disarm">Desarmar</option><option value="push">Empurrar</option><option value="trample">Atropelar</option><option value="feint">Fintar</option></select></label><label class="field check-field"><input type="checkbox" name="unarmed" checked> Ataque desarmado (obrigatório para agarrar)</label><div class="modal-actions"><button type="button" class="btn btn-quiet" data-action="close-modal">CANCELAR</button><button type="submit" class="btn btn-primary">ROLAR TESTES OPOSTOS</button></div><div id="rmm-maneuver-result" class="roll-result" aria-live="polite">Selecione atacante, alvo e manobra.</div></form>`);
    const form=$('#rmm-maneuver-form');
    form.elements.kind.addEventListener('change',()=>{form.elements.unarmed.checked=form.elements.kind.value==='grapple';});
    form.addEventListener('submit',async event=>{
      event.preventDefault();const fd=new FormData(form);const attacker=rows.find(row=>row.id===String(fd.get('attacker_id')));const target=rows.find(row=>row.id===String(fd.get('target_id')));const kind=String(fd.get('kind'));const unarmed=fd.get('unarmed')==='on';
      if(!attacker||!target||attacker.id===target.id){toast('Escolha dois participantes diferentes.','error');return;}
      if(kind==='grapple'&&!unarmed){toast('Agarrar exige um ataque desarmado.','error');return;}
      const aProfile=combatantLutaProfile(attacker);const tProfile=combatantLutaProfile(target);
      let aRoll,tRoll,result,attempts=0;
      do{aRoll=window.RMM_RULES.rollTest({...aProfile,random:Math.random});tRoll=window.RMM_RULES.rollTest({...tProfile,random:Math.random});result=window.RMM_RULES.resolveCombatManeuver({kind,attackerTotal:aRoll.total,targetTotal:tRoll.total,unarmed});attempts+=1;}while(result.retry&&attempts<5);
      const detail=`${attacker.display_name}: ${aRoll.dice.join(', ')} → ${aRoll.selected}+${aProfile.flatBonus}=${aRoll.total}; ${target.display_name}: ${tRoll.dice.join(', ')} → ${tRoll.selected}+${tProfile.flatBonus}=${tRoll.total}. ${result.retry?'Empate após cinco tentativas.':result.success?'Manobra bem-sucedida.':'Manobra resistida.'}`;
      $('#rmm-maneuver-result').textContent=detail;
      const button=$('button[type="submit"]',form);setBusy(button,true,'REGISTRANDO...');
      try{
        if(result.success){
          const conditions=Array.isArray(target.conditions)?[...target.conditions]:[];const stats={...(target.statistics||{})};
          if(result.kind==='knockdown'&&!conditions.includes('Caído'))conditions.push('Caído');
          if(result.kind==='grapple'&&!conditions.includes('Agarrado'))conditions.push('Agarrado');
          if(result.kind==='feint'&&!conditions.includes('Desprevenido'))conditions.push('Desprevenido');
          if(result.kind==='disarm')stats.disarmed=true;
          if(result.kind==='push')stats.pushed_distance=(Number(stats.pushed_distance)||0)+result.distance;
          const {error:updateError}=await state.supabase.from('rmm_encounter_combatants').update({conditions,statistics:stats}).eq('id',target.id);
          if(updateError)throw updateError;
          target.conditions=conditions;target.statistics=stats;
        }
        await addEvent(campaign.id,'combat_maneuver',{encounter_id:encounterId,attacker_id:attacker.id,attacker_name:attacker.display_name,target_id:target.id,target_name:target.display_name,kind,result,attacker_roll:aRoll,target_roll:tRoll,attempts,text:`${attacker.display_name} tentou ${kind} contra ${target.display_name}: ${result.retry?'empate':result.success?'sucesso':'resistido'}. ${result.distance?`Deslocamento: ${result.distance} m.`:''}`});
        if(result.retry)toast('Os testes empataram cinco vezes; o Mestre deve arbitrar/repetir.','error');else toast(result.success?'Manobra aplicada ao encontro.':'O alvo resistiu à manobra.');
        closeModal();await renderCampaignDetail(campaign);
      }catch(error){toast(`Não foi possível registrar a manobra: ${error.message}`,'error');}finally{setBusy(button,false);}
    });
  }

  async function openAttackResolutionTool() {
    const campaign=getCampaignForTools();
    if(!campaign){toast('Crie ou entre em uma campanha para registrar ataques.','error');return;}
    const characters=state.characters.filter(item=>item.campaign_id===campaign.id&&characterOwnedByCurrentUser(item));
    if(!characters.length){toast('Não há personagem seu vinculado a esta campanha.','error');return;}
    const options=[];
    characters.forEach(character=>{
      const inventory=Array.isArray(character.inventory)?character.inventory:(character.inventory?.items||[]);
      inventory.forEach((item,index)=>{
        const entry=window.RMM_CONTENT.equipmentCatalog.find(value=>window.RMM_RULES.normalize(value.name)===window.RMM_RULES.normalize(item.item||item.name||''));
        if(entry?.type==='weapon')options.push({value:`${character.id}|${index}`,label:`${character.name} · ${entry.name}`,character,inventoryItem:item,weapon:window.RMM_RULES.applyEquipmentModifications({...entry,category:item.base_category||item.category||entry.category,spaces:Number(item.base_spaces??item.spaces??entry.spaces)},item.modifications||[])});
      });
    });
    if(!options.length){toast('Adicione uma arma do catálogo ao inventário de um personagem para usar a resolução automática.','error');return;}
    const optionMarkup=options.map(item=>`<option value="${item.value}">${escapeHtml(item.label)}</option>`).join('');
    let encounterRows=[];let activeEncounter=null;
    const {data:membership,error:membershipError}=await state.supabase.from('rmm_campaign_members').select('member_role').eq('campaign_id',campaign.id).eq('user_id',state.user.id).maybeSingle();
    if(membershipError)throw membershipError;
    const canManageEncounter=campaign.created_by===state.user.id||membership?.member_role==='master';
    if(canManageEncounter){
      const {data:encounters,error:encounterError}=await state.supabase.from('rmm_encounters').select('*').eq('campaign_id',campaign.id).eq('status','active').limit(1);
      if(encounterError)throw encounterError;
      activeEncounter=encounters?.[0]||null;
      if(activeEncounter){const {data,error}=await state.supabase.from('rmm_encounter_combatants').select('*').eq('encounter_id',activeEncounter.id).eq('is_active',true).order('turn_order');if(error)throw error;encounterRows=data||[];}
    }
    openModal(`<div class="section-eyebrow">MOTOR DE REGRAS · COMBATE</div><h2>Resolver ataque</h2><p class="modal-subtitle">Rola o teste com atributo, perícia e bônus registrados, compara com a Defesa e calcula o dano/ crítico. O Mestre pode aplicar o resultado a um alvo do encontro ativo.</p><form id="rmm-attack-resolution-form" class="modal-form"><label class="field">Arma do personagem<select name="weapon" required>${optionMarkup}</select></label><div class="modal-grid"><label class="field">Defesa do alvo<input name="defense" type="number" min="0" max="99" value="15" required></label><label class="field">Bônus/penalidade do ataque<input name="attack_modifier" type="number" min="-99" max="99" value="0"></label></div><div class="modal-grid"><label class="field">Fórmula de dano<input name="damage_formula" maxlength="40" value="${escapeHtml(String(options[0].weapon.damage||'1d4').split('/')[0])}" required></label><label class="field">Bônus adicional de dano<input name="damage_modifier" type="number" min="-99" max="99" value="0"></label></div>${encounterRows.length?`<label class="field">Alvo no encontro ativo<select name="target_id"><option value="">Apenas publicar resultado</option>${encounterRows.map(row=>`<option value="${row.id}">${escapeHtml(row.display_name)} · ${row.current_hp??'—'} PV</option>`).join('')}</select></label>`:''}<div id="rmm-attack-preview" class="roll-result">Selecione uma arma para preparar o ataque.</div><div class="modal-actions"><button type="button" class="btn btn-quiet" data-action="close-modal">CANCELAR</button><button type="submit" class="btn btn-primary">ROLAR E PUBLICAR</button></div></form>`);
    const form=$('#rmm-attack-resolution-form');
    form.elements.target_id?.addEventListener('change',()=>{const target=encounterRows.find(row=>row.id===form.elements.target_id.value);if(target&&target.defense!=null)form.elements.defense.value=target.defense;});
    form.elements.weapon.addEventListener('change',()=>{const selected=options.find(item=>item.value===form.elements.weapon.value);const target=encounterRows.find(row=>row.id===form.elements.target_id?.value);if(target?.defense!=null)form.elements.defense.value=target.defense;if(selected)form.elements.damage_formula.value=String(selected.weapon.damage||'1d4').split('/')[0];$('#rmm-attack-preview').textContent=selected?`${selected.weapon.name} · ${selected.weapon.damage||'Dano não cadastrado'} · Crítico ${selected.weapon.critical||'20/x2'} · ${selected.weapon.range||'Alcance não informado'}`:'Selecione uma arma para preparar o ataque.';});
    const runAttack=async(event)=>{
      event.preventDefault();const fd=new FormData(form);const selected=options.find(item=>item.value===String(fd.get('weapon')));if(!selected)return;
      const character=selected.character;const weapon=selected.weapon;const melee=window.RMM_RULES.normalize(weapon.range||'').includes('corpo a corpo');
      const skillKey=melee?'luta':'pontaria';const attributeKey=melee?(weapon.agile?'agi':'for'):'agi';const attributes=character.attributes||{};
      const skill=skillTrainingValue(character,skillKey);const penalty=character.inventory?.capacity_snapshot?.overloaded&&window.RMM_RULES.skillMap[skillKey]?.load?-5:0;
      const cls=window.RMM_RULES.classes[window.RMM_RULES.getClassKey(character.class_name)];const prof=String(weapon.proficiency||'simples').toLocaleLowerCase('pt-BR');const proficient=(cls?.proficiencies||[]).some(value=>window.RMM_RULES.normalize(value).includes(window.RMM_RULES.normalize(prof)))||(structuredSkills(character).ruleset?.class_powers&&Object.values(structuredSkills(character).ruleset.class_powers).some(value=>['Ninja Urbano','Balística Avançada','Armamento Pesado'].includes(value)));
      const proficiencyPenalty=proficient?0:-5;
      const flat=skill.bonus+skill.training+skill.other+Number(fd.get('attack_modifier')||0)+Number(weapon.attackBonus||0)+penalty+proficiencyPenalty;
      const damageAttribute=melee?Number(attributes[attributeKey])||0:0;
      const damageFormula=String(fd.get('damage_formula')||weapon.damage||'1d4').trim();
      if(!window.RMM_RULES.parseDiceFormula(damageFormula)){toast('Fórmula de dano inválida. Use, por exemplo, 2d6+3.','error');return;}
      const result=window.RMM_RULES.resolveAttack({weapon:{...weapon,damage:damageFormula},attribute:Number(attributes[attributeKey])||0,flatBonus:flat,defense:Number(fd.get('defense'))||0,damageBonus:damageAttribute+Number(fd.get('damage_modifier')||0),random:Math.random});
      let mitigation=null;
      const targetId=String(fd.get('target_id')||'');
      if(targetId&&result.hit&&result.damage){
        const target=encounterRows.find(row=>row.id===targetId);
        const stats=target?.statistics||{};
        mitigation=window.RMM_RULES.mitigateDamage({damage:result.damage.total,damageType:weapon.damageType,resistances:stats.resistances||{},immunities:stats.immunities||[],vulnerabilities:stats.vulnerabilities||[]});
      }
      const preview=`Ataque: ${result.attack.dice.join(', ')} · mantém ${result.attack.keep==='low'?'menor':'maior'} = ${result.attack.selected} + ${flat} = ${result.attack.total} vs Defesa ${result.defense}. ${result.hit?'ACERTO':'ERRO'}${result.critical?' · CRÍTICO':''}${result.damage?` · Dano ${result.damage.total}${result.damage.criticalMultiplier>1?` (x${result.damage.criticalMultiplier})`:''}`:''}${mitigation?` · após resistência: ${mitigation.final}`:''}${!proficient?' · penalidade de proficiência −5':''}`;
      $('#rmm-attack-preview').textContent=preview;
      const button=$('button[type="submit"]',form);setBusy(button,true,'PUBLICANDO...');
      try{
        if(targetId&&result.hit&&result.damage){
          const target=encounterRows.find(row=>row.id===targetId);const nextHP=Math.max(0,(Number(target.current_hp)||0)-mitigation.final);
          const {error}=await state.supabase.from('rmm_encounter_combatants').update({current_hp:nextHP}).eq('id',targetId);if(error)throw error;
          target.current_hp=nextHP;
        }
        await addEvent(campaign.id,'attack_roll',{character_id:character.id,character_name:character.name,weapon:weapon.name,skill:skillKey,attribute:attributeKey,attack:result.attack,defense:result.defense,hit:result.hit,critical:result.critical,damage:result.damage,damage_type:weapon.damageType||'',target_id:targetId||null,target_name:encounterRows.find(row=>row.id===targetId)?.display_name||'',mitigation,final_damage:mitigation?.final??result.damage?.total??0,text:`${character.name}: ${weapon.name} — ${result.hit?'acertou':'errou'}${result.damage?`, ${result.damage.total} dano`:''}.`});
        if(state.view==='table'&&state.activeCampaign?.id===campaign.id)await renderCampaignDetail(campaign);
        toast(result.hit?`Ataque acertou. ${result.damage?.total??0} de dano${mitigation?` · ${mitigation.final} após resistência`:''}.`:'Ataque não superou a Defesa.');
      }catch(error){toast(`Falha ao publicar/aplicar ataque: ${error.message}`,'error');}finally{setBusy(button,false);}
    };
    form.addEventListener('submit',runAttack);
  }

  function openRuleRecordTool(kind) {
    const campaigns=state.campaigns.filter(c=>c.status!=='archived');
    if(!campaigns.length){toast('Crie uma campanha para registrar conteúdo compartilhado.','error');return;}
    const selected=state.activeCampaign?.id||campaigns[0].id;
    const campaignField=`<label class="field">Campanha<select name="campaign_id" required>${campaigns.map(c=>`<option value="${c.id}" ${selected===c.id?'selected':''}>${escapeHtml(c.title)}</option>`).join('')}</select></label>`;
    const configs={
      ritual:{title:'Registrar ritual',subtitle:'Cadastre um ritual conhecido pela mesa. O registro fica compartilhado na linha do tempo da campanha.',event:'rule_ritual',fields:`<label class="field">Nome<input name="name" list="rmm-ritual-list" required maxlength="90"></label><datalist id="rmm-ritual-list">${window.RMM_CONTENT.ritualCatalog.map(item=>`<option value="${escapeHtml(item.name)}">${item.circle}º círculo · ${escapeHtml(item.element)}</option>`).join('')}</datalist><div class="modal-grid"><label class="field">Círculo<select name="circle"><option>1º</option><option>2º</option><option>3º</option><option>4º</option></select></label><label class="field">Elemento<select name="element">${window.RMM_CONTENT.ritualElements.map(v=>`<option>${escapeHtml(v)}</option>`).join('')}</select></label></div><div class="modal-grid"><label class="field">Execução<input name="execution" maxlength="80" placeholder="Padrão, completa etc."></label><label class="field">Custo em PE<input name="cost" type="number" min="0" max="99"></label></div><div class="modal-grid"><label class="field">Alcance / alvo<input name="range_target" maxlength="100"></label><label class="field">Duração<input name="duration" maxlength="80"></label></div><label class="field">Resistência / DT<input name="resistance" maxlength="100"></label><label class="field">Anotações<textarea name="notes" rows="3" maxlength="1200"></textarea></label>`},
      equipment:{title:'Registrar equipamento',subtitle:'Monte um registro de item para a equipe. Os dados servem como anotação; não substituem requisitos ou estatísticas específicas do livro.',event:'rule_equipment',fields:`<label class="field">Nome do equipamento<input name="name" required maxlength="90"></label><div class="modal-grid"><label class="field">Categoria<select name="category">${window.RMM_CONTENT.equipmentCategories.map(v=>`<option>${escapeHtml(v)}</option>`).join('')}</select></label><label class="field">Espaços<input name="spaces" type="number" min="0" max="99"></label></div><div class="modal-grid"><label class="field">Dano / efeito<input name="damage" maxlength="80"></label><label class="field">Defesa / proteção<input name="defense" maxlength="80"></label></div><div class="modal-grid"><label class="field">Alcance / crítico<input name="range_critical" maxlength="100"></label><label class="field">Requisito<input name="requirement" maxlength="100"></label></div><label class="field">Observações<textarea name="notes" rows="3" maxlength="1200"></textarea></label>`},
      threat:{title:'Criar ameaça ou NPC',subtitle:'Crie uma ficha personalizada para o encontro e compartilhe-a com a campanha.',event:'rule_threat',fields:`<label class="field">Nome da ameaça<input name="name" required maxlength="90"></label><div class="modal-grid"><label class="field">Tipo<select name="type"><option>Criatura</option><option>Pessoa</option><option>NPC aliado</option><option>Chefe</option><option>Outro</option></select></label><label class="field">Elemento<select name="element"><option>Nenhum</option>${window.RMM_CONTENT.ritualElements.map(v=>`<option>${escapeHtml(v)}</option>`).join('')}</select></label></div><div class="modal-grid"><label class="field">VD<input name="vd" type="number" min="0" max="999"></label><label class="field">Defesa<input name="defense" type="number" min="0" max="99"></label></div><div class="modal-grid"><label class="field">PV<input name="hp" type="number" min="1" max="99999"></label><label class="field">Deslocamento<input name="movement" maxlength="60"></label></div><div class="modal-grid"><label class="field">Resistências<input name="resistances" maxlength="240"></label><label class="field">Imunidades / vulnerabilidades<input name="immunities" maxlength="240"></label></div><label class="field">Ataques e habilidades<textarea name="attacks" rows="3" maxlength="1600"></textarea></label><label class="field">Descrição / comportamento<textarea name="notes" rows="3" maxlength="1200"></textarea></label>`}
    };
    const cfg=configs[kind]; if(!cfg)return;
    openModal(`<div class="section-eyebrow">COMPÊNDIO · MESA</div><h2>${cfg.title}</h2><p class="modal-subtitle">${cfg.subtitle}</p><form id="rule-record-form" class="modal-form">${campaignField}${cfg.fields}<div class="modal-actions"><button type="button" class="btn btn-quiet" data-action="close-modal">CANCELAR</button><button type="submit" class="btn btn-primary">REGISTRAR NA CAMPANHA</button></div></form>`);
    $('#rule-record-form').addEventListener('submit',async event=>{
      event.preventDefault(); const form=event.currentTarget; const fd=new FormData(form); const data=Object.fromEntries(fd.entries()); const campaignId=data.campaign_id; delete data.campaign_id;
      for(const key of Object.keys(data)){if(['cost','spaces','vd','defense','hp'].includes(key))data[key]=data[key]===''?null:Number(data[key]);}
      const btn=$('button[type="submit"]',form); setBusy(btn,true,'REGISTRANDO...');
      try{await addEvent(campaignId,cfg.event,{...data,text:`${cfg.title}: ${data.name}`});closeModal();toast('Registro compartilhado com a campanha.');if(state.activeCampaign?.id===campaignId)await renderCampaignDetail(state.activeCampaign);}
      catch(error){toast(`Não foi possível registrar: ${error.message}`,'error');}finally{setBusy(btn,false);}
    });
  }

  const MASTER_TABLES = {
    threat:{table:'rmm_campaign_threats',label:'Ameaça',plural:'Ameaças'},
    npc:{table:'rmm_campaign_npcs',label:'NPC',plural:'NPCs'},
    scene:{table:'rmm_campaign_scenes',label:'Cena',plural:'Cenas'},
    clue:{table:'rmm_campaign_clues',label:'Pista',plural:'Pistas'},
    mission:{table:'rmm_campaign_missions',label:'Missão',plural:'Missões'}
  };
  const safeJsonField = (value,fallback) => {
    if(!String(value||'').trim())return fallback;
    try{return JSON.parse(value);}catch(_){throw new Error('Um dos campos JSON contém formato inválido. Revise atributos, perícias, resistências, ataques e habilidades.');}
  };
  function openMasterRecordModal(kind,campaignId,record=null){
    const config=MASTER_TABLES[kind];if(!config)return;
    const r=record||{};const title=record?`Editar ${config.label.toLocaleLowerCase('pt-BR')}`:`Novo ${config.label.toLocaleLowerCase('pt-BR')}`;
    const field=(label,name,value='',type='text',extra='')=>`<label class="field">${label}<input name="${name}" type="${type}" value="${escapeHtml(value??'')}" ${extra}></label>`;
    let fields='';
    if(kind==='threat')fields=`${field('Nome','name',r.name,'text','required maxlength="120"')}<div class="modal-grid">${field('Tipo','threat_type',r.threat_type||'Criatura')}${field('Elemento','element',r.element||'Nenhum')}</div><div class="modal-grid">${field('VD','vd',r.vd,'number','min="0" max="9999"')}${field('Defesa','defense',r.defense,'number','min="0" max="999"')}</div><div class="modal-grid">${field('PV máximos','max_hp',r.max_hp,'number','min="0" max="999999"')}${field('Deslocamento','movement',r.movement||'')}</div><label class="field">Atributos (JSON)<textarea name="attributes" rows="2" placeholder='{"agi":2,"for":3,"int":1,"pre":2,"vit":3}'>${escapeHtml(JSON.stringify(r.attributes||{}))}</textarea></label><label class="field">Perícias (JSON)<textarea name="skills" rows="2" placeholder='{"luta":10,"percepcao":5}'>${escapeHtml(JSON.stringify(r.skills||{}))}</textarea></label><label class="field">Resistências (JSON)<textarea name="resistances" rows="2" placeholder='{"Corte":5,"Fogo":10}'>${escapeHtml(JSON.stringify(r.resistances||{}))}</textarea></label><div class="modal-grid"><label class="field">Imunidades (JSON array)<textarea name="immunities" rows="2">${escapeHtml(JSON.stringify(r.immunities||[]))}</textarea></label><label class="field">Vulnerabilidades (JSON array)<textarea name="vulnerabilities" rows="2">${escapeHtml(JSON.stringify(r.vulnerabilities||[]))}</textarea></label></div><label class="field">Ataques (JSON array)<textarea name="attacks" rows="3" placeholder='[{"name":"Ataque","test":"2d20+10","damage":"2d8+4","type":"Impacto"}]'>${escapeHtml(JSON.stringify(r.attacks||[]))}</textarea></label><label class="field">Habilidades (JSON array)<textarea name="abilities" rows="3" placeholder='[{"name":"Habilidade","summary":"Efeito em resumo próprio"}]'>${escapeHtml(JSON.stringify(r.abilities||[]))}</textarea></label><label class="field">Notas privadas do Mestre<textarea name="notes" rows="3">${escapeHtml(r.notes||'')}</textarea></label>`;
    if(kind==='npc')fields=`${field('Nome','name',r.name,'text','required maxlength="120"')}${field('Função','role',r.role)}<label class="field">Atitude<select name="disposition">${['Prestativo','Amistoso','Indiferente','Inamistoso','Hostil'].map(x=>`<option ${r.disposition===x?'selected':''}>${x}</option>`).join('')}</select></label><label class="field">Descrição pública<textarea name="description" rows="3">${escapeHtml(r.description||'')}</textarea></label><label class="field">Notas públicas<textarea name="public_notes" rows="3">${escapeHtml(r.public_notes||'')}</textarea></label><label class="field">Segredos privados do Mestre<textarea name="secret_notes" rows="3">${escapeHtml(r.secret_notes||'')}</textarea></label>`;
    if(kind==='scene')fields=`${field('Título','title',r.title,'text','required maxlength="160"')}${field('Local','location',r.location)}<label class="field">Resumo público<textarea name="summary" rows="3">${escapeHtml(r.summary||'')}</textarea></label><label class="field">Notas privadas do Mestre<textarea name="gm_notes" rows="3">${escapeHtml(r.gm_notes||'')}</textarea></label><div class="modal-grid"><label class="field">Ordem<input name="scene_order" type="number" value="${Number(r.scene_order)||0}"></label><label class="field">Estado<select name="status">${[['planned','Planejada'],['active','Ativa'],['completed','Concluída'],['archived','Arquivada']].map(([v,l])=>`<option value="${v}" ${r.status===v?'selected':''}>${l}</option>`).join('')}</select></label></div>`;
    if(kind==='clue')fields=`${field('Título','title',r.title,'text','required maxlength="160"')}<label class="field">Descrição da pista<textarea name="description" rows="4" required>${escapeHtml(r.description||'')}</textarea></label>${field('Fonte / local','source',r.source)}<label class="field">Visibilidade<select name="visibility">${[['master','Somente Mestre'],['campaign','Toda a campanha'],['private','Somente quem criou']].map(([v,l])=>`<option value="${v}" ${r.visibility===v?'selected':''}>${l}</option>`).join('')}</select></label>`;
    if(kind==='mission')fields=`${field('Título','title',r.title,'text','required maxlength="160"')}<label class="field">Objetivo<textarea name="objective" rows="3">${escapeHtml(r.objective||'')}</textarea></label><div class="modal-grid"><label class="field">Estado<select name="status">${[['planned','Planejada'],['active','Ativa'],['completed','Concluída'],['failed','Fracassada'],['archived','Arquivada']].map(([v,l])=>`<option value="${v}" ${r.status===v?'selected':''}>${l}</option>`).join('')}</select></label><label class="field">Recompensas (JSON)<textarea name="rewards" rows="2">${escapeHtml(JSON.stringify(r.rewards||[]))}</textarea></label></div><label class="field">Notas privadas do Mestre<textarea name="gm_notes" rows="3">${escapeHtml(r.gm_notes||'')}</textarea></label>`;
    openModal(`<div class="section-eyebrow">PAINEL DO MESTRE · ${escapeHtml(config.label.toUpperCase())}</div><h2>${escapeHtml(title)}</h2><p class="modal-subtitle">Os campos privados ficam apenas no banco do Mestre. Para compartilhar com jogadores, use a ação Revelar depois de salvar.</p><form id="rmm-master-record-form" class="modal-form">${fields}<div class="modal-actions"><button class="btn btn-quiet" type="button" data-action="close-modal">CANCELAR</button><button class="btn btn-primary" type="submit">${record?'SALVAR ALTERAÇÕES':'CRIAR REGISTRO'}</button></div></form>`);
    $('#rmm-master-record-form').addEventListener('submit',async event=>{
      event.preventDefault();const form=event.currentTarget;const fd=new FormData(form);const data=Object.fromEntries(fd.entries());
      const payload={campaign_id:campaignId,created_by:state.user.id};
      if(kind==='threat')Object.assign(payload,{name:String(data.name).trim(),threat_type:data.threat_type||'Criatura',element:data.element||'Nenhum',vd:data.vd===''?null:Number(data.vd),defense:data.defense===''?null:Number(data.defense),max_hp:data.max_hp===''?null:Number(data.max_hp),movement:data.movement||'',attributes:safeJsonField(data.attributes,{}),skills:safeJsonField(data.skills,{}),resistances:safeJsonField(data.resistances,{}),immunities:safeJsonField(data.immunities,[]),vulnerabilities:safeJsonField(data.vulnerabilities,[]),attacks:safeJsonField(data.attacks,[]),abilities:safeJsonField(data.abilities,[]),notes:data.notes||''});
      if(kind==='npc')Object.assign(payload,{name:String(data.name).trim(),role:data.role||'',disposition:data.disposition||'Indiferente',description:data.description||'',public_notes:data.public_notes||'',secret_notes:data.secret_notes||''});
      if(kind==='scene')Object.assign(payload,{title:String(data.title).trim(),location:data.location||'',summary:data.summary||'',gm_notes:data.gm_notes||'',scene_order:Number(data.scene_order)||0,status:data.status||'planned'});
      if(kind==='clue')Object.assign(payload,{title:String(data.title).trim(),description:data.description||'',source:data.source||'',visibility:data.visibility||'master'});
      if(kind==='mission')Object.assign(payload,{title:String(data.title).trim(),objective:data.objective||'',status:data.status||'planned',rewards:safeJsonField(data.rewards,[]),gm_notes:data.gm_notes||''});
      const button=$('button[type="submit"]',form);setBusy(button,true,'SALVANDO...');
      try{let query=state.supabase.from(config.table);if(record?.id)query=query.update(payload).eq('id',record.id).eq('campaign_id',campaignId);else query=query.insert(payload);const {error}=await query;if(error)throw error;closeModal();toast(`${config.label} salvo com segurança.`);await renderMasterWorkspace(campaignId);}
      catch(error){toast(`Não foi possível salvar: ${error.message}`,'error');}finally{setBusy(button,false);}
    });
  }
  function publicPayloadForMasterRecord(kind,record){
    if(kind==='threat')return {title:record.name,body:`${record.threat_type||'Ameaça'} · ${record.element||'Nenhum'} · VD ${record.vd??'—'} · Defesa ${record.defense??'—'} · PV ${record.max_hp??'—'}`,payload:{name:record.name,threat_type:record.threat_type,element:record.element,vd:record.vd,defense:record.defense,max_hp:record.max_hp,movement:record.movement,attributes:record.attributes,skills:record.skills,resistances:record.resistances,immunities:record.immunities,vulnerabilities:record.vulnerabilities,attacks:record.attacks,abilities:record.abilities}};
    if(kind==='npc')return {title:record.name,body:[record.role,record.disposition,record.description,record.public_notes].filter(Boolean).join(' · '),payload:{name:record.name,role:record.role,disposition:record.disposition,description:record.description,public_notes:record.public_notes}};
    if(kind==='scene')return {title:record.title,body:[record.location,record.summary].filter(Boolean).join(' · '),payload:{title:record.title,location:record.location,summary:record.summary,media:record.media||[]}};
    if(kind==='mission')return {title:record.title,body:[record.objective,record.status].filter(Boolean).join(' · '),payload:{title:record.title,objective:record.objective,status:record.status,rewards:record.rewards||[]}};
    return null;
  }
  async function revealMasterRecord(kind,id,campaignId){
    const config=MASTER_TABLES[kind];const campaign=state.campaigns.find(item=>item.id===campaignId);
    const {data:membership,error:membershipError}=await state.supabase.from('rmm_campaign_members').select('member_role').eq('campaign_id',campaignId).eq('user_id',state.user.id).maybeSingle();
    if(membershipError)throw membershipError;
    const isMaster=campaign&&(campaign.created_by===state.user.id||membership?.member_role==='master');
    if(!config||!isMaster)throw new Error('Somente o Mestre desta campanha pode revelar conteúdo.');
    const {data:record,error}=await state.supabase.from(config.table).select('*').eq('id',id).eq('campaign_id',campaignId).single();if(error)throw error;
    const publicData=publicPayloadForMasterRecord(kind,record);if(!publicData)throw new Error('Tipo de registro não suportado.');
    const {error:saveError}=await state.supabase.from('rmm_campaign_reveals').upsert({campaign_id:campaignId,created_by:state.user.id,source_table:config.table,source_id:id,title:publicData.title,body:publicData.body,payload:publicData.payload},{onConflict:'source_table,source_id'});
    if(saveError)throw saveError;
    await addEvent(campaignId,'master_reveal',{source_table:config.table,title:publicData.title,text:`O Mestre revelou: ${publicData.title}.`});
    toast(`${config.label} revelado para a campanha.`);await renderMasterWorkspace(campaignId);
  }
  async function hideMasterRecord(kind,id,campaignId){
    const config=MASTER_TABLES[kind];const {error}=await state.supabase.from('rmm_campaign_reveals').delete().eq('source_table',config.table).eq('source_id',id).eq('campaign_id',campaignId);if(error)throw error;toast('Conteúdo removido da área compartilhada.');await renderMasterWorkspace(campaignId);
  }
  async function deleteMasterRecord(kind,id,campaignId){
    const config=MASTER_TABLES[kind];if(!confirm(`Excluir este registro de ${config.label.toLocaleLowerCase('pt-BR')}?`))return;
    const {error:revealError}=await state.supabase.from('rmm_campaign_reveals').delete().eq('source_table',config.table).eq('source_id',id).eq('campaign_id',campaignId);if(revealError)throw revealError;
    const {error}=await state.supabase.from(config.table).delete().eq('id',id).eq('campaign_id',campaignId);if(error)throw error;toast(`${config.label} excluído.`);await renderMasterWorkspace(campaignId);
  }
  async function renderMasterWorkspace(campaignId){
    const root=$('#rmm-master-workspace');if(!root)return;
    const campaign=state.campaigns.find(item=>item.id===campaignId);if(!campaign){root.innerHTML=emptyState('◈','Escolha uma campanha','Crie ou entre em uma campanha para abrir o painel.');return;}
    const {data:membership,error:membershipError}=await state.supabase.from('rmm_campaign_members').select('member_role').eq('campaign_id',campaignId).eq('user_id',state.user.id).maybeSingle();
    if(membershipError){root.innerHTML=`<section class="panel"><h3>Não foi possível verificar suas permissões</h3><p class="muted-copy">${escapeHtml(membershipError.message)}</p></section>`;return;}
    const isMaster=campaign.created_by===state.user.id||membership?.member_role==='master';
    state.masterCampaignId=campaignId;
    root.innerHTML=`<section class="panel"><div class="panel-head"><div><h3>${isMaster?'Painel do Mestre':'Conteúdo compartilhado'}</h3><p>${escapeHtml(campaign.title)} · ${isMaster?'Gerencie ameaças, NPCs, cenas, pistas e missões.':'Informações que o Mestre disponibilizou para a campanha.'}</p></div>${isMaster?'<span class="tag gold">PRIVADO DO MESTRE</span>':'<span class="tag green">VISÍVEL À MESA</span>'}</div><div class="loading-line">Carregando conteúdo da campanha…</div></section>`;
    try{
      const revealReq=state.supabase.from('rmm_campaign_reveals').select('*').eq('campaign_id',campaignId).order('created_at',{ascending:false});
      const clueReq=state.supabase.from('rmm_campaign_clues').select('*').eq('campaign_id',campaignId).order('created_at',{ascending:false});
      const requests=[revealReq,clueReq];
      if(isMaster)for(const kind of ['threat','npc','scene','mission'])requests.push(state.supabase.from(MASTER_TABLES[kind].table).select('*').eq('campaign_id',campaignId).order('updated_at',{ascending:false}));
      const results=await Promise.all(requests);for(const result of results)if(result.error)throw result.error;
      const reveals=results[0].data||[];const clues=results[1].data||[];
      const collections={};if(isMaster){['threat','npc','scene','mission'].forEach((kind,index)=>collections[kind]=results[index+2].data||[]);collections.clue=clues;}
      const buttons=isMaster?`<div class="master-create-grid">${[['threat','+ AMEAÇA'],['npc','+ NPC'],['scene','+ CENA'],['clue','+ PISTA'],['mission','+ MISSÃO']].map(([kind,label])=>`<button class="btn btn-secondary" data-master-action="create" data-kind="${kind}" data-campaign="${campaignId}">${label}</button>`).join('')}</div>`:'';
      const renderRecord=(kind,item)=>{const table=MASTER_TABLES[kind].table;const published=reveals.some(row=>row.source_table===table&&row.source_id===item.id);const title=item.name||item.title;const meta=kind==='threat'?`${item.threat_type||'Ameaça'} · VD ${item.vd??'—'} · PV ${item.max_hp??'—'} · Defesa ${item.defense??'—'}`:kind==='npc'?`${item.role||'NPC'} · ${item.disposition||'Indiferente'}`:kind==='scene'?`${item.location||'Local não definido'} · ${item.status||'planejada'}`:kind==='mission'?`${item.status||'planejada'} · ${item.objective||''}`:`${item.source||'Fonte não definida'} · ${item.visibility||'master'}`;return `<article class="master-record"><div class="master-record-main"><strong>${escapeHtml(title||'Sem título')}</strong><small>${escapeHtml(meta)}</small>${item.description?`<p>${escapeHtml(item.description)}</p>`:''}${item.summary?`<p>${escapeHtml(item.summary)}</p>`:''}</div><div class="master-record-actions">${kind==='clue'?`<span class="tag ${item.visibility==='campaign'?'green':'gold'}">${item.visibility==='campaign'?'COMPARTILHADA':item.visibility==='private'?'PRIVADA':'MESTRE'}</span>`:published?'<span class="tag green">REVELADO</span>':'<span class="tag muted">PRIVADO</span>'}${kind!=='clue'?`<button class="text-link" data-master-action="${published?'hide':'reveal'}" data-kind="${kind}" data-id="${item.id}" data-campaign="${campaignId}">${published?'OCULTAR':'REVELAR'}</button>`:''}<button class="text-link" data-master-action="edit" data-kind="${kind}" data-id="${item.id}" data-campaign="${campaignId}">EDITAR</button><button class="text-link danger" data-master-action="delete" data-kind="${kind}" data-id="${item.id}" data-campaign="${campaignId}">EXCLUIR</button></div></article>`;};
      if(isMaster){const blocks=[['threat','Ameaças'],['npc','NPCs'],['scene','Cenas'],['clue','Pistas'],['mission','Missões']].map(([kind,label])=>`<div class="master-workspace-group"><div class="master-group-head"><h4>${label}</h4><span>${(collections[kind]||[]).length}</span></div>${(collections[kind]||[]).length?(collections[kind]||[]).map(item=>renderRecord(kind,item)).join(''):`<p class="muted-copy">Nenhum registro nesta seção.</p>`}</div>`).join('');
        root.innerHTML=`<section class="panel"><div class="panel-head"><div><h3>Painel do Mestre</h3><p>Registros completos ficam privados; revele somente a versão preparada para os jogadores.</p></div><span class="tag gold">${escapeHtml(campaign.title)}</span></div>${buttons}${blocks}</section><section class="panel"><div class="panel-head"><div><h3>O que a mesa já recebeu</h3><p>Conteúdo público enviado pelo Mestre.</p></div><span class="tag green">${reveals.length} revelação(ões)</span></div>${reveals.length?reveals.map(renderPublishedCampaignRecord).join(''):'<p class="muted-copy">Ainda não há conteúdo revelado.</p>'}</section>`;
      }else{
        const revealed=reveals.length?reveals.map(renderPublishedCampaignRecord).join(''):'<p class="muted-copy">O Mestre ainda não revelou conteúdo adicional.</p>';
        const publicClues=clues.filter(item=>item.visibility==='campaign');
        root.innerHTML=`<section class="panel"><div class="panel-head"><div><h3>Informações disponibilizadas pelo Mestre</h3><p>Somente material revelado para jogadores aparece aqui.</p></div></div>${revealed}</section><section class="panel"><div class="panel-head"><div><h3>Pistas da investigação</h3><p>Informações compartilhadas com a campanha.</p></div></div>${publicClues.length?publicClues.map(item=>`<article class="master-record"><div class="master-record-main"><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.source||'')}</small><p>${escapeHtml(item.description||'')}</p></div></article>`).join(''):'<p class="muted-copy">Nenhuma pista foi compartilhada até agora.</p>'}</section>`;
      }
    }catch(error){root.innerHTML=`<section class="panel"><h3>Não foi possível carregar o painel</h3><p class="muted-copy">${escapeHtml(error.message)}</p></section>`;}
  }
  function openMasterWorkspace(){
    const available=state.campaigns.filter(item=>item.status!=='archived');
    if(!available.length){toast('Crie ou entre em uma campanha antes de abrir o painel do Mestre.','error');return;}
    const selected=state.activeCampaign?.id||available[0].id;
    openModal(`<div class="section-eyebrow">MESA DIGITAL · GERENCIAMENTO</div><h2>Painel da campanha</h2><label class="field">Campanha<select id="rmm-master-campaign-select">${available.map(item=>`<option value="${item.id}" ${item.id===selected?'selected':''}>${escapeHtml(item.title)}</option>`).join('')}</select></label><div id="rmm-master-workspace"></div>`);
    const select=$('#rmm-master-campaign-select');select.addEventListener('change',()=>renderMasterWorkspace(select.value));renderMasterWorkspace(selected);
  }
  async function handleMasterWorkspaceAction(button){
    const {masterAction:action,kind,id,campaign:campaignId}=button.dataset;
    if(action==='create'){openMasterRecordModal(kind,campaignId);return;}
    const config=MASTER_TABLES[kind];if(!config)return;
    try{
      if(action==='edit'){const {data,error}=await state.supabase.from(config.table).select('*').eq('id',id).eq('campaign_id',campaignId).single();if(error)throw error;openMasterRecordModal(kind,campaignId,data);}
      else if(action==='reveal')await revealMasterRecord(kind,id,campaignId);
      else if(action==='hide')await hideMasterRecord(kind,id,campaignId);
      else if(action==='delete')await deleteMasterRecord(kind,id,campaignId);
    }catch(error){toast(`Ação não concluída: ${error.message}`,'error');}
  }

  function renderTools() {
    $('#view-root').innerHTML = `${pageHeading('SISTEMA DE REGRAS','Compêndio e ferramentas','Referência de regras, escolhas de personagem e registros auxiliares da campanha.')}
      <div class="tool-grid"><article class="tool-card"><div class="card-symbol">◈</div><h3>Painel do Mestre</h3><p>Gerencie ameaças, NPCs, cenas, pistas e missões com informações privadas e revelações controladas.</p><button class="btn btn-secondary" data-rule-action="master-workspace">ABRIR PAINEL</button></article><article class="tool-card"><div class="card-symbol">✧</div><h3>Conjurar ritual</h3><p>Valide o círculo, confira os PE disponíveis, aplique o limite por turno e registre a conjuração.</p><button class="btn btn-secondary" data-rule-action="cast-ritual">CONJURAR RITUAL</button></article><article class="tool-card"><div class="card-symbol">⚔</div><h3>Resolver ataque</h3><p>Rola ataque e dano com a arma do inventário, compara a Defesa e permite aplicar dano ao alvo do encontro.</p><button class="btn btn-secondary" data-rule-action="resolve-attack">RESOLVER ATAQUE</button></article><article class="tool-card"><div class="card-symbol">⚄</div><h3>Rolador de dados</h3><p>Role dados comuns de RPG e publique os resultados na campanha em tempo real.</p><button class="btn btn-secondary" data-action="open-roll-selector">ABRIR ROLADOR</button></article><article class="tool-card"><div class="card-symbol">♜</div><h3>Iniciativa</h3><p>Organize a ordem de iniciativa e acompanhe turnos na mesa.</p><button class="btn btn-secondary" data-action="open-combat-selector">INICIAR COMBATE</button></article><article class="tool-card"><div class="card-symbol">◈</div><h3>Registrar ritual</h3><p>Registre círculo, elemento, custo, execução, alcance e resistência.</p><button class="btn btn-secondary" data-rule-tool="ritual">NOVO RITUAL</button></article><article class="tool-card"><div class="card-symbol">♜</div><h3>Criar ameaça ou NPC</h3><p>Monte estatísticas, ataques, resistências e habilidades de um encontro.</p><button class="btn btn-secondary" data-rule-tool="threat">NOVA AMEAÇA</button></article><article class="tool-card"><div class="card-symbol">▣</div><h3>Registrar equipamento</h3><p>Organize os dados de itens usados pela equipe.</p><button class="btn btn-secondary" data-rule-tool="equipment">NOVO EQUIPAMENTO</button></article><article class="tool-card"><div class="card-symbol">▧</div><h3>Arquivos da campanha</h3><p>Compartilhe mapas, imagens, áudios, vídeos e PDFs com os integrantes.</p><button class="btn btn-secondary" data-view="campaigns">ESCOLHER CAMPANHA</button></article></div>
      <section class="panel compendium-panel"><div class="panel-head"><div><h3>Compêndio de Ordem Paranormal</h3><p>Regras, progressão, opções de personagem e mapa de referência do livro.</p></div><span class="tag green">28 PERÍCIAS · 26 ORIGENS · 15 TRILHAS</span></div><div class="compendium-controls"><div class="compendium-tabs">${[['classes','Classes'],['trails','Trilhas'],['origins','Origens'],['skills','Perícias'],['mechanics','Regras'],['combat','Combate'],['rituals','Rituais'],['equipment','Equipamentos'],['threats','Ameaças'],['master','Mestre'],['book','Livro']].map(([key,label])=>`<button type="button" class="compendium-tab ${key==='classes'?'active':''}" data-compendium-tab="${key}">${label}</button>`).join('')}</div><input id="compendium-search" class="compendium-search" type="search" placeholder="Buscar regra, trilha, ritual, ameaça ou equipamento..." aria-label="Buscar no compêndio"></div><div id="compendium-results" class="compendium-grid"></div></section>
      <section class="panel" style="margin-top:16px"><div class="panel-head"><div><h3>O que já está automatizado</h3><p>Separação explícita entre regras operacionais e referências em expansão.</p></div><span class="tag">BASE DE REGRAS</span></div><p class="muted-copy" style="font-size:11px;line-height:1.8">A versão atual automatiza criação e validação estrutural de personagem, atributos por NEX, recursos-base, perícias e treinamento, rolagens, opções de classe, trilhas, círculos de Ocultista, algumas habilidades de classe/origem e acompanhamento básico de combate. O catálogo completo de armas, proteções, itens, rituais, aprimoramentos, criaturas, NPCs e perigos, com todas as estatísticas e efeitos oficiais, ainda não foi importado nem validado integralmente. O site usa resumos funcionais próprios; não reproduz o texto integral do livro.</p></section>`;
    const draw=(category)=>{ $$('.compendium-tab').forEach(tab=>tab.classList.toggle('active',tab.dataset.compendiumTab===category));renderCompendium(category,$('#compendium-search')?.value||''); };
    $$('.compendium-tab').forEach(tab=>tab.addEventListener('click',()=>draw(tab.dataset.compendiumTab)));
    $('#compendium-search')?.addEventListener('input',()=>renderCompendium($('.compendium-tab.active')?.dataset.compendiumTab||'classes',$('#compendium-search').value));
    renderCompendium('classes','');
  }

  function renderView() {
    const labels={dashboard:'VISÃO GERAL',campaigns:'CAMPANHAS',characters:'PERSONAGENS',table:'MESA DIGITAL',rules:'FERRAMENTAS'};
    $('#breadcrumb-current').textContent=labels[state.view]||'VISÃO GERAL';
    if(state.view==='dashboard') renderDashboard();
    else if(state.view==='campaigns') renderCampaigns();
    else if(state.view==='characters') renderCharacters();
    else if(state.view==='rules') renderTools();
    else if(state.view==='table') {
      if(state.activeCampaign) renderCampaignDetail(state.activeCampaign);
      else { const active=state.campaigns.filter(c=>c.status!=='archived'); $('#view-root').innerHTML=`${pageHeading('MESA DIGITAL','Escolha uma campanha','Abra uma mesa para acessar mensagens, participantes e arquivos.')}<div class="card-grid">${active.map(c=>`<article class="campaign-card"><div class="card-symbol">◈</div><h3>${escapeHtml(c.title)}</h3><p class="card-description">${escapeHtml(c.description||'Campanha em andamento.')}</p><button class="btn btn-secondary btn-block" data-action="open-campaign" data-id="${c.id}">ABRIR MESA</button></article>`).join('')}</div>${active.length?'':emptyState('◈','Nenhuma mesa ativa','Crie uma campanha ou entre usando um convite.','<button class="btn btn-primary" data-action="new-campaign">CRIAR CAMPANHA</button>')}`; }
    }
  }

  document.addEventListener('click', async event => {
    if (document.body.classList.contains('mobile-menu-open') && !event.target.closest('#sidebar, #menu-toggle')) {
      $('#sidebar').classList.remove('open');
      document.body.classList.remove('mobile-menu-open');
    }
    const masterWorkspaceAction=event.target.closest('[data-master-action]');
    if(masterWorkspaceAction){await handleMasterWorkspaceAction(masterWorkspaceAction);return;}
    const ruleAction=event.target.closest('[data-rule-action]');
    if(ruleAction){if(ruleAction.dataset.ruleAction==='cast-ritual')openRitualCastingTool();else if(ruleAction.dataset.ruleAction==='resolve-attack')await openAttackResolutionTool();else if(ruleAction.dataset.ruleAction==='master-workspace')openMasterWorkspace();return;}
    const ruleTool=event.target.closest('[data-rule-tool]');
    if(ruleTool){openRuleRecordTool(ruleTool.dataset.ruleTool);return;}
    const viewButton=event.target.closest('[data-view]');
    if(viewButton){navTo(viewButton.dataset.view);return;}
    const actionButton=event.target.closest('[data-action]'); if(!actionButton)return;
    const {action,id}=actionButton.dataset;
    try {
      if(action==='new-campaign') showNewCampaignModal();
      else if(action==='join-campaign') showJoinCampaignModal();
      else if(action==='new-character') showCharacterModal(null,actionButton.dataset.campaign||null);
      else if(action==='edit-character'){const character=state.characters.find(c=>c.id===id);if(character)showCharacterModal(character);}
      else if(action==='close-modal') closeModal();
      else if(action==='open-campaign'){const campaign=state.campaigns.find(c=>c.id===id);if(campaign){state.activeCampaign=campaign;state.view='table';renderCampaignDetail(campaign);$$('.nav-item').forEach(n=>n.classList.toggle('active',n.dataset.view==='table'));$('#breadcrumb-current').textContent='MESA DIGITAL';}}
      else if(action==='copy-invite'){await navigator.clipboard.writeText(actionButton.dataset.code);toast('Código copiado!');}
      else if(action==='toggle-archive') toggleArchive(id,actionButton.dataset.status);
      else if(action==='download-asset') downloadAsset(actionButton.dataset.path);
      else if(action==='roll-dice'){if(state.activeCampaign)rollDice(state.activeCampaign);}
      else if(action==='combat-start'){if(state.activeCampaign)startCombat(state.activeCampaign);}
      else if(action==='combat-next'){await advanceCombatTurn();}
      else if(action==='combat-adjust'){openCombatAdjustment();}
      else if(action==='combat-end'){await finishCombat();}
      else if(action==='new-note'){openCampaignNoteModal(id);}
      else if(action==='delete-note'){await deleteCampaignNote(id);}
      else if(action==='new-encounter'){await openStructuredEncounterModal(id);}
      else if(action==='spend-encounter-action'){await spendStructuredEncounterAction(id,actionButton.dataset.actionType);}
      else if(action==='combat-maneuver'){await openCombatManeuverTool(id);}
      else if(action==='next-encounter-turn'){await advanceStructuredEncounter(id);}
      else if(action==='adjust-encounter-combatant'){openStructuredCombatAdjustment(id);}
      else if(action==='finish-encounter'){await finishStructuredEncounter(id);}
      else if(action==='open-roll-selector'){const c=state.campaigns.find(x=>x.status==='active');if(c){state.activeCampaign=c;rollDice(c);}else toast('Crie ou entre em uma campanha primeiro.','error');}
      else if(action==='open-combat-selector'){const c=state.campaigns.find(x=>x.status==='active');if(c){state.activeCampaign=c;startCombat(c);}else toast('Crie ou entre em uma campanha primeiro.','error');}
    } catch(error){toast(error.message||'Não foi possível concluir a ação.','error');}
  });

  async function logout() {
    try { if(state.realtime) await state.supabase.removeChannel(state.realtime); const {error}=await state.supabase.auth.signOut(); if(error)throw error; state.user=null;state.profile=null;state.campaigns=[];state.characters=[];state.activeCampaign=null;showAuth();toast('Sessão encerrada.'); }
    catch(error){toast(error.message,'error');}
  }

  async function init() {
    $('#auth-form').addEventListener('submit',handleAuth);
    $('#auth-toggle').addEventListener('click',()=>authMode(!state.isRegister));
    $('#logout-btn').addEventListener('click',logout);
    $('#menu-toggle').addEventListener('click',()=>{
      const open=!$('#sidebar').classList.contains('open');
      $('#sidebar').classList.toggle('open',open);
      document.body.classList.toggle('mobile-menu-open',open);
    });
    window.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&document.body.classList.contains('mobile-menu-open')){
        $('#sidebar').classList.remove('open');
        document.body.classList.remove('mobile-menu-open');
      }
    });
    $('#top-profile').addEventListener('click',()=>toast(`${state.profile?.display_name || 'Conta'} · ${state.user?.email || ''}`));
    window.addEventListener('online',()=>setConnection(true,'Conexão restabelecida'));
    window.addEventListener('offline',()=>setConnection(false,'Sem conexão com a internet'));
    if(!window.supabase?.createClient){setAuthMessage('Não foi possível carregar a biblioteca do Supabase. Verifique sua conexão com a internet.',true);setConnection(false,'Biblioteca indisponível');return;}
    if(!CONFIG.url || !CONFIG.publishableKey){setAuthMessage('Configure a URL e a publishable key em supabase-config.js.',true);setConnection(false,'Configuração pendente');return;}
    state.supabase=window.supabase.createClient(CONFIG.url,CONFIG.publishableKey,{auth:{autoRefreshToken:true,persistSession:true,detectSessionInUrl:true}});
    state.supabase.auth.onAuthStateChange((event,session)=>{
      if(session?.user && !state.user) setTimeout(()=>bootstrap(session.user).catch(err=>toast(err.message,'error')),0);
      if(!session?.user && state.user){state.user=null;showAuth();}
    });
    const {data,error}=await state.supabase.auth.getSession();
    if(error){setAuthMessage(error.message,true);return;}
    if(data.session?.user){try{await bootstrap(data.session.user);}catch(err){toast(err.message,'error');}}
    else {showAuth();setConnection(true,'Aguardando autenticação');}
  }

  document.addEventListener('DOMContentLoaded',init);
})();
