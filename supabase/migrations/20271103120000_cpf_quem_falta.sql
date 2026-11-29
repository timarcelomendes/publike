-- Admin › CPF e acessos: quem falta confirmar o CPF (29/11/2026, Marcelo: "MELHORE ESSA TELA", logo depois de ligar a
-- conferência para toda conta que contrata). Pode rodar de novo.
--
-- public.admin_cpf_pendentes: as contas com vaga no ar que ainda precisam do CPF no escopo de agora (ou no escolhido, para
-- ver antes de mudar), com quantas vagas no ar, quantos candidatos esperando resposta (o que a conta não consegue
-- responder sem o CPF), se o pedido chegou no sino e se leu, e a última tentativa; e quem já confirmou.
-- Com o WhatsApp e o e-mail da conta e a vaga com mais candidatos esperando, para a equipe avisar com um toque (a tela
-- monta a mensagem; quem envia é a equipe). Só no admin do computador do dono.

create or replace function public.admin_cpf_pendentes(p_escopo text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c privado.config_cpf;
  v_escopo text;
begin
  perform privado.exigir_admin();
  select * into c from privado.config_cpf x where x.id;
  v_escopo := coalesce(p_escopo, c.escopo, 'sem_cnpj');
  if v_escopo not in ('pessoa', 'sem_cnpj', 'todas') then
    raise exception 'Escolha para quem vale.' using errcode = '22023';
  end if;
  return jsonb_build_object(
    'escopo', v_escopo,
    'faltam', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.esperando desc, x.vagas desc, x.nome)
        from (select p.id, p.nome, p.tipo, p.cnpj is not null as tem_cnpj,
                     (select ct.whatsapp from public.contatos ct where ct.perfil_id = p.id) as whatsapp,
                     coalesce((select ct.email from public.contatos ct where ct.perfil_id = p.id),
                              (select u.email from auth.users u where u.id = p.id)) as email,
                     (select a.titulo from public.anuncios a
                       where a.autor_id = p.id and a.tipo = 'vaga' and a.status = 'ativo'
                       order by (select count(*) from public.curtidas k where k.anuncio_id = a.id and k.status = 'pendente') desc,
                                a.criado_em desc
                       limit 1) as vaga,
                     (select count(*) from public.anuncios a
                       where a.autor_id = p.id and a.tipo = 'vaga' and a.status = 'ativo') as vagas,
                     (select count(*) from public.curtidas k join public.anuncios a on a.id = k.anuncio_id
                       where a.autor_id = p.id and a.tipo = 'vaga' and a.status = 'ativo' and k.status = 'pendente') as esperando,
                     (select max(n.criado_em) from public.notificacoes n
                       where n.destinatario_id = p.id and n.link like '/perfil/conferir%') as avisada_em,
                     (select bool_or(n.lida) from public.notificacoes n
                       where n.destinatario_id = p.id and n.link like '/perfil/conferir%') as leu,
                     (select count(*) from privado.conferencias_cpf t where t.conta_id = p.id) as tentativas,
                     (select t.resultado from privado.conferencias_cpf t where t.conta_id = p.id
                       order by t.criado_em desc limit 1) as ultimo_resultado,
                     (select max(t.criado_em) from privado.conferencias_cpf t where t.conta_id = p.id) as ultima_tentativa
                from public.perfis p
               where exists (select 1 from public.anuncios a
                              where a.autor_id = p.id and a.tipo = 'vaga' and a.status = 'ativo')
                 and not exists (select 1 from privado.identidades i where i.conta_id = p.id)
                 and (v_escopo = 'todas'
                      or (p.cnpj is null and not coalesce(p.verificado, false)
                          and (v_escopo = 'sem_cnpj' or p.tipo = 'pessoa')))
               limit 500) x), '[]'::jsonb),
    -- quem tem vaga no ar e já confirmou (o progresso)
    'com_cpf', (select count(distinct a.autor_id) from public.anuncios a
                 where a.tipo = 'vaga' and a.status = 'ativo'
                   and exists (select 1 from privado.identidades i where i.conta_id = a.autor_id)),
    -- todas as contas que já confirmaram (29/11/2026, Marcelo: "QUERO VER QUEM JÁ CONFIRMOU NA TELA"): como o nome
    -- aparece nas vagas, o final do CPF e as vagas no ar
    'confirmaram', coalesce((
      select jsonb_agg(jsonb_build_object(
                         'id', i.conta_id, 'nome', p.nome, 'tipo', p.tipo, 'quando', i.conferido_em,
                         'nome_curto', privado.nome_do_responsavel(i.nome), 'final', i.cpf_final,
                         'desde_que_ligou', c.ligado_em is not null and i.conferido_em >= c.ligado_em,
                         'vagas', (select count(*) from public.anuncios a
                                    where a.autor_id = i.conta_id and a.tipo = 'vaga' and a.status = 'ativo'))
                       order by i.conferido_em desc)
        from (select * from privado.identidades y order by y.conferido_em desc limit 300) i
        left join public.perfis p on p.id = i.conta_id), '[]'::jsonb));
end
$$;
revoke execute on function public.admin_cpf_pendentes(text) from public, anon;
grant execute on function public.admin_cpf_pendentes(text) to authenticated, service_role;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20271103120000_cpf_quem_falta');
