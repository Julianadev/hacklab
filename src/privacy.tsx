// Modo Privacidade do HackLab: IP/domínio/URL/username/e-mail de alvo
// nunca ficam à mostra na tela (nem em print). A prévia é mascarada;
// ao tocar em Copiar vai o valor real, e "Copiar mascarado" leva a
// versão segura para compartilhar. Olho revela só por poucos segundos.

import {
createContext, useCallback, useContext, useEffect, useRef, useState,
type ReactNode,
} from "react";

export interface PrivacySettings {
  maskTargets: boolean;
  saveHistory: boolean;
  saveProfiles: boolean;
}

export const DEFAULT_PRIVACY: PrivacySettings = {
  maskTargets: true, saveHistory: true, saveProfiles: true,
};

const DOTS = "•••";

function maskDomain(domain: string): string {
  const labels = domain.split(".").filter(Boolean);
  if (labels.length === 0) return DOTS;
  return labels.map((label, i) => {
    const isTld = i === labels.length - 1 && labels.length >= 2;
    if (isTld) return label;
    if (label.length > 4) return `${label.slice(0, 2)}${DOTS}${label.slice(-2)}`;
    return `${label.slice(0, 1)}${DOTS}`;
  }).join(".");
}

/** Mascara um valor de alvo: IP, domínio, URL, e-mail ou username. */
export function maskValue(raw: string): string {
  const v = raw.trim();
  if (!v) return v;
  const ipv4 = v.match(/^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}(?:\/\d{1,2})?(?::\d+)?$/);
  if (ipv4) return `${ipv4[1]}.${ipv4[2]}.••.••`;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
    const [local = "", domain = ""] = v.split("@");
    return `${local.slice(0, 2)}${DOTS}@${maskDomain(domain)}`;
  }
  if (/^https?:\/\//i.test(v)) {
    try {
      const url = new URL(v);
      const host = /^\d+\.\d+\.\d+\.\d+$/.test(url.hostname)
        ? maskValue(url.hostname) : maskDomain(url.hostname);
      const path = url.pathname && url.pathname !== "/" ? "/•••" : "";
      return `${url.protocol}//${host}${path}`;
    } catch { /* cai no mascaramento genérico abaixo */ }
  }
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(v)) return maskDomain(v);
  if (v.includes(":")) return `${v.split(":")[0]}:${DOTS}`; // IPv6 e afins
  return `${v.slice(0, 2)}${DOTS}`;
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Mascara ocorrências dos valores conhecidos da usuária num texto.
 * Com generic=true, mascara também qualquer IPv4/e-mail que apareça
 * (histórico, dossiê, notas, logs — textos que ela mesma gerou/colou).
 */
export function maskSensitiveText(
  text: string, known: string[], generic = false,
): string {
  let out = text;
  const values = [...new Set(known.map((v) => v.trim()).filter((v) => v.length >= 3))]
    .sort((a, b) => b.length - a.length);
  for (const value of values) {
    out = out.replace(new RegExp(escapeRegExp(value), "gi"), maskValue(value));
  }
  if (generic) {
    out = out.replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, (m) => maskValue(m));
    out = out.replace(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}(?:\/\d{1,2})?\b/g,
      (m) => maskValue(m));
  }
  return out;
}

interface VarsLike { alvo: string; dominio: string; usuario: string; porta?: string }
interface ProfileLike { value: string; domain?: string; user?: string }
interface TargetLike { alvo: string; dominio: string; usuario: string }

/** Todos os valores que não podem aparecer na tela, incluindo derivados. */
export function collectSensitiveValues(
  vars?: VarsLike, profiles: ProfileLike[] = [], targets: TargetLike[] = [],
): string[] {
  const out: string[] = [];
  const add = (v?: string) => { if (v && v.trim().length >= 3) out.push(v.trim()); };
  const addVars = (alvo: string, dominio: string, usuario: string, porta?: string) => {
    add(alvo); add(dominio); add(usuario);
    if (alvo) {
      add(`http://${alvo}`); add(`https://${alvo}`);
      if (porta) add(`${alvo}:${porta}`);
      if (/^\d+\.\d+\.\d+\.\d+$/.test(alvo)) add(alvo.replace(/\.\d+$/, ".0/24"));
    }
    if (dominio) { add(`voce@${dominio}`); add(`www.${dominio}`); }
    if (usuario && dominio) add(`${usuario}@${dominio}`);
  };
  if (vars) addVars(vars.alvo, vars.dominio, vars.usuario, vars.porta);
  for (const p of profiles) { add(p.value); add(p.domain); add(p.user); }
  for (const t of targets) addVars(t.alvo, t.dominio, t.usuario);
  return [...new Set(out)].sort((a, b) => b.length - a.length);
}

interface PrivacyCtxValue {
  settings: PrivacySettings;
  known: string[];
  maskOn: boolean;
  mask: (text: string, generic?: boolean) => string;
}

const PrivacyContext = createContext<PrivacyCtxValue>({
  settings: DEFAULT_PRIVACY, known: [], maskOn: true,
  mask: (text, generic) => maskSensitiveText(text, [], generic),
});

