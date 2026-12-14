import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type ReactNode,
} from "react";
import {
  fetchAccessIdentity, previewActive, signOutOfAccess, startPreview,
  type AccessIdentity,
} from "./access";

export type SessionStatus = "checking" | "authenticated" | "unauthenticated" | "unavailable";

export interface SessionValue {
  status: SessionStatus;
  identity: AccessIdentity | null;
  detail: string;
  preview: boolean;
  refresh: () => void;
  signOut: () => Promise<void>;
  enterPreview: () => void;
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<SessionStatus>("checking");
  const [identity, setIdentity] = useState<AccessIdentity | null>(null);
  const [detail, setDetail] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [preview, setPreview] = useState(previewActive);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    // Ao renovar, mantém a tela atual em vez de piscar o estado "verificando".
    setStatus((current) => (current === "authenticated" ? current : "checking"));
    setDetail("");

    void fetchAccessIdentity(controller.signal)
      .then((result) => {
        if (!mounted.current || controller.signal.aborted) return;
        if (result.status === "authenticated") {
          setIdentity(result.identity);
          setStatus("authenticated");
          setPreview(previewActive());
        } else {
          setIdentity(null);
          setStatus(result.status);
          if (result.status === "unavailable") setDetail(result.detail);
        }
      })
      .catch(() => {
        if (!mounted.current || controller.signal.aborted) return;
        setIdentity(null);
        setStatus("unavailable");
        setDetail("Não foi possível verificar a sessão agora.");
      });

    return () => controller.abort();
  }, [attempt]);

  const refresh = useCallback(() => setAttempt((n) => n + 1), []);

  const enterPreview = useCallback(() => {
    startPreview();
    setPreview(true);
    setAttempt((n) => n + 1);
  }, []);

  const signOut = useCallback(async () => {
    setIdentity(null);
    setStatus("unauthenticated");
    setPreview(false);
    await signOutOfAccess();
  }, []);

  const value = useMemo<SessionValue>(() => ({
    status, identity, detail, preview, refresh, signOut, enterPreview,
  }), [status, identity, detail, preview, refresh, signOut, enterPreview]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const context = useContext(SessionContext);
  if (!context) throw new Error("useSession precisa estar dentro de <SessionProvider>.");
  return context;
}
