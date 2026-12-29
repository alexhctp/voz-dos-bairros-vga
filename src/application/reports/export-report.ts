import {
  getPersistenceStore,
  type PersistenceStore,
  type StoredIncidentRecord,
} from "@/infrastructure/db/store";

export const REPORT_ISSUER =
  "Voz dos Bairros VGA (institucional; sem identificação de pessoa física)";
export const REPORT_SCHEMA_VERSION = "1.0";

export interface ReportFilterInput {
  neighborhoodId?: string;
  from?: string; // YYYY-MM-DD inclusive
  to?: string; // YYYY-MM-DD inclusive
}

export interface ReportMetadata {
  scope: string;
  issuedAt: string;
  issuer: string;
  schemaVersion: string;
}

export function buildReportScope(filters: ReportFilterInput): string {
  const neighborhood = filters.neighborhoodId ?? "all";
  const from = filters.from ?? "all";
  const to = filters.to ?? "all";
  return `neighborhoodId=${neighborhood};from=${from};to=${to}`;
}

export function parseDateBounds(filters: ReportFilterInput): {
  fromDate?: Date;
  toDate?: Date;
} {
  const fromDate = filters.from ? new Date(`${filters.from}T00:00:00.000Z`) : undefined;
  const toDate = filters.to ? new Date(`${filters.to}T23:59:59.999Z`) : undefined;
  return { fromDate, toDate };
}

function sanitizeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? "" : String(value);
  // Neutralize spreadsheet formula injection while keeping normal numbers/dates intact
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function csvRow(cells: Array<string | number | null | undefined>): string {
  return cells.map(sanitizeCsvCell).join(",");
}

export function formatCsvReport(
  records: readonly StoredIncidentRecord[],
  metadata: ReportMetadata
): string {
  const lines: string[] = [
    csvRow(["Escopo", metadata.scope]),
    csvRow(["Data de emissão", metadata.issuedAt]),
    csvRow(["Emissor", metadata.issuer]),
    csvRow(["Versão", metadata.schemaVersion]),
    "",
    csvRow([
      "bairro",
      "rua",
      "categoria",
      "status",
      "criada_em",
      "resolvida_em",
      "afetados",
      "acoes_cobranca",
      "protocolos",
    ]),
  ];

  for (const inc of records) {
    const protocolList = inc.protocols.map((p) => p.protocolNumber).join(" | ");
    lines.push(
      csvRow([
        inc.neighborhood.name,
        inc.streetName,
        inc.category.name,
        inc.status,
        inc.createdAt.toISOString(),
        inc.resolvedAt ? inc.resolvedAt.toISOString() : "",
        inc.affectedCount,
        inc.emailPressureCount,
        protocolList,
      ])
    );
  }

  return `${lines.join("\r\n")}\r\n`;
}

export async function exportCsvReport(
  filters: ReportFilterInput = {},
  options?: { now?: Date; store?: PersistenceStore }
): Promise<{
  csv: string;
  metadata: ReportMetadata;
  headers: Record<string, string>;
}> {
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

  const csv = formatCsvReport(records, metadata);
  const headers: Record<string, string> = {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": 'attachment; filename="relatorio-voz-dos-bairros.csv"',
    "X-Report-Scope": metadata.scope,
    "X-Report-Issued-At": metadata.issuedAt,
    "X-Report-Issuer": metadata.issuer,
    "X-Report-Schema-Version": metadata.schemaVersion,
    "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120",
  };

  return { csv, metadata, headers };
}
