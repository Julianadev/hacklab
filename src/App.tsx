import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type ApiResponse } from "./api";
import { displayName, initials } from "./access";
import { useSession } from "./Session";
import {
ALL_MODULES, BANK, BANK_CATEGORIES, BLUE_MODULES, CATEGORIES, CHECKLIST, DOSSIER_MODULES,
COMMANDS, FLASHCARDS, GLOSSARY, LAB_GUIDE, OSINT_MODULES, OSINT_TIPS, QUIZ,
RED_MODULES, TOPICS, TOTAL_ALL_LESSONS, TRACKS, categoryById,
lessonById, relatedTopics, repoById, richLessonById, toolById, topicById, topicExtra, TOOLS,
type BankItem, type Lesson, type Level, type Module, type RichLesson,
type SourceId, type Topic, type Track,
} from "./content";
import {
ToolBody, ToolCatalog, UTILITIES, UtilityBody, UtilityGrid, applyVars, utilityModule,
type ToolboxProps,
} from "./Toolbox";
import { Playbooks, PromptStudio, type StudioProps } from "./PromptStudio";
import {
CopyPair, PrivacyNote, PrivacyProvider, SecretInput, collectSensitiveValues, maskValue,
usePrivacy, type PrivacySettings,
} from "./privacy";
import {
CareerSection, CasesSection, LabsSection, LockScreen, MapsSection, PdfButtons,
SEARCH_INDEX, SourceDownloadSection, VaultSection, setPendingQuery, type CaseItem, type ExtrasProps,
} from "./Extras";
import { AI_SEARCH, AiDefense, MODULE_DEFS, ModuleGrid, PersonaPicker, moduleDef, type ModuleId, type ModulesProps } from "./Modules";

type UserState = ApiResponse<typeof api, "getState">["state"];
type Tab = "inicio" | "modulos" | "buscar" | "casos" | "cofre";

/* Ícones de linha fina estilo SF Symbols (SVG inline, sem emoji). */
const PATHS: Record<string, ReactNode> = {
  home: <path d="M4 11.5 12 4l8 7.5V20a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 20Z" />,
  graduation: <><path d="M12 5 2.5 9.5 12 14l9.5-4.5Z" /><path d="M6.5 11.5V16c0 1.7 2.5 3 5.5 3s5.5-1.3 5.5-3v-4.5" /><path d="M21.5 9.5V15" /></>,
  book: <><path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.7A1.7 1.7 0 0 0 5 19.7Z" /><path d="M5 18V4.5" /><path d="M19 18H6.7A1.7 1.7 0 0 0 5 19.7V21h14Z" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20.5 20.5-4.6-4.6" /></>,
  flask: <><path d="M10 3h4" /><path d="M11 3v5.2L5.8 18a2 2 0 0 0 1.8 3h8.8a2 2 0 0 0 1.8-3L13 8.2V3" /><path d="M8 14.5h8" /></>,
  star: <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9Z" />,
  check: <path d="m4.5 12.5 5 5 10-11" />,
  chevron: <path d="m9 5 7 7-7 7" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  copy: <><rect x="9" y="9" width="11" height="11" rx="2.5" /><path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5" /></>,
  external: <><path d="M14 4h6v6" /><path d="M20 4 11 13" /><path d="M19 13.5V19a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 4 19V7A1.5 1.5 0 0 1 5.5 5.5H11" /></>,
  shield: <><path d="M12 3 5 5.8v5.4c0 4.6 3 7.8 7 9.8 4-2 7-5.2 7-9.8V5.8Z" /><path d="m9 11.8 2.2 2.2L15.5 9.7" /></>,
  terminal: <><rect x="3" y="4.5" width="18" height="15" rx="3" /><path d="m7 9.5 3.5 3L7 15.5" /><path d="M12.5 15.5H17" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.7 2.6 4 5.7 4 9s-1.3 6.4-4 9c-2.7-2.6-4-5.7-4-9s1.3-6.4 4-9Z" /></>,
  wifi: <><path d="M2.5 9.5a15 15 0 0 1 19 0M5.5 13a10.5 10.5 0 0 1 13 0M8.6 16.4a6 6 0 0 1 6.8 0" /><circle cx="12" cy="19.4" r="1.15" fill="currentColor" stroke="none" /></>,
  lock: <><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" /></>,
  eye: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="3.2" /></>,
  eyeOff: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="3.2" /><path d="m4 4 16 16" /></>,
  people: <><circle cx="9" cy="8.5" r="3.5" /><path d="M3 20c.6-3.2 3-5 6-5s5.4 1.8 6 5" /><path d="M16 5.6a3.5 3.5 0 0 1 0 5.9M17.8 15.4c1.7.7 2.8 2.2 3.2 4.6" /></>,
  at: <><circle cx="12" cy="12" r="4" /><path d="M16 12v1.5a2.5 2.5 0 0 0 5 0V12a9 9 0 1 0-3.6 7.2" /></>,
  mail: <><rect x="3" y="5.5" width="18" height="13" rx="2.5" /><path d="m4 7.5 8 6 8-6" /></>,
  image: <><rect x="3" y="4.5" width="18" height="15" rx="3" /><circle cx="8.8" cy="9.5" r="1.8" /><path d="m4.5 17.5 5-5 3.5 3.5 2.5-2.5 4 4" /></>,
  doc: <><path d="M7 3.5h7L19 8v11.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19.5v-14A1.5 1.5 0 0 1 6.5 4Z" transform="translate(0.5 0)" /><path d="M13.5 3.5v5H19" /><path d="M8.5 13h7M8.5 16.5h5" /></>,
  download: <><path d="M12 4v10.5" /><path d="m7.5 10.5 4.5 4.5 4.5-4.5" /><path d="M4.5 16.5v2A2 2 0 0 0 6.5 20.5h11a2 2 0 0 0 2-2v-2" /></>,
  radar: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" /><path d="M12 12 18.5 5.5" /></>,
  compass: <><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5Z" /></>,
  building: <><path d="M5 21V5a1.5 1.5 0 0 1 1.5-1.5h7A1.5 1.5 0 0 1 15 5v16" /><path d="M15 10h3.5A1.5 1.5 0 0 1 20 11.5V21" /><path d="M3 21h18" /><path d="M8.5 8h.01M11.5 8h.01M8.5 12h.01M11.5 12h.01M8.5 16h.01M11.5 16h.01" strokeWidth="2.6" /></>,
  cloud: <path d="M7 18.5a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 8.6a4.8 4.8 0 0 1-1 9.9Z" />,
  phone: <><rect x="7" y="2.8" width="10" height="18.4" rx="3" /><path d="M10.5 5.2h3" /></>,
  list: <><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.8" cy="6" r="1.1" fill="currentColor" stroke="none" /><circle cx="4.8" cy="12" r="1.1" fill="currentColor" stroke="none" /><circle cx="4.8" cy="18" r="1.1" fill="currentColor" stroke="none" /></>,
  layers: <><path d="m12 3.5 9 4.7-9 4.7-9-4.7Z" /><path d="m3.5 12.7 8.5 4.4 8.5-4.4M3.5 17l8.5 4.4L20.5 17" /></>,
  flag: <><path d="M5 21.5v-18" /><path d="M5 4c4-2 7 2 12 0v8c-5 2-8-2-12 0" /></>,
  note: <><path d="M6 3.5h9L19 7.5v12A1.5 1.5 0 0 1 17.5 21h-11A1.5 1.5 0 0 1 5 19.5v-14A1.5 1.5 0 0 1 6.5 4Z" transform="translate(0.5 0)" /><path d="M9 12h6M9 15.5h4" /></>,
  gear: <><circle cx="12" cy="12" r="3.4" /><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5 5l1.8 1.8M17.2 17.2 19 19M19 5l-1.8 1.8M6.8 17.2 5 19" /></>,
  moon: <path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z" />,
  cards: <><rect x="3" y="6" width="14" height="14" rx="3" transform="rotate(-6 10 13)" /><path d="M8.5 4.2A2.5 2.5 0 0 1 11 3h7.5A2.5 2.5 0 0 1 21 5.5v7.5" /></>,
  quiz: <><circle cx="12" cy="12" r="9" /><path d="M9.6 9.2A2.6 2.6 0 1 1 12 12.4v1.4" /><circle cx="12" cy="17.2" r="1.1" fill="currentColor" stroke="none" /></>,
  trash: <><path d="M4 7h16M9.5 7V4.5A1.5 1.5 0 0 1 11 3h2a1.5 1.5 0 0 1 1.5 1.5V7" /><path d="M6.5 7 7.4 19a1.8 1.8 0 0 0 1.8 1.7h5.6A1.8 1.8 0 0 0 16.6 19L17.5 7" /></>,
  play: <path d="M8 5.5v13l11-6.5Z" />,
  bolt: <path d="M13 2.8 4.5 13.5H11L9.8 21.2 18.5 10H12Z" />,
  sparkles: <><path d="M12 3.5 13.8 9 19.5 10.8 13.8 12.6 12 18 10.2 12.6 4.5 10.8 10.2 9Z" /><path d="M18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7Z" /></>,
  route: <><circle cx="6" cy="19" r="2.5" /><circle cx="18" cy="5" r="2.5" /><path d="M8.5 19H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h1" strokeDasharray="3.5 3" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></>,
  github: <path d="M12 3.5a8.5 8.5 0 0 0-2.7 16.6c.4.1.6-.2.6-.4v-1.5c-2.4.5-2.9-1.2-2.9-1.2a2.3 2.3 0 0 0-1-1.3c-.8-.5.1-.5.1-.5a1.8 1.8 0 0 1 1.3.9 1.9 1.9 0 0 0 2.6.7 1.9 1.9 0 0 1 .6-1.2c-1.9-.2-3.9-1-3.9-4.2a3.3 3.3 0 0 1 .9-2.3 3 3 0 0 1 .1-2.3s.7-.2 2.4.9a8.2 8.2 0 0 1 4.4 0c1.7-1.1 2.4-.9 2.4-.9a3 3 0 0 1 .1 2.3 3.3 3.3 0 0 1 .9 2.3c0 3.2-2 4-3.9 4.2a2.1 2.1 0 0 1 .6 1.6v2.4c0 .2.2.5.6.4A8.5 8.5 0 0 0 12 3.5Z" />,
};

function Icon({ name, size = 20, strokeWidth = 1.7 }: { name: string; size?: number; strokeWidth?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[name] ?? PATHS.book}
    </svg>
  );
}

const normalize = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const LEVEL_COLOR: Record<Level, string> = {
  iniciante: "#30D158", "intermediário": "#FF9F0A", "avançado": "#FF453A",
};

function xpOf(state: UserState): number {
  return state.lessonsDone.length * 20 + state.quizXp + state.cardsReviewed.length * 2;
}

function Tile({ icon, color, size = 34 }: { icon: string; color: string; size?: number }) {
  return (
    <span className="icon-tile" style={{
      width: size, height: size, borderRadius: size * 0.27,
      background: `linear-gradient(160deg, ${color}, ${color}b8)`,
    }}>
      <Icon name={icon} size={size * 0.58} strokeWidth={1.9} />
    </span>
  );
}

function SectionLabel({ children }: { children: ReactNode }) {
  return <h2 className="section-label">{children}</h2>;
}

function Sheet({ title, subtitle, onClose, children }: {
  title: string; subtitle?: string; onClose: () => void; children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Fechar" onClick={onClose}
        className="fade-anim absolute inset-0 bg-black/55 backdrop-blur-[3px]" />
      <div className="sheet-anim glass-strong relative flex max-h-[92dvh] w-full max-w-[640px] flex-col overflow-hidden rounded-t-[32px] sm:mx-4 sm:rounded-[32px]"
        style={{ background: "var(--sheet)" }}>
        <div className="flex-none px-5 pb-1 pt-2.5">
          <div className="mx-auto mb-3 h-[5px] w-10 rounded-full" style={{ background: "var(--text3)" }} />
          <div className="flex items-start justify-between gap-3">
            <div>
              {subtitle && (
                <p className="text-[12px] font-bold uppercase tracking-wider" style={{ color: "var(--text3)" }}>{subtitle}</p>
              )}
              <h2 className="text-[22px] font-bold leading-7 tracking-tight">{title}</h2>
            </div>
            <button type="button" onClick={onClose} aria-label="Fechar"
              className="pressable grid h-9 w-9 flex-none place-items-center rounded-full"
              style={{ background: "var(--fill)", color: "var(--text2)" }}>
              <Icon name="x" size={16} strokeWidth={2.2} />
            </button>
          </div>
        </div>
        <div className="overflow-y-auto px-5 pb-safe-offset-6 pt-2">{children}</div>
      </div>
    </div>
  );
}

interface Ctx {
  state: UserState;
  patch: (p: Partial<UserState>) => void;
  clearData: (kind: "profiles" | "history" | "all") => Promise<boolean>;
  openTopic: (id: string) => void;
  openLesson: (id: string) => void;
  openRich: (id: string) => void;
  goTab: (t: Tab) => void;
  openModule: (id: ModuleId, sub?: string | null) => void;
  goLearn: (team: "red" | "blue" | "osint" | "dossie", section?: LearnSection) => void;
  goBank: (module?: string) => void;
  openDossier: () => void;
  openTool: (id: string) => void;
  openUtility: (id: string) => void;
  goLibrary: (source: SourceId) => void;
  goTools: (area?: "pentest" | "osint" | "defesa" | "defesa-ia") => void;
  toolbox: ToolboxProps;
  studio: StudioProps;
  extras: ExtrasProps;
  modules: ModulesProps;
  lockNow: () => void;
}
type LearnSection = "modulos" | "trilhas" | "flashcards" | "quiz";

