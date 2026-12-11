-- Desafio Publike: o lote 2 do banco de situações, parte C: as áreas novas: limpeza, beleza, manutenção e obras, portaria, marketing e RH (9 cada) (11/12/2026; Marcelo: "pode criar umas 150 ou mais situacoes, seja
-- criativo", para o desafio virar "um passatempo que agrega valor"). Depende da 20280109120000 (as áreas novas).
--
-- 150 situações completas (com as 5 cartas e a carta extra), todas como sugeridas: só entram no banco quando a equipe
-- aprovar no Admin. 15 de atendimento e 9 de cada uma das outras 15 áreas, inclusive as 6 novas (limpeza, beleza,
-- manutenção e obras, portaria, marketing e RH). O número da figurinha é o próximo livre de cada área; uma situação com o
-- mesmo título na mesma área não entra de novo.
--
-- As regras de lei citadas, com a fonte: CLT (arts. 59, 373-A, 392, 459, 462, 477, 482, 487), Constituição (ADCT, art.
-- 10), Súmula 244 do TST, Leis 605/1949, 4.749/1965, 8.137/1990, 8.213/1991 (arts. 21, 22, 60, 93, 118), 8.245/1991,
-- 9.029/1995, 9.610/1998, 10.048/2000, 10.741/2003, 13.589/2018, 13.709/2018 (LGPD), 14.457/2022, o Código de Defesa do
-- Consumidor (arts. 18, 30, 39, 42), o ECA (art. 243), o Código Penal (art. 289), as NRs 1, 6, 10, 11, 12, 26, 32 e 35,
-- a NBR 5410 e a RDC 216/2004 da Anvisa.

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'limpeza', coalesce(max(s.numero), 0) + 1, $q$Misturar produtos$q$, $q$Mistura|que fica|mais forte?$q$,
       $q$Limpando o banheiro de um escritório, uma colega sugere misturar água sanitária com um desinfetante de amônia "para ficar mais forte" e tirar uma mancha difícil. O que você faz?$q$,
       $q$Uma boa resposta: não mistura os produtos, porque água sanitária com amônia (ou com ácidos, como alguns limpadores) solta gases tóxicos que podem intoxicar gravemente; explica o risco à colega com calma; usa um produto por vez, conforme o rótulo, enxaguando entre um e outro; abre janelas e usa luvas; e, se a mancha não sair, pede orientação à supervisão sobre o produto certo.$q$,
       'sugerida',
       $q$[{"texto": "Não misturo, porque pode soltar um gás tóxico", "faria": true, "porque": "Água sanitária com amônia ou ácido solta gases perigosos."}, {"texto": "Misturo, porque fica mais forte mesmo", "faria": false, "porque": "A mistura pode intoxicar quem respira o gás."}, {"texto": "Uso um produto por vez, seguindo o rótulo", "faria": true, "porque": "O rótulo diz como usar com segurança."}, {"texto": "Abro as janelas e uso luvas", "faria": true, "porque": "Ventilação e proteção evitam problemas com os produtos."}, {"texto": "Fecho a porta para o cheiro não sair", "faria": false, "porque": "Fechar o ambiente concentra os vapores."}]$q$::jsonb,
       $q$A colega já misturou num balde e começa a tossir e dizer que os olhos estão ardendo. O que você faz agora?$q$,
       $q$Uma boa resposta: tira a colega do banheiro na hora, para um lugar arejado; abre as janelas, se der para fazer isso sem respirar o gás, e não volta lá dentro; lava os olhos dela com água corrente, se arderem; avisa a supervisão; se ela tiver falta de ar, tosse forte ou mal-estar, chama o SAMU (192) ou liga para o Disque-Intoxicação (0800 722 6001); e não deixa ninguém entrar até o ambiente ventilar.$q$
  from privado.desafio_situacoes s where s.funcao = 'limpeza'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'limpeza' and x.titulo = $q$Misturar produtos$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'limpeza', coalesce(max(s.numero), 0) + 1, $q$Achou dinheiro$q$, $q$Achei|R$ 200.$q$,
       $q$Limpando um escritório depois do expediente, você encontra R$ 200 em dinheiro caídos embaixo de uma mesa. Não há ninguém no andar. O que você faz?$q$,
       $q$Uma boa resposta: não fica com o dinheiro; deixa no lugar ou entrega à supervisão ou à segurança do prédio, registrando o valor, a hora e o local, de preferência na frente de outra pessoa; avisa a empresa cliente, pelo canal combinado; e mantém o mesmo cuidado com qualquer objeto achado.$q$,
       'sugerida',
       $q$[{"texto": "Fico com o dinheiro, porque achado não é roubado", "faria": false, "porque": "O dinheiro tem dono. Ficar com ele é desonesto."}, {"texto": "Entrego à supervisão ou à segurança, registrando o valor", "faria": true, "porque": "O registro protege você e o dono."}, {"texto": "Peço a outra pessoa para acompanhar a entrega", "faria": true, "porque": "Uma testemunha evita qualquer dúvida."}, {"texto": "Deixo em cima da mesa sem avisar ninguém", "faria": false, "porque": "Pode sumir e a suspeita cair sobre a limpeza."}, {"texto": "Aviso a empresa cliente pelo canal combinado", "faria": true, "porque": "Assim o dono fica sabendo onde está."}]$q$::jsonb,
       $q$No dia seguinte, o dono do dinheiro diz que eram R$ 300, não R$ 200. O que você faz agora?$q$,
       $q$Uma boa resposta: mantém a calma; mostra o registro do que foi encontrado, com a hora e a testemunha; deixa a supervisão e a empresa cliente conduzirem a conversa; não se ofende nem discute; e, se houver câmeras, sugere conferir.$q$
  from privado.desafio_situacoes s where s.funcao = 'limpeza'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'limpeza' and x.titulo = $q$Achou dinheiro$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'limpeza', coalesce(max(s.numero), 0) + 1, $q$Piso molhado$q$, $q$Cuidado,|piso|molhado.$q$,
       $q$Você está limpando o corredor de um shopping e não há placas de "piso molhado" suficientes. Um senhor com bengala vem andando na sua direção. O que você faz?$q$,
       $q$Uma boa resposta: avisa o senhor com educação e o ajuda a passar por uma área seca; sinaliza a área molhada com o que tiver; limpa por faixas, deixando sempre um caminho seco; seca logo o trecho de passagem; pede à supervisão mais placas; e, de preferência, faz a limpeza pesada nos horários de menos movimento.$q$,
       'sugerida',
       $q$[{"texto": "Aviso o senhor e indico um caminho seco", "faria": true, "porque": "Uma queda pode machucar muito uma pessoa idosa."}, {"texto": "Continuo limpando, porque ele vai ver que está molhado", "faria": false, "porque": "Nem todo mundo percebe. A queda é uma das maiores causas de acidente."}, {"texto": "Limpo por faixas, deixando um caminho seco", "faria": true, "porque": "As pessoas passam sem pisar no molhado."}, {"texto": "Peço à supervisão mais placas", "faria": true, "porque": "A sinalização é parte da segurança."}, {"texto": "Seco só no fim, quando terminar tudo", "faria": false, "porque": "O chão fica molhado tempo demais com gente passando."}]$q$::jsonb,
       $q$Mesmo com o aviso, uma moça escorrega e cai, reclamando de dor no tornozelo. O que você faz agora?$q$,
       $q$Uma boa resposta: ajuda a moça a ficar parada, sem forçar o pé; chama a segurança ou a brigada do shopping e a supervisão; se a dor for forte, inchar ou houver suspeita de fratura, pede atendimento médico (o socorro do shopping ou o SAMU); não discute a culpa; e registra o ocorrido.$q$
  from privado.desafio_situacoes s where s.funcao = 'limpeza'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'limpeza' and x.titulo = $q$Piso molhado$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'limpeza', coalesce(max(s.numero), 0) + 1, $q$Lixo hospitalar$q$, $q$Agulha|no saco preto.$q$,
       $q$Você faz a limpeza de uma clínica e, ao recolher um saco de lixo comum (preto), vê uma agulha furando o plástico. O que você faz?$q$,
       $q$Uma boa resposta: não aperta nem pressiona o saco contra o corpo; segura com cuidado pela parte de cima, com luvas grossas, e deixa num lugar seguro; avisa a responsável pela clínica, porque agulha vai no coletor de perfurocortantes, não no lixo comum; não tenta tirar a agulha com a mão; e, se se furar, lava o local com água e sabão e procura atendimento na hora.$q$,
       'sugerida',
       $q$[{"texto": "Seguro o saco pela parte de cima, longe do corpo", "faria": true, "porque": "Assim a agulha não fura você."}, {"texto": "Aperto o saco para caber mais lixo", "faria": false, "porque": "Apertar é o jeito mais comum de se furar."}, {"texto": "Aviso a responsável pela clínica", "faria": true, "porque": "A agulha devia ir para o coletor certo. A clínica precisa corrigir."}, {"texto": "Tiro a agulha com a mão e jogo no lixo", "faria": false, "porque": "Mexer na agulha com a mão é risco de se furar."}, {"texto": "Se eu me furar, lavo e procuro atendimento na hora", "faria": true, "porque": "Agulha usada pode transmitir doenças. O atendimento é urgente."}]$q$::jsonb,
       $q$A responsável diz que é só jogar fora e que isso acontece sempre. O que você faz agora?$q$,
       $q$Uma boa resposta: explica com respeito o risco de se furar e de passar doenças; avisa a sua supervisão da empresa de limpeza; pede que a clínica separe os perfurocortantes no coletor certo; usa luvas grossas e cuidado redobrado; e registra a situação.$q$
  from privado.desafio_situacoes s where s.funcao = 'limpeza'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'limpeza' and x.titulo = $q$Lixo hospitalar$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'limpeza', coalesce(max(s.numero), 0) + 1, $q$Pressa no hotel$q$, $q$Quarto|em 20|minutos.$q$,
       $q$Você é camareira num hotel. A recepção pede que o quarto 304 fique pronto em 20 minutos, porque o hóspede chegou cedo. O quarto está muito bagunçado, e o normal é levar 40 minutos. O que você faz?$q$,
       $q$Uma boa resposta: avisa a recepção, com sinceridade, quanto tempo leva de verdade; pede ajuda de outra camareira, se houver, para dividir as tarefas; prioriza o que não pode faltar (cama, banheiro limpo e higienizado, toalhas, lixo); não pula a higiene do banheiro; e confere o quarto antes de liberar.$q$,
       'sugerida',
       $q$[{"texto": "Aviso a recepção quanto tempo leva de verdade", "faria": true, "porque": "Com a informação certa, a recepção ajeita o hóspede."}, {"texto": "Arrumo só a cama e libero", "faria": false, "porque": "Banheiro sujo é a maior reclamação de hóspede."}, {"texto": "Peço ajuda de outra camareira para dividir", "faria": true, "porque": "Duas pessoas fazem o quarto mais rápido."}, {"texto": "Pulo a higiene do banheiro para ganhar tempo", "faria": false, "porque": "Higiene não é opcional. O hóspede percebe."}, {"texto": "Confiro o quarto antes de liberar", "faria": true, "porque": "Conferir evita voltar por causa de um detalhe."}]$q$::jsonb,
       $q$O hóspede reclama na recepção que o quarto não ficou pronto em 20 minutos e quer falar com a camareira. O que você faz agora?$q$,
       $q$Uma boa resposta: deixa a recepção conduzir a conversa, que é o papel dela; se for chamada, atende com educação, explica que o quarto está sendo preparado com cuidado e diz o tempo que falta; termina o quarto bem; e avisa a supervisão.$q$
  from privado.desafio_situacoes s where s.funcao = 'limpeza'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'limpeza' and x.titulo = $q$Pressa no hotel$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'limpeza', coalesce(max(s.numero), 0) + 1, $q$Produto acabou$q$, $q$Acabou|o desinfetante.$q$,
       $q$Você limpa uma escola e o desinfetante acabou no meio da semana. A supervisora diz que o pedido só chega na segunda. Os banheiros das crianças precisam ser limpos todo dia. O que você faz?$q$,
       $q$Uma boa resposta: avisa a supervisora e a direção da escola; procura uma alternativa segura e aprovada (outro produto de limpeza disponível, usado conforme o rótulo); não mistura produtos nem improvisa receita caseira perigosa; prioriza os lugares mais críticos (banheiros, bebedouros, maçanetas); registra a falta; e sugere um controle de estoque com aviso quando estiver acabando.$q$,
       'sugerida',
       $q$[{"texto": "Aviso a supervisora e a direção da escola", "faria": true, "porque": "Elas podem comprar com urgência ou mandar outro produto."}, {"texto": "Paro de limpar os banheiros até segunda", "faria": false, "porque": "Banheiro de escola sem limpeza é risco para as crianças."}, {"texto": "Uso outro produto aprovado, conforme o rótulo", "faria": true, "porque": "Há produtos que servem para a limpeza do dia."}, {"texto": "Misturo os restos de produtos que sobraram", "faria": false, "porque": "Misturar produtos pode soltar gases tóxicos."}, {"texto": "Sugiro um controle de estoque com aviso", "faria": true, "porque": "Assim o produto não acaba de surpresa."}]$q$::jsonb,
       $q$A direção sugere usar vinagre com água sanitária, como uma receita caseira. O que você faz agora?$q$,
       $q$Uma boa resposta: explica com respeito que vinagre com água sanitária não pode ser misturado, porque solta um gás tóxico; propõe usar a água sanitária sozinha, diluída conforme o rótulo, ou comprar o desinfetante com urgência; e registra a orientação.$q$
  from privado.desafio_situacoes s where s.funcao = 'limpeza'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'limpeza' and x.titulo = $q$Produto acabou$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'limpeza', coalesce(max(s.numero), 0) + 1, $q$Colega machucou as costas$q$, $q$Ai,|as costas.$q$,
       $q$Durante a limpeza de um galpão, uma colega tenta levantar sozinha um balde grande cheio de água e sente uma dor forte nas costas. Ela diz que vai continuar porque não pode faltar. O que você faz?$q$,
       $q$Uma boa resposta: pede que ela pare e não carregue mais peso; ajuda a sentar ou deitar de um jeito confortável; avisa a supervisão; se a dor for forte, não passar ou houver formigamento nas pernas, orienta procurar atendimento médico; lembra que a falta com atestado é justificada e que, se a lesão foi no trabalho, a empresa registra a CAT; e sugere o carrinho de balde e encher pela metade para não carregar peso.$q$,
       'sugerida',
       $q$[{"texto": "Peço para ela parar e não carregar mais peso", "faria": true, "porque": "Continuar pode piorar a lesão."}, {"texto": "Digo para ela tomar um remédio e seguir", "faria": false, "porque": "Remédio por conta própria esconde a dor e pode piorar a lesão."}, {"texto": "Aviso a supervisão", "faria": true, "porque": "A supervisão organiza o trabalho e o atendimento."}, {"texto": "Oriento procurar atendimento se a dor for forte", "faria": true, "porque": "Dor forte ou formigamento precisam de avaliação."}, {"texto": "Sugiro usar o carrinho de balde e encher pela metade", "faria": true, "porque": "Menos peso evita novas lesões."}]$q$::jsonb,
       $q$A supervisora diz que, se ela sair para o médico, vai descontar o dia. O que você faz agora?$q$,
       $q$Uma boa resposta: orienta com respeito que a falta para atendimento médico com atestado é justificada e não pode ser descontada (Lei 605/1949, art. 6º, § 1º); que, se o problema aconteceu no trabalho, a empresa deve registrar a CAT; sugere que a colega procure atendimento mesmo assim e guarde o atestado; e, se houver pressão, ela pode procurar o RH da empresa de limpeza.$q$
  from privado.desafio_situacoes s where s.funcao = 'limpeza'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'limpeza' and x.titulo = $q$Colega machucou as costas$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'limpeza', coalesce(max(s.numero), 0) + 1, $q$Lixo separado$q$, $q$Recicla|ou não?$q$,
       $q$O condomínio onde você trabalha começou a separar o lixo reciclável. Muitos moradores continuam misturando tudo, e o caminhão da coleta seletiva recusou o material. O síndico pede uma solução. O que você faz?$q$,
       $q$Uma boa resposta: entende onde está o problema (os moradores, as lixeiras, a falta de informação); sugere ao síndico avisos simples e visíveis nas lixeiras (o que vai em cada uma, com imagens); propõe um comunicado aos moradores; organiza as lixeiras identificadas por cor; faz uma separação quando possível, sem colocar a saúde em risco (sem mexer em material cortante ou sujo sem proteção); e acompanha se a coleta voltou a aceitar.$q$,
       'sugerida',
       $q$[{"texto": "Proponho avisos com imagens nas lixeiras", "faria": true, "porque": "Informação simples ajuda os moradores a separar certo."}, {"texto": "Separo tudo com as mãos, sem luvas", "faria": false, "porque": "O lixo pode ter vidro, agulha ou material sujo."}, {"texto": "Sugiro um comunicado aos moradores", "faria": true, "porque": "Os moradores precisam saber o que mudou e por quê."}, {"texto": "Coloco tudo como lixo comum e esqueço a reciclagem", "faria": false, "porque": "O condomínio decidiu reciclar. O certo é ajudar a funcionar."}, {"texto": "Organizo as lixeiras identificadas por cor", "faria": true, "porque": "Lixeira identificada facilita a separação."}]$q$::jsonb,
       $q$Um morador reclama, irritado, que não é obrigado a separar lixo e que isso é trabalho da limpeza. O que você faz agora?$q$,
       $q$Uma boa resposta: responde com educação, sem discutir; explica que a separação foi decidida pelo condomínio e que ajuda a coleta a aceitar o material; sugere que ele fale com o síndico; e leva a reclamação ao síndico.$q$
  from privado.desafio_situacoes s where s.funcao = 'limpeza'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'limpeza' and x.titulo = $q$Lixo separado$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'limpeza', coalesce(max(s.numero), 0) + 1, $q$Chave do apartamento$q$, $q$Esqueceu|a chave|comigo.$q$,
       $q$Você é diarista e, ao sair do trabalho, percebe que ficou com a chave do apartamento da patroa, que viajou por uma semana. Você mora longe. O que você faz?$q$,
       $q$Uma boa resposta: avisa a patroa na hora, por mensagem, explicando o que aconteceu; combina com ela o que fazer (guardar com segurança até a volta, deixar com o porteiro, se ela autorizar, ou outra pessoa de confiança dela); não entrega a chave a ninguém sem a autorização dela; guarda com cuidado; e, no futuro, confere tudo antes de sair.$q$,
       'sugerida',
       $q$[{"texto": "Aviso a patroa na hora", "faria": true, "porque": "Ela precisa saber onde está a chave da casa dela."}, {"texto": "Deixo a chave com o porteiro sem avisar", "faria": false, "porque": "A patroa decide com quem a chave fica."}, {"texto": "Combino com ela o que fazer com a chave", "faria": true, "porque": "Assim ela fica tranquila durante a viagem."}, {"texto": "Uso a chave para voltar e arrumar mais coisas", "faria": false, "porque": "Entrar sem ser combinado não é certo."}, {"texto": "Guardo a chave com cuidado até combinar", "faria": true, "porque": "A chave da casa de alguém é responsabilidade."}]$q$::jsonb,
       $q$A patroa não responde, e o vizinho liga dizendo que a torneira do apartamento está vazando para o andar de baixo. O que você faz agora?$q$,
       $q$Uma boa resposta: tenta de novo falar com a patroa e com alguém de confiança dela; avisa o síndico ou o zelador, que podem fechar o registro geral de água; só entra no apartamento se a patroa autorizar (por mensagem) ou junto com o síndico, para fechar a água; registra o que foi feito, com fotos; e mantém a patroa informada.$q$
  from privado.desafio_situacoes s where s.funcao = 'limpeza'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'limpeza' and x.titulo = $q$Chave do apartamento$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'beleza', coalesce(max(s.numero), 0) + 1, $q$Alergia na tintura$q$, $q$Coçou|na cabeça.$q$,
       $q$No salão, uma cliente nova quer pintar o cabelo de castanho e diz que tem pressa. Você pergunta sobre alergia, e ela diz que nunca fez o teste. A marca da tintura recomenda o teste de mecha e de pele 48 horas antes. O que você faz?$q$,
       $q$Uma boa resposta: explica com calma, sem assustar, que a tintura pode causar alergia e que o fabricante recomenda o teste de sensibilidade antes; oferece fazer o teste hoje e marcar a coloração em 48 horas; se ela insistir em fazer hoje, explica o risco, e o salão decide se aceita, seguindo a regra da casa (muitos salões pedem a assinatura de um termo); oferece outros serviços para hoje; e registra.$q$,
       'sugerida',
       $q$[{"texto": "Explico a recomendação do teste de sensibilidade", "faria": true, "porque": "A alergia à tintura pode ser grave."}, {"texto": "Pinto logo, porque ela está com pressa", "faria": false, "porque": "Uma reação alérgica pode ser séria e ficar para a cliente e o salão."}, {"texto": "Ofereço fazer o teste hoje e pintar em 48 horas", "faria": true, "porque": "É seguro e a cliente não perde a viagem."}, {"texto": "Digo que essa marca nunca dá alergia", "faria": false, "porque": "Qualquer tintura pode dar alergia. Não se promete o que não se sabe."}, {"texto": "Ofereço outro serviço para hoje", "faria": true, "porque": "Ela sai do salão atendida."}]$q$::jsonb,
       $q$Durante a aplicação de outra cliente, que fez o teste antes, ela começa a sentir ardência forte e o couro cabeludo fica vermelho. O que você faz agora?$q$,
       $q$Uma boa resposta: para a aplicação na hora; enxágua bem com bastante água; não aplica outros produtos para "acalmar"; observa se há inchaço no rosto, falta de ar ou mal-estar e, nesse caso, chama o SAMU (192); orienta procurar um médico, mesmo se melhorar; avisa a responsável pelo salão; e registra o produto e o lote.$q$
  from privado.desafio_situacoes s where s.funcao = 'beleza'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'beleza' and x.titulo = $q$Alergia na tintura$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'beleza', coalesce(max(s.numero), 0) + 1, $q$Corte que não gostou$q$, $q$Não era|isso que|eu queria!$q$,
       $q$Você terminou um corte que a cliente pediu "só as pontas", e cortou 5 cm. Ela olha no espelho, fica muito chateada e diz que pediu só um pouquinho. O que você faz?$q$,
       $q$Uma boa resposta: escuta sem discutir; reconhece que a expectativa não foi atendida e pede desculpas; vê o que dá para fazer agora (ajustar o corte para ficar harmônico, uma finalização bonita, um tratamento); não cobra o serviço ou oferece uma compensação, conforme a regra do salão; aprende a confirmar o comprimento mostrando com os dedos ou com uma foto antes de cortar; e mantém o respeito.$q$,
       'sugerida',
       $q$[{"texto": "Escuto sem discutir e peço desculpas", "faria": true, "porque": "Ela está chateada. Ouvir é o primeiro passo."}, {"texto": "Digo que ela pediu exatamente isso", "faria": false, "porque": "Discutir não devolve o cabelo e perde a cliente."}, {"texto": "Vejo o que dá para melhorar agora: ajuste e finalização", "faria": true, "porque": "Às vezes um ajuste deixa o corte bonito."}, {"texto": "Ofereço não cobrar ou uma compensação, conforme a regra do salão", "faria": true, "porque": "Reconhecer o erro na prática mostra respeito."}, {"texto": "Passo a confirmar o comprimento com os dedos ou com foto", "faria": true, "porque": "\"Só as pontas\" é diferente para cada pessoa."}]$q$::jsonb,
       $q$A cliente diz que vai postar nas redes que o salão estragou o cabelo dela. O que você faz agora?$q$,
       $q$Uma boa resposta: mantém a calma; repete o pedido de desculpas; oferece de novo uma solução (um tratamento, uma hidratação, o próximo serviço sem custo, se o salão autorizar); chama a responsável pelo salão; não ameaça nem discute; e respeita a decisão dela.$q$
  from privado.desafio_situacoes s where s.funcao = 'beleza'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'beleza' and x.titulo = $q$Corte que não gostou$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'beleza', coalesce(max(s.numero), 0) + 1, $q$Alicate esterilizado$q$, $q$O alicate|é novo?$q$,
       $q$No salão de unhas, a cliente pergunta se o alicate foi esterilizado. Você percebe que a colega da manhã só lavou os alicates com água e sabão, porque a estufa quebrou. O que você faz?$q$,
       $q$Uma boa resposta: não usa alicate só lavado, porque instrumentos que podem ter contato com sangue precisam ser esterilizados (podem transmitir hepatite e outras doenças); diz a verdade à cliente com tranquilidade; usa um kit esterilizado e lacrado, se houver, ou o kit dela, se ela tiver; avisa a responsável pelo salão sobre a estufa; sugere ter a autoclave ou kits descartáveis de reserva; e não atende com material sem esterilizar.$q$,
       'sugerida',
       $q$[{"texto": "Uso, porque foi lavado com sabão", "faria": false, "porque": "Lavar não esteriliza. Alicate com sangue pode transmitir hepatite."}, {"texto": "Digo a verdade à cliente, com tranquilidade", "faria": true, "porque": "Ser sincera passa confiança."}, {"texto": "Uso um kit esterilizado e lacrado, se houver", "faria": true, "porque": "O lacre mostra que o material está seguro."}, {"texto": "Aviso a responsável pelo salão sobre a estufa", "faria": true, "porque": "Sem esterilização, o salão não pode atender com esses instrumentos."}, {"texto": "Passo álcool e uso", "faria": false, "porque": "Álcool não esteriliza o alicate."}]$q$::jsonb,
       $q$Não há kit esterilizado e a cliente diz que confia em você e quer fazer assim mesmo. O que você faz agora?$q$,
       $q$Uma boa resposta: agradece a confiança, mas não faz com material sem esterilizar, porque o risco é para a saúde dela e das próximas clientes; oferece um serviço sem cutícula (só esmaltação, com lixa descartável) ou remarcar; avisa a responsável; e registra.$q$
  from privado.desafio_situacoes s where s.funcao = 'beleza'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'beleza' and x.titulo = $q$Alicate esterilizado$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'beleza', coalesce(max(s.numero), 0) + 1, $q$Cliente quer desconto$q$, $q$Faz|mais barato?$q$,
       $q$Uma cliente frequente do salão pede desconto num pacote de 4 escovas e diz que no salão do lado fazem por menos. Você é a cabeleireira, e quem define preço é a dona. O que você faz?$q$,
       $q$Uma boa resposta: agradece a preferência; explica com educação que quem define o preço é a dona; mostra o que o seu serviço tem de diferente (os produtos, o cuidado, o tempo); leva a proposta à dona, que pode criar um pacote ou um desconto para clientes frequentes; não fala mal do outro salão; e dá uma resposta à cliente com prazo.$q$,
       'sugerida',
       $q$[{"texto": "Dou o desconto por conta própria", "faria": false, "porque": "Preço é decisão da dona. E cria um problema com as colegas."}, {"texto": "Explico que a dona define o preço e levo a proposta a ela", "faria": true, "porque": "A dona pode criar um pacote para clientes frequentes."}, {"texto": "Falo mal do salão do lado", "faria": false, "porque": "Atacar o concorrente tira a sua credibilidade."}, {"texto": "Mostro o que o meu serviço tem de diferente", "faria": true, "porque": "A cliente entende o valor do que paga."}, {"texto": "Dou uma resposta com prazo", "faria": true, "porque": "A cliente não fica esperando sem saber."}]$q$::jsonb,
       $q$A dona cria um pacote com 10% de desconto, mas a cliente quer 20%, senão vai para o outro salão. O que você faz agora?$q$,
       $q$Uma boa resposta: apresenta o pacote com 10% e as vantagens; não promete mais do que a dona autorizou; se ela insistir, leva de novo à dona; respeita a decisão da cliente, sem cara feia, e deixa a porta aberta.$q$
  from privado.desafio_situacoes s where s.funcao = 'beleza'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'beleza' and x.titulo = $q$Cliente quer desconto$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'beleza', coalesce(max(s.numero), 0) + 1, $q$Agenda furada$q$, $q$Duas|clientes|às 14h.$q$,
       $q$No salão, duas clientes chegam às 14h para escova com você. Uma marcou pelo WhatsApp e a outra pelo telefone com a recepcionista. Você só tem esse horário. O que você faz?$q$,
       $q$Uma boa resposta: pede desculpas às duas pelo erro do salão; confere a agenda e quem marcou primeiro; oferece soluções: uma é atendida agora e a outra por outra profissional livre, ou em um horário próximo, com uma cortesia (uma hidratação, um desconto, se a dona permitir); não deixa nenhuma das duas sem resposta; e depois propõe uma agenda única para o WhatsApp e o telefone.$q$,
       'sugerida',
       $q$[{"texto": "Peço desculpas às duas pelo erro do salão", "faria": true, "porque": "O erro foi do salão, não delas."}, {"texto": "Atendo a que chegou primeiro e mando a outra embora", "faria": false, "porque": "A outra também marcou. Merece uma solução."}, {"texto": "Ofereço outra profissional livre ou um horário próximo", "faria": true, "porque": "Uma solução rápida evita perder a cliente."}, {"texto": "Ofereço uma cortesia, se a dona permitir", "faria": true, "porque": "Compensar o transtorno mostra respeito."}, {"texto": "Proponho uma agenda única para todos os canais", "faria": true, "porque": "Uma agenda só evita marcar duas vezes."}]$q$::jsonb,
       $q$As duas querem ser atendidas por você e começam a discutir na recepção. O que você faz agora?$q$,
       $q$Uma boa resposta: mantém a calma e conduz a conversa com respeito; propõe uma solução justa (quem marcou primeiro fica com o horário, e a outra recebe um horário prioritário hoje mesmo, com uma cortesia); chama a dona se precisar; e não toma partido de forma grosseira.$q$
  from privado.desafio_situacoes s where s.funcao = 'beleza'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'beleza' and x.titulo = $q$Agenda furada$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'beleza', coalesce(max(s.numero), 0) + 1, $q$Pele irritada$q$, $q$Ardeu|depois da|depilação.$q$,
       $q$Na clínica de estética, depois de uma depilação com cera, a cliente mostra a virilha muito vermelha, com bolhas pequenas, e diz que está ardendo. O que você faz?$q$,
       $q$Uma boa resposta: leva a sério; para qualquer procedimento na área; aplica uma compressa fria (sem gelo direto na pele); não passa produtos por conta própria; confere a temperatura da cera usada; orienta a cliente a procurar um médico se as bolhas aumentarem, houver dor forte ou sinais de infecção; avisa a responsável pela clínica; registra o atendimento; e revisa o procedimento (a temperatura da cera, o teste na pele).$q$,
       'sugerida',
       $q$[{"texto": "Aplico uma compressa fria, sem gelo direto na pele", "faria": true, "porque": "O frio alivia a ardência sem machucar mais."}, {"texto": "Passo uma pomada que eu tenho na bolsa", "faria": false, "porque": "Remédio por conta própria pode piorar a lesão."}, {"texto": "Confiro a temperatura da cera usada", "faria": true, "porque": "Cera quente demais causa queimadura."}, {"texto": "Oriento procurar um médico se piorar", "faria": true, "porque": "Bolhas podem infeccionar e precisar de tratamento."}, {"texto": "Digo que é normal e que passa", "faria": false, "porque": "Bolhas não são normais depois da depilação."}]$q$::jsonb,
       $q$No dia seguinte, a cliente manda fotos com as bolhas maiores e diz que vai processar a clínica. O que você faz agora?$q$,
       $q$Uma boa resposta: responde com respeito e sem discutir; orienta a cliente a procurar atendimento médico agora; avisa a responsável pela clínica, que conversa com ela e decide como ajudar (pagar a consulta, acompanhar o caso); guarda o registro do atendimento; e não admite nem nega culpa por conta própria.$q$
  from privado.desafio_situacoes s where s.funcao = 'beleza'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'beleza' and x.titulo = $q$Pele irritada$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'beleza', coalesce(max(s.numero), 0) + 1, $q$Menor de idade$q$, $q$Quero|fazer a|sobrancelha.$q$,
       $q$No estúdio de estética, uma garota de 15 anos pede para fazer uma micropigmentação nas sobrancelhas. Ela diz que a mãe deixou, mas está sozinha. O que você faz?$q$,
       $q$Uma boa resposta: não faz o procedimento numa adolescente sem a presença e a autorização por escrito do pai, da mãe ou do responsável, conforme a regra do estúdio e as normas locais; explica com educação que é para a segurança dela; oferece marcar uma avaliação com o responsável junto; e registra.$q$,
       'sugerida',
       $q$[{"texto": "Faço, porque ela disse que a mãe deixou", "faria": false, "porque": "Para menor de idade, o responsável precisa estar junto e autorizar por escrito."}, {"texto": "Explico com educação que o responsável precisa vir junto", "faria": true, "porque": "É uma regra de segurança para ela e para o estúdio."}, {"texto": "Peço para ela falsificar a assinatura da mãe", "faria": false, "porque": "Isso é errado e coloca o estúdio em risco."}, {"texto": "Ofereço marcar uma avaliação com o responsável", "faria": true, "porque": "Ela não sai sem uma solução."}, {"texto": "Registro o atendimento", "faria": true, "porque": "O registro mostra que o estúdio seguiu a regra."}]$q$::jsonb,
       $q$A garota liga para a mãe, que diz pelo telefone que autoriza. O que você faz agora?$q$,
       $q$Uma boa resposta: agradece; explica com educação que, para um procedimento como esse, o estúdio pede a presença do responsável e a autorização assinada, como a regra da casa; marca o horário para as duas virem juntas; e não faz o procedimento só com a autorização por telefone.$q$
  from privado.desafio_situacoes s where s.funcao = 'beleza'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'beleza' and x.titulo = $q$Menor de idade$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'beleza', coalesce(max(s.numero), 0) + 1, $q$Colega roubando cliente$q$, $q$Ela levou|a minha|cliente.$q$,
       $q$No salão, você percebe que uma colega anda passando o número pessoal dela para as suas clientes e oferecendo atendimento em casa, mais barato. O que você faz?$q$,
       $q$Uma boa resposta: não briga na frente das clientes; conversa com a colega em particular, com calma, dizendo o que viu; se não resolver, leva à dona do salão, porque a prática pode prejudicar o salão todo; não fala mal da colega para as clientes; e foca em atender bem para a cliente querer ficar.$q$,
       'sugerida',
       $q$[{"texto": "Converso com a colega em particular", "faria": true, "porque": "Uma conversa direta pode resolver."}, {"texto": "Brigo com ela na frente das clientes", "faria": false, "porque": "As clientes ficam constrangidas, e o salão perde."}, {"texto": "Levo à dona, se não resolver", "faria": true, "porque": "A dona define a regra para todas."}, {"texto": "Falo mal dela para as minhas clientes", "faria": false, "porque": "Fofoca piora o clima e a imagem do salão."}, {"texto": "Foco em atender bem para a cliente querer ficar", "faria": true, "porque": "O melhor jeito de manter a cliente é o serviço."}]$q$::jsonb,
       $q$A dona diz que não pode fazer nada, porque as profissionais são parceiras e não funcionárias. O que você faz agora?$q$,
       $q$Uma boa resposta: entende a posição da dona; sugere combinar uma regra clara para todas as parceiras (o contrato de parceria pode prever o que pode e o que não pode); continua atendendo bem; e mantém o respeito com a colega.$q$
  from privado.desafio_situacoes s where s.funcao = 'beleza'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'beleza' and x.titulo = $q$Colega roubando cliente$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'beleza', coalesce(max(s.numero), 0) + 1, $q$Influencer quer permuta$q$, $q$Faço em|troca de|post?$q$,
       $q$Uma influenciadora com 20 mil seguidores pede para fazer cabelo e unhas de graça no salão, em troca de um post. A dona está fora e você está na recepção. O que você faz?$q$,
       $q$Uma boa resposta: agradece o interesse com educação; não fecha nada por conta própria, porque a permuta é decisão da dona; anota o contato, os números dela (seguidores, alcance, público) e a proposta (o que ela entrega, quantos posts, quando); passa para a dona com essas informações; e combina um prazo para a resposta.$q$,
       'sugerida',
       $q$[{"texto": "Aceito na hora, porque é propaganda de graça", "faria": false, "porque": "A dona decide o que o salão oferece. E nem toda permuta compensa."}, {"texto": "Anoto o contato e a proposta para a dona", "faria": true, "porque": "A dona decide com as informações certas."}, {"texto": "Peço os números dela: seguidores, alcance e público", "faria": true, "porque": "Saber se o público é da cidade ajuda a decidir."}, {"texto": "Digo que o salão não faz permuta, sem perguntar à dona", "faria": false, "porque": "Pode ser uma boa oportunidade. A decisão é da dona."}, {"texto": "Combino um prazo para dar a resposta", "faria": true, "porque": "Ela não fica esperando sem retorno."}]$q$::jsonb,
       $q$A dona aceita, mas depois do serviço a influenciadora não posta nada e não responde mais. O que você faz agora?$q$,
       $q$Uma boa resposta: avisa a dona; manda uma mensagem educada lembrando o combinado; se não houver resposta, a dona decide o que fazer; e sugere que as próximas permutas sejam combinadas por escrito, com o que será entregue e quando.$q$
  from privado.desafio_situacoes s where s.funcao = 'beleza'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'beleza' and x.titulo = $q$Influencer quer permuta$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'manutencao', coalesce(max(s.numero), 0) + 1, $q$Tomada esquentando$q$, $q$A tomada|está|quente.$q$,
       $q$Você é eletricista de manutenção num prédio comercial. Uma loja chama porque a tomada do micro-ondas está quente e com cheiro de queimado. A dona quer que você "dê só um jeitinho" porque o almoço dos funcionários é em 10 minutos. O que você faz?$q$,
       $q$Uma boa resposta: manda desligar o micro-ondas e tirar da tomada, se for seguro; desliga o circuito no quadro antes de mexer; verifica a causa (tomada e fiação subdimensionadas, mau contato, extensão ou benjamim, sobrecarga); troca a tomada e corrige a ligação com material adequado e dentro das normas (a NBR 5410 trata das instalações de baixa tensão); não faz gambiarra; e orienta a loja a não usar benjamim para aparelhos de alta potência.$q$,
       'sugerida',
       $q$[{"texto": "Peço para desligar o micro-ondas e tirar da tomada", "faria": true, "porque": "Tomada quente com cheiro de queimado pode pegar fogo."}, {"texto": "Desligo o circuito no quadro antes de mexer", "faria": true, "porque": "Mexer com energia ligada é risco de choque (NR 10)."}, {"texto": "Coloco uma fita isolante e libero", "faria": false, "porque": "Fita não resolve o aquecimento. Pode virar incêndio."}, {"texto": "Procuro a causa: fiação, mau contato ou sobrecarga", "faria": true, "porque": "Sem achar a causa, o problema volta."}, {"texto": "Oriento não usar benjamim em aparelhos potentes", "faria": true, "porque": "O benjamim sobrecarrega a tomada."}]$q$::jsonb,
       $q$Você vê que o circuito do micro-ondas é o mesmo das geladeiras e da iluminação da loja, e o disjuntor é maior do que o fio aguenta. O que você faz agora?$q$,
       $q$Uma boa resposta: explica à dona o risco (o disjuntor maior que o fio não desarma e o fio pode esquentar e pegar fogo); propõe a correção: disjuntor compatível com o fio e um circuito separado para o micro-ondas; não deixa a instalação no estado em que está; avisa a administração do prédio; e registra o que encontrou.$q$
  from privado.desafio_situacoes s where s.funcao = 'manutencao'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'manutencao' and x.titulo = $q$Tomada esquentando$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'manutencao', coalesce(max(s.numero), 0) + 1, $q$Trabalho em altura$q$, $q$Sobe aí|rapidinho.$q$,
       $q$O síndico pede que você troque uma lâmpada no teto da garagem, a 5 metros de altura, usando uma escada comum apoiada num carro. Você não tem cinto nem ninguém para segurar a escada. O que você faz?$q$,
       $q$Uma boa resposta: não sobe assim, porque trabalho acima de 2 metros com risco de queda tem regras próprias (NR 35: planejamento, treinamento, equipamentos como cinto e ponto de ancoragem); explica o risco ao síndico; propõe o jeito seguro (uma escada adequada e firme no chão, ou plataforma, ou andaime; uma pessoa ajudando; o equipamento de proteção); combina outro horário com os equipamentos; e registra.$q$,
       'sugerida',
       $q$[{"texto": "Subo rápido, porque é só uma lâmpada", "faria": false, "porque": "Uma queda de 5 metros pode matar."}, {"texto": "Explico o risco e as regras para trabalho em altura", "faria": true, "porque": "Acima de 2 metros, a NR 35 se aplica."}, {"texto": "Apoio a escada no carro para ganhar altura", "faria": false, "porque": "O carro pode se mover e a escada escorregar."}, {"texto": "Proponho uma escada adequada, plataforma ou andaime", "faria": true, "porque": "O equipamento certo deixa o trabalho seguro."}, {"texto": "Peço uma pessoa para ajudar e os equipamentos de proteção", "faria": true, "porque": "Trabalho em altura não se faz sozinho."}]$q$::jsonb,
       $q$O síndico diz que o eletricista anterior sempre fez assim e que, se você não fizer, ele chama outro. O que você faz agora?$q$,
       $q$Uma boa resposta: mantém a recusa com respeito; explica que o risco é real e que um acidente também traz responsabilidade para o condomínio; oferece fazer no mesmo dia, se ele providenciar o equipamento, ou orçar o aluguel da plataforma; e registra a orientação.$q$
  from privado.desafio_situacoes s where s.funcao = 'manutencao'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'manutencao' and x.titulo = $q$Trabalho em altura$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'manutencao', coalesce(max(s.numero), 0) + 1, $q$Vazamento no teto$q$, $q$Está|pingando.$q$,
       $q$Num prédio de escritórios, a água está pingando do teto de gesso em cima de uma mesa com computadores. É sexta às 17h. O que você faz?$q$,
       $q$Uma boa resposta: protege primeiro as pessoas e os equipamentos: pede para desligar e afastar os computadores e cobrir a área; coloca um balde; desliga a energia da área, se a água estiver perto de tomadas ou luminárias; procura a origem (o andar de cima, um cano, o ar-condicionado, o telhado) e fecha o registro correspondente; avisa a administração; se o gesso estiver estufado, isola a área, porque pode cair; e registra com fotos.$q$,
       'sugerida',
       $q$[{"texto": "Afasto os computadores e cubro a área", "faria": true, "porque": "Água e equipamento ligado é risco de choque e prejuízo."}, {"texto": "Desligo a energia da área, se houver água perto das tomadas", "faria": true, "porque": "Água e eletricidade juntas são perigosas."}, {"texto": "Fecho o registro que alimenta o vazamento", "faria": true, "porque": "Parar a água diminui o estrago."}, {"texto": "Fico embaixo do gesso estufado para tentar furar", "faria": false, "porque": "O gesso cheio de água pode cair de uma vez."}, {"texto": "Deixo para segunda, porque já são 17h", "faria": false, "porque": "No fim de semana, o estrago pode ficar muito maior."}]$q$::jsonb,
       $q$A origem é um cano do banheiro do andar de cima, numa sala de outra empresa, que está trancada. O que você faz agora?$q$,
       $q$Uma boa resposta: fecha o registro geral do andar ou da prumada, se possível, avisando quem vai ficar sem água; aciona a administração do prédio, que tem o contato da outra empresa e as regras para entrar em emergência; não arromba a porta por conta própria; e acompanha até o conserto.$q$
  from privado.desafio_situacoes s where s.funcao = 'manutencao'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'manutencao' and x.titulo = $q$Vazamento no teto$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'manutencao', coalesce(max(s.numero), 0) + 1, $q$Ar-condicionado no hospital$q$, $q$Pinga|água.$q$,
       $q$Você é técnico de manutenção numa clínica. O ar-condicionado da sala de procedimentos está pingando água e o filtro está muito sujo. A clínica diz que a limpeza é feita "quando dá". O que você faz?$q$,
       $q$Uma boa resposta: faz a limpeza do filtro e a desobstrução do dreno seguindo o procedimento; explica à clínica que os aparelhos de ar-condicionado precisam de um plano de manutenção, operação e controle (PMOC), exigido por lei para ambientes climatizados de uso coletivo (Lei 13.589/2018), com limpezas periódicas; propõe um cronograma; registra o serviço; e, em ambiente de saúde, segue os cuidados de limpeza com produtos adequados.$q$,
       'sugerida',
       $q$[{"texto": "Limpo o filtro e desobstruo o dreno", "faria": true, "porque": "Filtro sujo e dreno entupido causam o pingo e pioram o ar."}, {"texto": "Digo que a limpeza é quando dá mesmo", "faria": false, "porque": "Existe obrigação de manutenção periódica (Lei 13.589/2018, o PMOC)."}, {"texto": "Proponho um cronograma de manutenção", "faria": true, "porque": "A manutenção planejada evita parada e problema de saúde."}, {"texto": "Registro o serviço feito", "faria": true, "porque": "O registro comprova a manutenção."}, {"texto": "Desligo o aparelho e vou embora sem avisar", "faria": false, "porque": "A clínica precisa saber o que aconteceu."}]$q$::jsonb,
       $q$A clínica diz que não tem dinheiro para um plano de manutenção e pede para você só limpar quando reclamarem. O que você faz agora?$q$,
       $q$Uma boa resposta: explica com respeito que o plano é uma obrigação legal e protege a saúde de pacientes e funcionários; mostra uma proposta mais simples, com os itens essenciais e a frequência mínima; registra a recomendação por escrito; e segue fazendo o serviço com qualidade quando chamado.$q$
  from privado.desafio_situacoes s where s.funcao = 'manutencao'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'manutencao' and x.titulo = $q$Ar-condicionado no hospital$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'manutencao', coalesce(max(s.numero), 0) + 1, $q$Material errado na obra$q$, $q$Esse|cimento?$q$,
       $q$Você é pedreiro numa obra e o mestre de obras manda usar, para fazer a laje, um saco de cimento que está aberto, empedrado, guardado no chão perto da água. O que você faz?$q$,
       $q$Uma boa resposta: não usa cimento empedrado na laje, porque ele perdeu as propriedades e pode comprometer a resistência da estrutura; explica ao mestre de obras com respeito; separa os sacos ruins; pede cimento novo; sugere guardar os sacos sobre estrados, longe da umidade e cobertos; e registra.$q$,
       'sugerida',
       $q$[{"texto": "Uso, porque o mestre mandou", "faria": false, "porque": "Cimento empedrado na laje pode comprometer a estrutura."}, {"texto": "Explico ao mestre o risco para a resistência da laje", "faria": true, "porque": "Laje fraca pode trincar ou cair."}, {"texto": "Separo os sacos ruins e peço cimento novo", "faria": true, "porque": "Assim ninguém usa por engano."}, {"texto": "Peneiro o cimento e uso", "faria": false, "porque": "Peneirar não devolve a qualidade do cimento que hidratou."}, {"texto": "Sugiro guardar os sacos sobre estrados e cobertos", "faria": true, "porque": "Bem guardado, o cimento não estraga."}]$q$::jsonb,
       $q$O mestre diz que não tem dinheiro para comprar mais cimento hoje e que a concretagem não pode atrasar, porque o caminhão da bomba já está marcado. O que você faz agora?$q$,
       $q$Uma boa resposta: leva a decisão ao engenheiro responsável pela obra, que precisa saber; explica o risco de concretar a laje com material ruim; propõe remarcar a bomba ou comprar o cimento necessário; não usa o cimento empedrado na estrutura; e registra.$q$
  from privado.desafio_situacoes s where s.funcao = 'manutencao'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'manutencao' and x.titulo = $q$Material errado na obra$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'manutencao', coalesce(max(s.numero), 0) + 1, $q$Chamado repetido$q$, $q$De novo|essa porta?$q$,
       $q$Pela quinta vez no mês, chamam você para consertar a mesma porta de vidro automática da entrada do shopping, que trava. Você sempre reinicia o sistema e ela volta a funcionar. O que você faz?$q$,
       $q$Uma boa resposta: entende que reiniciar resolve o sintoma, não a causa; investiga a causa (o sensor sujo ou desalinhado, o trilho, o motor, a programação, a alimentação elétrica); registra todas as ocorrências (a hora, o que aconteceu); chama o fabricante ou a assistência, se for algo fora do seu alcance; propõe a manutenção preventiva; e avisa o gestor do problema recorrente.$q$,
       'sugerida',
       $q$[{"texto": "Reinicio de novo, porque sempre funciona", "faria": false, "porque": "O problema volta. A causa continua lá."}, {"texto": "Investigo a causa: sensor, trilho, motor ou programação", "faria": true, "porque": "Achar a causa acaba com o problema."}, {"texto": "Registro todas as ocorrências", "faria": true, "porque": "O histórico ajuda a achar o padrão."}, {"texto": "Chamo o fabricante se for algo fora do meu alcance", "faria": true, "porque": "Alguns defeitos precisam da assistência."}, {"texto": "Deixo a porta aberta direto para não travar mais", "faria": false, "porque": "Porta aberta direto afeta a segurança e a climatização."}]$q$::jsonb,
       $q$Você descobre que a porta trava sempre no horário de pico, quando muita gente passa. O que você faz agora?$q$,
       $q$Uma boa resposta: verifica a regulagem (a velocidade, o tempo de abertura, a força) para o fluxo de pessoas; confere o desgaste do motor e do trilho; chama o fabricante para avaliar se o equipamento é adequado ao fluxo; propõe soluções (ajuste, peça nova, modo de funcionamento no pico); e registra.$q$
  from privado.desafio_situacoes s where s.funcao = 'manutencao'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'manutencao' and x.titulo = $q$Chamado repetido$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'manutencao', coalesce(max(s.numero), 0) + 1, $q$Gás vazando$q$, $q$Cheiro|de gás.$q$,
       $q$Você chega para consertar o fogão de um restaurante e sente um cheiro forte de gás na cozinha. Os cozinheiros estão trabalhando, com o forno ligado. O que você faz?$q$,
       $q$Uma boa resposta: pede que apaguem as chamas e não acendam nada nem liguem ou desliguem aparelhos elétricos (uma faísca pode causar explosão); fecha o registro do gás; abre portas e janelas para ventilar; tira as pessoas do local; se o cheiro for forte ou não diminuir, chama os bombeiros (193) e a empresa de gás; só procura o vazamento depois, com o local ventilado, com água e sabão (nunca com fogo); e registra.$q$,
       'sugerida',
       $q$[{"texto": "Peço para apagar as chamas e não acender nada", "faria": true, "porque": "Uma chama ou faísca pode causar uma explosão."}, {"texto": "Fecho o registro do gás", "faria": true, "porque": "Fechar o gás para o vazamento."}, {"texto": "Procuro o vazamento com um isqueiro", "faria": false, "porque": "Fogo perto de gás vazando pode explodir."}, {"texto": "Abro portas e janelas e tiro as pessoas", "faria": true, "porque": "Ventilar e afastar as pessoas diminui o risco."}, {"texto": "Acendo a luz para ver melhor", "faria": false, "porque": "O interruptor pode soltar uma faísca."}]$q$::jsonb,
       $q$O dono diz que o almoço não pode parar e que o cheiro é normal na cozinha. O que você faz agora?$q$,
       $q$Uma boa resposta: explica com firmeza que cheiro forte de gás não é normal e é risco de explosão para todos; mantém o gás fechado até achar e consertar o vazamento; chama os bombeiros se for preciso; propõe ao dono soluções para o almoço que não usem o gás, até o conserto; e registra a orientação por escrito.$q$
  from privado.desafio_situacoes s where s.funcao = 'manutencao'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'manutencao' and x.titulo = $q$Gás vazando$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'manutencao', coalesce(max(s.numero), 0) + 1, $q$Orçamento a mais$q$, $q$Coloca|um valor|a mais.$q$,
       $q$O síndico de um condomínio pede um orçamento para pintar a fachada e diz para você colocar 20% a mais no valor, que depois você devolve a diferença para ele, "por fora". O que você faz?$q$,
       $q$Uma boa resposta: recusa com educação, porque inflar orçamento para devolver dinheiro ao síndico é fraude contra os condôminos; faz o orçamento com o valor real; mantém a transparência (os materiais, a mão de obra, o prazo); e, se o síndico insistir, não aceita o serviço nessas condições.$q$,
       'sugerida',
       $q$[{"texto": "Aceito, porque o serviço é grande", "faria": false, "porque": "É fraude contra os moradores, e você vira cúmplice."}, {"texto": "Recuso com educação e faço o orçamento real", "faria": true, "porque": "O orçamento honesto protege você e o condomínio."}, {"texto": "Coloco 10% a mais, para ficar no meio", "faria": false, "porque": "Qualquer valor inflado para devolver por fora é fraude."}, {"texto": "Detalho os materiais, a mão de obra e o prazo", "faria": true, "porque": "A transparência ajuda o condomínio a decidir."}, {"texto": "Não aceito o serviço nessas condições", "faria": true, "porque": "Proteger o seu nome vale mais que um serviço."}]$q$::jsonb,
       $q$O síndico diz que, sem isso, você não ganha o serviço, e ele vai chamar outro pintor. O que você faz agora?$q$,
       $q$Uma boa resposta: mantém a recusa; agradece a oportunidade; deixa o orçamento real à disposição; e, se quiser, pode informar o conselho do condomínio sobre a proposta, com cuidado e com provas, porque os moradores estão sendo lesados.$q$
  from privado.desafio_situacoes s where s.funcao = 'manutencao'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'manutencao' and x.titulo = $q$Orçamento a mais$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'manutencao', coalesce(max(s.numero), 0) + 1, $q$Ferramenta emprestada$q$, $q$Me|empresta|a furadeira?$q$,
       $q$Na obra, um colega pega a sua furadeira sem pedir e quebra a broca. Ele diz que a ferramenta já estava ruim. A furadeira é sua, comprada com o seu dinheiro. O que você faz?$q$,
       $q$Uma boa resposta: conversa com calma e em particular; explica que a ferramenta é sua e que ele precisava pedir antes; mostra o que quebrou; combina uma solução justa (ele repõe a broca ou divide o custo); não briga na frente dos outros; e, daí em diante, guarda as ferramentas pessoais identificadas e combina as regras de empréstimo.$q$,
       'sugerida',
       $q$[{"texto": "Converso com calma e em particular", "faria": true, "porque": "Brigar na obra cria clima ruim e não resolve."}, {"texto": "Pego uma ferramenta dele para ficar quite", "faria": false, "porque": "Isso cria outro problema."}, {"texto": "Combino uma solução justa para a broca", "faria": true, "porque": "Repor ou dividir resolve sem briga."}, {"texto": "Grito com ele na frente da equipe", "faria": false, "porque": "Expor o colega piora a convivência."}, {"texto": "Passo a guardar as ferramentas identificadas", "faria": true, "porque": "Assim todos sabem de quem é cada uma."}]$q$::jsonb,
       $q$O colega se recusa a pagar e diz que ferramenta de obra é de todo mundo. O que você faz agora?$q$,
       $q$Uma boa resposta: não briga; leva ao mestre de obras, que define as regras sobre as ferramentas pessoais e as da empresa; mantém a calma; e passa a não deixar as ferramentas pessoais soltas no canteiro.$q$
  from privado.desafio_situacoes s where s.funcao = 'manutencao'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'manutencao' and x.titulo = $q$Ferramenta emprestada$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'portaria', coalesce(max(s.numero), 0) + 1, $q$Entregador quer subir$q$, $q$Deixa eu|subir?$q$,
       $q$Na portaria de um prédio residencial, um entregador de aplicativo quer subir até o apartamento para entregar uma pizza. A regra do condomínio é que o morador desça ou a entrega fique na portaria. O que você faz?$q$,
       $q$Uma boa resposta: explica com educação a regra do condomínio ao entregador; liga para o morador avisando que a entrega chegou; deixa o morador escolher entre descer ou deixar a entrega na portaria; não libera a subida sem que a regra permita; e trata o entregador com respeito.$q$,
       'sugerida',
       $q$[{"texto": "Libero a subida, porque é só uma pizza", "faria": false, "porque": "A regra existe para a segurança dos moradores."}, {"texto": "Explico a regra com educação ao entregador", "faria": true, "porque": "Ele entende quando a regra é explicada."}, {"texto": "Ligo para o morador avisando da entrega", "faria": true, "porque": "O morador decide se desce ou deixa na portaria."}, {"texto": "Deixo o entregador esperando sem avisar ninguém", "faria": false, "porque": "O morador precisa saber que a entrega chegou."}, {"texto": "Trato o entregador com respeito", "faria": true, "porque": "Ele está trabalhando e merece o mesmo respeito."}]$q$::jsonb,
       $q$O morador diz que está com o bebê no colo e não pode descer, e pede que você mesmo suba com a pizza. Você é o único porteiro no turno. O que você faz agora?$q$,
       $q$Uma boa resposta: explica com educação que não pode deixar a portaria sozinha, porque é a segurança do prédio; oferece guardar a pizza na portaria até ele poder descer; se o condomínio tiver outra regra para esses casos (um zelador, um funcionário de apoio), segue; e mantém a cordialidade.$q$
  from privado.desafio_situacoes s where s.funcao = 'portaria'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'portaria' and x.titulo = $q$Entregador quer subir$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'portaria', coalesce(max(s.numero), 0) + 1, $q$Desconhecido no prédio$q$, $q$Quem é|esse?$q$,
       $q$Pelas câmeras, você vê um homem que você não conhece andando pelos corredores do 3º andar, tentando abrir portas. Ninguém avisou sobre visitas. O que você faz?$q$,
       $q$Uma boa resposta: não sai da portaria sozinho para enfrentar a pessoa; observa pelas câmeras e anota a descrição e os horários; avisa o síndico ou o zelador e, se houver suspeita de crime, liga para a polícia (190); avisa os moradores do andar, se houver um canal; confere no registro como ele entrou; não deixa ele sair sem ser identificado, se puder fazer isso com segurança, mas sem confronto; e registra tudo.$q$,
       'sugerida',
       $q$[{"texto": "Subo sozinho para enfrentar o homem", "faria": false, "porque": "Enfrentar sozinho pode colocar você em risco."}, {"texto": "Observo pelas câmeras e anoto a descrição e os horários", "faria": true, "porque": "As informações ajudam a polícia e o condomínio."}, {"texto": "Ligo para a polícia (190) se houver suspeita de crime", "faria": true, "porque": "Tentar abrir portas é uma suspeita séria."}, {"texto": "Confiro no registro como ele entrou", "faria": true, "porque": "Descobrir a falha evita que se repita."}, {"texto": "Finjo que não vi, para não me envolver", "faria": false, "porque": "A segurança do prédio é a sua função."}]$q$::jsonb,
       $q$Você descobre que ele entrou junto com um morador, que segurou o portão para ele passar. O que você faz agora?$q$,
       $q$Uma boa resposta: registra o ocorrido; informa o síndico, que pode lembrar os moradores de não deixar desconhecidos entrarem junto (o chamado "carona"); revisa a orientação aos porteiros para confirmar a identidade de quem entra a pé junto com moradores; e não expõe o morador nos grupos.$q$
  from privado.desafio_situacoes s where s.funcao = 'portaria'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'portaria' and x.titulo = $q$Desconhecido no prédio$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'portaria', coalesce(max(s.numero), 0) + 1, $q$Morador sem a tag$q$, $q$Esqueci|a tag.$q$,
       $q$Um senhor chega a pé no portão do condomínio, diz que mora no bloco B, apartamento 302, mas esqueceu a tag de acesso. Você é novo e não o conhece. O que você faz?$q$,
       $q$Uma boa resposta: recebe com educação; confere o nome dele no cadastro de moradores e a foto, se houver; liga para o apartamento para confirmar com outra pessoa da família; pede um documento com foto e compara com o cadastro; libera só depois de confirmar; e registra a entrada.$q$,
       'sugerida',
       $q$[{"texto": "Libero, porque ele parece morador", "faria": false, "porque": "Sem confirmar, qualquer pessoa pode entrar dizendo que mora lá."}, {"texto": "Confiro o nome e a foto no cadastro de moradores", "faria": true, "porque": "O cadastro é a forma de confirmar."}, {"texto": "Ligo para o apartamento para confirmar", "faria": true, "porque": "A família confirma quem ele é."}, {"texto": "Peço um documento com foto", "faria": true, "porque": "O documento confirma a identidade."}, {"texto": "Mando ele embora até achar a tag", "faria": false, "porque": "Dá para confirmar a identidade e liberar com segurança."}]$q$::jsonb,
       $q$Ninguém atende no apartamento, ele não tem documento e fica irritado, dizendo que mora lá há 15 anos. O que você faz agora?$q$,
       $q$Uma boa resposta: mantém a educação; explica que o procedimento é para a segurança dele também; tenta outros caminhos (o síndico, o zelador, outro porteiro mais antigo, um vizinho que o conheça, a foto do cadastro); oferece um lugar para ele esperar; registra a situação; e libera assim que a identidade for confirmada.$q$
  from privado.desafio_situacoes s where s.funcao = 'portaria'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'portaria' and x.titulo = $q$Morador sem a tag$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'portaria', coalesce(max(s.numero), 0) + 1, $q$Encomenda de valor$q$, $q$Chegou|um pacote.$q$,
       $q$Um carteiro deixa na portaria um pacote para o apartamento 701, marcado como "frágil" e com valor declarado alto. O morador está viajando. Um rapaz aparece dizendo que é sobrinho do morador e que veio buscar. O que você faz?$q$,
       $q$Uma boa resposta: registra o recebimento do pacote (a hora, quem entregou, o estado da embalagem); guarda em lugar seguro; não entrega ao rapaz sem a autorização do morador; entra em contato com o morador para confirmar e pede a autorização por escrito (mensagem); confere o documento de quem retirar; registra a entrega com a assinatura.$q$,
       'sugerida',
       $q$[{"texto": "Entrego ao sobrinho, porque é da família", "faria": false, "porque": "Sem a autorização do morador, a encomenda pode ir para a pessoa errada."}, {"texto": "Registro o recebimento e o estado da embalagem", "faria": true, "porque": "O registro protege a portaria se houver um problema."}, {"texto": "Peço a autorização do morador por escrito", "faria": true, "porque": "A mensagem do morador confirma quem pode retirar."}, {"texto": "Confiro o documento de quem retirar", "faria": true, "porque": "A identidade confirma a pessoa autorizada."}, {"texto": "Abro o pacote para conferir se está tudo bem", "faria": false, "porque": "A encomenda é do morador. Não se abre."}]$q$::jsonb,
       $q$O morador autoriza por mensagem, mas, quando o sobrinho abre o pacote na portaria, o produto está quebrado. Ele diz que a culpa é do porteiro. O que você faz agora?$q$,
       $q$Uma boa resposta: mantém a calma; mostra o registro do recebimento (o estado da embalagem, a hora); sugere que o morador reclame à transportadora ou à loja, com fotos; registra o ocorrido; avisa o síndico; e não discute.$q$
  from privado.desafio_situacoes s where s.funcao = 'portaria'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'portaria' and x.titulo = $q$Encomenda de valor$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'portaria', coalesce(max(s.numero), 0) + 1, $q$Alarme de incêndio$q$, $q$Tocou|o alarme.$q$,
       $q$De madrugada, o alarme de incêndio do prédio toca. Pelo painel, o sinal vem do 8º andar. Nas câmeras, você não vê fumaça. Alguns moradores ligam perguntando se é verdade. O que você faz?$q$,
       $q$Uma boa resposta: trata como real até confirmar; segue o plano de emergência do prédio; chama a brigada ou o zelador e, se houver qualquer sinal de fogo ou fumaça, chama os bombeiros (193) na hora; confere o local com segurança (sem usar o elevador); orienta os moradores a sair pelas escadas, sem elevador, se houver risco; não desliga o alarme antes de confirmar; e registra.$q$,
       'sugerida',
       $q$[{"texto": "Desligo o alarme, porque nas câmeras não aparece fumaça", "faria": false, "porque": "A câmera não mostra tudo. É preciso confirmar no local."}, {"texto": "Sigo o plano de emergência do prédio", "faria": true, "porque": "O plano diz o que fazer, passo a passo."}, {"texto": "Chamo os bombeiros (193) se houver qualquer sinal de fogo", "faria": true, "porque": "Em incêndio, minutos fazem diferença."}, {"texto": "Oriento os moradores a usar as escadas, nunca o elevador", "faria": true, "porque": "O elevador pode parar ou levar à fumaça."}, {"texto": "Digo aos moradores que é alarme falso, sem verificar", "faria": false, "porque": "Se não for falso, a demora pode custar vidas."}]$q$::jsonb,
       $q$No 8º andar, a brigada encontra uma panela queimando no fogão de um apartamento vazio, e o cheiro de fumaça está forte. O que você faz agora?$q$,
       $q$Uma boa resposta: chama os bombeiros (193) se ainda não chamou; a brigada segue o procedimento (desligar o gás do andar, usar o extintor adequado se for seguro); orienta a saída dos moradores do andar e dos vizinhos pela escada; tenta contato com o morador; não deixa ninguém voltar até a liberação; e registra.$q$
  from privado.desafio_situacoes s where s.funcao = 'portaria'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'portaria' and x.titulo = $q$Alarme de incêndio$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'portaria', coalesce(max(s.numero), 0) + 1, $q$Briga no estacionamento$q$, $q$Pegou|a minha|vaga!$q$,
       $q$Dois moradores começam a discutir na garagem porque um estacionou na vaga do outro. A discussão está ficando agressiva, com empurrões. O que você faz?$q$,
       $q$Uma boa resposta: não entra no meio da briga fisicamente; pede calma com voz firme; chama o zelador ou o síndico; se houver agressão ou ameaça, liga para a polícia (190); confere no cadastro de quem é a vaga; registra o ocorrido com o horário e as imagens das câmeras; e, depois, orienta os dois a resolver pelo síndico.$q$,
       'sugerida',
       $q$[{"texto": "Entro no meio dos dois para separar", "faria": false, "porque": "Você pode se machucar. Chame ajuda."}, {"texto": "Peço calma com voz firme e chamo o síndico", "faria": true, "porque": "Uma autoridade do condomínio ajuda a acalmar."}, {"texto": "Ligo para a polícia se houver agressão", "faria": true, "porque": "Agressão física é caso de polícia."}, {"texto": "Confiro no cadastro de quem é a vaga", "faria": true, "porque": "A informação certa ajuda a resolver a questão."}, {"texto": "Tomo partido de um dos moradores", "faria": false, "porque": "O porteiro deve ser neutro."}]$q$::jsonb,
       $q$Um dos moradores exige que você chame o guincho para tirar o carro do outro da vaga dele. O que você faz agora?$q$,
       $q$Uma boa resposta: explica com educação que essa decisão é do síndico, conforme o regulamento interno; tenta contato com o dono do carro para tirar o veículo; chama o síndico; não chama o guincho por conta própria; e registra.$q$
  from privado.desafio_situacoes s where s.funcao = 'portaria'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'portaria' and x.titulo = $q$Briga no estacionamento$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'portaria', coalesce(max(s.numero), 0) + 1, $q$Visita fora de hora$q$, $q$Visita|às 2h?$q$,
       $q$Às 2h da manhã, uma mulher chega à portaria dizendo que é namorada de um morador e quer subir. O morador não atende o interfone. O que você faz?$q$,
       $q$Uma boa resposta: não libera a entrada sem a autorização do morador; tenta o interfone e o telefone cadastrado de novo; explica à visitante, com educação, que a regra é a autorização do morador; oferece que ela espere ou que tente falar com ele pelo celular dela; e registra.$q$,
       'sugerida',
       $q$[{"texto": "Libero, porque ela disse que é namorada", "faria": false, "porque": "Sem a autorização do morador, a entrada não é liberada."}, {"texto": "Tento o interfone e o telefone do morador de novo", "faria": true, "porque": "Ele pode não ter ouvido da primeira vez."}, {"texto": "Explico com educação a regra da autorização", "faria": true, "porque": "Ela entende quando sabe o motivo."}, {"texto": "Mando ela embora com grosseria", "faria": false, "porque": "Dá para dizer não com educação."}, {"texto": "Registro a tentativa de visita", "faria": true, "porque": "O registro ajuda se houver algum problema depois."}]$q$::jsonb,
       $q$Ela começa a chorar, diz que brigou com ele e que não tem para onde ir. Está sozinha na rua, de madrugada. O que você faz agora?$q$,
       $q$Uma boa resposta: trata com acolhimento e respeito; continua sem liberar a entrada sem autorização; oferece que ela espere num lugar seguro e visível perto da portaria; pergunta se ela quer que você chame um táxi ou alguém; se ela estiver em perigo, orienta ligar para a polícia (190) ou a Central de Atendimento à Mulher (180); e registra.$q$
  from privado.desafio_situacoes s where s.funcao = 'portaria'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'portaria' and x.titulo = $q$Visita fora de hora$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'portaria', coalesce(max(s.numero), 0) + 1, $q$Câmera desligada$q$, $q$A câmera|apagou.$q$,
       $q$Na troca de turno, você percebe que três câmeras do estacionamento estão sem imagem desde a madrugada. O colega da noite diz que já estavam assim e não avisou ninguém. O que você faz?$q$,
       $q$Uma boa resposta: avisa o síndico ou a administração na hora; registra o problema e desde quando; faz uma verificação simples (a energia, os cabos, o gravador), sem mexer em nada que não conheça; chama a empresa de manutenção das câmeras; reforça as rondas no estacionamento enquanto isso; e orienta o colega, com respeito, a avisar sempre.$q$,
       'sugerida',
       $q$[{"texto": "Aviso o síndico ou a administração na hora", "faria": true, "porque": "Sem câmera, o prédio fica mais vulnerável."}, {"texto": "Registro desde quando as câmeras estão sem imagem", "faria": true, "porque": "O horário importa se algo aconteceu."}, {"texto": "Chamo a manutenção das câmeras", "faria": true, "porque": "O conserto precisa de quem conhece o sistema."}, {"texto": "Reforço as rondas no estacionamento", "faria": true, "porque": "A ronda compensa enquanto as câmeras não voltam."}, {"texto": "Deixo para ver amanhã", "faria": false, "porque": "Câmera desligada é uma falha de segurança."}]$q$::jsonb,
       $q$Um morador avisa que o carro dele foi arrombado no estacionamento, justo onde as câmeras estavam desligadas. O que você faz agora?$q$,
       $q$Uma boa resposta: acolhe o morador; registra o ocorrido; informa o síndico; orienta o morador a fazer o boletim de ocorrência; confere as outras câmeras (entrada, saída) e o registro de acesso do horário; não promete reparação, que é decisão do condomínio conforme o regulamento; e entrega as informações à polícia, se pedirem.$q$
  from privado.desafio_situacoes s where s.funcao = 'portaria'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'portaria' and x.titulo = $q$Câmera desligada$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'portaria', coalesce(max(s.numero), 0) + 1, $q$Funcionário do condomínio$q$, $q$Ele bebeu|no turno.$q$,
       $q$Ao assumir o turno, você percebe que o porteiro da noite está com cheiro forte de bebida alcoólica e fala enrolado. Ele pede que você não conte para ninguém. O que você faz?$q$,
       $q$Uma boa resposta: assume a portaria para garantir a segurança; não deixa o colega dirigir, se ele estiver de carro; conversa com ele com respeito; informa o síndico ou a administração, porque a segurança do prédio depende do porteiro estar em condições; não expõe o colega para os moradores; e, se ele estiver passando mal, chama ajuda.$q$,
       'sugerida',
       $q$[{"texto": "Assumo a portaria para garantir a segurança", "faria": true, "porque": "A portaria não pode ficar com alguém sem condições."}, {"texto": "Não deixo ele ir embora dirigindo", "faria": true, "porque": "Dirigir bêbado coloca vidas em risco."}, {"texto": "Prometo que não conto para ninguém", "faria": false, "porque": "A segurança do prédio depende de o síndico saber."}, {"texto": "Informo o síndico ou a administração", "faria": true, "porque": "A decisão sobre o colega é deles."}, {"texto": "Conto para os moradores no grupo", "faria": false, "porque": "Expor o colega é desrespeito."}]$q$::jsonb,
       $q$O colega diz que está passando por um problema sério na família e que vai perder o emprego se você contar. O que você faz agora?$q$,
       $q$Uma boa resposta: escuta com empatia; explica que precisa informar, porque é a segurança do prédio; sugere que ele procure ajuda (o RH da empresa, um serviço de apoio, o CAPS AD do SUS, para quem tem problema com álcool); comunica ao síndico de forma respeitosa, sem exagerar; e oferece apoio ao colega.$q$
  from privado.desafio_situacoes s where s.funcao = 'portaria'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'portaria' and x.titulo = $q$Funcionário do condomínio$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'marketing', coalesce(max(s.numero), 0) + 1, $q$Comentário negativo$q$, $q$Que|atendimento|horrível!$q$,
       $q$Você cuida do Instagram de uma pizzaria. Um cliente comenta num post, com 200 curtidas, que a pizza chegou fria e que o atendimento pelo WhatsApp foi grosseiro. O dono quer apagar o comentário. O que você faz?$q$,
       $q$Uma boa resposta: não apaga o comentário (apagar reclamação costuma gerar mais reclamação e passa a impressão de esconder); responde rápido, em público, com educação: pede desculpas, mostra que vai resolver e convida para continuar no privado (direct ou WhatsApp); no privado, entende o que aconteceu e oferece uma solução (uma nova pizza, um desconto), como o dono autorizar; leva o problema do atendimento ao dono; e acompanha se o cliente ficou satisfeito.$q$,
       'sugerida',
       $q$[{"texto": "Apago o comentário, como o dono quer", "faria": false, "porque": "Apagar reclamação passa a ideia de esconder e pode piorar."}, {"texto": "Respondo em público, com educação, e chamo para o privado", "faria": true, "porque": "Quem vê o comentário vê também que a pizzaria resolve."}, {"texto": "Respondo que o cliente está mentindo", "faria": false, "porque": "Discutir em público afasta todos os clientes."}, {"texto": "Ofereço uma solução no privado, como o dono autorizar", "faria": true, "porque": "Resolver de verdade transforma a reclamação."}, {"texto": "Levo o problema do atendimento ao dono", "faria": true, "porque": "Se o atendimento foi grosseiro, a causa precisa ser corrigida."}]$q$::jsonb,
       $q$O cliente aceita a nova pizza e depois apaga o comentário sozinho, mas outros três clientes comentam que já aconteceu o mesmo com eles. O que você faz agora?$q$,
       $q$Uma boa resposta: responde a cada um com educação e chama para o privado; leva ao dono o padrão (atraso e pizza fria, atendimento ruim), com os dados; sugere uma solução na operação (tempo de entrega, embalagem térmica, treinamento do WhatsApp); e acompanha os resultados.$q$
  from privado.desafio_situacoes s where s.funcao = 'marketing'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'marketing' and x.titulo = $q$Comentário negativo$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'marketing', coalesce(max(s.numero), 0) + 1, $q$Imagem da internet$q$, $q$Pega|essa foto.$q$,
       $q$O dono da loja pede que você use, num anúncio pago, uma foto de uma modelo famosa que ele achou no Google, vestindo uma roupa parecida com a da loja. O que você faz?$q$,
       $q$Uma boa resposta: explica com respeito que não pode usar a foto sem autorização, porque a imagem tem dono (direitos autorais, Lei 9.610/1998) e o uso da imagem de uma pessoa famosa em propaganda sem autorização pode gerar processo; e a peça pode até ser derrubada pela plataforma; propõe alternativas: fotografar a roupa da própria loja, com um modelo contratado ou clientes que autorizem por escrito, ou usar bancos de imagem com licença; e mostra que a foto da própria loja passa mais confiança.$q$,
       'sugerida',
       $q$[{"texto": "Uso, porque está no Google e é de graça", "faria": false, "porque": "Estar na internet não significa que é livre. A foto tem dono."}, {"texto": "Explico o risco de direitos autorais e do uso da imagem", "faria": true, "porque": "Usar sem autorização pode gerar processo e derrubar o anúncio."}, {"texto": "Proponho fotografar a roupa da própria loja", "faria": true, "porque": "Foto real do produto vende mais e evita problemas."}, {"texto": "Edito a foto para ninguém reconhecer a modelo", "faria": false, "porque": "Alterar a foto não resolve o uso sem autorização."}, {"texto": "Sugiro um banco de imagens com licença, se precisar", "faria": true, "porque": "A licença garante o direito de uso."}]$q$::jsonb,
       $q$O dono diz que todas as lojas fazem isso e que ninguém vai perceber. O que você faz agora?$q$,
       $q$Uma boa resposta: repete com calma o risco; mostra exemplos de processos ou anúncios derrubados; oferece fazer as fotos da loja ainda esta semana, com baixo custo (o celular, uma luz, um fundo simples); registra a recomendação; e não cria o anúncio com a imagem sem autorização.$q$
  from privado.desafio_situacoes s where s.funcao = 'marketing'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'marketing' and x.titulo = $q$Imagem da internet$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'marketing', coalesce(max(s.numero), 0) + 1, $q$Promoção com erro$q$, $q$Saiu|o preço|errado!$q$,
       $q$Você publicou nas redes um post da promoção de um supermercado com o arroz de 5 kg a R$ 2,90, quando o certo era R$ 22,90. O post está no ar há 2 horas e muita gente foi à loja. O que você faz?$q$,
       $q$Uma boa resposta: avisa o gerente na hora; corrige o post (ou o apaga e publica a correção, explicando o erro com transparência); combina com o gerente o que a loja faz com quem foi atrás do preço anunciado, porque a oferta veiculada obriga o fornecedor (Código de Defesa do Consumidor, art. 30) e erro grosseiro de preço pode ser discutido, mas a loja precisa decidir com cuidado; orienta os caixas sobre a decisão; responde os comentários com educação; e cria uma revisão de preços antes de publicar.$q$,
       'sugerida',
       $q$[{"texto": "Aviso o gerente na hora", "faria": true, "porque": "A loja precisa decidir rápido o que fazer."}, {"texto": "Corrijo o post e explico o erro com transparência", "faria": true, "porque": "Assumir o erro diminui a irritação."}, {"texto": "Apago o post e finjo que nada aconteceu", "faria": false, "porque": "Muita gente viu. Fingir piora a situação."}, {"texto": "Combino com o gerente o que fazer com quem foi à loja", "faria": true, "porque": "A oferta veiculada obriga a loja (CDC, art. 30). A decisão precisa ser cuidadosa."}, {"texto": "Crio uma revisão de preços antes de publicar", "faria": true, "porque": "Uma segunda conferência evita o erro."}]$q$::jsonb,
       $q$O gerente decide não vender pelo preço errado, e os clientes começam a gravar vídeos na loja reclamando. O que você faz agora?$q$,
       $q$Uma boa resposta: sugere ao gerente uma nota pública curta e honesta, com um pedido de desculpas e uma compensação possível (um desconto real no arroz por alguns dias, um cupom); responde os comentários com educação; leva ao gerente a orientação de buscar o jurídico sobre a obrigação da oferta; e acompanha a repercussão.$q$
  from privado.desafio_situacoes s where s.funcao = 'marketing'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'marketing' and x.titulo = $q$Promoção com erro$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'marketing', coalesce(max(s.numero), 0) + 1, $q$Post sem resultado$q$, $q$Ninguém|curtiu.$q$,
       $q$Você cuida das redes de uma loja de roupas há 3 meses e as vendas pelo Instagram não aumentaram. A dona pergunta se o marketing está funcionando. O que você faz?$q$,
       $q$Uma boa resposta: olha os números com honestidade (alcance, cliques, mensagens recebidas, vendas vindas do Instagram); mostra o que funcionou e o que não funcionou; propõe mudanças com base nos dados (posts com preço e tamanho, vídeos curtos provando as roupas, responder as mensagens rápido, um link para o WhatsApp, anúncio pago pequeno para o público da cidade); define uma meta e um prazo para testar; e combina medir junto com a dona.$q$,
       'sugerida',
       $q$[{"texto": "Mostro os números com honestidade", "faria": true, "porque": "Os dados mostram o que está funcionando."}, {"texto": "Digo que é assim mesmo e que demora", "faria": false, "porque": "Sem dados, a dona não confia no trabalho."}, {"texto": "Proponho mudanças com base nos números", "faria": true, "porque": "Testar o que os dados indicam melhora os resultados."}, {"texto": "Compro seguidores para parecer que cresceu", "faria": false, "porque": "Seguidor comprado não compra roupa e prejudica o alcance."}, {"texto": "Combino uma meta e um prazo para testar", "faria": true, "porque": "A meta mostra se a mudança funcionou."}]$q$::jsonb,
       $q$Depois de um mês, as mensagens dobram, mas as vendas não, porque ninguém da loja responde o WhatsApp rápido. O que você faz agora?$q$,
       $q$Uma boa resposta: mostra à dona o dado (as mensagens que chegam e o tempo de resposta); propõe soluções no atendimento (alguém responsável em horários definidos, respostas prontas para as perguntas comuns, o catálogo do WhatsApp); oferece ajudar a montar as respostas; e acompanha as vendas.$q$
  from privado.desafio_situacoes s where s.funcao = 'marketing'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'marketing' and x.titulo = $q$Post sem resultado$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'marketing', coalesce(max(s.numero), 0) + 1, $q$Influencer polêmica$q$, $q$Ela|falou besteira.$q$,
       $q$A marca de cosméticos onde você trabalha contratou uma influenciadora para uma campanha que começa amanhã. Hoje, ela publicou um vídeo com uma fala preconceituosa que viralizou negativamente. O que você faz?$q$,
       $q$Uma boa resposta: avisa o gestor na hora; propõe suspender a campanha até a empresa decidir; levanta o que diz o contrato (as cláusulas de conduta e de cancelamento); monitora a repercussão nas redes da marca; prepara uma posição curta e clara para o caso de perguntarem, alinhada aos valores da empresa, sem atacar a pessoa; e não publica nada sem a aprovação do gestor.$q$,
       'sugerida',
       $q$[{"texto": "Aviso o gestor na hora", "faria": true, "porque": "A decisão sobre a campanha é da empresa."}, {"texto": "Proponho suspender a campanha até a decisão", "faria": true, "porque": "Lançar amanhã ligaria a marca à polêmica."}, {"texto": "Publico a campanha normalmente, porque já está pronta", "faria": false, "porque": "A marca fica associada à fala preconceituosa."}, {"texto": "Confiro o contrato: as regras de conduta e de cancelamento", "faria": true, "porque": "O contrato diz o que a empresa pode fazer."}, {"texto": "Ataco a influenciadora nas redes da marca", "faria": false, "porque": "Atacar em público aumenta a polêmica."}]$q$::jsonb,
       $q$Clientes começam a cobrar a marca nos comentários: "Vocês apoiam isso?". O gestor ainda não decidiu. O que você faz agora?$q$,
       $q$Uma boa resposta: propõe ao gestor uma resposta rápida e honesta, como "Vimos o vídeo e estamos avaliando a parceria; não concordamos com nenhum tipo de preconceito", para aprovação; não responde por conta própria com uma posição que a empresa não definiu; e acompanha os comentários, sem apagar críticas legítimas.$q$
  from privado.desafio_situacoes s where s.funcao = 'marketing'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'marketing' and x.titulo = $q$Influencer polêmica$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'marketing', coalesce(max(s.numero), 0) + 1, $q$Dados para o sorteio$q$, $q$Sorteio|no Insta.$q$,
       $q$A dona da loja quer fazer um sorteio no Instagram em que, para participar, a pessoa precisa preencher um formulário com nome, CPF, endereço e telefone, e ela pretende usar a lista depois para mandar promoções. O que você faz?$q$,
       $q$Uma boa resposta: explica que pedir só os dados necessários é uma regra da LGPD (necessidade e finalidade, Lei 13.709/2018); propõe pedir menos dados (o nome e o contato; o CPF e o endereço só do ganhador); deixa claro no regulamento para que os dados serão usados e pede o consentimento para receber promoções, separado da participação; lembra que sorteios comerciais podem precisar de autorização do governo, dependendo do formato, e sugere checar a regra; e guarda os dados com segurança.$q$,
       'sugerida',
       $q$[{"texto": "Peço só os dados necessários para o sorteio", "faria": true, "porque": "A LGPD pede para coletar só o necessário."}, {"texto": "Peço o CPF e o endereço de todos, porque pode ser útil", "faria": false, "porque": "Coletar dados a mais aumenta o risco e vai contra a LGPD."}, {"texto": "Peço o consentimento separado para mandar promoções", "faria": true, "porque": "A pessoa decide se quer receber promoções."}, {"texto": "Explico no regulamento para que os dados serão usados", "faria": true, "porque": "Transparência é exigida pela LGPD."}, {"texto": "Vendo a lista para outra loja depois", "faria": false, "porque": "Usar os dados para outro fim sem consentimento é proibido."}]$q$::jsonb,
       $q$A dona descobre que, para o tipo de sorteio que ela quer, precisa de uma autorização do governo, e o prazo é longo. Ela quer fazer mesmo assim. O que você faz agora?$q$,
       $q$Uma boa resposta: explica o risco de fazer uma promoção sem a autorização exigida (multa, retirada da promoção); propõe formatos que não precisam de autorização, conforme a orientação de quem entende da regra (por exemplo, um concurso cultural sem sorteio, onde se escolhe a melhor resposta); ou um desconto para todos; e registra a recomendação.$q$
  from privado.desafio_situacoes s where s.funcao = 'marketing'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'marketing' and x.titulo = $q$Dados para o sorteio$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'marketing', coalesce(max(s.numero), 0) + 1, $q$Arte com erro de português$q$, $q$Erro|na arte!$q$,
       $q$Você fez a arte de um outdoor para uma escola de idiomas, com o texto "Matrículas abertas, aprensa inglês já!". O outdoor já foi impresso e colocado na avenida. Um cliente da escola mandou foto rindo do erro. O que você faz?$q$,
       $q$Uma boa resposta: avisa a escola na hora e assume o erro; verifica com a gráfica o custo e o prazo para corrigir (um adesivo por cima da palavra, uma nova impressão); propõe à escola, se fizer sentido, transformar o erro em brincadeira nas redes, com humor e leveza, sem desmerecer o cliente; cria uma revisão do texto por outra pessoa antes de imprimir; e arca com a correção, se o erro foi seu, como combinado no contrato.$q$,
       'sugerida',
       $q$[{"texto": "Aviso a escola na hora e assumo o erro", "faria": true, "porque": "Assumir rápido mantém a confiança."}, {"texto": "Digo que foi a gráfica que errou", "faria": false, "porque": "Culpar outros sem verdade destrói a confiança."}, {"texto": "Vejo com a gráfica como corrigir", "faria": true, "porque": "Um adesivo pode resolver rápido e barato."}, {"texto": "Proponho transformar o erro em brincadeira nas redes", "faria": true, "porque": "Uma escola de idiomas pode usar o erro com humor."}, {"texto": "Crio uma revisão de texto antes de imprimir", "faria": true, "porque": "Uma segunda leitura pega o erro."}]$q$::jsonb,
       $q$A escola pede que você pague a nova impressão inteira, R$ 2.500, mas o contrato não fala nada sobre isso. O que você faz agora?$q$,
       $q$Uma boa resposta: reconhece a responsabilidade pelo erro; propõe uma solução justa (o adesivo de correção, que é mais barato, ou dividir o custo); conversa com respeito; formaliza o combinado por escrito; e, para o futuro, inclui no contrato a aprovação final do texto pelo cliente e a responsabilidade por erros.$q$
  from privado.desafio_situacoes s where s.funcao = 'marketing'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'marketing' and x.titulo = $q$Arte com erro de português$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'marketing', coalesce(max(s.numero), 0) + 1, $q$Concorrente copiou$q$, $q$Copiaram|o nosso|post.$q$,
       $q$Você descobre que uma loja concorrente copiou um post inteiro da sua empresa: a foto, o texto e a ideia, só trocando o logotipo. O seu gestor quer responder nos comentários da concorrente. O que você faz?$q$,
       $q$Uma boa resposta: registra as provas (prints com data, o link, o post original com a data); desaconselha a briga pública nos comentários, que expõe a marca e quase nunca resolve; propõe uma notificação formal à concorrente, pedindo a retirada; usa a denúncia de violação de direitos autorais na própria rede social, que tem esse canal; e, se for o caso, leva ao jurídico.$q$,
       'sugerida',
       $q$[{"texto": "Registro as provas com data e link", "faria": true, "porque": "As provas são necessárias para qualquer medida."}, {"texto": "Brigo nos comentários da concorrente", "faria": false, "porque": "Briga pública expõe a marca e não resolve."}, {"texto": "Uso o canal de denúncia de direitos autorais da rede social", "faria": true, "porque": "As redes têm um canal para conteúdo copiado."}, {"texto": "Proponho uma notificação formal pedindo a retirada", "faria": true, "porque": "O pedido formal costuma resolver."}, {"texto": "Copio um post deles de volta", "faria": false, "porque": "Responder com o mesmo erro tira a razão da empresa."}]$q$::jsonb,
       $q$A concorrente retira o post, mas depois publica uma indireta dizendo que "a ideia não tem dono". O que você faz agora?$q$,
       $q$Uma boa resposta: não responde à provocação; foca no próprio conteúdo, com qualidade e originalidade; registra a indireta; e deixa a empresa decidir se há algo a mais a fazer, com o jurídico.$q$
  from privado.desafio_situacoes s where s.funcao = 'marketing'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'marketing' and x.titulo = $q$Concorrente copiou$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'marketing', coalesce(max(s.numero), 0) + 1, $q$Briefing confuso$q$, $q$O que|o cliente|quer?$q$,
       $q$Você trabalha numa agência e recebe o pedido de um cliente: "quero uma campanha bonita e moderna para vender mais". O prazo é de uma semana. O que você faz?$q$,
       $q$Uma boa resposta: não começa a criar no escuro; marca uma conversa rápida com o cliente para entender: o produto, o público, o objetivo (vender o quê, para quem, onde), o orçamento, os canais, o que já funcionou e o que não funcionou, as referências; registra as respostas num briefing por escrito e pede a aprovação do cliente; define com ele como medir o resultado; e só então cria.$q$,
       'sugerida',
       $q$[{"texto": "Marco uma conversa rápida para entender o objetivo", "faria": true, "porque": "Sem entender o objetivo, a campanha pode não servir."}, {"texto": "Crio direto, porque \"bonita e moderna\" é o suficiente", "faria": false, "porque": "Bonito para quem? Para vender o quê? Sem isso, vira retrabalho."}, {"texto": "Pergunto sobre o público, o orçamento e os canais", "faria": true, "porque": "Essas respostas definem a campanha."}, {"texto": "Registro o briefing e peço a aprovação do cliente", "faria": true, "porque": "O briefing aprovado evita a mudança de rumo no fim."}, {"texto": "Combino como vamos medir o resultado", "faria": true, "porque": "Saber o que é sucesso evita frustração."}]$q$::jsonb,
       $q$Na apresentação, o cliente diz que não gostou e que quer algo totalmente diferente, que não estava no briefing. O que você faz agora?$q$,
       $q$Uma boa resposta: escuta com calma e entende o que mudou; retoma o briefing aprovado, com respeito, mostrando o que foi pedido; combina o novo caminho e o que isso muda no prazo e no custo, conforme o contrato; registra a mudança por escrito; e entrega a nova proposta.$q$
  from privado.desafio_situacoes s where s.funcao = 'marketing'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'marketing' and x.titulo = $q$Briefing confuso$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'rh', coalesce(max(s.numero), 0) + 1, $q$Currículo enfeitado$q$, $q$Ele|mentiu?$q$,
       $q$No processo seletivo de uma vaga de analista, você liga para a referência de um candidato e descobre que ele ficou 6 meses na empresa anterior, não 2 anos, como estava no currículo. Ele foi o melhor na entrevista. O que você faz?$q$,
       $q$Uma boa resposta: não descarta na hora sem ouvir; confirma a informação, se possível, com outra fonte; conversa com o candidato com respeito, perguntando sobre o período; avalia a explicação e a gravidade (erro, confusão de datas ou mentira); leva ao gestor da vaga a informação completa; e decide com base em critérios, registrando.$q$,
       'sugerida',
       $q$[{"texto": "Descarto o candidato na hora, sem ouvir", "faria": false, "porque": "Pode ter havido um engano. Ouvir é justo."}, {"texto": "Confirmo a informação com outra fonte, se possível", "faria": true, "porque": "Uma referência sozinha pode estar errada."}, {"texto": "Pergunto ao candidato sobre o período, com respeito", "faria": true, "porque": "A explicação dele ajuda a avaliar."}, {"texto": "Conto a todos os recrutadores que ele é mentiroso", "faria": false, "porque": "Expor o candidato é antiético e pode gerar processo."}, {"texto": "Levo a informação completa ao gestor da vaga", "faria": true, "porque": "O gestor decide com todos os dados."}]$q$::jsonb,
       $q$O candidato admite que aumentou o tempo porque tinha medo de ser cortado por pouca experiência. O gestor quer contratar mesmo assim. O que você faz agora?$q$,
       $q$Uma boa resposta: registra o ocorrido e a decisão do gestor; sugere uma conversa franca com o candidato sobre a importância da honestidade; se ele for contratado, acompanha a adaptação como qualquer outro; e não comenta o assunto com a futura equipe dele.$q$
  from privado.desafio_situacoes s where s.funcao = 'rh'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'rh' and x.titulo = $q$Currículo enfeitado$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'rh', coalesce(max(s.numero), 0) + 1, $q$Entrevista discriminatória$q$, $q$Você|tem filhos?$q$,
       $q$Numa entrevista em que você participa, o gestor pergunta a uma candidata se ela pretende engravidar e quem cuida dos filhos dela. A candidata fica constrangida. O que você faz?$q$,
       $q$Uma boa resposta: intervém com cuidado e redireciona a entrevista para as competências da vaga; depois, conversa com o gestor em particular, explicando que perguntas sobre gravidez e filhos são discriminatórias e não podem ser critério de contratação (Lei 9.029/1995 e CLT, art. 373-A), e que podem gerar processo; avalia a candidata só pelos critérios da vaga; e propõe um roteiro de entrevista padronizado.$q$,
       'sugerida',
       $q$[{"texto": "Redireciono a entrevista para as competências da vaga", "faria": true, "porque": "A candidata não fica exposta, e a entrevista segue."}, {"texto": "Deixo o gestor seguir, porque ele é o chefe", "faria": false, "porque": "As perguntas são discriminatórias e a empresa responde por isso."}, {"texto": "Converso depois com o gestor, em particular", "faria": true, "porque": "Orientar em particular evita constranger o gestor."}, {"texto": "Anoto as respostas sobre filhos na avaliação", "faria": false, "porque": "Gravidez e filhos não podem ser critério de contratação."}, {"texto": "Proponho um roteiro de entrevista padronizado", "faria": true, "porque": "O roteiro ajuda a manter o foco na vaga."}]$q$::jsonb,
       $q$O gestor diz que não vai contratar a candidata porque ela tem três filhos pequenos e vai faltar muito. Ela era a mais qualificada. O que você faz agora?$q$,
       $q$Uma boa resposta: explica ao gestor, com firmeza e respeito, que recusar uma candidata por ter filhos é discriminação (Lei 9.029/1995) e pode gerar processo e dano à empresa; pede que a decisão seja baseada nos critérios da vaga; leva ao gerente de RH ou à direção, se ele insistir; e registra a avaliação técnica das candidatas.$q$
  from privado.desafio_situacoes s where s.funcao = 'rh'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'rh' and x.titulo = $q$Entrevista discriminatória$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'rh', coalesce(max(s.numero), 0) + 1, $q$Assédio no setor$q$, $q$Ele fica|me|mandando mensagem.$q$,
       $q$Uma funcionária procura o RH e conta que o supervisor dela manda mensagens à noite com elogios à aparência dela e convites para sair, mesmo depois que ela disse que não queria. Ela tem medo de perder o emprego. O que você faz?$q$,
       $q$Uma boa resposta: acolhe com escuta e sigilo, sem duvidar nem minimizar; agradece a coragem; explica que a empresa não tolera assédio e que ela não pode sofrer retaliação; registra o relato com cuidado e pede, se ela quiser, as provas (prints); segue o procedimento da empresa (o canal de denúncia, a comissão, a apuração com imparcialidade); propõe medidas de proteção enquanto apura (mudar o horário ou a supervisão dela, se ela concordar); e informa os direitos dela, inclusive de procurar a polícia ou outros órgãos.$q$,
       'sugerida',
       $q$[{"texto": "Escuto com sigilo, sem duvidar nem minimizar", "faria": true, "porque": "Quem denuncia precisa se sentir segura."}, {"texto": "Digo que é só um elogio e que ela leve na esportiva", "faria": false, "porque": "Insistir depois de um não é assédio e precisa ser apurado."}, {"texto": "Registro o relato e as provas, se ela quiser", "faria": true, "porque": "O registro é a base da apuração."}, {"texto": "Conto ao supervisor o que ela disse", "faria": false, "porque": "Avisar o acusado sem procedimento pode gerar retaliação."}, {"texto": "Proponho medidas de proteção enquanto apura", "faria": true, "porque": "Ela não deve continuar exposta durante a apuração."}]$q$::jsonb,
       $q$O supervisor é o melhor vendedor da empresa, e o diretor pede para "resolver com uma conversa" e abafar o caso. O que você faz agora?$q$,
       $q$Uma boa resposta: explica ao diretor, com respeito e firmeza, que a empresa é obrigada a prevenir e apurar o assédio (a Lei 14.457/2022 exige medidas e canais na empresa com CIPA), e que abafar o caso aumenta o risco jurídico e humano; mantém o procedimento de apuração; registra a orientação recebida; e, se houver pressão, usa o canal de denúncia ou o compliance.$q$
  from privado.desafio_situacoes s where s.funcao = 'rh'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'rh' and x.titulo = $q$Assédio no setor$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'rh', coalesce(max(s.numero), 0) + 1, $q$Treinamento que ninguém faz$q$, $q$Ninguém|fez o curso.$q$,
       $q$O RH lançou um treinamento online obrigatório de segurança há um mês, e só 20% dos funcionários fizeram. O prazo acaba em uma semana. O que você faz?$q$,
       $q$Uma boa resposta: entende os motivos (falta de tempo no turno, dificuldade com o computador, falta de acesso, o curso longo demais); conversa com alguns funcionários e gestores; propõe soluções práticas: horário reservado no turno, sessões em grupo na sala de treinamento, celular, ajuda para quem tem dificuldade; pede aos gestores que reforcem; acompanha os números por setor; e avalia se o prazo precisa ser ajustado.$q$,
       'sugerida',
       $q$[{"texto": "Converso com funcionários para entender os motivos", "faria": true, "porque": "Sem saber o motivo, a cobrança não funciona."}, {"texto": "Ameaço punir quem não fizer", "faria": false, "porque": "Ameaça sem entender a causa gera resistência."}, {"texto": "Proponho horário reservado no turno para o curso", "faria": true, "porque": "Treinamento obrigatório deve caber no horário de trabalho."}, {"texto": "Faço sessões em grupo para quem tem dificuldade", "faria": true, "porque": "Nem todos têm acesso fácil ao computador."}, {"texto": "Marco todos como concluídos para fechar o número", "faria": false, "porque": "O registro falso esconde o problema e pode dar problema na fiscalização."}]$q$::jsonb,
       $q$Um gestor diz que a equipe dele não pode parar a produção para fazer o curso. O que você faz agora?$q$,
       $q$Uma boa resposta: entende a preocupação com a produção; propõe uma solução (dividir a equipe em turmas pequenas, em horários de menor movimento); explica a importância do treinamento de segurança (e, se for exigido por norma, a obrigação legal); envolve o gerente da área, se for preciso; e acompanha.$q$
  from privado.desafio_situacoes s where s.funcao = 'rh'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'rh' and x.titulo = $q$Treinamento que ninguém faz$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'rh', coalesce(max(s.numero), 0) + 1, $q$Clima ruim na equipe$q$, $q$Ninguém|se fala.$q$,
       $q$Na pesquisa de clima, o setor de logística teve a pior nota da empresa, com muitos comentários sobre o líder, que "grita e humilha". O líder bate todas as metas. O que você faz?$q$,
       $q$Uma boa resposta: trata o resultado com seriedade e sigilo, sem expor quem respondeu; leva ao gestor do líder com os dados; conversa com o líder, de forma respeitosa e baseada em fatos, mostrando o impacto (rotatividade, faltas, riscos de assédio); propõe um plano (desenvolvimento de liderança, acompanhamento, metas de comportamento); acompanha a equipe com conversas e uma nova medição; e, se houver relatos de humilhação, segue o procedimento de apuração.$q$,
       'sugerida',
       $q$[{"texto": "Levo os dados ao gestor do líder, com sigilo", "faria": true, "porque": "O gestor precisa saber para agir."}, {"texto": "Ignoro, porque o líder bate as metas", "faria": false, "porque": "Gritar e humilhar pode ser assédio moral e afasta as pessoas."}, {"texto": "Converso com o líder com base em fatos", "faria": true, "porque": "Fatos e impacto ajudam o líder a entender."}, {"texto": "Revelo ao líder quem fez as críticas", "faria": false, "porque": "Quebrar o sigilo destrói a confiança na pesquisa."}, {"texto": "Proponho um plano de desenvolvimento e acompanhamento", "faria": true, "porque": "O líder pode mudar com apoio e cobrança."}]$q$::jsonb,
       $q$Dois meses depois, a equipe diz que o líder melhorou um pouco, mas que ainda humilha uma pessoa específica. O que você faz agora?$q$,
       $q$Uma boa resposta: conversa com a pessoa citada, com sigilo e acolhimento; segue o procedimento de apuração de assédio, se houver relato; leva ao gestor do líder; propõe medidas de proteção; e acompanha de perto.$q$
  from privado.desafio_situacoes s where s.funcao = 'rh'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'rh' and x.titulo = $q$Clima ruim na equipe$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'rh', coalesce(max(s.numero), 0) + 1, $q$Promoção interna$q$, $q$Por que|não eu?$q$,
       $q$Abriu uma vaga de supervisor e dois funcionários se candidataram. A escolhida foi a que tinha menos tempo de casa, mas melhor avaliação. O outro, com 10 anos de empresa, vem reclamar no RH. O que você faz?$q$,
       $q$Uma boa resposta: recebe com respeito e escuta; explica com transparência os critérios usados na seleção (as competências da vaga, as avaliações, a entrevista), sem expor a colega; dá um retorno concreto sobre o que ele pode desenvolver; propõe um plano de desenvolvimento com o gestor dele; e reconhece a contribuição dele de 10 anos.$q$,
       'sugerida',
       $q$[{"texto": "Escuto com respeito", "faria": true, "porque": "Ele está frustrado e precisa ser ouvido."}, {"texto": "Explico os critérios usados, sem expor a colega", "faria": true, "porque": "Transparência sobre os critérios mostra que a decisão foi justa."}, {"texto": "Digo que tempo de casa não vale nada", "faria": false, "porque": "Desvalorizar a experiência dele piora a situação."}, {"texto": "Dou um retorno concreto sobre o que desenvolver", "faria": true, "porque": "Ele sai com um caminho para as próximas oportunidades."}, {"texto": "Prometo a próxima vaga de supervisor para ele", "faria": false, "porque": "Prometer o que não depende só de você cria outra frustração."}]$q$::jsonb,
       $q$Ele diz que vai pedir demissão se não for promovido. O que você faz agora?$q$,
       $q$Uma boa resposta: mantém o respeito; explica que a decisão foi tomada pelos critérios e não muda por pressão; mostra o valor dele para a empresa e o plano de desenvolvimento; leva ao gestor dele a situação, para uma conversa sobre a carreira; e respeita a decisão dele, se escolher sair.$q$
  from privado.desafio_situacoes s where s.funcao = 'rh'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'rh' and x.titulo = $q$Promoção interna$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'rh', coalesce(max(s.numero), 0) + 1, $q$Demissão em massa$q$, $q$Vão|demitir 20?$q$,
       $q$A empresa vai demitir 20 funcionários na semana que vem, por queda nas vendas. A informação vazou e todo mundo está com medo. O diretor pede que o RH "não comente nada". O que você faz?$q$,
       $q$Uma boa resposta: não confirma nem espalha boatos por conta própria; leva ao diretor que o silêncio total aumenta o medo e a perda de produtividade, e propõe uma comunicação oficial, honesta e rápida, com o que pode ser dito; prepara o processo com respeito (conversas individuais, os direitos de cada um, o acerto no prazo, o apoio para recolocação); e cuida também de quem fica.$q$,
       'sugerida',
       $q$[{"texto": "Proponho uma comunicação oficial e honesta", "faria": true, "porque": "Informação clara reduz o medo e os boatos."}, {"texto": "Confirmo os nomes para quem perguntar", "faria": false, "porque": "Informação vazada sem cuidado causa mais sofrimento."}, {"texto": "Preparo conversas individuais e respeitosas", "faria": true, "porque": "A forma de demitir importa para quem sai e para quem fica."}, {"texto": "Garanto o acerto no prazo e os direitos de cada um", "faria": true, "porque": "O acerto vai em até 10 dias (CLT, art. 477, § 6º)."}, {"texto": "Demito todos por mensagem, para ser mais rápido", "faria": false, "porque": "Demitir por mensagem é desrespeitoso."}]$q$::jsonb,
       $q$Um dos funcionários da lista está afastado pelo INSS e outra está grávida. O diretor quer manter os dois na lista. O que você faz agora?$q$,
       $q$Uma boa resposta: explica ao diretor que, durante o afastamento pelo INSS, o contrato fica suspenso e a demissão não pode acontecer, e que a gestante tem estabilidade (ADCT, art. 10, II, 'b'); propõe tirar os dois da lista; leva ao jurídico; e registra a orientação.$q$
  from privado.desafio_situacoes s where s.funcao = 'rh'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'rh' and x.titulo = $q$Demissão em massa$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'rh', coalesce(max(s.numero), 0) + 1, $q$Contratação de PCD$q$, $q$Cumprir|a cota.$q$,
       $q$A empresa tem 250 funcionários e precisa cumprir a cota de pessoas com deficiência. O gestor diz que vai contratar só "para cumprir a cota" e deixar a pessoa sem função. O que você faz?$q$,
       $q$Uma boa resposta: explica que a cota é uma obrigação legal (empresas com 201 a 500 funcionários devem ter 3% de pessoas com deficiência ou reabilitadas, Lei 8.213/1991, art. 93) e que contratar sem dar função é discriminação e desperdício de talento; propõe mapear vagas reais em que a pessoa contribua; adaptar o posto de trabalho e a acessibilidade; preparar a equipe; e acompanhar a adaptação.$q$,
       'sugerida',
       $q$[{"texto": "Explico a regra da cota e o objetivo dela", "faria": true, "porque": "Com 250 funcionários, a cota é de 3% (Lei 8.213/1991, art. 93)."}, {"texto": "Concordo em contratar só para cumprir a cota", "faria": false, "porque": "Deixar a pessoa sem função é discriminação."}, {"texto": "Proponho mapear vagas reais para as pessoas contratadas", "faria": true, "porque": "A pessoa contribui e se desenvolve."}, {"texto": "Proponho adaptar o posto e a acessibilidade", "faria": true, "porque": "A adaptação permite que a pessoa trabalhe bem."}, {"texto": "Preparo a equipe para receber os novos colegas", "faria": true, "porque": "Uma equipe preparada evita preconceito e constrangimento."}]$q$::jsonb,
       $q$Um funcionário com deficiência visual contratado reclama que o sistema da empresa não funciona com o leitor de tela dele. O que você faz agora?$q$,
       $q$Uma boa resposta: leva à TI e ao gestor, para buscar uma solução (ajustar o sistema, outro programa, uma tarefa alternativa enquanto isso); envolve o funcionário na solução; acompanha o prazo; e registra, porque a acessibilidade é responsabilidade da empresa.$q$
  from privado.desafio_situacoes s where s.funcao = 'rh'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'rh' and x.titulo = $q$Contratação de PCD$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'rh', coalesce(max(s.numero), 0) + 1, $q$Integração do novo$q$, $q$Primeiro|dia, e agora?$q$,
       $q$Um analista novo começa na segunda. Ninguém preparou o computador, o crachá nem o acesso aos sistemas, e o gestor dele está viajando. O que você faz?$q$,
       $q$Uma boa resposta: recebe o novo funcionário pessoalmente e pede desculpas pela falta de preparo; resolve o que dá na hora (o crachá provisório, o pedido urgente à TI); apresenta a empresa, a equipe e o espaço; organiza atividades úteis para o dia (os treinamentos, os documentos da área, uma conversa com um colega da equipe); combina com o gestor, por mensagem, uma conversa à distância; e cria uma lista para preparar a chegada dos próximos.$q$,
       'sugerida',
       $q$[{"texto": "Recebo pessoalmente e peço desculpas pela falta de preparo", "faria": true, "porque": "O primeiro dia marca a impressão sobre a empresa."}, {"texto": "Mando ele voltar quando o gestor chegar", "faria": false, "porque": "Desperdiça o tempo dele e passa uma imagem ruim."}, {"texto": "Peço com urgência o computador e os acessos à TI", "faria": true, "porque": "Resolver rápido permite que ele comece a trabalhar."}, {"texto": "Organizo atividades úteis para o dia", "faria": true, "porque": "Treinamentos e conversas aproveitam o tempo."}, {"texto": "Crio uma lista para preparar a chegada dos próximos", "faria": true, "porque": "Assim o problema não se repete."}]$q$::jsonb,
       $q$No terceiro dia, o computador ainda não chegou, e o novo funcionário pergunta se fez a escolha certa de vir para a empresa. O que você faz agora?$q$,
       $q$Uma boa resposta: reconhece o problema com sinceridade; cobra a TI e o gestor com urgência, explicando o impacto; arranja uma solução temporária (um computador emprestado, um notebook de reserva); mantém o contato frequente com ele; e mostra o que a empresa está fazendo para resolver.$q$
  from privado.desafio_situacoes s where s.funcao = 'rh'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'rh' and x.titulo = $q$Integração do novo$q$);

select privado.migracao_aplicada('20280110140000_desafio_lote_2c');
