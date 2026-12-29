import {
  loadDashboardData,
  type DashboardFilterInput,
} from "@/infrastructure/db/repositories/dashboard-repository";
import type {
  CatalogCategoryDTO,
  CatalogNeighborhoodDTO,
  PersistenceStore,
  StoredIncidentRecord,
} from "@/infrastructure/db/store";
import type { IncidentStatus } from "@/infrastructure/db/schema/incidents";

export interface IncidentSummaryDTO {
  id: string;
  neighborhood: CatalogNeighborhoodDTO;
  category: CatalogCategoryDTO;
  streetName: string;
  status: IncidentStatus;
  affectedCount: number;
  emailPressureCount: number;
  protocolCount: number;
  createdAt: string;
}

export interface IncidentDetailDTO extends IncidentSummaryDTO {
  description: string;
  resolutionConfirmations: number;
  resolvedAt: string | null;
  protocols: StoredIncidentRecord["protocols"];
  events: StoredIncidentRecord["events"];
}

export interface NeighborhoodRankingDTO {
  kind: "neighborhood";
  neighborhoodId: string;
  neighborhoodName: string;
  activeCount: number;
}

export interface StreetRankingDTO {
  kind: "street";
  neighborhoodId: string;
  neighborhoodName: string;
  streetName: string;
  activeCount: number;
}

export type DashboardRankingDTO = NeighborhoodRankingDTO | StreetRankingDTO;

export interface CategoryAverageResolutionDTO {
  categoryId: string;
  categoryName: string;
  averageHours: number | null;
}

export interface DashboardSummaryDTO {
  activeCount: number;
  emailPressureCount: number;
  protocolCount: number;
  rankings: DashboardRankingDTO[];
  averageResolutionHoursByCategory: CategoryAverageResolutionDTO[];
  incidents: IncidentSummaryDTO[];
}

export function toIncidentSummaryDTO(record: StoredIncidentRecord): IncidentSummaryDTO {
  return {
    id: record.id,
    neighborhood: record.neighborhood,
    category: record.category,
    streetName: record.streetName,
    status: record.status,
    affectedCount: record.affectedCount,
    emailPressureCount: record.emailPressureCount,
    protocolCount: record.protocols.length,
    createdAt: record.createdAt.toISOString(),
  };
}

export function toIncidentDetailDTO(record: StoredIncidentRecord): IncidentDetailDTO {
  return {
    ...toIncidentSummaryDTO(record),
    description: record.description,
    resolutionConfirmations: record.resolutionConfirmations,
    resolvedAt: record.resolvedAt ? record.resolvedAt.toISOString() : null,
    protocols: record.protocols,
    events: record.events,
  };
}

export function aggregateDashboardSummary(
  records: readonly StoredIncidentRecord[],
  categories: readonly CatalogCategoryDTO[]
): DashboardSummaryDTO {
  let activeCount = 0;
  let emailPressureCount = 0;
  let protocolCount = 0;

  const neighborhoodActiveCounts = new Map<
    string,
    { neighborhoodId: string; neighborhoodName: string; activeCount: number }
  >();
  const streetActiveCounts = new Map<
    string,
    {
      neighborhoodId: string;
      neighborhoodName: string;
      streetName: string;
      activeCount: number;
    }
  >();

  const resolutionStatsByCat = new Map<string, { totalHours: number; count: number }>();

  for (const inc of records) {
    emailPressureCount += inc.emailPressureCount;
    protocolCount += inc.protocols.length;

    if (inc.status !== "RESOLVED") {
      activeCount += 1;

      const nbEntry = neighborhoodActiveCounts.get(inc.neighborhood.id) ?? {
        neighborhoodId: inc.neighborhood.id,
        neighborhoodName: inc.neighborhood.name,
        activeCount: 0,
      };
      nbEntry.activeCount += 1;
      neighborhoodActiveCounts.set(inc.neighborhood.id, nbEntry);

      const streetKey = `${inc.neighborhood.id}:${inc.streetNameNormalized}`;
      const streetEntry = streetActiveCounts.get(streetKey) ?? {
        neighborhoodId: inc.neighborhood.id,
        neighborhoodName: inc.neighborhood.name,
        streetName: inc.streetName,
        activeCount: 0,
      };
      streetEntry.activeCount += 1;
      streetActiveCounts.set(streetKey, streetEntry);
    }

    if (inc.status === "RESOLVED" && inc.resolvedAt) {
      const durationMs = Math.max(0, inc.resolvedAt.getTime() - inc.createdAt.getTime());
      const durationHours = durationMs / (1000 * 60 * 60);
      const current = resolutionStatsByCat.get(inc.category.id) ?? { totalHours: 0, count: 0 };
      current.totalHours += durationHours;
      current.count += 1;
      resolutionStatsByCat.set(inc.category.id, current);
    }
  }

  const rankings: DashboardRankingDTO[] = [
    ...[...neighborhoodActiveCounts.values()].map(
      (entry): NeighborhoodRankingDTO => ({
        kind: "neighborhood",
        neighborhoodId: entry.neighborhoodId,
        neighborhoodName: entry.neighborhoodName,
        activeCount: entry.activeCount,
      })
    ),
    ...[...streetActiveCounts.values()].map(
      (entry): StreetRankingDTO => ({
        kind: "street",
        neighborhoodId: entry.neighborhoodId,
        neighborhoodName: entry.neighborhoodName,
        streetName: entry.streetName,
        activeCount: entry.activeCount,
      })
    ),
  ].sort((a, b) => {
    if (b.activeCount !== a.activeCount) {
      return b.activeCount - a.activeCount;
    }
    if (a.kind !== b.kind) {
      return a.kind === "neighborhood" ? -1 : 1;
    }
    const aLabel = a.kind === "street" ? `${a.neighborhoodName} ${a.streetName}` : a.neighborhoodName;
    const bLabel = b.kind === "street" ? `${b.neighborhoodName} ${b.streetName}` : b.neighborhoodName;
    return aLabel.localeCompare(bLabel, "pt-BR");
  });

  const categoryIndex = new Map<string, { id: string; name: string }>();
  for (const cat of categories) {
    categoryIndex.set(cat.id, { id: cat.id, name: cat.name });
  }
  for (const inc of records) {
    if (!categoryIndex.has(inc.category.id)) {
      categoryIndex.set(inc.category.id, { id: inc.category.id, name: inc.category.name });
    }
  }

  const averageResolutionHoursByCategory: CategoryAverageResolutionDTO[] = [
    ...categoryIndex.values(),
  ].map((cat) => {
    const stat = resolutionStatsByCat.get(cat.id);
    if (!stat || stat.count === 0) {
      return {
        categoryId: cat.id,
        categoryName: cat.name,
        averageHours: null,
      };
    }
    const avg = Math.round((stat.totalHours / stat.count) * 100) / 100;
    return {
      categoryId: cat.id,
      categoryName: cat.name,
      averageHours: avg,
    };
  });

  return {
    activeCount,
    emailPressureCount,
    protocolCount,
    rankings,
    averageResolutionHoursByCategory,
    incidents: records.map(toIncidentSummaryDTO),
  };
}

export async function getDashboard(
  filters: DashboardFilterInput = {},
  store?: PersistenceStore
): Promise<DashboardSummaryDTO> {
  const { catalog, incidents } = await loadDashboardData(filters, store);
  return aggregateDashboardSummary(incidents, catalog.categories);
}
