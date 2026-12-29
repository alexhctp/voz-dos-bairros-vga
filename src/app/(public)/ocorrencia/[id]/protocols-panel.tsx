"use client";

import { useCallback, useState } from "react";
import type { CatalogContactDTO, ProtocolDTO } from "@/infrastructure/db/store";
import { TurnstileField } from "@/components/anti-abuse/turnstile-field";

interface ProtocolsPanelProps {
  incidentId: string;
  initialProtocols: ProtocolDTO[];
  contacts: CatalogContactDTO[];
  turnstileSiteKey: string;
}

function formatDatePtBr(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(iso));
}

export function ProtocolsPanel({
  incidentId,
  initialProtocols,
  contacts,
  turnstileSiteKey,
}: ProtocolsPanelProps) {
  const [protocols, setProtocols] = useState<ProtocolDTO[]>(initialProtocols);
  const [serviceContactId, setServiceContactId] = useState<string>(contacts[0]?.id ?? "");
  const [protocolNumber, setProtocolNumber] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [resetSignal, setResetSignal] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; text: string } | null>(
    null
  );

  const handleToken = useCallback((token: string) => {
    setTurnstileToken(token);
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);

    if (!turnstileToken) {
      setFeedback({
        kind: "error",
        text: "Conclua a verificação anti-spam antes de vincular o protocolo.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/incidents/${incidentId}/protocols`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Turnstile-Token": turnstileToken,
        },
        body: JSON.stringify({
          serviceContactId,
          protocolNumber: protocolNumber.trim(),
        }),
      });
      const payload = await res.json();

      if (!res.ok) {
        setFeedback({
          kind: "error",
          text: payload.detail ?? "Não foi possível vincular o protocolo informado.",
        });
      } else {
        setProtocols((prev) => [...prev, payload as ProtocolDTO]);
        setProtocolNumber("");
        setFeedback({
          kind: "success",
          text: "Protocolo oficial vinculado e registrado na linha do tempo pública.",
        });
      }
    } catch {
      setFeedback({
        kind: "error",
        text: "Erro de conexão ao enviar protocolo. Tente novamente.",
      });
    } finally {
      setSubmitting(false);
      setResetSignal((n) => n + 1);
    }
  }

  return (
    <section
      aria-labelledby="protocols-section-heading"
      className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 space-y-4"
    >
      <h2 id="protocols-section-heading" className="text-lg font-semibold m-0">
        Protocolos oficiais vinculados ({protocols.length})
      </h2>

      {protocols.length === 0 ? (
        <p className="text-sm text-[var(--text-muted)] m-0">
          Nenhum protocolo vinculado até o momento.
        </p>
      ) : (
        <ul className="space-y-2 list-none p-0 m-0" role="list">
          {protocols.map((p) => {
            const contact = contacts.find((c) => c.id === p.serviceContactId);
            return (
              <li
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-[var(--surface-muted)] text-sm"
              >
                <div>
                  <span className="font-mono font-bold">{p.protocolNumber}</span>
                  {contact && (
                    <span className="ml-2 text-[var(--text-muted)]">({contact.providerName})</span>
                  )}
                </div>
                <span className="text-[var(--text-muted)]">
                  Vinculado em {formatDatePtBr(p.createdAt)}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {contacts.length > 0 && (
        <form
          onSubmit={handleSubmit}
          aria-labelledby="add-protocol-heading"
          className="pt-4 border-t border-[var(--border)] space-y-4"
        >
          <h3 id="add-protocol-heading" className="text-base font-semibold m-0">
            Vincular novo protocolo oficial
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="protocol-contact" className="block text-sm font-medium">
                Prestador / Órgão <span aria-hidden="true">*</span>
              </label>
              <select
                id="protocol-contact"
                name="serviceContactId"
                required
                value={serviceContactId}
                onChange={(e) => setServiceContactId(e.target.value)}
              >
                {contacts.map((ct) => (
                  <option key={ct.id} value={ct.id}>
                    {ct.providerName}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="protocol-number" className="block text-sm font-medium">
                Número do protocolo <span aria-hidden="true">*</span>
              </label>
              <input
                id="protocol-number"
                name="protocolNumber"
                type="text"
                required
                minLength={6}
                maxLength={30}
                autoCorrect="off"
                autoCapitalize="characters"
                spellCheck={false}
                value={protocolNumber}
                onChange={(e) => setProtocolNumber(e.target.value)}
                placeholder="Ex.: 202612290001"
              />
            </div>
          </div>

          <TurnstileField
            siteKey={turnstileSiteKey}
            onTokenChange={handleToken}
            resetSignal={resetSignal}
          />

          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-3 rounded-lg font-semibold bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] disabled:opacity-60"
          >
            {submitting ? "Vinculando…" : "Vincular protocolo"}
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
        </form>
      )}
    </section>
  );
}
