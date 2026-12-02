// O desafio do domínio da OpenAI (02/12/2026): para o app do Publike entrar no diretório do ChatGPT, a OpenAI confere
// que o servidor https://publike.org/api/mcp é nosso lendo esta página. Ela responde só o código, em texto puro, como a
// OpenAI pede. O código vem da tela do plugin (platform.openai.com › Plugins › Publike › MCPs › Connect, projeto
// Publike); se a OpenAI pedir outro, troque aqui. O pacote do app fica em chatgpt/ (veja AGENTS.md).

const CODIGO_DA_OPENAI = "Jk3DyvDaH8_DpD5EyGSK5WEsu3cArepuM9nK2euUXJs";

export function GET() {
  return new Response(CODIGO_DA_OPENAI, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=300" },
  });
}
