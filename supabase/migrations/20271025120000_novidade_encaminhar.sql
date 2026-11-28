-- A novidade para quem já contrata no Publike (28/11/2026, Marcelo: "quero alcançar os usuários, empresas e agências
-- já cadastradas também"; canais escolhidos: e-mail, sino, dica no painel e Novidades; WhatsApp não). O e-mail
-- 'novidade_contrata' sai uma vez para cada conta que contrata (empresa, comércio e agência, fora a equipe do Publike),
-- no grupo dos convites do Publike (quem desligou não recebe; o rodapé tem o "parar de receber"). A Novidade fica em
-- /novidades para quem contrata. O sino sai por Admin › Comunicados.

do $$
declare
  f text;
  antes text;
begin
  f := pg_get_functiondef('privado.grupo_do_aviso(text)'::regprocedure);
  if strpos(f, '''novidade_contrata''') = 0 then
    antes := f;
    f := replace(f, '''convite_vitrine'', ''lembrete_curriculo'') then ''convites''',
                 '''convite_vitrine'', ''lembrete_curriculo'', ''novidade_contrata'') then ''convites''');
    if f = antes then
      raise exception 'privado.grupo_do_aviso mudou: não achei a lista dos convites';
    end if;
    execute f;
  end if;
end
$$;

insert into public.modelos_email
  (chave, grupo, ordem, nome, descricao, variaveis, assunto, corpo, botao, assunto_padrao, corpo_padrao, botao_padrao)
select v.chave, v.grupo, v.ordem, v.nome, v.descricao, v.variaveis, v.assunto, v.corpo, v.botao, v.assunto, v.corpo, v.botao
  from (values
    ('novidade_contrata', 'usuarios', 68, 'Novidade para quem contrata',
     'Uma vez, para as contas que contratam: o currículo encaminhado pelo WhatsApp, a vaga sempre aberta e os candidatos anteriores (28/11/2026).',
     array['nome', 'link'],
     'Novo no Publike: encaminhe currículos pelo WhatsApp',
     E'Oi, {{nome}}.\n\n'
     || E'Chegou currículo no seu WhatsApp, por indicação, grupo ou Instagram? Agora é só encaminhar o PDF ou a foto para o WhatsApp do Publike, (62) 98477-1907, do número da sua conta. A gente lê o currículo, põe na sua vaga e devolve a mensagem pronta para você mandar à pessoa. Ela confirma e aparece nos seus candidatos, junto com quem se candidatou pelo site.\n\n'
     || E'Mais duas novidades:\n\n'
     || E'• Vaga sempre aberta: para a função que sempre precisa de gente, marque "Vaga sempre aberta" ao publicar. Quem se interessa entra no banco de reserva, e você chama quando precisar.\n'
     || E'• Candidatos anteriores: na vaga nova, o Publike mostra quem já se candidatou às suas outras vagas, para você convidar com um toque.\n\n'
     || E'Tudo grátis.',
     'Abrir o painel')
  ) as v(chave, grupo, ordem, nome, descricao, variaveis, assunto, corpo, botao)
on conflict (chave) do update
  set nome = excluded.nome, descricao = excluded.descricao, variaveis = excluded.variaveis,
      assunto = case when modelos_email.assunto = modelos_email.assunto_padrao then excluded.assunto
                     else modelos_email.assunto end,
      corpo = case when modelos_email.corpo = modelos_email.corpo_padrao then excluded.corpo
                   else modelos_email.corpo end,
      botao = case when modelos_email.botao = modelos_email.botao_padrao then excluded.botao
                   else modelos_email.botao end,
      assunto_padrao = excluded.assunto_padrao, corpo_padrao = excluded.corpo_padrao,
      botao_padrao = excluded.botao_padrao;

-- O envio, uma vez por conta (rodar de novo não repete: quem já tem o e-mail na fila fica de fora)
create or replace function public.admin_avisar_novidade_contrata()
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  r record;
  n integer := 0;
begin
  for r in
    select p.id from public.perfis p
     where p.tipo in ('empresa', 'comercio', 'agencia')
       and not privado.conta_da_equipe_publike(p.id)
       and (p.suspenso_ate is null or p.suspenso_ate < now())
       and not exists (select 1 from privado.fila_emails f where f.usuario_id = p.id and f.modelo = 'novidade_contrata')
  loop
    perform privado.enfileirar_email(r.id, 'novidade_contrata', jsonb_build_object('caminho', '/painel'));
    if exists (select 1 from privado.fila_emails f where f.usuario_id = r.id and f.modelo = 'novidade_contrata') then
      n := n + 1;
    end if;
  end loop;
  return n;
end
$$;
revoke all on function public.admin_avisar_novidade_contrata() from public, anon, authenticated;
grant execute on function public.admin_avisar_novidade_contrata() to service_role;

insert into public.novidades (titulo, texto, link, botao, para, dia, publicada)
select 'Encaminhe currículos pelo WhatsApp',
       'Chegou currículo no seu WhatsApp? Encaminhe o PDF ou a foto para o WhatsApp do Publike, (62) 98477-1907: a gente põe na sua vaga e devolve a mensagem pronta para você mandar à pessoa. E mais: a vaga sempre aberta (banco de reserva) e os candidatos que já se candidataram às suas outras vagas.',
       '/painel', 'Abrir o painel', 'empresas', '2026-11-28', true
 where not exists (select 1 from public.novidades n where n.titulo = 'Encaminhe currículos pelo WhatsApp');

select privado.migracao_aplicada('20271025120000_novidade_encaminhar');
