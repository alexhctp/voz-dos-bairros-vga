import { joinIncidentTransactionally } from "@/infrastructure/db/transactions/incident-write-repository";
import type { PersistenceStore } from "@/infrastructure/db/store";

export interface JoinIncidentUseCaseInput {
  incidentId: string;
  clientIp: string;
  tokenDigest: string;
  digestKeyVersion: string;
  participationExpiresAt: Date;
  now?: Date;
  instance?: string;
}

export async function joinIncidentUseCase(
  input: JoinIncidentUseCaseInput,
  store?: PersistenceStore
): Promise<{ counted: boolean; affectedCount: number }> {
  return joinIncidentTransactionally(input, store);
}
