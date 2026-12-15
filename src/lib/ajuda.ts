import { CIDADES, emLista, LIMITES_CONTA } from "./constantes";
import type { TipoConta } from "./tipos";
import { ONDE_FUNCIONA } from "@/lib/pracas";
import { jeitosDeEntrar } from "./login-social";
import { GRATIS_PADRAO } from "./recursos-pagos";

// Página de ajuda (/ajuda) e o que o assistente sabe sobre o Publike.
// Mudou como algo funciona? Mude aqui: a página e o assistente leem daqui.

export type PerguntaAjuda = { p: string; r: string };
export type TemaAjuda = { id: string; titulo: string; perguntas: PerguntaAjuda[] };

export const TEMAS_AJUDA: TemaAjuda[] = [
  {
    id: "comecar",
    titulo: "Começando",
    perguntas: [
      {
        p: "O que é o Publike?",
        r: `Uma ferramenta do povo para gerar emprego. Tem vagas com carteira, diárias, freelances e profissionais que prestam serviço, organizados pela distância e pelo tempo de ônibus de casa. Quem precisa publica, quem faz curte. Deu match, vocês conversam pelo WhatsApp.`,
      },
      {
        p: "É grátis mesmo?",
        r: "Sim. Publicar, curtir e conversar é de graça para quem procura trabalho, para quem presta serviço e para empresas de qualquer tamanho. Ninguém pode cobrar para você conseguir trabalho, nem pelo Publike nem fora dele. A página “É grátis”, no rodapé, explica os limites e como o Publike se mantém.",
      },
      {
        p: "Posso falar com o Publike pelo WhatsApp?",
        r: "Pode. Escreva ou mande um áudio para o WhatsApp oficial do Publike, (62) 98477-1907: a resposta chega na hora, com o que é o Publike, como se candidatar e como publicar uma vaga. Conte o que você faz e o bairro onde mora (ou mande a sua localização), que chegam as vagas no ar perto de você. Para falar com uma pessoa da equipe, toque em “Falar com a equipe” ou peça na conversa: alguém responde por ali no horário comercial, nos dias úteis. Quando a equipe assume a conversa, você recebe o aviso, e cada mensagem dela começa com “Equipe do Publike”; quando ela devolve, o aviso diz que o atendimento automático voltou. Para denunciar uma vaga, uma empresa ou uma pessoa, escreva “denunciar”. O Publike nunca pede documento, senha, código de SMS nem dinheiro pelo WhatsApp.",
      },
      {
        p: "Funciona em quais cidades?",
        r: `Em ${ONDE_FUNCIONA}: ${emLista(CIDADES)}.`,
      },
      {
        p: "Como eu entro? Precisa de senha?",
        r: "Não precisa de senha. Toque em Entrar e use um dos jeitos que aparecem na tela: receber um link no e-mail ou entrar com a conta do Google, do Facebook ou do LinkedIn. O link do e-mail funciona uma vez só, por pouco tempo, e pode ser aberto em qualquer navegador ou celular.",
      },
      {
        p: "Dá para instalar o Publike no celular?",
        r: "Dá, e sem loja de aplicativos. Toque em “Instalar app” (no alto da tela ou no menu da sua conta): o Publike vai para a tela inicial do celular ou do computador e abre como um app, com os avisos chegando no celular.",
      },
      {
        p: "O link de entrar não chegou. E agora?",
        r: "Confira a caixa de spam e as abas Promoções ou Atualizações. O e-mail vem de nao-responda@publike.org. Se passar alguns minutos, peça outro link na tela de entrar. Se o link disser que venceu ou já foi usado, é só pedir um novo.",
      },
    ],
  },
  {
    id: "procurar",
    titulo: "Para quem procura trabalho",
    perguntas: [
      {
        p: "O que é a conquista?",
        r: "Uns dias depois de um match numa vaga, o Publike pergunta: “Deu certo? Você começou a trabalhar lá?”. Se você começou, toque em “Comecei!” e escolha se quer mostrar. Mostrando, aparece no feed de quem está perto o seu primeiro nome com a inicial, a vaga e a empresa, e as pessoas podem dar os parabéns. Quando a empresa confirma, a conquista ganha o selo “Confirmado pela empresa”. Dá para tirar quando quiser, e “Só para mim” não mostra nada. Se ainda não começou, toque em “Ainda não”: a gente pergunta de novo em uma semana.",
      },
      {
        p: "Como comento numa vaga?",
        r: "No próprio feed: embaixo de cada vaga, toque em “Comentar” (ou no número de comentários). A conversa abre ali mesmo: escreva a dúvida (horário, transporte, se precisa de experiência) e toque em Comentar. Na lista de Vagas, o botão dos comentários abre a conversa numa janela, e na página da vaga ela fica embaixo da descrição. Quem publicou recebe o aviso e responde ali mesmo, para todo mundo ver, e você recebe um aviso quando responderem. Comentário não é candidatura: para a empresa receber seu currículo, toque em Curtir. Não escreva telefone, e-mail ou link: o contato aparece quando der match. Dá para editar até 15 minutos depois e apagar quando quiser.",
      },
      {
        p: "Como indico uma vaga para o e-mail de um amigo?",
        r: "No feed, embaixo da vaga, toque em “Indicar” (na página da vaga, no quadro “Conhece quem faria essa vaga?”, em “Mandar por e-mail”). Escreva o e-mail do seu amigo e, se quiser, o nome dele, e toque em “Mandar indicação”. O Publike manda a vaga em seu nome, sem recado. Se ele já tiver conta, a indicação chega também no sino e no celular dele. Se não tiver, o e-mail traz um link: ele cria a conta em um toque, com o Google ou com o próprio e-mail, e chega na vaga. Quando ele se candidata, a empresa vê que foi indicação sua. Você não vê se ele se candidatou. São até 10 indicações por dia, e a mesma pessoa recebe no máximo 3 indicações por mês.",
      },
      {
        p: "Recebi uma vaga indicada por e-mail. O que faço?",
        r: "Abra o link do e-mail. Se você ainda não tem conta, crie em um toque: com o Google, a conta fica pronta na hora; com o e-mail, chega um link de entrar, e você entra sozinho, já na vaga. Depois, toque em Curtir para se candidatar: é grátis, e a empresa vê que foi indicação. Não conhece quem indicou ou não quer receber indicações? Toque em “Parar de receber” no fim do e-mail: ninguém consegue indicar vagas para o seu e-mail de novo.",
      },
      {
        p: "Como acho vagas perto de mim?",
        r: "Na tela inicial, o Publike pede sua localização e mostra primeiro o que está perto, com um marcador “Você” no mapa. Também dá para tocar em “Onde você mora?” e informar o bairro ou o CEP de casa, ou em “Perto de mim”. Dá para ver em lista, grade, blocos ou no mapa (no computador, também em “Lista + detalhes”, com a vaga aberta ao lado da lista; os botões ficam em “Ver como”) e filtrar por área, tipo de contratação, distância, tempo de ônibus e “Começa já”, para quem precisa começar logo.",
      },
      {
        p: "Para que serve o CEP de casa?",
        r: "Com o CEP de casa, cada vaga mostra a distância e o tempo de ônibus, e dá para buscar só o que fica a até 30 minutos, por exemplo. Ninguém vê seu CEP: guardamos só um ponto arredondado, de uns 300 metros.",
      },
      {
        p: "O que é o Descobrir?",
        r: "É um jeito rápido de ver vagas, uma de cada vez: deslize para o lado para pular ou curtir. As vagas que combinam com o que você procura, no seu bairro, e as que estão em alta aparecem primeiro. Fica no menu de quem entrou e procura trabalho (no celular, na barra de baixo).",
      },
      {
        p: "Como me candidato a uma vaga?",
        r: "Abra a vaga e toque em Curtir: no Publike, curtir a vaga é se candidatar. Quem publicou vê seu perfil e a sua mensagem. Se aceitar você, dá match e vocês conversam pelo chat do Publike ou pelo WhatsApp.",
      },
      {
        p: "Como guardo uma vaga para ver depois?",
        r: "Toque na estrela (Salvar) no cartão ou na página da vaga. As salvas ficam em “Vagas salvas”, no menu da sua conta. Salvar não é se candidatar: para se candidatar, curta a vaga.",
      },
      {
        p: "Como fico sabendo das vagas novas?",
        r: "Na lista de vagas, toque em “Me avise de vagas assim”: o Publike guarda a busca (palavra, área, contratação, turno e distância) e avisa quando entrar uma vaga nova que bate. Ao curtir uma vaga, o aviso de vagas parecidas perto de você também liga sozinho. Para ver ou parar os avisos, abra o painel, em “Avisos e seguindo”.",
      },
      {
        p: "Não tenho currículo. Como faço?",
        r: "Em Currículo (no menu da sua conta), conte em voz alta o que você faz e o Publike preenche o currículo para você, ou mande o PDF ou a foto do que já tem. Precisa de uma folha para imprimir ou mandar por e-mail? O Currículo simples (/curriculo-simples) é grátis: preencha, escolha o modelo e baixe em PDF.",
      },
      {
        p: "O que é o % de match?",
        r: "Com o currículo preenchido, cada vaga mostra o seu % de match: o quanto você combina com o que ela pede. A experiência na função vale mais: conta o trabalho, uma área parecida, o que você estudou, um curso ou uma habilidade dela. Nas vagas de entrada, que aceitam quem está começando, quem não tem experiência fica em até 79%. Se falta a escolaridade, a CNH ou o horário que a vaga pede, o % vai até 45%. Em “Vagas que combinam” aparecem as de 70% ou mais, da que mais combina para a que menos combina.",
      },
      {
        p: "A empresa pediu um teste, um vídeo ou para escolher o horário. Como funciona?",
        r: "Depois de curtir, o que a empresa pedir aparece na página da vaga e no seu painel. Teste Prático: um teste de uns 10 minutos pelo celular, para mostrar que você sabe o serviço. Entrevista em vídeo: você grava as respostas pelo celular, na hora que puder, até o prazo que a empresa deu. Horário da entrevista: a empresa oferece os horários livres e você escolhe o que cabe no seu dia, com lembrete na véspera.",
      },
      {
        p: "Fui chamado para um mutirão de entrevistas. Como funciona?",
        r: "Mutirão é um dia de entrevistas em que a empresa contrata várias pessoas de uma vez. O convite chega no sino e por e-mail: abra, veja o dia, o endereço e as vagas, e escolha um horário que ainda tem lugar. A entrevista já fica confirmada, e o lembrete chega na véspera. Para trocar, é só tocar em outro horário; se não puder ir, toque em “Não posso ir”, e o lugar fica para outra pessoa. Ir é grátis: ninguém pode cobrar nada de você para participar.",
      },
      {
        p: "Recebi um convite automático para uma vaga. O que é?",
        r: "Algumas empresas ligam o convite automático: quando o seu currículo combina com a vaga, o convite chega sozinho, com o recado da empresa. Você vê a vaga e decide se curte; o seu contato só aparece no match. Você recebe no máximo 2 convites automáticos por semana. Não quer receber? Em Preferências, desligue “Convites automáticos de empresas”. Os convites que a empresa manda à mão continuam chegando.",
      },
      {
        p: "Como sei em que pé está a minha candidatura?",
        r: "No painel, em Candidaturas, cada vaga mostra a etapa (em análise, entrevista, contratado) e chega um aviso a cada mudança. Se a vaga não seguir com você, o Publike avisa e mostra vagas parecidas perto.",
      },
      {
        p: "O Publike tem ferramentas grátis?",
        r: "Tem: a calculadora de rescisão (/calculadora-rescisao), o “Tenho direito?” do seguro-desemprego, com parcelas, valor e prazo (/seguro-desemprego), e o Currículo simples em PDF (/curriculo-simples). Com o currículo preenchido, a tela do Currículo mostra também a faixa de salário da sua função na sua cidade, que só você vê.",
      },
      {
        p: "Posso enviar o currículo que já tenho?",
        r: "Pode. Em “Meu currículo”, toque em “Enviar PDF” ou em “Foto do currículo” (até 3 fotos, uma por página). A IA lê e preenche os campos: profissão, habilidades, estudos, experiências, cursos e CNH. Confira, complete o que faltar e toque em “Salvar currículo”: nada é salvo antes disso. Telefone, e-mail e endereço não entram nos campos. O PDF fica anexado ao currículo (dá para tirar); as fotos não ficam guardadas.",
      },
      {
        p: "Recebi um link de convite para uma vaga. É seguro?",
        r: "É o convite de quem recebeu o seu currículo por fora (pelo WhatsApp, por e-mail ou em mãos) e quer chamar você pelo Publike. Abra o link, entre com o seu celular, confira o currículo que veio pronto e aceite: aí dá match e o WhatsApp dos dois aparece. Se não quiser, toque em “Não tenho interesse”: o que foi lido do seu currículo sai do convite. O Publike nunca cobra nada de quem procura trabalho.",
      },
      {
        p: "O que é “Seu jeito de trabalhar”?",
        r: "É uma parte opcional embaixo do currículo: para cada coisa do dia a dia (atender o público, trabalhar em pé, carregar peso, ritmo corrido ou tranquilo, em equipe ou sozinho, na rua ou num lugar fixo, viajar), você marca se gosta ou se prefere evitar, ou deixa em branco. Não é teste: não tem certo nem errado. As empresas veem junto do currículo e, quando a vaga diz como é o dia a dia, o match mostra o que combina. Isso não muda a % e não elimina ninguém. Os horários que você pode ficam em “Disponibilidade”.",
      },
      {
        p: "Quem vê meu currículo?",
        r: "Preencha “Meu currículo” uma vez. Ao salvar, ele aparece para as empresas da sua cidade, que podem convidar você, e um resumo aparece na aba Talentos da busca e no seu perfil: com o nome encurtado e sem telefone, e-mail nem o PDF. O contato só sai se você curtir a vaga e der match. Prefere não aparecer? No fim da página do currículo, desligue “Deixar as empresas me encontrarem” ou “Aparecer na aba Talentos”. Quem anunciou uma vaga que você curtiu vê o currículo enquanto a curtida existir. Se a vaga pede currículo, o match sai quando o seu chegar: se aceitarem você antes, chega um aviso para mandar.",
      },
      {
        p: "Dá para saber quem viu meu perfil?",
        r: "Dá. No menu da sua conta, em “Quem viu seu perfil”, aparecem as empresas e as pessoas que abriram seu perfil, seu currículo ou sua candidatura nos últimos 30 dias. Quando uma empresa vê, chega um aviso no sino; as outras visitas viram um resumo por dia. Do mesmo jeito, quem você visita fica sabendo. Prefere não aparecer? Ligue “Navegar sem aparecer” no fim da página: aí você também não vê o nome das pessoas que visitaram você (as empresas aparecem sempre).",
      },
      {
        p: "O que é a aba Talentos?",
        r: "É a vitrine de quem procura trabalho, ao lado das abas Vagas e Serviços. Aparece quem salvou o currículo e não desligou “Aparecer na aba Talentos”. Quem visita vê um resumo: o nome encurtado (Maria S.), o bairro, o que a pessoa faz, as habilidades, os cursos e os cargos, sem o nome das empresas. Empresas, comércios e agências que entraram na conta veem o currículo completo e podem pedir conexão com você (mesmo sem vaga aberta) ou convidar para uma vaga. Telefone, e-mail e o PDF ficam escondidos, e a aba fica fora do Google. O contato aparece se você aceitar a conexão ou der match numa vaga e, se você liberou, no pedido de conexão de uma empresa com plano (veja abaixo).",
      },
      {
        p: "Quem vê o meu WhatsApp e o meu e-mail?",
        r: "A empresa de um match numa vaga, quem tem uma conexão aceita com você e, se você liberou, a empresa, comércio ou agência com plano do Publike que pedir conexão com você: ela vê o seu contato na hora, sem esperar o seu sim, e pode te chamar no WhatsApp, por e-mail ou pela conversa. Você recebe um aviso dizendo quem foi e vê o contato dela também. Para escolher, em Meu currículo, no fim da página, ligue ou desligue “Mostrar meu WhatsApp e e-mail às empresas com plano”. Quem já estava no Publike e não escolheu passa a mostrar a partir de 23/11/2026.",
      },
      {
        p: "Posso me conectar com uma empresa sem ter vaga aberta?",
        r: "Pode. Na página da empresa, comércio ou agência, toque em Conectar e, se quiser, mande um recado (sem telefone nem e-mail). Se aceitarem, aparecem o WhatsApp e o e-mail dos dois e vocês conversam pelo Publike, em Conversas. Para pedir, você precisa aparecer na aba Talentos: assim a empresa vê o seu currículo. As empresas também podem pedir conexão com você; aceite ou recuse em Conexões. Qualquer um desfaz quando quiser.",
      },
      {
        p: "O que é “banco de reserva” numa vaga?",
        r: "É a vaga que a empresa deixa sempre aberta, para funções que precisam de gente com frequência. Ao se candidatar, você entra na reserva: a empresa vê a fila e, quando abre a vaga, chama as primeiras pessoas. Aí chega o aviso “abriu a vaga: ainda tem interesse?”; toque em “Tenho interesse” na página da vaga e você vira candidato, como em qualquer vaga. Em Minhas candidaturas aparece “Na reserva”. Se não procurar mais, toque em “Sair da reserva”.",
      },
      {
        p: "Presto serviço (diarista, pedreiro, manicure…). Como apareço?",
        r: "Monte sua vitrine em “Meus serviços”: o que você faz, o preço, fotos dos trabalhos e onde atende. Quando alguém quiser contratar, chega um aviso. Aceitou, deu match. Os serviços ficam 90 dias no ar, e salvar de novo renova.",
      },
      {
        p: "O que é a Comunidade?",
        r: "É onde ficam as dúvidas de trabalho respondidas por quem é da área: direitos, entrevista, escala, golpe, primeiro emprego e o dia a dia de cada função. Qualquer pessoa lê, mesmo sem conta. Para perguntar, entre e toque em “Fazer uma pergunta”: ela aparece sem o seu nome, e você recebe um aviso quando alguém responder. Quem responde são as Referências, que têm 2 anos ou mais na área pelo currículo, e a equipe do Publike. Tem 2 anos ou mais numa área? Conte no currículo e você também responde. O Desafio da semana fica lá dentro.",
      },
    ],
  },
  {
    id: "contratar",
    titulo: "Para quem contrata",
    perguntas: [
      {
        p: "O que é impulsionar a vaga?",
        r: "Sua vaga entra no quadro “Vagas impulsionadas na região”, no alto das páginas de vagas da cidade, da busca e da linha do tempo, e num espaço patrocinado no meio da busca. As páginas de vagas são para onde o anúncio do Publike no Google leva quem procura emprego. Você escolhe quantos candidatos quer, e só conta quem curtir a vaga depois de chegar pelo destaque (quem curte e desfaz não conta). Chegou o último, o pacote acaba e você recebe o aviso; no máximo, ele fica 30 dias. O que não chegar vira saldo para usar em outra vaga, por 90 dias, e você pode parar quando quiser. Na vaga, toque em Impulsionar para ver se já está à venda para a sua conta. Fora do quadro e do espaço patrocinado, a lista do Publike não muda: as outras vagas aparecem na ordem de sempre.",
      },
      {
        p: "Um candidato disse que começou a trabalhar. O que faço?",
        r: "Uns dias depois do match, o Publike pergunta ao candidato se ele começou. Se ele disser que sim, você recebe o aviso e vê no Hoje e no painel da vaga: “Confirmar” leva a pessoa para Contratado no quadro e põe o selo “Confirmado pela empresa” na conquista dela. “Não é verdade” tira a conquista do Publike. Conquista confirmada mostra para quem procura trabalho que vocês contratam pelo Publike.",
      },
      {
        p: "Como acho gente pela aba Talentos?",
        r: "Na busca, toque em Talentos: aparece quem procura trabalho na região e escolheu aparecer, com o que faz, a experiência e as habilidades. Filtre pelo cargo, por uma habilidade ou pela cidade. Entrando com a conta da empresa, comércio ou agência, você abre o currículo completo, pede conexão (mesmo sem vaga aberta) ou convida a pessoa para uma vaga sua no ar. No convite, ela vê a vaga e decide se curte; o contato aparece no match. Com um plano (ou nos 15 dias grátis), o pedido de conexão já mostra o WhatsApp e o e-mail da pessoa e abre a conversa, sem esperar o aceite, se ela deixou: até 30 contatos a cada 24 horas (5 no teste). Na busca, dá para combinar palavras: “caixa OU atendente” acha qualquer uma das duas, a frase entre aspas (“\"auxiliar administrativo\"”) acha a frase inteira e o sinal de menos (“-motorista”) tira quem tem essa palavra; palavras soltas acham quem tem todas. Quem contrata salva a busca (“Salvar esta busca”, até 20) e pode ligar o aviso da semana, que conta os talentos novos que batem com ela.",
      },
      {
        p: "Minha vaga aparece em outros sites?",
        r: "Aparece no Google Vagas, que o Publike avisa na hora em que a vaga entra no ar. O Publike também tem um arquivo com as vagas no ar para outros sites de vagas lerem; cada site entra quando confirma que lê, e aí ele aparece na sua vaga, em “Aparece em”. Quem se candidata por lá cai na sua caixa de candidatos, como sempre, e os Resultados mostram de onde a pessoa veio. Não quer? Em Página de vagas, desligue “Suas vagas em outros sites”: elas ficam só no Publike e no Google.",
      },
      {
        p: "Onde mudo o jeito da minha empresa de contratar?",
        r: "No painel, em Configurações. Em Processo, escolha um jeito pronto (Simples, Com entrevista ou Completo) ou ligue só as regras que quiser: contratar só depois da entrevista, só com a proposta aceita, o teste da vaga antes da entrevista e pedir o motivo ao tirar alguém do processo. Ali também ficam as etapas do quadro e o retorno a quem não seguiu. Em Candidatura, como as vagas novas começam (currículo, contato direto, perguntas e teste). Em Entrevistas e mensagens, os horários livres e as mensagens prontas. Em Contratação, como a proposta começa e a lista de documentos. Só quem administra a conta muda; a equipe vê.",
      },
      {
        p: "E se eu precisar pular uma etapa obrigatória?",
        r: "Com uma regra ligada em Configurações › Processo, o botão diz o que falta, como “Falta a entrevista”. Quem administra a conta pode pular, dizendo o motivo (por exemplo, “contratei por telefone”), e a Trilha da vaga mostra o pulo. A equipe não pula: pede a quem administra.",
      },
      {
        p: "Como recebo os documentos de quem contratei?",
        r: "Na proposta, marque o que a pessoa precisa mandar (confira a lista com o seu contador; dá para pôr outro item). Depois que ela aceita, a página da proposta mostra “Mandar os documentos”: em cada item, ela manda a foto ou o PDF pelo celular, ou marca que vai levar no primeiro dia. Na ficha do candidato, no quadro, em Contratados e no Hoje, você vê “Documentos: 7 de 9”, baixa tudo num .zip para o contador e marca “Entregue ao contador”. Se faltar algo 2 dias antes do primeiro dia, a pessoa recebe um lembrete. Os arquivos somem do Publike 7 dias depois da entrega ou 30 dias depois do primeiro dia. Nenhuma IA lê os documentos. A lista não aceita atestado de gravidez ou de esterilização, proibidos por lei.",
      },
      {
        p: "Como funcionam os comentários nas minhas vagas?",
        r: "Quem vê a vaga pode comentar, embaixo da descrição. Você recebe o aviso no sino e no celular (por e-mail, no máximo um por dia) e os comentários sem resposta aparecem no Hoje. Toque em Responder: a resposta fica em destaque, com o selo “Quem publicou”, e quem tinha a mesma dúvida já vê. Comentário com ofensa, cobrança ou discriminação não vai ao ar. Você pode esconder um comentário da sua vaga (a moderação continua vendo) e desligar os comentários no fim da seção. Lembre que a sua resposta também segue as regras: nada de “só para homens” ou idade máxima.",
      },
      {
        p: "Como peço indicação para uma vaga?",
        r: "Em Divulgar, no kit, toque na vaga em “Peça indicação” (ou abra a vaga e vá em Chamar candidato de fora). Escreva o nome de quem vai indicar, como “João, do caixa”, e mande o link para essa pessoa. Quem se candidatar por ele aparece no quadro com “Indicado por João, do caixa”, e ali você vê quantos candidatos e quantos contratados cada link trouxe. Em Resultados, os indicados aparecem como uma origem dos candidatos. Quem tem conta no Publike também pode indicar com o próprio link, no botão “Indicar alguém” da vaga. Quem indicou não vê nada do candidato. Prêmio para quem indica, se tiver, é combinado direto entre vocês.",
      },
      {
        p: "O que aparece no Hoje do painel?",
        r: "Em cima, o “Para fazer”: uma lista só, na ordem do que é mais urgente, com a hora na frente de cada coisa (quem espera a sua resposta ou o seu retorno, as entrevistas de hoje, quem foi entrevistado e espera a decisão, a vaga parada, os pedidos e os prazos dos clientes, na agência). Cada item tem um botão; “Responder” abre a lista de quem espera você em Candidatos, com a ficha de cada um. Logo embaixo, as suas vagas (na agência, os clientes), com o andamento e quantos estão em cada etapa. Ao lado, no computador, “Seus números”: os candidatos dos últimos 14 dias, as visitas nas vagas, os contratados do mês e em quanto tempo você responde (na agência, os prazos cumpridos e as colocações); no celular, eles vêm entre o “Para fazer” e as vagas. No menu do painel completo ficam os principais (Hoje, Vagas, Candidatos, Mensagens e Talentos) e Ferramentas, uma página com as ferramentas pelo que você quer fazer: Atrair (Página de vagas, Convite automático, Mapa de talentos e Quem viu seu perfil), Selecionar (Triagem com IA, Teste Prático, Entrevista em vídeo, Mutirão e Automações), Números (Resultados e Salários) e a sua conta (Equipe, Configurações, Planos e Assinatura, que também ficam no menu da sua foto, no alto). A lista de todos os candidatos, com os detalhes, fica em Candidatos, em Mais visões. No painel simples, o menu tem só Candidatos, Vagas e Mensagens.",
      },
      {
        p: "Dá para convidar várias pessoas de uma vez?",
        r: "Dá. Em Talentos (em “Para a sua vaga” ou em “Todos os talentos”) e no “Chamar de novo” da vaga, toque em “Marcar para convidar” em cada pessoa, ou em “Marcar todos desta página”. Embaixo aparece a barra: escolha a vaga, escreva um recado se quiser (sem telefone, e-mail ou link) e toque em Convidar. Cada pessoa recebe o convite no Publike e por e-mail e decide se curte; o contato aparece só no match. São até 40 convites por dia, ou 100 para a empresa, o comércio ou a agência conferida pela equipe. Para não virar spam, a mesma conta manda no máximo 3 convites para a mesma pessoa em 30 dias se ela não curtir nenhuma vaga. No “Chamar de novo”, quem já deu match com você também tem o botão do WhatsApp, com a mensagem pronta.",
      },
      {
        p: "Quais testes prontos o Publike tem?",
        r: "Na aba Avaliar da vaga, em Testes, tem os testes da Publike pela função (caixa, atendimento, vendas, cozinha, estoque, administrativo, informática), as Situações de trabalho e os Testes gerais, que servem para qualquer vaga: Português, Matemática do dia a dia (troco, desconto, porcentagem, medidas), Raciocínio lógico e Inglês básico (palavras de atendimento, placas e etiquetas). O teste da função entra sozinho na vaga ao publicar, de graça. Para a vaga de caixa, por exemplo, o Publike sugere também a Matemática. São até 3 testes por vaga com o Teste Prático; sem ele, 1 teste da Publike, grátis. O resultado sai como acima, dentro ou abaixo do esperado, e ninguém é recusado pelo teste. Não é teste psicológico: mede o conhecimento, e por isso o Publike não tem teste de perfil ou de personalidade (por lei, isso é coisa de psicólogo). No lugar, quem procura conta o jeito de trabalhar no currículo, e a vaga diz como é o dia a dia (em Requisitos, no Publicar): o match mostra o que combina, sem mudar a % nem eliminar ninguém.",
      },
      {
        p: "Posso falar com alguém da aba Talentos sem ter vaga?",
        r: "Pode. Na aba Talentos, toque em Conectar no cartão da pessoa, ou abra a página dela e mande um recado junto. Se ela aceitar, aparecem o WhatsApp e o e-mail dos dois e vocês conversam pelo Publike, em Conversas. Antes do sim não sai contato nenhum: a pessoa decide. São até 30 pedidos por dia; se a pessoa não aceitar, dá para pedir de novo depois de 30 dias.",
      },
      {
        p: "Já tenho a arte da vaga. Preciso digitar tudo?",
        r: "Não. No painel, toque em “Publicar pela foto” (ou, em Publicar, em “Escolher a imagem”) e mande a foto do anúncio: a arte que você postou no Instagram, o cartaz ou um print do WhatsApp. O Publike lê a imagem e preenche o título, o valor, o tipo de contratação, os benefícios e a descrição. Confira cada campo, ajuste o endereço e publique.",
      },
      {
        p: "Como vejo as minhas vagas do jeito que quem procura trabalho vê?",
        r: "No painel, toque em Trocar (no alto do menu) e em “Ver como pessoa”. A home vira a de quem procura trabalho, com as vagas, os serviços e os posts perto, e as suas vagas aparecem como as pessoas veem. É só olhar: curtir, salvar, conectar e escrever ficam desligados. Para voltar, toque em “Voltar para…” na faixa do alto (ou abra o painel).",
      },
      {
        p: "Quem pode publicar vaga?",
        r: `Qualquer pessoa, comércio, empresa de qualquer tamanho (do MEI à indústria) ou agência de emprego de ${ONDE_FUNCIONA}, com um WhatsApp no perfil.`,
      },
      {
        p: "Como publico uma vaga?",
        r: `Toque em “Publicar grátis”, escreva o título, a descrição, o tipo de contratação (carteira, temporária, diária ou freelance), o valor e o local. Comissão, bônus, gorjeta e outros ganhos vão em “Ganhos a mais”, logo abaixo do valor, com como funciona cada um. Comércio e empresa podem informar o CEP e o número: o pino fica na porta e quem mora perto vê primeiro, com o tempo de ônibus até aí. Cada conta pode ter até ${LIMITES_CONTA.comum.noAr} anúncios no ar de graça (mais, com um plano) e publicar ${LIMITES_CONTA.comum.porDia} por dia.`,
      },
      {
        p: "Posso pedir homem, mulher ou uma idade na vaga?",
        r: "Não: a lei não deixa a vaga escolher quem trabalha por sexo, idade, cor, aparência, estado civil, filhos, gravidez, religião ou orientação sexual (CLT, art. 373-A, e Lei 9.029/1995). Se o texto tiver “só homens”, “até 30 anos” ou “boa aparência”, o Publike mostra o trecho ao publicar e tira com um toque. Valem “maior de 18 anos”, o Jovem Aprendiz de 14 a 24 anos e a vaga exclusiva para PCD. Se a vaga é afirmativa (para mulheres, pessoas negras, pessoas com 50 anos ou mais, pessoas LGBTQIA+ ou pessoas trans), declare ali mesmo: a vaga ganha o selo “Vaga afirmativa” e você assume a responsabilidade por ela. Se a natureza da atividade exige (o papel de uma personagem num comercial, por exemplo), explique o motivo: a equipe do Publike confere antes de a vaga ir ao ar. No título, prefira o neutro, como “Vendedor(a)”: o formulário sugere.",
      },
      {
        p: "Quanto tempo a vaga fica no ar?",
        r: "Você escolhe ao publicar, em “Expiração automática”: 15, 30, 60 ou 90 dias, outro número (até 365) ou “Sem prazo”, em que a vaga fica no ar até você encerrar. Com prazo, dá para renovar no painel. Dá para pausar ou encerrar quando quiser.",
      },
      {
        p: "Preenchi a vaga. E agora?",
        r: "No painel, em Vagas (ou na página da vaga), toque em “Vaga preenchida”. A vaga continua no site com a marcação “Vaga preenchida”, ninguém mais consegue curtir, e quem curtiu e ainda esperava recebe um aviso (quem você contratou não). Mudou de ideia? “Reabrir a vaga”.",
      },
      {
        p: "Como escolho quem contratar?",
        r: "No painel, em Candidatos, cada pessoa que curtiu a vaga chega com o perfil, o currículo e as respostas das suas perguntas. Veja do jeito que preferir: no Quadro (por etapa), na Trilha (cada pessoa numa linha, as etapas em colunas) ou na Lista. Aceite quem combina: dá match e vocês conversam. Para decidir em grupo, compare candidatos e separe os finalistas.",
      },
      {
        p: "Como é feita a nota de aderência dos candidatos?",
        r: "A nota compara o que a vaga pede com o currículo, o perfil e as respostas de cada pessoa, e mostra o porquê item por item. Na vaga de experiência, a experiência na função vale 60% da nota: conta o trabalho na função, uma área parecida, o estudo na área, um curso ou uma habilidade dela. Sem nada disso, inclusive no primeiro emprego, a nota vai até 40%. Na vaga de entrada, a função vale 30%, e quem não tem experiência, estudo ou curso dela fica em até 79% (amarelo): não perde a vaga, mas o verde fica para quem mostra algo da função. É de entrada a vaga que marca “Aceita sem experiência”, a de aprendiz e, com a experiência em “Não informar”, a de funções como atendente, auxiliar, repositor e caixa. Estágio e trainee contam o curso da área. Perto da vaga, o horário e o tempo de experiência pesam o dobro da escolaridade, da CNH e de cada pergunta. Se falta a escolaridade, a CNH ou o horário que a vaga pede, a nota vai até 45%. Com poucos itens para conferir, vai até 85% ou 92%. A nota só ordena a lista: quem decide é você.",
      },
      {
        p: "Os candidatos veem o meu WhatsApp?",
        r: "Só depois do match, e você escolhe ao publicar, em “Depois do match, como os candidatos falam com você?”: pelo chat do Publike e pelo WhatsApp, ou só pelo chat do Publike. Antes do match, ninguém vê contato nenhum.",
      },
      {
        p: "Posso mudar as etapas e marcar as entrevistas pelo Publike?",
        r: "Pode. No painel, em Configurações, monte as etapas do seu jeito (Processo) e cadastre os seus horários livres (Entrevistas e mensagens): o candidato escolhe a entrevista e os dois recebem lembrete. Depois, mande a proposta pelo Publike e marque a vaga como preenchida quando completar.",
      },
      {
        p: "O Publike responde os candidatos por mim?",
        r: "Responde, se você ligar. As automações prontas são grátis: recado de recebido, lembrete de quem está parado e retorno a quem não seguiu (a pessoa recebe o aviso com outras vagas, e a sua empresa fica bem falada). Liga cada uma com um toque, em Automações. Para montar as suas próprias regras, há as Automações personalizadas, que são pagas.",
      },
      {
        p: "Quanto devo pagar na vaga?",
        r: "No painel, em Salários, veja a faixa salarial do Caged (os dados oficiais de contratação) para a função e a cidade. Ajuda a pôr um valor que atrai gente sem pagar acima do mercado.",
      },
      {
        p: "Como divulgo as minhas vagas?",
        r: "No painel, em “Página de vagas”, você tem uma página com todas as suas vagas no ar, com a sua marca, para pôr no Instagram, no site ou mandar no WhatsApp. Ali também fica o kit para divulgar: o texto pronto, as imagens, o cartaz e o carrossel do Instagram. E o Publike divulga as vagas no Instagram dele todo dia.",
      },
      {
        p: "Como vejo os resultados e a reputação da minha empresa?",
        r: "No painel, em Resultados: quantos se candidataram, quantos você chamou e em quantos dias contratou. No Hoje, o quadro “Sua reputação no Publike” mostra se você responde, acompanha e dá retorno aos candidatos, comparado com as outras empresas (sem citar nomes); ele chega também no e-mail da semana. Quem procura trabalho vê, no cartão da vaga, quanto tempo você costuma levar para responder.",
      },
      {
        p: "Posso chamar a minha equipe para avaliar os candidatos?",
        r: "Pode, em empresa, comércio ou agência. No painel, em Equipe, crie um convite para cada pessoa e mande o link: ela entra com o próprio celular, avalia os candidatos junto com você e o que cada um faz fica com o nome dele.",
      },
      {
        p: "O que é pago no Publike?",
        r: `Publicar, receber candidatos sem limite, conversar e contratar são grátis, e quem procura trabalho nunca paga nada. Para quem contrata muito, há recursos pagos: Triagem com IA (lê os currículos contra o que a vaga pede e mostra quem chamar primeiro), Teste Prático (até 3 testes por vaga e os testes da sua empresa; o teste sugerido na vaga é grátis), Entrevista em vídeo (as duas opções: gravada, com resumo da IA, e ao vivo, dentro do Publike, sem instalar nada) e Automações personalizadas. Cada um tem 15 dias grátis com tudo, para experimentar, e uma parte grátis para sempre: todo mês, a IA lê ${GRATIS_PADRAO.triagem} candidatos e você pede ${GRATIS_PADRAO.gravadas} entrevistas gravadas e faz ${GRATIS_PADRAO.aoVivo} ao vivo; o teste da Publike que combina com a vaga e as 5 automações prontas são grátis em toda vaga. A tela de cada recurso mostra quanto já usou no mês. O Plano Empresa e o Plano Agência juntam todos, pelo número de vagas no ar, e trazem também o mutirão, o convite automático, o mapa de talentos, mais avisos no WhatsApp por mês e mais chamadas por dia na API (para o CRM da empresa). Dá para pagar por mês, a cada 3 meses, por ano ou só por 30 dias. Veja em Planos, no painel, e em “Assinatura e faturas”, no menu da sua conta.`,
      },
      {
        p: "Quais são os jeitos de ver as minhas vagas?",
        r: "Em Vagas, no painel, você escolhe a visão. Lista: uma linha por vaga, com uma barra de quantas pessoas estão em cada etapa e um botão com o que a vaga pede agora (responder, ver a entrevista, renovar, divulgar, encerrar); o resto fica nos três pontos. O que fazer agora: as vagas separadas em pedem você agora, saem do ar esta semana, paradas (ninguém novo há 5 dias), preenchidas ainda no ar e as que não precisam de você agora. Essas duas são grátis. Mosaico (quantos chegam por dia em cada vaga) e Linha do tempo (quando cada vaga entrou, quando sai do ar e as entrevistas) vêm nos planos, com 15 dias grátis para testar, uma vez por conta.",
      },
      {
        p: "Quais são os jeitos de ver os meus candidatos?",
        r: "Em Candidatos, no painel completo, você escolhe a visão. À vista ficam a Lista e o Quadro; as outras ficam em Mais visões. Lista: as etapas no alto, os nomes e a ficha de quem está aberto; antes das etapas, “Esperando você” junta, de todas as etapas, quem espera a sua resposta e quem você chamou e ainda não teve retorno há 5 dias ou mais (o mesmo número do menu), e é por ela que a Lista abre quando alguém espera. O que fazer agora: todos de todas as vagas separados em esperam a sua resposta (com Aceitar e Dispensar ali mesmo), entrevistas de hoje e amanhã, fizeram a entrevista e falta decidir, falta marcar a entrevista e os que não precisam de você agora. Essas duas são grátis. Quadro (as etapas em colunas, com todas as vagas juntas, para arrastar), Mapa (onde moram os candidatos de uma vaga, por região, com a distância até a vaga; nunca a casa da pessoa) e Agenda (as entrevistas da semana, de todas as vagas) vêm nos planos. Os 15 dias grátis para testar são os mesmos das visões de Vagas, uma vez por conta. O quadro de cada vaga continua grátis. No painel simples, Candidatos é uma lista por vaga, com Chamar no WhatsApp, Ver currículo e Não serve.",
      },
      {
        p: "O que é o painel simples? E o completo?",
        r: "São dois jeitos de ver o mesmo painel de quem contrata. O simples tem só o essencial: Candidatos (quem espera você, por vaga, com Chamar no WhatsApp, Ver currículo e Não serve; depois, Contratei ou Não deu certo), Vagas e Mensagens. O completo tem as etapas, o quadro, as entrevistas, os resultados e as ferramentas. A conta nova começa no simples; quem já seguia o processo e as agências começam no completo. Para trocar, use “Painel: Simples | Completo”, no fim do menu (no celular, no fim da página). A escolha fica na sua conta, e o que você faz num vale no outro.",
      },
      {
        p: "Já assino um recurso. Preciso cancelar para assinar um plano?",
        r: "Não. O plano já inclui todos os recursos: assine direto em Planos. O plano cobra no dia em que você assina e, quando começa a valer (no cartão, ao confirmar; no Pix, ao pagar), a assinatura do recurso que você tinha é cancelada sozinha, sem cobrar de novo. O mesmo vale para o combo, que inclui a Triagem e o Teste Prático. Para trocar de um plano para outro maior, use “Mudar de faixa”, em Assinatura: você paga só a diferença.",
      },
      {
        p: "Dá para pagar o plano por ano ou só por 30 dias?",
        r: "Quando estão à venda, aparecem em Planos. No anual, você paga 9 meses e usa 12. Por 30 dias, você paga uma vez, vale 30 dias a partir do pagamento e não renova sozinho: três dias antes do fim, chega o aviso para comprar mais 30 dias ou assinar. Nos dois, desistiu em até 7 dias do pagamento, o dinheiro volta: o botão “Desistir e receber de volta” fica em Assinatura. No anual, a devolução vale para a primeira compra; a diferença paga para mudar de faixa não tem devolução.",
      },
      {
        p: "O que é o mutirão de contratação?",
        r: "Um dia (ou uma tarde) de entrevistas em sequência, para contratar várias pessoas de uma vez. No menu, em Selecionar › Mutirão, escolha o dia, o horário, de quanto em quanto tempo, quantas pessoas por horário e as vagas. Depois, chame quem curtiu as vagas: cada pessoa escolhe um horário que ainda tem lugar e recebe o lembrete na véspera. No dia, marque quem chegou e quem faltou, e abra a ficha para contratar. O mutirão vem nos planos; o primeiro é grátis, para experimentar.",
      },
      {
        p: "Quantas entrevistas ao vivo pelo Publike posso fazer?",
        r: `Com a Entrevista em vídeo (sozinha ou num plano) e nos 15 dias grátis, a entrevista gravada não tem limite; sem assinar, são ${GRATIS_PADRAO.gravadas} gravadas por mês. A ao vivo, a chamada dentro do Publike, conta por mês, pelo dia da entrevista: até 10 com a Entrevista em vídeo sozinha; no Plano Empresa, 10 na faixa até 20 vagas e 20 na até 50; no Plano Agência, 20 na até 20 e 30 na até 200; nos 15 dias grátis, 3; sem assinar, ${GRATIS_PADRAO.aoVivo}. Cancelada não conta. Acabou, a opção “pelo Publike” some até o mês virar, e dá para marcar por link de vídeo, telefone ou presencial. A sala abre 10 minutos antes e fecha 15 minutos depois do fim marcado.`,
      },
      {
        p: "O que é o convite automático?",
        r: "O aviso de quem combina com a sua vaga é grátis, com até 3 por dia. Com um plano, você liga o convite automático em cada vaga (no menu, Atrair › Convite automático): quando chega um currículo que combina, o convite vai na hora, com o seu recado, e os avisos vão até 30 por dia. Cada pessoa recebe no máximo 2 convites automáticos por semana, e quem não quer desliga em Preferências.",
      },
      {
        p: "O que é o mapa de talentos?",
        r: "No menu, em Atrair › Mapa de talentos, escolha uma vaga e veja quantas pessoas que procuram trabalho moram a até 15, 30 e 45 minutos de ônibus, o que elas já fizeram e em que bairros moram. Ninguém tem a casa mostrada: só aparecem grupos de 5 pessoas ou mais. O total a até 30 minutos é grátis; o resto vem com a Consulta de salários ou um plano.",
      },
      {
        p: "Assino um plano e preciso de mais vagas no ar. Como mudo de faixa?",
        r: "Em Assinatura, toque em “Mudar para a faixa de cima”. Você paga agora só a diferença dos dias que faltam no período já pago, e a faixa muda assim que o pagamento é confirmado. Daí em diante, a renovação vem com o valor da faixa nova.",
      },

      {
        p: "Meu endereço aparece?",
        r: "Comércio e empresa podem mostrar o endereço, como uma fachada. Vaga de pessoa física (uma família que procura diarista, por exemplo) e vaga de empresa confidencial mostram só uma área de uns 500 metros, sem endereço.",
      },
      {
        p: "Posso publicar a vaga sem mostrar o nome da empresa?",
        r: "Pode. Na vaga, marque “Empresa confidencial”: serve para a vaga de substituição ou sigilosa. Quem procura vaga vê “Empresa confidencial”, sem o nome, o logo, o CNPJ e o endereço, e a vaga não aparece no seu perfil nem para quem segue a sua empresa. O nome aparece só para quem você aceitar ou convidar. Na vaga confidencial, a candidatura é pelo Publike e sem contato direto. Confira se o título, o texto e as fotos não dizem o nome.",
      },
      {
        p: "Sou agência de emprego ou RH. Posso usar?",
        r: `Pode, e de graça. Crie a conta como “Agência / RH” e informe o CNPJ. Em cada vaga, diga para qual empresa ela é ou marque “Empresa confidencial”. São até ${LIMITES_CONTA.comum.noAr} vagas no ar de graça; para mais, até ${LIMITES_CONTA.comPlano.agencia}, com o Plano Agência. Com o selo de verificado (a equipe confere o CNPJ e quem cuida da conta: o CPF ou o e-mail da agência), a agência publica até ${LIMITES_CONTA.agenciaVerificada.porDia} por dia. A agência não pode cobrar nada de quem se candidata.`,
      },
      {
        p: "Recebo os candidatos no WhatsApp?",
        r: "Recebe, se quiser. Em Preferências, marque “Receber os candidatos novos pelo WhatsApp”: o WhatsApp oficial do Publike avisa a candidatura nova (juntas por vaga), os candidatos esperando a sua resposta e a mensagem nova no chat, e você escolhe quais. Para empresas, comércios e agências, há um limite de avisos por mês, maior nos planos: os números aparecem em Planos e, com o WhatsApp ligado, em Preferências, junto de quantos você já usou. Passou do limite, os avisos continuam no sino e no e-mail até o dia 1º. Para parar, desmarque em Preferências ou responda PARAR no WhatsApp.",
      },
      {
        p: "Dá para ligar o Publike ao CRM ou ao sistema da minha empresa?",
        r: "Dá, pela API do Publike. O sistema da empresa recebe os candidatos das suas vagas (com o currículo e as respostas às perguntas) e muda a etapa deles: aceitar, dispensar, Em análise, Entrevista, Contratado. O candidato recebe os mesmos avisos de quando você faz pelo site, e o contato dele só vai depois do aceite, como no painel. É grátis, com um limite de chamadas por dia, maior nos planos. Quem é dono da conta (ou admin da equipe) cria a chave em Configurações › API, e quem cuida do sistema acha os endereços e os exemplos em publike.org/desenvolvedores.",
      },
      {
        p: "Sou agência: como organizo as vagas por cliente?",
        r: "No painel, em Clientes, cadastre as empresas para quem você seleciona: nome, CNPJ, endereço, quem é o contato lá e anotações. Ao publicar, escolha o cliente: o nome e o endereço já vêm na vaga. Na ficha de cada cliente aparecem as vagas, os candidatos, quem espera resposta e quem foi contratado, e dá para baixar a planilha só dos candidatos daquele cliente. CNPJ, contato e anotações ficam só com você; na vaga aparece só o nome do cliente (ou “Empresa confidencial”, e aí você continua sabendo de quem é a vaga).",
      },
      {
        p: "Sou agência: como controlo a taxa e a garantia de reposição?",
        r: "No quadro da vaga, abra o cartão de quem está em Contratados e registre a colocação: o dia em que a pessoa começou, a taxa cobrada do cliente (marque quando receber) e a garantia (30, 45, 60, 90 dias ou outra). Se a pessoa sair antes do fim da garantia, marque a saída: vira reposição. O Hoje avisa das garantias acabando, das reposições e das taxas a receber, e a ficha do cliente junta tudo. Só a agência vê.",
      },
      {
        p: "Recebi um currículo por fora. Como ponho a pessoa na vaga?",
        r: "Pelo WhatsApp, é só encaminhar: mande o PDF ou a foto do currículo para o WhatsApp do Publike, (62) 98477-1907, do número da sua conta (o do login ou o WhatsApp do perfil). O Publike lê, pergunta para qual vaga (com uma vaga só no ar, nem pergunta) e devolve a mensagem pronta para você mandar à pessoa. Pelo site, no quadro da vaga, toque em “Chamar candidato de fora”, escreva o nome e, se tiver, envie o arquivo. Nos dois jeitos, o Publike monta o currículo sem telefone nem e-mail, e o arquivo não fica guardado. A mensagem para a pessoa traz dois caminhos: pelo WhatsApp do Publike, ela envia a mensagem que já vem escrita e entra sem digitar código; ou pelo site, com o e-mail. Ela confere o currículo e aceita: aparece no quadro com match e você recebe o aviso. O link vale 14 dias, e em Convidar você vê quem aceitou, quem não quis e pode cancelar.",
      },
      {
        p: "Dá para deixar uma vaga sempre aberta, para ter gente quando precisar?",
        r: "Dá. Ao publicar ou editar a vaga, marque “Vaga sempre aberta: banco de reserva”. Ela não vence, o título ganha “(banco de reserva)” e o contato direto fica desligado. Quem se candidata entra na reserva, fora dos seus candidatos, sabendo que será chamado quando abrir a vaga. Na página da vaga, você vê quantas pessoas estão na reserva; quando precisar, escreva quantas quer e toque em “Chamar da reserva”. As primeiras recebem “abriu a vaga: ainda tem interesse?” no sino, no celular e no e-mail, e quem confirma aparece em Novos, como os outros candidatos. Quem não procura mais sai da reserva com um toque. Por enquanto é grátis.",
      },
      {
        p: "Posso chamar quem já se candidatou às minhas outras vagas?",
        r: "Pode. Na vaga no ar aparece “N pessoas que já se candidataram às suas vagas podem ser convidadas para esta”; toque em “Ver e convidar” (ou abra Convidar › Já se candidataram às suas vagas). Aparecem os últimos 6 meses, com o que aconteceu antes: finalista, entrevista, aceito, dispensado ou sem resposta. Quem foi mais longe vem primeiro. Ficam de fora quem você já contratou, quem faltou, quem desfez o match, quem bloqueou ou foi bloqueado e quem não deixa o currículo visível em Talentos. Marque um ou vários e convide de uma vez: a pessoa recebe o convite e decide se curte a vaga.",
      },
      {
        p: "O que é o e-mail “O seu mês no Publike”?",
        r: "Na primeira terça de cada mês, quem publicou vaga nos últimos 6 meses recebe um resumo do mês anterior: quantos candidatos chegaram, quantos você aceitou, as entrevistas marcadas e quem foi para Contratados. Junto vem a pergunta “Contratou alguém pelo Publike?” (marcar a pessoa como Contratado dá a conquista para ela e o selo “Contratou pelo Publike” para a sua empresa) e quantas pessoas com currículo há na sua cidade. Chega no e-mail, no sino e no celular. Para não receber, desligue “Talentos que combinam com as suas vagas, toda semana” em Preferências › Avisos.",
      },
      {
        p: "Sou agência: como ponho a minha equipe?",
        r: "No painel, em Equipe, crie um convite para cada pessoa e mande o link pelo WhatsApp. A pessoa entra com o próprio celular e passa a agir pela agência: publica e edita vagas, responde candidatos, move no quadro, marca entrevistas, conversa e cuida dos clientes. Administrador faz tudo, inclusive a equipe e o perfil da agência; recrutador faz tudo menos isso. O que cada um faz fica anotado com o nome dele. Para tirar alguém, toque em “Tirar”: a pessoa perde o acesso na hora. Quem é da equipe troca entre a agência e a própria conta no menu do painel.",
      },
      {
        p: "Sou agência: o cliente pode pedir a vaga pelo Publike?",
        r: "Pode. Em Clientes, abra a ficha do cliente: em “O cliente pede a vaga por aqui” está o link dele, para copiar ou mandar no WhatsApp. Sem criar conta, o cliente conta o cargo, quantas pessoas, o salário, o horário, o local e os requisitos. O pedido chega para você no sino e por e-mail, e aparece em Pedidos, no menu. Aceite com o prazo dos finalistas (já vem sugerido em 7 dias úteis, e dá para mudar) ou recuse com o motivo, que o cliente vê. “Publicar a vaga” abre o Publicar já preenchido e liga a vaga ao pedido. No link, o cliente acompanha a situação, o prazo (“No prazo: faltam 3 dias” ou “Atrasado 2 dias”), quantos candidatos, finalistas, entrevistas e contratados. Quando você cria o link dos finalistas da vaga, o pedido muda sozinho para “Finalistas enviados” e o cliente abre os finalistas por ali. Os dados dos candidatos continuam só no link dos finalistas. Se o link cair em outras mãos, toque em “Trocar o link” ou “Desligar”. É grátis.",
      },
      {
        p: "Sou agência: como mando os finalistas para o cliente?",
        r: "No quadro da vaga, marque quem deu match e toque em “Enviar ao cliente” (ou use “Finalistas para o cliente”, no topo do quadro). Escreva o seu parecer de cada pessoa, crie o link e mande ao cliente pelo WhatsApp. Ele abre sem criar conta, vê o currículo e o seu parecer e responde “Quero entrevistar” ou “Não seguir”, com um comentário. A resposta aparece no seu quadro e chega um aviso. Telefone, e-mail e o PDF do currículo não aparecem para o cliente. O link vale 30 dias: dá para renovar ou trocar. A página do cliente dá para imprimir ou salvar em PDF.",
      },
    ],
  },
  {
    id: "match",
    titulo: "Curtidas, match e conversa",
    perguntas: [
      {
        p: "Curtir uma vaga é o mesmo que me candidatar?",
        r: "É. No Publike, curtir uma vaga é se candidatar a ela, não um “gostei” como numa rede social: quem publicou recebe o seu perfil, o currículo (se você tiver) e a sua mensagem, e decide se aceita. Se aceitar, dá match e o WhatsApp dos dois aparece. Quer só guardar a vaga para ver depois? Toque em Salvar.",
      },
      {
        p: "O que é o “Contato direto”?",
        r: "É uma opção de quem publica. Ligada, quem curtir a vaga (ou pedir o serviço) já dá match na hora: os dois veem o WhatsApp e o e-mail um do outro, sem esperar o aceite. Desligada, quem publicou escolhe quem aceita. Anúncios com a opção ligada mostram o selo “Contato direto”. Vaga que pede currículo libera o contato quando o seu currículo chegar.",
      },
      {
        p: "O que é match?",
        r: "É quando os dois lados topam: você curte uma vaga e quem publicou curte você de volta, ou você pede um serviço e o profissional aceita. Aí o contato dos dois aparece no painel e vocês conversam pelo chat do Publike ou pelo WhatsApp (se a vaga for só pelo chat, a conversa é só lá).",
      },
      {
        p: "Por que o telefone não aparece no anúncio?",
        r: "Para evitar golpes e spam. O contato só aparece quando dá match, e só para as duas pessoas.",
      },
      {
        p: "E se eu quiser desistir de um match?",
        r: "Toque em “Desfazer match” no painel ou no anúncio, escolha o motivo e escreva uma justificativa. O WhatsApp some para os dois.",
      },
      {
        p: "Como funciona a conversa pelo Publike?",
        r: "Depois do match ou de uma conexão aceita, vocês conversam em Conversas, sem trocar número. É uma conversa por pessoa: se você tem duas vagas com a mesma empresa, ou uma vaga e uma conexão, fica tudo junto, e o alto da conversa mostra cada vaga com a etapa. Só vocês dois leem. Dá para ver quando a mensagem foi lida (quem não quiser mostrar desliga em Preferências). Sem nenhum match nem conexão entre vocês, a conversa some para os dois.",
      },
      {
        p: "Como funcionam as avaliações?",
        r: "Quem contratou um profissional pelo Publike avalia depois do match, com nota de 1 a 5 e um comentário. A nota média aparece a partir de 3 avaliações, e o profissional pode responder uma vez.",
      },
    ],
  },
  {
    id: "seguranca",
    titulo: "Segurança e conta",
    perguntas: [
      {
        p: "Como evito golpes?",
        r: "Ninguém pode cobrar para você conseguir trabalho: nada de taxa de cadastro, curso, uniforme ou exame pago antes de contratar. Desconfie de salário muito acima do normal ou de pressa para fechar negócio. Não mande foto de documento antes de aceitar uma proposta de trabalho (e, depois, só pela página da proposta), nem senha ou códigos que chegam por SMS. Na entrevista, prefira lugares movimentados e avise alguém de confiança. O CNPJ na vaga mostra que a empresa existe, não quem está por trás da conta: na dúvida, confirme a vaga com a empresa pelo telefone ou site oficial dela.",
      },
      {
        p: "Por que o Publike pede o meu CPF para publicar vaga?",
        r: "Para mostrar quem está por trás de cada vaga. Com o CPF conferido, a vaga mostra “Publicado por” com o seu primeiro nome e uma inicial (por exemplo, “Publicado por Ana S., em nome de Padaria Pão de Ouro”), e o candidato se candidata com mais confiança. E ninguém publica em nome da sua conta sem ficar identificado. Quem contrata sem CNPJ (pessoa física, ou comércio e empresa sem o CNPJ no perfil) confirma o CPF, uma vez só, antes de publicar a vaga, mudá-la ou responder os candidatos (mensagem, entrevista, convite). Empresa e agência com o CNPJ no perfil não precisam. As vagas que já estão no ar continuam no ar. Você escreve o CPF, o nome completo e a data de nascimento, e o Publike confere na Receita Federal na hora. O CPF fica guardado protegido: ninguém vê o número. Se a Receita não responder, tente de novo em alguns minutos: a vaga que você escreveu continua lá. Dá para tentar até 5 vezes por dia.",
      },
      {
        p: "O que é o “Publicado por” e o “CPF conferido” na vaga?",
        r: "Quer dizer que quem publicou a vaga confirmou o CPF, o nome e a data de nascimento na Receita Federal. A vaga mostra o primeiro nome e uma inicial dessa pessoa e, se ela publica por uma empresa, o nome da empresa. Você não vê o CPF, e o Publike guarda protegido. Não garante a vaga, mas mostra que existe uma pessoa identificada por trás dela. Mesmo assim, nunca pague nada para conseguir trabalho.",
      },
      {
        p: "O CNPJ na vaga garante que a conta é da empresa?",
        r: "Não. O CNPJ mostra que a empresa existe e está ativa na Receita Federal, mas não garante quem está por trás da conta: o número de qualquer empresa é público, e qualquer pessoa pode digitá-lo. Por isso a conta com CNPJ começa sem o selo de verificado, e a vaga dela mostra esse aviso junto do CNPJ. Na dúvida, confirme a vaga com a empresa pelo telefone ou site oficial dela. E nunca pague nada para conseguir trabalho.",
      },
      {
        p: "O que é o selo de verificado?",
        r: "É o selo verde ao lado do nome da empresa, do comércio ou da agência. A equipe do Publike dá o selo à conta com CNPJ que mostra quem cuida dela: o CPF conferido na Receita ou o e-mail de login com o domínio da empresa (Gmail, Hotmail e outros e-mails grátis não valem). Para pedir, vá em Perfil › Conta › Selo de verificado. A conta que deixa candidatos sem resposta mais de uma vez (a vaga passa a mostrar “Responde devagar” quando alguém espera a resposta há mais de 5 dias e o prazo de 3 dias do aviso passa) pode perder o selo: quem decide é a equipe. Quem já tinha o selo continua com ele.",
      },
      {
        p: "Como denuncio um anúncio?",
        r: "Abra o anúncio e toque em “Denunciar anúncio”. Quem publicou não fica sabendo quem denunciou. Algumas denúncias de pessoas diferentes tiram o anúncio do ar até a moderação analisar.",
      },
      {
        p: "Como denuncio alguém numa conversa?",
        r: "Na conversa, toque em “Denunciar”, no alto. No WhatsApp do Publike, (62) 98477-1907, escreva “denunciar”. A denúncia é para situações reais: pediram dinheiro, Pix ou pagamento para contratar; pediram senha, código ou foto de documento; a vaga ou a empresa parece falsa; ou houve assédio, ofensa ou ameaça. A equipe do Publike analisa cada denúncia e pode tirar a vaga do ar e suspender a conta. Quando a pessoa denunciada publicou a vaga da conversa, a vaga recebe a denúncia também. A equipe não conta a ninguém quem denunciou. Para uma dúvida ou um desentendimento, converse com a pessoa ou fale com a equipe.",
      },
      {
        p: "Posso procurar trabalho e contratar na mesma conta?",
        r: "Pode. Em Meu perfil, em “O que você quer fazer no Publike?”, marque quantos quiser: procurar trabalho, oferecer serviços e contratar. O painel e a página inicial mostram só o que você marcar, e o “Trocar”, no topo do menu do painel, passa de um para o outro. Comércio, empresa e agência contratam e também podem oferecer serviços.",
      },
      {
        p: "Por que aparece “8 pessoas já curtiram esta vaga”?",
        r: "Para você saber quais vagas estão sendo procuradas. Aparecem só os números de curtidas e de matches: quem curtiu nunca aparece para ninguém além de quem publicou a vaga.",
      },
      {
        p: "Como paro de receber e-mails?",
        r: "No pé de cada e-mail, toque em “Parar de receber este tipo de aviso”: vale só para aquele tipo. Ou, em Preferências (no menu da sua conta), em Avisos, escolha o que chega no e-mail e no celular. As perguntas do Publike (“Deu certo com a empresa?”, “A empresa te respondeu?”, “Quem você contratou?”) são um grupo à parte: desligar elas não desliga os matches, as entrevistas e as respostas das empresas. Responder o e-mail não muda nada, porque o endereço não recebe respostas. O sino do Publike continua mostrando tudo, e os avisos sobre a sua conta (como suspensão) chegam mesmo assim.",
      },
      {
        p: "O Publike manda meus dados para o Google ou para a Meta (Instagram e Facebook)?",
        r: "Só o que mede os anúncios do Publike, e só se você tocar em “Aceitar” no aviso de cookies. Com o aceite, o Google e a Meta ficam sabendo quando alguém cria a conta, se candidata ou publica uma vaga (e a Meta, quando alguém abre as páginas para empresas), para o Publike saber se os anúncios trazem gente. Nunca vão o seu nome, telefone, e-mail ou currículo. Para a Meta, quem avisa é o servidor do Publike, sem o código dela no site. Para mudar a escolha, abra Cookies, no rodapé, e ligue ou desligue cada um.",
      },
      {
        p: "Como apago minha conta?",
        r: "No menu da sua conta, abra Editar perfil e toque em “Excluir minha conta”, no fim da página. Tudo é apagado na hora: perfil, contato, foto, anúncios, curtidas e matches.",
      },
      {
        p: "Achei um erro ou tenho uma ideia. Onde mando?",
        r: "Na página Sugestões e erros (link no rodapé do site). Qualquer pessoa pode mandar, com ou sem conta: erro, sugestão, elogio ou melhoria.",
      },
    ],
  },
];

