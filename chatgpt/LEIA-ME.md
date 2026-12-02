# O app do Publike no ChatGPT

O pacote que vai para o diretório de plugins do ChatGPT (platform.openai.com › Plugins, projeto **Publike**, organização
Mendes Organization). O servidor é o `/api/mcp` do site (`src/lib/servidor/mcp.ts`), público e só de leitura.

- `plugin.json`: o nome, as descrições, a categoria, os links, as sugestões de pergunta, os casos de teste da revisão e os
  países (só o Brasil). Sem preço nem "grátis" nos textos: a OpenAI recusa. Categorias aceitas: Productivity, Creativity,
  Developer Tools, Business & Operations, Data & Analytics, Communication, Education & Research, Security, Finance,
  Healthcare, Travel, Entertainment, Other. Nenhuma é "vagas": a checagem da OpenAI não aceitou Productivity (02/12)
  e ficou Business & Operations, onde as lojas de app põem os apps de vagas (Indeed, LinkedIn). Se recusar de novo,
  use Other.
- `mcp.json`: o servidor `https://publike.org/api/mcp`, sem autenticação.
- `assets/`: o logo (1024 px) e o ícone pequeno (256 px), o pino vermelho com o ✓.

Para mandar uma versão nova: suba a `version`, monte o ZIP e envie em Plugins › Publike › Upload new version:

```bash
cd chatgpt && zip -r -X ../publike-chatgpt-$(node -p "require('./plugin.json').version").zip plugin.json mcp.json assets
```

A 1.0.3 foi para a revisão em 02/12/2026. O vídeo da demonstração (os 5 casos positivos e os 3 negativos, rodados no
ChatGPT do Marcelo, com legenda em inglês) está no YouTube como não listado e vai no `review.demo_recording_url`: se
os casos de teste mudarem, grave outro. Depois de aprovado, falta publicar na tela do plugin.

O domínio é conferido pela página `/.well-known/openai-apps-challenge` (`src/app/.well-known/openai-apps-challenge`), que
responde o código da tela do plugin (MCPs › Connect). Mudar só esta pasta não publica o site (`precisa-publicar.sh`).
