/* Conteúdo estruturado e resumos originais do compêndio RMM.
   Nomes e marcos conferidos no livro fornecido; não substitui o texto integral do livro. */
(() => {
  'use strict';
  const trails = {
    combatente: [
      {name:'Aniquilador',concept:'Especialista em causar dano com uma arma favorita.',features:[
        ['A Favorita','10%','Escolhe uma arma favorita e reduz em uma categoria o custo de espaço para carregá-la.'],
        ['Técnica Secreta','40%','A arma favorita melhora novamente de categoria; permite investir PE para aplicar manobras e efeitos especiais nos ataques com ela.'],
        ['Técnica Sublime','65%','Aprimora a arma favorita com uma opção ofensiva: ampliar a margem de ameaça ou atravessar parte da resistência do alvo.'],
        ['Máquina de Matar','99%','A arma favorita alcança sua forma definitiva, melhorando a ameaça crítica e acrescentando um dado de dano.']]},
      {name:'Comandante de Campo',concept:'Liderança e coordenação de aliados durante o combate.',features:[
        ['Inspirar Confiança','10%','Como reação e gastando PE, permite que um aliado próximo refaça um teste recém-realizado.'],
        ['Estrategista','40%','Coordena aliados próximos com uma ação padrão e PE, concedendo deslocamento adicional no turno seguinte.'],
        ['Brecha na Guarda','65%','Quando um aliado acerta um alvo, pode gastar PE e usar uma reação para abrir uma oportunidade de ataque corpo a corpo contra esse mesmo alvo.'],
        ['Oficial Comandante','99%','Uma ordem de alto custo concede uma ação padrão adicional aos aliados alcançados no turno seguinte.']]},
      {name:'Guerreiro',concept:'Combate corpo a corpo, técnica e força física.',features:[
        ['Técnica Letal','10%','Aumenta a margem de ameaça dos ataques corpo a corpo.'],
        ['Revidar','40%','Após bloquear um ataque, pode gastar PE e uma reação para contra-atacar corpo a corpo.'],
        ['Força Opressora','65%','Ao acertar um ataque corpo a corpo, pode gastar PE para executar uma manobra; a margem de sucesso melhora o efeito de empurrar ou derrubar.'],
        ['Potência Máxima','99%','Dobra os bônus numéricos do Ataque Especial quando aplicado a ataques corpo a corpo.']]},
      {name:'Operações Especiais',concept:'Prontidão, precisão tática e ações adicionais.',features:[
        ['Iniciativa Aprimorada','10%','Recebe bônus na Iniciativa e mobilidade adicional no primeiro turno do combate.'],
        ['Ataque Extra','40%','Uma vez por rodada, pode gastar PE para realizar um ataque adicional depois de já ter atacado.'],
        ['Surto de Adrenalina','65%','Uma vez por rodada, pode gastar PE para obter uma ação adicional de movimento ou padrão, conforme a habilidade.'],
        ['Sempre Alerta','99%','Recebe uma ação padrão adicional no início de cada cena de ação.']]},
      {name:'Tropa de Choque',concept:'Resistência, proteção de aliados e sobrevivência.',features:[
        ['Casca Grossa','10%','Aumenta os PV máximos conforme o NEX e melhora a absorção de dano ao bloquear.'],
        ['Cai Dentro','40%','Pode intervir quando um inimigo próximo ataca um aliado, tornando-se o alvo do ataque se cumprir as condições da habilidade.'],
        ['Duro de Matar','65%','Usa uma reação e PE para reduzir dano recebido; em NEX elevado, a proteção também alcança dano paranormal.'],
        ['Inquebrável','99%','Enquanto estiver ferido, recebe bônus defensivos e resistência; mesmo em condição crítica, pode continuar agindo nos limites da habilidade.']]}
    ],
    especialista: [
      {name:'Atirador de Elite',concept:'Precisão, armas de longo alcance e disparos decisivos.',features:[
        ['Mira de Elite','10%','Recebe proficiência com armas de fogo de longo alcance e soma Intelecto ao dano com elas.'],
        ['Disparo Letal','40%','Ao mirar, pode gastar PE para ampliar a margem de ameaça do próximo ataque.'],
        ['Disparo Impactante','65%','Com arma de fogo de alto calibre, pode gastar PE para realizar manobras à distância por meio de um disparo.'],
        ['Atirar para Matar','99%','Um acerto crítico com a arma adequada causa o dano máximo previsto pela habilidade, em vez de rolar os dados de dano.']]},
      {name:'Infiltrador',concept:'Furtividade, infiltração e neutralização de alvos.',features:[
        ['Ataque Furtivo','10%','Uma vez por rodada, ao acertar um alvo desprevenido ou em condição favorável, pode gastar PE para acrescentar dados de dano; a quantidade cresce com os marcos da trilha.'],
        ['Gatuno','40%','Aprimora Atletismo e Crime e permite deslocar-se enquanto se esconde sem a penalidade usual.'],
        ['Assassinar','65%','Analisa um alvo próximo e prepara um ataque furtivo devastador; o alvo pode resistir ao efeito incapacitante.'],
        ['Sombra Fugaz','99%','Pode gastar PE para evitar a penalidade de Furtividade normalmente causada por uma ação chamativa.']]},
      {name:'Médico de Campo',concept:'Primeiros socorros, tratamento e resgate durante missões.',features:[
        ['Paramédico','10%','Executa uma cura emergencial em aliado adjacente, gastando PE; pode investir PE adicional para recuperar mais PV.'],
        ['Equipe de Trauma','40%','Pode gastar PE e uma ação padrão para remover uma condição negativa de um aliado próximo, exceto as limitações indicadas pela regra.'],
        ['Resgate','65%','Aprimora o deslocamento para alcançar aliados feridos e oferece proteção temporária ao tratar ou remover condições.'],
        ['Reanimação','99%','Uma vez por missão, pode tentar trazer de volta um personagem que morreu na cena, respeitando as restrições da habilidade.']]},
      {name:'Negociador',concept:'Influência social, motivação e rede de contatos.',features:[
        ['Eloquência','10%','Usa uma ação completa e PE para influenciar a atitude de um ou mais alvos por meio de um teste social resistido.'],
        ['Discurso Motivador','40%','Com uma ação padrão e PE, concede bônus expressivo nos testes de um aliado por uma cena; a melhoria cresce em NEX mais alto.'],
        ['Eu Conheço um Cara','65%','Uma vez por missão, aciona um contato para solicitar um favor coerente com a rede de relações do personagem.'],
        ['Truque de Mestre','99%','Pode reproduzir uma habilidade que tenha observado, pagando os custos e respeitando as restrições estabelecidas pela habilidade.']]},
      {name:'Técnico',concept:'Manutenção, improviso e domínio de equipamentos.',features:[
        ['Inventário Otimizado','10%','Soma Intelecto à capacidade de carga.'],
        ['Remendão','40%','Conserta um equipamento adjacente e remove a condição quebrado; também facilita o transporte de itens gerais.'],
        ['Improvisar','65%','Monta temporariamente um item geral com uma ação completa e gasto de PE; o objeto dura até o fim da cena.'],
        ['Preparado para Tudo','99%','Com uma ação de movimento e PE, recupera um item geral previamente preparado, respeitando a categoria e o custo.']]}
    ],
    ocultista: [
      {name:'Conduíte',concept:'Alcance, velocidade e interferência em rituais.',features:[
        ['Ampliar Ritual','10%','Ao conjurar, gasta PE para aumentar o alcance em uma categoria ou dobrar a área de efeito.'],
        ['Acelerar Ritual','40%','Uma vez por rodada, pode gastar PE adicional para conjurar um ritual como ação livre, respeitando suas condições.'],
        ['Anular Ritual','65%','Quando é alvo de um ritual, pode gastar PE e disputar um teste de Ocultismo para tentar anulá-lo.'],
        ['Canalizar o Medo','99%','Aprende um ritual adicional associado ao domínio do Medo.']]},
      {name:'Flagelador',concept:'Transforma dor e vitalidade em combustível paranormal.',features:[
        ['Poder do Flagelo','10%','Pode pagar o custo de PE de rituais com PV, em proporção agravada; PV gastos dessa forma não são recuperados normalmente.'],
        ['Abraçar a Dor','40%','Como reação e gastando PE, reduz dano não paranormal recebido.'],
        ['Absorver Agonia','65%','Ao derrubar inimigos com rituais, converte parte do resultado em recursos temporários, dentro do limite da habilidade.'],
        ['Medo Tangível','99%','Aprende um ritual adicional associado ao domínio do Medo.']]},
      {name:'Graduado',concept:'Conhecimento amplo e domínio de repertório ritualístico.',features:[
        ['Saber Ampliado','10%','Aprende rituais adicionais quando alcança novos círculos, sem consumir o limite normal de rituais conhecidos previsto pela habilidade.'],
        ['Grimório Ritualístico','40%','Mantém um grimório com rituais adicionais e capacidade relacionada ao Intelecto; o conteúdo pode crescer ao alcançar novos círculos.'],
        ['Rituais Eficientes','65%','Aumenta a DT para resistir aos rituais conjurados pelo personagem.'],
        ['Conhecendo o Medo','99%','Aprende um ritual adicional associado ao domínio do Medo.']]},
      {name:'Intuitivo',concept:'Resistência mental e controle da influência paranormal.',features:[
        ['Mente Sã','10%','Melhora a resistência contra efeitos que afetam a mente e a sanidade.'],
        ['Presença Poderosa','40%','Amplia o limite de PE que pode gastar por turno especificamente para conjurar rituais.'],
        ['Inabalável','65%','Aumenta a resistência contra dano mental e paranormal e pode neutralizar determinados efeitos ao resistir.'],
        ['Presença do Medo','99%','Aprende um ritual adicional associado ao domínio do Medo.']]},
      {name:'Lâmina Paranormal',concept:'Combina conjuração e combate corpo a corpo.',features:[
        ['Lâmina Maldita','10%','Aprende Amaldiçoar Arma, reduz seu custo e pode usar Ocultismo em testes de ataque com a arma amaldiçoada, conforme a habilidade.'],
        ['Gladiador Paranormal','40%','Acertos corpo a corpo com a arma preparada geram PE temporários, limitados e com duração definida pela habilidade.'],
        ['Conjuração Marcial','65%','Uma vez por rodada, integra a conjuração de um ritual a um ataque corpo a corpo mediante gasto adicional de PE.'],
        ['Lâmina do Medo','99%','Aprende um ritual adicional associado ao domínio do Medo.']]}
    ]
  };
  const classPowerSummaries = {
    combatente: {
      'Armamento Pesado':'Concede proficiência com armas pesadas; exige Força 2.',
      'Artista Marcial':'Melhora o dano desarmado e sua letalidade; os dados de dano aumentam em marcos de NEX.',
      'Ataque de Oportunidade':'Permite reagir quando um inimigo sai voluntariamente de um espaço adjacente, realizando um ataque corpo a corpo mediante PE.',
      'Combater com Duas Armas':'Permite atacar com duas armas em uma mesma ação, com penalidade nos testes; exige Agilidade 3 e treinamento adequado.',
      'Combate Defensivo':'Ao atacar, pode adotar postura defensiva, penalizando os próprios ataques para receber bônus de Defesa.',
      'Golpe Demolidor':'Ao quebrar ou atacar um objeto, pode gastar PE para acrescentar dados de dano do mesmo tipo da arma; exige Força e treinamento em Luta.',
      'Golpe Pesado':'Aumenta em um dado o dano de armas corpo a corpo.',
      'Incansável':'Uma vez por cena, gasta PE para realizar uma ação adicional de investigação baseada em Força ou Agilidade.',
      'Presteza Atlética':'Em um teste para facilitar a investigação, pode usar Força ou Agilidade no lugar do atributo normal; um aliado próximo também pode aproveitar o sucesso.',
      'Proteção Pesada':'Concede proficiência com proteções pesadas; exige NEX 30%.',
      'Reflexos Defensivos':'Concede bônus à Defesa e a testes de resistência; exige Agilidade 2.',
      'Saque Rápido':'Permite sacar ou guardar itens como ação livre e agiliza recarga em condições específicas; exige treinamento em Iniciativa.',
      'Segurar o Gatilho':'Ao acertar com arma de fogo, pode continuar atacando o mesmo alvo ao investir PE crescentes; exige NEX 60%.',
      'Sentido Tático':'Analisa o ambiente para receber bônus defensivos e de resistência até o fim da cena; exige Intelecto 2, Percepção e Tática treinadas.',
      'Tanque de Guerra':'Melhora a Defesa e a resistência concedidas por proteção pesada; exige Proteção Pesada.',
      'Tiro Certeiro':'Soma Agilidade ao dano com armas de disparo e reduz penalidades contra alvos em combate corpo a corpo; exige Pontaria treinada.',
      'Tiro de Cobertura':'Dispara para restringir o movimento de um alvo, usando um teste de Pontaria resistido por Vontade.',
      'Transcender':'Escolhe um poder paranormal sem receber o aumento de Sanidade normalmente associado ao NEX; pode ser escolhido mais de uma vez.',
      'Treinamento em Perícia':'Escolhe duas perícias para treinar; pode ser repetido e interage com os marcos de Veterano e Expert.'
    },
    especialista: {
      'Artista Marcial':'Melhora o dano desarmado e eleva o dado de dano em marcos de NEX.',
      'Balística Avançada':'Concede proficiência com armas de fogo táticas e bônus no dano com elas.',
      'Conhecimento Aplicado':'Pode gastar PE para usar Intelecto como atributo-base de uma perícia, exceto Luta e Pontaria; exige Intelecto 2.',
      'Hacker':'Recebe bônus em Tecnologia para invadir sistemas e reduz o tempo necessário; exige Tecnologia treinada.',
      'Mãos Rápidas':'Pode gastar PE para realizar um teste de Crime como ação livre; exige Agilidade 3 e Crime treinada.',
      'Mochila de Utilidades':'Reduz a categoria e o espaço de um item escolhido, exceto armas.',
      'Movimento Tático':'Pode gastar PE para ignorar penalidades de terreno difícil e escalar durante o deslocamento; exige Atletismo treinado.',
      'Na Trilha Certa':'Ao obter sucesso ao procurar pistas, pode gastar PE para receber bônus cumulativo no próximo teste.',
      'Nerd':'Uma vez por cena, consulta conhecimentos gerais com Atualidades para obter uma informação útil à situação.',
      'Ninja Urbano':'Concede proficiência com armas táticas de ataque corpo a corpo e de disparo.'
    },
    ocultista: {
      'Camuflar Ocultismo':'Oculta símbolos e sigilos e permite conjurar rituais sem componentes ou gestos mediante gasto adicional de PE.',
      'Criar Selo':'Permite fabricar selos de rituais conhecidos durante um interlúdio, pagando PE e respeitando o limite de selos.',
      'Envolto em Mistério':'Concede bônus em Enganação e Intimidação contra pessoas sem treinamento em Ocultismo, conforme o contexto.',
      'Especialista em Elemento':'Escolhe um elemento e aumenta a DT para resistir aos seus rituais.',
      'Ferramentas Paranormais':'Reduz a categoria de um item paranormal escolhido e facilita ativar itens paranormais sem pagar PE.',
      'Fluxo de Poder':'Permite manter dois efeitos sustentados de rituais simultaneamente, pagando cada custo separadamente.',
      'Guiado pelo Paranormal':'Uma vez por cena, gasta PE para realizar uma ação adicional de investigação.',
      'Identificação Paranormal':'Recebe bônus em Ocultismo para identificar criaturas, objetos ou rituais.',
      'Improvisar Componentes':'Uma vez por cena, usa uma ação completa e Investigação para encontrar objetos que sirvam como componentes ritualísticos.',
      'Intuição Paranormal':'Ao facilitar a investigação, soma Intelecto ou Presença ao teste, à sua escolha.',
      'Mestre em Elemento':'Escolhe um elemento e reduz o custo de PE dos rituais desse elemento; exige Especialista em Elemento e NEX 45%.',
      'Ritual Potente':'Soma Intelecto às rolagens de dano ou aos efeitos de cura de seus rituais; exige Intelecto 2.',
      'Ritual Predileto':'Escolhe um ritual conhecido e reduz seu custo de PE; a redução pode acumular com outras fontes.',
      'Tatuagem Ritualística':'Tatuagens reduzem o custo de rituais de alcance pessoal que tenham o próprio ocultista como alvo.',
      'Transcender':'Escolhe um poder paranormal sem receber o aumento de Sanidade normalmente associado ao NEX; pode ser escolhido mais de uma vez.',
      'Treinamento em Perícia':'Escolhe duas perícias para treinar; pode ser repetido e interage com os marcos de Veterano e Expert.'
    }
  };
  const originSummaries = {
    academico:'Formação teórica, pesquisa e investigação.', agente_saude:'Experiência em cuidado, leitura de pessoas e atendimento.', amnesico:'Memórias fragmentadas; escolha duas perícias.', artista:'Expressão criativa e capacidade de improviso.', atleta:'Condicionamento e coordenação corporal.', chef:'Prática culinária, resistência e trabalho sob pressão.', criminoso:'Vivência no submundo e técnicas clandestinas.', cultista:'Contato anterior com práticas ocultistas.', desgarrado:'Sobrevivência fora da estrutura social.', engenheiro:'Conhecimento técnico e solução de problemas.', executivo:'Gestão, negociação e organização.', investigador:'Observação e apuração de pistas.', lutador:'Treino de combate e reflexos.', magnata:'Recursos, influência e contatos.', mercenario:'Experiência profissional em conflitos.', militar:'Disciplina, armas e tática.', operario:'Trabalho manual e familiaridade com ferramentas.', policial:'Patrulhamento e percepção de risco.', religioso:'Fé, acolhimento e convicção.', servidor_publico:'Rotina institucional e serviço à comunidade.', teorico_conspiracao:'Pesquisa de conspirações e fenômenos ocultos.', ti:'Computação, sistemas e busca de informação.', trabalhador_rural:'Vida no campo, animais e exploração do ambiente.', trambiqueiro:'Fraude, disfarce e improvisação social.', universitario:'Estudo acadêmico e dedicação.', vitima:'Sobrevivência a um evento traumático.'
  };
  const originPowerSummaries = {
    academico:'Ao fazer um teste baseado em Intelecto, pode gastar 2 PE para receber +5 nesse teste.',
    agente_saude:'Quando você cura um personagem, acrescenta seu Intelecto ao total de PV recuperados.',
    amnesico:'Uma vez por sessão, pode tentar reconhecer pessoas ou lugares familiares com teste de Intelecto; o sucesso pode conceder PE temporários e uma informação útil.',
    artista:'Recebe +5 em testes de Presença com alguém que reconheça uma de suas obras; o mestre pode aceitar usos semelhantes em outros contextos.',
    atleta:'Em testes baseados em Força ou Agilidade, exceto Luta e Pontaria, pode gastar 2 PE para receber +5.',
    chef:'Durante um interlúdio, pode cozinhar para o grupo; quem comer recebe os benefícios de duas refeições, sem duplicar benefícios iguais.',
    criminoso:'Ao final de uma missão, pode separar um item encontrado para incluí-lo no próximo inventário, mesmo que ultrapasse o limite normal de itens.',
    cultista:'Começa com um poder paranormal à escolha, mas sua Sanidade inicial é reduzida à metade.',
    desgarrado:'Recebe +1 PV adicional para cada 5% de NEX.',
    engenheiro:'Escolhe uma ferramenta ou equipamento compatível como favorito; o benefício depende do tipo de item escolhido e das condições descritas na regra.',
    executivo:'Em testes relacionados a tarefas burocráticas ou documentação, pode gastar 2 PE para receber +5.',
    investigador:'Uma vez por cena, ao procurar pistas, pode gastar 1 PE para receber +5 no teste.',
    lutador:'Recebe +2 nas rolagens de dano de ataques corpo a corpo.',
    magnata:'Seu limite de crédito é considerado uma categoria acima do valor normal.',
    mercenario:'No primeiro turno de cada cena de ação, pode gastar 2 PE para receber uma ação padrão adicional.',
    militar:'Recebe +2 nas rolagens de dano com armas de fogo.',
    operario:'Escolhe uma arma simples ou tática que também funciona como ferramenta de trabalho; recebe bônus específicos ao usá-la como ferramenta ou arma.',
    policial:'Recebe +2 na Defesa.',
    religioso:'Recebe +5 em testes de Religião para acalmar alguém; ao conseguir, a pessoa recupera Sanidade conforme a regra da origem.',
    servidor_publico:'Ao ajudar outra pessoa em um teste, pode gastar 1 PE para aumentar em +2 o bônus que concede.',
    teorico_conspiracao:'Recebe resistência a dano mental igual ao seu Intelecto.',
    ti:'Quando tem acesso à internet, pode gastar 2 PE para substituir determinado teste de perícia por Tecnologia, conforme a situação e a decisão do mestre.',
    trabalhador_rural:'Pode gastar 2 PE para receber +5 em Adestramento ou Sobrevivência e ignora penalidades de deslocamento por terreno difícil.',
    trambiqueiro:'Pode gastar 2 PE para substituir um teste de perícia por um teste de Enganação.',
    universitario:'Recebe PE adicionais nos marcos ímpares de NEX e aumenta o limite de PE por turno conforme a progressão específica da origem.',
    vitima:'Recebe +1 SAN adicional para cada 5% de NEX.'
  };
  const coreMechanics = [
    {title:'Testes',text:'Role uma quantidade de d20 igual ao atributo-base e use o maior resultado. Some o grau de treinamento e demais modificadores aplicáveis.'},
    {title:'Atributo 0',text:'Role 2d20 e use o menor resultado. A condição de atributo 0 é uma regra própria e não deve ser confundida com uma penalidade de dados.'},
    {title:'Treinamento',text:'Os quatro graus são destreinado (+0), treinado (+5), veterano (+10) e expert (+15). Algumas perícias exigem treinamento.'},
    {title:'Bônus e penalidades',text:'O maior dado rolado recebe o bônus da perícia conforme o treinamento: +0, +5, +10 ou +15. Some também modificadores circunstanciais e efeitos de habilidades. Penalidades de carga e falta de kit são aplicadas quando a descrição da perícia determinar.'},
    {title:'Turnos e rodadas',text:'Em cenas de ação, cada personagem age em seu turno. A rodada termina quando todos agem; então começa a próxima.'},
    {title:'NEX e progressão',text:'O NEX vai de 5% a 99%. Habilidades de classe, trilha, aumentos de atributo e outros marcos são liberados nos valores indicados na progressão.'},
    {title:'Rituais',text:'O acesso aos círculos depende da classe Ocultista e do NEX. Custos, execução, alcance, alvo, duração e resistência são características próprias de cada ritual.'}
  ];

  const combatMechanics = [
    {title:'Teste de ataque',text:'Ataques corpo a corpo normalmente usam Luta; ataques à distância usam Pontaria. Compare o resultado com a Defesa do alvo. Se igualar ou superar a Defesa, o ataque acerta. O mestre pode aplicar modificadores de arma, habilidade e condição.',page:90},
    {title:'Dano de armas',text:'Armas corpo a corpo e de arremesso somam a Força do atacante ao dano da arma. Armas de disparo usam o dano indicado pela arma. Resistências e vulnerabilidades são aplicadas conforme o tipo de dano.',page:90},
    {title:'Acerto crítico',text:'Cada arma define sua margem de ameaça e multiplicador. Na ausência de indicação específica, a margem padrão é 20 e o multiplicador padrão é x2. Em um crítico, multiplique os dados de dano da arma; bônus numéricos e dados extras seguem as exceções descritas na regra.',page:90},
    {title:'Iniciativa',text:'No início do combate os envolvidos fazem testes de Iniciativa. A ordem permanece durante o combate; empates são resolvidos com novos testes entre os empatados. Criaturas controladas pelo mestre podem usar uma rolagem conjunta quando apropriado.',page:91},
    {title:'Turno e rodada',text:'Uma rodada dura aproximadamente seis segundos e inclui o turno de cada participante. No turno, o personagem normalmente realiza uma ação padrão e uma de movimento; pode trocar a padrão por movimento extra ou usar uma ação completa.',page:92},
    {title:'Limite de PE por turno',text:'O limite de PE por turno acompanha o NEX: começa em 1 no NEX 5% e sobe 1 a cada 5 pontos de NEX, chegando a 20 no NEX 99%. A regra permite usar ao menos uma habilidade por turno em seu custo mínimo, mesmo quando esse custo supera o limite normal.',page:31},
    {title:'Ataque Especial',text:'O Combatente pode gastar PE para dividir o bônus total da habilidade entre o teste de ataque e a rolagem de dano. O total progride nos marcos de NEX 5%, 25%, 55% e 85%; o jogador escolhe quanto direcionar a cada parte, respeitando o custo da faixa liberada.',page:32},
    {title:'Tipos de dano',text:'O livro diferencia dano balístico, corte, eletricidade, fogo, frio, impacto, mental, paranormal, perfuração e químico. Resistências e imunidades precisam corresponder ao tipo aplicado.',page:90}
  ];
  const bookIndex = [
    {chapter:'Criação de personagem',pages:'12–37',topics:'atributos, origens, classes, Combatente, Especialista, Ocultista',status:'Automatizado em boa parte'},
    {chapter:'Perícias',pages:'38–49',topics:'testes, treinamento, descrições, carga, kits e usos',status:'Atributos, treinamento e rolagem automatizados; usos específicos em expansão'},
    {chapter:'Equipamento',pages:'50–68',topics:'patente, carga, armas, proteções e equipamento geral',status:'Ficha e cadastro customizado disponíveis; catálogo e cálculos de itens em expansão'},
    {chapter:'Regras',pages:'69–93',topics:'papel do jogador, testes, habilidades, investigação, combate e interlúdio',status:'Regras centrais e rastreador de combate implementados; exceções em expansão'},
    {chapter:'O Outro Lado',pages:'94–151',topics:'membrana, entidades, exposição paranormal, sanidade, poderes, rituais e itens amaldiçoados',status:'Círculos e registro de rituais implementados; catálogo/efeitos completos em expansão'},
    {chapter:'O Mestre',pages:'152–175',topics:'preparação, gerador de missões, narrativa, arbitragem, aliados e regras opcionais',status:'Mesa, campanhas e registros compartilhados disponíveis; ferramentas de preparação em expansão'},
    {chapter:'Ameaças',pages:'176–293',topics:'criaturas de Sangue, Morte, Conhecimento, Energia, ameaças da Realidade e perigos',status:'Criador de ameaças customizadas disponível; bestiário oficial ainda não cadastrado integralmente'},
    {chapter:'Mundo de Ordem Paranormal',pages:'294–309',topics:'marcas, organizações, agentes e realidade',status:'Conteúdo de cenário ainda em expansão'},
    {chapter:'Apêndice',pages:'310–330',topics:'índice remissivo e ficha de personagem',status:'Ficha original incorporada; referência do índice em expansão'}
  ];
  const ritualsByCircle = {
    1: {
      Conhecimento:['Amaldiçoar Arma','Compreensão Paranormal','Enfeitiçar','Perturbação','Ouvir os Sussurros','Tecer Ilusão','Terceiro Olho'],
      Energia:['Amaldiçoar Arma','Amaldiçoar Tecnologia','Coincidência Forçada','Eletrocussão','Embaralhar','Luz','Polarização Caótica'],
      Morte:['Amaldiçoar Arma','Cicatrização','Consumir Manancial','Decadência','Definhar','Espirais da Perdição','Nuvem de Cinzas'],
      Sangue:['Amaldiçoar Arma','Arma Atroz','Armadura de Sangue','Corpo Adaptado'],
      Medo:['Distorcer Aparência','Fortalecimento Sensorial','Ódio Incontrolável','Cinerária']
    },
    2: {
      Conhecimento:['Aprimorar Mente','Detecção de Ameaças','Esconder dos Olhos','Invadir Mente','Localização'],
      Energia:['Chamas do Caos','Contenção Fantasmagórica','Dissonância Acústica','Sopro do Caos','Tela de Ruído'],
      Morte:['Desacelerar Impacto','Eco Espiral','Paradoxo','Miasma Entrópico','Velocidade Mortal'],
      Sangue:['Aprimorar Físico','Descarnar','Flagelo de Sangue','Hemofagia','Transfusão Vital'],
      Medo:['Proteção contra Rituais','Rejeitar Névoa']
    },
    3: {
      Conhecimento:['Alterar Memória','Contato Paranormal','Mergulho Mental','Vidência'],
      Energia:['Convocação Instantânea','Salto Fantasma','Transfigurar Água','Transfigurar Terra'],
      Morte:['Âncora Temporal','Poeira da Podridão','Tentáculos de Lodo','Zerar Entropia'],
      Sangue:['Ferver Sangue','Forma Monstruosa','Purgatório','Vomitar Pestes'],
      Medo:['Dissipar Ritual']
    },
    4: {
      Conhecimento:['Controle Mental','Inexistir','Possessão'],
      Energia:['Alterar Destino','Deflagração de Energia','Teletransporte'],
      Morte:['Convocar o Algoz','Distorção Temporal','Fim Inevitável'],
      Sangue:['Capturar o Coração','Invólucro de Carne','Vínculo de Sangue'],
      Medo:['Canalizar o Medo','Conhecendo o Medo','Lâmina do Medo','Medo Tangível','Presença do Medo']
    }
  };
  const ritualCatalog = Object.entries(ritualsByCircle).flatMap(([circle,elements])=>Object.entries(elements).flatMap(([element,names])=>names.map(name=>({name,circle:Number(circle),element}))));
  const ritualRules = [
    {title:'Círculos',text:'O Ocultista acessa novos círculos conforme o NEX: 1º em 5%, 2º em 25%, 3º em 55% e 4º em 85%. Rituais de círculo superior exigem o acesso correspondente.'},
    {title:'Ficha de ritual',text:'Cada ritual deve registrar elemento, círculo, execução, alcance, alvo, duração, resistência/DT, custo de PE e efeitos. A versão ampliada também deve guardar aprimoramentos e condições específicas.'},
    {title:'Conjuração',text:'A conjuração precisa validar custo de PE, limite por turno, execução e requisitos. Aprimoramentos podem alterar custo e parâmetros; o efeito final depende da versão escolhida.'},
    {title:'Elementos',text:'Os cinco elementos são Sangue, Morte, Conhecimento, Energia e Medo. Relações, resistências e efeitos particulares devem ser aplicados pelo registro específico de cada ritual ou ameaça.'}
  ];
  const equipmentRules = [
    {title:'Capacidade de carga',text:'A capacidade de carga depende de Força e de efeitos que alterem o limite. O registro de inventário guarda espaços por item; a conferência de sobrecarga deve comparar o total ao limite do personagem.'},
    {title:'Armas',text:'O cadastro de uma arma deve guardar categoria, dano, tipo de dano, crítico, alcance, mãos, espaço, proficiência e propriedades. Ataques corpo a corpo e de arremesso podem acrescentar Força ao dano conforme a regra.'},
    {title:'Proteções',text:'O registro de proteção deve separar Defesa, penalidade de carga, categoria, espaço e requisitos. Bônus de Defesa não devem ser somados duas vezes quando já estiverem incluídos no campo total.'},
    {title:'Itens e patente',text:'O cadastro de equipamento guarda categoria e espaços; patente e limite de crédito pertencem à ficha e à administração da Ordem. Restrições de aquisição devem ser conferidas com o mestre.'}
  ];
  const threatRules = [
    {title:'Ficha de ameaça',text:'Uma ameaça customizada pode registrar VD, tipo, elemento, Defesa, PV, deslocamento, atributos, perícias, resistências, imunidades, vulnerabilidades, sentidos, habilidades, ações e ataques.'},
    {title:'Famílias do bestiário',text:'O livro organiza criaturas por Sangue, Morte, Conhecimento e Energia, além de ameaças da Realidade e perigos. O compêndio do site ainda não contém todos os blocos de estatísticas oficiais.'},
    {title:'Encontro',text:'O mestre deve poder associar ameaças a uma campanha, controlar PV e condições, rolar Iniciativa, ordenar turnos e registrar mudanças. O rastreador atual cobre a gestão básica do combate.'}
  ];
  const gmRules = [
    {title:'Preparação de sessão',text:'Registre objetivo, cenas, pistas, NPCs, ameaças, locais e eventos previstos. As informações privadas do mestre devem permanecer separadas do material visível aos jogadores.'},
    {title:'Arbitragem',text:'Quando uma ação não estiver coberta por uma regra específica, o mestre define atributo/perícia, DT, consequências e modificadores adequados à ficção.'},
    {title:'Investigação',text:'Pistas podem exigir testes diferentes, e o fracasso não precisa bloquear a história. Registre pistas encontradas, fonte, visibilidade e personagens que já tiveram acesso.'}
  ];
  const equipmentCatalog = [
    // Armas — dados estruturais para a ficha; descrições completas não são reproduzidas.
    {name:'Faca',type:'weapon',category:'0',damage:'1d4',critical:'19',range:'Corpo a corpo',damageType:'Corte',hands:1,spaces:1,agile:true,proficiency:'simples'},
    {name:'Martelo',type:'weapon',category:'0',damage:'1d6',critical:'x2',range:'Corpo a corpo',damageType:'Impacto',hands:1,spaces:1,proficiency:'simples'},
    {name:'Punhal',type:'weapon',category:'0',damage:'1d4',critical:'x3',range:'Corpo a corpo',damageType:'Perfuração',hands:1,spaces:1,agile:true,proficiency:'simples'},
    {name:'Bastão',type:'weapon',category:'0',damage:'1d6/1d8',critical:'x2',range:'Corpo a corpo',damageType:'Impacto',hands:1,spaces:1,proficiency:'simples'},
    {name:'Machete',type:'weapon',category:'0',damage:'1d6',critical:'19',range:'Corpo a corpo',damageType:'Corte',hands:1,spaces:1,proficiency:'simples'},
    {name:'Lança',type:'weapon',category:'0',damage:'1d6',critical:'x2',range:'Curto',damageType:'Perfuração',hands:1,spaces:1,proficiency:'simples'},
    {name:'Cajado',type:'weapon',category:'0',damage:'1d6/1d6',critical:'x2',range:'Corpo a corpo',damageType:'Impacto',hands:2,spaces:2,agile:true,proficiency:'simples'},
    {name:'Arco',type:'weapon',category:'0',damage:'1d6',critical:'x3',range:'Médio',damageType:'Perfuração',hands:2,spaces:2,proficiency:'simples'},
    {name:'Besta',type:'weapon',category:'0',damage:'1d8',critical:'19',range:'Médio',damageType:'Perfuração',hands:2,spaces:2,proficiency:'simples'},
    {name:'Pistola',type:'weapon',category:'I',damage:'1d12',critical:'18',range:'Curto',damageType:'Balístico',hands:1,spaces:1,proficiency:'simples'},
    {name:'Revólver',type:'weapon',category:'I',damage:'2d6',critical:'19/x3',range:'Curto',damageType:'Balístico',hands:1,spaces:1,proficiency:'simples'},
    {name:'Fuzil de caça',type:'weapon',category:'I',damage:'2d8',critical:'19/x3',range:'Médio',damageType:'Balístico',hands:2,spaces:2,proficiency:'simples'},
    {name:'Machadinha',type:'weapon',category:'0',damage:'1d6',critical:'x3',range:'Curto',damageType:'Corte',hands:1,spaces:1,proficiency:'tática'},
    {name:'Nunchaku',type:'weapon',category:'0',damage:'1d8',critical:'x2',range:'Corpo a corpo',damageType:'Impacto',hands:1,spaces:1,agile:true,proficiency:'tática'},
    {name:'Corrente',type:'weapon',category:'0',damage:'1d8',critical:'x2',range:'Corpo a corpo',damageType:'Impacto',hands:1,spaces:1,proficiency:'tática'},
    {name:'Espada',type:'weapon',category:'I',damage:'1d8/1d10',critical:'19',range:'Corpo a corpo',damageType:'Corte',hands:1,spaces:1,proficiency:'tática'},
    {name:'Florete',type:'weapon',category:'I',damage:'1d6',critical:'18',range:'Corpo a corpo',damageType:'Corte',hands:1,spaces:1,agile:true,proficiency:'tática'},
    {name:'Machado',type:'weapon',category:'I',damage:'1d8',critical:'x3',range:'Corpo a corpo',damageType:'Corte',hands:1,spaces:1,proficiency:'tática'},
    {name:'Maça',type:'weapon',category:'I',damage:'2d4',critical:'x2',range:'Corpo a corpo',damageType:'Impacto',hands:1,spaces:1,proficiency:'tática'},
    {name:'Acha',type:'weapon',category:'I',damage:'1d12',critical:'x3',range:'Corpo a corpo',damageType:'Corte',hands:2,spaces:2,proficiency:'tática'},
    {name:'Gadanho',type:'weapon',category:'I',damage:'2d4',critical:'x4',range:'Corpo a corpo',damageType:'Corte',hands:2,spaces:2,proficiency:'tática'},
    {name:'Katana',type:'weapon',category:'I',damage:'1d10',critical:'19',range:'Corpo a corpo',damageType:'Corte',hands:2,spaces:2,agile:true,proficiency:'tática'},
    {name:'Marreta',type:'weapon',category:'I',damage:'3d4',critical:'x2',range:'Corpo a corpo',damageType:'Impacto',hands:2,spaces:2,proficiency:'tática'},
    {name:'Montante',type:'weapon',category:'I',damage:'2d6',critical:'19',range:'Corpo a corpo',damageType:'Corte',hands:2,spaces:2,proficiency:'tática'},
    {name:'Motosserra',type:'weapon',category:'I',damage:'3d6',critical:'x2',range:'Corpo a corpo',damageType:'Corte',hands:2,spaces:2,proficiency:'tática'},
    {name:'Arco composto',type:'weapon',category:'I',damage:'1d10',critical:'x3',range:'Médio',damageType:'Perfuração',hands:2,spaces:2,proficiency:'tática'},
    {name:'Balestra',type:'weapon',category:'I',damage:'1d12',critical:'19',range:'Médio',damageType:'Perfuração',hands:2,spaces:2,proficiency:'tática'},
    {name:'Submetralhadora',type:'weapon',category:'I',damage:'2d6',critical:'19/x3',range:'Curto',damageType:'Balístico',hands:1,spaces:1,proficiency:'tática'},
    {name:'Espingarda',type:'weapon',category:'I',damage:'4d6',critical:'x3',range:'Curto',damageType:'Balístico',hands:2,spaces:2,proficiency:'tática'},
    {name:'Fuzil de assalto',type:'weapon',category:'II',damage:'2d10',critical:'19/x3',range:'Médio',damageType:'Balístico',hands:2,spaces:2,proficiency:'tática'},
    {name:'Fuzil de precisão',type:'weapon',category:'III',damage:'2d10',critical:'19/x3',range:'Longo',damageType:'Balístico',hands:2,spaces:2,proficiency:'tática'},
    {name:'Bazuca',type:'weapon',category:'III',damage:'10d8',critical:'x2',range:'Médio',damageType:'Impacto',hands:2,spaces:2,proficiency:'pesada'},
    {name:'Lança-chamas',type:'weapon',category:'III',damage:'6d6',critical:'x2',range:'Curto',damageType:'Fogo',hands:2,spaces:2,proficiency:'pesada'},
    {name:'Metralhadora',type:'weapon',category:'II',damage:'2d12',critical:'19/x3',range:'Médio',damageType:'Balístico',hands:2,spaces:2,proficiency:'pesada'},
    {name:'Balas curtas',type:'ammunition',category:'0',spaces:1},
    {name:'Balas longas',type:'ammunition',category:'I',spaces:1},
    {name:'Cartuchos',type:'ammunition',category:'I',spaces:1},
    {name:'Combustível',type:'ammunition',category:'I',spaces:1},
    {name:'Flechas',type:'ammunition',category:'0',spaces:1},
    {name:'Foguete',type:'ammunition',category:'I',spaces:1},
    {name:'Proteção leve',type:'protection',category:'I',defense:5,spaces:2,tags:['light_protection']},
    {name:'Proteção pesada',type:'protection',category:'II',defense:10,spaces:5,tags:['heavy_protection']},
    {name:'Escudo',type:'protection',category:'I',defense:2,spaces:2},
    {name:'Kit de perícia',type:'accessory',category:'0',spaces:1},
    {name:'Utensílio',type:'accessory',category:'I',spaces:1},
    {name:'Vestimenta',type:'accessory',category:'I',spaces:1},
    {name:'Granada de atordoamento',type:'explosive',category:'0',spaces:1},
    {name:'Granada de fragmentação',type:'explosive',category:'I',spaces:1},
    {name:'Granada de fumaça',type:'explosive',category:'0',spaces:1},
    {name:'Granada incendiária',type:'explosive',category:'I',spaces:1},
    {name:'Mina antipessoal',type:'explosive',category:'I',spaces:1},
    {name:'Algemas',type:'operational',category:'0',spaces:1},
    {name:'Arpéu',type:'operational',category:'0',spaces:1},
    {name:'Bandoleira',type:'operational',category:'I',spaces:1},
    {name:'Binóculos',type:'operational',category:'0',spaces:1},
    {name:'Bloqueador de sinal',type:'operational',category:'I',spaces:1},
    {name:'Cicatrizante',type:'operational',category:'I',spaces:1},
    {name:'Corda',type:'operational',category:'0',spaces:1},
    {name:'Equipamento de sobrevivência',type:'operational',category:'0',spaces:2},
    {name:'Lanterna tática',type:'operational',category:'I',spaces:1},
    {name:'Máscara de gás',type:'operational',category:'0',spaces:1},
    {name:'Mochila militar',type:'operational',category:'0',spaces:0,capacityBonus:2},
    {name:'Óculos de visão térmica',type:'operational',category:'I',spaces:1},
    {name:'Pé de cabra',type:'operational',category:'0',spaces:1},
    {name:'Pistola de dardos',type:'operational',category:'I',spaces:1},
    {name:'Pistola sinalizadora',type:'operational',category:'0',spaces:1},
    {name:'Soqueira',type:'operational',category:'0',spaces:1},
    {name:'Spray de pimenta',type:'operational',category:'I',spaces:1},
    {name:'Taser',type:'operational',category:'I',spaces:1},
    {name:'Traje hazmat',type:'operational',category:'I',spaces:2},
    {name:'Amarras de elemento',type:'paranormal',category:'II',spaces:1},
    {name:'Câmara de aura paranormal',type:'paranormal',category:'II',spaces:1},
    {name:'Componentes ritualísticos',type:'paranormal',category:'0',spaces:1},
    {name:'Emissor de pulsos paranormais',type:'paranormal',category:'II',spaces:1},
    {name:'Escuta de ruídos paranormais',type:'paranormal',category:'II',spaces:1},
    {name:'Scanner de manifestação paranormal',type:'paranormal',category:'II',spaces:1}
  ];
  // Efeitos estruturados das modificações. Os efeitos são aplicados apenas quando
  // o tipo/requisito do item é compatível; o Mestre continua podendo arbitrar exceções.
  const equipmentModifications = [
    {name:'Certeira',targets:['weapon'],attackBonus:2,categoryIncrease:true},
    {name:'Cruel',targets:['weapon'],damageBonus:2,categoryIncrease:true},
    {name:'Discreta',targets:['weapon'],effects:[{key:'stealth_bonus',value:10}],spaceDelta:-1,categoryIncrease:true},
    {name:'Perigosa',targets:['weapon'],threatBonus:2,categoryIncrease:true},
    {name:'Tática',targets:['weapon'],effects:[{key:'draw_action',value:'free'}],categoryIncrease:true},
    {name:'Alongada',targets:['weapon'],attackBonus:2,categoryIncrease:true},
    {name:'Calibre Grosso',targets:['weapon'],effects:[{key:'same_type_damage_die',value:1}],categoryIncrease:true},
    {name:'Compensador',targets:['weapon'],effects:[{key:'automatic_burst_penalty_removed',value:true}],categoryIncrease:true},
    {name:'Dum Dum',targets:['ammunition'],criticalMultiplier:1,categoryIncrease:true},
    {name:'Explosiva',targets:['ammunition'],effects:[{key:'bonus_damage_formula',value:'2d6'}],categoryIncrease:true},
    {name:'Ferrolho Automático',targets:['weapon'],effects:[{key:'automatic_weapon',value:true}],categoryIncrease:true},
    {name:'Mira Laser',targets:['weapon'],threatBonus:2,categoryIncrease:true},
    {name:'Mira Telescópica',targets:['weapon'],effects:[{key:'range_step',value:1},{key:'furtive_attack_any_range',value:true}],categoryIncrease:true},
    {name:'Silenciador',targets:['weapon'],effects:[{key:'stealth_penalty_reduction',value:10}],categoryIncrease:true},
    {name:'Visão de Calor',targets:['weapon'],effects:[{key:'ignore_visual_cover',value:true}],categoryIncrease:true},
    {name:'Antibombas',targets:['protection'],effects:[{key:'area_effect_resistance',value:5}],categoryIncrease:true},
    {name:'Blindada',targets:['protection'],effects:[{key:'damage_reduction',value:5}],spaceDelta:1,categoryIncrease:true,requires:'heavy_protection'},
    {name:'Discreta (Proteção)',targets:['protection'],effects:[{key:'stealth_bonus',value:5}],spaceDelta:-1,categoryIncrease:true,requires:'light_protection'},
    {name:'Reforçada',targets:['protection'],defenseBonus:2,spaceDelta:1,categoryIncrease:true},
    {name:'Aprimorado',targets:['accessory'],effects:[{key:'skill_bonus_cap',value:5}],categoryIncrease:true},
    {name:'Discreto (Acessório)',targets:['accessory'],effects:[{key:'stealth_bonus',value:5}],spaceDelta:-1,categoryIncrease:true},
    {name:'Função Adicional',targets:['accessory'],effects:[{key:'additional_skill_bonus',value:2}],categoryIncrease:true},
    {name:'Instrumental',targets:['accessory'],effects:[{key:'works_as_skill_kit',value:true}],categoryIncrease:true}
  ];
  const equipmentCategories = ['Armas','Proteções','Itens operacionais','Explosivos e dispositivos','Utensílios','Itens paranormais'];
  const ritualElements = ['Sangue','Morte','Conhecimento','Energia','Medo'];
  const conditions = ['Abalado','Agarrado','Apavorado','Asfixiado','Atordoado','Caído','Cego','Confuso','Debilitado','Desprevenido','Enjoado','Enredado','Exausto','Fascinado','Fatigado','Fraco','Imóvel','Inconsciente','Indefeso','Lento','Ofuscado','Paralisado','Petrificado','Sangrando','Surdo'];
  window.RMM_CONTENT = {trails,classPowerSummaries,originSummaries,originPowerSummaries,coreMechanics,combatMechanics,bookIndex,ritualRules,ritualCatalog,ritualsByCircle,equipmentRules,equipmentCatalog,threatRules,gmRules,equipmentCategories,equipmentModifications,ritualElements,conditions};
})();
