// Camada local do HackLab independente.
//
// Esta versão não usa backend, banco externo nem integração com plataforma
// alguma. O estado pessoal fica no localStorage do navegador usado para abrir
// o site. Isso significa que cada aparelho/navegador tem seus próprios dados;
// use o backup criptografado do Cofre para transferir ou guardar uma cópia.

import {
  defaultState,
  patchSchema,
  stateSchema,
  type StatePatch,
  type UserState,
} from "./state";

const STATE_KEY = "hacklab:state:v1";
const VAULT_KEY = "hacklab:vault:v1";

interface VaultRecord {
  salt: string;
  hash: string;
  fails: number;
  lockedUntil: number;
}

function readJson<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  window.localStorage.setItem(key, JSON.stringify(value));
}

function loadVault(): VaultRecord | null {
  const value = readJson<Partial<VaultRecord>>(VAULT_KEY);
  if (!value || typeof value.salt !== "string" || typeof value.hash !== "string") {
    return null;
  }
  return {
    salt: value.salt,
    hash: value.hash,
    fails: typeof value.fails === "number" ? value.fails : 0,
    lockedUntil: typeof value.lockedUntil === "number" ? value.lockedUntil : 0,
  };
}

function storeVault(value: VaultRecord | null): void {
  if (value) writeJson(VAULT_KEY, value);
  else window.localStorage.removeItem(VAULT_KEY);
}

function loadState(): UserState {
  const raw = readJson<unknown>(STATE_KEY);
  let state: UserState;
  try {
    state = raw ? stateSchema.parse(raw) : defaultState();
  } catch {
    state = defaultState();
  }
  state.vault = { ...state.vault, enabled: !!loadVault() };
  return state;
}

function storeState(state: UserState): UserState {
  const parsed = stateSchema.parse({
    ...state,
    vault: { ...state.vault, enabled: !!loadVault() },
  });
  writeJson(STATE_KEY, parsed);
  return parsed;
}

const bytesToBase64 = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes));

const base64ToBytes = (text: string): Uint8Array =>
  Uint8Array.from(atob(text), (char) => char.charCodeAt(0));

async function hashPin(pin: string, salt: Uint8Array): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pin),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: salt.buffer as ArrayBuffer,
      iterations: 150_000,
    },
    key,
    256,
  );
  return bytesToBase64(new Uint8Array(bits));
}

function waitFor(fails: number): number {
  return fails < 3 ? 0 : Math.min(600, 5 * 2 ** (fails - 3));
}

async function checkPin(
  pin: string,
): Promise<{ ok: boolean; waitSeconds: number; enabled: boolean }> {
  const vault = loadVault();
  if (!vault) return { ok: true, waitSeconds: 0, enabled: false };

  const now = Date.now();
  if (vault.lockedUntil > now) {
    return {
      ok: false,
      waitSeconds: Math.ceil((vault.lockedUntil - now) / 1000),
      enabled: true,
    };
  }

  const candidate = await hashPin(pin, base64ToBytes(vault.salt));
  let diff = candidate.length ^ vault.hash.length;
  for (let i = 0; i < Math.max(candidate.length, vault.hash.length); i += 1) {
    diff |= (candidate.charCodeAt(i) || 0) ^ (vault.hash.charCodeAt(i) || 0);
  }

  if (diff === 0) {
    if (vault.fails > 0) storeVault({ ...vault, fails: 0, lockedUntil: 0 });
    return { ok: true, waitSeconds: 0, enabled: true };
  }

  const fails = vault.fails + 1;
  const waitSeconds = waitFor(fails);
  storeVault({
    ...vault,
    fails,
    lockedUntil: waitSeconds ? now + waitSeconds * 1000 : 0,
  });
  return { ok: false, waitSeconds, enabled: true };
}

