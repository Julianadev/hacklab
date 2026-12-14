// Caixa de Ferramentas do HackLab: utilitários que rodam 100% no aparelho.
// Nada do que é colado aqui (URL, log, senha, hash) é salvo ou enviado:
// fica só na memória da tela e some ao fechar. Só alvos de laboratório e
// variáveis de trabalho são salvos, porque ela pediu para reutilizar.

import { useMemo, useState, type ReactNode } from "react";
import { BANK, TOOLS, TOOL_CATEGORIES, type ToolArea, type ToolInfo } from "./content";
import {
CopyPair, EyeButton, PrivacyNote, SecretInput, maskSensitiveText, maskValue,
usePrivacy, useReveal,
} from "./privacy";
import {
ChmodTool, ConvertersTool, EmailHeaderTool, JwtTool, PortTool, RegexTool, TimeTool,
} from "./Extras";

export interface WorkVars {
  alvo: string; dominio: string; usuario: string; porta: string; wordlist: string;
  tipoAlvo: string; objetivo: string; contexto: string;
}
export interface LabTarget {
  id: string; label: string; alvo: string; dominio: string; usuario: string;
}
export interface ToolboxProps {
  vars: WorkVars;
  targets: LabTarget[];
  favorites: string[];
  onVars: (v: WorkVars) => void;
  onTargets: (t: LabTarget[]) => void;
  toggleFav: (id: string) => void;
  addToDossier: (title: string, text: string) => void;
  openDossier: () => void;
  openTool: (id: string) => void;
}

/** Troca $ALVO/$DOMINIO/... pelos valores dela nos comandos do app. */
export function applyVars(text: string, vars: WorkVars): string {
  const url = /^https?:\/\//i.test(vars.alvo) ? vars.alvo : `http://${vars.alvo}`;
  const rede = /^\d+\.\d+\.\d+\.\d+$/.test(vars.alvo)
    ? vars.alvo.replace(/\.\d+$/, ".0/24") : vars.alvo;
  let out = text
    .replaceAll("{ALVO}", vars.alvo)
    .replaceAll("{DOMINIO}", vars.dominio)
    .replaceAll("{USUARIO}", vars.usuario)
    .replaceAll("{PORTA}", vars.porta)
    .replaceAll("{WORDLIST}", vars.wordlist)
    .replaceAll("{URL}", url)
    .replaceAll("{REDE}", rede)
    .replaceAll("{EMAIL}", `voce@${vars.dominio}`)
    .replaceAll("{TIPO_ALVO}", vars.tipoAlvo || "IP")
    .replaceAll("{OBJETIVO}", vars.objetivo || "Analisar o alvo autorizado")
    .replaceAll("{TEMA}", vars.objetivo || vars.alvo)
    .replaceAll("{CONTEXTO}", vars.contexto || "Laboratório próprio")
    .replaceAll("$ALVO", vars.alvo)
    .replaceAll("$DOMINIO", vars.dominio)
    .replaceAll("$USUARIO", vars.usuario)
    .replaceAll("$PORTA", vars.porta)
    .replaceAll("$WORDLIST", vars.wordlist)
    .replaceAll("$URL", url)
    .replaceAll("$REDE", rede)
    .replaceAll("$EMAIL", `voce@${vars.dominio}`);
  if (vars.alvo !== "192.168.56.10") {
    out = out.replaceAll("192.168.56.10", vars.alvo);
    out = out.replaceAll("192.168.56.0/24", rede);
  }
  if (vars.dominio !== "exemplo.com") out = out.replaceAll("exemplo.com", vars.dominio);
  return out;
}

const PATHS: Record<string, ReactNode> = {
  terminal: <><rect x="3" y="4.5" width="18" height="15" rx="3" /><path d="m7 9.5 3.5 3L7 15.5" /><path d="M12.5 15.5H17" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20.5 20.5-4.6-4.6" /></>,
  link: <><path d="M10 14a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" /><path d="M14 10a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" /></>,
  network: <><circle cx="12" cy="5" r="2.5" /><circle cx="5" cy="19" r="2.5" /><circle cx="19" cy="19" r="2.5" /><path d="M12 7.5 6 16.8M12 7.5l6 9.3M7.5 19h9" /></>,
  hash: <path d="M9 3.5 7 20.5M17 3.5l-2 17M4 8.5h17M3 15.5h17" />,
  gauge: <><path d="M4 14a8 8 0 1 1 16 0" /><path d="M12 14l4-4" /><path d="M3 18h18" /></>,
  list: <><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.8" cy="6" r="1.1" fill="currentColor" stroke="none" /><circle cx="4.8" cy="12" r="1.1" fill="currentColor" stroke="none" /><circle cx="4.8" cy="18" r="1.1" fill="currentColor" stroke="none" /></>,
  lock: <><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" /></>,
  doc: <><path d="M7 3.5h7L19 8v11.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19.5v-14A1.5 1.5 0 0 1 6.5 4Z" transform="translate(0.5 0)" /><path d="M13.5 3.5v5H19" /><path d="M8.5 13h7M8.5 16.5h5" /></>,
  wrench: <path d="M14.5 6.5a4.5 4.5 0 0 1 6-4.3l-3.2 3.2 1 2.6 2.6 1a4.5 4.5 0 0 1-5.9 5.2L7 22.3a2.1 2.1 0 0 1-3-3l8.1-8.1a4.5 4.5 0 0 1 2.4-4.7Z" transform="scale(0.92) translate(1 0)" />,
  shield: <><path d="M12 3 5 5.8v5.4c0 4.6 3 7.8 7 9.8 4-2 7-5.2 7-9.8V5.8Z" /><path d="m9 11.8 2.2 2.2L15.5 9.7" /></>,
  copy: <><rect x="9" y="9" width="11" height="11" rx="2.5" /><path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5" /></>,
  check: <path d="m4.5 12.5 5 5 10-11" />,
  star: <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9Z" />,
  chevron: <path d="m9 5 7 7-7 7" />,
  trash: <><path d="M4 7h16M9.5 7V4.5A1.5 1.5 0 0 1 11 3h2a1.5 1.5 0 0 1 1.5 1.5V7" /><path d="M6.5 7 7.4 19a1.8 1.8 0 0 0 1.8 1.7h5.6A1.8 1.8 0 0 0 16.6 19L17.5 7" /></>,
  sparkles: <><path d="M12 3.5 13.8 9 19.5 10.8 13.8 12.6 12 18 10.2 12.6 4.5 10.8 10.2 9Z" /><path d="M19 16.5l.8 2.2 2.2.8-2.2.8L19 22.5l-.8-2.2-2.2-.8 2.2-.8Z" transform="translate(-1 -2) scale(.92)" /></>,
  route: <><circle cx="6" cy="19" r="2.5" /><circle cx="18" cy="5" r="2.5" /><path d="M8.5 19H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h1" strokeDasharray="3.5 3" /></>,
  folder: <><path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4l2 2.5h8A1.5 1.5 0 0 1 20.5 10v8A1.5 1.5 0 0 1 19 19.5H5A1.5 1.5 0 0 1 3.5 18Z" /></>,
  map: <><path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6Z" /><path d="M9 4v14M15 6v14" /></>,
  graduation: <><path d="M12 5 2.5 9.5 12 14l9.5-4.5Z" /><path d="M6.5 11.5V16c0 1.7 2.5 3 5.5 3s5.5-1.3 5.5-3v-4.5" /></>,
  briefcase: <><rect x="3" y="7.5" width="18" height="12.5" rx="3" /><path d="M9 7.5V6a3 3 0 0 1 6 0v1.5M3 13h18" /></>,
  key: <><circle cx="8" cy="15.5" r="4.5" /><path d="m11.2 12.3 8.3-8.3M17 6.5l2.5 2.5M14.5 9l2 2" /></>,
  mail: <><rect x="3" y="5.5" width="18" height="13" rx="2.5" /><path d="m4 7.5 8 6 8-6" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></>,
  code: <><path d="m8 7-5 5 5 5M16 7l5 5-5 5" /></>,
  download: <><path d="M12 4v10.5" /><path d="m7.5 10.5 4.5 4.5 4.5-4.5" /><path d="M4.5 16.5v2A2 2 0 0 0 6.5 20.5h11a2 2 0 0 0 2-2v-2" /></>,
  plug: <><path d="M9 3v5M15 3v5M6.5 8h11v3a5.5 5.5 0 0 1-11 0Z" /><path d="M12 16.5V21" /></>,
};

export function TIcon({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[name] ?? PATHS.wrench}
    </svg>
  );
}

/** Copiar (valor real) + Copiar mascarado quando há alvo sensível. */
export function CopyBtn({ text, label, generic = false, sensitive = [] }: {
  text: string; label: string; generic?: boolean; sensitive?: string[];
}) {
  return <CopyPair text={text} label={label} generic={generic} sensitive={sensitive} />;
}

function Field({ label, value, onChange, placeholder, mono = true, secret = false }: {
  label: string; value: string; onChange: (v: string) => void;
  placeholder?: string; mono?: boolean; secret?: boolean;
}) {
  if (secret) {
    return <SecretInput label={label} value={value} onChange={onChange}
      placeholder={placeholder} mono={mono} />;
  }
  return (
    <label className="block">
      <span className="mb-1 block text-[13px] font-semibold" style={{ color: "var(--text2)" }}>{label}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        aria-label={label} autoCapitalize="off" autoCorrect="off" spellCheck={false} maxLength={300}
        className={`glass-soft w-full rounded-[16px] px-3.5 py-3 text-[16px] ${mono ? "mono" : ""}`} />
    </label>
  );
}

function Note({ children }: { children: ReactNode }) {
  return (
    <p className="mt-4 flex gap-2.5 rounded-[18px] px-4 py-3 text-[13.5px] leading-5"
      style={{ background: "var(--fill)", color: "var(--text2)" }}>
      <span className="mt-0.5 flex-none" style={{ color: "#30D158" }}><TIcon name="shield" size={17} /></span>
      <span>{children}</span>
    </p>
  );
}

