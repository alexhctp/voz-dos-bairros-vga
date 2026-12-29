import {
  getPersistenceStore,
  type ConfirmResolutionTxInput,
  type PersistenceStore,
} from "@/infrastructure/db/store";

export async function confirmResolutionTransactionally(
  input: ConfirmResolutionTxInput,
  store: PersistenceStore = getPersistenceStore()
) {
  return store.confirmResolutionTx(input);
}
