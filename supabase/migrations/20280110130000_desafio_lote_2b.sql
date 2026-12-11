-- Desafio Publike: o lote 2 do banco de situações, parte B: saúde, tecnologia, logística, produção, finanças e administrativo (9 cada) (11/12/2026; Marcelo: "pode criar umas 150 ou mais situacoes, seja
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
select 'saude', coalesce(max(s.numero), 0) + 1, $q$Paciente quer ir embora$q$, $q$Vou embora|daqui!$q$,
       $q$No hospital, um paciente internado com pneumonia, recebendo antibiótico na veia, tira o acesso do braço e diz que vai embora, porque está cansado de esperar. O que você faz?$q$,
       $q$Uma boa resposta: mantém a calma e escuta o motivo; cuida do acesso retirado (comprime o local, verifica sangramento); explica com respeito os riscos de interromper o tratamento; chama a enfermeira responsável e o médico, que conversam com ele; respeita que o paciente lúcido pode decidir sair, e nesse caso o hospital segue o procedimento de alta a pedido, com o termo assinado e as orientações; registra tudo no prontuário; e não segura o paciente à força.$q$,
       'sugerida',
       $q$[{"texto": "Comprimo o local do acesso e vejo se sangra", "faria": true, "porque": "Primeiro, cuidar do que pode machucar agora."}, {"texto": "Escuto o motivo e explico os riscos de parar o tratamento", "faria": true, "porque": "Muitas vezes o paciente fica quando entende e é ouvido."}, {"texto": "Tranco a porta para ele não sair", "faria": false, "porque": "Segurar paciente lúcido à força não é permitido."}, {"texto": "Chamo a enfermeira responsável e o médico", "faria": true, "porque": "A conversa sobre a alta e os riscos é com a equipe."}, {"texto": "Deixo ele sair sem avisar ninguém", "faria": false, "porque": "A saída precisa de registro e orientação da equipe."}]$q$::jsonb,
       $q$O médico conversa, e o paciente decide mesmo sair. Ele mora sozinho e tem 78 anos. O que você faz agora?$q$,
       $q$Uma boa resposta: segue o procedimento de alta a pedido, com o termo assinado e as orientações por escrito (os remédios, os sinais de alerta, quando voltar); pergunta se há um familiar ou alguém para acompanhá-lo e oferece ligar; avisa o serviço social, se o hospital tiver; confere se ele tem como ir para casa com segurança; e registra tudo no prontuário.$q$
  from privado.desafio_situacoes s where s.funcao = 'saude'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'saude' and x.titulo = $q$Paciente quer ir embora$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'saude', coalesce(max(s.numero), 0) + 1, $q$Medicação vencida$q$, $q$Esse soro|venceu.$q$,
       $q$Na UBS, ao preparar uma medicação, você percebe que o frasco de soro que pegou da prateleira está vencido há 15 dias. Há outros frascos iguais na mesma prateleira. O que você faz?$q$,
       $q$Uma boa resposta: não usa o frasco vencido; confere a validade de todos os frascos da prateleira e separa os vencidos, identificados, para o descarte correto conforme a rotina da unidade; usa um frasco dentro da validade; avisa a enfermeira responsável e quem cuida do estoque (a farmácia); verifica se algum paciente pode ter recebido medicação vencida antes e, se sim, avisa a equipe; e sugere organizar o estoque por validade (o que vence primeiro sai primeiro).$q$,
       'sugerida',
       $q$[{"texto": "Uso, porque 15 dias não faz diferença", "faria": false, "porque": "Medicação vencida não pode ser usada. A segurança e a eficácia não estão garantidas."}, {"texto": "Confiro a validade de todos os frascos da prateleira", "faria": true, "porque": "Se um venceu, outros podem ter vencido também."}, {"texto": "Separo os vencidos para o descarte correto", "faria": true, "porque": "Separados e identificados, ninguém usa por engano."}, {"texto": "Aviso a enfermeira e a farmácia", "faria": true, "porque": "Quem cuida do estoque precisa corrigir o controle."}, {"texto": "Jogo no lixo comum", "faria": false, "porque": "Medicamento vai para o descarte certo, conforme a rotina da unidade."}]$q$::jsonb,
       $q$Você descobre que um paciente recebeu, no turno anterior, um soro do mesmo lote vencido. Ele já foi para casa. O que você faz agora?$q$,
       $q$Uma boa resposta: avisa a enfermeira responsável e o médico na hora; a equipe avalia o risco e decide entrar em contato com o paciente para orientar e acompanhar; registra no prontuário; faz a notificação do incidente pelo canal de segurança do paciente da unidade; não esconde nem procura culpado; e propõe a conferência da validade no preparo.$q$
  from privado.desafio_situacoes s where s.funcao = 'saude'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'saude' and x.titulo = $q$Medicação vencida$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'saude', coalesce(max(s.numero), 0) + 1, $q$Acompanhante bravo$q$, $q$Ninguém|atende|a minha mãe!$q$,
       $q$No pronto-socorro, o filho de uma paciente idosa grita na recepção que a mãe está há 4 horas esperando e que ninguém faz nada. Ela foi classificada como pouco urgente. O que você faz?$q$,
       $q$Uma boa resposta: mantém a calma e escuta; acolhe a preocupação, sem discutir; explica com respeito como funciona a classificação de risco (os casos mais graves primeiro); pergunta como a mãe está agora e se piorou; se houver sinais novos (dor forte, falta de ar, confusão, desmaio), chama a enfermagem para reavaliar; informa, se possível, a previsão; oferece água e um lugar para ela sentar; e chama a coordenação ou a segurança só se ele ficar agressivo.$q$,
       'sugerida',
       $q$[{"texto": "Acolho a preocupação e escuto sem discutir", "faria": true, "porque": "Quem está nervoso precisa primeiro ser ouvido."}, {"texto": "Explico como funciona a classificação de risco", "faria": true, "porque": "Entender o critério ajuda a aceitar a espera."}, {"texto": "Pergunto se ela piorou e, se sim, chamo a enfermagem", "faria": true, "porque": "Quem piora precisa ser reavaliado."}, {"texto": "Digo que, se ele continuar gritando, vai ser o último", "faria": false, "porque": "Ameaçar é errado e a prioridade é pela gravidade."}, {"texto": "Chamo a segurança logo no primeiro grito", "faria": false, "porque": "A segurança é para agressão. Antes, tente acalmar."}]$q$::jsonb,
       $q$Ele diz que vai filmar a recepção e postar nas redes. O que você faz agora?$q$,
       $q$Uma boa resposta: mantém a calma e a educação; não discute nem tenta tomar o celular; pede com respeito que ele não filme outros pacientes, por causa da privacidade deles; chama a coordenação, que pode conversar com ele em particular; e segue atendendo os outros pacientes.$q$
  from privado.desafio_situacoes s where s.funcao = 'saude'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'saude' and x.titulo = $q$Acompanhante bravo$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'saude', coalesce(max(s.numero), 0) + 1, $q$Queda na enfermaria$q$, $q$Ela caiu|do leito.$q$,
       $q$Você ouve um barulho e encontra uma paciente de 82 anos no chão, ao lado do leito, consciente, dizendo que queria ir ao banheiro sozinha. A grade da cama estava abaixada. O que você faz?$q$,
       $q$Uma boa resposta: não levanta a paciente na pressa; pede ajuda; avalia se ela está consciente, se bateu a cabeça, se tem dor, sangramento ou deformidade; chama a enfermeira e o médico para avaliar antes de mover; levanta com técnica e ajuda da equipe; observa nas horas seguintes; registra no prontuário e notifica o incidente (queda é evento de segurança do paciente); e revisa a prevenção: grade elevada, campainha ao alcance, ajuda para ir ao banheiro.$q$,
       'sugerida',
       $q$[{"texto": "Peço ajuda e não levanto ela sozinho na pressa", "faria": true, "porque": "Mover sem avaliar pode piorar uma fratura."}, {"texto": "Avalio se bateu a cabeça, se tem dor ou sangramento", "faria": true, "porque": "A avaliação mostra o que fazer e o que observar."}, {"texto": "Levanto rápido e coloco na cama antes que alguém veja", "faria": false, "porque": "Esconder a queda é grave. E mover sem avaliar é risco."}, {"texto": "Chamo a enfermeira e o médico para avaliar", "faria": true, "porque": "Queda de idoso precisa de avaliação médica."}, {"texto": "Registro e notifico a queda", "faria": true, "porque": "A notificação ajuda a prevenir novas quedas."}]$q$::jsonb,
       $q$A filha da paciente chega e diz que vai processar o hospital, porque a grade estava abaixada. O que você faz agora?$q$,
       $q$Uma boa resposta: mantém a calma; não esconde nem discute os fatos; conta com transparência que a paciente caiu e está sendo avaliada; não faz acusações nem admite culpa de ninguém por conta própria; chama a enfermeira responsável ou a coordenação, que conversa com a família; e registra a conversa.$q$
  from privado.desafio_situacoes s where s.funcao = 'saude'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'saude' and x.titulo = $q$Queda na enfermaria$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'saude', coalesce(max(s.numero), 0) + 1, $q$Agulhada$q$, $q$Me|furei.$q$,
       $q$Ao descartar uma seringa usada em um paciente, você fura o dedo com a agulha. O sangue do paciente estava na agulha. O que você faz?$q$,
       $q$Uma boa resposta: lava o local na hora com água e sabão, sem espremer nem fazer cortes; avisa a chefia imediatamente; procura o atendimento de acidente com material biológico o quanto antes (as medidas de proteção, se indicadas, funcionam melhor nas primeiras horas); informa o paciente-fonte, para a equipe pedir os exames dele com consentimento; a empresa emite a CAT (acidente de trabalho); faz o acompanhamento indicado; e revisa o descarte (no coletor, sem reencapar, como pede a NR 32).$q$,
       'sugerida',
       $q$[{"texto": "Lavo o local com água e sabão, sem espremer", "faria": true, "porque": "É o primeiro cuidado recomendado."}, {"texto": "Espremo o dedo para sair o sangue", "faria": false, "porque": "Espremer pode machucar mais o tecido. Só lavar."}, {"texto": "Aviso a chefia e procuro atendimento logo", "faria": true, "porque": "As medidas de proteção funcionam melhor nas primeiras horas."}, {"texto": "Não conto para ninguém, porque foi só um furinho", "faria": false, "porque": "Qualquer agulhada com sangue precisa de avaliação e registro."}, {"texto": "Lembro que a empresa precisa emitir a CAT", "faria": true, "porque": "É acidente de trabalho e precisa ser registrado."}]$q$::jsonb,
       $q$O paciente-fonte não quer fazer os exames. O que você faz agora?$q$,
       $q$Uma boa resposta: não pressiona o paciente nem faz o exame sem o consentimento dele; leva à chefia e ao serviço que acompanha o acidente; nesse caso, o atendimento considera o paciente-fonte como desconhecido e decide as medidas de proteção e o acompanhamento só com os seus exames; e segue o acompanhamento até o fim.$q$
  from privado.desafio_situacoes s where s.funcao = 'saude'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'saude' and x.titulo = $q$Agulhada$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'saude', coalesce(max(s.numero), 0) + 1, $q$Prescrição ilegível$q$, $q$Que remédio|é esse?$q$,
       $q$Você é técnico de enfermagem e não consegue ler a dose de uma medicação na prescrição feita à mão. O médico já saiu do plantão. O paciente precisa da dose agora. O que você faz?$q$,
       $q$Uma boa resposta: não adivinha a dose; pede ajuda à enfermeira responsável para ler; se continuar a dúvida, liga para o médico que prescreveu ou chama o médico de plantão para confirmar e reescrever a prescrição; não administra nada sem certeza (medicamento certo, dose certa, via certa, paciente certo, hora certa); registra a demora e o motivo; e sugere a prescrição digitada ou legível.$q$,
       'sugerida',
       $q$[{"texto": "Dou a dose que parece mais provável", "faria": false, "porque": "Adivinhar a dose pode causar um erro grave."}, {"texto": "Peço ajuda à enfermeira responsável para ler", "faria": true, "porque": "Duas pessoas conferindo é mais seguro."}, {"texto": "Chamo o médico de plantão para confirmar e reescrever", "faria": true, "porque": "Quem prescreve precisa confirmar a dose."}, {"texto": "Pergunto ao paciente qual é a dose de costume", "faria": false, "porque": "O paciente pode não saber, e a dose pode ter mudado."}, {"texto": "Registro a demora e o motivo", "faria": true, "porque": "O registro mostra que a demora foi para segurança."}]$q$::jsonb,
       $q$O médico de plantão está numa emergência e diz para você dar "o que estiver escrito". O que você faz agora?$q$,
       $q$Uma boa resposta: explica com respeito que não está legível e que não pode administrar sem certeza; pede que ele confirme por telefone, rapidamente, a dose e registre a ordem; ou espera ele terminar a emergência, se o medicamento puder aguardar, avisando a enfermeira; registra tudo no prontuário; e não administra no escuro.$q$
  from privado.desafio_situacoes s where s.funcao = 'saude'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'saude' and x.titulo = $q$Prescrição ilegível$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'saude', coalesce(max(s.numero), 0) + 1, $q$Família quer saber o diagnóstico$q$, $q$O que|ele tem?$q$,
       $q$Na enfermaria, um homem diz que é primo de um paciente internado e pede para você contar o diagnóstico e os exames, porque a família está preocupada. O paciente está consciente. O que você faz?$q$,
       $q$Uma boa resposta: não passa informações sobre o diagnóstico ou os exames, porque são dados sigilosos do paciente (sigilo profissional e dado de saúde, protegido pela LGPD); pergunta ao paciente, se ele estiver em condições, se autoriza falar com o primo; mesmo com a autorização, quem dá diagnóstico é o médico; orienta o primo a falar com o paciente ou com o médico no horário do boletim; e trata o primo com educação.$q$,
       'sugerida',
       $q$[{"texto": "Conto, porque é da família", "faria": false, "porque": "Diagnóstico é sigiloso. Ser parente não dá direito automático."}, {"texto": "Pergunto ao paciente se ele autoriza falar com o primo", "faria": true, "porque": "O paciente consciente decide quem sabe da saúde dele."}, {"texto": "Oriento falar com o médico no horário do boletim", "faria": true, "porque": "Quem informa diagnóstico é o médico."}, {"texto": "Mostro o prontuário para ele ver por conta própria", "faria": false, "porque": "O prontuário é sigiloso."}, {"texto": "Trato o primo com educação e paciência", "faria": true, "porque": "A família está preocupada. A recusa precisa ser gentil."}]$q$::jsonb,
       $q$O primo insiste, diz que é advogado e que tem direito de saber. O que você faz agora?$q$,
       $q$Uma boa resposta: mantém a educação e a firmeza; explica que a informação de saúde só é dada com a autorização do paciente ou pelos caminhos previstos; chama a enfermeira responsável ou a coordenação; orienta que ele fale com o próprio paciente; e registra a situação.$q$
  from privado.desafio_situacoes s where s.funcao = 'saude'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'saude' and x.titulo = $q$Família quer saber o diagnóstico$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'saude', coalesce(max(s.numero), 0) + 1, $q$Vacina na farmácia$q$, $q$Essa vacina|pode?$q$,
       $q$Na farmácia, uma mãe pede para aplicar a vacina da gripe no filho de 4 anos. Ele está com febre de 38,5 °C desde ontem. O farmacêutico está ocupado com outro cliente. O que você faz?$q$,
       $q$Uma boa resposta: não aplica a vacina por conta própria; avisa o farmacêutico, que é quem avalia e aplica; explica à mãe com calma que, com febre, a vacina costuma ser adiada até a criança melhorar; orienta procurar avaliação médica para a febre, se persistir ou houver sinais de alerta (moleza, falta de ar, manchas na pele, convulsão); e oferece agendar a vacina para depois.$q$,
       'sugerida',
       $q$[{"texto": "Aplico, porque é só uma vacina de gripe", "faria": false, "porque": "Quem aplica e avalia é o profissional habilitado, e a febre muda a conduta."}, {"texto": "Aviso o farmacêutico para avaliar", "faria": true, "porque": "O farmacêutico decide se e quando aplicar."}, {"texto": "Explico que com febre a vacina costuma ser adiada", "faria": true, "porque": "A mãe entende o motivo e não sai frustrada."}, {"texto": "Indico um antitérmico com a dose que eu acho certa", "faria": false, "porque": "Dose para criança depende do peso e é orientação do profissional."}, {"texto": "Oriento procurar avaliação médica para a febre", "faria": true, "porque": "A febre precisa ser avaliada, principalmente se persistir."}]$q$::jsonb,
       $q$A mãe diz que a criança tem febre há 4 dias e está muito mole, quase não acorda. O que você faz agora?$q$,
       $q$Uma boa resposta: entende que são sinais de alerta e que a criança precisa de atendimento médico agora; orienta a mãe a ir imediatamente ao pronto-atendimento ou chama o SAMU (192), se a criança não responder bem; chama o farmacêutico; não dá remédio nem orientação de dose por conta própria; e ajuda no que for preciso para a saída rápida.$q$
  from privado.desafio_situacoes s where s.funcao = 'saude'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'saude' and x.titulo = $q$Vacina na farmácia$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'saude', coalesce(max(s.numero), 0) + 1, $q$Erro na etiqueta do exame$q$, $q$A etiqueta|está errada.$q$,
       $q$No laboratório, você percebe que colou a etiqueta de um paciente no tubo de sangue de outro. Os dois já foram embora. O que você faz?$q$,
       $q$Uma boa resposta: não troca a etiqueta por conta própria, porque não dá para ter certeza de qual sangue é de quem; avisa o responsável na hora; separa os tubos e suspende a análise; o laboratório entra em contato com os dois pacientes para uma nova coleta, explicando com sinceridade; registra o incidente; e reforça a conferência: dois identificadores e etiquetar na frente do paciente.$q$,
       'sugerida',
       $q$[{"texto": "Troco as etiquetas, porque eu lembro qual é de quem", "faria": false, "porque": "Sem certeza absoluta, o resultado pode sair trocado. É grave."}, {"texto": "Aviso o responsável e suspendo a análise", "faria": true, "porque": "É melhor uma nova coleta que um resultado errado."}, {"texto": "Peço nova coleta dos dois pacientes", "faria": true, "porque": "Só a nova coleta garante o resultado certo."}, {"texto": "Libero os exames e corrijo se alguém reclamar", "faria": false, "porque": "Um resultado trocado pode levar a um tratamento errado."}, {"texto": "Passo a etiquetar na frente do paciente, com dois identificadores", "faria": true, "porque": "A conferência na hora evita a troca."}]$q$::jsonb,
       $q$Um dos pacientes é diabético e precisa do resultado hoje para ajustar a insulina. Ele não pode voltar hoje. O que você faz agora?$q$,
       $q$Uma boa resposta: avisa o responsável; o laboratório procura uma solução: coleta domiciliar, se houver, ou combina com o médico dele uma conduta segura até a nova coleta; explica ao paciente com transparência e pede desculpas; e registra o incidente.$q$
  from privado.desafio_situacoes s where s.funcao = 'saude'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'saude' and x.titulo = $q$Erro na etiqueta do exame$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'tecnologia', coalesce(max(s.numero), 0) + 1, $q$Computador com vírus$q$, $q$Apareceu|uma tela|vermelha.$q$,
       $q$Uma funcionária do financeiro liga para o suporte: apareceu uma tela dizendo que os arquivos foram criptografados e pedindo pagamento em criptomoeda. Os arquivos da rede estão com nomes estranhos. O que você faz?$q$,
       $q$Uma boa resposta: entende que pode ser um ataque de ransomware e age rápido; pede que ela desconecte o computador da rede na hora (o cabo e o Wi-Fi), sem desligar e sem pagar nada; avisa o líder de TI e a segurança; verifica se outros computadores e pastas de rede estão afetados e isola o que for preciso; não apaga nada (as evidências ajudam a investigar); confere os backups; segue o plano de resposta a incidentes da empresa; e registra tudo.$q$,
       'sugerida',
       $q$[{"texto": "Peço para desconectar o computador da rede agora", "faria": true, "porque": "Isolar o computador impede que o ataque se espalhe."}, {"texto": "Mando pagar, para recuperar os arquivos rápido", "faria": false, "porque": "Pagar não garante nada e financia o crime. Quem decide é a direção, com especialistas."}, {"texto": "Aviso o líder de TI e a segurança na hora", "faria": true, "porque": "Ataque é incidente grave. Precisa de resposta coordenada."}, {"texto": "Formato o computador para resolver logo", "faria": false, "porque": "Formatar apaga as evidências e não resolve a rede."}, {"texto": "Confiro se os backups estão intactos", "faria": true, "porque": "O backup é o caminho para recuperar sem pagar."}]$q$::jsonb,
       $q$Você descobre que o backup também foi afetado, porque ficava ligado na mesma rede. O que você faz agora?$q$,
       $q$Uma boa resposta: comunica a situação ao líder e à direção com clareza; procura cópias fora da rede (backup em nuvem com versões, cópias antigas, sistemas na nuvem); envolve especialistas em resposta a incidentes; a empresa avalia se houve vazamento de dados pessoais e, se houver risco relevante, comunica a ANPD e os titulares (LGPD, art. 48); e depois propõe um backup isolado da rede e testado.$q$
  from privado.desafio_situacoes s where s.funcao = 'tecnologia'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'tecnologia' and x.titulo = $q$Computador com vírus$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'tecnologia', coalesce(max(s.numero), 0) + 1, $q$Senha no post-it$q$, $q$A senha|está na tela.$q$,
       $q$Visitando o setor de vendas, você vê várias senhas de sistemas escritas em post-its colados nos monitores. Os vendedores dizem que são muitas senhas e não dá para decorar. O que você faz?$q$,
       $q$Uma boa resposta: não humilha ninguém; explica o risco (qualquer visitante ou colega pode usar a senha, e o uso fica no nome do dono); propõe uma solução prática: um gerenciador de senhas aprovado pela empresa, o login único (SSO) onde der, senhas fortes e fáceis de lembrar (frases); pede que troquem as senhas expostas; ajuda a configurar; e leva ao gestor de TI uma proposta para reduzir o número de senhas.$q$,
       'sugerida',
       $q$[{"texto": "Arranco os post-its e dou bronca na frente de todos", "faria": false, "porque": "Constranger não resolve o motivo: são senhas demais."}, {"texto": "Explico o risco de deixar a senha à vista", "faria": true, "porque": "Qualquer pessoa pode usar a senha em nome do colega."}, {"texto": "Proponho um gerenciador de senhas aprovado pela empresa", "faria": true, "porque": "Resolve o problema real de lembrar tantas senhas."}, {"texto": "Peço que troquem as senhas que ficaram expostas", "faria": true, "porque": "Senha exposta deve ser trocada."}, {"texto": "Digo para usarem a mesma senha em tudo", "faria": false, "porque": "Uma senha vazada abriria todos os sistemas."}]$q$::jsonb,
       $q$O gerente de vendas diz que a equipe não tem tempo para isso e que o problema é da TI. O que você faz agora?$q$,
       $q$Uma boa resposta: mostra ao gerente, com exemplos, o risco para a área dele (acesso a dados de clientes, golpes, prejuízo); propõe uma solução que tome pouco tempo (configurar o gerenciador junto com a equipe em 15 minutos, o login único); leva ao gestor de TI e, se for o caso, à direção, como risco de segurança; e registra a recomendação.$q$
  from privado.desafio_situacoes s where s.funcao = 'tecnologia'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'tecnologia' and x.titulo = $q$Senha no post-it$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'tecnologia', coalesce(max(s.numero), 0) + 1, $q$O sistema está lento$q$, $q$Tudo|travando.$q$,
       $q$Na segunda de manhã, chegam 30 chamados dizendo que o sistema de vendas está muito lento. O seu líder está de férias. O que você faz?$q$,
       $q$Uma boa resposta: trata como incidente único, agrupando os chamados; confirma o problema e o alcance (todos os usuários, só uma loja, só uma tela); verifica as causas mais comuns (o servidor, o banco de dados, a internet, uma atualização recente, um processo pesado rodando); avisa quem está respondendo pelo líder e o fornecedor do sistema, se for o caso; comunica os usuários com um aviso único e horários de atualização; e registra o que encontrou e o que fez.$q$,
       'sugerida',
       $q$[{"texto": "Agrupo os chamados num incidente único", "faria": true, "porque": "Um problema, uma frente de trabalho, uma comunicação."}, {"texto": "Respondo cada chamado com \"reinicie o computador\"", "faria": false, "porque": "Se o problema é do sistema, reiniciar não resolve e frustra."}, {"texto": "Confiro o servidor, o banco e as atualizações recentes", "faria": true, "porque": "As causas mais comuns são as primeiras a olhar."}, {"texto": "Aviso todos os usuários com uma mensagem única", "faria": true, "porque": "Um aviso evita mais 30 chamados iguais."}, {"texto": "Espero o líder voltar das férias", "faria": false, "porque": "As vendas não podem esperar. Quem responde por ele precisa saber."}]$q$::jsonb,
       $q$Você descobre que a lentidão começou depois que um colega rodou uma rotina pesada de relatórios às 8h, no horário de pico. O que você faz agora?$q$,
       $q$Uma boa resposta: combina com o colega (ou com quem responde) parar ou adiar a rotina, se for seguro; confirma que o sistema voltou ao normal; avisa os usuários; registra o incidente e a causa sem culpar ninguém; e propõe rodar as rotinas pesadas fora do horário de pico.$q$
  from privado.desafio_situacoes s where s.funcao = 'tecnologia'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'tecnologia' and x.titulo = $q$O sistema está lento$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'tecnologia', coalesce(max(s.numero), 0) + 1, $q$Pedido do diretor$q$, $q$Instala|para mim?$q$,
       $q$O diretor pede que você instale no notebook dele um programa baixado de um site que você não conhece, para converter vídeos. A política da empresa proíbe programas não autorizados. O que você faz?$q$,
       $q$Uma boa resposta: explica com respeito a política e o risco (programas de sites desconhecidos podem trazer vírus ou roubar dados, e o notebook de um diretor tem informações sensíveis); pergunta o que ele precisa fazer, para achar uma alternativa segura (um programa já aprovado, uma ferramenta online confiável aprovada pela TI, alguém da equipe fazer a conversão); se ele insistir, leva ao gestor de TI; e não instala sem autorização.$q$,
       'sugerida',
       $q$[{"texto": "Instalo, porque é o diretor", "faria": false, "porque": "A política vale para todos. O notebook dele é um alvo valioso."}, {"texto": "Explico o risco com respeito", "faria": true, "porque": "Ele decide melhor quando entende o motivo."}, {"texto": "Pergunto o que ele precisa, para achar uma saída segura", "faria": true, "porque": "Muitas vezes já existe um programa aprovado que faz isso."}, {"texto": "Instalo escondido de todo mundo", "faria": false, "porque": "Esconder um risco é pior. E quebra a política."}, {"texto": "Se ele insistir, levo ao gestor de TI", "faria": true, "porque": "Exceção à política é decisão de quem responde por ela."}]$q$::jsonb,
       $q$O diretor fica irritado e diz que a TI só atrapalha. O que você faz agora?$q$,
       $q$Uma boa resposta: mantém a calma e a educação; oferece resolver a conversão do vídeo agora, por um caminho seguro; registra o pedido; conta ao gestor de TI; e, se fizer sentido, sugere que a TI avalie um programa de conversão para aprovar para todos.$q$
  from privado.desafio_situacoes s where s.funcao = 'tecnologia'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'tecnologia' and x.titulo = $q$Pedido do diretor$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'tecnologia', coalesce(max(s.numero), 0) + 1, $q$Funcionário demitido$q$, $q$Bloqueia|o acesso.$q$,
       $q$Às 17h, o RH avisa que um funcionário do comercial foi demitido e que ele ainda está no prédio, juntando as coisas. Ele tem acesso ao sistema de clientes e ao e-mail. O que você faz?$q$,
       $q$Uma boa resposta: segue o procedimento de desligamento: desativa os acessos dele (o e-mail, os sistemas, a VPN, a rede, o aplicativo) no horário combinado com o RH; não apaga os dados (o e-mail e os arquivos ficam com o gestor, como a empresa define); recolhe ou bloqueia os equipamentos (notebook, celular corporativo); confere se ele não baixou dados recentemente, se houver suspeita; registra o que foi feito; e trata tudo com discrição e respeito.$q$,
       'sugerida',
       $q$[{"texto": "Desativo os acessos no horário combinado com o RH", "faria": true, "porque": "Acesso ativo depois da saída é risco para os dados."}, {"texto": "Espero ele sair do prédio para ver o que faço amanhã", "faria": false, "porque": "Até amanhã, ele pode acessar tudo de casa."}, {"texto": "Apago o e-mail e os arquivos dele", "faria": false, "porque": "Os dados são da empresa e podem ser necessários. Não se apaga."}, {"texto": "Recolho o notebook e bloqueio o celular corporativo", "faria": true, "porque": "Equipamentos da empresa voltam para a empresa."}, {"texto": "Registro o que foi feito", "faria": true, "porque": "O registro mostra que o procedimento foi seguido."}]$q$::jsonb,
       $q$No dia seguinte, você vê que ele exportou toda a lista de clientes às 16h50, antes do bloqueio. O que você faz agora?$q$,
       $q$Uma boa resposta: avisa o gestor de TI e o RH na hora, com as provas (o registro da exportação, o horário); não toma nenhuma ação contra o ex-funcionário por conta própria; a empresa, com o jurídico e o encarregado de dados, avalia o risco e as medidas (notificação, comunicação à ANPD, se houver risco aos clientes); preserva os registros; e propõe bloquear a exportação em massa para quem não precisa.$q$
  from privado.desafio_situacoes s where s.funcao = 'tecnologia'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'tecnologia' and x.titulo = $q$Funcionário demitido$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'tecnologia', coalesce(max(s.numero), 0) + 1, $q$Projeto atrasado$q$, $q$Não vai dar|tempo.$q$,
       $q$Você é desenvolvedor e faltam 3 dias para a entrega de um sistema ao cliente. Você percebe que, no ritmo atual, faltarão duas funcionalidades importantes. O gerente ainda não sabe. O que você faz?$q$,
       $q$Uma boa resposta: avisa o gerente agora, com os dados (o que está pronto, o que falta, quanto tempo leva); propõe opções: entregar o que está pronto e testado e o resto depois, reduzir o escopo de alguma função, pedir ajuda de outro desenvolvedor, ou renegociar o prazo; não promete o que não vai conseguir; não pula os testes para correr; e combina com o gerente como comunicar o cliente.$q$,
       'sugerida',
       $q$[{"texto": "Aviso o gerente agora, com o que falta", "faria": true, "porque": "Quanto antes ele souber, mais opções existem."}, {"texto": "Trabalho escondido até a madrugada e não falo nada", "faria": false, "porque": "Sem aviso, se não der certo, o problema estoura no dia da entrega."}, {"texto": "Proponho entregar o que está pronto e o resto depois", "faria": true, "porque": "Entregar com qualidade parte do sistema pode ser melhor que tudo com erro."}, {"texto": "Pulo os testes para ganhar tempo", "faria": false, "porque": "Sem testes, o cliente recebe erros. O atraso vira retrabalho."}, {"texto": "Peço ajuda de outro desenvolvedor, se houver", "faria": true, "porque": "Dividir o trabalho pode salvar o prazo."}]$q$::jsonb,
       $q$O gerente diz para entregar tudo no prazo, mesmo que com erros, e corrigir depois. O que você faz agora?$q$,
       $q$Uma boa resposta: explica com respeito o risco (o cliente usa com erros, perde dados, a confiança cai); propõe entregar as funcionalidades prontas e uma versão das outras como teste (beta) claramente avisada; sugere que o cliente seja informado com transparência; registra a decisão; e faz o melhor possível dentro do que foi decidido.$q$
  from privado.desafio_situacoes s where s.funcao = 'tecnologia'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'tecnologia' and x.titulo = $q$Projeto atrasado$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'tecnologia', coalesce(max(s.numero), 0) + 1, $q$Dado errado no relatório$q$, $q$O número|está errado.$q$,
       $q$Você é analista de dados e percebe que o relatório de vendas que mandou para a diretoria na semana passada tinha um erro: o total estava 20% maior. A diretoria já usou o número numa reunião com investidores. O que você faz?$q$,
       $q$Uma boa resposta: confirma o erro e acha a causa; avisa o gestor imediatamente, com o número certo e a explicação; manda a versão corrigida, deixando claro o que mudou e por quê; não esconde nem espera alguém perceber; propõe uma conferência para os próximos relatórios (uma segunda pessoa revisar, uma checagem automática do total); e registra o que aconteceu.$q$,
       'sugerida',
       $q$[{"texto": "Confirmo o erro e acho a causa", "faria": true, "porque": "Antes de avisar, saber o tamanho e a causa do erro."}, {"texto": "Aviso o gestor imediatamente, com o número certo", "faria": true, "porque": "A diretoria precisa corrigir a informação o quanto antes."}, {"texto": "Fico quieto, porque ninguém percebeu", "faria": false, "porque": "Um número errado pode levar a decisões erradas. Escondê-lo é grave."}, {"texto": "Mando a versão corrigida explicando o que mudou", "faria": true, "porque": "Transparência mantém a confiança."}, {"texto": "Culpo o sistema e não digo mais nada", "faria": false, "porque": "Explicar a causa ajuda a corrigir o processo."}]$q$::jsonb,
       $q$O gestor pede para você não falar do erro com mais ninguém e só mandar o número certo no próximo relatório, como se nada tivesse acontecido. O que você faz agora?$q$,
       $q$Uma boa resposta: explica com respeito que o número já foi usado com investidores e que corrigir de forma transparente protege a empresa; sugere que o gestor leve a correção à diretoria; registra o que foi encontrado e a orientação recebida; e, se a orientação for esconder um erro relevante, procura o canal adequado da empresa (o superior do gestor ou o compliance).$q$
  from privado.desafio_situacoes s where s.funcao = 'tecnologia'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'tecnologia' and x.titulo = $q$Dado errado no relatório$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'tecnologia', coalesce(max(s.numero), 0) + 1, $q$Wi-Fi para o cliente$q$, $q$Passa|a senha?$q$,
       $q$Na empresa, um visitante pede a senha do Wi-Fi. A empresa tem duas redes: a interna, dos funcionários, e a de visitantes. Um colega já passou a senha da rede interna para ele. O que você faz?$q$,
       $q$Uma boa resposta: passa ao visitante, com educação, o acesso da rede de visitantes; explica ao colega, em particular, por que a rede interna não deve ser compartilhada (ela dá acesso a sistemas e arquivos da empresa); avisa o responsável pela rede para trocar a senha interna, se for o caso; e sugere deixar a senha de visitantes visível na recepção, para facilitar.$q$,
       'sugerida',
       $q$[{"texto": "Passo ao visitante a rede de visitantes", "faria": true, "porque": "Ele tem internet sem acessar a rede da empresa."}, {"texto": "Deixo ele na rede interna, porque já está conectado", "faria": false, "porque": "A rede interna dá acesso a sistemas e arquivos."}, {"texto": "Explico ao colega, em particular, o porquê", "faria": true, "porque": "Orientar com respeito evita que se repita."}, {"texto": "Aviso o responsável para avaliar trocar a senha interna", "faria": true, "porque": "Senha exposta deve ser trocada."}, {"texto": "Brigo com o colega na frente do visitante", "faria": false, "porque": "Constrange os dois e não resolve nada."}]$q$::jsonb,
       $q$Trocar a senha interna vai obrigar 80 funcionários a reconectar, e o gestor acha que não vale a pena. O que você faz agora?$q$,
       $q$Uma boa resposta: apresenta o risco e as alternativas (trocar fora do horário de pico, com aviso, ou mudar para um login individual por funcionário, que evita o problema no futuro); deixa a decisão ao gestor, registrando a recomendação; e, se a senha não for trocada, monitora acessos estranhos na rede.$q$
  from privado.desafio_situacoes s where s.funcao = 'tecnologia'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'tecnologia' and x.titulo = $q$Wi-Fi para o cliente$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'tecnologia', coalesce(max(s.numero), 0) + 1, $q$Golpe do falso suporte$q$, $q$Aqui é|o banco.$q$,
       $q$Uma colega do caixa conta que um tal "suporte do banco" ligou e pediu para ela instalar um aplicativo de acesso remoto no computador da empresa para "atualizar o sistema de pagamentos". Ela instalou e passou o código. O que você faz?$q$,
       $q$Uma boa resposta: pede que ela desconecte o computador da internet na hora; desinstala o aplicativo de acesso remoto e verifica o que foi acessado; troca as senhas usadas naquele computador (de outro computador seguro); avisa o líder de TI, o financeiro e o banco verdadeiro, pelo canal oficial, para bloquear operações suspeitas; registra o incidente; e orienta a colega, sem culpa, sobre esse tipo de golpe.$q$,
       'sugerida',
       $q$[{"texto": "Peço que ela desconecte o computador da internet agora", "faria": true, "porque": "Corta o acesso do golpista na hora."}, {"texto": "Brigo com ela por ter caído no golpe", "faria": false, "porque": "Ela precisa de ajuda. A culpa é de quem aplica o golpe."}, {"texto": "Aviso o financeiro e o banco verdadeiro pelo canal oficial", "faria": true, "porque": "O banco pode bloquear transações suspeitas."}, {"texto": "Troco as senhas usadas naquele computador, de outro seguro", "faria": true, "porque": "O golpista pode ter visto ou gravado as senhas."}, {"texto": "Espero para ver se acontece alguma coisa", "faria": false, "porque": "Golpe com acesso remoto age rápido. Esperar aumenta o prejuízo."}]$q$::jsonb,
       $q$No extrato da empresa aparece uma transferência de R$ 9.800 feita 10 minutos depois da ligação. O que você faz agora?$q$,
       $q$Uma boa resposta: avisa o financeiro e a direção na hora; a empresa liga para o banco imediatamente para contestar e pedir o bloqueio (no Pix, existe o mecanismo especial de devolução para fraude, acionado pelo banco); registra boletim de ocorrência; preserva as provas (o horário da ligação, o número, o aplicativo instalado); e, depois, a TI bloqueia a instalação de programas de acesso remoto nos computadores do caixa.$q$
  from privado.desafio_situacoes s where s.funcao = 'tecnologia'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'tecnologia' and x.titulo = $q$Golpe do falso suporte$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'logistica', coalesce(max(s.numero), 0) + 1, $q$Pedido separado errado$q$, $q$Veio|o produto|errado.$q$,
       $q$No centro de distribuição, você confere um pedido já separado e embalado para sair às 14h. A etiqueta diz 10 caixas de sabão em pó de 1 kg, mas dentro estão caixas de 2 kg. O caminhão está no cais. O que você faz?$q$,
       $q$Uma boa resposta: não deixa o pedido sair errado; avisa o líder na hora; confere o pedido completo e corrige (troca as caixas pelo produto certo); confere o estoque do produto trocado; se a correção atrasar a saída, o líder avisa a transportadora e o cliente; registra o erro de separação; e sugere a conferência por leitura do código de barras.$q$,
       'sugerida',
       $q$[{"texto": "Deixo sair, porque o cliente pode trocar depois", "faria": false, "porque": "Erro que chega ao cliente custa frete, troca e confiança."}, {"texto": "Aviso o líder e corrijo o pedido antes de sair", "faria": true, "porque": "Corrigir no cais é mais barato que corrigir no cliente."}, {"texto": "Confiro o pedido inteiro, não só aquele item", "faria": true, "porque": "Se um item veio errado, outros podem ter vindo também."}, {"texto": "Troco a etiqueta para bater com o que está na caixa", "faria": false, "porque": "O cliente pediu outro produto. Mudar a etiqueta não resolve."}, {"texto": "Registro o erro e sugiro a leitura do código de barras", "faria": true, "porque": "A leitura na separação evita a troca de produto."}]$q$::jsonb,
       $q$O motorista diz que, se esperar mais 30 minutos, perde a janela de entrega no cliente e só volta amanhã. O que você faz agora?$q$,
       $q$Uma boa resposta: avisa o líder, que decide junto com o comercial; as saídas possíveis são: sair com o pedido corrigido parcialmente e mandar o resto depois (com o cliente avisado e a nota ajustada), ou corrigir tudo e remarcar para amanhã; não manda o pedido errado; e registra a decisão.$q$
  from privado.desafio_situacoes s where s.funcao = 'logistica'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'logistica' and x.titulo = $q$Pedido separado errado$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'logistica', coalesce(max(s.numero), 0) + 1, $q$Mercadoria tombou$q$, $q$O palete|caiu.$q$,
       $q$Ao tirar um palete do alto da estante, ele se inclina e algumas caixas caem no corredor. Ninguém se machucou, mas há produtos quebrados e líquido no chão. O que você faz?$q$,
       $q$Uma boa resposta: para a operação naquele corredor; isola a área e avisa os colegas, para ninguém escorregar nem passar embaixo da estante; avisa o líder; confere se a estante ou o palete restante ficaram instáveis; limpa o líquido seguindo o procedimento (e a ficha de segurança, se for produto químico); separa e registra os produtos avariados com fotos; e procura a causa (palete quebrado, carga mal amarrada, manobra).$q$,
       'sugerida',
       $q$[{"texto": "Isolo a área e aviso os colegas", "faria": true, "porque": "Líquido no chão e estante instável podem causar acidente."}, {"texto": "Junto tudo rápido antes que o líder veja", "faria": false, "porque": "Esconder o acidente impede de achar a causa."}, {"texto": "Confiro se a estante e o resto do palete estão firmes", "faria": true, "porque": "Pode cair mais coisa."}, {"texto": "Limpo o líquido seguindo o procedimento do produto", "faria": true, "porque": "Produto químico precisa de limpeza e proteção certas."}, {"texto": "Volto a trabalhar no mesmo corredor sem limpar", "faria": false, "porque": "O chão molhado pode derrubar alguém."}]$q$::jsonb,
       $q$Você percebe que o palete caiu porque a madeira estava quebrada, e há outros paletes quebrados nas estantes altas. O que você faz agora?$q$,
       $q$Uma boa resposta: avisa o líder e a segurança do trabalho na hora; pede para interditar ou esvaziar com cuidado as posições com paletes quebrados; propõe a troca dos paletes; registra os locais com fotos; e sugere uma inspeção regular dos paletes antes de subir para a estante.$q$
  from privado.desafio_situacoes s where s.funcao = 'logistica'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'logistica' and x.titulo = $q$Mercadoria tombou$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'logistica', coalesce(max(s.numero), 0) + 1, $q$Nota sem bater$q$, $q$A nota|não bate.$q$,
       $q$No recebimento, a nota fiscal do fornecedor diz 200 unidades de um produto, mas você conta 180. O motorista diz que carregaram 200 e que a contagem dele está certa. O que você faz?$q$,
       $q$Uma boa resposta: conta de novo, se possível com outra pessoa e com o motorista presente; confere se não há caixas em outro palete ou no caminhão; se a falta se confirmar, recebe com a ressalva por escrito no canhoto e no documento de transporte (quantas faltaram) e assinada; avisa o comprador; registra no sistema a quantidade recebida de verdade; e não assina como se tivesse recebido 200.$q$,
       'sugerida',
       $q$[{"texto": "Conto de novo junto com o motorista", "faria": true, "porque": "Contar juntos evita a discussão depois."}, {"texto": "Assino as 200 para não criar problema", "faria": false, "porque": "A empresa pagaria por 20 unidades que não chegaram."}, {"texto": "Confiro se há caixas em outro palete ou no caminhão", "faria": true, "porque": "Às vezes a caixa está no lugar errado."}, {"texto": "Anoto a falta no canhoto e no documento de transporte", "faria": true, "porque": "A ressalva é a prova para cobrar o fornecedor."}, {"texto": "Recuso a carga inteira por causa de 20 unidades", "faria": false, "porque": "Em geral, recebe-se o que chegou e se registra a falta. Siga a regra da empresa."}]$q$::jsonb,
       $q$O comprador pede que você registre 200 no sistema, porque ele vai resolver a diferença com o fornecedor depois. O que você faz agora?$q$,
       $q$Uma boa resposta: explica com respeito que o estoque precisa mostrar o que existe de verdade, senão o sistema vende o que não tem; registra 180 e a falta de 20, com a ressalva; sugere ao comprador cobrar o fornecedor com o documento assinado; e, se ele insistir, leva ao líder.$q$
  from privado.desafio_situacoes s where s.funcao = 'logistica'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'logistica' and x.titulo = $q$Nota sem bater$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'logistica', coalesce(max(s.numero), 0) + 1, $q$Carga perigosa$q$, $q$Tem|produto|químico.$q$,
       $q$Você é motorista e vai levar uma carga que inclui galões de solvente inflamável. O caminhão não tem as placas de identificação e você não recebeu a ficha de emergência. O expedidor diz que é rápido e que ninguém fiscaliza. O que você faz?$q$,
       $q$Uma boa resposta: não sai com a carga perigosa sem a documentação e a identificação exigidas; explica com educação que o transporte de produto perigoso tem regras próprias (a regulamentação da ANTT exige a identificação do veículo e os documentos de emergência) e que, num acidente, a falta deles coloca vidas em risco; avisa o seu líder e o expedidor; pede os documentos e as placas; confere se você tem o curso de condutor de produtos perigosos, quando exigido; e só sai com tudo certo.$q$,
       'sugerida',
       $q$[{"texto": "Saio assim mesmo, porque é rápido", "faria": false, "porque": "Num acidente, a equipe de emergência não sabe que produto é. O risco é grande."}, {"texto": "Peço a ficha de emergência e a identificação do veículo", "faria": true, "porque": "São exigências para o transporte de produto perigoso."}, {"texto": "Aviso o meu líder antes de sair", "faria": true, "porque": "Ele resolve a documentação com o expedidor."}, {"texto": "Escondo os galões no meio da carga comum", "faria": false, "porque": "Esconder o produto perigoso é ainda mais arriscado."}, {"texto": "Confiro se tenho o curso exigido para esse transporte", "faria": true, "porque": "Para muitos produtos perigosos, o motorista precisa do curso específico."}]$q$::jsonb,
       $q$O expedidor diz que, se você não levar, ele chama outro motorista que leva sem reclamar. O que você faz agora?$q$,
       $q$Uma boa resposta: mantém a recusa com educação; conta ao seu líder e à sua empresa o que aconteceu; registra o pedido; não discute com o expedidor; e deixa a empresa decidir o que fazer com o cliente.$q$
  from privado.desafio_situacoes s where s.funcao = 'logistica'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'logistica' and x.titulo = $q$Carga perigosa$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'logistica', coalesce(max(s.numero), 0) + 1, $q$Inventário com diferença$q$, $q$Sumiram|30 celulares.$q$,
       $q$No inventário do estoque de uma loja de eletrônicos, a contagem dá 30 celulares a menos do que o sistema mostra. A gerente quer o relatório hoje. O que você faz?$q$,
       $q$Uma boa resposta: conta de novo, com outra pessoa, antes de concluir; confere os movimentos recentes (vendas não baixadas, transferências entre lojas, devoluções, notas não lançadas, produtos em outro local); separa o que é erro de registro do que pode ser falta real; registra o resultado com transparência; avisa a gerente com os dados; não acusa ninguém; e, se a falta se confirmar, a empresa decide a investigação.$q$,
       'sugerida',
       $q$[{"texto": "Conto de novo com outra pessoa", "faria": true, "porque": "Uma recontagem evita um alarme falso."}, {"texto": "Ajusto o sistema para bater com a contagem, sem investigar", "faria": false, "porque": "A diferença pode ser furto ou erro de processo. Precisa entender."}, {"texto": "Confiro vendas, transferências e notas recentes", "faria": true, "porque": "Muitas diferenças são registros que faltaram."}, {"texto": "Digo para a gerente que o culpado é o colega da noite", "faria": false, "porque": "Acusar sem prova é injusto e perigoso."}, {"texto": "Mando o relatório com transparência e os dados", "faria": true, "porque": "A gerente decide com informação certa."}]$q$::jsonb,
       $q$Na conferência, você vê que 20 dos 30 celulares foram transferidos para outra loja sem a nota de transferência, por um colega, há uma semana. O que você faz agora?$q$,
       $q$Uma boa resposta: confirma com a outra loja se os celulares chegaram; avisa a gerente com os dados; o colega e a gerência regularizam a nota de transferência; ajusta o sistema; investiga os outros 10; e sugere que nenhuma transferência saia sem a nota.$q$
  from privado.desafio_situacoes s where s.funcao = 'logistica'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'logistica' and x.titulo = $q$Inventário com diferença$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'logistica', coalesce(max(s.numero), 0) + 1, $q$Empilhadeira com defeito$q$, $q$O freio|está ruim.$q$,
       $q$No começo do turno, no checklist da empilhadeira, você percebe que o freio está fraco. O líder diz que hoje tem muita carga e que dá para usar com cuidado até a manutenção vir amanhã. O que você faz?$q$,
       $q$Uma boa resposta: não usa a empilhadeira com freio fraco, porque pode atropelar alguém ou derrubar carga; registra o defeito no checklist; avisa o líder e a manutenção; identifica a máquina como fora de uso (etiqueta, chave guardada); propõe alternativas (outra empilhadeira, a paleteira manual para cargas leves, reorganizar as tarefas); e lembra que a NR 11 e a NR 12 pedem que equipamentos com defeito não sejam usados.$q$,
       'sugerida',
       $q$[{"texto": "Uso com cuidado até amanhã", "faria": false, "porque": "Freio fraco num equipamento pesado pode causar um acidente grave."}, {"texto": "Registro no checklist e aviso a manutenção", "faria": true, "porque": "O checklist existe para isso."}, {"texto": "Identifico a máquina como fora de uso e guardo a chave", "faria": true, "porque": "Assim ninguém usa por engano."}, {"texto": "Proponho usar outra empilhadeira ou a paleteira manual", "faria": true, "porque": "O trabalho segue com segurança."}, {"texto": "Conserto o freio eu mesmo, apertando o que der", "faria": false, "porque": "Manutenção de freio é com a manutenção habilitada."}]$q$::jsonb,
       $q$Outro operador pega a chave na sala e começa a usar a empilhadeira com o freio ruim. O que você faz agora?$q$,
       $q$Uma boa resposta: pede, com calma, que ele pare e desligue; explica o defeito; avisa o líder e a segurança na hora; reforça a identificação da máquina; e registra o que aconteceu.$q$
  from privado.desafio_situacoes s where s.funcao = 'logistica'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'logistica' and x.titulo = $q$Empilhadeira com defeito$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'logistica', coalesce(max(s.numero), 0) + 1, $q$Rota com chuva forte$q$, $q$Alagou|a avenida.$q$,
       $q$Você é motorista de entregas. No meio da rota, começa uma chuva forte e a avenida que você usaria está alagada. Faltam 8 entregas, e os clientes esperam até as 18h. O que você faz?$q$,
       $q$Uma boa resposta: não atravessa trecho alagado (o carro pode ser arrastado, a água esconde buracos); para em local seguro; avisa a central; procura outra rota segura, com o aplicativo ou a orientação da central; reorganiza as entregas; a central avisa os clientes do atraso; e, se a chuva não der trégua, a segurança vem antes do prazo.$q$,
       'sugerida',
       $q$[{"texto": "Atravesso o alagamento devagar", "faria": false, "porque": "A água esconde buracos e pode arrastar o veículo."}, {"texto": "Paro num lugar seguro e aviso a central", "faria": true, "porque": "A central ajuda a reorganizar a rota e avisa os clientes."}, {"texto": "Procuro outra rota segura", "faria": true, "porque": "Uma rota mais longa e segura é melhor que arriscar."}, {"texto": "Corro nas outras ruas para compensar o atraso", "faria": false, "porque": "Correr na chuva aumenta muito o risco de acidente."}, {"texto": "Peço à central para avisar os clientes do atraso", "faria": true, "porque": "O cliente avisado aceita melhor o atraso."}]$q$::jsonb,
       $q$Um cliente liga bravo, dizendo que precisa do produto hoje de qualquer jeito, porque é um remédio. O que você faz agora?$q$,
       $q$Uma boa resposta: escuta com atenção; avisa a central, que prioriza essa entrega na rota possível e segura; informa ao cliente um horário realista; se não houver como chegar com segurança, a central oferece alternativas (retirar num ponto, outra unidade mais perto); e mantém o cliente informado.$q$
  from privado.desafio_situacoes s where s.funcao = 'logistica'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'logistica' and x.titulo = $q$Rota com chuva forte$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'logistica', coalesce(max(s.numero), 0) + 1, $q$Conferente pressionado$q$, $q$Libera|logo isso!$q$,
       $q$Você confere a carga de um caminhão que vai sair. O vendedor está no cais pressionando para liberar logo, porque o cliente é importante. Você ainda não terminou a conferência. O que você faz?$q$,
       $q$Uma boa resposta: mantém a calma e explica com educação que vai terminar a conferência, porque é o que garante que o cliente importante receba certo; informa quanto tempo falta; acelera o que der sem pular etapas (pede ajuda de um colega); se o vendedor insistir, chama o líder; e libera só depois de conferido.$q$,
       'sugerida',
       $q$[{"texto": "Libero sem terminar, porque o cliente é importante", "faria": false, "porque": "Justamente por ser importante, o pedido precisa chegar certo."}, {"texto": "Explico com educação quanto tempo falta", "faria": true, "porque": "Informação clara diminui a pressão."}, {"texto": "Peço ajuda de um colega para terminar mais rápido", "faria": true, "porque": "Mais gente conferindo acelera sem pular etapa."}, {"texto": "Discuto com o vendedor no cais", "faria": false, "porque": "Discutir atrasa ainda mais e cria clima ruim."}, {"texto": "Chamo o líder se a pressão continuar", "faria": true, "porque": "O líder resolve a prioridade com o vendedor."}]$q$::jsonb,
       $q$Na conferência, faltam 2 itens do pedido, e o vendedor diz para mandar assim e completar depois. O que você faz agora?$q$,
       $q$Uma boa resposta: não decide sozinho; avisa o líder; se o líder e o vendedor decidirem mandar incompleto, a nota precisa ser ajustada ao que sai e o cliente avisado; registra a falta e procura os itens no estoque; e não manda o caminhão com a nota diferente da carga.$q$
  from privado.desafio_situacoes s where s.funcao = 'logistica'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'logistica' and x.titulo = $q$Conferente pressionado$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'logistica', coalesce(max(s.numero), 0) + 1, $q$Fiscalização na estrada$q$, $q$Parou|na blitz.$q$,
       $q$Você é motorista e é parado numa fiscalização. O agente pede a nota fiscal da carga, mas a nota que está com você é de outra entrega, por engano da expedição. O que você faz?$q$,
       $q$Uma boa resposta: mantém a calma e a educação; explica com sinceridade o que aconteceu; liga para a empresa para mandarem a nota correta (muitas vezes o agente aceita o documento eletrônico, como o DANFE em PDF ou a chave de acesso); segue as orientações do agente; não tenta suborno nem discute; aceita a autuação, se houver, e avisa a empresa; e, depois, a empresa revisa a conferência dos documentos na saída.$q$,
       'sugerida',
       $q$[{"texto": "Explico com sinceridade o que aconteceu", "faria": true, "porque": "Ser honesto ajuda o agente a orientar."}, {"texto": "Ligo para a empresa mandar a nota correta", "faria": true, "porque": "Com a chave de acesso ou o PDF, o agente pode conferir."}, {"texto": "Ofereço um dinheiro para o agente liberar", "faria": false, "porque": "Isso é crime de corrupção."}, {"texto": "Discuto com o agente", "faria": false, "porque": "Discutir piora a situação."}, {"texto": "Aviso a empresa de qualquer autuação", "faria": true, "porque": "A empresa resolve e corrige o processo."}]$q$::jsonb,
       $q$O agente diz que a carga vai ficar retida até a nota correta chegar, e o depósito da empresa está fechado. O que você faz agora?$q$,
       $q$Uma boa resposta: avisa o líder ou o plantão da empresa, que providencia a nota; segue as orientações do agente sobre onde deixar o veículo; não abandona a carga; mantém a empresa informada; e registra o ocorrido.$q$
  from privado.desafio_situacoes s where s.funcao = 'logistica'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'logistica' and x.titulo = $q$Fiscalização na estrada$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'producao', coalesce(max(s.numero), 0) + 1, $q$Linha parada$q$, $q$Parou|a linha.$q$,
       $q$Na fábrica de embalagens, a máquina da sua linha para com um erro no painel que você não conhece. A meta do turno está atrasada. O manual está na sala da manutenção. O que você faz?$q$,
       $q$Uma boa resposta: não tenta consertar sem saber o que é; anota o código do erro; segue o procedimento de bloqueio (desliga e bloqueia a energia, se for intervir); chama a manutenção e o líder; enquanto espera, organiza o posto ou ajuda em outra tarefa; e registra a parada e o tempo.$q$,
       'sugerida',
       $q$[{"texto": "Anoto o código do erro e chamo a manutenção", "faria": true, "porque": "Com o código, a manutenção chega sabendo o que é."}, {"texto": "Abro a máquina e tento resolver sozinho", "faria": false, "porque": "Mexer sem saber pode causar acidente ou piorar o defeito."}, {"texto": "Aviso o líder sobre a parada", "faria": true, "porque": "O líder replaneja a meta e as pessoas."}, {"texto": "Desligo e ligo várias vezes até ela voltar", "faria": false, "porque": "Pode esconder um defeito que vai voltar pior."}, {"texto": "Registro a parada e o tempo parado", "faria": true, "porque": "O registro ajuda a entender as paradas que se repetem."}]$q$::jsonb,
       $q$A manutenção diz que é um sensor de segurança com defeito, e um colega sugere desligar o sensor para a máquina voltar a rodar. O que você faz agora?$q$,
       $q$Uma boa resposta: não aceita desligar o sensor de segurança, porque ele protege as pessoas (a NR 12 proíbe burlar dispositivos de segurança); explica ao colega o risco; deixa a manutenção trocar ou consertar o sensor; propõe outra tarefa ou outra linha enquanto isso; e avisa o líder.$q$
  from privado.desafio_situacoes s where s.funcao = 'producao'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'producao' and x.titulo = $q$Linha parada$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'producao', coalesce(max(s.numero), 0) + 1, $q$Refugo escondido$q$, $q$Joga|no fundo.$q$,
       $q$No fim do turno, você vê um colega jogando peças com defeito no fundo de uma caixa de peças boas, para não aparecer no relatório de refugo. O que você faz?$q$,
       $q$Uma boa resposta: não ignora; conversa com o colega em particular, explicando o risco (as peças ruins chegam ao cliente, a fábrica perde o contrato, todos perdem); separa as peças com defeito e identifica a caixa como suspeita; avisa o líder ou a qualidade; não expõe o colega na frente dos outros; e entende o motivo (pressão por meta), sugerindo ao líder olhar a causa do refugo.$q$,
       'sugerida',
       $q$[{"texto": "Converso em particular com o colega sobre o risco", "faria": true, "porque": "Às vezes ele age por medo da meta. Conversar ajuda."}, {"texto": "Finjo que não vi", "faria": false, "porque": "As peças ruins vão para o cliente e o problema fica escondido."}, {"texto": "Separo as peças ruins e identifico a caixa como suspeita", "faria": true, "porque": "Assim a caixa não sai antes de ser conferida."}, {"texto": "Grito com ele na frente de todos", "faria": false, "porque": "Expor o colega gera conflito e não resolve a causa."}, {"texto": "Aviso o líder ou a qualidade", "faria": true, "porque": "A caixa precisa ser conferida, e a causa do refugo, entendida."}]$q$::jsonb,
       $q$O colega diz que o líder manda fazer isso para a linha bater a meta de qualidade. O que você faz agora?$q$,
       $q$Uma boa resposta: não continua a prática; leva o caso à qualidade, ao gerente da área ou ao canal de denúncia da empresa, com o que viu; registra; não discute com o líder diretamente se isso for arriscado; e entende que esconder defeito pode trazer prejuízo grande e até risco à segurança de quem usa o produto.$q$
  from privado.desafio_situacoes s where s.funcao = 'producao'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'producao' and x.titulo = $q$Refugo escondido$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'producao', coalesce(max(s.numero), 0) + 1, $q$Novato no torno$q$, $q$Primeira|vez no|torno.$q$,
       $q$Um colega novo vai operar um torno pela primeira vez. Ele está com o cabelo comprido solto e uma pulseira. O líder está ocupado e pede que você mostre o básico. O que você faz?$q$,
       $q$Uma boa resposta: antes de ligar a máquina, pede que ele prenda o cabelo e tire a pulseira (e anéis, relógio, roupa larga), porque partes giratórias podem prender e puxar; confere os EPIs (óculos de proteção, calçado); mostra os comandos e o botão de emergência; explica o procedimento seguro e o que nunca fazer (tocar na peça girando, limpar cavaco com a mão); acompanha as primeiras peças; e lembra que, pela NR 12, só opera quem foi capacitado, então o líder precisa formalizar o treinamento.$q$,
       'sugerida',
       $q$[{"texto": "Peço para prender o cabelo e tirar a pulseira antes de ligar", "faria": true, "porque": "Cabelo e adornos podem ser puxados pela parte que gira."}, {"texto": "Mostro o botão de emergência primeiro", "faria": true, "porque": "Ele precisa saber parar a máquina antes de tudo."}, {"texto": "Deixo ele começar sozinho para aprender", "faria": false, "porque": "Sem acompanhamento, o risco de acidente é alto."}, {"texto": "Explico que cavaco não se limpa com a mão", "faria": true, "porque": "O cavaco corta e pode estar quente."}, {"texto": "Digo que óculos de proteção são opcionais", "faria": false, "porque": "Os cavacos podem atingir os olhos. Os óculos são obrigatórios."}]$q$::jsonb,
       $q$O colega diz que já trabalhou com torno e quer ir rápido, sem seguir os passos. O que você faz agora?$q$,
       $q$Uma boa resposta: respeita a experiência dele, mas mantém os passos de segurança da empresa; explica que cada máquina tem particularidades; acompanha até ele mostrar que opera com segurança; e avisa o líder, que formaliza o treinamento e a autorização.$q$
  from privado.desafio_situacoes s where s.funcao = 'producao'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'producao' and x.titulo = $q$Novato no torno$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'producao', coalesce(max(s.numero), 0) + 1, $q$Produto químico sem rótulo$q$, $q$Que líquido|é esse?$q$,
       $q$Na fábrica, você encontra um galão sem rótulo perto da sua bancada, com um líquido de cheiro forte. Um colega diz que é o desengraxante de sempre e que pode usar. O que você faz?$q$,
       $q$Uma boa resposta: não usa nem mexe em produto sem identificação; avisa o líder e o técnico de segurança; afasta o galão de fontes de calor e das pessoas, se puder fazer isso com segurança; pede que o responsável identifique o produto e coloque o rótulo com a ficha de segurança (a NR 26 exige a rotulagem de produtos químicos no trabalho); e só usa depois de identificado, com o EPI indicado.$q$,
       'sugerida',
       $q$[{"texto": "Uso, porque o colega disse que é o de sempre", "faria": false, "porque": "Sem rótulo, ninguém sabe ao certo. Pode ser outro produto perigoso."}, {"texto": "Aviso o líder e o técnico de segurança", "faria": true, "porque": "Quem cuida dos produtos precisa identificar."}, {"texto": "Afasto o galão do calor e das pessoas, com cuidado", "faria": true, "porque": "Se for inflamável ou tóxico, o risco diminui."}, {"texto": "Cheiro de perto para descobrir o que é", "faria": false, "porque": "Cheirar produto químico pode intoxicar."}, {"texto": "Peço o rótulo e a ficha de segurança antes de usar", "faria": true, "porque": "A rotulagem é exigida pela NR 26."}]$q$::jsonb,
       $q$Ninguém sabe dizer o que é o produto, e o líder manda jogar no ralo para resolver logo. O que você faz agora?$q$,
       $q$Uma boa resposta: explica ao líder que produto químico desconhecido não pode ir para o ralo (pode contaminar a água, reagir no esgoto e gerar multa ambiental); guarda o galão identificado como 'produto desconhecido, não usar'; pede ao técnico de segurança ou ao responsável ambiental o descarte correto; e registra.$q$
  from privado.desafio_situacoes s where s.funcao = 'producao'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'producao' and x.titulo = $q$Produto químico sem rótulo$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'producao', coalesce(max(s.numero), 0) + 1, $q$Calor na fábrica$q$, $q$Está|muito|quente.$q$,
       $q$Numa tarde de calor, a linha de produção perto dos fornos está muito quente. Uma colega fica pálida, tonta e diz que vai desmaiar. O que você faz?$q$,
       $q$Uma boa resposta: para e ajuda a colega: leva para um lugar fresco e ventilado, faz sentar ou deitar, afrouxa a roupa, oferece água em pequenos goles se ela estiver consciente; chama o líder e o socorro da empresa ou o SAMU (192) se ela desmaiar, tiver confusão ou não melhorar; não deixa ela sozinha; e depois sugere ao líder pausas, água fresca à vontade e revezamento perto dos fornos.$q$,
       'sugerida',
       $q$[{"texto": "Levo ela para um lugar fresco e ventilado", "faria": true, "porque": "Tirar do calor é o primeiro cuidado."}, {"texto": "Mando ela voltar ao trabalho depois de um copo de água", "faria": false, "porque": "Ela pode desmaiar perto da máquina. Precisa se recuperar."}, {"texto": "Chamo o socorro se ela desmaiar ou ficar confusa", "faria": true, "porque": "Pode ser um problema sério por causa do calor."}, {"texto": "Dou água em pequenos goles, se ela estiver consciente", "faria": true, "porque": "Hidratar ajuda, com cuidado."}, {"texto": "Deixo ela sozinha descansando e volto para a linha", "faria": false, "porque": "Ela pode piorar sem ninguém perto."}]$q$::jsonb,
       $q$Outros colegas também começam a se sentir mal, e o líder diz que a meta do dia não pode cair. O que você faz agora?$q$,
       $q$Uma boa resposta: explica ao líder o risco para a saúde das pessoas; propõe pausas, água fresca, revezamento perto dos fornos e ventilação; avisa o técnico de segurança, a CIPA ou o RH; lembra que, diante de risco grave e iminente, o trabalhador pode interromper a atividade avisando o superior (NR 1); e registra.$q$
  from privado.desafio_situacoes s where s.funcao = 'producao'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'producao' and x.titulo = $q$Calor na fábrica$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'producao', coalesce(max(s.numero), 0) + 1, $q$Matéria-prima diferente$q$, $q$Esse|material|mudou.$q$,
       $q$Ao abastecer a máquina de injeção plástica, você percebe que o lote novo de matéria-prima tem cor e cheiro diferentes do normal. O almoxarifado diz que é o mesmo fornecedor. O que você faz?$q$,
       $q$Uma boa resposta: não usa o material sem confirmação; separa e identifica o lote como 'em análise'; avisa o líder e a qualidade; pede a conferência com o laudo do fornecedor e com uma amostra padrão; se já entrou na máquina, separa as peças feitas com ele; e registra o lote.$q$,
       'sugerida',
       $q$[{"texto": "Uso, porque o fornecedor é o mesmo", "faria": false, "porque": "Mesmo fornecedor pode mandar um lote diferente ou com problema."}, {"texto": "Separo o lote e identifico como em análise", "faria": true, "porque": "Assim ninguém usa antes da conferência."}, {"texto": "Aviso o líder e a qualidade", "faria": true, "porque": "A qualidade decide se o material pode ser usado."}, {"texto": "Misturo com o material antigo para disfarçar", "faria": false, "porque": "Isso espalha o problema por mais peças."}, {"texto": "Separo as peças já feitas com o material novo", "faria": true, "porque": "Se o material estiver ruim, essas peças precisam ser conferidas."}]$q$::jsonb,
       $q$A qualidade demora a responder e a linha vai ficar parada por falta de material. O que você faz agora?$q$,
       $q$Uma boa resposta: avisa o líder, que decide reorganizar (outro produto, outra linha, outro lote aprovado no estoque); cobra a qualidade com educação, explicando a urgência; não usa o lote em análise sem a liberação; e registra o tempo parado e o motivo.$q$
  from privado.desafio_situacoes s where s.funcao = 'producao'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'producao' and x.titulo = $q$Matéria-prima diferente$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'producao', coalesce(max(s.numero), 0) + 1, $q$Acidente quase$q$, $q$Foi|por pouco.$q$,
       $q$Um colega quase tem a mão prensada porque colocou a mão na área da prensa enquanto ela descia. Ele tirou a tempo, ninguém se machucou, e ele pede para você não contar nada. O que você faz?$q$,
       $q$Uma boa resposta: verifica se ele está bem; explica, com respeito, que o quase acidente precisa ser registrado, porque mostra um risco que pode machucar alguém da próxima vez; procura a causa (a proteção ou o comando bimanual não funcionou? alguém burlou?); avisa o líder e o técnico de segurança; não expõe o colega; e sugere a correção da causa.$q$,
       'sugerida',
       $q$[{"texto": "Concordo em não contar, porque ninguém se machucou", "faria": false, "porque": "O quase acidente avisa que o próximo pode machucar."}, {"texto": "Registro o quase acidente, sem expor o colega", "faria": true, "porque": "O registro serve para corrigir o risco, não para punir."}, {"texto": "Procuro a causa: proteção ou comando", "faria": true, "porque": "Se a proteção falhou, pode acontecer de novo."}, {"texto": "Aviso o líder e o técnico de segurança", "faria": true, "porque": "Eles corrigem a causa na máquina."}, {"texto": "Dou uma bronca nele e sigo trabalhando", "faria": false, "porque": "A bronca não corrige o risco da máquina."}]$q$::jsonb,
       $q$Você descobre que o comando de duas mãos da prensa foi preso com fita para funcionar com uma mão só. O que você faz agora?$q$,
       $q$Uma boa resposta: para a prensa e bloqueia; avisa o líder e o técnico de segurança na hora; não remove a fita sem a orientação da manutenção, que restaura o comando; a máquina só volta a rodar com o dispositivo funcionando (a NR 12 proíbe burlar dispositivos de segurança); e registra.$q$
  from privado.desafio_situacoes s where s.funcao = 'producao'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'producao' and x.titulo = $q$Acidente quase$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'producao', coalesce(max(s.numero), 0) + 1, $q$Pedido urgente$q$, $q$Pra|ontem!$q$,
       $q$O líder chega com um pedido urgente de um cliente, para sair hoje, mas a linha está produzindo outro pedido que também tem prazo. Ele pede para você trocar a produção agora. O que você faz?$q$,
       $q$Uma boa resposta: entende a urgência e confirma as informações (a quantidade, a especificação, o prazo); avisa o que a troca implica (tempo de preparação da máquina, material disponível, o atraso do outro pedido); faz a troca seguindo o procedimento de setup e conferindo a primeira peça; registra o que mudou na programação; e confirma que o planejamento avisou o outro cliente, se o pedido dele atrasar.$q$,
       'sugerida',
       $q$[{"texto": "Confirmo a quantidade, a especificação e o prazo", "faria": true, "porque": "Pressa sem informação certa gera erro."}, {"texto": "Aviso o que a troca implica no outro pedido", "faria": true, "porque": "O líder decide sabendo o impacto."}, {"texto": "Pulo a conferência da primeira peça para ganhar tempo", "faria": false, "porque": "Se o ajuste estiver errado, o lote todo sai errado."}, {"texto": "Faço a troca seguindo o procedimento de setup", "faria": true, "porque": "O procedimento garante a qualidade e a segurança."}, {"texto": "Recuso, porque o outro pedido chegou primeiro", "faria": false, "porque": "A prioridade é decisão do líder e do planejamento."}]$q$::jsonb,
       $q$No meio do pedido urgente, falta a embalagem certa no estoque. O que você faz agora?$q$,
       $q$Uma boa resposta: avisa o líder e o almoxarifado na hora; procura alternativas aprovadas (uma embalagem equivalente liberada pela qualidade e aceita pelo cliente); não improvisa uma embalagem que pode danificar o produto; e registra.$q$
  from privado.desafio_situacoes s where s.funcao = 'producao'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'producao' and x.titulo = $q$Pedido urgente$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'producao', coalesce(max(s.numero), 0) + 1, $q$EPI de outro$q$, $q$Me empresta|a sua?$q$,
       $q$O seu protetor auricular sumiu e a área de prensas é muito barulhenta. Um colega oferece o protetor auricular dele, usado, para você usar até o fim do turno. O que você faz?$q$,
       $q$Uma boa resposta: não usa o protetor auricular de outra pessoa, por higiene (pode causar infecção no ouvido); pede um novo ao líder ou ao almoxarifado, porque a empresa deve fornecer o EPI (NR 6); enquanto não chega, faz tarefas longe do barulho, se possível; e não fica na área barulhenta sem proteção.$q$,
       'sugerida',
       $q$[{"texto": "Uso o protetor do colega até o fim do turno", "faria": false, "porque": "Protetor auricular é pessoal. Usar o de outro pode causar infecção."}, {"texto": "Peço um novo ao líder ou ao almoxarifado", "faria": true, "porque": "A empresa deve fornecer o EPI (NR 6)."}, {"texto": "Fico na prensa sem proteção, porque é só hoje", "faria": false, "porque": "O barulho alto danifica a audição, mesmo por pouco tempo."}, {"texto": "Faço tarefas longe do barulho até o novo chegar", "faria": true, "porque": "Você trabalha sem se expor ao risco."}, {"texto": "Agradeço a gentileza do colega", "faria": true, "porque": "Recusar com educação mantém a boa relação."}]$q$::jsonb,
       $q$O almoxarifado diz que acabou o protetor auricular e só chega na semana que vem. O que você faz agora?$q$,
       $q$Uma boa resposta: avisa o líder e o técnico de segurança, porque a falta de EPI expõe todos da área; propõe soluções (comprar com urgência, o protetor tipo concha de outro setor, revezar as tarefas para diminuir a exposição); não trabalha na área barulhenta sem proteção; e registra a falta.$q$
  from privado.desafio_situacoes s where s.funcao = 'producao'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'producao' and x.titulo = $q$EPI de outro$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'financas', coalesce(max(s.numero), 0) + 1, $q$Cliente inadimplente$q$, $q$Não pagou|há 3 meses.$q$,
       $q$Você trabalha na cobrança de uma escola particular. O pai de um aluno está com 3 mensalidades atrasadas. Ele atende e diz que perdeu o emprego e não tem como pagar agora. O que você faz?$q$,
       $q$Uma boa resposta: escuta com respeito e sem constrangê-lo; não ameaça nem expõe a situação para ninguém (cobrança não pode expor o consumidor ao ridículo nem constrangê-lo, Código de Defesa do Consumidor, art. 42); explica o valor devido com clareza; oferece as opções que a escola permite (parcelamento, desconto de juros, nova data); registra o acordo por escrito; e, se não houver acordo, informa os próximos passos com transparência, sem prejudicar o aluno na sala de aula.$q$,
       'sugerida',
       $q$[{"texto": "Escuto com respeito e sem constranger", "faria": true, "porque": "Ele está numa fase difícil. Respeito ajuda a chegar a um acordo."}, {"texto": "Digo que vou contar para a turma do filho", "faria": false, "porque": "Expor o devedor é proibido (Código de Defesa do Consumidor, art. 42)."}, {"texto": "Ofereço as opções de parcelamento que a escola permite", "faria": true, "porque": "Um acordo possível é melhor que uma dívida parada."}, {"texto": "Registro o acordo por escrito", "faria": true, "porque": "O registro protege os dois lados."}, {"texto": "Ligo dez vezes por dia até ele pagar", "faria": false, "porque": "Cobrança abusiva é proibida e afasta o acordo."}]$q$::jsonb,
       $q$Ele propõe pagar só metade da dívida, à vista, para quitar tudo. A sua alçada é dar até 20% de desconto. O que você faz agora?$q$,
       $q$Uma boa resposta: agradece a proposta; explica o que pode oferecer dentro da sua alçada (até 20% de desconto, ou o parcelamento); leva a proposta de 50% ao gestor, que tem a alçada maior, com o histórico do cliente; dá um prazo para a resposta; e registra tudo.$q$
  from privado.desafio_situacoes s where s.funcao = 'financas'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'financas' and x.titulo = $q$Cliente inadimplente$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'financas', coalesce(max(s.numero), 0) + 1, $q$Pagamento sem nota$q$, $q$Paga|sem nota?$q$,
       $q$Um fornecedor de manutenção manda a cobrança de R$ 2.500 por um serviço já feito, mas sem nota fiscal, e pede para pagar no Pix pessoal dele, "porque é mais rápido". O gestor aprovou o serviço. O que você faz?$q$,
       $q$Uma boa resposta: explica com educação que a empresa paga mediante nota fiscal ou o documento fiscal adequado, no nome e na conta da empresa prestadora cadastrada; pede a nota e os dados bancários da empresa; confere o cadastro do fornecedor; não paga para conta pessoal sem a regra permitir e sem a aprovação formal; avisa o gestor; e registra.$q$,
       'sugerida',
       $q$[{"texto": "Pago no Pix pessoal, porque o gestor aprovou o serviço", "faria": false, "porque": "Sem nota e em conta pessoal, a empresa fica sem comprovante e corre risco fiscal e de fraude."}, {"texto": "Peço a nota fiscal antes de pagar", "faria": true, "porque": "A nota comprova o serviço e é exigida pela contabilidade."}, {"texto": "Peço os dados bancários da empresa prestadora", "faria": true, "porque": "Pagar na conta da empresa cadastrada evita fraude."}, {"texto": "Confiro o cadastro do fornecedor", "faria": true, "porque": "Fornecedor sem cadastro é um sinal de alerta."}, {"texto": "Pago metade agora e metade com a nota", "faria": false, "porque": "Sem a nota, nenhuma parte deve ser paga fora da regra."}]$q$::jsonb,
       $q$O fornecedor é um autônomo, sem empresa aberta, e diz que não emite nota. O serviço foi bom e é urgente pagar. O que você faz agora?$q$,
       $q$Uma boa resposta: leva ao gestor e ao contador; para autônomo pessoa física existe o recibo com os dados dele (CPF) e as retenções que a lei pede (como o INSS do contribuinte individual, conforme a orientação do contador), ou ele pode emitir a nota como MEI, se tiver ou abrir; segue a orientação do contador; paga com o documento correto; e registra.$q$
  from privado.desafio_situacoes s where s.funcao = 'financas'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'financas' and x.titulo = $q$Pagamento sem nota$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'financas', coalesce(max(s.numero), 0) + 1, $q$Fechamento do mês$q$, $q$Não fecha|por R$ 37.$q$,
       $q$É o último dia para fechar a conciliação bancária do mês e a diferença entre o extrato e o sistema é de R$ 37. O gestor diz para lançar como "diferença" e seguir, porque o valor é pequeno. O que você faz?$q$,
       $q$Uma boa resposta: procura a diferença pelo tempo que der (tarifas bancárias não lançadas, um lançamento duplicado, um valor digitado trocado, um estorno); se achar, corrige; se não achar no prazo, lança como pendência identificada e documentada, para investigar no mês seguinte, como o gestor autorizou, e não como se estivesse conciliado; registra o que foi verificado; e avisa o gestor.$q$,
       'sugerida',
       $q$[{"texto": "Procuro tarifas bancárias que não foram lançadas", "faria": true, "porque": "Tarifas são uma causa comum de pequenas diferenças."}, {"texto": "Confiro lançamentos duplicados ou digitados trocados", "faria": true, "porque": "Um número invertido gera diferença."}, {"texto": "Lanço a diferença e esqueço", "faria": false, "porque": "Uma diferença pequena pode esconder um erro que cresce."}, {"texto": "Lanço como pendência documentada, para investigar no mês seguinte", "faria": true, "porque": "Fecha o mês sem esconder o problema."}, {"texto": "Mudo um lançamento qualquer para bater", "faria": false, "porque": "Isso cria um erro novo e esconde o original."}]$q$::jsonb,
       $q$No mês seguinte, a diferença aparece de novo, agora de R$ 1.200. O que você faz agora?$q$,
       $q$Uma boa resposta: avisa o gestor imediatamente; revisa a conciliação item por item dos dois meses; procura padrões (o mesmo tipo de lançamento, o mesmo fornecedor, a mesma pessoa); se não achar, propõe envolver a contabilidade ou a auditoria; não lança como diferença sem explicação; e registra tudo.$q$
  from privado.desafio_situacoes s where s.funcao = 'financas'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'financas' and x.titulo = $q$Fechamento do mês$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'financas', coalesce(max(s.numero), 0) + 1, $q$Antecipação de recebíveis$q$, $q$Precisa|de dinheiro|agora.$q$,
       $q$A empresa precisa de R$ 50 mil para pagar a folha na semana que vem, e o caixa só terá o dinheiro das vendas no cartão daqui a 30 dias. O gestor pede sua opinião. O que você faz?$q$,
       $q$Uma boa resposta: levanta os números (o valor exato da folha, as entradas previstas, o saldo); apresenta as opções com o custo de cada uma (antecipar os recebíveis do cartão, que tem taxa; capital de giro no banco; negociar prazo com fornecedores para liberar caixa); compara o custo efetivo total de cada opção; recomenda a mais barata e segura; lembra que o salário tem prazo legal e não pode atrasar; e sugere uma projeção de fluxo de caixa para os próximos meses.$q$,
       'sugerida',
       $q$[{"texto": "Levanto o valor da folha, as entradas e o saldo", "faria": true, "porque": "A decisão começa pelos números."}, {"texto": "Comparo o custo de antecipar, de um empréstimo e de negociar prazos", "faria": true, "porque": "Cada opção tem um custo. Comparar evita pagar caro."}, {"texto": "Sugiro atrasar o salário uns dias", "faria": false, "porque": "O salário tem prazo legal. Atrasar gera multa e desgaste."}, {"texto": "Recomendo a opção mais barata e segura, com os números", "faria": true, "porque": "O gestor decide com informação."}, {"texto": "Proponho uma projeção de caixa para os próximos meses", "faria": true, "porque": "Prever evita apertos de última hora."}]$q$::jsonb,
       $q$O gestor quer pegar um empréstimo no nome pessoal dele e passar o dinheiro para a empresa, sem contrato. O que você faz agora?$q$,
       $q$Uma boa resposta: explica com respeito que o dinheiro pode entrar na empresa, mas precisa ser formalizado (um contrato de mútuo entre ele e a empresa, ou um aporte de capital), com a orientação do contador, para não misturar as finanças e não ter problema fiscal; registra a entrada corretamente; e sugere comparar com as outras opções.$q$
  from privado.desafio_situacoes s where s.funcao = 'financas'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'financas' and x.titulo = $q$Antecipação de recebíveis$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'financas', coalesce(max(s.numero), 0) + 1, $q$Fornecedor pede adiantamento$q$, $q$Paga|antes?$q$,
       $q$Um fornecedor novo pede 100% de adiantamento de R$ 18 mil para entregar uma máquina daqui a 30 dias. O comprador quer pagar hoje para garantir o preço. O que você faz?$q$,
       $q$Uma boa resposta: pede tempo para conferir o fornecedor (o CNPJ ativo, o tempo de mercado, as referências de outros clientes, as reclamações); verifica o contrato ou o pedido com as condições (a entrega, a multa por atraso, a devolução do adiantamento); propõe dividir o pagamento (um sinal e o resto na entrega) ou um seguro/garantia; confere os dados bancários no nome do fornecedor; leva à aprovação de quem tem a alçada; e registra.$q$,
       'sugerida',
       $q$[{"texto": "Confiro o CNPJ, as referências e as reclamações do fornecedor", "faria": true, "porque": "Fornecedor novo com 100% adiantado é risco alto."}, {"texto": "Pago hoje para garantir o preço", "faria": false, "porque": "Sem conferir, o risco de golpe ou atraso é grande."}, {"texto": "Proponho um sinal e o restante na entrega", "faria": true, "porque": "Dividir o pagamento diminui o risco."}, {"texto": "Confiro se a conta bancária está no nome do fornecedor", "faria": true, "porque": "Conta de terceiro é sinal de golpe."}, {"texto": "Pago no Pix que ele mandou por WhatsApp", "faria": false, "porque": "Dados bancários por mensagem podem ser trocados por golpistas."}]$q$::jsonb,
       $q$O fornecedor diz que só faz com 100% adiantado e que outro cliente vai levar a máquina. O comprador pressiona. O que você faz agora?$q$,
       $q$Uma boa resposta: mantém a análise de risco; leva ao gestor com as informações (o que confirmou e o que não confirmou); propõe alternativas (outro fornecedor, uma garantia bancária, pagamento por meio que dê proteção); deixa a decisão com quem tem a alçada, registrada; e não paga sem a aprovação formal.$q$
  from privado.desafio_situacoes s where s.funcao = 'financas'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'financas' and x.titulo = $q$Fornecedor pede adiantamento$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'financas', coalesce(max(s.numero), 0) + 1, $q$Nota de despesa alta$q$, $q$Jantar de|R$ 900.$q$,
       $q$Na prestação de contas de uma viagem, um gerente apresenta um jantar de R$ 900 para duas pessoas. A política da empresa permite até R$ 150 por pessoa por refeição. O que você faz?$q$,
       $q$Uma boa resposta: confere a política e a nota; pergunta ao gerente, com respeito, o contexto (era com um cliente? houve aprovação prévia?); se houver uma exceção aprovada por quem pode, segue; se não, reembolsa o valor dentro da política (R$ 300) e explica a diferença; não acusa ninguém; registra; e, se ele discordar, leva à aprovação do superior dele.$q$,
       'sugerida',
       $q$[{"texto": "Confiro a política e a nota", "faria": true, "porque": "A política define o que é reembolsado."}, {"texto": "Pergunto o contexto com respeito", "faria": true, "porque": "Pode ter sido um jantar com cliente, aprovado antes."}, {"texto": "Reembolso tudo, porque é gerente", "faria": false, "porque": "A política vale para todos os cargos."}, {"texto": "Reembolso o que a política permite e explico a diferença", "faria": true, "porque": "Clareza evita conflito."}, {"texto": "Comento com os colegas sobre o jantar caro", "faria": false, "porque": "Expor o colega é desrespeito."}]$q$::jsonb,
       $q$O gerente diz que o diretor aprovou de boca e fica bravo com você. O que você faz agora?$q$,
       $q$Uma boa resposta: mantém a calma; pede, com educação, a aprovação do diretor por escrito (um e-mail basta), como a política pede para exceções; explica que é para proteger o próprio gerente numa auditoria; quando a aprovação chegar, reembolsa; e registra.$q$
  from privado.desafio_situacoes s where s.funcao = 'financas'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'financas' and x.titulo = $q$Nota de despesa alta$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'financas', coalesce(max(s.numero), 0) + 1, $q$Imposto vencendo$q$, $q$O imposto|vence hoje.$q$,
       $q$Às 15h você percebe que a guia de um imposto de R$ 7 mil vence hoje e não foi paga. O responsável pelo pagamento está de férias e você não tem acesso ao banco. O que você faz?$q$,
       $q$Uma boa resposta: avisa o gestor na hora; descobre quem tem acesso ao banco para pagar hoje (o substituto, o sócio, o gestor); confere a guia (o valor, o código de barras, o vencimento); se não for possível pagar hoje, informa que o pagamento depois do vencimento tem multa e juros e prepara a guia atualizada; registra; e sugere uma agenda de vencimentos com alertas e um substituto com acesso nas férias.$q$,
       'sugerida',
       $q$[{"texto": "Aviso o gestor na hora", "faria": true, "porque": "Ainda dá tempo de alguém com acesso pagar."}, {"texto": "Descubro quem tem acesso para pagar hoje", "faria": true, "porque": "Achar quem pode pagar resolve o problema."}, {"texto": "Espero o responsável voltar das férias", "faria": false, "porque": "O atraso gera multa e juros."}, {"texto": "Peço a senha do banco do colega de férias", "faria": false, "porque": "Usar o acesso de outra pessoa é contra as regras de segurança."}, {"texto": "Sugiro uma agenda de vencimentos com alertas", "faria": true, "porque": "Prevenir evita que aconteça de novo."}]$q$::jsonb,
       $q$Ninguém consegue pagar hoje. O gestor diz que é culpa sua por não ter avisado antes. O que você faz agora?$q$,
       $q$Uma boa resposta: não discute nem se culpa sem motivo; foca na solução: prepara a guia com a multa e os juros para pagar amanhã cedo; mostra ao gestor, com calma, que a responsabilidade estava com o colega de férias e que você avisou assim que viu; propõe o substituto e a agenda de vencimentos; e registra.$q$
  from privado.desafio_situacoes s where s.funcao = 'financas'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'financas' and x.titulo = $q$Imposto vencendo$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'financas', coalesce(max(s.numero), 0) + 1, $q$Planilha de orçamento$q$, $q$Estourou|o orçamento.$q$,
       $q$Você acompanha o orçamento dos setores. Em outubro, o marketing já gastou 95% do orçamento do ano todo. O gerente de marketing pede para você "não mostrar ainda" no relatório da diretoria. O que você faz?$q$,
       $q$Uma boa resposta: não esconde o dado do relatório, porque a diretoria precisa da informação para decidir; conversa com o gerente de marketing antes de enviar, para entender os motivos e incluir a explicação dele no relatório; mostra também as previsões (quanto ainda vai gastar até dezembro); sugere soluções (remanejar verba, cortar ações, rever o retorno); e registra.$q$,
       'sugerida',
       $q$[{"texto": "Escondo o dado como o gerente pediu", "faria": false, "porque": "A diretoria decide mal sem a informação."}, {"texto": "Converso com o gerente para incluir a explicação dele", "faria": true, "porque": "O número com o contexto é mais justo e útil."}, {"texto": "Mostro a previsão de gastos até dezembro", "faria": true, "porque": "A diretoria precisa saber o tamanho do estouro."}, {"texto": "Sugiro soluções, como remanejar a verba", "faria": true, "porque": "O relatório ajuda mais quando traz caminhos."}, {"texto": "Destaco o estouro em vermelho para expor o gerente", "faria": false, "porque": "O objetivo é informar, não constranger."}]$q$::jsonb,
       $q$O gerente diz que o gasto alto trouxe 3 vezes mais vendas e que você não entende de marketing. O que você faz agora?$q$,
       $q$Uma boa resposta: pede os dados do retorno (as vendas atribuídas, o custo por cliente); inclui essa análise no relatório, junto com o gasto; reconhece o resultado, se os números confirmarem; e deixa a decisão de ampliar ou não o orçamento com a diretoria.$q$
  from privado.desafio_situacoes s where s.funcao = 'financas'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'financas' and x.titulo = $q$Planilha de orçamento$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'financas', coalesce(max(s.numero), 0) + 1, $q$Cartão corporativo$q$, $q$Usou|para si.$q$,
       $q$Na conferência da fatura do cartão corporativo, você vê compras de um funcionário em loja de roupas e num aplicativo de comida no fim de semana, sem relação com o trabalho. O que você faz?$q$,
       $q$Uma boa resposta: não acusa; separa as despesas e pergunta ao funcionário, com respeito e em particular, se houve um engano (às vezes a pessoa usa o cartão errado); segue a política do cartão corporativo (em geral, o funcionário reembolsa as despesas pessoais); registra; avisa o gestor dele; e, se as despesas pessoais se repetirem, a empresa avalia as medidas.$q$,
       'sugerida',
       $q$[{"texto": "Pergunto ao funcionário em particular, sem acusar", "faria": true, "porque": "Pode ter sido um engano de cartão."}, {"texto": "Mando o caso para todos os gestores", "faria": false, "porque": "Expor o funcionário antes de ouvir é injusto."}, {"texto": "Sigo a política: as despesas pessoais são reembolsadas", "faria": true, "porque": "A política define o caminho."}, {"texto": "Aviso o gestor dele", "faria": true, "porque": "O gestor acompanha o uso do cartão da equipe."}, {"texto": "Pago a fatura e não falo nada", "faria": false, "porque": "Dinheiro da empresa pagando despesa pessoal precisa ser corrigido."}]$q$::jsonb,
       $q$O funcionário diz que usa o cartão para despesas pessoais porque o salário dele atrasou e que vai devolver. O que você faz agora?$q$,
       $q$Uma boa resposta: escuta com respeito; explica que o reembolso precisa acontecer conforme a política; leva ao gestor e ao RH a situação (o atraso do salário dele precisa ser verificado); combina por escrito como e quando ele devolve; e registra.$q$
  from privado.desafio_situacoes s where s.funcao = 'financas'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'financas' and x.titulo = $q$Cartão corporativo$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'administrativo', coalesce(max(s.numero), 0) + 1, $q$Arquivo morto$q$, $q$Joga|tudo fora?$q$,
       $q$O gestor pede que você organize o arquivo morto do escritório e jogue fora tudo que tiver mais de 5 anos, para liberar a sala. Há contratos, documentos de funcionários e notas fiscais. O que você faz?$q$,
       $q$Uma boa resposta: não descarta por conta própria; levanta que tipos de documento existem; confere com o contador e o RH os prazos de guarda (documentos trabalhistas e previdenciários e alguns fiscais têm prazos maiores que 5 anos, e alguns devem ser guardados por muito tempo); separa o que pode ser descartado do que precisa ficar; descarta com segurança (fragmentação), porque há dados pessoais (LGPD); digitaliza o que fizer sentido; e registra o que foi descartado.$q$,
       'sugerida',
       $q$[{"texto": "Jogo tudo fora, porque o gestor mandou", "faria": false, "porque": "Alguns documentos precisam ser guardados por mais tempo."}, {"texto": "Confiro os prazos de guarda com o contador e o RH", "faria": true, "porque": "Cada tipo de documento tem um prazo."}, {"texto": "Descarto com fragmentação o que tem dados pessoais", "faria": true, "porque": "Documento com dados pessoais não vai inteiro para o lixo (LGPD)."}, {"texto": "Coloco os papéis no lixo da rua", "faria": false, "porque": "Qualquer pessoa pode pegar documentos com dados pessoais."}, {"texto": "Registro o que foi descartado", "faria": true, "porque": "O registro mostra o que foi feito e quando."}]$q$::jsonb,
       $q$Você acha, no meio dos papéis, uma pasta com exames médicos e atestados de funcionários antigos. O que você faz agora?$q$,
       $q$Uma boa resposta: trata como dado sensível (dados de saúde, LGPD); não lê além do necessário nem comenta; separa a pasta e entrega ao RH ou ao responsável pela saúde ocupacional, que decide a guarda (alguns documentos de saúde do trabalho têm prazos de guarda longos) ou o descarte seguro; e registra a entrega.$q$
  from privado.desafio_situacoes s where s.funcao = 'administrativo'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'administrativo' and x.titulo = $q$Arquivo morto$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'administrativo', coalesce(max(s.numero), 0) + 1, $q$Compra urgente$q$, $q$Compra|qualquer uma!$q$,
       $q$A impressora do escritório quebrou e o gestor pede para você comprar outra hoje, "qualquer uma". A empresa tem uma regra de três orçamentos para compras acima de R$ 1.000. O que você faz?$q$,
       $q$Uma boa resposta: pergunta o uso (quantas impressões por mês, se precisa de cor, scanner, rede) para não comprar errado; faz os três orçamentos rápido (lojas online e locais); considera o custo do toner ou da tinta, não só o preço da impressora; apresenta as opções ao gestor com uma recomendação; segue a regra de aprovação; e, se a urgência exigir, combina com quem aprova uma solução temporária (consertar, alugar, usar outra impressora).$q$,
       'sugerida',
       $q$[{"texto": "Pergunto o uso para não comprar errado", "faria": true, "porque": "Uma impressora errada custa mais no fim."}, {"texto": "Faço os três orçamentos rápido", "faria": true, "porque": "A regra existe e dá para cumprir no mesmo dia."}, {"texto": "Compro a primeira que achar, porque é urgente", "faria": false, "porque": "Pular a regra pode trazer problema e uma compra ruim."}, {"texto": "Comparo o custo do toner ou da tinta", "faria": true, "porque": "O custo de imprimir pesa mais que o preço da máquina."}, {"texto": "Compro a mais cara para não ter erro", "faria": false, "porque": "A mais cara pode ser mais do que o escritório precisa."}]$q$::jsonb,
       $q$O fornecedor mais barato oferece um "presente" para você se comprar com ele. O que você faz agora?$q$,
       $q$Uma boa resposta: recusa o presente com educação; registra a oferta; informa o gestor, conforme a política da empresa sobre brindes e conflito de interesse; escolhe o fornecedor pelos critérios (preço, prazo, garantia), não pelo presente; e mantém a transparência no processo.$q$
  from privado.desafio_situacoes s where s.funcao = 'administrativo'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'administrativo' and x.titulo = $q$Compra urgente$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'administrativo', coalesce(max(s.numero), 0) + 1, $q$Visita na recepção$q$, $q$Ele não|está na lista.$q$,
       $q$Na recepção do prédio comercial, um homem diz que tem reunião com o diretor da empresa do 5º andar, mas o nome dele não está na lista de visitantes e o diretor não atende. Ele está com pressa. O que você faz?$q$,
       $q$Uma boa resposta: recebe com educação; não libera a entrada sem a confirmação; liga para a secretária ou outra pessoa da empresa do 5º andar para confirmar; pede o documento para o cadastro, conforme a regra do prédio; oferece um lugar para ele esperar; se não confirmar, explica com educação que não pode liberar; e registra.$q$,
       'sugerida',
       $q$[{"texto": "Libero, porque ele parece ser importante", "faria": false, "porque": "Sem confirmação, qualquer pessoa pode entrar."}, {"texto": "Ligo para outra pessoa da empresa para confirmar", "faria": true, "porque": "A secretária ou um colega pode confirmar a reunião."}, {"texto": "Peço o documento para o cadastro", "faria": true, "porque": "O cadastro é a regra de segurança do prédio."}, {"texto": "Ofereço um lugar para ele esperar", "faria": true, "porque": "A espera fica mais confortável e educada."}, {"texto": "Peço para ele ir embora e voltar outro dia", "faria": false, "porque": "Dá para tentar confirmar antes de mandar embora."}]$q$::jsonb,
       $q$Ele fica nervoso, diz que vai perder um negócio grande e tenta passar pela catraca mesmo assim. O que você faz agora?$q$,
       $q$Uma boa resposta: mantém a calma e não entra em confronto físico; chama a segurança do prédio; repete, com firmeza e educação, que a entrada depende da confirmação; continua tentando a empresa; e registra o ocorrido.$q$
  from privado.desafio_situacoes s where s.funcao = 'administrativo'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'administrativo' and x.titulo = $q$Visita na recepção$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'administrativo', coalesce(max(s.numero), 0) + 1, $q$Ata da reunião$q$, $q$Quem|falou o quê?$q$,
       $q$Você secretaria a reunião mensal da diretoria. Depois, um diretor pede que você mude a ata para tirar uma fala dele, que acabou causando polêmica. A ata ainda não foi aprovada. O que você faz?$q$,
       $q$Uma boa resposta: entende que a ata deve registrar fielmente o que foi decidido e dito de relevante; explica com respeito que não pode alterar o conteúdo por pedido individual; mostra o caminho certo: ele pode pedir a correção na aprovação da ata, para os outros participantes concordarem, ou registrar um esclarecimento; mantém a versão original guardada; e registra o pedido.$q$,
       'sugerida',
       $q$[{"texto": "Tiro a fala, porque a ata ainda não foi aprovada", "faria": false, "porque": "A ata precisa registrar o que aconteceu. Alterar por pedido individual compromete o registro."}, {"texto": "Explico que a correção é pedida na aprovação da ata", "faria": true, "porque": "Assim todos os participantes concordam com a mudança."}, {"texto": "Sugiro registrar um esclarecimento dele", "faria": true, "porque": "Ele explica a fala sem apagar o que foi dito."}, {"texto": "Guardo a versão original", "faria": true, "porque": "O registro original protege você e a empresa."}, {"texto": "Conto para os outros diretores que ele pediu para mudar", "faria": false, "porque": "O pedido pode ser tratado com discrição pelo caminho certo."}]$q$::jsonb,
       $q$O diretor insiste e diz que é o seu superior. O que você faz agora?$q$,
       $q$Uma boa resposta: mantém o respeito; repete que a mudança deve ser aprovada na próxima reunião, pelos participantes; leva a questão ao presidente da reunião ou a quem preside a diretoria, se necessário; registra a orientação recebida; e não altera sozinho o conteúdo.$q$
  from privado.desafio_situacoes s where s.funcao = 'administrativo'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'administrativo' and x.titulo = $q$Ata da reunião$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'administrativo', coalesce(max(s.numero), 0) + 1, $q$Mudança de escritório$q$, $q$Mudamos|na sexta.$q$,
       $q$A empresa vai mudar de escritório na sexta, e você é responsável pela organização. Na quarta, descobre que a internet no endereço novo só será instalada na segunda. O que você faz?$q$,
       $q$Uma boa resposta: avisa o gestor na hora; tenta antecipar a instalação com a operadora (explicar a urgência, pedir a ouvidoria) ou outra operadora; propõe soluções temporárias (roteadores 4G/5G, trabalho remoto na segunda até a internet chegar, manter o escritório antigo por mais alguns dias se o contrato permitir); comunica a equipe com clareza; e registra.$q$,
       'sugerida',
       $q$[{"texto": "Aviso o gestor na hora", "faria": true, "porque": "Quanto antes ele souber, mais opções existem."}, {"texto": "Peço à operadora para antecipar a instalação", "faria": true, "porque": "Às vezes, explicando a urgência, dá para adiantar."}, {"texto": "Proponho roteadores 4G ou trabalho remoto até a internet chegar", "faria": true, "porque": "O trabalho segue sem parar."}, {"texto": "Não falo nada e espero dar certo", "faria": false, "porque": "Na segunda, a equipe chega sem internet e sem plano."}, {"texto": "Comunico a equipe com clareza", "faria": true, "porque": "Cada um se organiza com antecedência."}]$q$::jsonb,
       $q$Na segunda, a operadora não aparece e a equipe toda está sem internet. O que você faz agora?$q$,
       $q$Uma boa resposta: põe em prática o plano B (os roteadores móveis, o trabalho remoto); registra a reclamação na operadora (com o protocolo) e na ouvidoria; mantém a equipe informada; mede o prejuízo, se houver, para a empresa avaliar o que fazer com a operadora; e cobra uma nova data.$q$
  from privado.desafio_situacoes s where s.funcao = 'administrativo'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'administrativo' and x.titulo = $q$Mudança de escritório$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'administrativo', coalesce(max(s.numero), 0) + 1, $q$Fornecedor de limpeza$q$, $q$O banheiro|está sujo.$q$,
       $q$Vários funcionários reclamam que os banheiros do escritório estão sujos e sem papel. A limpeza é terceirizada. A faxineira diz que ela sozinha não dá conta de três andares. O que você faz?$q$,
       $q$Uma boa resposta: verifica a situação pessoalmente; conversa com a faxineira com respeito, sem culpá-la, para entender a rotina; aciona a empresa terceirizada, pelo contrato, informando o problema e pedindo a solução (mais uma pessoa, a escala, o abastecimento); confere o que o contrato prevê; acompanha a melhora; e avisa os funcionários do que está sendo feito.$q$,
       'sugerida',
       $q$[{"texto": "Confiro a situação pessoalmente", "faria": true, "porque": "Ver de perto ajuda a entender o problema."}, {"texto": "Brigo com a faxineira na frente de todos", "faria": false, "porque": "Ela pode estar sobrecarregada. E a gestão do contrato é com a empresa."}, {"texto": "Aciono a empresa terceirizada, pelo contrato", "faria": true, "porque": "Quem organiza a equipe dela é a empresa contratada."}, {"texto": "Confiro o que o contrato prevê", "faria": true, "porque": "O contrato diz o que a empresa deve entregar."}, {"texto": "Peço aos funcionários para limparem o banheiro", "faria": false, "porque": "Não é a função deles, e o problema continua."}]$q$::jsonb,
       $q$A empresa terceirizada diz que, para mais uma pessoa, o contrato fica 40% mais caro. O gestor não quer pagar. O que você faz agora?$q$,
       $q$Uma boa resposta: busca soluções no meio do caminho (rever a escala, priorizar os banheiros, abastecimento por outra pessoa, ajustar o horário); faz orçamentos com outras empresas; apresenta ao gestor as opções e o impacto (saúde, imagem, reclamações); e registra a decisão.$q$
  from privado.desafio_situacoes s where s.funcao = 'administrativo'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'administrativo' and x.titulo = $q$Fornecedor de limpeza$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'administrativo', coalesce(max(s.numero), 0) + 1, $q$Dados no e-mail errado$q$, $q$Mandei|para a pessoa|errada.$q$,
       $q$Você manda por e-mail a planilha de salários dos funcionários para o contador, mas percebe que, no automático do e-mail, foi para um cliente com o mesmo nome. O que você faz?$q$,
       $q$Uma boa resposta: tenta cancelar o envio, se o e-mail permitir; avisa o gestor na hora; escreve ao cliente pedindo, com educação, que apague o e-mail e a planilha sem abrir e confirme; registra o que aconteceu; a empresa avalia com o encarregado de dados se o incidente precisa ser comunicado (LGPD, art. 48); manda a planilha ao contador certo; e passa a conferir o destinatário antes de enviar.$q$,
       'sugerida',
       $q$[{"texto": "Tento cancelar o envio, se o e-mail permitir", "faria": true, "porque": "Alguns sistemas permitem cancelar nos primeiros segundos."}, {"texto": "Fico quieto, porque o cliente talvez nem abra", "faria": false, "porque": "Salários são dados pessoais. A empresa precisa agir."}, {"texto": "Peço ao cliente que apague e confirme", "faria": true, "porque": "Pedir a exclusão diminui o risco."}, {"texto": "Aviso o gestor e registro o incidente", "faria": true, "porque": "A empresa avalia o que fazer, inclusive pela LGPD."}, {"texto": "Mando outro e-mail para todo mundo pedindo desculpas", "faria": false, "porque": "Espalha o problema para mais gente."}]$q$::jsonb,
       $q$O cliente responde que já abriu a planilha e comenta que achou os salários baixos. O que você faz agora?$q$,
       $q$Uma boa resposta: não discute os salários; agradece a resposta e pede de novo que ele apague e confirme por escrito; avisa o gestor e o encarregado de dados, que avaliam a comunicação aos funcionários e à ANPD, se houver risco relevante; registra; e protege melhor os próximos envios (senha no arquivo, conferência do destinatário).$q$
  from privado.desafio_situacoes s where s.funcao = 'administrativo'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'administrativo' and x.titulo = $q$Dados no e-mail errado$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'administrativo', coalesce(max(s.numero), 0) + 1, $q$Reunião sem pauta$q$, $q$Reunião|de novo?$q$,
       $q$O seu gestor marca reuniões de 2 horas toda semana, sem pauta, e a equipe reclama que perde tempo e atrasa o trabalho. Você organiza a agenda dele. O que você faz?$q$,
       $q$Uma boa resposta: leva o assunto ao gestor com respeito e com uma proposta, não com uma reclamação: enviar a pauta antes, definir o tempo de cada assunto, terminar com as decisões e os responsáveis, e trocar parte das reuniões por um resumo por escrito; oferece preparar a pauta e a ata; testa por algumas semanas; e mede se o tempo diminuiu.$q$,
       'sugerida',
       $q$[{"texto": "Proponho uma pauta enviada antes de cada reunião", "faria": true, "porque": "Com pauta, a reunião fica mais curta e útil."}, {"texto": "Reclamo do gestor para a equipe", "faria": false, "porque": "Falar mal pelas costas não muda nada e cria clima ruim."}, {"texto": "Ofereço preparar a pauta e a ata", "faria": true, "porque": "Você ajuda a resolver, não só aponta o problema."}, {"texto": "Cancelo as reuniões sem falar com ele", "faria": false, "porque": "Decidir pela agenda dele sem combinar não é seu papel."}, {"texto": "Sugiro terminar com as decisões e os responsáveis", "faria": true, "porque": "Assim a reunião vira ação."}]$q$::jsonb,
       $q$O gestor gosta da ideia, mas pede que você fale com a equipe que as reclamações precisam parar. O que você faz agora?$q$,
       $q$Uma boa resposta: comunica à equipe as mudanças (a pauta, o tempo, a ata) de forma positiva; explica que a ideia veio das sugestões deles; abre espaço para novas sugestões pelo canal certo; e não usa a conversa para repreender ninguém.$q$
  from privado.desafio_situacoes s where s.funcao = 'administrativo'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'administrativo' and x.titulo = $q$Reunião sem pauta$q$);

