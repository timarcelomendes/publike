-- O motivo de cada conferência do CPF que não deu (29/11/2026; o primeiro teste de verdade, do Marcelo, voltou "A
-- Receita não respondeu" sem dizer por quê: a Didit recusou antes de consultar, sem o número da consulta). Agora fica o
-- motivo técnico (o código HTTP e a mensagem da Didit, o código do resultado ou "tempo esgotado"), que o admin mostra.
-- Nunca o CPF nem a data. Pode rodar de novo.
--
-- 1. privado.conferencias_cpf.motivo
-- 2. servidor_anotar_cpf com p_motivo (a assinatura antiga sai; quem chama sem o motivo continua funcionando)
-- 3. admin_config_cpf e admin_cpf_da_conta mostram o motivo

alter table privado.conferencias_cpf
  add column if not exists motivo text check (motivo is null or char_length(motivo) <= 300);

drop function if exists public.servidor_anotar_cpf(text, text, text, text, text);
create or replace function public.servidor_anotar_cpf(
  p_chave text, p_resultado text, p_fonte text default null, p_pedido text default null, p_cpf_hash text default null,
  p_motivo text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_conta uuid := public.conta_atual();
begin
  perform privado.exigir_servidor(p_chave);
  if v_conta is null then
    return;
  end if;
  insert into privado.conferencias_cpf (conta_id, cpf_hash, resultado, fonte, pedido_id, motivo)
  values (v_conta, p_cpf_hash, p_resultado, left(p_fonte, 20), left(p_pedido, 200), nullif(left(p_motivo, 300), ''));
end
$$;
revoke execute on function public.servidor_anotar_cpf(text, text, text, text, text, text) from public;
grant execute on function public.servidor_anotar_cpf(text, text, text, text, text, text) to anon, authenticated, service_role;

create or replace function public.admin_config_cpf()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c privado.config_cpf;
begin
  perform privado.exigir_admin();
  select * into c from privado.config_cpf x where x.id;
  return jsonb_build_object(
    'ligado', c.ligado,
    'escopo', c.escopo,
    'ligado_em', c.ligado_em,
    'conferidas', (select count(*) from privado.identidades),
    -- quem tem vaga no ar e precisaria confirmar em cada escopo (contando como se estivesse ligado)
    'no_ar_pessoa', (select count(distinct a.autor_id) from public.anuncios a join public.perfis p on p.id = a.autor_id
                      where a.tipo = 'vaga' and a.status = 'ativo' and p.cnpj is null and not coalesce(p.verificado, false)
                        and p.tipo = 'pessoa'
                        and not exists (select 1 from privado.identidades i where i.conta_id = a.autor_id)),
    'no_ar_sem_cnpj', (select count(distinct a.autor_id) from public.anuncios a join public.perfis p on p.id = a.autor_id
                        where a.tipo = 'vaga' and a.status = 'ativo' and p.cnpj is null and not coalesce(p.verificado, false)
                          and not exists (select 1 from privado.identidades i where i.conta_id = a.autor_id)),
    'tentativas_7d', coalesce((select jsonb_object_agg(t.resultado, t.n)
                                 from (select x.resultado, count(*) n from privado.conferencias_cpf x
                                        where x.criado_em > now() - interval '7 days' group by 1) t), '{}'::jsonb),
    'ultimas', coalesce((select jsonb_agg(jsonb_build_object(
                                  'quando', x.criado_em, 'resultado', x.resultado, 'conta_id', x.conta_id,
                                  'motivo', x.motivo,
                                  'nome', (select p.nome from public.perfis p where p.id = x.conta_id))
                                order by x.criado_em desc)
                           from (select * from privado.conferencias_cpf y order by y.criado_em desc limit 30) x), '[]'::jsonb));
end
$$;

create or replace function public.admin_cpf_da_conta(p_conta uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  i privado.identidades;
begin
  perform privado.exigir_admin();
  select * into i from privado.identidades x where x.conta_id = p_conta;
  return jsonb_build_object(
    'precisa', privado.precisa_conferir_cpf(p_conta),
    'conferido', i.conta_id is not null,
    'final', i.cpf_final,
    'nome', i.nome,
    'fonte', i.fonte,
    'pedido_id', i.pedido_id,
    'conferido_em', i.conferido_em,
    'outras_contas', coalesce((select jsonb_agg(jsonb_build_object('conta_id', o.conta_id,
                                 'nome', (select p.nome from public.perfis p where p.id = o.conta_id)))
                                 from privado.identidades o
                                where i.conta_id is not null and o.cpf_hash = i.cpf_hash and o.conta_id <> p_conta), '[]'::jsonb),
    'tentativas', coalesce((select jsonb_agg(jsonb_build_object('quando', x.criado_em, 'resultado', x.resultado,
                                                                'motivo', x.motivo)
                                             order by x.criado_em desc)
                              from (select * from privado.conferencias_cpf y where y.conta_id = p_conta
                                     order by y.criado_em desc limit 10) x), '[]'::jsonb));
end
$$;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20271030120000_conferencia_cpf_motivo');
