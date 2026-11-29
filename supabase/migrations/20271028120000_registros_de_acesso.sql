-- Os registros de acesso de quem entra na conta (29/11/2026; Marco Civil da Internet, art. 15: o provedor de
-- aplicações com fins econômicos guarda, por 6 meses, sob sigilo, a data e a hora de uso a partir de cada endereço IP).
-- Antes, o Publike usava o IP só na hora (o limite de abuso e a contagem de visitas, que guarda um código do dia) e não
-- tinha como dizer, num pedido da Justiça, de onde a conta que publicou uma vaga estava conectada.
--
-- 1. privado.registros_de_acesso: a pessoa (auth.uid), a conta pela qual age (conta_atual), o que fez, o IP, o navegador
--    e a hora. Sem chave estrangeira: o registro fica os 6 meses mesmo se a conta for apagada (a LGPD permite guardar
--    para cumprir obrigação legal, art. 16, I). Só o servidor grava (com a chave do servidor) e só o admin lê.
-- 2. public.servidor_registrar_acesso: o proxy grava o uso (a primeira página da hora e cada troca de IP) e as ações
--    gravam o que importa num caso de golpe: publicar vaga, marcar entrevista, conferir o CPF.
-- 3. public.admin_registros_de_acesso: o que a equipe entrega numa ordem judicial (por conta ou por IP, num período).
-- 4. A limpeza de todo dia: sai o que passou de 6 meses e 7 dias.

create table if not exists privado.registros_de_acesso (
  id bigint generated always as identity primary key,
  pessoa_id uuid not null,
  conta_id uuid not null,
  evento text not null check (evento in ('acesso', 'publicar_vaga', 'marcar_entrevista', 'conferir_cpf')),
  anuncio_id uuid,
  ip inet not null,
  navegador text check (navegador is null or char_length(navegador) <= 400),
  criado_em timestamptz not null default now()
);
create index if not exists registros_de_acesso_conta on privado.registros_de_acesso (conta_id, criado_em desc);
create index if not exists registros_de_acesso_pessoa on privado.registros_de_acesso (pessoa_id, criado_em desc);
create index if not exists registros_de_acesso_ip on privado.registros_de_acesso (ip, criado_em desc);
create index if not exists registros_de_acesso_quando on privado.registros_de_acesso (criado_em);
alter table privado.registros_de_acesso enable row level security;
revoke all on table privado.registros_de_acesso from public, anon, authenticated;

-- 2. Gravar -----------------------------------------------------------------------------------------------------------
create or replace function public.servidor_registrar_acesso(
  p_chave text,
  p_evento text,
  p_ip text,
  p_navegador text default null,
  p_anuncio uuid default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_pessoa uuid := auth.uid();
  v_ip inet;
begin
  perform privado.exigir_servidor(p_chave);
  if v_pessoa is null or p_evento not in ('acesso', 'publicar_vaga', 'marcar_entrevista', 'conferir_cpf') then
    return;
  end if;
  begin
    v_ip := nullif(trim(coalesce(p_ip, '')), '')::inet;
  exception when others then
    return;
  end;
  if v_ip is null then
    return;
  end if;
  insert into privado.registros_de_acesso (pessoa_id, conta_id, evento, anuncio_id, ip, navegador)
  values (v_pessoa, coalesce(public.conta_atual(), v_pessoa), p_evento, p_anuncio, v_ip,
          nullif(left(coalesce(p_navegador, ''), 400), ''));
end
$$;
revoke execute on function public.servidor_registrar_acesso(text, text, text, text, uuid) from public;
grant execute on function public.servidor_registrar_acesso(text, text, text, text, uuid) to anon, authenticated, service_role;

-- 3. O admin (no computador do dono): por conta ou por IP, num período -------------------------------------------------
create or replace function public.admin_registros_de_acesso(
  p_conta uuid default null,
  p_ip text default null,
  p_desde timestamptz default null,
  p_ate timestamptz default null,
  p_limite integer default 200)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_ip inet;
begin
  perform privado.exigir_admin();
  if p_conta is null and nullif(trim(coalesce(p_ip, '')), '') is null then
    raise exception 'Diga a conta ou o IP.' using errcode = '22023';
  end if;
  if nullif(trim(coalesce(p_ip, '')), '') is not null then
    begin
      v_ip := trim(p_ip)::inet;
    exception when others then
      raise exception 'Esse IP não é válido.' using errcode = '22023';
    end;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'quando', r.criado_em, 'evento', r.evento, 'ip', host(r.ip), 'navegador', r.navegador,
             'pessoa_id', r.pessoa_id, 'conta_id', r.conta_id, 'anuncio_id', r.anuncio_id,
             'nome', (select p.nome from public.perfis p where p.id = r.conta_id))
           order by r.criado_em desc)
      from (select * from privado.registros_de_acesso x
             where (p_conta is null or x.conta_id = p_conta or x.pessoa_id = p_conta)
               and (v_ip is null or x.ip = v_ip)
               and (p_desde is null or x.criado_em >= p_desde)
               and (p_ate is null or x.criado_em <= p_ate)
             order by x.criado_em desc
             limit greatest(1, least(coalesce(p_limite, 200), 2000))) r), '[]'::jsonb);
end
$$;
revoke execute on function public.admin_registros_de_acesso(uuid, text, timestamptz, timestamptz, integer) from public, anon, authenticated;
grant execute on function public.admin_registros_de_acesso(uuid, text, timestamptz, timestamptz, integer) to service_role;

-- 4. A limpeza de todo dia ----------------------------------------------------------------------------------------------
create or replace function privado.limpar_registros_de_acesso()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from privado.registros_de_acesso r where r.criado_em < now() - interval '6 months 7 days';
$$;
revoke execute on function privado.limpar_registros_de_acesso() from public;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('publike-limpar-registros-de-acesso', '50 6 * * *', 'select privado.limpar_registros_de_acesso()');
  end if;
exception
  when others then
    raise notice 'Publike: a limpeza dos registros de acesso não foi agendada (%).', sqlerrm;
end
$$;

select privado.migracao_aplicada('20271028120000_registros_de_acesso');