export function App() {
  const queryClient = useQueryClient();
  const stateQuery = useQuery({ queryKey: ["hacklab-state"], queryFn: () => api.getState({}) });
  const save = useMutation({
    mutationFn: (patch: Partial<UserState>) => api.saveState({ patch }),
    onError: () => { void queryClient.invalidateQueries({ queryKey: ["hacklab-state"] }); },
  });
  const [tab, setTab] = useState<Tab>("inicio");
  const [topicId, setTopicId] = useState<string | null>(null);
  const [lessonId, setLessonId] = useState<string | null>(null);
  const [richId, setRichId] = useState<string | null>(null);
  const [moduleId, setModuleId] = useState<ModuleId | null>(null);
  const [moduleSub, setModuleSub] = useState<string | null>(null);
  const [moduleKey, setModuleKey] = useState(0);
  const [searchView, setSearchView] = useState<"tudo" | "banco" | "ferramentas" | "glossario">("tudo");
  const [searchKey, setSearchKey] = useState(0);
  const [dossierOpen, setDossierOpen] = useState(false);
  const [toolId, setToolId] = useState<string | null>(null);
  const [utilityId, setUtilityId] = useState<string | null>(null);
  const [bankModule, setBankModule] = useState<string>("todos");
  const [saveError, setSaveError] = useState(false);

  // Modo Privacidade: com "salvar perfis/histórico" desligado, alvo e
  // prompts gerados vivem só nesta sessão (memória da tela), nunca no
  // servidor. A tela lê o estado efetivo = servidor + sessão.
  const [sessionVars, setSessionVars] = useState<UserState["workVars"] | null>(null);
  const [sessionProfiles, setSessionProfiles] =
    useState<UserState["targetProfiles"] | null>(null);
  const [sessionTargets, setSessionTargets] =
    useState<UserState["labTargets"] | null>(null);
  const [sessionActive, setSessionActive] = useState<string | null | undefined>(undefined);
  const [sessionHistory, setSessionHistory] =
    useState<UserState["promptHistory"] | null>(null);

  const [locked, setLocked] = useState(false);
  const unlockedRef = useRef(false);
  const lastActivityRef = useRef(Date.now());
  const hiddenAtRef = useRef<number | null>(null);
  const serverState = stateQuery.data?.state;
  const vaultEnabled = serverState?.vault.enabled ?? false;
  const autoLock = serverState?.vault.autoLock ?? "5m";

  useEffect(() => {
    if (vaultEnabled && !unlockedRef.current) setLocked(true);
    if (!vaultEnabled) setLocked(false);
  }, [vaultEnabled]);

  useEffect(() => {
    const bump = () => { lastActivityRef.current = Date.now(); };
    window.addEventListener("pointerdown", bump);
    window.addEventListener("keydown", bump);
    return () => {
      window.removeEventListener("pointerdown", bump);
      window.removeEventListener("keydown", bump);
    };
  }, []);

  useEffect(() => {
    if (!vaultEnabled || locked || autoLock === "nunca") return;
    const limit = autoLock === "imediato" ? 0 : autoLock === "1m" ? 60000 : 300000;
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        hiddenAtRef.current = Date.now();
        if (autoLock === "imediato") { unlockedRef.current = false; setLocked(true); }
      } else if (hiddenAtRef.current !== null) {
        const away = Date.now() - hiddenAtRef.current;
        hiddenAtRef.current = null;
        if (away >= limit) { unlockedRef.current = false; setLocked(true); }
        else lastActivityRef.current = Date.now();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    const timer = window.setInterval(() => {
      if (autoLock !== "imediato" && Date.now() - lastActivityRef.current >= limit) {
        unlockedRef.current = false; setLocked(true);
      }
    }, 10000);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearInterval(timer);
    };
  }, [vaultEnabled, locked, autoLock]);
  const state: UserState | undefined = serverState ? {
    ...serverState,
    workVars: sessionVars ?? serverState.workVars,
    targetProfiles: sessionProfiles ?? serverState.targetProfiles,
    labTargets: sessionTargets ?? serverState.labTargets,
    activeProfileId: sessionActive !== undefined
      ? sessionActive : serverState.activeProfileId,
    promptHistory: sessionHistory ?? serverState.promptHistory,
  } : undefined;

  const saveChain = useRef<Promise<unknown>>(Promise.resolve());
  const patch = (p: Partial<UserState>) => {
    if (!state || !serverState) return;
    const nextPrivacy: PrivacySettings = p.privacy ?? state.privacy;
    let serverPatch: Partial<UserState> = { ...p };
    if (p.privacy) {
      if (state.privacy.saveProfiles && !p.privacy.saveProfiles) {
        setSessionVars(state.workVars);
        setSessionProfiles(state.targetProfiles);
        setSessionTargets(state.labTargets);
        setSessionActive(state.activeProfileId);
      }
      if (!state.privacy.saveProfiles && p.privacy.saveProfiles) {
        serverPatch = {
          ...serverPatch,
          workVars: sessionVars ?? state.workVars,
          targetProfiles: sessionProfiles ?? state.targetProfiles,
          labTargets: sessionTargets ?? state.labTargets,
          activeProfileId: sessionActive !== undefined
            ? sessionActive : state.activeProfileId,
        };
        setSessionVars(null); setSessionProfiles(null);
        setSessionTargets(null); setSessionActive(undefined);
      }
      if (state.privacy.saveHistory && !p.privacy.saveHistory) {
        setSessionHistory(state.promptHistory);
      }
      if (!state.privacy.saveHistory && p.privacy.saveHistory) {
        serverPatch = {
          ...serverPatch,
          promptHistory: sessionHistory ?? state.promptHistory,
        };
        setSessionHistory(null);
      }
    }
    if (!nextPrivacy.saveProfiles) {
      if (serverPatch.workVars) {
        setSessionVars(serverPatch.workVars); delete serverPatch.workVars;
      }
      if (serverPatch.targetProfiles) {
        setSessionProfiles(serverPatch.targetProfiles);
        delete serverPatch.targetProfiles;
      }
      if (serverPatch.labTargets) {
        setSessionTargets(serverPatch.labTargets); delete serverPatch.labTargets;
      }
      if ("activeProfileId" in serverPatch) {
        setSessionActive(serverPatch.activeProfileId ?? null);
        delete serverPatch.activeProfileId;
      }
    }
    if (!nextPrivacy.saveHistory && serverPatch.promptHistory) {
      setSessionHistory(serverPatch.promptHistory);
      delete serverPatch.promptHistory;
    }
    if (Object.keys(serverPatch).length === 0) return;
    const latest = queryClient.getQueryData<{ state: UserState }>(["hacklab-state"])?.state ?? serverState;
    queryClient.setQueryData(["hacklab-state"], { state: { ...latest, ...serverPatch } });
    // Serializa os salvamentos: cliques rápidos (salvar perfil + favoritar)
    // não podem se sobrescrever no servidor.
    saveChain.current = saveChain.current
      .then(() => save.mutateAsync(serverPatch))
      .then(() => setSaveError(false))
      .catch(() => setSaveError(true));
  };

  const clearData = (kind: "profiles" | "history" | "all"): Promise<boolean> => {
    const run = saveChain.current
      .then(() => api.clearData({ kind }))
      .then((res) => {
        queryClient.setQueryData(["hacklab-state"], res);
        if (kind !== "history") {
          setSessionVars(null); setSessionProfiles(null);
          setSessionTargets(null); setSessionActive(undefined);
        }
        if (kind !== "profiles") setSessionHistory(null);
        setSaveError(false);
        return true;
      })
      .catch(() => { setSaveError(true); return false; });
    saveChain.current = run;
    return run;
  };

  if (!state) {
    return (
      <div className="hacklab grid place-items-center" data-theme="dark">
        <div className="glass rounded-[28px] px-8 py-10 text-center">
          <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-[20px] text-white"
            style={{ background: "linear-gradient(150deg,#0A84FF,#BF5AF2)" }}>
            <Icon name="shield" size={32} />
          </div>
          <p className="text-lg font-bold">HackLab</p>
          <p className="mt-1 text-sm" style={{ color: "var(--text2)" }}>
            {stateQuery.isError ? "Não consegui carregar seu progresso." : "Carregando seu laboratório…"}
          </p>
          {stateQuery.isError && (
            <button type="button" onClick={() => void stateQuery.refetch()}
              className="pressable mt-4 rounded-full px-5 py-2.5 font-semibold text-white" style={{ background: "#0A84FF" }}>
              Tentar de novo
            </button>
          )}
        </div>
      </div>
    );
  }

  /* Navegação por módulo: cada atalho antigo cai no hub certo, sem misturar. */
  const openModule = (id: ModuleId, sub: string | null = null) => {
    setUtilityId(null);
    setModuleId(id); setModuleSub(sub);
    setModuleKey((k) => k + 1);
    setTab(id === "casos" ? "casos" : id === "cofre" ? "cofre" : "modulos");
    window.scrollTo({ top: 0 });
  };
  const personaModule: Record<UserState["persona"], string> = {
    red: "red", blue: "blue", osint: "osint", "defesa-ia": "defesa-ia",
    estudante: "aprender", gestor: "defesa-ia",
  };
  const goBank = (module?: string) => {
    setUtilityId(null);
    setBankModule(module ?? personaModule[state.persona]);
    setSearchView("banco"); setSearchKey((k) => k + 1); setTab("buscar");
  };
  const goLearn = (team: "red" | "blue" | "osint" | "dossie", section: LearnSection = "modulos") => {
    if (section === "trilhas") openModule(team === "osint" ? "osint" : team === "blue" ? "blue" : "red", "trilhas");
    else if (section === "flashcards") openModule("aprender", "flashcards");
    else if (section === "quiz") openModule("aprender", "quiz");
    else if (team === "dossie") openModule("casos", "aprender-dossie");
    else openModule(team, "aprender");
  };
  const goLibrary = (source: SourceId) =>
    openModule(source === "osint" ? "osint" : "red", "biblioteca");
  const goTools = (area?: "pentest" | "osint" | "defesa" | "defesa-ia") => {
    if (area === "pentest") openModule("red", "ferramentas");
    else if (area === "osint") openModule("osint", "ferramentas");
    else if (area === "defesa") openModule("blue", "ferramentas");
    else if (area === "defesa-ia") openModule("defesa-ia", "ferramentas");
    else openModule("ferramentas", "catalogo");
  };

  const ctx: Ctx = {
    state, patch, clearData,
    openTopic: (id) => { setTopicId(id); if (state.lastTopic !== id) patch({ lastTopic: id }); },
    openLesson: (id) => { setLessonId(id); if (state.lastLesson !== id) patch({ lastLesson: id }); },
    openRich: (id) => { setRichId(id); if (state.lastLesson !== id) patch({ lastLesson: id }); },
    goTab: (t) => { if (t === "modulos") setModuleId(null); setTab(t); },
    openModule, goLearn, goBank, goLibrary, goTools,
    openDossier: () => setDossierOpen(true),
    openTool: (id) => setToolId(id),
    openUtility: (id) => setUtilityId(id),
    toolbox: {
      vars: state.workVars,
      targets: state.labTargets,
      favorites: state.favorites,
      onVars: (v) => patch({ workVars: v }),
      onTargets: (t) => patch({ labTargets: t }),
      toggleFav: (id) => patch({
        favorites: state.favorites.includes(id)
          ? state.favorites.filter((f) => f !== id)
          : [...state.favorites, id],
      }),
      addToDossier: (title, text) => {
        const block = `\n\n[${title}]\n${text}`;
        if (state.dossiers.length === 0) {
          const d = newDossier("pentest");
          patch({ dossiers: [{ ...d, title: title, tools: text.slice(0, 3900), updatedAt: Date.now() }] });
        } else {
          const [first, ...rest] = state.dossiers;
          if (first) patch({
            dossiers: [{ ...first, tools: (first.tools + block).slice(-3900), updatedAt: Date.now() }, ...rest],
          });
        }
      },
      openDossier: () => setDossierOpen(true),
      openTool: (id) => setToolId(id),
    },
    modules: {
      state, patch,
      openUtility: (id) => setUtilityId(id),
      openDossier: () => { setUtilityId(null); setDossierOpen(true); },
      goLearn, goLibrary, goTools, goBank,
      goTab: (t) => { setUtilityId(null); setTab(t); },
    },
    lockNow: () => { unlockedRef.current = false; setLocked(true); },
    extras: {
      state, patch,
      openUtility: (id) => setUtilityId(id),
      openDossier: () => { setUtilityId(null); setDossierOpen(true); },
      goBank: () => goBank(),
      onLockNow: () => { unlockedRef.current = false; setLocked(true); },
      onPinSet: () => { unlockedRef.current = true; setLocked(false); },
      createDossierFromCase: (c: CaseItem) => {
        const profile = state.targetProfiles.find((x) => x.id === c.profileId);
        const d = newDossier(c.kind === "osint" ? "osint" : "pentest");
        const filled = {
          ...d,
          title: c.name ? `Dossiê — ${c.name}` : d.title,
          client: profile?.label ?? "",
          scope: c.scope,
          objectives: state.workVars.objetivo,
          limitations: "Sem testes destrutivos; sem engenharia social; dados sensíveis mascarados.",
          conclusion: c.notes,
          tools: c.usedItems.join("\n").slice(0, 3900),
          findings: c.findings.length > 0 ? c.findings : d.findings,
          updatedAt: Date.now(),
        };
        patch({ dossiers: [filled, ...state.dossiers] });
        setUtilityId(null); setDossierOpen(true);
      },
    },
    studio: {
      privacy: state.privacy,
      vars: state.workVars,
      profiles: state.targetProfiles,
      activeProfileId: state.activeProfileId,
      history: state.promptHistory,
      playbookProgress: state.playbookProgress,
      onPatch: (sp) => patch(sp),
      onAction: (action) => {
        if (action === "dossie") { setUtilityId(null); setDossierOpen(true); }
        else if (action === "banco") goBank();
        else if (action === "aprender") openModule("aprender", "trilhas");
        else if (action === "flashcards") openModule("aprender", "flashcards");
        else if (action === "quiz") openModule("aprender", "quiz");
        else setUtilityId(action);
      },
    },
  };

  const tabs: { id: Tab; label: string; icon: string }[] = [
    { id: "inicio", label: "Início", icon: "home" },
    { id: "modulos", label: "Módulos", icon: "layers" },
    { id: "buscar", label: "Buscar", icon: "search" },
    { id: "casos", label: "Casos", icon: "doc" },
    { id: "cofre", label: "Cofre", icon: "lock" },
  ];

  if (locked && state.vault.enabled) {
    return (
      <LockScreen onUnlock={() => {
        unlockedRef.current = true;
        lastActivityRef.current = Date.now();
        setLocked(false);
      }} />
    );
  }

  return (
    <PrivacyProvider settings={state.privacy}
      known={collectSensitiveValues(state.workVars, state.targetProfiles, state.labTargets)}>
    <div className="hacklab" data-theme={state.theme}>
      <main className="mx-auto w-full max-w-[760px] px-4 pb-36 pt-safe-offset-4 sm:px-6">
        {saveError && (
          <p role="status" className="glass-soft mb-3 rounded-2xl px-4 py-3 text-sm font-medium" style={{ color: "#FF9F0A" }}>
            Não consegui salvar agora. Confira a conexão — suas alterações ficam nesta tela e tento de novo na próxima ação.
          </p>
        )}
        {tab === "inicio" && <Home ctx={ctx} />}
        {tab === "modulos" && (moduleId && moduleId !== "casos" && moduleId !== "cofre"
          ? <ModuleHub key={moduleKey} ctx={ctx} moduleId={moduleId} initialSub={moduleSub} />
          : <ModulesIndex ctx={ctx} />)}
        {tab === "buscar" && <SearchTab key={searchKey} ctx={ctx} initialView={searchView} initialBankModule={bankModule} />}
        {tab === "casos" && <ModuleHub key={moduleKey} ctx={ctx} moduleId="casos" initialSub={moduleSub} />}
        {tab === "cofre" && <ModuleHub key={moduleKey} ctx={ctx} moduleId="cofre" initialSub={moduleSub} />}
      </main>

      <nav aria-label="Abas principais"
        className="glass-strong fixed bottom-safe-offset-3 left-1/2 z-40 flex w-[min(94vw,520px)] -translate-x-1/2 items-stretch gap-1 rounded-full p-1.5">
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button key={t.id} type="button" aria-pressed={active} aria-label={t.label}
              onClick={() => { if (t.id === "modulos") setModuleId(null); if (t.id === "casos" || t.id === "cofre") setModuleSub(null); setTab(t.id); }}
              className="pressable flex flex-1 flex-col items-center gap-0.5 rounded-full px-1 py-2"
              style={active
                ? { background: "var(--glass2)", boxShadow: "inset 0 1px 0 var(--specular), 0 6px 18px rgba(0,0,0,.28)", color: "#0A84FF" }
                : { color: "var(--text2)" }}>
              <Icon name={t.icon} size={23} strokeWidth={active ? 2 : 1.7} />
              <span className="text-[10.5px] font-semibold leading-none">{t.label}</span>
            </button>
          );
        })}
      </nav>

      {!state.welcomed && (
        <Sheet title="Bem-vinda ao HackLab" onClose={() => patch({ welcomed: true })}>
          <WelcomeBody onStart={() => patch({ welcomed: true })} />
        </Sheet>
      )}
      {topicId && topicById(topicId) && (
        <TopicSheet ctx={ctx} topic={topicById(topicId) as Topic} onClose={() => setTopicId(null)} />
      )}
      {lessonId && lessonById(lessonId) && (
        <LessonSheet ctx={ctx} track={(lessonById(lessonId) as { track: Track }).track}
          lesson={(lessonById(lessonId) as { lesson: Lesson }).lesson}
          onClose={() => setLessonId(null)} />
      )}
      {dossierOpen && <DossierSheet ctx={ctx} onClose={() => setDossierOpen(false)} />}
      {toolId && toolById(toolId) && (
        <Sheet title={(toolById(toolId) as NonNullable<ReturnType<typeof toolById>>).name}
          onClose={() => setToolId(null)}>
          <ToolBody tool={toolById(toolId) as NonNullable<ReturnType<typeof toolById>>} props={ctx.toolbox} />
        </Sheet>
      )}
      {utilityId && (
        <Sheet title={UTILITIES.find((u) => u.id === utilityId)?.title ?? "Ferramenta"}
          subtitle={`Módulo ${moduleDef(utilityModule(utilityId)).title}`}
          onClose={() => setUtilityId(null)}>
          {utilityId === "estudio" ? <PromptStudio {...ctx.studio}
              initialArea={state.persona === "osint" ? "OSINT" : state.persona === "blue" || state.persona === "defesa-ia" || state.persona === "gestor" ? "Blue Team/SOC" : state.persona === "estudante" ? "Estudo/Carreira" : "Red Team"} />
            : utilityId === "playbooks" ? <Playbooks {...ctx.studio} />
            : utilityId === "casos" ? <CasesSection {...ctx.extras} />
            : utilityId === "cofre" ? <VaultSection {...ctx.extras} />
            : utilityId === "codigo-fonte" ? <SourceDownloadSection />
            : utilityId === "mapas" ? <MapsSection {...ctx.extras} />
            : utilityId === "labs" ? <LabsSection {...ctx.extras} />
            : utilityId === "carreira" ? <CareerSection {...ctx.extras} />
            : utilityId === "defesa-ia" ? <AiDefense {...ctx.modules} />
            : <UtilityBody id={utilityId} props={ctx.toolbox} />}
        </Sheet>
      )}
      {richId && richLessonById(richId) && (
        <RichLessonSheet ctx={ctx}
          module={(richLessonById(richId) as { module: Module }).module}
          lesson={(richLessonById(richId) as { lesson: RichLesson }).lesson}
          onClose={() => setRichId(null)} />
      )}
    </div>
    </PrivacyProvider>
  );
}

function WelcomeBody({ onStart }: { onStart: () => void }) {
  const items = [
    { icon: "book", color: "#FF453A", title: "Dois repositórios, um app só", text: "HackTricks e awesome-osint reescritos em fichas completas aqui dentro, com comandos copiáveis — sem abrir GitHub nem site." },
    { icon: "shield", color: "#30D158", title: "Só ambiente autorizado", text: "Tudo aqui é estudo: laboratório próprio, CTF e bug bounty dentro do escopo. Nada de testar sistema dos outros sem permissão." },
    { icon: "sparkles", color: "#BF5AF2", title: "Estúdio de Prompts Adaptados", text: "Coloque alvo e objetivo: o app gera prompts prontos para copiar, com perfis salvos, histórico e playbooks por perfil." },
    { icon: "eyeOff", color: "#64D2FF", title: "Seu IP nunca à mostra", text: "Modo Privacidade ligado: alvo mascarado em todas as telas e prints. Copiar leva o valor real; “Copiar mascarado” é seguro para compartilhar." },
    { icon: "graduation", color: "#0A84FF", title: "Progresso que fica salvo", text: "Lições, favoritos, notas e checklist ficam guardados e você continua de onde parou." },
  ];
  return (
    <div>
      <p className="text-[15px] leading-6" style={{ color: "var(--text2)" }}>
        Seu manual de bolso de hacking ético e OSINT, com a cara dos apps da Apple.
      </p>
      <div className="mt-5 space-y-4">
        {items.map((i) => (
          <div key={i.title} className="flex gap-3.5">
            <Tile icon={i.icon} color={i.color} size={42} />
            <div>
              <p className="font-semibold leading-5">{i.title}</p>
              <p className="mt-0.5 text-sm leading-5" style={{ color: "var(--text2)" }}>{i.text}</p>
            </div>
          </div>
        ))}
      </div>
      <button type="button" onClick={onStart}
        className="pressable mt-7 w-full rounded-full py-3.5 text-[17px] font-semibold text-white"
        style={{ background: "#0A84FF", boxShadow: "0 10px 26px rgba(10,132,255,.4)" }}>
        Começar a estudar
      </button>
    </div>
  );
}

function Ring({ value, size = 92 }: { value: number; size?: number }) {
  const r = (size - 12) / 2;
  const c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth="9"
        style={{ stroke: "var(--fill)" }} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth="9" strokeLinecap="round"
        stroke="url(#ringGrad)" strokeDasharray={c}
        strokeDashoffset={c * (1 - Math.min(1, Math.max(0, value)))}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ transition: "stroke-dashoffset .8s cubic-bezier(.32,.72,.24,1)" }} />
      <defs>
        <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#30D158" /><stop offset="55%" stopColor="#64D2FF" />
          <stop offset="100%" stopColor="#0A84FF" />
        </linearGradient>
      </defs>
      <text x="50%" y="47%" textAnchor="middle" dominantBaseline="middle"
        fontSize={size * 0.26} fontWeight="700" fill="currentColor">
        {Math.round(value * 100)}%
      </text>
      <text x="50%" y="66%" textAnchor="middle" fontSize="10.5" fill="currentColor" opacity="0.55">
        das lições
      </text>
    </svg>
  );
}

