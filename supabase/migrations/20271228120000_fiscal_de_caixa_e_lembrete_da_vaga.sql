-- Duas correções (08/12/2026, Marcelo: "sim" para as duas). Pode rodar de novo.
--
-- 1. "Fiscal de caixa" não é DP. privado.desafio_funcao_do_cargo (a regra de funcaoDaVaga, src/lib/desafio.ts) levava
--    todo título com "fiscal" ao DP e fiscal: o fiscal de caixa, de loja, de piso ou de salão vai ao atendimento; o de
--    prevenção de perdas fica sem área. Das 10 vagas com "fiscal" no ar, nenhuma muda (todas são do fiscal contábil).
--
-- 2. O lembrete "Conseguiu publicar?" não vai a quem já publicou por outra conta (a Mariana, consultora de RH,
--    publicou a vaga preparada pela conta da MEP às 22h19 de 07/12 e recebeu o lembrete às 8h). Além da conta do número,
--    servidor_vagas_sem_publicar confere se uma vaga com o mesmo título entrou no ar depois da preparada, por qualquer
--    conta.

create or replace function privado.desafio_funcao_do_cargo(p_cargo text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when t ~ '(departamento pessoal|\mdp\M|fiscal(?! de (caixa|loja|piso|salao|prevencao|perdas))|folha de pagamento|auxiliar contabil|assistente contabil|contab)' then 'dp'
    when t ~ '(cozinh|chapeir|pizzai|confeit|padeir|salgadeir|churrasqu|sushi|copeir|merendeir)' then 'cozinha'
    when t ~ '(enfermag|enfermeir|cuidador|cuidadora|socorrista|maqueiro|fisioterapeut|dentista|saude bucal|radiolog|farmaceutic|agente comunitario de saude|instrumentador)' then 'saude'
    when t ~ '(tecnologia da informacao|\mti\M|suporte tecnico|help ?desk|desenvolvedor|desenvolvedora|programador|programadora|analista de sistemas|analista de suporte|tecnico de informatica|tecnico em informatica|analista de dados|infraestrutura de ti|product manager|product owner|product designer|scrum master|devops|software|implantacao de sistemas|cientista de dados|engenheiro de dados|engenheira de dados|\mdata\M|\mqa\M|\mux\M|analista de testes|analista de redes)' then 'tecnologia'
    when t ~ '(financeir|financas|contas a pagar|contas a receber|cobranca|faturamento|faturista|tesourar|credito e cobranca)' then 'financas'
    when t ~ '(logistic|estoquist|estoque|almoxarif|expedicao|conferente|separador de|movimentador|empilhad|carga e descarga|deposito|motorista|entregador)' then 'logistica'
    when t ~ '(producao|operador de maquina|operadora de maquina|montador|montadora|torneiro|soldador|metalurg|industri|costureir|linha de montagem)' then 'producao'
    when t ~ '(administrativ|auxiliar de escritorio|assistente de escritorio|secretari)' then 'administrativo'
    when t ~ '(vendedor|vendedora|vendas|consultor de vendas|consultora de vendas|representante comercial|promotor)' then 'vendas'
    when t ~ '(atendente|caixa|operador de caixa|operadora de caixa|recepcion|balconist|garcom|garconete|frentista|repositor|fiscal de loja|fiscal de piso|fiscal de salao)' then 'atendimento'
  end
  from (select ' ' || translate(lower(coalesce(p_cargo, '')), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn') || ' ' as t) x
$$;

do $$
declare
  f text;
  antes text;
begin
  f := pg_get_functiondef('public.servidor_vagas_sem_publicar(text, integer)'::regprocedure);
  if strpos(f, 'a.titulo') = 0 then
    antes := f;
    f := replace(f,
      '                                where a.autor_id = privado.conta_do_celular(c.numero) and a.tipo = ''vaga''' || chr(10)
      || '                                  and a.criado_em > v.criado_em)',
      '                                where a.autor_id = privado.conta_do_celular(c.numero) and a.tipo = ''vaga''' || chr(10)
      || '                                  and a.criado_em > v.criado_em)' || chr(10)
      || '               and not exists (select 1 from public.anuncios a' || chr(10)
      || '                                where a.tipo = ''vaga'' and a.criado_em > v.criado_em' || chr(10)
      || '                                  and lower(public.sem_acento(btrim(a.titulo)))' || chr(10)
      || '                                      = lower(public.sem_acento(btrim(v.rascunho ->> ''titulo''))))');
    if f = antes then
      raise exception 'public.servidor_vagas_sem_publicar mudou: não achei a conta do número';
    end if;
    execute f;
  end if;
end
$$;

select privado.migracao_aplicada('20271228120000_fiscal_de_caixa_e_lembrete_da_vaga');
