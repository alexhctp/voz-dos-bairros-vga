import {
  getPersistenceStore,
  type PersistenceStore,
  type StoredIncidentRecord,
} from "@/infrastructure/db/store";
import {
  buildReportScope,
  parseDateBounds,
  REPORT_ISSUER,
  REPORT_SCHEMA_VERSION,
  type ReportFilterInput,
  type ReportMetadata,
} from "./export-report";
import { getPublicAppUrl } from "@/lib/env";

const STATUS_LABELS: Record<StoredIncidentRecord["status"], string> = {
  OPEN: "Aberta",
  IN_COLLECTION: "Em cobrança comunitária",
  RESOLVED: "Resolvida",
};

export function formatConsolidatedTextSummary(
  records: readonly StoredIncidentRecord[],
  metadata: ReportMetadata
): string {
  const active = records.filter((r) => r.status !== "RESOLVED").length;
  const resolved = records.filter((r) => r.status === "RESOLVED").length;
  const totalAffected = records.reduce((acc, r) => acc + r.affectedCount, 0);
  const totalPressure = records.reduce((acc, r) => acc + r.emailPressureCount, 0);
  const totalProtocols = records.reduce((acc, r) => acc + r.protocols.length, 0);

  const lines: string[] = [
    `Escopo: ${metadata.scope}`,
    `Data de emissão: ${metadata.issuedAt}`,
    `Emissor: ${metadata.issuer}`,
    `Versão: ${metadata.schemaVersion}`,
    "",
    "Resumo Público — Voz dos Bairros VGA (Varginha-MG)",
    "Aviso: iniciativa cidadã independente, sem vínculo com órgãos públicos ou concessionárias.",
    "",
    `Ocorrências no escopo: ${records.length} (${active} ativas, ${resolved} resolvidas)`,
    `Participações afetadas registradas: ${totalAffected}`,
    `Ações de cobrança por e-mail iniciadas por moradores: ${totalPressure}`,
    `Protocolos oficiais vinculados: ${totalProtocols}`,
  ];

  if (records.length > 0) {
    lines.push("", "Detalhamento por via (sem dados pessoais):");
    for (const inc of records) {
      const protocolsText =
        inc.protocols.length > 0
          ? ` | Protocolos: ${inc.protocols.map((p) => p.protocolNumber).join(", ")}`
          : "";
      lines.push(
        `- [${STATUS_LABELS[inc.status]}] ${inc.category.name} — ${inc.streetName}, ${inc.neighborhood.name} | Registrada em ${inc.createdAt.toISOString()} | Afetados: ${inc.affectedCount} | Ações de cobrança: ${inc.emailPressureCount}${protocolsText}`
      );
    }
  } else {
    lines.push("", "Nenhuma ocorrência registrada para os filtros selecionados.");
  }

  return `${lines.join("\n")}\n`;
}

export async function buildConsolidatedReportSummary(
  filters: ReportFilterInput = {},
  options?: { now?: Date; store?: PersistenceStore }
): Promise<{ text: string; metadata: ReportMetadata }> {
  const store = options?.store ?? getPersistenceStore();
  const { fromDate, toDate } = parseDateBounds(filters);
  const records = await store.listIncidents({
    neighborhoodId: filters.neighborhoodId,
    from: fromDate,
    to: toDate,
  });

  const metadata: ReportMetadata = {
    scope: buildReportScope(filters),
    issuedAt: (options?.now ?? new Date()).toISOString(),
    issuer: REPORT_ISSUER,
    schemaVersion: REPORT_SCHEMA_VERSION,
  };

  return {
    text: formatConsolidatedTextSummary(records, metadata),
    metadata,
  };
}

export function formatIncidentShareSummary(
  inc: StoredIncidentRecord,
  appUrl: string = getPublicAppUrl()
): string {
  const link = `${appUrl.replace(/\/$/, "")}/ocorrencia/${inc.id}`;
  const protocolsLine =
    inc.protocols.length > 0
      ? `Protocolos vinculados (${inc.protocols.length}): ${inc.protocols.map((p) => p.protocolNumber).join(", ")}`
      : "Protocolos vinculados: nenhum até o momento";

  return [
    `Voz dos Bairros VGA — Ocorrência Pública (${STATUS_LABELS[inc.status]})`,
    `Serviço: ${inc.category.name}`,
    `Local: ${inc.streetName} — Bairro ${inc.neighborhood.name} (Varginha-MG)`,
    `Registrada em: ${inc.createdAt.toISOString()}`,
    `Moradores afetados registrados: ${inc.affectedCount}`,
    `Ações de cobrança iniciadas: ${inc.emailPressureCount}`,
    protocolsLine,
    `Acompanhe ou participe: ${link}`,
    "",
    "Aviso: iniciativa cidadã independente, sem vínculo oficial com órgãos públicos ou concessionárias.",
  ].join("\n");
}
