# RPG Mestre dos Magos — versão 2.0 (base funcional em expansão)

Aplicação web responsiva/PWA para organizar campanhas de RPG, fichas de personagens e mesas multiplayer. A interface usa a identidade visual Ocultismo Carmesim e a ficha original de duas páginas enviada pelo usuário.

## O que está disponível nesta versão

### Contas e campanhas
- Cadastro, confirmação de e-mail, login e logout pelo Supabase Auth.
- Perfis Mestre/Jogador.
- Criação de campanhas, convites por código/link, entrada de participantes e consulta de personagens associados.
- Eventos compartilhados e atualização em tempo real pelo Supabase Realtime.
- Compartilhamento privado de imagens, vídeos, áudios, PDFs e arquivos de texto pelo Storage.

### Ficha e criação de personagem
- Ficha de agente com o leiaute visual original das duas páginas fornecidas (assets `ordem-paranormal-ficha-1.webp` e `ordem-paranormal-ficha-2.webp`).
- Campos editáveis para identificação, atributos, perícias, recursos, ataques, rituais, inventário e descrição.
- Catálogo de 28 perícias com seus atributos-base, indicação de treinamento obrigatório, carga e necessidade de kit.
- Catálogo de 26 origens, com perícias concedidas e resumos funcionais dos poderes.
- Três classes: Combatente, Especialista e Ocultista.
- Quinze trilhas (cinco por classe), com quatro marcos resumidos por trilha.
- Poderes de classe selecionáveis nos marcos de progressão: 19 de Combatente, 10 de Especialista e 16 de Ocultista.
- Atributos, PV, PE, SAN, círculos de ritual, limite de PE por turno, progressão por NEX, aumentos de atributo e treinamento calculados pela ficha.
- Validação central da criação/evolução antes de salvar: classe, origem, NEX, atributos, trilha compatível, poderes de classe liberados, perícias, Perito, aprimoramentos e Versatilidade.
- Versatilidade do NEX 50% para as três classes, com seleção de poder da própria classe ou primeira habilidade de outra trilha da mesma classe.
- Salvamento dos dados de regras no JSONB `skills` e do inventário no JSONB `inventory` da tabela `rmm_characters`.

### Rolagens e combate
- Clique em uma perícia para rolar 1d20 por ponto do atributo-base e manter o maior resultado; atributo 0 usa 2d20 e mantém o menor.
- Soma do bônus de treinamento (+0, +5, +10 ou +15), dos modificadores preenchidos e dos benefícios aplicáveis implementados.
- Validação de treinamento obrigatório, Eclético do Especialista, Engenhosidade e Perito quando elegíveis.
- Ataque Especial do Combatente, com divisão do bônus entre teste de ataque e dano e custo de PE conforme o NEX.
- Rolagem de Iniciativa com base na perícia e no atributo do personagem.
- Rastreador rápido legado por eventos, preservado para compatibilidade.
- Encontros estruturados persistidos em `rmm_encounters` e `rmm_encounter_combatants`, com iniciativa automática de personagens vinculados, ordem de turnos, rodadas, PV, defesa, condições, avanço de turno e encerramento. As alterações de Mestre são sincronizadas por Realtime.
- Caderno da investigação persistido em `rmm_campaign_notes`, com visibilidade de campanha, Mestre ou privada do autor; políticas RLS controlam leitura e escrita.

### Compêndio
- Consulta das classes, perícias, origens, trilhas, poderes e marcos de progressão.
- Índice de nomes de rituais por círculo e elemento, extraído da seção correspondente do PDF fornecido.
- Resumos de regras de conjuração, equipamentos, ameaças e preparação de sessão.
- Mapa dos capítulos e páginas do livro, acompanhado do estado de cobertura no aplicativo.

## Atualização de inventário e equipamentos — 24/12/2026

- O compêndio inclui um catálogo inicial pesquisável de armas, proteções, acessórios, itens operacionais, explosivos e itens paranormais, montado a partir das tabelas de equipamento conferidas no PDF fornecido. Ele ainda não representa todos os itens e modificações do capítulo.
- Ao escolher um item conhecido na lista do inventário da ficha, o formulário preenche categoria e espaços; armas também podem preencher a primeira linha de ataque vazia com teste, dano, crítico, alcance e tipo de dano.
- A capacidade de carga é calculada pela Força: 2 espaços com Força 0 e 5 espaços por ponto de Força nos demais casos. Itens com bônus de capacidade, como a mochila militar catalogada, aumentam o limite.
- A ficha apresenta espaços usados, capacidade, espaços restantes, patente, limite de categoria e estado de sobrecarga. A sobrecarga aplica os modificadores de carga às rolagens das perícias marcadas pelo sistema, além das penalidades de Defesa e deslocamento exibidas no resumo.
- O salvamento bloqueia cargas acima do dobro da capacidade; limites de categoria são apresentados como avisos para permitir arbitragem do Mestre.
- O motor inclui um avaliador de fórmula de dano que multiplica dados em críticos sem multiplicar bônus fixos. A resolução completa de ataques e condições segue pendente na etapa de combate.

