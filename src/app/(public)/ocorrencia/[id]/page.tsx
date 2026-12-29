import Link from "next/link";
import { notFound } from "next/navigation";
import { getPersistenceStore } from "@/infrastructure/db/store";
import { formatIncidentShareSummary } from "@/application/reports/build-summary";
import { formatChargeMessage } from "@/domain/email/format-charge-message";
import { buildMailtoUri } from "@/domain/email/build-mailto";
import { getPublicAppUrl, getPublicTurnstileSiteKey } from "@/lib/env";
import { uuidParamSchema } from "@/lib/validation/queries";
import { JoinAffectedButton } from "@/components/incidents/join-affected-button";
import { ProtocolsPanel } from "./protocols-panel";
import { EmailPanel } from "./email-panel";
import { ResolutionPanel } from "./resolution-panel";
import { ShareSummaryButton } from "./share-summary-button";

export const dynamic = "force-dynamic";

const STATUS_LABELS: Record<string, string> = {
  OPEN: "Aberta",
  IN_COLLECTION: "Em cobrança comunitária",
  RESOLVED: "Resolvida",
};

const EVENT_LABELS: Record<string, string> = {
  INCIDENT_CREATED: "Ocorrência registrada",
  AFFECTED_JOINED: "Morador confirmou estar afetado",
  PROTOCOL_ADDED: "Protocolo oficial vinculado",
  EMAIL_ACTION_STARTED: "Ação de cobrança por e-mail iniciada por morador",
  RESOLUTION_CONFIRMED: "Confirmação colaborativa de resolução registrada",
  INCIDENT_RESOLVED: "Ocorrência encerrada por quórum comunitário (70%)",
};

function formatDatePtBr(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(iso));
}

