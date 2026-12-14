// Pacote "faz todos": Cofre (PIN + backup criptografado + PDF), Casos,
// ferramentas locais novas, Mapas do mercado, Labs/CTF/simulados e Carreira.
// Tudo roda no aparelho; dado colado nas ferramentas não é salvo nem enviado.
// Alvo/IP sempre mascarado por padrão (Modo Privacidade).

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, type ApiResponse } from "./api";
import { CopyPair, PrivacyNote, usePrivacy } from "./privacy";
import { ALL_MODULES, FLASHCARDS } from "./content";

export type UserState = ApiResponse<typeof api, "getState">["state"];
export type CaseItem = UserState["cases"][number];

export interface ExtrasProps {
  state: UserState;
  patch: (p: Partial<UserState>) => void;
  openUtility: (id: string) => void;
  openDossier: () => void;
  goBank: () => void;
  onLockNow: () => void;
  onPinSet: () => void;
  createDossierFromCase: (c: CaseItem) => void;
}

export const uid = (prefix: string) =>
  `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const normalize = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Consulta pendente vinda da busca global para abrir já filtrando. */
let pendingQuery = "";
export function setPendingQuery(q: string) { pendingQuery = q; }
export function takePendingQuery(): string {
  const q = pendingQuery; pendingQuery = ""; return q;
}

export function downloadFile(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* ---------- PDF local (sem biblioteca, sem enviar nada para fora) ---------- */

function pdfEscape(line: string): string {
  return line
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, (ch) =>
      ch === "—" || ch === "–" ? "-" : ch === "“" || ch === "”" ? '"' :
      ch === "‘" || ch === "’" ? "'" : ch === "•" ? "-" : ch === "…" ? "..." : "?")
    .replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

export function makePdf(title: string, text: string): Blob {
  const wrapped: string[] = [];
  for (const raw of text.split("\n")) {
    let line = raw;
    if (line.length === 0) { wrapped.push(""); continue; }
    while (line.length > 92) {
      let cut = line.lastIndexOf(" ", 92);
      if (cut < 40) cut = 92;
      wrapped.push(line.slice(0, cut));
      line = `  ${line.slice(cut).trimStart()}`;
    }
    wrapped.push(line);
  }
  const perPage = 46;
  const pages: string[][] = [];
  for (let i = 0; i < wrapped.length; i += perPage) pages.push(wrapped.slice(i, i + perPage));
  if (pages.length === 0) pages.push([""]);

  const objects: string[] = [];
  const add = (body: string) => { objects.push(body); return objects.length; };
  const fontId = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const fontBoldId = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const pageIds: number[] = [];
  const contentIds: number[] = [];
  pages.forEach((lines, pi) => {
    const stream: string[] = ["BT", "/F2 13 Tf", "48 800 Td",
      `(${pdfEscape(pi === 0 ? title.slice(0, 80) : `${title.slice(0, 70)} (cont.)`)}) Tj`,
      "/F1 10.5 Tf", "0 -22 Td", "14 TL"];
    lines.forEach((line, li) => {
      if (li > 0) stream.push("T*");
      stream.push(`(${pdfEscape(line)}) Tj`);
    });
    stream.push("ET", "BT", "/F1 9 Tf", "48 36 Td",
      `(${pdfEscape(`HackLab - documento confidencial - pagina ${pi + 1} de ${pages.length}`)}) Tj`, "ET");
    contentIds.push(add(`<< /Length ${stream.join("\n").length} >>\nstream\n${stream.join("\n")}\nendstream`));
    pageIds.push(0);
  });
  const pagesId = objects.length + pageIds.length + 1;
  pages.forEach((_, pi) => {
    pageIds[pi] = add(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 595 842] ` +
      `/Resources << /Font << /F1 ${fontId} 0 R /F2 ${fontBoldId} 0 R >> >> ` +
      `/Contents ${contentIds[pi]} 0 R >>`);
  });
  add(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`);
  const catalogId = add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);

  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((off) => { out += `${String(off).padStart(10, "0")} 00000 n \n`; });
  out += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xref}\n%%EOF`;
  // Latin-1: acentos do português cabem em 1 byte cada.
  const bytes = new Uint8Array(out.length);
  for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
  return new Blob([bytes], { type: "application/pdf" });
}

export function PdfButtons({ title, text, fileBase }: {
  title: string; text: string; fileBase: string;
}) {
  const { mask } = usePrivacy();
  const [done, setDone] = useState("");
  const gen = (masked: boolean) => {
    const body = masked ? mask(text, true) : text;
    downloadFile(`${fileBase}-${masked ? "mascarado" : "completo"}.pdf`, makePdf(title, body));
    setDone(masked
      ? "PDF mascarado gerado: IP e alvos não aparecem."
      : "PDF completo gerado com os valores reais — guarde com cuidado.");
  };
  return (
    <div>
      <div className="flex flex-wrap gap-2.5">
        <button type="button" onClick={() => gen(true)}
          aria-label="Exportar PDF mascarado, sem mostrar IP"
          className="pressable flex-1 rounded-full py-3 font-semibold text-white" style={{ background: "#30D158" }}>
          PDF mascarado (sem IP)
        </button>
        <button type="button" onClick={() => gen(false)}
          aria-label="Exportar PDF completo com valores reais"
          className="pressable glass-soft flex-1 rounded-full py-3 font-semibold" style={{ color: "#FF9F0A" }}>
          PDF completo (real)
        </button>
      </div>
      {done && <p role="status" className="mt-2 text-sm" style={{ color: "var(--text2)" }}>{done}</p>}
    </div>
  );
}

/* ---------- Backup criptografado (AES-GCM, senha só no aparelho) ---------- */

const BACKUP_FIELDS = [
  "readTopics", "labTargets", "workVars", "dossiers", "lessonsDone", "favorites",
  "notes", "checklist", "cardsReviewed", "theme", "quizBest", "quizXp",
  "studyDates", "targetProfiles", "activeProfileId", "promptHistory",
  "playbookProgress", "cases", "ctfs", "labSteps", "examHistory", "cardSrs",
  "lgpdChecks", "mapReviewed", "interviewAnswers", "careerSteps", "privacy",
] as const;

const b64encode = (bytes: Uint8Array) => {
  let bin = "";
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin);
};
const b64decode = (text: string) =>
  Uint8Array.from(atob(text.replace(/\s+/g, "")), (c) => c.charCodeAt(0));

async function backupKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: salt.buffer as ArrayBuffer, iterations: 210000 },
    material, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

export interface BackupPayload {
  app: "hacklab"; version: 1; exportedAt: string;
  includesRealTargets: boolean;
  data: Record<string, unknown>;
}

async function encryptBackup(payload: BackupPayload, password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await backupKey(password, salt);
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv.buffer as ArrayBuffer }, key,
    new TextEncoder().encode(JSON.stringify(payload)));
  return JSON.stringify({
    app: "hacklab-backup", version: 1, kdf: "PBKDF2-SHA256-210k", cipher: "AES-256-GCM",
    salt: b64encode(salt), iv: b64encode(iv), data: b64encode(new Uint8Array(cipher)),
  }, null, 2);
}

async function decryptBackup(text: string, password: string): Promise<BackupPayload> {
  const parsed = JSON.parse(text) as Record<string, string>;
  if (parsed.app !== "hacklab-backup" || !parsed.salt || !parsed.iv || !parsed.data) {
    throw new Error("formato");
  }
  const key = await backupKey(password, b64decode(parsed.salt));
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: b64decode(parsed.iv).buffer as ArrayBuffer }, key, b64decode(parsed.data));
  const payload = JSON.parse(new TextDecoder().decode(plain)) as BackupPayload;
  if (payload.app !== "hacklab" || typeof payload.data !== "object" || !payload.data) {
    throw new Error("formato");
  }
  return payload;
}

/* ---------- Peças de interface compartilhadas ---------- */

export function XField({ label, value, onChange, rows = 1, placeholder, type = "text", secret = false }: {
  label: string; value: string; onChange: (v: string) => void;
  rows?: number; placeholder?: string; type?: string; secret?: boolean;
}) {
  const { maskOn } = usePrivacy();
  const cls = `glass-soft mt-1.5 w-full rounded-[16px] px-3.5 py-2.5 text-[16px] leading-6 ${secret && maskOn ? "privacy-blur" : ""}`;
  return (
    <label className="block">
      <span className="text-[13px] font-semibold" style={{ color: "var(--text2)" }}>{label}</span>
      {rows > 1
        ? <textarea aria-label={label} value={value} rows={rows} placeholder={placeholder}
            onChange={(e) => onChange(e.target.value)} className={cls} />
        : <input aria-label={label} value={value} type={type} placeholder={placeholder}
            autoCapitalize="off" autoCorrect="off" spellCheck={false}
            onChange={(e) => onChange(e.target.value)} className={cls} />}
    </label>
  );
}

export function XNote({ children, color = "#30D158" }: { children: ReactNode; color?: string }) {
  return (
    <p className="mt-4 rounded-[18px] px-4 py-3 text-[13.5px] leading-5"
      style={{ background: "var(--fill)", color: "var(--text2)", borderLeft: `3px solid ${color}` }}>
      {children}
    </p>
  );
}

export function CodeOut({ text, label }: { text: string; label: string }) {
  const { maskOn, mask } = usePrivacy();
  return (
    <div className="overflow-hidden rounded-[18px] border border-white/10 bg-[#0b0e14]">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-2">
        <span className="text-[12px] font-semibold uppercase tracking-wide text-white/50">{label}</span>
        <CopyPair text={text} label={`Copiar ${label}`} />
      </div>
      <pre className="mono max-h-[240px] overflow-y-auto whitespace-pre-wrap break-all px-4 py-3 text-[13.5px] leading-6 text-[#e6edf3]">
        {maskOn ? mask(text, true) : text}
      </pre>
    </div>
  );
}

function Seg<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: { id: T; label: string }[]; onChange: (v: T) => void;
}) {
  return (
    <div className="glass-soft seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id}
          aria-label={`${label}: ${o.label}`} onClick={() => onChange(o.id)}>{o.label}</button>
      ))}
    </div>
  );
}

/* ---------- Tela de bloqueio ---------- */

export function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const queryClient = useQueryClient();
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [shake, setShake] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const t = window.setInterval(() => setWait((w) => Math.max(0, w - 1)), 1000);
    return () => window.clearInterval(t);
  }, [wait > 0]);

  const submit = async (value: string) => {
    if (busy || wait > 0 || value.length < 4) return;
    setBusy(true); setError("");
    try {
      const res = await api.verifyPin({ pin: value });
      if (res.ok) { onUnlock(); return; }
      setPin(""); setShake((s) => s + 1);
      if (res.waitSeconds > 0) {
        setWait(res.waitSeconds);
        setError(`PIN incorreto. Por segurança, aguarde ${res.waitSeconds}s para tentar de novo.`);
      } else setError("PIN incorreto. Tente de novo.");
    } catch {
      setError("Não consegui conferir agora. Confira a conexão e tente de novo.");
    } finally { setBusy(false); }
  };

  const press = (d: string) => {
    if (busy || wait > 0) return;
    if (d === "del") { setPin((p) => p.slice(0, -1)); return; }
    if (pin.length >= 8) return;
    const next = pin + d;
    setPin(next);
    if (next.length >= 4) void submit(next);
  };

  const resetVault = async () => {
    setBusy(true);
    try {
      const res = await api.resetVault({ confirm: true });
      queryClient.setQueryData(["hacklab-state"], res);
      onUnlock();
    } catch {
      setError("Não consegui redefinir agora. Tente de novo.");
    } finally { setBusy(false); }
  };

  return (
    <div className="hacklab grid place-items-center px-4" data-theme="dark">
      <div key={shake} className="glass w-full max-w-[380px] rounded-[32px] p-6 text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-[20px] text-white"
          style={{ background: "linear-gradient(150deg,#5E5CE6,#BF5AF2)" }} aria-hidden="true">
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.8" strokeLinecap="round"><rect x="5" y="10.5" width="14" height="10" rx="2.5" />
            <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" /></svg>
        </div>
        <h1 className="mt-4 text-[22px] font-bold">HackLab bloqueado</h1>
        <p className="mt-1 text-sm leading-5" style={{ color: "var(--text2)" }}>
          Digite seu PIN de 4 a 8 números para entrar. Seus alvos continuam mascarados.
        </p>
        <div className="mt-5 flex justify-center gap-2.5" aria-label={`${pin.length} dígitos digitados`}>
          {Array.from({ length: Math.max(4, pin.length) }).map((_, i) => (
            <span key={i} className="h-3.5 w-3.5 rounded-full"
              style={{ background: i < pin.length ? "#BF5AF2" : "var(--fill)" }} />
          ))}
        </div>
        <label className="sr-only" htmlFor="vault-pin">PIN do cofre</label>
        <input id="vault-pin" value={pin} inputMode="numeric" autoComplete="off"
          type="password" aria-label="PIN do cofre"
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, "").slice(0, 8);
            setPin(v);
            if (v.length >= 4) void submit(v);
          }}
          className="glass-soft mx-auto mt-4 block w-40 rounded-full px-4 py-2.5 text-center text-[18px] tracking-[0.4em]" />
        {error && <p role="alert" className="mt-3 text-sm font-medium" style={{ color: "#FF9F0A" }}>{error}</p>}
        {wait > 0 && <p className="mt-1 text-sm" style={{ color: "var(--text2)" }}>Nova tentativa em {wait}s</p>}
        <div className="mx-auto mt-5 grid max-w-[260px] grid-cols-3 gap-2.5">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"].map((d) => (
            d === "" ? <span key="blank" /> : (
              <button key={d} type="button" disabled={busy || wait > 0}
                aria-label={d === "del" ? "Apagar dígito" : `Dígito ${d}`}
                onClick={() => press(d)}
                className="pressable glass-soft rounded-full py-3.5 text-[20px] font-semibold disabled:opacity-40">
                {d === "del" ? "⌫" : d}
              </button>
            )
          ))}
        </div>
        {!forgot ? (
          <button type="button" onClick={() => setForgot(true)}
            className="pressable mt-5 text-sm font-semibold" style={{ color: "var(--text2)" }}>
            Esqueci meu PIN
          </button>
        ) : (
          <div className="mt-5 rounded-[20px] p-4 text-left" style={{ background: "var(--fill)" }}>
            <p className="text-sm leading-5">
              Sem o PIN não há como recuperar o cofre — é assim que ele protege você.
              Redefinir <strong>apaga os dados de trabalho sensíveis</strong> (casos, dossiês,
              perfis de alvo, histórico e notas) e remove o PIN. Seu progresso de estudos fica.
            </p>
            <div className="mt-3 flex gap-2.5">
              <button type="button" onClick={() => setForgot(false)}
                className="pressable glass-soft flex-1 rounded-full py-2.5 font-semibold">Voltar</button>
              <button type="button" disabled={busy} onClick={() => void resetVault()}
                className="pressable flex-1 rounded-full py-2.5 font-semibold text-white" style={{ background: "#FF453A" }}>
                Redefinir e apagar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- Cofre: PIN, bloqueio, backup ---------- */

export function VaultSection(p: ExtrasProps) {
  const queryClient = useQueryClient();
  const { mask } = usePrivacy();
  const { state } = p;
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [pinMsg, setPinMsg] = useState("");
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [busy, setBusy] = useState(false);

  const [backupPass, setBackupPass] = useState("");
  const [includeReal, setIncludeReal] = useState(false);
  const [backupText, setBackupText] = useState("");
  const [backupMsg, setBackupMsg] = useState("");
  const [restoreText, setRestoreText] = useState("");
  const [restorePass, setRestorePass] = useState("");
  const [pendingRestore, setPendingRestore] = useState<BackupPayload | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const refresh = (res: { state: UserState }) =>
    queryClient.setQueryData(["hacklab-state"], res);

  const savePin = async () => {
    setPinMsg("");
    if (!/^\d{4,8}$/.test(newPin)) { setPinMsg("O PIN precisa ter de 4 a 8 números."); return; }
    if (newPin !== confirmPin) { setPinMsg("Os dois PINs não conferem. Digite de novo."); return; }
    setBusy(true);
    try {
      const res = await api.setPin({
        pin: newPin,
        ...(state.vault.enabled ? { currentPin } : {}),
      });
      if (res.error) setPinMsg(res.error);
      else {
        refresh(res); p.onPinSet();
        setCurrentPin(""); setNewPin(""); setConfirmPin("");
        setPinMsg(state.vault.enabled ? "PIN alterado." : "PIN criado. O app vai pedir o PIN ao abrir.");
      }
    } catch { setPinMsg("Não consegui salvar o PIN agora. Tente de novo."); }
    finally { setBusy(false); }
  };

  const removePin = async () => {
    setBusy(true); setPinMsg("");
    try {
      const res = await api.removePin({ currentPin });
      if (res.error) setPinMsg(res.error);
      else {
        refresh(res); setConfirmRemove(false); setCurrentPin("");
        setPinMsg("PIN removido. O app abre direto, sem trava.");
      }
    } catch { setPinMsg("Não consegui remover agora. Tente de novo."); }
    finally { setBusy(false); }
  };

  const makeBackup = async () => {
    setBackupMsg("");
    if (backupPass.length < 8) {
      setBackupMsg("Use uma senha de backup com pelo menos 8 caracteres. Ela nunca sai do aparelho nem fica salva.");
      return;
    }
    if (!crypto?.subtle) {
      setBackupMsg("Este aparelho/navegador não liberou a criptografia local aqui. Tente abrir o app no navegador atualizado.");
      return;
    }
    setBusy(true);
    try {
      const data: Record<string, unknown> = {};
      BACKUP_FIELDS.forEach((f) => { data[f] = state[f]; });
      let payloadData = data;
      if (!includeReal) {
        payloadData = JSON.parse(mask(JSON.stringify(data), true)) as Record<string, unknown>;
      }
      const text = await encryptBackup({
        app: "hacklab", version: 1, exportedAt: new Date().toISOString(),
        includesRealTargets: includeReal, data: payloadData,
      }, backupPass);
      setBackupText(text);
      downloadFile("hacklab-backup-criptografado.json",
        new Blob([text], { type: "application/json" }));
      setBackupMsg(includeReal
        ? "Backup gerado COM valores reais de alvo (criptografado). Guarde o arquivo e a senha em lugares separados."
        : "Backup gerado com alvos mascarados e criptografado com a sua senha.");
    } catch { setBackupMsg("Não consegui gerar o backup agora. Tente de novo."); }
    finally { setBusy(false); }
  };

  const openRestore = async () => {
    setBackupMsg(""); setPendingRestore(null);
    if (!restoreText.trim()) { setBackupMsg("Cole o texto do backup ou escolha o arquivo."); return; }
    setBusy(true);
    try {
      const payload = await decryptBackup(restoreText.trim(), restorePass);
      setPendingRestore(payload);
    } catch {
      setBackupMsg("Não abriu: senha errada ou arquivo de backup inválido. Confira e tente de novo — nada foi alterado.");
    } finally { setBusy(false); }
  };

  const applyRestore = () => {
    if (!pendingRestore) return;
    const patch: Record<string, unknown> = {};
    BACKUP_FIELDS.forEach((f) => {
      if (f in pendingRestore.data) patch[f] = pendingRestore.data[f];
    });
    p.patch(patch as Partial<UserState>);
    setPendingRestore(null); setRestoreText(""); setRestorePass("");
    setBackupMsg("Backup restaurado. Confira seus casos, dossiês e progresso.");
  };

  const summary = pendingRestore ? (() => {
    const d = pendingRestore.data;
    const count = (k: string) => Array.isArray(d[k]) ? (d[k] as unknown[]).length : 0;
    return `${count("lessonsDone")} lições · ${count("cases")} casos · ${count("dossiers")} dossiês · ` +
      `${count("targetProfiles")} perfis · ${count("promptHistory")} prompts no histórico · ` +
      `${count("ctfs")} CTFs. Exportado em ${new Date(pendingRestore.exportedAt).toLocaleString("pt-BR")}. ` +
      (pendingRestore.includesRealTargets
        ? "Este backup contém valores reais de alvo."
        : "Este backup foi exportado com alvos mascarados.");
  })() : "";

  return (
    <div>
      <p className="text-[15px] leading-6" style={{ color: "var(--text2)" }}>
        Trava com PIN, bloqueio automático e backup criptografado dos seus dados.
        O PIN é guardado só como hash com salt no servidor — nunca em texto puro,
        e nunca aparece na tela. <PrivacyNote />
      </p>

      <h3 className="mt-6 font-bold">{state.vault.enabled ? "PIN do cofre (ativo)" : "Criar PIN do cofre"}</h3>
      <div className="mt-3 space-y-3.5">
        {state.vault.enabled && (
          <XField label="PIN atual" type="password" value={currentPin}
            onChange={(v) => setCurrentPin(v.replace(/\D/g, "").slice(0, 8))}
            placeholder="••••" />
        )}
        <div className="grid grid-cols-2 gap-3">
          <XField label={state.vault.enabled ? "Novo PIN (4 a 8 números)" : "PIN (4 a 8 números)"}
            type="password" value={newPin}
            onChange={(v) => setNewPin(v.replace(/\D/g, "").slice(0, 8))} placeholder="••••" />
          <XField label="Repita o PIN" type="password" value={confirmPin}
            onChange={(v) => setConfirmPin(v.replace(/\D/g, "").slice(0, 8))} placeholder="••••" />
        </div>
      </div>
      <button type="button" disabled={busy} onClick={() => void savePin()}
        className="pressable mt-4 w-full rounded-full py-3 font-semibold text-white" style={{ background: "#5E5CE6" }}>
        {state.vault.enabled ? "Alterar PIN" : "Ativar trava com PIN"}
      </button>
      {pinMsg && <p role="status" className="mt-2 text-sm font-medium" style={{ color: "var(--text2)" }}>{pinMsg}</p>}
      <XNote color="#FF9F0A">
        Guarde o PIN fora do app. Se esquecer, a única saída é redefinir o cofre,
        e isso apaga casos, dossiês, perfis, histórico e notas. Não existe recuperação
        escondida — é essa a proteção.
      </XNote>

      {state.vault.enabled && (
        <>
          <h3 className="mt-6 font-bold">Bloqueio automático</h3>
          <p className="mt-1 text-sm leading-5" style={{ color: "var(--text2)" }}>
            Ao sair do app ou ficar sem tocar, ele pede o PIN de novo depois de:
          </p>
          <div className="mt-2.5">
            <Seg label="Bloqueio automático" value={state.vault.autoLock}
              options={[
                { id: "imediato", label: "Imediato" }, { id: "1m", label: "1 min" },
                { id: "5m", label: "5 min" }, { id: "nunca", label: "Nunca" },
              ]}
              onChange={(v) => {
                void api.setAutoLock({ autoLock: v }).then(refresh)
                  .catch(() => setPinMsg("Não consegui salvar o bloqueio automático."));
              }} />
          </div>
          <button type="button" onClick={p.onLockNow}
            className="pressable glass-soft mt-3.5 w-full rounded-full py-3 font-semibold">
            Bloquear agora
          </button>
          {!confirmRemove ? (
            <button type="button" onClick={() => setConfirmRemove(true)}
              className="pressable mt-2 w-full rounded-full py-2.5 text-sm font-semibold" style={{ color: "#FF453A" }}>
              Remover PIN
            </button>
          ) : (
            <div className="mt-3 flex gap-2.5">
              <button type="button" onClick={() => setConfirmRemove(false)}
                className="pressable glass-soft flex-1 rounded-full py-2.5 font-semibold">Cancelar</button>
              <button type="button" disabled={busy} onClick={() => void removePin()}
                className="pressable flex-1 rounded-full py-2.5 font-semibold text-white" style={{ background: "#FF453A" }}>
                Remover com o PIN atual
              </button>
            </div>
          )}
        </>
      )}

      <h3 className="mt-7 font-bold">Backup criptografado</h3>
      <p className="mt-1 text-sm leading-5" style={{ color: "var(--text2)" }}>
        Progresso, favoritos, notas, casos, dossiês, CTFs e histórico num arquivo
        protegido por senha (AES-256-GCM). A senha nunca sai do aparelho nem fica salva.
      </p>
      <div className="mt-3 space-y-3.5">
        <XField label="Senha do backup (mínimo 8 caracteres)" type="password"
          value={backupPass} onChange={setBackupPass} placeholder="Senha só sua" />
        <label className="flex items-start gap-3 rounded-[18px] px-4 py-3" style={{ background: "var(--fill)" }}>
          <input type="checkbox" checked={includeReal} aria-label="Incluir valores reais de alvo no backup"
            onChange={(e) => setIncludeReal(e.target.checked)} className="mt-1 h-5 w-5 flex-none" />
          <span className="text-sm leading-5">
            <strong>Incluir valores reais de alvo</strong> (IP/domínio de verdade).
            Desmarcado, o backup sai mascarado — mais seguro para guardar e compartilhar,
            mas os alvos restaurados virão mascarados.
          </span>
        </label>
      </div>
      <button type="button" disabled={busy} onClick={() => void makeBackup()}
        className="pressable mt-4 w-full rounded-full py-3 font-semibold text-white" style={{ background: "#0A84FF" }}>
        Gerar e baixar backup criptografado
      </button>
      {backupText && (
        <div className="mt-3">
          <CodeOut text={backupText} label="Texto do backup (criptografado)" />
        </div>
      )}

      <h3 className="mt-7 font-bold">Restaurar backup</h3>
      <div className="mt-3 space-y-3.5">
        <XField label="Cole o texto do backup" rows={4} value={restoreText}
          onChange={setRestoreText} placeholder='{"app":"hacklab-backup",...}' />
        <input ref={fileRef} type="file" accept=".json,.txt,application/json,text/plain"
          aria-label="Escolher arquivo de backup" className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void file.text().then(setRestoreText);
          }} />
        <button type="button" onClick={() => fileRef.current?.click()}
          className="pressable glass-soft w-full rounded-full py-2.5 font-semibold">
          Escolher arquivo de backup
        </button>
        <XField label="Senha do backup" type="password" value={restorePass}
          onChange={setRestorePass} placeholder="Senha usada na exportação" />
      </div>
      <button type="button" disabled={busy} onClick={() => void openRestore()}
        className="pressable mt-4 w-full rounded-full py-3 font-semibold text-white" style={{ background: "#30D158" }}>
        Abrir backup com a senha
      </button>
      {pendingRestore && (
        <div className="mt-4 rounded-[20px] p-4" style={{ background: "var(--fill)" }}>
          <p className="font-bold">Restaurar este backup?</p>
          <p className="mt-1 text-sm leading-5" style={{ color: "var(--text2)" }}>
            {summary} Restaurar substitui os dados atuais pelos do backup.
          </p>
          <div className="mt-3 flex gap-2.5">
            <button type="button" onClick={() => setPendingRestore(null)}
              className="pressable glass-soft flex-1 rounded-full py-2.5 font-semibold">Cancelar</button>
            <button type="button" onClick={applyRestore}
              className="pressable flex-1 rounded-full py-2.5 font-semibold text-white" style={{ background: "#FF9F0A" }}>
              Restaurar de vez
            </button>
          </div>
        </div>
      )}
      {backupMsg && <p role="status" className="mt-3 text-sm font-medium" style={{ color: "var(--text2)" }}>{backupMsg}</p>}
    </div>
  );
}

