-- Sem endereço não marca entrevista presencial (29/11/2026; Marcelo: "Sem endereco nao marca presencial, isso precisa
-- ser regra"). A entrevista do Warley foi marcada com o local "Morada do sol Goiânia, Goiânia" (o que o formulário
-- preenchia quando a vaga não tem endereço), e ele perguntou ao robô "Qual o endereço". Das 10 entrevistas presenciais
-- até hoje, 6 tinham só o bairro e a cidade.
--
-- O endereço completo tem a rua ou o número: um dígito, ou rua, avenida, alameda, travessa, rodovia, quadra, lote (a
-- mesma regra de enderecoCompleto, em src/lib/recrutamento.ts). Vale no banco, para todo caminho que marca: o painel,
-- a API, as automações, a agenda da equipe e o mutirão.
--
-- 1. public.endereco_completo(text)
-- 2. O gatilho na entrevista (ao marcar ou ao mudar o formato ou o local, com a entrevista em aberto), na agenda da
--    equipe (presencial) e no mutirão aberto. O que já estava gravado não muda; a entrevista antiga só trava quando
--    alguém troca o local dela.

create or replace function public.endereco_completo(p_local text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(p_local ~ '\d'
    or p_local ~* '(^|[^[:alpha:]])(rua|r\.|avenida|av\.?|alameda|travessa|rodovia|quadra|qd\.?|lote|lt\.?)([^[:alpha:]]|$)', false)
$$;
grant execute on function public.endereco_completo(text) to anon, authenticated, service_role;

create or replace function privado.exigir_endereco_presencial()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- a mudança que não mexe no formato nem no local (a confirmação, o lembrete) segue, mesmo na entrevista antiga
  -- (o mutirão não tem formato: é sempre presencial)
  if tg_op = 'UPDATE' and new.local is not distinct from old.local then
    if tg_table_name = 'mutiroes' then
      return new;
    elsif new.formato is not distinct from old.formato then
      return new;
    end if;
  end if;
  if not public.endereco_completo(new.local) then
    raise exception 'Coloque a rua e o número do lugar da entrevista: só com o bairro, o candidato não acha o lugar.';
  end if;
  return new;
end
$$;

drop trigger if exists entrevistas_presencial_com_endereco on public.entrevistas;
create trigger entrevistas_presencial_com_endereco
  before insert or update of formato, local on public.entrevistas
  for each row
  when (new.formato = 'presencial' and new.situacao in ('marcada', 'confirmada', 'remarcar', 'escolher'))
  execute function privado.exigir_endereco_presencial();

drop trigger if exists agendas_presencial_com_endereco on privado.agendas;
create trigger agendas_presencial_com_endereco
  before insert or update of formato, local on privado.agendas
  for each row
  when (new.formato = 'presencial' and new.encerrada_em is null)
  execute function privado.exigir_endereco_presencial();

drop trigger if exists mutiroes_com_endereco on public.mutiroes;
create trigger mutiroes_com_endereco
  before insert or update of local on public.mutiroes
  for each row
  when (new.situacao = 'aberto')
  execute function privado.exigir_endereco_presencial();

select privado.migracao_aplicada('20271027120000_entrevista_presencial_com_endereco');
