import {
  getPersistenceStore,
  type CatalogDTO,
  type IncidentQueryFilters,
  type PersistenceStore,
  type StoredIncidentRecord,
} from "@/infrastructure/db/store";
import { normalizeStreetName } from "@/domain/incidents/normalize-street";
import type { IncidentStatus } from "@/infrastructure/db/schema/incidents";

export interface DashboardFilterInput {
  neighborhoodId?: string;
  categoryId?: string;
  status?: IncidentStatus;
  streetName?: string;
  from?: Date;
  to?: Date;
}

export async function loadDashboardData(
  filters: DashboardFilterInput = {},
  store: PersistenceStore = getPersistenceStore()
): Promise<{
  catalog: CatalogDTO;
  incidents: StoredIncidentRecord[];
}> {
  const queryFilters: IncidentQueryFilters = {
    neighborhoodId: filters.neighborhoodId,
    categoryId: filters.categoryId,
    status: filters.status,
    streetNameNormalized: filters.streetName
      ? normalizeStreetName(filters.streetName)
      : undefined,
    from: filters.from,
    to: filters.to,
  };

  const [catalog, incidents] = await Promise.all([
    store.getCatalog(),
    store.listIncidents(queryFilters),
  ]);

  return { catalog, incidents };
}