/* ---------- Versão independente ---------- */

export function SourceDownloadSection() {
  return (
    <div>
      <p className="text-[15px] leading-6" style={{ color: "var(--text2)" }}>
        Esta é a versão independente do HackLab, pronta para publicar na Vercel.
        Ela não depende de backend, banco externo ou integração com outra
        plataforma.
      </p>
      <XNote color="#30D158">
        Seus dados ficam salvos somente neste navegador e neste aparelho.
        Para trocar de aparelho ou guardar uma cópia, use o backup criptografado
        do Cofre.
      </XNote>
      <div className="mt-4 rounded-[20px] p-4" style={{ background: "var(--fill)" }}>
        <p className="font-bold">Como seus dados funcionam aqui</p>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-5" style={{ color: "var(--text2)" }}>
          <li>Progresso, casos, dossiês, perfis e histórico ficam no navegador.</li>
          <li>Limpar os dados do site no navegador apaga essas informações.</li>
          <li>O PIN é uma trava local do app; ele não substitui a senha do aparelho.</li>
          <li>Faça backup criptografado antes de trocar de celular ou navegador.</li>
        </ul>
      </div>
    </div>
  );
}

/* ---------- Área de Casos ---------- */

export function buildCaseReport(c: CaseItem, profileLabel: string): string {
  const counts: Record<string, number> = { "Crítica": 0, "Alta": 0, "Média": 0, "Baixa": 0 };
  c.findings.forEach((f) => { counts[f.severity] = (counts[f.severity] ?? 0) + 1; });
  const kindLabel = { pentest: "Teste de Penetração", osint: "Investigação OSINT", incidente: "Resposta a Incidente", estudo: "Estudo de Caso" }[c.kind];
  const lines: string[] = [
    "DOCUMENTO CONFIDENCIAL", "", `${kindLabel} — ${c.name || "Caso sem nome"}`,
    `Alvo/perfil: ${profileLabel || "laboratório"}`, `Status: ${c.status}`,
    c.deadline ? `Prazo: ${c.deadline}` : "", "",
    "© Todos os direitos reservados. Documento confidencial, produzido a partir de",
    "atividades autorizadas em ambiente controlado.", "",
    "1. ESCOPO E AUTORIZAÇÃO", c.scope || "—", "",
    "2. SUMÁRIO EXECUTIVO",
    `Achados: ${c.findings.length} (Crítica: ${counts["Crítica"]} | Alta: ${counts["Alta"]} | Média: ${counts["Média"]} | Baixa: ${counts["Baixa"]})`,
    `Evidências registradas: ${c.evidence.length} · Tarefas concluídas: ${c.tasks.filter((t) => t.done).length}/${c.tasks.length}`,
    "", "Principais descobertas:",
  ];
  c.findings.forEach((f, i) => lines.push(`${i + 1}. [${f.severity}] ${f.title}`));
  lines.push("", "3. LINHA DO TEMPO");
  if (c.timeline.length === 0) lines.push("—");
  c.timeline.forEach((e) => lines.push(`- ${e.when || "sem data"} — ${e.title}${e.detail ? `: ${e.detail}` : ""}`));
  lines.push("", "4. ACHADOS E EVIDÊNCIAS");
  c.findings.forEach((f, i) => {
    lines.push("", `Achado ${i + 1} — ${f.title}`, `Severidade: ${f.severity}`,
      `CVSS v3.1: ${f.cvss || "—"} ${f.vector ? `(${f.vector})` : ""}`,
      `Descrição: ${f.description}`, `Evidência: ${f.evidence}`,
      `Impacto: ${f.impact}`, "Recomendações:", f.recommendations);
  });
  lines.push("", "5. ÍNDICE DE EVIDÊNCIAS", "Código | Tipo | Data/hora | Localização | Hash");
  c.evidence.forEach((e) => lines.push(
    `${e.code || "EV-??"} | ${e.type || "Registro"} | ${e.when || "—"} | ${e.location || "—"} | ${e.hash || "—"}`));
  lines.push("", "6. NOTAS DO CASO", c.notes || "—", "",
    "7. PROMPTS E COMANDOS UTILIZADOS");
  if (c.usedItems.length === 0) lines.push("—");
  c.usedItems.forEach((u) => lines.push(`- ${u}`));
  lines.push("", "Modelo baseado no Estudo de Caso da Especialização Red Team — Hackers do Bem, de Juliana Ramos (2025).");
  return lines.join("\n");
}

const CASE_KINDS = [
  { id: "pentest", label: "Pentest" }, { id: "osint", label: "OSINT" },
  { id: "incidente", label: "Incidente" }, { id: "estudo", label: "Estudo" },
] as const;
const CASE_STATUS = ["aberto", "em andamento", "aguardando", "concluído", "arquivado"] as const;

