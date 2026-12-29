import Link from "next/link";
import { buildConsolidatedReportSummary } from "@/application/reports/build-summary";
import { getPersistenceStore } from "@/infrastructure/db/store";
import { reportQuerySchema } from "@/lib/validation/queries";

export const dynamic = "force-dynamic";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const rawParams = await searchParams;
  const pickSingle = (v: string | string[] | undefined) =>
    typeof v === "string" && v.trim().length > 0 ? v.trim() : undefined;

  const parsed = reportQuerySchema.safeParse({
    neighborhoodId: pickSingle(rawParams.neighborhoodId),
    from: pickSingle(rawParams.from),
    to: pickSingle(rawParams.to),
  });

  const filters = parsed.success ? parsed.data : {};
  const [catalog, summaryResult] = await Promise.all([
    getPersistenceStore().getCatalog(),
    buildConsolidatedReportSummary(filters),
  ]);

  const exportParams = new URLSearchParams();
  if (filters.neighborhoodId) exportParams.set("neighborhoodId", filters.neighborhoodId);
  if (filters.from) exportParams.set("from", filters.from);
  if (filters.to) exportParams.set("to", filters.to);
  const qs = exportParams.toString();
  const csvHref = `/api/reports/export${qs ? `?${qs}` : ""}`;
  const txtHref = `/api/reports/summary${qs ? `?${qs}` : ""}`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold m-0">Relatórios Públicos (Sem PII)</h1>
        <p className="mt-1 mb-0 text-[var(--text-muted)]">
          Exporte dados consolidados em CSV UTF-8 ou texto estruturado com escopo, data de emissão,
          emissor institucional anônimo e versão do esquema.
        </p>
      </div>

      <search>
        <form
          action="/relatorios"
          method="GET"
          aria-labelledby="report-filter-heading"
          className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 sm:p-5 space-y-4"
        >
          <h2 id="report-filter-heading" className="text-lg font-semibold m-0">
            Delimitar escopo do relatório
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="flex flex-col gap-1">
              <label htmlFor="report-neighborhood" className="text-sm font-medium">
                Bairro
              </label>
              <select
                id="report-neighborhood"
                name="neighborhoodId"
                defaultValue={filters.neighborhoodId ?? ""}
              >
                <option value="">Todos os bairros</option>
                {catalog.neighborhoods.map((nb) => (
                  <option key={nb.id} value={nb.id}>
                    {nb.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="report-from" className="text-sm font-medium">
                Data inicial (inclusiva)
              </label>
              <input
                id="report-from"
                name="from"
                type="date"
                defaultValue={filters.from ?? ""}
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="report-to" className="text-sm font-medium">
                Data final (inclusiva)
              </label>
              <input id="report-to" name="to" type="date" defaultValue={filters.to ?? ""} />
            </div>
          </div>

          {!parsed.success && (
            <p
              role="alert"
              className="m-0 text-sm text-[var(--danger-text)] bg-[var(--danger-bg)] border border-[var(--danger-border)] rounded-lg p-3"
            >
              Parâmetros de data ou bairro inválidos. Exibindo o escopo geral.
            </p>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg font-semibold bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)]"
            >
              Atualizar prévia
            </button>
            <a
              href={csvHref}
              className="inline-flex items-center justify-center px-5 py-2.5 min-h-12 rounded-lg font-semibold bg-[var(--accent)] text-white hover:opacity-95 no-underline"
            >
              Baixar CSV (UTF-8)
            </a>
            <a
              href={txtHref}
              className="inline-flex items-center justify-center px-4 py-2.5 min-h-12 rounded-lg font-medium border border-[var(--border-strong)] text-[var(--text)] hover:bg-[var(--surface-muted)] no-underline"
            >
              Abrir texto consolidado (.txt)
            </a>
            <Link
              href="/relatorios"
              className="inline-flex items-center justify-center px-4 py-2.5 min-h-12 rounded-lg font-medium text-[var(--text-muted)] hover:underline no-underline"
            >
              Limpar
            </Link>
          </div>
        </form>
      </search>

      <section
        aria-labelledby="report-preview-heading"
        className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 space-y-3"
      >
        <h2 id="report-preview-heading" className="text-lg font-semibold m-0">
          Prévia do resumo auditável
        </h2>
        <pre className="p-4 rounded-lg bg-[var(--surface-muted)] text-sm whitespace-pre-wrap overflow-x-auto m-0">
          {summaryResult.text}
        </pre>
      </section>
    </div>
  );
}
