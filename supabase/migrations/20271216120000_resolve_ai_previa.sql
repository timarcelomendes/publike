-- Resolve aí: a prévia da equipe (06/12/2026; Marcelo: "eu queria simular, talvez deixar sempre visível para o admin").
-- Quem é da equipe (moderador ou números, a mesma lista de privado.equipe_com_poderes) vê o desafio mesmo com a
-- semana vazia: a próxima situação de cada função (a aprovada da próxima semana mais perto ou, sem nenhuma, a sugerida de
-- número mais baixo). Na prévia, a resposta passa pela transcrição e pela nota da IA de verdade, mas não fica guardada:
-- não vira figurinha, não entra nos duelos nem no resultado.
-- Depende da 20271214120000.

create or replace function privado.desafio_da_equipe()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select privado.eh_admin()
      or exists (select 1 from privado.equipe_com_poderes() e where e.usuario_id = (select auth.uid()))
$$;

-- A prévia: a próxima situação de cada função. Para quem não é da equipe, vazio.
create or replace function public.desafio_previa()
returns table (
  id uuid,
  funcao text,
  numero smallint,
  titulo text,
  cartaz text,
  texto text,
  semana date,
  estado text
)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct on (s.funcao) s.id, s.funcao, s.numero, s.titulo, s.cartaz, s.texto, s.semana, s.estado
    from privado.desafio_situacoes s
   where privado.desafio_da_equipe()
     and (s.estado = 'sugerida' or (s.estado = 'aprovada' and s.semana > privado.desafio_semana_atual()))
   order by s.funcao, (s.estado = 'aprovada') desc, s.semana nulls last, s.numero
$$;
revoke all on function public.desafio_previa() from public, anon;
grant execute on function public.desafio_previa() to authenticated;

-- A situação da prévia com a referência (para a IA dar a nota), de qualquer situação que não foi arquivada.
create or replace function public.servidor_desafio_situacao_previa(p_chave text, p_situacao uuid)
returns table (id uuid, funcao text, titulo text, texto text, referencia text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform privado.exigir_servidor(p_chave);
  return query
    select s.id, s.funcao, s.titulo, s.texto, s.referencia
      from privado.desafio_situacoes s
     where s.id = p_situacao and s.estado <> 'arquivada';
end
$$;
revoke all on function public.servidor_desafio_situacao_previa(text, uuid) from public;
grant execute on function public.servidor_desafio_situacao_previa(text, uuid) to anon, authenticated, service_role;

select privado.migracao_aplicada('20271216120000_resolve_ai_previa');
