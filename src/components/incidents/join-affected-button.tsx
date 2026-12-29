"use client";

import { useCallback, useState } from "react";
import { TurnstileField } from "@/components/anti-abuse/turnstile-field";

interface JoinAffectedButtonProps {
  incidentId: string;
  initialCount: number;
  turnstileSiteKey: string;
}

export function JoinAffectedButton({
  incidentId,
  initialCount,
  turnstileSiteKey,
}: JoinAffectedButtonProps) {
  const [count, setCount] = useState(initialCount);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [resetSignal, setResetSignal] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(
    null
  );

  const handleToken = useCallback((token: string) => {
    setTurnstileToken(token);
  }, []);

  async function handleJoin() {
    if (!turnstileToken) {
      setFeedback({
        kind: "error",
        text: "Conclua a verificação anti-spam antes de confirmar sua participação.",
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const response = await fetch(`/api/incidents/${incidentId}/affected`, {
        method: "POST",
        headers: {
          "X-Turnstile-Token": turnstileToken,
        },
      });
      const payload = await response.json();

      if (!response.ok) {
        setFeedback({
          kind: "error",
          text: payload.detail ?? "Não foi possível registrar sua participação.",
        });
      } else {
        setCount(payload.affectedCount);
        setFeedback({
          kind: "success",
          text: payload.counted
            ? "Participação registrada sem dados pessoais! Obrigado por fortalecer o relato coletivo."
            : "Sua participação já havia sido contabilizada anteriormente.",
        });
      }
    } catch {
      setFeedback({
        kind: "error",
        text: "Erro de conexão ao registrar participação. Tente novamente.",
      });
    } finally {
      setSubmitting(false);
      setResetSignal((n) => n + 1);
    }
  }

  return (
    <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 space-y-4">
      <div>
        <h2 className="text-lg font-semibold m-0">Você também é afetado por este problema?</h2>
        <p className="text-sm text-[var(--text-muted)] mt-1 mb-0">
          Atualmente <strong>{count}</strong> morador(es) confirmaram impacto nesta via. Nenhum
          dado pessoal é exibido.
        </p>
      </div>

      <TurnstileField
        siteKey={turnstileSiteKey}
        onTokenChange={handleToken}
        resetSignal={resetSignal}
      />

      <button
        type="button"
        onClick={handleJoin}
        disabled={submitting}
        className="px-5 py-3 rounded-lg font-semibold bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] disabled:opacity-60"
      >
        {submitting ? "Registrando…" : "Também estou afetado"}
      </button>

      {feedback && (
        <p
          role={feedback.kind === "error" ? "alert" : "status"}
          aria-live={feedback.kind === "error" ? "assertive" : "polite"}
          className={`m-0 text-sm rounded-lg p-3 border ${
            feedback.kind === "error"
              ? "bg-[var(--danger-bg)] border-[var(--danger-border)] text-[var(--danger-text)]"
              : "bg-[var(--success-bg)] border-[var(--success-border)] text-[var(--success-text)]"
          }`}
        >
          {feedback.text}
        </p>
      )}
    </div>
  );
}