export function PrivacyProvider({ settings, known, children }: {
  settings: PrivacySettings; known: string[]; children: ReactNode;
}) {
  const mask = useCallback(
    (text: string, generic = false) =>
      settings.maskTargets ? maskSensitiveText(text, known, generic) : text,
    [settings.maskTargets, known],
  );
  return (
    <PrivacyContext.Provider
      value={{ settings, known, maskOn: settings.maskTargets, mask }}>
      {children}
    </PrivacyContext.Provider>
  );
}

export function usePrivacy(): PrivacyCtxValue {
  return useContext(PrivacyContext);
}

export function EyeIcon({ off = false, size = 18 }: { off?: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3.2" />
      {off && <path d="m4 4 16 16" />}
    </svg>
  );
}

/** Revelar temporário: volta a mascarar sozinho após poucos segundos. */
export function useReveal(seconds = 8): [boolean, () => void, () => void] {
  const [revealed, setRevealed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hide = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setRevealed(false);
  }, []);
  const toggle = useCallback(() => {
    if (revealed) { hide(); return; }
    setRevealed(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setRevealed(false), seconds * 1000);
  }, [revealed, hide, seconds]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return [revealed, toggle, hide];
}

export function EyeButton({ revealed, onToggle, label }: {
  revealed: boolean; onToggle: () => void; label: string;
}) {
  return (
    <button type="button" aria-pressed={revealed}
      aria-label={revealed ? `Ocultar ${label}` : `Mostrar ${label} por alguns segundos`}
      onClick={onToggle}
      className="pressable grid h-9 w-9 flex-none place-items-center rounded-full"
      style={{ background: "var(--fill)", color: "var(--text2)" }}>
      <EyeIcon off={!revealed} size={18} />
    </button>
  );
}

/** Valor de alvo mascarado na tela, com olho para conferir rapidinho. */
export function SecretValue({ value, label, className }: {
  value: string; label: string; className?: string;
}) {
  const { maskOn } = usePrivacy();
  const [revealed, toggle] = useReveal();
  if (!maskOn) return <span className={className}>{value}</span>;
  return (
    <span className={`inline-flex items-center gap-1.5 ${className ?? ""}`}>
      <span>{revealed ? value : maskValue(value)}</span>
      <EyeButton revealed={revealed} onToggle={toggle} label={label} />
    </span>
  );
}

/** Campo de digitar alvo: oculto como senha, com olho temporário. */
export function SecretInput({ label, value, onChange, placeholder, mono = true, maxLength = 300 }: {
  label: string; value: string; onChange: (v: string) => void;
  placeholder?: string; mono?: boolean; maxLength?: number;
}) {
  const { maskOn } = usePrivacy();
  const [revealed, toggle] = useReveal();
  const hidden = maskOn && !revealed;
  return (
    <label className="block">
      <span className="mb-1 block text-[13px] font-semibold" style={{ color: "var(--text2)" }}>
        {label}{maskOn ? " · mascarado" : ""}
      </span>
      <span className="glass-soft flex items-center gap-1 rounded-[16px] py-1 pl-3.5 pr-1.5">
        <input type={hidden ? "password" : "text"} value={value}
          onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
          aria-label={label} autoCapitalize="off" autoCorrect="off" spellCheck={false}
          autoComplete="off" maxLength={maxLength}
          className={`min-w-0 flex-1 bg-transparent py-2 text-[16px] ${mono ? "mono" : ""}`} />
        {maskOn && <EyeButton revealed={revealed} onToggle={toggle} label={label} />}
      </span>
    </label>
  );
}

function CopyOne({ text, label, visible, ghost = false }: {
  text: string; label: string; visible: string; ghost?: boolean;
}) {
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <button type="button" aria-label={label}
      onClick={() => {
        navigator.clipboard.writeText(text)
          .then(() => { setDone(true); setTimeout(() => setDone(false), 1800); })
          .catch(() => { setFailed(true); setTimeout(() => setFailed(false), 2600); });
      }}
      className="pressable inline-flex flex-none items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold"
      style={ghost && !done && !failed
        ? { background: "var(--fill)", color: "var(--text)" }
        : { background: done ? "#30D158" : failed ? "#FF453A" : "#0A84FF", color: "#fff" }}>
      {done ? "Copiado" : failed ? "Selecione e copie" : visible}
    </button>
  );
}

/**
 * Copiar (valor real) + Copiar mascarado (seguro para print/compartilhar).
 * O segundo botão só aparece quando há algo sensível para mascarar.
 */
export function CopyPair({ text, label, generic = false, sensitive = [] }: {
  text: string; label: string; generic?: boolean; sensitive?: string[];
}) {
  const { maskOn, known } = usePrivacy();
  const masked = maskOn
    ? maskSensitiveText(text, [...known, ...sensitive], generic) : text;
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <CopyOne text={text} label={label} visible="Copiar" />
      {maskOn && masked !== text && (
        <CopyOne text={masked} label={`${label} mascarado`} visible="Copiar mascarado" ghost />
      )}
    </span>
  );
}

/** Aviso curto padrão do modo privacidade. */
export function PrivacyNote({ className }: { className?: string }) {
  const { maskOn } = usePrivacy();
  if (!maskOn) return null;
  return (
    <span className={className}>
      Na tela fica mascarado; ao tocar em Copiar vai o valor real.
      Para print ou compartilhar, use “Copiar mascarado”.
    </span>
  );
}
