import {
  getPersistenceStore,
  type CreateIncidentTxInput,
  type JoinIncidentTxInput,
  type PersistenceStore,
  type StoredIncidentRecord,
} from "@/infrastructure/db/store";

export const DEDUPLICATION_WINDOW_HOURS = 12;
export const DEDUPLICATION_WINDOW_MS = DEDUPLICATION_WINDOW_HOURS * 60 * 60 * 1000;

export async function findActiveDeduplicationCandidates(
  params: {
    neighborhoodId: string;
    categoryId: string;
    streetNameNormalized: string;
    now?: Date;
  },
  store: PersistenceStore = getPersistenceStore()
): Promise<StoredIncidentRecord[]> {
  const now = params.now ?? new Date();
  const since = new Date(now.getTime() - DEDUPLICATION_WINDOW_MS);
  return store.findSimilarActiveIncidents({
    neighborhoodId: params.neighborhoodId,
    categoryId: params.categoryId,
    streetNameNormalized: params.streetNameNormalized,
    since,
  });
}

export async function createIncidentTransactionally(
  input: CreateIncidentTxInput,
  store: PersistenceStore = getPersistenceStore()
) {
  return store.createIncidentTx(input);
}

export async function joinIncidentTransactionally(
  input: JoinIncidentTxInput,
  store: PersistenceStore = getPersistenceStore()
) {
  return store.joinIncidentAffectedTx(input);
}
