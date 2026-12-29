"use client";

import { useCallback, useState } from "react";
import { calculateRequiredConfirmations } from "@/domain/incidents/resolution-eligibility";
import type { IncidentStatus } from "@/infrastructure/db/schema/incidents";
import { TurnstileField } from "@/components/anti-abuse/turnstile-field";

interface ResolutionPanelProps {
  incidentId: string;
  initialConfirmations: number;
  initialAffectedCount: number;
  initialStatus: IncidentStatus;
  turnstileSiteKey: string;
}

export function ResolutionPanel({
  incidentId,
  initialConfirmations,
  initialAffectedCount,
  initialStatus,
  turnstileSiteKey,
}: ResolutionPanelProps) {
  const [confirmations, setConfirmations] = useState(initialConfirmations);
  const [affectedCount, setAffectedCount] = useState(initialAffectedCount);
  const [status, setStatus] = useState<IncidentStatus>(initialStatus);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [resetSignal, setResetSignal] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(
    null
  );

  const required = calculateRequiredConfirmations(affectedCount);
  const percent = Math.min(
    100,
    Math.round((confirmations / Math.max(1, affectedCount)) * 100)
  );

  const handleToken = useCallback((token: string) => {
    setTurnstileToken(token);
  }, []);

  async function handleConfirm() {
    if (!turnstileToken) {
      setFeedback({
        kind: "error",
        text: "Conclua a verificação anti-spam antes de confirmar a resolução.",
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/incidents/${incidentId}/resolve-vote`, {
        method: "POST",
        headers: {
          "X-Turnstile-Token": turnstileToken,
        },
      });
      const payload = await res.json();

      if (!res.ok) {
        setFeedback({
          kind: "error",
          text: payload.detail ?? "Não foi possível registrar sua confirmação.",
        });
      } else {
        setConfirmations(payload.resolutionConfirmations);
        setAffectedCount(payload.affectedCount);
        setStatus(payload.status);
        setFeedback({
          kind: "success",
          text:
            payload.status === "RESOLVED"
              ? "Quórum de 70% atingido! A ocorrência foi marcada como resolvida."
              : payload.counted
                ? "Confirmação de resolução registrada sem dados pessoais."
                : "Sua confirmação já havia sido registrada anteriormente.",
        });
      }
    } catch {
      setFeedback({
        kind: "error",
        text: "Falha de conexão ao enviar confirmação. Tente novamente.",
      });
    } finally {
      setSubmitting(false);
      setResetSignal((n) => n + 1);
    }
  }

  return (
    <section
      aria-labelledby="resolution-section-heading"
      className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 space-y-4"
    >
      <div className="space-y-2">
        <h2 id="resolution-section-heading" className="text-lg font-semibold m-0">
          Encerramento colaborativo (quórum de 70%)
        </h2>
        <p className="text-sm text-[var(--text-muted)] m-0">
          {confirmations} de {required} confirmação(ões) necessária(s) ({percent}% de{" "}
          {affectedCount} participante(s) afetado(s)). A ocorrência só muda para{" "}
          <strong>Resolvida</strong> quando pelo menos 70% confirmam a solução.
        </p>

        <div className="space-y-1">
          <progress
            value={Math.min(confirmations, required)}
            max={required}
            aria-label="Progresso de confirmações para resolução"
            className="w-full h-3"
          />
        </div>
      </div>

      {status === "RESOLVED" ? (
        <p
          role="status"
          className="m-0 text-sm font-semibold text-[var(--success-text)] bg-[var(--success-bg)] border border-[var(--success-border)] rounded-lg p-3"
        >
          Problema marcado como resolvido pela comunidade.
        </p>
      ) : (
        <div className="space-y-4">
          <TurnstileField
            siteKey={turnstileSiteKey}
            onTokenChange={handleToken}
            resetSignal={resetSignal}
          />

          <button
            type="button"
            onClick={handleConfirm}
            disabled={submitting}
            className="px-5 py-3 rounded-lg font-semibold border border-emerald-700 text-emerald-800 hover:bg-emerald-50 disabled:opacity-60"
          >
            {submitting ? "Registrando confirmação…" : "Confirmar que o problema foi resolvido"}
          </button>
        </div>
      )}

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
    </section>
  );
}