## O que ainda não está completo

Esta versão **não implementa 100% do livro** e não deve ser apresentada como um automatizador oficial ou integral de Ordem Paranormal RPG. O compêndio e o motor já cobrem os elementos estruturais principais descritos acima, mas ainda há conteúdos que exigem implementação e verificação individual:

- Efeitos, aprimoramentos, custos, execuções, alcances, durações e resistências de cada ritual; o aplicativo contém um índice de nomes, não as fichas completas de todos os rituais.
- Catálogo integral de armas, proteções, itens, equipamentos, itens amaldiçoados e modificações, além de requisitos, custos e efeitos individuais.
- Blocos de estatísticas completos de todas as ameaças e perigos do bestiário.
- Todas as exceções, condições, ações, efeitos de poderes, habilidades de trilha, origens e interações especiais, inclusive quando dependem de decisão do mestre.
- Ferramentas completas de preparação do mestre, mapas táticos, tokens, pistas com visibilidade individual e exportação PDF/JSON/ZIP.

Os textos do compêndio são resumos funcionais redigidos para a aplicação. Não reproduzem integralmente capítulos, tabelas descritivas, fichas de ameaças, rituais ou artes do livro. Use o PDF da sua edição como referência final quando uma regra específica não estiver automatizada.

## Supabase 2.0

A migration incremental `supabase-v2-migration.sql` adiciona estruturas para versionamento do conjunto de regras, compêndio estruturado, encontros, combatentes e notas com visibilidade. Ela preserva as cinco tabelas iniciais e não apaga dados. A migration foi aplicada ao projeto Supabase conectado em 24/12/2026 e verificada: as cinco tabelas anteriores foram preservadas, as cinco novas tabelas estão criadas e com RLS ativo, e as três tabelas de campanha foram adicionadas ao Realtime.

## Configuração Supabase

O projeto já aponta para o Supabase informado pelo usuário usando uma publishable key no frontend. Nunca coloque uma `service_role` ou `secret key` em arquivos enviados ao navegador.

O banco utilizado contém as tabelas `rmm_profiles`, `rmm_campaigns`, `rmm_campaign_members`, `rmm_characters` e `rmm_campaign_events`, com RLS, funções auxiliares, convite por RPC, Storage privado e Realtime. A ficha expandida guarda seus campos estruturados em JSONB, portanto esta expansão não exige migration de banco.

Em **Authentication → URL Configuration**, configure a URL publicada como Site URL e Redirect URL. Para uso público, revise as políticas RLS, confirmação de e-mail, limites de armazenamento e teste com duas contas distintas em dois dispositivos.

## Executar localmente

Não abra o arquivo com `file://`. A partir desta pasta, execute:

```bash
python -m http.server 8000
```

Abra `http://localhost:8000` no navegador.

## Arquivos principais

- `index.html`: estrutura da aplicação.
- `styles.css`: interface responsiva.
- `app.js`: autenticação, campanhas, ficha, rolagens, ferramentas e compêndio.
- `rmm-rules.js`: motor de regras e progressão.
- `rmm-content.js`: resumos de trilhas/poderes, catálogo de rituais e referências por capítulo.
- `supabase-config.js`: URL e publishable key pública.
- `supabase-schema.sql`: estrutura inicial do banco, RLS, RPC e Storage.
- `sw.js`: cache e suporte offline da estrutura estática.

## Testes e implantação

Os testes automatizados em `tests/` verificam a consistência dos catálogos locais, rolagens, progressão, validação de personagens, cálculo de carga, limites de patente, fórmula de dano e integração do inventário na ficha. Também foram executados `node --check` nos arquivos JavaScript e verificações de configuração/arquivos estáticos. Não foi realizado teste ponta a ponta com duas contas reais, e não foram validados todos os fluxos de permissão com sessões reais. A configuração do projeto Vercel foi ajustada para hospedagem estática e Node.js 22, mas esta versão ainda precisa de envio dos arquivos e criação do deployment para ficar online.


## Versão 2.0

A tela inicial utiliza uma ilustração original de sala de investigação paranormal; o personagem pessoal do usuário não é usado como fundo. A mesa agora também tem caderno de investigação e encontros estruturados persistidos e sincronizados pelo Supabase. Consulte `VERSION-2.0.md` e `tests/README.md` para escopo e verificações.


## V2.2 — integração incremental de regras e ferramentas

### Funcionalidades integradas no código

