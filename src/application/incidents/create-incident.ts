import {
  toIncidentSummaryDTO,
  type IncidentSummaryDTO,
} from "@/application/dashboard/get-dashboard";
import { normalizeStreetName } from "@/domain/incidents/normalize-street";
import {
  validatePublicDescription,
  validatePublicStreetName,
} from "@/domain/incidents/validate-public-fields";
import { createIncidentTransactionally } from "@/infrastructure/db/transactions/incident-write-repository";
import type { PersistenceStore } from "@/infrastructure/db/store";
import { throwPrivacyViolation } from "@/lib/api/validation";

export interface CreateIncidentUseCaseInput {
  neighborhoodId: string;
  categoryId: string;
  streetName: string;
  description: string;
  clientIp: string;
  tokenDigest: string;
  digestKeyVersion: string;
  participationExpiresAt: Date;
  now?: Date;
  instance?: string;
}

export async function createIncidentUseCase(
  input: CreateIncidentUseCaseInput,
  store?: PersistenceStore
): Promise<{
  incident: IncidentSummaryDTO;
  participantCounted: true;
}> {
  const streetCheck = validatePublicStreetName(input.streetName);
  const descriptionCheck = validatePublicDescription(input.description);

  if (!streetCheck.valid || !descriptionCheck.valid) {
    const errors: Record<string, string[]> = {};
    if (!streetCheck.valid) {
      errors.streetName = [streetCheck.message];
    }
    if (!descriptionCheck.valid) {
      errors.description = [descriptionCheck.message];
    }
    const detail = !streetCheck.valid
      ? streetCheck.message
      : !descriptionCheck.valid
        ? descriptionCheck.message
        : "Conteúdo bloqueado por política de privacidade.";
    throwPrivacyViolation(detail, errors, input.instance);
  }

  const streetNameNormalized = normalizeStreetName(input.streetName);
  const result = await createIncidentTransactionally(
    {
      neighborhoodId: input.neighborhoodId,
      categoryId: input.categoryId,
      streetName: input.streetName.trim(),
      streetNameNormalized,
      description: input.description.trim(),
      clientIp: input.clientIp,
      tokenDigest: input.tokenDigest,
      digestKeyVersion: input.digestKeyVersion,
      participationExpiresAt: input.participationExpiresAt,
      now: input.now,
      instance: input.instance,
    },
    store
  );

  return {
    incident: toIncidentSummaryDTO(result.incident),
    participantCounted: true,
  };
}
