// Integração com o Cloudflare Access (Zero Trust).
//
// O login de verdade acontece na borda da Cloudflare: quem não tem sessão é
// barrado antes de a página protegida (/app) carregar. Este módulo só lê a
// identidade já autenticada e monta os links de entrada/saída.
//
// A checagem no navegador serve para a interface (mostrar e-mail, oferecer
// "Sair", bloquear a renderização sem identidade). Ela NÃO substitui a
// aplicação de Access configurada no painel — essa é a barreira real.

export const PREVIEW_KEY = "hacklab-preview-session";
export const PREVIEW_IDENTITY: AccessIdentity = {
  email: "previa@hacklab.local",
  user_uuid: "preview",
  idp: { name: "Prévia local", type: "preview" },
  geo: { country: "BR" },
  iat: 0,
};

export interface AccessIdentity {
  email: string;
  user_uuid?: string;
  /** Dados do provedor de identidade (Google, GitHub, One-time PIN...). */
  idp?: { id?: string; name?: string; type?: string; [key: string]: unknown };
  /** Localização aproximada do login. */
  geo?: { country?: string; [key: string]: unknown };
  iat?: number;
  ip?: string;
  common_name?: string;
  service_token_id?: string;
  service_token_status?: boolean;
  is_warp?: boolean;
  is_gateway?: boolean;
  account_id?: string;
  [key: string]: unknown;
}

export type AccessResult =
  | { status: "authenticated"; identity: AccessIdentity }
  | { status: "unauthenticated" }
  | { status: "unavailable"; detail: string };

const IDENTITY_URL = "/cdn-cgi/access/get-identity";

/** Lê a identidade Access da sessão atual, se existir. */
export async function fetchAccessIdentity(signal?: AbortSignal): Promise<AccessResult> {
  if (import.meta.env.DEV && previewActive()) {
    return { status: "authenticated", identity: PREVIEW_IDENTITY };
  }
  // No servidor de desenvolvimento não existe Cloudflare Access na borda.
  if (import.meta.env.DEV) return { status: "unauthenticated" };

  try {
    const response = await fetch(IDENTITY_URL, {
      credentials: "same-origin",
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal,
    });

    // Sessão expirada: o Access manda de volta para a tela de login.
    if (response.redirected && response.url.includes("/cdn-cgi/access/")) {
      return { status: "unauthenticated" };
    }
    if (response.status === 401 || response.status === 403) {
      return { status: "unauthenticated" };
    }
    if (!response.ok) {
      return { status: "unavailable", detail: `HTTP ${response.status}` };
    }

    // Sem Access configurado, o Pages devolve o index.html (HTML) nesse caminho.
    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) {
      return { status: "unavailable", detail: "Access não configurado neste domínio" };
    }

    const data = (await response.json()) as Partial<AccessIdentity>;
    if (typeof data.email !== "string" || !data.email.includes("@")) {
      return { status: "unavailable", detail: "identidade sem e-mail" };
    }
    return { status: "authenticated", identity: data as AccessIdentity };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    return {
      status: "unavailable",
      detail: error instanceof Error ? error.message : "falha de rede",
    };
  }
}

/** Prévia local: só existe no servidor de desenvolvimento (`npm run dev`). */
export function previewActive(): boolean {
  if (!import.meta.env.DEV) return false;
  try {
    return sessionStorage.getItem(PREVIEW_KEY) === "1";
  } catch {
    return false;
  }
}

export function startPreview(): void {
  if (!import.meta.env.DEV) return;
  try {
    sessionStorage.setItem(PREVIEW_KEY, "1");
  } catch {
    /* modo privado do navegador: a prévia não persiste */
  }
}

export function endPreview(): void {
  try {
    sessionStorage.removeItem(PREVIEW_KEY);
  } catch {
    /* nada a limpar */
  }
}

/** Nome curto para saudação e avatar. */
export function displayName(identity: AccessIdentity | null | undefined): string {
  if (!identity) return "";
  const explicit = identity.name ?? identity.common_name;
  if (typeof explicit === "string" && explicit.trim()) return explicit.trim();

  const local = identity.email.split("@")[0] ?? "";
  const first = local.split(/[._+-]/)[0]?.replace(/\d+$/g, "").trim();
  if (!first || first.length < 2) return "";
  return first.charAt(0).toUpperCase() + first.slice(1);
}

export function initials(identity: AccessIdentity | null | undefined): string {
  const name = displayName(identity);
  const source = name || identity?.email || "?";
  const parts = source.split(/[\s._+-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "?") + (parts[1]?.[0] ?? "")).toUpperCase();
}

/** Encerra a sessão Access e volta para a tela pública de entrada. */
export async function signOutOfAccess(): Promise<void> {
  endPreview();
  try {
    await fetch("/cdn-cgi/access/logout", {
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    /* mesmo sem rede, a navegação abaixo limpa o estado local */
  }
  window.location.assign("/");
}
