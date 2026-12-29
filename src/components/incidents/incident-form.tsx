"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import type { CatalogDTO } from "@/infrastructure/db/store";
import type { IncidentSummaryDTO } from "@/application/dashboard/get-dashboard";
import { TurnstileField } from "@/components/anti-abuse/turnstile-field";

interface IncidentFormProps {
  catalog: CatalogDTO;
  turnstileSiteKey: string;
}

export function IncidentForm({ catalog, turnstileSiteKey }: IncidentFormProps) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const step2HeadingRef = useRef<HTMLHeadingElement | null>(null);

  const [neighborhoodId, setNeighborhoodId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [streetName, setStreetName] = useState("");
  const [description, setDescription] = useState("");

  // Optional initial protocol linked right after creation
  const [serviceContactId, setServiceContactId] = useState("");
  const [protocolNumber, setProtocolNumber] = useState("");

  const [matches, setMatches] = useState<IncidentSummaryDTO[]>([]);
  const [checkingMatches, setCheckingMatches] = useState(false);

  const [turnstileToken, setTurnstileToken] = useState("");
  const [resetSignal, setResetSignal] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [duplicateIncidentId, setDuplicateIncidentId] = useState<string | null>(null);

  const selectedCategory = catalog.categories.find((c) => c.id === categoryId) ?? null;

  const handleToken = useCallback((token: string) => {
    setTurnstileToken(token);
  }, []);

  async function handleStep1Submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorDetail(null);
    setFieldErrors({});
    setDuplicateIncidentId(null);

    if (!neighborhoodId || !categoryId || streetName.trim().length < 2) {
      setErrorDetail("Selecione bairro, categoria e informe o nome da rua sem número residencial.");
      return;
    }

    setCheckingMatches(true);
    try {
      const qs = new URLSearchParams({
        neighborhoodId,
        categoryId,
        streetName: streetName.trim(),
      });
      const res = await fetch(`/api/incidents/matches?${qs.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as { matches: IncidentSummaryDTO[] };
        setMatches(data.matches ?? []);
      } else {
        setMatches([]);
      }
      setStep(2);
      requestAnimationFrame(() => {
        step2HeadingRef.current?.focus();
      });
    } catch {
      setMatches([]);
      setStep(2);
    } finally {
      setCheckingMatches(false);
    }
  }

  async function handleCreateSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorDetail(null);
    setFieldErrors({});
    setDuplicateIncidentId(null);

    if (!turnstileToken) {
      setErrorDetail("Conclua a verificação anti-spam antes de registrar a ocorrência.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/incidents", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Turnstile-Token": turnstileToken,
        },
        body: JSON.stringify({
          neighborhoodId,
          categoryId,
          streetName: streetName.trim(),
          description: description.trim(),
        }),
      });

      const payload = await res.json();

      if (!res.ok) {
        setErrorDetail(payload.detail ?? "Não foi possível registrar a ocorrência.");
        if (payload.errors && typeof payload.errors === "object") {
          setFieldErrors(payload.errors);
        }
        if (res.status === 409 && typeof payload.existingIncidentId === "string") {
          setDuplicateIncidentId(payload.existingIncidentId);
        }
        setResetSignal((n) => n + 1);
        return;
      }

      const createdId = payload.incident.id as string;

      // Optional protocol registration right after creation if provided by user
      if (protocolNumber.trim().length > 0 && serviceContactId) {
        // Redirect with query hint or let user add protocol cleanly on incident page
        router.push(
          `/ocorrencia/${createdId}?protocoloSugerido=${encodeURIComponent(protocolNumber.trim())}&contato=${encodeURIComponent(serviceContactId)}`
        );
        return;
      }

      router.push(`/ocorrencia/${createdId}`);
    } catch {
      setErrorDetail("Falha de conexão ao enviar o registro. Tente novamente.");
      setResetSignal((n) => n + 1);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <nav aria-label="Progresso do registro">
        <ol className="flex flex-wrap gap-3 list-none p-0 m-0 text-sm">
          <li
            aria-current={step === 1 ? "step" : undefined}
            className={`px-3 py-1.5 rounded-full font-medium ${
              step === 1
                ? "bg-[var(--primary)] text-white"
                : "bg-[var(--surface-muted)] text-[var(--text-muted)]"
            }`}
          >
            1. Local e serviço
          </li>
          <li
            aria-current={step === 2 ? "step" : undefined}
            className={`px-3 py-1.5 rounded-full font-medium ${
              step === 2
                ? "bg-[var(--primary)] text-white"
                : "bg-[var(--surface-muted)] text-[var(--text-muted)]"
            }`}
          >
            2. Verificar semelhantes e relatar
          </li>
        </ol>
      </nav>

      {step === 1 && (
        <form
          onSubmit={handleStep1Submit}
          aria-labelledby="step1-heading"
          className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 space-y-5"
        >
          <h2 id="step1-heading" className="text-xl font-semibold m-0">
            Etapa 1: Onde e qual serviço está com problema?
          </h2>

          <div className="space-y-1.5">
            <label htmlFor="incident-neighborhood" className="block text-sm font-medium">
              Bairro <span aria-hidden="true">*</span>
            </label>
            <select
              id="incident-neighborhood"
              name="neighborhoodId"
              required
              value={neighborhoodId}
              onChange={(e) => setNeighborhoodId(e.target.value)}
            >
              <option value="">Selecione o bairro</option>
              {catalog.neighborhoods.map((nb) => (
                <option key={nb.id} value={nb.id}>
                  {nb.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="incident-category" className="block text-sm font-medium">
              Categoria de serviço <span aria-hidden="true">*</span>
            </label>
            <select
              id="incident-category"
              name="categoryId"
              required
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setServiceContactId("");
              }}
            >
              <option value="">Selecione o serviço</option>
              {catalog.categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name} {cat.requiresProtocol ? "(possui protocolo oficial)" : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="incident-street" className="block text-sm font-medium">
              Nome da rua (sem número de residência) <span aria-hidden="true">*</span>
            </label>
            <p id="street-hint" className="text-xs text-[var(--text-muted)] m-0">
              Informe apenas a via pública (ex.: &quot;Rua Paraná&quot; ou &quot;Av. Rio
              Branco&quot;). Por privacidade (LGPD), não informe número de casa ou apartamento.
            </p>
            <input
              id="incident-street"
              name="streetName"
              type="text"
              required
              minLength={2}
              maxLength={120}
              aria-describedby="street-hint"
              enterKeyHint="next"
              value={streetName}
              onChange={(e) => setStreetName(e.target.value)}
              placeholder="Ex.: Rua Paraná"
            />
          </div>

          {errorDetail && (
            <p
              role="alert"
              className="m-0 text-sm text-[var(--danger-text)] bg-[var(--danger-bg)] border border-[var(--danger-border)] rounded-lg p-3"
            >
              {errorDetail}
            </p>
          )}

          <button
            type="submit"
            disabled={checkingMatches}
            className="px-6 py-3 rounded-lg font-semibold bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] disabled:opacity-60"
          >
            {checkingMatches ? "Verificando ocorrências semelhantes…" : "Continuar"}
          </button>
        </form>
      )}

      {step === 2 && (
        <div className="space-y-5">
          {matches.length > 0 && (
            <section
              aria-labelledby="matches-heading"
              className="bg-[var(--warning-bg)] border border-[var(--warning-border)] rounded-xl p-5 space-y-3"
            >
              <h2 id="matches-heading" className="text-lg font-bold m-0 text-[var(--warning-text)]">
                Encontramos {matches.length} ocorrência(s) semelhante(s) nas últimas 12 horas!
              </h2>
              <p className="text-sm m-0 text-[var(--warning-text)]">
                Antes de criar um registro duplicado, você pode abrir a ocorrência existente e
                clicar em &quot;Também estou afetado&quot; ou adicionar seu protocolo oficial.
              </p>
              <ul className="space-y-2 list-none p-0 m-0" role="list">
                {matches.map((match) => (
                  <li
                    key={match.id}
                    className="bg-[var(--surface)] border border-[var(--border)] rounded-lg p-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="text-sm">
                      <p className="font-semibold m-0">
                        {match.streetName} — {match.neighborhood.name}
                      </p>
                      <p className="text-[var(--text-muted)] m-0">
                        {match.category.name} · {match.affectedCount} afetado(s) ·{" "}
                        {match.protocolCount} protocolo(s)
                      </p>
                    </div>
                    <Link
                      href={`/ocorrencia/${match.id}`}
                      className="inline-flex items-center justify-center px-4 py-2 min-h-12 rounded-lg font-semibold bg-[var(--primary)] text-white no-underline"
                    >
                      Aderir a esta ocorrência
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <form
            onSubmit={handleCreateSubmit}
            aria-labelledby="step2-heading"
            className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2
                id="step2-heading"
                ref={step2HeadingRef}
                tabIndex={-1}
                className="text-xl font-semibold m-0"
              >
                Etapa 2: Descrever o problema de forma impessoal
              </h2>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-3 py-2 rounded-lg text-sm font-medium border border-[var(--border-strong)] text-[var(--text)] hover:bg-[var(--surface-muted)]"
              >
                ← Alterar local
              </button>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="incident-description" className="block text-sm font-medium">
                Descrição pública do problema <span aria-hidden="true">*</span>
              </label>
              <p id="description-hint" className="text-xs text-[var(--text-muted)] m-0">
                Descreva o impacto na rua (10 a 1000 caracteres). Não inclua seu nome, CPF,
                telefone, e-mail ou número da residência.
              </p>
              <textarea
                id="incident-description"
                name="description"
                required
                minLength={10}
                maxLength={1000}
                aria-describedby="description-hint"
                aria-invalid={fieldErrors.description ? "true" : undefined}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (fieldErrors.description) {
                    setFieldErrors((prev) => ({ ...prev, description: [] }));
                  }
                }}
                placeholder="Ex.: Falta de abastecimento de água em toda a extensão da via desde o início da manhã."
              />
              {fieldErrors.description?.[0] && (
                <p role="alert" className="text-sm text-[var(--danger-text)] m-0">
                  {fieldErrors.description[0]}
                </p>
              )}
            </div>

            {selectedCategory && selectedCategory.contacts.length > 0 && (
              <fieldset className="border border-[var(--border)] rounded-lg p-4 space-y-3">
                <legend className="text-sm font-semibold px-1">
                  Protocolo oficial (opcional)
                </legend>
                <p className="text-xs text-[var(--text-muted)] m-0">
                  Se você já possui protocolo oficial para esta categoria, poderá vinculá-lo logo
                  após abrir a ocorrência.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="opt-contact" className="block text-sm font-medium">
                      Prestador / Órgão
                    </label>
                    <select
                      id="opt-contact"
                      value={serviceContactId}
                      onChange={(e) => setServiceContactId(e.target.value)}
                    >
                      <option value="">Selecionar prestador</option>
                      {selectedCategory.contacts.map((ct) => (
                        <option key={ct.id} value={ct.id}>
                          {ct.providerName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="opt-protocol" className="block text-sm font-medium">
                      Número do protocolo
                    </label>
                    <input
                      id="opt-protocol"
                      type="text"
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
              </fieldset>
            )}

            <TurnstileField
              siteKey={turnstileSiteKey}
              onTokenChange={handleToken}
              resetSignal={resetSignal}
            />

            {errorDetail && (
              <div
                role="alert"
                className="text-sm text-[var(--danger-text)] bg-[var(--danger-bg)] border border-[var(--danger-border)] rounded-lg p-3 space-y-2"
              >
                <p className="m-0 font-medium">{errorDetail}</p>
                {duplicateIncidentId && (
                  <p className="m-0">
                    <Link
                      href={`/ocorrencia/${duplicateIncidentId}`}
                      className="font-semibold underline text-[var(--danger-text)]"
                    >
                      Abrir a ocorrência existente para aderir →
                    </Link>
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 rounded-lg font-semibold bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] disabled:opacity-60"
              >
                {submitting ? "Publicando ocorrência…" : "Registrar ocorrência pública"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
