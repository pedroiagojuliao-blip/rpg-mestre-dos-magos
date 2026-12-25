/*
 * RPG Mestre dos Magos — motor de regras de Ordem Paranormal RPG.
 * Baseado no livro fornecido pelo usuário. Textos explicativos deste módulo
 * são resumos funcionais originais; conferir a edição do livro para exceções.
 */
(() => {
  'use strict';
  const skills = [
    ['acrobatia','Acrobacia','agi',false,true,false],['adestramento','Adestramento','pre',true,false,false],['artes','Artes','pre',true,false,false],['atletismo','Atletismo','for',false,false,false],
    ['atualidades','Atualidades','int',false,false,false],['ciencias','Ciências','int',true,false,false],['crime','Crime','agi',true,true,true],['diplomacia','Diplomacia','pre',false,false,false],
    ['enganacao','Enganação','pre',false,false,true],['fortitude','Fortitude','vit',false,false,false],['furtividade','Furtividade','agi',false,true,false],['iniciativa','Iniciativa','agi',false,false,false],
    ['intimidacao','Intimidação','pre',false,false,false],['intuicao','Intuição','pre',false,false,false],['investigacao','Investigação','int',false,false,false],['luta','Luta','for',false,false,false],
    ['medicina','Medicina','int',false,false,true],['ocultismo','Ocultismo','int',true,false,false],['percepcao','Percepção','pre',false,false,false],['pilotagem','Pilotagem','agi',true,false,false],
    ['pontaria','Pontaria','agi',false,false,false],['profissao','Profissão','int',true,false,false],['reflexos','Reflexos','agi',false,false,false],['religiao','Religião','pre',true,false,false],
    ['sobrevivencia','Sobrevivência','int',false,false,false],['tatica','Tática','int',true,false,false],['tecnologia','Tecnologia','int',true,false,true],['vontade','Vontade','pre',false,false,false]
  ].map(([key,label,attribute,trainedOnly,load,kit]) => ({key,label,attribute,trainedOnly,load,kit}));

  const classes = {
    combatente: {
      label:'Combatente', hp:20, hpStep:4, pe:2, peStep:2, sanity:12, sanStep:3,
      trainedFixed:[], trainedChoices:[['luta','pontaria'],['fortitude','reflexos']], extraSkillBase:1, trainingUpgradeBase:5,
      proficiencies:['Armas simples','Armas táticas','Proteções leves'],
      trailLevels:[10,40,65,99], powerLevels:[15,30,45,60,75,90],
      trails:['Aniquilador','Comandante de Campo','Guerreiro','Operações Especiais','Tropa de Choque'],
      powers:['Armamento Pesado','Artista Marcial','Ataque de Oportunidade','Combater com Duas Armas','Combate Defensivo','Golpe Demolidor','Golpe Pesado','Incansável','Presteza Atlética','Proteção Pesada','Reflexos Defensivos','Saque Rápido','Segurar o Gatilho','Sentido Tático','Tanque de Guerra','Tiro Certeiro','Tiro de Cobertura','Transcender','Treinamento em Perícia'],
      trainingAt:[35,70], attributeAt:[20,50,80,95],
      note:'Treinado para confronto direto, proteção do grupo e uso de armas.'
    },
    especialista: {
      label:'Especialista', hp:16, hpStep:3, pe:3, peStep:3, sanity:16, sanStep:4,
      trainedFixed:[], trainedChoices:[], extraSkillBase:7, trainingUpgradeBase:5,
      proficiencies:['Armas simples','Proteções leves'],
      trailLevels:[10,40,65,99], powerLevels:[15,30,45,60,75,90],
      trails:['Atirador de Elite','Infiltrador','Médico de Campo','Negociador','Técnico'],
      powers:['Artista Marcial','Balística Avançada','Conhecimento Aplicado','Hacker','Mãos Rápidas','Mochila de Utilidades','Movimento Tático','Na Trilha Certa','Nerd','Ninja Urbano'],
      trainingAt:[35,70], attributeAt:[20,50,80,95],
      note:'Focado em perícias, versatilidade, investigação e soluções técnicas.'
    },
    ocultista: {
      label:'Ocultista', hp:12, hpStep:2, pe:4, peStep:4, sanity:20, sanStep:5,
      trainedFixed:['ocultismo','vontade'], trainedChoices:[], extraSkillBase:3, trainingUpgradeBase:3,
      proficiencies:['Armas simples'],
      trailLevels:[10,40,65,99], powerLevels:[15,30,45,60,75,90],
      trails:['Conduíte','Flagelador','Graduado','Intuitivo','Lâmina Paranormal'],
      powers:['Camuflar Ocultismo','Criar Selo','Envolto em Mistério','Especialista em Elemento','Ferramentas Paranormais','Fluxo de Poder','Guiado pelo Paranormal','Identificação Paranormal','Improvisar Componentes','Intuição Paranormal','Mestre em Elemento','Ritual Potente','Ritual Predileto','Tatuagem Ritualística','Transcender','Treinamento em Perícia'],
      trainingAt:[35,70], attributeAt:[20,50,80,95], circles:[5,25,55,85],
      note:'Estudioso do paranormal; aprende rituais e amplia o domínio do Outro Lado.'
    }
  };

  const origins = [
    ['academico','Acadêmico',['ciencias','investigacao'],'Saber é Poder'],
    ['agente_saude','Agente de Saúde',['intuicao','medicina'],'Técnica Medicinal'],
    ['amnesico','Amnésico',[],'Vislumbres do Passado'],
    ['artista','Artista',['artes','enganacao'],'Magnum Opus'],
    ['atleta','Atleta',['acrobatia','atletismo'],'110%'],
    ['chef','Chef',['fortitude','profissao'],'Ingrediente Secreto'],
    ['criminoso','Criminoso',['crime','furtividade'],'O Crime Compensa'],
    ['cultista','Cultista Arrependido',['ocultismo','religiao'],'Traços do Outro Lado'],
    ['desgarrado','Desgarrado',['fortitude','sobrevivencia'],'Calejado'],
    ['engenheiro','Engenheiro',['profissao','tecnologia'],'Ferramentas Favoritas'],
    ['executivo','Executivo',['diplomacia','profissao'],'Processo Otimizado'],
    ['investigador','Investigador',['investigacao','percepcao'],'Faro para Pistas'],
    ['lutador','Lutador',['luta','reflexos'],'Mão Pesada'],
    ['magnata','Magnata',['diplomacia','pilotagem'],'Patrocinado da Ordem'],
    ['mercenario','Mercenário',['iniciativa','intimidacao'],'Posição de Combate'],
    ['militar','Militar',['pontaria','tatica'],'Para Bellum'],
    ['operario','Operário',['fortitude','profissao'],'Ferramentas de Trabalho'],
    ['policial','Policial',['percepcao','pilotagem'],'Patrulha'],
    ['religioso','Religioso',['religiao','vontade'],'Acalentar'],
    ['servidor_publico','Servidor Público',['intuicao','vontade'],'Espírito Cívico'],
    ['teorico_conspiracao','Teórico da Conspiração',['investigacao','ocultismo'],'Eu Já Sabia'],
    ['ti','T.I.',['investigacao','tecnologia'],'Motor de Busca'],
    ['trabalhador_rural','Trabalhador Rural',['adestramento','sobrevivencia'],'Desbravador'],
    ['trambiqueiro','Trambiqueiro',['crime','enganacao'],'Impostor'],
    ['universitario','Universitário',['atualidades','investigacao'],'Dedicação'],
    ['vitima','Vítima',['reflexos','vontade'],'Cicatrizes Psicológicas']
  ].map(([key,label,trained,power]) => ({key,label,trained,power}));
  const skillMap = Object.fromEntries(skills.map(s=>[s.key,s]));
  const classNames = Object.fromEntries(Object.entries(classes).map(([key,value])=>[value.label.toLocaleLowerCase('pt-BR'),key]));
  const originNames = Object.fromEntries(origins.map(o=>[o.label.toLocaleLowerCase('pt-BR'),o.key]));
  const normalize = s => String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').trim();

  function getClassKey(value) { const n=normalize(value); return classes[n] ? n : (classNames[n] || ''); }
  function getOriginKey(value) { const n=normalize(value); return origins.some(o=>o.key===n) ? n : (originNames[n] || ''); }
  function getTrailChoices(classKey) { return classes[classKey]?.trails || []; }
  function progression(classKey,nex) {
    const cls=classes[classKey]; const n=Math.max(5,Math.min(99,Number(nex)||5)); const level=Math.max(0,Math.floor(n/5)-1+(n>=99?1:0));
    const milestones=[];
    if(!cls) return {level, milestones, circles:0, pePerTurn:Math.min(20,Math.ceil((Number(nex)||5)/5))};
    for(const n of cls.powerLevels) if(n<=nex) milestones.push({nex:n,type:'class-power',label:`Poder de ${cls.label.toLocaleLowerCase('pt-BR')}`});
    for(const n of cls.trailLevels) if(n<=nex) milestones.push({nex:n,type:'trail-power',label:'Habilidade de trilha'});
    for(const n of cls.attributeAt) if(n<=nex) milestones.push({nex:n,type:'attribute',label:'Aumento de atributo'});
    for(const n of cls.trainingAt) if(n<=nex) milestones.push({nex:n,type:'training',label:n===35?'Treinamento: Veterano':'Treinamento: Expert'});
    if(nex>=50) milestones.push({nex:50,type:'versatility',label:'Versatilidade'});
    if(classKey==='ocultista') for(const n of cls.circles) if(n<=nex) milestones.push({nex:n,type:'circle',label:`Escolhido pelo Outro Lado · ${cls.circles.indexOf(n)+1}º círculo`});
    if(classKey==='combatente') for(const n of [5,25,55,85]) if(n<=nex) { const profile=attackSpecialProfile(n); milestones.push({nex:n,type:'attack-special',label:`Ataque Especial · +${profile.totalBonus} · ${profile.cost} PE`}); }
    if(classKey==='especialista') { if(nex>=5) milestones.push({nex:5,type:'ecletico',label:'Eclético'}); for(const n of [5,25,55,85]) if(n<=nex) { const profile=peritoProfile(n); milestones.push({nex:n,type:'perito',label:`Perito · ${profile.label} · ${profile.cost} PE`}); } for(const n of [40,75]) if(n<=nex) milestones.push({nex:n,type:'engenhosidade',label:'Engenhosidade'}); }
    return {level,milestones:milestones.sort((a,b)=>a.nex-b.nex),circles:classKey==='ocultista'?cls.circles.filter(n=>n<=nex).length:0,pePerTurn:Math.min(20,Math.ceil((Number(nex)||5)/5))};
  }
  function derive(classKey,nex,attributes={},originKey='') {
    const cls=classes[classKey]; if(!cls) return null;
    const n=Math.max(5,Math.min(99,Number(nex)||5));
    const level=Math.max(0,Math.floor(n/5)-1+(n>=99?1:0));
    const vigor=Math.max(0,Math.min(5,Number(attributes.vit)||0));
    const presence=Math.max(0,Math.min(5,Number(attributes.pre)||0));
    const progressionData=progression(classKey,n);
    const origin=origins.find(item=>item.key===originKey);
    const originHP=originKey==='desgarrado'?Math.floor(n/5):0;
    const originSAN=originKey==='vitima'?Math.floor(n/5):0;
    const originPE=originKey==='universitario'?Math.max(0,Math.floor((n-5)/10)):0;
    return {
      level, maxHP:cls.hp+vigor+level*(cls.hpStep+vigor)+originHP, maxPE:cls.pe+presence+level*(cls.peStep+presence)+originPE,
      maxSAN:cls.sanity+level*cls.sanStep+originSAN, pePerTurn:Math.min(20,Math.ceil(n/5)), circles:progressionData.circles, progression:progressionData,
      originBonuses:{hp:originHP,pe:originPE,san:originSAN,defense:originKey==='policial'?2:0,mentalResistance:originKey==='teorico_conspiracao'?Math.max(0,Number(attributes.int)||0):0},
      proficiencies:cls.proficiencies, trainedFixed:cls.trainedFixed, extraSkillsRequired:cls.extraSkillBase+Math.max(0,Number(attributes.int)||0), trainingUpgradeChoices:cls.trainingUpgradeBase+Math.max(0,Number(attributes.int)||0)
    };
  }
  function rollTest({attribute=1,flatBonus=0,random=Math.random}) {
    // Regra básica: 1d20 por ponto no atributo-base e escolha do maior.
    // Com atributo 0, a regra específica determina 2d20 e escolha do menor.
    const attr=Math.max(0,Math.min(5,Math.floor(Number(attribute)||0)));
    const count=attr===0?2:attr;
    const keep=attr===0?'low':'high';
    const dice=Array.from({length:count},()=>1+Math.floor(random()*20));
    const selected=keep==='low'?Math.min(...dice):Math.max(...dice);
    const bonus=Number(flatBonus)||0;
    return {dice,selected,flatBonus:bonus,total:selected+bonus,keep,count,attribute:attr,automaticSuccess:selected===20};
  }
  function attributeProgress(classKey,nex) {
    const n=Math.max(5,Math.min(99,Number(nex)||5));
    const increases=[20,50,80,95].filter(level=>level<=n).length;
    return {increases,points:9+increases,maxAttribute:Math.min(5,3+increases)};
  }
  function attributesValid(attributes={},nex=5) {
    const vals=['agi','for','int','pre','vit'].map(k=>Math.max(0,Math.floor(Number(attributes[k])||0)));
    const progress=attributeProgress('',nex);
    return vals.every(v=>v<=progress.maxAttribute) && vals.filter(v=>v===0).length<=1 && vals.reduce((a,b)=>a+b,0)===progress.points;
  }
  function startingAttributesValid(attributes={}) {
    const vals=['agi','for','int','pre','vit'].map(k=>Math.max(0,Math.floor(Number(attributes[k])||0)));
    return vals.every(v=>v<=3) && vals.filter(v=>v===0).length<=1 && vals.reduce((a,b)=>a+b,0)===9;
  }
  function validateCharacterBuild(build={}) {
    const errors=[];
    const classKey=String(build.classKey||'');
    const originKey=String(build.originKey||'');
    const nex=Number(build.nex);
    const cls=classes[classKey];
    const origin=origins.find(item=>item.key===originKey);
    const attributes=build.attributes||{};
    const extraSkills=Array.isArray(build.extraSkills)?build.extraSkills:[];
    const classChoices=build.classChoices||{};
    const originChoices=Array.isArray(build.originChoices)?build.originChoices:[];
    const peritoSkills=Array.isArray(build.peritoSkills)?build.peritoSkills:[];
    const selectedTrail=String(build.trail||'');
    const validTrails=Array.isArray(build.validTrails)?build.validTrails:[];
    const classPowers=build.classPowers||{};
    const skillValues=build.skillValues||{};
    const upgrades=build.trainingUpgrades||{35:[],70:[]};
    const versatilityChoice=String(build.versatilityChoice||'');

    if(!cls) errors.push('Selecione uma classe válida.');
    if(!origin) errors.push('Selecione uma origem válida.');
    if(!Number.isInteger(nex)||!((nex>=5&&nex<=95&&nex%5===0)||nex===99)) errors.push('O NEX deve ser múltiplo de 5 entre 5% e 95%, ou 99%.');
    if(cls && !attributesValid(attributes,nex||5)) errors.push('A distribuição de atributos não corresponde ao NEX informado.');

    if(cls && nex>=10) {
      if(!selectedTrail) errors.push('Escolha uma trilha para NEX 10% ou superior.');
      else if(validTrails.length && !validTrails.includes(selectedTrail)) errors.push('A trilha escolhida não pertence à classe selecionada.');
    }
    if(cls) {
      const slots=getAvailableClassPowers(classKey,nex||5);
      for(const slot of slots) {
        if(!classPowers[slot.nex]) errors.push(`Escolha o poder de classe do marco NEX ${slot.nex}%.`);
        else if(!cls.powers.includes(classPowers[slot.nex])) errors.push(`O poder selecionado no NEX ${slot.nex}% não pertence à classe.`);
      }
    }

    const mandatory=new Set([...(origin?.trained||[]),...(cls?.trainedFixed||[])]);
    if(classKey==='combatente') {
      if(!classChoices.choiceA||!classChoices.choiceB) errors.push('Combatente deve escolher uma perícia em cada grupo de classe.');
      if(classChoices.choiceA===classChoices.choiceB) errors.push('As duas perícias escolhidas para Combatente devem ser diferentes.');
      [classChoices.choiceA,classChoices.choiceB].filter(Boolean).forEach(key=>mandatory.add(key));
    }
    if(originKey==='amnesico') {
      if(originChoices.length!==2||new Set(originChoices).size!==2) errors.push('Amnésico deve escolher duas perícias diferentes.');
      originChoices.forEach(key=>mandatory.add(key));
    }
    const invalidExtra=extraSkills.some(key=>!skillMap[key]);
    if(invalidExtra) errors.push('Há uma perícia adicional inválida.');
    if(cls && extraSkills.length!==cls.extraSkillBase+Math.max(0,Number(attributes.int)||0)) errors.push(`Selecione exatamente ${cls.extraSkillBase+Math.max(0,Number(attributes.int)||0)} perícias adicionais.`);
    if(new Set(extraSkills).size!==extraSkills.length) errors.push('Não repita perícias adicionais.');
    if(extraSkills.some(key=>mandatory.has(key))) errors.push('Uma perícia adicional está repetida com uma perícia concedida pela classe ou origem.');

    const trained=new Set([...mandatory,...extraSkills]);
    Object.entries(skillValues).forEach(([key,value])=>{
      if(!skillMap[key]) errors.push(`Perícia desconhecida: ${key}.`);
      const bonus=Number(value?.bonus||0);
      if(![0,5,10,15].includes(bonus)) errors.push(`O treinamento de ${skillMap[key]?.label||key} deve ser 0, 5, 10 ou 15.`);
      if(bonus>=5) trained.add(key);
    });
    if(classKey==='especialista') {
      if(peritoSkills.length!==2||new Set(peritoSkills).size!==2||peritoSkills.some(key=>!skillMap[key]||['luta','pontaria'].includes(key))) errors.push('Especialista deve escolher duas perícias válidas e diferentes para Perito, exceto Luta e Pontaria.');
      if(peritoSkills.some(key=>!trained.has(key))) errors.push('As perícias escolhidas para Perito precisam estar treinadas.');
    }

    const at35=Array.isArray(upgrades[35])?upgrades[35]:[];
    const at70=Array.isArray(upgrades[70])?upgrades[70]:[];
    if(nex>=35 && cls && at35.length!==cls.trainingUpgradeBase+Math.max(0,Number(attributes.int)||0)) errors.push('Complete as escolhas de treinamento Veterano liberadas pelo NEX.');
    if(nex>=70 && cls && at70.length!==cls.trainingUpgradeBase+Math.max(0,Number(attributes.int)||0)) errors.push('Complete as escolhas de treinamento Expert liberadas pelo NEX.');
    if(new Set(at35).size!==at35.length||new Set(at70).size!==at70.length) errors.push('Não repita perícias nas escolhas de aprimoramento de treinamento.');
    if(at35.some(key=>!trained.has(key))) errors.push('Só é possível aprimorar o treinamento de perícias já treinadas.');
    if(at70.some(key=>!at35.includes(key))) errors.push('As perícias Expert precisam estar entre as escolhidas para Veterano.');

    if(cls && nex>=50 && !versatilityChoice) errors.push('Escolha a opção de Versatilidade liberada no NEX 50%.');
    return {valid:errors.length===0,errors};
  }

  function buildTrainedSkillSet(classKey,originKey,classChoices={},extraSkills=[]) {
    const set=new Set(); const cls=classes[classKey]; const origin=origins.find(o=>o.key===originKey);
    (origin?.trained||[]).forEach(k=>set.add(k));
    (cls?.trainedFixed||[]).forEach(k=>set.add(k));
    if(classKey==='combatente') {
      if(classChoices.choiceA) set.add(classChoices.choiceA);
      if(classChoices.choiceB) set.add(classChoices.choiceB);
    }
    extraSkills.forEach(k=>{if(skillMap[k])set.add(k);});
    return [...set];
  }
  function getAvailableClassPowers(classKey,nex) {
    const cls=classes[classKey]; if(!cls) return [];
    return cls.powerLevels.filter(n=>n<=nex).map((n,i)=>({slot:`${classKey}_${n}`,nex:n,options:cls.powers,index:i+1}));
  }
  function peritoProfile(nex) {
    const n=Math.max(5,Math.min(99,Number(nex)||5));
    if(n>=85)return {cost:5,die:12,label:'1d12'};
    if(n>=55)return {cost:4,die:10,label:'1d10'};
    if(n>=25)return {cost:3,die:8,label:'1d8'};
    return {cost:2,die:6,label:'1d6'};
  }
  function attackSpecialProfile(nex) {
    const n=Math.max(5,Math.min(99,Number(nex)||5));
    if(n>=85)return {cost:5,totalBonus:20};
    if(n>=55)return {cost:4,totalBonus:15};
    if(n>=25)return {cost:3,totalBonus:10};
    return {cost:2,totalBonus:5};
  }
  function getAvailableTrailPowers(classKey,nex) {
    const cls=classes[classKey]; if(!cls) return [];
    return cls.trailLevels.filter(n=>n<=nex).map(n=>({nex:n,label:`Habilidade de trilha · NEX ${n}%`}));
  }
  const patentProfiles = {
    'recruta': {label:'Recruta',prestigePoints:0,credit:'Baixo',categoryLimits:{1:2,2:0,3:0,4:0}},
    'operador': {label:'Operador',prestigePoints:20,credit:'Médio',categoryLimits:{1:3,2:1,3:0,4:0}},
    'agente especial': {label:'Agente Especial',prestigePoints:50,credit:'Médio',categoryLimits:{1:3,2:2,3:1,4:0}},
    'oficial de operações': {label:'Oficial de Operações',prestigePoints:100,credit:'Alto',categoryLimits:{1:3,2:3,3:2,4:1}},
    'agente de elite': {label:'Agente de Elite',prestigePoints:200,credit:'Ilimitado',categoryLimits:{1:3,2:3,3:3,4:2}}
  };
  function getPatentProfile(value) {
    const key=normalize(value||'recruta');
    return patentProfiles[key] || patentProfiles.recruta;
  }
  function getCarryCapacity(force,{extraSpaces=0,items=[]}={}) {
    const strength=Math.max(0,Math.min(5,Math.floor(Number(force)||0)));
    const base=strength===0?2:strength*5;
    const itemBonus=(Array.isArray(items)?items:[]).reduce((sum,item)=>sum+Math.max(0,Number(item?.capacityBonus)||0),0);
    return {base,extra:Math.max(0,Number(extraSpaces)||0)+itemBonus,total:base+Math.max(0,Number(extraSpaces)||0)+itemBonus};
  }
  function evaluateInventory({force=0,items=[],patent='Recruta',extraSpaces=0}={}) {
    const rows=(Array.isArray(items)?items:[]).filter(item=>item && (item.item||item.name));
    const capacity=getCarryCapacity(force,{extraSpaces,items:rows});
    const used=rows.reduce((sum,item)=>{
      const spaces=Math.max(0,Number(item.spaces)||0);
      const quantity=Math.max(1,Math.floor(Number(item.quantity)||1));
      return sum+spaces*quantity;
    },0);
    const profile=getPatentProfile(patent);
    const categoryUsage={1:0,2:0,3:0,4:0};
    for(const item of rows){
      const raw=String(item.category??'').trim().toUpperCase();
      const category=({I:1,II:2,III:3,IV:4,'1':1,'2':2,'3':3,'4':4})[raw];
      if(category) categoryUsage[category]+=Math.max(1,Math.floor(Number(item.quantity)||1));
    }
    const categoryViolations=Object.entries(categoryUsage)
      .filter(([category,count])=>count>(profile.categoryLimits[category]??0))
      .map(([category,count])=>({category:Number(category),count,limit:profile.categoryLimits[category]??0}));
    const overloaded=used>capacity.total;
    const hardLimit=capacity.total*2;
    return {
      used,capacity:capacity.total,baseCapacity:capacity.base,bonusCapacity:capacity.extra,
      remaining:capacity.total-used,overloaded,hardLimit,exceedsHardLimit:used>hardLimit,
      defensePenalty:overloaded?-5:0,loadSkillPenalty:overloaded?-5:0,movementPenalty:overloaded?-3:0,
      patent:profile.label,credit:profile.credit,prestigePoints:profile.prestigePoints,
      categoryUsage,categoryLimits:profile.categoryLimits,categoryViolations,
      valid:used<=hardLimit&&categoryViolations.length===0
    };
  }
  function parseDiceFormula(formula) {
    const source=String(formula||'').replace(/\s+/g,'').toLowerCase();
    if(!source || !/^[0-9d+-]+$/.test(source)) return null;
    const parts=source.match(/[+-]?[^+-]+/g)||[];
    let constant=0; const dice=[];
    for(const part of parts){
      const sign=part.startsWith('-')?-1:1;
      const token=part.replace(/^[+-]/,'');
      const match=token.match(/^(\d*)d(\d+)$/);
      if(match){
        const count=Number(match[1]||1),sides=Number(match[2]);
        if(!Number.isInteger(count)||count<1||count>100||!Number.isInteger(sides)||sides<2||sides>1000)return null;
        dice.push({count,sides,sign});
      }else if(/^\d+$/.test(token)){constant+=sign*Number(token);}else return null;
    }
    return {dice,constant,source};
  }
  function rollDamageFormula(formula,{criticalMultiplier=1,bonus=0,random=Math.random}={}) {
    const parsed=parseDiceFormula(formula); if(!parsed)return {valid:false,error:'Fórmula de dano inválida.'};
    const rolls=[]; let diceTotal=0;
    for(const group of parsed.dice){
      const values=Array.from({length:group.count},()=>1+Math.floor(random()*group.sides));
      const sum=values.reduce((a,b)=>a+b,0)*group.sign;
      rolls.push({count:group.count,sides:group.sides,sign:group.sign,values,total:sum});
      diceTotal+=sum;
    }
    // Multiplicador crítico incide nos dados; modificadores numéricos ficam fora.
    const multiplier=Math.max(1,Math.min(10,Number(criticalMultiplier)||1));
    const flat=parsed.constant+(Number(bonus)||0);
    const total=Math.max(0,diceTotal*multiplier+flat);
    return {valid:true,formula:parsed.source,rolls,diceTotal,criticalMultiplier:multiplier,flat,total};
  }


  function addOneDamageDie(formula) {
    const parsed=parseDiceFormula(formula); if(!parsed||!parsed.dice.length)return formula;
    const groups=parsed.dice.map(group=>({...group})); groups[0].count+=1;
    return groups.map(group=>`${group.sign<0?'-':''}${group.count}d${group.sides}`).join('+').replace(/\+-/g,'-')+(parsed.constant?`${parsed.constant>0?'+':''}${parsed.constant}`:'');
  }

  const difficultyTable = [
    {label:'Fácil',dt:5},{label:'Média',dt:10},{label:'Difícil',dt:15},
    {label:'Muito difícil',dt:20},{label:'Formidável',dt:25},{label:'Heroica',dt:30},{label:'Quase impossível',dt:35}
  ];
  function resolveSkillTest({attribute=1,skillBonus=0,training=0,other=0,modifier=0,dt=10,random=Math.random,allowAutomaticSuccess=true}={}) {
    const flat=(Number(skillBonus)||0)+(Number(training)||0)+(Number(other)||0)+(Number(modifier)||0);
    const roll=rollTest({attribute,flatBonus:flat,random});
    const target=Math.max(0,Number(dt)||0);
    const automatic=!!allowAutomaticSuccess&&roll.selected===20;
    return {...roll,dt:target,success:automatic||roll.total>=target,automaticSuccess:automatic,margin:roll.total-target};
  }
  function resolveOpposedTest(first,second) {
    const a=first?.total??resolveSkillTest(first||{}).total;
    const b=second?.total??resolveSkillTest(second||{}).total;
    return {first:a,second:b,winner:a===b?'tie':a>b?'first':'second',tie:a===b};
  }
  function resolveExtendedTest({successes=0,failures=0,requiredSuccesses=3,maxFailures=3,complexity='Média',success=false}={}) {
    const nextSuccesses=Math.max(0,Number(successes)||0)+(success?1:0);
    const nextFailures=Math.max(0,Number(failures)||0)+(success?0:1);
    const required=Math.max(1,Math.floor(Number(requiredSuccesses)||1));
    const max=Math.max(1,Math.floor(Number(maxFailures)||3));
    return {successes:nextSuccesses,failures:nextFailures,requiredSuccesses:required,maxFailures:max,complexity,complete:nextSuccesses>=required,failed:nextFailures>=max,ongoing:nextSuccesses<required&&nextFailures<max};
  }
  function resistanceDifficulty(nex,attribute) {
    const limit=Math.min(20,Math.max(1,Math.ceil(Math.max(5,Number(nex)||5)/5)));
    return 10+limit+Math.max(0,Math.min(5,Number(attribute)||0));
  }
  function calculateHelpBonus(testResults=[],baseDT=10) {
    const dt=Math.max(0,Number(baseDT)||10);
    const passed=(Array.isArray(testResults)?testResults:[]).filter(item=>item?.success);
    const bonus=passed.reduce((sum,item)=>sum+1+Math.max(0,Math.floor(((Number(item.total)||dt)-dt)/10)),0);
    return {successes:passed.length,bonus,baseDT:dt};
  }
  function getCriticalProfile(value) {
    const source=String(value||'').trim().toLowerCase().replace(/\s+/g,'');
    const thresholdMatch=source.match(/^(\d{1,2})/);
    const multiplierMatch=source.match(/x(\d+)/);
    return {
      threat:thresholdMatch?Math.max(2,Math.min(20,Number(thresholdMatch[1]))):20,
      multiplier:multiplierMatch?Math.max(2,Math.min(10,Number(multiplierMatch[1]))):2
    };
  }
  function resolveAttack({weapon={},attribute=1,flatBonus=0,defense=0,damageBonus=0,random=Math.random,forceCritical=false}={}) {
    const attack=rollTest({attribute,flatBonus,random});
    const defenseValue=Math.max(0,Number(defense)||0);
    const hit=attack.total>=defenseValue;
    const criticalProfile=getCriticalProfile(weapon.critical);
    criticalProfile.threat=Math.max(2,criticalProfile.threat-Math.max(0,Number(weapon.threatBonus)||0));
    criticalProfile.multiplier=Math.max(2,criticalProfile.multiplier+Math.max(0,Number(weapon.criticalMultiplierBonus)||0));
    const critical=hit&&(forceCritical||attack.selected>=criticalProfile.threat);
    let damageFormula=weapon.damage||'1d4';
    const weaponEffects=Array.isArray(weapon.effects)?weapon.effects:[];
    if(weaponEffects.some(effect=>effect.key==='same_type_damage_die'))damageFormula=addOneDamageDie(damageFormula);
    for(const effect of weaponEffects.filter(effect=>effect.key==='bonus_damage_formula'))damageFormula=`${damageFormula}+${effect.value}`;
    const damage=hit?rollDamageFormula(damageFormula,{criticalMultiplier:critical?criticalProfile.multiplier:1,bonus:(Number(damageBonus)||0)+(Number(weapon.damageBonus)||0),random}):null;
    return {hit,critical,attack,defense:defenseValue,margin:attack.total-defenseValue,criticalProfile,damage,weaponName:String(weapon.name||'Ataque sem nome')};
  }
  function mitigateDamage({damage=0,damageType='',resistances={},immunities=[],vulnerabilities=[],flatReduction=0}={}) {
    const amount=Math.max(0,Number(damage)||0);
    const type=normalize(damageType);
    const immune=(Array.isArray(immunities)?immunities:[]).some(value=>normalize(value)===type);
    if(immune)return {base:amount,afterResistance:0,final:0,immune:true,resistance:0,vulnerable:false};
    let resistance=0;
    if(typeof resistances==='number')resistance=Math.max(0,resistances);
    else if(resistances&&typeof resistances==='object')resistance=Math.max(0,Number(resistances[damageType]??resistances[type])||0);
    const afterResistance=Math.max(0,amount-resistance-Math.max(0,Number(flatReduction)||0));
    const vulnerable=(Array.isArray(vulnerabilities)?vulnerabilities:[]).some(value=>normalize(value)===type);
    return {base:amount,afterResistance,final:vulnerable?afterResistance*2:afterResistance,immune:false,resistance,flatReduction:Math.max(0,Number(flatReduction)||0),vulnerable};
  }
  function ritualAccess(classKey,nex) {
    const n=Math.max(0,Number(nex)||0);
    if(classKey!=='ocultista')return {classKey,nex:n,maxCircle:0,circles:[],allowed:false};
    const circles=[5,25,55,85].filter(level=>n>=level).length;
    return {classKey,nex:n,maxCircle:circles,circles:Array.from({length:circles},(_,i)=>i+1),allowed:circles>0};
  }
  function validateRitualCast({classKey,nex,circle,cost,currentPE,spentThisTurn=0,override=false,overrideReason=''}={}) {
    const errors=[];
    const access=ritualAccess(classKey,nex);
    const requiredCircle=Math.max(1,Math.floor(Number(circle)||1));
    const requiredCost=Math.max(0,Math.floor(Number(cost)||0));
    const available=Math.max(0,Number(currentPE)||0);
    const spent=Math.max(0,Number(spentThisTurn)||0);
    const limit=Math.min(20,Math.max(1,Math.ceil(Math.max(5,Number(nex)||5)/5)));
    if(!access.allowed&&!override)errors.push('Esta ficha não possui acesso automático a rituais. Registre uma habilidade que conceda esse acesso para usar a exceção.');
    if(access.allowed&&requiredCircle>access.maxCircle&&!override)errors.push(`O personagem ainda não tem acesso ao ${requiredCircle}º círculo.`);
    if(available<requiredCost)errors.push(`PE insuficientes: custo ${requiredCost}, disponíveis ${available}.`);
    if(requiredCost+spent>limit&&!override)errors.push(`O custo excede o limite de PE por turno (${limit}). Registre a habilidade ou exceção aplicável para continuar.`);
    if(override&&!String(overrideReason||'').trim())errors.push('Descreva a habilidade ou exceção que permite esta conjuração.');
    return {valid:errors.length===0,errors,limit,requiredCost,available,remaining:Math.max(0,available-requiredCost),circle:requiredCircle,access,override:!!override,overrideReason:String(overrideReason||'').trim()};
  }
  function applyEquipmentModifications(item={},modifications=[]) {
    const result={...item,modifications:[],attackBonus:0,damageBonus:0,defenseBonus:0,threatBonus:0,extraSpaces:0,effects:[],errors:[]};
    const list=Array.isArray(modifications)?modifications:String(modifications||'').split(',').map(value=>value.trim()).filter(Boolean);
    const seen=new Set();
    for(const label of list){
      const key=normalize(label);
      if(!key)continue;
      if(seen.has(key)){result.errors.push(`Modificação repetida: ${label}.`);continue;}
      seen.add(key);
      const mod=(window.RMM_CONTENT?.equipmentModifications||[]).find(entry=>normalize(entry.name)===key);
      if(!mod){result.errors.push(`Modificação desconhecida: ${label}.`);continue;}
      if(!mod.targets.includes(item.type||'other')){result.errors.push(`${label} não é compatível com este tipo de item.`);continue;}
      if(mod.requires&&!(item.tags||[]).includes(mod.requires)){result.errors.push(`${label} exige um item com característica ${mod.requires}.`);continue;}
      result.modifications.push(mod.name);
      result.category=mod.categoryIncrease?bumpCategory(result.category):result.category;
      result.spaces=Math.max(0,Number(result.spaces)||0)+(Number(mod.spaceDelta)||0);
      result.extraSpaces+=(Number(mod.capacityBonus)||0);
      result.attackBonus+=Number(mod.attackBonus)||0;
      result.damageBonus+=Number(mod.damageBonus)||0;
      result.defenseBonus+=Number(mod.defenseBonus)||0;
      result.threatBonus+=Number(mod.threatBonus)||0;
      if(mod.damageFormula)result.damage=mod.damageFormula;
      if(mod.criticalMultiplier)result.criticalMultiplierBonus=(Number(result.criticalMultiplierBonus)||0)+Number(mod.criticalMultiplier);
      if(mod.effects)result.effects.push(...mod.effects);
    }
    return result;
  }
  function bumpCategory(value) {
    const key=String(value??'0').trim().toUpperCase();
    const numeric=({0:0,I:1,II:2,III:3,IV:4})[key]??0;
    return ['0','I','II','III','IV'][Math.min(4,numeric+1)];
  }
  function appendCriticalMultiplier(value,increment) {
    const profile=getCriticalProfile(value);
    return `${profile.threat===20?'':profile.threat+'/'}x${Math.min(10,profile.multiplier+Number(increment||0))}`;
  }
  function createTurnActionState(previous={}) {
    return {standardSpent:!!previous.standardSpent,movementSpent:Math.max(0,Math.min(2,Number(previous.movementSpent)||0)),fullActionSpent:!!previous.fullActionSpent,freeActions:Math.max(0,Number(previous.freeActions)||0),reactionsUsed:Math.max(0,Number(previous.reactionsUsed)||0)+(previous.reactionSpent?1:0)};
  }
  function spendTurnAction(previous={},action='standard') {
    const state=createTurnActionState(previous);
    const type=String(action||'').toLowerCase();
    const fail=message=>({valid:false,state,errors:[message]});
    if(state.fullActionSpent&&['standard','padrão','movement','movimento','full','completa'].includes(type))return fail('A ação completa já foi utilizada neste turno.');
    if(type==='standard'||type==='padrão'){
      if(state.standardSpent)return fail('A ação padrão já foi utilizada neste turno.');
      state.standardSpent=true;
    }else if(type==='movement'||type==='movimento'){
      const limit=state.standardSpent?1:2;
      if(state.movementSpent>=limit)return fail('Não há outra ação de movimento disponível neste turno.');
      state.movementSpent+=1;
      if(state.movementSpent===2)state.standardSpent=true;
    }else if(type==='full'||type==='completa'){
      if(state.standardSpent||state.movementSpent>0)return fail('A ação completa exige que as ações padrão e de movimento ainda estejam disponíveis.');
      state.standardSpent=true;state.movementSpent=1;state.fullActionSpent=true;
    }else if(type==='free'||type==='livre'){
      state.freeActions+=1;
    }else if(type==='reaction'||type==='reação'){
      state.reactionsUsed+=1;
    }else return fail('Tipo de ação desconhecido.');
    return {valid:true,state,errors:[],action:type};
  }
  function getTurnActionAvailability(previous={}) {
    const state=createTurnActionState(previous);
    return {standard:!state.standardSpent&&!state.fullActionSpent,movement:state.movementSpent<(state.standardSpent?1:2)&&!state.fullActionSpent,full:!state.standardSpent&&state.movementSpent===0&&!state.fullActionSpent,free:true,reaction:true};
  }
  function resolveCombatManeuver({kind='grapple',attackerTotal=0,targetTotal=0,unarmed=true,targetYielded=false}={}) {
    const key=normalize(kind);
    const margin=(Number(attackerTotal)||0)-(Number(targetTotal)||0);
    if(targetYielded)return {valid:true,success:true,kind:key,margin,effect:key==='trample'?'passage_granted':'target_yielded',distance:0,retry:false};
    if(margin===0)return {valid:true,success:false,kind:key,margin,effect:'tie',distance:0,retry:true};
    if(key==='grapple'&&!unarmed)return {valid:false,success:false,kind:key,margin,effect:'requires_unarmed_attack',distance:0,retry:false};
    if(key==='knockdown'||key==='derrubar')return {valid:true,success:margin>=5,kind:'knockdown',margin,effect:margin>=5?'prone_and_push':'resisted',distance:margin>=5?1.5:0,retry:false,requiresMargin:5};
    if(key==='disarm'||key==='desarmar')return {valid:true,success:margin>=5,kind:'disarm',margin,effect:margin>=5?'drop_item_and_push':'resisted',distance:margin>=5?1.5:0,retry:false,requiresMargin:5};
    if(key==='push'||key==='empurrar')return {valid:true,success:margin>0,kind:'push',margin,effect:margin>0?'pushed':'resisted',distance:margin>0?1.5*(1+Math.floor(margin/5)):0,retry:false};
    if(key==='grapple'||key==='agarrar')return {valid:true,success:margin>0,kind:'grapple',margin,effect:margin>0?'grappled':'resisted',distance:0,retry:false,attackPenalty:margin>0?-2:0,immobilized:margin>0};
    if(key==='feint'||key==='fintar')return {valid:true,success:margin>0,kind:'feint',margin,effect:margin>0?'flat_footed_until_end_of_next_turn':'resisted',distance:0,retry:false};
    if(key==='trample'||key==='atropelar')return {valid:true,success:margin>0,kind:'trample',margin,effect:margin>0?'advance_through_space':'movement_blocked',distance:0,retry:false};
    return {valid:false,success:false,kind:key,margin,effect:'unsupported_maneuver',distance:0,retry:false};
  }
  function sortInitiative(participants=[]) {
    return participants.map((item,index)=>({...item,_initiativeOrder:index})).sort((a,b)=>(Number(b.initiative)||0)-(Number(a.initiative)||0)||a._initiativeOrder-b._initiativeOrder).map(({_initiativeOrder,...item},index)=>({...item,turn_order:index}));
  }

  window.RMM_RULES = {skills,classes,origins,skillMap,normalize,getClassKey,getOriginKey,getTrailChoices,progression,derive,rollTest,startingAttributesValid,buildTrainedSkillSet,getAvailableClassPowers,getAvailableTrailPowers,peritoProfile,attackSpecialProfile,attributeProgress,attributesValid,validateCharacterBuild,patentProfiles,getPatentProfile,getCarryCapacity,evaluateInventory,parseDiceFormula,rollDamageFormula,difficultyTable,resolveSkillTest,resolveOpposedTest,resolveExtendedTest,resistanceDifficulty,calculateHelpBonus,getCriticalProfile,resolveAttack,mitigateDamage,ritualAccess,validateRitualCast,applyEquipmentModifications,createTurnActionState,spendTurnAction,getTurnActionAvailability,resolveCombatManeuver,sortInitiative};
})();
