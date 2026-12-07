-- Desafio Publike: as áreas de logística, produção, finanças e administrativo (07/12/2026, Marcelo: "já adiciona sobre
-- logística, produção, finanças e atendimento.. escolha outro que tenha mais vagas e adicione também"). Atendimento já
-- existia; das vagas dos últimos 90 dias sem área no desafio, o administrativo era o maior grupo que faltava. A lista
-- das áreas, o nome nos textos, a área de um cargo do currículo (para a Referência), a ordem das áreas na semana e a
-- primeira situação de cada uma, já aprovada para a semana de 07/12 (as cartas e a carta extra ficam em
-- src/lib/desafio-cartas.ts e src/lib/servidor/desafio-extra.ts, pelo id da situação).

-- 1. As áreas -----------------------------------------------------------------------------------------------------------

alter table privado.desafio_situacoes drop constraint if exists desafio_situacoes_funcao_check;
alter table privado.desafio_situacoes add constraint desafio_situacoes_funcao_check
  check (funcao in ('atendimento', 'cozinha', 'dp', 'vendas', 'saude', 'tecnologia', 'logistica', 'producao', 'financas',
                    'administrativo'));

-- O nome da função para os textos ("atendimento e caixa", "logística").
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
    else p_funcao
  end
$$;

-- A função do desafio de um cargo do currículo (a mesma regra de funcaoDaVaga, em src/lib/desafio.ts). Finanças,
-- logística, produção e administrativo antes de vendas e atendimento; o DP (fiscal, contábil) continua antes de tudo.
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
    when t ~ '(financeir|financas|contas a pagar|contas a receber|cobranca|faturamento|faturista|tesourar|credito e cobranca)' then 'financas'
    when t ~ '(logistic|estoquist|estoque|almoxarif|expedicao|conferente|separador de|movimentador|empilhad|carga e descarga|deposito|motorista|entregador)' then 'logistica'
    when t ~ '(producao|operador de maquina|operadora de maquina|montador|montadora|torneiro|soldador|metalurg|industri|costureir|linha de montagem)' then 'producao'
    when t ~ '(administrativ|auxiliar de escritorio|assistente de escritorio|secretari)' then 'administrativo'
    when t ~ '(vendedor|vendedora|vendas|consultor de vendas|consultora de vendas|representante comercial|promotor)' then 'vendas'
    when t ~ '(atendente|caixa|operador de caixa|operadora de caixa|recepcion|balconist|garcom|garconete|frentista|repositor)' then 'atendimento'
  end
  from (select ' ' || translate(lower(coalesce(p_cargo, '')), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn') || ' ' as t) x
$$;

-- A semana no ar, na ordem das áreas da tela.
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
                          when 'saude' then 5 when 'tecnologia' then 6 when 'logistica' then 7 when 'producao' then 8
                          when 'financas' then 9 when 'administrativo' then 10 else 11 end
$$;

-- 2. A primeira situação de cada área, aprovada para a semana de 07/12 ----------------------------------------------

insert into privado.desafio_situacoes (id, funcao, numero, titulo, cartaz, texto, referencia, semana, estado) values
('524d4c32-38b6-47c0-b30d-856d21e6079e', 'logistica', 1, 'Faltam 2 caixas', 'Faltam|2 caixas.|E agora?',
 'Fim do turno na expedição. Na conferência, a nota fiscal diz 20 caixas, mas no palete separado para o caminhão só tem 18. O motorista está com pressa para sair. O que você faz?',
 'Uma boa resposta: não libera a carga que não bate com a nota; conta de novo e confere o pedido (código e quantidade); procura as caixas na separação e no estoque; avisa o líder; não corrige a nota à mão (quem corrige é o faturamento); registra a diferença antes de liberar e explica ao motorista com educação.',
 '2026-12-07', 'aprovada'),
('03ddc303-bf44-4577-91fa-a8f76f25ff0e', 'producao', 1, 'Máquina com barulho', 'A máquina|começou|a falhar.|E agora?',
 'Você opera uma máquina na linha de produção. No meio do turno, ela começa a fazer um barulho diferente e as peças saem com rebarba. A meta do dia está apertada. O que você faz?',
 'Uma boa resposta: para a máquina pelo botão de parada; não mexe nela ligada nem tira a proteção (NR 12); separa e identifica as peças com defeito para não seguirem; avisa o líder e a manutenção, contando o que viu e desde quando; registra; não tenta consertar sozinho se não é a sua função e só volta a produzir com a liberação.',
 '2026-12-07', 'aprovada'),
('71e4ebff-bd2b-4fc3-9c2f-10124deae74f', 'financas', 1, 'Boleto diferente', 'O boleto|veio|diferente.|E agora?',
 'Você trabalha no financeiro de uma loja. Chega por e-mail um boleto de um fornecedor conhecido, marcado como urgente, mas o banco e o valor estão diferentes dos últimos meses. O que você faz?',
 'Uma boa resposta: desconfia do golpe do boleto falso e não paga antes de conferir; compara com o pedido e a nota fiscal; liga para o fornecedor no telefone do cadastro, e não no do e-mail; confere no banco o nome e o CNPJ de quem recebe antes de pagar; avisa o responsável; se for golpe, não responde o e-mail, guarda a mensagem e avisa o fornecedor.',
 '2026-12-07', 'aprovada'),
('972f0f37-55e9-4aba-9ea4-f813a8ef8115', 'administrativo', 1, 'O contrato sumiu', 'O contrato|sumiu.|E agora?',
 'Você é auxiliar administrativo. A gerente pede, para daqui a 1 hora, o contrato assinado de um cliente. Você procura na pasta e no sistema e não encontra. O que você faz?',
 'Uma boa resposta: avisa a gerente logo, dizendo onde já procurou (não espera o prazo acabar); pergunta o que ajuda a achar (data, quem atendeu); procura com método no arquivo, no sistema, no e-mail e no digitalizado, e pergunta ao colega que atendeu; não inventa que está no sistema e nunca assina no lugar do cliente; se não achar, propõe pedir uma cópia ou nova assinatura ao cliente; depois organiza o arquivo para não repetir.',
 '2026-12-07', 'aprovada')
on conflict (id) do nothing;

select privado.migracao_aplicada('20271224120000_desafio_mais_areas');