/**
 * Um passo da jornada: o que fazer, por quê e onde (o link leva direto para a tela).
 * `detalhes`: o que aparece na tela, dicas e cuidados, em frases curtas.
 * `imagem`: a tela de verdade, em public/ajuda/<imagem>.webp (capturada no celular).
 */
export type PassoJornada = {
  titulo: string;
  texto: string;
  detalhes?: string[];
  imagem?: string;
  link?: { href: string; texto: string };
};
/** Um caminho dentro do tipo de conta (a pessoa que procura trabalho, a que oferece serviço...). */
export type JornadaAjuda = { id: string; nome: string; resumo: string; passos: PassoJornada[] };
/** O passo a passo de um tipo de conta (o mesmo "Você é" do cadastro). */
export type PerfilAjuda = { tipo: TipoConta; jornadas: JornadaAjuda[] };

const entrar = (tipo: string, extra: string[] = []): PassoJornada => ({
  titulo: "Entre e complete o perfil",
  texto: `Não tem senha. Toque em Entrar, use ${jeitosDeEntrar()} e, no “Você é”, escolha ${tipo}.`,
  detalhes: [
    "O link de entrar chega no e-mail, vale uma vez e por pouco tempo. Não chegou? Veja o spam e peça outro.",
    "No perfil vão o nome, a cidade, o bairro e o WhatsApp. O WhatsApp só aparece no match, para os dois.",
    ...extra,
    "Dá para instalar o Publike como app no celular: “Instalar app”, no topo.",
  ],
  imagem: "perfil",
  link: { href: "/entrar", texto: "Entrar" },
});

