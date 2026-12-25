# RPG Mestre dos Magos — V2.0 (base funcional em expansão)

## Alterações desta entrega
- A tela de entrada utiliza uma ilustração original de investigação paranormal em vermelho, preto e dourado envelhecido. A imagem do personagem pessoal não é usada como fundo.
- Identidade da aplicação, manifesto PWA e cache offline atualizados para 2.0.0.
- `vercel.json` define hospedagem estática, cabeçalhos de segurança básicos e cache moderado para assets.
- A migration incremental `supabase-v2-migration.sql` cria versionamento de regras, compêndio estruturado, encontros, combatentes e anotações com visibilidade. Preserva tabelas e dados existentes.
- O caderno de investigação está ligado a `rmm_campaign_notes`, com notas de campanha, Mestre e privadas do autor, protegidas por RLS.
- Encontros estruturados estão ligados a `rmm_encounters` e `rmm_encounter_combatants`: inclusão de personagens e ameaças/NPCs customizados, rolagem de iniciativa, ordem de turnos, rodadas, PV, condições, avanço de turno e encerramento.
- Realtime acompanha mudanças de notas, encontros e combatentes na campanha.

## Escopo que ainda exige desenvolvimento
Esta entrega não representa a implementação integral do livro. Ainda faltam a automação individual de todas as habilidades de classe/origem/trilha, os efeitos e aprimoramentos completos de cada ritual, o catálogo detalhado de armas/proteções/equipamentos e suas regras, os blocos completos de ameaças e perigos, além de sistemas avançados de investigação, mapa tático, tokens, NPCs e ferramentas completas de preparação do Mestre. Conteúdos sujeitos a arbitragem do Mestre não devem ser automatizados como decisões rígidas.

O material do livro serve como referência para implementar mecânicas com descrições próprias; o aplicativo não reproduz integralmente capítulos, fichas de ameaças, textos ou ilustrações protegidos.

## Verificações realizadas
- `node --check app.js`, `rmm-rules.js` e `rmm-content.js`.
- `node --test tests/*.test.js`: 16 testes aprovados (catálogos, rolagens, progressão, validação de atributos, recursos derivados e integrações estáticas).
- Estrutura V2 do Supabase aplicada e consultada: cinco novas tabelas com RLS; tabelas de encontros, combatentes e notas na publicação Realtime; os dados antigos foram preservados.
- Ainda falta teste ponta a ponta com duas ou mais contas, incluindo permissões de Mestre/Jogador, sessão real e dispositivos diferentes.
- O projeto Vercel foi configurado, mas não recebeu deployment.

## 24/12/2026 — etapa 1 do plano de integração
- A validação da criação/evolução de personagem foi centralizada em `RMM_RULES.validateCharacterBuild` e conectada ao fluxo de salvamento.
- A validação cobre requisitos básicos de classe/origem/NEX, distribuição de atributos, trilha compatível, poderes de classe nos marcos, escolhas de perícias, Perito, treinamento e Versatilidade.
- A suíte da etapa inicial passou de 8 para 10 testes; os dois novos cenários cobrem uma ficha inicial válida e rejeição de escolhas incompatíveis.
- Esta é uma entrega parcial da etapa 1, não a conclusão do motor de regras. Regras específicas ainda precisam ser conferidas individualmente com o livro e testes de ponta a ponta.


## Entrega incremental — inventário e equipamentos

**Incluído:** catálogo estrutural inicial de equipamentos; cálculo de carga com Força e mochila militar; limites de itens por patente; resumo de inventário na ficha; autopreenchimento de categoria/espaços e transferência de estatísticas básicas de armas para a ficha de ataques; penalidade de sobrecarga integrada às perícias marcadas; parser/rolador de dano com crítico aplicado aos dados; cobertura automatizada com testes unitários.

**Não declarar concluído:** catálogo completo de equipamentos e modificações; todos os efeitos de cada item; ataque/defesa automatizados ponta a ponta; sincronização de todo inventário como entidades independentes entre participantes.


## Atualização incremental V2.2 — 24/12/2026

A versão inclui agora resolução de ataque, mitigação, formulário de conjuração com desconto de PE, inventário com quantidades/modificações, economia de ações e manobras em encontros, além do painel do Mestre com ameaças/NPCs/cenas/pistas/missões e revelações de conteúdo. Consulte `README.md` para o estado exato e limitações. Não é a implementação integral do livro nem uma versão publicada.


A suíte automatizada de regras e integração estática desta revisão passou com 44 testes aprovados.
