"use client";

import { useCallback, useState } from "react";
import { TurnstileField } from "@/components/anti-abuse/turnstile-field";

interface ClipboardLike {
  writeText(text: string): Promise<void>;
}

export async function copyTextWithFallback(
  text: string,
  clipboardOverride?: ClipboardLike
): Promise<boolean> {
  if (!text) return false;

  const clipboard =
    clipboardOverride ?? (typeof navigator !== "undefined" ? navigator.clipboard : undefined);

  if (clipboard && typeof clipboard.writeText === "function") {
    try {
      await clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy execCommand copy only if in browser DOM
    }
  }

  if (typeof document !== "undefined" && typeof document.execCommand === "function") {
    const previousFocus = document.activeElement as HTMLElement | null;
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.cssText = "position:fixed;inset-block-start:0;opacity:0";
    document.body.append(field);
    field.select();
    try {
      return document.execCommand("copy");
    } finally {
      field.remove();
      previousFocus?.focus?.({ preventScroll: true });
    }
  }

  return false;
}

interface EmailPanelProps {
  incidentId: string;
  initialPressureCount: number;
  to: string[];
  cc: string[];
  subject: string;
  body: string;
  mailtoUrl: string | null;
  exceedsSafeLimit: boolean;
  turnstileSiteKey: string;
}

