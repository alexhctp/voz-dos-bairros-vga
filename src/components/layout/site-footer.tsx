import React from "react";
import Link from "next/link";
import { FOOTER_CREDIT_TEXT, getPublicGithubRepoUrl } from "@/lib/env";

interface SiteFooterProps {
  githubRepoUrl?: string;
}

export function SiteFooter({ githubRepoUrl }: SiteFooterProps = {}) {
  const repoUrl = githubRepoUrl ?? getPublicGithubRepoUrl();

  return (
    <footer className="bg-[var(--surface)] border-t border-[var(--border)] mt-12">
      <div className="max-w-5xl mx-auto px-4 py-6 text-sm text-[var(--text-muted)] space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="m-0 font-semibold text-[var(--text)]">{FOOTER_CREDIT_TEXT}</p>

          <nav
            aria-label="Links institucionais do rodapé"
            className="flex flex-wrap items-center gap-2"
          >
            <Link
              href="/contato"
              className="inline-flex items-center px-3 py-2 min-h-11 rounded-lg font-medium text-[var(--primary)] hover:bg-[var(--surface-muted)] no-underline hover:underline"
            >
              Contato e sugestões
            </Link>

            <a
              href={repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-3 py-2 min-h-11 rounded-lg font-medium text-[var(--text)] border border-[var(--border)] hover:bg-[var(--surface-muted)] no-underline hover:underline"
            >
              <svg
                aria-hidden="true"
                focusable="false"
                viewBox="0 0 16 16"
                width="16"
                height="16"
                fill="currentColor"
                className="shrink-0"
              >
                <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
              </svg>
              <span>
                GitHub do projeto
                <span className="visually-hidden"> (abre em nova aba)</span>
              </span>
            </a>
          </nav>
        </div>

        <div className="space-y-2 border-t border-[var(--border)] pt-3">
          <p className="m-0">
            <strong>Iniciativa cidadã independente:</strong> este portal não pertence nem
            representa a Prefeitura de Varginha, órgãos públicos ou concessionárias. Código-fonte
            aberto sob licença GPL-3.0.
          </p>
          <p className="m-0">
            Privacidade desde o projeto (LGPD): não informe nome completo, CPF, telefone, e-mail
            pessoal ou número de residência em registros públicos. A disponibilidade opera em modo
            best-effort, sem SLA garantida.
          </p>
        </div>
      </div>
    </footer>
  );
}
