"use client";

import { useState } from "react";
import { copyTextWithFallback } from "./email-panel";

interface ShareSummaryButtonProps {
  summaryText: string;
}

export function ShareSummaryButton({ summaryText }: ShareSummaryButtonProps) {
  const [status, setStatus] = useState("");
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(summaryText)}`;

  async function handleCopy() {
    const ok = await copyTextWithFallback(summaryText);
    setStatus(
      ok
        ? "Resumo público copiado (sem dados pessoais)!"
        : "Não foi possível copiar automaticamente."
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-3">
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center px-5 py-3 min-h-12 rounded-lg font-semibold bg-emerald-700 text-white hover:bg-emerald-800 no-underline"
        >
          Compartilhar resumo no WhatsApp
        </a>
        <button
          type="button"
          onClick={handleCopy}
          className="px-4 py-3 rounded-lg font-semibold border border-[var(--border-strong)] text-[var(--text)] hover:bg-[var(--surface-muted)]"
        >
          Copiar resumo público
        </button>
      </div>
      <p role="status" aria-live="polite" className="text-sm text-[var(--accent)] m-0 min-h-5">
        {status}
      </p>
    </div>
  );
}