function RepoCard({ ctx, source }: { ctx: Ctx; source: SourceId }) {
  const repo = repoById(source);
  const count = TOPICS.filter((t) => t.source === source).length;
  return (
    <article className="glass overflow-hidden rounded-[28px]">
      <div className="px-5 pb-4 pt-5" style={{ background: repo.gradient }}>
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-[14px] bg-white/20 text-white backdrop-blur">
            <Icon name={source === "hacktricks" ? "book" : "eye"} size={26} />
          </span>
          <div className="text-white">
            <h3 className="text-[21px] font-bold leading-6">{repo.name}</h3>
            <p className="text-sm text-white/80">{count} tópicos completos dentro do app</p>
          </div>
        </div>
        <p className="mt-3 font-semibold text-white">{repo.tagline}</p>
      </div>
      <div className="px-5 py-4">
        <p className="text-[15px] leading-6" style={{ color: "var(--text2)" }}>{repo.description}</p>
        <div className="mt-4 flex gap-6">
          {repo.stats.map((s) => (
            <div key={s.label}>
              <p className="text-[17px] font-bold leading-5">{s.value}</p>
              <p className="text-xs" style={{ color: "var(--text2)" }}>{s.label}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <button type="button" onClick={() => ctx.goLibrary(source)}
            aria-label={`Ler ${repo.name} aqui no app`}
            className="pressable inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-[15px] font-semibold text-white"
            style={{ background: repo.color }}>
            <Icon name="book" size={17} /> Ler aqui
          </button>
          <button type="button" onClick={() => ctx.goTools(source === "osint" ? "osint" : "pentest")}
            aria-label={`Abrir ferramentas de ${source === "osint" ? "OSINT" : "Red Team"}`}
            className="pressable glass-soft inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-[15px] font-semibold">
            <Icon name="terminal" size={16} /> Ferramentas do módulo
          </button>
          <button type="button" onClick={() => ctx.openUtility(source === "osint" ? "dorks" : "comandos")}
            aria-label={source === "osint" ? "Abrir construtor de dorks" : "Abrir construtor de comandos"}
            className="pressable glass-soft inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-[15px] font-semibold">
            <Icon name="bolt" size={16} /> {source === "osint" ? "Construtor de dorks" : "Copiar comandos"}
          </button>
        </div>
        <p className="mt-3.5 text-[12.5px]" style={{ color: "var(--text3)" }}>
          Conteúdo reescrito em pt-BR para estudo dentro do app. Fonte de referência:{" "}
          <a href={repo.github} target="_blank" rel="noreferrer" className="underline">
            {repo.owner}/{repo.name}
          </a>
        </p>
      </div>
    </article>
  );
}

function TopicRow({ ctx, topic, last }: { ctx: Ctx; topic: Topic; last?: boolean }) {
  const cat = categoryById(topic.category);
  const fav = ctx.state.favorites.includes(topic.id);
  return (
    <div className={`row-sep flex items-center ${last ? "" : ""}`}>
      <button type="button" onClick={() => ctx.openTopic(topic.id)}
        aria-label={`Abrir tópico ${topic.title}`}
        className="pressable flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left">
        <Tile icon={cat?.icon ?? "book"} color={cat?.color ?? "#0A84FF"} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[16px] font-medium leading-5">{topic.title}</span>
          <span className="mt-0.5 flex items-center gap-2 text-[13px]" style={{ color: "var(--text2)" }}>
            <span style={{ color: LEVEL_COLOR[topic.level] }}>●</span>
            {topic.source === "osint" ? "Módulo OSINT" : "Módulo Red Team"} · {topic.level} · {topic.minutes} min
            {ctx.state.readTopics.includes(topic.id) && (
              <span className="font-semibold" style={{ color: "#30D158" }}>· lido</span>
            )}
          </span>
        </span>
        <span style={{ color: "var(--text3)" }}><Icon name="chevron" size={17} strokeWidth={2.2} /></span>
      </button>
      <button type="button" aria-label={fav ? `Desfavoritar ${topic.title}` : `Favoritar ${topic.title}`}
        aria-pressed={fav}
        onClick={() => ctx.patch({
          favorites: fav
            ? ctx.state.favorites.filter((f) => f !== topic.id)
            : [...ctx.state.favorites, topic.id],
        })}
        className="pressable mr-2 grid h-10 w-10 flex-none place-items-center rounded-full"
        style={{ color: fav ? "#FFD60A" : "var(--text3)" }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill={fav ? "currentColor" : "none"}
          stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
          {PATHS.star}
        </svg>
      </button>
    </div>
  );
}

function markStudyDay(ctx: Ctx): string[] {
  const today = new Date().toISOString().slice(0, 10);
  return ctx.state.studyDates.includes(today)
    ? ctx.state.studyDates
    : [...ctx.state.studyDates, today].slice(-120);
}

/* Tela inicial limpa: saudação, busca, perfil, grade de módulos e um
   único cartão "Continuar". Todo o resto mora dentro do módulo certo. */
function Home({ ctx }: { ctx: Ctx }) {
  const { mask } = usePrivacy();
  const { state } = ctx;
  const session = useSession();
  const [accountOpen, setAccountOpen] = useState(false);
  const firstName = displayName(session.identity);
  const hour = new Date().getHours();
  const greeting = hour < 6 ? "Boa madrugada" : hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";

  const openCase = [...state.cases]
    .filter((c) => c.status !== "concluído" && c.status !== "arquivado")
    .sort((a, b) => b.updatedAt - a.updatedAt)[0];
  const lastRich = richLessonById(state.lastLesson);
  const nextLesson = (() => {
    if (lastRich && !state.lessonsDone.includes(lastRich.lesson.id)) {
      return { label: lastRich.lesson.title, module: moduleOfLesson(lastRich.module.id), open: () => ctx.openRich(lastRich.lesson.id) };
    }
    for (const mod of ALL_MODULES) {
      const l = mod.lessons.find((x) => !state.lessonsDone.includes(x.id));
      if (l) return { label: l.title, module: moduleOfLesson(mod.id), open: () => ctx.openRich(l.id) };
    }
    return null;
  })();

  return (
    <div className="rise">
      <header className="flex items-start justify-between gap-3 pb-1 pt-2">
        <div>
          <p className="text-[15px] font-medium" style={{ color: "var(--text2)" }}>
            {greeting}{firstName ? `, ${firstName}` : ""}
          </p>
          <h1 className="large-title">HackLab</h1>
        </div>
        <button type="button" onClick={() => setAccountOpen(true)}
          aria-label={session.identity ? `Conta de ${session.identity.email}` : "Conta e sessão"}
          className="pressable glass-soft mt-1 grid h-11 w-11 flex-none place-items-center rounded-full text-[13px] font-bold"
          style={{ color: "#fff", background: "linear-gradient(150deg,#5E5CE6,#BF5AF2)" }}>
          {session.identity ? initials(session.identity) : <Icon name="people" size={19} />}
        </button>
      </header>

      <button type="button" onClick={() => ctx.goTab("buscar")}
        aria-label="Buscar no HackLab"
        className="pressable glass-soft mt-3 flex w-full items-center gap-2.5 rounded-full px-4 py-3 text-left">
        <span style={{ color: "var(--text2)" }}><Icon name="search" size={19} /></span>
        <span className="text-[16px]" style={{ color: "var(--text3)" }}>
          Buscar lição, comando, prompt, caso…
        </span>
      </button>

      <div className="mt-6">
        <PersonaPicker {...ctx.modules} />
      </div>

      <div className="mt-6">
        <SectionLabel>Módulos</SectionLabel>
        <ModuleGrid persona={state.persona} onOpen={(id) => ctx.openModule(id)} />
      </div>

      {(openCase || nextLesson) && (
        <div className="mt-7">
          <SectionLabel>Continuar de onde parou</SectionLabel>
          {openCase ? (
            <button type="button" onClick={() => ctx.openModule("casos", "casos")}
              aria-label={`Continuar caso ${mask(openCase.name || "sem nome", true)}`}
              className="pressable glass flex w-full items-center gap-4 rounded-[26px] p-4 text-left">
              <Tile icon="doc" color="#5E5CE6" size={46} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px] font-bold leading-5">
                  {mask(openCase.name || "Caso sem nome", true)}
                </span>
                <span className="mt-0.5 block text-[13px]" style={{ color: "var(--text2)" }}>
                  Módulo Casos &amp; Dossiê · {openCase.kind} · {openCase.status}
                </span>
              </span>
              <span style={{ color: "var(--text3)" }}><Icon name="chevron" size={18} strokeWidth={2.2} /></span>
            </button>
          ) : nextLesson ? (
            <button type="button" onClick={nextLesson.open}
              aria-label={`Continuar lição ${nextLesson.label}`}
              className="pressable glass flex w-full items-center gap-4 rounded-[26px] p-4 text-left">
              <Tile icon="play" color="#0A84FF" size={46} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px] font-bold leading-5">{nextLesson.label}</span>
                <span className="mt-0.5 block text-[13px]" style={{ color: "var(--text2)" }}>
                  {nextLesson.module} · {state.lessonsDone.length} de {TOTAL_ALL_LESSONS} lições
                </span>
              </span>
              <span style={{ color: "var(--text3)" }}><Icon name="chevron" size={18} strokeWidth={2.2} /></span>
            </button>
          ) : null}
        </div>
      )}

      {accountOpen && (
        <Sheet title="Sua conta" subtitle="Sessão Cloudflare Access"
          onClose={() => setAccountOpen(false)}>
          <div className="flex items-center gap-3.5">
            <span className="grid h-[52px] w-[52px] flex-none place-items-center rounded-full text-[17px] font-bold text-white"
              style={{ background: "linear-gradient(150deg,#5E5CE6,#BF5AF2)" }}>
              {session.identity ? initials(session.identity) : "?"}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[16px] font-semibold">
                {session.identity?.email ?? "Sessão não identificada"}
              </p>
              <p className="text-[13px]" style={{ color: "var(--text2)" }}>
                {session.preview ? "Prévia local de desenvolvimento" : "Autenticada pelo Cloudflare Access"}
              </p>
            </div>
          </div>

          <div className="glass-soft mt-5 overflow-hidden rounded-[18px]">
            {[
              ["Provedor", session.identity?.idp?.name ?? session.identity?.idp?.type ?? "Cloudflare Access"],
              ["País do login", session.identity?.geo?.country ?? "não informado"],
              ["Sessão", session.status === "authenticated" ? "Ativa neste navegador" : "Expirada"],
            ].map(([label, value], index) => (
              <div key={label} className={`flex items-start justify-between gap-4 px-4 py-3 ${index < 2 ? "border-b" : ""}`}
                style={{ borderColor: "var(--separator)" }}>
                <span className="text-[14px]" style={{ color: "var(--text2)" }}>{label}</span>
                <span className="text-right text-[14px] font-medium">{value}</span>
              </div>
            ))}
          </div>

          <p className="mt-4 px-1 text-[12.5px] leading-5" style={{ color: "var(--text3)" }}>
            O login protege a entrada no HackLab. Progresso, casos e notas continuam salvos
            apenas neste navegador — sair da conta não apaga seus dados locais.
          </p>

          <button type="button" onClick={() => { setAccountOpen(false); void session.signOut(); }}
            className="pressable mt-5 flex w-full items-center justify-center gap-2 rounded-full py-3 text-[15px] font-semibold"
            style={{ background: "rgba(255,69,58,.14)", color: "#FF453A", border: "0.5px solid rgba(255,69,58,.3)" }}>
            <Icon name="lock" size={16} strokeWidth={2} /> Sair desta sessão
          </button>
        </Sheet>
      )}
    </div>
  );
}

function CopyButton({ text, label, generic = false }: {
  text: string; label: string; generic?: boolean;
}) {
  return <CopyPair text={text} label={label} generic={generic} />;
}

function TerminalBlock({ vars, commands }: { vars: string; commands: { cmd: string; desc: string }[] }) {
  const { mask } = usePrivacy();
  const all = [vars, ...commands.map((c) => c.cmd)].join("\n");
  return (
    <div className="overflow-hidden rounded-[20px] border border-white/10 bg-[#0b0e14] text-[#e6edf3]">
      <div className="flex items-center gap-2 border-b border-white/10 px-4 py-2.5">
        <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F57]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#FEBC2E]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#28C840]" />
        <span className="ml-1 text-xs font-medium text-white/50">terminal · laboratório autorizado</span>
        <span className="ml-auto"><CopyButton generic text={all} label="Copiar todos os comandos" /></span>
      </div>
      <div className="px-4 py-3">
        <pre className="mono whitespace-pre-wrap break-all text-[13px] leading-5 text-[#7ee787]">{mask(vars)}</pre>
        {commands.map((c) => (
          <div key={c.cmd} className="mt-3.5">
            <div className="flex items-start gap-2">
              <pre className="mono min-w-0 flex-1 whitespace-pre-wrap break-all text-[13.5px] leading-5">
                <span className="text-[#64D2FF]">$ </span>{mask(c.cmd)}
              </pre>
              <CopyButton generic text={c.cmd} label="Copiar comando" />
            </div>
            <p className="mt-1 text-[13px] leading-5 text-white/55">{mask(c.desc)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function FavButton({ ctx, id, label }: { ctx: Ctx; id: string; label: string }) {
  const fav = ctx.state.favorites.includes(id);
  return (
    <button type="button" aria-pressed={fav}
      aria-label={fav ? `Desfavoritar ${label}` : `Favoritar ${label}`}
      onClick={() => ctx.patch({
        favorites: fav ? ctx.state.favorites.filter((f) => f !== id) : [...ctx.state.favorites, id],
      })}
      className="pressable inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-[15px] font-semibold"
      style={fav
        ? { background: "rgba(255,214,10,.18)", color: "#FFD60A" }
        : { background: "var(--fill)", color: "var(--text)" }}>
      <svg width="17" height="17" viewBox="0 0 24 24" fill={fav ? "currentColor" : "none"}
        stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">{PATHS.star}</svg>
      {fav ? "Favoritado" : "Favoritar"}
    </button>
  );
}

function DoneButton({ ctx, id }: { ctx: Ctx; id: string }) {
  const done = ctx.state.lessonsDone.includes(id);
  return (
    <button type="button" aria-pressed={done}
      onClick={() => ctx.patch({
        lessonsDone: done
          ? ctx.state.lessonsDone.filter((l) => l !== id)
          : [...ctx.state.lessonsDone, id],
        studyDates: markStudyDay(ctx),
      })}
      className="pressable inline-flex flex-1 items-center justify-center gap-2 rounded-full px-4 py-3 text-[16px] font-semibold text-white"
      style={{ background: done ? "#30D158" : "#0A84FF", boxShadow: `0 10px 26px ${done ? "rgba(48,209,88,.35)" : "rgba(10,132,255,.38)"}` }}>
      <Icon name="check" size={18} strokeWidth={2.4} />
      {done ? "Concluída · +20 XP" : "Marcar como concluída"}
    </button>
  );
}

function Learn({ ctx, initialTeam, initialSection, embedded = false }: {
  ctx: Ctx; initialTeam: "red" | "blue" | "osint" | "dossie"; initialSection: LearnSection;
  embedded?: boolean;
}) {
  const [team, setTeam] = useState(initialTeam);
  const [section, setSection] = useState<LearnSection>(initialSection);
  const modules = team === "red" ? RED_MODULES : team === "blue" ? BLUE_MODULES : team === "osint" ? OSINT_MODULES : DOSSIER_MODULES;
  const accent = team === "red" ? "#FF453A" : team === "blue" ? "#0A84FF" : team === "osint" ? "#BF5AF2" : "#FF9F0A";
  const teamLessons = modules.flatMap((m) => m.lessons);
  const teamDone = teamLessons.filter((l) => ctx.state.lessonsDone.includes(l.id)).length;

  return (
    <div className={embedded ? "" : "rise"}>
      {!embedded && (
      <header className="pb-1 pt-2">
        <p className="text-[15px] font-medium" style={{ color: "var(--text2)" }}>
          {team === "red" ? "Atacar para testar, com autorização" : team === "blue" ? "Defender, detectar e responder" : team === "osint" ? "Inteligência de fontes abertas, com ética" : "Relatório no nível da sua especialização"}
        </p>
        <h1 className="large-title">Aprender</h1>
      </header>
      )}

      {!embedded && (
      <div className="glass-soft seg mt-3" role="group" aria-label="Escolher área">
        {([
          { id: "red", label: "Red Team", color: "#FF453A" },
          { id: "blue", label: "Blue Team", color: "#0A84FF" },
          { id: "osint", label: "OSINT", color: "#BF5AF2" },
          { id: "dossie", label: "Dossiê", color: "#FF9F0A" },
        ] as const).map((t) => (
          <button key={t.id} type="button" aria-pressed={team === t.id}
            onClick={() => { setTeam(t.id); setSection("modulos"); }}
            style={team === t.id ? { color: t.color } : undefined}>
            {t.label}
          </button>
        ))}
      </div>
      )}
      {!embedded && (
      <div className="glass-soft seg mt-2.5" role="group" aria-label="Seção de estudos">
        {([
          { id: "modulos", label: "Módulos" },
          { id: "trilhas", label: "Trilhas" },
          { id: "flashcards", label: "Flashcards" },
          { id: "quiz", label: "Quiz" },
        ] as const).map((s) => (
          <button key={s.id} type="button" aria-pressed={section === s.id}
            onClick={() => setSection(s.id)}>
            {s.label}
          </button>
        ))}
      </div>
      )}

      {section === "modulos" && (
        <div className="mt-5">
          {team === "red" && (
            <section className="glass mb-5 rounded-[28px] p-5" aria-label="Minha especialização">
              <div className="flex items-center gap-4">
                <span className="grid h-14 w-14 flex-none place-items-center rounded-[18px] text-white"
                  style={{ background: "linear-gradient(150deg,#FF453A,#7a1622)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.45)" }}>
                  <Icon name="graduation" size={28} />
                </span>
                <div>
                  <h2 className="text-[19px] font-bold leading-6">Minha Especialização Red Team</h2>
                  <p className="text-sm leading-5" style={{ color: "var(--text2)" }}>
                    Programa Hackers do Bem · Formação em Cibersegurança<br />
                    80 horas · 17/02/2025 a 05/04/2025 · certificado em 11/05/2025
                  </p>
                </div>
              </div>
              <ProgressBar value={teamLessons.length ? teamDone / teamLessons.length : 0} color={accent} />
              <p className="mt-2 text-[13px]" style={{ color: "var(--text2)" }}>
                {teamDone} de {teamLessons.length} lições revisadas no app
              </p>
            </section>
          )}
          {team !== "red" && (
            <section className="glass mb-5 rounded-[28px] p-5">
              <h2 className="text-[19px] font-bold leading-6">
                {team === "blue" ? "Blue Team: a arte de defender" : team === "osint" ? "OSINT de elite" : "Dossiê & Relatório"}
              </h2>
              <p className="mt-1 text-sm leading-5" style={{ color: "var(--text2)" }}>
                {team === "blue"
                  ? "SOC, logs, hardening, resposta a incidentes e estudo de caso — com comandos e prompts prontos."
                  : team === "osint"
                    ? "Método, dorks, infraestrutura, imagens, análise e OPSEC — em linguagem fácil, com ética e LGPD."
                    : "Modelo baseado no Estudo de Caso da Especialização Red Team — Hackers do Bem, de Juliana Ramos (2025)."}
              </p>
              <ProgressBar value={teamLessons.length ? teamDone / teamLessons.length : 0} color={accent} />
              <p className="mt-2 text-[13px]" style={{ color: "var(--text2)" }}>
                {teamDone} de {teamLessons.length} lições concluídas
              </p>
            </section>
          )}

          {modules.map((mod) => {
            const done = mod.lessons.filter((l) => ctx.state.lessonsDone.includes(l.id)).length;
            return (
              <div key={mod.id} className="mb-6">
                <div className="flex items-center gap-3 px-1">
                  <Tile icon={mod.icon} color={mod.color} size={38} />
                  <div className="min-w-0 flex-1">
                    <h3 className="font-bold leading-5">{mod.name}</h3>
                    <p className="truncate text-[13px]" style={{ color: "var(--text2)" }}>{mod.subtitle}</p>
                  </div>
                  <span className="text-[13px] font-semibold" style={{ color: accent }}>{done}/{mod.lessons.length}</span>
                </div>
                <div className="glass-soft group-list mt-2.5">
                  {mod.lessons.map((lesson) => {
                    const isDone = ctx.state.lessonsDone.includes(lesson.id);
                    return (
                      <button key={lesson.id} type="button" onClick={() => ctx.openRich(lesson.id)}
                        aria-label={`Abrir lição ${lesson.title}`}
                        className="pressable row-sep flex w-full items-center gap-3 px-4 py-3.5 text-left">
                        <span className="grid h-8 w-8 flex-none place-items-center rounded-full"
                          style={isDone
                            ? { background: "#30D158", color: "#fff" }
                            : { background: "var(--fill)", color: "var(--text2)" }}>
                          <Icon name={isDone ? "check" : "play"} size={15} strokeWidth={2.3} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[16px] font-medium leading-5">{lesson.title}</span>
                          <span className="text-[13px]" style={{ color: "var(--text2)" }}>
                            {lesson.minutes} min · comandos + prompt pronto
                          </span>
                        </span>
                        <span style={{ color: "var(--text3)" }}><Icon name="chevron" size={17} strokeWidth={2.2} /></span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
          {team === "osint" && <OsintTips />}
          {team === "dossie" && (
            <button type="button" onClick={() => ctx.openDossier()}
              aria-label="Abrir o Montador de Dossiê"
              className="pressable glass flex w-full items-center gap-4 rounded-[28px] p-5 text-left">
              <span className="grid h-14 w-14 flex-none place-items-center rounded-[18px] text-white"
                style={{ background: "linear-gradient(150deg,#FF9F0A,#FF453A)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.45)" }}>
                <Icon name="doc" size={28} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] font-bold leading-6">Montador de Dossiê</span>
                <span className="mt-0.5 block text-sm leading-5" style={{ color: "var(--text2)" }}>
                  Preencha, adicione achados e gere o relatório completo no seu modelo — pentest ou OSINT, com rascunhos salvos.
                </span>
              </span>
              <span style={{ color: "var(--text3)" }}><Icon name="chevron" size={19} strokeWidth={2.2} /></span>
            </button>
          )}
        </div>
      )}

      {section === "trilhas" && <Tracks ctx={ctx} />}
      {section === "flashcards" && <Flashcards ctx={ctx} />}
      {section === "quiz" && <QuizView ctx={ctx} />}
    </div>
  );
}

function ProgressBar({ value, color }: { value: number; color: string }) {
  return (
    <div className="mt-4 h-2 overflow-hidden rounded-full" style={{ background: "var(--fill)" }}>
      <div className="h-full rounded-full" style={{
        width: `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%`, background: color,
        transition: "width .8s cubic-bezier(.32,.72,.24,1)",
      }} />
    </div>
  );
}

function OsintTips() {
  const [index, setIndex] = useState(0);
  const tip = OSINT_TIPS[index % OSINT_TIPS.length] as string;
  return (
    <section aria-label="Dicas rápidas de OSINT" className="glass mt-2 rounded-[28px] p-5">
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-bold">
          <span style={{ color: "#BF5AF2" }}><Icon name="bolt" size={19} /></span>
          Dicas rápidas de especialista
        </h3>
        <span className="text-[13px] font-semibold" style={{ color: "var(--text2)" }}>
          {(index % OSINT_TIPS.length) + 1}/{OSINT_TIPS.length}
        </span>
      </div>
      <p key={index} className="flip mt-4 min-h-[64px] text-[20px] font-semibold leading-7">{tip}</p>
      <div className="mt-3 flex gap-2.5">
        <button type="button" aria-label="Dica anterior"
          onClick={() => setIndex((i) => (i - 1 + OSINT_TIPS.length) % OSINT_TIPS.length)}
          className="pressable glass-soft flex-1 rounded-full py-2.5 font-semibold">Anterior</button>
        <button type="button" aria-label="Próxima dica"
          onClick={() => setIndex((i) => i + 1)}
          className="pressable flex-1 rounded-full py-2.5 font-semibold text-white" style={{ background: "#BF5AF2" }}>
          Próxima dica
        </button>
      </div>
    </section>
  );
}

function Tracks({ ctx, ids }: { ctx: Ctx; ids?: string[] }) {
  const tracks = ids ? TRACKS.filter((t) => ids.includes(t.id)) : TRACKS;
  return (
    <div className="mt-5">
      {tracks.map((track) => {
        const done = track.lessons.filter((l) => ctx.state.lessonsDone.includes(l.id)).length;
        return (
          <div key={track.id} className="mb-6">
            <div className="flex items-center gap-3 px-1">
              <Tile icon={track.icon} color={track.color} size={38} />
              <div className="min-w-0 flex-1">
                <h3 className="font-bold leading-5">{track.name}</h3>
                <p className="truncate text-[13px]" style={{ color: "var(--text2)" }}>{track.subtitle}</p>
              </div>
              <span className="text-[13px] font-semibold" style={{ color: track.color }}>{done}/{track.lessons.length}</span>
            </div>
            <div className="glass-soft group-list mt-2.5">
              {track.lessons.map((lesson) => {
                const isDone = ctx.state.lessonsDone.includes(lesson.id);
                return (
                  <button key={lesson.id} type="button" onClick={() => ctx.openLesson(lesson.id)}
                    aria-label={`Abrir lição ${lesson.title}`}
                    className="pressable row-sep flex w-full items-center gap-3 px-4 py-3.5 text-left">
                    <span className="grid h-8 w-8 flex-none place-items-center rounded-full"
                      style={isDone ? { background: "#30D158", color: "#fff" } : { background: "var(--fill)", color: "var(--text2)" }}>
                      <Icon name={isDone ? "check" : "play"} size={15} strokeWidth={2.3} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[16px] font-medium leading-5">{lesson.title}</span>
                      <span className="text-[13px]" style={{ color: "var(--text2)" }}>{lesson.minutes} min de leitura</span>
                    </span>
                    <span style={{ color: "var(--text3)" }}><Icon name="chevron" size={17} strokeWidth={2.2} /></span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Flashcards({ ctx }: { ctx: Ctx }) {
  const today = new Date().toISOString().slice(0, 10);
  const [queue] = useState<string[]>(() => {
    const due = FLASHCARDS.filter((c) => {
      const srs = ctx.state.cardSrs[c.id];
      return srs && srs.due <= today;
    }).map((c) => c.id);
    const fresh = FLASHCARDS.filter((c) => !ctx.state.cardSrs[c.id]).map((c) => c.id);
    const later = FLASHCARDS.filter((c) => {
      const srs = ctx.state.cardSrs[c.id];
      return srs && srs.due > today;
    }).map((c) => c.id);
    return [...due, ...fresh, ...later];
  });
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [graded, setGraded] = useState(0);
  const cardId = queue[index % Math.max(1, queue.length)];
  const card = FLASHCARDS.find((c) => c.id === cardId) ?? (FLASHCARDS[0] as (typeof FLASHCARDS)[number]);
  const dueToday = FLASHCARDS.filter((c) => {
    const srs = ctx.state.cardSrs[c.id];
    return srs && srs.due <= today;
  }).length;
  const reviewed = ctx.state.cardsReviewed.includes(card.id);

  const grade = (kind: "errei" | "lembrei" | "facil") => {
    const prev = ctx.state.cardSrs[card.id];
    const reps = kind === "errei" ? 0 : (prev?.reps ?? 0) + 1;
    const interval = kind === "errei" ? 1
      : kind === "facil" ? Math.min(60, Math.max(4, (prev?.interval ?? 1) * 2))
      : [1, 3, 7, 14, 30][Math.min(reps - 1, 4)] ?? 30;
    const dueDate = new Date(Date.now() + interval * 86400000).toISOString().slice(0, 10);
    ctx.patch({
      cardSrs: { ...ctx.state.cardSrs, [card.id]: { due: dueDate, interval, reps } },
      cardsReviewed: reviewed ? ctx.state.cardsReviewed : [...ctx.state.cardsReviewed, card.id],
      studyDates: markStudyDay(ctx),
    });
    setGraded((g) => g + 1);
    setFlipped(false);
    setIndex((i) => i + 1);
  };

  return (
    <div className="mt-5">
      <p className="px-1 text-sm leading-5" style={{ color: "var(--text2)" }}>
        Revisão espaçada: o app mostra primeiro o que vence hoje
        ({dueToday} para revisar hoje · {graded} avaliado(s) agora).
        Toque no cartão para virar e diga como foi — ele agenda a próxima revisão.
      </p>
      <button type="button" aria-label={flipped ? "Voltar para a pergunta" : "Mostrar a resposta"}
        onClick={() => setFlipped((f) => !f)}
        className="pressable glass mt-4 flex min-h-[260px] w-full flex-col items-center justify-center rounded-[32px] p-7 text-center">
        <span className="text-[12px] font-bold uppercase tracking-wider" style={{ color: "#BF5AF2" }}>
          {flipped ? "Resposta" : "Pergunta"} · cartão {card.id.replace("c", "")}/{FLASHCARDS.length}
          {ctx.state.cardSrs[card.id] && ctx.state.cardSrs[card.id]!.due <= today ? " · revisar hoje" : ""}
        </span>
        <span key={`${card.id}-${flipped}`} className="flip mt-4 text-[21px] font-semibold leading-8">
          {flipped ? card.back : card.front}
        </span>
        <span className="mt-5 text-[13px]" style={{ color: "var(--text3)" }}>
          {flipped ? "Como foi? Avalie abaixo" : "Toque para revelar"}
        </span>
      </button>
      {flipped ? (
        <div className="mt-4 grid grid-cols-3 gap-2.5">
          <button type="button" onClick={() => grade("errei")} aria-label="Errei, revisar amanhã"
            className="pressable rounded-full py-3 font-semibold text-white" style={{ background: "#FF453A" }}>
            Errei · amanhã
          </button>
          <button type="button" onClick={() => grade("lembrei")} aria-label="Lembrei, agendar próxima revisão"
            className="pressable rounded-full py-3 font-semibold text-white" style={{ background: "#0A84FF" }}>
            Lembrei
          </button>
          <button type="button" onClick={() => grade("facil")} aria-label="Fácil, espaçar mais a revisão"
            className="pressable rounded-full py-3 font-semibold text-white" style={{ background: "#30D158" }}>
            Fácil
          </button>
        </div>
      ) : (
        <div className="mt-4 flex gap-2.5">
          <button type="button" aria-label="Cartão anterior"
            onClick={() => { setFlipped(false); setIndex((i) => (i - 1 + queue.length) % queue.length); }}
            className="pressable glass-soft flex-1 rounded-full py-3 font-semibold">Anterior</button>
          <button type="button" aria-label="Pular cartão"
            onClick={() => { setFlipped(false); setIndex((i) => i + 1); }}
            className="pressable flex-1 rounded-full py-3 font-semibold text-white" style={{ background: "#BF5AF2" }}>
            Pular
          </button>
        </div>
      )}
      <p className="mt-3 px-1 text-[13px]" style={{ color: "var(--text3)" }}>
        {ctx.state.cardsReviewed.length} de {FLASHCARDS.length} cartões já revisados ·
        acertar espaça (1, 3, 7, 14, 30 dias), errar volta para amanhã.
      </p>
    </div>
  );
}

function QuizView({ ctx }: { ctx: Ctx }) {
  const [order, setOrder] = useState<number[]>(() => QUIZ.map((_, i) => i));
  const [pos, setPos] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const q = QUIZ[order[pos] ?? 0] as (typeof QUIZ)[number];

  const restart = () => {
    setOrder(QUIZ.map((_, i) => i).sort(() => Math.random() - 0.5));
    setPos(0); setPicked(null); setScore(0); setFinished(false);
  };
  const pick = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    if (i === q.correct) setScore((s) => s + 1);
  };
  const advance = () => {
    if (pos + 1 >= QUIZ.length) {
      const finalScore = score;
      setFinished(true);
      ctx.patch({
        quizBest: Math.max(ctx.state.quizBest, finalScore),
        quizXp: ctx.state.quizXp + finalScore * 5,
        studyDates: markStudyDay(ctx),
      });
    } else {
      setPos((p) => p + 1); setPicked(null);
    }
  };

  if (finished) {
    return (
      <div className="glass mt-5 rounded-[32px] p-7 text-center">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full text-white"
          style={{ background: "linear-gradient(150deg,#30D158,#0A84FF)" }}>
          <Icon name="quiz" size={30} />
        </span>
        <h3 className="mt-4 text-[24px] font-bold">Você acertou {score} de {QUIZ.length}</h3>
        <p className="mt-1 text-[15px]" style={{ color: "var(--text2)" }}>
          +{score * 5} XP · seu recorde é {Math.max(ctx.state.quizBest, score)} acertos
        </p>
        <button type="button" onClick={restart}
          className="pressable mt-5 rounded-full px-6 py-3 font-semibold text-white" style={{ background: "#0A84FF" }}>
          Jogar de novo
        </button>
      </div>
    );
  }

  return (
    <div className="mt-5">
      <div className="flex items-center justify-between px-1 text-sm font-medium" style={{ color: "var(--text2)" }}>
        <span>Pergunta {pos + 1} de {QUIZ.length}</span>
        <span>{score} acertos</span>
      </div>
      <ProgressBar value={pos / QUIZ.length} color="#0A84FF" />
      <div className="glass mt-4 rounded-[28px] p-5">
        <h3 className="text-[19px] font-bold leading-7">{q.question}</h3>
        <div className="mt-4 space-y-2.5">
          {q.options.map((opt, i) => {
            const isCorrect = i === q.correct;
            const isPicked = i === picked;
            const style = picked === null
              ? { background: "var(--fill)" }
              : isCorrect
                ? { background: "rgba(48,209,88,.22)", color: "#30D158" }
                : isPicked
                  ? { background: "rgba(255,69,58,.2)", color: "#FF453A" }
                  : { background: "var(--fill)", opacity: 0.55 };
            return (
              <button key={opt} type="button" onClick={() => pick(i)}
                aria-label={`Responder: ${opt}`}
                className="pressable flex w-full items-center gap-3 rounded-[18px] px-4 py-3.5 text-left text-[16px] font-medium"
                style={style}>
                <span className="flex-1">{opt}</span>
                {picked !== null && isCorrect && <Icon name="check" size={19} strokeWidth={2.4} />}
                {picked !== null && isPicked && !isCorrect && <Icon name="x" size={17} strokeWidth={2.4} />}
              </button>
            );
          })}
        </div>
        {picked !== null && (
          <div className="fade-anim mt-4">
            <p className="rounded-[18px] px-4 py-3 text-[15px] leading-6" style={{ background: "var(--fill)" }}>
              <strong>{picked === q.correct ? "Isso aí. " : "Quase. "}</strong>{q.explanation}
            </p>
            <button type="button" onClick={advance}
              className="pressable mt-3 w-full rounded-full py-3 font-semibold text-white" style={{ background: "#0A84FF" }}>
              {pos + 1 >= QUIZ.length ? "Ver resultado" : "Próxima pergunta"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function Library({ ctx, initialSource, initialView, embedded = false }: {
  ctx: Ctx; initialSource: SourceId; initialView: "topicos" | "ferramentas";
  embedded?: boolean;
}) {
  const [source, setSource] = useState<SourceId>(initialSource);
  const [view, setView] = useState<"topicos" | "ferramentas">(initialView);
  const repo = repoById(source);
  const cats = CATEGORIES.filter((c) => c.source === source);
  const readCount = TOPICS.filter((t) => t.source === source && ctx.state.readTopics.includes(t.id)).length;
  return (
    <div className={embedded ? "" : "rise"}>
      {!embedded && (
      <>
      <header className="pb-1 pt-2">
        <p className="text-[15px] font-medium" style={{ color: "var(--text2)" }}>Leitura completa aqui dentro, sem abrir site</p>
        <h1 className="large-title">Biblioteca</h1>
      </header>
      <div className="glass-soft seg mt-3" role="group" aria-label="Tópicos ou ferramentas">
        <button type="button" aria-pressed={view === "topicos"} onClick={() => setView("topicos")}>Tópicos</button>
        <button type="button" aria-pressed={view === "ferramentas"} onClick={() => setView("ferramentas")}>
          Ferramentas ({TOOLS.length})
        </button>
      </div>
      </>
      )}

      {view === "ferramentas" ? (
        <div className="mt-4">
          <p className="px-1 text-sm leading-5" style={{ color: "var(--text2)" }}>
            Catálogo completo por módulo/perfil — Red, Blue/SOC, OSINT, Defesa contra IA,
            Forense, Nuvem, Mobile, Web, Rede, Senhas/identidade e Automação: para quem é,
            para que serve, quando usar e comando pronto com os seus alvos.
          </p>
          <div className="mt-3"><ToolCatalog props={ctx.toolbox} /></div>
        </div>
      ) : (
        <>
          {!embedded && (
          <div className="glass-soft seg mt-3" role="group" aria-label="Escolher repositório">
            <button type="button" aria-pressed={source === "hacktricks"} onClick={() => setSource("hacktricks")}
              style={source === "hacktricks" ? { color: "#FF453A" } : undefined}>HackTricks</button>
            <button type="button" aria-pressed={source === "osint"} onClick={() => setSource("osint")}
              style={source === "osint" ? { color: "#0A84FF" } : undefined}>awesome-osint</button>
          </div>
          )}
          <div className="mt-5"><RepoCard ctx={ctx} source={source} /></div>
          <p className="mt-4 px-1 text-sm leading-5" style={{ color: "var(--text2)" }}>
            {TOPICS.filter((t) => t.source === source).length} tópicos de {repo.name} em leitura
            completa dentro do app: o que é, quando usar, passo a passo, comandos copiáveis,
            exemplo de laboratório, erros comuns e defesa.
            {readCount > 0 ? ` Você já leu ${readCount}.` : ""}
          </p>
          {cats.map((cat) => {
            const topics = TOPICS.filter((t) => t.category === cat.id);
            return (
              <div key={cat.id} className="mt-6">
                <div className="flex items-center gap-3 px-1">
                  <Tile icon={cat.icon} color={cat.color} size={38} />
                  <div>
                    <h3 className="font-bold leading-5">{cat.name}</h3>
                    <p className="text-[13px]" style={{ color: "var(--text2)" }}>{cat.subtitle}</p>
                  </div>
                </div>
                <div className="glass-soft group-list mt-2.5">
                  {topics.map((topic, i) => (
                    <TopicRow key={topic.id} ctx={ctx} topic={topic} last={i === topics.length - 1} />
                  ))}
                </div>
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}

function HighlightedVars({ text, vars }: { text: string; vars: UserState["workVars"] }) {
  const { maskOn } = usePrivacy();
  const values = [vars.alvo, vars.dominio, vars.usuario]
    .filter((v) => v && v.length >= 3)
    .map((v) => (maskOn ? maskValue(v) : v))
    .sort((a, b) => b.length - a.length);
  if (values.length === 0) return <>{text}</>;
  const escaped = values.map((v) => v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const parts = text.split(new RegExp(`(${escaped.join("|")})`, "g"));
  return (
    <>
      {parts.map((part, i) => values.includes(part)
        ? <mark key={i} className="rounded px-0.5 font-semibold" style={{ background: "rgba(191,90,242,.45)", color: "#fff" }}>{part}</mark>
        : <span key={i}>{part}</span>)}
    </>
  );
}

function BankCard({ ctx, item }: { ctx: Ctx; item: BankItem }) {
  const { mask } = usePrivacy();
  const hasVars = /\{(ALVO|DOMINIO|USUARIO|OBJETIVO|CONTEXTO|TIPO_ALVO)\}|\$(ALVO|DOMINIO|USUARIO|URL|REDE)/.test(item.text);
  const baseText = item.kind === "prompt" && !hasVars
    ? `Contexto do meu alvo autorizado: {ALVO} ({TIPO_ALVO}), domínio relacionado {DOMINIO}, contexto {CONTEXTO}. Objetivo: {OBJETIVO}.\n\n${item.text}`
    : item.text;
  const shownText = applyVars(baseText, ctx.state.workVars);
  const shownVars = item.vars ? applyVars(item.vars, ctx.state.workVars) : undefined;
  const kindLabel = item.kind === "comando" ? "Comando" : item.kind === "prompt" ? "Prompt pronto" : "Modelo";
  const kindColor = item.kind === "comando" ? "#30D158" : item.kind === "prompt" ? "#BF5AF2" : "#FF9F0A";
  const level = item.level ?? "intermediário";
  return (
    <article className="glass-soft rounded-[24px] p-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-bold uppercase tracking-wide" style={{ color: kindColor }}>
            {kindLabel} · {item.category} · {level}
          </p>
          <h3 className="mt-0.5 font-bold leading-5">{item.title}</h3>
          <p className="mt-0.5 text-sm leading-5" style={{ color: "var(--text2)" }}>{item.purpose}</p>
        </div>
        <FavButton ctx={ctx} id={item.id} label={item.title} />
      </div>
      {shownVars && (
        <p className="mono mt-3 text-[13px]" style={{ color: "#30D158" }}>{mask(shownVars)}</p>
      )}
      <div className="mt-2.5 overflow-hidden rounded-[16px] border border-white/10 bg-[#0b0e14]">
        <pre className="mono max-h-[220px] overflow-y-auto whitespace-pre-wrap break-words px-4 py-3 text-[13px] leading-5 text-[#e6edf3]">
          <HighlightedVars text={mask(shownText, true)} vars={ctx.state.workVars} />
        </pre>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="text-[12.5px]" style={{ color: "var(--text3)" }}>
          {item.kind === "comando"
            ? "Já com seus alvos. Use só no laboratório autorizado. "
            : "Variáveis destacadas já preenchidas com seu alvo ativo. "}
          <PrivacyNote />
        </span>
        <CopyButton generic text={shownText}
          label={`Copiar ${item.title}`} />
      </div>
    </article>
  );
}

/* Um item, um módulo dono. É esta tabela que separa OSINT de Red Team
   na busca, no banco de prompts e nos hubs. */
const BANK_MODULE: Record<string, string> = {
  "Reconhecimento e enumeração": "red", "Reconhecimento": "red", "Enumeração": "red",
  "Web e APIs": "red", "Web": "red", "Linux": "red",
  "Windows e Active Directory": "red", "Windows/AD": "red",
  "Rede e serviços": "red", "Nuvem": "red", "Mobile": "red",
  "OSINT": "osint",
  "Blue Team e SOC": "blue", "Blue Team/Logs": "blue",
  "Relatório e dossiê": "casos", "Relatório": "casos", "Modelos": "casos",
  "Automação e Python": "ferramentas", "Revisão de código segura": "ferramentas",
  "Estudo e carreira": "aprender", "Estudo": "aprender",
  "Gestão e trabalho": "casos",
};
const bankModuleOf = (category: string): string => BANK_MODULE[category] ?? "ferramentas";

function moduleOfUtility(id: string): string {
  return `Módulo ${moduleDef(utilityModule(id)).title}`;
}

function moduleOfLesson(moduleId: string): string {
  if (RED_MODULES.some((m) => m.id === moduleId)) return "Módulo Red Team";
  if (BLUE_MODULES.some((m) => m.id === moduleId)) return "Módulo Blue Team / SOC";
  if (OSINT_MODULES.some((m) => m.id === moduleId)) return "Módulo OSINT";
  if (DOSSIER_MODULES.some((m) => m.id === moduleId)) return "Módulo Casos & Dossiê";
  return "Módulo Aprender & Carreira";
}
const lessonModuleId = (moduleId: string): string =>
  RED_MODULES.some((m) => m.id === moduleId) ? "red"
  : BLUE_MODULES.some((m) => m.id === moduleId) ? "blue"
  : OSINT_MODULES.some((m) => m.id === moduleId) ? "osint"
  : DOSSIER_MODULES.some((m) => m.id === moduleId) ? "casos" : "aprender";

const SEARCH_MODULE_ORDER = ["defesa-ia", "red", "blue", "osint", "ferramentas", "casos", "aprender", "cofre"];

function SearchTab({ ctx, initialView, initialBankModule = "todos" }: {
  ctx: Ctx; initialView: "tudo" | "banco" | "ferramentas" | "glossario"; initialBankModule?: string;
}) {
  const { mask } = usePrivacy();
  const [view, setView] = useState(initialView);
  const [query, setQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState<"todos" | SourceId>("todos");
  const [levelFilter, setLevelFilter] = useState<"todos" | Level>("todos");
  const [favOnly, setFavOnly] = useState(false);
  const [bankModule, setBankModule] = useState(initialBankModule);
  const [bankCat, setBankCat] = useState("Todas");
  const [bankKind, setBankKind] = useState<"todos" | "prompt" | "comando" | "modelo">("todos");
  const [bankLevel, setBankLevel] = useState<"todos" | Level>("todos");
  const [bankVisible, setBankVisible] = useState(24);
  const q = normalize(query.trim());

  const topicResults = useMemo(() => TOPICS.filter((t) => {
    if (sourceFilter !== "todos" && t.source !== sourceFilter) return false;
    if (levelFilter !== "todos" && t.level !== levelFilter) return false;
    if (favOnly && !ctx.state.favorites.includes(t.id)) return false;
    if (!q) return true;
    const extra = topicExtra(t);
    const hay = normalize(`${t.title} ${t.tags.join(" ")} ${t.what} ${t.why} ${extra.commands.map((c) => c.cmd).join(" ")}`);
    return q.split(/\s+/).every((w) => hay.includes(w));
  }), [q, sourceFilter, levelFilter, favOnly, ctx.state.favorites]);

  const lessonResults = useMemo(() => {
    if (!q) return [];
    return ALL_MODULES.flatMap((mod) => mod.lessons.map((l) => ({ mod, l }))).filter(({ l }) => {
      const hay = normalize(`${l.title} ${l.explanation.join(" ")} ${l.commands.map((c) => c.cmd).join(" ")} ${l.prompt}`);
      return q.split(/\s+/).every((w) => hay.includes(w));
    }).slice(0, 12);
  }, [q]);

  const glossaryResults = useMemo(() => GLOSSARY.filter((g) =>
    !q || normalize(`${g.term} ${g.definition}`).includes(q)), [q]);

  const bankResults = useMemo(() => BANK.filter((item) => {
    if (view === "banco" && bankModule !== "todos" && bankModuleOf(item.category) !== bankModule) return false;
    if (bankCat !== "Todas" && item.category !== bankCat) return false;
    if (bankKind !== "todos" && item.kind !== bankKind) return false;
    if (bankLevel !== "todos" && (item.level ?? "intermediário") !== bankLevel) return false;
    if (favOnly && view === "banco" && !ctx.state.favorites.includes(item.id)) return false;
    if (!q) return true;
    return q.split(/\s+/).every((w) =>
      normalize(`${item.title} ${item.purpose} ${item.text} ${item.category}`).includes(w));
  }), [q, bankModule, bankCat, bankKind, bankLevel, favOnly, view, ctx.state.favorites]);

  const toolResults = useMemo(() => TOOLS.filter((t) => {
    if (favOnly && view === "ferramentas" && !ctx.state.favorites.includes(t.id)) return false;
    if (!q) return true;
    const hay = normalize(`${t.name} ${t.purpose} ${t.category} ${t.command ?? ""} ${t.when}`);
    return q.split(/\s+/).every((w) => hay.includes(w));
  }), [q, favOnly, view, ctx.state.favorites]);

  const utilityResults = useMemo(() => UTILITIES.filter((u) =>
    q && normalize(`${u.title} ${u.sub}`).split(/\s+/).some((w) => w.startsWith(q)) ||
    (q !== "" && normalize(`${u.title} ${u.sub}`).includes(q))), [q]);

  const commandResults = useMemo(() => COMMANDS.filter((c) =>
    !q || normalize(`${c.command} ${c.description} ${c.category}`).includes(q)), [q]);

  const extraResults = useMemo(() => !q ? [] : SEARCH_INDEX.filter((e) =>
    q.split(/\s+/).every((w) => normalize(`${e.title} ${e.sub}`).includes(w))).slice(0, 10), [q]);

  const aiResults = useMemo(() => !q ? [] : AI_SEARCH.filter((e) =>
    q.split(/\s+/).every((w) => normalize(`${e.title} ${e.sub} ${e.terms}`).includes(w))), [q]);

  const caseResults = useMemo(() => !q ? [] : ctx.state.cases.filter((c) =>
    normalize(`${c.name} ${c.kind} ${c.status}`).includes(q)).slice(0, 6), [q, ctx.state.cases]);

  const nothing = view === "tudo" && q && topicResults.length === 0 && lessonResults.length === 0 &&
    glossaryResults.length === 0 && bankResults.length === 0 && commandResults.length === 0 &&
    toolResults.length === 0 && utilityResults.length === 0 &&
    extraResults.length === 0 && caseResults.length === 0 && aiResults.length === 0;

  return (
    <div className="rise">
      <header className="pb-1 pt-2">
        <p className="text-[15px] font-medium" style={{ color: "var(--text2)" }}>Resultados agrupados por módulo, sem mistura</p>
        <h1 className="large-title">Buscar</h1>
      </header>

      <label className="glass-soft mt-3 flex items-center gap-2.5 rounded-full px-4 py-3">
        <span style={{ color: "var(--text2)" }}><Icon name="search" size={19} /></span>
        <input value={query} onChange={(e) => setQuery(e.target.value)}
          aria-label="Buscar no HackLab" placeholder="Buscar tópico, comando, prompt, termo…"
          className="min-w-0 flex-1 bg-transparent text-[16px]" />
        {query && (
          <button type="button" aria-label="Limpar busca" onClick={() => setQuery("")}
            className="pressable grid h-7 w-7 place-items-center rounded-full"
            style={{ background: "var(--fill)", color: "var(--text2)" }}>
            <Icon name="x" size={13} strokeWidth={2.4} />
          </button>
        )}
      </label>

      <div className="glass-soft seg mt-3" role="group" aria-label="Tipo de resultado">
        {([
          { id: "tudo", label: "Tudo" },
          { id: "banco", label: "Banco" },
          { id: "ferramentas", label: "Ferramentas" },
          { id: "glossario", label: "Glossário" },
        ] as const).map((v) => (
          <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => setView(v.id)}>
            {v.label}
          </button>
        ))}
      </div>

      {view === "tudo" && (
        <>
          <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Filtros">
            {([
              { label: "Todas as fontes", active: sourceFilter === "todos", fn: () => setSourceFilter("todos") },
              { label: "Red Team (HackTricks)", active: sourceFilter === "hacktricks", fn: () => setSourceFilter("hacktricks") },
              { label: "OSINT (awesome-osint)", active: sourceFilter === "osint", fn: () => setSourceFilter("osint") },
              { label: "Iniciante", active: levelFilter === "iniciante", fn: () => setLevelFilter(levelFilter === "iniciante" ? "todos" : "iniciante") },
              { label: "Intermediário", active: levelFilter === "intermediário", fn: () => setLevelFilter(levelFilter === "intermediário" ? "todos" : "intermediário") },
              { label: "Avançado", active: levelFilter === "avançado", fn: () => setLevelFilter(levelFilter === "avançado" ? "todos" : "avançado") },
              { label: "Favoritos", active: favOnly, fn: () => setFavOnly((f) => !f) },
            ]).map((chip) => (
              <button key={chip.label} type="button" aria-pressed={chip.active} onClick={chip.fn}
                className="chip pressable glass-soft"
                style={chip.active ? { background: "#0A84FF", color: "#fff" } : { color: "var(--text2)" }}>
                {chip.label}
              </button>
            ))}
          </div>

          {nothing && (
            <div className="glass-soft mt-6 rounded-[28px] p-7 text-center">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-full" style={{ background: "var(--fill)", color: "var(--text2)" }}>
                <Icon name="search" size={26} />
              </span>
              <p className="mt-3 font-semibold">Nada por aqui com “{query}”</p>
              <p className="mt-1 text-sm" style={{ color: "var(--text2)" }}>
                Tente outra palavra, sem acento mesmo, ou limpe os filtros.
              </p>
              <button type="button" onClick={() => { setQuery(""); setSourceFilter("todos"); setLevelFilter("todos"); setFavOnly(false); }}
                className="pressable mt-4 rounded-full px-5 py-2.5 font-semibold text-white" style={{ background: "#0A84FF" }}>
                Limpar busca e filtros
              </button>
            </div>
          )}

          {/* Resultados AGRUPADOS por módulo: cabeçalho do módulo, só itens dele. */}
          {SEARCH_MODULE_ORDER.map((mid) => {
            const def = moduleDef(mid);
            const rows: ReactNode[] = [];
            const cards: ReactNode[] = [];
            if (mid === "defesa-ia") aiResults.forEach((e) => rows.push(
              <button key={e.id} type="button" onClick={() => ctx.openModule("defesa-ia", "central")}
                aria-label={`Abrir ${e.title}`}
                className="pressable row-sep flex w-full items-center gap-3 px-4 py-3.5 text-left">
                <Tile icon="shield" color="#64D2FF" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium leading-5">{e.title}</span>
                  <span className="text-[13px]" style={{ color: "var(--text2)" }}>{e.sub}</span>
                </span>
                <span style={{ color: "var(--text3)" }}><Icon name="chevron" size={17} strokeWidth={2.2} /></span>
              </button>));
            if (mid === "casos") caseResults.forEach((c) => rows.push(
              <button key={c.id} type="button"
                onClick={() => { setPendingQuery(c.name); ctx.openModule("casos", "casos"); }}
                aria-label={`Abrir caso ${mask(c.name || "sem nome", true)}`}
                className="pressable row-sep flex w-full items-center gap-3 px-4 py-3.5 text-left">
                <Tile icon="doc" color="#5E5CE6" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium leading-5">{mask(c.name || "Caso sem nome", true)}</span>
                  <span className="text-[13px]" style={{ color: "var(--text2)" }}>Caso · {c.kind} · {c.status}</span>
                </span>
                <span style={{ color: "var(--text3)" }}><Icon name="chevron" size={17} strokeWidth={2.2} /></span>
              </button>));
            extraResults.filter((e) => utilityModule(e.utility) === mid).forEach((e) => rows.push(
              <button key={e.id} type="button"
                onClick={() => { setPendingQuery(e.query); ctx.openUtility(e.utility); }}
                aria-label={`Abrir ${e.title}`}
                className="pressable row-sep flex w-full items-center gap-3 px-4 py-3.5 text-left">
                <Tile icon="compass" color={def.color} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium leading-5">{e.title}</span>
                  <span className="text-[13px]" style={{ color: "var(--text2)" }}>{e.sub}</span>
                </span>
                <span style={{ color: "var(--text3)" }}><Icon name="chevron" size={17} strokeWidth={2.2} /></span>
              </button>));
            lessonResults.filter(({ mod }) => lessonModuleId(mod.id) === mid).forEach(({ mod, l }) => rows.push(
              <button key={l.id} type="button" onClick={() => ctx.openRich(l.id)}
                aria-label={`Abrir lição ${l.title}`}
                className="pressable row-sep flex w-full items-center gap-3 px-4 py-3.5 text-left">
                <Tile icon={mod.icon} color={mod.color} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium leading-5">{l.title}</span>
                  <span className="text-[13px]" style={{ color: "var(--text2)" }}>Lição · {mod.name} · {l.minutes} min</span>
                </span>
                <span style={{ color: "var(--text3)" }}><Icon name="chevron" size={17} strokeWidth={2.2} /></span>
              </button>));
            if (q) utilityResults.filter((u) => utilityModule(u.id) === mid).forEach((u) => rows.push(
              <button key={u.id} type="button" onClick={() => ctx.openUtility(u.id)}
                aria-label={`Abrir ${u.title}`}
                className="pressable row-sep flex w-full items-center gap-3 px-4 py-3.5 text-left">
                <Tile icon="terminal" color={u.color} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium leading-5">{u.title}</span>
                  <span className="text-[13px]" style={{ color: "var(--text2)" }}>Usar agora · {u.sub}</span>
                </span>
                <span style={{ color: "var(--text3)" }}><Icon name="chevron" size={17} strokeWidth={2.2} /></span>
              </button>));
            if (q && mid === "ferramentas") toolResults.slice(0, 8).forEach((t) => rows.push(
              <button key={t.id} type="button" onClick={() => ctx.openTool(t.id)}
                aria-label={`Abrir ferramenta ${t.name}`}
                className="pressable row-sep flex w-full items-center gap-3 px-4 py-3.5 text-left">
                <Tile icon="terminal" color={t.area === "osint" ? "#0A84FF" : t.area === "defesa" ? "#30D158" : t.area === "defesa-ia" ? "#64D2FF" : "#FF453A"} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium leading-5">{t.name}</span>
                  <span className="block truncate text-[13px]" style={{ color: "var(--text2)" }}>
                    Catálogo · {t.area === "osint" ? "OSINT" : t.area === "defesa" ? "Blue / SOC" : t.area === "defesa-ia" ? "Defesa contra IA" : "Red Team"} · {t.purpose}
                  </span>
                </span>
                <span style={{ color: "var(--text3)" }}><Icon name="chevron" size={17} strokeWidth={2.2} /></span>
              </button>));
            topicResults
              .filter((t) => (t.source === "osint" ? "osint" : "red") === mid)
              .slice(0, 15)
              .forEach((topic) => rows.push(<TopicRow key={topic.id} ctx={ctx} topic={topic} />));
            if (q) bankResults.filter((i) => bankModuleOf(i.category) === mid).slice(0, 4)
              .forEach((item) => cards.push(<BankCard key={item.id} ctx={ctx} item={item} />));
            if (q && mid === "aprender" && glossaryResults.length > 0) {
              cards.push(<GlossaryList key="glossario" items={glossaryResults.slice(0, 8)} />);
            }
            if (!q) commandResults
              .filter((c) => (["cmd3", "cmd4", "cmd5", "cmd12"].includes(c.id) ? "osint" : c.id === "cmd8" ? "blue" : "red") === mid)
              .forEach((c) => cards.push(
                <div key={c.id} className="glass-soft rounded-[22px] p-4">
                  <div className="flex items-start gap-3">
                    <pre className="mono min-w-0 flex-1 whitespace-pre-wrap break-all text-[14px] font-medium leading-5">{mask(c.command)}</pre>
                    <CopyButton generic text={c.command} label="Copiar comando rápido" />
                  </div>
                  <p className="mt-1.5 text-sm" style={{ color: "var(--text2)" }}>{c.description} · comando rápido de consulta</p>
                </div>));
            if (rows.length === 0 && cards.length === 0) return null;
            return (
              <div key={mid} className="mt-7">
                <h2 className="section-label" style={{ color: def.color }}>
                  Módulo {def.title}
                </h2>
                {rows.length > 0 && <div className="glass-soft group-list">{rows}</div>}
                {cards.length > 0 && <div className="mt-3 space-y-3">{cards}</div>}
              </div>
            );
          })}
          {!q && (
            <p className="mt-4 px-1 text-[13px]" style={{ color: "var(--text3)" }}>
              Comandos rápidos de consulta, separados por módulo, para laboratório próprio ou autorizado.
            </p>
          )}
        </>
      )}

      {view === "banco" && (
        <div className="mt-4">
          <button type="button" onClick={() => ctx.openUtility("estudio")}
            aria-label="Abrir Estúdio de Prompts Adaptados"
            className="pressable flex w-full items-center gap-3.5 rounded-[26px] p-4 text-left text-white"
            style={{ background: "linear-gradient(135deg,#5E5CE6,#BF5AF2)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.45), 0 14px 34px rgba(94,92,230,.38)" }}>
            <span className="grid h-11 w-11 flex-none place-items-center rounded-[14px] bg-white/20">
              <Icon name="sparkles" size={23} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold leading-5">Estúdio de Prompts Adaptados</span>
              <span className="text-[13px] leading-4 text-white/85">
                Seu alvo + objetivo viram 4 prompts prontos para copiar.
              </span>
            </span>
            <Icon name="chevron" size={18} strokeWidth={2.2} />
          </button>
          <p className="mt-4 px-1 text-sm leading-5" style={{ color: "var(--text2)" }}>
            {BANK.filter((i) => i.kind === "prompt").length} prompts,{" "}
            {BANK.filter((i) => i.kind === "comando").length} comandos e{" "}
            {BANK.filter((i) => i.kind === "modelo").length} modelos — todos já preenchidos
            com seu alvo ativo, variáveis destacadas e mascaradas na tela. <PrivacyNote />
          </p>
          <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Módulo do banco">
            {[{ id: "todos", title: "Todos os módulos", color: "#0A84FF" },
              ...MODULE_DEFS.filter((m) => m.id !== "cofre")].map((m) => (
              <button key={m.id} type="button" aria-pressed={bankModule === m.id}
                aria-label={`Banco do módulo ${m.title}`}
                onClick={() => { setBankModule(m.id); setBankCat("Todas"); setBankVisible(24); }}
                className="chip pressable glass-soft"
                style={bankModule === m.id ? { background: m.color, color: "#fff" } : { color: "var(--text2)" }}>
                {m.title}
              </button>
            ))}
          </div>
          <div className="glass-soft seg mt-3" role="group" aria-label="Tipo de item do banco">
            {([
              { id: "todos", label: "Todos" }, { id: "prompt", label: "Prompts" },
              { id: "comando", label: "Comandos" }, { id: "modelo", label: "Modelos" },
            ] as const).map((o) => (
              <button key={o.id} type="button" aria-pressed={bankKind === o.id}
                aria-label={`Mostrar ${o.label}`}
                onClick={() => { setBankKind(o.id); setBankVisible(24); }}>{o.label}</button>
            ))}
          </div>
          <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Nível dos prompts">
            {([
              { id: "todos", label: "Todos os níveis" }, { id: "iniciante", label: "Iniciante" },
              { id: "intermediário", label: "Intermediário" }, { id: "avançado", label: "Avançado" },
            ] as const).map((o) => (
              <button key={o.id} type="button" aria-pressed={bankLevel === o.id}
                aria-label={`Nível ${o.label}`}
                onClick={() => { setBankLevel(o.id); setBankVisible(24); }}
                className="chip pressable glass-soft"
                style={bankLevel === o.id ? { background: "#BF5AF2", color: "#fff" } : { color: "var(--text2)" }}>
                {o.label}
              </button>
            ))}
            <button type="button" aria-pressed={favOnly} aria-label="Somente favoritos do banco"
              onClick={() => { setFavOnly((f) => !f); setBankVisible(24); }}
              className="chip pressable glass-soft"
              style={favOnly ? { background: "#FFD60A", color: "#1c1c1e" } : { color: "var(--text2)" }}>
              Favoritos
            </button>
          </div>
          <div className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Categorias do banco">
            {["Todas", ...BANK_CATEGORIES.filter((c) => bankModule === "todos" || bankModuleOf(c) === bankModule)].map((cat) => (
              <button key={cat} type="button" aria-pressed={bankCat === cat}
                aria-label={`Categoria ${cat}`}
                onClick={() => { setBankCat(cat); setBankVisible(24); }}
                className="chip pressable glass-soft"
                style={bankCat === cat ? { background: "#FF9F0A", color: "#fff" } : { color: "var(--text2)" }}>
                {cat}
              </button>
            ))}
          </div>
          <p className="mt-2 px-1 text-[13px] font-medium" style={{ color: "var(--text2)" }}>
            {bankResults.length} resultado(s){bankModule !== "todos" ? ` no módulo ${moduleDef(bankModule).title}` : ", agrupados por módulo"}
          </p>
          {bankResults.length === 0 ? (
            <div className="glass-soft mt-5 rounded-[28px] p-7 text-center">
              <p className="font-semibold">Nenhum item aqui ainda</p>
              <p className="mt-1 text-sm" style={{ color: "var(--text2)" }}>
                {favOnly ? "Favorite itens do banco tocando em Favoritar." : "Tente outra categoria, nível ou busca."}
              </p>
            </div>
          ) : (
            <>
              <div className="mt-4 space-y-7">
                {SEARCH_MODULE_ORDER
                  .map((mid) => ({ mid, items: bankResults.slice(0, bankVisible).filter((i) => bankModuleOf(i.category) === mid) }))
                  .filter((g) => g.items.length > 0)
                  .map((g) => (
                    <div key={g.mid}>
                      <h2 className="section-label" style={{ color: moduleDef(g.mid).color }}>
                        Módulo {moduleDef(g.mid).title} ({g.items.length})
                      </h2>
                      <div className="space-y-3">
                        {g.items.map((item) => <BankCard key={item.id} ctx={ctx} item={item} />)}
                      </div>
                    </div>
                  ))}
              </div>
              {bankVisible < bankResults.length && (
                <button type="button" onClick={() => setBankVisible((v) => v + 24)}
                  aria-label="Mostrar mais itens do banco"
                  className="pressable glass-soft mt-4 w-full rounded-full py-3.5 font-semibold">
                  Mostrar mais ({bankResults.length - bankVisible} restantes)
                </button>
              )}
            </>
          )}
        </div>
      )}

      {view === "ferramentas" && (
        <div className="mt-4">
          <SectionLabel>Caixa de ferramentas</SectionLabel>
          <UtilityGrid onOpen={(id) => ctx.openUtility(id)} />
          <div className="mt-6">
            <SectionLabel>Catálogo de ferramentas</SectionLabel>
            <ToolCatalog props={ctx.toolbox} />
          </div>
        </div>
      )}

      {view === "glossario" && (
        <div className="mt-5">
          <p className="px-1 text-sm" style={{ color: "var(--text2)" }}>
            {GLOSSARY.length} termos explicados em linguagem simples.
          </p>
          <div className="mt-3"><GlossaryList items={glossaryResults} /></div>
          {glossaryResults.length === 0 && (
            <p className="glass-soft mt-4 rounded-[24px] p-6 text-center text-sm" style={{ color: "var(--text2)" }}>
              Nenhum termo com “{query}”. Tente outra palavra.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function GlossaryList({ items }: { items: { term: string; definition: string }[] }) {
  return (
    <div className="glass-soft group-list">
      {items.map((g) => (
        <div key={g.term} className="row-sep px-4 py-3.5">
          <p className="font-semibold leading-5">{g.term}</p>
          <p className="mt-0.5 text-[15px] leading-6" style={{ color: "var(--text2)" }}>{g.definition}</p>
        </div>
      ))}
    </div>
  );
}

function PrivacySwitch({ icon, color, label, sub, checked, onChange }: {
  icon: string; color: string; label: string; sub: string;
  checked: boolean; onChange: (v: boolean) => void;
}) {
  return (
    <div className="row-sep flex items-center gap-3 px-4 py-3.5">
      <Tile icon={icon} color={color} />
      <span className="min-w-0 flex-1">
        <span className="block font-medium leading-5">{label}</span>
        <span className="block text-[13px] leading-4" style={{ color: "var(--text2)" }}>{sub}</span>
      </span>
      <button type="button" role="switch" aria-checked={checked} aria-label={label}
        onClick={() => onChange(!checked)}
        className="pressable relative h-[32px] w-[52px] flex-none rounded-full"
        style={{
          background: checked ? "#30D158" : "var(--fill)",
          transition: "background .3s cubic-bezier(.32,.72,.24,1)",
        }}>
        <span className="absolute top-[2px] h-[28px] w-[28px] rounded-full bg-white"
          style={{
            left: checked ? 22 : 2,
            boxShadow: "0 3px 8px rgba(0,0,0,.3)",
            transition: "left .3s cubic-bezier(.32,.72,.24,1)",
          }} />
      </button>
    </div>
  );
}

function PrivacySettingsSection({ ctx }: { ctx: Ctx }) {
  const { state } = ctx;
  const privacy = state.privacy;
  const [confirm, setConfirm] = useState<"profiles" | "history" | "all" | null>(null);
  const [busy, setBusy] = useState(false);
  const [doneMsg, setDoneMsg] = useState("");
  const setPrivacy = (patch: Partial<PrivacySettings>) =>
    ctx.patch({ privacy: { ...privacy, ...patch } });
  const profileCount = state.targetProfiles.length + state.labTargets.length;
  const runClear = async (kind: "profiles" | "history" | "all") => {
    setBusy(true);
    const ok = await ctx.clearData(kind);
    setBusy(false);
    setConfirm(null);
    setDoneMsg(ok
      ? kind === "profiles" ? "Perfis de alvo apagados. O alvo voltou ao exemplo fictício."
        : kind === "history" ? "Histórico de prompts apagado."
        : "Tudo que era seu neste app foi apagado. O conteúdo educacional continua aqui."
      : "Não consegui apagar agora. Confira a conexão e tente de novo.");
  };
  const deleteRows: {
    kind: "profiles" | "history" | "all"; label: string; sub: string;
    confirmText: string;
  }[] = [
    {
      kind: "profiles", label: "Apagar perfis de alvo",
      sub: profileCount > 0 ? `${profileCount} salvo(s) neste app` : "Nenhum perfil salvo",
      confirmText: "Apagar todos os perfis e alvos favoritos salvos? O alvo ativo volta ao exemplo fictício do laboratório.",
    },
    {
      kind: "history", label: "Apagar histórico de prompts",
      sub: state.promptHistory.length > 0
        ? `${state.promptHistory.length} prompt(s) gerado(s) guardado(s)` : "Histórico vazio",
      confirmText: "Apagar todo o histórico de prompts gerados, incluindo favoritos?",
    },
    {
      kind: "all", label: "Apagar tudo que é meu neste app",
      sub: "Progresso, notas, favoritos, dossiês, perfis e histórico",
      confirmText: "Apagar tudo que é seu neste app: progresso, XP, notas, favoritos, checklist, dossiês, perfis de alvo e histórico? O conteúdo educacional (lições, biblioteca, banco) continua. Isso não tem volta.",
    },
  ];
  return (
    <div className="mt-7">
      <SectionLabel>Privacidade · seu IP nunca à mostra</SectionLabel>
      <div className="glass-soft group-list">
        <PrivacySwitch icon="eyeOff" color="#64D2FF"
          label="Mascarar alvos na tela"
          sub="IP, domínio, URL, username e e-mail ocultos em todas as telas e prints. O olho mostra só por alguns segundos."
          checked={privacy.maskTargets}
          onChange={(v) => setPrivacy({ maskTargets: v })} />
        <PrivacySwitch icon="doc" color="#BF5AF2"
          label="Salvar histórico de prompts"
          sub={privacy.saveHistory
            ? "Prompts gerados ficam guardados para reutilizar."
            : "Desligado: prompt gerado vale só nesta sessão e some ao fechar."}
          checked={privacy.saveHistory}
          onChange={(v) => setPrivacy({ saveHistory: v })} />
        <PrivacySwitch icon="lock" color="#30D158"
          label="Salvar perfis de alvo"
          sub={privacy.saveProfiles
            ? "Perfis e alvo ativo ficam guardados para preencher o app."
            : "Desligado: o alvo vale só nesta sessão e some ao fechar."}
          checked={privacy.saveProfiles}
          onChange={(v) => setPrivacy({ saveProfiles: v })} />
      </div>
      <p className="mt-3 px-1 text-[13.5px] leading-5" style={{ color: "var(--text2)" }}>
        Onde seus dados ficam: só no seu estado neste app, para você continuar de onde parou.
        A geração de prompts e comandos é local — nada é enviado para fora, nada fica público.
        Na tela o alvo fica mascarado; ao tocar em Copiar vai o valor real, e
        “Copiar mascarado” é o seguro para print ou compartilhar.
        {(!privacy.saveProfiles || !privacy.saveHistory) &&
          " O que já estava salvo antes de desligar continua guardado até você apagar abaixo."}
      </p>
      <div className="glass-soft group-list mt-3">
        {deleteRows.map((row) => confirm === row.kind ? (
          <div key={row.kind} className="row-sep px-4 py-4">
            <p className="text-[15px] leading-6">{row.confirmText}</p>
            <div className="mt-3 flex gap-2.5">
              <button type="button" onClick={() => setConfirm(null)} disabled={busy}
                className="pressable glass-soft flex-1 rounded-full py-2.5 font-semibold">
                Cancelar
              </button>
              <button type="button" disabled={busy} onClick={() => void runClear(row.kind)}
                aria-label={`Confirmar: ${row.label}`}
                className="pressable flex-1 rounded-full py-2.5 font-semibold text-white"
                style={{ background: "#FF453A" }}>
                {busy ? "Apagando…" : "Apagar de vez"}
              </button>
            </div>
          </div>
        ) : (
          <button key={row.kind} type="button" onClick={() => { setConfirm(row.kind); setDoneMsg(""); }}
            aria-label={row.label}
            className="pressable row-sep flex w-full items-center gap-3 px-4 py-3.5 text-left">
            <Tile icon="trash" color="#FF453A" />
            <span className="min-w-0 flex-1">
              <span className="block font-medium leading-5" style={{ color: "#FF453A" }}>{row.label}</span>
              <span className="block text-[13px] leading-4" style={{ color: "var(--text2)" }}>{row.sub}</span>
            </span>
            <span style={{ color: "var(--text3)" }}><Icon name="chevron" size={17} strokeWidth={2.2} /></span>
          </button>
        ))}
      </div>
      {doneMsg && (
        <p role="status" className="mt-3 rounded-[16px] px-4 py-3 text-sm font-medium"
          style={{ background: "rgba(48,209,88,.16)", color: "#30D158" }}>{doneMsg}</p>
      )}
    </div>
  );
}

/* ---------- Seções que moravam no antigo Lab, agora no módulo certo ---------- */

function ChecklistSection({ ctx }: { ctx: Ctx }) {
  const { state } = ctx;
  const total = CHECKLIST.reduce((n, p) => n + p.items.length, 0);
  return (
    <div>
      <p className="px-1 text-sm leading-5" style={{ color: "var(--text2)" }}>
        Checklist de pentest autorizado · {state.checklist.length}/{total} marcados.
        Só em laboratório próprio, CTF ou escopo contratado.
      </p>
      {CHECKLIST.map((phase) => (
        <div key={phase.id} className="mt-5">
          <div className="flex items-center gap-3 px-1">
            <Tile icon={phase.icon} color={phase.color} size={32} />
            <h3 className="font-bold">{phase.name}</h3>
          </div>
          <div className="glass-soft group-list mt-2">
            {phase.items.map((item) => {
              const checked = state.checklist.includes(item.id);
              return (
                <button key={item.id} type="button" aria-pressed={checked}
                  aria-label={`${checked ? "Desmarcar" : "Marcar"}: ${item.label}`}
                  onClick={() => ctx.patch({
                    checklist: checked
                      ? state.checklist.filter((c) => c !== item.id)
                      : [...state.checklist, item.id],
                  })}
                  className="pressable row-sep flex w-full items-start gap-3 px-4 py-3.5 text-left">
                  <span className="mt-0.5 grid h-7 w-7 flex-none place-items-center rounded-full border-2"
                    style={checked
                      ? { background: "#30D158", borderColor: "#30D158", color: "#fff" }
                      : { borderColor: "var(--text3)", color: "transparent" }}>
                    <Icon name="check" size={15} strokeWidth={2.6} />
                  </span>
                  <span className="text-[15.5px] leading-6"
                    style={checked ? { color: "var(--text2)", textDecoration: "line-through" } : undefined}>
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {state.checklist.length > 0 && (
        <button type="button" onClick={() => ctx.patch({ checklist: [] })}
          className="pressable glass-soft mt-4 rounded-full px-4 py-2.5 text-sm font-semibold" style={{ color: "var(--text2)" }}>
          Limpar checklist para o próximo teste
        </button>
      )}
    </div>
  );
}

function LabGuideSection() {
  return (
    <div className="glass-soft group-list">
      {LAB_GUIDE.map((g) => (
        <div key={g.title} className="row-sep flex gap-3.5 px-4 py-4">
          <Tile icon={g.icon} color={g.color} size={38} />
          <div>
            <p className="font-semibold leading-5">{g.title}</p>
            <p className="mt-1 text-[15px] leading-6" style={{ color: "var(--text2)" }}>{g.body}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function ProgressSection({ ctx }: { ctx: Ctx }) {
  const { mask } = usePrivacy();
  const { state } = ctx;
  const xp = xpOf(state);
  const level = Math.floor(xp / 200) + 1;
  const favTopics = TOPICS.filter((t) => state.favorites.includes(t.id));
  const favLessons = ALL_MODULES.flatMap((m) => m.lessons.map((l) => ({ m, l })))
    .filter(({ l }) => state.favorites.includes(l.id));
  const favBank = BANK.filter((i) => state.favorites.includes(i.id));
  const favTools = TOOLS.filter((t) => state.favorites.includes(t.id));
  const noteEntries = Object.entries(state.notes).filter(([, v]) => v.trim());
  const favGroups = SEARCH_MODULE_ORDER.map((mid) => ({
    mid,
    lessons: favLessons.filter(({ m }) => lessonModuleId(m.id) === mid),
    topics: favTopics.filter((t) => (t.source === "osint" ? "osint" : "red") === mid),
    tools: mid === "ferramentas" ? favTools : [],
    bank: favBank.filter((i) => bankModuleOf(i.category) === mid),
  })).filter((g) => g.lessons.length + g.topics.length + g.tools.length + g.bank.length > 0);

  return (
    <div>
      <section className="glass flex items-center gap-5 rounded-[28px] p-5" aria-label="Seu progresso">
        <Ring value={state.lessonsDone.length / TOTAL_ALL_LESSONS} />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-[15px] font-semibold" style={{ color: "#FF9F0A" }}>
            <Icon name="bolt" size={17} /> Nível {level} · {xp} XP
          </p>
          <p className="mt-2 text-sm leading-5" style={{ color: "var(--text2)" }}>
            {state.lessonsDone.length} de {TOTAL_ALL_LESSONS} lições · {state.favorites.length} favoritos
            {state.studyDates.length > 0 ? ` · ${state.studyDates.length} ${state.studyDates.length === 1 ? "dia" : "dias"} de estudo` : ""}
            {state.readTopics.length > 0 ? ` · ${state.readTopics.length} tópicos lidos` : ""}
          </p>
        </div>
      </section>

      <div className="mt-7">
        <SectionLabel>Favoritos, agrupados por módulo</SectionLabel>
        {favGroups.length === 0 ? (
          <p className="glass-soft rounded-[24px] p-6 text-center text-sm leading-6" style={{ color: "var(--text2)" }}>
            Nada favoritado ainda. Toque na estrela de um tópico, lição ou item do banco
            para guardar aqui o que você mais consulta.
          </p>
        ) : favGroups.map((g) => (
          <div key={g.mid} className="mb-6">
            <h3 className="section-label" style={{ color: moduleDef(g.mid).color }}>
              Módulo {moduleDef(g.mid).title}
            </h3>
            {(g.lessons.length > 0 || g.topics.length > 0 || g.tools.length > 0) && (
              <div className="glass-soft group-list">
                {g.lessons.map(({ m, l }) => (
                  <button key={l.id} type="button" onClick={() => ctx.openRich(l.id)}
                    aria-label={`Abrir lição favorita ${l.title}`}
                    className="pressable row-sep flex w-full items-center gap-3 px-4 py-3.5 text-left">
                    <Tile icon={m.icon} color={m.color} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium leading-5">{l.title}</span>
                      <span className="text-[13px]" style={{ color: "var(--text2)" }}>{m.name}</span>
                    </span>
                    <span style={{ color: "var(--text3)" }}><Icon name="chevron" size={17} strokeWidth={2.2} /></span>
                  </button>
                ))}
                {g.topics.map((topic) => <TopicRow key={topic.id} ctx={ctx} topic={topic} />)}
                {g.tools.map((t) => (
                  <button key={t.id} type="button" onClick={() => ctx.openTool(t.id)}
                    aria-label={`Abrir ferramenta favorita ${t.name}`}
                    className="pressable row-sep flex w-full items-center gap-3 px-4 py-3.5 text-left">
                    <Tile icon="terminal" color={t.area === "osint" ? "#0A84FF" : t.area === "defesa" ? "#30D158" : t.area === "defesa-ia" ? "#64D2FF" : "#FF453A"} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium leading-5">{t.name}</span>
                      <span className="block truncate text-[13px]" style={{ color: "var(--text2)" }}>{t.purpose}</span>
                    </span>
                    <span style={{ color: "var(--text3)" }}><Icon name="chevron" size={17} strokeWidth={2.2} /></span>
                  </button>
                ))}
              </div>
            )}
            {g.bank.length > 0 && (
              <div className="mt-3 space-y-3">
                {g.bank.map((item) => <BankCard key={item.id} ctx={ctx} item={item} />)}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="mt-7">
        <SectionLabel>Minhas notas</SectionLabel>
        {noteEntries.length === 0 ? (
          <p className="glass-soft rounded-[24px] p-6 text-center text-sm leading-6" style={{ color: "var(--text2)" }}>
            Nenhuma nota ainda. Abra um tópico ou lição e escreva o que aprendeu —
            fica salvo aqui para relembrar.
          </p>
        ) : (
          <div className="space-y-3">
            {noteEntries.map(([id, text]) => {
              const topic = topicById(id);
              const rich = richLessonById(id);
              const title = topic?.title ?? rich?.lesson.title ?? id;
              const modLabel = topic
                ? (topic.source === "osint" ? "Módulo OSINT" : "Módulo Red Team")
                : rich ? moduleOfLesson(rich.module.id) : "";
              return (
                <button key={id} type="button"
                  aria-label={`Abrir nota de ${title}`}
                  onClick={() => { if (topic) ctx.openTopic(id); else if (rich) ctx.openRich(id); }}
                  className="pressable glass-soft w-full rounded-[24px] p-4 text-left">
                  <p className="flex items-center gap-2 font-semibold">
                    <span style={{ color: "#FFD60A" }}><Icon name="note" size={18} /></span>{title}
                  </p>
                  {modLabel && <p className="mt-0.5 text-[12.5px] font-medium" style={{ color: "var(--text3)" }}>{modLabel}</p>}
                  <p className="mt-1.5 line-clamp-3 whitespace-pre-wrap text-[15px] leading-6" style={{ color: "var(--text2)" }}>
                    {mask(text, true)}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function SettingsSection({ ctx }: { ctx: Ctx }) {
  const { state } = ctx;
  const [confirmReset, setConfirmReset] = useState(false);
  const reset = useMutation({
    mutationFn: () => api.resetProgress({}),
    onSuccess: () => { setConfirmReset(false); window.location.reload(); },
  });
  return (
    <div>
      <div className="glass-soft group-list">
        <div className="row-sep flex items-center gap-3 px-4 py-3.5">
          <Tile icon={state.theme === "dark" ? "moon" : "sun"} color="#5E5CE6" />
          <span className="flex-1 font-medium">Aparência</span>
          <div className="glass-soft seg w-[168px]" role="group" aria-label="Tema do app">
            <button type="button" aria-pressed={state.theme === "dark"}
              onClick={() => ctx.patch({ theme: "dark" })}>Escuro</button>
            <button type="button" aria-pressed={state.theme === "light"}
              onClick={() => ctx.patch({ theme: "light" })}>Claro</button>
          </div>
        </div>
        <div className="row-sep flex items-center gap-3 px-4 py-3.5">
          <Tile icon="bolt" color="#FF9F0A" />
          <span className="flex-1 font-medium">Seu progresso</span>
          <span className="text-sm" style={{ color: "var(--text2)" }}>
            {xpOf(state)} XP · {state.lessonsDone.length} lições
          </span>
        </div>
        {!confirmReset ? (
          <button type="button" onClick={() => setConfirmReset(true)}
            className="pressable row-sep flex w-full items-center gap-3 px-4 py-3.5 text-left">
            <Tile icon="trash" color="#FF453A" />
            <span className="flex-1 font-medium" style={{ color: "#FF453A" }}>Zerar progresso</span>
            <span style={{ color: "var(--text3)" }}><Icon name="chevron" size={17} strokeWidth={2.2} /></span>
          </button>
        ) : (
          <div className="px-4 py-4">
            <p className="text-[15px] leading-6">
              Zerar lições, XP, favoritos, notas e checklist? Isso não tem volta.
            </p>
            <div className="mt-3 flex gap-2.5">
              <button type="button" onClick={() => setConfirmReset(false)}
                className="pressable glass-soft flex-1 rounded-full py-2.5 font-semibold">Cancelar</button>
              <button type="button" disabled={reset.isPending} onClick={() => reset.mutate()}
                className="pressable flex-1 rounded-full py-2.5 font-semibold text-white" style={{ background: "#FF453A" }}>
                {reset.isPending ? "Zerando…" : "Zerar tudo"}
              </button>
            </div>
            {reset.isError && (
              <p role="status" className="mt-2 text-sm" style={{ color: "#FF453A" }}>
                Não consegui zerar agora. Tente de novo.
              </p>
            )}
          </div>
        )}
      </div>
      <p className="mt-4 px-1 text-[13px] leading-5" style={{ color: "var(--text3)" }}>
        HackLab · estudo e consulta de hacking ético e OSINT a partir de HackTricks e
        awesome-osint. Pratique só em ambiente próprio ou autorizado.
      </p>
    </div>
  );
}

/* ---------- Hub de módulo: Aprender · Trabalhar · Consultar · Casos ----------
   Mesma estrutura em todos os módulos; cada linha abre só conteúdo
   daquele módulo. Cruzamento é link discreto no fim, rotulado. */

interface HubRow { sub: string; label: string; detail: string; icon: string; color: string }
interface HubGroup { label: string; rows: HubRow[] }

function hubGroups(ctx: Ctx, id: ModuleId): HubGroup[] {
  const bankCount = (mid: string) => BANK.filter((i) => bankModuleOf(i.category) === mid).length;
  const toolCount = (area: string) => TOOLS.filter((t) => t.area === area).length;
  const caseCount = (kind: string) => ctx.state.cases.filter((c) => c.kind === kind).length;
  switch (id) {
    case "red": return [
      { label: "Aprender", rows: [
        { sub: "aprender", label: "Minha Especialização Red Team", detail: "Hackers do Bem · 4 módulos com comandos e prompts", icon: "flag", color: "#FF453A" },
        { sub: "trilhas", label: "Trilhas de Red Team", detail: "Linux, web, AD, nuvem e mobile", icon: "route", color: "#FF9F0A" },
        { sub: "lab-seguro", label: "Montar laboratório seguro", detail: "VM isolada para praticar sem risco", icon: "flask", color: "#30D158" },
      ]},
      { label: "Trabalhar", rows: [
        { sub: "estudio", label: "Estúdio de Prompts · Red Team", detail: "Alvo + objetivo viram prompt pronto", icon: "sparkles", color: "#BF5AF2" },
        { sub: "banco", label: "Prompts e comandos Red Team", detail: `${bankCount("red")} itens do banco, só Red Team`, icon: "terminal", color: "#FF453A" },
        { sub: "comandos", label: "Construtor de comandos", detail: "Seus alvos preenchem tudo", icon: "terminal", color: "#30D158" },
        { sub: "playbook", label: "Playbook do pentester", detail: "Do escopo ao relatório", icon: "route", color: "#FF375F" },
        { sub: "checklist", label: "Checklist de pentest autorizado", detail: "Fases do teste, marcável", icon: "list", color: "#0A84FF" },
      ]},
      { label: "Consultar", rows: [
        { sub: "biblioteca", label: "HackTricks interno", detail: `${TOPICS.filter((t) => t.source === "hacktricks").length} tópicos de pentest, leitura completa`, icon: "book", color: "#FF453A" },
        { sub: "ferramentas", label: "Ferramentas de Red Team", detail: `${toolCount("pentest")} ferramentas do catálogo`, icon: "wrench", color: "#FFD60A" },
      ]},
      { label: "Casos", rows: [
        { sub: "casos", label: "Casos de pentest", detail: `${caseCount("pentest")} caso(s) · evidências e dossiê`, icon: "doc", color: "#5E5CE6" },
      ]},
    ];
    case "blue": return [
      { label: "Aprender", rows: [
        { sub: "aprender", label: "Blue Team: a arte de defender", detail: "SOC, logs, hardening e resposta", icon: "eye", color: "#30D158" },
      ]},
      { label: "Trabalhar", rows: [
        { sub: "logs", label: "Analisador de logs", detail: "Padrões em log colado, local", icon: "list", color: "#5E5CE6" },
        { sub: "email-header", label: "Cabeçalho de e-mail", detail: "SPF/DKIM/DMARC e sinais de phishing", icon: "mail", color: "#FF453A" },
        { sub: "estudio", label: "Estúdio de Prompts · Blue/SOC", detail: "Alvo + objetivo viram prompt pronto", icon: "sparkles", color: "#BF5AF2" },
        { sub: "banco", label: "Prompts Blue Team / SOC", detail: `${bankCount("blue")} itens do banco, só Blue`, icon: "terminal", color: "#30D158" },
        { sub: "playbook", label: "Playbook do analista SOC", detail: "Do alerta à contenção", icon: "route", color: "#0A84FF" },
      ]},
      { label: "Consultar", rows: [
        { sub: "mapas", label: "Mapas MITRE, OWASP, NIST e LGPD", detail: "Referências traduzidas e pesquisáveis", icon: "compass", color: "#64D2FF" },
        { sub: "ferramentas", label: "Ferramentas de Blue / SOC", detail: `${toolCount("defesa")} ferramentas do catálogo`, icon: "wrench", color: "#FFD60A" },
      ]},
      { label: "Casos", rows: [
        { sub: "casos", label: "Casos de incidente", detail: `${caseCount("incidente")} caso(s) · linha do tempo e evidências`, icon: "doc", color: "#5E5CE6" },
      ]},
    ];
    case "osint": return [
      { label: "Aprender", rows: [
        { sub: "aprender", label: "OSINT de elite", detail: "Método, dorks, imagens e OPSEC com ética e LGPD", icon: "globe", color: "#0A84FF" },
        { sub: "trilhas", label: "Trilha OSINT na prática", detail: "Dorks, pegada digital e verificação", icon: "route", color: "#BF5AF2" },
      ]},
      { label: "Trabalhar", rows: [
        { sub: "dorks", label: "Construtor de dorks", detail: "Busca por operadores, pronta para copiar", icon: "search", color: "#0A84FF" },
        { sub: "url", label: "Analisador de URL", detail: "Sinais de golpe sem abrir o link", icon: "compass", color: "#FF453A" },
        { sub: "estudio", label: "Estúdio de Prompts · OSINT", detail: "Alvo + objetivo viram prompt pronto", icon: "sparkles", color: "#BF5AF2" },
        { sub: "banco", label: "Prompts OSINT", detail: `${bankCount("osint")} itens do banco, só OSINT`, icon: "terminal", color: "#0A84FF" },
        { sub: "playbook", label: "Playbook do investigador OSINT", detail: "Da pergunta ao dossiê", icon: "route", color: "#BF5AF2" },
      ]},
      { label: "Consultar", rows: [
        { sub: "biblioteca", label: "awesome-osint interno", detail: `${TOPICS.filter((t) => t.source === "osint").length} tópicos OSINT, leitura completa`, icon: "book", color: "#0A84FF" },
        { sub: "ferramentas", label: "Ferramentas OSINT", detail: `${toolCount("osint")} ferramentas do catálogo`, icon: "wrench", color: "#FFD60A" },
      ]},
      { label: "Casos", rows: [
        { sub: "casos", label: "Casos OSINT", detail: `${caseCount("osint")} caso(s) · evidências e dossiê`, icon: "doc", color: "#5E5CE6" },
      ]},
    ];
    case "defesa-ia": return [
      { label: "Trabalhar", rows: [
        { sub: "central", label: "Central de Defesa contra IA / ARTEX", detail: "Prontidão, triagem, Sala de Guerra, SOAR e simulador", icon: "shield", color: "#64D2FF" },
        { sub: "estudio", label: "Estúdio de Prompts · Defesa", detail: "Prompts defensivos adaptados ao alvo", icon: "sparkles", color: "#BF5AF2" },
        { sub: "banco", label: "Prompts de defesa (Blue/SOC)", detail: `${bankCount("blue")} itens defensivos do banco`, icon: "terminal", color: "#30D158" },
      ]},
      { label: "Consultar", rows: [
        { sub: "mapas", label: "Mapas MITRE, OWASP, NIST e LGPD", detail: "Técnicas e referências da defesa", icon: "compass", color: "#64D2FF" },
        { sub: "ferramentas", label: "Ferramentas de Defesa contra IA", detail: `${toolCount("defesa-ia")} ferramentas do catálogo`, icon: "wrench", color: "#FFD60A" },
      ]},
      { label: "Casos", rows: [
        { sub: "casos", label: "Casos de incidente", detail: `${caseCount("incidente")} caso(s) · contenção registrada`, icon: "doc", color: "#5E5CE6" },
      ]},
    ];
    case "ferramentas": return [
      { label: "Usar agora", rows: [
        { sub: "utilitarios", label: "Utilitários locais, por módulo", detail: "CVSS, JWT, sub-rede, hash, regex e mais — agrupados", icon: "wrench", color: "#FFD60A" },
        { sub: "estudio", label: "Estúdio de Prompts Adaptados", detail: "Abre na área do seu perfil", icon: "sparkles", color: "#BF5AF2" },
      ]},
      { label: "Consultar", rows: [
        { sub: "catalogo", label: "Catálogo completo, por módulo", detail: `${TOOLS.length} ferramentas agrupadas: Red, Blue, OSINT, Defesa IA`, icon: "terminal", color: "#30D158" },
        { sub: "banco", label: "Banco de prompts e comandos", detail: `${BANK.length} itens agrupados por módulo`, icon: "book", color: "#FF9F0A" },
      ]},
    ];
    case "casos": return [
      { label: "Trabalhar", rows: [
        { sub: "casos", label: "Meus casos, por tipo", detail: "Red, Blue/Incidente, Defesa IA, OSINT e Estudo", icon: "doc", color: "#5E5CE6" },
        { sub: "dossie", label: "Montador de Dossiê", detail: "Relatório no seu modelo, pentest ou OSINT", icon: "doc", color: "#FF9F0A" },
        { sub: "geradores", label: "Geradores de trabalho", detail: "Checklist, evidência e linha do tempo", icon: "list", color: "#FF375F" },
        { sub: "cvss", label: "Calculadora CVSS v3.1", detail: "Nota e vetor para o achado", icon: "gauge", color: "#FF9F0A" },
      ]},
      { label: "Aprender", rows: [
        { sub: "aprender-dossie", label: "Dossiê & Relatório", detail: "Lições do modelo do seu estudo de caso", icon: "graduation", color: "#FF9F0A" },
        { sub: "banco", label: "Prompts de relatório e modelos", detail: `${bankCount("casos")} itens do banco`, icon: "terminal", color: "#5E5CE6" },
      ]},
    ];
    case "aprender": return [
      { label: "Aprender", rows: [
        { sub: "trilhas", label: "Fundamentos e redes", detail: "A base geral, antes de escolher um módulo", icon: "compass", color: "#FF9F0A" },
        { sub: "flashcards", label: "Flashcards", detail: "Revisão espaçada de conceitos gerais", icon: "cards", color: "#BF5AF2" },
        { sub: "quiz", label: "Quiz", detail: "Teste rápido com explicação", icon: "quiz", color: "#0A84FF" },
        { sub: "labs", label: "Labs, CTF e simulados", detail: "Guiado, cronometrado, com histórico", icon: "flask", color: "#FF375F" },
      ]},
      { label: "Carreira", rows: [
        { sub: "carreira", label: "Carreira e portfólio", detail: "Entrevista, inglês técnico e plano", icon: "people", color: "#FF9F0A" },
        { sub: "playbook-estudante", label: "Playbook do estudante", detail: "Trilha da semana, repetível", icon: "route", color: "#30D158" },
        { sub: "playbook-carreira", label: "Playbook de quem quer atuar", detail: "Mapa de carreira honesto", icon: "route", color: "#FF9F0A" },
        { sub: "banco", label: "Prompts de estudo e carreira", detail: `${bankCount("aprender")} itens do banco`, icon: "terminal", color: "#FF9F0A" },
      ]},
      { label: "Consultar", rows: [
        { sub: "glossario", label: "Glossário", detail: `${GLOSSARY.length} termos em linguagem simples`, icon: "book", color: "#64D2FF" },
        { sub: "progresso", label: "Meu progresso, favoritos e notas", detail: "XP, favoritos por módulo e suas anotações", icon: "star", color: "#FFD60A" },
      ]},
    ];
    case "cofre": return [
      { label: "Proteger", rows: [
        { sub: "cofre", label: "PIN e backup criptografado", detail: "Bloqueio automático e backup com senha", icon: "lock", color: "#BF5AF2" },
        { sub: "privacidade", label: "Privacidade", detail: "IP mascarado, salvar perfis/histórico, apagar dados", icon: "eyeOff", color: "#64D2FF" },
      ]},
      { label: "Seu app", rows: [
        { sub: "codigo-fonte", label: "Versão independente", detail: "Dados salvos neste aparelho, sem backend", icon: "download", color: "#0A84FF" },
      ]},
      { label: "Ajustes", rows: [
        { sub: "ajustes", label: "Aparência e progresso", detail: "Tema claro/escuro e zerar progresso", icon: "gear", color: "#5E5CE6" },
      ]},
    ];
  }
}

const RELATED: Partial<Record<ModuleId, { label: string; module: ModuleId; sub: string }[]>> = {
  red: [{ label: "Relacionado em OSINT: awesome-osint interno", module: "osint", sub: "biblioteca" }],
  osint: [{ label: "Relacionado em Red Team: HackTricks interno", module: "red", sub: "biblioteca" }],
  blue: [{ label: "Relacionado em Defesa contra IA: Central anti-ARTEX", module: "defesa-ia", sub: "central" }],
  "defesa-ia": [{ label: "Relacionado em Blue Team / SOC: analisador de logs", module: "blue", sub: "logs" }],
};

function ModulesIndex({ ctx }: { ctx: Ctx }) {
  const groups: { label: string; group: string }[] = [
    { label: "Trabalho de segurança", group: "trabalho" },
    { label: "Apoio ao trabalho", group: "apoio" },
    { label: "Você", group: "voce" },
  ];
  return (
    <div className="rise">
      <header className="pb-1 pt-2">
        <p className="text-[15px] font-medium" style={{ color: "var(--text2)" }}>Cada assunto no seu módulo, sem mistura</p>
        <h1 className="large-title">Módulos</h1>
      </header>
      {groups.map((g) => (
        <div key={g.group} className="mt-6">
          <SectionLabel>{g.label}</SectionLabel>
          <div className="glass-soft group-list">
            {MODULE_DEFS.filter((m) => m.group === g.group).map((m) => (
              <button key={m.id} type="button" onClick={() => ctx.openModule(m.id)}
                aria-label={`Abrir módulo ${m.title}: ${m.who}`}
                className="pressable row-sep flex w-full items-center gap-3.5 px-4 py-3.5 text-left">
                <Tile icon={m.icon} color={m.color} size={42} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] font-bold leading-5">{m.title}</span>
                  <span className="text-[13px]" style={{ color: "var(--text2)" }}>{m.who}</span>
                </span>
                <span style={{ color: "var(--text3)" }}><Icon name="chevron" size={17} strokeWidth={2.2} /></span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function ModuleHub({ ctx, moduleId, initialSub }: {
  ctx: Ctx; moduleId: ModuleId; initialSub: string | null;
}) {
  const def = moduleDef(moduleId);
  const [sub, setSub] = useState<string | null>(initialSub);
  const groups = hubGroups(ctx, moduleId);
  const currentRow = groups.flatMap((g) => g.rows).find((r) => r.sub === sub);

  const openUtilityFromGrid = (id: string) => {
    if (id === "defesa-ia") ctx.openModule("defesa-ia", "central");
    else if (id === "casos") ctx.openModule("casos", "casos");
    else if (id === "cofre") ctx.openModule("cofre", "cofre");
    else if (id === "labs") ctx.openModule("aprender", "labs");
    else if (id === "carreira") ctx.openModule("aprender", "carreira");
    else if (id === "playbooks") ctx.openModule("aprender", "playbook-estudante");
    else if (id === "mapas") ctx.openModule("blue", "mapas");
    else if (id === "estudio") setSub("estudio");
    else ctx.openUtility(id);
  };

  const studioArea = moduleId === "osint" ? "OSINT"
    : moduleId === "blue" || moduleId === "defesa-ia" ? "Blue Team/SOC"
    : moduleId === "aprender" ? "Estudo/Carreira"
    : moduleId === "casos" ? "Relatório/Dossiê" : "Red Team";

  const renderSub = (): ReactNode => {
    switch (sub) {
      case "aprender":
        return <Learn embedded ctx={ctx} initialSection="modulos"
          initialTeam={moduleId === "blue" ? "blue" : moduleId === "osint" ? "osint" : "red"} />;
      case "aprender-dossie":
        return <Learn embedded ctx={ctx} initialSection="modulos" initialTeam="dossie" />;
      case "trilhas":
        return <Tracks ctx={ctx} ids={moduleId === "osint" ? ["osint"]
          : moduleId === "aprender" ? ["fundamentos"]
          : ["linux", "web", "ad", "nuvem-mobile"]} />;
      case "biblioteca":
        return <Library embedded ctx={ctx} initialView="topicos"
          initialSource={moduleId === "osint" ? "osint" : "hacktricks"} />;
      case "ferramentas":
        return <ToolCatalog props={ctx.toolbox}
          initialArea={moduleId === "osint" ? "osint" : moduleId === "blue" ? "defesa"
            : moduleId === "defesa-ia" ? "defesa-ia" : "pentest"} />;
      case "catalogo":
        return <ToolCatalog props={ctx.toolbox} />;
      case "utilitarios":
        return <UtilityGrid onOpen={openUtilityFromGrid} />;
      case "estudio":
        return <PromptStudio {...ctx.studio} initialArea={studioArea} />;
      case "banco":
        return (
          <div className="glass-soft rounded-[26px] p-5">
            <p className="text-[15px] leading-6" style={{ color: "var(--text2)" }}>
              O banco abre já filtrado neste módulo — prompts e comandos de outros
              módulos não aparecem aqui.
            </p>
            <button type="button" onClick={() => ctx.goBank(moduleId === "defesa-ia" ? "blue" : moduleId)}
              aria-label={`Abrir banco do módulo ${def.title}`}
              className="pressable mt-4 rounded-full px-5 py-3 font-semibold text-white"
              style={{ background: def.color }}>
              Abrir banco · {def.title}
            </button>
          </div>
        );
      case "playbook":
        return <Playbooks {...ctx.studio}
          onlyPlaybook={moduleId === "osint" ? "pb-osint" : moduleId === "blue" ? "pb-soc" : "pb-pentester"} />;
      case "playbook-estudante":
        return <Playbooks {...ctx.studio} onlyPlaybook="pb-estudante" />;
      case "playbook-carreira":
        return <Playbooks {...ctx.studio} onlyPlaybook="pb-carreira" />;
      case "checklist": return <ChecklistSection ctx={ctx} />;
      case "lab-seguro": return <LabGuideSection />;
      case "central": return <AiDefense {...ctx.modules} />;
      case "mapas": return <MapsSection {...ctx.extras} />;
      case "labs": return <LabsSection {...ctx.extras} />;
      case "carreira": return <CareerSection {...ctx.extras} />;
      case "casos": return <CasesSection {...ctx.extras} />;
      case "cofre": return <VaultSection {...ctx.extras} />;
      case "codigo-fonte": return <SourceDownloadSection />;
      case "privacidade": return <PrivacySettingsSection ctx={ctx} />;
      case "ajustes": return <SettingsSection ctx={ctx} />;
      case "flashcards": return <Flashcards ctx={ctx} />;
      case "quiz": return <QuizView ctx={ctx} />;
      case "glossario": return <GlossaryList items={GLOSSARY} />;
      case "progresso": return <ProgressSection ctx={ctx} />;
      case "dossie":
        return (
          <div className="glass-soft rounded-[26px] p-5">
            <p className="text-[15px] leading-6" style={{ color: "var(--text2)" }}>
              Preencha, adicione achados e gere o relatório completo no seu modelo —
              pentest ou OSINT, com rascunhos salvos e PDF mascarado.
            </p>
            <button type="button" onClick={() => ctx.openDossier()}
              aria-label="Abrir o Montador de Dossiê"
              className="pressable mt-4 rounded-full px-5 py-3 font-semibold text-white"
              style={{ background: "#FF9F0A" }}>
              Abrir Montador de Dossiê
            </button>
          </div>
        );
      default:
        return sub ? <UtilityBody id={sub} props={ctx.toolbox} /> : null;
    }
  };

  return (
    <div className="rise">
      <header className="pb-1 pt-2">
        <button type="button" onClick={() => (sub ? setSub(null) : ctx.goTab("modulos"))}
          aria-label={sub ? `Voltar para o módulo ${def.title}` : "Voltar para Módulos"}
          className="pressable -ml-1 flex items-center gap-1 rounded-full px-2 py-1 text-[15px] font-semibold"
          style={{ color: def.color }}>
          <span style={{ transform: "rotate(180deg)", display: "inline-flex" }}>
            <Icon name="chevron" size={16} strokeWidth={2.4} />
          </span>
          {sub ? def.title : "Módulos"}
        </button>
        <div className="mt-2 flex items-center gap-3.5">
          <Tile icon={def.icon} color={def.color} size={52} />
          <div className="min-w-0">
            <h1 className="text-[28px] font-bold leading-8 tracking-tight">
              {sub && currentRow ? currentRow.label : def.title}
            </h1>
            <p className="text-[14px]" style={{ color: "var(--text2)" }}>
              {sub ? `Módulo ${def.title} › ${currentRow?.label ?? ""}` : def.who}
            </p>
          </div>
        </div>
      </header>

      {sub ? (
        <div className="mt-5">{renderSub()}</div>
      ) : (
        <>
          {groups.map((g) => (
            <div key={g.label} className="mt-6">
              <SectionLabel>{g.label}</SectionLabel>
              <div className="glass-soft group-list">
                {g.rows.map((r) => (
                  <button key={r.sub} type="button" onClick={() => setSub(r.sub)}
                    aria-label={`Abrir ${r.label}`}
                    className="pressable row-sep flex w-full items-center gap-3.5 px-4 py-3.5 text-left">
                    <Tile icon={r.icon} color={r.color} size={40} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[16px] font-semibold leading-5">{r.label}</span>
                      <span className="block truncate text-[13px]" style={{ color: "var(--text2)" }}>{r.detail}</span>
                    </span>
                    <span style={{ color: "var(--text3)" }}><Icon name="chevron" size={17} strokeWidth={2.2} /></span>
                  </button>
                ))}
              </div>
            </div>
          ))}
          {(RELATED[moduleId] ?? []).map((r) => (
            <button key={r.label} type="button" onClick={() => ctx.openModule(r.module, r.sub)}
              aria-label={r.label}
              className="pressable mt-6 block px-1 text-left text-[13.5px] font-medium underline"
              style={{ color: "var(--text3)" }}>
              {r.label} →
            </button>
          ))}
        </>
      )}
    </div>
  );
}

function NoteEditor({ ctx, id }: { ctx: Ctx; id: string }) {
  const { maskOn } = usePrivacy();
  const saved = ctx.state.notes[id] ?? "";
  const [draft, setDraft] = useState(saved);
  const [justSaved, setJustSaved] = useState(false);
  useEffect(() => { setDraft(saved); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="mt-6">
      <h3 className="flex items-center gap-2 font-bold">
        <span style={{ color: "#FFD60A" }}><Icon name="note" size={19} /></span> Minha nota
      </h3>
      <textarea value={draft} onChange={(e) => { setDraft(e.target.value); setJustSaved(false); }}
        aria-label="Sua nota sobre este tema" rows={4} maxLength={4000}
        placeholder="O que você aprendeu? Um comando, uma dúvida, um exemplo do seu lab…"
        className={`glass-soft mt-2.5 w-full rounded-[20px] px-4 py-3 text-[16px] leading-6 ${maskOn ? "privacy-blur" : ""}`} />
      <div className="mt-2.5 flex items-center gap-3">
        <button type="button" disabled={draft === saved}
          onClick={() => {
            ctx.patch({ notes: { ...ctx.state.notes, [id]: draft } });
            setJustSaved(true);
          }}
          className="pressable rounded-full px-5 py-2.5 font-semibold text-white disabled:opacity-40"
          style={{ background: "#FF9F0A" }}>
          Salvar nota
        </button>
        {justSaved && draft === saved && (
          <span role="status" className="text-sm font-medium" style={{ color: "#30D158" }}>Nota salva</span>
        )}
      </div>
    </div>
  );
}

function SheetSection({ icon, color, title, children }: {
  icon: string; color: string; title: string; children: ReactNode;
}) {
  return (
    <section className="mt-6">
      <h3 className="flex items-center gap-2.5 font-bold">
        <Tile icon={icon} color={color} size={30} /> {title}
      </h3>
      <div className="mt-2.5">{children}</div>
    </section>
  );
}

function TopicSheet({ ctx, topic, onClose }: { ctx: Ctx; topic: Topic; onClose: () => void }) {
  const { mask } = usePrivacy();
  const cat = categoryById(topic.category);
  const repo = repoById(topic.source);
  const extra = topicExtra(topic);
  const related = relatedTopics(topic);
  const read = ctx.state.readTopics.includes(topic.id);
  const vars = applyVars(extra.vars, ctx.state.workVars);
  const commands = extra.commands.map((c) => ({ ...c, cmd: applyVars(c.cmd, ctx.state.workVars) }));
  return (
    <Sheet title={topic.title} onClose={onClose}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="chip" style={{ background: `${cat?.color ?? "#0A84FF"}26`, color: cat?.color ?? "#0A84FF" }}>
          {cat?.name}
        </span>
        <span className="chip" style={{ background: "var(--fill)", color: LEVEL_COLOR[topic.level] }}>
          {topic.level}
        </span>
        <span className="chip inline-flex items-center gap-1.5" style={{ background: "var(--fill)", color: "var(--text2)" }}>
          <Icon name="clock" size={14} /> {topic.minutes} min
        </span>
        {read && (
          <span className="chip" style={{ background: "rgba(48,209,88,.16)", color: "#30D158" }}>Lido</span>
        )}
      </div>

      <SheetSection icon="eye" color="#0A84FF" title="O que é">
        <p className="text-[16.5px] leading-7">{topic.what}</p>
      </SheetSection>
      <SheetSection icon="bolt" color="#FF9F0A" title="Por que importa">
        <p className="text-[16px] leading-7" style={{ color: "var(--text2)" }}>{topic.why}</p>
      </SheetSection>
      <SheetSection icon="compass" color="#BF5AF2" title="Quando usar">
        <p className="text-[16px] leading-7" style={{ color: "var(--text2)" }}>{extra.when}</p>
      </SheetSection>
      <SheetSection icon="list" color="#30D158" title="Passo a passo">
        <ol className="space-y-2.5">
          {topic.steps.map((step, i) => (
            <li key={step} className="flex gap-3">
              <span className="grid h-7 w-7 flex-none place-items-center rounded-full text-[13px] font-bold text-white"
                style={{ background: "#30D158" }}>{i + 1}</span>
              <span className="text-[16px] leading-6">{step}</span>
            </li>
          ))}
        </ol>
      </SheetSection>
      <SheetSection icon="terminal" color="#30D158" title="Comandos das ferramentas (copiar e colar)">
        <p className="mb-2.5 text-sm leading-5" style={{ color: "var(--text2)" }}>
          Já preenchidos com seus alvos, mascarados na tela. <PrivacyNote />{" "}
          Edite no Construtor de comandos. Só em laboratório próprio ou autorizado.
        </p>
        <TerminalBlock vars={vars} commands={commands} />
        <button type="button" onClick={() => ctx.openUtility("comandos")}
          aria-label="Abrir construtor de comandos"
          className="pressable glass-soft mt-3 inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-[15px] font-semibold">
          <Icon name="terminal" size={16} /> Ajustar alvos e ver mais comandos
        </button>
      </SheetSection>
      <SheetSection icon="flask" color="#BF5AF2" title="Exemplo fictício de laboratório">
        <div className="overflow-hidden rounded-[18px] border border-white/10 bg-[#0b0e14]">
          <pre className="mono whitespace-pre-wrap break-words px-4 py-3 text-[13px] leading-6 text-[#e6edf3]">{mask(extra.example)}</pre>
        </div>
        <p className="mb-2 mt-3.5 font-semibold">O que observar</p>
        <ul className="space-y-1.5">
          {extra.observe.map((o) => (
            <li key={o} className="flex gap-2.5 text-[15.5px] leading-6" style={{ color: "var(--text2)" }}>
              <span className="mt-0.5 flex-none" style={{ color: "#30D158" }}>
                <Icon name="eye" size={17} />
              </span>{o}
            </li>
          ))}
        </ul>
        <p className="mt-3.5 text-[15.5px] leading-6" style={{ color: "var(--text2)" }}>
          <strong style={{ color: "var(--text)" }}>Prática segura: </strong>{topic.lab}
        </p>
      </SheetSection>
      <SheetSection icon="quiz" color="#FF453A" title="Erros comuns">
        <ul className="space-y-1.5">
          {extra.mistakes.map((m) => (
            <li key={m} className="flex gap-2.5 text-[15.5px] leading-6" style={{ color: "var(--text2)" }}>
              <span className="mt-0.5 flex-none" style={{ color: "#FF453A" }}>
                <Icon name="x" size={16} strokeWidth={2.2} />
              </span>{m}
            </li>
          ))}
        </ul>
      </SheetSection>
      <SheetSection icon="shield" color="#64D2FF" title="Defesa e detecção">
        <p className="text-[16px] leading-7" style={{ color: "var(--text2)" }}>{topic.defense}</p>
      </SheetSection>

      <div className="glass mt-7 rounded-[24px] p-5">
        <p className="text-[13px] font-bold uppercase tracking-wide" style={{ color: cat?.color ?? "#0A84FF" }}>
          Resumo em 1 frase
        </p>
        <p className="mt-1.5 text-[17px] font-semibold leading-6">{extra.summary}</p>
        <p className="mt-3 text-[13px] font-bold uppercase tracking-wide" style={{ color: "var(--text2)" }}>
          Próximo passo
        </p>
        <p className="mt-1 text-[15.5px] leading-6" style={{ color: "var(--text2)" }}>{extra.next}</p>
      </div>

      {related.length > 0 && (
        <div className="mt-6">
          <h3 className="font-bold">Tópicos relacionados</h3>
          <div className="glass-soft group-list mt-2.5">
            {related.map((r) => (
              <button key={r.id} type="button" onClick={() => ctx.openTopic(r.id)}
                aria-label={`Ler tópico relacionado ${r.title}`}
                className="pressable row-sep flex w-full items-center gap-3 px-4 py-3.5 text-left">
                <Tile icon={categoryById(r.category)?.icon ?? "book"} color={categoryById(r.category)?.color ?? "#0A84FF"} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium leading-5">{r.title}</span>
                  <span className="text-[13px]" style={{ color: "var(--text2)" }}>
                    {categoryById(r.category)?.name} · {r.minutes} min
                  </span>
                </span>
                <span style={{ color: "var(--text3)" }}><Icon name="chevron" size={17} strokeWidth={2.2} /></span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-7 flex flex-wrap gap-2.5">
        <button type="button" aria-pressed={read}
          onClick={() => ctx.patch({
            readTopics: read
              ? ctx.state.readTopics.filter((id) => id !== topic.id)
              : [...ctx.state.readTopics, topic.id],
            studyDates: markStudyDay(ctx),
          })}
          className="pressable inline-flex flex-1 items-center justify-center gap-2 rounded-full px-4 py-3 text-[16px] font-semibold text-white"
          style={{ background: read ? "#30D158" : "#0A84FF", boxShadow: `0 10px 26px ${read ? "rgba(48,209,88,.35)" : "rgba(10,132,255,.38)"}` }}>
          <Icon name="check" size={18} strokeWidth={2.4} />
          {read ? "Lido" : "Marcar como lido"}
        </button>
        <FavButton ctx={ctx} id={topic.id} label={topic.title} />
      </div>
      <div className="mt-3 flex flex-wrap gap-2.5">
        <button type="button" onClick={() => ctx.goTools()} aria-label="Usar ferramenta do catálogo"
          className="pressable glass-soft inline-flex items-center gap-2 rounded-full px-4 py-2.5 font-semibold">
          <Icon name="terminal" size={16} /> Usar ferramenta
        </button>
        <button type="button" onClick={() => ctx.openDossier()} aria-label="Adicionar ao dossiê"
          className="pressable glass-soft inline-flex items-center gap-2 rounded-full px-4 py-2.5 font-semibold">
          <Icon name="doc" size={16} /> Adicionar ao dossiê
        </button>
      </div>
      <NoteEditor ctx={ctx} id={topic.id} />
      <p className="mt-5 text-[12.5px] leading-5" style={{ color: "var(--text3)" }}>
        Ficha reescrita em pt-BR para estudo dentro do app, a partir dos temas de{" "}
        <a href={repo.github} target="_blank" rel="noreferrer" className="underline">
          Fonte: {repo.name} ({repo.owner})
        </a>
        . Consulte a fonte para o material original completo.
      </p>
    </Sheet>
  );
}

function LessonSheet({ ctx, track, lesson, onClose }: {
  ctx: Ctx; track: Track; lesson: Lesson; onClose: () => void;
}) {
  const topic = topicById(lesson.topicId);
  return (
    <Sheet title={lesson.title} onClose={onClose}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="chip" style={{ background: `${track.color}26`, color: track.color }}>{track.name}</span>
        <span className="chip inline-flex items-center gap-1.5" style={{ background: "var(--fill)", color: "var(--text2)" }}>
          <Icon name="clock" size={14} /> {lesson.minutes} min
        </span>
      </div>
      <div className="mt-4 space-y-4">
        {lesson.body.map((p) => (
          <p key={p.slice(0, 32)} className="text-[17px] leading-7">{p}</p>
        ))}
      </div>
      <SheetSection icon="bolt" color="#FF9F0A" title="Para guardar">
        <ul className="space-y-2">
          {lesson.points.map((point) => (
            <li key={point} className="flex gap-2.5 text-[16px] leading-6">
              <span className="mt-0.5 flex-none" style={{ color: "#30D158" }}>
                <Icon name="check" size={18} strokeWidth={2.4} />
              </span>{point}
            </li>
          ))}
        </ul>
      </SheetSection>
      {topic && (
        <button type="button" onClick={() => { onClose(); ctx.openTopic(topic.id); }}
          aria-label={`Aprofundar no tópico ${topic.title}`}
          className="pressable glass-soft mt-6 flex w-full items-center gap-3 rounded-[22px] px-4 py-3.5 text-left">
          <Tile icon="book" color={repoById(topic.source).color} />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{topic.title}</span>
            <span className="text-[13px]" style={{ color: "var(--text2)" }}>Aprofundar na Biblioteca · {repoById(topic.source).name}</span>
          </span>
          <span style={{ color: "var(--text3)" }}><Icon name="chevron" size={17} strokeWidth={2.2} /></span>
        </button>
      )}
      <div className="mt-6 flex gap-2.5">
        <DoneButton ctx={ctx} id={lesson.id} />
        <FavButton ctx={ctx} id={lesson.id} label={lesson.title} />
      </div>
      <NoteEditor ctx={ctx} id={lesson.id} />
    </Sheet>
  );
}

function RichLessonSheet({ ctx, module, lesson, onClose }: {
  ctx: Ctx; module: Module; lesson: RichLesson; onClose: () => void;
}) {
  const { mask } = usePrivacy();
  const topic = topicById(lesson.topicId);
  const idx = module.lessons.findIndex((l) => l.id === lesson.id);
  const next = module.lessons[idx + 1];
  const summary = lesson.summary ?? (lesson.explanation[0]?.split(". ")[0] ?? lesson.title) + ".";
  const nextStep = lesson.nextStep ?? (next
    ? `Siga para a próxima lição: ${next.title}.`
    : "Revise com flashcards e o quiz, e pratique no seu laboratório.");
  const modesTitle = module.team === "osint"
    ? "Dicas de especialista e erros comuns"
    : module.team === "blue"
      ? "Cenários de ataque e o que observar"
      : module.team === "dossie"
        ? "Exemplo bom x exemplo fraco"
        : "Modos de ataque (conceito)";
  const defenseTitle = module.team === "osint" ? "Privacidade, ética e limites" : "Defesa (Blue Team)";

  return (
    <Sheet title={lesson.title} onClose={onClose}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="chip" style={{ background: `${module.color}26`, color: module.color }}>{module.name}</span>
        <span className="chip inline-flex items-center gap-1.5" style={{ background: "var(--fill)", color: "var(--text2)" }}>
          <Icon name="clock" size={14} /> {lesson.minutes} min
        </span>
      </div>

      <SheetSection icon="eye" color="#0A84FF" title="Explicação simples">
        <div className="space-y-3">
          {lesson.explanation.map((p) => (
            <p key={p.slice(0, 32)} className="text-[16.5px] leading-7">{p}</p>
          ))}
        </div>
      </SheetSection>

      <SheetSection icon="list" color="#30D158" title="Modo de fazer (laboratório autorizado)">
        <ol className="space-y-2.5">
          {lesson.steps.map((step, i) => (
            <li key={step} className="flex gap-3">
              <span className="grid h-7 w-7 flex-none place-items-center rounded-full text-[13px] font-bold text-white"
                style={{ background: "#30D158" }}>{i + 1}</span>
              <span className="text-[16px] leading-6">{step}</span>
            </li>
          ))}
        </ol>
      </SheetSection>

      <SheetSection icon="radar" color={module.color} title={modesTitle}>
        <div className="space-y-3">
          {lesson.attackModes.map((mode) => (
            <div key={mode.name} className="glass-soft rounded-[20px] px-4 py-3.5">
              <p className="font-semibold leading-5">{mode.name}</p>
              <p className="mt-1 text-[15px] leading-6" style={{ color: "var(--text2)" }}>{mode.desc}</p>
            </div>
          ))}
        </div>
      </SheetSection>

      <SheetSection icon="terminal" color="#30D158" title="Comandos prontos para o terminal">
        <p className="mb-2.5 text-sm leading-5" style={{ color: "var(--text2)" }}>
          Já preenchidos com seus alvos do Construtor de comandos. Confira e cole no terminal do laboratório autorizado.
        </p>
        <TerminalBlock vars={applyVars(lesson.vars, ctx.state.workVars)}
          commands={lesson.commands.map((c) => ({ ...c, cmd: applyVars(c.cmd, ctx.state.workVars) }))} />
      </SheetSection>

      <SheetSection icon="quiz" color="#BF5AF2" title="Prompt pronto para a IA">
        <div className="glass-soft rounded-[20px] px-4 py-3.5">
          <p className="text-[15.5px] leading-6">{mask(lesson.prompt, true)}</p>
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            <CopyButton generic text={lesson.prompt} label="Copiar prompt pronto" />
          </div>
          <p className="mt-2 text-[13px]" style={{ color: "var(--text3)" }}><PrivacyNote /></p>
        </div>
      </SheetSection>

      <SheetSection icon="shield" color="#64D2FF" title={defenseTitle}>
        <ul className="space-y-2">
          {lesson.defense.map((d) => (
            <li key={d.slice(0, 32)} className="flex gap-2.5 text-[16px] leading-6" style={{ color: "var(--text2)" }}>
              <span className="mt-0.5 flex-none" style={{ color: "#64D2FF" }}>
                <Icon name="shield" size={18} />
              </span>{d}
            </li>
          ))}
        </ul>
      </SheetSection>

      <div className="glass mt-7 rounded-[24px] p-5">
        <p className="text-[13px] font-bold uppercase tracking-wide" style={{ color: module.color }}>
          Resumo em 1 frase
        </p>
        <p className="mt-1.5 text-[17px] font-semibold leading-6">{summary}</p>
        <p className="mt-3 text-[13px] font-bold uppercase tracking-wide" style={{ color: "var(--text2)" }}>
          Próximo passo
        </p>
        <p className="mt-1 text-[15.5px] leading-6" style={{ color: "var(--text2)" }}>{nextStep}</p>
        {next && (
          <button type="button" onClick={() => { onClose(); ctx.openRich(next.id); }}
            aria-label={`Abrir próxima lição ${next.title}`}
            className="pressable mt-4 inline-flex items-center gap-2 rounded-full px-4 py-2.5 font-semibold text-white"
            style={{ background: module.color }}>
            Próxima lição <Icon name="chevron" size={16} strokeWidth={2.4} />
          </button>
        )}
      </div>

      {topic && (
        <button type="button" onClick={() => { onClose(); ctx.openTopic(topic.id); }}
          aria-label={`Consultar tópico ${topic.title} na biblioteca`}
          className="pressable glass-soft mt-4 flex w-full items-center gap-3 rounded-[22px] px-4 py-3.5 text-left">
          <Tile icon="book" color={repoById(topic.source).color} />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{topic.title}</span>
            <span className="text-[13px]" style={{ color: "var(--text2)" }}>
              Ficha na Biblioteca · fonte {repoById(topic.source).name}
            </span>
          </span>
          <span style={{ color: "var(--text3)" }}><Icon name="chevron" size={17} strokeWidth={2.2} /></span>
        </button>
      )}

      <div className="mt-6 flex gap-2.5">
        <DoneButton ctx={ctx} id={lesson.id} />
        <FavButton ctx={ctx} id={lesson.id} label={lesson.title} />
      </div>
      <NoteEditor ctx={ctx} id={lesson.id} />
    </Sheet>
  );
}

// ---- Montador de Dossiê (modelo do Estudo de Caso da Juliana) ----
type Dossier = UserState["dossiers"][number];
type Finding = Dossier["findings"][number];

const newFinding = (): Finding => ({
  id: `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
  title: "", severity: "Média", cvss: "", vector: "", description: "",
  evidence: "", impact: "", recommendations: "", evidenceType: "", evidenceLocation: "",
});
const newDossier = (kind: "pentest" | "osint"): Dossier => ({
  id: `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
  kind, title: kind === "pentest" ? "Relatório de Teste de Penetração" : "Dossiê de Investigação OSINT",
  author: "Juliana Ramos", client: "", date: new Date().toLocaleDateString("pt-BR"),
  version: "1.0", classification: "CONFIDENCIAL", scope: "", objectives: "",
  limitations: "", conclusion: "", tools: "", findings: [newFinding()], updatedAt: Date.now(),
});

const EXAMPLE_DOSSIER: Dossier = {
  id: "exemplo", kind: "pentest",
  title: "Estudo de Caso — Teste de Penetração (exemplo fictício)",
  author: "Juliana Ramos", client: "Loja Exemplo (loja-exemplo.local)",
  date: "abril/2025", version: "1.0", classification: "CONFIDENCIAL",
  scope: "Aplicação web fictícia loja-exemplo.local e seus diretórios públicos, em laboratório autorizado.",
  objectives: "Identificar exposições de informação e configurações inseguras, avaliar impacto e recomendar correções.",
  limitations: "Ambiente de laboratório fictício; sem testes destrutivos; sem engenharia social; dados mascarados.",
  conclusion: "As exposições encontradas são corrigíveis com configuração e processo: fechar diretórios, remover backups públicos e revisar o que a aplicação revela.",
  tools: "nmap | Enumeração de portas e serviços\ngobuster | Descoberta de diretórios no laboratório\ncurl | Inspeção de cabeçalhos HTTP\nwhatweb | Identificação de tecnologias",
  updatedAt: Date.now(),
  findings: [
    { id: "ex1", title: "Diretório de backup acessível publicamente", severity: "Alta", cvss: "7.5",
      vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N",
      description: "Diretório de backup da aplicação fictícia acessível sem autenticação, listando arquivos (nomes mascarados).",
      evidence: "EV-01 — listagem do diretório (nomes mascarados), coletada no laboratório.",
      impact: "Exposição de dados e estrutura interna da aplicação para qualquer visitante.",
      recommendations: "1. Remover o diretório do acesso público hoje.\n2. Mover backups para área restrita com autenticação.\n3. Revisar permissões e monitorar acessos.",
      evidenceType: "Print mascarado", evidenceLocation: "Seção de achados, EV-01" },
    { id: "ex2", title: "Exposição de informações em página de erro", severity: "Média", cvss: "5.3",
      vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:L/I:N/A:N",
      description: "Página de erro detalhada revela tecnologia, versão e caminhos internos da aplicação fictícia.",
      evidence: "EV-02 — página de erro com detalhes técnicos (valores mascarados).",
      impact: "Facilita reconhecimento para ataques direcionados às versões expostas.",
      recommendations: "1. Exibir erro genérico ao usuário.\n2. Registrar detalhe só em log interno.\n3. Ocultar versões em cabeçalhos.",
      evidenceType: "Print mascarado", evidenceLocation: "Seção de achados, EV-02" },
    { id: "ex3", title: "Repositório exposto em diretório público", severity: "Alta", cvss: "7.5",
      vector: "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N",
      description: "Pasta de controle de versão acessível no servidor fictício, expondo histórico do código (conteúdo mascarado).",
      evidence: "EV-03 — resposta do servidor ao diretório (mascarado).",
      impact: "Vazamento de código e possíveis segredos históricos.",
      recommendations: "1. Bloquear acesso a pastas de versão no servidor.\n2. Rotacionar qualquer segredo que já esteve no histórico.\n3. Adicionar verificação no processo de publicação.",
      evidenceType: "Saída de comando", evidenceLocation: "Seção de achados, EV-03" },
    { id: "ex4", title: "Enumeração de diretórios permitida", severity: "Baixa", cvss: "3.7",
      vector: "CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:L/I:N/A:N",
      description: "Estrutura de diretórios previsível permite mapear áreas da aplicação fictícia.",
      evidence: "EV-04 — lista de diretórios encontrados no laboratório.",
      impact: "Reconhecimento facilitado para etapas seguintes de um ataque.",
      recommendations: "1. Desativar listagem de diretórios.\n2. Proteger áreas administrativas com autenticação e MFA.",
      evidenceType: "Saída de comando", evidenceLocation: "Seção de achados, EV-04" },
  ],
};

function buildReport(d: Dossier): string {
  const counts = { "Crítica": 0, "Alta": 0, "Média": 0, "Baixa": 0 } as Record<string, number>;
  d.findings.forEach((f) => { counts[f.severity] = (counts[f.severity] ?? 0) + 1; });
  const osint = d.kind === "osint";
  const lines: string[] = [];
  lines.push("DOCUMENTO CONFIDENCIAL", "", d.title, `${d.date}`, `Autora/Autor: ${d.author}`,
    "", "© Todos os direitos reservados. Documento confidencial, de uso exclusivo do cliente,",
    "produzido a partir de atividades autorizadas em ambiente controlado.", "",
    "SUMÁRIO", "1. Informações do documento", "2. Aviso legal", "3. Sumário executivo",
    `4. ${osint ? "Pergunta e escopo da investigação" : "Escopo do teste"}`,
    `5. Metodologia`, `6. ${osint ? "Achados e evidências" : "Detalhes das vulnerabilidades"}`,
    "7. Resumo das recomendações", "8. Conclusão",
    "Apêndice A — Ferramentas utilizadas", "Apêndice B — CVSS v3.1 (detalhes)",
    "Apêndice C — Evidências críticas (referência)", "Informações de contato", "",
    "1. INFORMAÇÕES DO DOCUMENTO",
    `Autor: ${d.author}`, `Cliente: ${d.client}`, `Data: ${d.date}`,
    `Versão: ${d.version}`, `Classificação: ${d.classification}`, "",
    "Histórico de Revisões", `Data | Autor | Versão | Comentários`,
    `${d.date} | ${d.author} | ${d.version} | Versão inicial`, "",
    "2. AVISO LEGAL",
    osint
      ? "Investigação realizada apenas com fontes públicas e de forma ética, respeitando a LGPD. Documento confidencial, de uso exclusivo do cliente. Nenhum dado privado foi coletado."
      : "Este relatório resulta de teste controlado, realizado com autorização explícita em ambiente controlado. Documento confidencial, de uso exclusivo do cliente. Atividades semelhantes sem autorização podem ser ilegais.",
    "", "3. SUMÁRIO EXECUTIVO", "Visão geral:",
    osint ? `Investigação OSINT sobre: ${d.client}.` : `Teste de penetração em: ${d.client}.`,
    "", "Principais descobertas:");
  d.findings.forEach((f, i) => lines.push(`${i + 1}. [${f.severity}] ${f.title}`));
  lines.push("", "Estatísticas por severidade:",
    `Crítica: ${counts["Crítica"]} | Alta: ${counts["Alta"]} | Média: ${counts["Média"]} | Baixa: ${counts["Baixa"]}`,
    "", "Recomendações de alto nível:",
    "Corrigir primeiro os achados Críticos e Altos, revisar configurações de exposição e retestar.", "",
    `4. ${osint ? "PERGUNTA E ESCOPO DA INVESTIGAÇÃO" : "ESCOPO DO TESTE"}`,
    `${osint ? "Pergunta/objetivo" : "Sistemas em escopo"}: ${d.scope}`,
    `Objetivos${osint ? "/fontes" : ""}: ${d.objectives}`,
    `Limitações: ${d.limitations}`, "",
    "5. METODOLOGIA");
  if (osint) {
    lines.push("1. Definir a pergunta", "2. Planejar fontes públicas", "3. Coletar com registro de link e data",
      "4. Verificar e cruzar fontes (fato x inferência)", "5. Analisar, concluir e relatar");
  } else {
    lines.push("Fase 1 — Reconhecimento e Enumeração", "Fase 2 — Análise de Vulnerabilidades",
      "Fase 3 — Exploração (controlada, em ambiente autorizado)", "Fase 4 — Pós-Exploração (conceito e impacto)",
      "Fase 5 — Relatório");
  }
  lines.push("", `6. ${osint ? "ACHADOS E EVIDÊNCIAS" : "DETALHES DAS VULNERABILIDADES"}`);
  d.findings.forEach((f, i) => {
    lines.push("", `Achado ${i + 1} — ${f.title}`,
      `Severidade: ${f.severity}`,
      `CVSS v3.1: ${f.cvss || "—"} ${f.vector ? `(${f.vector})` : ""}`,
      `Descrição: ${f.description}`,
      `Evidência: ${f.evidence}`,
      `Impacto: ${f.impact}`,
      "Recomendações:", f.recommendations);
  });
  lines.push("", "7. RESUMO DAS RECOMENDAÇÕES");
  d.findings.forEach((f, i) => lines.push(`${i + 1}. [${f.severity}] ${f.title}: ver recomendações do achado ${i + 1}.`));
  lines.push("", "8. CONCLUSÃO", d.conclusion || "—", "",
    "APÊNDICE A — FERRAMENTAS UTILIZADAS", "Ferramenta | Propósito",
    d.tools || "—", "",
    "APÊNDICE B — CVSS v3.1 (DETALHES)");
  d.findings.forEach((f, i) => lines.push(
    `Achado ${i + 1}: Base Score ${f.cvss || "—"} | Vector ${f.vector || "—"} | Justificativa: severidade ${f.severity} conforme exposição e impacto descritos.`));
  lines.push("", "APÊNDICE C — EVIDÊNCIAS CRÍTICAS (REFERÊNCIA)",
    "Evidência | Tipo | Localização no relatório");
  d.findings.forEach((f, i) => lines.push(
    `EV-${String(i + 1).padStart(2, "0")} | ${f.evidenceType || "Registro"} | ${f.evidenceLocation || `Achado ${i + 1}`}`));
  lines.push("", "INFORMAÇÕES DE CONTATO", `${d.author}`, "",
    "Modelo baseado no Estudo de Caso da Especialização Red Team — Hackers do Bem, de Juliana Ramos (2025).");
  return lines.join("\n");
}

function DossierSheet({ ctx, onClose }: { ctx: Ctx; onClose: () => void }) {
  const { mask } = usePrivacy();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const dossiers = ctx.state.dossiers;
  const editing = dossiers.find((d) => d.id === editingId);

  const save = (d: Dossier) => {
    const next = { ...d, updatedAt: Date.now() };
    ctx.patch({
      dossiers: dossiers.some((x) => x.id === d.id)
        ? dossiers.map((x) => (x.id === d.id ? next : x))
        : [next, ...dossiers],
    });
  };
  const create = (kind: "pentest" | "osint") => {
    const d = newDossier(kind);
    const profile = ctx.state.targetProfiles.find((x) => x.id === ctx.state.activeProfileId);
    if (profile) {
      d.client = profile.label;
      d.scope = kind === "osint"
        ? `Investigar ${profile.value} (${profile.type}) usando somente fontes públicas, com finalidade legítima.`
        : `${profile.value} (${profile.type}) — contexto: ${profile.context}. Somente sistemas autorizados em escopo.`;
      d.objectives = ctx.state.workVars.objetivo;
      d.limitations = "Sem testes destrutivos; sem engenharia social; dados sensíveis mascarados; parar e comunicar se surgir risco fora do escopo.";
    }
    save(d); setEditingId(d.id); setPreview(null);
  };
  const loadExample = () => {
    const d = { ...EXAMPLE_DOSSIER, id: `d${Date.now().toString(36)}` };
    save(d); setEditingId(d.id); setPreview(null);
  };

  return (
    <Sheet title="Montador de Dossiê" onClose={onClose}>
      {!editing && (
        <div>
          <p className="text-[15px] leading-6" style={{ color: "var(--text2)" }}>
            Gere relatórios no modelo do seu Estudo de Caso: capa confidencial, sumário executivo com
            estatísticas automáticas, achados com CVSS, apêndices e evidências. Rascunhos ficam salvos no app.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <button type="button" onClick={() => create("pentest")}
              className="pressable rounded-full py-3 font-semibold text-white" style={{ background: "#FF453A" }}>
              Novo dossiê pentest
            </button>
            <button type="button" onClick={() => create("osint")}
              className="pressable rounded-full py-3 font-semibold text-white" style={{ background: "#BF5AF2" }}>
              Novo dossiê OSINT
            </button>
          </div>
          <button type="button" onClick={loadExample}
            className="pressable glass-soft mt-2.5 w-full rounded-full py-3 font-semibold">
            Carregar exemplo fictício (loja-exemplo.local)
          </button>
          <div className="mt-6">
            <SectionLabel>Meus rascunhos ({dossiers.length})</SectionLabel>
            {dossiers.length === 0 ? (
              <p className="glass-soft rounded-[24px] p-6 text-center text-sm" style={{ color: "var(--text2)" }}>
                Nenhum rascunho ainda. Crie um dossiê ou carregue o exemplo para ver o padrão pronto.
              </p>
            ) : (
              <div className="glass-soft group-list">
                {dossiers.map((d) => (
                  <button key={d.id} type="button" onClick={() => { setEditingId(d.id); setPreview(null); }}
                    aria-label={`Abrir dossiê ${mask(d.title, true)}`}
                    className="pressable row-sep flex w-full items-center gap-3 px-4 py-3.5 text-left">
                    <Tile icon="doc" color={d.kind === "pentest" ? "#FF453A" : "#BF5AF2"} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium leading-5">{mask(d.title, true) || "Sem título"}</span>
                      <span className="text-[13px]" style={{ color: "var(--text2)" }}>
                        {d.kind === "pentest" ? "Pentest" : "OSINT"} · {d.findings.length} achados · {mask(d.client, true) || "sem cliente"}
                      </span>
                    </span>
                    <span style={{ color: "var(--text3)" }}><Icon name="chevron" size={17} strokeWidth={2.2} /></span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {editing && !preview && (
        <DossierForm key={editing.id} dossier={editing}
          onSave={save}
          onBack={() => setEditingId(null)}
          onPreview={(text) => setPreview(text)}
          onDelete={() => {
            ctx.patch({ dossiers: dossiers.filter((d) => d.id !== editing.id) });
            setEditingId(null);
          }} />
      )}

      {editing && preview && (
        <div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-bold">Relatório gerado</h3>
            <CopyButton generic text={preview} label="Copiar relatório completo" />
          </div>
          <p className="mt-1.5 text-[13px]" style={{ color: "var(--text3)" }}>
            Prévia mascarada. <PrivacyNote />
          </p>
          <pre className="mono mt-3 max-h-[52dvh] overflow-y-auto whitespace-pre-wrap break-words rounded-[20px] border border-white/10 bg-[#0b0e14] px-4 py-3 text-[12.5px] leading-5 text-[#e6edf3]">
            {mask(preview, true)}
          </pre>
          <div className="mt-4">
            <p className="mb-2 text-sm font-semibold">Exportar em PDF no seu modelo</p>
            <PdfButtons title={editing.title || "Dossiê HackLab"} text={preview} fileBase="hacklab-dossie" />
          </div>
          <button type="button" onClick={() => setPreview(null)}
            className="pressable glass-soft mt-4 w-full rounded-full py-3 font-semibold">
            Voltar para editar
          </button>
        </div>
      )}
    </Sheet>
  );
}

function Field({ label, value, onChange, rows = 1, placeholder, secret = false }: {
  label: string; value: string; onChange: (v: string) => void;
  rows?: number; placeholder?: string; secret?: boolean;
}) {
  const { maskOn } = usePrivacy();
  if (secret && rows === 1) {
    return <SecretInput label={label} value={value} onChange={onChange}
      placeholder={placeholder} mono={false} maxLength={6000} />;
  }
  const cls = `glass-soft mt-1.5 w-full rounded-[16px] px-3.5 py-2.5 text-[16px] leading-6 ${maskOn ? "privacy-blur" : ""}`;
  return (
    <label className="block">
      <span className="text-[13px] font-semibold" style={{ color: "var(--text2)" }}>{label}</span>
      {rows > 1
        ? <textarea aria-label={label} value={value} rows={rows} placeholder={placeholder}
            onChange={(e) => onChange(e.target.value)} className={cls} />
        : <input aria-label={label} value={value} placeholder={placeholder}
            onChange={(e) => onChange(e.target.value)} className={cls} />}
    </label>
  );
}

function DossierForm({ dossier, onSave, onBack, onPreview, onDelete }: {
  dossier: Dossier;
  onSave: (d: Dossier) => void;
  onBack: () => void;
  onPreview: (text: string) => void;
  onDelete: () => void;
}) {
  const [d, setD] = useState<Dossier>(dossier);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const osint = d.kind === "osint";
  const counts = { "Crítica": 0, "Alta": 0, "Média": 0, "Baixa": 0 } as Record<string, number>;
  d.findings.forEach((f) => { counts[f.severity] = (counts[f.severity] ?? 0) + 1; });

  const set = (patch: Partial<Dossier>) => {
    const next = { ...d, ...patch };
    setD(next); onSave(next);
  };
  const setFinding = (id: string, patch: Partial<Finding>) => {
    set({ findings: d.findings.map((f) => (f.id === id ? { ...f, ...patch } : f)) });
  };

  return (
    <div>
      <button type="button" onClick={onBack} aria-label="Voltar para os rascunhos"
        className="pressable glass-soft rounded-full px-4 py-2 text-sm font-semibold" style={{ color: "var(--text2)" }}>
        ‹ Rascunhos
      </button>
      <p className="mt-3 text-[13px] font-bold uppercase tracking-wide" style={{ color: osint ? "#BF5AF2" : "#FF453A" }}>
        {osint ? "Dossiê OSINT" : "Dossiê de pentest"} · salvo automaticamente
      </p>
      <div className="mt-3 space-y-3.5">
        <Field secret label="Título do relatório" value={d.title} onChange={(v) => set({ title: v })} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Autor(a)" value={d.author} onChange={(v) => set({ author: v })} />
          <Field secret label="Cliente" value={d.client} onChange={(v) => set({ client: v })} placeholder="Empresa / alvo autorizado" />
          <Field label="Data" value={d.date} onChange={(v) => set({ date: v })} />
          <Field label="Versão" value={d.version} onChange={(v) => set({ version: v })} />
        </div>
        <Field label="Classificação" value={d.classification} onChange={(v) => set({ classification: v })} />
        <Field label={osint ? "Pergunta da investigação" : "Sistemas em escopo"} value={d.scope} rows={3}
          onChange={(v) => set({ scope: v })} />
        <Field label={osint ? "Fontes públicas utilizadas" : "Objetivos"} value={d.objectives} rows={3}
          onChange={(v) => set({ objectives: v })} />
        <Field label="Limitações" value={d.limitations} rows={2} onChange={(v) => set({ limitations: v })} />
        <Field label="Ferramentas (Apêndice A) — uma por linha: ferramenta | propósito" value={d.tools} rows={3}
          onChange={(v) => set({ tools: v })} placeholder={"nmap | Enumeração de serviços"} />
      </div>

      <div className="glass mt-6 rounded-[24px] p-4">
        <p className="font-bold">Estatísticas automáticas</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {(["Crítica", "Alta", "Média", "Baixa"] as const).map((sev) => (
            <span key={sev} className="chip" style={{
              background: "var(--fill)",
              color: sev === "Crítica" || sev === "Alta" ? "#FF453A" : sev === "Média" ? "#FF9F0A" : "#30D158",
            }}>{sev}: {counts[sev]}</span>
          ))}
        </div>
      </div>

      <h3 className="mt-6 font-bold">{osint ? "Achados e evidências" : "Achados (vulnerabilidades)"}</h3>
      <div className="mt-3 space-y-4">
        {d.findings.map((f, i) => (
          <div key={f.id} className="glass-soft rounded-[24px] p-4">
            <div className="flex items-center justify-between">
              <p className="font-bold">Achado {i + 1}</p>
              {d.findings.length > 1 && (
                <button type="button" aria-label={`Remover achado ${i + 1}`}
                  onClick={() => set({ findings: d.findings.filter((x) => x.id !== f.id) })}
                  className="pressable grid h-9 w-9 place-items-center rounded-full"
                  style={{ background: "var(--fill)", color: "#FF453A" }}>
                  <Icon name="trash" size={17} />
                </button>
              )}
            </div>
            <div className="mt-3 space-y-3.5">
              <Field label="Título" value={f.title} onChange={(v) => setFinding(f.id, { title: v })} />
              <div>
                <span className="text-[13px] font-semibold" style={{ color: "var(--text2)" }}>Severidade</span>
                <div className="glass-soft seg mt-1.5" role="group" aria-label={`Severidade do achado ${i + 1}`}>
                  {(["Crítica", "Alta", "Média", "Baixa"] as const).map((sev) => (
                    <button key={sev} type="button" aria-pressed={f.severity === sev}
                      onClick={() => setFinding(f.id, { severity: sev })}>{sev}</button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="CVSS (nota)" value={f.cvss} onChange={(v) => setFinding(f.id, { cvss: v })} placeholder="7.5" />
                <Field label="Vetor CVSS" value={f.vector} onChange={(v) => setFinding(f.id, { vector: v })}
                  placeholder="CVSS:3.1/AV:N/..." />
              </div>
              <Field label="Descrição" value={f.description} rows={3} onChange={(v) => setFinding(f.id, { description: v })} />
              <Field label="Evidência (mascarada, sem dado sensível)" value={f.evidence} rows={2}
                onChange={(v) => setFinding(f.id, { evidence: v })} />
              <div className="grid grid-cols-2 gap-3">
                <Field label="Tipo de evidência" value={f.evidenceType} onChange={(v) => setFinding(f.id, { evidenceType: v })}
                  placeholder="Print mascarado" />
                <Field label="Localização/página" value={f.evidenceLocation}
                  onChange={(v) => setFinding(f.id, { evidenceLocation: v })} placeholder="Achado 1, EV-01" />
              </div>
              <Field label="Impacto" value={f.impact} rows={2} onChange={(v) => setFinding(f.id, { impact: v })} />
              <Field label="Recomendações (numeradas)" value={f.recommendations} rows={3}
                onChange={(v) => setFinding(f.id, { recommendations: v })} placeholder={"1. ...\n2. ..."} />
            </div>
          </div>
        ))}
      </div>
      <button type="button" onClick={() => set({ findings: [...d.findings, newFinding()] })}
        className="pressable glass-soft mt-4 w-full rounded-full py-3 font-semibold">
        + Adicionar achado
      </button>

      <div className="mt-5">
        <Field label="Conclusão" value={d.conclusion} rows={3} onChange={(v) => set({ conclusion: v })} />
      </div>

      <button type="button" onClick={() => onPreview(buildReport(d))}
        className="pressable mt-6 w-full rounded-full py-3.5 text-[17px] font-semibold text-white"
        style={{ background: "#FF9F0A", boxShadow: "0 10px 26px rgba(255,159,10,.38)" }}>
        Gerar relatório completo
      </button>
      {!confirmDelete ? (
        <button type="button" onClick={() => setConfirmDelete(true)}
          className="pressable mt-3 w-full rounded-full py-2.5 text-sm font-semibold" style={{ color: "#FF453A" }}>
          Excluir este rascunho
        </button>
      ) : (
        <div className="mt-3 flex gap-2.5">
          <button type="button" onClick={() => setConfirmDelete(false)}
            className="pressable glass-soft flex-1 rounded-full py-2.5 font-semibold">Cancelar</button>
          <button type="button" onClick={onDelete}
            className="pressable flex-1 rounded-full py-2.5 font-semibold text-white" style={{ background: "#FF453A" }}>
            Excluir de vez
          </button>
        </div>
      )}
    </div>
  );
}
