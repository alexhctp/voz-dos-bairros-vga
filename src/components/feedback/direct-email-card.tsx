"use client";

import { useEffect, useRef, useState } from "react";
import type { FeedbackMailtoResult } from "@/domain/email/build-feedback-mailto";

interface DirectEmailCardProps {
  mailtoInfo: FeedbackMailtoResult;
  githubRepoUrl: string;
}

export function DirectEmailCard({ mailtoInfo, githubRepoUrl }: DirectEmailCardProps) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const [statusMessage, setStatusMessage] = useState("");
  const lastAnnouncedRef = useRef("");
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) {
        clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  async function handleCopyEmail() {
    if (!mailtoInfo.email) return;

    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current);
    }

    let ok = false;
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(mailtoInfo.email);
        ok = true;
      }
    } catch {
      ok = false;
    }

    let message = ok
      ? "E-mail copiado para a área de transferência."
      : "Não foi possível copiar automaticamente. Selecione e copie o endereço exibido acima.";

    // Ensure screen readers (VoiceOver) re-announce repeated identical clicks
    if (message === lastAnnouncedRef.current) {
      message += "\u00A0";
    }
    lastAnnouncedRef.current = message;

    setCopyState(ok ? "copied" : "failed");
    setStatusMessage(message);

    resetTimerRef.current = setTimeout(() => {
      setCopyState("idle");
      setStatusMessage("");
    }, 3500);
  }

  return (
    <section
      aria-labelledby="direct-email-heading"
      className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 space-y-4"
    >
      <div className="space-y-1">
        <h2 id="direct-email-heading" className="text-xl font-bold m-0">
          2. Envio por e-mail direto
        </h2>
        <p className="text-sm text-[var(--text-muted)] m-0">
          Se preferir, envie sua mensagem diretamente pelo seu aplicativo de e-mail.
        </p>
      </div>

      {mailtoInfo.available && mailtoInfo.email ? (
        <div className="space-y-3">
          <div className="bg-[var(--surface-muted)] border border-[var(--border)] rounded-lg p-3">
            <p className="text-xs font-medium text-[var(--text-muted)] m-0">
              E-mail oficial de sugestões do projeto
            </p>
            <p className="text-base font-mono font-semibold text-[var(--text)] break-all select-all m-0 mt-1">
              {mailtoInfo.email}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap gap-3">
            {mailtoInfo.mailtoUrl ? (
              <a
                href={mailtoInfo.mailtoUrl}
                className="btn inline-flex items-center justify-center px-4 py-3 rounded-lg font-semibold bg-[var(--accent)] text-white hover:opacity-95 no-underline text-center"
              >
                Abrir aplicativo de e-mail
              </a>
            ) : null}

            <button
              type="button"
              onClick={handleCopyEmail}
              data-copied={copyState === "copied" ? "" : undefined}
              data-failed={copyState === "failed" ? "" : undefined}
              className="inline-flex items-center justify-center px-4 py-3 rounded-lg font-semibold bg-[var(--surface)] text-[var(--text)] border border-[var(--border-strong)] hover:bg-[var(--surface-muted)]"
            >
              {copyState === "copied" ? "E-mail copiado!" : "Copiar e-mail"}
            </button>
          </div>

          <p
            role="status"
            aria-live="polite"
            className="text-sm font-medium min-h-5 m-0 text-[var(--success-text)]"
          >
            {copyState === "failed" ? (
              <span className="text-[var(--danger-text)]">{statusMessage}</span>
            ) : (
              statusMessage
            )}
          </p>

          <p className="text-xs text-[var(--text-muted)] m-0">
            A plataforma nunca envia e-mails automaticamente nem confirma entrega ou leitura. Você
            pode revisar, editar ou cancelar a mensagem livremente no seu aplicativo de e-mail.
          </p>
        </div>
      ) : (
        <div className="bg-[var(--surface-muted)] border border-[var(--border)] rounded-lg p-4 space-y-2 text-sm text-[var(--text-muted)]">
          <p className="m-0">
            O endereço de e-mail direto ainda não foi configurado neste ambiente. Utilize o{" "}
            <strong>formulário direto acima</strong> ou abra uma contribuição pública no{" "}
            <a
              href={githubRepoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--primary)] font-medium underline"
            >
              repositório oficial no GitHub
              <span className="visually-hidden"> (abre em nova aba)</span>
            </a>
            .
          </p>
        </div>
      )}
    </section>
  );
}