export function EmailPanel({
  incidentId,
  initialPressureCount,
  to,
  cc,
  subject,
  body,
  mailtoUrl,
  exceedsSafeLimit,
  turnstileSiteKey,
}: EmailPanelProps) {
  const [pressureCount, setPressureCount] = useState(initialPressureCount);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [resetSignal, setResetSignal] = useState(0);
  const [recording, setRecording] = useState(false);
  const [actionStatus, setActionStatus] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<string>("");

  const allRecipients = [...to, ...cc].join(", ");
  const fullMessageText = `Assunto: ${subject}\n\n${body}`;

  const handleToken = useCallback((token: string) => {
    setTurnstileToken(token);
  }, []);

  async function recordEmailAction(
    action: "open_mailto" | "copy_recipients" | "copy_body"
  ): Promise<{ mailtoUrl: string | null } | null> {
    if (!turnstileToken) {
      return null;
    }

    setRecording(true);
    try {
      const res = await fetch(`/api/incidents/${incidentId}/email-pressure`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Turnstile-Token": turnstileToken,
        },
        body: JSON.stringify({ action }),
      });
      const payload = await res.json();
      if (res.ok) {
        setPressureCount(payload.pressureCount);
        setActionStatus(
          "Ação de cobrança registrada no contador comunitário. O envio do e-mail permanece sob seu controle no seu aplicativo."
        );
        return { mailtoUrl: payload.mailtoUrl ?? null };
      }
      setActionStatus(
        payload.detail ??
          "Não foi possível registrar a contagem desta ação agora, mas você ainda pode copiar o texto abaixo."
      );
      return null;
    } catch {
      setActionStatus(
        "Falha de conexão ao contabilizar ação. Você ainda pode copiar os destinatários e o texto abaixo."
      );
      return null;
    } finally {
      setRecording(false);
      setResetSignal((n) => n + 1);
    }
  }

  async function handleOpenMailto() {
    let targetUrl = mailtoUrl;
    if (turnstileToken) {
      const res = await recordEmailAction("open_mailto");
      if (res?.mailtoUrl) {
        targetUrl = res.mailtoUrl;
      }
    } else {
      setActionStatus(
        "Para contabilizar sua ação no indicador comunitário, conclua a verificação anti-spam antes. Você pode revisar ou cancelar no seu aplicativo de e-mail."
      );
    }

    if (targetUrl && typeof window !== "undefined") {
      window.location.href = targetUrl;
    } else {
      setActionStatus(
        "Não foi possível abrir um aplicativo de e-mail automaticamente (sem e-mail verificado ou texto acima do limite seguro). Use os botões de cópia manual abaixo; nenhum e-mail foi enviado."
      );
    }
  }

  async function handleCopyRecipients() {
    const ok = await copyTextWithFallback(allRecipients);
    setCopyStatus(
      ok
        ? "Destinatários copiados! Cole no seu aplicativo de e-mail para revisar e enviar."
        : "Não foi possível copiar automaticamente. Selecione o texto manualmente."
    );
    if (turnstileToken) {
      await recordEmailAction("copy_recipients");
    }
  }

  async function handleCopyBody() {
    const ok = await copyTextWithFallback(fullMessageText);
    setCopyStatus(
      ok
        ? "Assunto e texto copiados! Revise e envie pelo seu próprio aplicativo de e-mail."
        : "Não foi possível copiar automaticamente. Selecione o texto manualmente."
    );
    if (turnstileToken) {
      await recordEmailAction("copy_body");
    }
  }

  return (
    <section
      aria-labelledby="email-pressure-heading"
      className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 space-y-4"
    >
      <div className="space-y-1">
        <h2 id="email-pressure-heading" className="text-lg font-semibold m-0">
          Cobrar o responsável pelo seu próprio e-mail
        </h2>
        <p className="text-sm text-[var(--text-muted)] m-0">
          <strong>{pressureCount}</strong> ação(ões) de cobrança iniciadas por moradores. A
          plataforma <strong>não envia e-mails automaticamente</strong> e não afirma entrega ou
          leitura: você revisa, edita e decide enviar no seu aplicativo.
        </p>
      </div>

      <TurnstileField
        siteKey={turnstileSiteKey}
        onTokenChange={handleToken}
        resetSignal={resetSignal}
      />

      <div className="flex flex-wrap gap-3">
        {mailtoUrl && (
          <button
            type="button"
            onClick={handleOpenMailto}
            disabled={recording}
            className="px-5 py-3 rounded-lg font-semibold bg-[var(--accent)] text-white hover:opacity-95 disabled:opacity-60"
          >
            {recording ? "Registrando ação…" : "Abrir no meu aplicativo de e-mail"}
          </button>
        )}

        {allRecipients && (
          <button
            type="button"
            onClick={handleCopyRecipients}
            className="px-4 py-3 rounded-lg font-semibold border border-[var(--border-strong)] text-[var(--text)] hover:bg-[var(--surface-muted)]"
          >
            Copiar destinatários
          </button>
        )}

        <button
          type="button"
          onClick={handleCopyBody}
          className="px-4 py-3 rounded-lg font-semibold border border-[var(--primary)] text-[var(--primary)] hover:bg-blue-50"
        >
          Copiar assunto e texto da cobrança
        </button>
      </div>

      {/* Live regions outside buttons for reliable screen reader announcement */}
      <p role="status" aria-live="polite" className="text-sm font-medium text-[var(--accent)] m-0 min-h-5">
        {copyStatus}
      </p>

      {actionStatus && (
        <p
          role="status"
          aria-live="polite"
          className="m-0 text-sm bg-[var(--surface-muted)] border border-[var(--border)] rounded-lg p-3"
        >
          {actionStatus}
        </p>
      )}

      {/* Immediate fallback panel (always visible for devices without native email clients) */}
      <div className="bg-[var(--surface-muted)] border border-[var(--border)] rounded-lg p-4 space-y-3 text-sm">
        <p className="font-semibold m-0">
          Cópia manual (fallback imediato caso seu dispositivo não tenha cliente de e-mail
          configurado)
        </p>

        {to.length === 0 ? (
          <p className="m-0 text-[var(--warning-text)] bg-[var(--warning-bg)] border border-[var(--warning-border)] rounded p-2.5">
            Esta categoria ainda não possui endereço de e-mail institucional verificado no catálogo.
            Consulte os canais oficiais do prestador e utilize o texto preparado abaixo para
            protocolo ou atendimento web.
          </p>
        ) : (
          <div className="space-y-1">
            <p className="m-0">
              <strong>Para (to):</strong>{" "}
              <code className="font-mono break-all">{to.join(", ")}</code>
            </p>
            {cc.length > 0 && (
              <p className="m-0">
                <strong>Cópia (cc):</strong>{" "}
                <code className="font-mono break-all">{cc.join(", ")}</code>
              </p>
            )}
          </div>
        )}

        {exceedsSafeLimit && (
          <p className="m-0 text-xs text-[var(--warning-text)]">
            A mensagem excedeu o limite seguro de abertura direta por link <code>mailto:</code>.
            Copie o conteúdo completo abaixo sem truncamento.
          </p>
        )}

        <div className="space-y-1">
          <p className="m-0">
            <strong>Assunto:</strong> {subject}
          </p>
          <pre className="p-3 rounded bg-[var(--surface)] border border-[var(--border)] whitespace-pre-wrap overflow-x-auto m-0 font-sans text-sm">
            {body}
          </pre>
        </div>
      </div>
    </section>
  );
}
