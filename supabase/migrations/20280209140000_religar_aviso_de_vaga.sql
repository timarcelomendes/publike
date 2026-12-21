-- 21/12/2026: o freio do aviso de vaga nova pelo WhatsApp puxou em 07/12 (a nota do número ficou amarela). A nota
-- voltou ao verde (GREEN) e o Marcelo pediu: "pode religar". O mesmo do botão "Religar o aviso" (Admin › Procuradas
-- sem vaga, admin_religar_avisos_de_vaga_whatsapp): solta o freio e recomeça as contas de agora. Se a nota sair do
-- verde, o freio puxa de novo na rodada seguinte. Pode rodar de novo (só solta o freio que ainda está puxado).

update privado.config_whatsapp c
   set avisos_vaga_freado_em = null, avisos_vaga_freio_motivo = null, avisos_vaga_religado_em = now(),
       atualizado_em = now()
 where c.id and c.avisos_vaga_freado_em is not null;

select privado.migracao_aplicada('20280209140000_religar_aviso_de_vaga');
