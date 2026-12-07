/**
 * As cartas do Desafio (07/12/2026, Marcelo: "jogo de cartas para o desafio, usando a lógica do descobrir, [...] as
 * respostas serem selecionadas em cartas"; "precisa ser hoje"). Cinco atitudes por situação: a pessoa arrasta para a
 * direita o que faria e para a esquerda o que não faria, e vê na hora o que um recrutador faria e por quê. Escritas a
 * partir da resposta de referência de cada situação (privado.desafio_situacoes.referencia). Por enquanto no código, pelo
 * id da situação; sem cartas, a situação segue só com a resposta falada.
 */
export type CartaDoDesafio = {
  /** a atitude, na primeira pessoa ("Chamo o fiscal para conferir o caixa") */
  texto: string;
  /** o que um recrutador faria */
  faria: boolean;
  /** o porquê, numa frase */
  porque: string;
};

const CARTAS: Record<string, CartaDoDesafio[]> = {
  // atendimento 1: Troco errado (semana de 07/12/2026)
  "d915a2cc-5847-4c2e-9966-32b307f6326c": [
    {
      texto: "Peço desculpas pelo transtorno e escuto sem discutir",
      faria: true,
      porque: "Com o cliente nervoso, a calma e o pedido de desculpa baixam o tom. Discutir só piora.",
    },
    {
      texto: "Digo que ele devia ter conferido o troco antes de sair",
      faria: false,
      porque: "Pode até ser verdade, mas culpar o cliente aumenta a briga e não resolve.",
    },
    {
      texto: "Tiro R$ 20 do caixa e devolvo, para acabar logo com isso",
      faria: false,
      porque: "Sem conferir, a diferença pode sair do seu bolso. Primeiro confere, depois devolve.",
    },
    {
      texto: "Chamo o fiscal para conferir o caixa",
      faria: true,
      porque: "A conferência do caixa (ou da câmera) mostra se faltou mesmo. Se faltou, devolve na hora.",
    },
    {
      texto: "Peço para abrir outro caixa ou aviso a fila do que está acontecendo",
      faria: true,
      porque: "São 8 pessoas esperando. Quem cuida da fila mostra que enxerga o movimento todo.",
    },
  ],
  // cozinha 1: Frango estranho
  "07468d34-dc4a-4daa-a364-9fb270930f1c": [
    {
      texto: "Lavo bem o frango com vinagre e uso, porque o almoço não pode atrasar",
      faria: false,
      porque: "Lavar não tira a contaminação. Cheiro estranho e frango pegajoso são sinais de estragado.",
    },
    {
      texto: "Separo o frango com um aviso: não usar",
      faria: true,
      porque: "Separado e identificado, ninguém usa por engano na correria.",
    },
    {
      texto: "Ligo para o dono e conto o que aconteceu",
      faria: true,
      porque: "Mesmo longe, o responsável precisa saber na hora para decidir e falar com o fornecedor.",
    },
    {
      texto: "Jogo o frango fora na hora, junto com a nota",
      faria: false,
      porque: "A nota e o lote são o que permite devolver ao fornecedor. Guarde os dois.",
    },
    {
      texto: "Troco o prato do dia pelo que tem na cozinha e aviso o salão",
      faria: true,
      porque: "O almoço sai com o que é seguro, e o salão já explica a troca aos clientes.",
    },
  ],
  // dp 1: Pediu demissão
  "5be0423c-164e-4640-a2a2-65fa899b7ded": [
    {
      texto: "Explico que ela recebe o saldo de salário, o 13º proporcional e as férias com 1/3",
      faria: true,
      porque: "É o que a CLT garante a quem pede demissão: as férias vencidas, se tiver, e as proporcionais, com 1/3.",
    },
    {
      texto: "Aviso que ela cumpre 30 dias de aviso prévio, ou o valor é descontado, se a empresa não dispensar",
      faria: true,
      porque: "Está no art. 487 da CLT. A empresa pode dispensar o aviso, e isso precisa ficar claro para ela.",
    },
    {
      texto: "Digo que ela pode sacar o FGTS e pedir o seguro-desemprego",
      faria: false,
      porque: "Quem pede demissão não saca o FGTS, não tem a multa de 40% e não recebe o seguro-desemprego.",
    },
    {
      texto: "Ofereço mostrar o cálculo, item por item",
      faria: true,
      porque: "Mostrar a conta passa confiança e evita surpresa na hora do acerto.",
    },
    {
      texto: "Falo que o acerto sai junto com o próximo pagamento",
      faria: false,
      porque: "A lei dá até 10 dias depois do fim do contrato para pagar (art. 477 da CLT), não a data da folha.",
    },
  ],
  // vendas 1: Só olhando
  "cbbd5a33-6b44-440e-a2e6-0371d8bf721c": [
    {
      texto: "Sigo o cliente pela loja mostrando cada modelo",
      faria: false,
      porque: "Insistir depois do “só olhando” pressiona, e muita gente vai embora.",
    },
    {
      texto: "Digo “fique à vontade, qualquer coisa estou aqui” e dou espaço",
      faria: true,
      porque: "Respeitar o espaço deixa o cliente tranquilo para olhar, e ele sabe a quem chamar.",
    },
    {
      texto: "Dou uma dica rápida, como a promoção da semana ou os números que tem",
      faria: true,
      porque: "Uma informação útil, sem pressão, pode despertar o interesse.",
    },
    {
      texto: "Saio de perto e não volto mais, já que ele só está olhando",
      faria: false,
      porque: "Dar espaço não é sumir. Fique por perto para atender quando ele quiser.",
    },
    {
      texto: "Volto quando ele pega um tênis ou olha a numeração",
      faria: true,
      porque: "É o sinal de interesse: a hora certa de ajudar.",
    },
  ],
  // saúde 1: Agulha no chão (07/12/2026, migração 20271221120000)
  "9a0b00bb-74a4-407d-9c5d-3b45ec30b07b": [
    {
      texto: "Ponho a tampa de volta na agulha antes de jogar fora",
      faria: false,
      porque: "Reencapar é proibido pela NR 32: é a hora em que mais gente se fura.",
    },
    {
      texto: "Recolho com pinça, sem tocar na ponta, e descarto no coletor amarelo",
      faria: true,
      porque: "Agulha usada vai direto para o coletor de perfurocortantes, sem passar da linha.",
    },
    {
      texto: "Peço para o paciente ficar parado até eu recolher a agulha",
      faria: true,
      porque: "Assim ninguém pisa nem se fura enquanto você resolve.",
    },
    {
      texto: "Jogo no lixo comum do consultório, que está mais perto",
      faria: false,
      porque: "O lixo comum fura quem recolhe. Perfurocortante vai só no coletor próprio.",
    },
    {
      texto: "Se eu me furar, termino o plantão e vejo isso depois",
      faria: false,
      porque: "Acidente com agulha é urgência: lava com água e sabão e avisa na hora, porque o atendimento tem prazo.",
    },
  ],
  // tecnologia 1: Sistema fora do ar
  "acd69410-2a21-48ea-87e8-ada9df136649": [
    {
      texto: "Peço a senha dela para entrar no sistema e ver de perto",
      faria: false,
      porque: "Senha é pessoal: o suporte nunca pede.",
    },
    {
      texto: "Pergunto o que aparece na tela e anoto a mensagem de erro",
      faria: true,
      porque: "A mensagem de erro é a primeira pista e fica registrada no chamado.",
    },
    {
      texto: "Reinicio o servidor central na hora, sem avisar ninguém",
      faria: false,
      porque: "Isso derruba todas as lojas. Mudança grande só com aviso e autorização.",
    },
    {
      texto: "Vejo se é só esse caixa ou se as outras lojas também pararam",
      faria: true,
      porque: "Se todas pararam, o problema é maior e outra equipe precisa entrar na hora.",
    },
    {
      texto: "Se eu não resolver, passo para o nível acima e aviso a gerente do prazo",
      faria: true,
      porque: "Quem espera precisa saber o que está acontecendo e quando volta.",
    },
  ],
};

