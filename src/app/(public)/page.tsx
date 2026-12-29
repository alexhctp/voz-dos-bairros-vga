import Link from "next/link";
import { getDashboard } from "@/application/dashboard/get-dashboard";
import { getPersistenceStore } from "@/infrastructure/db/store";
import { dashboardQuerySchema } from "@/lib/validation/queries";

export const dynamic = "force-dynamic";

const STATUS_BADGE: Record<string, { label: string; classes: string }> = {
  OPEN: {
    label: "Aberta",
    classes: "bg-amber-100 text-amber-900 border border-amber-300",
  },
  IN_COLLECTION: {
    label: "Em cobrança",
    classes: "bg-blue-100 text-blue-900 border border-blue-300",
  },
  RESOLVED: {
    label: "Resolvida",
    classes: "bg-emerald-100 text-emerald-900 border border-emerald-300",
  },
};

function formatDatePtBr(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(iso));
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const rawParams = await searchParams;
  const pickSingle = (v: string | string[] | undefined) =>
    typeof v === "string" && v.trim().length > 0 ? v.trim() : undefined;

  const parsed = dashboardQuerySchema.safeParse({
    neighborhoodId: pickSingle(rawParams.neighborhoodId),
    categoryId: pickSingle(rawParams.categoryId),
    status: pickSingle(rawParams.status),
    streetName: pickSingle(rawParams.streetName),
  });

  const filters = parsed.success ? parsed.data : {};
  const [catalog, summary] = await Promise.all([
    getPersistenceStore().getCatalog(),
    getDashboard(filters),
  ]);

  const neighborhoodRankings = summary.rankings.filter((r) => r.kind === "neighborhood");
  const streetRankings = summary.rankings.filter((r) => r.kind === "street");

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold m-0 text-[var(--text)]">
            Painel Comunitário — Varginha (MG)
          </h1>
          <p className="mt-1 mb-0 text-[var(--text-muted)]">
            Acompanhe problemas de serviços essenciais por bairro, rua e categoria sem necessidade
            de login.
          </p>
        </div>
        <Link
          href="/nova-ocorrencia"
          className="inline-flex items-center justify-center px-5 py-3 min-h-12 rounded-lg font-semibold bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] no-underline shrink-0"
        >
          + Registrar ocorrência
        </Link>
      </div>

      {/* Filters work natively via GET even without JavaScript */}
      <search>
        <form
          action="/"
          method="GET"
          aria-labelledby="filters-heading"
          className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 sm:p-5 space-y-4"
        >
          <h2 id="filters-heading" className="text-lg font-semibold m-0">
            Filtrar ocorrências
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="flex flex-col gap-1">
              <label htmlFor="filter-neighborhood" className="text-sm font-medium">
                Bairro
              </label>
              <select
                id="filter-neighborhood"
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
              <label htmlFor="filter-category" className="text-sm font-medium">
                Categoria de serviço
              </label>
              <select
                id="filter-category"
                name="categoryId"
                defaultValue={filters.categoryId ?? ""}
              >
                <option value="">Todas as categorias</option>
                {catalog.categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="filter-status" className="text-sm font-medium">
                Situação
              </label>
              <select id="filter-status" name="status" defaultValue={filters.status ?? ""}>
                <option value="">Todas as situações</option>
                <option value="OPEN">Aberta</option>
                <option value="IN_COLLECTION">Em cobrança</option>
                <option value="RESOLVED">Resolvida</option>
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="filter-street" className="text-sm font-medium">
                Rua (sem número)
              </label>
              <input
                id="filter-street"
                name="streetName"
                type="search"
                minLength={2}
                maxLength={120}
                defaultValue={filters.streetName ?? ""}
                placeholder="Ex.: Rua Paraná"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg font-semibold bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)]"
            >
              Aplicar filtros
            </button>
            <Link
              href="/"
              className="inline-flex items-center justify-center px-4 py-2.5 min-h-12 rounded-lg font-medium border border-[var(--border-strong)] text-[var(--text)] hover:bg-[var(--surface-muted)] no-underline"
            >
              Limpar filtros
            </Link>
            <Link
              href={`/relatorios${filters.neighborhoodId ? `?neighborhoodId=${filters.neighborhoodId}` : ""}`}
              className="inline-flex items-center justify-center px-4 py-2.5 min-h-12 rounded-lg font-medium border border-[var(--primary)] text-[var(--primary)] hover:bg-blue-50 no-underline"
            >
              Exportar relatório público
            </Link>
          </div>
        </form>
      </search>

      {/* KPIs */}
      <section aria-labelledby="kpis-heading">
        <h2 id="kpis-heading" className="text-lg font-semibold mb-3">
          Indicadores consolidados
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4">
            <p className="text-sm text-[var(--text-muted)] m-0">Ocorrências ativas</p>
            <p className="text-3xl font-bold mt-1 mb-0 text-[var(--primary)]">
              {summary.activeCount}
            </p>
          </div>
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4">
            <p className="text-sm text-[var(--text-muted)] m-0">
              Ações de cobrança iniciadas por moradores
            </p>
            <p className="text-3xl font-bold mt-1 mb-0 text-[var(--accent)]">
              {summary.emailPressureCount}
            </p>
          </div>
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4">
            <p className="text-sm text-[var(--text-muted)] m-0">Protocolos oficiais vinculados</p>
            <p className="text-3xl font-bold mt-1 mb-0 text-[var(--text)]">
              {summary.protocolCount}
            </p>
          </div>
        </div>
      </section>

      {/* Incidents list */}
      <section aria-labelledby="incidents-heading" className="space-y-3">
        <h2 id="incidents-heading" className="text-lg font-semibold m-0">
          Ocorrências registradas ({summary.incidents.length})
        </h2>

        {summary.incidents.length === 0 ? (
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-6 text-center space-y-3">
            <p className="m-0 text-[var(--text-muted)]">
              Nenhuma ocorrência encontrada para os filtros selecionados.
            </p>
            <Link
              href="/nova-ocorrencia"
              className="inline-flex items-center justify-center px-4 py-2.5 min-h-12 rounded-lg font-semibold bg-[var(--primary)] text-white no-underline"
            >
              Registrar primeira ocorrência
            </Link>
          </div>
        ) : (
          <ul className="space-y-3 list-none p-0 m-0" role="list">
            {summary.incidents.map((inc) => {
              const badge = STATUS_BADGE[inc.status] ?? STATUS_BADGE.OPEN!;
              return (
                <li
                  key={inc.id}
                  className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-block text-xs font-semibold px-2.5 py-1 rounded-full ${badge.classes}`}
                      >
                        {badge.label}
                      </span>
                      <span className="text-sm font-medium text-[var(--text-muted)]">
                        {inc.category.name}
                      </span>
                    </div>
                    <h3 className="text-base font-bold m-0">
                      <Link
                        href={`/ocorrencia/${inc.id}`}
                        className="text-[var(--primary)] hover:underline"
                      >
                        {inc.streetName} — {inc.neighborhood.name}
                      </Link>
                    </h3>
                    <p className="text-sm text-[var(--text-muted)] m-0">
                      Aberta em {formatDatePtBr(inc.createdAt)} · {inc.affectedCount} afetado(s) ·{" "}
                      {inc.protocolCount} protocolo(s) · {inc.emailPressureCount} ação(ões) de
                      cobrança
                    </p>
                  </div>
                  <Link
                    href={`/ocorrencia/${inc.id}`}
                    className="inline-flex items-center justify-center px-4 py-2.5 min-h-12 rounded-lg font-semibold border border-[var(--primary)] text-[var(--primary)] hover:bg-blue-50 no-underline shrink-0"
                  >
                    Ver detalhes
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Rankings & Average Resolution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section
          aria-labelledby="rankings-heading"
          className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 sm:p-5 space-y-4"
        >
          <h2 id="rankings-heading" className="text-lg font-semibold m-0">
            Rankings de ocorrências ativas
          </h2>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-2">
              Por bairro
            </h3>
            {neighborhoodRankings.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)] m-0">Sem ocorrências ativas.</p>
            ) : (
              <ol className="space-y-1.5 pl-5 m-0">
                {neighborhoodRankings.slice(0, 8).map((item) => (
                  <li key={item.neighborhoodId} className="text-sm">
                    <span className="font-medium">{item.neighborhoodName}</span>:{" "}
                    <strong>{item.activeCount}</strong> ativa(s)
                  </li>
                ))}
              </ol>
            )}
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wide text-[var(--text-muted)] mb-2">
              Por rua
            </h3>
            {streetRankings.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)] m-0">Sem ocorrências ativas.</p>
            ) : (
              <ol className="space-y-1.5 pl-5 m-0">
                {streetRankings.slice(0, 8).map((item) => (
                  <li
                    key={`${item.neighborhoodId}-${item.streetName}`}
                    className="text-sm"
                  >
                    <span className="font-medium">{item.streetName}</span> ({item.neighborhoodName}
                    ): <strong>{item.activeCount}</strong> ativa(s)
                  </li>
                ))}
              </ol>
            )}
          </div>
        </section>

        <section
          aria-labelledby="avg-resolution-heading"
          className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 sm:p-5 space-y-3"
        >
          <h2 id="avg-resolution-heading" className="text-lg font-semibold m-0">
            Tempo médio de resolução por categoria
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <caption className="visually-hidden">
                Média de horas até a resolução por categoria de serviço
              </caption>
              <thead>
                <tr className="border-b border-[var(--border)] text-left">
                  <th scope="col" className="py-2 pr-3 font-semibold">
                    Categoria
                  </th>
                  <th scope="col" className="py-2 font-semibold">
                    Média (horas)
                  </th>
                </tr>
              </thead>
              <tbody>
                {summary.averageResolutionHoursByCategory.map((row) => (
                  <tr key={row.categoryId} className="border-b border-[var(--surface-muted)]">
                    <td className="py-2 pr-3">{row.categoryName}</td>
                    <td className="py-2 font-medium">
                      {row.averageHours === null
                        ? "Sem resolvidas"
                        : `${row.averageHours.toFixed(1)} h`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
