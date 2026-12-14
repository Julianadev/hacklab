# Arquitetura e segurança — HackLab independente

## Arquitetura

O HackLab é um aplicativo web estático feito com React, TypeScript, Vite e
Tailwind CSS. Pode ser publicado no Cloudflare Pages (com login Cloudflare
Access) ou na Vercel (sem esse login).

Não existe servidor próprio nesta versão:

- a hospedagem entrega apenas HTML, CSS, JavaScript e arquivos públicos;
- todo o conteúdo de referência já vem dentro do bundle;
- ferramentas, prompts, cálculos e análises rodam no navegador;
- o estado pessoal é validado com Zod e salvo em `localStorage`;
- não há chamadas de API para salvar progresso, casos ou configurações.

## Login e rotas

- `/` — tela pública de entrada; não mostra conteúdo do app.
- `/app` — aplicativo completo, protegido pelo Cloudflare Access na borda.

Configuração em produção:

- Pages: projeto `hacklab`, em `https://hacklab-b5j.pages.dev`.
- Zero Trust: time `hacklab-julianadev.cloudflareaccess.com`.
- Aplicativo Access `HackLab` para `hacklab-b5j.pages.dev/app*` (cobre
  `/app`, `/app/` e subrotas), sessão de `24h`.
- Política **Allow** por e-mail; login por **One-time PIN**.
- `/assets/*` e `/icon.webp` continuam públicos; o Access protege a rota do
  app, não os arquivos estáticos.

Fluxo:

1. O visitante abre `/app` sem sessão e a Cloudflare redireciona para o login
   dela (One-time PIN ou SSO configurado no Zero Trust).
2. Depois da autenticação, o Access grava o cookie `CF_Authorization` e
   devolve a pessoa para `/app`.
3. O app consulta `/cdn-cgi/access/get-identity` para exibir e-mail, provedor
   e país no perfil, e usa `/cdn-cgi/access/logout` para sair.
4. A checagem no React é só de interface. A decisão de acesso é da política
   do Access, aplicada antes de o HTML de `/app` ser entregue.

Limite honesto: o site é estático. O Access protege a rota `/app`, mas os
arquivos versionados em `/assets/*` são públicos. Não coloque segredos no
bundle e trate o login como controle de entrada, não como criptografia dos
dados locais.

## Persistência local

Chaves usadas no navegador:

- `hacklab:state:v1` — estado pessoal do app;
- `hacklab:vault:v1` — salt, hash do PIN, contador de erros e espera.

O PIN é processado com PBKDF2-HMAC-SHA256, salt aleatório e 150 mil
iterações. O PIN em texto puro não é salvo.

Limite honesto: o PIN bloqueia a interface, mas não criptografa o estado
salvo no navegador. A proteção forte de cópia e transferência é o backup
criptografado com senha do Cofre.

## Privacidade

- Alvos são mascarados por padrão na interface.
- Logs, URLs, senhas e hashes colados nas ferramentas locais não são enviados
  para servidor.
- Não há analytics, rastreadores ou fontes externas.
- Links externos só abrem quando a pessoa toca neles.

## Publicação

No Cloudflare Pages:

- build `npm run build`, saída `dist`;
- `public/_redirects` mantém o fallback de SPA para `/app` e rotas internas;
- `public/_headers` envia Content-Security-Policy, `nosniff`, proteção contra
  iframe, `Permissions-Policy`, COOP e cache longo apenas para `/assets/*`
  (arquivos com hash no nome). O `icon.webp` usa
  `Cross-Origin-Resource-Policy: cross-origin` para poder ser exibido na tela
  de login do Access;
- o workflow do GitHub Actions publica a cada push na branch principal.

O `vercel.json` é mantido como alternativa de publicação na Vercel, com os
mesmos cabeçalhos e fallback. O login Cloudflare Access não existe na Vercel;
lá a rota `/app` mostra a tela de configuração pendente até outro provedor de
login ser adotado.

Nenhuma variável de ambiente é necessária para o build do app.

## Sincronização entre aparelhos

O login identifica quem entra no site, mas não sincroniza dados: progresso,
casos e notas continuam no `localStorage` de cada navegador. Para sincronizar
seria necessário um backend/banco autenticado, com controle de acesso por
usuária e criptografia adequada. Isso não faz parte desta versão e não deve
ser improvisado expondo dados pessoais numa API pública.
