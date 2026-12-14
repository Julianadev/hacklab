// Configura o Cloudflare Access para o HackLab via API.
//
// Uso (PowerShell):
//   $env:CLOUDFLARE_API_TOKEN="..."       # token com Access: Apps and Policies (Edit)
//   $env:CLOUDFLARE_ACCOUNT_ID="..."
//   $env:HACKLAB_DOMAIN="hacklab-b5j.pages.dev"
//   $env:HACKLAB_ALLOWED_EMAILS="voce@email.com,outra@email.com"
//   npm run access:setup
//
// O script é idempotente: se já existir um app com o mesmo domínio/caminho,
// ele não cria outro. Requer o Zero Trust já ativado no painel (team domain).
//
// Opcionais:
//   HACKLAB_APP_NAME          nome do app no Access (padrão: HackLab)
//   HACKLAB_APP_PATH          caminho protegido (padrão: app*, cobre /app e subrotas)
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
// O curinga cobre /app, /app/ e subrotas. Use "app" para proteger só /app.
const appPath = (process.env.HACKLAB_APP_PATH || "app*").replace(/^\/+|\/+$/g, "");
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

// 2. Garante um método de login. O One-time PIN já vem pronto na Cloudflare.
let idps = (await api("GET", `/accounts/${accountId}/access/identity_providers?per_page=100`)) ?? [];
if (!idps.some((idp) => idp.type === "onetimepin")) {
  const otp = await api("POST", `/accounts/${accountId}/access/identity_providers`, {
    name: "One-time PIN",
    type: "onetimepin",
    config: {},
  });
  idps = [...idps, otp];
  console.log("✓ Login por One-time PIN criado");
} else {
  console.log("✓ Login por One-time PIN já estava ativo");
}

// 3. Reaproveita o app se já existir.
const existing = await api("GET", `/accounts/${accountId}/access/apps?per_page=100`);
const already = (existing ?? []).find((app) => {
  const domains = [app.domain, ...(app.self_hosted_domains ?? [])]
    .filter(Boolean)
    .map((value) => value.replace(/^https?:\/\//i, ""));
  return domains.includes(securedDomain);
});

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
    allowed_idps: idps.map((idp) => idp.id),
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

// 4. Personalização da tela de login (nome, logo e cores do HackLab).
if (process.env.HACKLAB_BRAND_LOGIN !== "0") {
  try {
    await api("PATCH", `/accounts/${accountId}/access/organizations`, {
      login_design: {
        background_color: "#05060a",
        text_color: "#F5F6FA",
        logo_path: `https://${host}/icon.webp`,
        header_text: "",
        footer_text: "Acesso restrito - HackLab",
      },
    });
    console.log("✓ Tela de login personalizada (HackLab)");
  } catch (error) {
    console.warn(`! Personalização da tela de login não aplicada: ${error.message}`);
  }
}

console.log(`\n✓ Pronto. Abra https://${securedDomain} para testar o login.`);
console.log("  A tela do Access é da Cloudflare e fica em inglês; o app é em português.");
console.log("  / continua sendo a tela pública de entrada.\n");
