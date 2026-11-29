-- O CPF em toda ação de quem contrata (29/11/2026, pedido do Marcelo: "qualquer ação para o perfil sem cpf gera essa
-- obrigação"; ele escolheu "tudo de quem contrata"). Com a conferência ligada (migração 20271029120000), a conta que
-- ainda precisa confirmar o CPF não consegue, nas próprias vagas:
--   - mudar, reabrir ou renovar a vaga (pausar, encerrar e tirar do ar continuam livres);
--   - aceitar o candidato ou pô-lo na reserva (dispensar continua livre);
--   - mandar mensagem na conversa da vaga (a automática continua);
--   - marcar ou remarcar entrevista, oferecer horários, chamar para o mutirão (cancelar e anotar se foi continuam);
--   - pedir entrevista em vídeo, convidar para a vaga, mandar proposta, mandar finalista;
--   - abrir mutirão e pedir ou aceitar conexão na aba Talentos.
-- Só vale quando quem age é o dono (a conta da sessão): o candidato, o robô, o cron e o admin passam. Desligada a
-- conferência, nada muda. O site mostra o pedido com o hint 'conferir_cpf'.
--
-- 1. privado.dono_sem_cpf, privado.dono_da_vaga e privado.recusar_sem_cpf
-- 2. os gatilhos (anuncios, curtidas, mensagens, entrevistas, entrevistas_video, convites_vaga, convites_candidato,
--    propostas, finalistas, mutiroes, conexoes)
-- 3. meu_cpf diz se a conta tem vaga (o aviso no painel) e o aviso de quando liga fala das outras ações

-- 1. -------------------------------------------------------------------------------------------------------------------
create or replace function privado.dono_sem_cpf(p_dono uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  -- quem age não é o dono (o candidato, o cron, o robô do WhatsApp sem sessão): passa
  if p_dono is null or public.conta_atual() is distinct from p_dono then
    return false;
  end if;
  -- o que o próprio Publike faz no meio do pedido (moderação, prazo, automação): passa
  if coalesce(current_setting('publike.sistema', true), '') = 'on' then
    return false;
  end if;
  if privado.eh_admin() or privado.equipe_publike() then
    return false;
  end if;
  return privado.precisa_conferir_cpf(p_dono);
end
$$;

create or replace function privado.dono_da_vaga(p_anuncio uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select a.autor_id from public.anuncios a where a.id = p_anuncio and a.tipo = 'vaga'
$$;

create or replace function privado.recusar_sem_cpf()
returns void
language plpgsql
as $$
begin
  raise exception 'Para continuar, confirme antes o seu CPF. É uma vez só, em publike.org/perfil/conferir.'
    using hint = 'conferir_cpf';
end
$$;

revoke execute on function privado.dono_sem_cpf(uuid), privado.dono_da_vaga(uuid), privado.recusar_sem_cpf()
  from public;

-- 2. -------------------------------------------------------------------------------------------------------------------
-- a vaga: mudar, reabrir ou renovar. Roda antes dos outros gatilhos (o nome), para ver só o que o dono mandou mudar.
create or replace function privado.cpf_ao_mudar_vaga()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  fora constant text[] := array['status', 'status_anterior', 'atualizado_em', 'busca', 'nota_moderacao', 'expira_em',
                                'preenchida_em', 'local', 'geo_lat', 'geo_lng', 'criado_em'];
begin
  if not privado.dono_sem_cpf(new.autor_id) then
    return new;
  end if;
  -- pausar, encerrar e tirar do ar: sempre pode
  if new.status not in ('ativo', 'em_analise') then
    return new;
  end if;
  if old.status not in ('ativo', 'em_analise')
     or coalesce(new.expira_em > old.expira_em, false)
     or (to_jsonb(new) - fora) is distinct from (to_jsonb(old) - fora) then
    perform privado.recusar_sem_cpf();
  end if;
  return new;
end
$$;
drop trigger if exists anuncios_a_conferir_cpf_ao_mudar on public.anuncios;
create trigger anuncios_a_conferir_cpf_ao_mudar
  before update on public.anuncios
  for each row
  when (new.tipo = 'vaga')
  execute function privado.cpf_ao_mudar_vaga();

-- o que tem anuncio_id: o dono da vaga é quem precisa do CPF
create or replace function privado.cpf_do_dono_da_vaga()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if privado.dono_sem_cpf(privado.dono_da_vaga(nullif(to_jsonb(new) ->> 'anuncio_id', '')::uuid)) then
    perform privado.recusar_sem_cpf();
  end if;
  return new;
end
$$;

-- a mensagem: a automática (a que o Publike manda em nome da vaga) passa
create or replace function privado.cpf_na_mensagem()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.anuncio_id is null or coalesce(new.automatica, false)
     or coalesce(current_setting('publike.mensagem_automatica', true), '') = 'on' then
    return new;
  end if;
  if privado.dono_sem_cpf(privado.dono_da_vaga(new.anuncio_id)) then
    perform privado.recusar_sem_cpf();
  end if;
  return new;
end
$$;

create or replace function privado.cpf_no_mutirao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if privado.dono_sem_cpf(new.conta_id) then
    perform privado.recusar_sem_cpf();
  end if;
  return new;
end
$$;

-- a conexão (aba Talentos): pedir ou aceitar, quando quem age contrata (tem vaga). Entre duas pessoas o lado "empresa"
-- da tabela é só a ordem dos ids, então vale quem age, e quem só procura emprego nunca é barrado.
create or replace function privado.cpf_na_conexao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_quem uuid := public.conta_atual();
begin
  if v_quem is null or v_quem not in (new.empresa_id, new.talento_id) then
    return new;
  end if;
  if tg_op = 'INSERT' and new.pedida_por is distinct from v_quem then
    return new;
  end if;
  if exists (select 1 from public.anuncios a where a.autor_id = v_quem and a.tipo = 'vaga')
     and privado.dono_sem_cpf(v_quem) then
    perform privado.recusar_sem_cpf();
  end if;
  return new;
end
$$;

revoke execute on function privado.cpf_ao_mudar_vaga(), privado.cpf_do_dono_da_vaga(), privado.cpf_na_mensagem(),
  privado.cpf_no_mutirao(), privado.cpf_na_conexao() from public;

-- "zz": depois dos outros gatilhos de antes (o que eles completam já está no registro)
drop trigger if exists curtidas_zz_conferir_cpf on public.curtidas;
create trigger curtidas_zz_conferir_cpf
  before update of status on public.curtidas
  for each row
  when (new.status in ('match', 'reserva') and old.status is distinct from new.status)
  execute function privado.cpf_do_dono_da_vaga();

drop trigger if exists mensagens_zz_conferir_cpf on public.mensagens;
create trigger mensagens_zz_conferir_cpf
  before insert on public.mensagens
  for each row
  execute function privado.cpf_na_mensagem();

drop trigger if exists entrevistas_zz_conferir_cpf on public.entrevistas;
create trigger entrevistas_zz_conferir_cpf
  before insert or update on public.entrevistas
  for each row
  when (new.situacao not in ('cancelada', 'realizada', 'faltou'))
  execute function privado.cpf_do_dono_da_vaga();

drop trigger if exists entrevistas_video_zz_conferir_cpf on public.entrevistas_video;
create trigger entrevistas_video_zz_conferir_cpf
  before insert on public.entrevistas_video
  for each row
  execute function privado.cpf_do_dono_da_vaga();

drop trigger if exists convites_vaga_zz_conferir_cpf on public.convites_vaga;
create trigger convites_vaga_zz_conferir_cpf
  before insert on public.convites_vaga
  for each row
  when (not coalesce(new.automatico, false))
  execute function privado.cpf_do_dono_da_vaga();

drop trigger if exists convites_candidato_zz_conferir_cpf on public.convites_candidato;
create trigger convites_candidato_zz_conferir_cpf
  before insert on public.convites_candidato
  for each row
  execute function privado.cpf_do_dono_da_vaga();

drop trigger if exists propostas_zz_conferir_cpf on public.propostas;
create trigger propostas_zz_conferir_cpf
  before insert or update on public.propostas
  for each row
  when (new.situacao not in ('cancelada', 'recusada'))
  execute function privado.cpf_do_dono_da_vaga();

drop trigger if exists finalistas_zz_conferir_cpf on public.finalistas;
create trigger finalistas_zz_conferir_cpf
  before insert on public.finalistas
  for each row
  execute function privado.cpf_do_dono_da_vaga();

drop trigger if exists mutiroes_zz_conferir_cpf on public.mutiroes;
create trigger mutiroes_zz_conferir_cpf
  before insert or update on public.mutiroes
  for each row
  when (new.situacao = 'aberto')
  execute function privado.cpf_no_mutirao();

drop trigger if exists conexoes_zz_conferir_cpf on public.conexoes;
create trigger conexoes_zz_conferir_cpf
  before insert on public.conexoes
  for each row
  execute function privado.cpf_na_conexao();

drop trigger if exists conexoes_zz_conferir_cpf_aceite on public.conexoes;
create trigger conexoes_zz_conferir_cpf_aceite
  before update of status on public.conexoes
  for each row
  when (new.status = 'aceita' and old.status is distinct from new.status)
  execute function privado.cpf_na_conexao();

-- 3. -------------------------------------------------------------------------------------------------------------------
create or replace function public.meu_cpf()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_conta uuid := public.conta_atual();
  c privado.config_cpf;
  i privado.identidades;
  v_perfil public.perfis;
begin
  select * into c from privado.config_cpf x where x.id;
  if v_conta is null then
    return jsonb_build_object('ligado', coalesce(c.ligado, false), 'precisa', false, 'conferido', false);
  end if;
  select * into i from privado.identidades x where x.conta_id = v_conta;
  select * into v_perfil from public.perfis p where p.id = v_conta;
  return jsonb_build_object(
    'ligado', coalesce(c.ligado, false),
    'escopo', coalesce(c.escopo, 'sem_cnpj'),
    'precisa', privado.precisa_conferir_cpf(v_conta),
    'conferido', i.conta_id is not null,
    'final', i.cpf_final,
    'nome', i.nome,
    'conferido_em', i.conferido_em,
    'tipo', v_perfil.tipo,
    'tem_cnpj', v_perfil.cnpj is not null,
    -- quem contrata (o aviso do painel): tem ou teve vaga
    'tem_vaga', exists (select 1 from public.anuncios a
                         where a.autor_id = v_conta and a.tipo = 'vaga' and a.status <> 'removido'));
end
$$;

create or replace function public.admin_mudar_config_cpf(p_ligado boolean, p_escopo text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_antes boolean;
  n integer := 0;
begin
  perform privado.exigir_admin();
  if p_escopo not in ('pessoa', 'sem_cnpj') then
    raise exception 'Escolha para quem vale.' using errcode = '22023';
  end if;
  select c.ligado into v_antes from privado.config_cpf c where c.id;
  update privado.config_cpf c
     set ligado = coalesce(p_ligado, false), escopo = p_escopo, atualizado_em = now(),
         ligado_em = case when coalesce(p_ligado, false) and not coalesce(v_antes, false) then now() else c.ligado_em end
   where c.id;
  -- acabou de ligar: quem tem vaga no ar e vai precisar recebe o pedido no sino (as vagas no ar continuam)
  if coalesce(p_ligado, false) and not coalesce(v_antes, false) then
    insert into public.notificacoes (destinatario_id, tipo, texto, link)
    select distinct a.autor_id, 'mensagem_equipe',
           'A partir de agora, quem contrata sem CNPJ confirma o CPF, uma vez só. É para os candidatos saberem que a vaga é de verdade. Suas vagas no ar continuam no ar. Para publicar, mudar a vaga ou responder os candidatos, confirme o seu CPF (leva 1 minuto).',
           '/perfil/conferir?next=%2Fpainel'
      from public.anuncios a
     where a.tipo = 'vaga' and a.status = 'ativo' and privado.precisa_conferir_cpf(a.autor_id);
    get diagnostics n = row_count;
  end if;
  return jsonb_build_object('ok', true, 'avisadas', n);
end
$$;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20271031120000_cpf_em_toda_acao_de_quem_contrata');
