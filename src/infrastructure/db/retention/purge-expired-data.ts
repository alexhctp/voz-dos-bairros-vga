import {
  getPersistenceStore,
  type PersistenceStore,
  type PurgeExpiredResult,
} from "@/infrastructure/db/store";

export const TWO_YEAR_RETENTION_DAYS = 730;
export const FEEDBACK_CONTACT_RETENTION_DAYS = 180;
export const FEEDBACK_RECORD_RETENTION_DAYS = 365;

export async function purgeExpiredData(
  options?: { now?: Date; store?: PersistenceStore }
): Promise<PurgeExpiredResult> {
  const store = options?.store ?? getPersistenceStore();
  return store.purgeExpiredData(options?.now ?? new Date());
}