insert into privado.desafio_situacoes (funcao, numero, titulo, cartaz, texto, referencia, estado, cartas, extra,
                                       extra_referencia)
select 'administrativo', coalesce(max(s.numero), 0) + 1, $q$Contrato vencendo$q$, $q$O contrato|venceu.$q$,
       $q$Você controla os contratos da empresa e percebe que o contrato de aluguel do galpão venceu há 20 dias e não foi renovado. O proprietário ainda não falou nada. O que você faz?$q$,
       $q$Uma boa resposta: avisa o gestor na hora; confere o contrato (se há renovação automática, a regra para o fim do prazo, o reajuste); entende que, na locação comercial, se o inquilino continua no imóvel por mais de 30 dias depois do fim do prazo, sem oposição do proprietário, a locação se prorroga por prazo indeterminado nas mesmas condições (Lei 8.245/1991, art. 56, parágrafo único), o que deixa a empresa mais vulnerável; recomenda negociar e assinar a renovação; e cria um controle de vencimentos com alertas de 90 dias.$q$,
       'sugerida',
       $q$[{"texto": "Aviso o gestor na hora", "faria": true, "porque": "A decisão sobre a renovação é dele."}, {"texto": "Confiro o contrato e a regra para o fim do prazo", "faria": true, "porque": "O contrato pode ter renovação automática ou outra regra."}, {"texto": "Espero o proprietário falar alguma coisa", "faria": false, "porque": "Sem contrato renovado, a empresa fica mais exposta."}, {"texto": "Recomendo negociar e assinar a renovação", "faria": true, "porque": "Um contrato em dia dá segurança para a empresa."}, {"texto": "Crio um controle de vencimentos com alertas", "faria": true, "porque": "O alerta evita esquecer de novo."}]$q$::jsonb,
       $q$O proprietário liga dizendo que quer o galpão de volta em 30 dias, porque vendeu o imóvel. O que você faz agora?$q$,
       $q$Uma boa resposta: avisa o gestor na hora; pede ao proprietário a comunicação por escrito; leva ao advogado da empresa, porque há regras para a retomada do imóvel e para a venda do imóvel alugado (inclusive o direito de preferência do inquilino na compra, Lei 8.245/1991, art. 27); começa a levantar alternativas de imóvel; e registra tudo.$q$
  from privado.desafio_situacoes s where s.funcao = 'administrativo'
having not exists (select 1 from privado.desafio_situacoes x where x.funcao = 'administrativo' and x.titulo = $q$Contrato vencendo$q$);

select privado.migracao_aplicada('20280110130000_desafio_lote_2b');
