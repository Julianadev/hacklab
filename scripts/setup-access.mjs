// Configura o Cloudflare Access para o HackLab via API.
//
// Uso (PowerShell):
//   $env:CLOUDFLARE_API_TOKEN="..."       # token com Access: Apps and Policies (Edit)
//   $env:CLOUDFLARE_ACCOUNT_ID="..."
//   $env:HACKLAB_DOMAIN="hacklab.pages.dev"
//   $env:HACKLAB_ALLOWED_EMAILS="voce@email.com,outra@email.com"
//   npm run access:setup
//
// O script é idempotente: se já existir um app com o mesmo domínio/caminho,
// ele não cria outro. Requer o Zero Trust já ativado no painel (team domain).
//
// Opcionais:
//   HACKLAB_APP_NAME          nome do app no Access (padrão: HackLab)
//   HACKLAB_APP_PATH          caminho protegido (padrão: app)
//   HACKLAB_SESSION_DURATION  duração da sessão (padrão: 24h)
//   HACKLAB_BRAND_LOGIN=0     desliga a personalização da tela de login
//   CLOUDFLARE_ACCOUNT_ID     também pode vir de um .env (não versionado)

import { readFileSync } from "node:fs";

const API = "https://api.cloudflare.com/client/v4";

function loadDotEnv() {
  try {
    const raw = readFileSync(new URL("../.env", import.meta.url), "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
      if (!match) continue;
      const [, key, value] = match;
      if (!process.env[key]) {
        process.env[key] = value.replace(/^["']|["']$/g, "");
      }
    }
  } catch {
    /* .env é opcional */
  }
}

loadDotEnv();

const token = process.env.CLOUDFLARE_API_TOKEN;
const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
const appName = process.env.HACKLAB_APP_NAME || "HackLab";
const appPath = (process.env.HACKLAB_APP_PATH || "app").replace(/^\/+|\/+$/g, "");
const sessionDuration = process.env.HACKLAB_SESSION_DURATION || "24h";
const rawDomain = process.env.HACKLAB_DOMAIN || "";
const emails = (process.env.HACKLAB_ALLOWED_EMAILS || "")
  .split(",")
  .map((value) => value.trim().toLowerCase())
  .filter(Boolean);

function fail(message) {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
}

if (!token) fail("Defina CLOUDFLARE_API_TOKEN (Access: Apps and Policies — Edit).");
if (!accountId) fail("Defina CLOUDFLARE_ACCOUNT_ID (painel da Cloudflare → Account ID).");
if (!rawDomain) fail('Defina HACKLAB_DOMAIN, por exemplo "hacklab.pages.dev".');
if (emails.length === 0) fail("Defina HACKLAB_ALLOWED_EMAILS com pelo menos um e-mail autorizado.");

const host = rawDomain
  .replace(/^https?:\/\//i, "")
  .replace(/\/.*$/, "")
  .trim();
if (host.includes(" ")) fail(`Domínio inválido: ${rawDomain}`);

const securedDomain = appPath ? `${host}/${appPath}` : host;

async function api(method, path, body) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  let payload;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok || !payload?.success) {
    const details = payload?.errors?.map((error) => `${error.code}: ${error.message}`).join("; ");
    throw new Error(details || `HTTP ${response.status}`);
  }
  return payload.result;
}

console.log(`\nHackLab · Cloudflare Access`);
console.log(`Conta: ${accountId}`);
console.log(`Área protegida: https://${securedDomain}`);
console.log(`E-mails autorizados: ${emails.join(", ")}\n`);

// 1. Zero Trust precisa estar ativado (team domain escolhido no painel).
try {
  const org = await api("GET", `/accounts/${accountId}/access/organizations`);
  console.log(`✓ Zero Trust ativo (time: ${org?.auth_domain ?? "sem auth_domain"})`);
} catch (error) {
  fail(
    `Não consegui ler a organização do Zero Trust: ${error.message}\n` +
      "Ative o Zero Trust no painel (one.dash.cloudflare.com), escolha um team domain e rode de novo.",
  );
}

// 2. Reaproveita o app se já existir.
const existing = await api("GET", `/accounts/${accountId}/access/apps?per_page=100`);
const already = (existing ?? []).find(
  (app) => app.domain === securedDomain || app.domain === `https://${securedDomain}`,
);

let app = already;
if (already) {
  console.log(`✓ App já existia: ${already.name} (${already.id})`);
} else {
  app = await api("POST", `/accounts/${accountId}/access/apps`, {
    name: appName,
    domain: securedDomain,
    type: "self_hosted",
    session_duration: sessionDuration,
    app_launcher_visible: false,
    auto_redirect_to_identity: false,
    http_only_cookie_attribute: true,
    policies: [
      {
        name: "Permitir e-mails autorizados",
        decision: "allow",
        precedence: 1,
        include: emails.map((email) => ({ email: { email } })),
      },
    ],
  });
  console.log(`✓ App criado: ${app.name} (${app.id})`);
}

// 3. Personalização da tela de login (nome, logo e cores do HackLab).
if (process.env.HACKLAB_BRAND_LOGIN !== "0") {
  try {
    await api("PATCH", `/accounts/${accountId}/access/organizations`, {
      login_design: {
        background_color: "#000000",
        text_color: "#ffffff",
        logo_path: `https://${host}/icon.webp`,
        header_text: "HackLab",
        footer_text: "Acesso restrito · uso educacional em ambiente autorizado",
      },
    });
    console.log("✓ Tela de login personalizada (HackLab)");
  } catch (error) {
    console.warn(`! Personalização da tela de login não aplicada: ${error.message}`);
  }
}

console.log(`\n✓ Pronto. Abra https://${securedDomain} para testar o login.`);
console.log("  Se o One-time PIN não aparecer, ative em Zero Trust → Settings → Authentication → Login methods.");
console.log("  Publicações novas em /app exigem a mesma sessão; / continua sendo a tela de entrada.\n");