/**
 * A carta extra (07/12/2026, Marcelo: "falar seria praticamente repetir o que foi respondido [...] nas cartas"; "preciso de
 * algo assertivo e definitivo"): depois das cartas, a situação complica, e a pessoa conta, falando ou escrevendo, o que
 * faz agora. É o que vale a nota e a dourada, porque as cartas não respondem. A referência da IA para ela fica no
 * servidor (src/lib/servidor/desafio-extra.ts), fora do que vai para o navegador.
 */
const EXTRAS: Record<string, string> = {
  // atendimento 1: Troco errado
  "d915a2cc-5847-4c2e-9966-32b307f6326c":
    "O fiscal confere o caixa e não falta nada: o troco estava certo. O cliente não aceita, fala ainda mais alto e diz que vai postar tudo nas redes. O que você faz agora?",
  // cozinha 1: Frango estranho
  "07468d34-dc4a-4daa-a364-9fb270930f1c":
    "O dono não atende. O fornecedor liga e garante que o frango está bom: “é só o cheiro da embalagem, pode usar”. O que você faz agora?",
  // dp 1: Pediu demissão
  "5be0423c-164e-4640-a2a2-65fa899b7ded":
    "No dia seguinte, ela volta: arrumou outro emprego, que começa na segunda, e não vai conseguir cumprir o aviso. Quer saber se vai ter desconto e se tem como resolver. O que você explica e faz?",
  // vendas 1: Só olhando
  "cbbd5a33-6b44-440e-a2e6-0371d8bf721c":
    "Ele volta com um tênis na mão: gostou, mas diz que no site está R$ 60 mais barato e que vai comprar por lá. O que você faz agora?",
  // saúde 1: Agulha no chão
  "9a0b00bb-74a4-407d-9c5d-3b45ec30b07b":
    "Você recolhe a agulha com a pinça, mas o coletor amarelo da sala está cheio, já passando da linha, e não tem outro ali. O que você faz agora?",
  // tecnologia 1: Sistema fora do ar
  "acd69410-2a21-48ea-87e8-ada9df136649":
    "Você descobre que todas as lojas pararam. A equipe de sistemas já está resolvendo, mas as gerentes não param de ligar perguntando o que fazer com as filas. O que você faz agora?",
};

