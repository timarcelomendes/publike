-- Empresa com CNPJ não confirma CPF (02/12/2026; Marcelo, depois da resposta da Rhesultai, agência com CNPJ e selo de
-- verificação: "uma empresa com CNPJ não pode exigir verificação de CPF"). Sai a opção "Toda conta que contrata"
-- (migração 20271101120000): a conferência vale só para pessoa física ou para a conta sem CNPJ e sem `verificado`.
-- Pode rodar de novo.
--
-- 1. a configuração que estava em "toda conta" volta para "sem CNPJ", e o banco não aceita mais "toda conta"
-- 2. precisa_conferir_cpf sem o caminho de "toda conta"
-- 3. admin_mudar_config_cpf recusa "toda conta"

-- 1. -------------------------------------------------------------------------------------------------------------------
update privado.config_cpf set escopo = 'sem_cnpj', atualizado_em = now() where escopo = 'todas';
alter table privado.config_cpf drop constraint if exists config_cpf_escopo_check;
alter table privado.config_cpf
  add constraint config_cpf_escopo_check check (escopo in ('pessoa', 'sem_cnpj'));

-- 2. -------------------------------------------------------------------------------------------------------------------
create or replace function privado.precisa_conferir_cpf(p_conta uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select c.ligado
       and not exists (select 1 from privado.identidades i where i.conta_id = p_conta)
       and exists (select 1 from public.perfis p
                    where p.id = p_conta
                      and p.cnpj is null
                      and not coalesce(p.verificado, false)
                      and (c.escopo = 'sem_cnpj' or p.tipo = 'pessoa'))
      from privado.config_cpf c where c.id), false)
$$;

-- 3. -------------------------------------------------------------------------------------------------------------------
create or replace function public.admin_mudar_config_cpf(p_ligado boolean, p_escopo text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_antes boolean;
  v_escopo_antes text;
  n integer := 0;
begin
  perform privado.exigir_admin();
  if p_escopo not in ('pessoa', 'sem_cnpj') then
    raise exception 'Escolha para quem vale: empresa com CNPJ não confirma o CPF.' using errcode = '22023';
  end if;
  select c.ligado, c.escopo into v_antes, v_escopo_antes from privado.config_cpf c where c.id;
  update privado.config_cpf c
     set ligado = coalesce(p_ligado, false), escopo = p_escopo, atualizado_em = now(),
         ligado_em = case when coalesce(p_ligado, false) and not coalesce(v_antes, false) then now() else c.ligado_em end
   where c.id;
  -- ligou agora, ou mudou para quem vale com ela ligada: quem tem vaga no ar e passou a precisar recebe o pedido no
  -- sino (as vagas no ar continuam), no máximo um por mês para cada conta
  if coalesce(p_ligado, false) and (not coalesce(v_antes, false) or v_escopo_antes is distinct from p_escopo) then
    insert into public.notificacoes (destinatario_id, tipo, texto, link)
    select distinct a.autor_id, 'mensagem_equipe',
           'Novidade no Publike: as vagas agora mostram quem as publicou, com o CPF conferido na Receita. O candidato vê "Publicado por" com o seu nome e se candidata com mais confiança, e ninguém publica em nome da sua conta sem ficar identificado. Suas vagas continuam no ar. Para publicar, mudar a vaga ou responder os candidatos, confirme o seu CPF: é uma vez só, leva 1 minuto e o número nunca aparece.',
           '/perfil/conferir?next=%2Fpainel'
      from public.anuncios a
     where a.tipo = 'vaga' and a.status = 'ativo' and privado.precisa_conferir_cpf(a.autor_id)
       and not exists (select 1 from public.notificacoes x
                        where x.destinatario_id = a.autor_id and x.tipo = 'mensagem_equipe'
                          and x.link like '/perfil/conferir%' and x.criado_em > now() - interval '30 days');
    get diagnostics n = row_count;
  end if;
  return jsonb_build_object('ok', true, 'avisadas', n);
end
$$;

revoke execute on function public.admin_mudar_config_cpf(boolean, text) from public, anon, authenticated;
grant execute on function public.admin_mudar_config_cpf(boolean, text) to service_role;

select privado.migracao_aplicada('20271122120000_cpf_so_sem_cnpj');
