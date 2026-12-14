import { CANAL_DE_VAGAS_NO_WHATSAPP, REDES_DO_PUBLIKE } from "@/lib/config";

// As páginas do Publike no Instagram e no Facebook e o canal de vagas no WhatsApp, quando existe (o rodapé). Os
// desenhos são as marcas das redes, simples, na cor do texto (o lucide não tem mais as marcas).

function IconeInstagram({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden className={className}>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function IconeFacebook({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.6-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H8v3h2.5V21h3Z" />
    </svg>
  );
}

function IconeWhatsapp({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden className={className}>
      <path d="M3.5 20.5l1.3-4.1A8.5 8.5 0 1 1 8 19.4l-4.5 1.1Z" strokeLinejoin="round" />
      <path
        d="M9 8.6c.2-.5.5-.6.8-.6h.5c.2 0 .4.1.5.4l.6 1.4c.1.2 0 .5-.1.7l-.5.6c.6 1.1 1.5 2 2.6 2.6l.6-.5c.2-.2.5-.2.7-.1l1.4.6c.3.1.4.3.4.5v.5c0 .3-.1.6-.6.8-.7.3-1.6.3-2.6-.1a8 8 0 0 1-4.6-4.6c-.4-1-.4-1.9-.1-2.6Z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
}

const REDES = [
  { nome: "Instagram", href: REDES_DO_PUBLIKE.instagram, Icone: IconeInstagram, rotulo: "O Publike no Instagram" },
  { nome: "Facebook", href: REDES_DO_PUBLIKE.facebook, Icone: IconeFacebook, rotulo: "O Publike no Facebook" },
  ...(CANAL_DE_VAGAS_NO_WHATSAPP
    ? [
        {
          nome: "WhatsApp",
          href: CANAL_DE_VAGAS_NO_WHATSAPP,
          Icone: IconeWhatsapp,
          rotulo: "O canal de vagas do Publike no WhatsApp",
        },
      ]
    : []),
];

/** "Siga o Publike" com os dois ícones (o rodapé grande); `curto`: só os ícones (o rodapé de uma linha). */
export function RedesDoPublike({ curto = false }: { curto?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      {!curto && <span className="text-body-sm text-ink">Siga o Publike</span>}
      <ul className="flex items-center gap-1">
        {REDES.map(({ nome, href, Icone, rotulo }) => (
          <li key={nome}>
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer me"
              aria-label={`${rotulo} (abre em outra aba)`}
              title={rotulo}
              className="flex size-10 items-center justify-center rounded-pill text-ink-muted hover:bg-surface-300 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              <Icone className="size-5" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
