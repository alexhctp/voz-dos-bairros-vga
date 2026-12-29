import {
  getPersistenceStore,
  type PersistenceStore,
  type PurgeExpiredResult,
} from "@/infrastructure/db/store";

export const TWO_YEAR_RETENTION_DAYS = 730;

export async function purgeExpiredData(
  options?: { now?: Date; store?: PersistenceStore }
): Promise<PurgeExpiredResult> {
  const store = options?.store ?? getPersistenceStore();
  return store.purgeExpiredData(options?.now ?? new Date());
}