function CodeBox({ text, label, generic = false, sensitive = [] }: {
  text: string; label: string; generic?: boolean; sensitive?: string[];
}) {
  const { maskOn, known } = usePrivacy();
  const shown = maskOn ? maskSensitiveText(text, [...known, ...sensitive], generic) : text;
  return (
    <div className="overflow-hidden rounded-[18px] border border-white/10 bg-[#0b0e14]">
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 px-4 py-2">
        <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F57]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#FEBC2E]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#28C840]" />
        <span className="ml-auto">
          <CopyBtn text={text} label={label} generic={generic} sensitive={sensitive} />
        </span>
      </div>
      <pre className="mono max-h-[260px] overflow-y-auto whitespace-pre-wrap break-all px-4 py-3 text-[13.5px] leading-6 text-[#e6edf3]">{shown}</pre>
    </div>
  );
}

export interface UtilityDef { id: string; title: string; sub: string; icon: string; color: string; }
export const UTILITIES: UtilityDef[] = [
  { id: "defesa-ia", title: "Defesa contra IA / ARTEX", sub: "Triagem, checklists e plano de defesa", icon: "shield", color: "#64D2FF" },
  { id: "estudio", title: "Estúdio de Prompts", sub: "Alvo + objetivo = prompt pronto", icon: "sparkles", color: "#BF5AF2" },
  { id: "playbooks", title: "Playbooks por perfil", sub: "Fluxos completos de trabalho", icon: "route", color: "#FF375F" },
  { id: "comandos", title: "Construtor de comandos", sub: "Seus alvos preenchem tudo", icon: "terminal", color: "#30D158" },
  { id: "dorks", title: "Construtor de dorks", sub: "Busca OSINT por operadores", icon: "search", color: "#0A84FF" },
  { id: "url", title: "Analisador de URL", sub: "Sinais de golpe sem abrir o link", icon: "link", color: "#FF453A" },
  { id: "subrede", title: "Calculadora de sub-rede", sub: "IP, CIDR, faixa de hosts", icon: "network", color: "#64D2FF" },
  { id: "hash", title: "Identificador de hash", sub: "Tipo provável pelo formato", icon: "hash", color: "#BF5AF2" },
  { id: "cvss", title: "Calculadora CVSS v3.1", sub: "Nota e vetor para o dossiê", icon: "gauge", color: "#FF9F0A" },
  { id: "logs", title: "Analisador de logs", sub: "Padrões em log colado, local", icon: "list", color: "#5E5CE6" },
  { id: "senha", title: "Força de senha", sub: "Teste local, sem salvar", icon: "lock", color: "#FFD60A" },
  { id: "geradores", title: "Geradores de trabalho", sub: "Checklist, evidência, timeline", icon: "doc", color: "#FF375F" },
  { id: "casos", title: "Área de Casos", sub: "Evidências, timeline e dossiê do caso", icon: "folder", color: "#0A84FF" },
  { id: "cofre", title: "Cofre e backup", sub: "PIN, bloqueio e backup criptografado", icon: "key", color: "#5E5CE6" },
  { id: "codigo-fonte", title: "Versão independente", sub: "Dados salvos neste aparelho, sem backend", icon: "download", color: "#0A84FF" },
  { id: "mapas", title: "Mapas do mercado", sub: "MITRE, OWASP, NIST e LGPD", icon: "map", color: "#64D2FF" },
  { id: "labs", title: "Labs, CTF e simulados", sub: "Guiado, cronometrado, revisão espaçada", icon: "graduation", color: "#FF375F" },
  { id: "carreira", title: "Carreira e portfólio", sub: "Entrevista, inglês técnico e plano", icon: "briefcase", color: "#FF9F0A" },
  { id: "jwt", title: "Decodificador JWT", sub: "Header, payload e expiração, local", icon: "key", color: "#BF5AF2" },
  { id: "conversores", title: "Conversores", sub: "Base64, URL e hex nos dois sentidos", icon: "code", color: "#30D158" },
  { id: "email-header", title: "Cabeçalho de e-mail", sub: "SPF/DKIM/DMARC e sinais de phishing", icon: "mail", color: "#FF453A" },
  { id: "portas", title: "Consulta de porta", sub: "Serviço, risco e defesa por número", icon: "plug", color: "#64D2FF" },
  { id: "chmod", title: "Calculadora chmod", sub: "rwx, número, comando e alertas", icon: "lock", color: "#FFD60A" },
  { id: "regex", title: "Testador de regex", sub: "Padrão em texto de exemplo, com destaque", icon: "search", color: "#5E5CE6" },
  { id: "tempo", title: "Data/hora de log", sub: "Epoch ↔ data com fusos", icon: "clock", color: "#FF9F0A" },
];

/** Utilitários agrupados pelo módulo dono de cada um — sem lista misturada. */
export const UTILITY_GROUPS: { module: string; label: string; ids: string[] }[] = [
  { module: "defesa-ia", label: "Defesa contra IA", ids: ["defesa-ia"] },
  { module: "red", label: "Red Team", ids: ["comandos", "subrede", "portas", "chmod"] },
  { module: "blue", label: "Blue Team / SOC", ids: ["logs", "email-header", "mapas", "senha", "hash", "tempo"] },
  { module: "osint", label: "OSINT", ids: ["dorks", "url"] },
  { module: "ferramentas", label: "Ferramentas gerais", ids: ["estudio", "jwt", "conversores", "regex"] },
  { module: "casos", label: "Casos & Dossiê", ids: ["casos", "geradores", "cvss"] },
  { module: "aprender", label: "Aprender & Carreira", ids: ["playbooks", "labs", "carreira"] },
  { module: "cofre", label: "Cofre & Privacidade", ids: ["cofre", "codigo-fonte"] },
];

export const utilityModule = (id: string): string =>
  UTILITY_GROUPS.find((g) => g.ids.includes(id))?.module ?? "ferramentas";

