-- O convite do currículo encaminhado chega pelo WhatsApp do Publike (28/11/2026, Marcelo: "ela entra com código via
-- whatsapp também?" e "sim"). O código de entrar só sai para quem escreveu ao Publike nas últimas 24 horas, e a pessoa
-- do currículo encaminhado (migração 20271018120000) nunca escreveu. Agora a mensagem que a empresa encaminha traz o
-- wa.me do Publike com "Quero ver meu convite <código>" já escrito: a pessoa envia, abre a conversa e recebe na hora o
-- link de entrar com um toque, que cai no convite (sem código; a conta nasce do número, se ainda não existe).
--
-- O código são os 10 primeiros caracteres do token do convite (o link inteiro segue valendo pelo site).

create or replace function public.servidor_whatsapp_convite_pelo_codigo(p_chave text, p_codigo text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  k public.convites_candidato;
  a public.anuncios;
  n integer;
begin
  perform privado.exigir_servidor(p_chave);
  if coalesce(p_codigo, '') !~ '^[0-9a-f]{10}$' then
    return null;
  end if;
  select count(*) into n from public.convites_candidato x where left(x.token, 10) = p_codigo;
  if n <> 1 then
    return null;
  end if;
  select * into k from public.convites_candidato x where left(x.token, 10) = p_codigo;
  select * into a from public.anuncios x where x.id = k.anuncio_id;
  return jsonb_build_object(
    'token', k.token,
    'nome', k.nome,
    'titulo', regexp_replace(a.titulo, '\s*\(banco de reserva\)$', ''),
    'quem', coalesce(case when a.contratante_confidencial then null else nullif(btrim(a.contratante), '') end,
                     (select p.nome from public.perfis p where p.id = k.autor_id), 'A empresa'),
    'situacao', case when k.aceito_em is not null then 'aceito'
                     when k.recusado_em is not null then 'recusado'
                     when k.cancelado_em is not null then 'cancelado'
                     when k.expira_em <= now() then 'vencido'
                     when a.status <> 'ativo' then 'fora_do_ar'
                     else 'valido' end);
end
$$;
revoke execute on function public.servidor_whatsapp_convite_pelo_codigo(text, text) from public;
grant execute on function public.servidor_whatsapp_convite_pelo_codigo(text, text) to anon, authenticated, service_role;

notify pgrst, 'reload schema';

select privado.migracao_aplicada('20271024120000_convite_pelo_whatsapp');
