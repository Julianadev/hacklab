// Estado pessoal do HackLab independente.
// Tudo fica no navegador do aparelho (localStorage); nenhum dado é enviado
// para servidor, banco externo ou serviço de terceiros.
import { z } from "zod";

const idList = z.array(z.string().min(1).max(80)).max(2000);

const findingSchema = z.object({
  id: z.string().max(40),
  title: z.string().max(300).default(""),
  severity: z.enum(["Crítica", "Alta", "Média", "Baixa"]).default("Média"),
  cvss: z.string().max(20).default(""),
  vector: z.string().max(120).default(""),
  description: z.string().max(4000).default(""),
  evidence: z.string().max(4000).default(""),
  impact: z.string().max(4000).default(""),
  recommendations: z.string().max(4000).default(""),
  evidenceType: z.string().max(120).default(""),
  evidenceLocation: z.string().max(300).default(""),
});

const dossierSchema = z.object({
  id: z.string().max(40),
  kind: z.enum(["pentest", "osint"]).default("pentest"),
  title: z.string().max(300).default(""),
  author: z.string().max(200).default(""),
  client: z.string().max(200).default(""),
  date: z.string().max(40).default(""),
  version: z.string().max(20).default("1.0"),
  classification: z.string().max(60).default("CONFIDENCIAL"),
  scope: z.string().max(6000).default(""),
  objectives: z.string().max(6000).default(""),
  limitations: z.string().max(6000).default(""),
  conclusion: z.string().max(6000).default(""),
  tools: z.string().max(4000).default(""),
  findings: z.array(findingSchema).max(60).default([]),
  updatedAt: z.number().default(0),
});

const workVarsSchema = z.object({
  alvo: z.string().max(120).default("192.168.56.10"),
  dominio: z.string().max(120).default("exemplo.com"),
  usuario: z.string().max(80).default("meu-usuario"),
  porta: z.string().max(10).default("443"),
  wordlist: z.string().max(200).default("/usr/share/wordlists/dirb/common.txt"),
  tipoAlvo: z.string().max(40).default("IP"),
  objetivo: z.string().max(500).default("Analisar o alvo autorizado e indicar próximos passos seguros"),
  contexto: z.string().max(80).default("Laboratório próprio"),
}).default({
  alvo: "192.168.56.10", dominio: "exemplo.com", usuario: "meu-usuario",
  porta: "443", wordlist: "/usr/share/wordlists/dirb/common.txt",
  tipoAlvo: "IP",
  objetivo: "Analisar o alvo autorizado e indicar próximos passos seguros",
  contexto: "Laboratório próprio",
});

const labTargetSchema = z.object({
  id: z.string().max(40),
  label: z.string().max(80).default(""),
  alvo: z.string().max(120).default(""),
  dominio: z.string().max(120).default(""),
  usuario: z.string().max(80).default(""),
});

const targetProfileSchema = z.object({
  id: z.string().max(40),
  label: z.string().max(80).default(""),
  type: z.string().max(40).default("IP"),
  value: z.string().max(300).default(""),
  context: z.string().max(80).default("Laboratório próprio"),
  domain: z.string().max(120).default(""),
  user: z.string().max(80).default(""),
});

const promptHistorySchema = z.object({
  id: z.string().max(40),
  title: z.string().max(160).default("Prompt gerado"),
  variant: z.string().max(40).default("Completo"),
  text: z.string().max(12000).default(""),
  favorite: z.boolean().default(false),
  createdAt: z.number().default(0),
});

// Modo Privacidade: mascarar alvos na tela (ligado por padrão) e
// controlar se perfis de alvo / histórico de prompts ficam salvos.
const privacySchema = z.object({
  maskTargets: z.boolean().default(true),
  saveHistory: z.boolean().default(true),
  saveProfiles: z.boolean().default(true),
}).default({ maskTargets: true, saveHistory: true, saveProfiles: true });

