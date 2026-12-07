-- Desafio Publike: as áreas de saúde e tecnologia (07/12/2026, Marcelo: "adicione cartas de saúde e tecnologia").
-- A lista das áreas, o nome nos textos, a área de um cargo do currículo (para a Referência), a ordem das áreas na semana
-- e a primeira situação de cada uma, já aprovada para a semana de 07/12 (as cartas ficam em src/lib/desafio-cartas.ts,
-- pelo id da situação).

-- 1. As áreas -----------------------------------------------------------------------------------------------------------

alter table privado.desafio_situacoes drop constraint if exists desafio_situacoes_funcao_check;
alter table privado.desafio_situacoes add constraint desafio_situacoes_funcao_check
  check (funcao in ('atendimento', 'cozinha', 'dp', 'vendas', 'saude', 'tecnologia'));

-- O nome da função para os textos ("atendimento e caixa", "saúde").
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
    else p_funcao
  end
$$;

-- A função do desafio de um cargo do currículo (a mesma regra de funcaoDaVaga, em src/lib/desafio.ts): saúde e
-- tecnologia antes de vendas e atendimento ("atendente de farmácia" continua atendimento).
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
    when t ~ '(tecnologia da informacao|\mti\M|suporte tecnico|help ?desk|desenvolvedor|desenvolvedora|programador|programadora|analista de sistemas|analista de suporte|tecnico de informatica|tecnico em informatica|analista de dados|infraestrutura de ti)' then 'tecnologia'
    when t ~ '(vendedor|vendedora|vendas|consultor de vendas|consultora de vendas|representante comercial|promotor)' then 'vendas'
    when t ~ '(atendente|caixa|operador de caixa|operadora de caixa|recepcion|balconist|garcom|garconete|frentista|repositor)' then 'atendimento'
  end
  from (select ' ' || translate(lower(coalesce(p_cargo, '')), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn') || ' ' as t) x
$$;

-- A semana no ar, na ordem das áreas da tela (saúde e tecnologia depois de vendas).
create or replace function public.desafio_da_semana()
returns table (id uuid, funcao text, numero smallint, titulo text, cartaz text, texto text, semana date, aberto boolean,
               fim timestamptz, respostas integer)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.funcao, s.numero, s.titulo, s.cartaz, s.texto, s.semana,
         privado.desafio_aberto(s.semana),
         ((s.semana + interval '6 days 18 hours') at time zone 'America/Sao_Paulo'),
         (select count(*)::integer from privado.desafio_respostas r where r.situacao_id = s.id)
    from privado.desafio_situacoes s
   where s.estado = 'aprovada'
     and s.semana = privado.desafio_semana_atual()
   order by case s.funcao when 'atendimento' then 1 when 'cozinha' then 2 when 'dp' then 3 when 'vendas' then 4
                          when 'saude' then 5 when 'tecnologia' then 6 else 7 end
$$;

-- 2. A primeira situação de cada área, aprovada para a semana de 07/12 ----------------------------------------------

insert into privado.desafio_situacoes (id, funcao, numero, titulo, cartaz, texto, referencia, semana, estado) values
('9a0b00bb-74a4-407d-9c5d-3b45ec30b07b', 'saude', 1, 'Agulha no chão', 'A agulha|caiu|no chão.|E agora?',
 'Plantão corrido no posto de saúde. Depois de aplicar uma injeção, você percebe que a agulha usada caiu no chão, perto da cadeira do paciente. O que você faz?',
 'Uma boa resposta: não pega a agulha com a mão desprotegida e não reencapa (proibido pela NR 32); recolhe com pinça, sem tocar na ponta, e descarta na hora no coletor de perfurocortantes (a caixa amarela), sem passar da linha; pede ao paciente para ficar parado e avisa a equipe; se se furar, lava com água e sabão e comunica na hora, porque o atendimento do acidente (notificação e profilaxia) tem prazo.',
 '2026-12-07', 'aprovada'),
('acd69410-2a21-48ea-87e8-ada9df136649', 'tecnologia', 1, 'Sistema fora do ar', 'O sistema|caiu.|E agora?',
 'Segunda, 9h. A gerente de uma das lojas liga para o suporte: o sistema do caixa travou e a fila só cresce. Você é do suporte de TI. O que você faz?',
 'Uma boa resposta: registra o chamado e pergunta o que aparece na tela (a mensagem de erro); vê se é só aquele caixa ou se as outras lojas também pararam; tenta o básico com a pessoa (fechar e abrir o sistema, ver a internet); não pede a senha de ninguém; não reinicia o servidor de todas as lojas sem avisar e sem autorização; se não resolver, passa para o nível acima com as informações e avisa a gerente do prazo, voltando para dar notícia.',
 '2026-12-07', 'aprovada')
on conflict (id) do nothing;

select privado.migracao_aplicada('20271221120000_desafio_saude_tecnologia');