- Motor de criação de personagem com validação central de classe, origem, NEX, atributos, trilha, poderes nos marcos, perícias, treinamento e Versatilidade.
- Rolagens de perícia e testes comuns, opostos e estendidos; tabela de DTs e cálculo de resistência.
- Inventário com quantidade, categoria, espaços, modificações conhecidas, capacidade por Força, mochila, patente e alertas de sobrecarga.
- Catálogo estrutural inicial de armas, munições, proteções, acessórios, explosivos, itens operacionais e paranormais.
- Resolução de ataques a partir de arma do inventário: atributo/perícia, proficiência, bônus, comparação com Defesa, crítico, dano e mitigação registrada para resistências, imunidades e vulnerabilidades. A aplicação ao alvo requer encontro ativo e permissão do Mestre.
- Ferramenta de conjuração que confere acesso básico a círculo, PE disponível e limite por turno, registra o custo informado e desconta PE. O custo, aprimoramentos e efeitos devem ser conferidos/informados conforme o ritual específico; o catálogo de 85 entradas ainda é referencial.
- Encontros persistidos em `rmm_encounters` e `rmm_encounter_combatants`: iniciativa, participantes, ameaças, PV, Defesa, condições, turnos, rodadas, manobras e encerramento.
- Economia de ações de turno com ação padrão, movimento, ação completa, ações livres e reações registradas.
- Painel do Mestre com registros de ameaças, NPCs, cenas, pistas e missões; publicação separada de payload público, evitando expor notas privadas/segredos dos registros completos.
- Realtime para atualizações das tabelas operacionais da campanha.

### Supabase V2.1/V2.2

As migrations incrementais são `supabase-v2-1-mestre.sql` e `supabase-v2-2-reveals.sql`. Foram aplicadas ao projeto Supabase conectado e verificadas por consulta: 16 tabelas `rmm_*`, todas com RLS habilitado. As tabelas novas de ameaças, NPCs, cenas, pistas, missões e revelações foram adicionadas ao Realtime. Os dados preexistentes de perfis, campanhas, participantes, fichas, eventos e Storage foram preservados.

### Limitações conhecidas — não declarar o livro integralmente implementado

- O PDF tem 330 páginas físicas, mas é digitalizado como imagens. A extração de texto indexada nesta execução cobriu somente parte do conteúdo; não foi concluída uma transcrição integral página a página. Regras, tabelas, habilidades, rituais e ameaças devem ser conferidos com as páginas originais ainda não catalogadas.
- Classes, origens, trilhas e poderes têm conteúdo de referência/resumo; nem todos os efeitos individuais foram codificados como automações.
- O catálogo de rituais contém nomes/referências e validações gerais. Custos, execuções, resistências, aprimoramentos, duração e efeitos individuais ainda não estão todos cadastrados/automatizados.
- O catálogo de equipamentos é inicial. Algumas modificações têm efeitos representados como metadados que ainda exigem integração operacional específica (por exemplo, blindagem, silenciador, mira e efeitos especiais de armas/itens).
- A resolução de ataque e mitigação cobre casos comuns, mas não substitui regras específicas de cada arma, habilidade, condição, cobertura, alcance, ação de defesa ou situação especial.
- A ferramenta de conjuração exige que o custo seja informado pelo usuário e não simula todos os efeitos de cada ritual.
- Ameaças podem ser cadastradas manualmente e adicionadas aos encontros; o bestiário original completo não foi importado. Habilidades especiais das ameaças ainda exigem integração. O painel já resolve testes opostos de Luta para manobras e aplica condições simples, mas deslocamento no mapa, desarme do inventário e duração de efeitos ainda exigem intervenção do Mestre.
- Ações de combate e manobras têm helpers de regra, mas nem todos os resultados alteram automaticamente posição, inventário, condições e efeitos contínuos. Mapa tático, tokens e posicionamento ainda não estão implementados.
- O painel do Mestre tem CRUD e compartilhamento básico. Não existe ainda sistema completo de ficha de investigação, descoberta individual de pistas por personagem, gerador de missões automatizado ou automação de todas as regras narrativas/interlúdios.
- Testes unitários não substituem teste visual no navegador, testes ponta a ponta nem teste multiplayer com duas contas reais em dois dispositivos. Estes testes não foram concluídos nesta entrega.
- O Supabase Security Advisor ainda aponta o uso intencional da RPC `rmm_join_campaign` como `SECURITY DEFINER` executável por usuários autenticados e a opção de proteção contra senhas comprometidas desativada. Rever antes de uso público.
- A Vercel continua sem deployment, conforme solicitado.

### Verificação nesta entrega

Executar `node --check app.js`, `node --check rmm-rules.js`, `node --check rmm-content.js` e `node --test tests/*.test.js`. Os testes automatizados cobrem as regras puras e verificações estáticas de integração; não provam a operação em navegador com usuários reais.