const caseTaskSchema = z.object({
  id: z.string().max(40), label: z.string().max(300).default(""), done: z.boolean().default(false),
});
const caseEvidenceSchema = z.object({
  id: z.string().max(40), code: z.string().max(20).default(""),
  type: z.string().max(80).default(""), location: z.string().max(400).default(""),
  when: z.string().max(40).default(""), description: z.string().max(3000).default(""),
  hash: z.string().max(160).default(""),
});
const caseEventSchema = z.object({
  id: z.string().max(40), when: z.string().max(40).default(""),
  title: z.string().max(300).default(""), detail: z.string().max(3000).default(""),
});
const caseSchema = z.object({
  id: z.string().max(40),
  name: z.string().max(200).default(""),
  kind: z.enum(["pentest", "osint", "incidente", "estudo"]).default("pentest"),
  status: z.enum(["aberto", "em andamento", "aguardando", "concluído", "arquivado"]).default("aberto"),
  profileId: z.string().max(40).default(""),
  scope: z.string().max(6000).default(""),
  deadline: z.string().max(40).default(""),
  tasks: z.array(caseTaskSchema).max(120).default([]),
  evidence: z.array(caseEvidenceSchema).max(120).default([]),
  timeline: z.array(caseEventSchema).max(160).default([]),
  notes: z.string().max(8000).default(""),
  usedItems: z.array(z.string().max(600)).max(120).default([]),
  findings: z.array(findingSchema).max(60).default([]),
  createdAt: z.number().default(0), updatedAt: z.number().default(0),
});
const ctfSchema = z.object({
  id: z.string().max(40), name: z.string().max(200).default(""),
  date: z.string().max(40).default(""), category: z.string().max(80).default(""),
  learned: z.string().max(3000).default(""), caseId: z.string().max(40).default(""),
  writeup: z.string().max(8000).default(""),
});
const examSchema = z.object({
  id: z.string().max(40), area: z.string().max(60).default(""),
  score: z.number().int().min(0).max(100).default(0),
  total: z.number().int().min(0).max(100).default(0),
  seconds: z.number().int().min(0).max(86400).default(0),
  date: z.string().max(40).default(""),
});
const cardSrsSchema = z.object({
  due: z.string().max(10).default(""),
  interval: z.number().int().min(0).max(365).default(0),
  reps: z.number().int().min(0).max(1000).default(0),
});
// Cofre: só o ajuste visível mora no estado. O hash do PIN fica em linha
// separada do banco e nunca é devolvido ao cliente.
const vaultSchema = z.object({
  enabled: z.boolean().default(false),
  autoLock: z.enum(["imediato", "1m", "5m", "nunca"]).default("5m"),
}).default({ enabled: false, autoLock: "5m" });

export const stateSchema = z.object({
  privacy: privacySchema,
  readTopics: idList.default([]),
  labTargets: z.array(labTargetSchema).max(30).default([]),
  workVars: workVarsSchema,
  dossiers: z.array(dossierSchema).max(30).default([]),
  lessonsDone: idList.default([]),
  favorites: idList.default([]),
  notes: z
    .record(z.string().max(80), z.string().max(4000))
    .refine((r) => Object.keys(r).length <= 500, "notas demais")
    .default({}),
  checklist: idList.default([]),
  cardsReviewed: idList.default([]),
  theme: z.enum(["dark", "light"]).default("dark"),
  welcomed: z.boolean().default(false),
  quizBest: z.number().int().min(0).max(100).default(0),
  quizXp: z.number().int().min(0).max(100000).default(0),
  lastLesson: z.string().max(80).nullable().default(null),
  lastTopic: z.string().max(80).nullable().default(null),
  studyDates: z.array(z.string().max(10)).max(120).default([]),
  targetProfiles: z.array(targetProfileSchema).max(30).default([]),
  activeProfileId: z.string().max(40).nullable().default(null),
  promptHistory: z.array(promptHistorySchema).max(60).default([]),
  playbookProgress: idList.default([]),
  vault: vaultSchema,
  cases: z.array(caseSchema).max(60).default([]),
  ctfs: z.array(ctfSchema).max(120).default([]),
  labSteps: idList.default([]),
  examHistory: z.array(examSchema).max(120).default([]),
  cardSrs: z.record(z.string().max(80), cardSrsSchema)
    .refine((r) => Object.keys(r).length <= 500, "cartões demais").default({}),
  lgpdChecks: idList.default([]),
  mapReviewed: idList.default([]),
  interviewAnswers: z.record(z.string().max(80), z.string().max(4000))
    .refine((r) => Object.keys(r).length <= 100, "respostas demais").default({}),
  careerSteps: idList.default([]),
  // Módulos "quem é quem": perfil do dia e checklists da Defesa contra IA.
  persona: z.enum(["red", "blue", "osint", "defesa-ia", "estudante", "gestor"]).default("red"),
  aiChecks: idList.default([]),
  // Central de defesa em velocidade de máquina: prontidão, war room,
  // matriz de pré-autorização e melhor nota do simulador purple team.
  readinessHistory: z.array(z.object({
    id: z.string().max(40), at: z.number().default(0),
    score: z.number().int().min(0).max(100).default(0),
    gaps: z.array(z.string().max(160)).max(20).default([]),
  })).max(30).default([]),
  warRoom: z.object({
    startedAt: z.number().default(0),
    owner: z.string().max(120).default(""),
    done: idList.default([]),
    timeline: z.array(z.object({
      at: z.string().max(40).default(""), label: z.string().max(400).default(""),
    })).max(200).default([]),
  }).default({ startedAt: 0, owner: "", done: [], timeline: [] }),
  preauthMatrix: z.record(z.string().max(60), z.string().max(160))
    .refine((r) => Object.keys(r).length <= 30, "matriz grande demais").default({}),
  simBest: z.number().int().min(0).max(1000).default(0),
});

