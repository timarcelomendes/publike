import type { Metadata } from "next";
import { Lista, PaginaDoDocumento, Secao } from "@/components/documentos-legais";

export const metadata: Metadata = {
  title: "Regras do Publike",
  description:
    "O que vale para todo mundo no Publike: vagas e serviços reais, nada de cobrar de quem vai trabalhar, sem discriminação.",
  alternates: { canonical: "/regras" },
};

export default function Regras() {
  return (
    <PaginaDoDocumento
      atual="/regras"
      titulo="Regras do Publike"
      resumo="O que vale para todo mundo aqui: quem publica, quem procura e quem contrata."
    >
      <Secao id="regras" titulo="O que vale para todos">
        <Lista
          itens={[
            "É proibido cobrar qualquer valor de quem vai trabalhar para conseguir a vaga.",
            "Agências de emprego e RH publicam de graça, dizem para qual empresa é a vaga (ou que ela é confidencial) e não podem cobrar nada de quem se candidata: nem cadastro, nem entrevista, nem curso, nem exame. O currículo recebido serve só para a seleção daquela vaga.",
            "Nada de discriminação por cor, gênero, idade, religião, orientação sexual, deficiência ou origem.",
            "Na vaga, a lei não deixa escolher quem trabalha por sexo, idade, cor, aparência, estado civil, filhos, gravidez, religião ou orientação sexual (CLT, art. 373-A, e Lei 9.029/1995): nada de “só homens”, “até 30 anos” ou “boa aparência”. Valem “maior de 18 anos”, o Jovem Aprendiz de 14 a 24 anos e a vaga exclusiva para PCD. A vaga afirmativa (para mulheres, pessoas negras, pessoas com 50 anos ou mais, pessoas LGBTQIA+ ou pessoas trans) é declarada por quem publica, que assume a responsabilidade por ela. Quando a natureza da atividade exige (o papel de uma personagem num comercial, por exemplo), quem publica explica o motivo, assume a responsabilidade, e a equipe do Publike confere antes de a vaga ir ao ar.",
            "Vagas e serviços precisam ser reais, legais e com informação verdadeira. As fotos de trabalhos precisam ser de serviços que a pessoa fez.",
            "Não escreva telefone, e-mail ou links no anúncio: o contato aparece no match.",
            "Desfazer match: qualquer um dos dois pode desistir, dizendo o motivo e escrevendo uma justificativa. A outra pessoa vê só o motivo; a justificativa fica com a equipe, que pode usá-la para avaliar uma conta. O contato some para os dois na hora. Depois, os dois podem tentar de novo enquanto o anúncio estiver no ar. Qualquer um dos dois pode dizer que não quer mais negociar com o outro: aí o outro não consegue mais curtir os anúncios de quem bloqueou nem dar match com ele. Dá para desbloquear quando quiser.",
            "Avaliações: só avalia quem deu match com o serviço. Crítica honesta é bem-vinda, mesmo negativa. Ofensa, ameaça, discriminação ou dados pessoais de alguém não são publicados, e quem escreveu leva uma advertência.",
            "Documentos da admissão: quem contrata pede pelo Publike só o que o registro exige, confere a lista com o contador, usa os arquivos só para a admissão e marca “Entregue ao contador” quando terminar. É proibido pedir atestado de gravidez ou de esterilização (Lei 9.029/1995); certidão de antecedentes criminais, só quando a lei ou a função justifica. Os arquivos somem do Publike em até 30 dias.",
            "Comentários nas vagas: servem para tirar dúvidas sobre a vaga, e quem publicou responde para todo mundo ver. Sem telefone, e-mail ou link (o contato aparece no match), sem ofensa, sem cobrar taxa e sem discriminação, inclusive na resposta de quem publicou. Comentário não é candidatura: para se candidatar, curta a vaga. Quem publicou pode esconder um comentário da própria vaga ou desligar os comentários, e com três denúncias o comentário sai do ar até a equipe olhar.",
            "Indicar uma vaga por e-mail: só para quem você conhece e que pode se interessar. Nada de listas de e-mails: são até 10 indicações por dia, e quem recebe pode parar de receber com um toque.",
            "Nada de conteúdo ofensivo, spam ou anúncio repetido.",
            "Trabalho de menores de 16 anos é proibido, exceto como aprendiz a partir dos 14. Trabalho noturno, perigoso ou insalubre, só a partir dos 18.",
            // o selo com base e a resposta no prazo (migrações 20271008120000 e 20271123120000)
            "O CNPJ no perfil mostra que a empresa existe e está ativa, mas não garante quem está por trás da conta. O selo de verificado vai para a conta com CNPJ que mostra quem cuida dela (o CPF conferido na Receita ou o e-mail da empresa), depois que a equipe do Publike confere.",
            "Quem publica vaga responde quem se candidata. Com alguém esperando a resposta há mais de 5 dias, chega um aviso com prazo de 3 dias; passado o prazo, a vaga continua no ar, mas desce na busca e mostra “Responde devagar” até a resposta. A conta com o selo de verificado que deixa candidatos sem resposta mais de uma vez pode perder o selo.",
            "Quem não seguir as regras pode ter anúncios removidos e a conta suspensa por um tempo ou de vez. A pessoa recebe o motivo por e-mail.",
          ]}
        />
        <p className="text-body-sm text-ink-muted">
          O Publike aproxima as pessoas. O acordo de trabalho ou de serviço é entre quem contrata e quem trabalha.
        </p>
      </Secao>
    </PaginaDoDocumento>
  );
}