const COMO_RECEBER: PassoJornada = {
  titulo: "Escolha como receber os candidatos",
  texto: "No formulário da vaga, decida o que pedir e como o contato é liberado.",
  detalhes: [
    "Pedir currículo: quem curtir é convidado a preencher (estudos, experiências, cursos, CNH). Se você aceitar alguém sem currículo, a pessoa recebe o pedido e o match sai quando ele chegar.",
    "Perguntas: faça perguntas suas (sim ou não, opções ou texto). Marque a resposta esperada para destacar quem combina ou eliminar quem não serve.",
    "Contato direto (no fim do formulário): ligado, quem curtir já vê o seu WhatsApp e você vê o dele. Desligado, você aceita um por um.",
  ],
  imagem: "contato-direto",
};
const INTERESSADOS: PassoJornada = {
  titulo: "Veja os interessados",
  texto: "Cada curtida chega com aviso no sino e por e-mail, e aparece no painel da vaga.",
  detalhes: [
    "Para cada pessoa: perfil, mensagem, currículo, respostas às perguntas e o % de match com a vaga.",
    "Curtir de volta (aceitar) dá match e libera o contato dos dois.",
    "Em Candidatos você vê os interessados de todas as vagas juntos, filtra e baixa a lista numa planilha.",
    "Na aba Talentos, em “Para a sua vaga”, aparecem as pessoas que deixaram o currículo à vista das empresas e têm experiência, área parecida, estudo ou curso na função, de quem mais combina com a vaga para quem menos combina: dá para convidar, e a pessoa decide se curte.",
  ],
  imagem: "interessados",
  link: { href: "/painel/candidatos", texto: "Candidatos" },
};
const TALENTOS: PassoJornada = {
  titulo: "Ache gente na aba Talentos",
  texto: "Na busca, a aba Talentos mostra quem procura trabalho na região e salvou o currículo.",
  detalhes: [
    "Cada pessoa aparece com o que faz, a experiência, as habilidades e o bairro. Filtre pelo cargo, por uma habilidade ou pela cidade.",
    "Entrando com a conta da empresa, abra o currículo completo: onde a pessoa trabalhou, as datas e o que fazia.",
    "“Convidar para a vaga”: a pessoa recebe o convite, vê a vaga e decide se curte. O contato sai no match.",
    "“Conectar”: mesmo sem vaga aberta. Se a pessoa aceitar, aparecem o contato e a conversa, em Conversas.",
  ],
  imagem: "talentos",
  link: { href: "/talentos", texto: "Ver os talentos" },
};
const ENTREVISTA: PassoJornada = {
  titulo: "Converse e mude as etapas",
  texto:
    "Deu match, o contato de vocês aparece para os dois. Combine pelo chat do Publike ou pelo WhatsApp (se a vaga for só pelo chat, a conversa é só lá).",
  detalhes: [
    "Etapas de cada candidato: Novo, Em análise, Entrevista, Contratado ou Não seguiu (ou as que você criar, em Configurações). A pessoa vê a etapa e recebe aviso.",
    "Dá para marcar a entrevista pelo Publike e anotar o que combinou (a anotação só você vê).",
    "Não deu certo? “Desfazer match” pede o motivo e tira o contato dos dois.",
  ],
  link: { href: "/painel/caixa", texto: "Candidatos" },
};
const RENOVAR: PassoJornada = {
  titulo: "Preencheu? Marque a vaga",
  texto: "No painel, em Vagas, você cuida da vaga quando quiser: preenchida, pausada, renovada ou encerrada.",
  detalhes: [
    "Vaga preenchida: ela continua no site com a marcação, ninguém mais curte, e quem esperava recebe o aviso.",
    "Ao publicar, você escolhe em quantos dias a vaga sai do ar sozinha (15, 30, 60, 90 ou outro) ou “Sem prazo”. Com prazo, dá para renovar.",
    "Pausar: some da busca sem perder os candidatos. Encerrar: tira a vaga do ar.",
    "Publicar parecida: copia uma vaga sua para não começar do zero.",
    `Cada conta tem até ${LIMITES_CONTA.comum.noAr} anúncios no ar de graça (mais, com um plano: até ${LIMITES_CONTA.comPlano.empresa} no Plano Empresa e ${LIMITES_CONTA.comPlano.agencia} no Plano Agência) e publica até ${LIMITES_CONTA.comum.porDia} por dia.`,
  ],
  imagem: "meus-anuncios",
  link: { href: "/painel/anuncios?tipo=vaga", texto: "Vagas" },
};
const publicar = (titulo: string, texto: string, extra: string[], imagem = "publicar"): PassoJornada => ({
  titulo,
  texto,
  detalhes: [
    "Obrigatório é pouco: o título, o tipo de contratação, o valor (ou “a combinar”) e o bairro. Sem descrição, o Publike escreve uma simples.",
    ...extra,
    "Use “Melhorar texto com IA” para deixar o anúncio claro e completo, e confira antes de publicar.",
    "Telefone, e-mail ou link no texto não passam: o contato aparece sozinho no match.",
  ],
  imagem,
  link: { href: "/publicar", texto: "Publicar vaga grátis" },
});
const VITRINE: PassoJornada[] = [
  {
    titulo: "Monte a vitrine",
    texto: "Em Meus serviços, escolha o que você faz entre os ofícios da lista (ou “Outro serviço”). Até 8 serviços.",
    detalhes: [
      "Cada serviço tem nome (ex.: “Pedreiro: reboco e contrapiso”), descrição de como você trabalha e preço de referência.",
      "O preço aparece como “a partir de”, por hora, dia, serviço, m² ou visita. Prefere não dizer? Marque “A combinar”.",
      "Fotos dos trabalhos (até 6 por serviço) chamam mais clientes. Nada de telefone, placa de carro ou rosto de cliente nas fotos.",
    ],
    imagem: "servicos",
    link: { href: "/painel/servicos", texto: "Montar a vitrine" },
  },
  {
    titulo: "Diga onde e quando atende",
    texto: "Marque o seu bairro no mapa e escolha as regiões e as cidades que você atende.",
    detalhes: [
      "O mapa mostra só uma área de uns 500 metros, nunca o seu endereço.",
      "Quem mora nas regiões que você atende vê seus serviços primeiro, mesmo longe de você.",
      "Dias e horários são opcionais (ex.: “Seg a sáb, das 7h às 17h”).",
    ],
    imagem: "atende",
  },
  {
    titulo: "Escolha o contato direto",
    texto: "No fim do formulário, decida como os pedidos chegam.",
    detalhes: [
      "Ligado: quem tocar em “Quero contratar” já recebe o seu WhatsApp, e você o dele. Mais rápido.",
      "Desligado: você vê o pedido com a mensagem e escolhe quem aceita.",
      "Vale para todos os seus serviços. Dá para mudar quando quiser.",
    ],
    imagem: "contato-direto-servicos",
  },
  {
    titulo: "Responda e organize os pedidos",
    texto: "Cada pedido chega com aviso e aparece no painel, com a mensagem de quem quer contratar.",
    detalhes: [
      "Etapas de cada cliente: Novo, Orçamento enviado, Agendado, Concluído ou Não seguiu.",
      "Depois do match, combine o serviço, o endereço, o preço e o dia pelo WhatsApp ou pelo chat do Publike.",
    ],
    link: { href: "/painel", texto: "Meu painel" },
  },
  {
    titulo: "Junte avaliações e mantenha no ar",
    texto: "Depois do serviço, quem contratou pode dar nota e comentar. As avaliações aparecem na sua vitrine.",
    detalhes: [
      "Boas notas trazem mais pedidos: quem procura vê a média antes de chamar.",
      "Os serviços ficam 90 dias no ar. Salvar a vitrine de novo renova o prazo.",
    ],
    imagem: "vitrine",
    link: { href: "/painel/avaliacoes", texto: "Minhas avaliações" },
  },
];