export type UserState = z.infer<typeof stateSchema>;

// Patch sem defaults: campo ausente significa "não mexer", nunca "resetar".
// Atenção: schema com .default() dentro de .optional() PREENCHE o campo
// ausente com o padrão — por isso privacy/workVars têm versões de patch
// sem default (o cliente sempre envia o objeto completo).
const privacyPatchSchema = z.object({
  maskTargets: z.boolean(),
  saveHistory: z.boolean(),
  saveProfiles: z.boolean(),
});
const workVarsPatchSchema = z.object({
  alvo: z.string().max(120),
  dominio: z.string().max(120),
  usuario: z.string().max(80),
  porta: z.string().max(10),
  wordlist: z.string().max(200),
  tipoAlvo: z.string().max(40),
  objetivo: z.string().max(500),
  contexto: z.string().max(80),
});
export const patchSchema = z.object({
  privacy: privacyPatchSchema.optional(),
  readTopics: idList.optional(),
  labTargets: z.array(labTargetSchema).max(30).optional(),
  workVars: workVarsPatchSchema.optional(),
  dossiers: z.array(dossierSchema).max(30).optional(),
  lessonsDone: idList.optional(),
  favorites: idList.optional(),
  notes: z
    .record(z.string().max(80), z.string().max(4000))
    .refine((r) => Object.keys(r).length <= 500, "notas demais")
    .optional(),
  checklist: idList.optional(),
  cardsReviewed: idList.optional(),
  theme: z.enum(["dark", "light"]).optional(),
  welcomed: z.boolean().optional(),
  quizBest: z.number().int().min(0).max(100).optional(),
  quizXp: z.number().int().min(0).max(100000).optional(),
  lastLesson: z.string().max(80).nullable().optional(),
  lastTopic: z.string().max(80).nullable().optional(),
  studyDates: z.array(z.string().max(10)).max(120).optional(),
  targetProfiles: z.array(targetProfileSchema).max(30).optional(),
  activeProfileId: z.string().max(40).nullable().optional(),
  promptHistory: z.array(promptHistorySchema).max(60).optional(),
  playbookProgress: idList.optional(),
  cases: z.array(caseSchema).max(60).optional(),
  ctfs: z.array(ctfSchema).max(120).optional(),
  labSteps: idList.optional(),
  examHistory: z.array(examSchema).max(120).optional(),
  cardSrs: z.record(z.string().max(80), cardSrsSchema)
    .refine((r) => Object.keys(r).length <= 500, "cartões demais").optional(),
  lgpdChecks: idList.optional(),
  mapReviewed: idList.optional(),
  interviewAnswers: z.record(z.string().max(80), z.string().max(4000))
    .refine((r) => Object.keys(r).length <= 100, "respostas demais").optional(),
  careerSteps: idList.optional(),
  persona: z.enum(["red", "blue", "osint", "defesa-ia", "estudante", "gestor"]).optional(),
  aiChecks: idList.optional(),
  readinessHistory: z.array(z.object({
    id: z.string().max(40), at: z.number(), score: z.number().int().min(0).max(100),
    gaps: z.array(z.string().max(160)).max(20),
  })).max(30).optional(),
  warRoom: z.object({
    startedAt: z.number(), owner: z.string().max(120), done: idList,
    timeline: z.array(z.object({ at: z.string().max(40), label: z.string().max(400) })).max(200),
  }).optional(),
  preauthMatrix: z.record(z.string().max(60), z.string().max(160))
    .refine((r) => Object.keys(r).length <= 30, "matriz grande demais").optional(),
  simBest: z.number().int().min(0).max(1000).optional(),
});


export type StatePatch = z.infer<typeof patchSchema>;
export const defaultState = (): UserState => stateSchema.parse({});