export default async function IncidentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!uuidParamSchema.safeParse(id).success) {
    notFound();
  }

  const incident = await getPersistenceStore().getIncidentById(id);
  if (!incident) {
    notFound();
  }

  const appUrl = getPublicAppUrl();
  const turnstileSiteKey = getPublicTurnstileSiteKey();
  const shareSummary = formatIncidentShareSummary(incident, appUrl);

  const verifiedEmails = incident.category.contacts
    .map((c) => c.email)
    .filter((email): email is string => typeof email === "string" && email.trim().length > 0);
  const to = verifiedEmails.length > 0 ? [verifiedEmails[0]!] : [];
  const cc = verifiedEmails.length > 1 ? verifiedEmails.slice(1) : [];

  const formattedCharge = formatChargeMessage({
    incidentId: incident.id,
    categoryName: incident.category.name,
    neighborhoodName: incident.neighborhood.name,
    streetName: incident.streetName,
    description: incident.description,
    createdAt: incident.createdAt,
    affectedCount: incident.affectedCount,
    protocolNumbers: incident.protocols.map((p) => p.protocolNumber),
    appUrl,
  });

  const builtMailto = buildMailtoUri({
    to,
    cc,
    subject: formattedCharge.subject,
    body: formattedCharge.body,
  });

  return (
    <div className="space-y-6">
      <nav aria-label="Navegação estrutural" className="text-sm">
        <Link href="/" className="text-[var(--primary)] hover:underline">
          ← Voltar ao painel comunitário
        </Link>
      </nav>

      <article className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-block text-xs font-semibold px-3 py-1 rounded-full bg-blue-100 text-blue-900 border border-blue-300">
            {STATUS_LABELS[incident.status] ?? incident.status}
          </span>
          <span className="text-sm font-medium text-[var(--text-muted)]">
            {incident.category.name}
          </span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold m-0">
          {incident.streetName} — {incident.neighborhood.name}
        </h1>

        <p className="text-[var(--text)] m-0 whitespace-pre-wrap">{incident.description}</p>

        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[var(--border)] m-0">
          <div>
            <dt className="text-xs text-[var(--text-muted)]">Registrada em</dt>
            <dd className="m-0 font-semibold text-sm">
              {formatDatePtBr(incident.createdAt.toISOString())}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--text-muted)]">Moradores afetados</dt>
            <dd className="m-0 font-semibold text-lg">{incident.affectedCount}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--text-muted)]">Ações de cobrança</dt>
            <dd className="m-0 font-semibold text-lg">{incident.emailPressureCount}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--text-muted)]">Protocolos vinculados</dt>
            <dd className="m-0 font-semibold text-lg">{incident.protocols.length}</dd>
          </div>
        </dl>

        {incident.resolvedAt && (
          <p className="m-0 text-sm font-medium text-[var(--success-text)] bg-[var(--success-bg)] border border-[var(--success-border)] rounded-lg p-3">
            Resolvida em {formatDatePtBr(incident.resolvedAt.toISOString())} com{" "}
            {incident.resolutionConfirmations} confirmação(ões) de {incident.affectedCount}{" "}
            participante(s).
          </p>
        )}
      </article>

      {incident.status !== "RESOLVED" && (
        <JoinAffectedButton
          incidentId={incident.id}
          initialCount={incident.affectedCount}
          turnstileSiteKey={turnstileSiteKey}
        />
      )}

      <ProtocolsPanel
        incidentId={incident.id}
        initialProtocols={incident.protocols}
        contacts={incident.category.contacts}
        turnstileSiteKey={turnstileSiteKey}
      />

      <EmailPanel
        incidentId={incident.id}
        initialPressureCount={incident.emailPressureCount}
        to={builtMailto.to}
        cc={builtMailto.cc}
        subject={builtMailto.subject}
        body={builtMailto.body}
        mailtoUrl={builtMailto.mailtoUrl}
        exceedsSafeLimit={builtMailto.exceedsSafeLimit}
        turnstileSiteKey={turnstileSiteKey}
      />

      <ResolutionPanel
        incidentId={incident.id}
        initialConfirmations={incident.resolutionConfirmations}
        initialAffectedCount={incident.affectedCount}
        initialStatus={incident.status}
        turnstileSiteKey={turnstileSiteKey}
      />

      <section
        aria-labelledby="timeline-heading"
        className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 space-y-3"
      >
        <h2 id="timeline-heading" className="text-lg font-semibold m-0">
          Linha do tempo pública
        </h2>
        <ol className="space-y-2 pl-5 m-0">
          {incident.events.map((evt) => (
            <li key={evt.id} className="text-sm">
              <span className="font-medium">{EVENT_LABELS[evt.eventType] ?? evt.eventType}</span>{" "}
              <span className="text-[var(--text-muted)]">
                — {formatDatePtBr(evt.occurredAt)}
              </span>
              {typeof evt.safeMetadata.protocolNumber === "string" && (
                <span className="ml-1 font-mono text-xs bg-[var(--surface-muted)] px-1.5 py-0.5 rounded">
                  #{evt.safeMetadata.protocolNumber}
                </span>
              )}
            </li>
          ))}
        </ol>
      </section>

      <section
        aria-labelledby="summary-share-heading"
        className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 space-y-3"
      >
        <h2 id="summary-share-heading" className="text-lg font-semibold m-0">
          Resumo público para compartilhamento (sem dados pessoais)
        </h2>
        <pre className="p-3 rounded-lg bg-[var(--surface-muted)] text-sm whitespace-pre-wrap overflow-x-auto m-0">
          {shareSummary}
        </pre>
        <ShareSummaryButton summaryText={shareSummary} />
        <div>
          <a
            href={`/api/incidents/${incident.id}/summary`}
            className="inline-flex items-center justify-center px-4 py-2.5 min-h-12 rounded-lg font-medium border border-[var(--border-strong)] text-[var(--text)] hover:bg-[var(--surface-muted)] no-underline text-sm"
          >
            Baixar texto puro (.txt)
          </a>
        </div>
      </section>
    </div>
  );
}
