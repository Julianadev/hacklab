import { useState, type ReactNode } from "react";
import { displayName, initials } from "./access";
import { useSession } from "./Session";

/* Ícones de linha fina, no mesmo estilo SF Symbols do resto do app. */
const ICONS: Record<string, ReactNode> = {
  shield: <><path d="M12 3 5 5.8v5.4c0 4.6 3 7.8 7 9.8 4-2 7-5.2 7-9.8V5.8Z" /><path d="m9 11.8 2.2 2.2L15.5 9.7" /></>,
  arrow: <><path d="M4.5 12h14" /><path d="m13 6.5 5.5 5.5-5.5 5.5" /></>,
  lock: <><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" /></>,
  mail: <><rect x="3" y="5.5" width="18" height="13" rx="2.5" /><path d="m4 7.5 8 6 8-6" /></>,
  key: <><circle cx="8.5" cy="14.5" r="4" /><path d="m11.4 11.6 8-8M17 6l2 2M14.5 8.5l2 2" /></>,
  terminal: <><rect x="3" y="4.5" width="18" height="15" rx="3" /><path d="m7 9.5 3.5 3L7 15.5" /><path d="M12.5 15.5H17" /></>,
  radar: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" /><path d="M12 12 18.5 5.5" /></>,
  sparkles: <><path d="M12 3.5 13.8 9 19.5 10.8 13.8 12.6 12 18 10.2 12.6 4.5 10.8 10.2 9Z" /><path d="M18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7Z" /></>,
  eyeOff: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="3.2" /><path d="m4 4 16 16" /></>,
  check: <path d="m4.5 12.5 5 5 10-11" />,
  cloud: <path d="M7 18.5a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 8.6a4.8 4.8 0 0 1-1 9.9Z" />,
  refresh: <><path d="M20 11a8 8 0 1 0-.7 4.5" /><path d="M20 4.5V11h-6.5" /></>,
  flask: <><path d="M10 3h4" /><path d="M11 3v5.2L5.8 18a2 2 0 0 0 1.8 3h8.8a2 2 0 0 0 1.8-3L13 8.2V3" /><path d="M8 14.5h8" /></>,
  logout: <><path d="M15 4.5h3A1.5 1.5 0 0 1 19.5 6v12a1.5 1.5 0 0 1-1.5 1.5h-3" /><path d="M10 8.5 6.5 12l3.5 3.5" /><path d="M6.5 12H15" /></>,
};

function Svg({ name, size = 20, strokeWidth = 1.7 }: {
  name: keyof typeof ICONS; size?: number; strokeWidth?: number;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}

function Spinner({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true"
      className="motion-safe:animate-spin">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.6" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

const FEATURES = [
  { icon: "terminal", color: "#FF453A", title: "Red Team & Pentest", text: "Trilhas, comandos e labs em ambiente autorizado." },
  { icon: "shield", color: "#30D158", title: "Blue Team / SOC", text: "Detecção, resposta e defesa em velocidade de máquina." },
  { icon: "radar", color: "#64D2FF", title: "OSINT profissional", text: "Fontes abertas, dorks e dossiês com ética e LGPD." },
  { icon: "sparkles", color: "#BF5AF2", title: "Defesa contra IA", text: "Prompt injection, ARTEX e prontidão para agentes." },
] as const;

function Background() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute -left-32 top-[-10%] h-[420px] w-[420px] rounded-full opacity-60"
        style={{ background: "radial-gradient(circle, rgba(94,92,230,.34), transparent 68%)" }} />
      <div className="absolute -right-24 top-[12%] h-[380px] w-[380px] rounded-full opacity-50"
        style={{ background: "radial-gradient(circle, rgba(10,132,255,.28), transparent 68%)" }} />
      <div className="absolute bottom-[-18%] left-[22%] h-[460px] w-[460px] rounded-full opacity-40"
        style={{ background: "radial-gradient(circle, rgba(48,209,88,.22), transparent 68%)" }} />
      <div className="absolute inset-0 opacity-[0.16]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,.22) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.22) 1px, transparent 1px)",
          backgroundSize: "56px 56px",
          maskImage: "radial-gradient(ellipse at 50% 30%, black 20%, transparent 72%)",
          WebkitMaskImage: "radial-gradient(ellipse at 50% 30%, black 20%, transparent 72%)",
        }} />
    </div>
  );
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid h-11 w-11 flex-none place-items-center rounded-[15px] text-white"
        style={{
          background: "linear-gradient(150deg,#0A84FF,#5E5CE6 55%,#BF5AF2)",
          boxShadow: "inset 0 1px 0 rgba(255,255,255,.45), 0 10px 26px rgba(10,132,255,.35)",
        }}>
        <Svg name="shield" size={23} strokeWidth={1.9} />
      </span>
      <span>
        <span className="block text-[19px] font-bold leading-6 tracking-tight">HackLab</span>
        {!compact && (
          <span className="block text-[12px] font-medium leading-4" style={{ color: "var(--text2)" }}>
            Segurança da Informação
          </span>
        )}
      </span>
    </div>
  );
}

