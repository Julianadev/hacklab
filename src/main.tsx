import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { AccessGate, LoginScreen } from "./Login";
import { SessionProvider } from "./Session";
import "./theme.css";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000 },
  },
});

const rootEl = document.getElementById("root");
if (!rootEl) throw new Error("Elemento raiz do HackLab não encontrado.");

// A rota /app é a área protegida pelo Cloudflare Access. A raiz é a tela
// pública de entrada; /app também é servida pelo index.html via _redirects.
const path = window.location.pathname.replace(/\/+$/, "") || "/";
const isAppRoute = path === "/app" || path.startsWith("/app/");

createRoot(rootEl).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        {isAppRoute ? (
          <AccessGate>
            <App />
          </AccessGate>
        ) : (
          <LoginScreen mode="public" />
        )}
      </SessionProvider>
    </QueryClientProvider>
  </StrictMode>,
);
