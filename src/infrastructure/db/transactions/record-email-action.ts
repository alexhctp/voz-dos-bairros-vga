import {
  getPersistenceStore,
  type PersistenceStore,
  type RecordEmailActionTxInput,
} from "@/infrastructure/db/store";

export async function recordEmailActionTransactionally(
  input: RecordEmailActionTxInput,
  store: PersistenceStore = getPersistenceStore()
) {
  return store.recordEmailActionTx(input);
}