export function UtilityGrid({ onOpen, onlyModule }: {
  onOpen: (id: string) => void; onlyModule?: string;
}) {
  const groups = UTILITY_GROUPS.filter((g) => !onlyModule || g.module === onlyModule);
  return (
    <div className="space-y-6">
      {groups.map((g) => (
        <div key={g.module}>
          {!onlyModule && <h3 className="section-label">{g.label}</h3>}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {g.ids.map((id) => UTILITIES.find((u) => u.id === id)).filter(Boolean).map((u) => {
              const util = u as UtilityDef;
              return (
                <button key={util.id} type="button" onClick={() => onOpen(util.id)} aria-label={`Abrir ${util.title}`}
                  className="pressable glass-soft rounded-[24px] p-4 text-left">
                  <span className="icon-tile" style={{
                    width: 40, height: 40, borderRadius: 11,
                    background: `linear-gradient(160deg, ${util.color}, ${util.color}b8)`,
                  }}>
                    <TIcon name={util.icon} size={22} />
                  </span>
                  <span className="mt-3 block font-semibold leading-5">{util.title}</span>
                  <span className="text-[13px] leading-4" style={{ color: "var(--text2)" }}>{util.sub}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function LabTargetRow({ target, onApply, onDelete }: {
  target: LabTarget; onApply: () => void; onDelete: () => void;
}) {
  const { maskOn, mask } = usePrivacy();
  const [revealed, toggle] = useReveal();
  const detail = `${target.alvo} · ${target.dominio} · ${target.usuario}`;
  return (
    <div className="flex items-center gap-2 rounded-[16px] px-3.5 py-2.5" style={{ background: "var(--fill)" }}>
      <button type="button" aria-label={`Aplicar alvo ${mask(target.label, true)}`}
        onClick={onApply} className="pressable min-w-0 flex-1 text-left">
        <span className="block truncate font-semibold">{mask(target.label, true)}</span>
        <span className="mono block truncate text-[12.5px]" style={{ color: "var(--text2)" }}>
          {maskOn && !revealed ? mask(detail) : detail}
        </span>
      </button>
      {maskOn && <EyeButton revealed={revealed} onToggle={toggle} label={`alvo ${mask(target.label, true)}`} />}
      <button type="button" aria-label={`Apagar alvo ${mask(target.label, true)}`}
        onClick={onDelete}
        className="pressable grid h-9 w-9 flex-none place-items-center rounded-full" style={{ color: "#FF453A" }}>
        <TIcon name="trash" size={17} />
      </button>
    </div>
  );
}

function CommandBuilder(p: ToolboxProps) {
  const [label, setLabel] = useState("");
  const [filter, setFilter] = useState("");
  const [saved, setSaved] = useState(false);
  const set = (k: keyof WorkVars) => (v: string) => p.onVars({ ...p.vars, [k]: v });
  const commands = BANK.filter((i) => i.kind === "comando")
    .filter((i) => !filter || `${i.title} ${i.text} ${i.category}`.toLowerCase().includes(filter.toLowerCase()));
  return (
    <div>
      <p className="text-[15px] leading-6" style={{ color: "var(--text2)" }}>
        Preencha uma vez e todos os comandos do app — banco, fichas e catálogo — já saem
        com os seus valores, prontos para copiar e colar no terminal do seu laboratório.{" "}
        <PrivacyNote />
      </p>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field secret label="ALVO (IP do laboratório)" value={p.vars.alvo} onChange={set("alvo")} placeholder="IP do seu laboratório" />
        <Field secret label="DOMÍNIO (seu ou de treino)" value={p.vars.dominio} onChange={set("dominio")} placeholder="seu domínio" />
        <Field secret label="USUÁRIO" value={p.vars.usuario} onChange={set("usuario")} placeholder="seu usuário" />
        <Field label="PORTA" value={p.vars.porta} onChange={set("porta")} placeholder="443" />
        <div className="sm:col-span-2">
          <Field label="WORDLIST" value={p.vars.wordlist} onChange={set("wordlist")} />
        </div>
      </div>

      <div className="glass-soft mt-5 rounded-[22px] p-4">
        <p className="font-bold">Alvos de laboratório favoritos</p>
        <div className="mt-3 flex gap-2">
          <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={80}
            aria-label="Nome do alvo favorito" placeholder="Nome: ex. VM Metasploitable"
            className="glass-soft min-w-0 flex-1 rounded-full px-4 py-2.5 text-[15px]" />
          <button type="button"
            onClick={() => {
              if (!label.trim()) return;
              p.onTargets([...p.targets, {
                id: `alvo-${Date.now()}`, label: label.trim(),
                alvo: p.vars.alvo, dominio: p.vars.dominio, usuario: p.vars.usuario,
              }].slice(-30));
              setLabel(""); setSaved(true); setTimeout(() => setSaved(false), 2000);
            }}
            className="pressable flex-none rounded-full px-4 py-2.5 font-semibold text-white" style={{ background: "#30D158" }}>
            {saved ? "Salvo" : "Salvar alvo"}
          </button>
        </div>
        {p.targets.length === 0 ? (
          <p className="mt-2.5 text-sm" style={{ color: "var(--text2)" }}>
            Nenhum salvo ainda. Salve os alvos que você usa sempre e aplique com um toque.
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {p.targets.map((t) => (
              <LabTargetRow key={t.id} target={t}
                onApply={() => p.onVars({ ...p.vars, alvo: t.alvo, dominio: t.dominio, usuario: t.usuario })}
                onDelete={() => p.onTargets(p.targets.filter((x) => x.id !== t.id))} />
            ))}
          </div>
        )}
      </div>

      <div className="mt-6">
        <Field label="Filtrar comandos" value={filter} onChange={setFilter} placeholder="nmap, dig, curl…" mono={false} />
        <div className="mt-3 space-y-3">
          {commands.slice(0, 14).map((i) => {
            const text = applyVars(i.text, p.vars);
            return (
              <div key={i.id} className="glass-soft rounded-[20px] p-4">
                <p className="text-[12px] font-bold uppercase tracking-wide" style={{ color: "#30D158" }}>{i.category}</p>
                <p className="font-bold leading-5">{i.title}</p>
                <p className="mb-2.5 text-sm" style={{ color: "var(--text2)" }}>{i.purpose}</p>
                <CodeBox text={text} label={`Copiar comando ${i.title}`} />
              </div>
            );
          })}
          {commands.length === 0 && (
            <p className="glass-soft rounded-[20px] p-5 text-center text-sm" style={{ color: "var(--text2)" }}>
              Nenhum comando com “{filter}”.
            </p>
          )}
        </div>
      </div>
      <Note>Comandos de reconhecimento e análise para laboratório próprio ou escopo autorizado.
        Confira o alvo antes de colar no terminal: a variável preenchida é a que vai rodar.</Note>
    </div>
  );
}

function DorkBuilder(p: ToolboxProps) {
  const { mask } = usePrivacy();
  const [termo, setTermo] = useState("");
  const [site, setSite] = useState(p.vars.dominio);
  const [filetype, setFiletype] = useState("");
  const [intitle, setIntitle] = useState("");
  const [inurl, setInurl] = useState("");
  const [excluir, setExcluir] = useState("");
  const [exata, setExata] = useState(false);
  const query = useMemo(() => {
    const parts: string[] = [];
    if (termo.trim()) parts.push(exata ? `"${termo.trim()}"` : termo.trim());
    if (site.trim()) parts.push(`site:${site.trim()}`);
    if (filetype.trim()) parts.push(`filetype:${filetype.trim().replace(/^\./, "")}`);
    if (intitle.trim()) parts.push(`intitle:${intitle.trim()}`);
    if (inurl.trim()) parts.push(`inurl:${inurl.trim()}`);
    excluir.trim().split(/\s+/).filter(Boolean).forEach((w) => parts.push(`-${w}`));
    return parts.join(" ") || `site:${p.vars.dominio} filetype:pdf`;
  }, [termo, site, filetype, intitle, inurl, excluir, exata, p.vars.dominio]);
  const presets = [
    { label: "PDFs do domínio", q: `site:${p.vars.dominio} filetype:pdf` },
    { label: "Planilhas indexadas", q: `site:${p.vars.dominio} (filetype:xlsx OR filetype:csv)` },
    { label: "Páginas de login", q: `site:${p.vars.dominio} intitle:login` },
    { label: "Menções externas", q: `"${p.vars.dominio}" -site:${p.vars.dominio}` },
    { label: "Documentos com seu nome", q: `"${p.vars.usuario}" filetype:pdf` },
  ];
  return (
    <div>
      <p className="text-[15px] leading-6" style={{ color: "var(--text2)" }}>
        Monte a busca por operadores e copie pronta para colar no buscador. Ideal para auditar
        o que está indexado sobre o seu domínio, sua marca ou um tema público.
      </p>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Termo ou nome" value={termo} onChange={setTermo} placeholder="relatório anual" mono={false} />
        <Field secret label="site: (domínio)" value={site} onChange={setSite} placeholder="seu domínio" />
        <Field label="filetype: (pdf, xlsx…)" value={filetype} onChange={setFiletype} placeholder="pdf" />
        <Field label="intitle: (no título)" value={intitle} onChange={setIntitle} placeholder="login" />
        <Field label="inurl: (na URL)" value={inurl} onChange={setInurl} placeholder="admin" />
        <Field label="Excluir palavras" value={excluir} onChange={setExcluir} placeholder="vagas emprego" mono={false} />
      </div>
      <button type="button" aria-pressed={exata} onClick={() => setExata((v) => !v)}
        className="pressable mt-3 inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-[15px] font-semibold"
        style={exata ? { background: "#0A84FF", color: "#fff" } : { background: "var(--fill)", color: "var(--text2)" }}>
        Frase exata entre aspas
      </button>
      <p className="mb-2 mt-5 text-[13px] font-semibold" style={{ color: "var(--text2)" }}>Prévia da consulta</p>
      <CodeBox text={query} label="Copiar consulta de busca" sensitive={[site, termo]} />
      <p className="mb-2 mt-5 text-[13px] font-semibold" style={{ color: "var(--text2)" }}>Atalhos prontos com seu domínio</p>
      <div className="space-y-2.5">
        {presets.map((pr) => (
          <div key={pr.label} className="glass-soft flex items-center gap-3 rounded-[18px] px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="font-semibold leading-5">{pr.label}</p>
              <p className="mono truncate text-[13px]" style={{ color: "var(--text2)" }}>{mask(pr.q)}</p>
            </div>
            <CopyBtn text={pr.q} label={`Copiar busca ${pr.label}`} />
          </div>
        ))}
      </div>
      <Note>Encontrar um documento indexado não autoriza usar conteúdo que claramente não era
        para ser público. Achou exposição sua ou de cliente autorizado? Registre e corrija.</Note>
    </div>
  );
}

const BRANDS = ["google", "microsoft", "apple", "amazon", "paypal", "instagram", "facebook",
  "whatsapp", "netflix", "nubank", "itau", "bradesco", "santander", "caixa", "gov", "correios"];
const SHORTENERS = ["bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd", "encurtador.dev", "abre.ai"];
function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) (dp[0] as number[])[j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    (dp[i] as number[])[j] = Math.min(
      (dp[i - 1] as number[])[j] as number + 1,
      (dp[i] as number[])[j - 1] as number + 1,
      (dp[i - 1] as number[])[j - 1] as number + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return (dp[a.length] as number[])[b.length] as number;
}

function UrlAnalyzer() {
  const { maskOn, mask } = usePrivacy();
  const [raw, setRaw] = useState("https://login.exemplo-seguro.com.br@192.168.0.1:8080/entrar?redirect=https://exemplo.com");
  const result = useMemo(() => {
    const value = raw.trim();
    if (!value) return null;
    let url: URL;
    try { url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`); }
    catch { return { error: "Não consegui ler isso como URL. Confira se copiou o link inteiro." }; }
    const host = url.hostname.toLowerCase();
    const labels = host.split(".").filter(Boolean);
    const isIp = /^\d+\.\d+\.\d+\.\d+$/.test(host) || host.includes(":");
    const alerts: { level: "alto" | "medio"; text: string }[] = [];
    if (url.protocol !== "https:") alerts.push({ level: "alto", text: `Protocolo ${url.protocol.replace(":", "")} sem criptografia: senha digitada aqui viaja aberta.` });
    if (url.username || value.includes("@")) alerts.push({ level: "alto", text: "Tem “@” no link: tudo antes dele é disfarce; o destino real é o que vem depois." });
    if (isIp) alerts.push({ level: "alto", text: "O destino é um endereço IP, não um domínio: bancos e serviços sérios não fazem login assim." });
    if (host.includes("xn--")) alerts.push({ level: "alto", text: "Domínio em punycode (xn--): pode imitar letras de outra marca visualmente." });
    if (SHORTENERS.includes(host)) alerts.push({ level: "medio", text: "Encurtador de link: o destino real está escondido. Expanda antes de confiar." });
    if (labels.length >= 5) alerts.push({ level: "medio", text: `${labels.length} níveis de subdomínio: truque comum para esconder o domínio verdadeiro no fim.` });
    const main = labels.length >= 2 ? labels[labels.length - 2] as string : host;
    const brandHit = BRANDS.find((b) => main !== b && (main.includes(b) || levenshtein(main, b) <= 2));
    if (brandHit && !host.endsWith(`${brandHit}.com`) && !host.endsWith(`${brandHit}.com.br`)) {
      alerts.push({ level: "alto", text: `O domínio imita “${brandHit}” mas não é o oficial: sinal clássico de phishing.` });
    }
    if (/\d/.test(main) && /[a-z]/.test(main)) alerts.push({ level: "medio", text: "Domínio mistura letras e números (troca de letra por número é truque de golpe)." });
    if ((main.match(/-/g) ?? []).length >= 2) alerts.push({ level: "medio", text: "Muitos hífens no domínio, padrão comum em site de golpe." });
    if (url.port && !["80", "443"].includes(url.port)) alerts.push({ level: "medio", text: `Porta incomum (${url.port}) para um site comum.` });
    const params = [...url.searchParams.entries()];
    if (params.some(([k]) => /redirect|next|url|return|goto|continue/i.test(k))) {
      alerts.push({ level: "medio", text: "Parâmetro de redirecionamento: a página pode te mandar para outro destino depois." });
    }
    if (/%[0-9a-f]{2}/i.test(url.pathname) && url.pathname.length > 40) {
      alerts.push({ level: "medio", text: "Caminho longo e codificado, difícil de ler: desconfie e confira o domínio." });
    }
    return { url, host, labels, params, alerts, isIp };
  }, [raw]);
  return (
    <div>
      <p className="text-[15px] leading-6" style={{ color: "var(--text2)" }}>
        Cole o link suspeito e veja a anatomia dele e os sinais de alerta — sem abrir a página
        e sem enviar nada para fora. Já deixei um exemplo fictício para você testar.
      </p>
      <label className="mt-4 block">
        <span className="mb-1 block text-[13px] font-semibold" style={{ color: "var(--text2)" }}>URL para analisar</span>
        <textarea value={raw} onChange={(e) => setRaw(e.target.value)} rows={3} maxLength={2000}
          aria-label="URL para analisar" autoCapitalize="off" autoCorrect="off" spellCheck={false}
          className={`glass-soft mono w-full rounded-[18px] px-4 py-3 text-[14px] leading-6 ${maskOn ? "privacy-blur" : ""}`} />
      </label>
      {result && "error" in result && (
        <p role="status" className="mt-4 rounded-[18px] px-4 py-3 text-[15px]" style={{ background: "rgba(255,69,58,.15)", color: "#FF453A" }}>
          {result.error}
        </p>
      )}
      {result && !("error" in result) && (
        <div className="mt-4">
          <div className="glass-soft group-list">
            {[
              ["Protocolo", result.url.protocol.replace(":", "")],
              ["Domínio real", maskOn ? maskValue(result.host) : result.host],
              ["Subdomínios", result.labels.length > 2
                ? (maskOn ? maskValue(result.labels.slice(0, -2).join(".") + ".x").replace(/\.x$/, "") : result.labels.slice(0, -2).join("."))
                : "nenhum"],
              ["Caminho", mask(result.url.pathname, true)],
              ["Parâmetros", result.params.length
                ? mask(result.params.map(([k, v]) => `${k}=${v}`).join(" · "), true) : "nenhum"],
            ].map(([k, v]) => (
              <div key={k} className="row-sep flex gap-3 px-4 py-3">
                <span className="w-[118px] flex-none text-sm font-semibold" style={{ color: "var(--text2)" }}>{k}</span>
                <span className="mono min-w-0 break-all text-[13.5px] leading-5">{v}</span>
              </div>
            ))}
          </div>
          {result.alerts.length === 0 ? (
            <p className="mt-4 rounded-[18px] px-4 py-3.5 text-[15px] leading-6" style={{ background: "rgba(48,209,88,.14)" }}>
              <strong>Nenhum sinal óbvio de golpe na estrutura.</strong> Isso não é garantia:
              confira se o domínio é exatamente o oficial e prefira digitar o endereço você mesma.
            </p>
          ) : (
            <div className="mt-4 space-y-2.5">
              <p className="font-bold" style={{ color: "#FF453A" }}>{result.alerts.length} sinal(is) de alerta</p>
              {result.alerts.map((a) => (
                <p key={a.text} className="rounded-[18px] px-4 py-3 text-[15px] leading-6"
                  style={{ background: a.level === "alto" ? "rgba(255,69,58,.14)" : "rgba(255,159,10,.14)" }}>
                  <strong>{a.level === "alto" ? "Alerta alto. " : "Atenção. "}</strong>{a.text}
                </p>
              ))}
            </div>
          )}
        </div>
      )}
      <Note>Análise só da estrutura do link, feita no aparelho. Na dúvida, não clique:
        abra o app ou site oficial digitando o endereço você mesma.</Note>
    </div>
  );
}

function ipToInt(ip: string): number | null {
  const parts = ip.trim().split(".");
  if (parts.length !== 4) return null;
  let n = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const v = Number(part);
    if (v > 255) return null;
    n = n * 256 + v;
  }
  return n >>> 0;
}
const intToIp = (n: number) => [24, 16, 8, 0].map((s) => (n >>> s) & 255).join(".");

function SubnetCalc() {
  const { maskOn, mask } = usePrivacy();
  const [revealed, toggleReveal] = useReveal();
  const [ip, setIp] = useState("192.168.56.10");
  const [cidr, setCidr] = useState("24");
  const result = useMemo(() => {
    const base = ipToInt(ip);
    const prefix = Number(cidr);
    if (base === null) return { error: "IP inválido: use o formato com 4 números separados por ponto." };
    if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) return { error: "CIDR deve ser um número de 0 a 32 (ex.: 24)." };
    const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
    const network = (base & mask) >>> 0;
    const broadcast = (network | (~mask >>> 0)) >>> 0;
    const total = 2 ** (32 - prefix);
    const hosts = prefix >= 31 ? total : total - 2;
    return {
      rows: [
        ["Máscara", intToIp(mask)],
        ["Endereço de rede", `${intToIp(network)}/${prefix}`],
        ["Broadcast", intToIp(broadcast)],
        ["Primeiro host", prefix >= 31 ? intToIp(network) : intToIp(network + 1)],
        ["Último host", prefix >= 31 ? intToIp(broadcast) : intToIp(broadcast - 1)],
        ["Endereços no total", total.toLocaleString("pt-BR")],
        ["Hosts utilizáveis", hosts.toLocaleString("pt-BR")],
      ] as [string, string][],
      note: prefix === 32 ? "/32 é um único endereço (host isolado)."
        : prefix === 31 ? "/31 é enlace ponto a ponto: os 2 endereços são utilizáveis."
        : prefix < 16 ? "Rede muito grande: confira se o CIDR está certo para o seu laboratório."
        : "Faixa típica de laboratório/LAN.",
    };
  }, [ip, cidr]);
  return (
    <div>
      <p className="text-[15px] leading-6" style={{ color: "var(--text2)" }}>
        Informe um IP e o CIDR para ver rede, broadcast e faixa de hosts. Exemplo fictício
        da rede do laboratório já preenchido.
      </p>
      <div className="mt-4 grid grid-cols-[1fr_110px] gap-3">
        <Field secret label="Endereço IP" value={ip} onChange={setIp} placeholder="IP da sua rede" />
        <Field label="CIDR (/)" value={cidr} onChange={setCidr} placeholder="24" />
      </div>
      {"error" in result ? (
        <p role="status" className="mt-4 rounded-[18px] px-4 py-3 text-[15px]" style={{ background: "rgba(255,69,58,.15)", color: "#FF453A" }}>
          {result.error}
        </p>
      ) : (
        <>
          <div className="mt-4 flex items-center justify-between gap-3 px-1">
            <p className="text-[13px] font-semibold" style={{ color: "var(--text2)" }}>
              Resultado{maskOn && !revealed ? " mascarado" : ""}
            </p>
            {maskOn && <EyeButton revealed={revealed} onToggle={toggleReveal} label="resultado da sub-rede" />}
          </div>
          <div className="glass-soft group-list mt-2">
            {result.rows.map(([k, v]) => (
              <div key={k} className="row-sep flex items-center justify-between gap-3 px-4 py-3">
                <span className="text-sm font-semibold" style={{ color: "var(--text2)" }}>{k}</span>
                <span className="mono text-[15px] font-semibold">
                  {maskOn && !revealed ? mask(v, true) : v}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm" style={{ color: "var(--text2)" }}>{result.note}</p>
          <div className="mt-3">
            <CodeBox generic label="Copiar resumo da sub-rede"
              text={result.rows.map(([k, v]) => `${k}: ${v}`).join("\n")} />
          </div>
        </>
      )}
      <Note>Útil para desenhar o laboratório isolado e conferir se um alvo está mesmo dentro do escopo.</Note>
    </div>
  );
}

function identifyHash(raw: string): { name: string; detail: string }[] {
  const h = raw.trim();
  if (!h) return [];
  const out: { name: string; detail: string }[] = [];
  if (/^\$2[aby]\$\d{2}\$/.test(h)) out.push({ name: "bcrypt", detail: "Função lenta com salt: forma correta de guardar senha." });
  if (/^\$argon2(id|i|d)\$/.test(h)) out.push({ name: "Argon2", detail: "Padrão moderno para guardar senha, com salt e custo ajustável." });
  if (/^\$6\$/.test(h)) out.push({ name: "SHA-512 crypt (Linux)", detail: "Formato do /etc/shadow em Linux moderno." });
  if (/^\$1\$/.test(h)) out.push({ name: "MD5 crypt (Linux antigo)", detail: "Formato antigo e fraco para senha: migrar." });
  if (/^\*[0-9A-Fa-f]{40}$/.test(h)) out.push({ name: "MySQL 4.1+", detail: "Hash de senha do MySQL; não é forma forte de guardar senha." });
  if (/^eyJ[\w-]+\.[\w-]+\.[\w-]+$/.test(h)) out.push({ name: "JWT (token)", detail: "Não é hash: é token assinado com cabeçalho, dados e assinatura. Não compartilhe." });
  if (/^[0-9a-fA-F]+$/.test(h)) {
    const byLen: Record<number, [string, string]> = {
      32: ["MD5 ou NTLM", "128 bits. Rápido demais para senha: se guarda senha assim, é achado de correção."],
      40: ["SHA-1", "160 bits. Obsoleto para segurança; ainda aparece em checksum antigo."],
      56: ["SHA-224", "224 bits, família SHA-2."],
      64: ["SHA-256", "256 bits. Padrão para integridade de arquivo e evidência."],
      96: ["SHA-384", "384 bits, família SHA-2."],
      128: ["SHA-512", "512 bits, família SHA-2."],
    };
    const hit = byLen[h.length];
    if (hit) out.push({ name: hit[0], detail: hit[1] });
    else out.push({ name: "Hexadecimal de tamanho incomum", detail: `${h.length} caracteres hex: pode ser hash truncado ou outro identificador.` });
  }
  if (out.length === 0) {
    out.push({ name: "Formato não reconhecido", detail: "Pode ser codificação (base64), chave ou identificador próprio do sistema. Confira a origem antes de concluir." });
  }
  return out;
}

function HashIdentifier() {
  const [hash, setHash] = useState("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  const results = useMemo(() => identifyHash(hash), [hash]);
  return (
    <div>
      <p className="text-[15px] leading-6" style={{ color: "var(--text2)" }}>
        Cole um hash e veja o tipo provável pelo formato e comprimento. É só identificação
        para triagem e defesa — o app não quebra senha. O exemplo é o SHA-256 de um texto vazio.
      </p>
      <label className="mt-4 block">
        <span className="mb-1 block text-[13px] font-semibold" style={{ color: "var(--text2)" }}>Hash</span>
        <textarea value={hash} onChange={(e) => setHash(e.target.value)} rows={3} maxLength={500}
          aria-label="Hash para identificar" autoCapitalize="off" autoCorrect="off" spellCheck={false}
          className="glass-soft mono w-full rounded-[18px] px-4 py-3 text-[13.5px] leading-6" />
      </label>
      <div className="mt-4 space-y-2.5">
        {results.map((r) => (
          <div key={r.name} className="glass-soft rounded-[20px] p-4">
            <p className="font-bold" style={{ color: "#BF5AF2" }}>{r.name}</p>
            <p className="mt-0.5 text-[15px] leading-6" style={{ color: "var(--text2)" }}>{r.detail}</p>
          </div>
        ))}
      </div>
      <Note>Hash rápido (MD5/SHA puro) guardando senha é achado de relatório: o correto é
        bcrypt ou Argon2, com salt único por usuário.</Note>
    </div>
  );
}

type CvssKey = "AV" | "AC" | "PR" | "UI" | "S" | "C" | "I" | "A";
const CVSS_OPTIONS: { key: CvssKey; label: string; help: string; options: { v: string; label: string }[] }[] = [
  { key: "AV", label: "Como o atacante alcança?", help: "Vetor de ataque", options: [
    { v: "N", label: "Pela rede/internet" }, { v: "A", label: "Rede vizinha (Wi-Fi/LAN)" },
    { v: "L", label: "Acesso local ao aparelho" }, { v: "P", label: "Acesso físico" }] },
  { key: "AC", label: "É difícil de explorar?", help: "Complexidade", options: [
    { v: "L", label: "Fácil, funciona sempre" }, { v: "H", label: "Difícil, depende de condições" }] },
  { key: "PR", label: "Precisa de conta/privilégio?", help: "Privilégios necessários", options: [
    { v: "N", label: "Nenhum" }, { v: "L", label: "Usuário comum" }, { v: "H", label: "Administrador" }] },
  { key: "UI", label: "Precisa da vítima clicar/fazer algo?", help: "Interação do usuário", options: [
    { v: "N", label: "Não precisa" }, { v: "R", label: "Precisa interagir" }] },
  { key: "S", label: "Afeta além do sistema vulnerável?", help: "Escopo", options: [
    { v: "U", label: "Não, só ele" }, { v: "C", label: "Sim, outros sistemas" }] },
  { key: "C", label: "Vaza informação?", help: "Confidencialidade", options: [
    { v: "N", label: "Nada" }, { v: "L", label: "Um pouco" }, { v: "H", label: "Tudo" }] },
  { key: "I", label: "Altera dados/sistema?", help: "Integridade", options: [
    { v: "N", label: "Nada" }, { v: "L", label: "Um pouco" }, { v: "H", label: "Tudo" }] },
  { key: "A", label: "Derruba o serviço?", help: "Disponibilidade", options: [
    { v: "N", label: "Nada" }, { v: "L", label: "Degrada" }, { v: "H", label: "Derruba" }] },
];

export function cvssScore(m: Record<CvssKey, string>): number {
  const AV = ({ N: 0.85, A: 0.62, L: 0.55, P: 0.2 } as Record<string, number>)[m.AV] ?? 0.85;
  const AC = m.AC === "H" ? 0.44 : 0.77;
  const PR = m.S === "C"
    ? ({ N: 0.85, L: 0.68, H: 0.5 } as Record<string, number>)[m.PR] ?? 0.85
    : ({ N: 0.85, L: 0.62, H: 0.27 } as Record<string, number>)[m.PR] ?? 0.85;
  const UI = m.UI === "R" ? 0.62 : 0.85;
  const cia = (v: string) => (v === "H" ? 0.56 : v === "L" ? 0.22 : 0);
  const iss = 1 - (1 - cia(m.C)) * (1 - cia(m.I)) * (1 - cia(m.A));
  const impact = m.S === "U" ? 6.42 * iss
    : iss <= 0 ? 0 : 7.52 * (iss - 0.029) - 3.25 * (iss - 0.02) ** 15;
  if (impact <= 0) return 0;
  const exploit = 8.22 * AV * AC * PR * UI;
  const raw = m.S === "U" ? Math.min(impact + exploit, 10) : Math.min(1.08 * (impact + exploit), 10);
  return Math.ceil(raw * 10 - 1e-9) / 10;
}

function CvssCalc(p: ToolboxProps) {
  const [m, setM] = useState<Record<CvssKey, string>>(
    { AV: "N", AC: "L", PR: "N", UI: "N", S: "U", C: "H", I: "H", A: "H" });
  const [added, setAdded] = useState(false);
  const score = cvssScore(m);
  const severity = score === 0 ? "Nenhuma" : score < 4 ? "Baixa" : score < 7 ? "Média" : score < 9 ? "Alta" : "Crítica";
  const sevColor = score === 0 ? "#8e8e93" : score < 4 ? "#FFD60A" : score < 7 ? "#FF9F0A" : score < 9 ? "#FF453A" : "#BF5AF2";
  const vector = `CVSS:3.1/AV:${m.AV}/AC:${m.AC}/PR:${m.PR}/UI:${m.UI}/S:${m.S}/C:${m.C}/I:${m.I}/A:${m.A}`;
  const text = `CVSS v3.1: ${score.toFixed(1)} (${severity})\nVetor: ${vector}`;
  return (
    <div>
      <p className="text-[15px] leading-6" style={{ color: "var(--text2)" }}>
        Responda em linguagem simples e receba nota, severidade e vetor prontos para o dossiê.
        O exemplo inicial é o caso mais grave possível (9.8+): ajuste para o seu achado.
      </p>
      <div className="glass mt-4 rounded-[26px] p-5 text-center">
        <p className="text-[52px] font-bold leading-none" style={{ color: sevColor }}>{score.toFixed(1)}</p>
        <p className="mt-1 font-bold" style={{ color: sevColor }}>Severidade {severity}</p>
        <p className="mono mt-2 break-all text-[12.5px]" style={{ color: "var(--text2)" }}>{vector}</p>
        <div className="mt-3.5 flex flex-wrap justify-center gap-2.5">
          <CopyBtn text={text} label="Copiar nota e vetor CVSS" />
          <button type="button"
            onClick={() => { p.addToDossier("CVSS calculado", text); setAdded(true); setTimeout(() => setAdded(false), 2200); }}
            className="pressable rounded-full px-4 py-1.5 text-[13px] font-semibold text-white" style={{ background: "#FF9F0A" }}>
            {added ? "Adicionado ao dossiê" : "Adicionar ao dossiê"}
          </button>
        </div>
      </div>
      <div className="mt-5 space-y-5">
        {CVSS_OPTIONS.map((group) => (
          <div key={group.key}>
            <p className="font-semibold leading-5">{group.label}
              <span className="ml-2 text-[12.5px] font-medium" style={{ color: "var(--text3)" }}>{group.help} · {group.key}</span>
            </p>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={group.label}>
              {group.options.map((o) => {
                const active = m[group.key] === o.v;
                return (
                  <button key={o.v} type="button" aria-pressed={active}
                    onClick={() => setM({ ...m, [group.key]: o.v })}
                    className="chip pressable glass-soft"
                    style={active ? { background: "#FF9F0A", color: "#fff" } : { color: "var(--text2)" }}>
                    {o.label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <Note>CVSS mede gravidade técnica, não risco do negócio: um 7.5 em sistema crítico pode
        vir antes de um 9.8 em sistema isolado. Registre a justificativa no relatório.</Note>
    </div>
  );
}

const EXAMPLE_LOG = [
  "Dec 13 22:01:04 servidor sshd[1201]: Failed password for root from 203.0.113.45 port 51122 ssh2",
  "Dec 13 22:01:07 servidor sshd[1201]: Failed password for root from 203.0.113.45 port 51124 ssh2",
  "Dec 13 22:01:11 servidor sshd[1203]: Failed password for admin from 203.0.113.45 port 51130 ssh2",
  "Dec 13 22:01:15 servidor sshd[1205]: Failed password for invalid user teste from 203.0.113.45 port 51140 ssh2",
  "Dec 13 22:02:40 servidor sshd[1210]: Accepted publickey for juliana from 192.168.56.1 port 52010 ssh2",
  "Dec 13 22:03:01 servidor nginx: 192.168.56.1 - GET / HTTP/1.1 200 4312",
  "Dec 13 22:03:05 servidor nginx: 203.0.113.45 - GET /wp-login.php HTTP/1.1 404 153",
  "Dec 13 22:03:06 servidor nginx: 203.0.113.45 - GET /.env HTTP/1.1 404 153",
  "Dec 13 22:04:12 servidor kernel: ERROR disk sda read timeout",
  "Dec 13 22:05:00 servidor cron[900]: session opened for user root",
].join("\n");

function LogAnalyzer(p: ToolboxProps) {
  const { maskOn, mask } = usePrivacy();
  const [log, setLog] = useState(EXAMPLE_LOG);
  const [added, setAdded] = useState(false);
  const analysis = useMemo(() => {
    const lines = log.split("\n").filter((l) => l.trim()).slice(0, 5000);
    const ipCounts = new Map<string, number>();
    let failed = 0, accepted = 0, errors = 0, warnings = 0;
    const statusCounts = new Map<string, number>();
    const hours = new Map<string, number>();
    for (const line of lines) {
      for (const ip of line.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g) ?? []) {
        ipCounts.set(ip, (ipCounts.get(ip) ?? 0) + 1);
      }
      if (/failed password|authentication failure|login failed|4625/i.test(line)) failed++;
      if (/accepted|session opened|login success|4624/i.test(line)) accepted++;
      if (/\berror\b|\bfatal\b|\bcritical\b/i.test(line)) errors++;
      if (/\bwarn(ing)?\b/i.test(line)) warnings++;
      const status = line.match(/HTTP\/[\d.]+"?\s+(\d{3})\b/);
      if (status) statusCounts.set(status[1] as string, (statusCounts.get(status[1] as string) ?? 0) + 1);
      const hour = line.match(/\b([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?\b/);
      if (hour) hours.set(hour[1] as string, (hours.get(hour[1] as string) ?? 0) + 1);
    }
    const topIps = [...ipCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    const findings: string[] = [];
    if (failed >= 3) findings.push(`${failed} falhas de login: padrão de tentativa de senha (força bruta). Confira a origem e se o fail2ban agiu.`);
    else if (failed > 0) findings.push(`${failed} falha(s) de login: pode ser erro humano, mas registre e observe repetição.`);
    if (accepted > 0) findings.push(`${accepted} login(s) aceito(s): confirme se usuário, origem e horário são esperados.`);
    if (errors > 0) findings.push(`${errors} linha(s) de erro: leia as destacadas em vermelho.`);
    const notFound = statusCounts.get("404") ?? 0;
    if (notFound >= 2) findings.push(`${notFound} respostas 404: alguém sondando caminhos que não existem (ex.: /.env, wp-login).`);
    if (findings.length === 0 && lines.length > 0) findings.push("Nenhum padrão clássico de ataque neste trecho. Continue observando o normal do sistema.");
    const summary = [
      `ANÁLISE DE LOG (local, ${lines.length} linhas)`,
      `Falhas de login: ${failed} · Logins aceitos: ${accepted} · Erros: ${errors} · Avisos: ${warnings}`,
      topIps.length ? `IPs mais presentes: ${topIps.map(([ip, n]) => `${ip} (${n}x)`).join(", ")}` : "",
      ...findings.map((f) => `- ${f}`),
    ].filter(Boolean).join("\n");
    return { lines, failed, accepted, errors, warnings, topIps, findings, summary,
      status: [...statusCounts.entries()].sort() };
  }, [log]);
  return (
    <div>
      <p className="text-[15px] leading-6" style={{ color: "var(--text2)" }}>
        Cole um trecho de log e veja padrões destacados: tentativas de login, erros, IPs
        repetidos e horários. O processamento é só no aparelho e o conteúdo colado não é salvo.
        Exemplo fictício já preenchido.
      </p>
      <label className="mt-4 block">
        <span className="mb-1 block text-[13px] font-semibold" style={{ color: "var(--text2)" }}>Trecho de log</span>
        <textarea value={log} onChange={(e) => setLog(e.target.value)} rows={7} maxLength={60000}
          aria-label="Trecho de log para analisar" autoCapitalize="off" autoCorrect="off" spellCheck={false}
          className={`glass-soft mono w-full rounded-[18px] px-4 py-3 text-[12.5px] leading-5 ${maskOn ? "privacy-blur" : ""}`} />
      </label>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => setLog("")}
          className="pressable glass-soft rounded-full px-4 py-2 text-sm font-semibold" style={{ color: "var(--text2)" }}>
          Limpar
        </button>
        <button type="button" onClick={() => setLog(EXAMPLE_LOG)}
          className="pressable glass-soft rounded-full px-4 py-2 text-sm font-semibold" style={{ color: "var(--text2)" }}>
          Voltar ao exemplo
        </button>
      </div>
      {analysis.lines.length > 0 && (
        <>
          <div className="mt-5 grid grid-cols-4 gap-2 text-center">
            {[
              ["Falhas login", analysis.failed, "#FF453A"],
              ["Aceitos", analysis.accepted, "#30D158"],
              ["Erros", analysis.errors, "#FF9F0A"],
              ["Linhas", analysis.lines.length, "#0A84FF"],
            ].map(([label, value, color]) => (
              <div key={label as string} className="glass-soft rounded-[18px] px-1 py-3">
                <p className="text-[22px] font-bold leading-6" style={{ color: color as string }}>{value}</p>
                <p className="text-[11.5px] font-semibold" style={{ color: "var(--text2)" }}>{label}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 space-y-2.5">
            {analysis.findings.map((f) => (
              <p key={f} className="rounded-[18px] px-4 py-3 text-[15px] leading-6" style={{ background: "var(--fill)" }}>{mask(f, true)}</p>
            ))}
            {analysis.topIps.length > 0 && (
              <p className="px-1 text-sm" style={{ color: "var(--text2)" }}>
                IPs mais presentes: {analysis.topIps.map(([ip, n]) => `${maskOn ? maskValue(ip) : ip} (${n}x)`).join(" · ")}
                {analysis.status.length > 0 && <> · HTTP: {analysis.status.map(([s, n]) => `${s} (${n}x)`).join(" · ")}</>}
              </p>
            )}
          </div>
          <p className="mb-2 mt-5 text-[13px] font-semibold" style={{ color: "var(--text2)" }}>
            Linhas destacadas (primeiras 30)
          </p>
          <div className="overflow-hidden rounded-[18px] border border-white/10 bg-[#0b0e14] px-4 py-3">
            {analysis.lines.slice(0, 30).map((line, i) => {
              const danger = /failed password|authentication failure|\berror\b/i.test(line);
              const ok = /accepted|session opened/i.test(line);
              return (
                <p key={i} className="mono break-all text-[12px] leading-5"
                  style={{ color: danger ? "#ff8a80" : ok ? "#7ee787" : "#c9d4e0" }}>{mask(line, true)}</p>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <CopyBtn generic text={analysis.summary} label="Copiar resumo da análise de log" />
            <button type="button"
              onClick={() => { p.addToDossier("Análise de log", analysis.summary); setAdded(true); setTimeout(() => setAdded(false), 2200); }}
              className="pressable rounded-full px-4 py-1.5 text-[13px] font-semibold text-white" style={{ background: "#FF9F0A" }}>
              {added ? "Adicionado ao dossiê" : "Adicionar resumo ao dossiê"}
            </button>
          </div>
        </>
      )}
      <Note>Só o resumo vai para o dossiê se você tocar no botão; o log colado nunca é salvo
        nem enviado. Log de verdade é evidência: guarde o original no seu ambiente.</Note>
    </div>
  );
}

const COMMON_PASSWORDS = ["123456", "123456789", "senha", "password", "qwerty", "abc123",
  "111111", "123123", "admin", "letmein", "futebol", "brasil", "amor", "deus", "jesus"];
function PasswordStrength() {
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const result = useMemo(() => {
    if (!pw) return null;
    let charset = 0;
    if (/[a-z]/.test(pw)) charset += 26;
    if (/[A-Z]/.test(pw)) charset += 26;
    if (/\d/.test(pw)) charset += 10;
    if (/[^a-zA-Z0-9]/.test(pw)) charset += 33;
    let entropy = pw.length * Math.log2(Math.max(charset, 2));
    const tips: string[] = [];
    const lower = pw.toLowerCase();
    if (COMMON_PASSWORDS.some((c) => lower.includes(c))) { entropy *= 0.35; tips.push("Contém palavra/sequência muito comum, das primeiras que um atacante testa."); }
    if (/(012|123|234|345|456|567|678|789|abc|qwerty|asdf)/i.test(pw)) { entropy *= 0.7; tips.push("Tem sequência de teclado/números previsível."); }
    if (/(.)\1{2,}/.test(pw)) { entropy *= 0.8; tips.push("Tem repetição do mesmo caractere."); }
    if (/(19|20)\d{2}/.test(pw)) { entropy *= 0.85; tips.push("Tem ano/data: fácil de adivinhar de quem conhece você."); }
    if (pw.length < 12) tips.push("Aumente para 14+ caracteres: comprimento vence complexidade.");
    if (!/[^a-zA-Z0-9]/.test(pw) && pw.length < 16) tips.push("Uma frase com espaços e pontuação ajuda: ex. três palavras sem relação.");
    if (tips.length === 0) tips.push("Boa estrutura. Guarde num gerenciador e não reutilize em outro serviço.");
    const score = entropy < 28 ? 0 : entropy < 45 ? 1 : entropy < 65 ? 2 : entropy < 90 ? 3 : 4;
    const labels = ["Muito fraca", "Fraca", "Razoável", "Forte", "Excelente"];
    const colors = ["#FF453A", "#FF9F0A", "#FFD60A", "#30D158", "#64D2FF"];
    return { entropy: Math.round(entropy), score, label: labels[score] as string,
      color: colors[score] as string, tips };
  }, [pw]);
  return (
    <div>
      <p className="text-[15px] leading-6" style={{ color: "var(--text2)" }}>
        Teste uma senha <strong>inventada</strong> para entender o que a torna forte. O teste é
        só no aparelho: nada é salvo nem enviado, e some ao fechar esta tela.
      </p>
      <label className="mt-4 block">
        <span className="mb-1 block text-[13px] font-semibold" style={{ color: "var(--text2)" }}>Senha de teste</span>
        <span className="glass-soft flex items-center gap-2 rounded-[18px] px-4 py-1">
          <input type={show ? "text" : "password"} value={pw} onChange={(e) => setPw(e.target.value)}
            aria-label="Senha de teste" autoCapitalize="off" autoCorrect="off" autoComplete="off" maxLength={128}
            placeholder="Digite uma senha inventada…"
            className="min-w-0 flex-1 bg-transparent py-2.5 text-[16px]" />
          <button type="button" aria-pressed={show} onClick={() => setShow((v) => !v)}
            className="pressable flex-none rounded-full px-3 py-1.5 text-[13px] font-semibold" style={{ background: "var(--fill)" }}>
            {show ? "Ocultar" : "Mostrar"}
          </button>
          {pw && (
            <button type="button" onClick={() => setPw("")} aria-label="Limpar senha de teste"
              className="pressable flex-none rounded-full px-3 py-1.5 text-[13px] font-semibold" style={{ background: "var(--fill)", color: "#FF453A" }}>
              Limpar
            </button>
          )}
        </span>
      </label>
      {result && (
        <div className="mt-5">
          <div className="flex gap-1.5" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={i} className="h-2.5 flex-1 rounded-full"
                style={{ background: i <= result.score ? result.color : "var(--fill)", transition: "background .3s" }} />
            ))}
          </div>
          <p className="mt-2.5 font-bold" style={{ color: result.color }}>
            {result.label} <span className="font-medium" style={{ color: "var(--text2)" }}>
              · ~{result.entropy} bits de entropia estimada · {pw.length} caracteres</span>
          </p>
          <ul className="mt-2.5 space-y-1.5">
            {result.tips.map((tip) => (
              <li key={tip} className="text-[15px] leading-6" style={{ color: "var(--text2)" }}>• {tip}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="glass-soft mt-6 rounded-[22px] p-4">
        <p className="font-bold">Senha forte não basta: ative MFA</p>
        <p className="mt-1 text-[15px] leading-6" style={{ color: "var(--text2)" }}>
          MFA (segundo fator) faz a senha vazada não abrir a conta sozinha. Prefira aplicativo
          autenticador ou chave física; SMS é melhor que nada, mas é o mais fraco. Comece pelo
          e-mail principal — ele redefine todas as outras senhas.
        </p>
      </div>
      <Note>Não digite aqui uma senha real que você usa: para testar de verdade, troque-a
        direto no serviço com ajuda de um gerenciador de senhas.</Note>
    </div>
  );
}

function Generators(p: ToolboxProps) {
  const { maskOn, mask } = usePrivacy();
  const [editing, setEditing] = useState(false);
  const [kind, setKind] = useState<"checklist" | "evidencia" | "timeline">("checklist");
  const [tema, setTema] = useState("Auditoria do laboratório");
  const [extra, setExtra] = useState("");
  const [edited, setEdited] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const today = new Date().toLocaleDateString("pt-BR");
  const generated = useMemo(() => {
    if (kind === "checklist") return [
      `CHECKLIST DO DIA — ${tema} (${today})`,
      `Alvo/escopo: ${p.vars.alvo} · ${p.vars.dominio} (autorizado)`,
      "[ ] Confirmar escopo e janela do teste",
      "[ ] Revisar alvos salvos e variáveis no Construtor de comandos",
      "[ ] Enumeração inicial registrada com horário",
      "[ ] Achados anotados com evidência (print/saída + data)",
      "[ ] Severidade estimada (CVSS) de cada achado",
      "[ ] Backup das notas e evidências do dia",
      "[ ] Próximos passos definidos",
      extra ? `Observações: ${extra}` : "",
    ].filter(Boolean).join("\n");
    if (kind === "evidencia") return [
      `EVIDÊNCIA — ${tema}`,
      `Data/hora da coleta: ${today} ${new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`,
      `Alvo/escopo: ${p.vars.alvo} · ${p.vars.dominio}`,
      "Ferramenta/comando usado: ",
      "O que foi observado (fato): ",
      "Interpretação (inferência, separada do fato): ",
      "Impacto possível: ",
      "Arquivo/print guardado em: ",
      extra ? `Observações: ${extra}` : "",
    ].filter(Boolean).join("\n");
    return [
      `LINHA DO TEMPO — ${tema}`,
      `${today} — Início: escopo confirmado (${p.vars.dominio})`,
      `${today} — Coleta: `,
      `${today} — Achado: `,
      `${today} — Validação: `,
      `${today} — Conclusão parcial: `,
      extra ? `Observações: ${extra}` : "",
    ].filter(Boolean).join("\n");
  }, [kind, tema, extra, today, p.vars.alvo, p.vars.dominio]);
  const text = edited ?? generated;
  return (
    <div>
      <p className="text-[15px] leading-6" style={{ color: "var(--text2)" }}>
        Modelos rápidos de trabalho já preenchidos com seus alvos e a data de hoje.
        Edite, copie ou mande direto para o Montador de Dossiê.
      </p>
      <div className="glass-soft seg mt-4" role="group" aria-label="Tipo de modelo">
        {([
          { id: "checklist", label: "Checklist do dia" },
          { id: "evidencia", label: "Evidência" },
          { id: "timeline", label: "Linha do tempo" },
        ] as const).map((o) => (
          <button key={o.id} type="button" aria-pressed={kind === o.id}
            onClick={() => { setKind(o.id); setEdited(null); }}>{o.label}</button>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Tema / título" value={tema} onChange={(v) => { setTema(v); setEdited(null); }} mono={false} />
        <Field label="Observação (opcional)" value={extra} onChange={(v) => { setExtra(v); setEdited(null); }} mono={false} />
      </div>
      <div className="mt-4">
        <div className="mb-1 flex items-center justify-between gap-3">
          <span className="text-[13px] font-semibold" style={{ color: "var(--text2)" }}>
            Texto gerado{maskOn && !editing ? " (mascarado na tela)" : " (editável)"}
          </span>
          {maskOn && (
            <button type="button" aria-pressed={editing}
              aria-label={editing ? "Ocultar e voltar à prévia mascarada" : "Editar texto gerado mostrando o valor real"}
              onClick={() => setEditing((v) => !v)}
              className="pressable glass-soft rounded-full px-3.5 py-1.5 text-[13px] font-semibold">
              {editing ? "Ocultar" : "Editar"}
            </button>
          )}
        </div>
        {maskOn && !editing ? (
          <pre className="glass-soft max-h-[300px] overflow-y-auto whitespace-pre-wrap break-words rounded-[18px] px-4 py-3 text-[15px] leading-6">{mask(text, true)}</pre>
        ) : (
          <textarea value={text} onChange={(e) => setEdited(e.target.value)} rows={10} maxLength={4000}
            aria-label="Texto gerado editável"
            className="glass-soft w-full rounded-[18px] px-4 py-3 text-[15px] leading-6" />
        )}
        <p className="mt-2 text-[13px]" style={{ color: "var(--text3)" }}><PrivacyNote /></p>
      </div>
      <div className="mt-3.5 flex flex-wrap gap-2.5">
        <CopyBtn generic text={text} label="Copiar modelo gerado" />
        <button type="button"
          onClick={() => { p.addToDossier(tema, text); setAdded(true); setTimeout(() => setAdded(false), 2200); }}
          className="pressable rounded-full px-4 py-1.5 text-[13px] font-semibold text-white" style={{ background: "#FF9F0A" }}>
          {added ? "Adicionado ao dossiê" : "Adicionar ao dossiê"}
        </button>
        <button type="button" onClick={p.openDossier}
          className="pressable glass-soft rounded-full px-4 py-1.5 text-[13px] font-semibold">
          Abrir Montador de Dossiê
        </button>
      </div>
      <Note>Fato e inferência separados, data e fonte em cada evidência: é isso que dá
        nível profissional ao relatório.</Note>
    </div>
  );
}

export function UtilityBody({ id, props }: { id: string; props: ToolboxProps }) {
  switch (id) {
    case "comandos": return <CommandBuilder {...props} />;
    case "dorks": return <DorkBuilder {...props} />;
    case "url": return <UrlAnalyzer />;
    case "subrede": return <SubnetCalc />;
    case "hash": return <HashIdentifier />;
    case "cvss": return <CvssCalc {...props} />;
    case "logs": return <LogAnalyzer {...props} />;
    case "senha": return <PasswordStrength />;
    case "geradores": return <Generators {...props} />;
    case "jwt": return <JwtTool />;
    case "conversores": return <ConvertersTool />;
    case "email-header": return <EmailHeaderTool />;
    case "portas": return <PortTool />;
    case "chmod": return <ChmodTool />;
    case "regex": return <RegexTool />;
    case "tempo": return <TimeTool />;
    default: return <CommandBuilder {...props} />;
  }
}

export const AREA_LABEL: Record<ToolArea, string> = {
  pentest: "Red Team", osint: "OSINT", defesa: "Blue Team / SOC", "defesa-ia": "Defesa contra IA",
};
export const AREA_COLOR: Record<ToolArea, string> = {
  pentest: "#FF453A", osint: "#0A84FF", defesa: "#30D158", "defesa-ia": "#64D2FF",
};
// Filtro "quem é quem" do catálogo: perfil/módulo -> área ou categoria.
const PROFILE_FILTERS: { id: string; label: string; match: (t: ToolInfo) => boolean }[] = [
  { id: "todas", label: "Todas", match: () => true },
  { id: "red", label: "Red Team", match: (t) => t.area === "pentest" },
  { id: "blue", label: "Blue / SOC", match: (t) => t.area === "defesa" },
  { id: "osint", label: "OSINT", match: (t) => t.area === "osint" },
  { id: "defesa-ia", label: "Defesa IA", match: (t) => t.area === "defesa-ia" || t.category === "Defesa contra IA" },
  { id: "forense", label: "Forense", match: (t) => t.category === "Forense" },
  { id: "nuvem", label: "Nuvem", match: (t) => t.category === "Nuvem" },
  { id: "mobile", label: "Mobile", match: (t) => t.category === "Mobile" },
  { id: "web", label: "Web", match: (t) => t.category === "Web" },
  { id: "rede", label: "Rede", match: (t) => t.category === "Rede e enumeração" },
  { id: "senhas", label: "Senhas/identidade", match: (t) => t.category === "Senhas e identidade" },
  { id: "automacao", label: "Automação", match: (t) => t.category === "Automação" },
];

export function ToolCatalog({ props, initialArea }: { props: ToolboxProps; initialArea?: ToolArea | "todas" }) {
  const [query, setQuery] = useState("");
  const [profile, setProfile] = useState<string>(
    initialArea === "pentest" ? "red" : initialArea === "defesa" ? "blue"
      : initialArea === "defesa-ia" ? "defesa-ia" : initialArea ?? "todas");
  const [category, setCategory] = useState("Todas");
  const q = query.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const profileMatch = PROFILE_FILTERS.find((f) => f.id === profile)?.match ?? (() => true);
  const results = TOOLS.filter((t) => {
    if (!profileMatch(t)) return false;
    if (category !== "Todas" && t.category !== category) return false;
    if (!q) return true;
    const hay = `${t.name} ${t.purpose} ${t.category} ${t.who ?? ""} ${AREA_LABEL[t.area]} ${t.command ?? ""}`
      .toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return q.split(/\s+/).every((w) => hay.includes(w));
  });
  return (
    <div>
      <label className="glass-soft flex items-center gap-2.5 rounded-full px-4 py-3">
        <span style={{ color: "var(--text2)" }}><TIcon name="search" size={18} /></span>
        <input value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Buscar ferramenta"
          placeholder="Buscar ferramenta: nmap, exif, log…" className="min-w-0 flex-1 bg-transparent text-[16px]" />
      </label>
      <div className="no-scrollbar -mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Filtrar ferramentas por perfil">
        {PROFILE_FILTERS.map((o) => (
          <button key={o.id} type="button" aria-pressed={profile === o.id} onClick={() => setProfile(o.id)}
            aria-label={`Ferramentas de ${o.label}`}
            className="chip pressable glass-soft"
            style={profile === o.id ? { background: "#0A84FF", color: "#fff" } : { color: "var(--text2)" }}>
            {o.label}
          </button>
        ))}
        {TOOL_CATEGORIES.map((c) => (
          <button key={c} type="button" aria-pressed={category === c}
            onClick={() => setCategory(category === c ? "Todas" : c)}
            className="chip pressable glass-soft"
            style={category === c ? { background: "#BF5AF2", color: "#fff" } : { color: "var(--text2)" }}>
            {c}
          </button>
        ))}
      </div>
      <p className="mt-2 px-1 text-sm" style={{ color: "var(--text2)" }}>
        {results.length} de {TOOLS.length} ferramentas explicadas aqui dentro: para quem é,
        para que serve, quando usar e comando pronto com seus alvos.
      </p>
      {results.length === 0 ? (
        <p className="glass-soft mt-4 rounded-[24px] p-6 text-center text-sm" style={{ color: "var(--text2)" }}>
          Nenhuma ferramenta com esse filtro. Limpe a busca ou troque a categoria.
        </p>
      ) : (
        <div className="mt-3 space-y-6">
          {(["pentest", "defesa", "osint", "defesa-ia"] as ToolArea[])
            .map((area) => ({ area, items: results.filter((t) => t.area === area) }))
            .filter((g) => g.items.length > 0)
            .map((g) => (
            <div key={g.area}>
              <h3 className="section-label" style={{ color: AREA_COLOR[g.area] }}>
                {AREA_LABEL[g.area]} ({g.items.length})
              </h3>
              <div className="space-y-3">
              {g.items.map((t) => {
            const fav = props.favorites.includes(t.id);
            return (
              <article key={t.id} className="glass-soft rounded-[24px] p-4">
                <div className="flex items-start gap-3">
                  <button type="button" onClick={() => props.openTool(t.id)}
                    aria-label={`Abrir ferramenta ${t.name}`} className="pressable min-w-0 flex-1 text-left">
                    <p className="text-[12px] font-bold uppercase tracking-wide" style={{ color: AREA_COLOR[t.area] }}>
                      {AREA_LABEL[t.area]} · {t.category}
                    </p>
                    <h3 className="mt-0.5 font-bold leading-5">{t.name}</h3>
                    <p className="mt-0.5 text-sm leading-5" style={{ color: "var(--text2)" }}>{t.purpose}</p>
                    {t.who && <p className="mt-1 text-[12.5px] font-medium" style={{ color: "var(--text3)" }}>Para: {t.who}</p>}
                    <p className="mt-1.5 text-[13px] font-semibold" style={{ color: "#0A84FF" }}>
                      Usar ferramenta →
                    </p>
                  </button>
                  <button type="button" aria-pressed={fav}
                    aria-label={fav ? `Desfavoritar ${t.name}` : `Favoritar ${t.name}`}
                    onClick={() => props.toggleFav(t.id)}
                    className="pressable grid h-10 w-10 flex-none place-items-center rounded-full"
                    style={{ color: fav ? "#FFD60A" : "var(--text3)" }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill={fav ? "currentColor" : "none"}
                      stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
                      {PATHS.star}
                    </svg>
                  </button>
                </div>
                {t.command && (
                  <div className="mt-3">
                    <CodeBox text={applyVars(t.command, props.vars)} label={`Copiar comando ${t.name}`} />
                  </div>
                )}
              </article>
            );
              })}
              </div>
            </div>
            ))}
        </div>
      )}
    </div>
  );
}

export function ToolBody({ tool, props }: { tool: ToolInfo; props: ToolboxProps }) {
  const { mask } = usePrivacy();
  const fav = props.favorites.includes(tool.id);
  const related = TOOLS.filter((t) => t.id !== tool.id && t.category === tool.category).slice(0, 3);
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="chip" style={{ background: `${AREA_COLOR[tool.area]}26`, color: AREA_COLOR[tool.area] }}>
          {AREA_LABEL[tool.area]}
        </span>
        <span className="chip" style={{ background: "var(--fill)", color: "var(--text2)" }}>{tool.category}</span>
        <button type="button" aria-pressed={fav} onClick={() => props.toggleFav(tool.id)}
          aria-label={fav ? `Desfavoritar ${tool.name}` : `Favoritar ${tool.name}`}
          className="chip pressable inline-flex items-center gap-1.5"
          style={fav ? { background: "rgba(255,214,10,.18)", color: "#FFD60A" } : { background: "var(--fill)", color: "var(--text)" }}>
          <TIcon name="star" size={14} /> {fav ? "Favoritada" : "Favoritar"}
        </button>
      </div>
      <p className="mt-4 text-[16.5px] leading-7">{tool.purpose}</p>
      {tool.who && (
        <p className="mt-2 text-sm font-medium" style={{ color: "var(--text2)" }}>
          Quem usa: <span style={{ color: "var(--text)" }}>{tool.who}</span>
        </p>
      )}
      <div className="glass-soft group-list mt-4">
        {[
          ["Quando usar", tool.when],
          ["Entrada", tool.input],
          ["Saída", tool.output],
        ].map(([k, v]) => (
          <div key={k} className="row-sep px-4 py-3">
            <p className="text-[13px] font-bold uppercase tracking-wide" style={{ color: "var(--text2)" }}>{k}</p>
            <p className="mt-0.5 text-[15.5px] leading-6">{v}</p>
          </div>
        ))}
      </div>
      <h3 className="mt-6 font-bold">Como usar no fluxo de trabalho</h3>
      <ol className="mt-2.5 space-y-2.5">
        {tool.workflow.map((step, i) => (
          <li key={step} className="flex gap-3">
            <span className="grid h-7 w-7 flex-none place-items-center rounded-full text-[13px] font-bold text-white"
              style={{ background: AREA_COLOR[tool.area] }}>{i + 1}</span>
            <span className="text-[16px] leading-6">{step}</span>
          </li>
        ))}
      </ol>
      {tool.command && (
        <>
          <h3 className="mb-2.5 mt-6 font-bold">Comando pronto (com seus alvos)</h3>
          <CodeBox text={applyVars(tool.command, props.vars)} label={`Copiar comando ${tool.name}`} />
          {tool.vars && (
            <p className="mono mt-2 text-[12.5px]" style={{ color: "var(--text3)" }}>
              Variáveis: {mask(applyVars(tool.vars, props.vars))}
            </p>
          )}
        </>
      )}
      {tool.webSteps && (
        <>
          <h3 className="mt-6 font-bold">Passo a passo de uso</h3>
          <ol className="mt-2.5 space-y-2.5">
            {tool.webSteps.map((step, i) => (
              <li key={step} className="flex gap-3">
                <span className="grid h-7 w-7 flex-none place-items-center rounded-full text-[13px] font-bold text-white"
                  style={{ background: AREA_COLOR[tool.area] }}>{i + 1}</span>
                <span className="text-[16px] leading-6">{step}</span>
              </li>
            ))}
          </ol>
        </>
      )}
      <Note>{tool.caution}</Note>
      <div className="mt-5 flex flex-wrap gap-2.5">
        <CopyBtn generic
          text={`Explique como usar ${tool.name} (${AREA_LABEL[tool.area]} · ${tool.category}) no meu contexto autorizado: ${props.vars.contexto}. Objetivo: ${props.vars.objetivo}. Alvo mascarado no relatório, passos seguros, o que observar na saída, erros comuns e como registrar como evidência. Não sugira uso fora de laboratório/escopo autorizado.`}
          label={`Copiar prompt sobre ${tool.name}`} />
        <button type="button"
          onClick={() => props.addToDossier(tool.name,
            `${tool.name} (${AREA_LABEL[tool.area]} · ${tool.category}) — ${tool.purpose} Quando usar: ${tool.when}`)}
          aria-label={`Adicionar ${tool.name} ao dossiê`}
          className="pressable rounded-full px-4 py-1.5 text-[13px] font-semibold text-white"
          style={{ background: "#FF9F0A" }}>
          Adicionar ao dossiê
        </button>
        <button type="button" onClick={props.openDossier}
          aria-label="Abrir Montador de Dossiê"
          className="pressable glass-soft rounded-full px-4 py-1.5 text-[13px] font-semibold">
          Abrir dossiê
        </button>
      </div>
      {related.length > 0 && (
        <div className="mt-6">
          <h3 className="font-bold">Ferramentas relacionadas</h3>
          <div className="glass-soft group-list mt-2.5">
            {related.map((t) => (
              <button key={t.id} type="button" onClick={() => props.openTool(t.id)}
                aria-label={`Abrir ferramenta ${t.name}`}
                className="pressable row-sep flex w-full items-center gap-3 px-4 py-3.5 text-left">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{t.name}</span>
                  <span className="block truncate text-[13px]" style={{ color: "var(--text2)" }}>{t.purpose}</span>
                </span>
                <span style={{ color: "var(--text3)" }}><TIcon name="chevron" size={17} /></span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