/** O caminho de cada tipo de conta no Publike, do começo ao fim (página de ajuda e assistente). */
export const PERFIS_AJUDA: PerfilAjuda[] = [
  {
    tipo: "pessoa",
    jornadas: [
      {
        id: "trabalho",
        nome: "Procuro trabalho",
        resumo: "Ache vaga perto de casa, curta e converse direto com quem contrata. Tudo grátis.",
        passos: [
          entrar("“Pessoa”"),
          {
            titulo: "Diga onde você mora",
            texto: "Com o CEP (ou a localização do celular), as vagas mais perto aparecem primeiro.",
            detalhes: [
              "Cada vaga mostra a distância e o tempo de ônibus da sua casa até o trabalho.",
              "Não sabe o CEP? Use a localização do celular.",
              "O CEP fica só com você: quem publica não vê onde você mora.",
            ],
            imagem: "onde-mora",
            link: { href: "/?casa=1", texto: "Informar onde moro" },
          },
          {
            titulo: "Preencha o currículo",
            texto: "Leva uns 3 minutos e vale para todas as vagas.",
            detalhes: [
              "O que você faz (sua profissão), habilidades, estudos, experiências, cursos e CNH.",
              "Já tem currículo pronto? Envie o PDF ou a foto da folha: o Publike preenche os campos e você só confere.",
              "Com o currículo, cada vaga mostra o seu % de match: o quanto você combina com o que ela pede.",
              "Vagas que pedem currículo já recebem o seu quando você curte.",
              "Ao salvar, o currículo fica à vista das empresas: elas podem convidar você para uma vaga, sem ver o seu contato.",
            ],
            imagem: "curriculo",
            link: { href: "/perfil/curriculo", texto: "Preencher o currículo" },
          },
          {
            titulo: "Apareça na aba Talentos",
            texto: "Salvou o currículo, já aparece na aba Talentos: as empresas acham você na busca.",
            detalhes: [
              "Atalho: “Currículo”, ao lado de “Publicar grátis” no alto da tela (no computador), ou “Cadastrar meu currículo” no alto da aba Talentos.",
              "Quem visita vê um resumo: o nome encurtado, o bairro, o que você faz, as habilidades e os cargos, sem o nome das empresas.",
              "Empresas, comércios e agências que entraram veem o currículo completo e convidam você para uma vaga.",
              "Telefone, e-mail e o PDF ficam escondidos, e a aba fica fora do Google. O contato só sai no match.",
              "Prefere não aparecer? Desligue “Aparecer na aba Talentos” no fim do currículo: sai da aba na hora.",
            ],
            imagem: "talentos-opcao",
            link: { href: "/talentos", texto: "Ver a aba Talentos" },
          },
          {
            titulo: "Procure do seu jeito",
            texto: "Na busca, filtre e veja as vagas em blocos ou no mapa.",
            detalhes: [
              "Filtros: tipo de contratação (carteira, temporária, diária, freelance…), horário, distância ou tempo de ônibus, e a ordem.",
              "No mapa, aproxime numa região: a lista mostra só o que está ali. “Buscar nesta área” procura a partir dali.",
              "Em Descobrir, as vagas vêm uma por uma: deslize para o lado e curta as que combinam.",
            ],
            imagem: "busca",
            link: { href: "/?tipo=vaga", texto: "Ver vagas perto de mim" },
          },
          {
            titulo: "Curta as vagas que combinam",
            texto: "Toque em “Curtir a vaga”. A empresa vê o seu perfil, o currículo e a mensagem.",
            detalhes: [
              "Mensagem opcional, de até 280 letras (ex.: “Tenho 2 anos de experiência e moro perto”). Sem telefone: o contato sai no match.",
              "Se a empresa fez perguntas, responda ali mesmo, antes de curtir.",
              "Vaga com o selo “Contato direto” libera o WhatsApp na hora em que você curte.",
              "Salve vagas para ver depois e siga a empresa ou o bairro para saber das próximas.",
            ],
            imagem: "curtir",
          },
          {
            titulo: "Acompanhe suas curtidas",
            texto: "No painel, em Candidaturas, você vê o que aconteceu com cada vaga.",
            detalhes: [
              "Etapas: Recebido, Em análise, Entrevista, Contratado ou Encerrado. Chega um aviso a cada mudança.",
              "Se a empresa aceitou e falta o currículo, aparece o pedido: mande e o match sai na hora.",
              "Desistiu? Dá para descurtir enquanto espera resposta.",
            ],
            imagem: "curtidas",
            link: { href: "/painel/curtidas?tipo=vaga", texto: "Candidaturas" },
          },
          {
            titulo: "Deu match: converse",
            texto: "O contato de vocês aparece para os dois. Combine a entrevista.",
            detalhes: [
              "Converse pelo WhatsApp ou pelo chat do Publike, sem sair do site.",
              "Ninguém pode cobrar nada para você conseguir trabalho: taxa, curso, uniforme ou exame pago é golpe. Denuncie.",
              "Na entrevista, prefira lugares movimentados e avise alguém de confiança.",
            ],
            imagem: "match",
          },
          {
            titulo: "Receba as vagas novas",
            texto: "Não achou ainda? Deixe o Publike avisar você.",
            detalhes: [
              "Na busca, toque em “Me avise de vagas assim”: chega um aviso quando entrar vaga nova parecida.",
              "Conhece alguém que faria a vaga? “Indicar pelo WhatsApp” manda o link.",
            ],
          },
        ],
      },
      {
        id: "servicos",
        nome: "Ofereço serviços",
        resumo:
          "Diarista, pedreiro, eletricista, manicure: monte sua vitrine grátis e seja chamado por quem mora perto.",
        passos: [entrar("“Pessoa”"), ...VITRINE],
      },
      {
        id: "casa",
        nome: "Contrato para casa",
        resumo: "Uma faxina, um reparo, uma babá: ache um profissional perto ou publique a vaga da sua casa.",
        passos: [
          entrar("“Pessoa”"),
          {
            titulo: "Busque em Serviços",
            texto: "Na busca, escolha Serviços e o que precisa: diarista, pedreiro, eletricista, manicure…",
            detalhes: [
              "Os profissionais que atendem a sua região aparecem primeiro, no mapa ou em lista.",
              "Na vitrine: o que a pessoa faz, fotos dos trabalhos, preço de referência (“a partir de”) e avaliações de quem já contratou.",
            ],
            imagem: "busca-servicos",
            link: { href: "/?tipo=servico", texto: "Ver serviços perto de mim" },
          },
          {
            titulo: "Toque em Quero contratar",
            texto: "Mande uma mensagem curta com o que precisa, o bairro e o melhor dia.",
            detalhes: [
              "Ex.: “Preciso rebocar um muro de 12 metros no Setor Bueno. Pode ser sábado?”",
              "Sem telefone na mensagem: o contato aparece no match.",
              "Profissional com o selo “Contato direto” libera o WhatsApp na hora.",
            ],
            imagem: "quero-contratar",
          },
          {
            titulo: "Ou publique a vaga da casa",
            texto: "Precisa de alguém fixo ou por diária (diarista, babá, cuidador)? Publique a vaga.",
            detalhes: [
              "Para conta Pessoa, a vaga mostra só uma área de uns 500 metros, nunca o seu endereço.",
              "Quem curtir aparece no seu painel, com perfil e currículo. Você escolhe quem aceita.",
            ],
            imagem: "publicar",
            link: { href: "/publicar", texto: "Publicar vaga grátis" },
          },
          {
            titulo: "Combine e acompanhe",
            texto: "Deu match, o WhatsApp de vocês aparece para os dois.",
            detalhes: [
              "Seus pedidos ficam em “O que você curtiu”, no menu da sua conta, com a etapa: Orçamento enviado, Agendado, Concluído.",
              "Combine o preço e o dia antes. Não pague adiantado para quem você não conhece.",
            ],
            imagem: "curtidas",
            link: { href: "/painel/curtidas", texto: "Meus pedidos" },
          },
          {
            titulo: "Avalie depois do serviço",
            texto: "Dê uma nota e conte como foi.",
            detalhes: ["Sua avaliação ajuda os vizinhos a escolher e valoriza quem trabalha bem."],
          },
        ],
      },
    ],
  },
  {
    tipo: "comercio",
    jornadas: [
      {
        id: "contratar",
        nome: "Contratar",
        resumo: "Loja, bar, salão, oficina, padaria: ache gente do bairro para trabalhar com você, de graça.",
        passos: [
          entrar("“Comércio”", [
            "Com o CNPJ (opcional), o Publike busca os dados públicos e preenche o nome e o endereço da loja.",
          ]),
          publicar(
            "Publique a vaga com o endereço da loja",
            "Leva dois minutos, e dá para começar por um modelo pronto (atendente, caixa, auxiliar de cozinha…).",
            [
              "Com o CEP e o número, o pino fica na porta da loja: quem mora perto vê primeiro, com o tempo de ônibus até aí.",
              "A próxima vaga já vem com o endereço da última.",
              "Diga o salário (ou faixa), os benefícios, a escala e o horário: vaga completa recebe mais curtidas.",
            ],
          ),
          COMO_RECEBER,
          INTERESSADOS,
          TALENTOS,
          ENTREVISTA,
          RENOVAR,
        ],
      },
      {
        id: "servicos",
        nome: "Mostrar serviços",
        resumo: "Salão, oficina, assistência técnica: mostre o que você faz e receba pedidos de quem mora perto.",
        passos: [entrar("“Comércio”"), ...VITRINE],
      },
    ],
  },
  {
    tipo: "empresa",
    jornadas: [
      {
        id: "contratar",
        nome: "Contratar",
        resumo: "Empresa, indústria, condomínio ou ONG: receba candidatos da região, com currículo e triagem.",
        passos: [
          entrar("“Empresa”", [
            "Com o CNPJ (opcional), o Publike busca os dados públicos e preenche o nome e o endereço.",
          ]),
          publicar(
            "Publique a vaga completa",
            "Quanto mais completa, mais gente certa curte. Vaga com carteira, temporária, estágio, diária ou freelance.",
            [
              "Salário ou faixa, comissão e benefícios (vale-transporte, refeição, plano de saúde…).",
              "Escala e horário, escolaridade, experiência, CNH, modelo de trabalho e vaga PcD.",
              "Com o endereço, quem mora perto vê primeiro, com o tempo de ônibus até a empresa.",
            ],
          ),
          COMO_RECEBER,
          INTERESSADOS,
          TALENTOS,
          ENTREVISTA,
          RENOVAR,
        ],
      },
    ],
  },
  {
    tipo: "agencia",
    jornadas: [
      {
        id: "recrutar",
        nome: "Recrutar para clientes",
        resumo: "Agência de emprego ou RH: publique as vagas dos seus clientes, de graça, com o nome da agência.",
        passos: [
          entrar("“Agência / RH”", [
            "O CNPJ da agência é obrigatório (vale também o CNPJ com letras, o novo da Receita).",
          ]),
          {
            titulo: "Peça o selo de verificado",
            texto:
              "Em Perfil › Conta, confirme o seu CPF ou entre com o e-mail da agência e toque em “Pedir o selo”. A equipe do Publike confere o CNPJ e quem cuida da conta, e libera o selo.",
            detalhes: [
              `Verificada, a agência publica até ${LIMITES_CONTA.agenciaVerificada.porDia} vagas por dia (antes: ${LIMITES_CONTA.comum.porDia}) e pode assinar o Plano Agência, com até ${LIMITES_CONTA.comPlano.agencia} no ar (sem plano, ${LIMITES_CONTA.comum.noAr}).`,
              "Quem procura vaga pode conferir o CNPJ na Receita: ele aparece no perfil da agência.",
              "O CNPJ mostra que a agência existe, não quem cuida da conta: sem o selo, o perfil e as vagas mostram esse aviso.",
              "Trocar o CNPJ tira o selo até a nova conferência. A agência que deixa candidatos sem resposta mais de uma vez pode perder o selo.",
            ],
          },
          {
            titulo: "Cadastre os seus clientes",
            texto: "No painel, em Clientes, guarde as empresas para quem você seleciona.",
            detalhes: [
              "Só o nome é obrigatório. Com o CNPJ, o Publike busca na Receita o nome e o endereço.",
              "O endereço do cliente já vai para as vagas dele. Marque “Vagas confidenciais” para o cliente que não quer aparecer.",
              "Quem é o contato no cliente, o telefone e as anotações ficam só com você.",
              "Ao publicar para uma empresa nova, ela também entra em Clientes.",
            ],
            imagem: "clientes",
            link: { href: "/painel/clientes", texto: "Abrir Clientes" },
          },
          publicar(
            "Publique a vaga do cliente",
            "Em cada vaga, escolha o cliente (ou escreva outra empresa) ou marque “Empresa confidencial”.",
            [
              "A vaga sai com o selo “Vaga de agência” e o nome da agência.",
              "Empresa confidencial: na vaga aparece “Empresa confidencial” e o local vira uma área de uns 500 metros, sem o endereço do cliente. No painel, você continua vendo de quem é a vaga.",
              "Publique as vagas de vários clientes da mesma conta, cada uma com o seu local.",
            ],
            "vaga-agencia",
          ),
          {
            ...COMO_RECEBER,
            detalhes: [
              ...(COMO_RECEBER.detalhes ?? []),
              "Quem você aceita recebe o WhatsApp e o e-mail da agência, nunca os do cliente.",
            ],
          },
          INTERESSADOS,
          TALENTOS,
          {
            titulo: "Mande os finalistas ao cliente",
            texto: "No quadro da vaga, marque quem deu match e toque em “Enviar ao cliente”. Depois, mande o link.",
            detalhes: [
              "Escreva o seu parecer de cada pessoa (a IA ajuda a começar). O cliente lê junto com o currículo.",
              "O cliente abre sem criar conta e responde “Quero entrevistar” ou “Não seguir”, com um comentário. A resposta aparece no quadro e chega um aviso.",
              "Telefone, e-mail e o PDF do currículo não aparecem para o cliente: o contato fica com você.",
              "O link vale 30 dias. Renove ou troque quando quiser (trocando, o antigo para de abrir). A página dá para imprimir ou salvar em PDF.",
            ],
          },
          {
            titulo: "Registre a colocação",
            texto:
              "Contratou para o cliente? No quadro, abra o cartão de quem está em Contratados e registre a colocação.",
            detalhes: [
              "O dia em que a pessoa começou, a taxa cobrada do cliente (e se já recebeu) e a garantia de reposição.",
              "O Hoje avisa quando uma garantia está acabando, quando alguém sai dentro dela (reposição) e quanto falta receber.",
              "Na ficha do cliente ficam as taxas, quanto falta receber e quem está em garantia. Só a agência vê.",
            ],
          },
          {
            titulo: "Acompanhe cada cliente",
            texto: "A ficha do cliente junta as vagas, os candidatos e quem foi contratado.",
            detalhes: [
              "Em Minhas vagas e em Candidatos, o filtro “Cliente” mostra só as vagas e os candidatos de uma empresa.",
              "“Planilha dos candidatos” baixa a lista daquele cliente para mandar a ele (o contato só de quem deu match).",
              "Cliente que parou de contratar? Arquive: ele sai da lista ao publicar e as vagas dele continuam como estão.",
            ],
            imagem: "cliente-ficha",
            link: { href: "/painel/clientes", texto: "Ver os clientes" },
          },
          ENTREVISTA,
          RENOVAR,
          {
            titulo: "Sem cobrar do candidato",
            texto: "A agência não pode cobrar nada de quem se candidata.",
            detalhes: [
              "Nem taxa de cadastro, nem curso, nem exame, nem uniforme.",
              "Vaga que cobra é tirada do ar pela moderação, e a conta pode ser suspensa.",
            ],
          },
        ],
      },
    ],
  },
];

