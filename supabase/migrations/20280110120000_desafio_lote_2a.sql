-- Desafio Publike: o lote 2 do banco de situações, parte A: atendimento (15), cozinha, DP e vendas (9 cada) (11/12/2026; Marcelo: "pode criar umas 150 ou mais situacoes, seja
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
select 'atendimento', coalesce(max(s.numero), 0) + 1, $q$Cupom vencido$q$, $q$O cupom|venceu|ontem.$q$,
       $q$No caixa da farmácia, a cliente mostra no aplicativo um cupom de 20% que venceu ontem. Ela diz que só veio hoje por causa do cupom e que a fila do app não funcionou no fim de semana. O que você faz?$q$,
       $q$Uma boa resposta: escuta com calma; confere a validade e a regra do cupom no sistema; explica com educação que o cupom vencido não passa no caixa; se ela diz que o app falhou, não discute: chama o gerente, que pode autorizar uma exceção ou indicar o canal de reclamação da empresa; mostra se há outra promoção válida hoje; e mantém a fila andando.$q$,
       'sugerida',
       $q$[{"texto": "Explico que o cupom venceu e confiro se tem outra promoção hoje", "faria": true, "porque": "Ser claro e oferecer o que dá para fazer resolve sem brigar."}, {"texto": "Dou o desconto por conta própria, para não perder a venda", "faria": false, "porque": "Exceção de preço é decisão de quem pode autorizar."}, {"texto": "Chamo o gerente para ver se dá para abrir uma exceção", "faria": true, "porque": "Se o app falhou, quem decide a exceção é o gerente."}, {"texto": "Digo que o problema do app não é comigo", "faria": false, "porque": "Ela é cliente da empresa toda. A resposta seca piora tudo."}, {"texto": "Indico o canal para ela registrar a falha do aplicativo", "faria": true, "porque": "A reclamação chega a quem pode corrigir o app."}]$q$::jsonb,
       $q$O gerente não autoriza a exceção. A cliente diz que vai deixar as compras no balcão e ir embora. Tem fila. O que você faz agora?$q$,
       $q$Uma boa resposta: respeita a decisão dela sem ironia; pede desculpas pelo transtorno; oferece de novo o que pode (outra promoção, programa de pontos); guarda as compras para devolver às prateleiras sem atrasar a fila; agradece e convida a voltar; e segue atendendo a fila.$q$
  from privado.desafio_situacoes s where s.funcao = 'atendimento'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'atendimento' and x.titulo = $q$Cupom vencido$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'atendimento', coalesce(max(s.numero), 0) + 1, $q$Senha na maquininha$q$, $q$Esqueci|a senha.$q$,
       $q$Um senhor de uns 80 anos vai pagar R$ 63 no débito, erra a senha duas vezes e pede para você digitar, dizendo a senha em voz alta. A fila está grande. O que você faz?$q$,
       $q$Uma boa resposta: tem paciência e não apressa o cliente; não digita a senha de ninguém e pede que ele não fale a senha em voz alta, para protegê-lo de golpe; avisa que mais um erro pode bloquear o cartão; oferece outra forma (aproximação, crédito, dinheiro) ou que ele ligue para alguém de confiança; se precisar, separa as compras e atende o próximo enquanto ele resolve; e trata o senhor com respeito, sem expor a dificuldade dele.$q$,
       'sugerida',
       $q$[{"texto": "Digito a senha para ele, já que ele pediu", "faria": false, "porque": "Senha é pessoal. Quem digita pode ser acusado depois, e o cliente fica exposto a golpe."}, {"texto": "Peço com gentileza que ele não diga a senha em voz alta", "faria": true, "porque": "A fila ouve. Proteger o cliente é parte do atendimento."}, {"texto": "Aviso que mais um erro pode bloquear o cartão", "faria": true, "porque": "Ele decide com a informação certa e evita um problema maior."}, {"texto": "Ofereço pagar por aproximação, no crédito ou em dinheiro", "faria": true, "porque": "Outra forma de pagar resolve sem a senha."}, {"texto": "Peço para ele sair da fila porque está demorando", "faria": false, "porque": "Pressa não justifica tratar mal. Dá para separar as compras com respeito."}]$q$::jsonb,
       $q$O cartão bloqueia. O senhor fica nervoso, diz que não tem outro jeito de pagar e que mora sozinho. O que você faz agora?$q$,
       $q$Uma boa resposta: acalma o senhor com respeito; separa as compras para ele buscar depois ou combina com o gerente uma solução (guardar até um familiar vir, pagar depois se a loja permitir); oferece o telefone da loja para ele ligar para alguém de confiança; explica que o banco desbloqueia pelo telefone do verso do cartão ou na agência; não pede dados bancários dele; e, se ele parecer passar mal ou muito confuso, chama o gerente para ajudar.$q$
  from privado.desafio_situacoes s where s.funcao = 'atendimento'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'atendimento' and x.titulo = $q$Senha na maquininha$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'atendimento', coalesce(max(s.numero), 0) + 1, $q$Gestante na fila$q$, $q$Passou na|minha frente!$q$,
       $q$No caixa preferencial do supermercado, uma gestante reclama em voz alta que um rapaz jovem, sem nenhuma prioridade aparente, passou na frente dela. O rapaz diz que tem uma deficiência que não aparece. O que você faz?$q$,
       $q$Uma boa resposta: mantém a calma e o tom baixo; lembra que gestantes e pessoas com deficiência têm atendimento prioritário (Lei 10.048/2000); não exige laudo nem pergunta qual é a deficiência, porque nem toda deficiência é visível e a pessoa pode apresentar documento se quiser; explica à gestante, com respeito, que o caixa atende os dois tipos de prioridade; agiliza o atendimento dos dois; se houver outro caixa livre, chama alguém para abrir; e evita que a discussão continue na fila.$q$,
       'sugerida',
       $q$[{"texto": "Peço ao rapaz que prove a deficiência na frente de todos", "faria": false, "porque": "Nem toda deficiência é visível. Expor a pessoa é desrespeito."}, {"texto": "Explico que o caixa é para gestantes e pessoas com deficiência", "faria": true, "porque": "As duas prioridades estão na lei (Lei 10.048/2000)."}, {"texto": "Atendo os dois rápido e com calma", "faria": true, "porque": "Resolver o atendimento acaba com o motivo da discussão."}, {"texto": "Mando os dois resolverem entre eles", "faria": false, "porque": "Quem cuida do caixa precisa conduzir a situação."}, {"texto": "Peço para abrir outro caixa, se houver gente", "faria": true, "porque": "Mais um caixa diminui a espera de todos."}]$q$::jsonb,
       $q$A gestante diz que está passando mal, tonta, e precisa se sentar. A fila continua. O que você faz agora?$q$,
       $q$Uma boa resposta: para e atende a gestante: ajuda a sentar num lugar ventilado, oferece água e chama o fiscal ou o gerente; pergunta se ela quer que liguem para alguém; se piorar (desmaio, sangramento, dor forte), chama o SAMU (192); passa as compras dela com prioridade, quando ela estiver bem; e pede a outro colega que assuma a fila, se possível.$q$
  from privado.desafio_situacoes s where s.funcao = 'atendimento'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'atendimento' and x.titulo = $q$Gestante na fila$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'atendimento', coalesce(max(s.numero), 0) + 1, $q$Liga e não funciona$q$, $q$Comprei|ontem e|não liga.$q$,
       $q$Um cliente volta à loja com uma batedeira comprada ontem, que não liga. Ele quer o dinheiro de volta na hora. A regra da loja é trocar por outra igual em até 7 dias. O que você faz?$q$,
       $q$Uma boa resposta: pede desculpas pelo transtorno; testa o aparelho na frente dele, se der; confere a compra; oferece a troca por outra igual, como a regra da loja permite; explica com clareza que, pelo Código de Defesa do Consumidor, quando o produto tem defeito o fornecedor pode resolver o problema em até 30 dias, e, se não resolver, o cliente escolhe entre a troca, o dinheiro de volta ou o abatimento (art. 18, § 1º); se ele insistir no dinheiro, chama o gerente, que pode autorizar; e registra o defeito.$q$,
       'sugerida',
       $q$[{"texto": "Testo o aparelho com ele e confiro a compra", "faria": true, "porque": "Confirmar o defeito e a compra é o primeiro passo."}, {"texto": "Ofereço a troca por outra igual, como a loja permite", "faria": true, "porque": "A troca resolve rápido e segue a regra da loja."}, {"texto": "Digo que ele precisa mandar para a assistência e esperar 30 dias", "faria": false, "porque": "A loja oferece troca imediata. Mandar esperar sem necessidade perde o cliente."}, {"texto": "Devolvo o dinheiro por conta própria", "faria": false, "porque": "A devolução fora da regra é decisão do gerente."}, {"texto": "Se ele insistir no dinheiro, chamo o gerente", "faria": true, "porque": "O gerente pode autorizar ou explicar a regra com mais autoridade."}]$q$::jsonb,
       $q$A loja não tem outra batedeira igual no estoque, só um modelo R$ 40 mais caro. O cliente aceita trocar se não pagar a diferença. O que você faz agora?$q$,
       $q$Uma boa resposta: entende que a falta do produto não é culpa do cliente; leva a proposta ao gerente, que pode autorizar a troca pelo modelo mais caro sem diferença, encomendar outra igual com prazo ou devolver o dinheiro; explica as opções ao cliente com clareza; não promete nada sem autorização; e registra o que foi combinado.$q$
  from privado.desafio_situacoes s where s.funcao = 'atendimento'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'atendimento' and x.titulo = $q$Liga e não funciona$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'atendimento', coalesce(max(s.numero), 0) + 1, $q$Me xingou no telefone$q$, $q$Ele|me xingou.$q$,
       $q$Você atende o SAC de uma empresa de internet. Um cliente sem conexão há dois dias começa a xingar você e grita que vai processar a empresa. O que você faz?$q$,
       $q$Uma boa resposta: mantém a calma e não responde no mesmo tom; reconhece o problema real (dois dias sem internet); pede, com firmeza e educação, que a conversa siga sem ofensas, para conseguir ajudar; busca o histórico e faz o que está ao seu alcance (abrir ou escalar o chamado, agendar técnico, informar prazo real); dá o número de protocolo; se as ofensas continuarem, segue a regra da empresa (avisar que vai encerrar e encerrar, ou passar ao supervisor); e registra tudo.$q$,
       'sugerida',
       $q$[{"texto": "Grito de volta, porque ninguém merece ser xingado", "faria": false, "porque": "Responder no mesmo tom piora a ligação e não resolve a internet dele."}, {"texto": "Reconheço o problema e peço que a conversa siga sem ofensas", "faria": true, "porque": "Firmeza com educação acalma e mostra que você quer ajudar."}, {"texto": "Desligo na hora, sem avisar", "faria": false, "porque": "Encerrar sem aviso deixa o cliente sem solução e com mais raiva."}, {"texto": "Vejo o histórico e escalo o chamado ou agendo o técnico", "faria": true, "porque": "A solução concreta é o que mais acalma."}, {"texto": "Passo o número do protocolo", "faria": true, "porque": "Com o protocolo, ele acompanha e tem segurança de que foi registrado."}]$q$::jsonb,
       $q$O cliente pede o seu nome completo e diz que vai procurar você nas redes sociais para expor. O que você faz agora?$q$,
       $q$Uma boa resposta: não dá o nome completo nem dados pessoais; informa o primeiro nome ou o código de atendente, como a empresa orienta; mantém a calma; oferece o protocolo e o canal oficial de reclamação (ouvidoria); avisa o supervisor sobre a ameaça e registra a ligação; e procura apoio do supervisor depois, se precisar.$q$
  from privado.desafio_situacoes s where s.funcao = 'atendimento'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'atendimento' and x.titulo = $q$Me xingou no telefone$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'atendimento', coalesce(max(s.numero), 0) + 1, $q$Reserva sumiu$q$, $q$Sua reserva|não está aqui.$q$,
       $q$Na recepção de um hotel em Goiânia, uma família chega às 23h com a reserva confirmada por e-mail, mas o quarto foi dado a outro hóspede e o hotel está lotado. As crianças estão dormindo no colo. O que você faz?$q$,
       $q$Uma boa resposta: pede desculpas com sinceridade; confere a reserva e o e-mail; não discute de quem é a culpa; procura na hora uma solução: outro hotel próximo do mesmo padrão, com a diferença e o transporte pagos pelo hotel, como costuma ser feito nesses casos; avisa o gerente de plantão; oferece um lugar confortável e água enquanto resolve; confirma a nova reserva por escrito; e registra o ocorrido para o hotel compensar a família.$q$,
       'sugerida',
       $q$[{"texto": "Digo que a culpa é do site de reservas", "faria": false, "porque": "Empurrar a culpa não dá cama para a família."}, {"texto": "Peço desculpas e procuro um hotel próximo do mesmo padrão", "faria": true, "porque": "A família precisa de um lugar para dormir agora."}, {"texto": "Ofereço que o hotel pague a diferença e o transporte", "faria": true, "porque": "Quem errou arca com o transtorno. Normalmente o gerente autoriza."}, {"texto": "Mando a família esperar no saguão até alguém desistir", "faria": false, "porque": "Às 23h, com crianças, esperar sem solução é desumano."}, {"texto": "Aviso o gerente de plantão e registro o caso", "faria": true, "porque": "O gerente autoriza os custos e cuida da compensação."}]$q$::jsonb,
       $q$O único hotel disponível fica a 10 km e custa R$ 150 a mais. O gerente não atende o telefone. O que você faz agora?$q$,
       $q$Uma boa resposta: segue tentando o gerente e outro responsável (o dono, o supervisor); verifica se existe uma regra do hotel para esses casos (muitos dão autonomia à recepção); se houver autonomia, garante a reserva e o transporte e registra tudo; se não houver, explica à família com transparência e garante ao menos a reserva, registrando que o hotel vai resolver a diferença; e não deixa a família sem lugar para dormir.$q$
  from privado.desafio_situacoes s where s.funcao = 'atendimento'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'atendimento' and x.titulo = $q$Reserva sumiu$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'atendimento', coalesce(max(s.numero), 0) + 1, $q$Esqueceu o celular$q$, $q$Alguém|esqueceu|o celular.$q$,
       $q$No fim do dia, você acha um celular desbloqueado no balcão. Ele começa a tocar, e na tela aparece "Mãe". O que você faz?$q$,
       $q$Uma boa resposta: atende ou devolve a ligação só para avisar que o celular foi encontrado e onde está; não mexe nas mensagens, fotos ou aplicativos; entrega ao gerente ou guarda no achados e perdidos, registrando a hora e quem achou; combina a devolução só a quem provar que é o dono (desbloqueando o aparelho ou descrevendo-o); e não entrega a qualquer pessoa que apareça pedindo.$q$,
       'sugerida',
       $q$[{"texto": "Atendo e aviso que o celular está guardado na loja", "faria": true, "porque": "É o jeito mais rápido de o dono saber onde está."}, {"texto": "Olho as fotos e mensagens para descobrir quem é o dono", "faria": false, "porque": "É invasão de privacidade. Não precisa disso."}, {"texto": "Guardo no achados e perdidos e registro a hora", "faria": true, "porque": "O registro protege você e a loja."}, {"texto": "Entrego para a primeira pessoa que disser que é dela", "faria": false, "porque": "Sem confirmar, o celular pode ir para a pessoa errada."}, {"texto": "Peço que o dono confirme desbloqueando o aparelho", "faria": true, "porque": "A prova simples evita entregar para a pessoa errada."}]$q$::jsonb,
       $q$Um homem chega dizendo que é o dono, mas não consegue desbloquear e diz que a bateria está ruim. A mãe que ligou disse que o filho se chama Lucas. O que você faz agora?$q$,
       $q$Uma boa resposta: mantém a educação; pede outra confirmação (o nome, uma ligação do número para o aparelho, a descrição da capa ou da tela de bloqueio); pode ligar de volta para a "Mãe" na frente dele; se não houver confirmação, não entrega e chama o gerente; registra a tentativa; e, se houver suspeita, segue a regra da loja ou leva à polícia.$q$
  from privado.desafio_situacoes s where s.funcao = 'atendimento'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'atendimento' and x.titulo = $q$Esqueceu o celular$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'atendimento', coalesce(max(s.numero), 0) + 1, $q$Só um item$q$, $q$Posso passar|na frente?$q$,
       $q$Na fila do caixa, uma mulher com só um pacote de fraldas pede para passar na frente de todos, porque o filho está no carro. O cliente que você está atendendo tem o carrinho cheio. O que você faz?$q$,
       $q$Uma boa resposta: não decide sozinho pela fila; termina ou pausa com educação o atendimento atual; pergunta, com gentileza, se o cliente da vez e os próximos se importam; se concordarem, atende rapidamente; se não, explica com respeito e indica o caixa rápido ou chama outro caixa; e lembra, com tato, que criança não pode ficar sozinha no carro, sugerindo que ela traga o filho ou peça ajuda.$q$,
       'sugerida',
       $q$[{"texto": "Passo ela na frente sem perguntar a ninguém", "faria": false, "porque": "A fila é de todos. Decidir sozinho gera reclamação."}, {"texto": "Pergunto ao cliente da vez se ele se importa", "faria": true, "porque": "Com a concordância dele, todos ficam bem."}, {"texto": "Indico o caixa rápido ou chamo outro caixa", "faria": true, "porque": "É uma saída justa para todos."}, {"texto": "Digo que ela precisa esperar como todo mundo, sem mais conversa", "faria": false, "porque": "Dá para dizer não com gentileza e oferecer uma alternativa."}, {"texto": "Lembro com tato que criança não pode ficar sozinha no carro", "faria": true, "porque": "É uma questão de segurança da criança."}]$q$::jsonb,
       $q$Ela conta que a criança tem 2 anos e está dormindo no carro, com os vidros fechados, no sol. O que você faz agora?$q$,
       $q$Uma boa resposta: entende que é uma emergência (criança pequena em carro fechado no sol pode passar mal rápido); pede que ela vá buscar a criança agora e guarda a compra dela; se ela não for, avisa o fiscal ou a segurança na hora para ir ao carro; se a criança estiver sozinha e em risco, chama o SAMU (192) ou a polícia (190); e depois atende a compra dela com prioridade.$q$
  from privado.desafio_situacoes s where s.funcao = 'atendimento'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'atendimento' and x.titulo = $q$Só um item$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'atendimento', coalesce(max(s.numero), 0) + 1, $q$CPF na nota$q$, $q$Esqueci|o CPF|na nota.$q$,
       $q$O cliente pagou, você entregou o cupom, e ele pede para pôr o CPF na nota, porque participa do programa do governo que devolve parte do imposto. O cupom já foi emitido. O que você faz?$q$,
       $q$Uma boa resposta: explica com educação que o cupom já foi emitido; confere se o sistema permite cancelar e emitir de novo com o CPF (muitos permitem, dentro de um prazo e com autorização do fiscal); chama o fiscal para isso, se for o caso; não promete o que o sistema não faz; e, para os próximos, pergunta "CPF na nota?" antes de finalizar.$q$,
       'sugerida',
       $q$[{"texto": "Digo que não tem mais jeito, sem nem verificar", "faria": false, "porque": "Muitas vezes dá para cancelar e emitir de novo."}, {"texto": "Chamo o fiscal para ver se dá para cancelar e emitir com o CPF", "faria": true, "porque": "O cancelamento costuma precisar da autorização do fiscal."}, {"texto": "Escrevo o CPF à mão no cupom", "faria": false, "porque": "Escrever à mão não registra o CPF na nota."}, {"texto": "Explico com educação o que dá e o que não dá para fazer", "faria": true, "porque": "Clareza evita frustração."}, {"texto": "Passo a perguntar \"CPF na nota?\" antes de finalizar", "faria": true, "porque": "Perguntar antes evita o problema com os próximos clientes."}]$q$::jsonb,
       $q$O fiscal diz que só dá para cancelar se você refizer a compra inteira, e o cliente tem 40 itens. A fila está grande. O que você faz agora?$q$,
       $q$Uma boa resposta: explica ao cliente a situação e deixa ele escolher (refazer agora ou abrir mão do CPF nesta compra); se ele quiser refazer, combina com o fiscal de fazer em outro caixa ou depois da fila, sem prejudicar os outros clientes; faz o procedimento com cuidado, sem cobrar duas vezes; e confere que a primeira nota foi cancelada.$q$
  from privado.desafio_situacoes s where s.funcao = 'atendimento'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'atendimento' and x.titulo = $q$CPF na nota$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'atendimento', coalesce(max(s.numero), 0) + 1, $q$Cerveja para menor$q$, $q$Quantos anos|você tem?$q$,
       $q$Numa loja de conveniência, um rapaz que parece ter uns 16 anos quer comprar um fardo de cerveja. Ele diz que é para o pai, que está no carro. O que você faz?$q$,
       $q$Uma boa resposta: não vende sem confirmar a idade; pede um documento com foto, com educação; se ele não mostrar ou for menor de 18, não vende, porque vender bebida alcoólica para criança ou adolescente é crime (Estatuto da Criança e do Adolescente, art. 243), mesmo que seja 'para o pai'; diz que o pai pode vir comprar; e, se houver pressão ou ameaça, chama o gerente.$q$,
       'sugerida',
       $q$[{"texto": "Vendo, porque é para o pai", "faria": false, "porque": "A venda é feita para quem está no balcão. Vender a menor é crime (ECA, art. 243)."}, {"texto": "Peço um documento com foto, com educação", "faria": true, "porque": "Na dúvida sobre a idade, o documento resolve."}, {"texto": "Digo que o pai pode vir comprar", "faria": true, "porque": "É uma saída justa e dentro da lei."}, {"texto": "Vendo só se ele levar também um refrigerante", "faria": false, "porque": "Isso não muda nada. A venda de álcool a menor continua proibida."}, {"texto": "Chamo o gerente se ele pressionar", "faria": true, "porque": "Com apoio, você mantém o não com tranquilidade."}]$q$::jsonb,
       $q$O pai entra na loja, bravo, diz que conhece o dono e que você está atrapalhando o filho dele. Ele quer comprar e dar a cerveja ao filho na sua frente. O que você faz agora?$q$,
       $q$Uma boa resposta: mantém a calma e a educação; pode vender ao pai, que é maior de idade e está comprando, mas explica com respeito que a loja não pode participar de entregar bebida a menor; não discute nem provoca; chama o gerente se ele ficar agressivo; e, se houver ameaça, segue a regra da loja (a segurança ou a polícia).$q$
  from privado.desafio_situacoes s where s.funcao = 'atendimento'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'atendimento' and x.titulo = $q$Cerveja para menor$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'atendimento', coalesce(max(s.numero), 0) + 1, $q$Nota estranha$q$, $q$Essa nota|é falsa?$q$,
       $q$Um cliente paga com uma nota de R$ 100. Ao conferir, ela parece falsa: o papel é liso e a faixa não muda de cor. A fila está grande. O que você faz?$q$,
       $q$Uma boa resposta: confere com calma (marca d'água, faixa holográfica, relevo, a caneta da loja, se houver); se continuar suspeita, não aceita e explica com educação, sem acusar, que a nota tem sinais de falsificação; chama o fiscal ou o gerente; sugere outra forma de pagamento; segue a orientação da loja e do Banco Central para notas suspeitas; e lembra que repassar nota falsa é crime (Código Penal, art. 289), então ela não pode voltar ao caixa nem ao troco de ninguém.$q$,
       'sugerida',
       $q$[{"texto": "Confiro a marca d'água, a faixa e o relevo", "faria": true, "porque": "São os sinais de segurança da nota."}, {"texto": "Aceito, porque a fila está grande", "faria": false, "porque": "Se for falsa, o prejuízo é do caixa, e ela pode circular de novo."}, {"texto": "Grito que o cliente está passando nota falsa", "faria": false, "porque": "Ele pode ter recebido sem saber. Acusar é injusto e perigoso."}, {"texto": "Chamo o fiscal e sugiro outra forma de pagamento", "faria": true, "porque": "O fiscal confirma, e o cliente paga sem constrangimento."}, {"texto": "Explico com educação os sinais que vi", "faria": true, "porque": "Mostrar os sinais evita parecer acusação."}]$q$::jsonb,
       $q$O cliente diz que recebeu a nota no banco, fica bravo e pede a nota de volta para ir reclamar lá. O que você faz agora?$q$,
       $q$Uma boa resposta: mantém a calma e não acusa; deixa o fiscal ou o gerente decidir, seguindo a orientação da loja (em geral, devolve-se a nota ao cliente com a orientação de levar ao banco, que faz a análise e encaminha ao Banco Central; algumas lojas registram o ocorrido); não fica com a nota sem combinar; não a coloca no caixa; e registra o caso.$q$
  from privado.desafio_situacoes s where s.funcao = 'atendimento'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'atendimento' and x.titulo = $q$Nota estranha$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'atendimento', coalesce(max(s.numero), 0) + 1, $q$Pedido errado no drive$q$, $q$Não foi|isso que eu|pedi.$q$,
       $q$No drive-thru de uma lanchonete, um cliente volta, depois de sair, dizendo que pediu um lanche sem cebola para o filho alérgico e veio com cebola. Ele está bravo. O que você faz?$q$,
       $q$Uma boa resposta: pede desculpas com sinceridade; leva a sério a alergia; refaz o lanche na hora, sem cebola, avisando a cozinha da alergia para separar os utensílios; não discute se o pedido foi anotado errado; entrega com prioridade; confere com ele antes de entregar; e oferece o que a loja permite como compensação (um item, um cupom), se o gerente autorizar.$q$,
       'sugerida',
       $q$[{"texto": "Peço desculpas e refaço o lanche na hora, sem cebola", "faria": true, "porque": "Resolver rápido é o que mais importa para o cliente."}, {"texto": "Tiro a cebola do lanche que veio e devolvo", "faria": false, "porque": "Com alergia, tirar de cima não basta. Precisa fazer um novo."}, {"texto": "Aviso a cozinha que é por causa de alergia", "faria": true, "porque": "Com a alergia, a cozinha separa os utensílios."}, {"texto": "Discuto se ele falou mesmo sem cebola", "faria": false, "porque": "A discussão não ajuda ninguém. O certo é refazer."}, {"texto": "Confiro o lanche com ele antes de entregar", "faria": true, "porque": "Conferir evita um segundo erro."}]$q$::jsonb,
       $q$O cliente diz que o filho já comeu metade do lanche e está com a boca coçando. O que você faz agora?$q$,
       $q$Uma boa resposta: entende que pode ser uma reação alérgica; pergunta se a criança tem remédio de alergia prescrito e se está respirando bem; se houver falta de ar, inchaço no rosto ou na garganta, chama o SAMU (192) na hora ou orienta o pai a ir ao pronto-socorro mais perto; chama o gerente; não dá remédio por conta própria; e registra o que aconteceu.$q$
  from privado.desafio_situacoes s where s.funcao = 'atendimento'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'atendimento' and x.titulo = $q$Pedido errado no drive$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'atendimento', coalesce(max(s.numero), 0) + 1, $q$Cliente surdo$q$, $q$Ele não|me ouve.$q$,
       $q$Um cliente surdo chega ao balcão da loja de celulares e mostra no celular que quer trocar o chip da operadora. Ninguém da equipe sabe Libras. O que você faz?$q$,
       $q$Uma boa resposta: atende com a mesma atenção de qualquer cliente; olha para ele quando se comunica; usa a escrita (papel ou celular), gestos simples e o celular para mostrar as telas; não fala alto nem exagera os movimentos da boca; não trata como incapaz; confere o entendimento de cada passo; e, se a loja tiver, usa a central de vídeo em Libras.$q$,
       'sugerida',
       $q$[{"texto": "Escrevo no papel ou no celular para conversar", "faria": true, "porque": "A escrita é um caminho simples e respeitoso."}, {"texto": "Falo mais alto para ele entender", "faria": false, "porque": "Falar alto não ajuda quem é surdo e pode constranger."}, {"texto": "Olho para ele enquanto me comunico", "faria": true, "porque": "Muitas pessoas surdas fazem leitura labial e leem as expressões."}, {"texto": "Peço para ele voltar com alguém que escute", "faria": false, "porque": "Ele tem direito de ser atendido com autonomia."}, {"texto": "Mostro na tela cada passo da troca do chip", "faria": true, "porque": "Ver o passo a passo dá segurança ao cliente."}]$q$::jsonb,
       $q$Na hora de confirmar a troca, o sistema exige uma ligação de confirmação para o número antigo. O cliente não consegue atender ligação. O que você faz agora?$q$,
       $q$Uma boa resposta: procura no sistema outra forma de confirmação (SMS, código, documento na loja); chama o supervisor para ajudar; explica ao cliente por escrito o que está acontecendo; não pula a confirmação de segurança por conta própria; e, se a operadora tiver canal de acessibilidade, usa.$q$
  from privado.desafio_situacoes s where s.funcao = 'atendimento'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'atendimento' and x.titulo = $q$Cliente surdo$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'atendimento', coalesce(max(s.numero), 0) + 1, $q$Cobrou duas vezes$q$, $q$Passou|duas vezes!$q$,
       $q$Uma cliente mostra no aplicativo do banco duas cobranças de R$ 89,90 da sua loja, com um minuto de diferença. Ela pagou por aproximação e diz que o cartão foi cobrado duas vezes. O que você faz?$q$,
       $q$Uma boa resposta: confere no sistema da maquininha e no fechamento se houve duas transações aprovadas ou se uma foi negada (às vezes o banco mostra uma pré-autorização que some); se houve duas aprovadas, chama o gerente para estornar a cobrança a mais, com o comprovante; se não, explica com calma o que o sistema mostra e orienta a acompanhar com o banco; entrega um comprovante; e registra o caso.$q$,
       'sugerida',
       $q$[{"texto": "Confiro no sistema se houve duas transações aprovadas", "faria": true, "porque": "O sistema mostra se a cobrança foi mesmo dupla."}, {"texto": "Devolvo R$ 89,90 em dinheiro do caixa", "faria": false, "porque": "Sem conferir, o caixa pode fechar com falta. O certo é o estorno."}, {"texto": "Chamo o gerente para estornar, se foi dupla", "faria": true, "porque": "O estorno pela maquininha devolve ao cartão certo."}, {"texto": "Digo que é problema do banco dela", "faria": false, "porque": "Pode ser da loja. Conferir é obrigação do atendimento."}, {"texto": "Entrego o comprovante do que foi feito", "faria": true, "porque": "Com o comprovante, ela acompanha no banco."}]$q$::jsonb,
       $q$O sistema mostra só uma transação aprovada, mas a cliente insiste e diz que vai denunciar a loja no Procon. O que você faz agora?$q$,
       $q$Uma boa resposta: mantém a calma; mostra com transparência o que o sistema registra; explica que a segunda pode ser uma pré-autorização que o banco cancela em alguns dias; oferece o comprovante e o contato da loja para ela voltar, se a cobrança não sumir; chama o gerente; respeita o direito de reclamar no Procon; e registra o caso.$q$
  from privado.desafio_situacoes s where s.funcao = 'atendimento'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'atendimento' and x.titulo = $q$Cobrou duas vezes$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'atendimento', coalesce(max(s.numero), 0) + 1, $q$Troca de óculos$q$, $q$Não enxergo|com esses.$q$,
       $q$Numa ótica, uma cliente busca os óculos novos e diz que não enxerga bem com eles. Ela já pagou R$ 600 e quer o dinheiro de volta. O que você faz?$q$,
       $q$Uma boa resposta: escuta com atenção; confere a receita e as medidas das lentes (o grau, a distância entre as pupilas, a altura); ajusta a armação, se for o caso; explica que pode haver um período de adaptação, mas sem desmerecer a queixa; se houver erro na montagem, a ótica refaz as lentes; se as lentes estiverem certas, orienta voltar ao oftalmologista; segue a política de garantia da loja; e registra o atendimento.$q$,
       'sugerida',
       $q$[{"texto": "Confiro a receita e as medidas das lentes", "faria": true, "porque": "Erro de montagem acontece. Conferir é o primeiro passo."}, {"texto": "Digo que é assim mesmo e ela se acostuma", "faria": false, "porque": "Pode haver erro. Desmerecer a queixa perde a cliente."}, {"texto": "Ajusto a armação no rosto dela", "faria": true, "porque": "Armação torta muda a visão pelas lentes."}, {"texto": "Devolvo o dinheiro na hora, sem conferir nada", "faria": false, "porque": "A primeira solução é achar o problema. A devolução é decisão do gerente."}, {"texto": "Se as lentes estiverem erradas, peço para refazer", "faria": true, "porque": "O erro da ótica é corrigido pela ótica."}]$q$::jsonb,
       $q$As lentes estão certas pela receita. A cliente diz que a receita é de um oftalmologista que a ótica indicou e que não vai pagar outra consulta. O que você faz agora?$q$,
       $q$Uma boa resposta: explica com respeito que as lentes seguem a receita; leva o caso ao gerente, que pode combinar com o oftalmologista parceiro uma revisão sem custo ou outra solução; não culpa o médico nem a cliente; registra a queixa; e acompanha o caso até a resposta.$q$
  from privado.desafio_situacoes s where s.funcao = 'atendimento'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'atendimento' and x.titulo = $q$Troca de óculos$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'cozinha', coalesce(max(s.numero), 0) + 1, $q$Freezer desligou$q$, $q$O freezer|desligou.$q$,
       $q$Ao chegar às 6h no restaurante, você vê que o freezer ficou desligado a noite toda por causa de uma queda de energia. As carnes estão moles e o termômetro marca 8 °C. O almoço sai às 11h. O que você faz?$q$,
       $q$Uma boa resposta: não usa nem volta a congelar o que descongelou sem controle; separa e identifica as carnes como "não usar" até o responsável decidir; avisa o dono ou o responsável na hora; anota a temperatura e o horário; religa o freezer e confere se está funcionando; replaneja o cardápio do dia com o que é seguro; e sugere um alarme ou registro de temperatura para não repetir.$q$,
       'sugerida',
       $q$[{"texto": "Congelo de novo as carnes, que ainda estão frias", "faria": false, "porque": "Recongelar o que descongelou fora de controle é risco de intoxicação."}, {"texto": "Separo as carnes com um aviso: não usar", "faria": true, "porque": "Separado e identificado, ninguém usa por engano."}, {"texto": "Aviso o responsável na hora, com a temperatura e o horário", "faria": true, "porque": "Quem decide o descarte precisa dos dados."}, {"texto": "Uso as carnes hoje, bem cozidas, para não perder", "faria": false, "porque": "Cozinhar bem não elimina todas as toxinas de carne mal conservada."}, {"texto": "Replanejo o almoço com o que é seguro", "faria": true, "porque": "O restaurante abre, sem colocar ninguém em risco."}]$q$::jsonb,
       $q$O dono diz que é muito prejuízo jogar tudo fora e manda usar as carnes num ensopado. O que você faz agora?$q$,
       $q$Uma boa resposta: explica com respeito o risco para os clientes (intoxicação) e para o restaurante (multa, interdição, reputação); não prepara o alimento inseguro; propõe saídas: comprar o necessário para o almoço, um cardápio reduzido, conferir com o fornecedor se o seguro do equipamento ou a concessionária de energia cobre o prejuízo; e registra o que aconteceu.$q$
  from privado.desafio_situacoes s where s.funcao = 'cozinha'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'cozinha' and x.titulo = $q$Freezer desligou$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'cozinha', coalesce(max(s.numero), 0) + 1, $q$Unha e anel$q$, $q$Tira|o anel?$q$,
       $q$Uma colega nova chega para trabalhar na cozinha com unhas compridas pintadas, anéis e pulseiras. Ela diz que na outra cozinha deixavam. O que você faz?$q$,
       $q$Uma boa resposta: explica com gentileza, sem humilhar, que na cozinha não se usam adornos (anéis, pulseiras, relógio) e que as unhas devem ficar curtas e sem esmalte, porque juntam sujeira e podem cair na comida (regra da Anvisa para serviços de alimentação, RDC 216/2004); mostra onde guardar os adornos; avisa o responsável, que orienta sobre as unhas; e ajuda a colega a se adaptar à rotina.$q$,
       'sugerida',
       $q$[{"texto": "Explico com gentileza a regra de adornos e unhas na cozinha", "faria": true, "porque": "A regra existe para a segurança dos alimentos (RDC 216/2004)."}, {"texto": "Deixo, porque na outra cozinha deixavam", "faria": false, "porque": "A regra vale em todo serviço de alimentação."}, {"texto": "Falo alto, na frente de todos, que ela está errada", "faria": false, "porque": "Orientar com respeito funciona melhor que constranger."}, {"texto": "Mostro onde ela pode guardar os anéis e a pulseira", "faria": true, "porque": "Ajudar a resolver é melhor que só apontar o erro."}, {"texto": "Aviso o responsável para orientar sobre as unhas", "faria": true, "porque": "O responsável combina com ela a solução para o próximo turno."}]$q$::jsonb,
       $q$Ela diz que acabou de fazer as unhas em gel e que não tem como tirar hoje. O serviço começa em 30 minutos. O que você faz agora?$q$,
       $q$Uma boa resposta: leva ao responsável, que decide; sugere que, só por hoje, ela use luvas descartáveis o tempo todo, trocadas com frequência, ou faça tarefas sem contato direto com alimentos prontos (lavar, organizar, embalar); combina que ela venha amanhã com as unhas adequadas; e trata o assunto com respeito.$q$
  from privado.desafio_situacoes s where s.funcao = 'cozinha'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'cozinha' and x.titulo = $q$Unha e anel$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'cozinha', coalesce(max(s.numero), 0) + 1, $q$Faltou o prato do dia$q$, $q$Acabou|o prato|do dia.$q$,
       $q$É 12h30 e acaba a feijoada, o prato do dia. Ainda tem fila de clientes que vieram por causa dela, e a próxima panela leva uma hora. O que você faz?$q$,
       $q$Uma boa resposta: avisa o salão na hora, para os garçons não anotarem mais feijoada; o responsável decide o que oferecer no lugar (outro prato pronto, um preparo rápido); informa os clientes com sinceridade o tempo de espera da nova panela, se for fazer; mantém o padrão do prato que sai; e, no fim, sugere ajustar a quantidade com base no movimento.$q$,
       'sugerida',
       $q$[{"texto": "Aviso o salão na hora para parar de anotar feijoada", "faria": true, "porque": "Evita prometer ao cliente o que a cozinha não tem."}, {"texto": "Completo a feijoada com água para render", "faria": false, "porque": "Muda o prato e engana o cliente."}, {"texto": "Combino com o responsável um prato para oferecer no lugar", "faria": true, "porque": "O cliente sai atendido, mesmo sem a feijoada."}, {"texto": "Digo aos garçons que a feijoada sai em 10 minutos", "faria": false, "porque": "Prometer o que não vai acontecer gera reclamação."}, {"texto": "Anoto quanto saiu, para ajustar a quantidade nos próximos dias", "faria": true, "porque": "Planejar evita faltar ou sobrar."}]$q$::jsonb,
       $q$Um grupo de 12 pessoas reservou a mesa e pediu feijoada com antecedência, e chega agora. Não tem mais. O que você faz agora?$q$,
       $q$Uma boa resposta: avisa o responsável na hora; a casa decide como honrar a reserva (fazer a nova panela e servir uma entrada enquanto isso, oferecer outro prato com desconto ou cortesia); o salão explica ao grupo com sinceridade e as opções; a cozinha prioriza o pedido deles; e, depois, a equipe combina separar as reservas antes do serviço.$q$
  from privado.desafio_situacoes s where s.funcao = 'cozinha'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'cozinha' and x.titulo = $q$Faltou o prato do dia$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'cozinha', coalesce(max(s.numero), 0) + 1, $q$Barata na cozinha$q$, $q$Tinha|uma barata.$q$,
       $q$Durante o preparo do jantar, você vê uma barata andando perto da bancada de saladas. Um colega diz para matar e seguir, que isso é normal. O que você faz?$q$,
       $q$Uma boa resposta: não trata como normal; elimina o inseto e higieniza a bancada; descarta o que pode ter sido contaminado (as saladas expostas na bancada); avisa o responsável, porque pode ser sinal de infestação; procura de onde veio (ralo, caixa de papelão, frestas); confere se o controle de pragas está em dia (a RDC 216/2004 exige controle integrado de pragas); e mantém os alimentos cobertos.$q$,
       'sugerida',
       $q$[{"texto": "Mato e sigo, porque é normal", "faria": false, "porque": "Barata na cozinha não é normal e pode contaminar os alimentos."}, {"texto": "Higienizo a bancada e descarto o que pode ter sido contaminado", "faria": true, "porque": "A barata carrega sujeira. O que ficou exposto pode estar contaminado."}, {"texto": "Aviso o responsável", "faria": true, "porque": "Pode ser sinal de infestação. Quem cuida da dedetização precisa saber."}, {"texto": "Escondo para o cliente não saber", "faria": false, "porque": "O problema continua. O certo é resolver."}, {"texto": "Procuro de onde ela veio: ralo, caixas, frestas", "faria": true, "porque": "Achar a origem ajuda a acabar com o problema."}]$q$::jsonb,
       $q$No dia seguinte você vê mais três baratas, e o dono diz que a dedetização só é daqui a dois meses. O que você faz agora?$q$,
       $q$Uma boa resposta: explica ao dono que a quantidade indica infestação e que o controle de pragas precisa ser feito agora, por empresa especializada; reforça a limpeza (ralos fechados, lixo tampado, sem papelão acumulado); mantém os alimentos fechados; registra o que viu, com data; e, se nada for feito e houver risco à saúde, procura orientação da Vigilância Sanitária.$q$
  from privado.desafio_situacoes s where s.funcao = 'cozinha'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'cozinha' and x.titulo = $q$Barata na cozinha$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'cozinha', coalesce(max(s.numero), 0) + 1, $q$Pedido do aplicativo errado$q$, $q$Era|vegano!$q$,
       $q$Um pedido de delivery do prato vegano volta com reclamação: o cliente achou pedaços de bacon. A cozinha usa a mesma frigideira para o bacon e para os legumes. O que você faz?$q$,
       $q$Uma boa resposta: leva a sério e avisa o responsável; o restaurante pede desculpas ao cliente e refaz ou reembolsa o pedido, como a casa decidir; separa utensílios para os pratos veganos e vegetarianos (frigideira, tábua, pegador), lavando antes de usar; marca os pedidos especiais para toda a equipe ver; e confere a montagem antes de fechar a embalagem.$q$,
       'sugerida',
       $q$[{"texto": "Digo que foi só um pedacinho, nada demais", "faria": false, "porque": "Para quem não come carne, é grave. E pode ser por religião ou saúde."}, {"texto": "Peço ao responsável para refazer ou reembolsar o pedido", "faria": true, "porque": "O cliente precisa de uma solução rápida."}, {"texto": "Separo utensílios para os pratos veganos", "faria": true, "porque": "Utensílios separados evitam a mistura."}, {"texto": "Continuo usando a mesma frigideira, só passo um papel", "faria": false, "porque": "O resíduo do bacon continua lá."}, {"texto": "Confiro a montagem antes de fechar a embalagem", "faria": true, "porque": "Conferir pega o erro antes de sair."}]$q$::jsonb,
       $q$O cliente avalia o restaurante com nota 1 e escreve que foi enganado de propósito. O dono quer responder que o cliente está mentindo. O que você faz agora?$q$,
       $q$Uma boa resposta: sugere ao dono responder com educação, reconhecendo o erro e explicando o que mudou na cozinha (utensílios separados, conferência); não acusa o cliente publicamente; oferece contato privado para compensar; e reforça na equipe a nova rotina dos pedidos especiais.$q$
  from privado.desafio_situacoes s where s.funcao = 'cozinha'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'cozinha' and x.titulo = $q$Pedido do aplicativo errado$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'cozinha', coalesce(max(s.numero), 0) + 1, $q$Primeiro dia do ajudante$q$, $q$Primeiro|dia.$q$,
       $q$Chega um ajudante de cozinha novo, no primeiro emprego. É sexta e o restaurante vai lotar. O chefe pede que você cuide dele e que ele não atrapalhe. O que você faz?$q$,
       $q$Uma boa resposta: recebe o colega bem e explica o básico em poucos minutos (onde ficam as coisas, a higiene das mãos, os cuidados com facas e fogo, o que é cru e o que é pronto); dá tarefas simples e seguras primeiro (lavar, separar, porcionar), mostrando como fazer; confere o trabalho dele sem humilhar; ensina a pedir ajuda; e, no fim do turno, diz o que ele fez bem e o que melhorar.$q$,
       'sugerida',
       $q$[{"texto": "Dou tarefas simples e seguras primeiro, mostrando como fazer", "faria": true, "porque": "Começar pelo simples evita acidente e dá confiança."}, {"texto": "Mando ele ficar num canto só olhando", "faria": false, "porque": "Ele aprende pouco e se sente inútil. Tarefas simples ajudam todos."}, {"texto": "Explico rápido a higiene e os cuidados com facas e fogo", "faria": true, "porque": "Segurança vem antes da pressa."}, {"texto": "Coloco ele direto na chapa, para aprender na marra", "faria": false, "porque": "Sem preparo, na pressa, o risco de acidente e erro é alto."}, {"texto": "No fim, digo o que ele fez bem e o que melhorar", "faria": true, "porque": "Um retorno curto ajuda o colega a evoluir."}]$q$::jsonb,
       $q$No meio do serviço, o ajudante corta o dedo, de leve, e fica com vergonha de avisar, escondendo a mão. O que você faz agora?$q$,
       $q$Uma boa resposta: para o que ele está fazendo; ajuda a lavar e cobrir o corte (curativo e luva por cima); descarta o alimento que teve contato com sangue e higieniza a bancada e a faca; tranquiliza o colega, dizendo que avisar é o certo e que acidente acontece; avisa o responsável; e volta o colega a uma tarefa segura.$q$
  from privado.desafio_situacoes s where s.funcao = 'cozinha'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'cozinha' and x.titulo = $q$Primeiro dia do ajudante$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'cozinha', coalesce(max(s.numero), 0) + 1, $q$Marmita para a funcionária$q$, $q$Leva|o que|sobrou?$q$,
       $q$No fim do dia, sobrou bastante comida pronta no balcão do restaurante. Uma colega pede para levar para casa. A regra da casa é não levar nada sem autorização. O dono já foi embora. O que você faz?$q$,
       $q$Uma boa resposta: segue a regra e não autoriza sozinho; manda mensagem ao dono ou ao responsável perguntando, antes de qualquer coisa; enquanto isso, guarda corretamente o que pode ser reaproveitado (resfriado, coberto, identificado com a data), e descarta o que não pode; se houver doação combinada pela casa, segue o procedimento; e sugere ao dono uma regra clara sobre as sobras.$q$,
       'sugerida',
       $q$[{"texto": "Deixo ela levar, porque ia para o lixo mesmo", "faria": false, "porque": "A regra da casa pede autorização. Decidir sozinho pode virar problema para vocês duas."}, {"texto": "Mando mensagem ao dono perguntando", "faria": true, "porque": "Quem pode autorizar é o dono."}, {"texto": "Guardo certo o que pode ser reaproveitado", "faria": true, "porque": "Resfriado, coberto e identificado, o alimento continua seguro."}, {"texto": "Jogo tudo fora sem ver o que dá para guardar", "faria": false, "porque": "Desperdiçar o que é seguro também é prejuízo."}, {"texto": "Sugiro ao dono uma regra clara sobre as sobras", "faria": true, "porque": "Com a regra, ninguém fica em dúvida."}]$q$::jsonb,
       $q$O dono responde que pode levar, mas outra colega vê e reclama que é favoritismo, porque com ela nunca deixaram. O que você faz agora?$q$,
       $q$Uma boa resposta: não entra na briga; explica que você pediu autorização ao dono e que ele autorizou hoje; sugere que a regra seja igual para todos (por exemplo, divisão das sobras seguras entre quem quiser, ou doação); leva a sugestão ao dono; e trata as duas colegas com respeito.$q$
  from privado.desafio_situacoes s where s.funcao = 'cozinha'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'cozinha' and x.titulo = $q$Marmita para a funcionária$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'cozinha', coalesce(max(s.numero), 0) + 1, $q$Pão que não cresceu$q$, $q$A massa|não cresceu.$q$,
       $q$Na padaria, às 4h30, a massa do pão francês não cresceu. A padaria abre às 6h e os clientes de sempre chegam cedo. O que você faz?$q$,
       $q$Uma boa resposta: procura a causa rápido (fermento vencido ou mal guardado, água quente demais, sal em contato direto com o fermento, temperatura da sala); avisa o responsável; refaz a massa corrigindo a causa, se der tempo; prioriza o que sai mais cedo; se não houver tempo, a padaria avisa os clientes e oferece outros pães prontos; não coloca à venda um pão ruim; e anota o que aconteceu.$q$,
       'sugerida',
       $q$[{"texto": "Procuro a causa: fermento, água, sal, temperatura", "faria": true, "porque": "Sem achar a causa, a segunda massa pode falhar também."}, {"texto": "Asso assim mesmo e vendo", "faria": false, "porque": "Pão sem crescer fica pesado e ruim. O cliente percebe."}, {"texto": "Refaço a massa corrigindo o problema", "faria": true, "porque": "Se der tempo, é o melhor para o cliente."}, {"texto": "Aviso o responsável na hora", "faria": true, "porque": "Ele decide o que oferecer se o pão atrasar."}, {"texto": "Coloco mais fermento na massa que não cresceu", "faria": false, "porque": "Sem saber a causa, mais fermento pode estragar ainda mais."}]$q$::jsonb,
       $q$Você descobre que o fermento estava vencido, e quem fez a compra foi o dono. Os clientes começam a chegar perguntando pelo pão. O que você faz agora?$q$,
       $q$Uma boa resposta: segue a produção com fermento bom, se houver; informa os clientes com educação o horário em que o pão fica pronto e oferece os outros pães; conta ao dono, com respeito, o que aconteceu e sugere conferir as validades na compra e no armazenamento; não culpa ninguém na frente dos clientes.$q$
  from privado.desafio_situacoes s where s.funcao = 'cozinha'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'cozinha' and x.titulo = $q$Pão que não cresceu$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'cozinha', coalesce(max(s.numero), 0) + 1, $q$Temperatura do buffet$q$, $q$Morno|demais.$q$,
       $q$No buffet do almoço, você mede a temperatura e o frango no balcão quente está a 45 °C. O balcão parece estar com defeito. Já tem clientes se servindo. O que você faz?$q$,
       $q$Uma boa resposta: entende que alimento quente exposto precisa ficar quente o bastante (a RDC 216/2004 manda manter os preparados quentes acima de 60 °C); tira o frango do balcão e leva de volta ao fogo para reaquecer bem, ou substitui; avisa o responsável e a manutenção sobre o balcão; troca as cubas com frequência até consertar; registra a temperatura; e não deixa o alimento morno exposto.$q$,
       'sugerida',
       $q$[{"texto": "Deixo assim, porque ainda está morno", "faria": false, "porque": "Alimento morno exposto favorece bactérias. O quente precisa passar de 60 °C."}, {"texto": "Levo o frango ao fogo para reaquecer bem, ou substituo", "faria": true, "porque": "Reaquecer bem ou trocar deixa o alimento seguro."}, {"texto": "Aviso o responsável e a manutenção sobre o balcão", "faria": true, "porque": "O defeito precisa de conserto rápido."}, {"texto": "Troco as cubas mais vezes até consertar", "faria": true, "porque": "Porções menores e trocadas com frequência ficam mais tempo quentes."}, {"texto": "Peço para os clientes comerem rápido", "faria": false, "porque": "A segurança do alimento é responsabilidade da cozinha."}]$q$::jsonb,
       $q$Um cliente reclama que o frango está frio e diz que vai filmar e mostrar nas redes. O que você faz agora?$q$,
       $q$Uma boa resposta: pede desculpas com educação; explica que o frango está sendo reaquecido e oferece um prato novo, quente, servido na hora; chama o responsável; não discute nem pede para ele parar de filmar; e confirma que o problema do balcão está sendo resolvido.$q$
  from privado.desafio_situacoes s where s.funcao = 'cozinha'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'cozinha' and x.titulo = $q$Temperatura do buffet$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'dp', coalesce(max(s.numero), 0) + 1, $q$Salário atrasado$q$, $q$O salário|não caiu.$q$,
       $q$É dia 5 e você trabalha no DP. Vários funcionários reclamam que o salário não caiu. O banco diz que a remessa foi enviada com erro e só cai amanhã. O que você faz?$q$,
       $q$Uma boa resposta: confirma com o financeiro e o banco o motivo e o novo prazo; avisa todos os funcionários logo, com transparência (o que aconteceu, quando cai), por um canal oficial; pede desculpas em nome da empresa; lembra que o salário mensal deve ser pago até o 5º dia útil do mês seguinte (CLT, art. 459, § 1º), então confere se o prazo legal ainda está sendo cumprido; se alguém tiver um problema urgente por causa do atraso (uma conta vencendo), leva ao gestor para ver um adiantamento; e corrige o erro da remessa.$q$,
       'sugerida',
       $q$[{"texto": "Aviso todos com transparência o motivo e o novo prazo", "faria": true, "porque": "Informação clara acalma e evita boatos."}, {"texto": "Digo que não sei de nada e que perguntem ao banco", "faria": false, "porque": "O pagamento é responsabilidade da empresa, não do funcionário."}, {"texto": "Confiro se o pagamento ainda está dentro do prazo legal", "faria": true, "porque": "O salário vai até o 5º dia útil do mês seguinte (CLT, art. 459, § 1º)."}, {"texto": "Peço ao financeiro para corrigir a remessa", "faria": true, "porque": "Achar o erro evita que se repita."}, {"texto": "Aviso só quem reclamar", "faria": false, "porque": "Todos foram afetados. Todos precisam saber."}]$q$::jsonb,
       $q$Uma funcionária diz que vai pagar multa no aluguel por causa do atraso e pede que a empresa pague a multa. O que você faz agora?$q$,
       $q$Uma boa resposta: escuta com respeito; leva o pedido ao gestor ou ao dono, com os dados (o valor, o comprovante); como o erro foi da empresa, é razoável a empresa avaliar arcar com a multa ou adiantar o valor; responde a ela com prazo; e registra a decisão.$q$
  from privado.desafio_situacoes s where s.funcao = 'dp'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'dp' and x.titulo = $q$Salário atrasado$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'dp', coalesce(max(s.numero), 0) + 1, $q$Pediu para sair hoje$q$, $q$Quero sair|hoje!$q$,
       $q$Um funcionário com 2 anos de casa chega no DP dizendo que quer pedir demissão e sair hoje mesmo, sem cumprir o aviso, porque arrumou outro emprego. O que você faz?$q$,
       $q$Uma boa resposta: recebe com respeito; explica que, no pedido de demissão, o empregado deve cumprir o aviso prévio de 30 dias ou a empresa pode descontar os dias não cumpridos (CLT, art. 487, § 2º), a não ser que a empresa dispense; leva o pedido de dispensa ao gestor; registra o pedido de demissão por escrito, com a data; explica o que ele recebe no acerto (saldo de salário, férias e 13º proporcionais) e que no pedido de demissão não há multa do FGTS nem saque do fundo; e informa o prazo do acerto, de até 10 dias depois do fim do contrato (CLT, art. 477, § 6º).$q$,
       'sugerida',
       $q$[{"texto": "Explico a regra do aviso e levo o pedido de dispensa ao gestor", "faria": true, "porque": "Sem dispensa, os dias não cumpridos podem ser descontados (CLT, art. 487, § 2º)."}, {"texto": "Digo que ele perde tudo se sair hoje", "faria": false, "porque": "Ele não perde os direitos. Só pode haver o desconto do aviso."}, {"texto": "Registro o pedido de demissão por escrito, com a data", "faria": true, "porque": "O registro protege os dois lados."}, {"texto": "Explico o que ele recebe e o que não recebe no acerto", "faria": true, "porque": "Ele decide com a informação certa."}, {"texto": "Seguro a carteira dele até ele cumprir o aviso", "faria": false, "porque": "Reter documento do trabalhador não é permitido."}]$q$::jsonb,
       $q$O gestor dispensa o aviso, mas pede para descontar os 30 dias mesmo assim, "para ele aprender". O que você faz agora?$q$,
       $q$Uma boa resposta: explica ao gestor, com respeito, que se a empresa dispensou o aviso não cabe o desconto; registra a dispensa por escrito, assinada; faz o acerto sem o desconto; e, se o gestor insistir, leva ao RH ou ao contador, para a empresa não correr o risco de processo.$q$
  from privado.desafio_situacoes s where s.funcao = 'dp'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'dp' and x.titulo = $q$Pediu para sair hoje$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'dp', coalesce(max(s.numero), 0) + 1, $q$Banco de horas estourou$q$, $q$Horas|demais.$q$,
       $q$Na conferência do ponto, você vê que um funcionário tem 120 horas no banco de horas, acumuladas há mais de um ano. O acordo de banco de horas da empresa é individual, por escrito. O que você faz?$q$,
       $q$Uma boa resposta: confere o acordo e a regra: o banco de horas por acordo individual escrito tem de ser compensado em até 6 meses (CLT, art. 59, § 5º), e as horas não compensadas no prazo devem ser pagas como extras, com o adicional; avisa o gestor e o responsável pelo DP; propõe pagar as horas vencidas na folha, com o adicional de pelo menos 50%, e combinar a compensação das demais dentro do prazo; e ajusta o controle para não acumular de novo.$q$,
       'sugerida',
       $q$[{"texto": "Deixo acumular, porque um dia ele folga", "faria": false, "porque": "Banco de horas por acordo individual tem prazo de 6 meses (CLT, art. 59, § 5º)."}, {"texto": "Confiro o acordo e o prazo de compensação", "faria": true, "porque": "A regra muda conforme o tipo de acordo."}, {"texto": "Proponho pagar as horas vencidas como extras, com o adicional", "faria": true, "porque": "Horas não compensadas no prazo viram horas extras."}, {"texto": "Zero o saldo para começar de novo", "faria": false, "porque": "Apagar horas trabalhadas é ilegal e gera processo."}, {"texto": "Ajusto o controle para avisar antes de vencer", "faria": true, "porque": "Um alerta evita o acúmulo."}]$q$::jsonb,
       $q$O gestor diz que não tem orçamento para pagar as 120 horas agora e quer que o funcionário folgue 15 dias seguidos no mês que vem. O funcionário não quer. O que você faz agora?$q$,
       $q$Uma boa resposta: leva os dois lados ao RH ou ao contador; explica que as horas fora do prazo de compensação já devem ser pagas, e que a folga forçada não substitui o pagamento das horas vencidas; propõe um acordo possível (pagar as vencidas, talvez parcelando com a concordância do funcionário, e compensar as recentes em folgas combinadas); registra tudo por escrito; e não deixa o funcionário sem resposta.$q$
  from privado.desafio_situacoes s where s.funcao = 'dp'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'dp' and x.titulo = $q$Banco de horas estourou$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'dp', coalesce(max(s.numero), 0) + 1, $q$Grávida na experiência$q$, $q$Estou|grávida.$q$,
       $q$Uma funcionária em contrato de experiência de 90 dias conta no DP que está grávida de 2 meses. O gestor dela já tinha dito que não ia efetivá-la. O que você faz?$q$,
       $q$Uma boa resposta: recebe a notícia com respeito e sigilo; explica ao gestor que a gestante tem estabilidade desde a confirmação da gravidez até 5 meses depois do parto (Constituição, ADCT, art. 10, II, 'b'), e que o Tribunal Superior do Trabalho entende que isso vale também no contrato de experiência (Súmula 244, III); orienta que o contrato não pode simplesmente terminar por esse motivo; leva ao RH ou ao jurídico; e não comenta a gravidez com a equipe sem a autorização dela.$q$,
       'sugerida',
       $q$[{"texto": "Explico ao gestor a estabilidade da gestante", "faria": true, "porque": "A estabilidade vai da confirmação da gravidez até 5 meses após o parto."}, {"texto": "Termino o contrato no fim da experiência, como o gestor quer", "faria": false, "porque": "O TST entende que a estabilidade vale também na experiência (Súmula 244, III)."}, {"texto": "Guardo sigilo sobre a gravidez", "faria": true, "porque": "A notícia é dela. Ela decide quando contar."}, {"texto": "Peço um exame para confirmar antes de qualquer coisa", "faria": false, "porque": "Exigir exame de gravidez como condição é discriminatório."}, {"texto": "Levo o caso ao RH ou ao jurídico", "faria": true, "porque": "A decisão tem consequência legal. Precisa de orientação."}]$q$::jsonb,
       $q$O gestor diz que vai dar só tarefas pesadas para ela pedir demissão. O que você faz agora?$q$,
       $q$Uma boa resposta: explica ao gestor, com firmeza e respeito, que isso é assédio e pode gerar processo e indenização; lembra que a gestante tem direito a mudar de função quando a saúde exigir (CLT, art. 392, § 4º, I); leva o caso ao RH, à direção ou ao canal de denúncia da empresa; registra o que foi dito; e orienta a funcionária sobre os direitos dela, com sigilo.$q$
  from privado.desafio_situacoes s where s.funcao = 'dp'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'dp' and x.titulo = $q$Grávida na experiência$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'dp', coalesce(max(s.numero), 0) + 1, $q$13º em dezembro$q$, $q$E o meu|13º?$q$,
       $q$É 15 de dezembro e um funcionário pergunta por que só recebeu metade do 13º em novembro e quando sai o resto. Ele foi contratado em junho. O que você faz?$q$,
       $q$Uma boa resposta: explica com clareza que o 13º é pago em duas parcelas: a primeira até 30 de novembro e a segunda até 20 de dezembro (Lei 4.749/1965); que o valor é proporcional aos meses trabalhados no ano (1/12 por mês com 15 dias ou mais), então quem entrou em junho recebe 7/12; que na segunda parcela há os descontos de INSS e imposto de renda; mostra a conta, se ele quiser; e confirma a data do pagamento.$q$,
       'sugerida',
       $q$[{"texto": "Explico que a segunda parcela sai até 20 de dezembro", "faria": true, "porque": "As datas estão na lei (Lei 4.749/1965)."}, {"texto": "Explico que o valor é proporcional aos meses trabalhados", "faria": true, "porque": "Quem entrou em junho recebe 7/12 do 13º."}, {"texto": "Digo que, como entrou em junho, ele não tem direito", "faria": false, "porque": "Ele tem direito ao 13º proporcional."}, {"texto": "Aviso que os descontos vêm na segunda parcela", "faria": true, "porque": "Assim ele não se assusta com o valor menor."}, {"texto": "Mando ele procurar o contador da empresa", "faria": false, "porque": "Responder dúvidas da folha é papel do DP."}]$q$::jsonb,
       $q$Ele faz a conta e diz que o valor está errado: faltaram as horas extras que ele fez todo mês. O que você faz agora?$q$,
       $q$Uma boa resposta: confere o cálculo; as horas extras habituais entram no cálculo do 13º (pela média); se faltaram, corrige e paga a diferença; explica a ele a conta, com clareza; dá a resposta por escrito e com a data do pagamento da diferença; e confere se o mesmo erro aconteceu com outros funcionários.$q$
  from privado.desafio_situacoes s where s.funcao = 'dp'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'dp' and x.titulo = $q$13º em dezembro$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'dp', coalesce(max(s.numero), 0) + 1, $q$Acidente no trajeto$q$, $q$Caí|de moto.$q$,
       $q$Um funcionário avisa que caiu de moto no caminho para o trabalho e está no pronto-socorro, com o braço quebrado. Ele pergunta se perde o emprego e o salário. O que você faz?$q$,
       $q$Uma boa resposta: tranquiliza o funcionário e pergunta se ele precisa de ajuda; explica que as faltas por doença com atestado são justificadas; que a empresa paga os primeiros 15 dias de afastamento e, a partir do 16º, ele recebe o benefício do INSS (Lei 8.213/1991, art. 60); que o acidente no caminho de casa para o trabalho é equiparado ao acidente de trabalho (Lei 8.213/1991, art. 21, IV, 'd'), então a empresa emite a CAT (art. 22), e confere o procedimento com o contador ou o técnico de segurança; orienta guardar o atestado e os documentos do hospital; e avisa o gestor.$q$,
       'sugerida',
       $q$[{"texto": "Tranquilizo e pergunto se ele precisa de ajuda agora", "faria": true, "porque": "Primeiro a pessoa."}, {"texto": "Explico que a empresa paga os primeiros 15 dias de afastamento", "faria": true, "porque": "Depois, o INSS paga o auxílio (Lei 8.213/1991, art. 60)."}, {"texto": "Digo que, se faltar, ele vai ser demitido", "faria": false, "porque": "Falta com atestado é justificada. Ameaçar é errado."}, {"texto": "Oriento guardar o atestado e os documentos do hospital", "faria": true, "porque": "Os documentos são necessários para a empresa e para o INSS."}, {"texto": "Lembro que acidente no caminho do trabalho exige a CAT", "faria": true, "porque": "O acidente de trajeto é equiparado ao de trabalho (Lei 8.213/1991, art. 21, IV, d)."}]$q$::jsonb,
       $q$O atestado é de 60 dias. O gestor quer contratar outra pessoa e demitir o funcionário quando ele voltar. O que você faz agora?$q$,
       $q$Uma boa resposta: explica ao gestor que, durante o afastamento pelo INSS, o contrato fica suspenso e não pode haver demissão; e que, como o acidente de trajeto é equiparado ao de trabalho, se ele receber o auxílio por acidente tem estabilidade de 12 meses depois de voltar (Lei 8.213/1991, art. 118); leva ao RH ou ao contador; propõe uma contratação temporária para cobrir a ausência; registra a orientação; e trata o funcionário com respeito.$q$
  from privado.desafio_situacoes s where s.funcao = 'dp'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'dp' and x.titulo = $q$Acidente no trajeto$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'dp', coalesce(max(s.numero), 0) + 1, $q$Ponto batido pelo colega$q$, $q$Bateu|o ponto|por mim.$q$,
       $q$Conferindo as câmeras para outro assunto, você vê um funcionário batendo o ponto do colega, que chegou 40 minutos depois. O que você faz?$q$,
       $q$Uma boa resposta: não expõe os dois para a equipe; registra o que viu (a data, o horário, a imagem); leva ao gestor ou ao RH, que decidem; o registro de ponto deve refletir o horário real, e fraudar o ponto é falta grave; a empresa ouve os dois antes de decidir a medida (advertência, suspensão), que precisa ser proporcional; corrige o ponto do dia; e sugere controles (ponto com biometria ou foto).$q$,
       'sugerida',
       $q$[{"texto": "Registro o que vi e levo ao gestor ou ao RH", "faria": true, "porque": "A decisão da medida é de quem tem a responsabilidade."}, {"texto": "Conto para todo mundo no grupo da empresa", "faria": false, "porque": "Expor colegas é desrespeito e pode gerar processo."}, {"texto": "Corrijo o ponto do dia para o horário real", "faria": true, "porque": "O ponto precisa mostrar a jornada de verdade."}, {"texto": "Demito os dois por justa causa na hora", "faria": false, "porque": "A medida precisa ser decidida por quem pode, ouvindo os dois, e ser proporcional."}, {"texto": "Sugiro um ponto com biometria ou foto", "faria": true, "porque": "O controle certo evita que se repita."}]$q$::jsonb,
       $q$O funcionário que chegou atrasado diz que tem um filho doente e que o colega só quis ajudar. O que você faz agora?$q$,
       $q$Uma boa resposta: ouve com respeito; leva a explicação ao gestor e ao RH junto com o fato; sugere que a empresa avalie a medida considerando a situação (por exemplo, advertência em vez de punição maior) e ofereça uma saída para o problema real (ajuste de horário, banco de horas, falta justificada com atestado de acompanhamento, se houver previsão na convenção); e registra a decisão.$q$
  from privado.desafio_situacoes s where s.funcao = 'dp'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'dp' and x.titulo = $q$Ponto batido pelo colega$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'dp', coalesce(max(s.numero), 0) + 1, $q$Rescisão com erro$q$, $q$Faltou|dinheiro|no acerto.$q$,
       $q$Um ex-funcionário liga dizendo que no acerto da demissão faltaram as férias vencidas que ele não tirou. O acerto foi pago há 5 dias. O que você faz?$q$,
       $q$Uma boa resposta: confere o termo de rescisão e o histórico de férias; se as férias vencidas não foram pagas, reconhece o erro; as férias vencidas e não gozadas na rescisão devem ser pagas com 1/3; e, se o prazo do acerto (10 dias, CLT, art. 477, § 6º) for ultrapassado por erro da empresa, pode haver multa de um salário (art. 477, § 8º); por isso, paga a diferença logo, com um termo complementar; dá retorno por escrito; e revisa o processo de conferência.$q$,
       'sugerida',
       $q$[{"texto": "Confiro o termo de rescisão e o histórico de férias", "faria": true, "porque": "Conferir antes de responder evita outro erro."}, {"texto": "Digo que, depois de pago, não tem mais o que fazer", "faria": false, "porque": "Erro no acerto se corrige com um termo complementar."}, {"texto": "Pago a diferença logo, com um termo complementar", "faria": true, "porque": "Pagar rápido diminui o risco de multa e processo."}, {"texto": "Peço para ele procurar a Justiça", "faria": false, "porque": "Se o erro é da empresa, a empresa corrige."}, {"texto": "Revejo a conferência para não repetir", "faria": true, "porque": "Uma checagem a mais evita o mesmo erro."}]$q$::jsonb,
       $q$O gestor quer esperar o ex-funcionário entrar na Justiça para pagar, dizendo que talvez ele nem entre. O que você faz agora?$q$,
       $q$Uma boa resposta: explica ao gestor que esperar aumenta a conta (multa, juros, honorários) e o risco para a empresa; recomenda pagar logo; leva ao contador ou ao jurídico para formalizar; registra a orientação; e não promete ao ex-funcionário nada que a empresa não decidiu.$q$
  from privado.desafio_situacoes s where s.funcao = 'dp'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'dp' and x.titulo = $q$Rescisão com erro$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'dp', coalesce(max(s.numero), 0) + 1, $q$Convenção nova$q$, $q$Mudou|o piso.$q$,
       $q$Saiu a convenção coletiva nova da categoria, com o piso salarial 6% maior, valendo desde 1º de maio. Já é setembro e a folha não foi ajustada. O que você faz?$q$,
       $q$Uma boa resposta: confere a convenção (o piso, a data-base, os reajustes para quem ganha acima do piso, outros benefícios); avisa o gestor e o contador; calcula a diferença de cada mês desde maio (os retroativos), com os reflexos (horas extras, férias, 13º, FGTS); ajusta a folha a partir do próximo pagamento; paga os retroativos como a convenção determina; e comunica os funcionários com clareza.$q$,
       'sugerida',
       $q$[{"texto": "Confiro tudo o que mudou na convenção", "faria": true, "porque": "Além do piso, podem mudar benefícios e regras."}, {"texto": "Ajusto só daqui para frente, sem retroativo", "faria": false, "porque": "A convenção vale desde a data-base. As diferenças são devidas."}, {"texto": "Calculo as diferenças desde maio, com os reflexos", "faria": true, "porque": "O retroativo inclui horas extras, férias, 13º e FGTS."}, {"texto": "Espero alguém reclamar para ajustar", "faria": false, "porque": "Cumprir a convenção não depende de reclamação."}, {"texto": "Comunico os funcionários com clareza", "faria": true, "porque": "Todos entendem o que muda e quando recebem."}]$q$::jsonb,
       $q$O dono diz que não tem caixa para pagar todos os retroativos de uma vez. O que você faz agora?$q$,
       $q$Uma boa resposta: leva a questão ao contador e, se for o caso, ao sindicato, porque a convenção às vezes prevê como pagar os retroativos (parcelas, datas); propõe ao dono um plano dentro da regra; registra por escrito; comunica os funcionários; e não deixa de ajustar o salário atual.$q$
  from privado.desafio_situacoes s where s.funcao = 'dp'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'dp' and x.titulo = $q$Convenção nova$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'vendas', coalesce(max(s.numero), 0) + 1, $q$Cliente indeciso$q$, $q$Não sei|qual levo.$q$,
       $q$Numa loja de celulares, um cliente está há 40 minutos indeciso entre dois modelos. Ele pede para você dizer qual é melhor. Você ganha mais comissão no mais caro. O que você faz?$q$,
       $q$Uma boa resposta: pergunta para que ele usa o celular (fotos, jogos, trabalho, bateria, armazenamento) e quanto quer gastar; compara os dois com honestidade, mostrando o que um faz e o outro não; recomenda o que atende melhor ao uso dele, mesmo que seja o mais barato; ajuda a decidir com 2 ou 3 critérios; e oferece testar os aparelhos; um cliente bem atendido volta e indica.$q$,
       'sugerida',
       $q$[{"texto": "Pergunto como ele usa o celular e quanto quer gastar", "faria": true, "porque": "Sem saber o uso, não dá para recomendar bem."}, {"texto": "Indico o mais caro, porque ganho mais", "faria": false, "porque": "Empurrar o que não serve vira troca, reclamação e cliente perdido."}, {"texto": "Comparo os dois com honestidade", "faria": true, "porque": "Ele confia em quem mostra os prós e os contras."}, {"texto": "Digo que tanto faz, para acabar logo", "faria": false, "porque": "Ele pediu ajuda. Responder assim perde a venda."}, {"texto": "Recomendo o que atende melhor ao uso dele", "faria": true, "porque": "A venda certa gera confiança e indicação."}]$q$::jsonb,
       $q$Ele escolhe o mais barato e pede para pensar até amanhã. A loja está vazia e você está longe da meta. O que você faz agora?$q$,
       $q$Uma boa resposta: respeita o tempo dele, sem pressão; resume por escrito ou numa mensagem a comparação e o preço; pergunta se pode mandar uma mensagem amanhã ou deixa o seu contato; reserva o aparelho, se a loja permitir; e agradece a visita.$q$
  from privado.desafio_situacoes s where s.funcao = 'vendas'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'vendas' and x.titulo = $q$Cliente indeciso$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'vendas', coalesce(max(s.numero), 0) + 1, $q$Pagamento parcelado$q$, $q$Em 10|vezes?$q$,
       $q$Uma cliente quer comprar um sofá de R$ 3.000 em 10 vezes sem juros, mas a loja só parcela em 6 vezes sem juros. Em 10 vezes, há juros. Ela diz que outra loja faz em 10 sem juros. O que você faz?$q$,
       $q$Uma boa resposta: explica com clareza as condições: 6 vezes sem juros (R$ 500) ou 10 vezes com juros, mostrando o valor de cada parcela e o total com juros; não esconde o juros; compara com honestidade; oferece o que a loja permite (desconto à vista, frete, montagem); se ela pedir uma condição especial, consulta o gerente; e respeita a decisão dela.$q$,
       'sugerida',
       $q$[{"texto": "Mostro as parcelas e o valor total em cada opção", "faria": true, "porque": "Com tudo claro, ela decide sem surpresa."}, {"texto": "Digo que em 10 vezes é sem juros e ponho o juros no preço", "faria": false, "porque": "Esconder o juros é enganar o cliente."}, {"texto": "Ofereço o desconto à vista ou o frete, se a loja tiver", "faria": true, "porque": "Outras vantagens podem compensar o parcelamento."}, {"texto": "Falo mal da outra loja", "faria": false, "porque": "Atacar o concorrente tira a sua credibilidade."}, {"texto": "Consulto o gerente se ela pedir uma condição especial", "faria": true, "porque": "Exceção é decisão de quem pode autorizar."}]$q$::jsonb,
       $q$O gerente autoriza 8 vezes sem juros, se ela comprar hoje. Ela diz que vai fechar, mas pede que você anote no pedido que pode devolver em 30 dias se não gostar. O que você faz agora?$q$,
       $q$Uma boa resposta: explica com clareza a política de troca e devolução da loja (para compra na loja física, a devolução por arrependimento não é obrigatória por lei; vale a regra da loja); não promete no pedido o que a loja não faz; consulta o gerente, se ela fizer questão; e registra no pedido só o que foi combinado de verdade.$q$
  from privado.desafio_situacoes s where s.funcao = 'vendas'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'vendas' and x.titulo = $q$Pagamento parcelado$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'vendas', coalesce(max(s.numero), 0) + 1, $q$Golpe do comprovante$q$, $q$Já paguei,|olha aqui.$q$,
       $q$Numa loja de roupas, um cliente compra R$ 450, mostra um comprovante de Pix na tela e diz que precisa sair correndo. O Pix ainda não apareceu na conta da loja. O que você faz?$q$,
       $q$Uma boa resposta: confere no extrato da loja se o dinheiro entrou antes de liberar a mercadoria; explica com educação que é o procedimento da loja; confere o valor, a data e a chave do comprovante; se não aparecer, oferece outra forma de pagamento ou guarda as peças; não acusa o cliente; e avisa o gerente.$q$,
       'sugerida',
       $q$[{"texto": "Confiro no extrato se o dinheiro entrou", "faria": true, "porque": "Comprovante na tela pode ser falso ou agendado."}, {"texto": "Libero porque ele está com pressa", "faria": false, "porque": "A pressa é uma tática comum de golpe."}, {"texto": "Confiro o valor, a data e a chave no comprovante", "faria": true, "porque": "Detalhes errados mostram o problema rápido."}, {"texto": "Acuso ele de golpista", "faria": false, "porque": "Pode ser só demora. Acusar sem prova é errado."}, {"texto": "Ofereço outra forma de pagamento ou guardo as peças", "faria": true, "porque": "Assim ele não perde a compra e a loja não perde o dinheiro."}]$q$::jsonb,
       $q$O cliente fica bravo, pega as sacolas e vai em direção à porta. O que você faz agora?$q$,
       $q$Uma boa resposta: não corre atrás nem tenta segurar o cliente à força; chama o gerente e a segurança, se houver; anota as informações (a hora, a descrição, o comprovante mostrado); confere as câmeras; e, se o pagamento não cair, a loja registra boletim de ocorrência. Segurança das pessoas vem antes da mercadoria.$q$
  from privado.desafio_situacoes s where s.funcao = 'vendas'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'vendas' and x.titulo = $q$Golpe do comprovante$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'vendas', coalesce(max(s.numero), 0) + 1, $q$Venda por WhatsApp$q$, $q$Me manda|por mensagem.$q$,
       $q$Uma cliente antiga manda mensagem no WhatsApp da loja pedindo fotos de vestidos, tamanhos e preço, e quer que você separe dois para ela buscar sábado. Você também tem clientes no balcão. O que você faz?$q$,
       $q$Uma boa resposta: não ignora os clientes do balcão; responde a cliente do WhatsApp avisando que já vai mandar as fotos; nos intervalos, manda as fotos com tamanho e preço claros; separa os vestidos com o nome dela e a data, seguindo a regra de reserva da loja; confirma por escrito até quando fica reservado e as formas de pagamento; e registra a reserva para a colega do sábado.$q$,
       'sugerida',
       $q$[{"texto": "Atendo quem está no balcão e aviso a cliente que já respondo", "faria": true, "porque": "Os dois se sentem atendidos."}, {"texto": "Paro tudo para responder o WhatsApp primeiro", "faria": false, "porque": "Quem está na loja também é cliente e chegou antes."}, {"texto": "Mando fotos com tamanho e preço claros", "faria": true, "porque": "Informação completa evita idas e vindas."}, {"texto": "Separo os vestidos com o nome dela e a data", "faria": true, "porque": "Reserva identificada não é vendida por engano."}, {"texto": "Separo sem combinar até quando fica reservado", "faria": false, "porque": "Sem prazo, a peça pode ficar parada e outra cliente perde."}]$q$::jsonb,
       $q$No sábado, a colega vendeu um dos vestidos reservados para outra cliente, por engano. A cliente do WhatsApp chega para buscar. O que você faz agora?$q$,
       $q$Uma boa resposta: pede desculpas com sinceridade e assume o erro da loja; mostra o vestido que sobrou e procura o mesmo modelo em outra loja da rede ou no fornecedor, com prazo; oferece opções parecidas e, se o gerente permitir, um desconto; não culpa a colega na frente da cliente; e depois combina com a equipe uma regra para as reservas (etiqueta e lugar separado).$q$
  from privado.desafio_situacoes s where s.funcao = 'vendas'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'vendas' and x.titulo = $q$Venda por WhatsApp$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'vendas', coalesce(max(s.numero), 0) + 1, $q$Visita ao cliente$q$, $q$Ele|não quer|me receber.$q$,
       $q$Você é vendedor externo de produtos de limpeza para empresas. Um cliente que comprava todo mês parou de comprar há dois meses e não responde suas mensagens. O que você faz?$q$,
       $q$Uma boa resposta: procura entender o motivo antes de insistir (o histórico de pedidos, uma reclamação, um concorrente, uma troca de comprador); tenta outro canal com respeito (uma ligação curta, uma visita marcada, outro contato da empresa); quando conseguir falar, pergunta o que mudou e escuta; oferece uma solução para o problema real (o prazo de entrega, o preço, a qualidade); não fala mal do concorrente; e registra o que aprendeu.$q$,
       'sugerida',
       $q$[{"texto": "Vejo o histórico para entender o que mudou", "faria": true, "porque": "Pode ter havido um problema de entrega ou de qualidade."}, {"texto": "Mando mensagem todo dia até ele responder", "faria": false, "porque": "Insistência demais afasta o cliente."}, {"texto": "Peço uma conversa curta para entender o motivo", "faria": true, "porque": "Escutar é o caminho para recuperar o cliente."}, {"texto": "Ofereço um desconto grande antes de saber o motivo", "faria": false, "porque": "Sem saber o motivo, o desconto pode não resolver."}, {"texto": "Registro o que aprendi para a empresa", "faria": true, "porque": "Se for um problema de entrega, outros clientes podem estar sofrendo."}]$q$::jsonb,
       $q$O cliente conta que trocou porque o concorrente dá 60 dias para pagar e você dá 30. O que você faz agora?$q$,
       $q$Uma boa resposta: agradece a sinceridade; leva a proposta à empresa (gerente ou financeiro), que decide se pode oferecer um prazo maior, talvez com um pedido mínimo; mostra o que a sua empresa tem de diferente (a entrega, a qualidade, o atendimento); faz uma proposta concreta e por escrito; e, se não der, deixa a porta aberta e mantém contato de vez em quando.$q$
  from privado.desafio_situacoes s where s.funcao = 'vendas'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'vendas' and x.titulo = $q$Visita ao cliente$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'vendas', coalesce(max(s.numero), 0) + 1, $q$Produto sem estoque$q$, $q$Acabou|o meu número.$q$,
       $q$Numa loja de calçados, um cliente adora um tênis, mas o tamanho 42 acabou. O sistema mostra que tem um 42 em outra loja da rede, do outro lado da cidade. O que você faz?$q$,
       $q$Uma boa resposta: confere no sistema e liga para a outra loja para confirmar e reservar; oferece as opções: buscar lá, transferir para esta loja (com o prazo real) ou vender e mandar entregar, se a rede fizer; mostra modelos parecidos no tamanho dele, sem empurrar; anota o contato e combina como avisar quando chegar; e confirma tudo por escrito.$q$,
       'sugerida',
       $q$[{"texto": "Ligo para a outra loja para confirmar e reservar", "faria": true, "porque": "O sistema às vezes erra. Confirmar evita a viagem em vão."}, {"texto": "Digo que acabou e pronto", "faria": false, "porque": "Há outras saídas. Desistir perde a venda."}, {"texto": "Ofereço transferir o tênis para esta loja, com o prazo real", "faria": true, "porque": "Ele escolhe o jeito mais fácil para ele."}, {"texto": "Vendo um 41, dizendo que lasseia com o uso", "faria": false, "porque": "Tênis apertado machuca e volta para troca."}, {"texto": "Combino como avisar quando o tênis chegar", "faria": true, "porque": "Ele não precisa ficar ligando para saber."}]$q$::jsonb,
       $q$Na hora de transferir, a outra loja diz que vendeu o último 42 há 10 minutos. O cliente já pagou, esperando a transferência. O que você faz agora?$q$,
       $q$Uma boa resposta: avisa o cliente logo, com sinceridade; pede desculpas; oferece as opções: devolver o dinheiro na hora, trocar por outro modelo ou encomendar do fornecedor (com prazo), deixando a escolha com ele; chama o gerente para autorizar uma compensação, se for o caso; e registra o caso.$q$
  from privado.desafio_situacoes s where s.funcao = 'vendas'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'vendas' and x.titulo = $q$Produto sem estoque$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'vendas', coalesce(max(s.numero), 0) + 1, $q$Cliente quer nota menor$q$, $q$Põe um|valor menor|na nota?$q$,
       $q$Um cliente compra R$ 8.000 em móveis para a empresa dele e pede para você emitir a nota fiscal com um valor menor, "para pagar menos imposto", e o resto pagar por fora. O que você faz?$q$,
       $q$Uma boa resposta: recusa com educação, porque emitir nota com valor diferente do real é sonegação fiscal, crime (Lei 8.137/1990) que pode atingir a loja e quem emite; explica que a nota precisa sair com o valor real; oferece o que pode fazer legalmente (um desconto autorizado, parcelamento, frete); avisa o gerente; e mantém o atendimento cordial.$q$,
       'sugerida',
       $q$[{"texto": "Recuso com educação e explico que a nota sai com o valor real", "faria": true, "porque": "Nota com valor falso é sonegação, crime previsto na Lei 8.137/1990."}, {"texto": "Faço, porque ele é um cliente grande", "faria": false, "porque": "O risco é da loja e de quem emite a nota."}, {"texto": "Ofereço um desconto autorizado ou outra condição", "faria": true, "porque": "Dá para ajudar o cliente dentro da lei."}, {"texto": "Aviso o gerente sobre o pedido", "faria": true, "porque": "O gerente precisa saber para a loja se proteger."}, {"texto": "Combino que metade vai sem nota", "faria": false, "porque": "Vender sem nota também é sonegação."}]$q$::jsonb,
       $q$O cliente diz que, se não for assim, compra na loja concorrente, que faz. O que você faz agora?$q$,
       $q$Uma boa resposta: mantém a recusa com educação; repete o que pode oferecer legalmente; não fala do concorrente; deixa a decisão com o cliente e agradece a visita; e registra o caso para o gerente.$q$
  from privado.desafio_situacoes s where s.funcao = 'vendas'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'vendas' and x.titulo = $q$Cliente quer nota menor$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'vendas', coalesce(max(s.numero), 0) + 1, $q$Demonstração que falhou$q$, $q$Não|funcionou!$q$,
       $q$Você está demonstrando uma máquina de café para um casal na loja, e a máquina não liga. Eles estavam quase decidindo pela compra. O que você faz?$q$,
       $q$Uma boa resposta: mantém a calma e não inventa desculpa; confere o básico (tomada, botão, água, cápsula); se não resolver, pega outra máquina da caixa para demonstrar ou mostra um vídeo oficial do funcionamento; explica com honestidade que o produto à venda é novo, com garantia, e que a peça de demonstração pode estar com defeito; separa a máquina com defeito para a assistência; e deixa o casal decidir sem pressão.$q$,
       'sugerida',
       $q$[{"texto": "Confiro tomada, botão, água e cápsula", "faria": true, "porque": "Muitas vezes é algo simples."}, {"texto": "Digo que é assim mesmo, que depois ela pega", "faria": false, "porque": "Inventar desculpa tira a confiança do cliente."}, {"texto": "Pego outra máquina para demonstrar", "faria": true, "porque": "Mostrar o produto funcionando resolve a dúvida."}, {"texto": "Separo a máquina com defeito para a assistência", "faria": true, "porque": "Assim ela não é vendida nem usada de novo por engano."}, {"texto": "Insisto para eles comprarem logo, antes que desistam", "faria": false, "porque": "Pressão depois de um problema afasta o cliente."}]$q$::jsonb,
       $q$O casal compra a máquina, mas pede para abrir a caixa e testar antes de levar. O que você faz agora?$q$,
       $q$Uma boa resposta: aceita, se a regra da loja permite, e testa junto com eles; se a loja não permite abrir, explica a garantia e a política de troca em caso de defeito e chama o gerente, que pode autorizar o teste; e confere que a nota e a garantia vão junto.$q$
  from privado.desafio_situacoes s where s.funcao = 'vendas'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'vendas' and x.titulo = $q$Demonstração que falhou$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'vendas', coalesce(max(s.numero), 0) + 1, $q$Meta da equipe$q$, $q$A equipe|não bateu.$q$,
       $q$Você é o melhor vendedor da loja e bateu sua meta. A equipe não bateu a meta coletiva, e um colega novo está com dificuldade, perdendo vendas por insegurança. O gerente pede ajuda. O que você faz?$q$,
       $q$Uma boa resposta: aceita ajudar; observa o colega atendendo e dá dicas práticas e gentis, em particular; mostra como você aborda o cliente, apresenta o produto e fecha a venda; deixa o colega tentar e dá um retorno depois; não rouba os clientes dele; divide o que funciona com a equipe; e celebra os avanços.$q$,
       'sugerida',
       $q$[{"texto": "Observo o colega atendendo e dou dicas em particular", "faria": true, "porque": "Dicas em particular ajudam sem constranger."}, {"texto": "Pego os clientes dele para bater a meta da equipe", "faria": false, "porque": "Ele não aprende, e a meta dele continua baixa."}, {"texto": "Mostro como eu abordo e fecho uma venda", "faria": true, "porque": "Ver como se faz ajuda quem está começando."}, {"texto": "Deixo ele tentar e dou um retorno depois", "faria": true, "porque": "Praticar com apoio é como se ganha confiança."}, {"texto": "Digo que vender é dom e que ele não tem", "faria": false, "porque": "Vender se aprende. Desanimar o colega prejudica a equipe toda."}]$q$::jsonb,
       $q$O colega melhora, mas outro vendedor diz que você só está ajudando para aparecer para o gerente. O que você faz agora?$q$,
       $q$Uma boa resposta: não entra na provocação; explica com calma que o objetivo é a meta da equipe, que beneficia todos; oferece ajuda também a esse colega, se ele quiser; e, se o clima ficar ruim, conversa com o gerente sobre como a equipe pode se ajudar.$q$
  from privado.desafio_situacoes s where s.funcao = 'vendas'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'vendas' and x.titulo = $q$Meta da equipe$q$);

select privado.migracao_aplicada('20280110120000_desafio_lote_2a');
