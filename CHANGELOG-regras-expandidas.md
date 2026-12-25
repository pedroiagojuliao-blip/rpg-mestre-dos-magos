# Expansão de regras — 20/12/2026

- Motor de regras separado em `rmm-rules.js`.
- Conteúdo funcional separado em `rmm-content.js`.
- 28 perícias com atributo-base e flags de somente treinada, carga e kit.
- 26 origens com perícias associadas e resumo do poder.
- 3 classes com progressão, habilidades de classe e seleção por NEX.
- 15 trilhas e 60 marcos resumidos (quatro por trilha).
- 45 poderes de classe com resumos funcionais (19 Combatente, 10 Especialista, 16 Ocultista).
- Versatilidade no NEX 50% para as três classes.
- Atualização de validações de criação e progressão, inclusive seleção dos poderes liberados.
- Catálogo referencial de rituais por círculo/elemento.
- Novas seções de compêndio: livro, rituais, equipamentos, ameaças e ferramentas do mestre.
- Rolagem ajustada para seguir o teste básico: d20 por ponto do atributo-base, escolhendo o maior; o bônus de perícia é somado ao resultado. Atributo 0 usa a regra específica de dois dados e escolha do menor.
- Removida a interpretação não confirmada de bônus múltiplos de 20 como dados extras; os campos Treino e Outros agora entram como modificadores numéricos somados ao resultado.
- Cache PWA atualizado para renovar os arquivos da expansão.

Limite conhecido: a expansão não cadastra o texto/efeitos completos de cada ritual, todo o equipamento ou o bestiário completo, e não automatiza todas as exceções do livro.

## 24/12/2026 — etapa 1: validação central da criação de personagens
- Adicionada `validateCharacterBuild` ao motor de regras para validar classe, origem, NEX, distribuição de atributos, compatibilidade da trilha, poderes liberados, perícias obrigatórias/adicionais, escolhas de Perito, aprimoramentos de treinamento e Versatilidade.
- O salvamento da ficha agora consulta essa validação central antes de gravar no Supabase; a primeira inconsistência impede o salvamento e apresenta uma mensagem objetiva.
- Acrescentados testes automatizados para uma criação inicial válida e para combinações incompatíveis.
- Não houve alteração no schema do Supabase nesta etapa: a validação ocorre antes da gravação e usa os campos JSONB já existentes.


## 24/12/2026 — Inventário e equipamentos

- Catálogo estrutural inicial no compêndio e lista de sugestões no formulário.
- Carga calculada a partir da Força; mochila militar concede bônus de capacidade.
- Resumo de espaços usados, livres, sobrecarga, patente e limites por categoria.
- Sobrecarga aplicada automaticamente a perícias marcadas como afetadas por carga.
- Escolher uma arma pode preencher a primeira linha de ataque vazia na ficha.
- Motor de dano aceita fórmulas de dados e trata o multiplicador crítico sobre os dados, mantendo bônus fixos fora do multiplicador.
- Itens ainda não conferidos permanecem editáveis, sem serem rotulados como oficiais/completos.


## 24/12/2026 — consolidação V2.2

- Adicionados testes e cálculos para DTs, testes comuns/opostos/estendidos, ajuda, resistência, ataque/crítico/dano, mitigação, conjuração, modificações e manobras.
- A ficha ganhou quantidade e modificações por item no inventário, com validação de compatibilidade.
- Ferramentas de ataque e conjuração foram ligadas à campanha e ao histórico, com aplicação de dano no encontro quando autorizada.
- O combate estruturado ganhou registro da economia de ações por turno e reset ao passar para o próximo combatente.
- O painel do Mestre grava ameaças, NPCs, cenas, pistas e missões em tabelas com RLS e publica apenas payload separado e selecionado para jogadores.
- Banco verificado com 16 tabelas `rmm_*`, todas com RLS; as novas tabelas operacionais do Mestre participam do Realtime.
- Service worker atualizado para invalidar o cache anterior.
- O painel de combate agora oferece rolagem oposta de Luta para manobras (agarrar, derrubar, desarmar, empurrar, atropelar e fintar); aplica condições simples e registra efeitos como distância empurrada.
- A resolução de ataque permite ajustar a fórmula de dano para armas que têm alternativas de uso.
- A suíte automatizada desta versão contém 44 testes, incluindo cobertura de integração estática. Não substitui os testes ponta a ponta com contas/dispositivos reais.
