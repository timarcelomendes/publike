-- Desafio Publike: mais áreas de atuação (11/12/2026; Marcelo: "será que podemos adicionar mais áreas, mudar funcao para
-- área de atuacao"). Das vagas dos últimos 90 dias, 83 de 236 não caíam em nenhuma área do desafio. Entram limpeza e
-- conservação, beleza e estética, manutenção e obras, portaria e segurança, marketing e redes sociais e RH e recrutamento
-- (que sai do DP). A mesma regra de funcaoDaVaga (src/lib/desafio.ts) para o cargo do currículo (a Referência), a ordem
-- das áreas na tela e o nome nos textos. Padaria e açougue passam a contar na cozinha.

alter table privado.desafio_situacoes drop constraint if exists desafio_situacoes_funcao_check;
alter table privado.desafio_situacoes add constraint desafio_situacoes_funcao_check
  check (funcao in ('atendimento', 'cozinha', 'dp', 'vendas', 'saude', 'tecnologia', 'logistica', 'producao', 'financas',
                    'administrativo', 'limpeza', 'beleza', 'manutencao', 'portaria', 'marketing', 'rh'));

create or replace function privado.desafio_nome_da_funcao(p_funcao text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_funcao
    when 'atendimento' then 'atendimento e caixa'
    when 'cozinha' then 'cozinha'
    when 'dp' then 'DP e fiscal'
    when 'vendas' then 'vendas'
    when 'saude' then 'saúde'
    when 'tecnologia' then 'tecnologia'
    when 'logistica' then 'logística'
    when 'producao' then 'produção'
    when 'financas' then 'finanças'
    when 'administrativo' then 'administrativo'
    when 'limpeza' then 'limpeza e conservação'
    when 'beleza' then 'beleza e estética'
    when 'manutencao' then 'manutenção e obras'
    when 'portaria' then 'portaria e segurança'
    when 'marketing' then 'marketing e redes sociais'
    when 'rh' then 'RH e recrutamento'
    else p_funcao
  end
$$;

create or replace function privado.desafio_ordem_da_funcao(p_funcao text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_funcao when 'atendimento' then 1 when 'cozinha' then 2 when 'dp' then 3 when 'vendas' then 4
                       when 'saude' then 5 when 'tecnologia' then 6 when 'logistica' then 7 when 'producao' then 8
                       when 'financas' then 9 when 'administrativo' then 10 when 'limpeza' then 11 when 'beleza' then 12
                       when 'manutencao' then 13 when 'portaria' then 14 when 'marketing' then 15 when 'rh' then 16
                       else 17 end
$$;

-- A área de um cargo do currículo: a mesma ordem de funcaoDaVaga (src/lib/desafio.ts).
create or replace function privado.desafio_funcao_do_cargo(p_cargo text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when t ~ '(departamento pessoal|\mdp\M|fiscal(?! de (caixa|loja|piso|salao|prevencao|perdas))|folha de pagamento|auxiliar contabil|assistente contabil|contab)' then 'dp'
    when t ~ '\m(recursos humanos|rh|recrutador|recrutadora|recrutamento|treinamento e desenvolvimento|gente e gestao)\M' then 'rh'
    when t ~ '(cozinh|chapeir|pizzai|confeit|padeir|padaria|panificac|acougu|salgadeir|churrasqu|sushi|copeir|merendeir)' then 'cozinha'
    when t ~ '(enfermag|enfermeir|cuidador|cuidadora|socorrista|maqueiro|fisioterapeut|dentista|saude bucal|radiolog|farmaceutic|agente comunitario de saude|instrumentador)' then 'saude'
    when t ~ '(manicure|pedicure|cabeleireir|cabelereir|esteticista|estetica facial|estetica corporal|clinica de estetica|maquiador|depilador|barbeir|sobrancelha|escovista|massagista)' then 'beleza'
    when t ~ '(tecnologia da informacao|\mti\M|suporte tecnico|help ?desk|desenvolvedor|desenvolvedora|programador|programadora|analista de sistemas|analista de suporte|tecnico de informatica|tecnico em informatica|analista de dados|infraestrutura de ti|product manager|product owner|product designer|scrum master|devops|software|implantacao de sistemas|cientista de dados|engenheiro de dados|engenheira de dados|\mdata\M|\mqa\M|\mux\M|analista de testes|analista de redes)' then 'tecnologia'
    when t ~ '\m(marketing|social media|midias sociais|redes sociais|designer grafico|design grafico|copywriter|trafego pago|gestor de trafego|publicidade|publicitari\w*|comunicacao)\M' then 'marketing'
    when t ~ '(financeir|financas|contas a pagar|contas a receber|cobranca|faturamento|faturista|tesourar|credito e cobranca)' then 'financas'
    when t ~ '(logistic|estoquist|estoque|almoxarif|expedicao|conferente|separador de|movimentador|empilhad|carga e descarga|deposito|motorista|entregador)' then 'logistica'
    when t ~ '(servicos gerais|limpeza|faxin|diarista|domestic|camareir|higienizac|lavanderia|passadeir)' then 'limpeza'
    when t ~ '(eletricista|pedreiro|servente|encanador|bombeiro hidraulico|pintor|manutencao|eletromecanic|mecanic|instalador|instaladora|marceneir|serralheir|carpinteir|\mobras?\M|azulejista|gesseiro|refrigeracao|ar condicionado|mestre de obra)' then 'manutencao'
    when t ~ '(producao|operador de maquina|operadora de maquina|montador|montadora|torneiro|soldador|metalurg|industri|costureir|linha de montagem)' then 'producao'
    when t ~ '(porteir|portaria|controlador de acesso|controladora de acesso|\mvigia\M|vigilante|seguranca patrimonial|agente de seguranca|zelador)' then 'portaria'
    when t ~ '(administrativ|auxiliar de escritorio|assistente de escritorio|secretari)' then 'administrativo'
    when t ~ '(vendedor|vendedora|vendas|consultor de vendas|consultora de vendas|representante comercial|promotor)' then 'vendas'
    when t ~ '(atendente|caixa|operador de caixa|operadora de caixa|recepcion|balconist|garcom|garconete|frentista|repositor|fiscal de loja|fiscal de piso|fiscal de salao)' then 'atendimento'
  end
  from (select ' ' || translate(lower(coalesce(p_cargo, '')), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn') || ' ' as t) x
$$;

select privado.migracao_aplicada('20280109120000_desafio_areas_de_atuacao');