/** A carta extra da situação: a complicação que vale a nota e a dourada (null: sem carta extra). */
export function cartaExtraDaSituacao(id: string): string | null {
  return EXTRAS[id] ?? null;
}

/** As cartas da situação (null: a situação não tem cartas, e segue só com a resposta falada). */
export function cartasDaSituacao(id: string): CartaDoDesafio[] | null {
  return CARTAS[id] ?? null;
}

/** Onde o aparelho guarda as escolhas da pessoa (a ordem das cartas; true: faria). */
export const chaveDasCartas = (situacaoId: string) => `publike_desafio_cartas:${situacaoId}`;

/** O gabarito das cartas (true: um recrutador faria), sem os textos: o que o convite e as áreas precisam para a conta. */
export function gabaritoDaSituacao(id: string): boolean[] | null {
  return CARTAS[id]?.map((c) => c.faria) ?? null;
}

/** Quantas a pessoa acertou, pelas escolhas guardadas no aparelho (null: ainda não jogou todas). */
export function acertosGuardados(gabarito: boolean[], guardado: string | null): number | null {
  if (!guardado) return null;
  try {
    const v: unknown = JSON.parse(guardado);
    if (!Array.isArray(v) || v.length !== gabarito.length) return null;
    return v.filter((f, i) => f === gabarito[i]).length;
  } catch {
    return null;
  }
}
