# HackLab — Cloudflare Pages com login Cloudflare Access

Central de trabalho e estudo de segurança da informação em português:
Red Team, Blue Team/SOC, OSINT, Defesa contra IA/ARTEX, ferramentas locais,
casos e dossiês, Aprender & Carreira e Cofre & Privacidade.

Esta é a versão **independente** do HackLab. Ela não usa integração com a
plataforma onde o app foi criado e não precisa de banco de dados nem de
backend próprio. O único serviço externo é o **Cloudflare Access**, que faz o
login real na borda.

O app tem duas rotas:

- `/` — tela pública de entrada (marca, explicação e botão de login);
- `/app` — área do HackLab, protegida pelo Cloudflare Access.

## No ar

- Site público: <https://hacklab-b5j.pages.dev/>
- Área protegida: <https://hacklab-b5j.pages.dev/app>
- Projeto Pages: `hacklab` (subdomínio `hacklab-b5j.pages.dev`)
- Time do Zero Trust: `hacklab-julianadev.cloudflareaccess.com`
- Repositório: <https://github.com/Julianadev/hacklab>

Quem tenta abrir `/app` sem sessão é redirecionado pelo Cloudflare para o
login (One-time PIN ou provedor de identidade configurado). Depois de
autenticar, o app mostra o e-mail da conta no perfil e oferece **Sair**.

## Publicar no Cloudflare Pages

### 1. Primeira publicação pela CLI

Na pasta do projeto:

```bash
npm install
npx wrangler login
npm run deploy
```

O script `deploy` roda o build e publica a pasta `dist` no projeto
`hacklab` do Cloudflare Pages. O terminal mostra a URL final,
`https://hacklab-b5j.pages.dev`. Para usar outro nome de projeto, altere o
`--project-name` em `package.json` ou publique manualmente:

```bash
npx wrangler pages deploy dist --project-name meu-projeto
```

### 2. Publicações automáticas pelo GitHub

O workflow `.github/workflows/deploy-cloudflare-pages.yml` publica a cada
push na branch `main` (ou `master`).

No GitHub, em **Settings → Secrets and variables → Actions**:

| Nome | Tipo | Valor |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | secret | token com permissão **Cloudflare Pages: Edit** |
| `CLOUDFLARE_ACCOUNT_ID` | secret | ID da conta Cloudflare |
| `CLOUDFLARE_PAGES_PROJECT` | variable (opcional) | nome do projeto Pages (padrão `hacklab`) |

Crie o token em **My Profile → API Tokens → Create Token**, usando o modelo
**Edit Cloudflare Workers**/Pages e restringindo à sua conta.

## Ativar o login com Cloudflare Access

O plano gratuito do Cloudflare Zero Trust cobre até 50 usuários e inclui
One-time PIN por e-mail. A configuração atual:

| Item | Valor |
| --- | --- |
| Organização | `HackLab` |
| Time | `hacklab-julianadev.cloudflareaccess.com` |
| Aplicativo | `HackLab` (`self_hosted`) |
| Destino | `hacklab-b5j.pages.dev/app*` |
| Sessão | `24h` |
| Política | **Allow** → e-mail `juramos266@gmail.com` |
| Login | **One-time PIN** (código enviado por e-mail) |

O caminho `app*` protege `/app`, `/app/` e qualquer subrota; `/` continua
público para a tela de entrada. Para liberar outra pessoa, adicione o e-mail
na política **HackLab acesso** em **Zero Trust → Access → Policies**.

Se você usar um domínio próprio, crie outro aplicativo Access para o novo
domínio — o endereço `*.pages.dev` continua existindo e também precisa de
proteção.

Para reconfigurar do zero pelo painel: **Zero Trust → Access → Applications →
Add an application → Self-hosted**, use os valores da tabela acima e escolha
**One-time PIN** como método de login.

### Configurar pela API (opcional)

Se preferir automatizar a criação do app e da política:

```powershell
$env:CLOUDFLARE_API_TOKEN="token com Access: Apps and Policies — Edit"
$env:CLOUDFLARE_ACCOUNT_ID="id-da-conta"
$env:HACKLAB_DOMAIN="hacklab-b5j.pages.dev"
$env:HACKLAB_ALLOWED_EMAILS="voce@email.com,outra@email.com"
npm run access:setup
```

O script `scripts/setup-access.mjs` é idempotente: verifica o Zero Trust,
reaproveita o app se já existir, cria a política **Allow** com os e-mails
informados e tenta aplicar a identidade visual do HackLab na tela de login.
Se a API recusar `pages.dev`, conecte um domínio próprio ao Pages e rode de
novo com `HACKLAB_DOMAIN` apontando para ele.

### Personalizar a tela de login da Cloudflare

Em **Zero Trust → Reusable components → Custom pages → Access login page →
Manage**, dá para ajustar nome da organização, logo, textos de cabeçalho e
rodapé e cor de fundo. O script acima já tenta aplicar logo, nome e cores do
HackLab. Páginas de login totalmente em HTML/Liquid exigem plano pago do
Zero Trust; a tela personalizada básica é suficiente para o HackLab.

