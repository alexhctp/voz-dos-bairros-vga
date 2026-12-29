import { confirmResolutionTransactionally } from "@/infrastructure/db/transactions/confirm-resolution";
import type { IncidentStatus } from "@/infrastructure/db/schema/incidents";
import type { PersistenceStore } from "@/infrastructure/db/store";

export interface ConfirmResolutionUseCaseInput {
  incidentId: string;
  clientIp: string;
  tokenDigest: string;
  digestKeyVersion: string;
  participationExpiresAt: Date;
  now?: Date;
  instance?: string;
}

export interface ConfirmResolutionUseCaseResult {
  counted: boolean;
  resolutionConfirmations: number;
  affectedCount: number;
  status: IncidentStatus;
}

export async function confirmResolutionUseCase(
  input: ConfirmResolutionUseCaseInput,
  store?: PersistenceStore
): Promise<ConfirmResolutionUseCaseResult> {
  const result = await confirmResolutionTransactionally(input, store);
  return {
    counted: result.counted,
    resolutionConfirmations: result.resolutionConfirmations,
    affectedCount: result.affectedCount,
    status: result.status,
  };
}
