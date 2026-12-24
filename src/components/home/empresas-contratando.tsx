import Link from "@/components/link";
import { distanciaKm } from "@/lib/descobrir";
import { formatarLugar, plural } from "@/lib/formato";
import { centroDaCidade, type Local } from "@/lib/regioes";
import { anunciosNoAr } from "@/lib/servidor/paginas-busca";
import { SeloVerificado } from "../selo-verificado";
import { Avatar, Container } from "../ui/basicos";
import { type CidadeDaVisita, cidadeDaVisita } from "@/lib/servidor/cidade";

export type EmpresaContratando = {
  id: string;
  nome: string;
  tipo: string;
  foto: string | null;
  verificado: boolean;
  vagas: number;
  /** o bairro da vaga mais nova */
  lugar: string;
  /** da casa da pessoa até a vaga mais perto (só com o CEP de casa) */
  km: number | null;
};

/**
 * Quem tem vaga no ar (empresa, comércio e agência) na praça de quem vê, com quantas: com o CEP
 * de casa, as mais perto primeiro (sem ele, do meio do bairro ou do centro da cidade que veio pelo
 * endereço de internet); sem nada disso, as que mais contratam. Sai das vagas no ar (com cache).
 */
export async function empresasContratando(
  local: Local | null,
  quantas: number,
  visita: CidadeDaVisita,
): Promise<EmpresaContratando[]> {
  // a vaga confidencial vem sem quem publicou (migração 20271230120000): não entra em nenhuma empresa. A vista no
  // Instagram (migração 20280130120000) é da conta do Publike, com o nome da empresa do post: também não (19/12/2026:
  // as vistas juntas viravam "Pit Bull Jeans, 7 vagas", com a logo e o Seguir do Publike)
  const vagas = (await anunciosNoAr("vaga", visita.cidade)).flatMap((v) =>
    v.autor_tipo !== "pessoa" && v.autor_id && v.candidatura !== "whatsapp" ? [{ ...v, autor_id: v.autor_id }] : [],
  );
  // a casa (CEP), o meio do bairro escolhido ou o centro da cidade da pessoa: as mais perto primeiro
  const ponto = local?.ponto ?? local?.centro ?? (visita.fonte === "internet" ? centroDaCidade(visita.cidade) : null);
  const porEmpresa = new Map<string, EmpresaContratando>();
  for (const v of vagas) {
    const km = ponto ? distanciaKm(ponto.lat, ponto.lng, v.lat, v.lng) : null;
    const e = porEmpresa.get(v.autor_id);
    if (e) {
      e.vagas += 1;
      if (km !== null && (e.km === null || km < e.km)) e.km = km;
      continue;
    }
    // a lista vem da mais nova para a mais velha: a primeira de cada empresa é a mais nova
    porEmpresa.set(v.autor_id, {
      id: v.autor_id,
      nome: v.autor_nome,
      tipo: v.autor_tipo,
      foto: v.autor_foto,
      verificado: v.autor_verificado,
      vagas: 1,
      lugar: formatarLugar(v.bairro, v.cidade),
      km,
    });
  }
  const lista = [...porEmpresa.values()];
  lista.sort((a, b) => (ponto ? (a.km ?? 999) - (b.km ?? 999) : 0) || b.vagas - a.vagas);
  return lista.slice(0, quantas);
}

function CartaoEmpresa({ e }: { e: EmpresaContratando }) {
  return (
    <Link
      href={`/perfil/${e.id}/vagas`}
      className="flex h-full w-40 flex-col items-start gap-2 rounded-[18px] border border-line bg-surface-200 p-4 shadow-card transition-shadow hover:shadow-raised sm:w-auto"
    >
      <Avatar nome={e.nome} foto={e.foto} tamanho={44} forma="quadrada" colorida />
      <span className="flex items-center gap-1 text-label">
        <span className="line-clamp-2">{e.nome}</span>
        {e.verificado && <SeloVerificado agencia={e.tipo === "agencia"} />}
      </span>
      <span className="text-body-sm text-ink-muted">
        {plural(e.vagas, "vaga", "vagas")} · {e.lugar}
      </span>
    </Link>
  );
}

/** Na home do visitante: até 5 empresas, em colunas (no celular, uma faixa que rola). */
export async function EmpresasContratando({ local }: { local: Local | null }) {
  const visita = await cidadeDaVisita();
  const empresas = await empresasContratando(local, 5, visita);
  if (empresas.length < 2) return null;
  return (
    <Container className="mt-12 sm:mt-16">
      <section aria-labelledby="empresas-contratando">
        <h2 id="empresas-contratando" className="text-h2 sm:text-[28px] sm:leading-[34px]">
          {local?.ponto ? "Empresas contratando perto de você" : `Empresas contratando em ${visita.cidade} e região`}
        </h2>
        {/* no celular, uma faixa que rola de lado; do tablet para cima, em colunas */}
        <ul className="sem-barra -mx-4 mt-4 flex gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-5">
          {empresas.map((e) => (
            <li key={e.id} className="shrink-0">
              <CartaoEmpresa e={e} />
            </li>
          ))}
        </ul>
      </section>
    </Container>
  );
}