export const api = {
  async getState(_args: Record<string, never> = {}) {
    return { state: loadState() };
  },

  async saveState(args: { patch: StatePatch }) {
    const current = loadState();
    const patch: StatePatch = { ...patchSchema.parse(args.patch) };
    const privacy = patch.privacy ?? current.privacy;

    if (!privacy.saveProfiles) {
      if (patch.targetProfiles?.length) delete patch.targetProfiles;
      if (patch.labTargets?.length) delete patch.labTargets;
      if (patch.activeProfileId) delete patch.activeProfileId;
      delete patch.workVars;
    }
    if (!privacy.saveHistory && patch.promptHistory?.length) {
      delete patch.promptHistory;
    }

    return { state: storeState(stateSchema.parse({ ...current, ...patch })) };
  },

  async clearData(args: { kind: "profiles" | "history" | "all" }) {
    const current = loadState();
    const next =
      args.kind === "all"
        ? stateSchema.parse({
            theme: current.theme,
            welcomed: current.welcomed,
            privacy: current.privacy,
            vault: current.vault,
            persona: current.persona,
          })
        : args.kind === "profiles"
          ? stateSchema.parse({
              ...current,
              targetProfiles: [],
              labTargets: [],
              activeProfileId: null,
              workVars: undefined,
            })
          : stateSchema.parse({ ...current, promptHistory: [] });
    return { state: storeState(next) };
  },

  async resetProgress(_args: Record<string, never> = {}) {
    const current = loadState();
    const next = stateSchema.parse({
      theme: current.theme,
      welcomed: current.welcomed,
      privacy: current.privacy,
      persona: current.persona,
      labTargets: current.labTargets,
      workVars: current.workVars,
      targetProfiles: current.targetProfiles,
      activeProfileId: current.activeProfileId,
      promptHistory: current.promptHistory,
      vault: current.vault,
      cases: current.cases,
      ctfs: current.ctfs,
      dossiers: current.dossiers,
    });
    return { state: storeState(next) };
  },

  async setPin(args: { pin: string; currentPin?: string }) {
    const current = loadState();
    if (!/^\d{4,8}$/.test(args.pin)) {
      return { state: current, error: "PIN de 4 a 8 números." };
    }
    if (loadVault()) {
      const check = await checkPin(args.currentPin ?? "");
      if (!check.ok) {
        return {
          state: current,
          error: check.waitSeconds
            ? `PIN atual incorreto. Aguarde ${check.waitSeconds}s e tente de novo.`
            : "PIN atual incorreto.",
        };
      }
    }
    const salt = crypto.getRandomValues(new Uint8Array(16));
    storeVault({
      salt: bytesToBase64(salt),
      hash: await hashPin(args.pin, salt),
      fails: 0,
      lockedUntil: 0,
    });
    return {
      state: storeState(
        stateSchema.parse({
          ...current,
          vault: { ...current.vault, enabled: true },
        }),
      ),
      error: null,
    };
  },

  async verifyPin(args: { pin: string }) {
    return checkPin(args.pin);
  },

  async removePin(args: { currentPin: string }) {
    const current = loadState();
    const check = await checkPin(args.currentPin);
    if (!check.ok) {
      return {
        state: current,
        error: check.waitSeconds
          ? `PIN incorreto. Aguarde ${check.waitSeconds}s e tente de novo.`
          : "PIN incorreto.",
      };
    }
    storeVault(null);
    return {
      state: storeState(
        stateSchema.parse({
          ...current,
          vault: { ...current.vault, enabled: false },
        }),
      ),
      error: null,
    };
  },

  async setAutoLock(args: {
    autoLock: "imediato" | "1m" | "5m" | "nunca";
  }) {
    const current = loadState();
    return {
      state: storeState(
        stateSchema.parse({
          ...current,
          vault: { ...current.vault, autoLock: args.autoLock },
        }),
      ),
    };
  },

  async resetVault(args: { confirm: true }) {
    void args;
    const current = loadState();
    storeVault(null);
    const next = stateSchema.parse({
      ...current,
      vault: { ...current.vault, enabled: false },
      cases: [],
      dossiers: [],
      targetProfiles: [],
      labTargets: [],
      activeProfileId: null,
      promptHistory: [],
      notes: {},
      workVars: undefined,
    });
    return { state: storeState(next) };
  },
};

export type Api = typeof api;
export type ApiResponse<
  T extends Record<string, (...args: never[]) => Promise<unknown>>,
  K extends keyof T,
> = Awaited<ReturnType<T[K]>>;
export type ApiRequest<
  T extends Record<string, (...args: never[]) => Promise<unknown>>,
  K extends keyof T,
> = Parameters<T[K]>[0];
