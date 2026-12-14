// O anúncio publicado como vaga por quem se oferece para trabalhar ("Sou freelancer, comunicativa…", "Procuro trabalho
// de diarista"), e não por quem contrata (13/12/2026; claude/plano-posicionamento-nas-buscas.md). Ele não vai para o
// Google Vagas: a regra do Google é só vaga de verdade, e o Google Vagas e as páginas de vaga trazem a maior parte das
// visitas da busca. Quem chega a ele pela busca ("freelancer em Aparecida de Goiânia") vê o caminho para as vagas de
// freela e diária da região. Só o título: a descrição de quem contrata também começa com "Sou dona de um salão e
// preciso…". Conferido no banco em 13/12/2026: de todas as vagas já publicadas, só esse anúncio casa (e nenhuma pela
// descrição).

const SE_OFERECE =
  /^(sou |me ofereco|ofereco (meus |os meus )?servicos|estou disponivel|disponivel para|procuro (um |uma )?(trabalho|emprego|servico|vaga|oportunidade|bico|diaria|freela)|estou (procurando|a procura))/;

/** O título da vaga é de quem se oferece, não de quem contrata. */
export function anuncioDeQuemSeOferece(a: { titulo: string }) {
  const titulo = a.titulo
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
  return SE_OFERECE.test(titulo);
}
