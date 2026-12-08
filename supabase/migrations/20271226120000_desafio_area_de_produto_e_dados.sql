-- A área de tecnologia também acha produto e dados (08/12/2026, Marcelo, com o cartão do desafio no Início: um Product
-- Manager via o cartaz da cozinha, "deveria ser aderente ao campo de trabalho do usuario logado"). Pode rodar de novo.
--
-- privado.desafio_funcao_do_cargo é a regra de funcaoDaVaga (src/lib/desafio.ts): a tecnologia ganha product manager,
-- product owner, product designer, scrum master, devops, software, implantação de sistemas, cientista e engenheiro de
-- dados, "data", QA, UX, analista de testes e de redes. O resto é a função de 20271224120000, igual.

create or replace function privado.desafio_funcao_do_cargo(p_cargo text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when t ~ '(departamento pessoal|\mdp\M|fiscal|folha de pagamento|auxiliar contabil|assistente contabil|contab)' then 'dp'
    when t ~ '(cozinh|chapeir|pizzai|confeit|padeir|salgadeir|churrasqu|sushi|copeir|merendeir)' then 'cozinha'
    when t ~ '(enfermag|enfermeir|cuidador|cuidadora|socorrista|maqueiro|fisioterapeut|dentista|saude bucal|radiolog|farmaceutic|agente comunitario de saude|instrumentador)' then 'saude'
    when t ~ '(tecnologia da informacao|\mti\M|suporte tecnico|help ?desk|desenvolvedor|desenvolvedora|programador|programadora|analista de sistemas|analista de suporte|tecnico de informatica|tecnico em informatica|analista de dados|infraestrutura de ti|product manager|product owner|product designer|scrum master|devops|software|implantacao de sistemas|cientista de dados|engenheiro de dados|engenheira de dados|\mdata\M|\mqa\M|\mux\M|analista de testes|analista de redes)' then 'tecnologia'
    when t ~ '(financeir|financas|contas a pagar|contas a receber|cobranca|faturamento|faturista|tesourar|credito e cobranca)' then 'financas'
    when t ~ '(logistic|estoquist|estoque|almoxarif|expedicao|conferente|separador de|movimentador|empilhad|carga e descarga|deposito|motorista|entregador)' then 'logistica'
    when t ~ '(producao|operador de maquina|operadora de maquina|montador|montadora|torneiro|soldador|metalurg|industri|costureir|linha de montagem)' then 'producao'
    when t ~ '(administrativ|auxiliar de escritorio|assistente de escritorio|secretari)' then 'administrativo'
    when t ~ '(vendedor|vendedora|vendas|consultor de vendas|consultora de vendas|representante comercial|promotor)' then 'vendas'
    when t ~ '(atendente|caixa|operador de caixa|operadora de caixa|recepcion|balconist|garcom|garconete|frentista|repositor)' then 'atendimento'
  end
  from (select ' ' || translate(lower(coalesce(p_cargo, '')), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn') || ' ' as t) x
$$;

select privado.migracao_aplicada('20271226120000_desafio_area_de_produto_e_dados');
