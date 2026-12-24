import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // o `next/link` pré-carrega tudo o que aparece na tela, e a Vercel cobra cada pedido (src/components/link.tsx)
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/components/link.tsx"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "next/link",
              importNames: ["default"],
              message: 'Use o link do site: import Link from "@/components/link".',
            },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // worker do mapa copiado de node_modules
    "public/vendor/**",
    // Edge Functions do Supabase (Deno), fora do Next
    "supabase/functions/**",
  ]),
]);

export default eslintConfig;
