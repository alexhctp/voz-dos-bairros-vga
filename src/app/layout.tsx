import type { Metadata, Viewport } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Voz dos Bairros VGA — Transparência Comunitária de Serviços",
    template: "%s | Voz dos Bairros VGA",
  },
  description:
    "Plataforma cidadã independente para registrar, acompanhar e dar visibilidade a problemas de serviços essenciais nos bairros de Varginha (MG), sem login e sem exposição de dados pessoais.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f4c81",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen flex flex-col">
        <a href="#main-content" className="skip-link visually-hidden">
          Pular para o conteúdo principal
        </a>

        <header className="bg-[var(--surface)] border-b border-[var(--border)]">
          <div className="bg-[var(--warning-bg)] border-b border-[var(--warning-border)] text-[var(--warning-text)] text-sm">
            <div className="max-w-5xl mx-auto px-4 py-2">
              <strong>Iniciativa cidadã independente:</strong> este portal não pertence nem
              representa a Prefeitura de Varginha, órgãos públicos ou concessionárias. Nenhum e-mail
              é enviado automaticamente pela plataforma.
            </div>
          </div>

          <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/"
              className="text-lg font-bold text-[var(--primary)] no-underline hover:underline"
            >
              Voz dos Bairros VGA
            </Link>

            <nav aria-label="Principal">
              <ul className="flex flex-wrap items-center gap-2 list-none m-0 p-0">
                <li>
                  <Link
                    href="/"
                    className="inline-flex items-center px-3 py-2 min-h-12 rounded-lg text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-muted)] no-underline"
                  >
                    Painel
                  </Link>
                </li>
                <li>
                  <Link
                    href="/nova-ocorrencia"
                    className="inline-flex items-center px-3 py-2 min-h-12 rounded-lg text-sm font-semibold bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] no-underline"
                  >
                    Registrar ocorrência
                  </Link>
                </li>
                <li>
                  <Link
                    href="/relatorios"
                    className="inline-flex items-center px-3 py-2 min-h-12 rounded-lg text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-muted)] no-underline"
                  >
                    Relatórios
                  </Link>
                </li>
              </ul>
            </nav>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="flex-1 max-w-5xl w-full mx-auto px-4 py-6">
          {children}
        </main>

        <footer className="bg-[var(--surface)] border-t border-[var(--border)] mt-12">
          <div className="max-w-5xl mx-auto px-4 py-6 text-sm text-[var(--text-muted)] space-y-2">
            <p className="m-0">
              <strong>Voz dos Bairros VGA</strong> — iniciativa cidadã independente para
              acompanhamento coletivo de serviços essenciais em Varginha (MG).
            </p>
            <p className="m-0">
              Privacidade desde o projeto (LGPD): não informe nome completo, CPF, telefone, e-mail
              pessoal ou número de residência. A disponibilidade opera em modo best-effort, sem SLA
              garantida.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
