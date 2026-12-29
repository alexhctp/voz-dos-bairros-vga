import {
  toIncidentSummaryDTO,
  type IncidentSummaryDTO,
} from "@/application/dashboard/get-dashboard";
import { normalizeStreetName } from "@/domain/incidents/normalize-street";
import { findActiveDeduplicationCandidates } from "@/infrastructure/db/transactions/incident-write-repository";
import type { PersistenceStore } from "@/infrastructure/db/store";

export async function findIncidentMatches(
  params: {
    neighborhoodId: string;
    categoryId: string;
    streetName: string;
  },
  options?: { now?: Date; store?: PersistenceStore }
): Promise<IncidentSummaryDTO[]> {
  const streetNameNormalized = normalizeStreetName(params.streetName);
  const candidates = await findActiveDeduplicationCandidates(
    {
      neighborhoodId: params.neighborhoodId,
      categoryId: params.categoryId,
      streetNameNormalized,
      now: options?.now,
    },
    options?.store
  );

  return candidates.map(toIncidentSummaryDTO);
}
