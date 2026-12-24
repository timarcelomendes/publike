import type { Metadata } from "next";
import { ApelidoEntreParenteses } from "@/components/apelido-da-ia";
import Link from "@/components/link";
import { AncoraAntiga } from "@/components/ancora-antiga";
import { CanalDePedidos, Lista, PaginaDoDocumento, Secao } from "@/components/documentos-legais";
import { CONTATO_EMAIL, LOGIN_CELULAR } from "@/lib/config";

export const metadata: Metadata = {
  title: "Política de privacidade",
  description: "Que dados o Publike guarda, quem vê o quê, com quem compartilhamos e seus direitos pela LGPD.",
  alternates: { canonical: "/privacidade" },
};

// com a entrada pelo celular ligada, o provedor do SMS recebe o número (só para mandar o código de entrar)
const SMS = LOGIN_CELULAR ? "a Meta (que manda pelo WhatsApp o código para entrar com o celular), " : "";

export default function Privacidade() {
  return (
    <PaginaDoDocumento
      atual="/privacidade"
      titulo="Política de privacidade"
      resumo="Em palavras simples: o que guardamos, quem vê o quê e os seus direitos."
    >
      {/* links antigos (/privacidade#cookies, #regras) vão para as páginas novas */}
      <AncoraAntiga />
      <Secao titulo="Que dados guardamos">
        <Lista
          itens={[
            "Para entrar: seu e-mail, seu celular ou sua conta Google, Facebook ou LinkedIn. Dessas contas recebemos só o nome e o e-mail. Não publicamos nada nelas e não vemos seus amigos ou contatos.",
            "No perfil: nome, se você é pessoa, comércio, empresa ou agência de emprego, cidade, bairro, foto (opcional), o que você faz e uma apresentação. Agência informa também o CNPJ; comércio e empresa podem informar.",
            "Contato: seu WhatsApp e, se quiser, um e-mail.",
            "O que você faz no site: anúncios, curtidas, matches, denúncias e, no Descobrir, as vagas que salvou ou passou e o que escreveu em “O que você procura?” (só você vê).",
            "Se você preencher: o currículo (o que você faz, habilidades, estudos, experiências, cursos, CNH, quando pode trabalhar) e o PDF que anexar.",
            "Localização dos anúncios: comércio, empresa e agência podem informar o CEP e o endereço, que aparecem na vaga com o ponto exato, como uma fachada. Vaga de pessoa física e de empresa confidencial guardam só a região, uma área de uns 500 metros, sem endereço.",
            "CEP de casa (opcional, em “Onde você mora?”): guardamos o CEP e um ponto arredondado, de uns 300 metros, só para medir a distância e o tempo de ônibus até as vagas. Ninguém mais vê. Sem conta, fica só no seu navegador. “Esquecer onde moro” apaga. Se você deixou as empresas acharem o seu currículo, entra também na contagem do mapa de talentos: a empresa vê só quantas pessoas moram perto da vaga e em que bairros, em grupos de 5 ou mais, nunca quem é nem onde mora.",
            "Quando você usa “Perto de mim”, a localização serve só para a busca e não fica salva no seu perfil.",
            "Quantas vezes cada anúncio foi aberto, para a ordem “Mais relevantes”: uma vez por pessoa por dia, sem guardar quem. O endereço de internet e o navegador viram um código que muda todo dia, e nem o Publike consegue saber de quem era. Fica 30 dias.",
            "Quanto tempo as páginas do site ficam na tela, para melhorar o que as pessoas mais usam: só a soma do dia por tipo de página (por exemplo, “página de vaga”), sem guardar quem, o endereço da página, o endereço de internet nem o aparelho. Nada fica guardado no seu navegador para isso.",
            "Ao criar a conta: de onde você chegou ao Publike (a campanha do anúncio, como google:servicos, ou o site que mandou você, como a busca do Google, uma IA ou o Instagram) e a primeira página que abriu. Serve para saber quais canais e quais páginas trazem gente, e a equipe vê só os números somados. Veja os cookies publike_origem, publike_chegada e publike_entrada em Cookies.",
          ]}
        />
      </Secao>

      <Secao titulo="Quem vê o quê">
        <Lista
          itens={[
            "Qualquer pessoa vê seu perfil público e seus anúncios no ar.",
            "Quem publicou vê quem curtiu o anúncio, com o perfil e a mensagem. Numa vaga, vê também o currículo de quem preencheu.",
            "Quem publicou pode marcar em que etapa cada pessoa está (numa vaga: em análise, entrevista, contratado, não seguiu; num serviço: orçamento enviado, agendado, concluído, não seguiu). Quem curtiu vê a etapa e recebe um aviso quando ela muda. Quem publicou também pode escrever uma anotação, que fica só com ele, e baixar a lista de uma vaga numa planilha, só para organizar a seleção. Na planilha, o WhatsApp e o e-mail só aparecem depois do match, como na tela.",
            "Quem publicou uma vaga também pode receber as candidaturas dela no sistema da própria empresa (um CRM, por exemplo), pela API do Publike, com as mesmas regras: o perfil, a mensagem, o currículo de quem preencheu e, só depois do match, o WhatsApp e o e-mail. O que chega lá fica também com a empresa, que responde por esses dados pela LGPD.",
            "Depois do match, os dois podem conversar pelo Publike. Só vocês dois leem a conversa; ela some para os dois se o match for desfeito e é apagada junto com a conta. O aviso de mensagem nova (no site e por e-mail) não leva o texto da mensagem. Quem mandou vê quando a mensagem foi lida. Para não mostrar, desligue a confirmação de leitura em Preferências; aí você também não vê quando leram as suas.",
            "Seu WhatsApp e seu e-mail de contato aparecem para a outra pessoa de um match ou de uma conexão aceita e, se você liberar, para a empresa com plano que pedir conexão com você (veja Conexões, abaixo).",
            "Se você marcar “Receber pelo WhatsApp” (em Preferências, ao curtir uma vaga ou no quadro de candidatos), o Publike manda pelo WhatsApp oficial, no número do seu perfil, os avisos do andamento (o match, a entrevista, o retorno e perguntas como “A empresa te respondeu?”) e, para quem contrata, as candidaturas novas. O Publike não lê as suas conversas com empresas ou candidatos. Quando você toca num botão da mensagem, a resposta entra no Publike como se você respondesse no site. O número e o texto do aviso passam pela Meta, dona do WhatsApp, para a mensagem chegar. Para parar, desmarque em Preferências ou responda PARAR no WhatsApp.",
            "Se você escrever para o WhatsApp oficial do Publike, a IA do Publike lê a sua mensagem e as últimas da conversa para responder, e a equipe do Publike também pode ler e responder por ali. O Publike guarda o texto das mensagens, o nome do seu perfil no WhatsApp e, se você veio de um anúncio do Publike no Instagram ou no Facebook, qual foi o anúncio. Se você mandar um áudio, ele vira texto (é o texto que fica na conversa) e o áudio não fica guardado. Se mandar a sua localização, ela serve só para achar as vagas perto e também não fica guardada. As mensagens ficam guardadas 180 dias e passam pela Meta, dona do WhatsApp, e pela empresa da IA, só para a resposta sair.",
            "Se você mandar para o WhatsApp oficial do Publike o PDF ou a foto do seu currículo, ou contar o seu trabalho para montar o currículo por ali, a IA do Publike lê só para preencher os campos, com o seu aceite (veja Dados fora do Brasil). O arquivo não fica guardado. O currículo montado fica 7 dias, o tempo do link “Conferir e salvar”, e só vai para o seu perfil se você salvar.",
            "Se você mandar para o WhatsApp oficial do Publike a foto, o PDF ou o texto de uma vaga, a IA do Publike lê para preparar a vaga e manda o link para você conferir e publicar. A foto e o PDF não ficam guardados: o que foi lido (o cargo, o salário, o horário, o lugar e o resto da vaga) fica 30 dias, o tempo do link, e depois só o nome do cargo, para o Publike contar quantas vagas chegaram por ali; em 180 dias, sai tudo, como as mensagens. Nada vai ao ar sem você tocar em Publicar.",
            "Recomendações que escrevem para você só aparecem no seu perfil depois que você aprova, e você pode esconder qualquer uma depois.",
            "O CNPJ de agência, comércio ou empresa aparece no perfil e nos anúncios, para quem usa o site conferir na Receita.",
            "Denúncias só a moderação vê. Quem publicou não sabe quem denunciou. Na denúncia de uma pessoa (pela conversa do site ou pelo WhatsApp do Publike), ficam guardados quem denunciou, quem foi denunciado, a vaga da conversa e o que você contou, para a equipe analisar; a pessoa denunciada não fica sabendo quem denunciou.",
            "Seu CEP de casa ninguém vê: nem quem publica, nem a moderação pelo site.",
            "Para achar o CEP no mapa, o site consulta a BrasilAPI, o ViaCEP e o OpenStreetMap só com o CEP e o número, sem seu nome.",
            "Não vendemos seus dados.",
          ]}
        />
      </Secao>

      <Secao id="curriculo" titulo="Seu currículo">
        <Lista
          itens={[
            "Não aparece no Google. Ao salvar, um resumo aparece no seu perfil e na aba Talentos da busca, e você pode desligar (veja abaixo).",
            "Só vê quem anunciou uma vaga que você curtiu, e só enquanto a curtida existir. Desfez a curtida, deixou de ver.",
            "Se a vaga é de uma agência de emprego, a agência pode mostrar seu currículo à empresa contratante daquela vaga, só para a seleção. Pelo link de finalistas do Publike, a empresa vê o currículo e o parecer da agência, sem o seu telefone, o e-mail nem o PDF, e você recebe um aviso.",
            "A agência pode ter uma equipe: pessoas com login próprio que cuidam das vagas dela. Elas veem o mesmo que a agência vê das candidaturas às vagas dela, e o que cada uma faz fica anotado para a agência.",
            "Ao salvar o currículo, ele fica à vista das empresas: quem tem vaga na sua cidade vê o currículo em Talentos, com o nome encurtado e sem telefone nem e-mail (fora o pedido de conexão de empresa com plano, se você liberar; veja Conexões, abaixo), e pode convidar você para a vaga. Se você desligar “Deixar as empresas me encontrarem”, some da lista na hora, e a escolha fica guardada.",
            "Ao salvar o currículo, qualquer visitante vê um resumo na aba Talentos da busca e no seu perfil: o nome encurtado, o bairro, o que você faz, as habilidades, os cursos, os estudos e os cargos, sem o nome das empresas. Empresas, comércios e agências que entraram veem o currículo completo e a foto, e podem convidar você para uma vaga. Telefone, e-mail e o PDF continuam escondidos, e a aba fica fora do Google. Se você desligar “Aparecer na aba Talentos”, sai da aba e do perfil na hora.",
            "Se você se candidatou a uma vaga de uma empresa, foi aceito e deixou o currículo visível, essa empresa pode convidar você para outra vaga dela nos 6 meses seguintes. Você recebe o convite e decide se curte. Para não aparecer, é só desligar o currículo visível.",
            "Empresas com plano podem ligar o convite automático numa vaga: quando o seu currículo combina com ela, o convite chega sozinho, sem o contato da empresa, e você decide se curte. São no máximo 2 convites automáticos por semana, somando todas as empresas. Para não receber, desligue “Convites automáticos de empresas” em Preferências.",
            "Conexões: quem está na aba Talentos e as empresas, comércios e agências podem pedir conexão um com o outro, mesmo sem vaga. Antes do sim, a empresa vê só o nome encurtado, sem foto. Se o outro lado aceitar, o nome inteiro, o WhatsApp e o e-mail dos dois aparecem e vocês conversam pelo Publike (só vocês dois leem). Qualquer um desfaz quando quiser: os contatos deixam de aparecer e, sem um match numa vaga, a conversa some para os dois.",
            "Contato no pedido de conexão (desde 16/11/2026): quando uma empresa, comércio ou agência com plano do Publike (ou nos 15 dias grátis dele) pede conexão com você, ela já vê o seu nome inteiro, a foto, o WhatsApp e o e-mail, e a conversa pelo Publike abre na hora, sem esperar o seu sim. Você vê o contato dela também e recebe um aviso dizendo quem foi. Vale só se você deixou as empresas encontrarem o seu currículo e não desligou “Mostrar meu WhatsApp e e-mail às empresas com plano”, em Quem vê seu currículo. Para quem já estava no Publike, vale a partir de 23/11/2026, a não ser que libere antes ou desligue. Cada empresa vê no máximo 30 contatos assim a cada 24 horas (5 nos 15 dias grátis). Se você recusar o pedido, a conversa fecha, mas o que a empresa já viu não volta.",
            "O PDF fica guardado num lugar fechado e só abre com um link que vale por uma hora.",
            "O PDF vai do jeito que você enviar. Se tiver telefone, e-mail ou endereço, quem anunciou a vaga vê esses dados.",
            "Se você usar “Tem a arte da vaga?” ao publicar, a imagem vai para a IA só para preencher os campos da vaga. Nada é publicado antes de você conferir, e a imagem não fica guardada no Publike.",
            "Se você usar “Já tem currículo pronto?”, o PDF ou as fotos vão para a IA só para preencher os campos, e nada é salvo antes de você conferir. Telefone, e-mail e endereço não entram nos campos. As fotos não ficam guardadas no Publike; o PDF fica anexado ao currículo, e você pode tirar.",
            "A IA pode ler o seu currículo para sugerir melhorias, quando você pede (“Melhorar com a IA”, em Meu currículo). Ela recebe o que está no formulário, sem seu nome, foto, bairro ou contato, e nada é salvo antes de você escolher o que usar. Se você deixa o currículo visível em Talentos, a IA do Publike também o lê uma vez (e de novo quando você muda), do mesmo jeito, sem nome, foto, bairro ou contato, para indicar até 3 funções para as quais você está pronto ou que combinam com treinamento. As empresas acham você em Talentos por essas funções e, nas vagas da sua função, veem que você está pronto para assumir e o porquê; você pode tirar qualquer uma em Meu currículo. A nota dessa leitura e o que melhorar não aparecem para nenhuma empresa. Quando você se candidata a uma vaga, ou deixa o currículo visível em Talentos e já trabalhou na função de uma vaga no ar, a IA compara o que você fazia nesses trabalhos com o que a vaga pede, do mesmo jeito, sem nome, foto, bairro ou contato: a resposta (as mesmas atividades, parte delas ou outras) entra no % de combina que você e a empresa veem. A faixa salarial vem de dados públicos do Ministério do Trabalho (Novo Caged). A nota do currículo e o que abre mais vagas são só seus: nenhuma empresa vê.",
            "Se você mandou seu currículo por fora (WhatsApp, e-mail ou em mãos) para quem publicou uma vaga, essa pessoa ou agência pode chamar você pelo Publike. A IA lê o PDF ou a foto só para montar os campos do currículo, sem telefone nem e-mail, e o arquivo não fica guardado. O que foi lido fica no convite até você aceitar e salvar o seu, dizer que não tem interesse ou o convite vencer (14 dias). Você só entra na vaga se aceitar.",
            "Você corrige ou apaga o currículo quando quiser, em Meu perfil > Meu currículo. Excluir a conta apaga junto.",
            "Conquistas: uns dias depois de um match numa vaga, o Publike pergunta se você começou a trabalhar. Se você disser que sim e escolher “Mostrar”, aparece para quem está perto o seu primeiro nome com a inicial, a foto, a vaga, a empresa e o bairro. Quem publicou a vaga fica sabendo da sua resposta e pode confirmar (a conquista ganha o selo “Confirmado pela empresa”) ou dizer que não é verdade (ela sai do Publike). Dá para tirar a conquista quando quiser, e “Só para mim” não mostra nada.",
            "Indicar uma vaga por e-mail: quem tem conta pode mandar uma vaga para o e-mail de um amigo, sem recado. Se o e-mail já tem conta, a indicação chega no sino da conta. Se não tem, o Publike manda um e-mail só, em nome de quem indicou, e guarda o endereço por 14 dias (depois fica só um código que não deixa ver o e-mail, para os limites: a mesma pessoa recebe no máximo 3 indicações por mês). Quem indicou não fica sabendo se o e-mail tem conta nem se a pessoa se candidatou. “Parar de receber”, no fim do e-mail, tira o endereço da lista de vez.",
          ]}
        />
      </Secao>

      <Secao id="visitas" titulo="Quem viu seu perfil">
        <Lista
          itens={[
            "Quando alguém que entrou na conta abre seu perfil, seu currículo (a página na aba Talentos) ou, se for quem publicou a vaga, a sua candidatura, o Publike anota quem foi, o que abriu e quando. Quem não entrou vira só um número.",
            "Você vê essas visitas em Meu painel > Quem viu seu perfil, dos últimos 30 dias. As anotações são apagadas depois de 90 dias.",
            "Do mesmo jeito, quem você visita fica sabendo que foi você: empresas, comércios e agências pelo nome; pessoas pelo nome encurtado (ex.: Maria S.), com o que fazem e o bairro.",
            "Pessoa pode ligar “Navegar sem aparecer”: quem ela visita vê só que alguém preferiu não aparecer. Em troca, ela também não vê o nome das pessoas que a visitaram. Empresas, comércios e agências aparecem sempre.",
            "Quando uma empresa vê seu perfil, seu currículo ou sua candidatura, chega um aviso no sino (no máximo um da mesma empresa por semana). As outras visitas viram um resumo por dia. Não mandamos e-mail, e você pode desligar os avisos.",
            "Não contam: você mesmo, a equipe da sua agência, contas suspensas e quem você bloqueou.",
          ]}
        />
      </Secao>

      <Secao id="quem-contrata-perto" titulo="Quem contrata perto e o QR code">
        <Lista
          itens={[
            "Em Quem contrata perto, se você quiser levar o currículo impresso, escolhe os lugares e o Publike imprime uma cópia do seu currículo para cada um, com o nome do lugar e um QR code próprio.",
            "Quem escaneia o QR code vê o currículo exatamente como foi impresso (o que você já entregou em papel), sem nada a mais. A página não aparece no Google.",
            "O Publike conta quantas vezes cada cópia foi aberta e avisa você na primeira vez, com o nome do lugar. Não sabemos quem, dentro do lugar, abriu.",
            "Você pode desligar a página de qualquer cópia: quem escanear depois não vê mais o currículo.",
          ]}
        />
      </Secao>

      <Secao id="empresas-da-receita" titulo="Empresas da Receita Federal">
        <Lista
          itens={[
            "O Publike usa os dados abertos do CNPJ que a Receita Federal publica todo mês: nome, ramo, data de abertura, endereço, telefone e e-mail de empresas ativas de Goiás. Não usamos o arquivo de sócios nem CPF.",
            "Esses dados servem para: preencher o endereço quando a empresa publica uma vaga pelo CNPJ ou pelo nome; mostrar, para quem procura trabalho, os comércios perto de casa que costumam contratar a sua função (e, no “Quero trabalhar aqui”, avisar a empresa que está no Publike ou mostrar o telefone e o caminho até ela); e para a equipe do Publike convidar empresas, agências de emprego e prestadores de serviço a usar o site, que é grátis.",
            "Do MEI, que quase sempre é uma pessoa trabalhando em casa, não guardamos rua, número nem complemento. O MEI não aparece na busca, no mapa nem nas listas de quem procura trabalho: só a equipe vê, para o convite.",
            "O e-mail da Receita é visto só pela equipe do Publike. O telefone de empresa (nunca de MEI) aparece para quem procura trabalho só quando a pessoa toca em “Quero trabalhar aqui” e a empresa ainda não está no Publike, para ela ligar ou chamar no WhatsApp. Todo convite da equipe diz de onde veio o contato e traz o jeito de pedir para não receber mais.",
            <>
              Não quer que a sua empresa ou o seu MEI receba convites do Publike? Peça por <CanalDePedidos /> e
              tiramos o seu CNPJ das listas.
            </>,
          ]}
        />
      </Secao>

      <Secao id="chatgpt" titulo="O Publike no ChatGPT e em outras IAs">
        <Lista
          itens={[
            "O app do Publike no ChatGPT (e nas outras IAs que usam o mesmo padrão, o MCP) mostra só o que qualquer visitante vê no site: as vagas no ar e os detalhes de cada uma. Ele não pede login e não recebe o seu nome, a sua conta nem a conversa com a IA.",
            "Para buscar, o app recebe só o que a IA manda: a função, a cidade, o bairro e o tipo de contratação. Isso serve só para devolver as vagas e não fica guardado.",
            "Para evitar abuso, o endereço de internet de quem chama o app vira um código, que fica só na memória do servidor por um minuto, para limitar a 60 buscas por minuto. Ele não é gravado.",
            "Os links das vagas levam a marca de origem “chatgpt”, para o Publike saber quantas pessoas chegam pelo app (veja Que dados guardamos).",
            "O app não se candidata por você: para se candidatar, você abre a vaga no Publike e entra na sua conta, como no site.",
          ]}
        />
      </Secao>

      <Secao id="cpf" titulo="O CPF de quem contrata">
        <Lista
          itens={[
            "Quem contrata sem CNPJ (pessoa física, ou comércio e empresa sem o CNPJ no perfil) confirma o CPF uma vez, antes de publicar, mudar a vaga ou responder os candidatos. Empresa e agência com o CNPJ no perfil não confirmam. É para quem se candidata saber que existe uma pessoa de verdade por trás da vaga e para o Publike ter a quem pedir explicação se houver golpe.",
            "Conferimos o CPF, o nome completo e a data de nascimento na base da Receita Federal. A consulta passa pela Didit, que pergunta à Receita pelo Serpro e diz se os dados batem. A Didit guarda o registro de cada consulta, que serve de prova de que ela foi feita.",
            "Guardamos o CPF cifrado (só o servidor do Publike tem a chave), o nome que a Receita tem, os 2 últimos números do CPF e quando e por onde foi conferido. A data de nascimento serve só para a consulta e não fica guardada.",
            "A vaga mostra “Publicado por” com o primeiro nome e uma inicial de quem confirmou o CPF, do nome que a Receita tem (por exemplo, “Ana S.”), e “CPF conferido”. Ninguém vê o número, a data nem o nome completo. A equipe do Publike abre o CPF só quando precisa (uma denúncia de golpe ou um pedido da Justiça), e fica anotado quando abriu.",
            "Cada conta pode tentar até 5 vezes por dia. Assim o formulário não serve para testar o CPF de outras pessoas. De cada tentativa, guardamos por 6 meses o resultado, um código do CPF (não o número) e, quando a consulta não deu, o motivo técnico.",
          ]}
        />
      </Secao>

      <Secao id="registros-de-acesso" titulo="Os registros de acesso">
        <p>
          Como pede o Marco Civil da Internet (Lei 12.965/2014, art. 15), guardamos por 6 meses a data, a hora e o
          endereço de internet (IP) de quem entra na conta, com o navegador, e o mesmo quando a conta publica vaga, marca
          entrevista ou confere o CPF. Esses registros ficam sob sigilo: só a equipe do Publike vê, e só os entregamos
          com ordem da Justiça. Depois de 6 meses, são apagados.
        </p>
      </Secao>

      <Secao titulo="Para que usamos">
        <p>
          Para o Publike funcionar (mostrar anúncios, conectar quem deu match e avisar você) e para manter o site seguro
          (limites contra abuso, denúncias e moderação).
        </p>
        <p>
          Usamos serviços de terceiros só para isso: a Vercel (onde o site fica hospedado), o Supabase (banco de dados,
          login e fotos), o OpenFreeMap, com dados do OpenStreetMap (mapas), o Zoho (envio dos e-mails de aviso), a
          OpenAI e a Anthropic (as IAs que revisam o texto dos anúncios, ajudam a escrever e leem o currículo que você
          enviar; o site usa uma delas em cada tarefa, e a gravação do currículo falado vira texto sempre na OpenAI), a
          Cloudflare
          (a verificação contra robôs na hora de entrar), {SMS}a BrasilAPI (que traz os dados públicos do CNPJ
          na Receita
          para preencher o perfil; só enviamos o número do CNPJ), o Google Ads e a Meta, dona do Instagram e do
          Facebook (os dois só se você aceitar os cookies de propaganda; veja Cookies), e, se você escolher entrar com
          eles, Google, Facebook ou LinkedIn.
        </p>
        <p id="ia" className="scroll-mt-24">
          A IA do Publike
          <ApelidoEntreParenteses /> recebe só o texto do anúncio (título, descrição, valor, horário, bairro e, na vaga de agência, o nome da
          empresa contratante), nunca seu contato. Quando ela acha um anúncio suspeito, ele sai do ar até uma pessoa da
          moderação olhar. No Descobrir, a IA recebe o que você escreveu em “O que você procura?”, o que você faz, as
          habilidades, as experiências, os cursos, a CNH e os horários do currículo, e o texto das vagas, só para pôr
          primeiro as que combinam com você; nunca seu nome ou contato. Se quem publicou a vaga que você curtiu pedir o
          resumo da IA, ela recebe a vaga, o currículo, as respostas e o recado, para apontar pontos fortes e o que
          conferir; nunca seu nome, foto ou contato, e ela não decide nada: quem decide é a pessoa. Se a empresa usa a
          Triagem com IA, a IA compara o currículo de quem está em Talentos ou curtiu a vaga com os critérios da vaga, sem nome,
          foto ou contato; ela não recusa ninguém. Na vaga, avisamos quando a empresa usa a Triagem com IA. Se o seu
          currículo está visível em Talentos, a IA lê também o currículo (o que você faz, as experiências, os estudos,
          os cursos, as habilidades, a CNH e os horários; nunca nome, foto, bairro ou contato) para indicar as funções
          para as quais você está pronto; você vê e pode tirar cada uma em Meu currículo. Quer que
          uma pessoa reveja? Escreva para o Publike em Sugestões e erros.
          Nos testes que uma vaga pede, quem publicou vê só o resultado e as
          respostas do teste; eles são apagados 12 meses depois que a vaga sai do ar. No “Já tem currículo
          pronto?”, a IA recebe o PDF ou as fotos do currículo que você enviou, só para preencher os campos do seu
          currículo. Se você contar falando, a gravação vai para a OpenAI só para virar texto, e a IA recebe esse texto
          só para preencher os campos; a gravação não fica guardada no Publike. No convite de quem publicou uma vaga, a
          IA recebe o currículo que você mandou para ela, só para isso também. No “Melhorar com a IA”, ela recebe o que
          está no formulário do seu currículo e o texto de vagas parecidas, só quando você pede; nunca seu nome, foto
          ou contato. No
          assistente de ajuda, a IA recebe as mensagens da conversa e, se você entrou, seu primeiro nome e o bairro que
          você escolheu; nunca seu contato. A conversa fica só no seu navegador, não no Publike. O que você manda em
          Sugestões e erros fica guardado para a equipe ler, com o e-mail, se você informar.
        </p>
        <p id="entrevista-video" className="scroll-mt-24">
          Entrevista em vídeo: se a empresa de uma vaga que você curtiu pedir, você grava as respostas pelo celular (ou
          escreve, quando a empresa deixa; em vaga exclusiva para PCD, sempre). Os vídeos ficam guardados no Publike, e
          só você e a empresa da vaga veem, até 6 meses depois que a vaga sai do ar; depois disso, são apagados. Para
          resumir, a gravação vai para a OpenAI só para virar texto, e a IA recebe esse texto e a vaga, sem seu nome,
          foto ou contato. A IA lê só o que você disse: ela não avalia rosto, voz, sotaque nem jeito de falar, não dá
          nota e não decide nada. Na página da entrevista, “Apagar meus vídeos” apaga os vídeos, as respostas e o resumo
          na hora.
        </p>
        <p id="proposta" className="scroll-mt-24">
          Proposta de trabalho: quando a empresa manda uma proposta pelo Publike, guardamos o que ela escreveu (o
          salário, o início, o horário, os benefícios, o recado e o primeiro dia) e a sua resposta, com a data e a hora.
          A resposta é um registro, não uma assinatura eletrônica.
        </p>
        <p id="documentos-admissao" className="scroll-mt-24">
          Documentos da admissão: depois de aceitar a proposta, você pode mandar pelo Publike a foto ou o PDF dos
          documentos que a empresa pediu, ou levar no primeiro dia. Antes do primeiro arquivo, você concorda com o envio.
          Nesse caso, a empresa é a controladora dos seus dados (é ela quem decide o que fazer com eles, como mandar ao
          contador para o registro) e o Publike é o operador: só guarda os arquivos para ela. Só você e a empresa da vaga
          abrem, por links que vencem em minutos; nenhuma IA lê e nada vai para fora do Publike. Os arquivos são apagados
          7 dias depois que a empresa marca “Entregue ao contador” ou 30 dias depois do primeiro dia, o que vier
          primeiro. Antes da entrega, você apaga quando quiser na página da proposta. A empresa não pode pedir atestado de
          gravidez ou de esterilização (Lei 9.029/1995), e o Publike não aceita esse item na lista.
        </p>
        <p>
          Você recebe avisos por e-mail de curtidas, matches e moderação. Para não receber mais, desmarque a opção em{" "}
          <Link href="/perfil" className="underline">
            Meu perfil
          </Link>
          . Avisos sobre suspensão da conta são enviados mesmo assim.
        </p>
      </Secao>

      <Secao id="bases-legais" titulo="Com que base na lei">
        <Lista
          itens={[
            "Para o Publike funcionar para você (conta, anúncios, curtidas, match, conversa, currículo e avisos): é o uso do site que você pediu, a execução do contrato (LGPD, art. 7º, V).",
            "Para manter o site seguro (limites contra abuso, moderação, denúncias e o registro do que a equipe fez): o legítimo interesse do Publike e de quem usa o site (art. 7º, IX) e a defesa em processo, se precisar (art. 7º, VI).",
            "O que é opcional (o CEP de casa, a localização do “Perto de mim” e o que você escreve em “O que você procura?”): seu consentimento, que você retira quando quiser apagando a informação (art. 7º, I).",
            "Os cookies de propaganda (o Google Ads e o aviso à Meta, dona do Instagram e do Facebook): seu consentimento, no aviso de cookies; você desliga cada um quando quiser na página Cookies (art. 7º, I).",
            "O CPF de quem contrata e o nome curto na vaga (“Publicado por”): o legítimo interesse de quem procura trabalho e do Publike, para evitar golpes (art. 7º, IX), e a defesa em processo, se precisar (art. 7º, VI).",
            "Os registros de acesso (a data, a hora e o IP): a obrigação do Marco Civil da Internet (LGPD, art. 7º, II, e art. 16, I).",
            "Os dados abertos do CNPJ da Receita Federal (para preencher a empresa, o Quem contrata perto e os convites às empresas): dados que a própria Receita torna públicos, usados para a finalidade de aproximar quem contrata de quem procura trabalho, e o legítimo interesse do Publike (art. 7º, IX, e § 4º).",
          ]}
        />
      </Secao>

      <Secao id="fora-do-brasil" titulo="Dados fora do Brasil">
        <p>
          Alguns dos serviços acima guardam ou processam dados em servidores fora do Brasil, como nos Estados Unidos
          (por exemplo, a Vercel, a Meta, dona do WhatsApp, do Instagram e do Facebook, a OpenAI, a Anthropic
          {LOGIN_CELULAR ? ", a Cloudflare e o Twilio" : " e a Cloudflare"}). A consulta do CPF passa pela Didit, que
          processa os dados na União Europeia, que a ANPD reconhece como de proteção adequada (LGPD, art. 33, I).
          Mandamos para cada um só o necessário para a
          parte dele no trabalho, e eles seguem regras de segurança e privacidade próprias.
        </p>
        <p>
          Para responder as suas mensagens e fazer o que você pede no site e no WhatsApp, essa transferência é necessária
          para o serviço que você pediu (LGPD, art. 33, IX). Para a IA ler o seu currículo (o PDF, as fotos, a gravação
          ou o que você conta para montar o currículo), pedimos o seu aceite antes, com o aviso de que a IA fica fora do
          Brasil (LGPD, art. 33, VIII): no site, ao enviar o arquivo ou gravar, com o aviso junto do botão; no WhatsApp,
          ao responder ao currículo ou mandar o arquivo depois do aviso, ou tocando em “Pode ler”. Guardamos quando e
          onde você aceitou. Para tirar o aceite, escreva <strong>sem IA</strong> no WhatsApp do Publike ou peça pelo
          canal abaixo; depois disso, a IA não lê mais o seu currículo, e você pode preenchê-lo no site sem ela.
        </p>
      </Secao>

      <Secao id="cookies" titulo="Cookies">
        <p>
          O Publike usa os cookies necessários para funcionar (para você continuar conectado e para lembrar suas
          escolhas). Os de propaganda, para o Google e a Meta (Instagram e Facebook) saberem se nossos anúncios trazem
          gente ao site, só com o seu aceite. Para a Meta, quem avisa é o servidor do Publike, sem o código da Meta na
          página, e vai só o momento (como a vaga publicada), o começo do endereço da página, o IP, o navegador e dois
          números guardados no seu navegador; nunca o seu nome, telefone, e-mail ou currículo. A lista completa e a
          opção de ligar ou desligar cada um estão em{" "}
          <Link href="/cookies" className="underline">
            Cookies
          </Link>
          .
        </p>
      </Secao>

      <Secao titulo="Por quanto tempo">
        <Lista
          itens={[
            "Anúncios saem das buscas no fim do prazo escolhido ao publicar (30 dias, se nada foi escolhido), a não ser que você renove. Vaga “sem prazo” fica até ser encerrada.",
            "Avisos (curtidas e matches) são apagados depois de 90 dias. O registro dos e-mails enviados, depois de 30 dias.",
            "Quando você exclui a conta, apagamos na hora seu perfil, contato, foto, currículo, anúncios, curtidas e matches. Fica só um registro sem nome e sem contato (o tipo de conta, a cidade, as datas e o motivo, se você quiser contar), que some em 12 meses.",
            "Os registros de acesso (a data, a hora e o IP) ficam 6 meses, mesmo se a conta for excluída antes, porque a lei pede. O CPF conferido sai 6 meses depois de a conta ser excluída; cada tentativa de conferir, em 6 meses.",
            "O registro do que a moderação fez (por exemplo, a remoção de um anúncio ou a suspensão de uma conta) fica guardado para a segurança do site, mesmo depois que a conta é excluída.",
          ]}
        />
      </Secao>

      <Secao id="direitos" titulo="Seus direitos (LGPD)">
        <Lista
          itens={[
            <>
              Saber se guardamos dados seus e ver quais são: quase tudo está em{" "}
              <Link href="/perfil" className="underline">
                Meu perfil
              </Link>
              . Para receber uma cópia de tudo, é só pedir.
            </>,
            "Corrigir dados incompletos ou errados, em Meu perfil, a qualquer hora.",
            "Apagar seus dados: Excluir conta apaga na hora (veja abaixo).",
            "Pedir a anonimização ou o bloqueio de dados desnecessários e a portabilidade (uma cópia para levar a outro serviço).",
            "Saber com quem compartilhamos: a lista está em “Para que usamos”.",
            "Retirar o consentimento do que é opcional: “Esquecer onde moro” e apagar o que você escreveu em “O que você procura?”.",
            <>
              Reclamar na Autoridade Nacional de Proteção de Dados (ANPD), em{" "}
              <a href="https://www.gov.br/anpd" className="underline" target="_blank" rel="noopener noreferrer">
                gov.br/anpd
              </a>
              .
            </>,
          ]}
        />
        <p>
          O Publike (publike.org) é o responsável pelos seus dados, o controlador, como diz a LGPD. Pedidos e dúvidas
          sobre os seus dados: <CanalDePedidos />. Respondemos em até 15 dias.
        </p>
      </Secao>

      <Secao id="apagar-dados" titulo="Como apagar seus dados">
        <Lista
          itens={[
            <>
              Entre no Publike, abra{" "}
              <Link href="/perfil" className="underline">
                Meu perfil
              </Link>{" "}
              e toque em <strong>Excluir conta</strong>, no fim da página. Tudo é apagado na hora: perfil, contato,
              foto, anúncios, curtidas e matches.
            </>,
            "Se você entrou com Google, Facebook ou LinkedIn, também pode tirar o acesso do Publike nas configurações da própria conta (em “Apps e sites” ou “Apps conectados”). Isso não apaga seus dados aqui: para isso, use Excluir conta.",
            CONTATO_EMAIL
              ? `Não consegue entrar? Escreva para ${CONTATO_EMAIL} pedindo a exclusão.`
              : "Não consegue entrar? Fale com a gente pelo e-mail de contato do site pedindo a exclusão.",
          ]}
        />
      </Secao>
    </PaginaDoDocumento>
  );
}
