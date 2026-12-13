-- Rascunhos da equipe nas conversas do WhatsApp (13/12/2026)
--
-- A equipe encontra a resposta já escrita na conversa e só confere e envia. O rascunho some quando a resposta sai
-- (ou fica guardada para quando a janela abrir).
--
-- 1. privado.whatsapp_rascunhos: um rascunho por conversa.
-- 2. public.admin_whatsapp_rascunho(conversa): o texto do rascunho (ou null).
-- 3. public.admin_whatsapp_rascunho_apagar(conversa): apaga depois de enviar.
-- 4. Os rascunhos das 11 conversas que esperavam a equipe em 13/12, achadas pelo começo do md5 da chave (o número
--    não entra no repositório). A da loja que respondeu com a mensagem automática dela fica sem rascunho.

create table if not exists privado.whatsapp_rascunhos (
  chave text primary key references privado.whatsapp_conversas (chave) on delete cascade,
  texto text not null check (char_length(btrim(texto)) between 1 and 3970),
  criado_em timestamptz not null default now()
);
alter table privado.whatsapp_rascunhos enable row level security;
revoke all on privado.whatsapp_rascunhos from public, anon, authenticated;

create or replace function public.admin_whatsapp_rascunho(p_conversa text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (privado.eh_admin() or privado.equipe_publike()) then
    raise exception 'Só a equipe do Publike.' using errcode = '42501';
  end if;
  return (select r.texto from privado.whatsapp_rascunhos r where r.chave = p_conversa);
end;
$$;
revoke execute on function public.admin_whatsapp_rascunho(text) from public, anon;
grant execute on function public.admin_whatsapp_rascunho(text) to authenticated, service_role;

create or replace function public.admin_whatsapp_rascunho_apagar(p_conversa text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (privado.eh_admin() or privado.equipe_publike()) then
    raise exception 'Só a equipe do Publike.' using errcode = '42501';
  end if;
  delete from privado.whatsapp_rascunhos r where r.chave = p_conversa;
end;
$$;
revoke execute on function public.admin_whatsapp_rascunho_apagar(text) from public, anon;
grant execute on function public.admin_whatsapp_rascunho_apagar(text) to authenticated, service_role;

insert into privado.whatsapp_rascunhos (chave, texto)
select c.chave, v.texto
  from (values
  ('1b5a9c81eb', 'Oi, Adriana! Desculpa a demora. Me diz o nome da vaga em que você se candidatou, que eu cobro a resposta da empresa. Enquanto isso, vale se candidatar a outras: em publike.org/vagas você vê as que estão abertas perto de você.'),
  ('9399d784f9', 'Oi, Annanda! Obrigado por avisar, isso ajuda muito. Vamos pedir para as empresas dessas vagas informarem o salário e o produto com clareza. Se outra vaga estiver sem informação, é só me mandar o nome dela aqui.'),
  ('513f86d931', 'Oi, Jorgina! Para a vaga de auxiliar em prótese dentária, o melhor é mandar a mensagem direto para a empresa, na conversa da vaga no Publike, explicando o que aconteceu e pedindo uma nova data. E para técnico de enfermagem, é só escrever aqui "técnico de enfermagem" e o seu bairro, que eu te mostro as vagas abertas.'),
  ('ba4f8ed596', 'Oi, Newton! Desculpa a demora. É simples: escreve aqui a função que você procura e o seu bairro (por exemplo: "auxiliar de cozinha, Setor Bueno") que eu te mando as vagas perto de você na hora. Também dá para ver todas em publike.org/vagas.'),
  ('8101c73112', 'Oi, Luzinete! Desculpa a demora. É simples: escreve aqui a função que você procura e o seu bairro (por exemplo: "auxiliar de cozinha, Setor Bueno") que eu te mando as vagas perto de você na hora. Também dá para ver todas em publike.org/vagas.'),
  ('b6cfe4afac', 'Oi, João! Desculpa a demora. É simples: escreve aqui a função que você procura e o seu bairro (por exemplo: "auxiliar de cozinha, Setor Bueno") que eu te mando as vagas perto de você na hora. Também dá para ver todas em publike.org/vagas.'),
  ('86834c09a1', 'Oi! Desculpa a demora. Para ver as vagas em Aparecida de Goiânia, escreve aqui a função que você procura e o seu bairro, que eu te mando as que estão perto de você. Também dá para ver todas em publike.org/vagas.'),
  ('6f5b6af298', 'Oi! Aqui é uma pessoa da equipe do Publike, não mais o atendimento automático. Desculpa a demora. Me conta como posso te ajudar.'),
  ('8662a5a703', 'Oi, Nerzita! Desculpa a demora. Me diz a função que você procura e o seu bairro, que eu te mostro as vagas abertas perto de você.'),
  ('f44867b9a2', 'Oi, Priscila! Desculpa a demora e a confusão do atendimento automático. Entendi: você precisa de alguém para colar os códigos de barras nos produtos e embalagens. Para eu publicar a vaga para você, me manda: o bairro, os dias e horários, quanto vai pagar (por dia, por peça ou por mês) e se é por um período ou fixo. Se preferir, dá para publicar direto em publike.org/anunciar-vaga.'),
  ('993645e0df', 'Oi, Gabs! Desculpa: o atendimento automático entendeu errado e te passou para a equipe. Para montar o currículo, é só escrever aqui "montar currículo" que eu faço com você, passo a passo, ou montar em publike.org/curriculo-simples.')

  ) as v (prefixo, texto)
  join privado.whatsapp_conversas c on left(md5(c.chave), 10) = v.prefixo and c.situacao = 'equipe'
on conflict (chave) do nothing;

select privado.migracao_aplicada('20280112120000_whatsapp_rascunhos');