function StatusPill({ tone, children }: { tone: "green" | "amber" | "blue"; children: ReactNode }) {
  const colors = {
    green: { fg: "#30D158", bg: "rgba(48,209,88,.14)", border: "rgba(48,209,88,.32)" },
    amber: { fg: "#FF9F0A", bg: "rgba(255,159,10,.14)", border: "rgba(255,159,10,.32)" },
    blue: { fg: "#64D2FF", bg: "rgba(100,210,255,.14)", border: "rgba(100,210,255,.32)" },
  }[tone];
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-semibold"
      style={{ color: colors.fg, background: colors.bg, border: `0.5px solid ${colors.border}` }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: colors.fg }} />
      {children}
    </span>
  );
}

function PrimaryButton({ onClick, disabled, children }: {
  onClick: () => void; disabled?: boolean; children: ReactNode;
}) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-busy={disabled}
      className="pressable flex w-full items-center justify-center gap-2.5 rounded-full py-3.5 text-[16px] font-semibold text-white
        focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-black
        disabled:cursor-wait disabled:opacity-70"
      style={{ background: "#0A84FF", boxShadow: "0 12px 30px rgba(10,132,255,.38)" }}>
      {children}
    </button>
  );
}

export function LoginScreen({ mode = "public" }: { mode?: "public" | "gate" }) {
  const session = useSession();
  const [leaving, setLeaving] = useState(false);
  const checking = session.status === "checking";
  const authed = session.status === "authenticated";
  const unavailable = mode === "gate" && session.status === "unavailable";
  const gate = mode === "gate";

  const openApp = () => {
    setLeaving(true);
    window.location.assign("/app");
  };

  const copy = gate
    ? {
        title: "Acesso ao HackLab",
        subtitle: "Esta área exige uma sessão válida do Cloudflare Access. Entre com o e-mail autorizado para continuar.",
      }
    : {
        title: "Entrar no HackLab",
        subtitle: "Central de estudo e trabalho em segurança da informação. O acesso é liberado para e-mails autorizados.",
      };

  return (
    <div className="hacklab relative flex min-h-[100dvh] flex-col overflow-x-clip" data-theme="dark">
      <Background />

      <header className="relative z-10 mx-auto flex w-full max-w-[1120px] items-center justify-between gap-4 px-5 pb-2 pt-safe-offset-5 sm:px-8">
        <Brand />
        <span className="glass-soft hidden items-center gap-2 rounded-full px-3.5 py-2 text-[12px] font-semibold sm:inline-flex"
          style={{ color: "var(--text2)" }}>
          <Svg name="lock" size={13} strokeWidth={2} /> Acesso restrito
        </span>
      </header>

      <main className="relative z-10 mx-auto grid w-full max-w-[1120px] flex-1 grid-cols-1 items-center gap-10 px-5 py-8 sm:px-8 lg:grid-cols-[1.08fr_0.92fr] lg:gap-14 lg:py-12">
        <section className="hidden lg:block">
          <span className="glass-soft inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[12px] font-semibold"
            style={{ color: "var(--text2)" }}>
            <Svg name="cloud" size={14} strokeWidth={1.9} />
            Cloudflare Zero Trust
            <span className="h-1 w-1 rounded-full" style={{ background: "var(--text3)" }} />
            One-time PIN ou SSO
          </span>

          <h1 className="mt-6 max-w-[560px] text-[44px] font-bold leading-[1.04] tracking-[-0.03em] xl:text-[52px]">
            Seu laboratório de segurança, com a porta trancada.
          </h1>
          <p className="mt-5 max-w-[500px] text-[17px] leading-7" style={{ color: "var(--text2)" }}>
            Red Team, Blue Team/SOC, OSINT e defesa contra agentes de IA em português.
            O login protege a entrada no app; seus dados continuam somente no seu navegador.
          </p>

          <div className="mt-8 grid max-w-[560px] gap-3 sm:grid-cols-2">
            {FEATURES.map((feature) => (
              <div key={feature.title} className="glass-soft rounded-[20px] p-4">
                <span className="grid h-9 w-9 place-items-center rounded-[11px] text-white"
                  style={{ background: `linear-gradient(150deg, ${feature.color}, ${feature.color}b8)` }}>
                  <Svg name={feature.icon} size={18} strokeWidth={1.9} />
                </span>
                <p className="mt-3 text-[14.5px] font-semibold leading-5">{feature.title}</p>
                <p className="mt-1 text-[12.5px] leading-5" style={{ color: "var(--text2)" }}>{feature.text}</p>
              </div>
            ))}
          </div>

          <p className="mt-7 flex items-center gap-2 text-[13px]" style={{ color: "var(--text3)" }}>
            <span style={{ color: "#30D158" }}><Svg name="check" size={15} strokeWidth={2.2} /></span>
            Conteúdo educacional para ambiente próprio ou expressamente autorizado.
          </p>
        </section>

        <section className="mx-auto w-full min-w-0 max-w-[430px]">
          <div className="glass rounded-[34px] p-6 sm:p-7">
            <div className="flex items-start justify-between gap-3">
              <span className="grid h-14 w-14 place-items-center rounded-[18px] text-white"
                style={{
                  background: "linear-gradient(150deg,#0A84FF,#5E5CE6 58%,#BF5AF2)",
                  boxShadow: "inset 0 1px 0 rgba(255,255,255,.4), 0 14px 34px rgba(94,92,230,.35)",
                }}>
                <Svg name="shield" size={28} strokeWidth={1.85} />
              </span>
              {authed ? <StatusPill tone="green">Sessão ativa</StatusPill>
                : unavailable ? <StatusPill tone="amber">Configuração pendente</StatusPill>
                : <StatusPill tone="blue">Acesso seguro</StatusPill>}
            </div>

            <h2 className="mt-4 text-[24px] font-bold leading-8 tracking-tight">
              {authed ? `Olá, ${displayName(session.identity) || "bem-vinda"}` : copy.title}
            </h2>
            <p className="mt-1.5 text-[14px] leading-6" style={{ color: "var(--text2)" }}>
              {authed
                ? "Sua sessão do Cloudflare Access está válida neste navegador."
                : unavailable
                  ? "O Cloudflare Access ainda não está aplicado neste endereço. O app fica bloqueado por segurança até a configuração terminar."
                  : copy.subtitle}
            </p>

            {authed && session.identity && (
              <div className="glass-soft mt-5 flex items-center gap-3 rounded-[18px] p-3.5">
                <span className="grid h-10 w-10 flex-none place-items-center rounded-full text-[13px] font-bold text-white"
                  style={{ background: "linear-gradient(150deg,#5E5CE6,#BF5AF2)" }}>
                  {initials(session.identity)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold">{session.identity.email}</span>
                  <span className="block truncate text-[12px]" style={{ color: "var(--text2)" }}>
                    {session.identity.idp?.name ?? session.identity.idp?.type ?? "Cloudflare Access"}
                    {session.identity.geo?.country ? ` · ${session.identity.geo.country}` : ""}
                  </span>
                </span>
              </div>
            )}

            <div className="mt-5 space-y-2.5">
              {authed ? (
                <>
                  <PrimaryButton onClick={openApp} disabled={leaving}>
                    {leaving ? <Spinner /> : <Svg name="arrow" size={18} strokeWidth={2.1} />}
                    {leaving ? "Abrindo…" : "Abrir o HackLab"}
                  </PrimaryButton>
                  <button type="button" onClick={() => void session.signOut()}
                    className="pressable flex w-full items-center justify-center gap-2 rounded-full py-3 text-[14.5px] font-semibold
                      focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
                    style={{ color: "var(--text2)" }}>
                    <Svg name="logout" size={16} strokeWidth={1.9} /> Sair desta sessão
                  </button>
                </>
              ) : unavailable ? (
                <>
                  <PrimaryButton onClick={() => void session.refresh()} disabled={checking}>
                    {checking ? <Spinner /> : <Svg name="refresh" size={17} strokeWidth={2} />}
                    {checking ? "Verificando…" : "Verificar de novo"}
                  </PrimaryButton>
                  <button type="button" onClick={() => window.location.reload()}
                    className="pressable flex w-full items-center justify-center gap-2 rounded-full py-3 text-[14.5px] font-semibold"
                    style={{ color: "var(--text2)" }}>
                    <Svg name="refresh" size={15} strokeWidth={1.9} /> Recarregar página
                  </button>
                </>
              ) : (
                <>
                  <PrimaryButton onClick={openApp} disabled={checking || leaving}>
                    {checking || leaving ? <Spinner /> : <Svg name="shield" size={18} strokeWidth={2} />}
                    {checking ? "Verificando sessão…" : leaving ? "Redirecionando…" : "Entrar com Cloudflare Access"}
                  </PrimaryButton>
                  <p className="px-2 text-center text-[12px] leading-5" style={{ color: "var(--text3)" }}>
                    Você será levada à tela segura da Cloudflare. Use o e-mail autorizado
                    ou o provedor de identidade da organização.
                  </p>
                </>
              )}

              {import.meta.env.DEV && !authed && (
                <button type="button" onClick={() => { session.enterPreview(); setLeaving(false); }}
                  className="pressable flex w-full items-center justify-center gap-2 rounded-full border border-dashed py-2.5 text-[13px] font-semibold
                    focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
                  style={{ borderColor: "var(--glass-border)", color: "var(--text2)" }}>
                  <Svg name="flask" size={15} strokeWidth={1.9} /> Entrar na prévia local (só dev)
                </button>
              )}
            </div>

            <div
              className="mt-5 flex items-center justify-center gap-3 border-t pt-4 text-[10.5px] sm:gap-4 sm:text-[11px]"
              style={{ borderColor: "var(--separator)", color: "var(--text3)" }}>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><Svg name="lock" size={12} strokeWidth={2} /> Sessão na borda</span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><Svg name="key" size={12} strokeWidth={2} /> Sem senha no app</span>
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><Svg name="eyeOff" size={12} strokeWidth={2} /> Dados locais</span>
            </div>

            {unavailable && (
              <details className="mt-4 rounded-[16px] px-3.5 py-3 text-[12.5px] leading-5"
                style={{ background: "var(--fill)", color: "var(--text2)" }}>
                <summary className="cursor-pointer font-semibold" style={{ color: "var(--text)" }}>
                  Sou a administradora: como ativar
                </summary>
                <ol className="mt-2 list-decimal space-y-1 pl-4">
                  <li>Ative o Zero Trust e crie o time domain na Cloudflare.</li>
                  <li>Crie um app self-hosted para <span className="mono">{window.location.hostname}/app</span>.</li>
                  <li>Adicione uma política Allow com o seu e-mail.</li>
                  <li>Publique o site e recarregue esta página.</li>
                </ol>
                {import.meta.env.DEV && session.detail && (
                  <p className="mono mt-2 text-[11px] opacity-70">{session.detail}</p>
                )}
              </details>
            )}
          </div>

          <p className="mt-5 px-4 text-center text-[11.5px] leading-5" style={{ color: "var(--text3)" }}>
            HackLab · uso educacional em ambiente autorizado · conectado ao seu navegador,
            não a uma conta de dados.
          </p>
        </section>
      </main>

      <footer className="relative z-10 mx-auto flex w-full max-w-[1120px] flex-wrap items-center justify-between gap-2 px-5 pb-safe-offset-5 pt-2 text-[11.5px] sm:px-8"
        style={{ color: "var(--text3)" }}>
        <span>© 2026 HackLab · Segurança da Informação</span>
        <span className="inline-flex items-center gap-1.5">
          Protegido por Cloudflare Access <span style={{ color: "#FF9F0A" }}>◆</span>
        </span>
      </footer>
    </div>
  );
}

export function SessionSplash() {
  return (
    <div className="hacklab grid min-h-[100dvh] place-items-center px-5" data-theme="dark">
      <Background />
      <div className="glass relative z-10 w-full max-w-[320px] rounded-[28px] p-7 text-center">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-[15px] text-white"
          style={{ background: "linear-gradient(150deg,#0A84FF,#5E5CE6)" }}>
          <Svg name="lock" size={23} strokeWidth={1.9} />
        </span>
        <p className="mt-4 text-[15px] font-semibold">Conferindo sua sessão</p>
        <p className="mt-1 text-[12.5px]" style={{ color: "var(--text2)" }}>
          Validando a identidade do Cloudflare Access…
        </p>
        <span className="mt-4 inline-flex" style={{ color: "#64D2FF" }}><Spinner size={20} /></span>
      </div>
    </div>
  );
}

/** Barreira de interface. A barreira de segurança real é o Access na borda. */
export function AccessGate({ children }: { children: ReactNode }) {
  const session = useSession();
  if (session.status === "checking") return <SessionSplash />;
  if (session.status !== "authenticated") return <LoginScreen mode="gate" />;
  return <>{children}</>;
}