export function CasesSection(p: ExtrasProps) {
  const { mask } = usePrivacy();
  const { state } = p;
  const [query, setQuery] = useState(() => takePendingQuery());
  const [kindFilter, setKindFilter] = useState<string>("todos");
  const [statusFilter, setStatusFilter] = useState<string>("todos");
  const [openId, setOpenId] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [newTask, setNewTask] = useState("");
  const [newUsed, setNewUsed] = useState("");

  const q = normalize(query.trim());
  const cases = state.cases.filter((c) => {
    if (kindFilter !== "todos" && c.kind !== kindFilter) return false;
    if (statusFilter !== "todos" && c.status !== statusFilter) return false;
    if (!q) return true;
    return normalize(`${c.name} ${c.kind} ${c.status} ${c.scope}`).includes(q);
  });
  const current = state.cases.find((c) => c.id === openId);

  const saveCase = (next: CaseItem) => {
    const stamped = { ...next, updatedAt: Date.now() };
    p.patch({
      cases: state.cases.some((c) => c.id === next.id)
        ? state.cases.map((c) => (c.id === next.id ? stamped : c))
        : [stamped, ...state.cases],
    });
  };
  const create = (kind: CaseItem["kind"]) => {
    const profile = state.targetProfiles.find((x) => x.id === state.activeProfileId);
    const c: CaseItem = {
      id: uid("caso"), name: "", kind, status: "aberto",
      profileId: profile?.id ?? "", scope: "", deadline: "",
      tasks: [
        { id: uid("t"), label: "Confirmar escopo e autorização por escrito", done: false },
        { id: uid("t"), label: "Registrar evidências numeradas com data/hora", done: false },
        { id: uid("t"), label: "Gerar dossiê no modelo e revisar mascaramento", done: false },
      ],
      evidence: [], timeline: [{
        id: uid("e"), when: new Date().toLocaleString("pt-BR"),
        title: "Caso criado", detail: "",
      }],
      notes: "", usedItems: [], findings: [],
      createdAt: Date.now(), updatedAt: Date.now(),
    };
    saveCase(c); setOpenId(c.id); setPreview(null);
  };

  if (!current) {
    return (
      <div>
        <p className="text-[15px] leading-6" style={{ color: "var(--text2)" }}>
          Cada trabalho vira um caso: alvo mascarado, tarefas, evidências numeradas,
          linha do tempo, achados e o dossiê no seu modelo — tudo ligado e salvo.
        </p>
        <div className="mt-4 grid grid-cols-4 gap-2">
          {CASE_KINDS.map((k) => (
            <button key={k.id} type="button" onClick={() => create(k.id)}
              aria-label={`Novo caso de ${k.label}`}
              className="pressable glass-soft rounded-full py-2.5 text-sm font-semibold">
              + {k.label}
            </button>
          ))}
        </div>
        <label className="glass-soft mt-4 flex items-center gap-2.5 rounded-full px-4 py-3">
          <span style={{ color: "var(--text2)" }} aria-hidden="true">⌕</span>
          <input value={query} onChange={(e) => setQuery(e.target.value)}
            aria-label="Buscar casos" placeholder="Buscar caso pelo nome, tipo ou escopo…"
            className="min-w-0 flex-1 bg-transparent text-[16px]" />
        </label>
        <div className="no-scrollbar -mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Filtrar casos">
          {[{ id: "todos", label: "Todos" }, ...CASE_KINDS].map((k) => (
            <button key={k.id} type="button" aria-pressed={kindFilter === k.id}
              aria-label={`Filtrar por ${k.label}`} onClick={() => setKindFilter(k.id)}
              className="chip pressable glass-soft"
              style={kindFilter === k.id ? { background: "#0A84FF", color: "#fff" } : { color: "var(--text2)" }}>
              {k.label}
            </button>
          ))}
          {CASE_STATUS.map((s) => (
            <button key={s} type="button" aria-pressed={statusFilter === s}
              aria-label={`Filtrar status ${s}`}
              onClick={() => setStatusFilter(statusFilter === s ? "todos" : s)}
              className="chip pressable glass-soft"
              style={statusFilter === s ? { background: "#FF9F0A", color: "#fff" } : { color: "var(--text2)" }}>
              {s}
            </button>
          ))}
        </div>
        <div className="mt-4 space-y-6">
          {cases.length === 0 && (
            <p className="glass-soft rounded-[24px] p-6 text-center text-sm leading-6" style={{ color: "var(--text2)" }}>
              {state.cases.length === 0
                ? "Nenhum caso ainda. Crie o primeiro acima — pode ser um estudo em laboratório."
                : "Nenhum caso com esse filtro. Limpe a busca ou troque o filtro."}
            </p>
          )}
          {([
            { label: "Red Team", items: cases.filter((c) => c.kind === "pentest") },
            { label: "Blue Team / Incidente", items: cases.filter((c) => c.kind === "incidente" && !/artex|agente de ia|defesa contra ia/i.test(c.name)) },
            { label: "Defesa contra IA", items: cases.filter((c) => c.kind === "incidente" && /artex|agente de ia|defesa contra ia/i.test(c.name)) },
            { label: "OSINT", items: cases.filter((c) => c.kind === "osint") },
            { label: "Estudo", items: cases.filter((c) => c.kind === "estudo") },
          ]).filter((g) => g.items.length > 0).map((g) => (
            <div key={g.label}>
              <h3 className="section-label">{g.label} ({g.items.length})</h3>
              <div className="space-y-3">
          {g.items.map((c) => {
            const profile = state.targetProfiles.find((x) => x.id === c.profileId);
            return (
              <button key={c.id} type="button" onClick={() => { setOpenId(c.id); setPreview(null); }}
                aria-label={`Abrir caso ${mask(c.name || "sem nome", true)}`}
                className="pressable glass-soft w-full rounded-[24px] p-4 text-left">
                <span className="flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate font-bold">{mask(c.name || "Caso sem nome", true)}</span>
                  <span className="chip flex-none" style={{ background: "var(--fill)", color: "var(--text2)" }}>
                    {c.status}
                  </span>
                </span>
                <span className="mt-1 block text-[13px] leading-5" style={{ color: "var(--text2)" }}>
                  {CASE_KINDS.find((k) => k.id === c.kind)?.label} · alvo: {mask(profile?.label ?? "laboratório", true)}
                  {c.deadline ? ` · prazo ${c.deadline}` : ""} · {c.evidence.length} evidências · {c.findings.length} achados
                  · tarefas {c.tasks.filter((t) => t.done).length}/{c.tasks.length}
                </span>
              </button>
            );
          })}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const set = (patch: Partial<CaseItem>) => saveCase({ ...current, ...patch });
  const profile = state.targetProfiles.find((x) => x.id === current.profileId);
  const linkedCtfs = state.ctfs.filter((x) => x.caseId === current.id);
  const report = buildCaseReport(current, profile?.label ?? "laboratório");

  return (
    <div>
      <button type="button" onClick={() => { setOpenId(null); setPreview(null); }}
        aria-label="Voltar para a lista de casos"
        className="pressable glass-soft rounded-full px-4 py-2 text-sm font-semibold" style={{ color: "var(--text2)" }}>
        ‹ Casos
      </button>
      <div className="mt-4 space-y-3.5">
        <XField secret label="Nome do caso" value={current.name}
          onChange={(v) => set({ name: v })} placeholder="Ex.: Laboratório web — estudo 1" />
        <div>
          <span className="text-[13px] font-semibold" style={{ color: "var(--text2)" }}>Tipo</span>
          <div className="mt-1.5">
            <Seg label="Tipo do caso" value={current.kind}
              options={CASE_KINDS.map((k) => ({ id: k.id, label: k.label }))}
              onChange={(v) => set({ kind: v })} />
          </div>
        </div>
        <div>
          <span className="text-[13px] font-semibold" style={{ color: "var(--text2)" }}>Status</span>
          <div className="no-scrollbar -mx-1 mt-1.5 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Status do caso">
            {CASE_STATUS.map((s) => (
              <button key={s} type="button" aria-pressed={current.status === s}
                aria-label={`Status ${s}`} onClick={() => set({ status: s })}
                className="chip pressable glass-soft"
                style={current.status === s ? { background: "#30D158", color: "#fff" } : { color: "var(--text2)" }}>
                {s}
              </button>
            ))}
          </div>
        </div>
        <label className="block">
          <span className="text-[13px] font-semibold" style={{ color: "var(--text2)" }}>
            Alvo (perfil salvo, mascarado na tela)
          </span>
          <select aria-label="Perfil de alvo do caso" value={current.profileId}
            onChange={(e) => set({ profileId: e.target.value })}
            className="glass-soft mt-1.5 w-full rounded-[16px] px-3.5 py-3 text-[16px]">
            <option value="">Laboratório (sem perfil)</option>
            {state.targetProfiles.map((prof) => (
              <option key={prof.id} value={prof.id}>{mask(prof.label, true)} · {prof.type}</option>
            ))}
          </select>
        </label>
        <XField secret label="Escopo e autorização" rows={3} value={current.scope}
          onChange={(v) => set({ scope: v })}
          placeholder="O que pode ser testado, janela, limites e quem autorizou" />
        <XField label="Prazo" value={current.deadline} onChange={(v) => set({ deadline: v })}
          placeholder="Ex.: 20/12/2026" />
      </div>

      <h3 className="mt-7 font-bold">Tarefas ({current.tasks.filter((t) => t.done).length}/{current.tasks.length})</h3>
      <div className="glass-soft group-list mt-2.5">
        {current.tasks.map((t) => (
          <div key={t.id} className="row-sep flex items-center gap-3 px-4 py-3">
            <button type="button" aria-pressed={t.done}
              aria-label={`${t.done ? "Desmarcar" : "Marcar"} tarefa: ${mask(t.label, true)}`}
              onClick={() => set({ tasks: current.tasks.map((x) => x.id === t.id ? { ...x, done: !x.done } : x) })}
              className="grid h-7 w-7 flex-none place-items-center rounded-full border-2 text-white"
              style={t.done
                ? { background: "#30D158", borderColor: "#30D158" }
                : { borderColor: "var(--text3)", color: "transparent" }}>
              ✓
            </button>
            <span className="min-w-0 flex-1 text-[15px] leading-5"
              style={t.done ? { color: "var(--text2)", textDecoration: "line-through" } : undefined}>
              {mask(t.label, true)}
            </span>
            <button type="button" aria-label={`Apagar tarefa ${mask(t.label, true)}`}
              onClick={() => set({ tasks: current.tasks.filter((x) => x.id !== t.id) })}
              className="pressable flex-none text-sm font-semibold" style={{ color: "#FF453A" }}>Apagar</button>
          </div>
        ))}
      </div>
      <div className="mt-3 flex gap-2.5">
        <input value={newTask} onChange={(e) => setNewTask(e.target.value)}
          aria-label="Nova tarefa do caso" placeholder="Nova tarefa…"
          className="glass-soft min-w-0 flex-1 rounded-full px-4 py-2.5 text-[16px]" />
        <button type="button" aria-label="Adicionar tarefa"
          onClick={() => {
            if (!newTask.trim()) return;
            set({ tasks: [...current.tasks, { id: uid("t"), label: newTask.trim(), done: false }] });
            setNewTask("");
          }}
          className="pressable flex-none rounded-full px-5 py-2.5 font-semibold text-white" style={{ background: "#0A84FF" }}>
          Adicionar
        </button>
      </div>

      <h3 className="mt-7 font-bold">Evidências numeradas ({current.evidence.length})</h3>
      <div className="mt-2.5 space-y-3">
        {current.evidence.map((e, i) => (
          <div key={e.id} className="glass-soft rounded-[22px] p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="font-bold">{e.code || `EV-${String(i + 1).padStart(2, "0")}`}</p>
              <button type="button" aria-label={`Apagar evidência ${e.code}`}
                onClick={() => set({ evidence: current.evidence.filter((x) => x.id !== e.id) })}
                className="pressable text-sm font-semibold" style={{ color: "#FF453A" }}>Apagar</button>
            </div>
            <div className="mt-3 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <XField label="Tipo" value={e.type} placeholder="Print mascarado / log / saída"
                  onChange={(v) => set({ evidence: current.evidence.map((x) => x.id === e.id ? { ...x, type: v } : x) })} />
                <XField label="Data/hora" value={e.when} placeholder="13/12/2026 22:10"
                  onChange={(v) => set({ evidence: current.evidence.map((x) => x.id === e.id ? { ...x, when: v } : x) })} />
              </div>
              <XField secret label="Localização (mascarada na tela)" value={e.location}
                placeholder="Onde está guardada / seção do relatório"
                onChange={(v) => set({ evidence: current.evidence.map((x) => x.id === e.id ? { ...x, location: v } : x) })} />
              <XField secret label="Descrição" rows={2} value={e.description}
                onChange={(v) => set({ evidence: current.evidence.map((x) => x.id === e.id ? { ...x, description: v } : x) })} />
              <XField label="Hash (opcional)" value={e.hash} placeholder="SHA-256 do arquivo"
                onChange={(v) => set({ evidence: current.evidence.map((x) => x.id === e.id ? { ...x, hash: v } : x) })} />
              <button type="button" aria-label={`Gerar hash da descrição da evidência ${e.code}`}
                onClick={() => {
                  void crypto.subtle.digest("SHA-256", new TextEncoder().encode(e.description))
                    .then((buf) => {
                      const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
                      set({ evidence: current.evidence.map((x) => x.id === e.id ? { ...x, hash: hex } : x) });
                    }).catch(() => undefined);
                }}
                className="pressable glass-soft rounded-full px-4 py-2 text-sm font-semibold">
                Gerar SHA-256 da descrição
              </button>
            </div>
          </div>
        ))}
      </div>
      <button type="button" aria-label="Adicionar evidência ao caso"
        onClick={() => set({
          evidence: [...current.evidence, {
            id: uid("ev"), code: `EV-${String(current.evidence.length + 1).padStart(2, "0")}`,
            type: "", location: "", when: new Date().toLocaleString("pt-BR"),
            description: "", hash: "",
          }],
        })}
        className="pressable glass-soft mt-3 w-full rounded-full py-3 font-semibold">
        + Adicionar evidência
      </button>

      <h3 className="mt-7 font-bold">Linha do tempo ({current.timeline.length})</h3>
      <div className="mt-2.5 space-y-3">
        {current.timeline.map((e) => (
          <div key={e.id} className="glass-soft rounded-[22px] p-4">
            <div className="grid grid-cols-[1fr_auto] items-start gap-3">
              <div className="space-y-3">
                <XField label="Quando" value={e.when}
                  onChange={(v) => set({ timeline: current.timeline.map((x) => x.id === e.id ? { ...x, when: v } : x) })} />
                <XField secret label="Evento" value={e.title}
                  onChange={(v) => set({ timeline: current.timeline.map((x) => x.id === e.id ? { ...x, title: v } : x) })} />
                <XField secret label="Detalhe" rows={2} value={e.detail}
                  onChange={(v) => set({ timeline: current.timeline.map((x) => x.id === e.id ? { ...x, detail: v } : x) })} />
              </div>
              <button type="button" aria-label={`Apagar evento ${mask(e.title, true)}`}
                onClick={() => set({ timeline: current.timeline.filter((x) => x.id !== e.id) })}
                className="pressable text-sm font-semibold" style={{ color: "#FF453A" }}>Apagar</button>
            </div>
          </div>
        ))}
      </div>
      <button type="button" aria-label="Adicionar evento à linha do tempo"
        onClick={() => set({
          timeline: [...current.timeline, {
            id: uid("e"), when: new Date().toLocaleString("pt-BR"), title: "", detail: "",
          }],
        })}
        className="pressable glass-soft mt-3 w-full rounded-full py-3 font-semibold">
        + Adicionar evento
      </button>

      <h3 className="mt-7 font-bold">Achados ({current.findings.length})</h3>
      <div className="mt-2.5 space-y-3">
        {current.findings.map((f, i) => (
          <div key={f.id} className="glass-soft rounded-[22px] p-4">
            <div className="flex items-center justify-between">
              <p className="font-bold">Achado {i + 1}</p>
              <button type="button" aria-label={`Apagar achado ${i + 1}`}
                onClick={() => set({ findings: current.findings.filter((x) => x.id !== f.id) })}
                className="pressable text-sm font-semibold" style={{ color: "#FF453A" }}>Apagar</button>
            </div>
            <div className="mt-3 space-y-3">
              <XField secret label="Título" value={f.title}
                onChange={(v) => set({ findings: current.findings.map((x) => x.id === f.id ? { ...x, title: v } : x) })} />
              <Seg label={`Severidade do achado ${i + 1}`} value={f.severity}
                options={(["Crítica", "Alta", "Média", "Baixa"] as const).map((s) => ({ id: s, label: s }))}
                onChange={(v) => set({ findings: current.findings.map((x) => x.id === f.id ? { ...x, severity: v } : x) })} />
              <div className="grid grid-cols-2 gap-3">
                <XField label="CVSS (nota)" value={f.cvss} placeholder="7.5"
                  onChange={(v) => set({ findings: current.findings.map((x) => x.id === f.id ? { ...x, cvss: v } : x) })} />
                <XField label="Vetor CVSS" value={f.vector} placeholder="CVSS:3.1/AV:N/..."
                  onChange={(v) => set({ findings: current.findings.map((x) => x.id === f.id ? { ...x, vector: v } : x) })} />
              </div>
              <XField secret label="Descrição" rows={2} value={f.description}
                onChange={(v) => set({ findings: current.findings.map((x) => x.id === f.id ? { ...x, description: v } : x) })} />
              <XField secret label="Evidência (código EV e resumo mascarado)" rows={2} value={f.evidence}
                onChange={(v) => set({ findings: current.findings.map((x) => x.id === f.id ? { ...x, evidence: v } : x) })} />
              <XField secret label="Impacto" rows={2} value={f.impact}
                onChange={(v) => set({ findings: current.findings.map((x) => x.id === f.id ? { ...x, impact: v } : x) })} />
              <XField label="Recomendações" rows={2} value={f.recommendations}
                onChange={(v) => set({ findings: current.findings.map((x) => x.id === f.id ? { ...x, recommendations: v } : x) })} />
            </div>
          </div>
        ))}
      </div>
      <button type="button" aria-label="Adicionar achado ao caso"
        onClick={() => set({
          findings: [...current.findings, {
            id: uid("f"), title: "", severity: "Média" as const, cvss: "", vector: "",
            description: "", evidence: "", impact: "", recommendations: "",
            evidenceType: "", evidenceLocation: "",
          }],
        })}
        className="pressable glass-soft mt-3 w-full rounded-full py-3 font-semibold">
        + Adicionar achado
      </button>

      <h3 className="mt-7 font-bold">Prompts e comandos usados</h3>
      <div className="mt-2.5 flex flex-wrap gap-2.5">
        <button type="button" onClick={() => p.openUtility("estudio")}
          className="pressable rounded-full px-4 py-2.5 text-sm font-semibold text-white" style={{ background: "#BF5AF2" }}>
          Abrir Estúdio de Prompts
        </button>
        <button type="button" onClick={p.goBank}
          className="pressable glass-soft rounded-full px-4 py-2.5 text-sm font-semibold">
          Abrir Banco de prompts
        </button>
      </div>
      {state.promptHistory.length > 0 && (
        <div className="mt-3 space-y-2">
          <p className="text-[13px] font-semibold" style={{ color: "var(--text2)" }}>
            Adicionar do histórico (só o título, sem mostrar alvo):
          </p>
          {state.promptHistory.slice(0, 5).map((h) => (
            <button key={h.id} type="button"
              aria-label={`Adicionar prompt ${mask(h.title, true)} ao caso`}
              onClick={() => set({ usedItems: [...current.usedItems, h.title] })}
              className="pressable glass-soft block w-full rounded-[16px] px-4 py-2.5 text-left text-sm font-medium">
              + {mask(h.title, true)} · {h.variant}
            </button>
          ))}
        </div>
      )}
      <div className="mt-3 flex gap-2.5">
        <input value={newUsed} onChange={(e) => setNewUsed(e.target.value)}
          aria-label="Registrar prompt ou comando usado" placeholder="Registrar comando/prompt usado…"
          className="glass-soft min-w-0 flex-1 rounded-full px-4 py-2.5 text-[16px]" />
        <button type="button" aria-label="Registrar item usado"
          onClick={() => {
            if (!newUsed.trim()) return;
            set({ usedItems: [...current.usedItems, newUsed.trim()] });
            setNewUsed("");
          }}
          className="pressable flex-none rounded-full px-5 py-2.5 font-semibold text-white" style={{ background: "#0A84FF" }}>
          Registrar
        </button>
      </div>
      {current.usedItems.length > 0 && (
        <ul className="mt-3 space-y-2">
          {current.usedItems.map((u, i) => (
            <li key={`${u}-${i}`} className="flex items-center gap-3 rounded-[16px] px-4 py-2.5" style={{ background: "var(--fill)" }}>
              <span className="min-w-0 flex-1 text-sm leading-5">{mask(u, true)}</span>
              <button type="button" aria-label={`Remover item usado ${i + 1}`}
                onClick={() => set({ usedItems: current.usedItems.filter((_, x) => x !== i) })}
                className="pressable flex-none text-sm font-semibold" style={{ color: "#FF453A" }}>Remover</button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-6">
        <XField secret label="Notas do caso" rows={4} value={current.notes}
          onChange={(v) => set({ notes: v })}
          placeholder="Fato separado de inferência, decisões, próximos passos…" />
      </div>
      {linkedCtfs.length > 0 && (
        <p className="mt-3 text-sm" style={{ color: "var(--text2)" }}>
          CTFs ligados a este caso: {linkedCtfs.map((x) => mask(x.name, true)).join(", ")}
        </p>
      )}

      <button type="button" onClick={() => setPreview(report)}
        className="pressable mt-7 w-full rounded-full py-3.5 text-[17px] font-semibold text-white"
        style={{ background: "#FF9F0A", boxShadow: "0 10px 26px rgba(255,159,10,.38)" }}>
        Gerar dossiê do caso
      </button>
      <button type="button" onClick={() => p.createDossierFromCase(current)}
        className="pressable glass-soft mt-2.5 w-full rounded-full py-3 font-semibold">
        Enviar achados para o Montador de Dossiê
      </button>
      {preview && (
        <div className="mt-5">
          <CodeOut text={preview} label="Dossiê do caso (prévia mascarada)" />
          <div className="mt-3">
            <PdfButtons title={current.name || "Dossiê do caso"} text={preview} fileBase="hacklab-caso" />
          </div>
        </div>
      )}

      {!confirmDelete ? (
        <button type="button" onClick={() => setConfirmDelete(true)}
          className="pressable mt-6 w-full rounded-full py-2.5 text-sm font-semibold" style={{ color: "#FF453A" }}>
          Apagar este caso
        </button>
      ) : (
        <div className="mt-6 flex gap-2.5">
          <button type="button" onClick={() => setConfirmDelete(false)}
            className="pressable glass-soft flex-1 rounded-full py-2.5 font-semibold">Cancelar</button>
          <button type="button" aria-label="Apagar caso de vez"
            onClick={() => {
              p.patch({ cases: state.cases.filter((c) => c.id !== current.id) });
              setOpenId(null); setConfirmDelete(false);
            }}
            className="pressable flex-1 rounded-full py-2.5 font-semibold text-white" style={{ background: "#FF453A" }}>
            Apagar de vez
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------- Ferramentas locais novas (nada colado é salvo) ---------- */

const SAMPLE_JWT =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJqdWxpYW5hLWxhYiIsIm5hbWUiOiJKdWxpYW5hIChsYWJvcmF0b3JpbykiLCJyb2xlIjoiZXN0dWRhbnRlIiwiZXhwIjoxODkzNDU2MDAwfQ.assinatura-ficticia-de-laboratorio";

export function JwtTool() {
  const [input, setInput] = useState("");
  const result = useMemo(() => {
    const token = input.trim();
    if (!token) return null;
    const parts = token.split(".");
    if (parts.length !== 3) return { error: "Um JWT tem 3 partes separadas por ponto: header.payload.assinatura." };
    const decode = (part: string) => {
      const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
      const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
      return JSON.parse(new TextDecoder().decode(b64decode(padded))) as Record<string, unknown>;
    };
    try {
      const header = decode(parts[0] ?? "");
      const payload = decode(parts[1] ?? "");
      const exp = typeof payload.exp === "number" ? payload.exp : null;
      const iat = typeof payload.iat === "number" ? payload.iat : null;
      return { header, payload, exp, iat, alg: String(header.alg ?? "?") };
    } catch {
      return { error: "Não consegui decodificar: confira se colou o token inteiro, sem espaços no meio." };
    }
  }, [input]);
  const expired = result && "exp" in result && result.exp
    ? result.exp * 1000 < Date.now() : false;
  return (
    <div>
      <p className="text-[15px] leading-6" style={{ color: "var(--text2)" }}>
        Cole um JWT para ler o header e o payload aqui no aparelho. Nada é salvo nem enviado.
      </p>
      <div className="mt-4 space-y-3">
        <XField label="Token JWT" rows={4} value={input} onChange={setInput}
          placeholder="eyJhbGciOi..." />
        <button type="button" onClick={() => setInput(SAMPLE_JWT)}
          className="pressable glass-soft rounded-full px-4 py-2.5 text-sm font-semibold">
          Usar exemplo fictício de laboratório
        </button>
      </div>
      {result && "error" in result && result.error && (
        <p role="alert" className="mt-4 rounded-[18px] px-4 py-3 text-sm font-medium"
          style={{ background: "var(--fill)", color: "#FF9F0A" }}>{result.error}</p>
      )}
      {result && "header" in result && result.header && (
        <div className="mt-4 space-y-3">
          <p className="flex flex-wrap gap-2">
            <span className="chip" style={{ background: "var(--fill)" }}>Algoritmo: {result.alg}</span>
            {result.exp ? (
              <span className="chip" style={{
                background: expired ? "rgba(255,69,58,.18)" : "rgba(48,209,88,.18)",
                color: expired ? "#FF453A" : "#30D158",
              }}>
                {expired ? "VENCIDO em " : "Expira em "}
                {new Date(result.exp * 1000).toLocaleString("pt-BR")}
              </span>
            ) : (
              <span className="chip" style={{ background: "rgba(255,159,10,.18)", color: "#FF9F0A" }}>
                Sem campo exp (não expira sozinho)
              </span>
            )}
            {result.alg.toLowerCase() === "none" && (
              <span className="chip" style={{ background: "rgba(255,69,58,.18)", color: "#FF453A" }}>
                alg=none: sem assinatura, perigo
              </span>
            )}
          </p>
          <CodeOut label="Header" text={JSON.stringify(result.header, null, 2)} />
          <CodeOut label="Payload" text={JSON.stringify(result.payload, null, 2)} />
        </div>
      )}
      <XNote color="#FF9F0A">
        Decodificar <strong>não valida a assinatura</strong> nem prova que o token é
        verdadeiro — qualquer pessoa pode montar um JWT com qualquer conteúdo.
        Quem valida é o servidor, com a chave dele. Nunca cole token de produção
        em site de terceiros; aqui a leitura é local.
      </XNote>
    </div>
  );
}

export function ConvertersTool() {
  const [mode, setMode] = useState<"base64" | "url" | "hex">("base64");
  const [dir, setDir] = useState<"encode" | "decode">("encode");
  const [input, setInput] = useState("");
  const output = useMemo(() => {
    if (!input) return "";
    try {
      if (mode === "base64") {
        return dir === "encode"
          ? b64encode(new TextEncoder().encode(input))
          : new TextDecoder().decode(b64decode(input));
      }
      if (mode === "url") {
        return dir === "encode" ? encodeURIComponent(input) : decodeURIComponent(input);
      }
      if (dir === "encode") {
        return [...new TextEncoder().encode(input)]
          .map((b) => b.toString(16).padStart(2, "0")).join(" ");
      }
      const clean = input.replace(/[^0-9a-fA-F]/g, "");
      if (clean.length % 2 !== 0) return "Hex ímpar: cada byte precisa de 2 dígitos (ex.: 48 61 63 6b).";
      const bytes = new Uint8Array(clean.length / 2);
      for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
      return new TextDecoder().decode(bytes);
    } catch {
      return "Não consegui converter: confira se a entrada está no formato certo para decodificar.";
    }
  }, [mode, dir, input]);
  return (
    <div>
      <p className="text-[15px] leading-6" style={{ color: "var(--text2)" }}>
        Base64, URL e hexadecimal nos dois sentidos, só no aparelho. Codificar
        <strong> não é criptografar</strong>: qualquer pessoa desfaz.
      </p>
      <div className="mt-4 space-y-3">
        <Seg label="Tipo de conversão" value={mode}
          options={[
            { id: "base64", label: "Base64" }, { id: "url", label: "URL" }, { id: "hex", label: "Hex" },
          ]} onChange={setMode} />
        <Seg label="Direção" value={dir}
          options={[
            { id: "encode", label: "Codificar" }, { id: "decode", label: "Decodificar" },
          ]} onChange={setDir} />
        <XField label="Texto de entrada" rows={3} value={input} onChange={setInput}
          placeholder={mode === "hex" && dir === "decode" ? "48 61 63 6b 4c 61 62" : "Ex.: HackLab laboratório"} />
        <button type="button" aria-label="Usar exemplo fictício"
          onClick={() => setInput(dir === "encode" ? "HackLab laboratório" :
            mode === "base64" ? "SGFja0xhYiBsYWJvcmF0w7NyaW8=" :
            mode === "url" ? "HackLab%20laborat%C3%B3rio" : "48 61 63 6b 4c 61 62")}
          className="pressable glass-soft rounded-full px-4 py-2.5 text-sm font-semibold">
          Usar exemplo fictício
        </button>
      </div>
      {output && <div className="mt-4"><CodeOut label="Resultado" text={output} /></div>}
      <XNote>Útil para ler parâmetro de URL, payload de API e saída de ferramenta
        em laboratório autorizado. Segredo de verdade pede criptografia, não codificação.</XNote>
    </div>
  );
}

const SAMPLE_EMAIL_HEADERS = [
  "From: Banco Exemplo <seguranca@banco-exemplo-seguro.xyz>",
  "Reply-To: suporte@outro-dominio-estranho.example",
  "Return-Path: <envio@servidor-desconhecido.example>",
  "Subject: URGENTE: sua conta sera bloqueada hoje",
  "Authentication-Results: mx.exemplo.com; spf=fail smtp.mailfrom=banco-exemplo-seguro.xyz; dkim=none; dmarc=fail header.from=banco-exemplo-seguro.xyz",
  "Received: from servidor-desconhecido.example (203.0.113.45) by mx.exemplo.com",
].join("\n");

export function EmailHeaderTool() {
  const [input, setInput] = useState("");
  const analysis = useMemo(() => {
    if (!input.trim()) return null;
    const get = (name: string) => {
      const m = input.match(new RegExp(`^${name}:\\s*(.+)$`, "im"));
      return m?.[1]?.trim() ?? "";
    };
    const from = get("From"); const replyTo = get("Reply-To");
    const returnPath = get("Return-Path"); const subject = get("Subject");
    const auth = get("Authentication-Results");
    const received = [...input.matchAll(/^Received:\s*(.+)$/gim)].map((m) => m[1]?.trim() ?? "");
    const domainOf = (v: string) => (v.match(/@([a-z0-9.-]+)/i)?.[1] ?? "").toLowerCase();
    const signals: string[] = [];
    const check = (label: string) => {
      const m = auth.match(new RegExp(`${label}=(\\w+)`, "i"));
      return m?.[1]?.toLowerCase() ?? "";
    };
    const spf = check("spf"); const dkim = check("dkim"); const dmarc = check("dmarc");
    if (spf && spf !== "pass") signals.push(`SPF ${spf}: o servidor que enviou não está autorizado pelo domínio.`);
    if (dkim && dkim !== "pass") signals.push(`DKIM ${dkim}: sem assinatura válida da mensagem.`);
    if (dmarc && dmarc !== "pass") signals.push(`DMARC ${dmarc}: o domínio não confirmou a identidade do remetente.`);
    if (!auth) signals.push("Sem Authentication-Results no texto colado: não dá para confirmar SPF/DKIM/DMARC por aqui.");
    if (replyTo && domainOf(replyTo) && domainOf(from) && domainOf(replyTo) !== domainOf(from)) {
      signals.push("Reply-To em domínio diferente do From: a resposta iria para outro lugar.");
    }
    if (returnPath && domainOf(returnPath) && domainOf(from) && domainOf(returnPath) !== domainOf(from)) {
      signals.push("Return-Path diferente do From: caminho de retorno estranho.");
    }
    if (/urgente|bloquead|24 horas|imediat|senha|pix/i.test(subject)) {
      signals.push("Assunto com urgência/pressão: técnica clássica de phishing para você agir sem pensar.");
    }
    if (/\.(xyz|top|click|zip|mov)\b/i.test(from)) {
      signals.push("Domínio do remetente com extensão pouco comum para empresa/banco: confira letra por letra.");
    }
    return { from, replyTo, returnPath, subject, spf, dkim, dmarc, received, signals };
  }, [input]);
  return (
    <div>
      <p className="text-[15px] leading-6" style={{ color: "var(--text2)" }}>
        Cole o cabeçalho completo de um e-mail suspeito (no Gmail: “Mostrar original”).
        A análise é local; nada é salvo nem enviado.
      </p>
      <div className="mt-4 space-y-3">
        <XField label="Cabeçalho do e-mail colado" rows={6} value={input} onChange={setInput}
          placeholder="From: ...&#10;Authentication-Results: ..." />
        <button type="button" onClick={() => setInput(SAMPLE_EMAIL_HEADERS)}
          className="pressable glass-soft rounded-full px-4 py-2.5 text-sm font-semibold">
          Usar exemplo fictício de phishing
        </button>
      </div>
      {analysis && (
        <div className="mt-4 space-y-3">
          <div className="glass-soft rounded-[22px] p-4 text-sm leading-6">
            <p><strong>De:</strong> {analysis.from || "—"}</p>
            <p><strong>Responder para:</strong> {analysis.replyTo || "—"}</p>
            <p><strong>Return-Path:</strong> {analysis.returnPath || "—"}</p>
            <p><strong>Assunto:</strong> {analysis.subject || "—"}</p>
            <p className="mt-2 flex flex-wrap gap-2">
              {([["SPF", analysis.spf], ["DKIM", analysis.dkim], ["DMARC", analysis.dmarc]] as const).map(([k, v]) => (
                <span key={k} className="chip" style={{
                  background: v === "pass" ? "rgba(48,209,88,.18)" : v ? "rgba(255,69,58,.18)" : "var(--fill)",
                  color: v === "pass" ? "#30D158" : v ? "#FF453A" : "var(--text2)",
                }}>{k}: {v || "não informado"}</span>
              ))}
            </p>
            {analysis.received.length > 0 && (
              <p className="mt-2"><strong>Caminho (Received):</strong><br />
                {analysis.received.map((r, i) => <span key={i} className="block break-all">{i + 1}. {r}</span>)}
              </p>
            )}
          </div>
          {analysis.signals.length > 0 ? (
            <div className="rounded-[22px] p-4" style={{ background: "rgba(255,159,10,.12)" }}>
              <p className="font-bold" style={{ color: "#FF9F0A" }}>Sinais de alerta</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm leading-5">
                {analysis.signals.map((s) => <li key={s}>{s}</li>)}
              </ul>
            </div>
          ) : (
            <p className="rounded-[22px] p-4 text-sm leading-5" style={{ background: "rgba(48,209,88,.12)", color: "#30D158" }}>
              Nenhum sinal clássico neste cabeçalho. Mesmo assim, confira o domínio
              letra por letra e nunca clique em link de urgência.
            </p>
          )}
        </div>
      )}
      <XNote>SPF diz quem pode enviar pelo domínio, DKIM assina a mensagem e DMARC
        define o que fazer com quem falha. Os três “pass” reduzem muito a falsificação.</XNote>
    </div>
  );
}

export const PORTS: { port: number; proto: string; service: string; risk: string; check: string }[] = [
  { port: 21, proto: "TCP", service: "FTP", risk: "Arquivo sem criptografia; senha em texto puro.", check: "Trocar por SFTP/FTPS e fechar para a internet." },
  { port: 22, proto: "TCP", service: "SSH", risk: "Alvo constante de força bruta.", check: "Chave em vez de senha, MFA, fail2ban e restringir origem." },
  { port: 23, proto: "TCP", service: "Telnet", risk: "Tudo em texto puro, inclusive senha.", check: "Desligar e usar SSH." },
  { port: 25, proto: "TCP", service: "SMTP", risk: "Relay aberto vira spam e golpe.", check: "Autenticação, SPF/DKIM/DMARC e relay fechado." },
  { port: 53, proto: "UDP/TCP", service: "DNS", risk: "Amplificação e envenenamento de cache.", check: "Recursão só para clientes próprios e DNSSEC." },
  { port: 67, proto: "UDP", service: "DHCP", risk: "Servidor falso distribui rede errada.", check: "DHCP snooping no switch e monitorar servidores." },
  { port: 69, proto: "UDP", service: "TFTP", risk: "Arquivo sem autenticação.", check: "Só em rede isolada de provisionamento." },
  { port: 80, proto: "TCP", service: "HTTP", risk: "Sem criptografia; interceptação fácil.", check: "Redirecionar para HTTPS com HSTS." },
  { port: 110, proto: "TCP", service: "POP3", risk: "E-mail e senha expostos sem TLS.", check: "POP3S (995) ou migrar para IMAPS." },
  { port: 123, proto: "UDP", service: "NTP", risk: "Amplificação e relógio adulterado quebra log.", check: "Fontes confiáveis e restringir consultas." },
  { port: 135, proto: "TCP", service: "RPC Windows", risk: "Enumeração e movimento lateral.", check: "Nunca expor à internet; segmentar." },
  { port: 137, proto: "UDP", service: "NetBIOS", risk: "Vaza nomes e facilita envenenamento.", check: "Desativar onde não precisa; nunca expor." },
  { port: 139, proto: "TCP", service: "NetBIOS/SMB antigo", risk: "Compartilhamento exposto.", check: "Bloquear na borda e usar SMB moderno interno." },
  { port: 143, proto: "TCP", service: "IMAP", risk: "Sem TLS, credencial exposta.", check: "IMAPS (993) e MFA." },
  { port: 161, proto: "UDP", service: "SNMP", risk: "Community padrão vaza o inventário inteiro.", check: "SNMPv3 com autenticação e restringir origem." },
  { port: 389, proto: "TCP/UDP", service: "LDAP", risk: "Consulta de diretório sem criptografia.", check: "LDAPS (636) e bind com conta mínima." },
  { port: 443, proto: "TCP", service: "HTTPS", risk: "Porta certa da web; risco está na aplicação.", check: "TLS atualizado, certificado válido, cabeçalhos de segurança." },
  { port: 445, proto: "TCP", service: "SMB", risk: "Histórico de worms e ransomware.", check: "Nunca expor à internet; SMBv1 desligado; patch em dia." },
  { port: 465, proto: "TCP", service: "SMTPS", risk: "Envio autenticado; conta roubada vira spam.", check: "Senha forte, MFA e limite de envio." },
  { port: 514, proto: "UDP", service: "Syslog", risk: "Log forjado ou perdido sem confirmação.", check: "Rede de gerência separada; preferir TCP/TLS." },
  { port: 587, proto: "TCP", service: "SMTP submission", risk: "Envio de e-mail autenticado.", check: "STARTTLS obrigatório e MFA." },
  { port: 636, proto: "TCP", service: "LDAPS", risk: "Diretório com TLS; certificado é o ponto fraco.", check: "Validar certificado e conta de serviço mínima." },
  { port: 873, proto: "TCP", service: "rsync", risk: "Sincronização sem autenticação expõe arquivo.", check: "Módulos com senha e origem restrita, ou via SSH." },
  { port: 993, proto: "TCP", service: "IMAPS", risk: "E-mail com TLS; phishing de credencial.", check: "MFA e app de e-mail atualizado." },
  { port: 995, proto: "TCP", service: "POP3S", risk: "E-mail com TLS.", check: "MFA; preferir IMAPS." },
  { port: 1080, proto: "TCP", service: "Proxy SOCKS", risk: "Proxy aberto é abusado por terceiros.", check: "Autenticação e origem restrita." },
  { port: 1194, proto: "UDP", service: "OpenVPN", risk: "Porta de VPN; credencial fraca é o risco.", check: "Certificado + MFA e versão atualizada." },
  { port: 1433, proto: "TCP", service: "SQL Server", risk: "Banco exposto é convite a ataque.", check: "Nunca expor; acesso só da aplicação." },
  { port: 1521, proto: "TCP", service: "Oracle DB", risk: "Banco exposto.", check: "Rede interna e conta mínima." },
  { port: 1723, proto: "TCP", service: "PPTP VPN", risk: "Protocolo quebrado, inseguro.", check: "Migrar para WireGuard/OpenVPN/IKEv2." },
  { port: 2049, proto: "TCP/UDP", service: "NFS", risk: "Compartilhamento Unix sem autenticação forte.", check: "Exportar só para hosts específicos." },
  { port: 3306, proto: "TCP", service: "MySQL/MariaDB", risk: "Banco exposto e força bruta.", check: "Bind local/rede interna e usuário mínimo." },
  { port: 3389, proto: "TCP", service: "RDP", risk: "Um dos maiores vetores de ransomware.", check: "Nunca direto na internet: VPN + MFA + NLA." },
  { port: 5432, proto: "TCP", service: "PostgreSQL", risk: "Banco exposto.", check: "pg_hba restrito e rede interna." },
  { port: 5900, proto: "TCP", service: "VNC", risk: "Controle remoto com senha fraca.", check: "Túnel SSH/VPN e senha forte." },
  { port: 6379, proto: "TCP", service: "Redis", risk: "Sem senha por padrão em instalações antigas.", check: "Bind local, requirepass e ACL." },
  { port: 8080, proto: "TCP", service: "HTTP alternativo/proxy", risk: "Painel esquecido sem TLS.", check: "Inventariar, proteger com autenticação e TLS." },
  { port: 8443, proto: "TCP", service: "HTTPS alternativo", risk: "Painel administrativo exposto.", check: "MFA, origem restrita e patch." },
  { port: 9200, proto: "TCP", service: "Elasticsearch", risk: "Base de busca aberta vaza dados.", check: "Autenticação, TLS e rede interna." },
  { port: 11211, proto: "UDP/TCP", service: "Memcached", risk: "Amplificação UDP gigante.", check: "Bind local e UDP desligado." },
  { port: 27017, proto: "TCP", service: "MongoDB", risk: "Banco aberto já vazou milhões de registros.", check: "Autenticação obrigatória e rede interna." },
  { port: 51820, proto: "UDP", service: "WireGuard", risk: "VPN moderna; chave é o segredo.", check: "Chaves por pessoa e revogação ao sair." },
];

export function PortTool() {
  const [query, setQuery] = useState("");
  const q = normalize(query.trim());
  const results = PORTS.filter((x) =>
    !q || String(x.port) === q || normalize(`${x.service} ${x.port}`).includes(q));
  return (
    <div>
      <p className="text-[15px] leading-6" style={{ color: "var(--text2)" }}>
        Digite o número (443, 22…) ou o nome do serviço e veja o que costuma rodar
        ali, o risco e o que verificar/defender. Base interna, sem consulta externa.
      </p>
      <div className="mt-4">
        <XField label="Porta ou serviço" value={query} onChange={setQuery}
          placeholder="Ex.: 443 ou ssh" />
      </div>
      <div className="mt-4 space-y-3">
        {results.length === 0 && (
          <p className="glass-soft rounded-[22px] p-5 text-center text-sm" style={{ color: "var(--text2)" }}>
            Porta fora da base principal. Trate como desconhecida: identifique o
            serviço no laboratório antes de confiar.
          </p>
        )}
        {results.slice(0, 12).map((x) => (
          <div key={`${x.port}-${x.proto}`} className="glass-soft rounded-[22px] p-4">
            <p className="font-bold">{x.port}/{x.proto} · {x.service}</p>
            <p className="mt-1 text-sm leading-5" style={{ color: "var(--text2)" }}>
              <strong style={{ color: "#FF9F0A" }}>Risco:</strong> {x.risk}<br />
              <strong style={{ color: "#30D158" }}>Verificar/defender:</strong> {x.check}
            </p>
          </div>
        ))}
      </div>
      <XNote>Porta aberta não é invasão: é serviço escutando. A pergunta certa é
        “precisa estar exposto, atualizado e com autenticação?”.</XNote>
    </div>
  );
}

export function ChmodTool() {
  const [perms, setPerms] = useState<boolean[]>([true, true, true, true, false, true, true, false, true]);
  const [suid, setSuid] = useState(false);
  const groups = ["Dono", "Grupo", "Outros"];
  const digits = [0, 1, 2].map((g) =>
    (perms[g * 3] ? 4 : 0) + (perms[g * 3 + 1] ? 2 : 0) + (perms[g * 3 + 2] ? 1 : 0));
  const octal = `${suid ? "4" : ""}${digits.join("")}`;
  const symbolic = groups.map((_, g) =>
    `${perms[g * 3] ? "r" : "-"}${perms[g * 3 + 1] ? "w" : "-"}${g === 0 && suid ? (perms[2] ? "s" : "S") : perms[g * 3 + 2] ? "x" : "-"}`).join("");
  const dangerous = digits[2] === 7 || (digits[2] ?? 0) >= 6;
  return (
    <div>
      <p className="text-[15px] leading-6" style={{ color: "var(--text2)" }}>
        Marque leitura (r), escrita (w) e execução (x) de cada grupo e veja o
        número do chmod, o comando e o significado.
      </p>
      <div className="mt-4 space-y-3">
        {groups.map((group, g) => (
          <div key={group} className="glass-soft flex items-center gap-3 rounded-[20px] px-4 py-3">
            <span className="w-16 font-bold">{group}</span>
            {(["r · ler", "w · escrever", "x · executar"] as const).map((label, i) => {
              const idx = g * 3 + i;
              return (
                <button key={label} type="button" aria-pressed={perms[idx]}
                  aria-label={`${group}: ${label}`}
                  onClick={() => setPerms(perms.map((v, x) => x === idx ? !v : v))}
                  className="chip pressable flex-1"
                  style={perms[idx]
                    ? { background: "#30D158", color: "#fff" }
                    : { background: "var(--fill)", color: "var(--text2)" }}>
                  {label}
                </button>
              );
            })}
            <span className="mono w-6 text-center font-bold">{digits[g]}</span>
          </div>
        ))}
        <label className="flex items-start gap-3 rounded-[18px] px-4 py-3" style={{ background: "var(--fill)" }}>
          <input type="checkbox" checked={suid} aria-label="Bit SUID"
            onChange={(e) => setSuid(e.target.checked)} className="mt-1 h-5 w-5 flex-none" />
          <span className="text-sm leading-5">
            <strong>SUID</strong> — o programa roda com o poder do dono do arquivo
            (conceito: é assim que o <span className="mono">passwd</span> funciona;
            SUID em programa errado é escada para virar root).
          </span>
        </label>
      </div>
      <div className="mt-4">
        <CodeOut label="Comando" text={`chmod ${octal} arquivo  # ${symbolic}`} />
      </div>
      <p className="mt-3 text-sm leading-5" style={{ color: "var(--text2)" }}>
        {octal === "755" && "755 é o clássico de programa/pasta pública: dono faz tudo, o resto lê e executa."}
        {octal === "644" && "644 é o clássico de arquivo comum: dono lê/escreve, o resto só lê."}
        {octal === "600" && "600 é o certo para chave privada e segredo: só o dono lê e escreve."}
        {octal === "700" && "700 fecha a pasta só para o dono."}
        {!["755", "644", "600", "700"].includes(octal) &&
          `Permissão ${symbolic}: confira grupo por grupo se cada acesso é mesmo necessário.`}
      </p>
      {(dangerous || octal.endsWith("777")) && (
        <p role="alert" className="mt-3 rounded-[18px] px-4 py-3 text-sm font-medium leading-5"
          style={{ background: "rgba(255,69,58,.14)", color: "#FF453A" }}>
          Perigo: “outros” podendo escrever{octal.endsWith("777") ? " (777)" : ""} significa
          qualquer conta do sistema alterando o arquivo. Quase nunca é a resposta —
          ajuste dono/grupo em vez de abrir para todo mundo.
        </p>
      )}
      {suid && (
        <p role="alert" className="mt-3 rounded-[18px] px-4 py-3 text-sm font-medium leading-5"
          style={{ background: "rgba(255,159,10,.14)", color: "#FF9F0A" }}>
          SUID ligado: audite esse arquivo. Em laboratório, liste com
          <span className="mono"> find / -perm -4000 2&gt;/dev/null</span> e entenda cada um.
        </p>
      )}
    </div>
  );
}

export function RegexTool() {
  const [pattern, setPattern] = useState("\\b\\d{1,3}(\\.\\d{1,3}){3}\\b");
  const [flags, setFlags] = useState("g");
  const [text, setText] = useState(
    "Log fictício: login de 192.168.56.10 aceito; falha vinda de 203.0.113.45; DNS 8.8.8.8 respondeu.");
  const result = useMemo(() => {
    if (!pattern) return null;
    if (pattern.length > 300 || text.length > 20000) {
      return { error: "Padrão ou texto longo demais para testar com segurança aqui." };
    }
    try {
      const re = new RegExp(pattern, flags.includes("g") ? flags : `${flags}g`);
      const matches = [...text.matchAll(re)].slice(0, 100);
      return { matches: matches.map((m) => ({ value: m[0], index: m.index ?? 0 })) };
    } catch (e) {
      return { error: `Regex inválida: ${e instanceof Error ? e.message : "confira a sintaxe"}` };
    }
  }, [pattern, flags, text]);
  const highlighted = useMemo(() => {
    if (!result || !("matches" in result) || !result.matches) return null;
    const parts: ReactNode[] = [];
    let cursor = 0;
    result.matches.forEach((m, i) => {
      if (m.index > cursor) parts.push(<span key={`t${i}`}>{text.slice(cursor, m.index)}</span>);
      parts.push(
        <mark key={`m${i}`} className="rounded px-0.5" style={{ background: "rgba(255,214,10,.45)", color: "inherit" }}>
          {m.value}
        </mark>);
      cursor = m.index + m.value.length;
    });
    if (cursor < text.length) parts.push(<span key="tail">{text.slice(cursor)}</span>);
    return parts;
  }, [result, text]);
  return (
    <div>
      <p className="text-[15px] leading-6" style={{ color: "var(--text2)" }}>
        Teste expressão regular em texto de exemplo, com destaques — local,
        sem salvar. Ótimo para caçar padrão em log de laboratório.
      </p>
      <div className="mt-4 space-y-3">
        <XField label="Padrão (regex)" value={pattern} onChange={setPattern}
          placeholder="Ex.: falha|erro|denied" />
        <XField label="Flags (g global, i ignora caixa, m multilinha)" value={flags}
          onChange={(v) => setFlags(v.replace(/[^gimsuy]/g, "").slice(0, 6))} placeholder="gi" />
        <XField label="Texto de exemplo" rows={4} value={text} onChange={setText} />
        <div className="flex flex-wrap gap-2">
          {[
            { label: "IP no log", p: "\\b\\d{1,3}(\\.\\d{1,3}){3}\\b" },
            { label: "E-mail", p: "[\\w.+-]+@[\\w-]+\\.[\\w.-]+" },
            { label: "Falhas de login", p: "falha|failed|denied|invalid" },
            { label: "Hash SHA-256", p: "\\b[a-f0-9]{64}\\b" },
          ].map((ex) => (
            <button key={ex.label} type="button" aria-label={`Exemplo de regex: ${ex.label}`}
              onClick={() => { setPattern(ex.p); setFlags("gi"); }}
              className="chip pressable glass-soft" style={{ color: "var(--text2)" }}>{ex.label}</button>
          ))}
        </div>
      </div>
      {result && "error" in result && result.error && (
        <p role="alert" className="mt-4 rounded-[18px] px-4 py-3 text-sm font-medium"
          style={{ background: "var(--fill)", color: "#FF9F0A" }}>{result.error}</p>
      )}
      {result && "matches" in result && result.matches && (
        <div className="mt-4">
          <p className="font-bold">{result.matches.length} ocorrência(s)</p>
          <p className="glass-soft mt-2 whitespace-pre-wrap break-words rounded-[20px] p-4 text-[15px] leading-6">
            {highlighted}
          </p>
          {result.matches.length > 0 && (
            <div className="mt-3">
              <CodeOut label="Ocorrências" text={result.matches.map((m) => m.value).join("\n")} />
            </div>
          )}
        </div>
      )}
      <XNote color="#FF9F0A">Regex muito aberta em texto gigante pode travar
        (ReDoS). Aqui há limite de tamanho; em produção, teste o padrão antes.</XNote>
    </div>
  );
}

export function TimeTool() {
  const [epoch, setEpoch] = useState(String(Math.floor(Date.now() / 1000)));
  const [dateText, setDateText] = useState("");
  const fromEpoch = useMemo(() => {
    const n = Number(epoch.trim());
    if (!epoch.trim() || !Number.isFinite(n)) return null;
    const ms = Math.abs(n) > 1e12 ? n : n * 1000;
    const d = new Date(ms);
    if (Number.isNaN(d.getTime())) return null;
    return d;
  }, [epoch]);
  const fromDate = useMemo(() => {
    if (!dateText.trim()) return null;
    const d = new Date(dateText.trim().replace(" ", "T"));
    return Number.isNaN(d.getTime()) ? null : d;
  }, [dateText]);
  const fmt = (d: Date) => [
    `Local: ${d.toLocaleString("pt-BR")}`,
    `UTC: ${d.toUTCString()}`,
    `ISO: ${d.toISOString()}`,
    `Epoch (s): ${Math.floor(d.getTime() / 1000)}`,
    `Epoch (ms): ${d.getTime()}`,
  ].join("\n");
  return (
    <div>
      <p className="text-[15px] leading-6" style={{ color: "var(--text2)" }}>
        Converta epoch ↔ data para montar linha do tempo de log sem errar o fuso.
        Log sério guarda UTC; a tela mostra o seu horário local ao lado.
      </p>
      <div className="mt-4 space-y-3">
        <XField label="Epoch (segundos ou milissegundos)" value={epoch} onChange={setEpoch}
          placeholder="Ex.: 1893456000" />
        <button type="button" onClick={() => setEpoch(String(Math.floor(Date.now() / 1000)))}
          className="pressable glass-soft rounded-full px-4 py-2.5 text-sm font-semibold">
          Usar agora
        </button>
      </div>
      {fromEpoch && <div className="mt-4"><CodeOut label="Data correspondente" text={fmt(fromEpoch)} /></div>}
      <div className="mt-6 space-y-3">
        <XField label="Data/hora (AAAA-MM-DD HH:MM:SS)" value={dateText} onChange={setDateText}
          placeholder="Ex.: 2026-12-13 22:10:00" />
      </div>
      {fromDate && <div className="mt-4"><CodeOut label="Epoch correspondente" text={fmt(fromDate)} /></div>}
      {dateText && !fromDate && (
        <p role="alert" className="mt-3 text-sm font-medium" style={{ color: "#FF9F0A" }}>
          Não entendi essa data. Use AAAA-MM-DD HH:MM:SS.
        </p>
      )}
      <XNote>Na linha do tempo do caso, registre sempre com fuso (ex.: “22:10 -03:00”)
        ou em UTC. Misturar fuso sem anotar é o erro que mais confunde investigação.</XNote>
    </div>
  );
}

/* ---------- Mapas do mercado em português ---------- */

export interface MapItem {
  id: string; group: string; title: string; simple: string;
  defense: string; action: string; actionLabel: string; prompt: string;
}

const mitre = (
  tactic: string, id: string, title: string, simple: string, defense: string,
): MapItem => ({
  id: `mitre-${id}`, group: `MITRE ATT&CK · ${tactic}`, title: `${title} (${id})`,
  simple, defense, action: "estudio", actionLabel: "Prompt no Estúdio",
  prompt: `Explique a técnica ${title} (${id}) do MITRE ATT&CK em português simples: como aparece em laboratório autorizado, que sinais deixa nos logs e como defender/detectar. Sem instruções para uso fora de ambiente autorizado.`,
});

export const MAP_ITEMS: MapItem[] = [
  // MITRE ATT&CK — resumo próprio, crédito à MITRE
  mitre("Reconhecimento", "T1595", "Varredura ativa", "O atacante sonda o alvo (portas, serviços) para mapear o que está exposto.", "Firewall, inventário do que está exposto e alerta de varredura no IDS."),
  mitre("Reconhecimento", "T1592", "Coleta de informações do host", "Descobrir sistema, versões e configurações antes de atacar.", "Ocultar versão em banner/cabeçalho e corrigir o que a coleta revela."),
  mitre("Desenvolvimento de recursos", "T1583", "Adquirir infraestrutura", "Registrar domínio/servidor parecido para golpe (phishing).", "Monitorar domínios parecidos e DMARC no domínio oficial."),
  mitre("Acesso inicial", "T1566", "Phishing", "E-mail/mensagem falsa para roubar senha ou instalar malware.", "SPF/DKIM/DMARC, filtro de e-mail, MFA e treinamento prático."),
  mitre("Acesso inicial", "T1190", "Explorar aplicação pública", "Atacar falha em site/API exposto à internet.", "Patch rápido, WAF, teste de segurança e OWASP Top 10."),
  mitre("Acesso inicial", "T1133", "Serviços remotos externos", "Entrar por VPN/RDP exposto com credencial fraca ou vazada.", "MFA, nunca RDP direto na internet, senha única."),
  mitre("Execução", "T1059", "Interpretador de comandos", "Usar PowerShell/bash para executar comandos na máquina.", "Registrar linha de comando, restringir script e AppLocker/allowlist."),
  mitre("Execução", "T1204", "Execução pelo usuário", "A vítima abre o anexo/link malicioso.", "Bloquear macro por padrão, anexo em sandbox, treinamento."),
  mitre("Persistência", "T1547", "Inicialização automática", "Programa malicioso configurado para voltar ao ligar a máquina.", "Auditar itens de inicialização e tarefas agendadas."),
  mitre("Persistência", "T1136", "Criar conta", "Criar usuário novo para manter acesso escondido.", "Alertar criação de conta e revisar contas privilegiadas."),
  mitre("Escalação de privilégio", "T1068", "Explorar falha de privilégio", "Falha do sistema que transforma usuário comum em admin/root.", "Patch do sistema e menor privilégio no dia a dia."),
  mitre("Escalação de privilégio", "T1548", "Abuso de controle de elevação", "Abusar de sudo/UAC/SUID mal configurado.", "Revisar sudoers, SUID e regras de elevação."),
  mitre("Evasão de defesa", "T1070", "Apagar indicadores", "Limpar logs e rastros para esconder o ataque.", "Enviar log para fora da máquina (SIEM) em tempo real."),
  mitre("Evasão de defesa", "T1036", "Disfarce (masquerading)", "Malware com nome de programa legítimo.", "Assinatura digital, hash conhecido e EDR."),
  mitre("Acesso a credenciais", "T1110", "Força bruta", "Testar muitas senhas até acertar.", "MFA, bloqueio progressivo, senha longa e única."),
  mitre("Acesso a credenciais", "T1555", "Credenciais em repositórios", "Senha guardada em arquivo/navegador/cofre mal protegido.", "Cofre de senhas, nunca senha em texto puro ou código."),
  mitre("Descoberta", "T1083", "Descoberta de arquivos", "Procurar documentos e pastas interessantes.", "Menor privilégio e monitoramento de acesso em massa."),
  mitre("Descoberta", "T1018", "Descoberta de sistemas remotos", "Mapear outras máquinas da rede para avançar.", "Segmentação e alerta de varredura interna."),
  mitre("Movimento lateral", "T1021", "Serviços remotos", "Usar RDP/SSH/SMB com credencial roubada para pular de máquina.", "Segmentação, MFA, conta admin só onde precisa."),
  mitre("Movimento lateral", "T1550", "Uso de material alternativo de autenticação", "Reutilizar hash/tíquete sem saber a senha (pass-the-hash).", "Credential Guard, LAPS e senhas locais únicas."),
  mitre("Coleta", "T1005", "Dados do sistema local", "Juntar documentos da máquina comprometida.", "DLP, criptografia e menor privilégio."),
  mitre("Coleta", "T1113", "Captura de tela", "Espionar a tela da vítima.", "EDR e revisão de programas de acesso remoto."),
  mitre("Comando e controle", "T1071", "Protocolo de aplicação (C2)", "Malware conversando com o servidor do atacante via web/DNS.", "Proxy com inspeção, DNS filtrado e alerta de destino raro."),
  mitre("Comando e controle", "T1105", "Transferência de ferramenta", "Baixar mais ferramentas depois da invasão.", "Bloquear download executável e monitorar saída."),
  mitre("Exfiltração", "T1048", "Exfiltração por protocolo alternativo", "Roubar dados por DNS/FTP para fugir do monitoramento.", "Monitorar volume de saída e DNS anômalo."),
  mitre("Exfiltração", "T1567", "Exfiltração para serviço web", "Enviar dados roubados para nuvem/armazenamento público.", "DLP e controle de destinos de upload."),
  mitre("Impacto", "T1486", "Criptografia para impacto (ransomware)", "Criptografar arquivos e pedir resgate.", "Backup offline testado, segmentação e EDR."),
  mitre("Impacto", "T1499", "Negação de serviço (DoS)", "Derrubar serviço com tráfego ou falha.", "CDN/mitigação, limite de taxa e capacidade."),
  // OWASP Top 10 Web 2021 — resumo próprio, crédito à OWASP
  ...([
    ["A01", "Controle de acesso quebrado", "Usuário acessa o que não deveria: trocar o ID e ver dado de outro, entrar em área admin sem ser admin.", "Conferir permissão no servidor em cada requisição, pelo dono do objeto."],
    ["A02", "Falhas criptográficas", "Dado sensível sem proteção: senha em texto puro, HTTP, hash fraco.", "TLS em tudo, hash lento com salt (Argon2/bcrypt), segredo fora do código."],
    ["A03", "Injeção", "Entrada do usuário vira comando: SQL, comando de sistema, XSS.", "Consulta parametrizada, validar/escapar saída, nunca montar comando com texto do usuário."],
    ["A04", "Design inseguro", "Falha nasce no desenho: recuperação de senha fraca, sem limite de tentativas.", "Modelagem de ameaça e requisitos de segurança desde o projeto."],
    ["A05", "Configuração insegura", "Padrão de fábrica, diretório listado, erro detalhado, serviço desnecessário aberto.", "Hardening, fechar o que não usa, erro genérico, inventário."],
    ["A06", "Componentes vulneráveis e desatualizados", "Biblioteca/servidor velho com falha conhecida.", "Inventário de dependências e atualização contínua."],
    ["A07", "Falhas de identificação e autenticação", "Senha fraca, sem MFA, sessão que não expira, força bruta livre.", "MFA, senha longa, limite de tentativas, sessão segura."],
    ["A08", "Falhas de integridade de software e dados", "Atualização/pipeline sem verificação: código adulterado entra como legítimo.", "Assinatura, hash verificado e pipeline protegido."],
    ["A09", "Falhas de log e monitoramento", "Ataque acontece e ninguém vê: sem log, sem alerta.", "Log centralizado, alerta e plano de resposta testado."],
    ["A10", "SSRF", "O servidor busca URL que o atacante escolhe, inclusive rede interna.", "Lista de destinos permitidos e bloquear endereço interno."],
  ] as const).map(([code, title, simple, defense]): MapItem => ({
    id: `owasp-${code.toLowerCase()}`, group: "OWASP Top 10 Web", title: `${code} · ${title}`,
    simple, defense, action: "estudio", actionLabel: "Prompt no Estúdio",
    prompt: `Explique ${code} ${title} do OWASP Top 10 em português simples, com exemplo em aplicação fictícia de laboratório, como testar com autorização e como corrigir no código.`,
  })),
  ...([
    ["API1", "Autorização por objeto quebrada (BOLA)", "Trocar o ID na API e acessar objeto de outro usuário.", "Conferir o dono do objeto no servidor, sempre."],
    ["API2", "Autenticação quebrada", "Token fraco, sem expiração ou reutilizável.", "Token curto, rotação, MFA e revogação."],
    ["API3", "Exposição excessiva de dados", "API devolve campo sensível que a tela nem mostra.", "Devolver só o campo necessário, por perfil."],
    ["API4", "Sem limite de recursos", "Sem rate limit: força bruta e abuso de custo.", "Limite por usuário/IP e paginação."],
    ["API5", "Autorização por função quebrada", "Usuário comum chama função de admin da API.", "Conferir papel em cada função, no servidor."],
    ["M1", "Mobile: armazenamento inseguro", "Segredo guardado em texto puro no aparelho.", "Keychain/Keystore e nada de segredo no app."],
    ["M2", "Mobile: comunicação insegura", "App falando sem TLS ou aceitando certificado inválido.", "TLS com validação e certificate pinning quando fizer sentido."],
    ["M3", "Mobile: autenticação insegura", "Sessão eterna e biometria mal amarrada.", "Expiração, reautenticação para ação sensível."],
  ] as const).map(([code, title, simple, defense]): MapItem => ({
    id: `owasp-${code.toLowerCase()}`, group: "OWASP API e Mobile (resumo)", title: `${code} · ${title}`,
    simple, defense, action: "estudio", actionLabel: "Prompt no Estúdio",
    prompt: `Explique ${title} (${code}) em português simples, com exemplo fictício de laboratório autorizado e correção prática.`,
  })),
  // NIST CSF 2.0 — resumo próprio
  ...([
    ["GV", "Governança (Govern)", "Quem decide e responde pela segurança: política, papéis e risco aceito.", "Política escrita, responsável nomeado e revisão periódica."],
    ["ID", "Identificar (Identify)", "Saber o que você tem: ativos, dados, riscos e fornecedores.", "Inventário vivo de sistemas, dados e donos."],
    ["PR", "Proteger (Protect)", "Controles do dia a dia: acesso, treinamento, backup, patch.", "MFA, menor privilégio, backup testado, atualização."],
    ["DE", "Detectar (Detect)", "Perceber o ataque acontecendo: log, alerta, monitoramento.", "SIEM/EDR e alerta que alguém realmente olha."],
    ["RS", "Responder (Respond)", "Agir no incidente: conter, comunicar, preservar evidência.", "Plano de resposta testado e contatos à mão."],
    ["RC", "Recuperar (Recover)", "Voltar ao normal e aprender com o incidente.", "Restauração testada e lições registradas."],
  ] as const).map(([code, title, simple, defense]): MapItem => ({
    id: `nist-${code.toLowerCase()}`, group: "NIST CSF (resumo simples)", title: `${code} · ${title}`,
    simple, defense, action: "estudio", actionLabel: "Prompt no Estúdio",
    prompt: `Explique a função ${title} do NIST CSF para uma empresa pequena brasileira, em português simples, com 5 ações práticas e evidências para mostrar.`,
  })),
];

export const LGPD_ITEMS: { id: string; title: string; what: string; evidence: string }[] = [
  { id: "lgpd-1", title: "Mapear os dados pessoais", what: "Listar quais dados a empresa coleta, de quem, onde ficam e por quê.", evidence: "Inventário/registro de operações de tratamento atualizado." },
  { id: "lgpd-2", title: "Base legal para cada uso", what: "Cada tratamento precisa de fundamento: contrato, consentimento, obrigação legal etc.", evidence: "Coluna de base legal no inventário, revisada por quem entende." },
  { id: "lgpd-3", title: "Aviso de privacidade claro", what: "Explicar em linguagem simples o que coleta, para quê e os direitos da pessoa.", evidence: "Página de privacidade publicada e datada." },
  { id: "lgpd-4", title: "Canal para direitos do titular", what: "A pessoa pode pedir acesso, correção e exclusão dos dados dela.", evidence: "E-mail/formulário do canal e registro de respostas no prazo." },
  { id: "lgpd-5", title: "Coletar só o necessário", what: "Minimização: não pedir CPF se e-mail resolve; não guardar para sempre.", evidence: "Formulários revisados e política de retenção/descarte." },
  { id: "lgpd-6", title: "Controle de acesso e MFA", what: "Só quem precisa acessa dado pessoal, com senha forte e MFA.", evidence: "Lista de acessos revisada e MFA ativo nas contas-chave." },
  { id: "lgpd-7", title: "Backup e recuperação testados", what: "Cópia protegida, fora do alcance do ransomware, com teste de restauração.", evidence: "Registro do último teste de restauração." },
  { id: "lgpd-8", title: "Fornecedores e contratos", what: "Quem trata dado por você (nuvem, sistema, contador) com cláusula de proteção.", evidence: "Contratos/aditivos com cláusulas de LGPD e segurança." },
  { id: "lgpd-9", title: "Treinamento da equipe", what: "Quem lida com dado pessoal sabe reconhecer phishing e não compartilhar à toa.", evidence: "Lista de presença/material do treinamento." },
  { id: "lgpd-10", title: "Plano de resposta a incidente", what: "Se vazar, saber conter, avaliar risco e comunicar ANPD e titulares quando exigido.", evidence: "Plano escrito, contatos e simulação registrada." },
  { id: "lgpd-11", title: "Encarregado (DPO) definido", what: "Pessoa/canal responsável pela privacidade, divulgado publicamente.", evidence: "Nome/canal publicado no site e no aviso de privacidade." },
  { id: "lgpd-12", title: "Revisão periódica", what: "Privacidade não é projeto único: revisar inventário, acessos e riscos.", evidence: "Ata/data da última revisão e pendências com dono e prazo." },
];

export function MapsSection(p: ExtrasProps) {
  const [query, setQuery] = useState(() => takePendingQuery());
  const [group, setGroup] = useState("Todos");
  const groups = ["Todos", "MITRE ATT&CK", "OWASP Top 10 Web",
    "OWASP API e Mobile (resumo)", "NIST CSF (resumo simples)", "Checklist LGPD"];
  const q = normalize(query.trim());
  const items = MAP_ITEMS.filter((m) => {
    if (group !== "Todos" && !m.group.startsWith(group)) return false;
    if (!q) return true;
    return normalize(`${m.group} ${m.title} ${m.simple} ${m.defense}`).includes(q);
  });
  const lgpdVisible = (group === "Todos" || group === "Checklist LGPD") &&
    LGPD_ITEMS.filter((i) => !q || normalize(`${i.title} ${i.what} ${i.evidence}`).includes(q));
  const toggleIn = (field: "favorites" | "mapReviewed" | "lgpdChecks", id: string) => {
    const list = p.state[field];
    p.patch({ [field]: list.includes(id) ? list.filter((x) => x !== id) : [...list, id] } as Partial<UserState>);
  };
  return (
    <div>
      <p className="text-[15px] leading-6" style={{ color: "var(--text2)" }}>
        MITRE ATT&CK, OWASP, NIST e LGPD resumidos em português simples, dentro do app.
        Resumos próprios com crédito às fontes: MITRE Corporation, OWASP Foundation,
        NIST e Lei nº 13.709/2018 (LGPD).
      </p>
      <label className="glass-soft mt-4 flex items-center gap-2.5 rounded-full px-4 py-3">
        <span style={{ color: "var(--text2)" }} aria-hidden="true">⌕</span>
        <input value={query} onChange={(e) => setQuery(e.target.value)}
          aria-label="Buscar nos mapas" placeholder="Buscar técnica, risco, função…"
          className="min-w-0 flex-1 bg-transparent text-[16px]" />
      </label>
      <div className="no-scrollbar -mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Mapa">
        {groups.map((g) => (
          <button key={g} type="button" aria-pressed={group === g}
            aria-label={`Mapa ${g}`} onClick={() => setGroup(g)}
            className="chip pressable glass-soft"
            style={group === g ? { background: "#0A84FF", color: "#fff" } : { color: "var(--text2)" }}>
            {g}
          </button>
        ))}
      </div>
      <p className="mt-2 px-1 text-[13px]" style={{ color: "var(--text2)" }}>
        {items.length} itens · {p.state.mapReviewed.length} revisados · LGPD {p.state.lgpdChecks.length}/{LGPD_ITEMS.length}
      </p>
      <div className="mt-3 space-y-3">
        {items.map((m) => {
          const fav = p.state.favorites.includes(m.id);
          const reviewed = p.state.mapReviewed.includes(m.id);
          return (
            <article key={m.id} className="glass-soft rounded-[24px] p-4">
              <p className="text-[12px] font-bold uppercase tracking-wide" style={{ color: "#64D2FF" }}>{m.group}</p>
              <h3 className="mt-0.5 font-bold leading-6">{m.title}</h3>
              <p className="mt-1 text-sm leading-5" style={{ color: "var(--text2)" }}>{m.simple}</p>
              <p className="mt-1.5 text-sm leading-5">
                <strong style={{ color: "#30D158" }}>Defesa/detecção:</strong>{" "}
                <span style={{ color: "var(--text2)" }}>{m.defense}</span>
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button type="button" aria-pressed={fav}
                  aria-label={`${fav ? "Desfavoritar" : "Favoritar"} ${m.title}`}
                  onClick={() => toggleIn("favorites", m.id)}
                  className="chip pressable"
                  style={fav ? { background: "#FFD60A", color: "#1c1c1e" } : { background: "var(--fill)", color: "var(--text2)" }}>
                  {fav ? "★ Favorito" : "☆ Favoritar"}
                </button>
                <button type="button" aria-pressed={reviewed}
                  aria-label={`Marcar ${m.title} como revisado`}
                  onClick={() => toggleIn("mapReviewed", m.id)}
                  className="chip pressable"
                  style={reviewed ? { background: "#30D158", color: "#fff" } : { background: "var(--fill)", color: "var(--text2)" }}>
                  {reviewed ? "✓ Revisado" : "Marcar revisado"}
                </button>
                <CopyPair text={m.prompt} label={`Copiar prompt de ${m.title}`} generic />
                <button type="button" onClick={() => p.openUtility(m.action)}
                  aria-label={`${m.actionLabel} para ${m.title}`}
                  className="chip pressable" style={{ background: "var(--fill)", color: "#BF5AF2" }}>
                  {m.actionLabel} →
                </button>
              </div>
            </article>
          );
        })}
        {items.length === 0 && group !== "Checklist LGPD" && (
          <p className="glass-soft rounded-[24px] p-6 text-center text-sm" style={{ color: "var(--text2)" }}>
            Nada com essa busca neste mapa. Tente outra palavra.
          </p>
        )}
      </div>

      {lgpdVisible && lgpdVisible.length > 0 && (
        <div className="mt-7">
          <h3 className="font-bold">Checklist LGPD para empresa brasileira</h3>
          <p className="mt-1 text-sm leading-5" style={{ color: "var(--text2)" }}>
            O que fazer e qual evidência guardar. Não substitui orientação jurídica;
            serve para organizar a casa e conversar com quem entende.
          </p>
          <div className="mt-3 space-y-3">
            {lgpdVisible.map((item) => {
              const done = p.state.lgpdChecks.includes(item.id);
              return (
                <div key={item.id} className="glass-soft flex gap-3 rounded-[22px] p-4">
                  <button type="button" aria-pressed={done}
                    aria-label={`${done ? "Desmarcar" : "Marcar"} LGPD: ${item.title}`}
                    onClick={() => toggleIn("lgpdChecks", item.id)}
                    className="mt-0.5 grid h-7 w-7 flex-none place-items-center rounded-full border-2 text-white"
                    style={done
                      ? { background: "#30D158", borderColor: "#30D158" }
                      : { borderColor: "var(--text3)", color: "transparent" }}>
                    ✓
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold leading-5">{item.title}</p>
                    <p className="mt-0.5 text-sm leading-5" style={{ color: "var(--text2)" }}>{item.what}</p>
                    <p className="mt-1 text-sm leading-5">
                      <strong style={{ color: "#64D2FF" }}>Evidência:</strong>{" "}
                      <span style={{ color: "var(--text2)" }}>{item.evidence}</span>
                    </p>
                    <div className="mt-2">
                      <CopyPair generic label={`Copiar prompt LGPD: ${item.title}`}
                        text={`Monte um plano prático em português para uma empresa pequena brasileira cumprir este item da LGPD: "${item.title}" — ${item.what} Inclua passo a passo, responsáveis, prazo sugerido e a evidência a guardar (${item.evidence}). Avise onde é preciso orientação jurídica.`} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- Labs guiados, CTF e simulados ---------- */

export const GUIDED_LABS: {
  id: string; title: string; goal: string; steps: { id: string; label: string; detail: string }[];
}[] = [
  {
    id: "lab-seguro", title: "Montar o laboratório seguro",
    goal: "Um ambiente isolado onde errar não machuca ninguém.",
    steps: [
      { id: "lab-seguro-1", label: "Escolher a máquina de estudo", detail: "Um computador ou VM só para estudo, com snapshot para voltar atrás." },
      { id: "lab-seguro-2", label: "Criar rede isolada (host-only)", detail: "VMs de treino sem ponte para a rede de casa e sem internet por padrão." },
      { id: "lab-seguro-3", label: "Instalar a máquina de ataque do lab", detail: "Sistema de estudo com ferramentas; atualizar e tirar snapshot limpo." },
      { id: "lab-seguro-4", label: "Definir a regra de ouro por escrito", detail: "Só alvo próprio/autorizado, escopo anotado no Caso antes de qualquer teste." },
      { id: "lab-seguro-5", label: "Testar o snapshot", detail: "Quebrar de propósito numa VM descartável e restaurar para provar que volta." },
    ],
  },
  {
    id: "lab-rede", title: "Rede isolada de treino",
    goal: "Entender endereçamento e isolamento na prática.",
    steps: [
      { id: "lab-rede-1", label: "Desenhar a rede do lab", detail: "Faixa privada própria (ex.: 192.168.56.0/24), quem é quem no desenho." },
      { id: "lab-rede-2", label: "Configurar IPs fixos nas VMs", detail: "Cada máquina com endereço conhecido e anotado no Caso." },
      { id: "lab-rede-3", label: "Provar o isolamento", detail: "Do lab, tentar alcançar a rede de casa deve falhar; registrar a evidência." },
      { id: "lab-rede-4", label: "Ligar um serviço de cada vez", detail: "Subir um serviço (web/SSH) e observar a porta abrindo." },
    ],
  },
  {
    id: "lab-vuln", title: "Máquina vulnerável de treino (conceito)",
    goal: "Praticar em alvo feito para ser atacado, legalmente.",
    steps: [
      { id: "lab-vuln-1", label: "Escolher alvo de treino legítimo", detail: "Máquina/aplicação propositalmente vulnerável, feita para estudo, só no lab isolado." },
      { id: "lab-vuln-2", label: "Snapshot antes de começar", detail: "Ponto de retorno limpo para repetir o exercício." },
      { id: "lab-vuln-3", label: "Reconhecimento com registro", detail: "Anotar cada comando e saída como evidência numerada no Caso." },
      { id: "lab-vuln-4", label: "Explorar só o conceito estudado", detail: "Um tema por vez, entendendo o porquê antes do como." },
      { id: "lab-vuln-5", label: "Corrigir e retestar", detail: "Aplicar a defesa e provar que a falha fechou. Essa é a parte profissional." },
    ],
  },
  {
    id: "lab-scan", title: "Primeiro scan autorizado",
    goal: "Do escopo ao resultado interpretado, sem ruído.",
    steps: [
      { id: "lab-scan-1", label: "Escrever escopo e janela no Caso", detail: "Alvo do lab, horário e limite do teste, antes do primeiro comando." },
      { id: "lab-scan-2", label: "Descobrir hosts vivos", detail: "Varredura leve na faixa do lab e conferir com o desenho da rede." },
      { id: "lab-scan-3", label: "Enumerar portas e serviços", detail: "Versões anotadas; comparar com a consulta de portas do app." },
      { id: "lab-scan-4", label: "Interpretar cada porta aberta", detail: "Precisa estar aberta? Atualizada? Com autenticação? Registrar no achado." },
      { id: "lab-scan-5", label: "Fechar o que não precisa e retestar", detail: "Defesa aplicada e novo scan provando o fechamento." },
    ],
  },
  {
    id: "lab-relatorio", title: "Primeiro relatório completo",
    goal: "Transformar exercício em dossiê no seu modelo.",
    steps: [
      { id: "lab-relatorio-1", label: "Criar o Caso do exercício", detail: "Tipo estudo, escopo, tarefas e linha do tempo desde o início." },
      { id: "lab-relatorio-2", label: "Numerar evidências", detail: "EV-01, EV-02… com data/hora, tipo e hash quando fizer sentido." },
      { id: "lab-relatorio-3", label: "Escrever achados com CVSS", detail: "Severidade, descrição, evidência, impacto e recomendação numerada." },
      { id: "lab-relatorio-4", label: "Gerar o dossiê e exportar PDF mascarado", detail: "Conferir que nenhum IP/alvo real aparece na versão de compartilhar." },
      { id: "lab-relatorio-5", label: "Registrar o aprendizado", detail: "O que faria diferente; vira portfólio honesto de estudo." },
    ],
  },
];

export interface ExamQuestion { q: string; options: string[]; correct: number; why: string }
export const EXAMS: Record<string, ExamQuestion[]> = {
  "Fundamentos": [
    { q: "O que torna um teste de segurança legítimo?", options: ["Ferramenta profissional", "Autorização e escopo definidos", "Ser rápido", "Conhecer o dono"], correct: 1, why: "Sem autorização e escopo, é invasão." },
    { q: "Hash de senha deve ser…", options: ["MD5 rápido", "Texto puro", "Algoritmo lento com salt", "Criptografia com a chave no banco"], correct: 2, why: "Argon2/bcrypt encarecem o ataque em massa." },
    { q: "Menor privilégio significa…", options: ["Todo mundo admin", "Acesso mínimo necessário, pelo tempo necessário", "Sem senha", "Um usuário para todos"], correct: 1, why: "Limita o estrago de qualquer comprometimento." },
    { q: "MFA protege principalmente contra…", options: ["Queda de energia", "Senha vazada/reutilizada", "Vírus em pendrive", "Tela quebrada"], correct: 1, why: "Mesmo com a senha, falta o segundo fator." },
    { q: "Backup bom é…", options: ["No mesmo disco", "Testado, com cópia offline/fora do alcance", "Só quando lembra", "Sem senha"], correct: 1, why: "Ransomware procura backup alcançável; teste a restauração." },
    { q: "Phishing funciona explorando…", options: ["Falha do roteador", "Confiança e urgência da pessoa", "Porta 443", "DNS"], correct: 1, why: "É engenharia social: pressão para agir sem pensar." },
    { q: "CIA em segurança é…", options: ["Agência", "Confidencialidade, integridade, disponibilidade", "Um antivírus", "Tipo de rede"], correct: 1, why: "Os três pilares clássicos." },
    { q: "Log centralizado serve para…", options: ["Enfeitar", "Detectar e investigar, mesmo se a máquina for apagada", "Economizar disco", "Nada"], correct: 1, why: "Log fora da máquina sobrevive à limpeza do atacante." },
  ],
  "Redes": [
    { q: "DNS traduz principalmente…", options: ["Senha em hash", "Nome em IP", "IP em MAC sempre", "Arquivo em pacote"], correct: 1, why: "É a agenda da internet." },
    { q: "Porta 22 costuma ser…", options: ["HTTP", "SSH", "DNS", "SMTP"], correct: 1, why: "SSH, alvo clássico de força bruta." },
    { q: "TCP diferente de UDP porque…", options: ["É mais rápido sempre", "Confirma entrega e ordem", "Não usa portas", "É só para vídeo"], correct: 1, why: "Aperto de mão e confirmação." },
    { q: "Um /24 tem quantos endereços no total?", options: ["24", "128", "256", "1024"], correct: 2, why: "2^(32-24) = 256." },
    { q: "RDP (3389) direto na internet é…", options: ["Recomendado", "Risco alto de ransomware", "Obrigatório", "Seguro com senha curta"], correct: 1, why: "VPN + MFA + NLA, nunca direto." },
    { q: "Segmentação de rede serve para…", options: ["Aumentar a velocidade sempre", "Conter o avanço do atacante entre áreas", "Eliminar senhas", "Trocar o DNS"], correct: 1, why: "Quebra o movimento lateral." },
    { q: "HTTPS protege…", options: ["O conteúdo em trânsito", "O servidor de qualquer falha", "A senha de ser fraca", "O backup"], correct: 0, why: "TLS criptografa o caminho, não corrige a aplicação." },
    { q: "SPF/DKIM/DMARC combatem…", options: ["Spam de papel", "Falsificação de e-mail", "Vírus", "Senha fraca"], correct: 1, why: "Autenticam o remetente do domínio." },
  ],
  "Linux": [
    { q: "chmod 600 num arquivo significa…", options: ["Todos leem", "Só o dono lê e escreve", "777 disfarçado", "Executável para todos"], correct: 1, why: "Certo para chave privada." },
    { q: "sudo serve para…", options: ["Apagar o sistema", "Executar com privilégio, registrado", "Criar rede", "Atualizar tudo"], correct: 1, why: "Privilégio por comando, com registro." },
    { q: "Arquivo SUID roda…", options: ["Sem dono", "Com o poder do dono do arquivo", "Só aos domingos", "Sem executar"], correct: 1, why: "Útil no passwd, perigoso no programa errado." },
    { q: "Onde ficam logs clássicos no Linux?", options: ["/etc/passwd", "/var/log", "/home", "/boot"], correct: 1, why: "/var/log concentra registros." },
    { q: "grep -r busca…", options: ["Só o nome", "Texto dentro de arquivos, recursivamente", "Portas", "Usuários"], correct: 1, why: "Busca de conteúdo em árvore de pastas." },
    { q: "Permissão 777 é…", options: ["Ideal", "Perigosa: todos leem, escrevem e executam", "Obrigatória", "Só para root"], correct: 1, why: "Ajuste dono/grupo em vez de abrir tudo." },
    { q: "Serviço em execução se lista com…", options: ["ls", "systemctl status / ss -tulpn", "cd", "echo"], correct: 1, why: "systemctl e ss mostram serviço e porta." },
    { q: "Chave SSH privada deve ter permissão…", options: ["644", "777", "600", "755"], correct: 2, why: "Só o dono lê." },
  ],
  "Web": [
    { q: "Trocar o ID e ver dado de outro usuário é…", options: ["XSS", "Controle de acesso quebrado (BOLA/IDOR)", "SSRF", "DoS"], correct: 1, why: "Faltou conferir o dono do objeto." },
    { q: "Defesa principal contra SQL injection…", options: ["Esconder o erro", "Consulta parametrizada", "Senha forte", "HTTPS"], correct: 1, why: "Dado nunca vira comando." },
    { q: "Cookie de sessão precisa de…", options: ["Só nome bonito", "HttpOnly, Secure e SameSite", "Validade eterna", "Texto puro"], correct: 1, why: "Cada flag fecha um caminho de roubo." },
    { q: "SSRF é quando…", options: ["Usuário clica em link", "Servidor busca URL escolhida pelo atacante", "Senha vaza", "DNS cai"], correct: 1, why: "Inclusive para a rede interna." },
    { q: "Erro detalhado em produção…", options: ["Ajuda o usuário", "Vaza tecnologia e caminho interno", "É obrigatório", "Acelera"], correct: 1, why: "Erro genérico fora, detalhe no log." },
    { q: "XSS acontece quando…", options: ["Entrada vira script na página de outro usuário", "Servidor cai", "Senha é curta", "Porta fecha"], correct: 0, why: "Escapar saída e CSP ajudam." },
    { q: "Rate limit protege contra…", options: ["Design feio", "Força bruta e abuso", "Backup", "DNS"], correct: 1, why: "Limita tentativas por tempo." },
    { q: "JWT decodificado prova…", options: ["Que é verdadeiro", "Nada sem validar a assinatura no servidor", "Que não expira", "A senha"], correct: 1, why: "Qualquer um monta um JWT." },
  ],
  "Blue Team": [
    { q: "Primeiro passo ao confirmar incidente…", options: ["Apagar tudo", "Conter e preservar evidência", "Postar nas redes", "Formatar"], correct: 1, why: "Conter sem destruir a investigação." },
    { q: "SIEM serve para…", options: ["Backup", "Centralizar log e correlacionar alerta", "E-mail", "Antivírus"], correct: 1, why: "Visão única dos sinais." },
    { q: "Ransomware: a defesa que mais salva é…", options: ["Pagar rápido", "Backup offline testado + segmentação", "Desligar o monitor", "Trocar o papel de parede"], correct: 1, why: "Restaurar sem pagar." },
    { q: "Alerta de muitas falhas de login sugere…", options: ["Atualização", "Força bruta/credential stuffing", "Backup", "Impressora"], correct: 1, why: "Padrão clássico de ataque a credencial." },
    { q: "Hardening é…", options: ["Comprar hardware", "Reduzir superfície: fechar, atualizar, configurar seguro", "Aumentar usuários", "Abrir portas"], correct: 1, why: "Menos exposição, menos risco." },
    { q: "EDR difere do antivírus clássico por…", options: ["Ser colorido", "Observar comportamento e responder no endpoint", "Não atualizar", "Só escanear pendrive"], correct: 1, why: "Comportamento, não só assinatura." },
    { q: "Threat hunting é…", options: ["Esperar alerta", "Procurar ativamente sinal de ataque nos dados", "Caçar vírus com rede", "Trocar senha"], correct: 1, why: "Hipótese + busca nos logs." },
    { q: "Depois do incidente, o passo que evita repetição…", options: ["Esquecer", "Lições aprendidas e correção da causa", "Culpar alguém", "Apagar log"], correct: 1, why: "Sem causa corrigida, volta." },
  ],
};

export function LabsSection(p: ExtrasProps) {
  const { mask } = usePrivacy();
  const [view, setView] = useState<"labs" | "ctf" | "simulados">("labs");
  const [openLab, setOpenLab] = useState<string | null>(null);
  const [ctfForm, setCtfForm] = useState({ name: "", date: "", category: "", learned: "", caseId: "" });
  const [ctfMsg, setCtfMsg] = useState("");
  const [examArea, setExamArea] = useState<string | null>(null);
  const [examPos, setExamPos] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [examStart, setExamStart] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [examDone, setExamDone] = useState<null | { score: number; total: number; seconds: number }>(null);
  const finishedRef = useRef(false);

  const dueCards = FLASHCARDS.filter((c) => {
    const srs = p.state.cardSrs[c.id];
    return srs && srs.due <= new Date().toISOString().slice(0, 10);
  }).length;

  const finishExam = (finalAnswers: number[]) => {
    if (!examArea || finishedRef.current) return;
    finishedRef.current = true;
    const questions = EXAMS[examArea] ?? [];
    const score = questions.filter((q, i) => finalAnswers[i] === q.correct).length;
    const seconds = Math.max(1, Math.round((Date.now() - examStart) / 1000));
    setExamDone({ score, total: questions.length, seconds });
    p.patch({
      examHistory: [{
        id: uid("sim"), area: examArea, score, total: questions.length,
        seconds, date: new Date().toLocaleDateString("pt-BR"),
      }, ...p.state.examHistory].slice(0, 120),
      quizXp: p.state.quizXp + score * 5,
    });
  };

  useEffect(() => {
    if (!examArea || examDone) return;
    const t = window.setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          window.clearInterval(t);
          finishExam(answers);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examArea, examDone, answers]);

  const startExam = (area: string) => {
    finishedRef.current = false;
    setExamArea(area); setExamPos(0); setAnswers([]);
    setExamStart(Date.now()); setSecondsLeft(8 * 60); setExamDone(null);
  };

  const writeupOf = (ctf: UserState["ctfs"][number]) => [
    `# Writeup — ${ctf.name || "CTF"}`,
    `Data: ${ctf.date || "—"} · Categoria: ${ctf.category || "—"}`,
    "", "## Desafio", "(o que o desafio pedia, em uma frase)",
    "", "## Reconhecimento", "(o que observei primeiro, comandos e saídas relevantes)",
    "", "## Solução", "(passo a passo do raciocínio, sem só colar a flag)",
    "", "## Flag / resultado", "(registrar conforme a regra do evento)",
    "", "## O que aprendi", ctf.learned || "(conceito que fica para o próximo)",
    "", "## Defesa", "(como esse problema seria evitado num sistema real)",
  ].join("\n");

  return (
    <div>
      <p className="text-[15px] leading-6" style={{ color: "var(--text2)" }}>
        Laboratórios guiados, registro dos seus CTFs e simulados cronometrados.
        {dueCards > 0
          ? ` Você tem ${dueCards} flashcard(s) para revisar hoje em Aprender → Flashcards.`
          : " Nenhum flashcard vencido hoje — revisão em dia."}
      </p>
      <div className="mt-4">
        <Seg label="Seção de labs" value={view}
          options={[
            { id: "labs", label: "Labs guiados" }, { id: "ctf", label: "Meus CTFs" },
            { id: "simulados", label: "Simulados" },
          ]} onChange={setView} />
      </div>

      {view === "labs" && (
        <div className="mt-4 space-y-3">
          {GUIDED_LABS.map((lab) => {
            const done = lab.steps.filter((s) => p.state.labSteps.includes(s.id)).length;
            const open = openLab === lab.id;
            return (
              <div key={lab.id} className="glass-soft rounded-[24px] p-4">
                <button type="button" aria-expanded={open}
                  aria-label={`${open ? "Fechar" : "Abrir"} laboratório ${lab.title}`}
                  onClick={() => setOpenLab(open ? null : lab.id)}
                  className="pressable w-full text-left">
                  <span className="flex items-center justify-between gap-3">
                    <span className="font-bold leading-5">{lab.title}</span>
                    <span className="chip flex-none" style={{
                      background: done === lab.steps.length ? "#30D158" : "var(--fill)",
                      color: done === lab.steps.length ? "#fff" : "var(--text2)",
                    }}>{done}/{lab.steps.length}</span>
                  </span>
                  <span className="mt-0.5 block text-sm" style={{ color: "var(--text2)" }}>{lab.goal}</span>
                </button>
                {open && (
                  <div className="mt-3 space-y-2.5">
                    {lab.steps.map((step, i) => {
                      const checked = p.state.labSteps.includes(step.id);
                      return (
                        <div key={step.id} className="flex gap-3 rounded-[18px] px-3.5 py-3" style={{ background: "var(--fill)" }}>
                          <button type="button" aria-pressed={checked}
                            aria-label={`${checked ? "Desmarcar" : "Marcar"} passo: ${step.label}`}
                            onClick={() => p.patch({
                              labSteps: checked
                                ? p.state.labSteps.filter((x) => x !== step.id)
                                : [...p.state.labSteps, step.id],
                            })}
                            className="mt-0.5 grid h-7 w-7 flex-none place-items-center rounded-full border-2 text-white"
                            style={checked
                              ? { background: "#30D158", borderColor: "#30D158" }
                              : { borderColor: "var(--text3)", color: "transparent" }}>
                            ✓
                          </button>
                          <div>
                            <p className="font-semibold leading-5">{i + 1}. {step.label}</p>
                            <p className="text-sm leading-5" style={{ color: "var(--text2)" }}>{step.detail}</p>
                          </div>
                        </div>
                      );
                    })}
                    <button type="button" onClick={() => p.openUtility("casos")}
                      className="pressable glass-soft w-full rounded-full py-2.5 text-sm font-semibold">
                      Registrar este lab num Caso →
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {view === "ctf" && (
        <div className="mt-4">
          <div className="space-y-3.5">
            <XField label="Nome do CTF/desafio" value={ctfForm.name}
              onChange={(v) => setCtfForm({ ...ctfForm, name: v })} placeholder="Ex.: Desafio web do laboratório" />
            <div className="grid grid-cols-2 gap-3">
              <XField label="Data" value={ctfForm.date}
                onChange={(v) => setCtfForm({ ...ctfForm, date: v })} placeholder="13/12/2026" />
              <XField label="Categoria" value={ctfForm.category}
                onChange={(v) => setCtfForm({ ...ctfForm, category: v })} placeholder="Web, forense, cripto…" />
            </div>
            <XField label="O que aprendi" rows={3} value={ctfForm.learned}
              onChange={(v) => setCtfForm({ ...ctfForm, learned: v })}
              placeholder="O conceito que fica, com suas palavras" />
            <label className="block">
              <span className="text-[13px] font-semibold" style={{ color: "var(--text2)" }}>Ligar a um Caso (opcional)</span>
              <select aria-label="Caso ligado ao CTF" value={ctfForm.caseId}
                onChange={(e) => setCtfForm({ ...ctfForm, caseId: e.target.value })}
                className="glass-soft mt-1.5 w-full rounded-[16px] px-3.5 py-3 text-[16px]">
                <option value="">Sem caso</option>
                {p.state.cases.map((c) => (
                  <option key={c.id} value={c.id}>{mask(c.name || "Caso sem nome", true)}</option>
                ))}
              </select>
            </label>
          </div>
          <button type="button" aria-label="Salvar registro de CTF"
            onClick={() => {
              if (!ctfForm.name.trim()) { setCtfMsg("Dê um nome ao CTF para salvar."); return; }
              p.patch({
                ctfs: [{
                  id: uid("ctf"), name: ctfForm.name.trim(), date: ctfForm.date,
                  category: ctfForm.category, learned: ctfForm.learned,
                  caseId: ctfForm.caseId, writeup: "",
                }, ...p.state.ctfs],
              });
              setCtfForm({ name: "", date: "", category: "", learned: "", caseId: "" });
              setCtfMsg("CTF registrado.");
            }}
            className="pressable mt-4 w-full rounded-full py-3 font-semibold text-white" style={{ background: "#FF375F" }}>
            Salvar CTF
          </button>
          {ctfMsg && <p role="status" className="mt-2 text-sm font-medium" style={{ color: "var(--text2)" }}>{ctfMsg}</p>}
          <div className="mt-5 space-y-3">
            {p.state.ctfs.length === 0 && (
              <p className="glass-soft rounded-[24px] p-6 text-center text-sm" style={{ color: "var(--text2)" }}>
                Nenhum CTF registrado ainda. O primeiro pode ser um desafio do seu laboratório.
              </p>
            )}
            {p.state.ctfs.map((ctf) => (
              <div key={ctf.id} className="glass-soft rounded-[24px] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-bold leading-5">{mask(ctf.name, true)}</p>
                    <p className="text-[13px]" style={{ color: "var(--text2)" }}>
                      {ctf.date || "sem data"} · {ctf.category || "sem categoria"}
                      {ctf.caseId ? ` · caso: ${mask(p.state.cases.find((c) => c.id === ctf.caseId)?.name ?? "—", true)}` : ""}
                    </p>
                  </div>
                  <button type="button" aria-label={`Apagar CTF ${mask(ctf.name, true)}`}
                    onClick={() => p.patch({ ctfs: p.state.ctfs.filter((x) => x.id !== ctf.id) })}
                    className="pressable flex-none text-sm font-semibold" style={{ color: "#FF453A" }}>Apagar</button>
                </div>
                {ctf.learned && (
                  <p className="mt-1.5 text-sm leading-5" style={{ color: "var(--text2)" }}>{mask(ctf.learned, true)}</p>
                )}
                <div className="mt-3">
                  <CodeOut label="Modelo de writeup" text={ctf.writeup || writeupOf(ctf)} />
                </div>
                <div className="mt-3">
                  <XField label="Meu writeup (editável, salvo)" rows={5}
                    value={ctf.writeup}
                    onChange={(v) => p.patch({
                      ctfs: p.state.ctfs.map((x) => x.id === ctf.id ? { ...x, writeup: v } : x),
                    })}
                    placeholder="Cole aqui o modelo e complete com o seu raciocínio" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {view === "simulados" && (
        <div className="mt-4">
          {!examArea && (
            <>
              <p className="text-sm leading-5" style={{ color: "var(--text2)" }}>
                8 perguntas por área, 8 minutos no relógio, revisão das erradas no fim
                e histórico salvo. Estilo certificação, sem prometer aprovação em exame nenhum.
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                {Object.keys(EXAMS).map((area) => (
                  <button key={area} type="button" onClick={() => startExam(area)}
                    aria-label={`Começar simulado de ${area}`}
                    className="pressable glass-soft rounded-[22px] p-4 text-left">
                    <span className="block font-bold">{area}</span>
                    <span className="text-[13px]" style={{ color: "var(--text2)" }}>8 perguntas · 8 min</span>
                  </button>
                ))}
              </div>
              {p.state.examHistory.length > 0 && (
                <div className="mt-6">
                  <h3 className="font-bold">Histórico de simulados</h3>
                  <div className="glass-soft group-list mt-2.5">
                    {p.state.examHistory.slice(0, 10).map((e) => (
                      <div key={e.id} className="row-sep flex items-center gap-3 px-4 py-3">
                        <span className="min-w-0 flex-1 font-medium">{e.area}</span>
                        <span className="text-sm" style={{ color: "var(--text2)" }}>
                          {e.score}/{e.total} · {Math.floor(e.seconds / 60)}min{String(e.seconds % 60).padStart(2, "0")}s · {e.date}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
          {examArea && !examDone && (() => {
            const questions = EXAMS[examArea] ?? [];
            const q = questions[examPos];
            if (!q) return null;
            return (
              <div>
                <div className="flex items-center justify-between text-sm font-semibold">
                  <span>{examArea} · pergunta {examPos + 1}/{questions.length}</span>
                  <span style={{ color: secondsLeft < 60 ? "#FF453A" : "var(--text2)" }}>
                    ⏱ {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}
                  </span>
                </div>
                <div className="glass mt-3 rounded-[28px] p-5">
                  <h3 className="text-[19px] font-bold leading-7">{q.q}</h3>
                  <div className="mt-4 space-y-2.5">
                    {q.options.map((opt, i) => (
                      <button key={opt} type="button" aria-label={`Responder: ${opt}`}
                        onClick={() => {
                          const next = [...answers];
                          next[examPos] = i;
                          setAnswers(next);
                          if (examPos + 1 >= questions.length) finishExam(next);
                          else setExamPos(examPos + 1);
                        }}
                        className="pressable w-full rounded-[18px] px-4 py-3.5 text-left text-[16px] font-medium"
                        style={{ background: "var(--fill)" }}>
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
                <button type="button" onClick={() => { setExamArea(null); setExamDone(null); }}
                  className="pressable mt-3 text-sm font-semibold" style={{ color: "var(--text2)" }}>
                  Desistir do simulado
                </button>
              </div>
            );
          })()}
          {examArea && examDone && (
            <div>
              <div className="glass rounded-[32px] p-6 text-center">
                <h3 className="text-[24px] font-bold">
                  {examArea}: {examDone.score} de {examDone.total}
                </h3>
                <p className="mt-1 text-[15px]" style={{ color: "var(--text2)" }}>
                  Tempo {Math.floor(examDone.seconds / 60)}min{String(examDone.seconds % 60).padStart(2, "0")}s
                  · +{examDone.score * 5} XP · salvo no histórico
                </p>
              </div>
              <h3 className="mt-6 font-bold">Revisão (principalmente as erradas)</h3>
              <div className="mt-3 space-y-3">
                {(EXAMS[examArea] ?? []).map((q, i) => {
                  const right = answers[i] === q.correct;
                  return (
                    <div key={q.q} className="glass-soft rounded-[22px] p-4">
                      <p className="font-semibold leading-5">
                        <span style={{ color: right ? "#30D158" : "#FF453A" }}>{right ? "✓ " : "✗ "}</span>
                        {q.q}
                      </p>
                      <p className="mt-1 text-sm leading-5" style={{ color: "var(--text2)" }}>
                        Sua resposta: {answers[i] !== undefined ? q.options[answers[i] ?? 0] : "(sem resposta — tempo)"}<br />
                        Certa: {q.options[q.correct]}<br />{q.why}
                      </p>
                    </div>
                  );
                })}
              </div>
              <button type="button" onClick={() => { setExamArea(null); setExamDone(null); }}
                className="pressable mt-5 w-full rounded-full py-3 font-semibold text-white" style={{ background: "#0A84FF" }}>
                Voltar aos simulados
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- Carreira ---------- */

export const INTERVIEW: { id: string; q: string; model: string }[] = [
  { id: "ent-1", q: "O que separa hacking ético de crime?", model: "Autorização e escopo. Trabalho com permissão formal, limites definidos e registro; fora disso, não testo." },
  { id: "ent-2", q: "Como você começaria um pentest autorizado?", model: "Escopo e regras por escrito, reconhecimento, enumeração, análise de vulnerabilidades, exploração controlada, relatório com evidência e recomendação." },
  { id: "ent-3", q: "Explique o OWASP Top 10 em uma frase por item principal.", model: "Acesso quebrado, criptografia fraca, injeção, design inseguro, configuração errada, componente velho, autenticação fraca, integridade, log fraco e SSRF." },
  { id: "ent-4", q: "Um usuário relata e-mail estranho do banco. O que você faz?", model: "Não clicar, preservar o cabeçalho, conferir SPF/DKIM/DMARC e domínio, orientar a pessoa, bloquear remetente e registrar o incidente." },
  { id: "ent-5", q: "Como guardar senhas num sistema que você desenvolve?", model: "Hash lento com salt único (Argon2/bcrypt), nunca texto puro nem MD5; MFA como camada extra." },
  { id: "ent-6", q: "O que é movimento lateral e como conter?", model: "Pular de máquina em máquina com credencial roubada. Contenção: segmentação, menor privilégio, MFA e senhas locais únicas." },
  { id: "ent-7", q: "Ransomware criptografou um servidor. Primeiros passos?", model: "Isolar da rede sem desligar à toa, preservar evidência, acionar o plano de resposta, avaliar backup offline e comunicar conforme LGPD." },
  { id: "ent-8", q: "Como você explica risco para um gestor não técnico?", model: "Impacto no negócio em linguagem simples: o que pode acontecer, com que chance, quanto custa corrigir agora versus depois." },
  { id: "ent-9", q: "Qual a diferença entre vulnerabilidade, ameaça e risco?", model: "Vulnerabilidade é a fraqueza; ameaça é quem/o que pode explorar; risco é a combinação de probabilidade e impacto." },
  { id: "ent-10", q: "Como você se mantém atualizada na área?", model: "Laboratório próprio, CTF, leitura de fontes oficiais (OWASP, MITRE, NIST), writeups e revisão espaçada do que estudo." },
];

export const ENGLISH_TERMS: { term: string; meaning: string; phrase: string }[] = [
  { term: "scope", meaning: "escopo do teste", phrase: "The scope was defined and authorized in writing." },
  { term: "finding", meaning: "achado/vulnerabilidade relatada", phrase: "The main finding was broken access control." },
  { term: "evidence", meaning: "evidência", phrase: "Each finding includes masked evidence." },
  { term: "hardening", meaning: "endurecimento de configuração", phrase: "We applied hardening to the server." },
  { term: "patch", meaning: "correção/atualização", phrase: "The patch was applied and retested." },
  { term: "threat", meaning: "ameaça", phrase: "The threat model covers phishing." },
  { term: "incident response", meaning: "resposta a incidentes", phrase: "I followed the incident response plan." },
  { term: "least privilege", meaning: "menor privilégio", phrase: "Access follows least privilege." },
  { term: "lateral movement", meaning: "movimento lateral", phrase: "Segmentation limits lateral movement." },
  { term: "privilege escalation", meaning: "escalação de privilégio", phrase: "The report describes a privilege escalation path." },
  { term: "phishing", meaning: "golpe por mensagem falsa", phrase: "Users were trained to spot phishing." },
  { term: "backup restore test", meaning: "teste de restauração", phrase: "We test backup restores every month." },
  { term: "vulnerability assessment", meaning: "avaliação de vulnerabilidades", phrase: "The assessment covered the public web app." },
  { term: "penetration test", meaning: "teste de penetração", phrase: "The penetration test ran in a lab environment." },
  { term: "remediation", meaning: "correção/remediação", phrase: "Remediation was verified after the fix." },
  { term: "compliance", meaning: "conformidade", phrase: "The checklist supports LGPD compliance." },
  { term: "log analysis", meaning: "análise de logs", phrase: "Log analysis showed repeated login failures." },
  { term: "endpoint", meaning: "dispositivo final (PC/servidor)", phrase: "The EDR monitors every endpoint." },
  { term: "threat hunting", meaning: "caça ativa a ameaças", phrase: "Threat hunting starts with a hypothesis." },
  { term: "writeup", meaning: "relato técnico do desafio", phrase: "I publish writeups of lab challenges." },
];

export const CAREER_PLANS: { id: string; area: string; steps: { id: string; label: string }[] }[] = [
  { id: "plano-red", area: "Red Team / Pentest", steps: [
    { id: "pr-1", label: "Fechar os 4 módulos da Especialização no app" },
    { id: "pr-2", label: "Lab isolado + máquina vulnerável de treino com relatório" },
    { id: "pr-3", label: "OWASP Top 10 dominado com exemplo e correção" },
    { id: "pr-4", label: "Portfólio com 3 writeups de laboratório" },
    { id: "pr-5", label: "Estudar certificação de entrada e simulados semanais" },
  ] },
  { id: "plano-blue", area: "Blue Team / SOC", steps: [
    { id: "pb-1", label: "Logs e SIEM: ler log bruto sem medo" },
    { id: "pb-2", label: "MITRE ATT&CK: táticas e detecção por técnica" },
    { id: "pb-3", label: "Hardening de Linux e Windows com checklist" },
    { id: "pb-4", label: "Plano de resposta a incidente simulado" },
    { id: "pb-5", label: "Simulados Blue Team e inglês de entrevista" },
  ] },
  { id: "plano-osint", area: "OSINT / Investigação", steps: [
    { id: "po-1", label: "Método: pergunta, fontes, coleta, verificação, relatório" },
    { id: "po-2", label: "Dorks, domínio/DNS e verificação de imagem" },
    { id: "po-3", label: "Dossiê OSINT fictício completo com evidências datadas" },
    { id: "po-4", label: "Ética, LGPD e OPSEC como hábito" },
    { id: "po-5", label: "Portfólio com estudo de caso público e lícito" },
  ] },
  { id: "plano-grc", area: "GRC / LGPD", steps: [
    { id: "pg-1", label: "Checklist LGPD do app completo num caso fictício" },
    { id: "pg-2", label: "NIST CSF aplicado a empresa pequena" },
    { id: "pg-3", label: "Inventário de dados e riscos com evidências" },
    { id: "pg-4", label: "Comunicação de risco para gestor não técnico" },
    { id: "pg-5", label: "Plano de adequação com prazos e responsáveis" },
  ] },
];

export function CareerSection(p: ExtrasProps) {
  const { mask } = usePrivacy();
  const [view, setView] = useState<"portfolio" | "entrevista" | "ingles" | "plano">("portfolio");
  const { state } = p;
  const modulesDone = ALL_MODULES.filter((m) =>
    m.lessons.length > 0 && m.lessons.every((l) => state.lessonsDone.includes(l.id)));
  const labsDone = GUIDED_LABS.filter((lab) =>
    lab.steps.every((s) => state.labSteps.includes(s.id)));
  const portfolio = [
    "PORTFÓLIO — SEGURANÇA DA INFORMAÇÃO (estudos e laboratório)",
    "",
    "Formação: Especialização Red Team — Programa Hackers do Bem,",
    "Formação em Cibersegurança, 80 horas (2025).",
    "",
    `Lições concluídas no HackLab: ${state.lessonsDone.length}`,
    modulesDone.length > 0
      ? `Módulos completos: ${modulesDone.map((m) => m.name).join("; ")}`
      : "Módulos completos: em andamento (registro honesto do progresso).",
    labsDone.length > 0
      ? `Laboratórios guiados concluídos: ${labsDone.map((l) => l.title).join("; ")}`
      : "Laboratórios guiados: em andamento.",
    `CTFs/desafios registrados: ${state.ctfs.length}` +
      (state.ctfs.length > 0 ? ` (${state.ctfs.map((c) => c.name).join("; ")})` : ""),
    `Casos de estudo/trabalho registrados: ${state.cases.length} ` +
      `(concluídos: ${state.cases.filter((c) => c.status === "concluído").length})`,
    `Dossiês gerados no modelo de estudo de caso: ${state.dossiers.length}`,
    `Simulados realizados: ${state.examHistory.length}` +
      (state.examHistory.length > 0
        ? ` (melhor: ${Math.max(...state.examHistory.map((e) => e.score))}/${Math.max(...state.examHistory.map((e) => e.total))})`
        : ""),
    `Checklist LGPD revisado: ${state.lgpdChecks.length}/${LGPD_ITEMS.length} itens`,
    "",
    "Áreas de estudo: Red Team, Blue Team/SOC, OSINT com ética e LGPD,",
    "relatórios/dossiês com evidências numeradas e CVSS.",
    "Prática somente em laboratório próprio ou ambiente autorizado.",
  ].join("\n");
  return (
    <div>
      <p className="text-[15px] leading-6" style={{ color: "var(--text2)" }}>
        Portfólio honesto do que você realmente fez, entrevista treinada, inglês
        técnico das vagas e plano por área. Sem promessa de vaga e sem credencial inventada.
      </p>
      <div className="no-scrollbar -mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Seção de carreira">
        {([
          { id: "portfolio", label: "Portfólio" }, { id: "entrevista", label: "Entrevista" },
          { id: "ingles", label: "Inglês técnico" }, { id: "plano", label: "Plano" },
        ] as const).map((v) => (
          <button key={v.id} type="button" aria-pressed={view === v.id}
            aria-label={`Carreira: ${v.label}`} onClick={() => setView(v.id)}
            className="chip pressable glass-soft"
            style={view === v.id ? { background: "#FF9F0A", color: "#fff" } : { color: "var(--text2)" }}>
            {v.label}
          </button>
        ))}
      </div>

      {view === "portfolio" && (
        <div className="mt-4">
          <CodeOut label="Portfólio (sem IP, pronto para copiar)" text={mask(portfolio, true)} />
          <div className="mt-3">
            <PdfButtons title="Portfólio — Segurança da Informação"
              text={mask(portfolio, true)} fileBase="hacklab-portfolio" />
          </div>
          <XNote>Gerado só do que está registrado no app. Concluiu algo fora dele?
            Registre em CTFs/Casos para o portfólio refletir a verdade.</XNote>
        </div>
      )}

      {view === "entrevista" && (
        <div className="mt-4 space-y-3">
          {INTERVIEW.map((item) => (
            <div key={item.id} className="glass-soft rounded-[24px] p-4">
              <p className="font-bold leading-6">{item.q}</p>
              <p className="mt-1 text-sm leading-5" style={{ color: "var(--text2)" }}>
                <strong style={{ color: "#30D158" }}>Resposta modelo:</strong> {item.model}
              </p>
              <div className="mt-3">
                <XField label="Minha resposta (editável, salva)" rows={3}
                  value={state.interviewAnswers[item.id] ?? ""}
                  onChange={(v) => p.patch({
                    interviewAnswers: { ...state.interviewAnswers, [item.id]: v },
                  })}
                  placeholder="Escreva com suas palavras e treine em voz alta" />
              </div>
            </div>
          ))}
        </div>
      )}

      {view === "ingles" && (
        <div className="mt-4 space-y-3">
          {ENGLISH_TERMS.map((t) => (
            <div key={t.term} className="glass-soft rounded-[22px] p-4">
              <p className="font-bold">{t.term} <span className="font-medium" style={{ color: "var(--text2)" }}>· {t.meaning}</span></p>
              <p className="mt-0.5 text-sm italic leading-5" style={{ color: "var(--text2)" }}>“{t.phrase}”</p>
            </div>
          ))}
          <CopyPair generic label="Copiar prompt de inglês técnico"
            text="Monte um treino de inglês técnico para entrevista de segurança da informação: 10 perguntas comuns em inglês, resposta modelo curta para cada uma e vocabulário-chave traduzido. Nível intermediário, português nas explicações." />
        </div>
      )}

      {view === "plano" && (
        <div className="mt-4 space-y-4">
          {CAREER_PLANS.map((plan) => {
            const done = plan.steps.filter((s) => state.careerSteps.includes(s.id)).length;
            return (
              <div key={plan.id} className="glass-soft rounded-[24px] p-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-bold">{plan.area}</h3>
                  <span className="chip" style={{ background: "var(--fill)", color: "var(--text2)" }}>
                    {done}/{plan.steps.length}
                  </span>
                </div>
                <div className="mt-3 space-y-2.5">
                  {plan.steps.map((step) => {
                    const checked = state.careerSteps.includes(step.id);
                    return (
                      <div key={step.id} className="flex items-center gap-3">
                        <button type="button" aria-pressed={checked}
                          aria-label={`${checked ? "Desmarcar" : "Marcar"} passo: ${step.label}`}
                          onClick={() => p.patch({
                            careerSteps: checked
                              ? state.careerSteps.filter((x) => x !== step.id)
                              : [...state.careerSteps, step.id],
                          })}
                          className="grid h-7 w-7 flex-none place-items-center rounded-full border-2 text-white"
                          style={checked
                            ? { background: "#30D158", borderColor: "#30D158" }
                            : { borderColor: "var(--text3)", color: "transparent" }}>
                          ✓
                        </button>
                        <span className="text-[15px] leading-5"
                          style={checked ? { color: "var(--text2)", textDecoration: "line-through" } : undefined}>
                          {step.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <CopyPair generic label={`Copiar prompt de plano ${plan.area}`}
                    text={`Monte um plano de especialização de 90 dias em ${plan.area} para quem já tem base e estuda no laboratório próprio: metas semanais, prática, evidências de portfólio e como medir progresso. Português simples, sem promessa de vaga.`} />
                  <button type="button" onClick={() => p.openUtility("estudio")}
                    aria-label={`Abrir Estúdio para plano ${plan.area}`}
                    className="chip pressable" style={{ background: "var(--fill)", color: "#BF5AF2" }}>
                    Estúdio de Prompts →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---------- Índice para a busca global ---------- */

export interface SearchEntry {
  id: string; title: string; sub: string; utility: string; query: string;
}

export const SEARCH_INDEX: SearchEntry[] = [
  { id: "idx-casos", title: "Área de Casos", sub: "Trabalho com evidências, linha do tempo e dossiê", utility: "casos", query: "" },
  { id: "idx-cofre", title: "Cofre e backup criptografado", sub: "PIN, bloqueio automático e backup com senha", utility: "cofre", query: "" },
  { id: "idx-mapas", title: "Mapas do mercado", sub: "MITRE ATT&CK, OWASP, NIST e LGPD em português", utility: "mapas", query: "" },
  { id: "idx-labs", title: "Labs guiados, CTF e simulados", sub: "Laboratório passo a passo e revisão espaçada", utility: "labs", query: "" },
  { id: "idx-carreira", title: "Carreira e portfólio", sub: "Portfólio, entrevista, inglês técnico e plano", utility: "carreira", query: "" },
  { id: "idx-lgpd", title: "Checklist LGPD", sub: "Adequação para empresa brasileira com evidências", utility: "mapas", query: "LGPD" },
  ...MAP_ITEMS.map((m): SearchEntry => ({
    id: `idx-${m.id}`, title: m.title, sub: m.group, utility: "mapas", query: m.title,
  })),
  ...GUIDED_LABS.map((l): SearchEntry => ({
    id: `idx-${l.id}`, title: l.title, sub: "Laboratório guiado", utility: "labs", query: "",
  })),
  ...Object.keys(EXAMS).map((area): SearchEntry => ({
    id: `idx-sim-${area}`, title: `Simulado de ${area}`, sub: "Cronometrado, com revisão das erradas",
    utility: "labs", query: "",
  })),
  ...INTERVIEW.map((i): SearchEntry => ({
    id: `idx-${i.id}`, title: i.q, sub: "Simulado de entrevista", utility: "carreira", query: "",
  })),
];