A configuração atual usa logo `https://hacklab-b5j.pages.dev/icon.webp`,
fundo `#05060a`, texto `#F5F6FA` e rodapé “Acesso restrito - HackLab”. Os
textos fixos da página da Cloudflare (“Log in to HackLab”, “Email”, “Send
login code”) são em inglês e só mudam com uma página de login personalizada
(plano pago). O app em si continua todo em português.

## Rodar no computador

Pré-requisito: Node.js 20 ou mais novo.

```bash
npm install
npm run dev
```

Abra o endereço mostrado pelo Vite. Para testar a área logada sem Cloudflare:

1. O app abre na tela de login;
2. clique em **Entrar na prévia local (só dev)**;
3. abra a área do app.

Essa prévia existe apenas no servidor de desenvolvimento (`import.meta.env.DEV`)
e nunca é gerada no build de produção.

Para testar o build final (a área `/app` vai exigir Access de verdade):

```bash
npm run build
npm run preview
```

## Onde ficam os dados

Os dados pessoais ficam **somente no navegador do aparelho** que abriu o site,
usando `localStorage`:

- progresso, favoritos, notas e checklist;
- casos, dossiês, perfis/alvos e histórico;
- configurações de privacidade, prontidão e war room;
- hash do PIN do cofre (nunca o PIN em texto puro).

Consequências importantes:

- O login identifica quem entra no app, mas **não sincroniza dados** entre
  aparelhos. Cada navegador tem seu próprio estado.
- Limpar os dados do site no navegador apaga as informações salvas.
- Use o **backup criptografado** do módulo Cofre & Privacidade para guardar
  uma cópia ou transferir os dados para outro aparelho.
- O PIN é uma trava local da interface. Ele não criptografa o
  `localStorage` e não substitui a senha/biometria do aparelho.
- Quem tiver acesso ao navegador desbloqueado pode tentar inspecionar os
  dados locais. Para casos sensíveis, use backup criptografado e proteja o
  aparelho.

## Segurança da publicação

- Cloudflare Access aplica a política de login **na borda** antes de entregar
  `/app`. A checagem feita no React é apenas de interface (saudação, perfil,
  botão sair); a barreira real é o Access.
- `public/_headers` envia CSP restritiva, `nosniff`, proteção contra iframe,
  `Permissions-Policy`, COOP e cache longo apenas para `/assets/*`. O
  `icon.webp` libera `Cross-Origin-Resource-Policy: cross-origin` porque é
  carregado como logo na tela de login do Access.
- `public/_redirects` mantém apenas o fallback de SPA (`/* → /index.html`).
  Uma regra explícita para `/app` fazia o Pages responder `308` para `/`.
- O app é estático: os arquivos em `/assets/*` são públicos e não devem
  conter segredos. Os dados pessoais nunca entram no bundle — ficam no
  `localStorage`.
- Proteja também os domínios de preview do Pages (cada deploy de preview tem
  uma URL própria). Se não precisar deles, desative os previews no painel.

## Alternativa: Vercel

O `vercel.json` continua no repositório e publica o mesmo app na Vercel
(build `npm run build`, saída `dist`, cabeçalhos e fallback de SPA). O login
por Cloudflare Access, porém, é específico da Cloudflare; na Vercel a rota
`/app` mostra a tela de “configuração pendente” até você usar outro provedor
de login.

## Estrutura

```text
index.html                 página base do Vite
public/
  icon.webp                ícone do app
  manifest.webmanifest     instalação como app (start em /app)
  _headers                 CSP e cabeçalhos de segurança (Pages)
  _redirects               fallback de SPA para /app
scripts/
  setup-access.mjs         cria app/política do Cloudflare Access via API
src/
  main.tsx                 escolhe tela pública (/) ou área protegida (/app)
  access.ts                identidade, login/logout e prévia local
  Session.tsx              contexto da sessão Cloudflare Access
  Login.tsx                tela de login, splash e barreira de interface
  App.tsx                  navegação, módulos, perfil/conta e telas principais
  Modules.tsx              Defesa contra IA/ARTEX e módulos por perfil
  Extras.tsx               cofre, backup, casos, mapas, labs e carreira
  Toolbox.tsx              caixa de ferramentas local
  PromptStudio.tsx         Estúdio de Prompts e playbooks
  content.ts               conteúdo curado em pt-BR
  prompts.ts               banco de prompts
  tools-extra.ts           catálogo de ferramentas
  privacy.tsx              mascaramento de alvos
  state.ts                 schema e validação do estado pessoal
  api.ts                   persistência local e PIN (sem servidor)
  theme.css                visual Liquid Glass
.github/workflows/         deploy automático no Cloudflare Pages
docs/                      arquitetura e segurança
vercel.json                publicação alternativa na Vercel
```

## Uso responsável

Conteúdo educacional e de trabalho para ambiente próprio ou autorizado:
laboratório, CTF, bug bounty dentro do escopo, defesa e investigação em
fontes públicas com ética e LGPD. Não use contra sistemas ou pessoas sem
autorização.