/** O endereço da página de um caminho: /ajuda/caminho/pessoa-trabalho. */
export const idDoCaminho = (tipo: TipoConta, jornada: string) => `${tipo}-${jornada}`;

/** Todos os caminhos, com o tipo de conta (para as páginas /ajuda/caminho/[id]). */
export function todosOsCaminhos() {
  return PERFIS_AJUDA.flatMap((p) =>
    p.jornadas.map((j) => ({ id: idDoCaminho(p.tipo, j.id), tipo: p.tipo, jornada: j })),
  );
}

/** O conteúdo da ajuda em texto corrido, para o assistente. */
export function textoDaAjuda() {
  const temas = TEMAS_AJUDA.map((t) => `## ${t.titulo}\n${t.perguntas.map((q) => `- ${q.p}\n  ${q.r}`).join("\n")}`);
  const jornadas = PERFIS_AJUDA.flatMap((p) =>
    p.jornadas.map(
      (j) =>
        `## Passo a passo (conta ${p.tipo}): ${j.nome}\n${j.passos
          .map((x, i) => {
            const link = x.link ? ` (${x.link.texto}: ${x.link.href})` : "";
            const detalhes = (x.detalhes ?? []).map((d) => `\n   - ${d}`).join("");
            return `${i + 1}. ${x.titulo}: ${x.texto}${link}${detalhes}`;
          })
          .join("\n")}`,
    ),
  );
  return [...temas, ...jornadas].join("\n\n");
}
